import { LANDED, TERM_INPUT, TERM_LINES, focusTerminal, run } from '../lib.mjs';

export default async function ({ base, launch, KEY, ok, shotDir }) {
  const b = await launch();
  try {
    const t0 = Date.now();
    await b.go(base);
    ok(await b.eval(`!!document.querySelector('.plymouth')`), 'boot: plymouth screen shown');
    ok(await b.eval(`document.activeElement.className`) === 'sink', 'boot: hidden input focused');
    await b.keys('hunter2');
    ok(await b.eval(`document.querySelector('.dots').textContent`) === '•••••••', 'boot: a dot per key');
    await b.keys([KEY.Backspace]);
    ok(await b.eval(`document.querySelector('.dots').textContent.length`) === 6, 'boot: backspace removes a dot');
    await b.keys([KEY.Enter]);
    await b.sleep(200);
    ok(await b.eval(`!document.querySelector('.denied').hidden`), 'boot: ACCESS DENIED shown');
    await b.until(`!!document.querySelector('.boot.log')`);
    await b.keys('zzz'); // fast-forward; must not leak into the shell
    ok(await b.until(LANDED), 'boot: desktop reached');
    ok(Date.now() - t0 < 8000, `boot: first visit to the desktop < 8 s (${Date.now() - t0} ms)`);
    ok(!(await b.eval(TERM_LINES)).some(l => l.includes('zzz')) && !(await b.eval(`${TERM_INPUT}.value`)).includes('z'), 'boot: keys during the log do not leak');
    ok(await b.eval(`localStorage.getItem('rooted')`) === '1', 'boot: returning-visitor flag stored');

    await b.go(base);
    ok(await b.eval(`!!document.querySelector('.boot') && document.querySelector('.boot').textContent.includes('cached exploit')`), 'boot: returning visitor gets the cached exploit line');
    ok(await b.until(LANDED), 'boot: returning visitor reaches the desktop');
    await focusTerminal(b);
    await run(b, 'cd projects');
    await run(b, 'reboot');
    ok(await b.until(`!!document.querySelector('.plymouth')`, 3000), 'boot: reboot replays the full break-in');

    // mouse only: a tap on the empty field adds a dot, a tap elsewhere adds one, a tap on a filled field submits
    await b.click(`document.querySelector('.field')`);
    await b.sleep(100);
    ok(await b.eval(`document.querySelector('.dots').textContent.length`) === 1, 'boot: click on the empty field adds a dot');
    await b.click(`document.querySelector('.caption')`);
    await b.sleep(100);
    ok(await b.eval(`document.querySelector('.dots').textContent.length`) === 2, 'boot: tap elsewhere adds a dot');
    await b.click(`document.querySelector('.field')`);
    ok(await b.until(LANDED), 'boot: click on a filled field submits');
    await focusTerminal(b);
    ok(await b.eval(`document.querySelector('.win.focused .row .ps').textContent`) === 'root@███:~#', 'boot: cwd is ~ after a reboot');
    await b.shot(`${shotDir}/01-shell.png`);
    ok(b.consoleErrors().length === 0, 'boot: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
