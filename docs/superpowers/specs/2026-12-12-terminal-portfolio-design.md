# Terminal Portfolio Website — Design

Date: 2026-12-12
Folder: `my-portfolio/` (local, not yet a git repo). GitHub repo `itlogsandwich/my-portfolio`
(private) holds an old Vue 3 + TS + Vite + Tailwind starter (2 commits): **replace it entirely**.
Clone/attach it, remove the starter in one commit (history kept), build on top.
Sibling reference: `../itlogsandwich` (ratatui "redacted dossier" profile README)

## Intent

A portfolio website for navigating the owner's projects, presented as a fake Arch Linux
machine the visitor "breaks into". The projects are the content; the classified /
restricted aesthetic of the itlogsandwich README (SCP-style redactions, decrypting text,
glitches, monochrome + red) is how they're presented. Curious developers get a real
shell to poke at; a recruiter clicking around still reaches every project.

## Goals

- Boot → break-in → root shell → browse projects, all inside one terminal-looking page.
- A real (fake) shell: typed commands, Tab completion, ↑/↓ history.
- Vim motions and arrow keys in every full-screen view; a read-only `vim`.
- Everything also works with mouse / tap: no visitor can get stuck.
- The itlogsandwich dossier lives on as an executable, `DO_NOT_RUN`.
- Each project opens to a description, a screenshot, and its links.
- An `rm -rf / --no-preserve-root` easter egg.

## Non-goals

- Real Linux / a real emulator, a writable filesystem, persistence of anything typed.
- Shareable deep links to a project (`/#/projects/x`). Can come later.
- Auto-listing GitHub repos. The project list is hand-curated.
- A CMS, or a build step for the site itself (only DO_NOT_RUN is compiled, see below).

## Anti-goals (failure even if it works)

- A recruiter can't reach the project list within ~30 s, or doesn't realise they can click.
- The intro can't be skipped or sped up, or replays in full on every visit.
- Looks like a generic "terminal portfolio" template.
- Broken or unusable on a phone.
- Wears Omarchy's or Arch's branding as if it were theirs: the boot logo is the owner's
  own mark; "Arch" appears only as text a real system would print (kernel string, fastfetch `OS`).

## Constraints

- Static hosting: GitHub Pages or Render (owner decides at deploy time). Free Pages needs
  the repo public; Render works from the private repo. Use **relative URLs only** so the
  site works both at a domain root and under `/my-portfolio/` on Pages.
- **Only `site/` is ever served.** Everything public lives in `site/`; `docs/`, tests and
  scripts stay outside it. Pages deploys via an Actions upload of `site/` (not
  branch-based, which would serve the repo root or `/docs`); Render's publish directory is
  `site/`. Add an empty `site/.nojekyll`.
- The site: no build step, no framework, no JS dependencies. Tests use Node's built-in runner.
- DO_NOT_RUN: compiled from Rust to WASM **on the owner's machine** and the output committed,
  so neither host needs a Rust toolchain. Local toolchain: Rust 1.98, plus the
  `wasm32-unknown-unknown` target and `trunk`.
- Must not publish anything private: Aurora's repo is team-only and is never linked; no
  email or personal data beyond what the owner writes into the content file.

## Approaches considered

- **A. Plain HTML/CSS/JS, terminal drawn with DOM elements.** Clickable items, real
  `<img>` screenshots, text selection, screen readers and phones work natively. No build,
  deploys anywhere static. Cost: DO_NOT_RUN would be a JS re-creation of the Rust app.
- **B. A + DO_NOT_RUN as the real itlogsandwich ratatui app compiled to WASM via ratzilla —
  chosen ("for the love of the game").** The executable on the fake machine is the owner's
  actual Rust program. Costs: a wasm toolchain locally, a web-only copy of the dossier crate in this repo,
  a few hundred KB loaded only when DO_NOT_RUN starts, and key hand-off between the JS
  shell and the WASM app. No server: the output is static files.
- **C. xterm.js terminal emulator.** Rejected: clickable items, inline images, mobile and
  accessibility all fight it.

## Design

### Look

- Black background, light-grey monospace text, a single red accent — same palette as the
  dossier. Bold green for executables and blue for directories in `ls`, as real Arch does.
- Full-viewport terminal; text reflows to the window width (no fixed 80 columns).
- `prefers-reduced-motion`: no flicker/glitch, decrypt shown instantly, boot shortened.

### 1. Boot / break-in (Plymouth-style)

Modelled on Omarchy's disk-unlock screen (a Plymouth boot splash): black screen,
centered logo, a password field drawn as dots.

```
              ▐█▌ ███ ▐█▌          <- owner's own mark (placeholder: redaction bars)

           [ ••••••••••▌ ]
        Enter passphrase for /dev/███
```

- Any key or tap adds a dot; there is no password. Enter (or a tap on the field once it
  has ≥1 dot) submits. After ~4 s idle a dim hint appears: `(type anything, press Enter)`.
- Submit → field shakes, red **ACCESS DENIED** → screen drops to a text log typed out fast:
  ```
  [ !! ] LUKS header: authentication failed
  [ .. ] injecting key slot 7 .............. OK
  [ .. ] escalating privileges ............. OK
  [ OK ] root shell obtained
  ```
  then a few systemd-style `[  OK  ] Started …` lines, then the shell.
- Speed: any key/click during the log fast-forwards it. Target ≤ 8 s from page load to
  shell for someone who just presses Enter.
- Returning visitor (flag in `localStorage`, no expiry): skip the dots, show a one-line
  "[ OK ] root shell obtained (cached exploit)" and go straight to the shell. `exit`/
  `logout` clears the flag, so the full break-in can be replayed on purpose.

### 2. Shell

Prompt: `root@███:~#` (redacted hostname). On entry the shell prints the fastfetch-style
banner then runs `ls` as if typed:

```
   <owner ASCII art>       root@███
                           ---------
                           OS: Arch Linux x86_64
                           Shell: bash
                           Languages: Rust, ...
                           Status: Barely Surviving   <- glitches like the dossier
                           Hint: type `help` or click anything

root@███:~# ls
DO_NOT_RUN*  projects/  about.txt  contact.txt
```

Virtual filesystem (read-only):

```
/root
├── DO_NOT_RUN            executable
├── about.txt
├── contact.txt           GitHub link + whatever the owner adds
├── .bashrc               prints the banner; `cat` shows it
└── projects/
    ├── phantom-route/     README.md  screenshot.png  LINKS
    ├── stride-hub/
    ├── click-dat/
    ├── nix-files/
    ├── block-deez-chains/
    ├── aurora/
    └── philip/
```

Commands:

| Command | Behaviour |
|---|---|
| `ls [-a] [-l] [path]` | lists; entries are clickable |
| `cd`, `pwd` | normal; `cd` alone → `~` |
| `cat <file>` | prints file; `cat` on a project README opens the project viewer |
| `less <file>` | full-screen pager (j/k, gg/G, q, arrows) |
| `vim`/`vi`/`nvim <file>` | read-only vim (below) |
| `open`/`xdg-open <project dir>` | project viewer |
| `./DO_NOT_RUN` (also `DO_NOT_RUN`, `bash DO_NOT_RUN`) | launches the dossier |
| `fastfetch` | reprints the banner |
| `help` | lists commands; each is clickable |
| `clear` / Ctrl+L, `history`, `echo`, `whoami` (`root` … `for now.`) | |
| `sudo …` | `you are already root. that should worry you.` |
| `pacman …` | refuses in character |
| `rm -rf /` | real GNU refusal: `rm: it is dangerous to operate recursively on '/'` / `rm: use --no-preserve-root to override this failsafe` |
| `rm -rf / --no-preserve-root` (flags in any order, also `rm -fr`) | easter egg |
| other `rm` | `rm: cannot remove '<x>': Read-only file system` |
| `exit` / `logout` | reboot to the boot screen |
| unknown | `bash: <cmd>: command not found` |

- Tab completes commands and paths; ↑/↓ history; Ctrl+C cancels the line (`^C`).
- **Click / tap**: clicking an `ls` entry types the matching command visibly and runs it
  (dir → `cd` + `ls`, project dir → `open`, file → `cat`, `DO_NOT_RUN` → `./DO_NOT_RUN`).
  Tapping the prompt focuses a hidden input so the phone keyboard opens.

### 3. Full-screen views (shared keys)

All views: `j`/`k`/↓/↑ scroll, `gg`/`G` top/bottom, `q`/Esc back to the shell, and a
clickable footer hint (`[q] back`, etc.).

- **Project viewer** — title (decrypts in), short description, screenshot `<img>`, stack
  line, links: `[r] repo` and/or `[w] website`, clickable, open in a new tab.
- **less** — plain pager with `(END)` / `:` status line.
- **vim (read-only)** — line numbers, `~` filler lines, status line `"file" [readonly]`.
  `:q`, `:q!`, `ZZ` exit; `:w`/`:wq` → `E45: 'readonly' option is set (add ! to override)`,
  `:wq!` → same joke refusal. Ctrl+C shows vim's real hint
  `Type  :qa  and press <Enter> to exit Vim`. After 3 failed attempts a red line appears:
  `[CONTAINMENT NOTE] Subject is trapped in vim. Do not assist.`, and a clickable `[:q]`
  is always visible in the footer for mouse users.
- **DO_NOT_RUN** — see section 3a.

### 3a. DO_NOT_RUN (Rust → WASM)

The real itlogsandwich app, unchanged in look and copy, running in the browser.

**Where the code lives:** a separate copy in this repo, `dnr/` (owner's decision).
`../itlogsandwich` is not modified: its README, `demo.tape`, GIF and record workflow stay
there and are **not** copied. The two copies may drift; that's accepted.

- Copy `src/app.rs`, `content.rs`, `effects.rs`, `ui.rs` from `../itlogsandwich` (at its
  `main`). Replace `main.rs` with the web entry. Web-only crate: no terminal `cargo run`.
- `app.rs`/`ui.rs` tests use crossterm's `KeyCode`; switch them to `ratzilla::event::KeyCode`
  (crossterm doesn't build for wasm). Otherwise the copied files stay as they are.
- Cargo: `ratzilla = "0.3.1"`,
  `ratatui = { version = "0.30", default-features = false, features = ["std"] }`.
  **Verified 2026-12-12:** compiles for `wasm32-unknown-unknown` with no crossterm in the
  tree, and `cargo test` on the host (Windows) links and passes with `TestBackend`.
  Without `std`, host tests fail to link (`critical_section` symbols missing).
- Web entry: `DomBackend` + `Terminal`, `on_key_event` → `on_key`, `draw_web` closure
  calls `app.on_tick()` on a 33 ms clock (not once per animation frame, so speed matches
  the terminal) and `ui::draw`. Seed from `js_sys::Date::now()`.
- Quit: when `app.quit` is set, call `window.parent.postMessage("dnr:exit", "*")`.
- Accept injected keys: listen for `message` events `{dnr: "key", key: "1"}` and feed
  them to `on_key` (used by the parent's touch/mouse buttons below).
- Build: `trunk build --release --public-url ./ --dist ../site/do_not_run` from `dnr/`,
  output committed. `dnr/index.html` is trunk's page (font sizing, no margins).

**In the portfolio:** `./DO_NOT_RUN` prints a short line (`exec ./DO_NOT_RUN …`), then
shows a full-screen `<iframe src="do_not_run/index.html">` and focuses it. The iframe
isolates ratzilla's DOM, CSS and key listeners from the shell, and loads the WASM only
on first run.

- Below the iframe, the parent page renders clickable buttons `[1] [2] [3] [q]` that
  postMessage keys in, so mouse and touch users can switch tabs and leave without a
  keyboard. (`p` stays hidden: no button.)
- On `dnr:exit`, remove the iframe, return focus to the shell prompt.
- Phone width: the app needs ≥ 64×18 cells (`MIN_W`/`MIN_H`). The iframe page sets its
  font size from the viewport width so 64 columns always fit, instead of showing
  "TERMINAL TOO SMALL".
- If the WASM fails to load: print `bash: ./DO_NOT_RUN: cannot execute binary file`
  in red and stay in the shell.

### 4. Easter egg: `rm -rf / --no-preserve-root`

1. `removed '/root/projects/…'` lines scroll fast (real-looking paths from the virtual FS
   plus a burst of system paths).
2. The on-screen history and banner are eaten: characters glitch out line by line.
3. Fake kernel panic: `Kernel panic - not syncing: Attempted to kill init!` + a short
   red trace.
4. Black, then a dossier-style message, decrypting in:
   `Subject has restored the filesystem. This incident has been logged.`
5. Reboot into the boot screen, short path (returning-visitor flow). Any key skips ahead.

### 5. Projects (content)

All copy in one content module, like `content.rs`. Screenshots are downloaded into
`assets/projects/` (not hot-linked).

| dir | Source | Links | Screenshot |
|---|---|---|---|
| `phantom-route` | github.com/itlogsandwich/phantom-route — "PHP Finals Project with Kyle" | repo | first image in its README |
| `stride-hub` | github.com/itlogsandwich/stride-hub — keyboard-first app launcher for Windows | repo | `docs/screenshots/search.png` |
| `click-dat` | github.com/itlogsandwich/click-dat — personal auto clicker | repo | README image |
| `nix-files` | github.com/itlogsandwich/NixFiles — IT-IMDBSYS finals project | repo | README image |
| `block-deez-chains` | github.com/itlogsandwich/block-deez-chains — Rust blockchain experiment | repo | README image |
| `aurora` | SKLoud team project (repo is team-only, **never linked or named**) | website `https://aurora.skloud.app` only | screenshot of the public site |
| `philip` | Capstone: PHILIP (Philippine Hazard Intelligence and Response Platform). All repos private; **org never named, nothing linked** | none: viewer shows `[ LINKS RESTRICTED ]` | none yet (owner adds later): viewer shows a redacted `[ IMAGE PENDING DECLASSIFICATION ]` block |

Descriptions: drafted by the builder from each README (2–4 lines, in-voice), marked as
drafts for the owner to edit. `about.txt`, `contact.txt` and fastfetch lines: placeholders
the owner fills in.

### 6. No-JS / crawlers

`<noscript>` block: plain list of the seven projects with their links, so the site is not
blank without JS and has something for link previews/search.

### File layout (builder may adjust)

```
site/                  everything served lives here, nothing else is
  index.html
  style.css
  .nojekyll
  js/main.js           screen state machine, keyboard/mouse routing
  js/content.js        ALL copy: projects, about, contact, banner art
  js/effects.js        decrypt / glitch / redaction (same behaviour as effects.rs)
  js/fs.js             virtual filesystem + path resolution
  js/shell.js          line editor, parser, commands, completion, history
  js/views/*.js        boot, viewer, less, vim, dnr (iframe host), rmrf
  assets/projects/*    screenshots
  do_not_run/          committed trunk output (generated, don't edit)
dnr/                   Rust crate: copied dossier + web entry, trunk index.html
test/*.test.js         node --test (imports from site/js/)
docs/                  specs and plans, never served
```

The JS side still needs the dossier effects for the boot screen, the project viewer and
the easter egg, so `effects.js` mirrors `effects.rs` (same xorshift, same glyph set, its
tests ported).

### Verification

- `node --test`: effects (same cases as `effects.rs`), path resolution (`..`, `~`,
  absolute, trailing `/`), parser (quotes, flags), `rm` detection (`-rf`, `-fr`, `-r -f`,
  flag order, with/without `--no-preserve-root`), completion.
- `dnr/`: copied `cargo test` passes; `trunk build --release` succeeds; `../itlogsandwich`
  has no changes (`git status` clean).
- DO_NOT_RUN in the browser: boot gauge, tabs by keys and by the parent's buttons, `p`,
  `q` returns to the shell with focus on the prompt, phone width shows the dossier (not
  "TOO SMALL"), and a missing `do_not_run/` gives the "cannot execute" line.
- Manual in a desktop browser and a phone-width viewport: full flow by keyboard only, by
  mouse only, and by touch; vim exit paths; easter egg; returning-visitor skip; reduced
  motion; served from a subpath (copy `site/` to `tmp/my-portfolio/`, run
  `python -m http.server` in `tmp/`, open `/my-portfolio/`); `docs/` not reachable.

## Left to the builder

Exact colours and font, ASCII art placeholder, exact boot/hack/panic text, animation
timings within the stated budgets, file split, how screenshots are cropped/sized.

## Calls made after review

- **Site lives in `site/`, the only folder ever served.** Branch-based Pages or a
  root-published Render site would also serve `docs/` (Pages even renders the Markdown).
  Deploy `site/` only: Pages via an Actions upload, Render with publish directory `site/`.
- **Returning-visitor flag in `localStorage`, no expiry** (was `sessionStorage`, which
  replays the full intro in every new tab, against the anti-goal). `exit` clears it.
- **Clicking a folder runs `cd` then `ls`**, so a mouse user never lands on an empty prompt.
- **DO_NOT_RUN fits phones by scaling its font**, not by changing the Rust app's layout.
- The team-only Aurora repo is not named anywhere in this repo.
- **DO_NOT_RUN is a separate copy in `dnr/`** (owner's call), without the README/GIF
  tooling; `../itlogsandwich` is untouched.
- **The old Vue starter in the GitHub repo is replaced entirely** (owner's call).

## Pre-implementation checks (2026-12-12)

- ratzilla 0.3.1 requires ratatui ^0.30.1; a throwaway crate with both compiled for
  `wasm32-unknown-unknown`, crossterm absent. ✔
- Toolchain: rustc 1.98.1, `wasm32-unknown-unknown` installed, trunk 0.21.14, Node 24. ✔
- README screenshot URLs (github user-attachments, raw.githubusercontent) download with a
  plain GET (HEAD returns 403; use GET). ✔
- `https://aurora.skloud.app` returns 200. ✔
- **PHILIP added (owner, 2026-12-12)**: content from its local READMEs only; no links (all
  repos private, no public site), screenshot later. A project with no `img` or no links
  renders the redacted placeholders above.
