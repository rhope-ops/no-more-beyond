# No More Beyond — working rules

Before resuming or handing off work, read `AGENTS.md`. Claude sessions (claude.ai and Claude Code) also read `docs/claude-context.md`: how Tyler works, decisions that were gotten wrong before, and who does what.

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
5. Write back to the Card Editor whenever you filled in, derived or changed anything the user did not type themselves (numbers chosen from a note, card text, stat rows, rarity, new cards). For each such card: first save the card's current state as a version if it differs from its latest version (note "Before sync"), then write the updated card to `cards/<id>` and add a new version document to `cards/<id>/versions` with the next number, `savedAt`, the full `card` and a note starting "Sync:" that says what was filled in. This lets the user review it in the editor and roll it back from History.
6. Run `python3 tools/smoke.py`, commit, and tell the user, card by card, what changed in game and which cards got a new editor version (with the version number) for review.

## Visual sync ("sync visuals")
The Visual Tuner artifact (https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj; source `previews/tuner/`, built by `previews/tuner/build.sh` into `previews/visual-tuner.html`) stores presets in its database: collection `items` (one doc per item: `params`, `version`, `approved`, `approvedParams`) and `items/<key>/versions`. Port only `approvedParams` into the game (palette -> `GAME.palette`; enemy/terrain/effect params -> `GAME.art` and the owning drawers in `neon-art.js` and weapon files). Profile before shipping (FPS first). Never write to the tuner's database except to record what was ported.

## Hard constraints
- **FPS first.** Every new weapon, effect, enemy or object must be pooled, bounded and profiled before it ships. Prefer reduced visual fidelity over lost frame rate. Check with the in-game performance panel.
- All-caps in-game text, except the opening cinematic text (title, diagnostics, skip bar), which `docs/design.md` §2 styles separately.
- Never force-push or rewrite pushed history; see "Git safety" in `AGENTS.md`.
- Interdict is boss-only.
- Artillery warnings are distinctly red.
- Runs start at LVL 1 with BLK + SLC; the first weapon draft happens only after an earned level-up.
- SWP aiming shows the min and max radius outlines and a footprint whose circumference follows the cursor between them (centre fixed).
- NAM requires NVN and is never automated.
- Approved visual designs (e.g. the Xenoform Relic card) are references to match, not reinterpret.

## Tools first (scripts over repeated agent steps)
- Before writing a script, check the Tools table in `AGENTS.md` and `tools/` (`tools/music/` for audio). Extend an existing tool with a flag rather than writing a near-copy.
- Promote a script into `tools/` when it measures, checks, syncs or converts something you would do the same way again (a second use, or a check another agent should be able to repeat). Keep one-off investigations in the scratchpad.
- A promoted tool has: a docstring with usage lines and what its numbers do and don't mean, argparse flags instead of edited constants, a free port, and `BROWSER_ARGS` from `tools/equiv_scenarios.py` for any browser launch (without those flags canvas falls back to CPU raster and costs read about 10x too high).
- Add every new tool to the Tools table in `AGENTS.md` in the same commit.

## Code conventions
- Static site, no build step. `index.html` defines load order.
- **Don't add wrapper layers.** Change the file that owns the system (see `CODEMAP.md`) and delete what it replaces. Legacy files still wrap each other; consolidation is in progress (`docs/code-review.md`).
- Run `python3 tools/smoke.py` before every commit that touches game code; it must pass.
- Tunable numbers live in `catalog.js` (`GAME`), not inline.
- Bump `GAME.version` (set once, in `catalog.js`) when publishing a new build; the user tags releases.
