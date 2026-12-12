import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as content from '../site/js/content.js';
import { launcherEntries, filterEntries } from '../site/js/launcher.js';

const all = launcherEntries(content);

test('entries in order', () => {
  assert.deepEqual(all.map(e => e.label), ['Terminal', 'Files', 'DO_NOT_RUN',
    'phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip', 'About', 'Contact']);
  assert.deepEqual(all[1].action, { type: 'files', path: '/root/projects' });
  assert.deepEqual(all.at(-1).action, { type: 'less', path: '/root/contact.txt' });
  assert.equal(all.find(e => e.label === 'stride-hub').hint, 'Rust · Tauri');
});
test('empty query lists everything in order', () => assert.equal(filterEntries(all, '').length, 12));
test('prefix first', () => assert.equal(filterEntries(all, 'str')[0].label, 'stride-hub'));
test('case-insensitive subsequence', () => assert.equal(filterEntries(all, 'dnr')[0].label, 'DO_NOT_RUN'));
test('word start beats subsequence', () => assert.equal(filterEntries(all, 'chains')[0].label, 'block-deez-chains'));
test('hint matches rank last', () => {
  const r = filterEntries(all, 'tauri');
  assert.equal(r[0].label, 'stride-hub');
  assert.ok(filterEntries(all, 'te')[0].label === 'Terminal');
});
test('no match', () => assert.deepEqual(filterEntries(all, 'zzzz'), []));
test('aurora opens its viewer', () => assert.equal(all.find(e => e.label === 'aurora').action.project.id, 'aurora'));
