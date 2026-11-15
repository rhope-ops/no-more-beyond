# CC brief: deploy v53 for the Administrator's playtest

The Administrator asked for this deploy (2026-11-03). Run `docs/tasks/archive/cc-env-check.md` first in the same session; deploy only if
smoke and equivalence pass there.

State: `main` already has `GAME.version` 53 and `?v=53` cache tags on every file changed since the v52 deploy
(`99b938b`). No code changes in this job. Branch `cc/deploy-v53` only for the report.

What v53 contains (for the report the Administrator reads): PR #13 Block 0 cleanup; card labels PWR/GEN/AUX + Acquisition;
terrain flicker fix; Hierarch/NVN overlay stamps; Chrono vignette cache; bench mixed-4000 (Shift+5) + warm-up wait;
start-screen music, smoother hover sound, SFX -9 dB trim; menu pass (`menus.css`).

Steps:
1. `git pull`; confirm `catalog.js` says `version: 53` and `python3 tools/smoke.py` passes on main.
2. Read the game artifact first: https://claude.ai/code/artifact/23f5cc76-cd92-43e8-a339-91222c28e8ef (current
   version was 1793725580-6424, 294 files). Publish to that same URL: the page is `index.html`; include every file
   `index.html` loads (scripts, stylesheets, fonts, art, audio, data/music manifests and audio they reference,
   audio/sfx incl. `samples.json`). Derive the list from the files, not from memory. Remove published files the
   game no longer loads only if you can prove nothing references them; otherwise keep them and list them.
3. If the publish is refused because the artifact changed, merge onto the newer version and publish again. Never force.
4. Load the published page: zero console errors, zero 404s, start screen renders, a run starts, the menu music index
   loads. Use `tools/screens.py` locally first for the menus; then check the live page.
5. Report in PR `CC: deploy v53` (`docs/audit/deploy-v53.md`): artifact version id before/after, file count
   before/after, files added/removed, checks, anything skipped. Update AGENTS.md "Current task" in that PR.
Then tell the Administrator: playtest, Shift+B (5 scenarios now), Shift+P during any lag.
