import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Please install Node.js 22 or newer.');
  process.exit(1);
}

if (!process.argv.includes('--no-build')) {
  const build = spawnSync(process.execPath, ['build.mjs'], { stdio: 'inherit' });
  if (build.error || build.status !== 0) process.exit(build.status || 1);
}

const { default: worker } = await import('./dist-server/index.js');
const file = resolve(process.env.BOOKINGS_FILE || 'data/bookings.json');
mkdirSync(dirname(file), { recursive: true });
let bookings = new Map();
try {
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(rows)) throw new Error('Invalid bookings file.');
  bookings = new Map(rows.map(row => [row.id, row]));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

function save() {
  const temporary = file + '.tmp';
  writeFileSync(temporary, JSON.stringify([...bookings.values()], null, 2), { mode: 0o600 });
  renameSync(temporary, file);
}

// A local, single-process implementation of the D1 interface used by the Worker.
const DB = {
  prepare(sql) {
    return {
      bind(...args) {
        return {
          async run() {
            if (sql.startsWith('INSERT')) {
              const keys = ['id', 'name', 'phone', 'vehicle', 'service', 'appointment_date', 'notes', 'created_at'];
              bookings.set(args[0], { ...Object.fromEntries(keys.map((key, i) => [key, args[i]])), status: 'Requested' });
            } else if (sql.startsWith('UPDATE')) {
              const row = bookings.get(args[1]);
              if (row) row.status = args[0];
            } else throw new Error('Unsupported database write');
            save();
            return { success: true };
          },
          async first() {
            const row = bookings.get(args[0]);
            if (!row || row.phone !== args[1]) return null;
            const { id, service, appointment_date, status } = row;
            return { id, service, appointment_date, status };
          },
        };
      },
      async all() {
        return { results: [...bookings.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200) };
      },
    };
  },
};

const portIndex = process.argv.indexOf('--port');
const port = Number(portIndex >= 0 ? process.argv[portIndex + 1] : process.env.PORT || 5173);
const adminPass = process.env.ADMIN_PASS || 'preview-demo';
const server = createServer(async (req, res) => {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024) {
        res.writeHead(413);
        res.end('Request too large');
        return;
      }
      chunks.push(chunk);
    }
    const response = await worker.fetch(new Request('http://127.0.0.1:' + port + req.url, {
      method: req.method,
      headers: req.headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
    }), { DB, ADMIN_PASS: adminPass });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Something went wrong. Please try again.' }));
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port is already in use. Run npm run dev -- --port 5174' : error.message);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => {
  console.log('\nYasin Automobiles running at http://localhost:' + port);
  console.log('Bookings are saved locally to: ' + file);
  if (!process.env.ADMIN_PASS) console.log('Local demo workshop passphrase: preview-demo (not for public hosting).');
  console.log('Press Ctrl+C to stop.\n');
});
