import { READY, LINES, seg, rooted, run } from '../lib.mjs';

const FRAME_TEXT = `(document.querySelector('.dnr iframe')?.contentDocument?.body?.innerText ?? '')`;

export default async function (ctx) {
  const { base, launch, KEY, ok, shotDir } = ctx;

  // the WASM page on its own, desktop and phone width
  const s = await launch();
  try {
    await s.go(base + 'do_not_run/');
    ok(await s.until(`document.body.innerText.includes('Do not perceive me')`, 8000), 'dnr: standalone dossier renders');
    ok(await s.eval(`document.activeElement?.id`) === 'grid', 'dnr: grid takes focus');
    await s.keys('2');
    ok(await s.until(`document.body.innerText.includes('borrow checker')`, 3000), 'dnr: 2 switches tab');
    await s.keys('p');
    ok(await s.until(`document.body.innerText.includes('You perceived me')`, 2000), 'dnr: p shows the secret');
    await s.viewport(360, 640);
    await s.go(base + 'do_not_run/');
    ok(await s.until(`document.body.innerText.includes('Do not perceive me') && !document.body.innerText.includes('TOO SMALL')`, 8000), 'dnr: fits a 360 px phone');
  } finally {
    await s.close();
  }

  const b = await rooted(ctx);
  try {
    // the cue can be gone within a frame when the wasm is cached: watch for it appearing
    await b.eval(`(() => { window.__sawLoading = false; new MutationObserver(() => { if (document.querySelector('.dnr .loading')) window.__sawLoading = true; }).observe(document.body, { subtree: true, childList: true }); })()`);
    await run(b, './DO_NOT_RUN');
    ok(await b.until(`!!document.querySelector('.dnr iframe')`, 2000), 'dnr: opens from the shell');
    ok(await b.eval(`window.__sawLoading`), 'dnr: loading cue while it loads');
    ok(await b.until(`${FRAME_TEXT}.includes('Do not perceive me')`, 10000), 'dnr: dossier running');
    await b.sleep(300);
    await b.keys('2');
    const focus = `(() => { const f = document.querySelector('.dnr iframe'); const d = f?.contentDocument; return document.activeElement?.tagName + '.' + document.activeElement?.className + ' | frame: ' + d?.activeElement?.tagName + '#' + d?.activeElement?.id; })()`;
    ok(await b.until(`${FRAME_TEXT}.includes('borrow checker')`, 3000), `dnr: keys work without clicking into it (focus: ${await b.eval(focus)})`);
    await b.keys('l');
    ok(await b.until(`${FRAME_TEXT}.includes('Incident Log') && ${FRAME_TEXT}.includes('cargo build')`, 4000), 'dnr: l → next tab');
    await b.click(`[...document.querySelectorAll('.dnr .footer button')].find(e => e.textContent === '[1]')`);
    ok(await b.until(`${FRAME_TEXT}.includes('Subject Name')`, 3000), 'dnr: [1] button switches tab');
    await b.keys('3');
    ok(await b.until(`${FRAME_TEXT}.includes('cargo build')`, 4000), 'dnr: keyboard still works after a button click');
    await b.shot(`${shotDir}/04-dnr.png`);
    await b.keys('q');
    ok(await b.until(`!document.querySelector('.dnr')`, 2000) && await b.until(READY, 2000), 'dnr: q returns to a focused prompt');

    await b.click(seg('DO_NOT_RUN*'));
    ok(await b.until(`${FRAME_TEXT}.includes('Do not perceive me')`, 10000), 'dnr: clicking DO_NOT_RUN* runs it');
    await b.click(`[...document.querySelectorAll('.dnr .footer button')].find(e => e.textContent === '[q] quit')`);
    ok(await b.until(`!document.querySelector('.dnr')`, 2000) && await b.until(READY, 2000), 'dnr: [q] quit button exits');

    await b.eval(`(() => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('do_not_run') ? Promise.resolve(new Response('', { status: 404 })) : f(u, o); })()`);
    await run(b, './DO_NOT_RUN');
    await b.sleep(300);
    ok((await b.eval(LINES)).at(-1).includes('cannot execute binary file') && await b.until(READY, 2000), 'dnr: missing build → red error, shell usable');
    ok(b.consoleErrors().length === 0, 'dnr: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
