import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECTS, CONTACT } from '../site/js/content.js';

const SITE = fileURLToPath(new URL('../site/', import.meta.url));

function textFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return textFiles(p);
    return /\.(js|html|css)$/.test(name) ? [p] : [];
  });
}

test('seven projects in order', () =>
  assert.deepEqual(PROJECTS.map(p => p.id),
    ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip']));

test('images exist on disk; every project but philip has an image and a link', () => {
  for (const p of PROJECTS) {
    if (p.img) assert.ok(existsSync(join(SITE, p.img)), p.id);
    if (p.id !== 'philip') assert.ok(p.img && (p.repo || p.site), p.id);
  }
});

test('philip links nothing and shows its logo', () => {
  const p = PROJECTS.find(p => p.id === 'philip');
  assert.equal(p.repo, undefined);
  assert.equal(p.site, undefined);
  assert.equal(p.img, 'assets/projects/philip.png');
  assert.equal(p.logo, true);
});

test('aurora links only to its website', () => {
  const a = PROJECTS.find(p => p.id === 'aurora');
  assert.equal(a.repo, undefined);
  assert.equal(a.site, 'https://aurora.skloud.app');
});

test('nix-files repo is NixFiles', () =>
  assert.equal(PROJECTS.find(p => p.id === 'nix-files').repo, 'https://github.com/itlogsandwich/NixFiles'));

test('contact has the GitHub profile', () =>
  assert.ok(CONTACT.some(l => l.includes('https://github.com/itlogsandwich'))));

test('private orgs are never named in site/', () => {
  for (const f of textFiles(SITE)) {
    const s = readFileSync(f, 'utf8').toLowerCase();
    assert.ok(!s.includes('skloud-sds') && !s.includes('false-flag'), f);
  }
});
