import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as content from '../site/js/content.js';
import { createFilesModel } from '../site/js/files.js';

let m;
beforeEach(() => { m = createFilesModel(content); });
const at = name => m.entries().findIndex(e => e.name === name);

test('starts in ~/projects with 7 project dirs', () => {
  assert.equal(m.path, '/root/projects');
  assert.deepEqual(m.entries().map(e => e.kind), Array(7).fill('project'));
  assert.equal(m.selected, -1);
  assert.equal(m.preview(), null);
});
test('preview follows selection', () => {
  m.select(at('stride-hub'));
  assert.equal(m.preview().id, 'stride-hub');
});
test('activate a project dir enters it; README opens the viewer; LINKS opens less', () => {
  m.select(at('aurora'));
  assert.deepEqual(m.activate(), { type: 'cd' });
  assert.equal(m.path, '/root/projects/aurora');
  assert.equal(m.preview().id, 'aurora');
  assert.deepEqual(m.entries().map(e => e.name), ['LINKS', 'README.md', 'screenshot.png']);
  assert.equal(m.activate(at('README.md')).project.id, 'aurora');
  assert.equal(m.activate(at('screenshot.png')).type, 'viewer');
  assert.deepEqual(m.activate(at('LINKS')), { type: 'less', path: '/root/projects/aurora/LINKS' });
});
test('home: exec first, no dotfiles, text files open in less', () => {
  m.go('/root');
  assert.deepEqual(m.entries().map(e => e.name), ['DO_NOT_RUN', 'projects', 'about.txt', 'contact.txt']);
  assert.deepEqual(m.entries().map(e => e.kind), ['exec', 'dir', 'file', 'file']);
  assert.deepEqual(m.activate(0), { type: 'dnr' });
  assert.deepEqual(m.activate(at('about.txt')), { type: 'less', path: '/root/about.txt' });
});
test('history and crumbs', () => {
  m.go('/root');
  m.back();
  assert.equal(m.path, '/root/projects');
  assert.ok(m.canForward());
  m.forward();
  assert.equal(m.path, '/root');
  assert.ok(!m.canForward());
  m.go('/root/projects');
  m.up();
  assert.equal(m.path, '/root');
  assert.deepEqual(m.crumbs(), [{ name: '/', path: '/' }, { name: 'root', path: '/root' }]);
  m.up(); m.up();
  assert.equal(m.path, '/');
});
test('move clamps', () => {
  m.move(1); assert.equal(m.selected, 0);
  m.move(-5); assert.equal(m.selected, 0);
  m.move(99); assert.equal(m.selected, 6);
});
test('go to a missing path is ignored', () => {
  m.go('/nope');
  assert.equal(m.path, '/root/projects');
});
