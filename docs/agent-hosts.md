# Agent hosts and fallbacks: No More Beyond

Copied from rhope-ops/standard_project `.claude/orchestration.md` (2026-11-11, Tyler 3A) so agents that are not Claude can work in this repo. This repo's own delegation rules stay authoritative; this file only maps them to other hosts.

## Tiers

`nmb-scout` (haiku) = fast; `nmb-worker` and `nmb-reviewer` (sonnet) = standard; "opus (model on the call)" in the AGENTS.md routing table = strong; the orchestrator = strong.

Tiers by host. Model names change often: when a name here is gone, use the host's current model of that tier and update this table.

| Host | fast | standard | strong | Subagents | Hooks |
|---|---|---|---|---|---|
| Claude Code | haiku | sonnet | opus | `.claude/agents/` | Stop, PreToolUse, deny list, git |
| claude.ai chat | Haiku | Sonnet | Opus | Agent tool when offered | git only |
| Claude Code cloud sessions (claude.ai/code) | haiku | sonnet | opus | `.claude/agents/` | same as Claude Code (.claude/settings.json) |
| Codex (CLI, IDE, cloud) | the account's mini model | default model | highest reasoning setting | agent roles if the version has them | git only |
| Gemini CLI | Flash | Pro | Pro, high thinking | none assumed | git only |
| ChatGPT or any other chat | smaller model | default model | strongest model | none | none (no repo access: give text to paste) |

If the routed tier is not available (not offered, usage limit): for `scout` and `worker` work use the next lower tier and say so in the report; for `reviewer` and orchestrator work use the next higher tier, or wait; never review with a lower tier than the author used.

Log the model with each delegated task (in the handoff or the project's task log), so first-attempt pass rates can be compared by model.

## Fallbacks (hosts without a Claude Code feature)

| Feature | Fallback, in order |
|---|---|
| Subagent (`scout`, `worker`) | 1. The host's own subagent or agent role, with the brief below. 2. A new session or chat with only the brief; paste its result back. 3. Do the task yourself, one at a time. |
| Fresh `reviewer` | 1. A subagent with only the diff and the brief. 2. A new session with a different model or tier, given only the diff and the brief. 3. Review it yourself and label it "self-review", never "independent review". |
| `worker_guard.py` (PreToolUse) | Partial: `tools/git-hooks/pre-push` blocks force-pushes and deleting main for every tool, but not a fast-forward push to main, rebase, reset --hard or clean. The brief forbids those; give each worker its own branch, and the orchestrator checks the branch (`git log origin/main..<branch>`, `git diff --stat`) before it merges. |
| Stop hook | Before the end of each turn: the orchestrator runs `python3 tools/branches.py --session` (SESSION DONE or HELD). Any other agent pushes its own branch and writes `docs/status/<topic>.md` with an `AWAITING MERGE OK: <branch>` line, which is HELD. |
| Worktree isolation | A separate clone or `git worktree add ../<repo>-<topic> -b <branch>`. |
| claude.ai artifacts and docs | Repo files (Markdown, HTML) and links to them; say that the artifact step needs Claude. |
| Personal preferences | AGENTS.md "Reporting" gives the summary format; it is enough without them. |

Branch prefix per agent: `cc/` Claude worker, `gpt/` Codex or GPT, `gem/` Gemini, `agent/` any other. Log the host and model with each delegated task.
