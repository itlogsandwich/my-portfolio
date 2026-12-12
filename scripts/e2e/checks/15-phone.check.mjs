import { WINS } from '../lib.mjs';

const coarse = `() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => q.includes('pointer: coarse') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }`;
const IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];
const visible = `${WINS}.length`;
const tabs = `[...document.querySelectorAll('.bar .tab')].map(t => t.textContent)`;
const activeTab = `document.querySelector('.bar .tab[aria-current="true"]')?.textContent`;
const item = name => `[...document.querySelectorAll('.win.focused .files .item')].find(e => e.querySelector('.name').textContent === ${JSON.stringify(name)})`;

export default async function ({ base, launch, ok, shotDir }) {
  // A recruiter on a phone: first visit, taps only.
  const b = await launch({ width: 375, height: 740 });
  try {
    await b.addPreload(coarse);
    const t0 = Date.now();
    await b.go(base);
    await b.click(`document.querySelector('.field')`);
    await b.click(`document.querySelector('.field')`);
    ok(await b.until(`!document.querySelector('.boot') && !!document.querySelector('.win.focused .files')`, 10000), 'phone: tapping through the break-in lands on Files');
    ok(await b.eval(visible) === 1, 'phone: one window at a time');
    ok(JSON.stringify(await b.eval(tabs)) === JSON.stringify(['files', 'terminal']) && await b.eval(activeTab) === 'files', `phone: tabs files | terminal, files active ${JSON.stringify(await b.eval(tabs))}`);
    const r = await b.eval(`(() => { const r = document.querySelector('.win.focused').getBoundingClientRect(); return [r.x, r.width]; })()`);
    ok(r[0] === 12 && r[1] === 375 - 24, `phone: the window fills the width ${JSON.stringify(r)}`);

    let seen = 0;
    for (const id of IDS) {
      await b.until(`!!${item(id)}`, 4000);
      await b.click(item(id));
      await b.until(`document.querySelector('.win.focused .files .preview')?.textContent.includes('stack:')`, 2000);
      await b.click(`[...document.querySelectorAll('.win.focused .files .preview button')].find(e => e.textContent === 'open')`);
      const opened = await b.until(`!!document.querySelector('.win.focused .view.viewer')`, 3000);
      ok(opened, `phone: ${id} opens from its preview`);
      if (!opened) break;
      seen++;
      await b.click(`[...document.querySelectorAll('.win.focused .view .footer button')].find(e => e.textContent === '[q] back')`);
      await b.until(`!!document.querySelector('.win.focused .files')`, 3000);
    }
    ok(seen === 7 && Date.now() - t0 < 30000, `phone: all 7 projects opened by tapping in ${Date.now() - t0} ms`);
    ok(await b.eval(`(() => { const g = document.querySelector('.win.focused .files .grid').getBoundingClientRect(); const p = document.querySelector('.win.focused .files .preview').getBoundingClientRect(); return p.top >= g.bottom - 1; })()`), 'phone: the preview sits under the grid');

    await b.click(`[...document.querySelectorAll('.bar .tab')].find(t => t.textContent === 'terminal')`);
    ok(await b.until(`!!document.querySelector('.win.focused .term') && ${visible} === 1`, 2000), 'phone: the terminal tab shows the terminal');
    ok(await b.eval(`document.activeElement !== document.querySelector('.win.focused .row input')`), 'phone: switching tabs does not pop the keyboard');
    await b.click(`[...document.querySelectorAll('.win.focused button.seg')].filter(e => e.textContent === 'projects/').at(-1)`);
    await b.until(`[...document.querySelectorAll('.win.focused button.seg')].some(e => e.textContent === 'philip/')`, 4000);
    ok(await b.eval(`document.activeElement !== document.querySelector('.win.focused .row input')`), 'phone: tapped commands do not pop the keyboard');
    await b.click(`document.querySelector('.win.focused .term .line')`);
    ok(await b.eval(`document.activeElement === document.querySelector('.win.focused .row input')`), 'phone: tapping the terminal focuses the prompt');
    await b.shot(`${shotDir}/15-phone.png`);

    await b.viewport(1100, 740);
    ok(await b.until(`${visible} === 2 && !document.querySelector('.bar .tab')`, 3000), 'phone → desktop width: tiling and workspaces come back');
    await b.viewport(375, 740);
    ok(await b.until(`${visible} === 1 && document.querySelectorAll('.bar .tab').length === 2`, 3000), 'desktop → phone width: monocle again, no window lost');
    ok(b.consoleErrors().length === 0, 'phone: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
