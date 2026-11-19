---
name: sync-tuner
description: Port approved Omniversal Tuner versions into the game (game values, menus and screens, sound effects, and the visual presets). Use when the Administrator or a brief says "sync tuner" or "sync visuals", or asks to port tuner changes into the game.
---
# Tuner sync

Omniversal Tuner: https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn (replaces the Visual Tuner https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj; its db was empty, nothing migrated).
Source `previews/tuner/`, built by `python3 tools/build_tuner.py` into `previews/omniversal-tuner.html` plus the publish
folder `.venv/omni/` (page + `files.json`, the game copy the Tuner runs live).

- Database: `items` (one doc per item: `kind`, `params`, `version`, `approved`, `approvedParams`, `ported`) and
  `items/<key>/versions`; `snapshots` (whole-tuner A/B snapshots, not ported); `notes/<key>` (the Administrator's notes for Claude).
- Port **only `approvedParams`**. Items with no approved version: list them for the Administrator; never port `params`.

## Sparse kinds (game, theme, screen, sfx): the tool writes them
1. Read the items: ArtifactData `list` on collection `items` with `out_dir` (e.g. scratchpad `tuner-items/`).
2. `python3 tools/sync_tuner.py --items <out_dir> --dry-run`; check the plan. A FAILED or NOT FOUND row (value built by
   code, text rendered by JS) is a manual edit in the owning file, or a question for the Administrator.
3. Run it without `--dry-run` and with `--writeback <file>`. It writes catalog.js / system-sfx.js / the stylesheets /
   index.html, then re-evaluates the JS with node and restores everything if any value reads back wrong.
4. Changed values that touch an Administrator-set invariant (`.claude/skills/nmb-rules/SKILL.md`, the Tuner's FAIL checks) need his explicit decision first.
5. Checks: `python3 tools/check.py` (smoke guards the invariants). Per-frame values (FX budgets, swarm, terrain):
   profile before and after with `tools/drawprof.py` and report the delta (FPS first).
6. Rebuild the Tuner (`python3 tools/build_tuner.py`) so its defaults match the new source, and republish it
   (see Publish). Then write the writeback batch with ArtifactData `batch` (records `ported` per item).

## Visual kinds (palette, enemy, states, fx, terrain): manual port
The Visuals section draws its own model of the art, so its params are not GAME paths. Port palette → `GAME.palette`;
enemy, terrain and effect params → `GAME.art` and the owning drawers in `neon-art.js`, `terrain.js` and the weapon
files. Profile with `tools/drawprof.py` as above. Record the port with an `update` of `ported` on the item.

## Publish (Tuner page changes)
`python3 tools/build_tuner.py --test` must print TEST PASS. Read the artifact first, then publish
`.venv/omni/index.html` to the URL above with `files` = `.venv/omni/files.json` (`.opus` entries carry
`contentType: audio/ogg`); capabilities `{"db":{}}` are stored, so omit them on a republish. Report each item as: approved + ported / approved + not ported (why) / not approved.
