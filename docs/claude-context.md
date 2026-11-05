# Working context for Claude (both lanes): No More Beyond
Moved from the claude.ai Project doc "NMB Context" on 2026-11-03 so the claude.ai session and the Claude Code lane read
the same rules. This file is the source; the Project doc only points here. Durable lessons and decisions that aren't
obvious from the code. Live status always comes from AGENTS.md "Current task" and docs/code-review.md.
Edit with small find-and-replace after a pull, like any doc.

## Working with Tyler
- Novice developer, Data Operations Engineer by trade. Comfortable with numbers, new to git/GitHub. Explain git, branches, PRs and permission prompts in plain words; say whether a prompt is safe to allow and why.
- Wants concise, comparative answers: ratios, percentages, before/after numbers, measured not estimated. No fluff, no praise. Offer alternatives and point out what he may not see.
- Usage limits matter. He has hit Claude's weekly cap mid-task. Before heavy work (big refactors, card write-backs, full deploys, long test suites), give a size/time estimate and let him decide. Give an ETA when a step runs long. Near the cap: commit what passes, write the handoff, and give him a paste-ready prompt before stopping.
- Start fresh sessions for new tasks; long chats get expensive and error-prone. Offer a paste-ready resume prompt at a natural break.
- He likes to compare independent visual takes on new design goals (goal goes in the design doc first; each agent builds its own preview file under previews/). Don't look at or copy another agent's preview before building your own.
- He decides; agents propose. Raise [OPEN] items with 2–3 options and the trade-off, not a recommendation dressed as a decision. Batch questions when several are pending.
- Quality bar for art: GPT previously produced bland, low-res sprites. Art must be crisp, intentional and cheap to render (pooled, bounded, profiled).

## Decisions that have been gotten wrong before
- Chrono: 0.5% time scale while aiming SLC/SWP/NAM/CLR (`GAME.shared.chrono.scale = .005`; Tyler, Nov 2, after trying 1% and earlier 0.1%; design.md §3 is authoritative). OVR has its own separate time curve. He has had to clarify this more than once; never merge the two.
- BMR (Block Materiel Rifle) is the player-facing name everywhere. Internal id stays `BLK`. Don't rename internals.
- Red is reserved for enemy projectiles, telegraphs and danger. Enemy bodies get only small red details. Ground must never blend with enemies.
- Card numbers come only from the Card Editor. Never invent per-rank values in code; placeholders must be flagged in the register (O-07, O-13 style).
- Design notes at the bottom of each card are instructions. Always read them on sync and act on them.
- Approved visuals (Xenoform Relic card, Tactical Neon preview `previews/art-style.html`) are references to match, not reinterpret.
- Opening cinematic text is the one exception to all-caps (diagnostics lowercase; title keeps its case).
- NAM is never automated. The approved NAM redesign (pull/siphon/explosion) is APPROVED, not BUILT; legacy capture/mass cards need review through card sync.
- LVL 60 at 15:00 is the progression target. Auto-play reached ~LVL 26 on v44; don't retune card power before he sets O-33 margins.

## Incidents and the rules they produced
- 2026-10-30 force-push rewrote main. Rule: never force-push or rewrite pushed history; merge, don't rebase, when updating branches. Same for artifacts: never force-publish.
- A whole-file rewrite of design.md from a stale copy silently erased another session's decision. Rule: pull right before every doc edit, edit with small find-and-replace, check the diff before pushing.
- Smoke test passed while behavior was broken (commit 253f6d9). Rule: refactors also need `tools/equiv.py --ref <reference>` = EQUIVALENT.
- ~86% of an audit's 973 card mismatches were stale Card Editor rows from the old two-path model, not code bugs. Check which side is stale before "fixing" code.
- 2026-11-03: a headless "+21% draw" was the bench starting before terrain warm-up finished, not a regression. Before blaming code for a perf delta, check what the measurement window contains (bakes, loads, warm-up). Headless CPU canvas exaggerates fill cost and hides GPU cost; use it for code-change comparisons only.
- 2026-11-03: a profiler launched Chromium without the software-GPU flags and showed ground drawing ~10x too expensive. Rule: every browser launch uses `BROWSER_ARGS` (CLAUDE.md "Tools first").

## Who does what
- **Interim (Nov 5 to Monday Nov 9):** Claude is weekly-capped; GPT runs alone on `gpt/interim` with widened rights (master-plan "Interim mode"). First job back: review `gpt/interim` into main (T35), then answer what GPT built provisionally.
- **claude.ai session (Cowork):** conversation with Tyler, design and [OPEN] decisions, playtest triage, visual review, briefs, merging PRs into main, the claude.ai Project.
- **Claude Code lane (cloud env "NMB validation"):** checks, delegated code, card sync, visual sync and deploys from briefs; see `docs/tasks/claude-code-instructions.md`. Has the artifact and artifact-database tools (probe, Nov 3); cannot see the claude.ai Project.
- **GPT (Codex):** engineering backlog on `gpt/*` branches; no claude.ai or artifact access.
- Deploy only after Tyler's playtest when he asks; bump `GAME.version` once in catalog.js; include every file index.html loads; read before publishing; load the published page and confirm no console errors.

## GPT's setup (for writing briefs)
- Codex runs in a Codex cloud environment (Linux container) with the repo checked out and full git history. A setup script installs Playwright 1.63 + Chromium. Run ONE browser job at a time (`--jobs 1`); never run checks in parallel. `PYTHONUTF8=1`; browsers headless and muted. Its own project instructions live in `docs/tasks/gpt-project-instructions.md`.
- Brief format that works (both lanes): one file in docs/tasks/, a branch name (`gpt/<topic>` or `cc/<topic>`), allowed files (new files by default), done criteria, checks to run, "no design decisions; list candidates", plus a one-paragraph paste-ready prompt for Tyler.
- Merge policy: GPT and Claude Code push only to their own branches and open PRs; the claude.ai session reviews and merges. Tyler has been offered the option of merging PRs himself while Claude is capped; not yet decided.

## Long-term direction
- Browser build for now; Tyler plans to move the game to a real game engine later (no timeline). Favor choices that port: tunables in GAME (catalog.js), card data in data/cards.json, rules in docs/design.md, and game logic kept separate from canvas/DOM drawing. Avoid browser-only tricks in gameplay logic unless the FPS win is measured.

## Tyler's test machine
- Chrome on a 3840×2160, 144 Hz display (window ~2560×1263 at 1.5× scale). Headless FPS is meaningless; only his Shift+B / Shift+P numbers count for player-facing FPS. FPS target: design.md §15. p95 of 41.66 ms there = 6 refreshes at 144 Hz.
