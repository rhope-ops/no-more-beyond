# Rule conflict check: 2026-12-11 (GitHub Actions project rule)

Changed lines (AGENTS.md "Project rules"; a project rule only, so the short record of `.claude/skills/rule-change/SKILL.md` "Conflict check" step 4 applies):

- Removed: "No GitHub Actions (the Maintainer, 2026-11-15): the repo is private, so the local check run and the fresh review are the proof for a merge; no workflow runs on pull requests or pushes."
- Added: "GitHub Actions (the Maintainer, 2026-12-11; the repo is public): the checks and browser workflows run on pull requests only, never on push, and their green plus the fresh review is the proof for a merge."

Steps, step 1 (search of AGENTS.md and docs/DECISIONS.md for the same topic):

- AGENTS.md "Checks" (default): green for a merge means `scripts/check.sh` passed one time on the head commit and, in a public repo, the pull-request Action finished green. Same order as the new line; no conflict.
- AGENTS.md "Fresh review" (default): the fresh review is required for lanes B and C. Same order; no conflict.
- `.github/workflows/check.yml` runs on `pull_request` and `workflow_dispatch` only; the new `browser.yml` does the same. No workflow runs on push.
- docs/DECISIONS.md: the 2026-12-11 row records the approval; no other row covers Actions.

Result: 0 conflicts, 0 overlaps. Approval: the Maintainer, 2026-12-11 (text given in the task message).

rule-conflict-check: 984e7ef96cc8
