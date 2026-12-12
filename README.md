# No More Beyond

No More Beyond, a browser game (static site), with its tools, design docs, art, audio and claude.ai artifacts.

Browser-based isometric twin-stick survival roguelike. Carve controllable space through an immense swarm of alien self-replicating machines.

## Run locally

The game is static HTML/JS with no build step. Some modules (`.mjs`) need to be served over HTTP rather than opened as a file:

```
npx serve .
# or
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Layout

- `index.html` — the old twin-stick game; the site root (`/`) redirects to `v2.html`, the current game (src/main.js)
- `catalog.js` — gameplay registry (`GAME`): IDs, tuning values, limits
- `card-copy.js`, `editor-copy.js` — card text
- Feature modules (`arsenal.js`, `siege.js`, `ring.js`, …) patch earlier systems in load order; later files override earlier ones
- `art/`, `audio/`, `fonts/`, `assets/` — media

## Source of truth

- **Design:** [`docs/design.md`](docs/design.md) (master copy; the Google Doc on Drive is the pre-audit archive)
- **Code navigation:** [`CODEMAP.md`](CODEMAP.md)
- **Card names, text and per-rank values:** Card Editor
- **Code:** this repository

## Checks

Run `scripts/check.sh` before a merge. The last line is `CHECK PASS` or `CHECK FAIL`. The header of [`scripts/check.sh`](scripts/check.sh) lists each check.

`scripts/check.sh` runs `python3 tools/check.py`. This script selects the game tests in `tests/` from the changed files. The table in [`tools/README.md`](tools/README.md) lists each tool.

## Benchmark

Add `#bench` to the game URL to run the seeded performance benchmark (about 75 seconds). See [`bench/README.md`](bench/README.md).

## Syncing cards from the Card Editor

The Card Editor is where card names, text, rarity and display rows are edited. To bring edits into the game, ask Claude to "sync cards". It exports the editor's data, then runs:

```
python3 tools/sync_cards.py <export-dir>
```

This rewrites `data/cards.json` (the versioned record) and regenerates `editor-copy.js` (what the game reads). Never edit `editor-copy.js` by hand. Gameplay stat values live in code and are not changed by a sync.

## Versions

Each published build is tagged (`v37`, `v38`, …). Imported from the published artifact at v37 on 2026-10-29.
