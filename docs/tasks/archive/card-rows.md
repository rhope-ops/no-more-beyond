# Task brief: generate Card Editor stat rows from the game (GPT lane)

**Owner:** GPT (Codex). **Branch:** `gpt/card-rows`. **Deliver:** one pull request to `main`; do not push to `main`.
Read `AGENTS.md`, `CLAUDE.md`, `CODEMAP.md`, `docs/design.md` section 5 ("Upgrade paths") and your own
`docs/audit/cards.md` first. Expected size: 3 to 5 hours. Push after each part.

## Why
Your audit found 973 mismatched card claims. About 86% come from one cause: the Card Editor's Force and
Generation rows still describe the old two-path model (Generation rows claim damage/cycle gains, Force
rows claim milestones that moved to Recurrence, Generation ids are still `_multi`). The code follows
design.md. **User decision (2026-10-30): the editor is updated to match the design doc and code.**
The editor stores rows literally (no generator), so they must be produced from the running game.

## Part A: generator (`tools/card_rows.py`)
For every active card in `data/cards.json`, every rank and every tier the editor stores (`tierRows` 0-5):
1. Choose the row labels from design.md section 5 and the weapon sheet in section 6:
   Force = damage, width, length or range; Generation = count (projectiles, echoes, cores, orbits, charges);
   Recurrence = firing interval or cooldown. Milestone ranks 3/6/9 add one row for the milestone effect.
   Keep the editor's existing label when it already fits the path; otherwise use an all-caps label in the
   same style. Non-weapon cards (vitality, plating, accumulation, ...) keep their labels.
2. Measure before/after at the editor's fixed test baseline (the same baseline your audit inferred), with
   the same harness (seeded, fake clock, frame loop disabled, `sound=false`), by taking the preceding ranks
   in sequence and reading effective values from game state or a measured cast.
3. Format numbers exactly as the editor does (for example `106.15k`, `4.7s`, `7,227.2`, `0%`).
4. Output `data/card-rows.json`: `{cardId: {gameId, ranks: [{rank, rows, tierRows}]}}` in the editor's
   schema, with the correct `gameId` (`_generation`, not `_multi`). Do not edit `data/cards.json`.
5. Leave a card's rows untouched where your audit already reports MATCH, so the user sees only real changes.

## Part B: proof
- Rerun `tools/audit_cards.py` against a copy of `cards.json` with your rows merged in (in a scratch
  folder): every active card must be MATCH or a documented NOT MEASURABLE.
- `docs/audit/card-rows.md`: per card, how many rows changed, with 3 representative before/after examples,
  and a list of rows you could not measure and why.

## Rules
- New files only (`tools/card_rows.py`, `data/card-rows.json`, `docs/audit/card-rows.md`), plus your own
  audit files. No game code, `data/cards.json`, design.md or editor changes: Claude writes the rows back to
  the Card Editor, saving a "Before sync" version of each card first, so the user can roll back.
- Do not decide design questions: SLC/SWP Generation placeholders (O-07, O-13) are measured as built and
  marked placeholder in the report. If a card's text and its measured behavior disagree, report it.
- Known decision: Event Horizon rank 2 is triple base (110 to 330); fix that row.
- Deterministic and under 10 minutes headless.

## Pull request
How to run, counts (cards changed, rows changed, rows unmeasurable), and anything unfinished.
