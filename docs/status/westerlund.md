# Westerlund visuals and audio

AWAITING MERGE OK: claude/loving-turing-ahimfn — pick the ships, music and sounds to keep on the Westerlund shipyard page.

- Goal: a new look and sound for the 2499 direction, as an experiment. The current game does not change. Decisions: `docs/specs/westerlund-decisions.md`.
- Slice 1 (built): `previews/westerlund/`, one page with 135 ships (5 factions × 9 designs × 3 classes), 24 music pieces and 84 combat sounds, next to AG's versions.
- Picks: the page saves them in its own database, collection `picks`; keys `ship-<faction>-<design>-<class>`, `music-<cue>-<direction>`, `sfx-<sound>-<world><version>`; round 2: `fleet2-<faction>-<language>-<ship1..4, craft1..3, station1..3, port1..3, mod or all>`.
- Page: https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo (private). It holds AG's ship meshes (`ag-ships.json`, not in git).
- Audio: on the page, not in git. `tools/music/westerlund_music.py` (needs numba) and `tools/music/westerlund_sfx.py` make it again in `previews/westerlund/audio/`; AG's 12 sounds are only on the page. The Maintainer approved the `.check` skip line for that folder on 2026-12-21.
- Upload: at most about 2.6 MB per publish call, because the hook counts each file three times.
- Two new factions (the Maintainer, 2026-12-21): the Jovian Systems Navy (JSN) and Perdition's Reach (the metahuman accelerationists). Who each faction is, Round 2 rules, roster and first proof: `docs/specs/westerlund-decisions.md`, "Round 2".
- Known limits of the page: a note typed while the database does not answer replaces a stored note; no frame rate is measured at 4K on a graphics card; the in-app view is slower than a browser.
- Round 2: all 7 factions, 140 models (ships in 3 sizes, a Sovereign, a crew shuttle, a mining ship, a tug with a net or hooks and 3 stations, in 2 languages each: `fleet-<f>.js`, weapons `arms.js` and `arms-<f>.js`) and a module guide, except for the Xenoforms (no port and no guide: nobody can tell what a part is). Damage rules `sim.js` (tests `sim.test.mjs`), drawing of a broken hull `skin.js`; `connect.mjs` finds loose parts (by hand: it needs the npm package three). The living port: numbers `port-data.js`, rules `port.js` (tests `port.test.mjs`, `port-traffic.test.mjs`), berths and hatches found on each hull `port-site.js`, drawing `port-view.js`, panel `port-page.js`.
- Destruction: the hull mesh never changes in a fight; a table on the graphics card moves each piece. So the number of draw calls stays near that of the whole ship.
- Cargo: each column of a deck has one worker and one hatch under it; a load starts only when its way is free; the page draws between two steps of the rules.
- Not built yet: a scene that shows the mining itself (laser, chunk, net or hooks, tow, work in the bay). The ships for it exist.
- Next: the Maintainer looks at the 4 new factions; then slice 2 (combat elements), slice 3 (world; its core is "The living war" in the decisions file), slice 4 (interface). Manual combat rules and the economy each need their own interview.
