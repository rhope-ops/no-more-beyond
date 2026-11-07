---
name: write-brief
description: Write a task brief for GPT (Codex) or the Claude Code cloud lane in docs/tasks/. Use when delegating work to another agent or queueing a row in master-plan.md.
---
# Writing a brief

One file per job: `docs/tasks/gpt-<topic>.md` or `docs/tasks/cc-<topic>.md`, plus a row in `docs/tasks/master-plan.md`.

Include:
- goal and why, with the design.md sections it implements ([APPROVED] only);
- branch (`gpt/<topic>` or `cc/<topic>`) and base;
- allowed files (new files by default; name any other-lane file it may touch);
- done criteria that can be measured (numbers, test names, PASS lines);
- checks to run (see `AGENTS.md` "Checks");
- "No design decisions: list candidates with trade-offs";
- a one-paragraph paste-ready prompt for Tyler at the end.

GPT has no claude.ai access, runs one browser job at a time (`--jobs 1`), headless and muted; its standing instructions are `docs/tasks/gpt-project-instructions.md`.
