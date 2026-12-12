import { test } from 'node:test';
import assert from 'node:assert/strict';
import { insert, remove, rects, leaves } from '../site/js/layout.js';

const A = { x: 12, y: 48, w: 1416, h: 840 };

test('one window fills the area', () => assert.deepEqual(rects(insert(null, null, 'a'), A, 6).get('a'), A));

test('second window goes side by side', () => {
  const t = insert(insert(null, null, 'a'), 'a', 'b', A);
  const r = rects(t, A, 6);
  assert.deepEqual(r.get('a'), { x: 12, y: 48, w: 705, h: 840 });
  assert.deepEqual(r.get('b'), { x: 723, y: 48, w: 705, h: 840 });
});

test('a tall target splits vertically', () => {
  let t = insert(insert(null, null, 'a'), 'a', 'b', A);
  t = insert(t, 'b', 'c', rects(t, A, 6).get('b'));
  const r = rects(t, A, 6);
  assert.equal(r.get('b').x, r.get('c').x);
  assert.equal(r.get('c').y, r.get('b').y + r.get('b').h + 6);
  assert.equal(r.get('b').h + 6 + r.get('c').h, A.h);
});

test('remove gives the space back', () => {
  const t = insert(insert(null, null, 'a'), 'a', 'b', A);
  assert.deepEqual(rects(remove(t, 'b'), A, 6).get('a'), A);
  assert.equal(remove(insert(null, null, 'a'), 'a'), null);
});

test('remove in a nested tree keeps the others', () => {
  let t = insert(insert(null, null, 'a'), 'a', 'b', A);
  t = insert(t, 'b', 'c', rects(t, A, 6).get('b'));
  t = remove(t, 'b');
  assert.deepEqual(leaves(t), ['a', 'c']);
  assert.deepEqual(rects(t, A, 6).get('c'), { x: 723, y: 48, w: 705, h: 840 });
});

test('leaves order and immutability', () => {
  const one = insert(null, null, 'a');
  const two = insert(one, 'a', 'b', A);
  assert.deepEqual(leaves(two), ['a', 'b']);
  assert.deepEqual(leaves(one), ['a']);
});
