# Name denylist (personal-data guard)

Read on demand; decisions: `docs/DECISIONS.md` 2026-11-15. Scanner: the kit content check (`scripts/check.sh --content`, `scripts/check_content.py`; settings in `.check`), which replaced the old project scanner in tools/ (removed 2026-11-19). Fingerprint: `scripts/check.sh --status`.

Where the list lives (never in the repo or a chat): a cloud session reads the environment variable `PII_GUARD_DENYLIST` (cloud environment settings; only a new session reads it); a computer reads `~/.config/pii-guard/denylist.txt` or the file named by `PII_GUARD_DENYLIST_FILE`. Names are comma or newline separated.

One master copy (the Administrator, 2026-11-15): the Administrator keeps the list in one file in their own Google Drive and edits only that file. A computer with Drive for desktop reads it directly (set `PII_GUARD_DENYLIST_FILE` to the synced path); the cloud variable is a pasted copy of it. An agent never opens the master file. To find a copy that differs, compare the fingerprint: `scripts/check.sh --status` in each place prints the same 8 characters when the lists are the same.
