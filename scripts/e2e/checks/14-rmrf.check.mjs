import { LANDED, WINS, rooted, run } from '../lib.mjs';

const visible = `document.querySelectorAll('.win:not([hidden])').length`;

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 });
  try {
    await b.chord(KEY.Alt, KEY.Enter); // a third window on workspace 1
    await b.until(`${visible} === 3`, 3000);
    await b.chord([KEY.Alt, KEY.Shift], '2'); // and move it to workspace 2
    await b.until(`${visible} === 2`, 2000);
    await b.click(`${WINS}.find(w => w.querySelector('.term')).querySelector('.term')`);
    await run(b, 'rm -rf / --no-preserve-root');

    // sample the window count while it runs: it must go down one window at a time
    const seen = [];
    for (const t0 = Date.now(); Date.now() - t0 < 12000;) { // time-based: the deletion log runs longer on a loaded machine
      const n = await b.eval(visible);
      if (seen.at(-1) !== n) seen.push(n);
      if (await b.eval(`!!document.querySelector('.rmrf')`)) break;
      await b.sleep(40);
    }
    ok(seen.includes(1) && seen.at(-1) === 0, `rmrf: windows close one by one ${JSON.stringify(seen)}`);
    ok(await b.eval(`getComputedStyle(document.querySelector('nav.bar')).visibility`) === 'hidden', 'rmrf: the bar goes too');
    ok(await b.until(`document.querySelector('.rmrf')?.textContent.includes('Kernel panic')`, 6000), 'rmrf: kernel panic');
    ok(await b.until(LANDED, 12000), 'rmrf: back to the landing layout');
    ok(await b.eval(`getComputedStyle(document.querySelector('nav.bar')).visibility`) === 'visible', 'rmrf: the bar is back');
    ok(await b.eval(`document.querySelectorAll('.win').length`) === 2 && !(await b.eval(`[...document.querySelectorAll('.bar .ws')][1].classList.contains('occupied')`)), 'rmrf: the moved window is gone, workspace 2 empty');
    await b.shot(`${shotDir}/14-after-rmrf.png`);
    ok(b.consoleErrors().length === 0, 'rmrf: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
