import { READY, SETTLED, seg } from '../lib.mjs';

const coarse = `() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('pointer: coarse') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }`;
const reducedMotion = `() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('prefers-reduced-motion') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }`;
const IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];

export default async function ({ base, launch, KEY, ok, shotDir }) {
  // A recruiter on a phone: taps only, first visit, every project in < 30 s.
  const b = await launch({ width: 375, height: 740 });
  try {
    await b.addPreload(coarse);
    const t0 = Date.now();
    await b.go(base);
    await b.click(`document.querySelector('.field')`);
    await b.click(`document.querySelector('.field')`);
    ok(await b.until(`!document.querySelector('.boot') && [...document.querySelectorAll('button.seg')].some(e => e.textContent === 'projects/')`, 10000), 'phone: reached the shell by tapping');
    ok(await b.eval(`getComputedStyle(document.querySelector('.art')).display`) === 'none', 'phone: banner art hidden');
    await b.sleep(600);
    await b.click(seg('projects/'));
    await b.until(`[...document.querySelectorAll('button.seg')].some(e => e.textContent === 'philip/')`);
    ok(await b.eval(`document.activeElement !== document.querySelector('.row input')`), 'phone: tapped command does not pop the keyboard');
    let seen = 0;
    for (const id of IDS) {
      await b.until(`!document.querySelector('.view') && !document.querySelector('.row').hidden`, 4000);
      await b.click(seg(`${id}/`));
      if (await b.until(`!!document.querySelector('.view.viewer')`, 4000)) seen++;
      await b.click(`[...document.querySelectorAll('.view .footer button')].find(e => e.textContent === '[q] back')`);
      await b.until(`!document.querySelector('.view')`, 2000);
    }
    ok(seen === 7 && Date.now() - t0 < 30000, `phone: all 7 projects by tapping in ${Date.now() - t0} ms`);
    await b.click(`document.querySelector('.win.focused .term .line')`);
    ok(await b.eval(`document.activeElement === document.querySelector('.row input')`), 'phone: tapping the terminal focuses the prompt');
    await b.shot(`${shotDir}/06-phone.png`);
    ok(b.consoleErrors().length === 0, 'phone: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }

  const r = await launch();
  try {
    await r.addPreload(reducedMotion);
    await r.go(base);
    await r.keys('x');
    await r.keys(['']);
    const t0 = Date.now();
    ok(await r.until(READY, 5000), `reduced motion: Enter → shell in ${Date.now() - t0} ms`);
    await r.until(SETTLED);
    const samples = new Set();
    for (let i = 0; i < 20; i++) { samples.add(await r.eval(`document.querySelector('[data-text]')?.textContent`)); await r.sleep(30); }
    ok(samples.size === 1, 'reduced motion: status does not glitch');
  } finally {
    await r.close();
  }
}
