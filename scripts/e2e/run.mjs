// Runs the browser checks: serves site/ under /my-portfolio/ (so every check also proves
// subpath hosting), runs scripts/e2e/checks/*.check.mjs in order, exits 1 on any failure.
// Usage: npm run e2e [-- name-filter ...]     Firefox path: FIREFOX env var.
import { createServer } from 'node:http';
import { readFile, readdir, stat, mkdir } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, KEY, freePort, killAll } from './drive.mjs';

const CHECK_TIMEOUT_MS = 5 * 60 * 1000; // a hung Firefox must fail the check, not stall the run

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SITE = join(ROOT, 'site');
const CHECKS = fileURLToPath(new URL('./checks/', import.meta.url));
const SHOTS = join(ROOT, 'tmp', 'e2e-shots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm', '.json': 'application/json' };
const PREFIX = '/my-portfolio/';

const server = createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!url.startsWith(PREFIX)) { res.writeHead(404).end(); return; }
  let file = normalize(join(SITE, url.slice(PREFIX.length)));
  if (!file.startsWith(SITE + sep) && file !== SITE) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});

const port = await freePort();
await new Promise(r => server.listen(port, '127.0.0.1', r));
await mkdir(SHOTS, { recursive: true });
const base = `http://127.0.0.1:${port}${PREFIX}`;

const filters = process.argv.slice(2);
const files = (await readdir(CHECKS)).filter(f => f.endsWith('.check.mjs')).sort()
  .filter(f => !filters.length || filters.some(x => f.includes(x)));

let failed = 0;
let passed = 0;
for (const f of files) {
  console.log(`\n== ${f}`);
  const ok = (cond, msg) => {
    if (cond) passed++; else failed++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  };
  let timer;
  try {
    const mod = await import(pathToFileURL(join(CHECKS, f)).href);
    await Promise.race([
      mod.default({ base, launch, KEY, ok, shotDir: SHOTS }),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timed out after ${CHECK_TIMEOUT_MS / 1000} s`)), CHECK_TIMEOUT_MS); }),
    ]);
  } catch (e) {
    ok(false, `crashed: ${e.message}`);
    killAll(); // a timed-out check never reaches its own b.close()
  } finally {
    clearTimeout(timer);
  }
}
killAll();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
