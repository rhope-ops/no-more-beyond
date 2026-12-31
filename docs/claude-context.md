# The older games: what was decided wrongly before
For work on the twin-stick game and `v2.html`. Westerlund has its own files: `docs/westerlund/README.md`.

## Decisions that were gotten wrong
- Chrono: 0.5 % time scale while aiming SLC/SWP/NAM/CLR (`GAME.shared.chrono.scale = .005`; design.md §3 decides). OVR has its own time curve. Never merge the two.
- BMR (Block Materiel Rifle) is the player's name for it everywhere. The internal id stays `BLK`. Don't rename internals.
- Red is for enemy shots, warnings and danger. Enemy bodies get only small red details. The ground never blends with enemies.
- The new NAM (pull, siphon, explosion) is approved and not built; the old capture and mass cards need a look through card sync.
- Music tools: `.claude/skills/nmb-rules/SKILL.md` "Music".
- LVL 60 at 15:00 is the goal of progression. Don't change card power before the margins O-33 are set.
- Art is crisp, intentional and cheap to draw.

## Lessons
- 2026-10-30: a force-push rewrote `main` after a bad merge. GitHub blocks it now.
- A whole-file rewrite of design.md from an old copy erased somebody's decision. Pull right before a doc edit, make small edits, look at the diff.
- 2026-11-03: a "+21 % draw" was the benchmark starting before the terrain was ready. Before you blame code, look at what the measurement holds. A computer without a graphics chip exaggerates fill and hides the rest: compare before and after only.

## Direction
The browser for now, a real game engine later, no date. So: tunables in `GAME` (catalog.js), card data in data/cards.json, rules in docs/design.md, game logic apart from drawing.
