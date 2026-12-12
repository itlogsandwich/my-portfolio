// A recruiter on a laptop, mouse only, first visit: every project's preview within 30 s.
const IDS = ['phantom-route', 'stride-hub', 'click-dat', 'nix-files', 'block-deez-chains', 'aurora', 'philip'];
const item = name => `[...document.querySelectorAll('.win:not([hidden]) .files .item')].find(e => e.querySelector('.name').textContent === ${JSON.stringify(name)})`;

export default async function ({ base, launch, ok, shotDir }) {
  const b = await launch({ width: 1440, height: 900 });
  try {
    const t0 = Date.now();
    await b.go(base);
    await b.click(`document.querySelector('.field')`);
    await b.click(`document.querySelector('.field')`);
    ok(await b.until(`!document.querySelector('.boot') && !!document.querySelector('.win.focused .files')`, 10000), 'recruiter: two clicks get past the lock screen');
    const titles = [];
    for (const id of IDS) {
      await b.click(item(id));
      await b.until(`document.querySelector('.win:not([hidden]) .files .preview')?.textContent.includes('stack:')`, 2000);
      titles.push(await b.eval(`document.querySelector('.win:not([hidden]) .files .preview .ptitle')?.textContent`));
    }
    ok(titles.length === 7 && new Set(titles).size === 7, `recruiter: seven distinct previews ${JSON.stringify(titles)}`);
    ok(Date.now() - t0 < 30000, `recruiter: all of it in ${Date.now() - t0} ms (< 30 s)`);
    await b.shot(`${shotDir}/17-recruiter.png`);
    ok(b.consoleErrors().length === 0, 'recruiter: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
