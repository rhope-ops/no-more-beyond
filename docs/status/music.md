# Music (claude.ai lane)
- Round 3 drafts on the Music Studio (formerly Music Desk), none in a rotation: Roche Limit r3, Penumbra r3, Quasar r3, Core Collapse r3, Kaleidoscope r4, Tidal Lock r3, Null Grid r3, Magnetar/Parallax/Barycenter r2, Syzygy/Ergosphere r1.
- The Long Fall is the start-screen and run-end theme (v63). SFX stay in `audio/sfx/`, tuned in the Omniversal Tuner.
- Guides: `docs/music/claude-tracks.md` (Why Syzygy works, Why Perihelion works, What Tyler muted).
- Pro sound (option B): `perihelion.claude-pro1` draft on the Studio (Surge XT + CC0 drums + zita reverb; `tools/music/claude_pro.py`, setup `tools/music/setup_pro.sh`). Hook/answer/arp/pad/kick have one take per candidate sound.
- Tyler on Perihelion PRO1: "pixel game vibe, not necessarily better" (Surge patches). The Long Fall PRO1 (recorded piano and strings, `claude_pro.py the-long-fall`) is on the Studio.
- Nov 9: three new pro-sound run-track drafts, `claude-pro1`: Corona (choir, 168 BPM, B minor), Ecliptic (175, G-sharp minor), Zenith (160, E-flat minor). Hook and Pad hold 2-3 candidate sounds as takes (RMS-matched). Notes: `docs/music/claude-tracks.md` "Nov 9". Loop-seam fix in `claude_pro.loopbus` and `claude_tracks.finish` (later renders of every track).
- Waiting on Tyler: Corona/Ecliptic/Zenith hook and pad picks on the Studio; Studio notes; The Long Fall PRO1 picks (Piano orig/grand/felt, Bed orig/strings/strings-high). Next: rebuild each PRO1 draft with Tyler's picks plus the musical takes (vary, soar, rise, three); the rebuild also removes the seam step in Perihelion and Long Fall PRO1.
- Music Studio artifact republished Nov 9 (version 43): Corona, Ecliptic, Zenith on it; Perihelion PRO1 off it (256 MiB limit).
