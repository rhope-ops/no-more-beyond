# T30 node field build (multi-session brief, nmb-worker)

Written by the Claude Code orchestrator, 2026-11-07. Replaces the GPT-OK T30 row. One worker session per phase; each phase is its own `cc/t30<x>-<topic>` branch from current `main`, reviewed and merged before the next starts.

## Goal and spec
Replace the T24 tabbed pyramids and the v56 stop-gap with the T29 node field exactly as the Node Previewer shows it.
- Spec: `docs/design.md` §9 "T29 node field" (layout, trees, buying, refund, costs) and §9 "T24 tree overhaul" (node effects that survive).
- Reference: `previews/node-previewer.html` (the published Node Previewer artifact is the same file). Same layout, constellation stars, root-only labels, zoom/pan/tilt, hover/purchase/keystone sounds, idle arena drawn with the game's `NEON`/`NMBHUD` code. Match it; do not reinterpret.
- Tree data: the previewer's `TREES` and `UTIL` arrays (line ~159 and ~213) become `GAME.permanentNodes` data in `catalog.js`.
- Provisional defaults (built and marked `// PROVISIONAL D26x`; the Administrator has not answered): D26b capstone switching from the pause menu; D26c both capstones of a tree can be owned and switched freely; D26d OVR is its own tree and the utility tree loses its Overdrive gate; D26e the T29 capstones replace Materiel Breach, Overpressure, Vector Seam, Event Horizon; D26f costs ×1.5 over §9 T29 (root 9, tiers 6/12/21, merge 45, capstone 75; utility scaled the same), kept as one multiplier in GAME so the unscaled option is a one-line change.
- Node effects: keep every T24 effect whose node survives. New nodes without an effect show EFFECT PENDING in the inspector. The DAB tree and the "?" tree are silhouettes (ghost) until T18/T19 and the final-weapon decision.

## Phases
| Phase | Branch | Scope | Allowed files | Done when |
|---|---|---|---|---|
| T30a | `cc/t30a-field-data` | Field data in GAME, purchase/refund rules (double-click buys all missing prerequisites when Echoes cover the path; refund returns the node and dependants at full value; Refund all; granted SLC root never refunded), save migration schema 34 → 35 with full refund (D19 rule), effects mapped from old node ids | `catalog.js` (`GAME.permanentNodes`), `memory.js`, `system-saves.js`, `pyramid-data.js` (delete when unused), new `tests/hardening/node_field_saves.js` | `check.py --no-perf` PASS; test covers migration refund total = Echoes spent, purchase path cost, refund cascade, granted root; `equiv_scenarios --ref <base>` differs only in the `saves`/`skills` scenarios and the report says why |
| T30b | `cc/t30b-field-screen` | The field screen in game, replacing `#skills-screen` pyramids, `design.js` pyramid UI, `menus.css` §7 and the stop-gap (`node-field.html`, `tools/node_field.py`, the `#skills-field` button, its AGENTS.md tools row) | new `node-field.js` (screen), `index.html` (script tag, remove stop-gap), `menus.css`, `design.js` (delete replaced code), `AGENTS.md` tools row only, `tools/screens.py` (add the field screen) | screenshot from `tools/screens.py` next to the previewer at the same view; idle arena pooled and bounded (hard cap in GAME); menu frame cost from a `bench.py`-style timing ≤ 6.9 ms CPU headless (144 Hz budget) and reported |
| T30c | `cc/t30c-capstone-switch` | Capstone switching from the pause menu (D26b default), one active capstone per tree | pause menu owner (grep `pause`), `catalog.js` (capstone flags only), test | test: switching changes the active effect; only one active per tree |
| T34 | `cc/t34-opening-armory` | Opening Armory (Drafting capstone): run-start selection of every weapon not carried, Innate card face, cards shrunk to fit one screen; first earned level-up draft excludes owned weapons; D26g default weapons only, DAB only once its root is owned | drafting owner (`drafting.js`), card face owner (read-only use of `card-art.js`; no card text or values), test | smoke drafting rules still PASS (start kit BMR + SLC, first draft needs an earned level-up); new test for the armory offer set |

## Rules for every phase
- `AGENTS.md` "Delegation", `.claude/agents/nmb-worker.md`. No design decisions: list candidates with trade-offs. No card text or values (`data/cards.json`, `card-copy.js`, `editor-copy.js`).
- Checks: `python3 tools/check.py --no-perf`; the orchestrator runs perf and bench.
- Report per the worker definition, plus the list of `PROVISIONAL` values touched.
