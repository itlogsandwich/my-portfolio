// Window-manager state for the Hyprland-style desktop. Pure: no DOM. The desktop renders view().

import { insert, remove, rects, leaves } from './layout.js';

export function createWM({ workspaces = 5, gap = 6, minW = 360, minH = 220 } = {}) {
  const spaces = Array.from({ length: workspaces + 1 }, () => ({ tree: null, focused: null, history: [], fullscreen: false }));
  const windows = new Map();
  let active = 1;
  let monocle = false;
  let area = { x: 0, y: 0, w: 1280, h: 800 };
  let next = 1;

  const tiles = s => rects(s.tree, area, gap);
  const fits = r => r.w >= minW && r.h >= minH;

  function focusIn(s, id) {
    if (s.focused && s.focused !== id) s.history = [...s.history.filter(h => h !== s.focused), s.focused];
    s.focused = id;
  }

  function detach(id) {
    const w = windows.get(id);
    const s = spaces[w.ws];
    s.tree = remove(s.tree, id);
    s.history = s.history.filter(h => h !== id);
    if (s.focused === id) {
      s.focused = s.history.pop() ?? leaves(s.tree)[0] ?? null;
      s.fullscreen = false;
    }
  }

  function attach(id, n) {
    const s = spaces[n];
    const target = s.focused ?? leaves(s.tree).at(-1) ?? null;
    s.tree = insert(s.tree, target, id, target ? tiles(s).get(target) : area);
    s.fullscreen = false;
    focusIn(s, id);
    windows.get(id).ws = n;
  }

  const wm = {
    setArea(a) { area = { ...a }; },
    setMonocle(on) { monocle = on; },

    open({ kind, title = kind } = {}) {
      const id = `w${next++}`;
      windows.set(id, { id, kind, title, ws: active });
      let n = active;
      const s = spaces[active];
      if (!monocle && s.tree) {
        const target = s.focused ?? leaves(s.tree).at(-1);
        const trial = rects(insert(s.tree, target, id, tiles(s).get(target)), area, gap);
        if (!fits(trial.get(id)) || !fits(trial.get(target))) {
          const empty = spaces.findIndex((sp, i) => i > 0 && !sp.tree);
          if (empty > 0) n = empty;
        }
      }
      attach(id, n);
      if (n !== active) windows.get(id).from = active; // spilled: closing it should bring you back
      active = n;
      return id;
    },

    close(id) {
      const w = windows.get(id);
      if (!w) return;
      detach(id);
      windows.delete(id);
      if (w.from && w.ws === active && !spaces[active].tree) active = w.from;
    },

    focus(id) {
      const w = windows.get(id);
      if (!w) return;
      focusIn(spaces[w.ws], id);
      active = w.ws;
    },

    focusDir(dir) {
      const s = spaces[active];
      if (!s.focused) return;
      const r = tiles(s);
      const cur = r.get(s.focused);
      const cx = c => c.x + c.w / 2;
      const cy = c => c.y + c.h / 2;
      const ahead = {
        left: c => c.x + c.w <= cur.x,
        right: c => c.x >= cur.x + cur.w,
        up: c => c.y + c.h <= cur.y,
        down: c => c.y >= cur.y + cur.h,
      }[dir];
      let best = null;
      let bestD = Infinity;
      for (const [id, c] of r) {
        if (id === s.focused || !ahead(c)) continue;
        const d = Math.hypot(cx(c) - cx(cur), cy(c) - cy(cur));
        if (d < bestD) { best = id; bestD = d; }
      }
      if (best) focusIn(s, best);
    },

    switchTo(n) {
      if (n >= 1 && n <= workspaces) active = n;
    },

    moveTo(id, n) {
      const w = windows.get(id);
      if (!w || n < 1 || n > workspaces || w.ws === n) return;
      detach(id);
      attach(id, n);
      delete windows.get(id).from;
    },

    toggleFullscreen() {
      const s = spaces[active];
      if (s.focused) s.fullscreen = !s.fullscreen;
    },

    setTitle(id, title) {
      const w = windows.get(id);
      if (w) w.title = title;
    },

    get: id => windows.get(id),
    ids: () => [...windows.keys()],

    view() {
      const s = spaces[active];
      const order = leaves(s.tree);
      const solo = (monocle || s.fullscreen) && s.focused;
      const r = solo ? new Map([[s.focused, { ...area }]]) : tiles(s);
      return {
        active,
        focused: s.focused,
        windows: order.filter(id => r.has(id)).map(id => ({ ...windows.get(id), rect: r.get(id), focused: id === s.focused })),
        workspaces: spaces.slice(1).map((sp, i) => ({ n: i + 1, active: i + 1 === active, occupied: !!sp.tree })),
        // Monocle (phones) has no workspace buttons: its tabs must reach windows on every workspace.
        tabs: (monocle ? spaces.slice(1).flatMap(sp => leaves(sp.tree)) : order)
          .map(id => ({ id, title: windows.get(id).title, active: id === s.focused })),
      };
    },
  };
  return wm;
}
