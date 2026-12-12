import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createWM } from '../site/js/wm.js';

const A = { x: 12, y: 48, w: 1416, h: 840 };
let wm;
beforeEach(() => { wm = createWM(); wm.setArea(A); });

test('open focuses the new window and tiles side by side', () => {
  const a = wm.open({ kind: 'terminal', title: 't' });
  const b = wm.open({ kind: 'files', title: 'f' });
  const v = wm.view();
  assert.equal(v.focused, b);
  assert.equal(v.windows.find(w => w.id === a).rect.w, 705);
  assert.equal(v.windows.find(w => w.id === b).focused, true);
  assert.equal(wm.get(a).title, 't');
});

test('close returns focus and space', () => {
  const a = wm.open({ kind: 'terminal' });
  const b = wm.open({ kind: 'files' });
  wm.close(b);
  assert.equal(wm.view().focused, a);
  assert.deepEqual(wm.view().windows[0].rect, A);
  wm.close(a);
  assert.equal(wm.view().focused, null);
  assert.deepEqual(wm.view().windows, []);
});

test('close returns focus to the previously focused window', () => {
  const a = wm.open({ kind: 'terminal' });
  const b = wm.open({ kind: 'files' });
  const c = wm.open({ kind: 'viewer' });
  wm.focus(a);
  wm.focus(c);
  wm.close(c);
  assert.equal(wm.view().focused, a);
  assert.ok(wm.ids().includes(b));
});

test('too small → next empty workspace', () => {
  wm.setArea({ x: 0, y: 0, w: 800, h: 600 });
  for (let i = 0; i < 3; i++) wm.open({ kind: 'terminal' });
  const d = wm.open({ kind: 'terminal' });
  assert.equal(wm.get(d).ws, 2);
  assert.equal(wm.view().active, 2);
});

test('no empty workspace → opens on the active one anyway', () => {
  wm.setArea({ x: 0, y: 0, w: 500, h: 400 });
  for (let n = 1; n <= 5; n++) wm.open({ kind: 'terminal' });
  assert.deepEqual(wm.view().workspaces.map(w => w.occupied), [true, true, true, true, true]);
  const extra = wm.open({ kind: 'terminal' });
  assert.equal(wm.get(extra).ws, wm.view().active);
});

test('focusDir', () => {
  const a = wm.open({ kind: 'terminal' });
  const b = wm.open({ kind: 'files' });
  wm.focusDir('left');
  assert.equal(wm.view().focused, a);
  wm.focusDir('left');
  assert.equal(wm.view().focused, a);
  wm.focusDir('right');
  assert.equal(wm.view().focused, b);
  wm.focusDir('up');
  assert.equal(wm.view().focused, b);
});

test('switchTo, moveTo and the workspaces view', () => {
  const a = wm.open({ kind: 'terminal' });
  const b = wm.open({ kind: 'files' });
  wm.moveTo(b, 3);
  assert.equal(wm.get(b).ws, 3);
  assert.deepEqual(wm.view().workspaces.map(w => w.occupied), [true, false, true, false, false]);
  assert.deepEqual(wm.view().windows.map(w => w.id), [a]);
  wm.switchTo(3);
  assert.equal(wm.view().active, 3);
  assert.equal(wm.view().focused, b);
  wm.focus(a);
  assert.equal(wm.view().active, 1);
});

test('fullscreen and monocle show only the focused window, full area', () => {
  wm.open({ kind: 'terminal' });
  const b = wm.open({ kind: 'files' });
  wm.toggleFullscreen();
  assert.deepEqual(wm.view().windows.map(w => [w.id, w.rect]), [[b, A]]);
  wm.toggleFullscreen();
  assert.equal(wm.view().windows.length, 2);
  wm.setMonocle(true);
  assert.equal(wm.view().windows.length, 1);
  assert.deepEqual(wm.view().tabs.map(t => t.active), [false, true]);
});

test('setTitle', () => {
  const a = wm.open({ kind: 'terminal', title: 'x' });
  wm.setTitle(a, 'terminal — ~/projects');
  assert.equal(wm.view().windows[0].title, 'terminal — ~/projects');
});

test('invariant: random ops never overlap, overflow or lose focus', () => {
  let seed = 42;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let step = 0; step < 300; step++) {
    const ids = wm.ids();
    const op = rnd(5);
    if (op <= 1 || !ids.length) wm.open({ kind: 'terminal' });
    else if (op === 2) wm.close(ids[rnd(ids.length)]);
    else if (op === 3) wm.focus(ids[rnd(ids.length)]);
    else wm.switchTo(1 + rnd(5));
    const v = wm.view();
    const rs = v.windows.map(w => w.rect);
    for (const r of rs) {
      assert.ok(r.x >= A.x && r.y >= A.y && r.x + r.w <= A.x + A.w && r.y + r.h <= A.y + A.h, `inside at ${step}`);
    }
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const p = rs[i], q = rs[j];
      assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `no overlap at ${step}`);
    }
    if (v.windows.length) assert.ok(v.windows.some(w => w.id === v.focused), `focus visible at ${step}`);
    else assert.equal(v.focused, null);
  }
});

test('closing a window that spilled to an empty workspace goes back where it came from', () => {
  wm.setArea({ x: 0, y: 0, w: 800, h: 600 });
  const ids = [0, 1, 2].map(() => wm.open({ kind: 'terminal' }));
  const spilled = wm.open({ kind: 'viewer' });
  assert.equal(wm.view().active, 2);
  wm.close(spilled);
  assert.equal(wm.view().active, 1);
  assert.equal(wm.view().focused, ids[2]);
});

test('a window moved by hand does not pull you back', () => {
  const a = wm.open({ kind: 'terminal' });
  const b = wm.open({ kind: 'files' });
  wm.moveTo(b, 3);
  wm.switchTo(3);
  wm.close(b);
  assert.equal(wm.view().active, 3);
  assert.ok(wm.ids().includes(a));
});

test('monocle tabs list windows on every workspace, so none is unreachable on a phone', () => {
  wm.setArea({ x: 0, y: 0, w: 800, h: 600 });
  for (let i = 0; i < 4; i++) wm.open({ kind: 'terminal' }); // the fourth spills to workspace 2
  wm.setMonocle(true);
  assert.equal(wm.view().tabs.length, 4);
  const away = wm.view().tabs.find(t => wm.get(t.id).ws !== wm.view().active);
  wm.focus(away.id);
  assert.equal(wm.view().focused, away.id);
});
