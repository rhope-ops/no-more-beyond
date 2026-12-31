---
name: deploy
description: Publish a page or a new build of the live game. Use when the Administrator says yes to a deploy, or a page's source changed.
---
# Publish

## Pages
- A page is an artifact with many files. Collect the entry with all that it loads, compare with the files that are there, send only what changed, with the live version as the base. Read the artifact first; never overwrite a newer version.
- Pages stay private. A page that is public changes only after his yes.
- He may be playing: replace a page only for a reason, and say so.
- Tools and their pages: Omniversal Tuner with the Card Editor (`tools/build_tuner.py`, https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn), Music Studio (`tools/music/build_desk.py`, https://claude.ai/artifact/EaZyg5t7sNsiAr4jSeeWBV), Node Previewer (`tools/node_field.py`, https://claude.ai/artifact/NGzBxqkgAiwQsjdjpx1Cqn).

## The live game: only after the Administrator's yes, and only from `main`
1. Raise `GAME.version` once in `catalog.js`.
2. `python3 tools/node_field.py --check` and `python3 tools/smoke.py` pass.
3. Read the game's page (https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx), then publish every file that `index.html` loads, and nothing else, to the same address. The publisher refuses `.opus` names: a new music list points at `.ogg` copies (see `the-long-fall.published.json`).
4. Load the published files: no error, no missing file. His first load is the live check.
5. Say: old and new version, number of files before and after, what was checked. He makes the tag.
