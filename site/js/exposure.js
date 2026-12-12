// How much the visitor has perceived: each discovery counts once, and the wallpaper's eye opens
// with it. Pure apart from the storage passed in (localStorage in the page).

const PROJECT_IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];

export const DISCOVERIES = [
  ...PROJECT_IDS.map(id => `project:${id}`),
  'file:about', 'file:contact', 'file:bashrc',
  'dnr:run', 'dnr:secret', 'vim:trapped', 'launcher',
];

const KEY = 'exposure';
// stage thresholds in discoveries: shut, slit, half, open, perceived (all)
const THRESHOLDS = [0, 2, 6, 10, DISCOVERIES.length];

export function createExposure(storage) {
  const known = new Set(DISCOVERIES);
  let found = new Set();
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? '[]');
    if (Array.isArray(saved)) found = new Set(saved.filter(k => known.has(k)));
  } catch { /* unreadable storage or junk: start fresh */ }
  const listeners = [];

  const save = () => {
    try { storage.setItem(KEY, JSON.stringify([...found])); } catch { /* memory only */ }
  };
  const changed = () => listeners.forEach(fn => fn());

  const e = {
    discover(key) {
      if (!known.has(key) || found.has(key)) return false;
      found.add(key);
      save();
      changed();
      return true;
    },
    level: () => found.size / DISCOVERIES.length,
    stage() {
      let s = 0;
      THRESHOLDS.forEach((t, i) => { if (found.size >= t) s = i; });
      return s;
    },
    reset() {
      found = new Set();
      try { storage.removeItem(KEY); } catch { /* ignore */ }
      changed();
    },
    onChange(fn) { listeners.push(fn); },
  };
  return e;
}
