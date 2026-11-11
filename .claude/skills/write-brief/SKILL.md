---
name: write-brief
description: Write a task brief for a Sonnet worker (nmb-worker), the Claude Code cloud lane or GPT (Codex). Use when delegating work to another agent or queueing a row in master-plan.md.
---
# Writing a brief

- **Sonnet worker** (`.claude/agents/nmb-worker.md`): put the brief in the subagent prompt. Write a file `docs/tasks/cc-<topic>.md` only when the task spans more than one session. Size, model and review rules: `AGENTS.md` "Delegation" (one source); name the model in the brief when the routing table says opus.
- **Claude Code lane / GPT:** one file per job, `docs/tasks/cc-<topic>.md` or `docs/tasks/gpt-<topic>.md`, plus a row in `docs/tasks/master-plan.md`.

Include:
- goal and why, with the design.md sections it implements ([APPROVED] only);
- branch (`cc/<topic>` or `gpt/<topic>`) and the base commit;
- allowed files (new files by default; name every other file it may touch; say if `catalog.js` or `index.html` is in scope, since parallel workers may not share them);
- done criteria that can be measured (numbers, test names, PASS lines);
- checks to run (see `AGENTS.md` "Checks"; workers use `check.py --no-perf`, the orchestrator runs perf);
- "No design decisions: list candidates with trade-offs";
- for a file brief only: a one-paragraph paste-ready prompt for Tyler at the end.

Workers and GPT have no claude.ai Project access; workers also get no artifact tools. GPT runs one browser job at a time (`--jobs 1`), headless and muted; its standing instructions are `docs/tasks/gpt-project-instructions.md`.
