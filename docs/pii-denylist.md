# Name denylist (personal-data guard)

Read on demand; decisions: `docs/DECISIONS.md` 2026-11-15. Scanner: `tools/pii_guard.py`.

Where the list lives (never in the repo or a chat): a cloud session reads the environment variable `PII_GUARD_DENYLIST` (cloud environment settings; only a new session reads it); the PR check reads the repository secret `PII_GUARD_DENYLIST`; a computer reads `~/.config/pii-guard/denylist.txt` or the file named by `PII_GUARD_DENYLIST_FILE`. Names are comma or newline separated.

One master copy (the owner, 2026-11-15): the owner keeps the list in one file in their own Google Drive and edits only that file. A computer with Drive for desktop reads it directly (set `PII_GUARD_DENYLIST_FILE` to the synced path); the cloud variable and the GitHub secret are pasted copies of it. An agent never opens the master file. To find a copy that differs, compare the fingerprint: `python3 tools/pii_guard.py --status` in each place and the last line of the pull-request check print the same 8 characters when the lists are the same.
