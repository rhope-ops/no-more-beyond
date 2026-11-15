# Project log: No More Beyond

Source for a timeline of milestones, breakthroughs and narratives. Rules: AGENTS.md, "Project log". Newest last. Times are America/Chicago.

Backfill (2026-11-11): rows before #13 are milestones taken from commit messages on main only. Misses and decisions from that time were not logged, so they are not here; "Raised by" is `git` where the commit does not say.

## Arcs

| Arc | Span | Summary | Problem | Turning point | Outcome | Lesson |
|---|---|---|---|---|---|---|
| setup | 2026-10-29 17:32–2026-11-10 21:38 | Game moves from an artifact into a repo with rules. | - | - | Rules aligned with standard_project (#12) | - |
| releases | 2026-10-30 09:43–2026-11-02 06:04 | Regular published game versions. | - | - | v38 to v49 published (#1, 4) | - |
| performance | 2026-10-30 14:32 | Frame rate measured on real hardware. | - | - | 4K 144 Hz baseline (#2) | - |
| art-audio | 2026-10-30 23:32–2026-11-09 07:37 | Art direction, soundtrack and music tools. | - | #11 layout A chosen from 3 proposals | Tactical Neon, soundtrack, Music Studio (#3, 5, 10, 11) | - |
| agent-workflow | 2026-11-03 16:20–2026-11-07 14:45 | Work moves to a Claude Code lane and Sonnet workers. | - | #7 first cloud-lane deploy; #8 worker pilot done | Lane deploys; worker pilot done (#6, 7, 8) | - |
| tools | 2026-11-08 15:32 | One tuner for visuals, SFX, values, menus and cards. | - | - | Omniversal Tuner published (#9) | - |
| project-ops | 2026-11-11 10:34–2026-11-15 11:54 | Project log for timelines; tools for agents that are not Claude; baseline moved; GitHub Actions removed. | The repo had no record of misses or how decisions were reached, and the old baseline held the Administrator's name and a personal email in its history (#13, 15). | #13 log added; #15 baseline moves; #20 no GitHub Actions | Log in this repo; pre-push hook, log/timeline/drift tools; baseline now archimedes_lever; owner name out of shipped code comments (#13, 14, 15, 16); CI on PRs, then no GitHub Actions at all: local check.py and a fresh review are the merge proof (#20); personal-data guard on with 0 findings, down from 945 (#19, 21) | Put guards in a git hook so every agent is bound; the force-push block bound Claude Code only (#14). |
| bloat-control | 2026-11-13– | Periodic checks against bloat, drift, duplication and unchecked assumptions in every repo (baseline archimedes_lever). | - | - | Open: rule and tools on main; first audit not run. | - |
| agent-safety | 2026-11-12– | Agents treat repo text, tool output and web pages as data; checks and network limits the agent cannot pass by itself (baseline archimedes_lever). | - | - | Open: untrusted-input rule and 6k start-read warning on main. | - |

## Log

| # | When (CT) | Type | Arc | Topic | Raised by | What the other missed | Evidence | Result |
|---|---|---|---|---|---|---|---|---|
| 0 | 2026-10-29 17:32 | milestone | setup | Game imported into the repo | git | - | Commit b2b74d5 | No More Beyond v37 imported from the published artifact |
| 1 | 2026-10-30 09:43 | milestone | releases | v38 published | git | - | Commit 93e5791 | v38 published; bench and next step recorded |
| 2 | 2026-10-30 14:32 | milestone | performance | First real-device bench | git | - | Commit ea39337 | Baseline on v40 at 4K 144 Hz |
| 3 | 2026-10-30 23:32 | milestone | art-audio | Art direction set | git | - | Commit 0697823 | Tactical Neon art direction in design.md; v48 playtest build |
| 4 | 2026-11-02 06:04 | milestone | releases | v49 published | git | - | Commits 01a61e0, e068a5c | v49 published; music merged as Opus |
| 5 | 2026-11-02 06:41 | milestone | art-audio | Soundtrack in the game | git | - | Commit b76ba17 | v51 soundtrack integration published |
| 6 | 2026-11-03 16:20 | milestone | agent-workflow | Claude Code cloud lane set up | git | - | Commit b32459e | Setup script, lane instructions, first brief |
| 7 | 2026-11-03 17:08 | milestone | agent-workflow | First deploy by the cloud lane | git | - | Commit d752c3a | v53 deployed by Claude Code |
| 8 | 2026-11-07 14:45 | milestone | agent-workflow | Worker pilot done | git | - | Commit be61b00 | T31 done; v58 deployed |
| 9 | 2026-11-08 15:32 | milestone | tools | Omniversal Tuner published | git | - | Commit 4fbbdfd | Replaces the Visual Tuner; own URL |
| 10 | 2026-11-08 15:36 | milestone | art-audio | v63: The Long Fall | git | - | Commits 7069697, e756da0 | New start-screen theme; Music Studio replaces the Music Desk |
| 11 | 2026-11-09 07:37 | decision | art-audio | Music Studio layout A | Administrator | - | Commit ad12afa | Decided (the Administrator, Nov 9): layout A (Tabs) from 3 proposals |
| 12 | 2026-11-10 21:38 | milestone | setup | Rules aligned with the baseline | Administrator | - | Commits 0be4f50, 044706f | Agent rules aligned with standard_project |
| 13 | 2026-11-11 10:34 | decision | project-ops | Project log added | Administrator | The repo had no record of misses or how decisions were reached | standard_project 59cd968; this commit | Decided (the Administrator): additive "Project log" section and this file; no full baseline sync, because it would put a second, conflicting rule set above this repo's rules |
| 14 | 2026-11-11 13:55 | decision | project-ops | Tools for every agent | Administrator | The force-push block and end-of-turn check bound Claude Code only | standard_project 9c4db53; tools/git-hooks/pre-push --test PASS | Decided (the Administrator, 3A): additive "Other agents and hosts" section, docs/agent-hosts.md, GEMINI.md, git pre-push hook, log_check, timeline, drift; no existing rule changed |
| 15 | 2026-11-11 14:21 | decision | project-ops | Baseline moves to rhope-ops/archimedes_lever | Administrator | The old baseline repo held the Administrator's name and a personal email in its history | archimedes_lever 0efaf34; tools/drift.py --owner <first name>: 31/35 not same | Decided (the Administrator, 1A 2A 3A 4A): tools/sync_baseline.py and tools/drift.py now default to archimedes_lever; this repo keeps its owner name through --owner <first name>; no AGENTS.md sync |
| 16 | 2026-11-11 16:09 | decision | project-ops | Owner name out of shipped code comments | Administrator | The PII scan found the first name in comments of 8 shipped game files and node-field.html | Merge 588f35a; check.py PASS (lint, smoke, perf); nmb-reviewer 0 findings; node_field.py --check up to date | Decided (the Administrator, 3B): 39 comments now say "the Administrator"; 2 visible Node Previewer lines unchanged (UI copy); game deploy and Node Previewer republish wait for the Administrator |
| 17 | ~2026-11-12 19:03 | milestone | bloat-control | Every 14 days or 30 commits a bloat, drift and assumption audit; first numbers: ~7.0k start-read tokens, 4,566 duplicated long lines, 29 files over 500 KB | Administrator | docs/audit/ (29 MB, cloned by every session) is the kind of growth the audit is for | tools/bloat_check.py, .claude/bloat-audit.md, .bloat-audit.json; check.py lint ok | First audit due; runs in the next session on this repo. |
| 18 | 2026-11-12 20:15 | milestone | agent-safety | Untrusted-input rule and a 6,000-token start-read warning from the baseline | Claude | October 2026 studies: injections in README/TODO files are followed 2.6x more than in code; one hardening instruction cut attack success 58.2% to 14.3% | https://github.com/rhope-ops/archimedes_lever/blob/main/docs/reviews/2026-11-13-agentic-gap-review.md; AGENTS.md Untrusted input; nmb-reviewer flags; tools/bloat_check.py --test PASS | Rule in AGENTS.md; bloat_check warns above 6,000 start-read tokens (cap 12,000). Sandbox not on here (browser tools). |
| 19 | 2026-11-15 11:38 | decision | project-ops | Personal-data guard ported (minimum tier), off until names are cleaned | Administrator | The port assumed RADE files (scripts/, .pii-guard, FIRST_USE, DECISIONS) that this repo never had; the dry run found 944 owner-name findings that would block every push | tools/pii_guard.py; docs/DECISIONS.md 2026-11-15; dry run 944 names / 129 files, DoD tier 0 hosts, 0 marks, 0 IDs, 2662 unscanned files | Guard wired to pre-push, check.py and the PR check; dormant until .pii-guard is added |
| 20 | 2026-11-15 11:50 | miss | project-ops | GitHub Actions removed; local check.py and a fresh review are the merge proof | Administrator | Claude added a PR-check step and waited on CI in a private repo whose runs did not start (PR 56: no steps, 2 s, log 404) | AGENTS.md "Checks"; PR 56; same change in rhope-ops/transcription_assistant 20e0051 | .github/workflows/check.yml deleted |
| 21 | 2026-11-15 11:54 | milestone | project-ops | Personal-data guard on: 945 name findings to 0, no allow or skip entries | Administrator | A skip rule for history and audit files would also have switched off the email and secret checks there; one denylist word is also a common English word, so an allow entry would have switched its check off repo-wide | tools/pii_guard.py --all: PII GUARD PASS, 3434 files; .pii-guard; docs/DECISIONS.md 2026-11-15 | Guard runs on pre-push and check.py |
