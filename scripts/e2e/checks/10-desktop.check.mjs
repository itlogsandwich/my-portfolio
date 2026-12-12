import { READY, LINES, WINS, rooted, run } from '../lib.mjs';

const count = `${WINS}.length`;
const focusedTitle = `document.querySelector('.win.focused .win-title .t')?.textContent`;
const FRAME_TEXT = `(document.querySelector('.win.focused .dnr iframe')?.contentDocument?.body?.innerText ?? '')`;
const activeWs = `document.querySelector('.bar .ws[aria-current="true"]')?.textContent`;

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 });
  const alt = k => b.chord(KEY.Alt, k);
  try {
    // start from one terminal: close the landing's Files window
    await b.click(`${WINS}.find(w => w.querySelector('.files')).querySelector('.win-close')`);
    await b.until(`${count} === 1 && ${READY}`, 3000);
    ok(await b.eval(`!!document.querySelector('nav.bar')`), 'desktop: Waybar present');
    ok(await b.eval(activeWs) === '1', 'desktop: workspace 1 active');
    ok(await b.eval(`!!document.querySelector('.win.focused .term')`), 'desktop: a focused terminal window');
    ok((await b.eval(LINES)).some(l => l.includes('WM: Hyprland')), 'desktop: banner says WM: Hyprland');
    const before = await b.eval(count);

    await alt(KEY.Enter);
    ok(await b.until(`${count} === ${before + 1} && ${READY}`, 4000), 'desktop: alt+Enter opens a focused terminal');
    const rects = await b.eval(`${WINS}.map(w => { const r = w.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })`);
    ok(rects.length >= 2 && rects.every(r => r[1] === 48) && rects[0][0] < rects[1][0], `desktop: tiled side by side ${JSON.stringify(rects)}`);
    ok(await b.eval(`getComputedStyle(document.querySelector('.win.focused')).borderTopColor`) === 'rgb(224, 38, 43)', 'desktop: focused window has a red border');

    await b.keys('echo second');
    await b.keys([KEY.Enter]);
    await b.sleep(200);
    ok((await b.eval(LINES)).includes('second'), 'desktop: typing goes to the focused window');
    ok(!(await b.eval(`${WINS}[0].textContent.includes('echo second')`)), 'desktop: the other window got nothing');

    await b.click(`${WINS}[0].querySelector('.term')`);
    ok(await b.until(`${WINS}[0].classList.contains('focused')`, 2000), 'desktop: clicking a window focuses it');
    await alt('l');
    ok(await b.until(`${WINS}[1].classList.contains('focused')`, 2000), 'desktop: alt+l focuses right');
    await alt('h');
    ok(await b.until(`${WINS}[0].classList.contains('focused')`, 2000), 'desktop: alt+h focuses left');
    const url = await b.eval('location.href');
    await alt(KEY.Left);
    await b.sleep(300);
    ok(await b.eval('location.href') === url, 'desktop: alt+← does not navigate the page');

    await alt('2');
    ok(await b.until(`${activeWs} === '2' && ${count} === 0`, 2000), 'desktop: alt+2 shows an empty workspace');
    ok(await b.eval(`!document.querySelector('.empty-hint').hidden`), 'desktop: empty workspace shows the hint');
    await b.click(`[...document.querySelectorAll('.empty-hint button')].find(e => e.textContent.includes('terminal'))`);
    ok(await b.until(`${count} === 1 && ${READY}`, 4000), 'desktop: hint button opens a terminal');
    const occ = await b.eval(`[...document.querySelectorAll('.bar .ws')].map(w => w.classList.contains('occupied'))`);
    ok(occ[0] && occ[1], 'desktop: bar marks 1 and 2 occupied');
    await b.click(`[...document.querySelectorAll('.bar .ws')].find(w => w.textContent === '1')`);
    ok(await b.until(`${activeWs} === '1'`, 2000), 'desktop: clicking workspace 1 switches');

    await b.chord([KEY.Alt, KEY.Shift], '3');
    ok(await b.until(`[...document.querySelectorAll('.bar .ws')][2].classList.contains('occupied')`, 2000), 'desktop: alt+Shift+3 moves the window to 3');
    const n1 = await b.eval(count);
    await alt('f');
    ok(await b.until(`${count} === 1`, 2000), 'desktop: alt+F full-screen shows one window');
    await alt('f');
    ok(await b.until(`${count} === ${n1}`, 2000), 'desktop: alt+F again restores the tiling');

    await alt(KEY.Enter);
    await b.until(READY, 4000);
    const n2 = await b.eval(count);
    await alt('q');
    ok(await b.until(`${count} === ${n2 - 1}`, 2000), 'desktop: alt+Q closes the focused window');
    await alt(KEY.Enter);
    await b.until(READY, 4000);
    await b.click(`document.querySelector('.win.focused .win-close')`);
    ok(await b.until(`${count} === ${n2 - 1}`, 2000), 'desktop: the × button closes');

    await b.click(`${WINS}[0].querySelector('.term')`);
    await b.until(READY, 3000);
    const n3 = await b.eval(count);
    await run(b, 'open ~/projects/aurora');
    ok(await b.until(`${count} === ${n3 + 1} && !!document.querySelector('.win.focused .view.viewer')`, 3000), 'desktop: open tiles a viewer window');
    ok((await b.eval(focusedTitle) ?? '').includes('viewer'), 'desktop: viewer window title');
    await b.keys('q');
    ok(await b.until(`${count} === ${n3} && ${READY}`, 3000), 'desktop: q closes only the viewer and focus returns');

    await alt(KEY.Enter);
    await b.until(READY, 4000);
    const other = await b.eval(`${WINS}.find(w => !w.classList.contains('focused')).textContent.length`);
    await run(b, 'less about.txt');
    ok(await b.eval(`!!document.querySelector('.win.focused .view.less')`), 'desktop: less runs inside the terminal window');
    await b.keys('q');
    ok(await b.until(READY, 2000), 'desktop: less q returns to that prompt');
    await run(b, 'vim about.txt');
    await b.keys([':', 'q', KEY.Enter]);
    ok(await b.until(READY, 2000), 'desktop: vim :q returns to that prompt');
    await run(b, './DO_NOT_RUN');
    ok(await b.until(`${FRAME_TEXT}.includes('Do not perceive me')`, 10000), 'desktop: DO_NOT_RUN runs inside the terminal window');
    await alt('h');
    ok(await b.until(`!document.querySelector('.win.focused .dnr')`, 2000), 'desktop: alt+h works from inside DO_NOT_RUN');
    await alt('l');
    await b.until(`!!document.querySelector('.win.focused .dnr')`, 2000);
    await b.keys('q');
    ok(await b.until(READY, 3000), 'desktop: DO_NOT_RUN q returns to that prompt');
    ok(await b.eval(`${WINS}.find(w => !w.classList.contains('focused')).textContent.length`) === other, 'desktop: the other window was untouched');
    await b.shot(`${shotDir}/10-desktop.png`);

    const n4 = await b.eval(count);
    await run(b, 'exit');
    ok(await b.until(`${count} === ${n4 - 1}`, 2000), 'desktop: exit closes that terminal window');
    ok(b.consoleErrors().length === 0, 'desktop: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
