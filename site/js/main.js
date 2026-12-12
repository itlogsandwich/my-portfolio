import * as content from './content.js';
import { createDesktop } from './desktop.js';
import { runBoot } from './views/boot.js';
import { buildFs, walk } from './fs.js';
import { runRmrf } from './views/rmrf.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const root = document.getElementById('desktop');

// localStorage can throw (privacy modes); then the full intro just replays.
const isRooted = () => { try { return localStorage.getItem('rooted') === '1'; } catch { return false; } };
const setRooted = on => {
  try { on ? localStorage.setItem('rooted', '1') : localStorage.removeItem('rooted'); } catch { /* ignore */ }
};

const desktop = createDesktop(root, {
  content,
  reduced,
  coarse,
  onLogout: () => {
    setRooted(false);
    boot();
  },
  onLock: async () => {
    desktop.freeze();
    await runBoot(document.body, { mode: 'lock', reduced });
    desktop.resume();
  },
  onRmrf: async ({ print, screen }) => {
    desktop.freeze();
    await runRmrf({ paths: walk(buildFs(content)), print, screen, windows: desktop.windowFrames(), bar: desktop.bar, reduced });
    await boot(); // returning visitor: short path back in
  },
});

// Phones: keep the desktop above the on-screen keyboard (iOS ignores interactive-widget).
window.visualViewport?.addEventListener('resize', () => {
  root.style.height = Math.round(visualViewport.height) + 'px';
  desktop.render();
});

async function boot() {
  desktop.teardown();
  await runBoot(document.body, { mode: isRooted() ? 'returning' : 'full', reduced });
  setRooted(true);
  desktop.start({ landing: true });
}

boot();
