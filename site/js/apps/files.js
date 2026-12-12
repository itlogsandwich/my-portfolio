// Files window: a GUI file manager over the same virtual filesystem as the shell.
// Click selects (and fills the preview pane), double-click / Enter opens.

import { createFilesModel } from '../files.js';
import { displayPath } from '../fs.js';

const SVG = {
  project: '<svg viewBox="0 0 46 38" aria-hidden="true"><path d="M2 6H17l4 4h23v26H2z" fill="#101424" stroke="#5c8cff" stroke-width="1.5"/><rect x="30" y="26" width="10" height="4" fill="#e0262b"/></svg>',
  dir: '<svg viewBox="0 0 46 38" aria-hidden="true"><path d="M2 6H17l4 4h23v26H2z" fill="#101424" stroke="#5c8cff" stroke-width="1.5"/></svg>',
  file: '<svg viewBox="0 0 46 38" aria-hidden="true"><path d="M12 2h16l8 8v26H12z" fill="#111" stroke="#9a9aa2" stroke-width="1.5"/><path d="M17 16h14M17 21h14M17 26h10" stroke="#55555c" stroke-width="1.5"/></svg>',
  image: '<svg viewBox="0 0 46 38" aria-hidden="true"><path d="M12 2h16l8 8v26H12z" fill="#111" stroke="#c678dd" stroke-width="1.5"/><path d="M15 31l6-8 4 5 3-3 5 6z" fill="#c678dd"/><circle cx="20" cy="15" r="2.5" fill="#c678dd"/></svg>',
  exec: '<svg viewBox="0 0 46 38" aria-hidden="true"><rect x="7" y="5" width="32" height="28" rx="3" fill="#0c140e" stroke="#4fd16a" stroke-width="1.5"/><path d="M13 14l5 4-5 4M21 23h8" stroke="#4fd16a" stroke-width="1.8" fill="none"/></svg>',
};

const make = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const btn = (cls, text, onClick, label) => {
  const b = make('button', cls, text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
};

export function createFilesApp(host, ctx, { path = '/root/projects' } = {}) {
  const m = createFilesModel(ctx.content, path);
  let trash = false;
  let shownKey = null;

  const root = make('div', 'files');
  root.tabIndex = -1;
  const toolbar = make('div', 'toolbar');
  const back = btn('nav', '‹', () => { trash = false; m.back(); update(); }, 'Back');
  const fwd = btn('nav', '›', () => { trash = false; m.forward(); update(); }, 'Forward');
  const home = btn('nav', '⌂', () => go('/root'), 'Home');
  const crumbs = make('div', 'crumbs');
  const count = make('span', 'count');
  toolbar.append(back, fwd, home, crumbs, count);

  const side = make('div', 'side');
  const places = [['⌂ Home', '/root'], ['▣ Projects', '/root/projects']].map(([label, p]) => {
    const b = btn('place', label, () => go(p));
    b.dataset.path = p;
    return b;
  });
  const trashBtn = btn('place', '⌫ Trash', () => { trash = true; update(); });
  side.append(...places, trashBtn);

  const grid = make('div', 'grid');
  grid.setAttribute('role', 'listbox');
  grid.setAttribute('aria-label', 'Files');
  const preview = make('aside', 'preview');
  preview.setAttribute('aria-label', 'Preview');
  const main = make('div', 'main');
  main.append(side, grid, preview);
  const statusLine = make('div', 'statusline');
  root.append(toolbar, main, statusLine);
  host.append(root);

  function go(p) {
    trash = false;
    m.go(p);
    update();
  }

  function activate(i) {
    const r = m.activate(i);
    if (!r) return;
    if (r.type === 'cd') update();
    else if (r.type === 'viewer') ctx.open('viewer', { project: r.project });
    else if (r.type === 'less') ctx.open('terminal', { run: `less ${r.path}`, closeOnExit: true });
    else if (r.type === 'dnr') ctx.open('terminal', { run: './DO_NOT_RUN', closeOnExit: true });
  }

  function renderPreview() {
    const p = trash ? null : m.preview();
    preview.replaceChildren();
    if (!p) {
      preview.append(make('div', 'dim', trash ? '' : 'Select a project to preview it.'));
      return;
    }
    if (p.img) {
      const img = make('img', p.logo ? 'logo' : '');
      Object.assign(img, { src: p.img, alt: `${p.title} ${p.logo ? 'logo' : 'screenshot'}` });
      preview.append(img);
    } else {
      preview.append(make('div', 'redacted', '[ IMAGE PENDING DECLASSIFICATION ]'));
    }
    const links = make('div', 'links');
    for (const [label, href] of [['repo ↗', p.repo], ['website ↗', p.site]]) {
      if (!href) continue;
      const a = make('a', 'link', label);
      Object.assign(a, { href, target: '_blank', rel: 'noopener' });
      links.append(a);
    }
    if (!p.repo && !p.site) links.append(make('span', 'red', '[ LINKS RESTRICTED ]'));
    links.append(btn('open', 'open', () => ctx.open('viewer', { project: p })));
    preview.append(make('div', 'ptitle', p.title), make('div', 'blurb', p.blurb.join(' ')), make('div', 'dim', `stack: ${p.stack}`), links);
    ctx.discover?.(`project:${p.id}`);
  }

  function update() {
    const entries = trash ? [] : m.entries();
    back.disabled = !m.canBack();
    fwd.disabled = !m.canForward();
    crumbs.replaceChildren(...(trash
      ? [make('span', 'crumb', 'Trash')]
      : m.crumbs().map((c, i, all) => (i === all.length - 1 ? make('span', 'crumb here', c.name) : btn('crumb', c.name, () => go(c.path))))));
    count.textContent = trash ? '0 items' : `${entries.length} items`;
    places.forEach(b => b.classList.toggle('here', !trash && b.dataset.path === m.path));
    trashBtn.classList.toggle('here', trash);

    // Rebuild the icons only when the folder changes: re-creating them on a click would make the
    // second click of a double-click land on a new element, and no dblclick would fire.
    const key = trash ? 'trash' : m.path;
    if (key !== shownKey) {
      shownKey = key;
      grid.replaceChildren();
      if (trash) grid.append(make('div', 'empty dim', "Trash is empty. Some things can't be deleted."));
      entries.forEach((e, i) => {
        const item = make('button', `item ${e.kind}`);
        item.type = 'button';
        item.setAttribute('role', 'option');
        item.innerHTML = SVG[e.kind];
        item.append(make('span', 'name', e.name));
        item.addEventListener('click', () => { m.select(i); update(); });
        item.addEventListener('dblclick', () => activate(i));
        grid.append(item);
      });
    }
    [...grid.querySelectorAll('.item')].forEach((item, i) => {
      item.classList.toggle('selected', i === m.selected);
      item.setAttribute('aria-selected', String(i === m.selected));
    });
    const sel = entries[m.selected];
    statusLine.textContent = sel ? `${sel.name}${sel.kind === 'project' || sel.kind === 'dir' ? '/' : ''} selected · double-click or Enter to open` : `${displayPath(m.path)}`;
    renderPreview();
    ctx.setTitle(`files — ${trash ? 'Trash' : displayPath(m.path)}`);
  }

  const cols = () => getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;

  update();

  return {
    title: `files — ${displayPath(m.path)}`,
    focus() { root.focus({ preventScroll: true }); },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || trash) return false;
      // Enter on Back, a crumb, repo ↗ or open activates that control; arrows still move the grid.
      if (e.key === 'Enter' && e.target.closest?.('a, button:not(.item)')) return false;
      const moves = { ArrowLeft: -1, h: -1, ArrowRight: 1, l: 1, ArrowUp: -cols(), k: -cols(), ArrowDown: cols(), j: cols() };
      if (e.key in moves) { m.move(moves[e.key]); update(); }
      else if (e.key === 'Enter') activate();
      else if (e.key === 'Backspace') { m.up(); update(); }
      else return false;
      e.preventDefault();
      // roving focus: the selected icon takes focus, so the next Enter opens it
      const sel = grid.querySelector('.selected');
      sel?.focus({ preventScroll: true });
      sel?.scrollIntoView({ block: 'nearest' });
      return true;
    },
    destroy() {},
  };
}
