import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLYPHS, Rng, decrypt, redaction, glitch } from '../site/js/effects.js';

test('decrypt zero is all glyphs', () => {
  const out = [...decrypt('Barely Surviving', 0, new Rng(1))];
  assert.equal(out.length, 16);
  assert.equal(out[6], ' ');
  assert.ok(out.filter(c => c !== ' ').every(c => GLYPHS.includes(c)));
});
test('decrypt one is exact', () => assert.equal(decrypt('Hansen', 1, new Rng(1)), 'Hansen'));
test('decrypt half reveals prefix', () => assert.ok(decrypt('abcdef', 0.5, new Rng(1)).startsWith('abc')));
test('decrypt handles multibyte', () => assert.equal([...decrypt('█░x', 0.4, new Rng(1))].length, 3));
test('redaction keeps length', () => {
  const r = new Rng(7);
  assert.equal(redaction(5, false, r), '█████');
  assert.equal([...redaction(5, true, r)].length, 5);
});
test('glitch keeps length and spaces', () => {
  const out = [...glitch('a b c', 1, new Rng(3))];
  assert.equal(out.length, 5);
  assert.equal(out[1], ' ');
});
test('rng zero seed is not stuck', () => { const r = new Rng(0); assert.notEqual(r.next(), r.next()); });
