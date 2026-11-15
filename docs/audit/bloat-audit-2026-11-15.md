# Bloat, drift and assumption audit: 2026-11-15

First full audit (`.claude/bloat-audit.md`). Base: `main` at `abcbe20`. Branch `claude/bloat-audit-2026-11-15`. Machine: Claude Code cloud container, 4 vCPU Intel Xeon 2.10 GHz, 15 GB RAM. Agent time: about 1 hour.

Result: no removals made. Every finding outside the audit's own files is a proposal for the Administrator (audit rule "Removals need the Administrator's approval"). The only changes: this report, `.bloat-audit.json` (timings baseline, machine, `last_audit`) and one project-log row with its arc update.

## Before / after

| Measure | Before | After | Budget |
|---|---|---|---|
| Start read, tool count (AGENTS.md, CLAUDE.md, docs/DECISIONS.md) | ~6,561 tokens | ~6,561 | 12,000 (warn 6,000) |
| Start read, real count (+ claude-context.md 1,329, docs/status/* 1,164, master-plan.md 6,557; finding P1) | ~15,611 tokens | ~15,611 | 12,000 |
| Duplicate lines (80+ chars, 2+ files) | 4,567 | 4,567 | 20 |
| ... without the 5 generated files (P2) | 974 | 974 | |
| ... without generated files and evidence dirs (P2) | 719 | 719 | |
| Tracked files / size | 3,433 / 54.8 MB | 3,435 / 54.8 MB (+ report, status file) | |
| Big files (> 500 KB) | 29 (35.2 MB; 15 of them in docs/audit, 17.3 MB) | 29 | 0 |
| Timing: smoke (`tools/smoke.py`) | 44.5 s (first run 54.0 s, cold) | 47.1 s (+6%, ok) | +25% |
| Timing: session check-in (`branches.py` + `bloat_check.py --brief`) | 1.5 s | 1.6 s (ok) | +25% |
| Timing: check-lint (`check.py --lint`) | 0.3 s | 0.3 s (ok) | +25% |
| Timing: pii-guard-all (`pii_guard.py --all`) | 7.9 s (first run 15.5 s, cold) | 8.6 s (+9%, ok) | +25% |
| Hooks: SessionStart 0.15 s, Stop hook 0.59 s | | | |
| Removals proposed / approved / made | 0 / 0 / 0 | 12 / 0 / 0 | |
| Rules removed or merged | 0 | 0 (4 proposed) | |
| Key assumptions: high / medium / low / untraced | | 3 / 2 / 3 / 2 | |

No timings existed before this audit; "before" is the new baseline (`--time --record`), "after" is a second `--time` run on the branch (no removals, so other numbers are unchanged; re-measured with the same run). Commands: `python3 tools/bloat_check.py --time`, `git ls-files | wc -l`, `git ls-files -z | xargs -0 du -cb`; the grouped duplicate counts come from `bloat_check.duplicates()` with the exclusions named in P2.

## Findings by category

Format: what · where · evidence · cost · proposed fix · risk. Every fix is a proposal (table "Proposals").

1. **Duplication.** (a) Generated pages are tracked and counted: `node-field.html`, `previews/omniversal-tuner.html`, `docs/load-order.md`, `previews/proposal-book/index.html` (built by `previews/proposal-book/build.py`), `previews/claude-audio/index.html` (built by `tools/music/build_desk.py`) · 3,593 of 4,567 duplicate lines · the metric is noise, so a real duplicate is hidden · P2 · low. (b) Evidence JSON (`bench/results/`, `docs/audit/`, `docs/music/workshop/*.json`) repeats user-agent and note lines · 255 lines · noise only · P2. (c) Real copies: tuner modules copy game code (`previews/tuner/c-terrain.js` vs `terrain.js` 105 lines, `b-core.js` vs `neon-art.js` 55), proposal-book parts vs tuner `w-*.js` (~150), `previews/card-editor/index.html` inlines game CSS (`memory.css` 63, `xeno-relic.css` 50, 5 more files ~70) · 719 lines · each game change must be ported by hand (sync-tuner) · P9 · medium. (d) 20 decision lines in `docs/design.md` repeat `docs/tasks/design-decisions-nov3.md` word for word · P10.
2. **Drift.** `previews/tuner/c-terrain.js` differs from `terrain.js` in 121 lines (`diff` of trimmed lines); the header says it is a parameterised port, so drift is by design, but no check finds when `terrain.js` changes. In P9.
3. **Dead code and files.** Wrapper-cleanup tools with no caller outside `tools/README.md`: `alias.py`, `flatten.py`, `jsedit.py`, `live_fn.py`, `staticchain.py` (0 references each); `chains.py`, `extract.py`, `merge_helpers.py` (1–3). `docs/load-order.md` counts 5 wraps left in 5 files, so the cleanup they served is almost done · P5. `simprof.py` has 0 callers but is a live profiling tool (CLAUDE.md "FPS first") · keep. Pro music tools (`pro_fx.py`, `pro_sampler.py`, 0 callers) are kept by the CLAUDE.md "Music" rule · keep.
4. **Stale docs.** (a) `docs/status/design-tokens.md` holds two branches (`claude/design-tokens`, `claude/gifted-ritchie-x91nu6`) that are not on the remote (`git ls-remote --heads origin`: only `main` and one other branch). (b) `docs/status/node-field.md` holds `cc/t30a-field-data` (`56ae6d4`), also not on the remote · P3 · high: the status says "HELD, the Administrator picks one", but the work may be gone. (c) `docs/tasks/master-plan.md` T07 (TODO) targets `gpt/interim` and `gpt/T07-atlas-mipmaps`, and T33 (TODO) links the GPT-era site; the GPT lane was removed 2026-11-13; 0 `gpt/*` branches exist · P4. (d) `docs/DECISIONS.md` row "The `.pii-guard` file is not added yet" is superseded by the row above it but not marked · P6.
5. **Layered wrappers.** Game: 5 wraps left (`docs/load-order.md`). Tools: `session-checkin` is 2 calls, 1.5 s; no layering found.
6. **Performance.** No baseline before; the 4 baselines above are the first. The slowest operation is smoke (44.5 s); the browser run is its main cost. No regression to compare.
7. **Dependencies.** No package manifest. Playwright 1.63.0 installed = AGENTS.md "Resume" pin. Nothing to remove.
8. **Repository weight.** 29 files over 500 KB; 15 are evidence in `docs/audit/` (17.3 MB; `cards.json` 2.5 MB, `card-rows-proof.json` 2.0 MB, PNGs). They predate the 500 KB rule (`tools/check.py` checks changed files only). Removing them from the tree does not shrink the clone (`.git` is 607 MB; history keeps them) · P8 · low value.
9. **CI and automation.** No `.github/` (owner decision 2026-11-15). Nothing to remove.
10. **Process bloat.** Session start runs 3 commands by hand (pull, read status, `branches.py`) plus `bloat_check.py --brief`; the SessionStart hook could print the last two. Small · not proposed (guard file).
11. **Tech-debt register:** see the end of this report.
12. **Instruction bloat.** (a) AGENTS.md:65 says the `.pii-guard` file "is not added until the name findings are cleaned"; the file exists and the guard is on (`pii_guard.py --status`: profile minimum) · P6 · stale rule in a start-read file. (b) CLAUDE.md:56 "legacy wrappers are being removed" while 5 wraps remain · P5. (c) The music rule is in 4 places: CLAUDE.md "Music", `docs/claude-context.md` "Music sound sources", `tools/README.md` pro-tools row, `docs/status/music.md` · P7. (d) The force-push incident is told in AGENTS.md "Git safety" and in `docs/claude-context.md` "Incidents" · P7. (e) `tools/git-hooks/pre-push`:7 self-test comment names `scripts/git-hooks/pre-push`; the file is `tools/git-hooks/pre-push` · P11.
13. **Context cost.** `bloat_check.py` counts 3 start-read files; CLAUDE.md "Start every session" and AGENTS.md "Resume" also send every session to `docs/claude-context.md`, all of `docs/status/` and `docs/tasks/master-plan.md`. Real start read ~15.6k tokens, over the 12k budget. Largest part: master-plan.md (6.6k), of which the done rows and the 21-line Log are history · P1.
14. **Rule accretion.** Rules from one incident (force-push 2026-10-30; design.md stale rewrite) have no review date · tech debt row TD3.
15. **Cross-host duplication.** The Administrator's personal preferences repeat repo rules on git (no push to default branch, no force-push), reviews and data writes. They are general, not project rules, so the repo copy and the preference copy both stay; no action.
16. **Handoff and memory rot.** `docs/NEXT_PROMPT.md` does not exist (status lives in `docs/status/`, 6 files before this audit, all ≤ 8 lines except `music.md` 9 lines). Stale branch lines: see 4(a), 4(b).
17. **Agent-made helpers.** No `_old`, `_v2`, `_new` or `.bak` files tracked (`git ls-files | grep -E '_old|_v2|_new|\.bak'`: 0).
18. **Defensive layering.** Not sampled in this audit (budget). TD4.
19. **Hooks and tools.** SessionStart 0.15 s (warm), Stop 0.59 s, pre-push runs the guard in push mode. Allow list 18 entries, deny list 8; no sprawl. 5 skills, 3 agents, all named in CLAUDE.md or AGENTS.md.
20. **Delegation overhead.** Not measured; no delegated work in this audit.
21. **Output verbosity.** 25 of 111 commit subjects on `main` hold a denylisted name (count only, `PII_GUARD_DENYLIST` match). History is not rewritten (AGENTS.md "Git safety"); the guard now blocks new ones. No action.

## Proposals for the Administrator (none made)

| # | What | Where | Why it exists | Evidence | Saving | Risk | REC |
|---|---|---|---|---|---|---|---|
| P1 | Count the real start read: add `docs/claude-context.md`, `docs/status/*.md`, `docs/tasks/master-plan.md` to `start_read` (needs glob support or one entry per file) | `.bloat-audit.json`, `tools/bloat_check.py` | Tool default list from the baseline kit | 6,561 counted vs ~15,611 read | Honest number; no tokens saved by itself | The number goes over budget | Yes, then P1b: move done rows and the Log of master-plan.md to `docs/tasks/archive/` (~3k tokens) |
| P2 | Add `ignore` globs for the 5 generated pages and evidence dirs (`bench/results/**`, `docs/audit/**`, `docs/music/workshop/*.json`) | `.bloat-audit.json` | Not found (never set) | 4,567 → 719 duplicate lines | Signal: real duplicates become visible | Hides those files from the duplicate scan only | Yes |
| P3 | Resolve the missing held branches: ask whoever deleted them, or close the status lines | `docs/status/design-tokens.md`, `docs/status/node-field.md` | Held work waiting for your choice | Branches not on remote; `56ae6d4` not reachable here (shallow clone) | Removes 2 false "waiting" items | Work may be lost; the swatch artifacts still exist | Ask first: did you delete them? |
| P4 | Close or rewrite T07 and T33 (GPT lane, `gpt/interim`) | `docs/tasks/master-plan.md` | GPT lane removed 2026-11-13 | 0 `gpt/*` branches | Fewer false queue rows | The playtest goal of T33 may still matter | Mark T07 dropped (or rebuild on main); keep T33 as a playtest of the current game |
| P5 | Retire the wrapper-cleanup tools and the CLAUDE.md:56 phrase | `tools/alias.py`, `flatten.py`, `jsedit.py`, `live_fn.py`, `staticchain.py` (+ maybe `chains.py`, `extract.py`, `merge_helpers.py`), CLAUDE.md:56, `tools/README.md` rows | Wrapper-layer removal (`docs/code-review.md`, v37) | 0 callers; 5 wraps left | 5–8 files, 2 README rows | Needed again for the last 5 wraps | Hold until the last 5 wraps are gone, then remove |
| P6 | Fix stale guard text: AGENTS.md:65 "not added until…"; mark the superseded DECISIONS row | AGENTS.md, `docs/DECISIONS.md` | Written before the guard turned on (same day) | `.pii-guard` exists; status profile minimum | 1 false rule in start read | None | Yes |
| P7 | One place for the music rule and the force-push incident; others point | CLAUDE.md, `docs/claude-context.md`, `tools/README.md`, `docs/status/music.md`, AGENTS.md | Each added in a different session | 4 copies / 2 copies | ~150 tokens | A pointer is read less often than a rule | Yes: keep CLAUDE.md "Music" and AGENTS.md "Git safety" |
| P8 | Move the 15 big evidence files to PR attachments | `docs/audit/` | Evidence before the 500 KB rule | 17.3 MB | Checkout only; clone size stays | Lost evidence links in `docs/audit/*.md` | No (low value) |
| P9 | Shared source for tuner and card-editor copies of game code/CSS, or a drift check | `previews/tuner/c-terrain.js`, `b-core.js`, `w-*.js`, `previews/card-editor/index.html` | Tuner must tune values live outside the game | 719 duplicate lines; 121 differing lines terrain | Fewer hand ports | Art-lane files; tuner rebuild | Later: a `--check` that lists game functions changed since the tuner copy |
| P10 | Replace the 20 copied lines in `docs/tasks/design-decisions-nov3.md` with a pointer to design.md | that file | Decision record from Nov 3 | 20 identical lines | Small | It is a dated record | No: keep the record as written |
| P11 | Fix the self-test path in the pre-push comment | `tools/git-hooks/pre-push`:7 | Ported from RADE (`scripts/`) | Path does not exist | Correct comment | None | Yes |
| P12 | SessionStart hook prints `branches.py` and `bloat_check.py --brief` | `.claude/hooks/session-start.sh` | - | 2 manual commands per session | ~2 agent steps per session | +1.5 s at start | Optional |

## Assumption table

| Assumption | Used at | Source | Confidence |
|---|---|---|---|
| The held design-tokens and T30a branches still exist | `docs/status/design-tokens.md`, `docs/status/node-field.md` | none now | low (stale: not on remote) |
| Start read is ~6.6k tokens | `bloat_check.py` START_READ | tool default | low (real ~15.6k) |
| `.pii-guard` is not added yet | AGENTS.md:65, DECISIONS row 9 | DECISIONS 2026-11-15 (superseded) | low (stale) |
| Legacy wrappers are still being removed | CLAUDE.md:56 | `docs/code-review.md` (v37) | medium (5 wraps left) |
| GPT lane queue rows are live | master-plan T33/T07 | none after 2026-11-13 | untraced (lane removed) |
| Playwright 1.63.0 is the installed version | AGENTS.md "Resume" | installed package 1.63.0 | high |
| No CI exists; local check.py is the merge proof | AGENTS.md "Checks" | DECISIONS / owner 2026-11-15; no `.github/` | high |
| Headless FPS does not predict player FPS | `docs/claude-context.md` | 2026-11-03 incident | high |
| Tuner copies of game code match the game | `previews/tuner/c-terrain.js` | header "parameterised port" | medium (121 lines differ; no check) |
| 500 KB evidence limit keeps docs/audit small | AGENTS.md "Handoff", `check.py` | applies to changed files only | untraced for old files (15 files over) |

Questions for the Administrator are in the close report; test candidates: P1 (start-read count) and P9 (tuner drift check).

## Fixes made (exceptions list)

- (a) Files made on this audit's branch: this report; `.bloat-audit.json` keys `machine`, `timings`, `last_audit`.
- No (b)–(e) fixes: no generated file was stale (`codemap.py --check` current), no unreferenced scratch file, no exact duplicate outside instruction or dated record files.

## Tech-debt register

| # | Item | Owner | Review |
|---|---|---|---|
| TD1 | Tuner and card-editor copies of game code (P9) | Claude (art lane) | 2026-11-29 |
| TD2 | 15 evidence files over 500 KB in docs/audit (P8) | Claude | next audit |
| TD3 | One-incident rules with no review date (AGENTS.md "Git safety" force-push forms; claude-context "Incidents") | the Administrator | 2026-12-13 |
| TD4 | Defensive layering not sampled (category 18) | next auditor | next audit |
| TD5 | 25 commit subjects on main with a denylisted name (history stays) | the Administrator | none (accepted) |

## Answers and changes (the Administrator, 2026-11-15)

Answer: "P1 P2 P4 yes; P3 I deleted them, close the lines". P5–P12 not answered (P6, P7, P11 still need approval for instruction or guard files).

| # | Change | Files |
|---|---|---|
| P1 | `start_read` counts `docs/claude-context.md`, `docs/status/*.md`, `docs/tasks/master-plan.md` (new glob support). 12 DONE/DROPPED rows and the Log moved word for word to the archive; a `Needs` ID not in the queue is DONE there | `tools/bloat_check.py`, `.bloat-audit.json`, `docs/tasks/master-plan.md`, `docs/tasks/archive/master-plan-archive-2026-11-15.md` |
| P2 | New key `duplicate_ignore` (duplicate scan only; `ignore` would also hide big files): 5 generated pages, `bench/results/**`, `docs/audit/**`, `docs/music/workshop/*.json` | `tools/bloat_check.py`, `.bloat-audit.json` |
| P3 | `docs/status/design-tokens.md` closed (last text in `docs/handoff-history.md`); node-field status line and T30 row say the branch was deleted, T30a is built new | `docs/status/`, `docs/handoff-history.md`, `docs/tasks/master-plan.md` |
| P4 | T07 DROPPED (archived); T33 is a playtest of the current Game artifact | `docs/tasks/master-plan.md` |

| Measure | Audit (real count) | After answers | Budget |
|---|---|---|---|
| Start read (~tokens) | 15,946 | 12,324 | 12,000 |
| `docs/tasks/master-plan.md` | 26,230 bytes | 12,237 bytes | |
| Duplicate lines | 4,567 | 719 | 20 |
| Big files | 29 | 29 | 0 |

Commands: `python3 tools/bloat_check.py`, `--brief`, `--test` (BLOAT TEST PASS). The real start read is 15,946, not the 15,611 in the first table: `main` gained PR #59 (DECISIONS and AGENTS.md text) before this count. The start read is still 324 tokens over budget; P6 and P7 would cut part of that.

## Second answers (the Administrator, 2026-11-15)

Answer: "P6 P7 P11 yes; add the reviewer guard".

| # | Change | Files |
|---|---|---|
| P6 | AGENTS.md "Personal data": the file "is on since 2026-11-15" (was "not added until…"). The superseded DECISIONS row was already marked by PR #59 | `AGENTS.md` |
| P7 | Music rule: CLAUDE.md "Music" is the one place; `docs/claude-context.md` and `docs/status/music.md` point to it (`tools/README.md` already did). Force-push incident: AGENTS.md "Git safety"; claude-context points | `docs/claude-context.md`, `docs/status/music.md` |
| P11 | Pre-push comments name `tools/git-hooks/pre-push` and the SessionStart hook (were `scripts/…`) | `tools/git-hooks/pre-push` |
| Guard | `worker_guard.py --readonly` also blocks shell writes into the repo; reviewer rule text updated | `tools/worker_guard.py`, `.claude/agents/nmb-reviewer.md`, `tools/README.md` |

Start read 12,324 → 12,171 tokens: P7 cut ~100, the new DECISIONS row added ~100, closing `docs/status/bloat-audit.md` cut ~150. Still 171 over the 12,000 budget; the largest start-read file is `docs/tasks/master-plan.md` (12.2 KB, open rows only), then AGENTS.md (14.1 KB). Proposals left with no action: P5, P8, P9, P10, P12.
