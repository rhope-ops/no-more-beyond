# Cloud environment "NMB" (renamed from "NMB validation", Tyler 2026-11-10)
- Done: repo docs renamed; `tools/cloud-setup.sh` no longer downloads Chromium (Playwright 1.63.0 uses preinstalled build 1243; setup 3.7 s, launch verified); SessionStart hook installed (`.claude/hooks/session-start.sh`, 0.6 s); smoke PASS on the default image.
- Half-done: the environment settings in claude.ai/code are not yet read (built-in browser was signed out). Tyler signs in, then a claude.ai session compares them with this repo.
- Next: set env "NMB" network = Trusted, paste current `tools/cloud-setup.sh` into Setup script (changing it rebuilds the cache).
- Blockers: Tyler sign-in in the Browser pane.
