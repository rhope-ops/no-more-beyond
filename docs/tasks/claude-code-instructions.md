# Claude Code (cloud) lane: validation and delegated code work

Kept here so the Administrator and the claude.ai session can version it. Created 2026-11-03.

## Why this lane exists
The claude.ai session (Cowork) is where the Administrator talks design, reviews visuals, decides [OPEN] items and keeps the
claude.ai Project (its instructions: `docs/tasks/claude-project-instructions.md`; the old "NMB Context" doc moved to `docs/claude-context.md`). Execution-heavy work runs better here: the repo is checked out, the test stack is
cached by the setup script, and each job is one focused session. Probe on 2026-11-03 confirmed this environment has
`Artifact` (read/publish), `ArtifactData` (artifact databases) and `ArtifactComments`; it does **not** see the
claude.ai Project or its docs. So the claude.ai session writes a brief; Claude Code executes it and reports in a PR.

## Environment
- claude.ai/code, environment **NMB** (renamed from "NMB validation", the Administrator 2026-11-10): setup script =
  `tools/cloud-setup.sh` (paste the file). Network **Limited** with "Allow package managers" on and no extra domains (the Administrator 2026-11-11; the UI replaced
  "Trusted" with this; the default list has PyPI and the Ubuntu archives). No Playwright download hosts: Playwright 1.63.0 uses the image's preinstalled Chromium build 1243 in `/opt/pw-browsers`.
  Sessions in another environment get Playwright from the SessionStart hook `.claude/hooks/session-start.sh`.
- Ubuntu 24.04, repo cloned per session. One browser job at a time (`--jobs 1` where a tool has it); headless and muted.
- Headless is software rendering: use numbers for code-change comparisons only. The Administrator's Shift+B / Shift+P are the
  real-device check.

## What Claude Code does
0. **Orchestrates the queue (from Nov 9).** Take rows from `docs/tasks/master-plan.md`. Do CLAUDE rows
   yourself. Delegate WORKER rows to `nmb-worker` (`.claude/agents/nmb-worker.md`), then review and merge its branch.
   Agents, sizes and models: `.claude/skills/delegate/PROJECT.md` (one source). Run Opus for this lane.
1. **Validation runs** on a branch, a PR or main: `tools/smoke.py`, `tools/equiv.py --ref <ref>`,
   `tools/equiv_scenarios.py`, `tools/bench.py` alternating pairs, `tools/drawprof.py`, `tools/screens.py`,
   `tools/music/mixlive.py`. Report in the PR (or a new `cc/<topic>` PR for main) with before/after numbers.
2. **Delegated code changes** from a brief: refactors, tool work, perf fixes with a measurable target, tests.
3. **Worker branch review and merge**: `.claude/skills/review-merge/SKILL.md`; merge in the same session when the review passes.
4. **Card sync**, **tuner sync** and **deploys** (at session end per `.claude/skills/deliver/PROJECT.md` "Finish every session"): follow
   `.claude/skills/sync-cards`, `sync-tuner` and `deploy`. Anything ambiguous, contradicting design.md or needing an
   [OPEN] decision is listed in the PR, not decided.

## What it does not do
- No design decisions, card numbers it wasn't given, art/audio taste calls, or [OPEN] items: list candidates.
- Artifact writes: item 4 and republishing an artifact whose source changed (`.claude/skills/deliver/PROJECT.md` "Artifacts"). No new
  artifacts except preview pages a brief asks for.
- Merges its own work to `main` at session end (`.claude/skills/deliver/PROJECT.md` "Finish every session"); no edits in another agent's open branches. Lanes (`.claude/skills/delegate/PROJECT.md`) and git safety (`.claude/skills/deliver/PROJECT.md`) apply.
- It can't read the claude.ai Project. Durable working rules it needs must be in the repo (CLAUDE.md, AGENTS.md,
  this file).

## Branches and PRs
- Branch from current `main`: the host's required branch, else `claude/<topic>`. Open a PR (`.claude/skills/deliver/PROJECT.md` "Who pushes where"); title starts with `CC:`.
- PR body: what ran, exact commands, results table (before -> after, % change, noise note), anything not done, and
  the next command to resume.

## Briefs
One file per job in `docs/tasks/cc-<topic>.md`; format in `.claude/skills/write-brief/SKILL.md`.

## Session start
Follow `.claude/skills/handoff/PROJECT.md` "Resume", then read the brief.
