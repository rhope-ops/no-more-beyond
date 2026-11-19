# Rule conflict check: AGENTS.md in the kit layout (kit 4.0.0)

Date: 2026-11-19 (America/Chicago). Changed lines: the seven "Project rules" lines of the new AGENTS.md (`python3 scripts/bloat_check.py --rules`). Hard rules and Defaults are kit text (kit 4.0.0, commit c8339c3), checked in the kit.

Reviewer: SELF-CHECK by the conversion worker (Opus tier), not a fresh context: the worker that wrote the lines had no subagent tool. AGENTS.md "Fresh review" and `.claude/skills/rule-change/SKILL.md` want a fresh-context reviewer; the orchestrator must run one before the merge, and the merge is lane C (rule text) in any case. Inputs read: the changed lines, the whole AGENTS.md, docs/DECISIONS.md, the old AGENTS.md and CLAUDE.md.

| # | Severity | Texts | Case | Fix |
|---|---|---|---|---|
| 1 | MAJOR | "No GitHub Actions ... add no workflow" (Project rules) vs the kit file `.github/workflows/check.yml` that the sync copied (kit "Checks": the Action does not run on pull requests in a private repo) | The repo now has a workflow; it runs only on a manual start here | The Administrator decides (conversion record D2) |
| 2 | MAJOR | `.claude/skills/delegate/PROJECT.md` routing row "Fresh review of a routine diff: nmb-reviewer, sonnet" vs kit default "Fresh review" (a model tier no lower than the author's; the orchestrator is Opus) | A routine diff by the Opus orchestrator | The kit default applies until the Administrator decides (D3); the PROJECT.md file says so |
| 3 | MAJOR | 2026-11-15 decision row "Bloat check counts what sessions really read first (start_read: claude-context, every status file, master plan)" vs the kit session load, which counts AGENTS.md, CLAUDE.md, docs/NEXT_PROMPT.md and descriptions only (the `audit-start-read:` lines were left out to stay under the 5,000-token cap) | Any session start | The Administrator decides (D1) |
| 4 | MINOR | "Sessions" (merge without asking for code, tools, tests, docs) vs kit "Delivery" lane C (instruction and guard files, rule text) | A change to AGENTS.md or `.claude/` | Kit hard rule "The Administrator's approval" wins; no change |
| 5 | MINOR | "Status" (docs/status/ files) and kit "Handoff" (docs/NEXT_PROMPT.md) | Handoff | NEXT_PROMPT.md is the index of the status files; no conflict |
| 6 | MINOR | handoff PROJECT.md "Evidence under docs/audit/" vs kit "Handoff" (evidence in docs/reviews/) | Task evidence | Project file names its place; kit text is a default |
| 7 | MINOR | deliver PROJECT.md "Delete a remote branch when all its work is on main" vs review-merge step 6 "the Administrator deletes them" (both old text) | Branch cleanup | Old inconsistency, kept; for the next audit |

## Update 2026-11-19: approved texts

The Administrator approved the 7 rule texts and D1–D5 on 2026-11-19 (docs/DECISIONS.md). Changed line: "No GitHub Actions" now ends "no workflow runs on pull requests or pushes" (D2), which resolves finding 1; D3 (routine review on opus) resolves finding 2; D1 (status files read through the handoff skill, not counted) resolves finding 3. The earlier hash was 8b4d9186ef93. This record is still a self-check by the conversion worker; a fresh-context conflict check of these lines follows, run by the orchestrator, and its result is added here.

rule-conflict-check: 2d738b7c7e3d
