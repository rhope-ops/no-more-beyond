# Rule conflict check: kit detach (decision A), 2026-12-12

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `reviewer` subagent, model tier opus, 2 rounds, given only the changed lines (`git diff origin/main -- AGENTS.md`), AGENTS.md, docs/DECISIONS.md (round 2 also `.claude/rule-tests.md`) and the standard brief.

## Changed lines

"Order of authority" items 2 and 4 (kit notes removed); "Maintainer changes" ("kit files" to "locked files"); "Skills" (PROJECT.md wins over the skill); "Kit files" replaced by "Kit origin". Full old and new text: the PR body.

## Round 1 (commit 770365c): 2 MAJOR, 5 MINOR

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MAJOR | Rule tests 25 and 33 still test "Kit files" (kit sync). | Fixed: rewritten for "Kit origin". |
| 2 | MAJOR | 6 PROJECT.md files cite "Kit files". | Fixed (round 2: point to "Skills"). |
| 3 | MINOR | kit-update said every locked-file change is lane C. | Fixed: "by its lane". |
| 4 | MINOR | PROJECT.md clause in both "Kit origin" and "Skills". | Fixed: only in "Skills". |
| 5 | MINOR | Decision row named only one changed line. | Fixed: row lists all. |
| 6 | MINOR | Row "CI fix for PR #92" says "bring the change to the kit later". | Open: Maintainer call (in the decision row). |
| 7 | MINOR | "fleet" audit and "kit release" wording remains. | Open: Maintainer call (in the decision row). |

## Round 2 (commit 0d4cccf): 0 MAJOR in AGENTS.md, 1 MAJOR in rule tests, 5 MINOR

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MAJOR | Test 25 expected "asks before it edits", against "Maintainer changes". | Fixed: asks only which change (the prompt names none). |
| 2 | MINOR | PROJECT.md pointers should name "Skills". | Fixed. |
| 3 | MINOR | rule-tests.md line 11 "a kit update replaces this file". | Fixed: clause removed. |
| 4, 5 | MINOR | Same as round 1 items 6 and 7. | Open: Maintainer call. |
| 6 | MINOR | "then relock it" in both "Kit origin" and "Maintainer changes". | Not fixed: stop after 2 fix rounds on MINOR items; recommend dropping it from "Kit origin". |

Pre-existing, outside this diff: verify/PROJECT.md line 3 names the old "No GitHub Actions" rule; test 34 tests "Fleet choices", which AGENTS.md does not have.

Result: 0 open MAJOR. AGENTS.md text unchanged after round 2.

rule-conflict-check: 9fa75c430b06
