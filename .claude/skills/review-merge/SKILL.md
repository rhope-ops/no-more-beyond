---
name: review-merge
description: Review another agent's branch or PR (a worker's branch, an older cc/*, gpt/* or claude/* branch) and merge it into main when the review passes. Use for "review X", "merge X", or master-plan rows like T35.
---
# Review and merge

1. **Scope.** `git fetch origin`; list what the branch changes (`git diff --stat origin/main...origin/<branch>`) and read its brief or PR text. Flag any file outside the brief's allowed list or the author's lane (`.claude/skills/delegate/PROJECT.md`).
2. **Update by merging, never rebasing.** In a scratch branch: `git checkout -B review/<branch> origin/<branch> && git merge origin/main`. Resolve conflicts keeping both sides' intent; when intents conflict, stop and list the choice for the Administrator.
2b. **Fresh review.** Start the `nmb-reviewer` subagent (model per `.claude/skills/delegate/PROJECT.md` routing table) with only the diff and the brief (not your view of it): ask for correctness bugs, files outside the brief, and design.md conflicts, by severity. Verify each finding before you report it.
3. **Checks.** `python3 tools/check.py --base origin/main` (add `--refactor` if the branch claims no behavior change, `--perf` for per-frame code). Report each with before → after numbers; under 5% bench difference is noise.
4. **Design conformance.** For gameplay changes, compare against the design.md sections the brief names: [APPROVED] items implemented as written, nothing [OPEN] decided silently, `// PROVISIONAL Dnn` values listed in master-plan "Decisions for the Administrator". No invented card numbers (Card Editor owns them).
5. **Ask or hold** exactly per `.claude/skills/deliver/PROJECT.md` "Finish every session" step 4: merge without asking for code, tools, tests and docs; ask the Administrator first for a deploy, a visual/art/audio change or a design.md [OPEN]/[APPROVED] wording change; hold when he said hold, for alternatives he must pick from, for failing checks, or when he did not answer (`AWAITING MERGE OK` line in `docs/status/`). Either way report findings by severity, the checks table and provisional decisions he must answer.
6. **Merge** (review passed): push `review/<branch>`, open a pull request into `main` and merge it with a merge commit (AGENTS.md "Delivery"; `.claude/skills/deliver/PROJECT.md` "Git safety"). Then set the master-plan row to `DONE <commit>`, update or delete the `docs/status/` file, republish any artifact whose source changed, and list branches safe to delete (`python3 tools/branches.py`; the Administrator deletes them).
