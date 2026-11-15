# Decisions: repo guards

Newest first. Repo-wide guard and tooling decisions that are not gameplay (gameplay rules stay in `docs/design.md`). "By" = the owner for a decision. Rows marked "ported" were taken over by hand from rhope-ops/RADE at commit 52596ef (no kit sync), with `scripts/` read as `tools/`.

| Date | Decision | By | Replaces |
|---|---|---|---|
| 2026-11-15 | This repo runs the personal-data guard in the minimum tier (no `profile:` line). The `.pii-guard` file is not added yet: a dry run found 944 name findings in 129 files, so the guard stays off until they are cleaned (`docs/status/pii-guard.md`). The pre-push hook, `tools/check.py` and the PR check are connected and start when the file exists. A dry run of the DoD tier found 0 military hosts, 0 marks and 0 DoD IDs. Scope: this repo. | the owner | — |
| 2026-11-15 | Personal-data guard: the tier line fails closed. A tier line in `.pii-guard` in any form other than `profile: dod` (any letter case, any spacing around the colon), and a `.pii-guard` that is not UTF-8 text, fail the scan, so a wrong spelling or file encoding cannot lower the tier in silence. Which lines count as a tier line, and the limits: the header of `tools/pii_guard.py`. Scope: the guard, every project. Ported. | the owner | — |
| 2026-11-15 | Personal-data guard, two tiers in one scanner, set in `.pii-guard`: minimum (no line) and DoD (`profile: dod`: adds military and DoD cloud host names, controlled-information and classification marks, DoD ID numbers, and blocks files the guard cannot read unless a `skip:` line names them). Detail: the header of `tools/pii_guard.py`. Scope: the guard; other repos get it by a hand port (no kit sync). Ported. | the owner | — |
| 2026-11-15 | Personal-data guard, minimum tier: a push with no name denylist is blocked. The owner's projects do not use the line `denylist: warn`; the scanner keeps that option for the kit's starter projects, and the DoD tier ignores it. Scope: the guard, every project of the owner. Ported. | the owner | — |
| 2026-11-15 | Name denylist: one master file in the owner's Google Drive; the computer reads it through Drive for desktop, the cloud variable and the GitHub secret are pasted copies, and a fingerprint (`pii_guard.py --status`, the check's last line) shows a copy that differs. An agent never opens the master file. Scope: the guard, every project. Ported. | the owner | — |

## Name denylist

Where the list lives (never in the repo or a chat): a cloud session reads the environment variable `PII_GUARD_DENYLIST` (cloud environment settings; only a new session reads it); the PR check reads the repository secret `PII_GUARD_DENYLIST`; a computer reads `~/.config/pii-guard/denylist.txt` or the file named by `PII_GUARD_DENYLIST_FILE`. Names are comma or newline separated.

One master copy (the owner, 2026-11-15): the owner keeps the list in one file in their own Google Drive and edits only that file. A computer with Drive for desktop reads it directly (set `PII_GUARD_DENYLIST_FILE` to the synced path); the cloud variable and the GitHub secret are pasted copies of it. An agent never opens the master file. To find a copy that differs, compare the fingerprint: `python3 tools/pii_guard.py --status` in each place and the last line of the pull-request check print the same 8 characters when the lists are the same.
