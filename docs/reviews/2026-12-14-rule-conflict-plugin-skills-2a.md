# Rule conflict check: item 2a (plugin skills), 2026-12-14

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `reviewer` subagent, model tier opus, given only the changed lines, AGENTS.md, docs/DECISIONS.md and the standard brief.

## Changed lines

AGENTS.md "Handoff", "Caps and audit" and "Agents": the audit, delegate and handoff skills come from the plugin (`anthropic-skills:*`), with the repo PROJECT.md files. Exact texts approved by the Maintainer on 2026-12-14.

## Findings: 0 MAJOR, 3 MINOR

| # | Finding | Result |
|---|---|---|
| 1 | Output and comments point to the deleted `.claude/skills/audit/SKILL.md`; the plugin may lack "The archive step". | Fixed in tracked files (check.sh, session_checkin.sh, pre-push, deliver SKILL.md, code-standard.md). A compare showed the plugin lacks the archive step and some delegate and handoff steps: moved word for word into the PROJECT.md files. Left: `scripts/bloat_check.py` and `scripts/bloat_check_timing.py` messages still name the old path; they are written by the kit package (untracked), so they cannot change here. |
| 2 | "Skills" already says PROJECT.md wins; the three lines repeat "with PROJECT.md". | Not changed: the Maintainer approved the exact texts. |
| 3 | No order for a host without the plugin (for example a claude.ai chat): no repo file is left to read. | Open: report to the Maintainer. |

rule-conflict-check: d3b5ad4461d2
