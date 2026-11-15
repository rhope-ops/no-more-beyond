# Personal-data guard (minimum tier, off until names are cleaned)

Done: `tools/pii_guard.py` ported from rhope-ops/RADE 52596ef; pre-push, `tools/check.py` and the PR check run it once `.pii-guard` exists (`docs/DECISIONS.md`, 2026-11-15).
Open: 944 name findings in 129 files (dry run 2026-11-15; denylist fingerprint 44d69f61; entry #1 most of them). The owner decides per file: reword, or a skip rule.
Next command: `python3 tools/pii_guard.py --all` (prints masked findings per file; the guard runs without `.pii-guard` in this mode).
Then: add `.pii-guard` (UTF-8, no `profile:` line, only entries the owner approves) and add the repo secret `PII_GUARD_DENYLIST` before the file merges, or every PR check fails.
AWAITING MERGE OK: claude/sleepy-knuth-aylb00 — PR #56: the GitHub check job does not start (no steps, log 404; probably the Actions minutes limit); local check.py, --test and the hook test pass. Merge on local proof, or hold until CI runs?
