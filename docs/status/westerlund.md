# Westerlund visuals and audio

AWAITING MERGE OK: claude/loving-turing-ahimfn — pick the ships, music and sounds to keep on the Westerlund shipyard page.

- Goal: a new look and sound for the 2499 direction, as an experiment. The current game does not change. Decisions: `docs/specs/westerlund-decisions.md`.
- Slice 1 (built): `previews/westerlund/`, one page with 135 ships (5 factions × 9 designs × 3 classes), 24 music pieces and 84 combat sounds, next to AG's versions.
- Picks: the page saves them in its own database, collection `picks`; keys `ship-<faction>-<design>-<class>`, `music-<cue>-<direction>`, `sfx-<sound>-<world><version>`.
- Page: https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo (private). It holds AG's ship meshes (`ag-ships.json`, not in git).
- Audio: on the page, not in git. `tools/music/westerlund_music.py` (needs numba) and `tools/music/westerlund_sfx.py` make it again in `previews/westerlund/audio/`; AG's 12 sounds are only on the page. The Maintainer approved the `.check` skip line for that folder on 2026-12-21.
- Upload: at most about 2.6 MB per publish call, because the hook counts each file three times.
- Not checked: nobody has listened to the audio, and the frame rate is not measured on a graphics card.
- Next: read the picks, then slice 2 (combat elements), slice 3 (world), slice 4 (interface). Manual combat rules and the economy each need their own interview.
