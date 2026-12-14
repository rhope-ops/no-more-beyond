# Rule conflict check: cleanup after the kit detach, 2026-12-14

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `reviewer` subagent, model tier opus, given only the changed lines, AGENTS.md, docs/DECISIONS.md and the standard brief.

## Changed lines

- "Lean instructions": "first lists its fleet debt." becomes "first lists its debt in this repo."
- "Caps and audit": "on AUDIT DUE (fleet) you ask;" becomes "on AUDIT DUE you ask;"
- Also `.claude/skills/project-log/PROJECT.md` Location: docs/LOG.md stays public.

## Findings

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MAJOR | AGENTS.md "Project log": "in docs/LOG.md, unless "Project rules" names another place (a public repo names a private place)". The repo is public and no "Project rules" line names a log place, so the default asks for a private place, against the new PROJECT.md line and the 2026-12-14 decision row. | Open: needs a "Project rules" line; exact text goes to the Maintainer before the merge. |
| 2 | MINOR | project-log SKILL.md line 8 says a public repo keeps the log private; PROJECT.md (which wins) says the opposite. | Closed by finding 1's fix. |

Checked and OK: "Lean instructions" matches rule-change SKILL.md; "Caps and audit" matches bloat_check (the fleet audit prints only in the kit repo); no rule points to the removed "Fleet format".

rule-conflict-check: 1299b23fccae
