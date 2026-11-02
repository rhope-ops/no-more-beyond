# Archived music (GPT, Oct 31 - Nov 2 2026)

Removed from the game by Tyler on Nov 2 2026 and kept here for reference: Core Collapse, Kaleidoscope, Tidal Dominion, Indivisible (Siege Mind, Sovereign, Fracture/Unison), Jovian Mass, Great Red Silence, Celestial Ascendant, the audition files, the sound workshop, the music lab and GPT's builders/tests.

- The game never loads anything in this folder. `data/music/index.json` lists only Claude's tracks.
- Manifests in `data/` point at `../audio/<id>/` so they stay valid. `tests/music/runtime.test.mjs` still uses `data/core-collapse.published.json` as its engine fixture.
- The workshop, music lab and the builders here were not updated for the move and may not run without path changes.
