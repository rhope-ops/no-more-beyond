---
name: deploy
description: Publish a new game build to the game artifact. Use at the end of any session that merged game-file changes to main (CLAUDE.md "Finish every session"), or when Tyler asks.
---
# Deploy

Deploy only from `main`. Deploy at session end when files `index.html` loads changed on `main` since the live build and smoke passes (Tyler, Nov 8: the game artifact is where he playtests). Skip only when Tyler said hold; then name the held build in the status file.

1. Bump `GAME.version` once in `catalog.js` (commit it to main, or on a `cc/deploy-vNN` PR if you can't merge).
2. `python3 tools/node_field.py --check` and `python3 tools/smoke.py` pass.
3. Read the game artifact (https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx) first, then publish every file `index.html` loads (and nothing unreferenced) to the same URL. If the publish is refused because the artifact changed, merge onto the newer version. The publisher refuses `.opus` names: a newly published music manifest must point at `.ogg` copies of its Opus files (same bytes; see `the-long-fall.published.json`).
4. Load the published file set and confirm 0 console errors and 0 404s. Headless can't load the live claude.ai page from the cloud env; say that Tyler's first load is the live check.
5. Report: old → new artifact version, file count before → after, files added/removed, checks run. Tyler tags the release.
