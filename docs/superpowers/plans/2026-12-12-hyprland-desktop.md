# Hyprland Desktop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After the break-in, land on a Hyprland-style tiling desktop (Waybar, workspaces, file manager, launcher) in which the existing shell, viewer, less, vim and DO_NOT_RUN live as windows.

**Architecture:** New pure modules (`layout.js` dwindle tree, `wm.js` window-manager state, `launcher.js` ranking, `files.js` file-manager model) carry all logic and are unit-tested. A DOM layer (`desktop.js` + `apps/*.js` + `views/*.js`) renders them. One document-level key router in `desktop.js` replaces today's per-view `document` listeners. Browser checks run headless Firefox over WebDriver BiDi with no dependencies.

**Tech Stack:** Plain ES modules, CSS, Node 24 test runner; Firefox (headless) for `scripts/e2e`.

**Spec:** `docs/superpowers/specs/2026-12-12-hyprland-desktop-design.md` (read it, and its "Calls made after review"). The earlier spec `2026-12-12-terminal-portfolio-design.md` still holds where not overridden.

## Global Constraints

- Only `site/` is served; relative URLs only; no JS dependencies; no build step for the site.
- `mod` = **Alt** (`e.altKey && !e.ctrlKey && !e.metaKey`). Bindings: `mod+Enter` terminal, `mod+E` files, `mod+D` launcher, `mod+Q` close, `mod+1…5` workspace, `mod+Shift+1…5` move window, `mod+h/j/k/l` and `mod+arrows` focus, `mod+F` full-screen. Any binding a browser won't let us `preventDefault` is dropped and its hint removed (spec, Calls).
- Tiling: gaps 6 px inner, 12 px outer; border 2 px, radius 8 px; focused border `#e0262b`, others `#2e2e33`. Min tile 360×220 px. Monocle (one window) when the viewport is < 760 px wide.
- Bar: 30 px tall, 6 px from the top, 12 px side margins → windows area starts at y = 48.
- Landing: workspace 1 = terminal (left, banner + auto `ls`) | Files at `/root/projects` (right, focused). Phones: Files tab first, terminal second.
- Palette unchanged (`--bg #050505`, `--fg #c9c9c9`, `--red #e0262b`, `--blue #5c8cff`, `--green #4fd16a`, `--dim #6b6b6b`).
- Every existing test (`npm test`, `cargo test --manifest-path dnr/Cargo.toml`) and every existing browser flow keeps passing (adapted to windows).
- Reduced motion: no window animations, glitches or flicker.
- Commits: Conventional Commits on `feat/terminal-portfolio`. Do not push.

## Review Focus

- **Keys going to the wrong window:** typing after clicking another window, after closing the focused one, or while the launcher is open must reach exactly one target. Pinned in Task 8/10 e2e checks.
- **Alt combinations the browser or OS owns** (Alt+←/→ navigates back/forward, Alt+D/E/F open menus in some browsers): pressing them must not navigate away or open browser menus. Pinned in Task 8 e2e (`alt+arrow does not navigate`).
- **Window churn:** opening/closing many windows in any order never leaves gaps, overlaps or a focused-but-hidden window. Pinned in Task 3 unit tests (random open/close sequence invariant).
- **Resize while windows are open** (desktop resize, rotate phone, crossing the 760 px breakpoint): layout recomputes, no window off-screen. Pinned in Task 13 e2e.
- **Old flows inside windows:** `less`/`vim`/DO_NOT_RUN/`rm -rf` started from a half-width terminal still fit and exit back to that terminal's prompt. Pinned in Task 8/12 e2e.

---

### Task 1: e2e harness (baseline before any refactor)

**Files:**
- Create: `scripts/e2e/drive.mjs` (copy of the session driver), `scripts/e2e/run.mjs`, `scripts/e2e/checks/*.check.mjs`
- Modify: `package.json` (add `"e2e": "node scripts/e2e/run.mjs"`), `README.md` (one line)

**Interfaces:**
- Produces: `launch({ width, height }) → b` with `b.go(url)`, `b.eval(expr)`, `b.keys(seq)`, `b.chord(mod, key)`, `b.click(selectorExpr)`, `b.shot(path)`, `b.viewport(w,h)`, `b.until(expr, ms)`, `b.addPreload(fnSource)`, `b.close()`; `KEY` map (`Enter Tab Esc Up Down Left Right Ctrl Alt Shift Backspace`). Each check file: `export default async function (ctx) {…}` where `ctx = { base, launch, KEY, ok(cond, msg), shotDir }`.
- `run.mjs`: starts a `node:http` static server for `site/` on a free port under the path `/my-portfolio/` (so every check also proves subpath hosting), runs `checks/*.check.mjs` in order (or those named in argv), prints `PASS/FAIL` lines, exits 1 on any FAIL. Firefox from `process.env.FIREFOX` or `C:/Program Files/Mozilla Firefox/firefox.exe`.

- [ ] **Step 1:** Copy the session driver into `scripts/e2e/drive.mjs`; add `until`, `addPreload` (`script.addPreloadScript`), the `FIREFOX` env var and a free-port picker for `--remote-debugging-port`.
- [ ] **Step 2:** Write `run.mjs` (static server: map `/my-portfolio/<path>` → `site/<path>`, `index.html` for directories, correct `Content-Type` for `.html .js .css .png .wasm`; 404 otherwise; reject `..`).
- [ ] **Step 3:** Port the session's checks as they are today (boot, shell, views, dnr, rmrf, phone, reduced motion, fixes) into `checks/01-boot.check.mjs` … `checks/07-reduced.check.mjs`.
- [ ] **Step 4: Run** `npm run e2e` — Expected: every check PASS against the current UI (baseline).
- [ ] **Step 5: Commit** — `chore: commit headless-Firefox e2e checks`

---

### Task 2: `layout.js` — dwindle tree

**Files:** Create `site/js/layout.js`, `test/layout.test.js`

**Interfaces:**
- Produces: tree = `{ type:'leaf', id }` | `{ type:'split', dir:'h'|'v', a, b }` (`h` = side by side, 50/50).
  - `insert(tree|null, targetId|null, newId, targetRect) → tree` — `null` tree → leaf; otherwise the target leaf becomes a split with the new window second; `dir = targetRect.w >= targetRect.h ? 'h' : 'v'`.
  - `remove(tree, id) → tree|null` — the sibling takes its parent's place.
  - `rects(tree, area, gap) → Map<id, {x,y,w,h}>` — integers; children split `(size - gap) / 2`, remainder to the second.
  - `leaves(tree) → id[]` (left-to-right/top-to-bottom order).

- [ ] **Step 1: Failing tests**

```js
const A = { x: 12, y: 48, w: 1416, h: 840 };
test('one window fills the area', () => assert.deepEqual(rects(insert(null, null, 'a'), A, 6).get('a'), A));
test('second window goes side by side', () => {
  const t = insert(insert(null, null, 'a'), 'a', 'b', A);
  const r = rects(t, A, 6);
  assert.deepEqual(r.get('a'), { x: 12, y: 48, w: 705, h: 840 });
  assert.deepEqual(r.get('b'), { x: 723, y: 48, w: 705, h: 840 });
});
test('a tall target splits vertically', () => {
  let t = insert(insert(null, null, 'a'), 'a', 'b', A);
  t = insert(t, 'b', 'c', rects(t, A, 6).get('b'));
  const r = rects(t, A, 6);
  assert.equal(r.get('b').x, r.get('c').x);
  assert.equal(r.get('c').y, r.get('b').y + r.get('b').h + 6);
});
test('remove gives the space back', () => {
  const t = insert(insert(null, null, 'a'), 'a', 'b', A);
  assert.deepEqual(rects(remove(t, 'b'), A, 6).get('a'), A);
  assert.equal(remove(insert(null, null, 'a'), 'a'), null);
});
test('leaves order', () => {
  const t = insert(insert(null, null, 'a'), 'a', 'b', A);
  assert.deepEqual(leaves(t), ['a', 'b']);
});
```

- [ ] **Step 2: Run** `node --test test/layout.test.js` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `site/js/layout.js` (pure; never mutate the input tree).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: dwindle tiling layout`

---

### Task 3: `wm.js` — window-manager state

**Files:** Create `site/js/wm.js`, `test/wm.test.js`

**Interfaces:**
- Consumes: `layout.js`.
- Produces: `createWM({ workspaces = 5, gap = 6, minW = 360, minH = 220 }) → wm`:
  - `wm.setArea({x,y,w,h})`, `wm.setMonocle(bool)`
  - `wm.open({ kind, title }) → id` (ids `w1`, `w2`, …; opens on the active workspace by splitting the focused window; if the new tile or the split target would be under `minW×minH`, opens on the lowest empty workspace and makes it active; no empty workspace → active one anyway; monocle ignores the min size; new window is focused)
  - `wm.close(id)` (focus → the window that was focused before it on that workspace, else the first leaf)
  - `wm.focus(id)` (also switches to its workspace), `wm.focusDir('left'|'right'|'up'|'down')` (nearest by rect centre in that direction; none → no change)
  - `wm.switchTo(n)`, `wm.moveTo(id, n)`, `wm.toggleFullscreen()`, `wm.setTitle(id, title)`
  - `wm.get(id) → { id, kind, title, ws } | undefined`, `wm.ids() → id[]`
  - `wm.view() → { active, focused, windows: [{ id, kind, title, rect, focused }], workspaces: [{ n, active, occupied }], tabs: [{ id, title, active }] }` — only the active workspace's windows; full-screen or monocle → just the focused window with the whole area; `tabs` = the active workspace's windows in leaf order.

- [ ] **Step 1: Failing tests** (helper `const A = {x:12,y:48,w:1416,h:840}`; `const wm = createWM(); wm.setArea(A)` in `beforeEach`):

```js
test('open focuses the new window and tiles side by side', () => {
  const a = wm.open({ kind: 'terminal', title: 't' }), b = wm.open({ kind: 'files', title: 'f' });
  const v = wm.view();
  assert.equal(v.focused, b);
  assert.equal(v.windows.find(w => w.id === a).rect.w, 705);
});
test('close returns focus and space', () => {
  const a = wm.open({ kind: 'terminal' }), b = wm.open({ kind: 'files' });
  wm.close(b);
  assert.equal(wm.view().focused, a);
  assert.deepEqual(wm.view().windows[0].rect, A);
});
test('too small → next empty workspace', () => {
  wm.setArea({ x: 0, y: 0, w: 800, h: 600 });
  for (let i = 0; i < 3; i++) wm.open({ kind: 'terminal' });
  const d = wm.open({ kind: 'terminal' });
  assert.equal(wm.get(d).ws, 2);
  assert.equal(wm.view().active, 2);
});
test('focusDir', () => {
  const a = wm.open({ kind: 'terminal' }); wm.open({ kind: 'files' });
  wm.focusDir('left'); assert.equal(wm.view().focused, a);
  wm.focusDir('left'); assert.equal(wm.view().focused, a);
});
test('moveTo and workspaces view', () => {
  const a = wm.open({ kind: 'terminal' }); const b = wm.open({ kind: 'files' });
  wm.moveTo(b, 3);
  assert.equal(wm.get(b).ws, 3);
  assert.deepEqual(wm.view().workspaces.map(w => w.occupied), [true, false, true, false, false]);
  assert.deepEqual(wm.view().windows.map(w => w.id), [a]);
});
test('fullscreen and monocle show only the focused window, full area', () => {
  wm.open({ kind: 'terminal' }); const b = wm.open({ kind: 'files' });
  wm.toggleFullscreen();
  assert.deepEqual(wm.view().windows.map(w => [w.id, w.rect]), [[b, A]]);
  wm.toggleFullscreen(); wm.setMonocle(true);
  assert.equal(wm.view().windows.length, 1);
  assert.equal(wm.view().tabs.length, 2);
});
test('invariant: random open/close never overlaps or loses focus', () => {
  // seeded loop of 200 random open/close/focus/switchTo ops; after each op on the active
  // workspace: rects pairwise disjoint, inside A, focused ∈ windows (or none when empty)
});
```

- [ ] **Step 2: Run** `node --test test/wm.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** `site/js/wm.js` (pure; per-workspace `{ tree, focused, prevFocus: [] , fullscreen }`).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: tiling window-manager state`

---

### Task 4: `launcher.js` — entries and ranking

**Files:** Create `site/js/launcher.js`, `test/launcher.test.js`

**Interfaces:**
- Consumes: `content.js`.
- Produces: `launcherEntries(content) → [{ id, label, hint, action }]` in this order: Terminal, Files, DO_NOT_RUN, the seven projects (hint = `stack`), About, Contact. Actions: `{type:'terminal'}`, `{type:'files', path:'/root/projects'}`, `{type:'dnr'}`, `{type:'viewer', project}`, `{type:'less', path:'/root/about.txt' | '/root/contact.txt'}`.
  `filterEntries(entries, query) → entries` — case-insensitive; ranks prefix of label > start of a word in label > subsequence of label > subsequence of hint; drops non-matches; stable within a rank.

- [ ] **Step 1: Failing tests**

```js
const all = launcherEntries(content);
test('empty query lists everything in order', () => assert.equal(filterEntries(all, '').length, 12));
test('prefix first', () => assert.equal(filterEntries(all, 'str')[0].label, 'stride-hub'));
test('subsequence', () => assert.equal(filterEntries(all, 'dnr')[0].label, 'DO_NOT_RUN'));
test('hint matches rank last', () => assert.ok(filterEntries(all, 'tauri').some(e => e.label === 'stride-hub')));
test('no match', () => assert.deepEqual(filterEntries(all, 'zzzz'), []));
test('aurora opens its viewer', () => assert.equal(all.find(e => e.label === 'aurora').action.project.id, 'aurora'));
```

- [ ] **Step 2–4:** Run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** — `feat: launcher entries and ranking`

---

### Task 5: `files.js` — file-manager model

**Files:** Create `site/js/files.js`, `test/files.test.js`

**Interfaces:**
- Consumes: `fs.js` (`buildFs`, `lookup`, `resolve`), `content.js`.
- Produces: `createFilesModel(content, start = '/root/projects') → m`:
  - `m.path`, `m.selected` (index or -1), `m.entries() → [{ name, kind: 'dir'|'project'|'file'|'image'|'exec', path }]` (no dotfiles; order exec, dirs, files, alphabetical — same as `ls`)
  - `m.go(path)` (pushes history, clears selection), `m.up()`, `m.back()`, `m.forward()`, `m.canBack()`, `m.canForward()`, `m.crumbs() → [{ name, path }]` from `/`
  - `m.select(i)`, `m.move(delta)` (clamped; nothing selected + any move → 0)
  - `m.preview() → project | null` (selected project dir, or the project that contains the current folder)
  - `m.activate(i = m.selected) → { type:'cd' } | { type:'viewer', project } | { type:'less', path } | { type:'dnr' } | null` (dirs and project dirs → `go` and `{type:'cd'}`; `README.md` and images → viewer; other files → less; exec → dnr)

- [ ] **Step 1: Failing tests**

```js
let m; beforeEach(() => { m = createFilesModel(content); });
test('starts in ~/projects with 7 project dirs', () => {
  assert.equal(m.path, '/root/projects');
  assert.deepEqual(m.entries().map(e => e.kind), Array(7).fill('project'));
});
test('preview follows selection', () => {
  m.select(m.entries().findIndex(e => e.name === 'stride-hub'));
  assert.equal(m.preview().id, 'stride-hub');
});
test('activate a project dir enters it; README opens the viewer', () => {
  m.select(m.entries().findIndex(e => e.name === 'aurora'));
  assert.deepEqual(m.activate(), { type: 'cd' });
  assert.equal(m.path, '/root/projects/aurora');
  assert.equal(m.preview().id, 'aurora');
  assert.equal(m.activate(m.entries().findIndex(e => e.name === 'README.md')).project.id, 'aurora');
  assert.deepEqual(m.activate(m.entries().findIndex(e => e.name === 'LINKS')), { type: 'less', path: '/root/projects/aurora/LINKS' });
});
test('home: exec and text files', () => {
  m.go('/root');
  assert.deepEqual(m.entries().map(e => e.name), ['DO_NOT_RUN', 'projects', 'about.txt', 'contact.txt']);
  assert.deepEqual(m.activate(0), { type: 'dnr' });
});
test('history and crumbs', () => {
  m.go('/root'); m.back();
  assert.equal(m.path, '/root/projects');
  assert.ok(m.canForward());
  m.up(); assert.equal(m.path, '/root');
  assert.deepEqual(m.crumbs().map(c => c.name), ['/', 'root']);
});
test('move clamps', () => { m.move(1); assert.equal(m.selected, 0); m.move(-5); assert.equal(m.selected, 0); m.move(99); assert.equal(m.selected, 6); });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Commit** — `feat: file manager model`

---

### Task 6: Shell and content changes

**Files:** Modify `site/js/shell.js`, `site/js/content.js`, `test/shell.test.js`

**Interfaces:**
- Produces: new actions `{type:'close'}` (from `exit`) and `{type:'logout'}` (from `logout`, `reboot`). `FASTFETCH` gains `['WM','Hyprland']` after `Kernel`; `Hint` becomes `alt+D launcher · click anything`. `help` lists `reboot` instead of `exit`'s old meaning (`exit` = "close this terminal").

- [ ] **Step 1: Update tests first:** `exit` → `close`; `logout`/`reboot` → `logout`; `fastfetch` includes `WM: Hyprland`; `complete('reb')` → `reboot `.
- [ ] **Step 2: Run** `npm test` — Expected: those FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — Expected: all PASS.
- [ ] **Step 5: Commit** — `feat: exit closes the terminal; logout/reboot commands`

---

### Task 7: Views mount into a host and receive keys from it (no desktop yet)

**Files:** Modify `site/js/views/scroll.js`, `viewer.js`, `less.js`, `vim.js`, `dnr.js`, `site/js/term.js`, `site/js/main.js`, `site/style.css`, e2e checks that use `#term`

**Interfaces:**
- Produces:
  - `mountView(host, className) → { root, body, footer, close, closed }` — mounts inside `host` (absolutely positioned to fill it), **no document listener**.
  - `openViewer(host, project, {reduced})`, `openLess(host, name, lines)`, `openVim(host, name, lines)`, `openDnr(host)` → `{ key(e) → bool, closed: Promise }` (`openDnr`'s `closed` resolves `true`/`false` as today).
  - `createTerm(el, { onRun, onComplete, history, reduced, coarse })` → as today plus `key(e) → bool` (the printable-key refocus that used to be a document listener) and `scrollEl`; no `document` or `visualViewport` listeners inside.
  - CSS: `.term` class replaces `#term` styles (the page keeps one `#term` element for now); `.view` is `position:absolute; inset:0` inside its host.
- `main.js` (temporary): one full-page host; a single document `keydown` listener forwards to the active view's `key` or the terminal's `key`.

- [ ] **Step 1:** Refactor, keeping behaviour identical.
- [ ] **Step 2: Run** `npm test` and `npm run e2e` — Expected: all PASS (only selectors updated in the checks).
- [ ] **Step 3: Commit** — `refactor: views mount into a host and take keys from it`

---

### Task 8: Desktop shell — bar, tiled windows, terminal and viewer apps, key routing

**Files:** Create `site/js/desktop.js`, `site/js/apps/terminal.js`, `site/js/apps/viewer.js`; modify `site/js/main.js`, `site/index.html`, `site/style.css`; e2e `checks/10-desktop.check.mjs`

**Interfaces:**
- Consumes: `wm.js`, Task 7 views, `createShell`, `createTerm`.
- Produces:
  - App contract: `factory(host, ctx, opts) → { title, focus(), key(e) → bool, destroy() }`; `ctx = { open(kind, opts) → id, close(id), setTitle(id, t), logout(), rmrf(), reduced, coarse, content }`.
  - `apps/terminal.js` `createTerminalApp(host, ctx, { autoLs = false, run: null, closeOnExit = false })` — own shell; prints the banner (its `.bashrc`); `autoLs` types `ls`; `run` types a command on start (used by Files/launcher for `less <path>` and `./DO_NOT_RUN`); `closeOnExit` closes the window when that command's view ends. `less`/`vim`/DO_NOT_RUN mount **inside this window's host**; `viewer` actions call `ctx.open('viewer', {project})`; `close` → `ctx.close(self)`; `logout`/`rmrf` → ctx. Title: `terminal — <cwd>` (updates after `cd`).
  - `apps/viewer.js` `createViewerApp(host, ctx, { project })` — title `<project title> — viewer`; `q`/Esc closes the window.
  - `desktop.js` `createDesktop(el, { content, reduced, coarse }) → { start({ landing: true }), teardown(), windowEls() }` — renders the bar (launcher button placeholder, workspaces 1–5, centre title, tray: `⌁ ███`, battery `▮▮▯ Barely Surviving` with glitch, power button placeholder, `HH:MM` clock updating each minute), the wallpaper placeholder (`#070708`), window frames (`<section class="win" role="region" aria-label>` with a title strip and `×`), positions them from `wm.view()` on every change and on `resize`; the empty-workspace hint (three clickable actions); the single capture-phase `keydown` router (mod bindings → `preventDefault`; else focused app's `key`).
- `main.js`: boot → `desktop.start({ landing: true })` (landing = one terminal for now; Files arrives in Task 9).

- [ ] **Step 1: Write the failing e2e check** `10-desktop.check.mjs`, asserting:
  - after boot: bar present, workspace 1 active, one `.win` (terminal) focused, banner shows `WM: Hyprland`;
  - `alt+Enter` → 2 windows side by side, new one focused (red border), typing goes to it only;
  - clicking the first window focuses it; `alt+l`/`alt+h` move focus; `alt+arrow` does **not** navigate the page (URL unchanged);
  - `alt+2` shows an empty workspace with the hint; clicking `alt+Enter terminal` in the hint opens one there; bar shows 1 and 2 occupied;
  - `alt+Shift+3` moves the focused window to 3; `alt+F` toggles full-screen; `alt+Q` and the `×` button close;
  - `open ~/projects/aurora` in a terminal tiles a viewer window beside it; `q` closes only the viewer;
  - `less about.txt`, `vim about.txt` (`:q`), `./DO_NOT_RUN` (`q`) run inside the half-width terminal window and return to its prompt; the other window is untouched;
  - `exit` closes that terminal window;
  - no console errors.
- [ ] **Step 2: Run** `npm run e2e 10-desktop` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run e2e` (all) and `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: Hyprland-style desktop with tiled terminal and viewer windows`

---

### Task 9: Files app and the landing layout

**Files:** Create `site/js/apps/files.js`; modify `desktop.js` (landing), `style.css`; e2e `checks/11-files.check.mjs`

**Interfaces:**
- Consumes: `files.js` model, Task 8 app contract.
- Produces: `createFilesApp(host, ctx, { path = '/root/projects' })` — title `files — <~path>`; toolbar (‹ › ⌂, clickable crumbs, item count); sidebar Home / Projects / Trash (Trash = empty state `Trash is empty. Some things can't be deleted.`); icon grid (inline-SVG icons per kind, project dirs marked red); preview pane (image or logo, title, blurb, stack, `repo`/`website` links, `open` → viewer window; `[ LINKS RESTRICTED ]` when none); status line. Click selects; double-click/Enter activates (`viewer` → `ctx.open('viewer')`, `less` → `ctx.open('terminal', { run: 'less <path>', closeOnExit: true })`, `dnr` → `ctx.open('terminal', { run: './DO_NOT_RUN', closeOnExit: true })`); arrows/`h j k l` move (up/down by the grid's column count), Backspace = up. Preview pane moves under the grid when the window is < 640 px wide.
- Landing: terminal (`autoLs: true`) then Files at `/root/projects`, Files focused.

- [ ] **Step 1: Failing e2e** `11-files.check.mjs`: landing shows terminal + Files side by side, Files focused; single-click `stride-hub` → preview shows Stride screenshot and `repo`; `open` → viewer window tiled; double-click `aurora` enters it and crumbs read `/ root / projects / aurora`; Backspace goes up; double-click `README.md` → viewer; in Home, double-click `about.txt` → a terminal window running `less`, `q` closes that window; double-click `DO_NOT_RUN` → terminal window with the dossier, `q` closes it; Trash shows the empty state; keyboard-only: arrows + Enter open a project.
- [ ] **Step 2–4:** Run (FAIL) → implement → run all e2e + `npm test` (PASS).
- [ ] **Step 5: Commit** — `feat: file manager and landing layout`

---

### Task 10: Launcher

**Files:** Create `site/js/views/launcher.js`; modify `desktop.js`, `style.css`; e2e `checks/12-launcher.check.mjs`

**Interfaces:**
- Consumes: `launcherEntries`, `filterEntries`.
- Produces: `openLauncher(el, entries, onPick) → { key(e) → bool, close() }` — centred `role="dialog"` with a labelled input and a list; typing filters; `↑/↓`/`Ctrl+j/k` move, Enter picks, Esc or a click outside closes; while open the router sends every key to it. Bar's `▐█▌` button and `mod+D` open it.

- [ ] **Step 1: Failing e2e:** `alt+D` opens it focused on the input; typing `str` + Enter opens the Stride viewer; `dnr` + Enter runs DO_NOT_RUN in a new terminal window; Esc closes without opening anything; keys typed while it's open never reach the terminal behind it; the bar button opens it with the mouse.
- [ ] **Step 2–4:** FAIL → implement → all PASS.
- [ ] **Step 5: Commit** — `feat: launcher`

---

### Task 11: Power menu — lock, log out, reboot

**Files:** Modify `site/js/views/boot.js`, `desktop.js`, `main.js`, `style.css`; e2e `checks/13-power.check.mjs`

**Interfaces:**
- Produces: `runBoot(host, { mode: 'full' | 'returning' | 'lock', reduced })` (replaces `{returning}`) — `lock` = the Plymouth passphrase screen only, over the desktop, resolves on Enter/tap with ≥1 dot (no ACCESS DENIED, no log). Power menu (bar `⏻`): *Lock*, *Log out*, *Reboot*. Log out / Reboot / the `logout` & `reboot` commands: clear `localStorage.rooted`, `desktop.teardown()`, full boot, landing.

- [ ] **Step 1: Failing e2e:** open 3 windows → Lock → passphrase screen covers the desktop → type + Enter → the same 3 windows, same focus; Log out → full break-in (ACCESS DENIED + log) → landing layout; `reboot` command does the same; keyboard-only and mouse-only paths for each.
- [ ] **Step 2–4:** FAIL → implement → all PASS.
- [ ] **Step 5: Commit** — `feat: power menu with lock, log out and reboot`

---

### Task 12: `rm -rf /` across the desktop

**Files:** Modify `site/js/views/rmrf.js`, `desktop.js`; e2e `checks/14-rmrf.check.mjs`

**Interfaces:**
- Produces: `runRmrf({ paths, print, screen, windows, bar, reduced })` — after the deletion log in the triggering terminal, each element of `windows` glitches and is removed one by one (most recent first), then `bar`, then panic → restore → `runBoot({mode:'returning'})` → landing.

- [ ] **Step 1: Failing e2e:** with 3 windows on two workspaces, `rm -rf / --no-preserve-root` → deletion log → windows disappear one by one → bar disappears → panic → restore → landing layout; mashed keys skip ahead and don't leak; `sudo …` variant works.
- [ ] **Step 2–4:** FAIL → implement → all PASS.
- [ ] **Step 5: Commit** — `feat: rm -rf takes the whole desktop down`

---

### Task 13: Phones — monocle and tabs

**Files:** Modify `desktop.js`, `apps/files.js`, `style.css`; e2e `checks/15-phone.check.mjs`

**Interfaces:**
- Produces: below 760 px: `wm.setMonocle(true)`; the bar shows tabs (one per window on the active workspace, title shortened) plus the launcher button and clock; tapping a tab focuses that window; landing = Files tab first (focused), terminal second; the `visualViewport` resize handler (moved from `term.js`) sets the desktop height. Crossing the breakpoint (resize/rotate) re-lays out without losing windows.

- [ ] **Step 1: Failing e2e** at 375×740 with a coarse-pointer preload: landing shows Files full-width with tabs `files`, `terminal`; tap `stride-hub` → preview under the grid; `open` → viewer becomes the visible tab; tap the terminal tab → terminal; tapped commands don't focus the input; resizing to 1100 px restores tiling with all windows.
- [ ] **Step 2–4:** FAIL → implement → all PASS.
- [ ] **Step 5: Commit** — `feat: monocle desktop with tabs on phones`

---

### Task 14: The eye wallpaper that opens as you discover things

**Files:** Create `site/js/exposure.js`, `test/exposure.test.js`, `site/js/wallpaper.js`; modify `desktop.js`, `apps/*.js`, `dnr/src/main.rs` (post `"dnr:secret"` when `app.secret` first turns on; rebuild), `style.css`; e2e `checks/16-eye.check.mjs`

**Interfaces:**
- Produces:
  - `DISCOVERIES` = `['project:<id>' ×7, 'file:about', 'file:contact', 'file:bashrc', 'dnr:run', 'dnr:secret', 'vim:trapped', 'launcher']` (14).
  - `createExposure(storage = localStorage-like {getItem,setItem,removeItem}) → { discover(key) → boolean (true if new), level() → 0..1, stage() → 0|1|2|3|4 (shut, slit, half, open, perceived=all), reset(), onChange(fn) }` — unknown keys ignored; storage key `exposure`; storage errors ignored (in-memory fallback).
  - `mountWallpaper(el, exposure, { reduced })` — the canvas's **W4** artboard (eye over faint contour lines, a W2 + W3 mix; no slogan, no subject-file page) in inline SVG/CSS: lids drawn as paths whose opening follows `stage()` (CSS transition ~1.2 s, none under reduced motion); glow radius grows with level; at stage 4 the pupil follows the pointer (clamped inside the iris; off under reduced motion or coarse pointers).
  - Discovery hooks: viewer opened or Files preview shown → `project:<id>`; `cat`/`less`/`vim` of `about.txt`/`contact.txt`/`.bashrc`, or `ls -a` → `file:*`; DO_NOT_RUN ready → `dnr:run`; `"dnr:secret"` message → `dnr:secret`; vim containment note → `vim:trapped`; launcher opened → `launcher`. `rm -rf` → `exposure.reset()`. Bar battery text = `PERCEIVED` at stage 4.

- [ ] **Step 1: Failing unit tests**

```js
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
test('starts shut', () => { const e = createExposure(mem()); assert.equal(e.stage(), 0); assert.equal(e.level(), 0); });
test('each discovery counts once; unknown keys ignored', () => {
  const e = createExposure(mem());
  assert.equal(e.discover('project:aurora'), true);
  assert.equal(e.discover('project:aurora'), false);
  assert.equal(e.discover('nope'), false);
  assert.equal(e.level(), 1 / 14);
});
test('stages', () => {
  const e = createExposure(mem());
  DISCOVERIES.slice(0, 4).forEach(k => e.discover(k)); assert.equal(e.stage(), 1);
  DISCOVERIES.slice(0, 7).forEach(k => e.discover(k)); assert.equal(e.stage(), 2);
  DISCOVERIES.slice(0, 11).forEach(k => e.discover(k)); assert.equal(e.stage(), 3);
  DISCOVERIES.forEach(k => e.discover(k)); assert.equal(e.stage(), 4);
});
test('persists and resets', () => {
  const s = mem(); createExposure(s).discover('launcher');
  const e = createExposure(s); assert.equal(e.level(), 1 / 14);
  e.reset(); assert.equal(createExposure(s).level(), 0);
});
test('broken storage falls back to memory', () => {
  const bad = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } };
  const e = createExposure(bad); e.discover('launcher'); assert.equal(e.level(), 1 / 14);
});
```

(Stage thresholds: 0 → shut; ≥ 2/14 → slit; ≥ 6/14 → half; ≥ 10/14 → open; 14/14 → perceived.)

- [ ] **Step 2: Failing e2e:** fresh visitor → eye shut (lid opening attr 0); open 2 projects → slit; reload → still slit; open all → stage 3+; complete every discovery → stage 4, bar shows `PERCEIVED`, pupil moves with the pointer; `rm -rf /` → shut again; reduced motion → no transition, no tracking; screenshot at each stage for review against the canvas.
- [ ] **Step 3–4:** implement (rebuild DO_NOT_RUN for `dnr:secret`, `cargo test` still green) → all PASS.
- [ ] **Step 5: Commit** — `feat: the eye opens as you discover things`

---

### Task 15: README and final verification

**Files:** Modify `README.md`

- [ ] **Step 1:** README: the desktop, key bindings (Alt), `npm run e2e` (and the `FIREFOX` variable).
- [ ] **Step 2: Run** `npm test`, `cargo test --manifest-path dnr/Cargo.toml`, `npm run e2e` — Expected: all PASS.
- [ ] **Step 3: Recruiter run:** a fresh e2e check, mouse-only from page load: reaches every project's preview in < 30 s at 1440×900 and at 375×740.
- [ ] **Step 4: Commit** — `docs: desktop, bindings and e2e in README`
