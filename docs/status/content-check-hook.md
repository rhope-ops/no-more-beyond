# Content check hook: relative paths, each file once

AWAITING MERGE OK: claude/quirky-dirac-vz54g9 — merge the fix of the content check hook (guard files, lane C).

- Fixed here: the hook matches `skip:` and `block:` lines by the path relative to the repo root, and counts each real file once.
- `.check`: the lines of PR 146 for the Westerlund audio and stills are now relative. A relative line also applies to the push scan, so they name only `*.mp3` and `*.jpg`: text files in these folders are still scanned.
- Open: the account-level hook (from the kit repo) still matches full paths, so it blocks a publish of these files with only the relative lines. The kit needs the same fix. Until then, a session that publishes them needs the full-path lines in its working copy.
