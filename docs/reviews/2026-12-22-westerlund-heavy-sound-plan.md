# Plan: heavy sound for Westerlund (2026-12-22, Central)

**Order (the Maintainer):** "guns should scream and roar with thudding presence. all effects should convey immense weight and power." Example: the game Bodycam.
**Problem, measured on the present files:** railgun, spine gun, particle beam, missile and flak reach their loudest point 60 to 112 ms after the shot (they swell, they do not hit); the laser has 31% of its energy above 4 kHz (tinny); one file for each shot; the page puts all voices into one compressor (-12 dB, 8:1) that presses each attack down; 12 voices, no far versions, no ducking.

**Designs**
1. New baked files with separate layers, plus a small mix bus in the page. One shot = one voice.
2. Layers as separate files, put together in the page: more variation, but 5 voices for each shot and 5 times the nodes.
3. Synthesis live in an AudioWorklet: no files, but too much work for each frame and hard to test.
**Choice: 1.** It gives the layers of 2 at one fifth of the cost. Variation comes from 4 variants and small random pitch and level.

**A. Sources:** `tools/music/westerlund_heavy.py` (numpy, scipy; own code, nothing from the old game).
- Layers start on the same sample: attack (1 to 5 ms, broadband, clipped), body (80 to 400 Hz, saturated), sub drop (70 to 25 Hz), scream (noise and a rough source through moving formants, 0.6 to 4 kHz), machine (one heavy recoil and breech, no small loose parts), tail (4 to 8 early echoes, then a long dark tail).
- Microphone model on the sum: hard overload in the first 5 ms, then the gain falls and comes back in 60 to 250 ms. Files stay at -14 to -11 LUFS; density comes from the bus.
- 12 sounds: railgun, spine gun, siege beam, laser, missile launch, flak, point defence, shield hit, hull hit, ship explosion, reactor blast, charge, and missile impact (the most used blast). Each: 4 near (film), 2 inside the hull, 1 far (mono, dull, long). Beams and flak also get a hold for loops. New names, so an old pick stays valid.
**B. Mix:** new module `previews/westerlund/sound-bus.js`.
- Voice (lowpass by distance, level, duck) -> saturation -> compressor, 10 ms attack -> gain that cancels Chrome's makeup -> limiter -> soft clip. Delay under 20 ms. A new heavy hit pushes older, less important voices down 4 to 9 dB for 80 to 300 ms, on the audio clock only (a pause stops it too). Beds go down 2 dB and are never dropped.
- Distance: an optional fourth value of a cue, else from the level. Middle = near file + lowpass; far = far file, started later.
- 24 voices; the weakest goes first; 4 new ones at most in one frame. The variant is chosen in play() by family; shortest pause and "not twice in a row" also go by family. Loops keep their pitch.
- A fight loads and pins its whole set first, with a memory limit in place of a file count.
- `show-sound.js` is a page file: I test the change on a copy and send the exact lines to the coordinator.
**C. Rest:** the same kit; each faction has its own source, body pitch and tail, and FightEar gets the fleet. Then engines, docking, interface: weight, not loudness.

**Targets, near film version, against the old file**
| measure | guns and blasts | others |
|---|---|---|
| attack to the loudest 2 ms | 15 ms or less | 25 ms or less (beams, charge: free) |
| loudest 2 ms over the level at 50 to 100 ms | 6 dB or more | hits: 6 dB or more |
| loudest 400 ms, file | -14 to -11 LUFS | -16 to -11 |
| energy 25 to 120 Hz | 35 to 65% | 20% or more |
| energy above 4 kHz | 1 to 8% | 10% or less |
| buzz / loose hits / clipped at the output | 0.12 / 8 or less / 0 | same |
Through the bus: ten sounds in 1 s (each new hit against the older voices, better than the old mix); 60 ships firing: 24 voices or fewer, 0 clipped, the near shot clear; script under 0.5 ms for each frame.
**What can go wrong:** numbers pass and it still sounds bad (I cannot listen: the owner judges the 12 first); too much sub is silent on laptop speakers (the body must carry it: check the level above 150 Hz); saturation makes buzz (check); size (12 sounds: about 5 MB more); pushing down beds sounds like pumping (small depth for beds).
**Limit of synthesis:** if the 12 do not convince the owner, propose CC0 recordings (source, licence) as layers. No download before a yes.
**Test:** the table, an offline render of the real bus in Chromium, the page films with 0 errors, `scripts/check.sh`, a fresh review.

## Results, first part (2026-12-22): 13 sounds and the mix

Nobody has listened yet; these are measurements of the 99 files.
- Good: buzz 0.12 or less in all; 8 or fewer loose hits in all but the two flak loops (11 and 17: their own 12 shots); decoded peak under -1 dBFS. Railgun and laser reach their loudest point about 6 ms after the start (old railgun: 100 ms).
- Missed: the 15 ms target in some versions of flak, hull hit, impact, launch, shield (19 to 77 ms) and in two of the spine gun (181 and 263 ms), where the deep part or the second blow is a little louder than the first edge; explosion and reactor have several blows on purpose. 12 of the 52 near film files have 5.1 to 5.9 dB in place of 6 for "hit".
- The far versions have most of their energy under 120 Hz: a small speaker plays them only faintly.
- A fresh review found 2 major and 6 minor points in the player and the bus (a first blow that could repeat, late sounds up to 1.2 s late, a flak loop off its beat). All are corrected; the player was tested with files that arrive late.

| through the mix | peak of the first 40 ms, dB: new / old | loudest 400 ms: new / old |
|---|---|---|
| railgun | -5.9 / -11.2 | -13.3 / -13.4 |
| missile impact | -7.1 / -12.6 | -12.8 / -12.9 |
| laser | -6.8 / -19.7 | -13.8 / -17.0 |
| spine gun | -7.9 / -10.7 | -13.2 / -11.7 |

- Ten sounds in one second: each new hit rises 5.2 dB over the 30 ms before it (old mix 4.8), at 1.2 dB more loudness. A small gain only.
- Sixty ships, 184 shots in 6 s: 165 played, 24 voices at most, 0 clipped samples, the near railgun rises 4.6 to 8.0 dB. Audio thread 2.7% of real time.
- Script: 0.2 ms for 4 new voices with 24 running; in the running fight 0.02 ms for each picture (99%: 0.3 ms; one moment of 7.6 ms at the start, when the loop of the old console bed is built). 0 files decoded after the start of a fight.

| file | s | peak | loud | hit dB | attack ms | 25-120/-600/-4k/over % | small | buzz | grains |
|---|---|---|---|---|---|---|---|---|---|
| heavy-charge-far.B.1.mp3 | 3.4 | -14.4 | -20.5 | 9.1 | 91.0 | 97/3/0/0 | -35.7 | 0.0 | 0 |
| heavy-charge.B.1.mp3 | 2.2 | -10.1 | -16.4 | 5.4 | 400.6 | 72/18/9/0 | -19.4 | 0.0 | 0 |
| heavy-death-far.B.1.mp3 | 5.4 | -12.4 | -20.5 | 8.4 | 10.0 | 91/8/0/0 | -31.7 | 0.0 | 0 |
| heavy-death.B.1.mp3 | 4.5 | -2.7 | -11.4 | 8.9 | 85.6 | 54/25/18/1 | -13.4 | 0.0 | 5 |
| heavy-flak-far.B.1.mp3 | 3.6 | -9.8 | -20.5 | 8.1 | 15.9 | 91/8/0/0 | -31.0 | 0.0 | 0 |
| heavy-flak-hold.B.1.mp3 | 5.6 | -2.9 | -14.9 | 10.2 | 5.5 | 43/40/17/1 | -16.4 | 0.0 | 17 |
| heavy-flak.B.1.mp3 | 1.9 | -2.5 | -13.0 | 6.9 | 5.1 | 53/33/12/2 | -14.7 | 0.0 | 3 |
| heavy-hull-far.B.1.mp3 | 3.1 | -11.5 | -20.4 | 8.2 | 5.2 | 90/10/0/0 | -31.1 | 0.0 | 0 |
| heavy-hull.B.1.mp3 | 1.6 | -2.5 | -12.5 | 8.0 | 35.7 | 51/35/13/1 | -14.6 | 0.0 | 0 |
| heavy-impact-far.B.1.mp3 | 3.7 | -10.6 | -20.5 | 14.3 | 7.9 | 92/8/0/0 | -33.1 | 0.0 | 0 |
| heavy-impact.B.1.mp3 | 2.5 | -1.3 | -11.9 | 5.1 | 4.7 | 54/29/14/2 | -13.9 | 0.0 | 2 |
| heavy-laser-far.B.1.mp3 | 3.5 | -12.6 | -20.5 | 7.5 | 12.3 | 94/6/0/0 | -33.1 | 0.0 | 0 |
| heavy-laser-hold.B.1.mp3 | 4.5 | -7.3 | -15.4 | 5.7 | 3847.0 | 50/22/26/1 | -16.6 | 0.04 | 0 |
| heavy-laser.B.1.mp3 | 1.9 | -2.5 | -13.5 | 7.7 | 4.6 | 47/33/19/1 | -15.1 | 0.0 | 1 |
| heavy-launch-far.B.1.mp3 | 3.5 | -10.2 | -20.5 | 8.9 | 14.5 | 92/8/0/0 | -32.5 | 0.0 | 0 |
| heavy-launch.B.1.mp3 | 2.7 | -2.7 | -12.9 | 8.0 | 3.2 | 45/34/20/1 | -14.7 | 0.0 | 5 |
| heavy-pd-far.B.1.mp3 | 2.6 | -10.5 | -20.4 | 10.5 | 5.2 | 96/4/0/0 | -32.9 | 0.0 | 0 |
| heavy-pd-hold.B.1.mp3 | 5.6 | -2.5 | -16.0 | 9.3 | 4.6 | 53/31/14/1 | -18.0 | 0.0 | 7 |
| heavy-pd.B.1.mp3 | 1.0 | -2.6 | -14.0 | 8.6 | 9.9 | 53/31/14/1 | -15.9 | 0.0 | 1 |
| heavy-rail-far.B.1.mp3 | 3.3 | -10.2 | -20.5 | 7.6 | 47.3 | 93/7/0/0 | -31.8 | 0.0 | 0 |
| heavy-rail.B.1.mp3 | 1.6 | -2.5 | -12.9 | 7.3 | 5.7 | 50/34/15/1 | -14.7 | 0.0 | 1 |
| heavy-reactor-far.B.1.mp3 | 6.3 | -12.1 | -20.5 | 7.1 | 38.5 | 93/6/0/0 | -33.1 | 0.0 | 0 |
| heavy-reactor.B.1.mp3 | 6.1 | -3.3 | -11.4 | 7.0 | 60.0 | 60/18/19/1 | -13.0 | 0.0 | 2 |
| heavy-shield-far.B.1.mp3 | 3.4 | -10.0 | -20.5 | 10.9 | 10.9 | 90/10/0/0 | -30.1 | 0.0 | 0 |
| heavy-shield.B.1.mp3 | 2.1 | -2.6 | -12.9 | 6.5 | 22.1 | 53/32/13/1 | -15.0 | 0.0 | 0 |
| heavy-siege-far.B.1.mp3 | 5.3 | -11.6 | -20.5 | 7.6 | 10.9 | 91/9/0/0 | -32.1 | 0.0 | 0 |
| heavy-siege-hold.B.1.mp3 | 4.7 | -5.3 | -14.3 | 5.6 | 24.4 | 38/26/35/1 | -15.2 | 0.04 | 0 |
| heavy-siege.B.1.mp3 | 4.5 | -1.3 | -12.9 | 5.7 | 24.4 | 51/29/19/1 | -15.0 | 0.0 | 6 |
| heavy-spine-far.B.1.mp3 | 4.0 | -10.4 | -20.5 | 9.6 | 19.1 | 78/22/0/0 | -30.3 | 0.0 | 0 |
| heavy-spine.B.1.mp3 | 3.4 | -1.7 | -11.9 | 7.0 | 263.3 | 54/27/17/1 | -13.4 | 0.0 | 5 |

## Results, second part (2026-12-22): the guns of eight factions

160 files: railgun, spine gun, laser, beam and missile cells for the Union, the Navy, Spacers Guild, No More Beyond, UIC, the Federation, Perdition's Reach and The Congress, four versions each (`WHO` in the tool says in words how each one sounds). Far away all use the common far version. Not listened to.
- Factions differ: compared by their spectrum over time, 159 of 160 files are nearest to their own faction. Two versions of one gun are about 3 dB apart, two factions 6.5 to 7.9 dB.
- On real models in the page (Ships tab, 9 ships): each gun that fired took the sound of its faction. The spine guns and beams did not come to bear in 25 s.
- Several files reach their loudest point after the 15 ms target (see the table), most of them beams, spine guns and guns with a second blow.

| file | s | peak | loud | hit dB | attack ms | 25-120/-600/-4k/over % | small | buzz | grains |
|---|---|---|---|---|---|---|---|---|---|
| heavy-cngrail.B.1.mp3 | 1.2 | -2.7 | -13.2 | 6.7 | 4.9 | 52/31/15/1 | -15.2 | 0.0 | 0 |
| heavy-exurail.B.1.mp3 | 2.1 | -2.9 | -13.3 | 6.6 | 5.6 | 54/30/14/1 | -15.2 | 0.0 | 0 |
| heavy-gfdrail.B.1.mp3 | 2.4 | -3.1 | -13.2 | 6.2 | 6.1 | 49/35/15/1 | -15.0 | 0.0 | 2 |
| heavy-jsnrail.B.1.mp3 | 1.2 | -2.2 | -13.3 | 7.2 | 24.9 | 52/33/13/2 | -15.5 | 0.0 | 0 |
| heavy-mmarail.B.1.mp3 | 2.2 | -3.1 | -13.2 | 6.7 | 5.5 | 51/25/22/1 | -14.5 | 0.0 | 1 |
| heavy-nmbrail.B.1.mp3 | 1.9 | -3.2 | -13.2 | 5.6 | 12.6 | 49/24/25/1 | -14.7 | 0.0 | 0 |
| heavy-spcrail.B.1.mp3 | 1.5 | -4.2 | -13.2 | 4.6 | 4.9 | 36/28/34/1 | -14.2 | 0.0 | 1 |
| heavy-uicrail.B.1.mp3 | 1.2 | -2.5 | -13.2 | 6.4 | 67.9 | 46/38/15/1 | -14.7 | 0.0 | 0 |
| heavy-cngspine.B.1.mp3 | 2.3 | -1.2 | -12.2 | 7.7 | 161.7 | 52/29/17/1 | -14.0 | 0.0 | 0 |
| heavy-exuspine.B.1.mp3 | 3.3 | -1.6 | -12.3 | 6.7 | 5.3 | 55/27/15/1 | -14.1 | 0.0 | 3 |
| heavy-gfdspine.B.1.mp3 | 3.4 | -2.6 | -12.2 | 6.2 | 4.1 | 53/27/15/1 | -13.9 | 0.0 | 2 |
| heavy-jsnspine.B.1.mp3 | 2.2 | -1.6 | -12.1 | 6.5 | 37.3 | 54/31/13/1 | -14.4 | 0.0 | 3 |
| heavy-mmaspine.B.1.mp3 | 3.4 | -2.0 | -12.1 | 7.8 | 302.2 | 53/21/25/1 | -13.5 | 0.0 | 2 |
| heavy-nmbspine.B.1.mp3 | 2.8 | -2.6 | -12.1 | 5.1 | 6.3 | 53/22/22/1 | -14.0 | 0.0 | 0 |
| heavy-spcspine.B.1.mp3 | 2.5 | -3.5 | -12.1 | 7.5 | 158.8 | 51/19/28/1 | -13.3 | 0.0 | 2 |
| heavy-uicspine.B.1.mp3 | 2.3 | -1.9 | -12.1 | 7.1 | 27.9 | 49/31/15/1 | -14.0 | 0.0 | 1 |
| heavy-cnglaser.B.1.mp3 | 1.1 | -3.1 | -13.2 | 7.8 | 4.9 | 38/41/19/1 | -15.1 | 0.0 | 0 |
| heavy-exulaser.B.1.mp3 | 2.3 | -1.4 | -13.2 | 9.0 | 23.8 | 45/39/15/1 | -15.0 | 0.0 | 2 |
| heavy-gfdlaser.B.1.mp3 | 2.4 | -2.9 | -13.2 | 6.1 | 5.1 | 39/43/17/1 | -14.7 | 0.0 | 2 |
| heavy-jsnlaser.B.1.mp3 | 1.1 | -2.3 | -13.2 | 5.6 | 5.4 | 40/45/14/1 | -15.0 | 0.0 | 2 |
| heavy-mmalaser.B.1.mp3 | 2.1 | -2.9 | -13.2 | 7.0 | 177.6 | 38/37/24/1 | -14.3 | 0.0 | 4 |
| heavy-nmblaser.B.1.mp3 | 2.1 | -4.4 | -13.2 | 6.3 | 6.8 | 37/26/35/2 | -13.8 | 0.0 | 0 |
| heavy-spclaser.B.1.mp3 | 1.7 | -5.1 | -13.2 | 5.1 | 7.1 | 38/25/35/1 | -14.3 | 0.0 | 0 |
| heavy-uiclaser.B.1.mp3 | 1.3 | -1.7 | -13.2 | 8.1 | 69.2 | 37/47/15/1 | -15.0 | 0.0 | 0 |
| heavy-cngbeam.B.1.mp3 | 2.5 | -2.2 | -12.1 | 5.5 | 17.6 | 45/28/26/1 | -14.4 | 0.0 | 0 |
| heavy-exubeam.B.1.mp3 | 3.8 | -1.2 | -12.1 | 7.6 | 133.4 | 47/31/20/1 | -14.2 | 0.0 | 2 |
| heavy-gfdbeam.B.1.mp3 | 4.2 | -1.2 | -12.1 | 6.5 | 137.7 | 44/37/18/1 | -14.0 | 0.0 | 2 |
| heavy-jsnbeam.B.1.mp3 | 2.3 | -1.9 | -12.1 | 5.6 | 3.4 | 52/31/16/1 | -14.8 | 0.0 | 1 |
| heavy-mmabeam.B.1.mp3 | 3.5 | -3.4 | -12.1 | 6.6 | 59.6 | 40/29/29/1 | -13.4 | 0.0 | 1 |
| heavy-nmbbeam.B.1.mp3 | 3.7 | -4.3 | -12.0 | 7.0 | 14.7 | 37/15/45/2 | -12.5 | 0.0 | 1 |
| heavy-spcbeam.B.1.mp3 | 3.0 | -3.5 | -12.1 | 5.7 | 6.9 | 36/22/40/1 | -13.2 | 0.0 | 7 |
| heavy-uicbeam.B.1.mp3 | 2.8 | -2.1 | -12.1 | 7.5 | 101.2 | 49/32/18/1 | -14.7 | 0.06 | 0 |
| heavy-cngcells.B.1.mp3 | 2.3 | -2.5 | -13.2 | 9.0 | 142.9 | 56/28/15/1 | -15.8 | 0.0 | 2 |
| heavy-exucells.B.1.mp3 | 2.3 | -1.8 | -13.2 | 7.6 | 14.2 | 54/29/16/1 | -15.5 | 0.0 | 4 |
| heavy-gfdcells.B.1.mp3 | 2.6 | -3.5 | -13.2 | 7.7 | 23.2 | 52/32/14/1 | -15.3 | 0.0 | 3 |
| heavy-jsncells.B.1.mp3 | 2.2 | -2.2 | -13.2 | 10.2 | 57.0 | 57/28/14/1 | -16.1 | 0.0 | 3 |
| heavy-mmacells.B.1.mp3 | 2.3 | -2.2 | -13.2 | 7.0 | 4.4 | 54/22/22/1 | -15.0 | 0.0 | 2 |
| heavy-nmbcells.B.1.mp3 | 2.3 | -2.3 | -13.2 | 9.0 | 18.6 | 53/26/20/1 | -15.4 | 0.0 | 2 |
| heavy-spccells.B.1.mp3 | 2.3 | -3.7 | -13.2 | 7.6 | 5.9 | 47/26/26/1 | -14.8 | 0.0 | 2 |
| heavy-uiccells.B.1.mp3 | 2.2 | -2.6 | -13.3 | 6.4 | 5.1 | 51/34/14/1 | -15.6 | 0.0 | 2 |

A second fresh review (2026-12-22) found 1 major and 4 minor points: interception and beam sounds could come again after 0.25 s, the first missile salvo was not loaded before, loops did not count for the voice limit, a near file could stand in for a far one without the dark filter, ducking was deeper than planned. All are corrected. With a fight that reports everything all the time, the shortest pause of a name is now 0.45 to 2.4 s.
