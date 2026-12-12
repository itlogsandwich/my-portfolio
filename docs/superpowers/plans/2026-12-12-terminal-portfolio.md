# Terminal Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static portfolio site that boots like a hacked Arch machine into a fake root shell, where visitors browse seven projects and can run the itlogsandwich dossier (`DO_NOT_RUN`) as real Rust compiled to WASM.

**Architecture:** Pure, DOM-free JS modules (`effects`, `content`, `fs`, `parse`, `shell`) hold all logic and are unit-tested with `node --test`. A thin DOM layer (`term.js`, `views/*.js`, `main.js`) renders their output and handles keys, clicks and animation. `DO_NOT_RUN` is a separate Rust crate in `dnr/`, built with trunk into `site/do_not_run/` and shown in an iframe.

**Tech Stack:** Plain ES modules, HTML, CSS (no framework, no npm dependencies); Node 24 test runner; Rust 1.98 + ratatui 0.30 + ratzilla 0.3.1 + trunk 0.21.

**Spec:** `docs/superpowers/specs/2026-12-12-terminal-portfolio-design.md`. Read it first; this plan does not repeat its copy tables.

## Global Constraints

- Only `site/` is served. Nothing under `docs/`, `test/`, `dnr/` may be required at runtime.
- Relative URLs only inside `site/` (no `src="/…"`, `href="/…"`, `fetch("/…")`): must work under `/my-portfolio/`.
- No JS dependencies, no bundler, no build step for the site. ES modules loaded with `<script type="module">`.
- Palette: black background, light-grey text, one red accent; `ls` dirs blue, executables bold green.
- Hostname is always rendered `███`; prompt `root@███:<path>#`.
- The Aurora repo is never linked or named anywhere in the repo; Aurora links only to `https://aurora.skloud.app`.
- PHILIP (capstone) has no links and no screenshot yet; its GitHub org is never named. Content comes only from `../Capstone/PHILIP/{repo-docs,backend,frontend,mobile,ml}/README.md` (never read other files there: the folder holds a secrets file).
- `../itlogsandwich` is read-only for this work: read files with `git -C ../itlogsandwich show origin/main:<path>` (its local `main` is stale; the working copy is on another branch). Never checkout, commit, or edit there.
- `prefers-reduced-motion: reduce` → no flicker/glitch, decrypt instant, boot log shown at once.
- Time budget: page load → shell ≤ 8 s for a first-time visitor who just presses Enter.
- Commits: Conventional Commits (`feat:`, `chore:`, `test:`, `docs:`), on branch `feat/terminal-portfolio`. Do not push.

## Review Focus

- **Focus lost after a click** (visitor clicks output text, a link that opened a new tab, or a footer button): the next keypress must still reach the prompt or the open view. Pinned in Task 6 (global keydown refocus) and Task 10 (iframe refocus after button clicks).
- **Keys typed during animations** (boot log, rm -rf sequence, view open): must only fast-forward; nothing typed then may appear in or execute at the prompt afterwards. Pinned in Task 7 and Task 11 manual checks.
- **Path edge cases** (`cd ..` at `/`, trailing slashes, `cd` into a file, `~/x` from another dir, clicking an old `ls` entry after `cd`): behave like bash. Pinned in Task 3 and Task 5 tests (click commands use `~/…` paths).
- **Hosting under a subpath**: any root-absolute URL breaks Pages. Pinned in Task 6 by `test/urls.test.js`.
- **Phone with on-screen keyboard**: the prompt stays visible above the keyboard and tapping anywhere in the terminal reopens it. Pinned in Task 6 manual check (uses `100dvh`, scroll-into-view on input).

---

### Task 0: Repo setup — replace the Vue starter

**Files:**
- Create: `.gitignore`, `package.json`, `site/.nojekyll`
- Delete (via git): every file from the old Vue starter on `origin/main`

- [ ] **Step 1: Attach the existing GitHub repo without cloning over `docs/`**

```bash
git init -b main
git remote add origin git@github.com:itlogsandwich/my-portfolio.git
git fetch origin
git reset --mixed origin/main     # HEAD = remote main; working tree keeps only docs/
git checkout -b feat/terminal-portfolio
```

Expected: `git status` lists the Vue files (`src/App.vue`, `vite.config.ts`, …) as deleted and `docs/` as untracked.

- [ ] **Step 2: Add `.gitignore`** with `dnr/target/`, `node_modules/`, `tmp/`, `.DS_Store`.

- [ ] **Step 3: Add `package.json`** — `{"private": true, "type": "module", "scripts": {"test": "node --test test/"}}`. No dependencies.

- [ ] **Step 4: Create empty `site/.nojekyll`.**

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: replace Vue starter with terminal portfolio spec and plan"
```

Expected: `git show --stat HEAD` shows the Vue files deleted, `docs/` + the three new files added.

---

### Task 1: `effects.js` — port of `effects.rs`

**Files:**
- Create: `site/js/effects.js`
- Test: `test/effects.test.js`

**Interfaces:**
- Produces: `GLYPHS: string[]`; `class Rng { constructor(seed: number|bigint); next(): bigint; glyph(): string; chance(p: number): boolean }`; `decrypt(text: string, progress: number, rng: Rng): string`; `redaction(len: number, flicker: boolean, rng: Rng): string`; `glitch(text: string, intensity: number, rng: Rng): string`.

- [ ] **Step 1: Write the failing tests** — port every test in `effects.rs` (read it via `git -C ../itlogsandwich show origin/main:src/effects.rs`):

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLYPHS, Rng, decrypt, redaction, glitch } from '../site/js/effects.js';

test('decrypt zero is all glyphs', () => {
  const out = [...decrypt('Barely Surviving', 0, new Rng(1))];
  assert.equal(out.length, 16);
  assert.equal(out[6], ' ');
  assert.ok(out.filter(c => c !== ' ').every(c => GLYPHS.includes(c)));
});
test('decrypt one is exact', () => assert.equal(decrypt('Hansen', 1, new Rng(1)), 'Hansen'));
test('decrypt half reveals prefix', () => assert.ok(decrypt('abcdef', 0.5, new Rng(1)).startsWith('abc')));
test('decrypt handles multibyte', () => assert.equal([...decrypt('█░x', 0.4, new Rng(1))].length, 3));
test('redaction keeps length', () => {
  const r = new Rng(7);
  assert.equal(redaction(5, false, r), '█████');
  assert.equal([...redaction(5, true, r)].length, 5);
});
test('glitch keeps length and spaces', () => {
  const out = [...glitch('a b c', 1, new Rng(3))];
  assert.equal(out.length, 5);
  assert.equal(out[1], ' ');
});
test('rng zero seed is not stuck', () => { const r = new Rng(0); assert.notEqual(r.next(), r.next()); });
```

- [ ] **Step 2: Run** `node --test test/effects.test.js` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement `site/js/effects.js`** — same glyph set and logic as `effects.rs`. Strings are iterated with `[...text]` (code points, not UTF-16 units). xorshift64 needs BigInt masking to 64 bits:

```js
const M = (1n << 64n) - 1n;
// seed 0 → 0x9E3779B97F4A7C15n, as in Rust
next() { let x = this.s; x ^= (x << 13n) & M; x ^= x >> 7n; x ^= (x << 17n) & M; return (this.s = x); }
```

`glyph()` = `GLYPHS[Number(next() % BigInt(GLYPHS.length))]`; `chance(p)` = `Number(next() % 10000n) / 10000 < p`.

- [ ] **Step 4: Run** `node --test test/effects.test.js` — Expected: 7 pass.

- [ ] **Step 5: Commit** — `git add site/js/effects.js test/effects.test.js && git commit -m "feat: port dossier text effects to JS"`

---

### Task 2: `content.js` + screenshots

**Files:**
- Create: `site/js/content.js`, `site/assets/projects/{phantom-route,stride-hub,click-dat,nix-files,block-deez-chains,aurora}.png`
- Test: `test/content.test.js`

**Interfaces:**
- Produces (all exported consts):
  - `HOST = '███'`
  - `PROJECTS: Array<{ id: string, title: string, blurb: string[], stack: string, repo?: string, site?: string, img?: string }>` — ids exactly `phantom-route, stride-hub, click-dat, nix-files, block-deez-chains, aurora, philip`, in that order; `img` is `assets/projects/<id>.png` (relative), absent for `philip`.
  - `ABOUT: string[]`, `CONTACT: string[]` (lines; CONTACT includes `https://github.com/itlogsandwich`)
  - `BANNER_ART: string[]` (placeholder ASCII art, ≤ 24 cols wide), `FASTFETCH: Array<[label: string, value: string]>` (includes `['OS','Arch Linux x86_64']`, `['Shell','bash']`, `['Status','Barely Surviving']`, `['Hint','type `help` or click anything']`)
  - `BASHRC: string[]` (shown by `cat .bashrc`; includes `alias ls='ls -F --color=auto'` and `fastfetch`)
  - `BOOT_LOG: string[]`, `PANIC: string[]`, `RESTORED = 'Subject has restored the filesystem. This incident has been logged.'`

- [ ] **Step 1: Write the failing test**

```js
import { PROJECTS, CONTACT } from '../site/js/content.js';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';

test('six projects in order', () =>
  assert.deepEqual(PROJECTS.map(p => p.id), ['phantom-route','stride-hub','click-dat','nix-files','block-deez-chains','aurora','philip']));
test('images exist on disk; every project but philip has a link', () => {
  for (const p of PROJECTS) {
    if (p.img) assert.ok(existsSync(new URL(`../site/${p.img}`, import.meta.url)), p.id);
    if (p.id !== 'philip') assert.ok(p.img && (p.repo || p.site), p.id);
  }
});
test('philip links nothing', () => {
  const p = PROJECTS.find(p => p.id === 'philip');
  assert.equal(p.repo, undefined); assert.equal(p.site, undefined); assert.equal(p.img, undefined);
});
test('aurora links only to its website', () => {
  const a = PROJECTS.find(p => p.id === 'aurora');
  assert.equal(a.repo, undefined);
  assert.equal(a.site, 'https://aurora.skloud.app');
});
test('nix-files repo is NixFiles', () =>
  assert.equal(PROJECTS.find(p => p.id === 'nix-files').repo, 'https://github.com/itlogsandwich/NixFiles'));
test('private orgs are never named in site/', () => {
  // walk site/ recursively, read every .js/.html/.css file
  // assert none contains 'SKLoud-SDS' or 'false-flag' (case-insensitive)
});
```

(Implement the walk with `readdirSync`/`statSync`; it is the only non-obvious body.)

- [ ] **Step 2: Run** `node --test test/content.test.js` — Expected: FAIL.

- [ ] **Step 3: Download screenshots** (GET, not HEAD — HEAD returns 403 on user-attachments):

```bash
mkdir -p site/assets/projects && cd site/assets/projects
curl -sLo phantom-route.png     https://github.com/user-attachments/assets/b1e3758a-b32a-43ea-9269-1173b22641de
curl -sLo stride-hub.png        https://raw.githubusercontent.com/itlogsandwich/stride-hub/main/docs/screenshots/search.png
curl -sLo click-dat.png         https://github.com/user-attachments/assets/41ec8025-7430-4db8-99fb-bbb34c3120a2
curl -sLo nix-files.png         https://github.com/user-attachments/assets/d9cadff8-2264-4cfb-9c37-fab54c5bcddb
curl -sLo block-deez-chains.png https://github.com/user-attachments/assets/ead892ff-0e78-4571-bb95-bc0e708d411f
"/c/Program Files/Mozilla Firefox/firefox.exe" --headless --window-size=1280,800 --screenshot "$PWD/aurora.png" https://aurora.skloud.app
file *.png
```

Expected: six files (none for philip), each reported as PNG image data. If Firefox fails, stop and ask the owner for an Aurora screenshot.

- [ ] **Step 4: Write `site/js/content.js`.** Draft each `blurb` (2–4 lines, in the dossier's dry voice) from the repo README (`gh api repos/itlogsandwich/<repo>/readme --jq .content | base64 -d`) and, for Aurora, from the public site only; for PHILIP from the READMEs named in Global Constraints (one-line pitch: personalized, location-specific disaster alerts for Filipino citizens; stack: Rust/Axum + PostGIS, Nuxt 4, Capacitor Android, Python/FastAPI ML). Put `// DRAFT: owner to edit` above `PROJECTS`, `ABOUT`, `CONTACT`, `FASTFETCH`. Repo URLs: `https://github.com/itlogsandwich/<repo name>` (note `NixFiles`). No email or personal data.

- [ ] **Step 5: Run** `node --test test/content.test.js` — Expected: all pass.

- [ ] **Step 6: Commit** — `git commit -m "feat: add project content and screenshots"` (add `site/js/content.js site/assets test/content.test.js`).

---

### Task 3: `fs.js` — virtual filesystem

**Files:**
- Create: `site/js/fs.js`
- Test: `test/fs.test.js`

**Interfaces:**
- Consumes: `PROJECTS, ABOUT, CONTACT, BASHRC` from Task 2.
- Produces:
  - `HOME = '/root'`
  - Node shapes: `{kind:'dir', children: Record<string, Node>, project?: string}`, `{kind:'file', lines: string[], project?: string, link?: boolean}`, `{kind:'image', project: string}`, `{kind:'exec'}`
  - `buildFs(content): Node` — root `/` with empty dirs `bin etc home usr var`, and `/root` containing `DO_NOT_RUN` (exec), `about.txt`, `contact.txt`, `.bashrc`, `projects/<id>/{README.md (file, project), screenshot.png (image, only if img), LINKS (file, link:true, one URL per line; `[ RESTRICTED ]` if none)}`. Project dirs carry `project: id`.
  - `resolve(cwd: string, path: string): string` — normalized absolute path; `~` and `~/…` → HOME; `..` at `/` stays `/`; trailing `/` dropped (except `/` itself).
  - `lookup(root: Node, abs: string): Node | null`
  - `displayPath(abs: string): string` — `/root` → `~`, `/root/x` → `~/x`, else unchanged.
  - `walk(root: Node): string[]` — every absolute path, depth-first (used by the easter egg).

- [ ] **Step 1: Write the failing tests**

```js
const root = buildFs(content);
test('resolve', () => {
  assert.equal(resolve('/root', 'projects'), '/root/projects');
  assert.equal(resolve('/root/projects', '..'), '/root');
  assert.equal(resolve('/', '..'), '/');
  assert.equal(resolve('/root/projects', '~'), '/root');
  assert.equal(resolve('/etc', '~/about.txt'), '/root/about.txt');
  assert.equal(resolve('/root', 'projects/'), '/root/projects');
  assert.equal(resolve('/root', '/etc/../root/./about.txt'), '/root/about.txt');
});
test('lookup', () => {
  assert.equal(lookup(root, '/root/projects/aurora').project, 'aurora');
  assert.equal(lookup(root, '/root/DO_NOT_RUN').kind, 'exec');
  assert.equal(lookup(root, '/root/nope'), null);
  assert.equal(lookup(root, '/root/about.txt/x'), null);
});
test('displayPath', () => {
  assert.equal(displayPath('/root'), '~');
  assert.equal(displayPath('/root/projects'), '~/projects');
  assert.equal(displayPath('/etc'), '/etc');
});
test('aurora LINKS has no github', () =>
  assert.ok(!lookup(root, '/root/projects/aurora/LINKS').lines.join().includes('github.com')));
test('philip has no screenshot node', () =>
  assert.equal(lookup(root, '/root/projects/philip/screenshot.png'), null));
test('walk includes nested files', () => assert.ok(walk(root).includes('/root/projects/stride-hub/README.md')));
```

- [ ] **Step 2: Run** `node --test test/fs.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement `site/js/fs.js`** per the Interfaces block. README.md lines = title, blank, blurb, blank, `stack: …`.
- [ ] **Step 4: Run** `node --test test/fs.test.js` — Expected: all pass.
- [ ] **Step 5: Commit** — `git commit -m "feat: add virtual filesystem"`

---

### Task 4: `parse.js` — tokenizer, `&&` chains, `rm` classification

**Files:**
- Create: `site/js/parse.js`
- Test: `test/parse.test.js`

**Interfaces:**
- Produces: `tokenize(line: string): string[]` (whitespace split, `'…'` and `"…"` quoting, quotes removed); `splitChain(line: string): string[]` (split on `&&` outside quotes, trimmed, empties dropped); `classifyRm(argv: string[]): 'nuke' | 'refuse' | 'other'`.
- `classifyRm` rules: recursive = any short-flag cluster containing `r`/`R` or `--recursive`. Target `/*` with recursive → `nuke` (the glob bypasses the failsafe). Target `/` with recursive → `nuke` if `--no-preserve-root` present anywhere, else `refuse`. Everything else → `other`.

- [ ] **Step 1: Write the failing tests**

```js
test('tokenize', () => {
  assert.deepEqual(tokenize(`echo "a b" 'c'`), ['echo', 'a b', 'c']);
  assert.deepEqual(tokenize('  ls   -la '), ['ls', '-la']);
  assert.deepEqual(tokenize(''), []);
});
test('splitChain', () => {
  assert.deepEqual(splitChain('cd projects && ls'), ['cd projects', 'ls']);
  assert.deepEqual(splitChain('echo "a && b"'), ['echo "a && b"']);
});
test('classifyRm', () => {
  const c = s => classifyRm(s.split(' '));
  for (const s of ['rm -rf /', 'rm -fr /', 'rm -r -f /', 'rm -r /', 'rm -Rf /', 'rm --recursive --force /'])
    assert.equal(c(s), 'refuse', s);
  for (const s of ['rm -rf / --no-preserve-root', 'rm --no-preserve-root -rf /', 'rm -rf --no-preserve-root /', 'rm -rf /*'])
    assert.equal(c(s), 'nuke', s);
  for (const s of ['rm -f /', 'rm about.txt', 'rm -rf projects', 'rm -f / --no-preserve-root'])
    assert.equal(c(s), 'other', s);
});
```

- [ ] **Step 2: Run** `node --test test/parse.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement `site/js/parse.js`.**
- [ ] **Step 4: Run** — Expected: all pass.
- [ ] **Step 5: Commit** — `git commit -m "feat: add command line parsing"`

---

### Task 5: `shell.js` — commands, completion, history (pure)

**Files:**
- Create: `site/js/shell.js`
- Test: `test/shell.test.js`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - `Seg = { t: string, c?: string /* css class: 'dir'|'exec'|'dim'|'red'|'bold' */, cmd?: string /* click runs it */, href?: string, fx?: 'glitch' }`; a `Line` is `Seg[]`.
  - `Action = {type:'clear'} | {type:'viewer', project} | {type:'less'|'vim', name: string, lines: string[]} | {type:'dnr'} | {type:'rmrf'} | {type:'reboot'}`
  - `createShell(content) → { cwd: string, history: string[], prompt(): string, banner(): Line[], exec(line: string): { lines: Line[], action?: Action }, complete(line: string): { line: string, options: string[] } }`
- Rules the tests pin: `exec` runs each `splitChain` part in order and stops after a failing part; at most one action (the last produced); non-empty input is appended to `history`. Clickable `cmd`s use `~/…` paths so they still work after `cd`. `banner()` = `BANNER_ART` beside `root@███` + `---------` + `FASTFETCH` lines; the `Status` value seg has `fx:'glitch'` and class `red`.

- [ ] **Step 1: Write the failing tests** (helper: `const text = r => r.lines.map(l => l.map(s => s.t).join(''))`)

```js
let sh; beforeEach(() => { sh = createShell(content); });
test('pwd and prompt', () => {
  assert.deepEqual(text(sh.exec('pwd')), ['/root']);
  sh.exec('cd projects'); assert.equal(sh.prompt(), 'root@███:~/projects#');
  sh.exec('cd /');        assert.equal(sh.prompt(), 'root@███:/#');
  sh.exec('cd');          assert.equal(sh.cwd, '/root');
});
test('cd errors', () => {
  assert.deepEqual(text(sh.exec('cd about.txt')), ['bash: cd: about.txt: Not a directory']);
  assert.deepEqual(text(sh.exec('cd nope')), ['bash: cd: nope: No such file or directory']);
});
test('ls home: names, classes, click commands', () => {
  const segs = sh.exec('ls').lines[0].filter(s => s.t.trim());
  assert.deepEqual(segs.map(s => s.t), ['DO_NOT_RUN*', 'projects/', 'about.txt', 'contact.txt']);
  assert.deepEqual(segs.map(s => s.cmd), ['~/DO_NOT_RUN', 'cd ~/projects && ls', 'cat ~/about.txt', 'cat ~/contact.txt']);
  assert.equal(segs[0].c, 'exec'); assert.equal(segs[1].c, 'dir');
});
test('ls projects: open commands', () => {
  const segs = sh.exec('ls projects').lines[0].filter(s => s.t.trim());
  assert.equal(segs.find(s => s.t === 'aurora/').cmd, 'open ~/projects/aurora');
});
test('ls -a shows .bashrc, ls does not', () => {
  assert.ok(text(sh.exec('ls -a'))[0].includes('.bashrc'));
  assert.ok(!text(sh.exec('ls'))[0].includes('.bashrc'));
});
test('cat', () => {
  assert.deepEqual(text(sh.exec('cat about.txt')), content.ABOUT);
  assert.equal(sh.exec('cat projects/aurora/README.md').action.project.id, 'aurora');
  assert.equal(sh.exec('cat projects/aurora/screenshot.png').action.type, 'viewer');
  assert.equal(sh.exec('cat projects/stride-hub/LINKS').lines[0][0].href, 'https://github.com/itlogsandwich/stride-hub');
  assert.deepEqual(text(sh.exec('cat projects')), ['cat: projects: Is a directory']);
});
test('open / less / vim', () => {
  assert.equal(sh.exec('open projects/stride-hub').action.project.id, 'stride-hub');
  assert.equal(sh.exec('xdg-open ~/projects/aurora/').action.project.id, 'aurora');
  assert.deepEqual(sh.exec('less about.txt').action, { type: 'less', name: 'about.txt', lines: content.ABOUT });
  assert.equal(sh.exec('nvim about.txt').action.type, 'vim');
  assert.deepEqual(sh.exec('vim').action, { type: 'vim', name: '[No Name]', lines: [] });
});
test('DO_NOT_RUN variants', () => {
  for (const c of ['./DO_NOT_RUN', 'DO_NOT_RUN', 'bash DO_NOT_RUN', '~/DO_NOT_RUN'])
    assert.equal(sh.exec(c).action?.type, 'dnr', c);
  sh.exec('cd projects');
  assert.deepEqual(text(sh.exec('./DO_NOT_RUN')), ['bash: ./DO_NOT_RUN: No such file or directory']);
});
test('rm', () => {
  assert.deepEqual(text(sh.exec('rm -rf /')), [
    "rm: it is dangerous to operate recursively on '/'",
    'rm: use --no-preserve-root to override this failsafe']);
  assert.equal(sh.exec('rm -rf / --no-preserve-root').action.type, 'rmrf');
  assert.deepEqual(text(sh.exec('rm about.txt')), ["rm: cannot remove 'about.txt': Read-only file system"]);
});
test('jokes and misc', () => {
  assert.deepEqual(text(sh.exec('sudo rm -rf /')), ['you are already root. that should worry you.']);
  assert.ok(text(sh.exec('pacman -Syu'))[0].startsWith('error:'));
  assert.deepEqual(text(sh.exec('whoami')), ['root', '...for now.']);
  assert.deepEqual(text(sh.exec('echo a  "b c"')), ['a b c']);
  assert.deepEqual(text(sh.exec('foo')), ['bash: foo: command not found']);
  assert.equal(sh.exec('clear').action.type, 'clear');
  assert.equal(sh.exec('exit').action.type, 'reboot');
  assert.equal(sh.exec('logout').action.type, 'reboot');
  assert.ok(text(sh.exec('fastfetch')).some(l => l.includes('Arch Linux')));
});
test('help: every command clickable', () =>
  assert.ok(sh.exec('help').lines.flat().filter(s => s.cmd).length >= 10));
test('chains stop on failure', () => {
  assert.ok(text(sh.exec('cd projects && ls')).join().includes('aurora/'));
  sh.exec('cd');
  assert.deepEqual(text(sh.exec('cd nope && ls')), ['bash: cd: nope: No such file or directory']);
});
test('history', () => {
  sh.exec('ls'); sh.exec(''); sh.exec('pwd');
  assert.deepEqual(sh.history, ['ls', 'pwd']);
  assert.deepEqual(text(sh.exec('history')).map(l => l.trim()), ['1  ls', '2  pwd', '3  history']);
});
test('complete', () => {
  assert.deepEqual(sh.complete('ca'), { line: 'cat ', options: [] });
  assert.deepEqual(sh.complete('cat ab'), { line: 'cat about.txt ', options: [] });
  assert.deepEqual(sh.complete('cd pro'), { line: 'cd projects/', options: [] });
  assert.deepEqual(sh.complete('open projects/st'), { line: 'open projects/stride-hub/', options: [] });
  const r = sh.complete('c');
  assert.equal(r.line, 'c'); assert.ok(['cat', 'cd', 'clear'].every(o => r.options.includes(o)));
});
```

- [ ] **Step 2: Run** `node --test test/shell.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement `site/js/shell.js`.** Command table maps name → handler `(argv, sh) → {lines, action?, ok}`. Command list for `help`/completion: `ls cd pwd cat less vim vi nvim open xdg-open fastfetch help clear history echo whoami sudo pacman rm exit logout`. `history` prints `  1  ls` style. Errors use class `red`.
- [ ] **Step 4: Run** `npm test` — Expected: all suites pass.
- [ ] **Step 5: Commit** — `git commit -m "feat: add fake shell commands, completion and history"`

---

### Task 6: Page + terminal UI (shell only, no boot yet)

**Files:**
- Create: `site/index.html`, `site/style.css`, `site/js/term.js`, `site/js/main.js`
- Test: `test/urls.test.js`

**Interfaces:**
- Consumes: `createShell` (Task 5), `glitch`/`Rng` (Task 1).
- Produces:
  - `createTerm(el: HTMLElement, { onRun(line: string): void, onComplete(line): {line, options}, history: string[] }) → { print(lines: Line[]): void, clear(): void, setPrompt(text: string): void, setEnabled(on: boolean): void, focus(): void, typeAndRun(cmd: string): Promise<void> }`
  - `main.js`: `startShell()` (prints banner, then `typeAndRun('ls')`) and `handleAction(action): Promise<void>` — later tasks add cases to it.

- [ ] **Step 1: Write the failing URL test** — walk `site/` (skip `do_not_run/`, generated by trunk and checked in Task 9) and assert no `.html/.css/.js` file matches `/(src|href)=["']\/(?!\/)|url\(\/(?!\/)|fetch\(["']\//`.
- [ ] **Step 2: Run** `node --test test/urls.test.js` — Expected: FAIL (no `site/index.html` yet → assert at least one html file found).
- [ ] **Step 3: Write `index.html`**: `<main id="term">`, `<script type="module" src="js/main.js">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, a `<title>`, and a `<noscript>` list of all seven projects with their links (Aurora → website only, PHILIP → no link).
- [ ] **Step 4: Write `term.js` + `style.css`.** The prompt line is a real `<input>` styled as terminal text (native caret, paste, mobile keyboard). Output lines are `<div>`s of `<span>`s; segs with `cmd` render as `<button>` (keyboard-focusable, styled like text, underline on hover), segs with `href` as `<a target="_blank" rel="noopener">`. `fx:'glitch'` spans animate like `ui.rs` (each frame: 5% chance of `glitch(text, 0.4)`, else plain), off under reduced motion. Keys: Enter → `onRun`; Tab → `onComplete` (prints options when >1); ↑/↓ walk `history`; Ctrl+C prints `^C` and clears; Ctrl+L clears. After each print, scroll the prompt into view. Layout height `100dvh`.
  - Review Focus — **focus loss:** a `keydown` listener on `document` refocuses the input for printable keys when no view is open and focus isn't on an input.
- [ ] **Step 5: Write `main.js`** wiring `createShell(content)` ↔ `createTerm`; `onRun` echoes the prompt + line, calls `exec`, prints lines, then `await handleAction`; `clear` handled; other actions log `TODO` (replaced by later tasks). For now `main.js` calls `startShell()` directly.
- [ ] **Step 6: Run** `npm test` — Expected: all pass (including urls).
- [ ] **Step 7: Manual check** — `python -m http.server -d site 8000`, open `http://localhost:8000`:
  - banner with art + fastfetch, `Status` glitches, then `ls` types itself;
  - clicking `projects/` types `cd ~/projects && ls` and runs it; Tab completion, ↑/↓, Ctrl+C, Ctrl+L, `help` items clickable;
  - click on output text, then type → letters go to the prompt (focus loss);
  - DevTools device mode at 375 px wide: text wraps, tapping the terminal opens the keyboard, prompt stays visible.
- [ ] **Step 8: Commit** — `git commit -m "feat: terminal page with interactive shell"`

---

### Task 7: Boot / break-in screen

**Files:**
- Create: `site/js/views/boot.js`
- Modify: `site/js/main.js`, `site/style.css`

**Interfaces:**
- Consumes: `BOOT_LOG` (Task 2), `decrypt`/`redaction`/`Rng` (Task 1).
- Produces: `runBoot(el: HTMLElement, { returning: boolean, reduced: boolean }) → Promise<void>` (resolves when the shell may start). `main.js` stores `localStorage['rooted'] = '1'` after the first successful boot; `returning = localStorage['rooted'] === '1'`; the `reboot` action removes the key, clears the screen and reruns boot → shell.

- [ ] **Step 1: Implement `runBoot`** per spec §1: own logo (redaction bars, flickering via `redaction`), dot field (any key or tap adds `•`; Enter or tap with ≥1 dot submits); 4 s idle → dim hint `(type anything, press Enter)`; submit → shake + red `ACCESS DENIED` (~0.8 s) → `BOOT_LOG` lines typed fast, then 3–4 `[  OK  ] Started …` lines. Any key/click during the log fast-forwards to the end. `returning` → only `[ OK ] root shell obtained (cached exploit)` then resolve. `reduced` → log appears at once. The boot screen owns the keyboard while it runs: the shell input is disabled (`setEnabled(false)`) and keys pressed during boot are not forwarded.
- [ ] **Step 2: Wire into `main.js`**: page load → `runBoot` → set flag → `startShell()`.
- [ ] **Step 3: Manual check:**
  - first visit: press Enter immediately → shell within 8 s (stopwatch);
  - type during the log → it fast-forwards and **none of those characters appear at the prompt** (Review Focus);
  - reload → cached-exploit line only; `exit` → full break-in again;
  - tap-only flow at 375 px works; reduced motion (DevTools → Rendering → emulate) shows no flicker.
- [ ] **Step 4: Commit** — `git commit -m "feat: plymouth-style break-in boot"`

---

### Task 8: Full-screen views — project viewer, less, vim

**Files:**
- Create: `site/js/views/scroll.js`, `site/js/views/viewer.js`, `site/js/views/less.js`, `site/js/views/vim.js`, `site/js/vimcmd.js`
- Modify: `site/js/main.js` (`handleAction` cases `viewer`, `less`, `vim`), `site/style.css`
- Test: `test/vimcmd.test.js`

**Interfaces:**
- Produces:
  - `createScrollKeys(scroller: HTMLElement) → (e: KeyboardEvent) => boolean` — handles `j k ArrowDown ArrowUp` (one line), `g g` (top, two presses within 500 ms), `G` (bottom); returns true when handled.
  - `exCommand(cmd: string, name: string): { exit: boolean, msg?: string, error?: boolean }` (pure, in `site/js/vimcmd.js`).
  - `openViewer(el, project, {reduced}) → Promise<void>`, `openLess(el, name, lines) → Promise<void>`, `openVim(el, name, lines) → Promise<void>`. Each mounts a full-screen overlay, takes the keyboard, resolves (and unmounts) on exit; `q`/Esc exit viewer and less. The shell input is disabled while a view is open and refocused when it resolves.

- [ ] **Step 1: Write the failing vimcmd tests**

```js
test('exits', () => { for (const c of ['q', 'q!', 'qa', 'qa!', 'x']) assert.equal(exCommand(c, 'a.txt').exit, true, c); });
test('readonly writes', () => {
  for (const c of ['w', 'wq']) assert.deepEqual(exCommand(c, 'a.txt'),
    { exit: false, error: true, msg: "E45: 'readonly' option is set (add ! to override)" });
  for (const c of ['w!', 'wq!']) assert.deepEqual(exCommand(c, 'a.txt'),
    { exit: false, error: true, msg: '"a.txt" E212: Can\'t open file for writing' });
});
test('unknown', () => assert.deepEqual(exCommand('quit please', 'a'),
  { exit: false, error: true, msg: 'E492: Not an editor command: quit please' }));
```

- [ ] **Step 2: Run** `node --test test/vimcmd.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement `vimcmd.js`** — Expected after: tests pass.
- [ ] **Step 4: Implement the three views.**
  - **viewer:** title decrypts in over ~1 s (`decrypt`), blurb, `<img src="{project.img}" alt="{title} screenshot">`, `stack:` line, footer buttons `[r] repo` (only if `repo`) / `[w] website` (only if `site`) / `[q] back`; `r`/`w` keys open the link in a new tab. No `img` → a redacted block (`█` bars) captioned `[ IMAGE PENDING DECLASSIFICATION ]`; no links → red `[ LINKS RESTRICTED ]` instead of the link buttons.
  - **less:** lines + status line `:` while scrollable, `(END)` at the bottom.
  - **vim:** numbered lines, `~` filler to the bottom, status `"name" [readonly] N lines`. Normal-mode keys: scroll keys, `:` opens a command line (Enter → `exCommand`, Esc cancels), `ZZ`/`ZQ` exit, Ctrl+C → `Type  :qa  and press <Enter> to exit Vim`. Count failures (error results + Ctrl+C); at 3 show red `[CONTAINMENT NOTE] Subject is trapped in vim. Do not assist.` Footer always has a clickable `[:q]`.
- [ ] **Step 5: Wire `handleAction`** for `viewer`, `less`, `vim`.
- [ ] **Step 6: Manual check:** each of the seven projects opens (by typing and by clicking), images load, Aurora shows only `[w] website`; PHILIP shows both placeholders; j/k/gg/G/arrows scroll in all three views; every vim exit path; mouse-only exit from every view; at 375 px the image fits the width.
- [ ] **Step 7: Commit** — `git commit -m "feat: project viewer, less and read-only vim"`

---

### Task 9: `dnr/` — the dossier as a ratzilla WASM app

**Files:**
- Create: `dnr/Cargo.toml`, `dnr/index.html`, `dnr/src/main.rs`; copy `dnr/src/{app,content,effects,ui}.rs`
- Create (generated, committed): `site/do_not_run/*`

**Interfaces:**
- Produces (for Task 10): the page `site/do_not_run/index.html`, which posts `"dnr:ready"` to `window.parent` once running and `"dnr:exit"` when the app quits, and accepts `postMessage({dnr: 'key', key})` with `key ∈ {'1','2','3','q','Escape'}`.

- [ ] **Step 1: Copy sources without touching itlogsandwich**

```bash
mkdir -p dnr/src
for f in app content effects ui; do git -C ../itlogsandwich show origin/main:src/$f.rs > dnr/src/$f.rs; done
git -C ../itlogsandwich status --short   # Expected: empty, branch unchanged
```

- [ ] **Step 2: `dnr/Cargo.toml`** — package `do-not-run`, edition 2021, `publish = false`; deps exactly:

```toml
ratzilla = "0.3.1"
ratatui = { version = "0.30", default-features = false, features = ["std"] }
web-sys = { version = "0.3", features = ["Window", "MessageEvent"] }
wasm-bindgen = "0.2"
js-sys = "0.3"
```

(`std` is required: without it host tests fail to link on `critical_section` symbols.)

- [ ] **Step 3: Swap crossterm for ratzilla in the copies** — `app.rs` lines 2 and 92 `use ratatui::crossterm::event::KeyCode;` → `use ratzilla::event::KeyCode;`; `ui.rs` line 156 `ratatui::crossterm::event::KeyCode::Char` → `ratzilla::event::KeyCode::Char`. No other edits to the copied files.

- [ ] **Step 4: Run the copied tests** — `cargo test --manifest-path dnr/Cargo.toml` with a temporary `src/main.rs` containing only the `mod` lines and `fn main() {}`. Expected: all copied tests pass (`app.rs` has 6, plus those in `ui.rs` and `effects.rs`).

- [ ] **Step 5: Write the web entry `dnr/src/main.rs`.** `App` lives in `Rc<RefCell<App>>`, seeded from `js_sys::Date::now() as u64`. `Terminal::new(DomBackend::new()?)?`; `terminal.on_key_event(...)?` forwards `key_event.code` to `app.on_key`; a `message` listener on `window` (kept alive with `Closure::forget`) maps `{dnr:'key', key}` to `KeyCode::Char(c)` / `KeyCode::Esc`. `terminal.draw_web(...)` advances ticks on a fixed 33 ms clock — the algorithm:

```rust
let now = js_sys::Date::now();
while now - *last >= 33.0 { app.on_tick(); *last += 33.0; }
if now - *last > 1000.0 { *last = now; } // tab was hidden: don't replay seconds of ticks
```

then `ui::draw(f, &mut app)`. On the first frame post `"dnr:ready"`; when `app.quit` first becomes true post `"dnr:exit"` (once) to `window.parent()` with target origin `"*"`.

- [ ] **Step 6: `dnr/index.html`** — trunk page: `<link data-trunk rel="rust" />`, `html,body{margin:0;background:#000;height:100%}`, `body{font-size:min(16px, 2.5vw)}` so ≥ 64 columns fit on a phone (adjust the `vw` factor until a 360 px wide viewport shows the dossier, not `TERMINAL TOO SMALL`).

- [ ] **Step 7: Build**

```bash
cd dnr && trunk build --release --public-url ./ --dist ../site/do_not_run && cd ..
ls site/do_not_run   # Expected: index.html, *.js, *_bg.wasm
grep -c 'src="/' site/do_not_run/index.html   # Expected: 0
```

- [ ] **Step 8: Manual check** — `python -m http.server -d site 8000`, open `http://localhost:8000/do_not_run/`: boot gauge → dossier, `1/2/3`, ←/→, `p` secret; at 360 px wide the dossier is visible.

- [ ] **Step 9: Commit** — `git add dnr site/do_not_run && git commit -m "feat: DO_NOT_RUN dossier as ratzilla WASM app"` (confirm `dnr/target` is ignored).

---

### Task 10: Host DO_NOT_RUN in the shell

**Files:**
- Create: `site/js/views/dnr.js`
- Modify: `site/js/main.js` (`handleAction` case `dnr`), `site/style.css`

**Interfaces:**
- Consumes: Task 9 messages.
- Produces: `openDnr(el: HTMLElement) → Promise<boolean>` — `true` after a normal exit, `false` if it failed to load.

- [ ] **Step 1: Implement `openDnr`.** Print `exec ./DO_NOT_RUN …` first (main.js). `fetch('do_not_run/index.html')`; if not `ok` → resolve `false`. Mount a full-screen `<iframe src="do_not_run/index.html" title="DO_NOT_RUN">` and, below it, buttons `[1] [2] [3] [q]` that `postMessage({dnr:'key', key}, '*')` into `iframe.contentWindow` and then refocus the iframe (Review Focus). Focus `iframe.contentWindow` on load. If `"dnr:ready"` hasn't arrived within 8 s → unmount, resolve `false`. On `"dnr:exit"` → unmount, resolve `true`. Ignore messages whose `source` isn't the iframe's window.
- [ ] **Step 2: Wire `handleAction`** — on `false` print red `bash: ./DO_NOT_RUN: cannot execute binary file`; either way re-enable and refocus the prompt.
- [ ] **Step 3: Manual check:** run by typing and by clicking `DO_NOT_RUN*`; keys work immediately without clicking into it; buttons switch tabs and keyboard still works after clicking them; `q` and `[q]` return to a focused prompt; rename `site/do_not_run` temporarily → red "cannot execute" line, shell still usable; rename back.
- [ ] **Step 4: Commit** — `git commit -m "feat: run DO_NOT_RUN from the shell"`

---

### Task 11: `rm -rf / --no-preserve-root` easter egg

**Files:**
- Create: `site/js/views/rmrf.js`
- Modify: `site/js/main.js` (`handleAction` case `rmrf`), `site/style.css`

**Interfaces:**
- Consumes: `walk`/`buildFs` (Task 3), `PANIC`, `RESTORED` (Task 2), `glitch`/`decrypt` (Task 1), `runBoot` (Task 7).
- Produces: `runRmrf(el: HTMLElement, { paths: string[], termEl: HTMLElement, reduced: boolean }) → Promise<void>`.

- [ ] **Step 1: Implement `runRmrf`** per spec §4, ~6–8 s total: (1) `removed '<path>'` lines for every `walk()` path plus ~40 system paths (`/usr/bin/…`, `/etc/…`), fast; (2) existing terminal lines glitch out bottom-up and disappear; (3) `PANIC` lines in red; (4) black, then `RESTORED` decrypting in; (5) resolve. Any key skips to step 4. Reduced motion: skip 1–2 animations, show panic and message only.
- [ ] **Step 2: Wire `handleAction`**: `runRmrf` → clear terminal → `runBoot({returning: true})` → `startShell()`.
- [ ] **Step 3: Manual check:** the full sequence plays; mashing keys during it skips ahead and nothing typed lands at the new prompt (Review Focus); `rm -rf /` alone only prints the refusal; `rm -rf /*` also triggers it.
- [ ] **Step 4: Commit** — `git commit -m "feat: rm -rf / easter egg"`

---

### Task 12: README, deploy notes, final verification

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write `README.md`** (short): what it is; run locally (`python -m http.server -d site 8000`); tests (`npm test`, `cargo test --manifest-path dnr/Cargo.toml`); rebuild DO_NOT_RUN (Task 9 Step 7 command); where to edit copy (`site/js/content.js`, `dnr/src/content.rs`); deploy: **Render** static site with publish directory `site`; **GitHub Pages** needs the repo public (or a paid plan) and a Pages workflow that uploads `site/` (`actions/upload-pages-artifact` with `path: site`), never branch-based.
- [ ] **Step 2: Run all tests** — `npm test` and `cargo test --manifest-path dnr/Cargo.toml`. Expected: all pass.
- [ ] **Step 3: Subpath check**

```bash
rm -rf tmp && mkdir -p tmp/my-portfolio && cp -r site/. tmp/my-portfolio/
python -m http.server -d tmp 8001
```

Open `http://localhost:8001/my-portfolio/`: full flow works, images and DO_NOT_RUN load; `http://localhost:8001/my-portfolio/docs/` → 404.
- [ ] **Step 4: Full manual pass** in a desktop browser and at 375 px: keyboard-only, mouse-only, touch; returning-visitor skip; reduced motion; first-visit stopwatch ≤ 8 s; a recruiter-style run (no typing at all, only clicks/taps) reaches every project in under 30 s.
- [ ] **Step 5: Confirm `../itlogsandwich` untouched** — `git -C ../itlogsandwich status --short` empty, same branch as before.
- [ ] **Step 6: Commit** — `git commit -m "docs: README with run, test and deploy notes"`
