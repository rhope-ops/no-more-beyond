# Rule conflict check: PR #115 (prompt-audit fixes), 2026-12-12

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `reviewer` subagent, model tier opus, given only the changed lines, AGENTS.md, docs/DECISIONS.md and the standard brief.

## Changed lines (`python3 scripts/bloat_check.py --rules`, after the merge of origin/main 5342f3c)

- `+ Agents (the Maintainer, Nov 7; 2026-11-10): lanes, the nmb-worker and nmb-reviewer agents, the kit scout and model routing: .claude/skills/delegate/PROJECT.md.`
- `+ Role name (the Maintainer, proposed 2026-12-12): "the Administrator" in project files, skills and agents means the Maintainer.`
- `- Agents (the Maintainer, Nov 7; 2026-11-10): lanes, the nmb-worker, nmb-scout and nmb-reviewer agents and model routing: .claude/skills/delegate/PROJECT.md.`

## Findings

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | MAJOR | "Role name" says "proposed": no Maintainer approval of its exact text, no DECISIONS row (hard rule "Rule text"). | Maintainer approves the exact text; add a DECISIONS row; replace "proposed" with the date. Else remove the line. |
| 2 | MAJOR | New "Agents" text drops `nmb-scout` (file deleted) but keeps the old approval dates; DECISIONS rows 2026-11-19 and 2026-11-25 record "kept: the nmb-* agents". | Maintainer approves; add a DECISIONS row that names the rows it replaces; date the rule line. |
| 3 | MINOR | "the kit `scout`" in "Agents" repeats the "Delegation" default. | Drop the phrase. |
| 4 | MINOR | "Role name" re-adds the word the 2026-11-25 "Role word" row removed; `.claude/agents/nmb-reviewer.md` line 18 still says "the Administrator". | Rename to the Maintainer in project files, or name the 2026-11-25 row as replaced. |

Result: 2 MAJOR. They go to the Maintainer before the merge (PR #115 is lane C). No conflict with Hard rules or Defaults found.

rule-conflict-check: 3d58a5bc47ce

## Update, 2026-12-12

The Administrator: "Drop both lines". The "Role name" line, the "Agents" rule change and the nmb-scout delete are removed from PR #115; AGENTS.md "Project rules", `.claude/agents/nmb-scout.md` and `.claude/skills/delegate/PROJECT.md` are as on main. Findings 1 to 4 are closed by that removal.
