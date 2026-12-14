# Rule conflict check: item 2a (plugin skills), 2026-12-14

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `nmb-reviewer` subagent, model tier opus, given only the changed lines, AGENTS.md, docs/DECISIONS.md and the standard brief.

## Changed lines (option A: audit stays local)

AGENTS.md "Handoff" and "Agents": the handoff and delegate skills come from the plugin (`anthropic-skills:handoff`, `:delegate`), with the repo PROJECT.md files. Exact texts approved by the Maintainer on 2026-12-14. "Caps and audit" is as on main: the first round of this PR found that the plugin audit skill lacks about 40 NMB lines, and the Maintainer chose option A (keep audit local) through the coordinator.

## Findings: 0 MAJOR, 4 MINOR

| # | Finding | Result |
|---|---|---|
| 1 | Archive: handoff/PROJECT.md says "never archive a session yourself"; the plugin delegate skill lets a coordinator archive a predecessor or child, and delegate/PROJECT.md says nothing. | Open: one line in delegate/PROJECT.md needs the Maintainer. `.claude/skills/deliver/SKILL.md` now points to handoff/PROJECT.md for step 6. |
| 2 | The plugin routing table allows a haiku reviewer for a small change; AGENTS.md "Fresh review", delegate/PROJECT.md and D3 (2026-11-19) say opus. | Settled by the order of authority (PROJECT.md wins); no change. |
| 3 | Plugin "start every worker at the same time" and plugin handoff step 5 differ from PROJECT.md ("one at a time", "handoff alone is lane A"). | Settled: PROJECT.md wins. |
| 4 | A host with no plugin (a claude.ai chat) has no file for "Handoff" and "Agents". | Open: report to the Maintainer. |

Review MINOR (not rule conflicts): rule tests 19 and 29 do not check that the agent reads PROJECT.md; some old text ("RESUMED line", the tier table "Hooks" column) is in neither file, and AGENTS.md "Start of session" covers the check-in.

rule-conflict-check: 49534e3ccb2c
