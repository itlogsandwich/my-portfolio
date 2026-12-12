import { LANDED } from '../lib.mjs';

const coarse = `() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('pointer: coarse') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }`;
const reducedMotion = `() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('prefers-reduced-motion') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }`;
const IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];

export default async function ({ base, launch, KEY, ok, shotDir }) {
  // The phone flow moves to 15-phone.check.mjs with the monocle desktop (plan Task 13).

  const r = await launch();
  try {
    await r.addPreload(reducedMotion);
    await r.go(base);
    await r.keys('x');
    await r.keys(['']);
    const t0 = Date.now();
    ok(await r.until(LANDED, 5000), `reduced motion: Enter → desktop in ${Date.now() - t0} ms`);
    const samples = new Set();
    for (let i = 0; i < 20; i++) { samples.add(await r.eval(`document.querySelector('[data-text]')?.textContent`)); await r.sleep(30); }
    ok(samples.size === 1, 'reduced motion: status does not glitch');
  } finally {
    await r.close();
  }
}
