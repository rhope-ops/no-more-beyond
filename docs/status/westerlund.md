# Westerlund visuals and audio

AWAITING MERGE OK: claude/loving-turing-ahimfn — pick the ships, music and sounds to keep on the Westerlund shipyard page.

- Goal: a new look and sound for the 2499 direction, as an experiment. The live game does not change. Decisions: `docs/specs/westerlund-decisions.md`.
- Slice 1 (built): `previews/westerlund/`, one page with 135 ships (5 factions × 9 designs × 3 classes), 24 music pieces and 84 combat sounds, next to AG's versions. test: none (a preview page, no game feature)
- Picks: the page saves them in its own database, collection `picks`; keys `ship-<faction>-<design>-<class>`, `music-<cue>-<direction>`, `sfx-<sound>-<world><version>`.
- Not in git: the audio files and AG's ship meshes. The published page holds them. `tools/music/westerlund_music.py` and `tools/music/westerlund_sfx.py` make the audio again.
- Not checked: nobody has listened to the audio, and the frame rate is not measured on a graphics card.
- Next: read the picks, then slice 2 (combat elements), slice 3 (world), slice 4 (interface). Manual combat rules and the economy each need their own interview.
