# Hyprland Desktop — Design

Date: 2026-12-12
Builds on: `docs/superpowers/specs/2026-12-12-terminal-portfolio-design.md` (the terminal
portfolio, shipped on `feat/terminal-portfolio`). Everything there still holds unless this
document changes it.

## Intent

After the break-in, the visitor should land on a real-looking Arch desktop instead of a bare
terminal: the portfolio *is* the machine. The owner pointed at a browser-OS portfolio
(a macOS-style desktop with a menu bar, icons, dock and floating windows) and asked for "our
Arch Linux variation": the Omarchy experience. Plymouth unlock → autologin → **Hyprland**:
tiling windows, Waybar on top, a Walker-style launcher. Plus a file manager "for a proper view
of things".

## Goals

- Boot / break-in as today, then the desktop fades in.
- Hyprland-style **tiling**: windows split the screen automatically (dwindle), with gaps,
  rounded corners and a red border on the focused window. Workspaces 1–5.
- **Waybar** across the top.
- A **file manager** window with a preview pane, so a project is one click away.
- A **launcher** (Walker-like) to open anything by name.
- The existing shell, project viewer, `less`, `vim` and DO_NOT_RUN become windows (or run
  inside a terminal window), not full-page takeovers.
- Every keyboard action also has a click/tap target. Works on phones.

## Non-goals

- Floating or draggable windows (except the launcher), resizing windows by drag, desktop icons,
  a dock. Hyprland has none of these by default.
- Persisting the window layout across reloads.
- New apps beyond terminal, files, project viewer and launcher (no image viewer, PDF viewer,
  browser, music player).
- A light theme.

## Anti-goals (failure even if it works)

- Looks like macOS/Windows, or like a copy of the reference site's design or assets.
- A recruiter can't reach the projects within ~30 s, or doesn't see that they're clickable.
- The desktop makes the boot slower than the current ≤ 8 s budget to a usable screen.
- Unusable on a phone.
- Breaking anything that works today (all current tests and flows keep passing).

## Constraints

Everything in the original spec's Constraints still applies: static, `site/` only, relative
URLs, no JS dependencies or build step, Node test runner, reduced motion, nothing private
leaked. Plus:

- **The Super/Windows key can't be the modifier.** In a browser on Windows it opens the Start
  menu; on macOS ⌘ shortcuts belong to the browser. The modifier is **Alt**, shown as `mod` in
  hints. Alt+Space is taken by Windows, so the launcher is `mod+D` (a common Hyprland binding).
  `mod+key` must never be swallowed by the terminal's input.

## Approaches considered

- **1. Extend the vanilla JS site with a small window manager — chosen.** The tiling layout is
  a pure function (tree → rectangles), unit-testable like the shell. Waybar, files and the
  launcher are new DOM modules. The existing views are refactored to mount inside a window
  instead of `document.body`. No new dependencies.
- **2. Move to a UI framework (Preact/Svelte).** More structure for many windows, but it adds a
  build step and dependencies and rewrites working code. Rejected.
- **3. Fixed CSS-grid layouts (1, 2, 3, 4 windows) instead of a split tree.** Barely less code,
  and opening/closing windows in any order stops looking like Hyprland. Rejected.

## Design

### Landing layout (decided: option A)

```
┌ ▐█▌ 1 2 3 4 5 ─── files: ~/projects ─────────── ⌁ ███  ▮▮▯ Barely Surviving  ⏻  12:19 ┐
│ ┌─ terminal ─────────────────────┐ ┌─ files: ~/projects ─────────────────────────────┐ │
│ │ (eye) root@███                 │ │ ⌂ Home     │ ▣ phantom-route  ▣ stride-hub │ prev │ │
│ │       OS: Arch Linux x86_64    │ │ ▣ Projects │ ▣ click-dat      ▣ nix-files  │ iew  │ │
│ │ root@███:~# ls                 │ │ 🗑 Trash    │ ▣ block-deez…   ▣ aurora     │      │ │
│ │ DO_NOT_RUN*  projects/  …      │ │            │ ▣ philip                       │      │ │
│ └────────────────────────────────┘ └──────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

Workspace 1 opens with the **terminal on the left** (banner + `ls` as today) and **Files at
`~/projects` on the right**, Files focused. Returning visitors get the same layout after the
short boot.

### Wallpaper

More than black (owner, on approval). Our own artwork drawn in CSS/inline SVG (no photos, no
Arch or Omarchy logos), visible in the gaps, on empty workspaces and behind the launcher. The
owner picked **W3, the eye**, with a twist (owner's idea): **the eye starts shut and opens as
the visitor discovers things.**

- *Discoveries* (each counts once): each of the 7 projects opened (viewer or Files preview),
  `about.txt`, `contact.txt`, the hidden `.bashrc` (`ls -a` or `cat`), running DO_NOT_RUN, the
  `p` secret inside it, getting trapped in vim (the containment note), using the launcher.
  Depth in the tree isn't used: it's only three levels, so the eye would open in seconds.
- Level = discoveries / total → stages *shut → slit → half → open*; each step is a slow
  blink-open of the lids (SVG), the red glow growing with it.
- At 100%: the redacted red pupil follows the cursor, and the bar's battery text changes from
  `Barely Surviving` to `PERCEIVED`.
- Saved in `localStorage` (returning visitors find it where they left it). `rm -rf /` shuts it
  again (the subject restored the filesystem). Log out keeps it.
- Reduced motion: stages change without animation; the pupil doesn't track.
- No slogan text. Behind the eye, two faint layers from the other options (owner): a dark
  subject-file page bottom-left with a dim CLASSIFIED stamp, and a few survey contour lines in
  two corners. Kept low-contrast so the eye stays the focus (canvas artboard W4).

### Waybar (top bar, ~28 px)

- **Left:** a launcher button (our `▐█▌` mark), workspace buttons 1–5 (active highlighted,
  occupied ones dotted, empty ones dim; click switches).
- **Center:** the focused window's title.
- **Right:** fake tray: network `⌁ ███`, battery `▮▮▯ Barely Surviving` (glitches like the
  banner), a power button (menu: *Lock* = replay boot, *Log out*/*Reboot* = clear the
  returning-visitor flag and replay the full break-in), and a real local clock `HH:MM`.

### Tiling (dwindle) and window rules

- Each workspace has a binary split tree. A new window splits the **focused** window: side by
  side if that window is wider than tall, stacked otherwise (Hyprland's dwindle). Closing a
  window gives its space to its sibling.
- Gaps 6 px between windows, 12 px to the screen edge; 2 px border, radius 8 px; focused border
  red, others dark grey. Short open/close animation (off under reduced motion).
- If a new tile would be smaller than ~360×220 px, the window opens on the next empty workspace
  instead (and that workspace is shown).
- `mod+F` toggles the focused window full-screen on its workspace.
- Clicking a window focuses it; keyboard input goes to the focused window only.

Keybindings (`mod` = Alt), each with a click equivalent:

| Keys | Action | Click equivalent |
|---|---|---|
| `mod+Enter` | new terminal | launcher → Terminal |
| `mod+E` | new Files window | launcher → Files |
| `mod+D` | launcher | bar `▐█▌` button |
| `mod+Q` | close focused window | window close button `×` |
| `mod+1…5` | switch workspace | bar workspace buttons |
| `mod+Shift+1…5` | move focused window to workspace | — (keyboard nicety only) |
| `mod+h/j/k/l`, `mod+arrows` | focus neighbour | click the window |
| `mod+F` | full-screen toggle | double-click the title |

Each window has a thin title strip (title + `×`), styled like a Hyprland window with a title
plugin: present for mouse users, not a macOS title bar.

### Apps (window kinds)

- **Terminal** — the existing shell, one `createShell` per window (own cwd and history).
  `less` and `vim` run **inside that terminal window** (they're terminal programs); `q` returns
  to its prompt. `./DO_NOT_RUN` also runs inside the terminal window (the iframe fills it),
  with the `[1][2][3][q]` buttons along its bottom. `exit` closes the window.
  `open`/`xdg-open` of a project opens a **viewer** window (a GUI app), tiled next to it.
- **Files** — see below.
- **Viewer** — the existing project viewer, as a window titled `<project> — viewer`.
  `q`/Esc/`×` close it.
- **Launcher** — see below. The only floating window; not part of the tiling tree.

What used to be full-page:

- Boot / break-in, the kernel panic and the restore notice stay **full-page** (they happen
  "before" or "outside" the desktop).
- `rm -rf / --no-preserve-root`: the deletion log scrolls in that terminal, then every window
  glitches and closes one by one, the bar goes last, then the panic → restore → short boot →
  landing layout.
- `exit` in the last terminal just closes it; an empty workspace shows the wallpaper and a dim
  hint: `mod+Enter terminal · mod+E files · mod+D launcher` (each clickable).
- The `reboot`/`logout` commands (new, small) do what the power menu does.

### File manager

```
┌─ files: ~/projects ───────────────────────────────────────────────── × ┐
│ ‹ › ⌂ / root / projects                                    7 items     │
│ ┌──────────┐ ┌────────────────────────────────┐ ┌────────────────────┐ │
│ │ ⌂ Home   │ │  ▣          ▣          ▣        │ │ [screenshot]       │ │
│ │ ▣ Projects│ │ phantom-   stride-hub click-dat │ │ Stride             │ │
│ │ 🗑 Trash  │ │ route                           │ │ keyboard-first app │ │
│ │          │ │  ▣          ▣          ▣        │ │ launcher for …     │ │
│ │          │ │ nix-files  block-deez aurora    │ │ stack: Rust · Tauri│ │
│ │          │ │  ▣                              │ │ [repo] [open]      │ │
│ │          │ │ philip                          │ │                    │ │
│ └──────────┘ └────────────────────────────────┘ └────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

- Browses the same virtual filesystem as the shell (`fs.js`), so they always agree.
- **Path bar** with clickable breadcrumbs and back/forward/home; **sidebar** Home, Projects,
  Trash; **icon grid** with distinct icons for folders, project folders, text files, images
  and the executable; status line with the item count.
- **Single click selects; double-click / Enter opens.** Selecting a **project folder** fills the
  **preview pane**: screenshot (or PHILIP's logo), title, blurb, stack, and buttons `repo` /
  `website` / `open` (open = viewer window). One click from landing to seeing a project.
- Double-click a project folder enters it (`README.md`, `screenshot.png`/`logo.png`, `LINKS`).
  Opening README/images → viewer window; `LINKS` / `about.txt` / `contact.txt` → a new
  terminal window running `less <file>` that closes on `q`; `DO_NOT_RUN` → a new terminal
  window running it, closing when it exits.
- Keys: arrows or `h/j/k/l` move the selection, Enter opens, Backspace goes up.
- Trash is empty: `Trash is empty. Some things can't be deleted.`
- Narrow window (phones, small tiles): the preview pane moves under the grid.

### Launcher (Walker-like)

`mod+D` or the bar button opens a centered panel: a search input and a list. Entries: apps
(Terminal, Files, DO_NOT_RUN), the seven projects (with their stack as a subtitle), and About,
Contact. Typing filters (case-insensitive subsequence match, best matches first);
`↑/↓` or `Ctrl+j/k` move, Enter opens, Esc or a click outside closes.

### Phones (< 700 px wide)

- **Monocle:** one window fills the screen below the bar. The bar shows open windows as tabs
  (instead of 1–5) plus the launcher button and clock; tapping a tab shows that window.
- Landing: Files at `~/projects` is shown first, the terminal is the second tab (recruiters
  tap folders; developers tap the terminal tab).
- The launcher is full-width. Files uses one column with the preview pane under the grid.

### Keyboard focus (replaces today's global listeners)

Today `term.js`, `views/scroll.js`, `boot.js` and `rmrf.js` listen on `document`. With several
windows that breaks: keys must reach only the focused window. The window manager owns the one
document-level `keydown` listener: it handles `mod+…` bindings first, then forwards the event to
the focused window's handler. Boot and the panic keep their full-page listeners while they run
(the desktop isn't receiving input then).

### Accessibility

Each window is a labelled region (`role="region"`, `aria-label` = its title); the bar is a
`<nav>`; workspace buttons and window buttons are real `<button>`s; the launcher is a
`role="dialog"` with a labelled input. Reduced motion disables window animations and glitches.

## Testing

- Pure modules with `node --test`: the dwindle layout (tree → rects: splits, gaps, closing
  gives space to the sibling, min-size → next workspace), window-manager state (open, close,
  focus, focus by direction, move to workspace, full-screen), launcher filtering and ranking,
  and the file manager model (listing, selection, navigation, what "open" does per node kind).
- Browser checks with the headless-Firefox driver used so far: landing layout, every
  keybinding and its click equivalent, Files → preview → open, launcher, terminal + `less`/`vim`/
  DO_NOT_RUN inside a window, `rm -rf`, phone monocle with tabs, reduced motion, subpath. The
  driver and checks get committed under `scripts/e2e/` (not served), with the Firefox path in an
  environment variable, so they can be re-run.
- Every existing test and flow keeps passing.

## Left to the builder

Exact colours beyond the existing palette, icon drawings (inline SVG), wallpaper details,
animation timings within the budgets, module split, the window title strip's exact look.

## Calls made after review

- **Browser-check driver:** the WebDriver-BiDi driver already used for the terminal build
  (headless Firefox over Node 24's built-in `WebSocket`, no dependencies) is committed under
  `scripts/e2e/` with its check scripts. Firefox path from `FIREFOX` (default: the Windows
  install path). Local only, no CI workflow. Not served (outside `site/`).
- **Lock is a real lock:** the Plymouth passphrase screen appears *over* the live desktop (no
  ACCESS DENIED, no exploit log); any key/tap adds a dot, Enter or a tap on the field unlocks,
  and every window comes back untouched. *Log out* / *Reboot* (menu or command) tear the desktop
  down, clear the returning-visitor flag and replay the full break-in.
- **`exit` closes the terminal window** (Hyprland behaviour); `test/shell.test.js`'s
  `exit → reboot` expectation changes accordingly. `logout`/`reboot` are the new commands.
- **`mod` keys inside DO_NOT_RUN:** the iframe is same-origin, so the window manager also listens
  on its `contentWindow` and handles `mod+…` there; no WASM rebuild needed.
- **Alt shortcuts the browser already owns** (e.g. Alt+←/→ history, Alt+D/E/F menus on some
  browsers): each binding is checked to be capturable with `preventDefault` in Firefox and
  Chromium; one that can't be is dropped or remapped, and the key hint changes with it.
- **Monocle breakpoint** is wherever the landing layout's two tiles would fall under 360 px
  (≈ 760 px wide), not a fixed 700 px.
- **No workspace has room:** the window opens on the current workspace anyway (smaller than the
  minimum) rather than failing.
