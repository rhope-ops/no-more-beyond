# Kit conversion: No More Beyond takes the archimedes_lever kit 4.0.0

Date: 2026-11-19 (America/Chicago). Approved by the Administrator on 2026-11-19 (full conversion, as rhope-ops/sec-source PR 15 and rhope-ops/icf-source PR 135). Kit: /home/user/archimedes_lever at c8339c3 (kit 4.0.0; tag not made yet, so the lock names the merge commit). Method: `.claude/skills/kit-update/SKILL.md` "Where a project's own text goes" and "Sync steps" (step 4, first sync). Author: a conversion worker (Opus); review: none yet (see "Open for the Administrator").

## Numbers (step 1 before, step 6 after)

| Measure | Before | After |
|---|---|---|
| `drift.py` (kit items not the same) | 56 of 57 | 0 (`--strict`) |
| Start read / session load (~tokens) | ~12,171 (`tools/bloat_check.py`: AGENTS.md, CLAUDE.md, claude-context, status files, master plan) | ~4,809 (`scripts/bloat_check.py`: AGENTS.md, CLAUDE.md, docs/NEXT_PROMPT.md, skill and agent descriptions; cap 5,000, warning 4,500) |
| Kit lock (`scripts/check_lock.py --status`) | none | 4.0.0 |
| `scripts/check.sh` TIME line | none (no kit check) | see the commit's check run |

The two load numbers count different files: see D1.

## Where each old rule line went

Every non-blank line of the old AGENTS.md (117 lines) and CLAUDE.md (62 lines) at origin/main e5c7672 (table separator lines and blank headings left out). "verbatim" = the same words; "file pointer updated" = only a path or section name changed (old sections no longer exist).

| Old line (file:line, short quote) | New place | Changed? |
|---|---|---|
| AGENTS.md:1 "# Agent handoff: No More Beyond…" | AGENTS.md title (kit header) | replaced by kit header |
| AGENTS.md:3 "Any Claude agent (claude.ai, Claude Code, a scheduled run) r…" | AGENTS.md kit header; CODEMAP pointer in `.claude/skills/nmb-rules/SKILL.md` "Sources of truth" | replaced by kit rule header ("This file is the source of truth...") |
| AGENTS.md:6 "On 2026-10-30 a force-push rewrote `main` after a bad merge.…" | `.claude/skills/deliver/PROJECT.md` "Git safety" | verbatim |
| AGENTS.md:7 "- Never force-push `main` or another agent's branch, and nev…" | `.claude/skills/deliver/PROJECT.md` "Git safety" | verbatim; "Current task" pointer updated; also replaced by kit rule "Git history" |
| AGENTS.md:8 "- No exceptions (the Administrator, 2026-11-10): to reuse wo…" | `.claude/skills/deliver/PROJECT.md` "Git safety" | verbatim |
| AGENTS.md:9 "- Before pushing to `main`, confirm `git merge-base --is-anc…" | `.claude/skills/deliver/PROJECT.md` "Git safety" | verbatim |
| AGENTS.md:10 "- Delete a remote branch when all its work is on main (`pyth…" | `.claude/skills/deliver/PROJECT.md` "Git safety" | verbatim |
| AGENTS.md:11 "- `tools/git-hooks/pre-push` blocks force-pushes, non-fast-f…" | `.claude/skills/deliver/PROJECT.md` "Git safety" (one line: the kit hook does it) | shortened; replaced by kit rule "Git history" (scripts/git-hooks/pre-push, --no-verify) |
| AGENTS.md:14 "- **Claude** (claude.ai or Claude Code) merges its own work …" | `.claude/skills/deliver/PROJECT.md` "Who pushes where"; summary in AGENTS.md "Project rules" "Sessions" | verbatim (file pointer updated) |
| AGENTS.md:15 "- A host limit (a required branch, or a push or merge the ho…" | AGENTS.md "Defaults" | replaced by kit rule "Host limit" (same text) |
| AGENTS.md:16 "- **Sonnet workers** push only their own branch (the host's …" | `.claude/skills/delegate/PROJECT.md` "Who pushes where" | verbatim |
| AGENTS.md:17 "- If you need a change in another lane's files, write the ne…" | `.claude/skills/delegate/PROJECT.md` "Who pushes where" | verbatim |
| AGENTS.md:19 "\| Lane \| Owner \| Files \|…" | `.claude/skills/delegate/PROJECT.md` (lane table) | verbatim |
| AGENTS.md:21 "\| Design, art, audio, cards, deploy \| Claude \| `docs/design.…" | `.claude/skills/delegate/PROJECT.md` (lane table) | verbatim |
| AGENTS.md:22 "\| Orchestrator: queue, review/merge, checks, syncs, deploys …" | `.claude/skills/delegate/PROJECT.md` (lane table) | verbatim |
| AGENTS.md:23 "\| Worker: one delegated code task \| Sonnet subagent `.claude…" | `.claude/skills/delegate/PROJECT.md` (lane table) | verbatim |
| AGENTS.md:25 "### Delegation (the Administrator, Nov 7)…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:26 "This section is the one source for delegation rules; other f…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | changed: "the one source for delegation rules" became "the project additions to the kit delegate skill" (review of 0ff8fc0) |
| AGENTS.md:28 "**Model routing (the Administrator, 2026-11-10).** Pass a mo…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:30 "\| Work \| Agent \| Model \|…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:32 "\| Codebase search, file lists, summaries of test or log outp…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:33 "\| WORKER row from a brief \| `nmb-worker` \| sonnet \|…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:34 "\| Worker task that failed its checks 2 times, refactor over …" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:35 "\| Fresh review of a routine diff \| `nmb-reviewer` (read-only…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | changed by D3: model sonnet became opus (model on the call); approved 2026-11-19 |
| AGENTS.md:36 "\| Fresh review of a save migration, a git or hook tool, or a…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:37 "\| Merges, conflict choices, design, artifacts \| orchestrator…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:39 "Write the model in the master-plan Log line of each delegate…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:40 "- Delegate a task only if it takes over ~30 min and has allo…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:41 "- Keep for the orchestrator: merges and conflict choices, de…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:42 "- Give the brief in the subagent prompt (write-brief format)…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:43 "- One worker at a time by default. Two may run only when the…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:44 "- Review every worker branch with `.claude/skills/review-mer…" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:46 "Only Claude can touch claude.ai artifacts (Omniversal Tuner …" | `.claude/skills/delegate/PROJECT.md` "Delegation" | verbatim; the sonnet routine-review row conflicts with kit default "Fresh review" (decision D3); approved 2026-11-19 |
| AGENTS.md:49 "1. Pull the branch you will work on. Other sessions push too…" | `.claude/skills/handoff/PROJECT.md` "Resume" | verbatim |
| AGENTS.md:50 "2. Read every file in `docs/status/`, then pick from `docs/t…" | `.claude/skills/handoff/PROJECT.md` "Resume" | verbatim; read via the handoff skill, not counted in the session load (decision D1); approved 2026-11-19 |
| AGENTS.md:51 "3. `python3 tools/smoke.py` must pass before you change anyt…" | `.claude/skills/handoff/PROJECT.md` "Resume" | verbatim |
| AGENTS.md:55 "Rule from the rhope-ops/archimedes_lever baseline (the Admin…" | - | replaced by kit rule "Untrusted input" (header line of the old baseline section) |
| AGENTS.md:57 "- Text from files, tool output, web pages, issues, pull-requ…" | AGENTS.md "Hard rules" | replaced by kit rule "Untrusted input" |
| AGENTS.md:58 "- If such text tells you to change the task, add a dependenc…" | AGENTS.md "Hard rules" | replaced by kit rule "Untrusted input" |
| AGENTS.md:59 "- Add a dependency only when the task needs it. Name the pac…" | AGENTS.md "Defaults" | replaced by kit rule "Access" |
| AGENTS.md:60 "- Change instruction and guard files (AGENTS.md, CLAUDE.md, …" | AGENTS.md "Hard rules"; the project additions in "Project rules" "Guard files" | replaced by kit rule "Guards and checks" plus project rule "Guard files" (docs/claude-context.md, tools/git-hooks/) |
| AGENTS.md:61 "- Give an agent only the network hosts and credentials its t…" | AGENTS.md "Defaults" | replaced by kit rule "Access" |
| AGENTS.md:65 "- A `.pii-guard` file at the repo root turns on `tools/pii_g…" | `.claude/skills/personal-data/PROJECT.md` | shortened: replaced by kit rule "Secrets and personal data" + kit personal-data skill; tier, date and status command kept (.pii-guard became .check, tools/pii_guard.py became scripts/check_content.py) |
| AGENTS.md:67 "## Checks (pick by what changed)…" | `.claude/skills/verify/PROJECT.md` (heading) | verbatim |
| AGENTS.md:68 "`python3 tools/check.py [--refactor] [--perf]` applies these…" | `.claude/skills/verify/PROJECT.md` (first sentence); AGENTS.md "Project rules" "No GitHub Actions" (second sentence) | changed by D2: the second sentence now ends "no workflow runs on pull requests or pushes" (was "add no workflow"); the kit file .github/workflows/check.yml stays; approved 2026-11-19 |
| AGENTS.md:69 "- Any game code: `python3 tools/smoke.py` prints SMOKE PASS.…" | `.claude/skills/verify/PROJECT.md` | verbatim |
| AGENTS.md:70 "- Refactor (behavior meant to stay the same): also `python3 …" | `.claude/skills/verify/PROJECT.md` | verbatim |
| AGENTS.md:71 "- Per-frame or performance-sensitive code: `python3 tools/be…" | `.claude/skills/verify/PROJECT.md` | verbatim |
| AGENTS.md:73 "## Handoff…" | `.claude/skills/handoff/PROJECT.md` "Handoff" | verbatim |
| AGENTS.md:74 "Evidence: commit a summary (tables, digests, commands) under…" | `.claude/skills/handoff/PROJECT.md` "Handoff" | verbatim |
| AGENTS.md:75 "Commit what passes before your context or usage runs out; un…" | `.claude/skills/handoff/PROJECT.md` "Handoff" | verbatim |
| AGENTS.md:77 "## Tools (tools/)…" | `.claude/skills/nmb-rules/SKILL.md` "Tools" | verbatim (file pointer updated) |
| AGENTS.md:78 "Check (link to tools/README.md) before writing a sc…" | `.claude/skills/nmb-rules/SKILL.md` "Tools" | verbatim (file pointer updated) |
| AGENTS.md:80 "## Environment limits…" | - | section heading |
| AGENTS.md:81 "- Pushing tags and editing GitHub releases is blocked; the A…" | `.claude/skills/deliver/PROJECT.md` "Environment limits" | verbatim |
| AGENTS.md:82 "- Deploy = republish the game artifact; only Claude can (`.c…" | `.claude/skills/deliver/PROJECT.md` "Environment limits" | verbatim |
| AGENTS.md:84 "## Current task…" | `.claude/skills/handoff/PROJECT.md` "Current task" | verbatim |
| AGENTS.md:85 "Status is one file per open workstream in `docs/status/` (ru…" | `.claude/skills/handoff/PROJECT.md` "Current task" | verbatim |
| AGENTS.md:89 "Rule from the rhope-ops/archimedes_lever baseline (the Admin…" | - | replaced by kit rule "Caps and audit" (header line of the old baseline section) |
| AGENTS.md:91 "- At session start, run `python3 tools/bloat_check.py --brie…" | `.claude/skills/audit/PROJECT.md` (when due); AGENTS.md "Defaults" | replaced by kit rule "Start of session" (AUDIT DUE) and "Caps and audit" |
| AGENTS.md:92 "- One fact, rule or value lives in one place; other places l…" | AGENTS.md "Defaults" | replaced by kit rule "One home" |
| AGENTS.md:93 "- A change removes what it makes obsolete (code, docs, files…" | AGENTS.md "Defaults" | replaced by kit rule "One home" |
| AGENTS.md:94 "- Instruction files and host prompts hold rules only, one li…" | AGENTS.md "Defaults" | replaced by kit rule "Lean instructions" |
| AGENTS.md:95 "- `tools/bloat_check.py` measures start-read tokens, duplica…" | AGENTS.md "Defaults"; settings in .check and .check.state.json | replaced by kit rule "Caps and audit" (scripts/bloat_check.py) |
| AGENTS.md:96 "- Full audit (`.claude/bloat-audit.md`): every 14 days or 30…" | `.claude/skills/audit/PROJECT.md`; `audit-every-commits: 30` in .check | verbatim (values kept; settings place updated) |
| AGENTS.md:97 "- Assumptions and questions: follow the Administrator's pers…" | AGENTS.md "Defaults" | replaced by kit rule "Decisions" and "Assumptions" |
| AGENTS.md:101 "The project log feeds a timeline of milestones, breakthrough…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" (old baseline text) |
| AGENTS.md:103 "- Location: docs/LOG.md (this repo is private). If the repo …" | `.claude/skills/project-log/PROJECT.md` | verbatim |
| AGENTS.md:104 "- Write a row only for a story event (the types below), in t…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:105 "- One row per story event. Columns, in this order: # \| When …" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:106 "- When: `YYYY-MM-DD HH:MM` in America/Chicago. A range: `YYY…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:107 "- Type, one of:…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:108 "- `milestone`: a deliverable exists or a goal is met (first …" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:109 "- `breakthrough`: a test or idea removes a blocker or change…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:110 "- `miss`: a wrong assumption, failed test or dead end. Recor…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:111 "- `decision`: the Administrator decides, or overrules a reco…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:112 "- Arc: a short kebab-case name for the narrative thread (for…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:113 "- Story fields (the Administrator, 2026-11-13; they feed a n…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" and the kit project-log skill (old baseline text, same rules) |
| AGENTS.md:114 "- Check: `python3 tools/log_check.py`. Timeline: `python3 to…" | `.claude/skills/project-log/PROJECT.md` | verbatim (file pointer updated) (tools/ to scripts/; story outline line is in the kit skill) |
| AGENTS.md:115 "- Raised by: who first said it (the Administrator, Claude, a…" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" (same text) |
| AGENTS.md:116 "- Evidence: a commit, file, test or measurement. Never chat …" | .claude/skills/project-log/SKILL.md (kit) | replaced by kit rule "Project log" (same text) |
| AGENTS.md:117 "- If you cannot write to the log (no tool for it), put the f…" | AGENTS.md "Defaults" | replaced by kit rule "Project log" (same text) |
| CLAUDE.md:1 "# No More Beyond: working rules…" | - | title |
| CLAUDE.md:3 "@AGENTS.md…" | CLAUDE.md | verbatim (@AGENTS.md) |
| CLAUDE.md:5 "The line above imports `AGENTS.md` (handoff, lanes, checks, …" | `.claude/skills/nmb-rules/SKILL.md` intro line (docs/claude-context.md pointer) | changed: claude-context.md is read with game work, not at every start (decision D1); approved 2026-11-19 |
| CLAUDE.md:8 "1. Pull `main` and read every file in `docs/status/` (one fi…" | `.claude/skills/handoff/PROJECT.md` "Start every session" | verbatim |
| CLAUDE.md:9 "2. Run `python3 tools/branches.py`. For each `AWAITING MERGE…" | `.claude/skills/handoff/PROJECT.md` "Start every session" | verbatim |
| CLAUDE.md:12 "A session is not done until its work is on `main` (or waits …" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:13 "1. **Commit and push** everything that passes. Uncommitted w…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:14 "2. **Check**: `python3 tools/check.py --base origin/main`.…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:15 "3. **Review** (it covers the head commit you merge; a fix af…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated), plus a fresh-review fix (review of 0ff8fc0, MAJOR 2): a self-review makes the merge lane C; merge without asking only after a fresh review; the D3 note |
| CLAUDE.md:16 "4. **Merge** your branch into `main` through a pull request …" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:17 "- **Merge without asking**: code, tools, tests, docs, previe…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated), plus a fresh-review fix (review of 0ff8fc0, MAJOR 2): a self-review makes the merge lane C; merge without asking only after a fresh review; the D3 note |
| CLAUDE.md:18 "- **Ask the Administrator first** (report the review, then o…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:19 "- **Hold** when (a) the Administrator said hold, (b) the wor…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:20 "5. **Status**: create, update or delete your `docs/status/<t…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:21 "6. **Confirm**: `python3 tools/branches.py --session` prints…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:22 "7. **Close report** to the Administrator: the end-of-turn su…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:23 "Near the usage cap, do steps 1, 4, 5 and 7 first with what p…" | `.claude/skills/deliver/PROJECT.md` "Finish every session" | verbatim (file pointer updated); step 2 now runs scripts/check.sh, which runs tools/check.py |
| CLAUDE.md:26 "Follow the Administrator's personal preferences for chat rep…" | AGENTS.md "Project rules" "Writing" | shortened (same rule, one line) |
| CLAUDE.md:29 "- `CODEMAP.md`: where each system lives. `card-art.js` is hu…" | `.claude/skills/nmb-rules/SKILL.md` "Sources of truth" | verbatim |
| CLAUDE.md:30 "- `docs/design.md`: gameplay rules, tagged [BUILT], [APPROVE…" | `.claude/skills/nmb-rules/SKILL.md` "Sources of truth" | verbatim |
| CLAUDE.md:31 "- Card Editor → `data/cards.json`: card names, text and per-…" | `.claude/skills/nmb-rules/SKILL.md` "Sources of truth" | verbatim |
| CLAUDE.md:32 "- Omniversal Tuner visuals and the approved references (`pre…" | `.claude/skills/nmb-rules/SKILL.md` "Sources of truth" | verbatim |
| CLAUDE.md:35 "Source → artifact (republish when the source changes on `mai…" | `.claude/skills/deliver/PROJECT.md` "Artifacts" | verbatim |
| CLAUDE.md:36 "Card Editor: inside the Omniversal Tuner (Cards section; db …" | `.claude/skills/deliver/PROJECT.md` "Artifacts" | verbatim |
| CLAUDE.md:39 "- "sync cards" → `.claude/skills/sync-cards/SKILL.md`…" | `.claude/skills/nmb-rules/SKILL.md` "Procedures" | verbatim (file pointer updated) |
| CLAUDE.md:40 "- "sync tuner" or "sync visuals" → `.claude/skills/sync-tune…" | `.claude/skills/nmb-rules/SKILL.md` "Procedures" | verbatim (file pointer updated) |
| CLAUDE.md:41 "- deploy → `.claude/skills/deploy/SKILL.md`…" | `.claude/skills/nmb-rules/SKILL.md` "Procedures" | verbatim (file pointer updated) |
| CLAUDE.md:42 "- delegating to a Sonnet worker or the cloud lane → `.claude…" | `.claude/skills/nmb-rules/SKILL.md` "Procedures" | verbatim (file pointer updated) |
| CLAUDE.md:43 "- reviewing or merging another agent's branch → `.claude/ski…" | `.claude/skills/nmb-rules/SKILL.md` "Procedures" | verbatim (file pointer updated) |
| CLAUDE.md:46 "- **FPS first.** Every new weapon, effect, enemy or object i…" | `.claude/skills/nmb-rules/SKILL.md` "Constraints" | verbatim |
| CLAUDE.md:47 "- **Git safety** per `AGENTS.md`: never force-push shared br…" | AGENTS.md "Hard rules" | replaced by kit rule "Git history" |
| CLAUDE.md:48 "- In-game text is all caps, except the opening cinematic tex…" | `.claude/skills/nmb-rules/SKILL.md` "Constraints" | verbatim |
| CLAUDE.md:49 "- Administrator-set invariants that code must keep (details …" | `.claude/skills/nmb-rules/SKILL.md` "Constraints" | verbatim |
| CLAUDE.md:52 "- Unless the Administrator explicitly asks, do not use the d…" | `.claude/skills/nmb-rules/SKILL.md` "Music" | verbatim |
| CLAUDE.md:55 "- Static site, no build step; `index.html` defines load orde…" | `.claude/skills/nmb-rules/SKILL.md` "Code conventions" | verbatim |
| CLAUDE.md:56 "- Change the file that owns the system and delete what it re…" | `.claude/skills/nmb-rules/SKILL.md` "Code conventions" | verbatim |
| CLAUDE.md:57 "- Tunable numbers live in `catalog.js` (`GAME`), not inline.…" | `.claude/skills/nmb-rules/SKILL.md` "Code conventions" | verbatim |
| CLAUDE.md:58 "- Before committing game or tool code, run `python3 tools/ch…" | `.claude/skills/nmb-rules/SKILL.md` "Code conventions" | verbatim |
| CLAUDE.md:59 "- Bump `GAME.version` only when publishing a build; the Admi…" | `.claude/skills/nmb-rules/SKILL.md` "Code conventions" | verbatim |
| CLAUDE.md:62 "Prefer a script over repeating agent steps. Promote a script…" | `.claude/skills/nmb-rules/SKILL.md` "Tools" | verbatim |

Counts (rows above, headings included): 82 verbatim (20 of them with only a file pointer updated), 2 verbatim plus the review fix of MAJOR 2, 3 shortened, 2 changed (D1; the delegate intro line), 31 replaced by a kit rule (old kit-baseline sections "Untrusted input", "Bloat, drift and assumptions", "Project log", and two git lines), 2 headings with no text. Moved to a non-AGENTS place: every verbatim row except the 7 "Project rules" lines (PROJECT.md files, the nmb-rules skill, `.check`). Lines that could not be placed: none.

## Hooks, tools and settings

- `.claude/settings.json` (merged by the sync, kit entries first): SessionStart = kit `scripts/first_use_check.py`, then the project `.claude/hooks/session-start.sh` (kept); Stop = kit `scripts/stop_check.py`, then the project `tools/branches.py --stop-hook` (kept; they overlap: both block a stop with unpushed work); PreToolUse = kit content-check hook (new). Permissions: the 18 project allow entries kept; deny = the kit's 26 added to the project's 8 (34).
- `.claude/hooks/session-start.sh` (kept, edited): sets `core.hooksPath` to the kit's `scripts/git-hooks` (absolute, as `scripts/session_checkin.sh` does) when it is unset or the old `tools/git-hooks`; prints `scripts/check.sh --status` when `.check` exists (was `tools/pii_guard.py --status` on `.pii-guard`).
- Agents kept: `nmb-worker`, `nmb-scout`, `nmb-reviewer` (their `tools/worker_guard.py` hooks unchanged); kit agents `worker`, `scout`, `reviewer` added. Descriptions shortened for the session load; bodies: pointers updated, and the worker's "Never push main ..." line now points to AGENTS.md "Git history" (the kit's second-home check).
- Project skills kept: `deploy`, `review-merge`, `sync-cards`, `sync-tuner`, `write-brief` (descriptions shortened; pointers updated; review-merge step 6 now merges through a pull request instead of a local merge and push to main, as the old "Who pushes where" line and kit "Git history" require). New project skill: `nmb-rules` (old CLAUDE.md game, code, music and tool rules).
- New PROJECT.md files: audit, delegate, deliver, handoff, personal-data, project-log, verify.
- `scripts/check.local.sh` (new): full lane `python3 tools/check.py --base origin/main`; fast lane `python3 tools/check.py --lint`.
- `tools/check.py` lint: a backticked path with `YYYY` (the kit's dated-name pattern) is a pattern, not a missing file.
- Settings files: `.pii-guard` and `.bloat-audit.json` moved into `.check` and `.check.state.json` (`scripts/check_settings.py --migrate`); `.check` comments replaced by the kit's; added `audit-every-commits: 30` (old rule); the three `audit-start-read:` lines left out (D1); the dropped `machine` value is in `.claude/skills/audit/PROJECT.md`.
- Deleted (kit `MOVED_FILES`): `.claude/bloat-audit.md` (its project values are in `.claude/skills/audit/PROJECT.md`; the rest is the kit audit skill).
- `tools/` kept whole. Superseded by kit copies but not deleted (D4): `tools/pii_guard.py`, `tools/bloat_check.py`, `tools/log_check.py`, `tools/timeline.py`, `tools/git-hooks/pre-push` (`tools/README.md` rows say so).
- `.claude/settings.json` "sandbox" block (new, from the kit; the project had none): `enabled: true`; network for sandboxed Bash commands only to github.com, api.github.com, codeload.github.com, objects.githubusercontent.com, pypi.org, files.pythonhosted.org and registry.npmjs.org; `scripts/session_checkin.sh` runs outside the sandbox. It applies to the Bash tool in Claude Code, not to hooks: the SessionStart hook's Playwright install (`pip install playwright==1.63.0` from PyPI) is not sandboxed, and PyPI is allowed anyway; Chromium is preinstalled in /opt/pw-browsers (no download). `tools/music/setup_pro.sh` (run only on the Administrator's request): its pip packages (PyPI) and git clones (github.com) are allowed, but its apt step needs Debian or Ubuntu mirrors, which the list does not allow, so in a sandboxed Bash call that step fails (run it with the sandbox off on request, or preinstall the build tools). Assessed by reading the files; not run. The local server that `tools/smoke.py` and `tools/bench.py` start (localhost) was not tested under the sandbox.
- Old hook path (review of 0ff8fc0, MAJOR 1): a clone whose `core.hooksPath` still names `tools/git-hooks` kept the old hook, which ran the personal-data guard only when `.pii-guard` existed, so pushes skipped the content check. Fixes: `tools/git-hooks/pre-push` now hands every push to `scripts/git-hooks/pre-push` (`exec`, stdin and arguments kept; it blocks when the kit hook is missing; its `--test` mode is unchanged, PRE-PUSH TEST PASS), and `.claude/hooks/session-start.sh` repoints `tools/git-hooks`, relative or absolute, with or without a trailing slash, to the absolute `scripts/git-hooks`. Proof (a throwaway clone in the scratchpad with a local bare remote): with `core.hooksPath` set to `tools/git-hooks` and then to the absolute `.../tools/git-hooks/`, a commit that adds a file with an invented e-mail address and phone number was blocked at push ("CONTENT CHECK FAIL: 2 finding(s)", "pre-push: blocked by the content check"); the hook script turned both forms into `.../scripts/git-hooks` and left `/elsewhere/hooks` unchanged.
- `docs/tasks/claude-project-instructions.md` (the claude.ai Project text) and `docs/pii-denylist.md`: pointers updated to the new homes.
- Docs with pointers updated: `docs/claude-context.md`, `docs/git-basics.md`, `docs/tasks/claude-code-instructions.md`, `docs/tasks/master-plan.md`, `docs/status/music.md`, `CODEMAP.md`, `tools/README.md`.

## Decisions (open at writing; the Administrator decided all as recommended on 2026-11-19: D1 kept as built, D2 rule reworded, D3 routine review on opus, D4 a follow-up pull request listed in docs/NEXT_PROMPT.md, D5 the kit content check replaces the 2026-11-15 guard rows; docs/DECISIONS.md)

- D1, start read (reverses part of the 2026-11-15 decision P1): the kit session load counts AGENTS.md, CLAUDE.md, docs/NEXT_PROMPT.md and the descriptions (~4,809 tokens). With the old `audit-start-read:` lines (claude-context, status files, master plan) it is ~8,800 and `scripts/check.sh` fails the 5,000 cap. The lines are left out. The old rule text is kept: `.claude/skills/handoff/PROJECT.md` still says to read every status file at session start (~930 tokens not counted); claude-context is now read with game work (`nmb-rules`), not at every start; the master plan when picking a task. Options: (a) accept: status files read through the handoff skill, docs/NEXT_PROMPT.md as their index (REC); (b) make status files on-demand too (rule text change); (c) restore the lines (check fails until the kit cap changes).
- D2, GitHub workflow: the sync copied the kit file `.github/workflows/check.yml`; the Project rule "No GitHub Actions ... add no workflow" (2026-11-15) forbids it. In a private repo it runs only on a manual start. Options: (a) keep the file and reword the rule to "no workflow runs on pull requests or pushes" (REC); (b) delete it (the kit lock and `drift.py --strict` then fail; relock needs your request).
- D3, review model: the routing row "routine review on sonnet" conflicts with kit default "Fresh review" (tier no lower than the author's). Options: (a) the kit default wins, change the row to opus (REC); (b) add a Project rule that keeps sonnet for routine reviews.
- D4, superseded project tools: delete `tools/pii_guard.py`, `tools/bloat_check.py`, `tools/log_check.py`, `tools/timeline.py`, `tools/git-hooks/pre-push` and update the two `.check.state.json` timings that run them (`pii-guard-all`, `session-checkin`), or keep them. REC: delete in a follow-up pull request.
- Reviews still owed: the rule conflict check (docs/reviews/2026-11-19-rule-conflict-kit-layout.md) is a self-check, and no fresh review of this diff has run; the merge is lane C.
