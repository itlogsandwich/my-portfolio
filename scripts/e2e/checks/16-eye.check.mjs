import { LANDED, rooted, run } from '../lib.mjs';

const STAGE = `Number(document.querySelector('.wallpaper svg')?.dataset.stage)`;
const OPEN = `Number(document.querySelector('.wallpaper svg')?.dataset.open)`;
const IRIS = `document.querySelector('.wallpaper .iris')?.getAttribute('transform') ?? ''`;
const BATTERY = `document.querySelector('.battery .sr-only')?.textContent`;
const BAR_EYE = `Number(document.querySelector('.launcher-btn svg')?.dataset.stage)`;
const FAVICON = `(() => { const h = document.querySelector('link[rel="icon"]')?.href ?? ''; const m = decodeURIComponent(h).match(/data-stage="([0-4])"/); return h.startsWith('data:image/svg+xml') && m ? Number(m[1]) : -1; })()`;
const IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];
const reducedMotion = `() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('prefers-reduced-motion') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }`;

export default async function (ctx) {
  const { base, launch, KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 });
  const openProject = async id => { await run(b, `open ~/projects/${id}`); await b.until(`!!document.querySelector('.win.focused .view.viewer')`, 3000); await b.keys('q'); await b.until(`!document.querySelector('.win.focused .view.viewer')`, 2000); };
  try {
    ok(await b.eval(`document.querySelector('.wallpaper').getAttribute('aria-hidden')`) === 'true', 'eye: wallpaper hidden from screen readers');
    ok(await b.eval(STAGE) === 0 && await b.eval(OPEN) === 0, 'eye: a fresh visitor finds it shut');
    ok(await b.eval(BAR_EYE) === 0 && await b.eval(`document.querySelector('.launcher-btn').getAttribute('aria-label')`) === 'Launcher', 'eye: the launcher eye in the bar is shut too, still labelled Launcher');
    await b.shot(`${shotDir}/16-eye-0-shut.png`);

    await openProject('aurora');
    await openProject('philip');
    ok(await b.until(`${STAGE} === 1`, 2000), 'eye: two discoveries open it to a slit');
    ok(await b.until(`${BAR_EYE} === 1`, 2000), 'eye: the bar eye follows the stage');
    ok(await b.until(`${FAVICON} === 1`, 2000), 'eye: so does the tab icon');
    ok(await b.until(`${OPEN} > 0`, 3000), 'eye: the lids actually move');
    await b.go(base);
    await b.until(LANDED, 8000);
    ok(await b.eval(STAGE) === 1, 'eye: remembered after a reload');
    await b.click(`[...document.querySelectorAll('.win:not([hidden])')].find(w => w.querySelector('.term')).querySelector('.term')`);

    for (const id of IDS) await openProject(id);
    ok(await b.until(`${STAGE} === 2`, 2000), 'eye: all seven projects → half open');
    await b.shot(`${shotDir}/16-eye-2-half.png`);
    for (const cmd of ['cat about.txt', 'less contact.txt', 'ls -a']) {
      await run(b, cmd);
      if (cmd.startsWith('less')) { await b.keys('q'); await b.sleep(200); }
    }
    ok(await b.until(`${STAGE} === 3`, 2000), 'eye: about, contact and .bashrc → open');
    await b.shot(`${shotDir}/16-eye-3-open.png`);

    await b.chord(KEY.Alt, 'd');
    await b.until(`!!document.querySelector('.launcher')`, 2000);
    await b.keys([KEY.Esc]);
    await run(b, 'vim about.txt');
    await b.chord(KEY.Ctrl, 'c');
    await b.keys([KEY.Esc, KEY.Esc]);
    await b.until(`!document.querySelector('.win.focused .vim .note')?.hidden`, 2000);
    await b.keys([':', 'q', KEY.Enter]);
    await run(b, './DO_NOT_RUN');
    await b.until(`(document.querySelector('.win.focused .dnr iframe')?.contentDocument?.body?.innerText ?? '').includes('Do not perceive me')`, 10000);
    await b.keys('p');
    ok(await b.until(`${STAGE} === 4`, 3000), 'eye: every discovery → perceived');
    ok(await b.until(`${BATTERY} === 'PERCEIVED'`, 1000), 'eye: the bar says PERCEIVED');
    ok(await b.until(`${BAR_EYE} === 4`, 2000), 'eye: the bar eye is fully open');
    ok(await b.until(`${FAVICON} === 4`, 2000), 'eye: the tab icon too');
    await b.keys('q');
    await b.until(`!document.querySelector('.win.focused .dnr')`, 3000);
    await b.move(200, 800);
    await b.sleep(150);
    const a = await b.eval(IRIS);
    await b.move(1300, 150);
    await b.sleep(150);
    ok(a !== await b.eval(IRIS), `eye: the pupil follows the pointer (${a} → ${await b.eval(IRIS)})`);
    await b.shot(`${shotDir}/16-eye-4-perceived.png`);

    await run(b, 'rm -rf / --no-preserve-root');
    await b.keys('x'); // skip ahead
    ok(await b.until(`${LANDED} && ${STAGE} === 0`, 12000), 'eye: rm -rf / shuts it again');
    ok(await b.eval(BATTERY) !== 'PERCEIVED', 'eye: and the battery is back to normal');
    ok(b.consoleErrors().length === 0, 'eye: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }

  const r = await launch({ width: 1440, height: 900 });
  try {
    await r.addPreload(reducedMotion);
    await r.go(base);
    await r.eval(`(localStorage.setItem('rooted', '1'), localStorage.setItem('exposure', JSON.stringify(${JSON.stringify(['project:aurora', 'project:philip'])})))`);
    await r.go(base);
    await r.until(LANDED, 8000);
    ok(await r.eval(STAGE) === 1 && await r.eval(OPEN) > 0, 'eye (reduced motion): shows its stage at once, no animation');
  } finally {
    await r.close();
  }
}
