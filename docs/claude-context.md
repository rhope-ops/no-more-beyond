# Working context for Claude (both lanes): No More Beyond
Moved from the claude.ai Project doc "NMB Context" on 2026-11-03 so the claude.ai session and the Claude Code lane read
the same rules. This file is the source; the Project doc only points here. Durable lessons and decisions that aren't
obvious from the code. Live status always comes from `docs/status/` and docs/tasks/master-plan.md.
Edit with small find-and-replace after a pull, like any doc.

## Working with Tyler
- Novice developer, Data Operations Engineer by trade. Comfortable with numbers, new to git/GitHub. Explain git, branches, PRs and permission prompts in plain words; say whether a prompt is safe to allow and why.
- Usage limits matter. He has hit Claude's weekly cap mid-task. Before heavy work (big refactors, card write-backs, full deploys, long test suites), give a size/time estimate and let him decide. Give an ETA when a step runs long. Near the cap: commit what passes, write the handoff, and give him a paste-ready prompt before stopping.
- Start fresh sessions for new tasks; long chats get expensive and error-prone. Offer a paste-ready resume prompt at a natural break.
- He likes to compare independent visual takes on new design goals (goal goes in the design doc first; each agent builds its own preview file under previews/). Don't look at or copy another agent's preview before building your own.
- He decides; agents propose. Raise [OPEN] items with 2–3 options and the trade-off, not a recommendation dressed as a decision. Batch questions when several are pending.
- Quality bar for art: GPT previously produced bland, low-res sprites. Art must be crisp, intentional and cheap to render (pooled, bounded, profiled).

## Decisions that have been gotten wrong before
- Chrono: 0.5% time scale while aiming SLC/SWP/NAM/CLR (`GAME.shared.chrono.scale = .005`; Tyler, Nov 2, after trying 1% and earlier 0.1%; design.md §3 is authoritative). OVR has its own separate time curve. He has had to clarify this more than once; never merge the two.
- BMR (Block Materiel Rifle) is the player-facing name everywhere. Internal id stays `BLK`. Don't rename internals.
- Red is reserved for enemy projectiles, telegraphs and danger. Enemy bodies get only small red details. Ground must never blend with enemies.
- The approved NAM redesign (pull/siphon/explosion) is APPROVED, not BUILT; legacy capture/mass cards need review through card sync.
- Music sound sources: two pro-tool tests did not beat the native synth tools (claude_synth/claude_fusion): Perihelion PRO1 Nov 8 "not necessarily better", Corona/Ecliptic/Zenith Nov 9 "sound worse" (deleted). Use pro tools only when Tyler explicitly asks (CLAUDE.md "Music").
- LVL 60 at 15:00 is the progression target. Auto-play reached ~LVL 26 on v44; don't retune card power before he sets O-33 margins.

## Incidents and the rules they produced
- 2026-10-30 a force-push after a bad GPT merge rewrote main (rules: AGENTS.md "Git safety"). Same for artifacts: never force-publish.
- A whole-file rewrite of design.md from a stale copy silently erased another session's decision. Rule: pull right before every doc edit, edit with small find-and-replace, check the diff before pushing.
- 2026-11-03: a headless "+21% draw" was the bench starting before terrain warm-up finished, not a regression. Before blaming code for a perf delta, check what the measurement window contains (bakes, loads, warm-up). Headless CPU canvas exaggerates fill cost and hides GPU cost; use it for code-change comparisons only.

## Who does what
- **claude.ai session (Cowork):** conversation with Tyler, design and [OPEN] decisions, playtest triage, visual review, briefs, the claude.ai Project. Either Claude lane merges its work to main at the end of every session (CLAUDE.md "Finish every session").
- **Claude Code lane (cloud env "NMB validation", Opus):** the orchestrator. Runs the queue, delegates code rows to Sonnet workers (`AGENTS.md` "Delegation"), reviews and merges, checks, card sync, visual sync and deploys; see `docs/tasks/claude-code-instructions.md`. Has the artifact and artifact-database tools (probe, Nov 3); cannot see the claude.ai Project.
- **Why this split (Nov 7):** long build/review sessions would fill the design chat; the cloud lane has the cached test stack. Workers cost tokens to start, so small tasks stay with the orchestrator (size rule: `AGENTS.md` "Delegation"). Same-family review is less independent than GPT review was; for independent visual takes, a worker can build its own preview without seeing Claude's, or Tyler can wake GPT for preview-only work.

## GPT
- Paused from Nov 9 (Tyler, Nov 7): Claude works alone; Sonnet workers take GPT's code rows. When active: engineering backlog on `gpt/*` branches; no claude.ai or artifact access. Brief format: `.claude/skills/write-brief/SKILL.md`. Standing instructions: `docs/tasks/gpt-project-instructions.md`.

## Long-term direction
- Browser build for now; Tyler plans to move the game to a real game engine later (no timeline). Favor choices that port: tunables in GAME (catalog.js), card data in data/cards.json, rules in docs/design.md, and game logic kept separate from canvas/DOM drawing. Avoid browser-only tricks in gameplay logic unless the FPS win is measured.

## Tyler's test machine
- Chrome on a 3840×2160, 144 Hz display (window ~2560×1263 at 1.5× scale). Headless FPS is meaningless; only his Shift+B / Shift+P numbers count for player-facing FPS. FPS target: design.md §15. p95 of 41.66 ms there = 6 refreshes at 144 Hz.
