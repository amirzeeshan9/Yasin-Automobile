import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';

async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function start(file) {
  const port = await freePort();
  const child = spawn(process.execPath, ['dev.mjs', '--no-build', '--port', String(port)], {
    env: { ...process.env, BOOKINGS_FILE: file, ADMIN_PASS: 'test-only-passphrase' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Server did not start: ' + out)), 10000);
      child.stdout.on('data', chunk => {
        out += chunk.toString();
        if (out.includes('Yasin Automobiles running at')) { clearTimeout(timer); resolve(); }
      });
      child.stderr.on('data', chunk => { out += chunk.toString(); });
      child.once('exit', code => { clearTimeout(timer); reject(new Error('Server exited: ' + code + ' ' + out)); });
      child.once('error', error => { clearTimeout(timer); reject(error); });
    });
  } catch (error) {
    child.kill();
    throw error;
  }
  return {
    base: 'http://127.0.0.1:' + port,
    async close() {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
    },
  };
}
const post = (base, path, payload) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });

test('GitHub Pages build contains relative links, branding and static booking flow', async () => {
  const html = await readFile('dist/index.html', 'utf8');
  const css = await readFile('dist/app.css', 'utf8');
  const js = await readFile('dist/app.js', 'utf8');
  assert.match(html, /src="\.\/app\.js/);
  assert.match(html, /href="\.\/app\.css/);
  assert.match(css, /url\('\.\/hero\.webp'\)/);
  assert.ok(js.includes('Open WhatsApp') && js.includes('Zeeshan'));
  for (const path of ['yasin-brand-transparent.webp', 'amir-zeeshan-logo.svg', 'hero.webp', 'favicon.png', '.nojekyll']) await access('dist/' + path);
  await assert.rejects(access('dist/server/index.js'));
});

test('local server: booking, authorization, tracking and persistence after restart', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'yasin-test-'));
  const file = join(temp, 'bookings.json');
  let server;
  try {
    server = await start(file);
    for (const path of ['/', '/app.js', '/app.css', '/hero.webp', '/yasin-brand-transparent.webp', '/amir-zeeshan-logo.svg']) {
      assert.equal((await fetch(server.base + path)).status, 200, path);
    }
    assert.equal((await fetch(server.base + '/api/admin')).status, 401);
    assert.equal((await post(server.base, '/api/bookings', {})).status, 400);
    const date = new Date(Date.now() + 3*86400000).toISOString().slice(0,10);
    const phone = '9999999999';
    const response = await post(server.base, '/api/bookings', {
      name: 'Test Customer', phone, vehicle: 'Test Car', service: 'Car AC repair', date, notes: 'Test only'
    });
    assert.equal(response.status, 201);
    const { id } = await response.json();
    assert.ok(id.startsWith('YA-'));
    assert.equal((await post(server.base, '/api/track', { id, phone: '8888888888' })).status, 404);
    assert.equal((await post(server.base, '/api/track', { id, phone })).status, 200);
    const adminHeaders = { Authorization: 'Bearer test-only-passphrase', 'Content-Type': 'application/json' };
    const list = await fetch(server.base + '/api/admin', { headers: adminHeaders });
    assert.equal((await list.json()).bookings.length, 1);
    const updated = await fetch(server.base + '/api/admin', { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({id,status:'Confirmed'}) });
    assert.equal(updated.status, 200);
    await server.close();
    server = await start(file);
    const tracked = await post(server.base, '/api/track', { id, phone });
    const row = await tracked.json();
    assert.equal(row.status, 'Confirmed');
    assert.equal(row.name, undefined);
  } finally {
    await server?.close();
    await rm(temp, {recursive:true,force:true});
  }
});
