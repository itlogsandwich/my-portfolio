# my-portfolio

A portfolio that boots like a hacked Arch machine: break in, land in a root shell, browse the
projects. `./DO_NOT_RUN` runs the [itlogsandwich](https://github.com/itlogsandwich/itlogsandwich)
dossier, the real Rust app compiled to WebAssembly.

Everything works by keyboard (real commands, Tab, history, vim motions) and by mouse or tap.
Try `help`. Don't try `rm -rf / --no-preserve-root`.

## Run locally

```sh
python -m http.server -d site 8000   # then open http://localhost:8000
```

Only `site/` is ever served. `docs/`, `test/` and `dnr/` stay private to the repo.

## Tests

```sh
npm test                                   # shell, filesystem, parser, effects, content, URLs
cargo test --manifest-path dnr/Cargo.toml  # the dossier
npm run e2e                                # browser checks in headless Firefox (FIREFOX=path to override)
```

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
