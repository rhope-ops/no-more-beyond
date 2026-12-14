# Rule conflict check: cleanup after the kit detach, 2026-12-14

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `reviewer` subagent, model tier opus, given only the changed lines, AGENTS.md, docs/DECISIONS.md and the standard brief.

## Changed lines

- "Lean instructions": "first lists its fleet debt." becomes "first lists its debt in this repo."
- "Caps and audit": "on AUDIT DUE (fleet) you ask;" becomes "on AUDIT DUE you ask;"
- Also `.claude/skills/project-log/PROJECT.md` Location: docs/LOG.md stays public.

## Findings

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MAJOR | AGENTS.md "Project log": "in docs/LOG.md, unless "Project rules" names another place (a public repo names a private place)". The repo is public and no "Project rules" line names a log place, so the default asks for a private place, against the new PROJECT.md line and the 2026-12-14 decision row. | Fixed: the AGENTS.md "Project log" default drops "(a public repo names a private place)"; the Maintainer approved the exact text (DECISIONS 2026-12-14). |
| 2 | MINOR | project-log SKILL.md line 8 says a public repo keeps the log private; PROJECT.md (which wins) says the opposite. | Closed by finding 1's fix. |

Checked and OK: "Lean instructions" matches rule-change SKILL.md; "Caps and audit" matches bloat_check (the fleet audit prints only in the kit repo); no rule points to the removed "Fleet format".

rule-conflict-check: 1299b23fccae (round 1)

## Round 2 (after the fix)

Changed lines: "Lean instructions", "Caps and audit" (as above) and "Project log": "(a public repo names a private place)." becomes "; entries hold no environment, host, credential or security detail." Also project-log SKILL.md intro. Reviewer: fresh subagent, model tier opus, same brief (coordinator session).

A first try added a "Project rules" line instead; its check found 3 MAJOR (conflict with the default, SKILL.md line 8, no approval), so it was dropped for this fix.

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MINOR | The log-content ban appears in AGENTS.md, SKILL.md and PROJECT.md. | Recorded (MINOR does not change rule text again). |
| 2 | MINOR | AGENTS.md and SKILL.md both say where the log lives; same answer today. | Recorded. |
| 3 | MINOR | PROJECT.md "content check on each push" repeats the hard rule. | Recorded. |

MAJOR 0, MINOR 3.

rule-conflict-check: 869d354b0e7f
