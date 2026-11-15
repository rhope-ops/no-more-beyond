# Deploy v53 (2026-11-03, Claude Code)

Brief: `docs/tasks/archive/cc-deploy-v53.md`. The Administrator gave the go in the session. Precondition from `cc-env-check` (PR #14):
smoke PASS, `equiv --ref b02e42c` EQUIVALENT, both on main `6e6fae7` (`GAME.version` 53).

## Artifact
| | Before | After |
|---|---|---|
| URL | https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx (= claude.ai/code/artifact/23f5cc76-cd92-43e8-a339-91222c28e8ef) | same |
| Version id | `1793725580-6424` (v52) | `1793747120-a0e7` (artifact version 19, label "v53") |
| Files | 294 | 299 (+12 / −7) |
| Publishes | — | 1 (a first attempt was refused before upload: `.opus` needs `contentType: audio/ogg`; nothing changed) |

The live page was read in full before publishing; its index.html was byte-identical to `99b938b:index.html` (the v52
deploy commit), so the artifact had not changed since v52. No force.

## File set (derived from the files, not memory)
Script (scratchpad, one-off): `index.html` `src`/`href` refs → recursive ES-module `import`s → CSS `url()` → `art/*`,
`assets/*` (named in `relic.js`, `siege-art.js`, `recursive-fractal.js`) → `data/music/index.json` → every track with
`published` → every audio file in those manifests → `audio/sfx/samples.json` → every sample file. Result: 299 files, 37.0 MB.

Uploaded 96 files (4.2 MB): `index.html`, all 77 root scripts/styles, `music/*.mjs` (5), the 3 music JSONs,
`audio/sfx/samples.json`, plus the 10 new content-hashed audio files. Unchanged content-hashed audio, art, fonts and
assets (203 files) were kept server-side (hash in the name = same bytes).

**Added (12):** `menus.css`; `data/music/no-more-beyond.published.json`; `audio/music/no-more-beyond/{bed,motif,stars}-{0,1,2}-*.opus` (9, start-screen theme);
`audio/sfx/hover-glass-1b5f12c24e.opus` (remade hover).

**Removed (7), each proven unreferenced:**
| File | Proof |
|---|---|
| `dilation-model.mjs`, `hud-model.mjs`, `hud-visuals.mjs`, `live-hud.mjs` | deleted from main (Block 0); no reference in any game `.js/.mjs/.html` |
| `music/local-assets.mjs`, `music/revisions.mjs` | exist in repo but no game file imports them (only `music/{config,digest,engine,game-adapter,session}.mjs` are reachable from `system-music.js`) |
| `audio/sfx/hover-glass-8b9eaf363d.opus` | replaced in `samples.json` (the only SFX loader) by `hover-glass-1b5f12c24e.opus`; hash string appears nowhere in game files |

## Checks
| Check | Result |
|---|---|
| `tools/screens.py` (local, before publish; PR #14) | 6 screens, 0 page errors |
| Read-back of 8 published files (catalog.js, terrain.js, system-music.js, menus.css, both music JSONs, samples.json, one new .opus) | sha256 identical to local |
| Published file list | 299 paths = derived set exactly |
| Mirror of the 299 published files served locally, headless Chromium (`BROWSER_ARGS`) | **0 console errors, 0 warnings, 0 4xx/failed of 198 requests**; start screen visible, `GAME.version` 53; first click loads the menu theme (7 of 9 files in 6 s); New Game → `state` = play; Perihelion 46 files + 49 SFX fetched |
| Live claude.ai page, headless | **Not possible from this environment**: `claude.ai/api/frame/...` answers 403 without a signed-in session, and the proxy refuses the `*.frame.claudeusercontent.com` tunnel. The Administrator's first load is the live check. |

## Skipped / for the claude.ai session
- Live-page console check (above). Ask the Administrator to open the artifact with DevTools → Console once; expected empty.
- mixlive read +3.0 dB music-minus-effects (Nov 3 ref +2.0); not acted on (PR #14).

## What v53 contains (for the Administrator)
PR #13 Block 0 cleanup; card labels PWR/GEN/AUX + Acquisition; terrain flicker fix; Hierarch/NVN overlay stamps;
Chrono vignette cache; bench mixed-4000 (Shift+5) + warm-up wait; start-screen music, smoother hover sound, SFX −9 dB
trim; menu pass (`menus.css`).

**The Administrator next:** playtest, Shift+B (5 scenarios), Shift+P during any lag.
