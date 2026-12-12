import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExposure, DISCOVERIES } from '../site/js/exposure.js';

const mem = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};

test('14 discoveries', () => {
  assert.equal(DISCOVERIES.length, 14);
  assert.ok(DISCOVERIES.includes('project:philip') && DISCOVERIES.includes('dnr:secret'));
});

test('starts shut', () => {
  const e = createExposure(mem());
  assert.equal(e.stage(), 0);
  assert.equal(e.level(), 0);
});

test('each discovery counts once; unknown keys ignored', () => {
  const e = createExposure(mem());
  assert.equal(e.discover('project:aurora'), true);
  assert.equal(e.discover('project:aurora'), false);
  assert.equal(e.discover('nope'), false);
  assert.equal(e.level(), 1 / 14);
});

test('stages: 0 shut, ≥2 slit, ≥6 half, ≥10 open, 14 perceived', () => {
  const e = createExposure(mem());
  const upTo = n => DISCOVERIES.slice(0, n).forEach(k => e.discover(k));
  upTo(1); assert.equal(e.stage(), 0);
  upTo(2); assert.equal(e.stage(), 1);
  upTo(6); assert.equal(e.stage(), 2);
  upTo(10); assert.equal(e.stage(), 3);
  upTo(13); assert.equal(e.stage(), 3);
  upTo(14); assert.equal(e.stage(), 4);
});

test('onChange fires for new discoveries only', () => {
  const e = createExposure(mem());
  let calls = 0;
  e.onChange(() => calls++);
  e.discover('launcher');
  e.discover('launcher');
  assert.equal(calls, 1);
  e.reset();
  assert.equal(calls, 2);
});

test('persists and resets', () => {
  const s = mem();
  createExposure(s).discover('launcher');
  const e = createExposure(s);
  assert.equal(e.level(), 1 / 14);
  e.reset();
  assert.equal(createExposure(s).level(), 0);
});

test('broken or junk storage falls back to memory', () => {
  const bad = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } };
  const e = createExposure(bad);
  e.discover('launcher');
  assert.equal(e.level(), 1 / 14);
  const junk = mem();
  junk.setItem('exposure', '{not json');
  assert.equal(createExposure(junk).level(), 0);
  junk.setItem('exposure', '["launcher","evil"]');
  assert.equal(createExposure(junk).level(), 1 / 14);
});
