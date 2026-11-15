---
name: deploy
description: Publish a new game build to the game artifact. Use when the Administrator says yes to a deploy (CLAUDE.md "Finish every session" step 4 asks him when game files changed on main), or when he asks.
---
# Deploy

Deploy only from `main`. When files `index.html` loads changed on `main` since the live build and smoke passes, ask the Administrator at session end: deploy vN now? (the Administrator, Nov 8: the game artifact is where he playtests.) No answer or hold: write `AWAITING DEPLOY OK: vN` in a `docs/status/` file; the next session asks again.

1. Bump `GAME.version` once in `catalog.js` (commit it to main, or on a `claude/deploy-vNN` PR if you can't merge).
2. `python3 tools/node_field.py --check` and `python3 tools/smoke.py` pass.
3. Read the game artifact (https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx) first, then publish every file `index.html` loads (and nothing unreferenced) to the same URL. If the publish is refused because the artifact changed, merge onto the newer version. The publisher refuses `.opus` names: a newly published music manifest must point at `.ogg` copies of its Opus files (same bytes; see `the-long-fall.published.json`).
4. Load the published file set and confirm 0 console errors and 0 404s. Headless can't load the live claude.ai page from the cloud env; say that the Administrator's first load is the live check.
5. Report: old → new artifact version, file count before → after, files added/removed, checks run. The Administrator tags the release.
