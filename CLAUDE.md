# No More Beyond — working rules

## Sources of truth
- Read `CODEMAP.md` first; open only the files a task needs. Never read `card-art.js` in full.
- Gameplay rules: `docs/design.md`. Read only the section a task needs. Rules are tagged [BUILT], [APPROVED] or [OPEN]. Implement [APPROVED] items only; raise [OPEN] items instead of deciding them.
- Card names, text and per-rank values: Card Editor → `data/cards.json` via `tools/sync_cards.py` (see "Card sync" below). Never hand-edit `editor-copy.js`. Do not invent card numbers in code: card numbers come from the Card Editor.
- If code and the design doc disagree, report the conflict; do not silently pick one.

## Card sync ("sync cards")
1. Read the `cards` collection straight from the Card Editor artifact (no export needed) into a folder, then run `python3 tools/sync_cards.py <folder>`.
2. Read the script's whole report: **every changed card and every design note**. The notes field at the bottom of each card's properties is the user's instructions; never skip it.
3. Carry changes into the game, not just the text: a changed before/after stat row, rarity, max rank or note asking for a mechanic change means updating the owning gameplay code and `GAME` values to match. The stat rows are display values at a fixed test baseline, so derive the underlying change (for example the per-rank multiplier) from them.
4. If a change or note is ambiguous, contradicts `docs/design.md`, or would need an [OPEN] decision, ask instead of guessing. List anything not carried into code in your reply.
5. Run `python3 tools/smoke.py`, commit, and tell the user, card by card, what changed in game.

## Hard constraints
- **FPS first.** Every new weapon, effect, enemy or object must be pooled, bounded and profiled before it ships. Prefer reduced visual fidelity over lost frame rate. Check with the in-game performance panel.
- All-caps in-game text.
- Interdict is boss-only.
- Artillery warnings are distinctly red.
- Runs start at LVL 1 with BLK + SLC; the first weapon draft happens only after an earned level-up.
- SWP shows a directional, full-range preview.
- NAM requires NVN and is never automated.
- Approved visual designs (e.g. the Xenoform Relic card) are references to match, not reinterpret.

## Code conventions
- Static site, no build step. `index.html` defines load order.
- **Don't add wrapper layers.** Change the file that owns the system (see `CODEMAP.md`) and delete what it replaces. Legacy files still wrap each other; consolidation is in progress (`docs/code-review.md`).
- Run `python3 tools/smoke.py` before every commit that touches game code; it must pass.
- Tunable numbers live in `catalog.js` (`GAME`), not inline.
- Bump `GAME.version` (set once, in `catalog.js`) when publishing a new build; the user tags releases.
