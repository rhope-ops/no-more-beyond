---
name: review-merge
description: Review another agent's branch or PR (GPT's gpt/* branches, gpt/interim, a cc/* PR) and merge it into main when Tyler asks. Use for "review X", "merge X", or master-plan rows like T35.
---
# Review and merge

1. **Scope.** `git fetch origin`; list what the branch changes (`git diff --stat origin/main...origin/<branch>`) and read its brief or PR text. Flag any file outside the brief's allowed list or the author's lane (`AGENTS.md`).
2. **Update by merging, never rebasing.** In a scratch branch: `git checkout -B review/<branch> origin/<branch> && git merge origin/main`. Resolve conflicts keeping both sides' intent; when intents conflict, stop and list the choice for Tyler.
3. **Checks.** `python3 tools/check.py --base origin/main` (add `--refactor` if the branch claims no behavior change, `--perf` for per-frame code). Report each with before → after numbers; under 5% bench difference is noise.
4. **Design conformance.** For gameplay changes, compare against the design.md sections the brief names: [APPROVED] items implemented as written, nothing [OPEN] decided silently, `// PROVISIONAL Dnn` values listed in master-plan "Decisions for Tyler". No invented card numbers (Card Editor owns them).
5. **Report before merging** unless Tyler already said to merge: findings by severity, checks table, provisional decisions he must answer.
6. **Merge** (when asked): `git checkout main && git merge --no-ff review/<branch>`, confirm `git merge-base --is-ancestor origin/main HEAD`, push. Then set the master-plan row to `DONE <commit>`, replace AGENTS.md "Current task", and list branches safe to delete (Tyler deletes them).
