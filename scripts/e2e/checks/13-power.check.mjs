import { LANDED, WINS, rooted, run, focusTerminal } from '../lib.mjs';

const count = `${WINS}.length`;
const menuItem = label => `[...document.querySelectorAll('.power-menu button')].find(e => e.textContent.includes(${JSON.stringify(label)}))`;

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 });
  try {
    await b.chord(KEY.Alt, KEY.Enter);
    await b.until(`${count} === 3`, 3000);
    const titles = await b.eval(`${WINS}.map(w => w.querySelector('.t').textContent)`);
    const focusedBefore = await b.eval(`document.querySelector('.win.focused .t').textContent`);

    await b.click(`document.querySelector('.power-btn')`);
    ok(await b.until(`!!document.querySelector('.power-menu')`, 2000), 'power: menu opens from the bar');
    await b.keys([KEY.Esc]);
    ok(await b.until(`!document.querySelector('.power-menu')`, 2000), 'power: Esc closes the menu');

    await b.click(`document.querySelector('.power-btn')`);
    await b.click(menuItem('Lock'));
    ok(await b.until(`!!document.querySelector('.boot .plymouth')`, 2000), 'power: Lock shows the passphrase screen');
    ok(await b.eval(`${count}`) === 3, 'power: the windows are still there under it');
    await b.shot(`${shotDir}/13-lock.png`);
    await b.keys('secret');
    await b.keys([KEY.Enter]);
    ok(await b.until(`!document.querySelector('.boot')`, 3000), 'power: Enter unlocks (no ACCESS DENIED, no log)');
    ok(JSON.stringify(await b.eval(`${WINS}.map(w => w.querySelector('.t').textContent)`)) === JSON.stringify(titles), 'power: same windows after unlock');
    ok(await b.eval(`document.querySelector('.win.focused .t').textContent`) === focusedBefore, 'power: same focus after unlock');
    ok(await b.until(`!!document.activeElement.closest('.win.focused')`, 2000), 'power: keyboard is back in the focused window');

    // mouse-only lock
    await b.click(`document.querySelector('.power-btn')`);
    await b.click(menuItem('Lock'));
    await b.until(`!!document.querySelector('.boot .plymouth')`, 2000);
    await b.click(`document.querySelector('.field')`);
    await b.click(`document.querySelector('.field')`);
    ok(await b.until(`!document.querySelector('.boot') && ${count} === 3`, 3000), 'power: tapping unlocks too');

    await b.click(`document.querySelector('.power-btn')`);
    await b.click(menuItem('Log out'));
    ok(await b.until(`!!document.querySelector('.plymouth')`, 3000), 'power: Log out replays the break-in');
    await b.keys('x');
    await b.keys([KEY.Enter]);
    ok(await b.until(`!document.querySelector('.denied')?.hidden`, 2000), 'power: … with ACCESS DENIED');
    ok(await b.until(LANDED, 10000) && await b.eval(count) === 2, 'power: … then the landing layout');

    await focusTerminal(b);
    await run(b, 'reboot');
    ok(await b.until(`!!document.querySelector('.plymouth')`, 3000), 'power: the reboot command does the same');
    ok(await b.eval(`localStorage.getItem('rooted')`) === null, 'power: returning-visitor flag cleared');
    ok(b.consoleErrors().length === 0, 'power: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
