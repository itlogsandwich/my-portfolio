import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = fileURLToPath(new URL('../site/', import.meta.url));
const ROOT_ABSOLUTE = /(src|href)=["']\/(?!\/)|url\(["']?\/(?!\/)|fetch\(["']\/(?!\/)|from ["']\/(?!\/)|import\(["']\/(?!\/)/;

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === 'do_not_run' ? [] : files(p);
    return /\.(js|html|css)$/.test(name) ? [p] : [];
  });
}

test('site has an index.html', () => assert.ok(files(SITE).some(f => f.endsWith('index.html'))));

test('no root-absolute URLs (site must work under a subpath)', () => {
  for (const f of files(SITE)) assert.doesNotMatch(readFileSync(f, 'utf8'), ROOT_ABSOLUTE, f);
});
