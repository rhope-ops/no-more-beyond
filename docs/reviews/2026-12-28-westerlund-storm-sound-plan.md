# Plan: storm, the third sound of Westerlund (2026-12-28)

**Order (the Maintainer, 2026-12-28):** "I want guns to have the scream of a10 warthog and missiles to fire off in rapid sequence as they push tens of gees. beams should hiss like a plasma cutter or a waterjet slicing metal. explosions should pop louder and louder and rumble like a storm. bass and oomph should intimidate. it should sound and feel like rain pouring on a metal roof as rounds pierce metal hulls"
**Why today's sounds fail (measured on 11 of them: gun, missiles, beams, shield, hull, blasts):**
- They are one sound. The octave spectra of all eleven are alike to 0.975 on average (1 = the same): one recipe (edge, chest, falling tone, noisy throat), one set of dull filters (3.6 and 5.2 kHz) and `balance()`, which pushes each to the same shares. A beam is as dull as a cannon.
- Nothing is fast. A battery fires 3 blows in 1.3 s; an A-10 fires 65 to 70 in one second. `calm()` even rounds off small quick hits, and those are what rain is made of. sound-fight.js lets one sound stand for a whole salvo.
- All is pressed flat: 10 dB from the peak to the loud part. Weight is contrast.
**Designs:** 1. Tune the heavy set (cheap; the recipe is the fault). 2. New sources from the physics of each thing, made offline as files. 3. Recordings as layers: the best chance for guns, blasts and rain; he was asked on 2026-12-28, and only CC0 or public domain. **Choice: 2, built for 3:** each version is a sum of named stems; `--layer gun.A.weight=file.wav` puts a file in a place, so a recording can slip in the day he says yes. Nothing of the heavy set is used again (no balance, mic, calm, drive).

**A. Building blocks** (`tools/music/westerlund_storm.py`; numpy, scipy, ffmpeg)
- Shock: N-wave of a supersonic round, Friedlander blast whose length sets the weight (2 ms a gun, 25 ms a ship): deep without an 808 tone. Rockets: lopsided noise, then steepening (the crest runs faster), so it tears into shocks: the crackle. Motion is computed: at 30 g the pitch is at 0.70 after half a second.
- Burst: 66 a second, 2% jitter, 16 different rounds, each 10 dB down before the next; the scream is its own layer at 1 to 4 kHz, cut by the rounds, with the whine of the barrels; spin-up, then a rolling echo.
- Panels: 10 steel panels with some 300 bending modes each, ring 50 to 150 ms. Random arrivals from 5 to 200 and more a second, sizes from drop to fist; near punches, patter at 1 to 6 kHz, a wash behind. No loose bouncing parts.
- Beam: 8 bands from 1.5 to 14 kHz that flutter on their own, spit, a floor under 120 Hz, a gap between; a clear jump at the breakthrough.
- Thunder: 3,000 shock sources on a path that is crooked at several scales; claps and rumble come from the geometry, with slow swells.
- Bass on small speakers: overtones 2 to 6 for each deep stem, one by one. No compressor and no `tanh` on the sum.
**B. Eight moments. The versions differ in source and point of view, not in pitch**
| moment | A | B | C |
|---|---|---|---|
| Autocannon, 66 rounds a second | Beside the barrels: each blast hits your chest, the barrels scream | Down range: the sky rips, a breath later the growl | The hull howls: the burst drives the frame until it roars like a throat |
| Great railgun | Lightning: snap, sheet of sound, thunder along the barrel | Keel: load, slam, the ship rings and settles | Held breath: all sound is sucked out, then one shock |
| Missile ripple, 12 in 2 s | Hot: each lights beside you, crackles and tears away at 30 g | Cold: thump of gas, a hang, then the engines light one after the other | Howlers: torn screaming motors, each one like a siren of wind |
| Beam through a hull | Plasma cutter: strike, pressed hiss, spit, breakthrough | Waterjet: a wall of white pressure, the plate sings and gives | Lance: furnace floor, hiss on top, steel groans and parts |
| Shield until it fails | Lake of ice: hits run through it as cracks, then it breaks | Overloaded field: the hum climbs, arcs, bang, dead | Storm wall: each hit louder, it tears and the wind comes in |
| Rounds on your hull, inside | Tin roof: drops, shower, downpour | Armour: heavy hail on a tank, dust and boom | Pierced: punches through, air whistles out of each hole |
| A ship dies | Storm: 6 pops, each louder and sooner, a breath, the break, rolling thunder | Along the keel: blasts walk from left to right, then the reactor | Silence first, one blow, its pieces rain on your hull |
| 40 s fight | Film, outside | Through your own hull | the film without music |
**C. Music,** native tools only (westerlund_score.py, westerlund_voices.py), new melodies checked against all older ones. He called the music wrong for the theme: too many instruments, too busy, no dread. So: few and large sounds, most of the energy under 200 Hz and little at 1 to 5 kHz, where the guns speak.
- Battle, 168 bpm felt at 84, D minor with a flat second, 28 bars = 40.0 s: a machine pulse (4 bars), huge drums and a torn bass (8), four low horns with one theme of seven notes over it (8), nearly nothing (4), the end (4). Under each large blow it falls 4 to 9 dB, starting 100 ms before.
- Near flight, 52 bpm, 16 bars: one low drone that opens like light, a single cello line in wide steps, a far choir. No drums.
**D. Page** (previews/westerlund/ears/, published apart; no page of his changes): keyboard = board: 1 to 8 today, Q to I version A, A to K version B, Z to comma version C (by place of the key), space stops; buttons too. Versions of a moment have one loudness, today's too, so louder does not win. Volume, no level over -1 dB, pick, "none of these" and a note, saved on the page. Files at 256 kbps (the fight 224) go to the page only; the script makes them again.
**Numbers only throw out the bad:** likeness between moments under 0.8 (now 0.975) in spectrum and in envelope; 63 to 69 rounds a second; beams A and B with their peak over 3 kHz; single blows with 14 dB or more from peak to loudest 400 ms; pops of a death rise 10 dB in all; thunder with its peak under 120 Hz and over 4 s; a cut at 250 Hz takes 8 dB or less; no clipped sample. Today's sounds pass through the same measure. No number proves that a sound is good.
**What can go wrong:** I cannot hear it. Hiss can hurt: 2 to 5 kHz is watched. If he likes none, the next step is recordings, not a fourth synthesis. The game itself still plays one sound for a salvo: after his pick, sound-fight.js and sound-bus.js change too.
**Order of care:** autocannon, death and hull rain first and longest. **Test:** the measures on the finished MP3 files; a look at each spectrogram; a node test of the page's keys, picks and files; a fresh review of the code. No browser here: said in the report.
**Review of this plan (fresh, 2026-12-28):** 10 MAJOR, all worked in, except two: the round stays at eight moments and two pieces, because he asked for them.
