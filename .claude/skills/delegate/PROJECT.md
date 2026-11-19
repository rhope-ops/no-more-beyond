# Delegate: what No More Beyond adds

Read with `.claude/skills/delegate/SKILL.md`; this file wins over it (AGENTS.md "Kit files"). Moved word for word from the old AGENTS.md ("Who pushes where", the lane table, "Delegation") by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md); only file pointers changed. This project uses its own agents `nmb-worker`, `nmb-scout` and `nmb-reviewer` (`.claude/agents/`) in place of the kit's `worker`, `scout` and `reviewer`.

Open for the Administrator (2026-11-19): the "Fresh review of a routine diff" row (sonnet) conflicts with the kit default "Fresh review" (a reviewer on a model tier no lower than the author's); until the Administrator decides, the kit default applies (AGENTS.md "Order of authority").

## Who pushes where
- **Sonnet workers** push only their own branch (the host's required branch, else `claude/<topic>`); the orchestrator reviews and merges it in the same session.
- If you need a change in another lane's files, write the need in your brief or PR instead of making it.

| Lane | Owner | Files |
|---|---|---|
| Design, art, audio, cards, deploy | Claude | `docs/design.md`, `docs/art-style.md`, `previews/**`, `neon-art.js`, `siege-art.js`, `card-art.js`, `hud-ring.js` art, terrain bakes, `GAME.art`/`palette`/`music`/`sfx`/`version` in `catalog.js`, `system-music.js`, `system-sfx.js`, `audio/**`, `data/music/**`, `tools/music/**`, `data/cards.json`, `editor-copy.js`, `card-copy.js`, `tools/sync_cards.py` |
| Orchestrator: queue, review/merge, checks, syncs, deploys | Claude Code (cloud, env "NMB", Opus) | Everything not in the design lane; see `docs/tasks/claude-code-instructions.md` |
| Worker: one delegated code task | Sonnet subagent `.claude/agents/nmb-worker.md`, started by the orchestrator | Only what its brief allows, on its own branch |

### Delegation (the Administrator, Nov 7)
This file holds the project additions to the kit delegate skill; other project files point here. The orchestrator may start `nmb-worker`, `nmb-scout` and `nmb-reviewer` subagents without asking; `nmb-worker` takes `WORKER` rows in the master plan.

**Model routing (the Administrator, 2026-11-10).** Pass a model on the Agent call only where this table says so. The orchestrator stays on Opus.

| Work | Agent | Model |
|---|---|---|
| Codebase search, file lists, summaries of test or log output | `nmb-scout` (read-only) | haiku |
| WORKER row from a brief | `nmb-worker` | sonnet |
| Worker task that failed its checks 2 times, refactor over 5+ files, perf fix | `nmb-worker` | opus (model on the call) |
| Fresh review of a routine diff | `nmb-reviewer` (read-only) | sonnet |
| Fresh review of a save migration, a git or hook tool, or an equivalence-critical refactor | `nmb-reviewer` | opus (model on the call) |
| Merges, conflict choices, design, artifacts | orchestrator | opus |

Write the model in the master-plan Log line of each delegated task, so first-attempt pass rates can be compared by model.
- Delegate a task only if it takes over ~30 min and has allowed files and measurable done criteria. Do smaller tasks yourself (a worker spends ~10–15k tokens loading its context before it starts).
- Keep for the orchestrator: merges and conflict choices, design/[OPEN] work, artifacts (Card Editor, Tuner, Music Studio, deploys), `GAME.version`, card data, perf/bench runs.
- Give the brief in the subagent prompt (write-brief format); a file under `docs/tasks/` only for multi-session tasks. Start each worker with `isolation: "worktree"`.
- One worker at a time by default. Two may run only when their allowed files do not overlap (`catalog.js` and `index.html` count as overlap). The workspace has 2 cores: browser checks run one at a time, and bench runs only when no worker is active.
- Review every worker branch with `.claude/skills/review-merge/SKILL.md` before merging; the worker does not grade its own work, and the first read comes from a fresh `nmb-reviewer` subagent (diff + brief only; model per the routing table). Log per delegated task in the master plan: first-attempt check pass, review findings by severity.

Only Claude can touch claude.ai artifacts (Omniversal Tuner incl. the Card Editor, Music Studio, game deploys). Finished lanes: `docs/handoff-history.md`.
