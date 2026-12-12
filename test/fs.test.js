import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as content from '../site/js/content.js';
import { buildFs, resolve, lookup, displayPath, walk, HOME } from '../site/js/fs.js';

const root = buildFs(content);

test('HOME is /root', () => assert.equal(HOME, '/root'));

test('resolve', () => {
  assert.equal(resolve('/root', 'projects'), '/root/projects');
  assert.equal(resolve('/root/projects', '..'), '/root');
  assert.equal(resolve('/', '..'), '/');
  assert.equal(resolve('/root/projects', '~'), '/root');
  assert.equal(resolve('/etc', '~/about.txt'), '/root/about.txt');
  assert.equal(resolve('/root', 'projects/'), '/root/projects');
  assert.equal(resolve('/root', '/etc/../root/./about.txt'), '/root/about.txt');
  assert.equal(resolve('/root', '/'), '/');
});

test('lookup', () => {
  assert.equal(lookup(root, '/root/projects/aurora').project, 'aurora');
  assert.equal(lookup(root, '/root/DO_NOT_RUN').kind, 'exec');
  assert.equal(lookup(root, '/root/nope'), null);
  assert.equal(lookup(root, '/root/about.txt/x'), null);
  assert.equal(lookup(root, '/').kind, 'dir');
  assert.deepEqual(lookup(root, '/root/about.txt').lines, content.ABOUT);
});

test('displayPath', () => {
  assert.equal(displayPath('/root'), '~');
  assert.equal(displayPath('/root/projects'), '~/projects');
  assert.equal(displayPath('/etc'), '/etc');
  assert.equal(displayPath('/rootkit'), '/rootkit');
});

test('aurora LINKS has no github', () =>
  assert.ok(!lookup(root, '/root/projects/aurora/LINKS').lines.join().includes('github.com')));

test('philip has a logo, not a screenshot', () => {
  assert.equal(lookup(root, '/root/projects/philip/screenshot.png'), null);
  assert.equal(lookup(root, '/root/projects/philip/logo.png').kind, 'image');
});

test('walk includes nested files', () => assert.ok(walk(root).includes('/root/projects/stride-hub/README.md')));
