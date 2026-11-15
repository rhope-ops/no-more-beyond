# Personal-data guard (minimum tier, off until names are cleaned)

Done: `tools/pii_guard.py` ported from rhope-ops/RADE 52596ef; pre-push and `tools/check.py` run it once `.pii-guard` exists (`docs/DECISIONS.md`, 2026-11-15).
Open: 944 name findings in 129 files (dry run 2026-11-15; denylist fingerprint 44d69f61; entry #1 most of them). The owner decides per file: reword, or a skip rule.
Next command: `python3 tools/pii_guard.py --all` (prints masked findings per file; the guard runs without `.pii-guard` in this mode).
Then: add `.pii-guard` (UTF-8, no `profile:` line, only entries the owner approves) once the session's `PII_GUARD_DENYLIST` variable is set (`--status` shows it), or every push is blocked.
