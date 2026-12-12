// The Hyprland-style desktop: Waybar, tiled windows, workspaces and the one keyboard router.
// Window state lives in wm.js; this module only draws it and wires input to it.

import { createWM } from './wm.js';
import { glitch, Rng } from './effects.js';
import { createTerminalApp } from './apps/terminal.js';
import { createViewerApp } from './apps/viewer.js';
import { createFilesApp } from './apps/files.js';
import { launcherEntries } from './launcher.js';
import { openLauncher } from './views/launcher.js';
import { mountWallpaper, mountBarEye } from './wallpaper.js';

const APPS = { terminal: createTerminalApp, viewer: createViewerApp, files: createFilesApp };
const TOP = 48; // bar: 6 px margin + 30 px + 12 px gap
const EDGE = 12;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (cls, text, onClick, label) => {
  const b = el('button', cls, text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
};
/** mod = Alt alone (Ctrl+Alt is AltGr on Windows keyboards: leave it to typing). */
export const isMod = e => e.altKey && !e.ctrlKey && !e.metaKey;

export function createDesktop(root, { content, reduced, coarse, exposure, onLogout, onLock, onRmrf, extraApps = {} }) {
  const apps = { ...APPS, ...extraApps };
  const wm = createWM();
  const open = new Map(); // id → { app, frame, title }
  let enabled = false;
  let lastFocused = null;

  // ---------- DOM ----------
  root.replaceChildren();
  root.classList.add('desktop');
  root.classList.toggle('reduced', reduced);
  const wallpaper = el('div', 'wallpaper');
  wallpaper.setAttribute('aria-hidden', 'true');
  const layer = el('div', 'windows');

  const bar = el('nav', 'bar');
  bar.setAttribute('aria-label', 'Waybar');
  const left = el('div', 'bar-left');
  const launcherBtn = button('launcher-btn', '▐█▌', () => toggleLauncher(), 'Launcher');
  const wsButtons = [1, 2, 3, 4, 5].map(n => button('ws', String(n), () => { wm.switchTo(n); render(); }, `Workspace ${n}`));
  const tabBar = el('div', 'tabs');
  left.append(launcherBtn, ...wsButtons, tabBar);
  const centre = el('div', 'bar-title');
  const right = el('div', 'bar-right');
  const status = content.FASTFETCH.find(([k]) => k === 'Status')?.[1] ?? '';
  const battery = el('span', 'battery');
  const batteryNoise = el('span', 'red', status);
  batteryNoise.setAttribute('aria-hidden', 'true');
  const batterySaid = el('span', 'sr-only', status);
  battery.append('▮▮▯ ', batteryNoise, batterySaid);
  const power = button('power-btn', '⏻', () => togglePower(), 'Power');
  power.setAttribute('aria-haspopup', 'menu');
  const clock = el('span', 'clock');
  right.append(el('span', 'net', '⌁ ███'), battery, power, clock);
  bar.append(left, centre, right);

  const hint = el('div', 'empty-hint');
  const hintButtons = el('div');
  hint.append(hintButtons);

  root.append(wallpaper, layer, hint, bar);
  if (exposure) {
    mountWallpaper(wallpaper, exposure, { reduced, coarse });
    mountBarEye(launcherBtn, exposure, { reduced, coarse });
    // fully perceived: the battery stops pretending
    const battery = () => { batterySaid.textContent = exposure.stage() === 4 ? 'PERCEIVED' : status; };
    exposure.onChange(battery);
    battery();
  }
  const discover = key => exposure?.discover(key);

  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); };
  tick();
  setInterval(tick, 30000);
  if (!reduced) {
    const rng = new Rng(Date.now());
    setInterval(() => {
      const text = batterySaid.textContent;
      batteryNoise.textContent = rng.chance(0.05) ? glitch(text, 0.4, rng) : text;
    }, 33);
  }

  // ---------- windows ----------
  const area = () => ({ x: EDGE, y: TOP, w: root.clientWidth - 2 * EDGE, h: root.clientHeight - TOP - EDGE });

  function openWindow(kind, opts = {}) {
    if (!enabled) return null;
    const id = wm.open({ kind, title: kind });
    const frame = el('section', 'win');
    frame.setAttribute('role', 'region');
    const titleBar = el('div', 'win-title');
    const title = el('span', 't');
    const body = el('div', 'win-body');
    titleBar.append(title, button('win-close', '×', () => closeWindow(id), 'Close window'));
    titleBar.addEventListener('dblclick', () => { wm.focus(id); wm.toggleFullscreen(); render(); });
    frame.append(titleBar, body);
    frame.addEventListener('pointerdown', () => {
      if (wm.view().focused !== id) { wm.focus(id); render(); }
    });
    layer.append(frame);
    const ctx = {
      content, reduced, coarse,
      open: openWindow,
      close: () => closeWindow(id),
      setTitle: t => { wm.setTitle(id, t); render(); },
      isFocused: () => wm.view().focused === id,
      logout: () => onLogout(),
      rmrf: opts2 => onRmrf(opts2),
      discover,
      frameKey,
    };
    const entry = { frame, title, app: null };
    open.set(id, entry);
    render(); // lay the frame out before the app measures anything
    entry.app = apps[kind](body, ctx, opts);
    wm.setTitle(id, entry.app.title ?? kind);
    lastFocused = null; // make render() hand focus to the new window
    render();
    return id;
  }

  function closeWindow(id) {
    const entry = open.get(id);
    if (!entry) return;
    open.delete(id);
    wm.close(id);
    entry.app?.destroy();
    entry.frame.remove();
    render();
  }

  function render() {
    wm.setArea(area());
    const v = wm.view();
    const shown = new Map(v.windows.map(w => [w.id, w]));
    for (const [id, { frame, title }] of open) {
      const w = shown.get(id);
      frame.hidden = !w;
      if (!w) { frame.classList.remove('focused'); continue; }
      Object.assign(frame.style, { left: `${w.rect.x}px`, top: `${w.rect.y}px`, width: `${w.rect.w}px`, height: `${w.rect.h}px` });
      frame.classList.toggle('focused', w.focused);
      frame.setAttribute('aria-label', w.title);
      title.textContent = w.title;
    }
    v.workspaces.forEach((ws, i) => {
      wsButtons[i].classList.toggle('occupied', ws.occupied);
      wsButtons[i].setAttribute('aria-current', String(ws.active));
    });
    centre.textContent = v.windows.find(w => w.focused)?.title ?? '';
    tabBar.replaceChildren(...(monocle.matches ? v.tabs : []).map(t => {
      const b = button('tab', t.title.split(' — ')[0], () => { wm.focus(t.id); render(); });
      b.setAttribute('aria-current', String(t.active));
      return b;
    }));
    hint.hidden = !enabled || v.windows.length > 0;
    if (v.focused !== lastFocused) {
      lastFocused = v.focused;
      open.get(v.focused)?.app?.focus();
    }
  }

  function setHints(list) {
    hintButtons.replaceChildren(...list.map(([label, fn]) => button('hint-btn', label, fn)));
  }
  setHints([
    ['alt+Enter terminal', () => openWindow('terminal')],
    ['alt+E files', () => openWindow('files')],
    ['alt+D launcher', () => toggleLauncher()],
  ]);

  /** Opens what a launcher entry (or anything else) asks for. */
  function runAction(action) {
    switch (action.type) {
      case 'terminal': return openWindow('terminal');
      case 'files': return openWindow('files', { path: action.path });
      case 'viewer': return openWindow('viewer', { project: action.project });
      case 'dnr': return openWindow('terminal', { run: './DO_NOT_RUN', closeOnExit: true });
      case 'less': return openWindow('terminal', { run: `less ${action.path}`, closeOnExit: true });
      default: return null;
    }
  }

  /** Power menu under the bar's ⏻: Lock keeps the session; Log out / Reboot replay the break-in. */
  function togglePower() {
    if (!enabled) return;
    if (api.modal) { api.modal.close(); return; }
    const menu = el('div', 'power-menu');
    menu.setAttribute('role', 'menu');
    const close = () => {
      if (!menu.isConnected) return;
      menu.remove();
      document.removeEventListener('pointerdown', outside, true);
      api.modal = null;
      lastFocused = null;
      render();
    };
    const outside = e => { if (!menu.contains(e.target) && e.target !== power) close(); };
    const item = (label, fn) => {
      const b = button('power-item', label, () => { close(); fn(); });
      b.setAttribute('role', 'menuitem');
      return b;
    };
    menu.append(item('Lock', () => onLock()), item('Log out', () => onLogout()), item('Reboot', () => onLogout()));
    root.append(menu);
    document.addEventListener('pointerdown', outside, true);
    menu.querySelector('button').focus();
    api.modal = {
      close,
      key(e) {
        if (e.key === 'Escape') { e.preventDefault(); close(); return true; }
        const items = [...menu.querySelectorAll('button')];
        const i = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
          return true;
        }
        return false; // Enter/Space activate the focused item natively
      },
    };
  }

  // Phones and narrow windows: one window at a time (monocle), tabs in the bar instead of 1–5.
  const monocle = matchMedia('(max-width: 759px)');
  const applyMode = () => {
    wm.setMonocle(monocle.matches);
    root.classList.toggle('monocle', monocle.matches);
    render();
  };
  monocle.addEventListener('change', applyMode);

  const entries = launcherEntries(content);
  function toggleLauncher() {
    if (!enabled) return;
    if (api.modal) { api.modal.close(); return; }
    api.modal = openLauncher(root, entries, {
      onPick: entry => runAction(entry.action),
      onClose: () => {
        api.modal = null;
        lastFocused = null; // hand focus back to the focused window
        render();
      },
    });
    discover('launcher');
  }

  // ---------- keyboard ----------
  const focusedId = () => wm.view().focused;

  /** mod+… bindings. Returns true when the key was a binding. */
  function binding(e) {
    const digit = /^Digit([1-5])$/.exec(e.code);
    if (digit) {
      const n = Number(digit[1]);
      if (e.shiftKey) { if (focusedId()) wm.moveTo(focusedId(), n); } else wm.switchTo(n);
      render();
      return true;
    }
    const dirs = { KeyH: 'left', ArrowLeft: 'left', KeyL: 'right', ArrowRight: 'right', KeyK: 'up', ArrowUp: 'up', KeyJ: 'down', ArrowDown: 'down' };
    if (dirs[e.code]) { wm.focusDir(dirs[e.code]); render(); return true; }
    const action = api.bindings[e.code] ?? (e.key === 'Enter' ? api.bindings.Enter : undefined); // NumpadEnter too
    if (action) { action(); return true; }
    return false;
  }

  function route(e) {
    // Alt+←/→ is the browser's back/forward and Alt+letters open its menus: an Alt combo we
    // don't use must still never reach the browser (modal open, lock screen, boot, panic).
    if (!enabled) { if (isMod(e)) e.preventDefault(); return; }
    if (api.modal) { if (!api.modal.key(e) && isMod(e)) e.preventDefault(); return; }
    if (isMod(e)) {
      if (e.key === 'Alt' || binding(e)) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    open.get(focusedId())?.app?.key(e);
  }

  /** Keys typed inside DO_NOT_RUN's iframe: only the desktop's mod+… bindings matter. */
  function frameKey(e) {
    if (enabled && isMod(e) && binding(e)) { e.preventDefault(); e.stopPropagation(); }
  }

  document.addEventListener('keydown', route, true);
  addEventListener('resize', () => render());

  const api = {
    wm,
    open: openWindow,
    close: closeWindow,
    render,
    setHints,
    modal: null, // a launcher or menu that takes every key while open
    runAction,
    onPower: null,
    bindings: {
      Enter: () => openWindow('terminal'),
      KeyE: () => openWindow('files'),
      KeyD: () => toggleLauncher(),
      KeyQ: () => { if (focusedId()) closeWindow(focusedId()); },
      KeyF: () => { wm.toggleFullscreen(); render(); },
    },
    focusedApp: () => open.get(focusedId())?.app,
    windowFrames: () => [...open.values()].map(o => o.frame),
    bar,
    root,
    start({ landing = true } = {}) {
      enabled = true;
      root.hidden = false;
      bar.style.visibility = ''; // rm -rf hides it
      render();
      if (landing) api.landing();
    },
    /** Workspace 1: terminal (banner + ls) | Files at ~/projects, Files focused. */
    landing() {
      if (monocle.matches) {
        // phones: Files first (recruiters tap folders), the terminal as the second tab
        const files = openWindow('files', { path: '/root/projects' });
        openWindow('terminal', { autoLs: true });
        wm.focus(files);
        render();
        return;
      }
      openWindow('terminal', { autoLs: true });
      openWindow('files', { path: '/root/projects' });
    },
    teardown() {
      api.modal?.close();
      for (const id of [...open.keys()]) closeWindow(id);
      enabled = false;
      wm.switchTo(1);
      render();
    },
    /** Stop taking input (the panic and the boot run over the desktop). */
    freeze() { api.modal?.close(); enabled = false; },
    /** After the lock screen: input back, focus back to the focused window. */
    resume() {
      enabled = true;
      lastFocused = null;
      render();
    },
    get enabled() { return enabled; },
  };
  applyMode();
  return api;
}
