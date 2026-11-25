# Rule conflict check: role word "the Maintainer" (2026-11-25)

Date: 2026-11-25 (America/Chicago). Changed lines: the 7 "Project rules" lines of AGENTS.md (`python3 scripts/bloat_check.py --rules`); the only change is "the Administrator" → "the Maintainer" (10 times). Approval: docs/DECISIONS.md row 2026-11-25 "Role word".

Reviewer: fresh context, the `reviewer` subagent on the opus tier. Inputs: the changed lines, the whole AGENTS.md, docs/DECISIONS.md and the skill brief. Not given the author's view.

| # | Severity | Texts | Case | Fix |
|---|---|---|---|---|
| 1 | MAJOR (not verified) | Decision row "Role word" (approval "Approve all 3", a dialog answer through the fleet coordinator brief) vs hard rule "Rule text" (approval of the exact text; a short answer is not approval) | The 7 lines need approval of their exact text; a short answer counts only if the dialog showed the text | Confirm that the dialog showed the full new text; if not, ask the Maintainer again with the text in full. The pull request is lane C and is not merged without the Maintainer. |
| 2 | MINOR | "Sessions" (each session merges its own work) vs "The Maintainer's approval" and "Delivery" lane C | A session's own rule-text change | The hard rule wins; a later change can add "by its lane" to Sessions |
| 3 | MINOR (not verified) | "No GitHub Actions" (no workflow on pull requests or pushes) vs 2026-11-19 D2 (`check.yml` stays; it skips pull requests) | A push | Check the triggers of `check.yml` |
| 4 | MINOR (overlap) | "Sessions" (republish, deploy waits) vs "Delivery" and hard rule (live effect) | Same order in two places | Keep only the added cases in Sessions |
| 5 | MINOR (overlap) | "Writing" vs "Order of authority" item 3 and "Reporting" | Same order in two places | Keep only the STE and technical-names part |
| 6 | MINOR | "Writing" (repo docs and in-game text keep their own rules) vs hard rule "Instructions people follow" | Step text in a README or in the game | Add "(instructions people follow stay STE)" |
| 7 | MINOR | "Agents" (`nmb-reviewer`, `nmb-scout`) vs "Fresh review" (`reviewer`) and "Delegation" (`scout`) | Which agent to start | delegate/PROJECT.md states the replacement |

Findings 2–7 are in the old text and do not come from the role-word change; they are recorded and do not change rule text in this pull request.

rule-conflict-check: b1db15dd3cb8
