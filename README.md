# my-portfolio

A portfolio that boots like a hacked Arch machine: break in, land on a Hyprland-style tiling
desktop, browse the projects in a terminal or the file manager. `./DO_NOT_RUN` runs the
[itlogsandwich](https://github.com/itlogsandwich/itlogsandwich) dossier, the real Rust app
compiled to WebAssembly. The wallpaper's eye starts shut and opens as you discover things.

Everything works by keyboard (real commands, Tab, history, vim motions) and by mouse or tap.
Try `help`. Don't try `rm -rf / --no-preserve-root`.

## Keys

`mod` is **Alt** (the Super/Windows key belongs to the OS, ⌘ to the browser).

| Keys | Action |
|---|---|
| `alt+Enter` / `alt+E` / `alt+D` | terminal / file manager / launcher |
| `alt+Q` | close the focused window |
| `alt+1…5`, `alt+Shift+1…5` | switch workspace, move the window there |
| `alt+h/j/k/l` or `alt+arrows` | focus a neighbour |
| `alt+F` | full-screen toggle |

Every one has a click: the bar's `▐█▌` launcher, workspace buttons, each window's `×`, the
power menu `⏻` (lock, log out, reboot). Phones get one window at a time, with tabs in the bar.

## Run locally

```sh
python -m http.server -d site 8000   # then open http://localhost:8000
```

Only `site/` is ever served. `docs/`, `test/` and `dnr/` stay private to the repo.

## Tests

```sh
npm test                                   # shell, filesystem, window manager, launcher, files, eye…
cargo test --manifest-path dnr/Cargo.toml  # the dossier
npm run e2e                                # browser checks in headless Firefox (~15 min)
npm run e2e -- 11-files 15-phone           # just some of them
```

The browser checks need Firefox (`FIREFOX=/path/to/firefox` to override the Windows default);
they serve `site/` themselves under `/my-portfolio/`, and screenshots land in `tmp/e2e-shots/`.

## Edit the copy

- Projects, about, contact, banner, fastfetch lines: `site/js/content.js`
  (screenshots go in `site/assets/projects/<id>.png`, then set `img` on the project).
- The dossier text: `dnr/src/content.rs`, then rebuild it (below).

## Rebuild DO_NOT_RUN

Needs Rust, the `wasm32-unknown-unknown` target and [trunk](https://trunkrs.dev).

```sh
cd dnr && trunk build --release --public-url ./ --dist ../site/do_not_run
```

Commit `site/do_not_run/`: the hosts serve it as-is and never need Rust.
`.gitattributes` keeps those files byte-exact, which trunk's integrity hashes require.

## Deploy

Static hosting, publish directory **`site`**. Never publish the repo root.

- **Render**: New → Static Site → this repo, build command empty, publish directory `site`.
  Works from a private repo.
- **GitHub Pages** (set up): `.github/workflows/pages.yml` deploys `site/` on every push to
  `main`. One-time: make the repo public (or use a paid plan), then Settings → Pages →
  Source: *GitHub Actions*. Don't switch to branch-based Pages: it would serve `docs/` too.
