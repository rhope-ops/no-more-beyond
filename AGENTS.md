# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Git safety (every agent, no exceptions)
A force-push rewrote `main`'s history on 2026-10-30. No code was lost, but other sessions' work can be erased this way. Rules:
- **Never force-push.** No `--force`, `-f` or `--force-with-lease`, and never delete and re-push a branch. If a push is rejected, run `git pull --rebase origin main` and push again. If that still fails, stop and write the problem in `## Current task` for the user.
- **Never rewrite pushed history.** No rebase, amend or reset of a commit that has been pushed.
- **GPT (Codex) never pushes to `main`.** Push to your own `gpt/<topic>` branch; Claude reviews and merges.
- **Add new files by default.** Do not edit a file outside your lane (see Lanes). If you need a change there, write the need in your task brief.
- Before any push: `git fetch origin`, confirm `origin/main` is an ancestor of what you push (`git merge-base --is-ancestor origin/main HEAD`).
- These rules are only instructions. The real lock is a GitHub branch-protection rule on `main` that blocks force pushes; only the user can set that.

## Resume in 5 steps
1. `git pull --rebase origin main`. Other sessions push here too.
2. Read `## Current task` below, then `docs/code-review.md` "Plan and progress".
   Resume at the first unchecked item. If Current task names a half-finished step, finish or undo that first.
3. Read `CLAUDE.md` (rules) and `CODEMAP.md` (where things live). Open only the files the task needs.
4. Verify the starting point: `python3 tools/smoke.py` must pass before you change anything.
5. Work in small steps. After each step, follow the checklist below.

## After every step (no exceptions)
- `python3 tools/smoke.py`: must print SMOKE PASS.
- For refactors (code moved or restructured, behavior meant to stay the same):
  `python3 tools/equiv.py --ref <equivalence reference>` must print EQUIVALENT.
  The reference commit is recorded in Current task. The smoke test alone misses broken
  behavior; this happened once (see commit 253f6d9).
- For performance-sensitive changes: `python3 tools/bench.py bmr-4000`; compare simMs/drawMs
  to bench/README.md. Under 5% difference is noise.
- Update `## Current task` below and tick the item in docs/code-review.md.
- Commit with a clear message and push to main. Never leave work uncommitted at the end of a turn.

## If you stop mid-task
Before your context or usage runs out, commit what passes the checks. Write in
Current task what is half-done, what the next command would be, and anything you
learned that isn't in the code. Uncommitted work is lost.

## Lanes (parallel work)
Two agents work at once. Stay in your lane so pushes don't collide.

| Lane | Owner | Branch | Files |
|---|---|---|---|
| Consolidation, weapons, gameplay | Claude | `main` | `weapon-*.js`, `drafting.js`, `catalog.js`, the index.html inline script, all legacy gameplay files, `tools/` except `sync_cards.py` |
| Card faces (plan 2.9, 2.10) | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/2.9-2.10-card-faces.md` |
| Behavior coverage | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/coverage-scenarios.md` |
| Conformance and performance audit | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/conformance-audit.md`; reports in `docs/audit/` |
| Card Editor rows from the game | GPT (Codex) | `gpt/card-rows` → pull request | See `docs/tasks/card-rows.md` (new files only) |
| Targeted legacy retirement check | GPT (Codex) | done, merged 2026-10-30 | User-assigned check of `card-copy.js`, `ring.js`, `design.js`; retain live code and record findings |
| Opening preview (GPT's visual take) | GPT (Codex) | `gpt/opening-preview` | `previews/opening-gpt.html` (new file only; no game code, no design doc) |
| Opening preview (Claude's visual take) | Claude | `main` | `previews/opening-claude.html` (new file only; no game code, no design doc) |

- If your work needs a change in another lane's files, don't make it: write the need in your task
  brief or PR description.
- No GPT lane pushes to `main`. Claude reviews the PR, runs smoke + equiv, resolves
  conflicts and merges.
- Card sync (reading the Card Editor) can only be done by Claude.

## Tools (tools/)
| Tool | Use |
|---|---|
| smoke.py | Load, start a run, fire every weapon, check drafting rules |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| bench.py | Headless performance benchmark |
| layers.py | Find and delete dead wrapper layers |
| flatten.py | Turn a simple wrapper chain into named steps (refuses unsafe shapes) |
| chains.py / live_fn.py | Inspect wrapper chains and the live version of a function |
| deadcode.py | Remove unreferenced functions |
| codemap.py | Regenerate CODEMAP.md tables after moving code |
| sync_cards.py | Card Editor sync (see CLAUDE.md "Card sync") |

## Limits of this environment
- Pushing tags and editing GitHub releases is blocked; the user does those.
- Deploy = republish the Claude artifact listed in the project instructions; only a
  Claude session can do this.

## Current task
<!-- Overwrite this section at every handoff. -->
- Opening documentation (Codex, 2026-10-30): complete; design commit e451f108aa27cc3ae8a17bdaba1871a43a8224be. docs/design.md §2 owns Orbit → Arrival → Sensor → Alert → Emergence, exact title, diagnostics/mission preamble and skip; §1/§3/§6/§10/§13 cross-references updated for armored human, persistent rifle and delayed HUD. O-30–O-32 hold remaining timing/encounter, mission-record and input decisions. Changelog and code-review progress updated. Documentation only: no code/assets, preview site or deployment changed; runtime smoke/equivalence/performance checks not run. Next for this scope: resolve open decisions before implementation; no implementation assigned. Preserve other lanes and re-read latest design.md before editing.
- Published: v39 (commit 75c2130) to the game artifact, version 4, 2026-10-30 ~12:05 CT. Changed vs v38: index.html, catalog.js, system-world.js (neon-red enemy projectiles drawn above particles).
- Audit triage (GPT PR #3, merged): ~86% of card mismatches are stale Card Editor rows (two-path model). User decision: editor follows design/code. GPT generates rows on `gpt/card-rows` (docs/tasks/card-rows.md); Claude then writes them to the Card Editor with a "Before sync" version per card. Non-path card mismatches (accumulation, plating, mobility, terminal bloom, diffraction, lightcrown, "unbounded continuation") were checked: editor display conventions, cap saturation at synthetic tiers 4/5, or audit setup; no code bug found. Lightcrown 9 drones matches design (three formations); its editor row is stale.
- Open question to user: aiming world speed 0.1% (code, per GPT's PR) vs 12% (design.md, changelog "confirmed").
- Next: review GPT's card-rows PR; write rows back to the editor; perf candidates 1-2 from docs/audit/performance.md (bench before/after).
- Equivalence reference: 60dc0c4 (last commit with intended behavior changes). When you
  intentionally change behavior, commit it on its own and make that commit the new reference.
- Deadline: playable build republished by 16:00 CT on 2026-10-30. Done (v38).
- Decisions recorded 2026-10-30: SLC/SWP Generation use placeholder values (flagged in the
  design doc); Omniversal sits above Mythic with game-changing card effects; how it is earned
  and its offer weight stay open (O-29), so Omniversal cards are never offered yet.
- Opening previews (2026-10-30): Claude and GPT each build a separate visual preview of design.md §2 "Opening sequence" (`previews/opening-*.html`). Previews are not game code. The user compares them and picks; nothing is built into the game until they decide.
- Next command: gh api repos/Duxalian/no-more-beyond/pulls (look for gpt/card-rows)
