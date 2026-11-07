# Task brief: conformance and performance audit (GPT lane)

**Owner:** GPT (Codex). **Branch:** `gpt/audit`. **Deliver:** one pull request to `main`; do not push to `main`.
Read `AGENTS.md` ("Lanes", "After every step"), `CLAUDE.md` and `CODEMAP.md` first.
Expected size: about 5 hours. Push to the branch after each part so work survives a pause.

## Why
The design doc (`docs/design.md`) and the Card Editor (`data/cards.json`) override code values, but
nobody has checked, number by number, that the game does what they say. The consolidation is done,
so the code is now readable enough to check. Claude will fix whatever you find; your job is to find
it, prove it, and make it re-checkable.

## Part 0: make the coverage suite fast (first, about 30 minutes)
`tools/equiv_scenarios.py --ref main` took 1245 s on Claude's machine (you measured 80 s), so it
blocks every consolidation step. Target: under 5 minutes here. Run scenarios in parallel pages
(one browser, several contexts), serve working and reference trees concurrently, and skip the second
stability run with `--fast` (keep both runs as the default). Print elapsed time per scenario.
You may edit `tools/equiv_scenarios.py` and `tests/scenarios/` (your files). Digests must not change.

## Part A: card conformance (`tools/audit_cards.py`)
For each of the 61 cards in `data/cards.json`, at every rank it can reach:
1. Read the card's stated values: the before/after stat rows, max rank, rarity, path, milestone text.
   Stat rows are display values at a fixed test baseline (see `tools/sync_cards.py`); work out what
   underlying change each row implies (for example a per-rank multiplier).
2. Measure the same thing in the running game: take the card with `takeOffer` (same harness setup as
   `tools/equiv.py`: seeded random, fake clock, frame loop disabled, `sound=false`), then read the
   effective value (damage per shot, fire interval, charges, radius, NVN cost, echoes, and so on)
   from game state or from a measured cast.
3. Classify each value: MATCH, MISMATCH (stated vs measured, with both numbers), NOT MEASURABLE
   (say why), or NOT IMPLEMENTED (the card claims an effect no code produces).
Output: `docs/audit/cards.md` (a table per weapon, mismatches first) and `--json` for machines.
Exit 1 when any MISMATCH or NOT IMPLEMENTED exists, so Claude can rerun it after fixes.

## Part B: design-rule conformance (`tests/conformance/`)
`docs/design.md` has 40 [BUILT] and 12 [APPROVED] rules, plus the hard constraints in `CLAUDE.md`
(runs start at LVL 1 with BLK + SLC, first weapon draft only after an earned level-up, Interdict is
boss-only, artillery warnings are red, all-caps in-game text, SWP full-range directional preview,
NAM needs NVN and is never automated). For each rule:
1. Write a deterministic check (state assertions, a DOM read, or a canvas colour sample for the red
   warning) where the rule is testable; otherwise mark it MANUAL and say what a person must look at.
2. Run it: PASS / FAIL (with evidence) / MANUAL.
3. For [APPROVED] rules that FAIL, note that they are approved but not built; that is expected, list
   them separately.
Runner: `python3 tests/conformance/run.py` (exit 1 on any FAIL of a [BUILT] rule or hard constraint).
Report: `docs/audit/design-rules.md`, one row per rule with its design.md section heading.

## Part C: performance profile (`docs/audit/performance.md`)
The project rule is FPS first. Using `bench.js` (`#bench`, see `bench/README.md`) and Chromium's
profiler through Playwright (`page.context.new_cdp_session`, `Profiler.start/stop`):
1. Profile a fixed heavy scenario per weapon (each weapon alone at max path ranks, 60 s, high enemy
   count) and one all-weapons scenario. Use the same seed for all.
2. Report per scenario: mean and p95 frame time for update and draw, the top 15 self-time functions
   with their file, allocations if measurable, and pool sizes (bullets, enemies, particles) at peak.
3. Flag anything unbounded (an array that grows without a cap) or unpooled (objects allocated per
   frame in a hot loop). Give file and line.
4. Rank the 5 best optimization opportunities by estimated ms saved per frame, with the reasoning.
   Do not implement them: game code is Claude's lane.
Headless SwiftShader timings are slow and noisy; report ratios between scenarios and run each twice,
noting the spread. Save the script as `bench/profile.py`.

## Rules
- New files only (plus your own `tools/equiv_scenarios.py` and `tests/scenarios/`): `tools/audit_cards.py`, `tests/conformance/`, `docs/audit/`, `bench/profile.py`.
  Do not edit game code, `data/cards.json`, `docs/design.md`, `equiv.py`, `smoke.py` or any other
  existing file. If a check needs a hook in game code, describe it in the PR.
- Do not decide design questions. When the card text and design.md disagree, report both; do not pick.
- Never read `card-art.js` in full.
- Every runner deterministic (same seed, fake clock) and under 10 minutes headless.
- Main moves while you work. Rebase onto `main` before opening the PR and rerun everything.

## Pull request
Description: how to run each part, the summary counts (cards MATCH/MISMATCH/..., rules
PASS/FAIL/MANUAL, top 5 performance items), and anything you could not finish.
