# Rule conflict check: "Kit origin" after the kit removal, 2026-12-28

Short record (`.claude/skills/rule-change/SKILL.md` "Conflict check", step 4): only one default changed, no hard rule. The author did step 1 of "Steps" (search for the same topic); no fresh-context conflict check was run.

## Changed line

AGENTS.md "Kit origin". Old: "it owns its whole AGENTS.md and takes no kit releases. `.check.lock` still pins each file copied from kit 13.1.1 and the package commit that `scripts/check.sh --kit-install` installs". New: "it owns its whole AGENTS.md, takes no kit releases and installs nothing from the kit. All check scripts are in this repo. `.check.lock` pins each file copied from kit 13.1.1". The rest of the line is the same. Approval: docs/DECISIONS.md, 2026-12-27.

## Result of the search (AGENTS.md, its header values, docs/DECISIONS.md)

- No conflict. The hard rule "Guards and checks" names the kit lock `.check.lock`, which stays.
- Overlap, known since 2026-12-12 and not changed here: "Maintainer changes" and "Kit origin" both say to relock a locked file.
- Rule tests 25 and 33 (`.claude/rule-tests.md`) test the lock and the relock, not the install: no change.

rule-conflict-check: 4c17dedd9bbd
