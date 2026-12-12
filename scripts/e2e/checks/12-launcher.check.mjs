import { READY, TERM_LINES, WINS, rooted } from '../lib.mjs';

const OPEN = `!!document.querySelector('.launcher')`;
const count = `${WINS}.length`;
const FRAME_TEXT = `(document.querySelector('.win.focused .dnr iframe')?.contentDocument?.body?.innerText ?? '')`;

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 });
  try {
    const before = await b.eval(count);
    await b.chord(KEY.Alt, 'd');
    ok(await b.until(`${OPEN} && document.activeElement === document.querySelector('.launcher input')`, 2000), 'launcher: alt+D opens it with the search focused');
    ok(await b.eval(`document.querySelectorAll('.launcher li').length`) === 12, 'launcher: lists 12 entries');
    await b.keys('str');
    ok(await b.until(`document.querySelector('.launcher li[aria-selected="true"] .label')?.textContent === 'stride-hub'`, 1000), 'launcher: typing ranks stride-hub first');
    ok(!(await b.eval(TERM_LINES)).some(l => l.includes('str')) && await b.eval(`[...document.querySelectorAll('.win .row input')].every(i => !i.value)`), 'launcher: typing never reaches the terminal behind it');
    await b.shot(`${shotDir}/12-launcher.png`);
    await b.keys([KEY.Enter]);
    ok(await b.until(`!${OPEN} && ${count} === ${before + 1} && !!document.querySelector('.win.focused .view.viewer')`, 3000), 'launcher: Enter opens the Stride viewer');
    await b.keys('q');
    await b.until(`${count} === ${before}`, 2000);

    await b.chord(KEY.Alt, 'd');
    await b.until(OPEN, 2000);
    await b.keys('dnr');
    await b.keys([KEY.Enter]);
    ok(await b.until(`${FRAME_TEXT}.includes('Do not perceive me')`, 10000), 'launcher: dnr runs DO_NOT_RUN in a new terminal window');
    await b.keys('q');
    ok(await b.until(`${count} === ${before}`, 3000), 'launcher: and its window closes on quit');

    await b.chord(KEY.Alt, 'd');
    await b.until(OPEN, 2000);
    await b.keys([KEY.Down, KEY.Down]);
    ok(await b.eval(`document.querySelector('.launcher li[aria-selected="true"] .label')?.textContent`) === 'DO_NOT_RUN', 'launcher: ↓ moves the selection');
    await b.keys([KEY.Esc]);
    ok(await b.until(`!${OPEN} && ${count} === ${before}`, 2000), 'launcher: Esc closes without opening anything');
    ok(await b.until(`!!document.activeElement.closest('.win.focused')`, 2000), 'launcher: focus returns to the focused window');

    await b.click(`document.querySelector('.launcher-btn')`);
    ok(await b.until(OPEN, 2000), 'launcher: the bar button opens it');
    await b.click(`[...document.querySelectorAll('.launcher li button')].find(e => e.querySelector('.label').textContent === 'Files')`);
    ok(await b.until(`!${OPEN} && ${count} === ${before + 1} && !!document.querySelector('.win.focused .files')`, 3000), 'launcher: clicking Files opens a Files window');

    await b.click(`document.querySelector('.launcher-btn')`);
    await b.until(OPEN, 2000);
    await b.click(`document.querySelector('.launcher-backdrop')`);
    ok(await b.until(`!${OPEN}`, 2000), 'launcher: clicking outside closes it');
    ok(b.consoleErrors().length === 0, 'launcher: no console errors ' + JSON.stringify(b.consoleErrors()));
    void READY;
  } finally {
    await b.close();
  }
}
