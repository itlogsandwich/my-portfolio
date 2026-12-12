import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, splitChain, classifyRm } from '../site/js/parse.js';

test('tokenize', () => {
  assert.deepEqual(tokenize(`echo "a b" 'c'`), ['echo', 'a b', 'c']);
  assert.deepEqual(tokenize('  ls   -la '), ['ls', '-la']);
  assert.deepEqual(tokenize(''), []);
  assert.deepEqual(tokenize(`echo ""`), ['echo', '']);
});

test('splitChain', () => {
  assert.deepEqual(splitChain('cd projects && ls'), ['cd projects', 'ls']);
  assert.deepEqual(splitChain('echo "a && b"'), ['echo "a && b"']);
  assert.deepEqual(splitChain('ls &&'), ['ls']);
});

test('classifyRm', () => {
  const c = s => classifyRm(s.split(' '));
  for (const s of ['rm -rf /', 'rm -fr /', 'rm -r -f /', 'rm -r /', 'rm -Rf /', 'rm --recursive --force /'])
    assert.equal(c(s), 'refuse', s);
  for (const s of ['rm -rf / --no-preserve-root', 'rm --no-preserve-root -rf /', 'rm -rf --no-preserve-root /', 'rm -rf /*'])
    assert.equal(c(s), 'nuke', s);
  for (const s of ['rm -f /', 'rm about.txt', 'rm -rf projects', 'rm -f / --no-preserve-root'])
    assert.equal(c(s), 'other', s);
});
