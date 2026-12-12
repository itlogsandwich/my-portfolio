import { READY, INPUT, LINES, seg, rooted, run, tail } from '../lib.mjs';

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx);
  try {
    ok(await b.eval(`getComputedStyle(${seg('DO_NOT_RUN*')}).color`) === 'rgb(79, 209, 106)', 'shell: executables are green');
    ok(await b.eval(`(() => { const g = document.querySelector('[data-text]'); return g.getAttribute('aria-hidden') === 'true' && g.parentElement.querySelector('.sr-only')?.textContent === 'Barely Surviving'; })()`), 'shell: glitching status hidden from screen readers');

    await b.click(seg('projects/'));
    await b.until(`[...document.querySelectorAll('button.seg')].some(e => e.textContent === 'philip/')`);
    ok((await tail(b, 4)).some(l => l.includes('cd ~/projects && ls')), 'shell: click types cd && ls');
    ok(await b.eval(`document.querySelector('.row .ps').textContent`) === 'root@███:~/projects#', 'shell: prompt follows cd');

    await run(b, 'cd ..');
    await b.keys('cat ab');
    await b.keys([KEY.Tab]);
    ok(await b.eval(`${INPUT}.value`) === 'cat about.txt ', 'shell: Tab completes');
    await b.keys([KEY.Enter]);
    await b.sleep(200);
    ok((await b.eval(LINES)).some(l => l.includes('Writes software')), 'shell: cat prints the file');
    await b.keys([KEY.Up]);
    ok(await b.eval(`${INPUT}.value`) === 'cat about.txt', 'shell: ↑ walks history');
    await b.chord(KEY.Ctrl, 'c');
    await b.sleep(100);
    ok((await tail(b, 1))[0].endsWith('^C'), 'shell: Ctrl+C');

    await run(b, 'help');
    ok(await b.eval(`document.querySelectorAll('button.seg').length`) > 10, 'shell: help is clickable');

    // focus loss: blur, then type
    await b.eval(`document.activeElement.blur()`);
    await b.keys('pwd');
    ok(await b.eval(`${INPUT}.value`) === 'pwd', 'shell: typing after focus loss reaches the prompt');
    await b.keys([KEY.Enter]);

    // link click, then arrow keys still reach the prompt
    await run(b, 'cat ~/contact.txt');
    await b.eval(`(() => { window.open = () => null; document.querySelectorAll('.win.focused .term a').forEach(a => a.addEventListener('click', e => e.preventDefault())); })()`);
    await b.click(`[...document.querySelectorAll('.win.focused .term a')].at(-1)`);
    await b.sleep(150);
    await b.keys([KEY.Up]);
    ok(await b.eval(`${INPUT}.value`) === 'cat ~/contact.txt', 'shell: ↑ after clicking a link walks history');
    await b.keys([KEY.Esc]);
    await b.eval(`${INPUT}.value = ''`);

    await b.chord(KEY.Ctrl, 'l');
    await b.sleep(100);
    ok((await b.eval(LINES)).length === 0, 'shell: Ctrl+L clears');
    ok(await b.until(READY), 'shell: still ready');
    await b.shot(`${shotDir}/02-shell.png`);
    ok(b.consoleErrors().length === 0, 'shell: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
