import { READY, WINS, rooted } from '../lib.mjs';

const FILES = `document.querySelector('.win.focused .files')`;
const item = name => `[...${FILES}.querySelectorAll('.item')].find(e => e.querySelector('.name').textContent === ${JSON.stringify(name)})`;
const crumbs = `[...${FILES}.querySelectorAll('.crumb')].map(c => c.textContent).join(' ')`;
const count = `${WINS}.length`;
const FRAME_TEXT = `(document.querySelector('.win.focused .dnr iframe')?.contentDocument?.body?.innerText ?? '')`;

export default async function (ctx) {
  const { KEY, ok, shotDir } = ctx;
  const b = await rooted(ctx, { width: 1440, height: 900 }, { terminal: false });
  try {
    const layout = await b.eval(`${WINS}.map(w => [!!w.querySelector('.term'), !!w.querySelector('.files'), w.classList.contains('focused'), Math.round(w.getBoundingClientRect().x)])`);
    ok(layout.length === 2 && layout[0][0] && layout[1][1] && layout[1][2] && layout[0][3] < layout[1][3], `files: landing = terminal | Files (focused) ${JSON.stringify(layout)}`);
    ok(await b.eval(`document.querySelector('.win.focused .win-title .t').textContent`) === 'files — ~/projects', 'files: title');
    await b.sleep(1500); // let the terminal's automatic ls finish
    ok(await b.eval(`!!document.activeElement.closest('.win.focused')`), 'files: keyboard focus stays in the focused window after the landing ls');
    ok(await b.eval(`${FILES}.querySelectorAll('.item').length`) === 7 && await b.eval(crumbs) === '/ root projects', 'files: 7 projects in ~/projects');

    await b.click(item('stride-hub'));
    ok(await b.until(`${FILES}.querySelector('.preview img')?.naturalWidth > 0 && ${FILES}.querySelector('.preview').textContent.includes('Stride')`, 3000), 'files: single click previews Stride with its screenshot');
    ok(await b.eval(`[...${FILES}.querySelectorAll('.preview a')].some(a => a.textContent.includes('repo') && a.href.includes('stride-hub'))`), 'files: preview links the repo');
    await b.click(`[...${FILES}.querySelectorAll('.preview button')].find(e => e.textContent.includes('open'))`);
    ok(await b.until(`${count} === 3 && !!document.querySelector('.win.focused .view.viewer')`, 3000), 'files: open → viewer window tiled');
    await b.keys('q');
    await b.until(`${count} === 2`, 2000);

    await b.click(`[...document.querySelectorAll('.win:not([hidden])')].find(w => w.querySelector('.files')).querySelector('.grid')`);
    await b.until(`!!${FILES}`, 2000);
    await b.click(item('aurora'), { double: true });
    ok(await b.until(`${crumbs} === '/ root projects aurora'`, 2000), 'files: double-click enters a project folder');
    ok(await b.eval(`${FILES}.querySelector('.preview').textContent.includes('SKLoud Aurora')`), 'files: preview follows the folder you are in');
    await b.keys([KEY.Backspace]);
    ok(await b.until(`${crumbs} === '/ root projects'`, 2000), 'files: Backspace goes up');
    await b.click(item('aurora'), { double: true });
    await b.until(`${crumbs} === '/ root projects aurora'`, 2000);
    await b.click(item('README.md'), { double: true });
    ok(await b.until(`${count} === 3 && !!document.querySelector('.win.focused .view.viewer')`, 3000), 'files: README.md opens the viewer');
    await b.keys('q');
    await b.until(`${count} === 2`, 2000);

    await b.click(`[...document.querySelectorAll('.win:not([hidden]) .files .side button')].find(e => e.textContent.includes('Home'))`);
    ok(await b.until(`${crumbs} === '/ root'`, 2000), 'files: sidebar Home');
    await b.click(item('about.txt'), { double: true });
    ok(await b.until(`${count} === 3 && !!document.querySelector('.win.focused .view.less')`, 4000), 'files: about.txt opens less in a new terminal window');
    await b.keys('q');
    ok(await b.until(`${count} === 2`, 3000), 'files: q in that less closes its window');

    await b.click(`[...document.querySelectorAll('.win:not([hidden])')].find(w => w.querySelector('.files')).querySelector('.grid')`);
    await b.click(item('DO_NOT_RUN'), { double: true });
    ok(await b.until(`${FRAME_TEXT}.includes('Do not perceive me')`, 10000), 'files: DO_NOT_RUN runs in a new terminal window');
    await b.keys('q');
    ok(await b.until(`${count} === 2`, 3000), 'files: quitting DO_NOT_RUN closes its window');

    await b.click(`[...document.querySelectorAll('.win:not([hidden]) .files .side button')].find(e => e.textContent.includes('Trash'))`);
    ok(await b.until(`${FILES}?.textContent.includes('Trash is empty')`, 2000), 'files: Trash is empty');

    // keyboard only: Projects, arrows, Enter
    await b.click(`[...document.querySelectorAll('.win:not([hidden]) .files .side button')].find(e => e.textContent.includes('Projects'))`);
    await b.until(`${crumbs} === '/ root projects'`, 2000);
    await b.keys([KEY.Right, KEY.Right]);
    ok(await b.until(`${FILES}.querySelector('.item.selected .name')?.textContent === 'block-deez-chains'`, 2000), 'files: arrows move the selection');
    await b.keys([KEY.Enter]);
    ok(await b.until(`${crumbs} === '/ root projects block-deez-chains'`, 2000), 'files: Enter opens');
    await b.shot(`${shotDir}/11-files.png`);

    await b.chord(KEY.Alt, 'e');
    ok(await b.until(`${count} === 3 && !!${FILES}`, 3000), 'files: alt+E opens another Files window');
    ok(b.consoleErrors().length === 0, 'files: no console errors ' + JSON.stringify(b.consoleErrors()));
  } finally {
    await b.close();
  }
}
