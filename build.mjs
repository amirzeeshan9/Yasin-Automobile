import { build } from 'esbuild';
import { serviceNames } from './src/business.js';
import { mkdir, readFile, writeFile, readdir, rm, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Run relative to the project, even if invoked from a different directory.
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const html = await readFile('src/index.html', 'utf8');
const css = await readFile('src/style.css', 'utf8');
const files = await readdir('public');

async function bundle(staticHost) {
  const result = await build({
    entryPoints: ['src/app.jsx'],
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    target: ['es2022'],
    define: {
      'process.env.NODE_ENV': '"production"',
      '__STATIC_HOST__': String(staticHost),
    },
    jsx: 'automatic',
  });
  return result.outputFiles[0].text;
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await mkdir('dist-server', { recursive: true });

// GitHub Pages: publish only dist (static assets, no server or customer records).
await writeFile('dist/index.html', html);
await writeFile('dist/app.js', await bundle(true));
await writeFile('dist/app.css', css);
await writeFile('dist/.nojekyll', '');
for (const file of files) await copyFile('public/' + file, 'dist/' + file);

// Local full-stack and Cloudflare Worker builds.
const assets = {
  '/': { type: 'text/html; charset=utf-8', text: html },
  '/app.js': { type: 'text/javascript; charset=utf-8', text: await bundle(false) },
  '/app.css': { type: 'text/css; charset=utf-8', text: css },
};
for (const file of files) {
  assets['/' + file] = {
    type: file.endsWith('.webp') ? 'image/webp' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'image/jpeg',
    base64: (await readFile('public/' + file)).toString('base64'),
  };
}
await writeFile('dist-server/index.js',
  'const ASSETS = ' + JSON.stringify(assets) + ';\n' +
  'const services = ' + JSON.stringify(serviceNames) + ';\n' +
  await readFile('src/worker.js', 'utf8')
);
console.log('Built GitHub Pages (dist/) and local server (dist-server/).');
