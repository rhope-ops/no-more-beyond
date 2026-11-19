---
name: write-brief
description: Write a task brief for a Sonnet worker (nmb-worker) or the Claude Code cloud lane. Use when delegating work to another agent or queueing a row in master-plan.md.
---
# Writing a brief

- **Sonnet worker** (`.claude/agents/nmb-worker.md`): put the brief in the subagent prompt. Write a file `docs/tasks/cc-<topic>.md` only when the task spans more than one session. Size, model and review rules: `.claude/skills/delegate/PROJECT.md` (one source); name the model in the brief when the routing table says opus.
- **Claude Code lane:** one file per job, `docs/tasks/cc-<topic>.md`, plus a row in `docs/tasks/master-plan.md`.

Include:
- goal and why, with the design.md sections it implements ([APPROVED] only);
- branch (the host's required branch, else `claude/<topic>`) and the base commit;
- allowed files (new files by default; name every other file it may touch; say if `catalog.js` or `index.html` is in scope, since parallel workers may not share them);
- done criteria that can be measured (numbers, test names, PASS lines);
- checks to run (see `.claude/skills/verify/PROJECT.md` "Checks"; workers use `check.py --no-perf`, the orchestrator runs perf);
- "No design decisions: list candidates with trade-offs";
- for a file brief only: a one-paragraph paste-ready prompt for the Administrator at the end.

Workers have no claude.ai Project access and no artifact tools.
