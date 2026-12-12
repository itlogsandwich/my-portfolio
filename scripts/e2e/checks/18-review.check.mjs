// Regression checks for the final review's findings (keys reaching the wrong place, a11y).
import { READY, LINES, WINS, rooted, run } from '../lib.mjs';

const filesWin = `${WINS}.find(w => w.querySelector('.files'))`;
const termWin = `${WINS}.find(w => w.querySelector('.term'))`;

export default async function (ctx) {
  const { KEY, ok } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 });
  try {
    ok(await b.eval(`document.querySelector('.win.focused .term [aria-live="polite"]') !== null`), 'review: terminal output is a live region for screen readers');

    // 1. Alt+arrow with a modal open must not navigate the page (push an entry so "back" has somewhere to go)
    await b.eval(`history.pushState({}, '', location.pathname + '?pushed')`);
    const url = await b.eval('location.href');
    await b.chord(KEY.Alt, 'd');
    await b.until(`!!document.querySelector('.launcher')`, 2000);
    await b.chord(KEY.Alt, KEY.Left);
    await b.sleep(400);
    ok(await b.eval('location.href') === url, 'review: alt+← with the launcher open does not navigate');
    await b.keys([KEY.Esc]);
    await b.click(`document.querySelector('.power-btn')`);
    await b.until(`!!document.querySelector('.power-menu')`, 2000);
    await b.chord(KEY.Alt, KEY.Right);
    await b.sleep(400);
    ok(await b.eval('location.href') === url, 'review: alt+→ with the power menu open does not navigate');
    await b.keys([KEY.Esc]);

    // 2. typing on an empty workspace must not reach a hidden window
    await b.click(`${termWin}.querySelector('.term')`);
    await b.until(READY, 2000);
    await b.chord(KEY.Alt, '2');
    await b.until(`document.querySelector('.bar .ws[aria-current="true"]')?.textContent === '2'`, 2000);
    await b.keys('echo leaked');
    await b.keys([KEY.Enter]);
    await b.chord(KEY.Alt, '1');
    await b.sleep(300);
    ok(!(await b.eval(`${termWin}.textContent`)).includes('leaked'), 'review: keys on an empty workspace do not reach hidden windows');

    // 3. DO_NOT_RUN loading must not steal focus from the window you switched to
    await b.click(`${termWin}.querySelector('.term')`);
    await b.until(READY, 2000);
    await b.keys('./DO_NOT_RUN');
    await b.keys([KEY.Enter]);
    await b.click(`${filesWin}.querySelector('.grid')`);
    await b.sleep(3000);
    ok(await b.eval(`!!document.activeElement.closest('.win.focused .files')`), 'review: a loading DO_NOT_RUN does not steal focus from Files');
    await b.click(`${termWin}.querySelector('.view')`);
    await b.keys('q');
    await b.until(`!document.querySelector('.dnr')`, 3000);

    // 6. Files: Enter on its own button activates the button, not the grid selection
    await b.click(`[...${filesWin}.querySelectorAll('.item')].find(e => e.querySelector('.name').textContent === 'stride-hub')`);
    await b.until(`${filesWin}.querySelector('.preview')?.textContent.includes('Stride')`, 2000);
    const n = await b.eval(`${WINS}.length`);
    await b.eval(`[...${filesWin}.querySelectorAll('.preview button')].find(e => e.textContent === 'open').focus()`);
    await b.keys([KEY.Enter]);
    ok(await b.until(`${WINS}.length === ${n + 1} && !!document.querySelector('.win.focused .view.viewer')`, 3000), 'review: Enter on Files\' open button opens the viewer');
    ok(await b.eval(`[...${filesWin}.querySelectorAll('.crumb')].map(c => c.textContent).join(' ')`) === '/ root projects', 'review: … and does not enter the selected folder');
    void LINES; void run;
    ok(b.consoleErrors().length === 0, 'review: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
