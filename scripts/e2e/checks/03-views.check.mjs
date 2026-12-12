import { READY, seg, rooted, run } from '../lib.mjs';

const IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx);
  const viewOpen = cls => b.eval(`!!document.querySelector('.view.${cls}')`);
  try {
    for (const id of IDS) {
      await run(b, `open ~/projects/${id}`);
      await b.sleep(400);
      const v = await b.eval(`(() => { const v = document.querySelector('.view.viewer'); if (!v) return null; const i = v.querySelector('img'); return { footer: v.querySelector('.footer').textContent, img: i ? i.complete && i.naturalWidth > 0 : null }; })()`);
      ok(v && v.img === true, `views: ${id} viewer with its image`);
      if (id === 'aurora') ok(v.footer.includes('[w] website') && !v.footer.includes('repo'), 'views: aurora links its website only');
      else if (id === 'philip') ok(v.footer.includes('LINKS RESTRICTED'), 'views: philip links restricted');
      else ok(v.footer.includes('[r] repo'), `views: ${id} links its repo`);
      await b.keys('q');
      await b.sleep(150);
      ok(!(await viewOpen('viewer')) && await b.until(READY, 2000), `views: ${id} q returns to the prompt, no stray q`);
    }

    await run(b, 'cd ~/projects');
    await run(b, 'ls');
    await b.click(seg('stride-hub/'));
    ok(await b.until(`!!document.querySelector('.view.viewer')`, 3000), 'views: clicking a project folder opens it');
    await b.click(`[...document.querySelectorAll('.view .footer button')].find(e => e.textContent === '[q] back')`);
    ok(await b.until(`!document.querySelector('.view')`, 2000), 'views: [q] back with the mouse');
    await run(b, 'cd');

    await b.viewport(1100, 300);
    await run(b, 'open ~/projects/block-deez-chains');
    await b.sleep(500);
    await b.keys('jjj');
    const j = await b.eval(`document.querySelector('.view .body').scrollTop`);
    await b.keys('G');
    const g = await b.eval(`document.querySelector('.view .body').scrollTop`);
    await b.keys('gg');
    const gg = await b.eval(`document.querySelector('.view .body').scrollTop`);
    ok(j > 0 && g > j && gg === 0, `views: j/G/gg scroll (${j}, ${g}, ${gg})`);
    await b.keys([KEY.Esc]);
    await b.sleep(150);
    ok(!(await viewOpen('viewer')), 'views: Esc closes the viewer');
    await b.viewport(1100, 700);

    await run(b, 'less about.txt');
    ok(await viewOpen('less'), 'views: less opens');
    await b.keys('q');
    await b.sleep(150);
    ok(!(await viewOpen('less')), 'views: less q exits');

    for (const [seq, label] of [[[':', 'q', KEY.Enter], ':q'], [[':', 'q', '!', KEY.Enter], ':q!'], [['Z', 'Z'], 'ZZ']]) {
      await run(b, 'vim about.txt');
      await b.keys(seq);
      await b.sleep(150);
      ok(!(await viewOpen('vim')), `views: vim exits via ${label}`);
    }
    await run(b, 'vim about.txt');
    await b.keys([':', 'w', KEY.Enter]);
    await b.sleep(100);
    ok((await b.eval(`document.querySelector('.cmdline').textContent`)).startsWith('E45'), 'views: vim :w → E45');
    await b.chord(KEY.Ctrl, 'c');
    await b.keys([KEY.Esc]);
    await b.sleep(100);
    ok(await b.eval(`!document.querySelector('.vim .note').hidden`), 'views: vim containment note after 3 failures');
    await b.click(`[...document.querySelectorAll('.vim button')].find(e => e.textContent === '[:q]')`);
    ok(await b.until(`!document.querySelector('.view')`, 2000) && await b.until(READY, 2000), 'views: [:q] exits vim');
    await b.shot(`${shotDir}/03-views.png`);
    ok(b.consoleErrors().length === 0, 'views: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
