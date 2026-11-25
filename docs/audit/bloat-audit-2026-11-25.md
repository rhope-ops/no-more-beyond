# Bloat, drift and assumption audit: 2026-11-25

Second full audit. Run in the fleet run of 2026-11-25 (the Maintainer: "do it now and audit the entire fleet"; kit plan docs/reviews/2026-11-25-archival-plan.md in rhope-ops/archimedes_lever). Base: `main` at `9abcaef` (kit 12.0.0) plus branch `claude/kit-13` (kit 13.0.0, not merged when measured). Previous audit: `docs/audit/bloat-audit-2026-11-15.md` at `abcbe20`. Machine: Claude Code cloud container.

Result: no removal made. Every finding is a proposal for the Maintainer (audit rule "Removals need the Maintainer's approval"). The only change: this report and the `last_audit` record.

## Before / after

| Measure | Before (kit 12.0.0) | After (kit 13.0.0 sync) | Budget |
|---|---|---|---|
| Start read (~tokens) | 5,298 | 5,219 | cap 5,500, warn 5,000 |
| Rule bullets: AGENTS.md / Project rules | 28 / 7 | 28 / 7 | |
| AGENTS.md lines | 74 | 74 | 200 |
| Full lane `scripts/check.sh` | 16.6 s wall (1 run; slowest: check_content self-test 16.5 s, code_standard self-test 14.3 s) | same run | no baseline |
| Duplicate lines (80+ chars, 2+ files) | 739 | 739 | 20 |
| Big files (over 500 KB) | 29 | 29 | warn only |
| Tracked files / size | 3,493 files; `.git` 444 MB; tracked audio 430 MB (2,502 files in `audio/music`) | same | warn only |
| Timing: named operations | not run: `--time` crashes (finding 3) | | |
| Removals proposed / approved / made | 9 / 0 / 0 | | |

Commands (as of 2026-11-25): `python3 scripts/bloat_check.py` (full report), `--rules`, `--lint`, `scripts/check.sh`, `git ls-files`.

## Findings (by importance)

1. **Timings cannot run.** `python3 scripts/bloat_check.py --time` stops with `ValueError: timed command not allowed (shell character, or not a scripts/ or tests/ file)` for the `cmd` of `check-lint`, `session-checkin` and `smoke` in `.check.state.json` (they call `tools/` files or use `&&`). 3 of 4 baselines are dead; the 4th (`content-check-all`) works. Cost: no slow-run check for the lint and the smoke test (44.5 s). Fix (proposal): move each command behind a `scripts/` wrapper or drop the timing; the Maintainer decides.
2. **docs/audit is a 28.8 MB, 362-file archive on main.** Largest: `cards.json` 2.6 MB, `card-rows-proof.json` 2.1 MB, 4 PNG files over 1 MB. The lint skips it (`HISTORY`), the archive step skips it (it only reads docs/reviews/). Proposal: a project rule or a kit change that lets the archive step cover `docs/audit/`; first a person lists which files a live doc links. Risk: low; git history keeps every file.
3. **Repository weight.** `.git` is 444 MB; 430 MB of it is `audio/music` (2,493 `.opus`, 9 `.ogg`) plus `assets/menu-fractal.mp4` (6.6 MB), `art/*.webp` (2.3 MB, 1.4 MB). Every clone pays it. Proposal: decide whether the audio belongs in git (a release asset, or Git LFS). Not found: a DECISIONS row that chose git for audio.
4. **No docs/tools.md.** `bloat_check.py --rules` WARNs: 231 tool files have no docs/tools.md row (T1: 3 candidate tools or "none known"). The kit check wants the table; this repo uses `tools/README.md` (its lint enforces it). Proposal: one table, one home: map the `tools/README.md` rows to docs/tools.md, or ask the kit to accept `tools/README.md`.
5. **No T2 baseline.** `--rules` prints `SKIP scripts: no "script_lines" baseline in .check.state.json`. Per the run brief, the baseline is not set here.
6. **Duplicate lines 739 (budget 20).** Most are the wrapper-removal comments in game JS (`/* start() steps from this module (formerly a wrapper layer) ...`, 16 files; `initPressureUI`, 8 files; `makeEnemy`, 8) and repeated `"role":` lines in `data/music/*.json` (8 files). Comments of the same line in many files are layered wrapper residue (category 5, 18): proposal: one comment in `index.html` load-order doc; delete the per-file copies. Risk: low (comments only), but game code is under `nmb-rules`.
7. **Stale handoff.** `docs/NEXT_PROMPT.md` says "kit 11.1.0 and package mode are on main"; main was 12.0.0 and is 13.0.0 after the sync PR. `docs/handoff-history.md` has 466 lines and `docs/changelog.md` 351 lines (reference files, not start-read). Proposal: update the Kit line when the sync PR merges (not done here: it is the status of that PR).
8. **Session load over the warning.** ~5,219 tokens (warn 5,000, cap 5,500). 16,658 of 20,877 bytes are AGENTS.md; 3,451 bytes are skill and agent descriptions (17 skills, 6 agents: `nmb-*` agents repeat `scout`, `worker`, `reviewer` in part). Proposal: merge `review-merge` with `deliver`/`delegate` or shorten `nmb-*` descriptions. Not measured: skill use (no session records read).
9. **Rule lint.** 7 flags, all "untested": the 7 "Project rules" lines have no scenario in `.claude/rule-tests.md`. Warn only. Proposal: add a scenario for each rule that is not enforced by a script, or mark the rule as a pointer.

## Not found (checked, clean)

- Branches: 1 open (`claude/token-usage`, token log plumbing; 31 ahead, 122 behind; expected).
- Kit lock: `drift.py --strict` 0 of 86 items different after the sync; `check_lock --status` 13.0.0 (57aeedd).
- Handoff: 7 lines (budget 40). Content check, deny rules, kit package, project log, decisions approval quote: PASS.

## Instruction and rule census (category 12, 14)

28 AGENTS.md rule bullets (kit text) and 7 Project rules. Project rules, by class: enforced in part by a script (No GitHub Actions: pointer already; Guard files: `tools/git-hooks/`), procedure already in a skill (Game and tool rules, Sessions, Agents, Status: each is one pointer line), style (Writing). No rule proposed for removal; each is already one line.

## Assumptions

| Assumption | Where | Source | Confidence |
|---|---|---|---|
| Audio stays in git | `audio/music` | none found | low |
| docs/audit is history only (no live consumer) | `tools/check.py` `HISTORY` | code | medium |
| The cloud container timings compare with 2026-11-15 | `.claude/skills/audit/PROJECT.md` | PROJECT.md | medium |
| Role word "the Maintainer" in all project text | AGENTS.md | DECISIONS 2026-11-25 | high |

Question for the Maintainer: does audio belong in git? Options: A keep (REC if clones are rare), B release asset, C Git LFS.

## What I could not check

- Hook run time per turn, and skill use (`skill_use.py`): no session records read.
- Timings (finding 1) and CI minutes: this repo has no workflows by decision.
- ruff, pylint, shellcheck, bandit, gitleaks: not installed in this container (SKIP lines in `check.sh`); the kit 13 gitleaks step did not run.
- `scripts/check.sh` after the sync fails in the project lint (see the sync pull request); the fast lane was not timed separately.

## Check-in lines

| Line | Before | After |
|---|---|---|
| AUDIT DUE | `AUDIT DUE (41 commits since abcbe20)` | cleared when this report merges and `.check.state.json` names it |
| ARCHIVE DUE | no line (kit 12.0.0 has none) | none printed with kit 13.0.0: `archivable` returns nothing, `archive_due` returns empty |

## Archive step (2026-11-25)

Nothing to archive. `docs/reviews/` holds 3 files (36,511 bytes): `2026-11-19-kit-conversion.md` is linked from 4 live skill files (PROJECT.md), and the 2 `rule-conflict` files are conflict records. All are exceptions. No deletion and no archive-index row.
