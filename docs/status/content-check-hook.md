# Content check hook: relative paths, each file once

AWAITING MERGE OK: claude/quirky-dirac-vz54g9 — merge the fix of the content check hook (guard files, lane C).

- Fixed here: the hook matches `skip:` and `block:` lines by the path relative to the repo root, and counts each real file once.
- `.check`: the relative line for `previews/westerlund/audio/**` is here; the full-path line is only on `claude/loving-turing-ahimfn` (PR 146), which drops it when it takes this change.
- Open: the account-level hook (from the kit repo) still matches full paths, so it still blocks the audio files with only the relative line. The kit needs the same fix. Until then, a session that publishes that audio needs the full-path line in its working copy.
