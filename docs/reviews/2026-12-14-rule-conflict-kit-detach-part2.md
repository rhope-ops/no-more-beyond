# Rule conflict check: kit detach part 2, 2026-12-14

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: fresh `reviewer` subagent, model tier opus, 2 rounds, given only the changed lines, AGENTS.md, docs/DECISIONS.md, rule-tests.md and the standard brief.

## Changed line

AGENTS.md "Kit origin": "Steps: `.claude/skills/kit-update/SKILL.md`." becomes "relock it with `python3 scripts/check_lock.py --relock FILE` (never edit the lock by hand)." Also `.claude/skills/rule-change/SKILL.md` line 18 and rule test 25. Full old and new text: the PR body.

## Round 1: 1 MAJOR, 4 MINOR

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MAJOR | The Maintainer's 2026-12-14 approval names the skill delete and the check.yml edit, not the exact new rule text. | Closed: the Maintainer approved both exact texts on 2026-12-14 ("I approve both texts"); DECISIONS row updated. |
| 2 | MINOR | "the kit package: docs/DECISIONS.md, 2026-11-25" is ambiguous (5 rows that day) and points to an old commit. | Fixed: pointer removed. |
| 3 | MINOR | "relock" in both "Maintainer changes" and "Kit origin". | Not fixed (open since PR #126). |
| 4 | MINOR | The 2026-12-12 row says kit-update keeps steps; the hand-fix and code-standard steps lose their home. | Fixed: "Replaces" names that clause; the steps are dropped on purpose (reason in the row). |
| 5 | MINOR | rule-change line 18 said only "Hard rules" or "Defaults" need a relock; the lock also covers "Order of authority". | Fixed: "a change outside Commands and Project rules". |

## Round 2: 0 MAJOR, 4 MINOR (not fixed: stop after 2 fix rounds on MINOR items)

1. "Kit origin" gives `--relock FILE`, but the lock key for AGENTS.md is `AGENTS.md (kit sections)`; `--relock AGENTS.md` fails loudly. REC: add "(for AGENTS.md: "AGENTS.md (kit sections)")" in a later change.
2. rule-change line 18 is wider than the lock (the header above the first `##` is not locked); a needless relock is harmless.
3. Same overlap as round 1 item 3.
4. `scripts/check.sh` line 299 comment still names kit-update (a locked guard file; needs the Maintainer's request and a relock).

Result: 0 open MAJOR from the conflict check; the approval of the exact text is asked in the PR.

rule-conflict-check: e0e17150f9f0
