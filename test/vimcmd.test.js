import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exCommand } from '../site/js/vimcmd.js';

test('exits', () => {
  for (const c of ['q', 'q!', 'qa', 'qa!', 'x', 'quit', ' q ']) assert.equal(exCommand(c, 'a.txt').exit, true, c);
});

test('readonly writes', () => {
  for (const c of ['w', 'wq']) {
    assert.deepEqual(exCommand(c, 'a.txt'),
      { exit: false, error: true, msg: "E45: 'readonly' option is set (add ! to override)" });
  }
  for (const c of ['w!', 'wq!']) {
    assert.deepEqual(exCommand(c, 'a.txt'),
      { exit: false, error: true, msg: '"a.txt" E212: Can\'t open file for writing' });
  }
});

test('unknown', () => assert.deepEqual(exCommand('quit please', 'a'),
  { exit: false, error: true, msg: 'E492: Not an editor command: quit please' }));

test('empty does nothing', () => assert.deepEqual(exCommand('', 'a'), { exit: false }));
