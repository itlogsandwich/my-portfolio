import { LINES, LANDED, TERM_INPUT, TERM_LINES, focusTerminal, rooted, run } from '../lib.mjs';

export default async function (ctx) {
  const { ok, shotDir } = ctx;
  const b = await rooted(ctx);
  try {
    await run(b, 'rm -rf /');
    ok((await b.eval(LINES)).slice(-2).join('|') === "rm: it is dangerous to operate recursively on '/'|rm: use --no-preserve-root to override this failsafe", 'rmrf: plain rm -rf / refuses');

    const t0 = Date.now();
    await run(b, 'rm -rf / --no-preserve-root');
    ok((await b.eval(LINES)).some(l => l.startsWith("removed '/root/projects/")), 'rmrf: deletion log');
    ok(await b.until(`document.querySelector('.rmrf')?.textContent.includes('Kernel panic')`, 8000), 'rmrf: kernel panic');
    await b.shot(`${shotDir}/05-panic.png`);
    ok(await b.until(`document.querySelector('.rmrf .restored')?.textContent === 'Subject has restored the filesystem. This incident has been logged.'`, 8000), 'rmrf: restore notice');
    ok(await b.until(LANDED, 8000), `rmrf: back at a fresh desktop (${Date.now() - t0} ms)`);

    await focusTerminal(b);
    await run(b, 'sudo rm -rf / --no-preserve-root');
    await b.sleep(200);
    await b.keys('asdfgh');
    ok(await b.until(LANDED, 8000), 'rmrf: sudo variant runs; keys skip ahead');
    await b.sleep(300);
    ok(!/[asdfgh]/.test(await b.eval(`${TERM_INPUT}.value`)) && !(await b.eval(TERM_LINES)).some(l => /asdf/.test(l)), 'rmrf: mashed keys do not leak');
    ok(b.consoleErrors().length === 0, 'rmrf: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
