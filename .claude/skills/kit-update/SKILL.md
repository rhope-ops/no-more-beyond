---
name: kit-update
description: Use when the kit lock or kit package check fails, to change a file that .check.lock lists, or to bring one kit fix by hand.
---

# Locked files and the kit package

AGENTS.md "Kit origin" points here. This project left the kit (rhope-ops/archimedes_lever) on 2026-12-12 (docs/DECISIONS.md): it owns its whole AGENTS.md and takes no kit releases, so there is no kit sync. `.check.lock` still holds a SHA-256 of each file copied from kit 13.1.1 (and of the AGENTS.md text outside "Commands" and "Project rules") and the package commit; `scripts/check.sh` fails when one differs. The lock is now this project's change guard, not a kit link.

## Change a locked file

1. Only on the Maintainer's request (AGENTS.md "Maintainer changes"); a rule line also needs `.claude/skills/rule-change/SKILL.md`.
2. Make the change, then run `python3 scripts/check_lock.py --relock <file>` (for AGENTS.md: `--relock "AGENTS.md (kit sections)"`). Do not edit `.check.lock` by hand. Each check run lists the file as an override; a later change fails the lock again.
3. Record it in docs/DECISIONS.md and deliver it by its lane (AGENTS.md "Delivery"; an instruction or guard file is lane C): `.claude/skills/deliver/SKILL.md`.

## Bring one kit fix by hand

Only when the Maintainer asks: copy the kit file or text, adapt it to this project, relock it (above), and name the kit commit in the DECISIONS row. Never take a whole kit sync: the kit now holds rules for other repos.

## The kit package (what runs today)

- Since 2026-11-25 (docs/DECISIONS.md) the project does not track the kit scripts that no hook calls; the `archimedes-kit` package at the commit in `.check.lock` writes them (`scripts/kit_package.py`; `git status` does not show them: `.git/info/exclude`). Still tracked: `scripts/check.sh`, `scripts/session_checkin.sh`, `scripts/git-hooks/pre-push`, the hook scripts and the kit scripts they import.
- `scripts/check.sh --kit-install` installs the package at that commit and writes the scripts. The SessionStart hook in `.claude/settings.json` runs it when `archimedes-kit --verify` (or `python3 -m archimedes_kit.kit_package --verify`) fails; the `checks` workflow runs it before the checks. The full lane shows `PASS  kit package`.
- The pinned commit stays fixed: the project takes no new kit version. A fix to one of these scripts follows "Bring one kit fix by hand"; when it cannot come from the package, track the script again and relock it.
- Rollback of package mode: revert the commit that untracked the kit scripts (docs/DECISIONS.md, 2026-11-25), then relock the scripts it brings back. The `kit package` line then goes.
- A locked script with code-standard debt cannot be adopted (the ratchet has no adopt path for it): fix the script by hand as above; do not relock it to get past the check.
