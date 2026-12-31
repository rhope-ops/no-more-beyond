# Plan: heavy sound for Westerlund (2026-12-22, Central)

**Order (the Administrator):** "guns should scream and roar with thudding presence. all effects should convey immense weight and power." Example: the game Bodycam.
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

A second fresh review (2026-12-22) found 1 major and 4 minor points: interception and beam sounds could come again after 0.25 s, the first missile salvo was not loaded before, loops did not count for the voice limit, a near file could stand in for a far one without the dark filter, ducking was deeper than planned. All are corrected. With a fight that reports everything all the time, the shortest pause of guns, hits and shield sounds is now 0.45 to 2.4 s (a later review found 0.26 s for broken parts, ram and power loss; they now have 0.6 to 1.6 s).

## Results, third part (2026-12-22): the other heavy effects, interface and drives

177 files: a module breaks off, venting, power loss, ram, hatch, shield falls, glancing hit, rock, keel, Folder jump, plasma, gravity gun, a line parts, clamp closes and opens, a heavy part is set down; four interface sounds (select, confirm, not possible, warning) as thick switches; a drive with a loop for each of the eight factions. Not listened to.
- They take the place of the old files under the same names, so the films need no change. The drives are new names (`exu-drive` and so on; only `cng-drive` existed before: it takes the place of `congress-drive.1`, which no film used); the page has no moment for them yet.
- 32 heavy families are used by the films now; 144 older versions stay (small leaks, skies, planets, charts, beds, Xenoform sounds, tools, boots, gates and more).
- A sound that comes late now plays the version that is ready first (before, one shot in four could stay silent).
- Two files have a weak regular pulse of 0.15 (heavy-keel.A.2, heavy-plate-far); all others 0.12 or less.
- No film has more than 5 blows in one second.

| file | s | peak | loud | hit dB | attack ms | 25-120/-600/-4k/over % | small | buzz | grains |
|---|---|---|---|---|---|---|---|---|---|
| heavy-clamp-far.B.1.mp3 | 3.5 | -10.1 | -20.5 | 8.2 | 6.4 | 93/7/0/0 | -31.6 | 0.0 | 0 |
| heavy-clamp.B.1.mp3 | 1.4 | -2.2 | -13.5 | 9.2 | 42.1 | 48/38/12/2 | -15.6 | 0.0 | 2 |
| heavy-cngdrive-hold.B.1.mp3 | 5.3 | -7.0 | -18.4 | 6.8 | 3048.5 | 41/28/30/1 | -19.3 | 0.04 | 0 |
| heavy-cngdrive.B.1.mp3 | 2.9 | -1.6 | -15.0 | 9.9 | 2.7 | 51/31/18/1 | -16.8 | 0.0 | 3 |
| heavy-drive-far.B.1.mp3 | 4.4 | -13.9 | -22.5 | 8.2 | 24.0 | 96/4/0/0 | -34.2 | 0.0 | 0 |
| heavy-exudrive-hold.B.1.mp3 | 5.3 | -8.0 | -18.4 | 6.4 | 404.8 | 43/25/31/1 | -19.5 | 0.04 | 0 |
| heavy-exudrive.B.1.mp3 | 3.2 | -2.0 | -15.0 | 9.1 | 12.9 | 53/28/18/1 | -17.1 | 0.0 | 4 |
| heavy-fall-far.B.1.mp3 | 3.8 | -12.6 | -20.5 | 6.8 | 34.5 | 95/5/0/0 | -34.6 | 0.0 | 0 |
| heavy-fall.B.1.mp3 | 2.7 | -1.9 | -11.9 | 6.2 | 56.3 | 55/25/18/2 | -13.9 | 0.0 | 2 |
| heavy-gfddrive-hold.B.1.mp3 | 5.3 | -6.8 | -18.3 | 7.1 | 1204.0 | 44/27/28/1 | -19.7 | 0.0 | 1 |
| heavy-gfddrive.B.1.mp3 | 3.2 | -1.3 | -14.9 | 7.4 | 3.6 | 51/30/18/1 | -16.8 | 0.0 | 5 |
| heavy-glance-far.B.1.mp3 | 3.3 | -10.0 | -20.4 | 12.3 | 20.6 | 79/21/0/0 | -29.6 | 0.0 | 0 |
| heavy-glance.B.1.mp3 | 1.7 | -1.5 | -12.9 | 6.3 | 6.0 | 44/40/15/1 | -14.8 | 0.0 | 0 |
| heavy-gravity-far.B.1.mp3 | 4.9 | -12.3 | -20.5 | 10.5 | 25.7 | 87/12/0/0 | -30.9 | 0.0 | 0 |
| heavy-gravity.B.1.mp3 | 4.1 | -4.7 | -11.4 | 4.6 | 19.7 | 54/28/14/1 | -13.6 | 0.0 | 0 |
| heavy-hatch-far.B.1.mp3 | 3.2 | -11.3 | -20.4 | 7.5 | 20.4 | 87/13/0/0 | -30.1 | 0.0 | 0 |
| heavy-hatch.B.1.mp3 | 1.5 | -1.7 | -12.4 | 5.2 | 4.3 | 53/33/13/1 | -14.2 | 0.0 | 0 |
| heavy-jsndrive-hold.B.1.mp3 | 5.3 | -5.7 | -18.4 | 7.8 | 4060.9 | 46/29/25/0 | -20.1 | 0.0 | 0 |
| heavy-jsndrive.B.1.mp3 | 2.7 | -3.3 | -15.0 | 10.2 | 3.9 | 50/33/16/1 | -17.3 | 0.0 | 6 |
| heavy-jump-far.B.1.mp3 | 4.5 | -13.1 | -20.5 | 4.1 | 9.6 | 90/10/0/0 | -32.6 | 0.0 | 0 |
| heavy-jump.B.1.mp3 | 3.8 | -3.7 | -11.9 | 6.1 | 91.7 | 56/21/15/1 | -13.9 | 0.0 | 2 |
| heavy-keel-far.B.1.mp3 | 5.0 | -13.9 | -20.5 | 13.8 | 43.2 | 96/4/0/0 | -37.8 | 0.1 | 0 |
| heavy-keel.B.1.mp3 | 3.8 | -5.8 | -13.9 | 6.9 | 1035.4 | 53/20/27/0 | -15.5 | 0.12 | 3 |
| heavy-line-far.B.1.mp3 | 3.5 | -9.3 | -20.5 | 8.4 | 7.1 | 92/8/0/0 | -30.8 | 0.0 | 0 |
| heavy-line.B.1.mp3 | 2.1 | -2.2 | -13.4 | 5.6 | 3.5 | 55/25/18/1 | -14.6 | 0.0 | 0 |
| heavy-mmadrive-hold.B.1.mp3 | 5.3 | -7.4 | -18.4 | 7.5 | 779.0 | 47/22/30/1 | -19.6 | 0.0 | 1 |
| heavy-mmadrive.B.1.mp3 | 3.2 | -2.6 | -15.0 | 9.2 | 21.5 | 49/26/24/1 | -16.8 | 0.0 | 1 |
| heavy-nmbdrive-hold.B.1.mp3 | 5.3 | -8.1 | -18.4 | 7.2 | 607.0 | 47/21/31/1 | -19.4 | 0.0 | 6 |
| heavy-nmbdrive.B.1.mp3 | 3.2 | -1.8 | -15.0 | 10.1 | 131.0 | 48/25/26/1 | -16.2 | 0.0 | 5 |
| heavy-plasma-far.B.1.mp3 | 3.1 | -11.4 | -20.5 | 9.8 | 13.0 | 91/9/0/0 | -31.5 | 0.0 | 0 |
| heavy-plasma.B.1.mp3 | 2.1 | -2.5 | -12.9 | 6.3 | 4.5 | 43/38/17/1 | -14.5 | 0.0 | 7 |
| heavy-plate-far.B.1.mp3 | 3.2 | -10.7 | -20.5 | 7.3 | 11.4 | 79/20/0/0 | -29.1 | 0.15 | 0 |
| heavy-plate.B.1.mp3 | 1.2 | -2.4 | -13.9 | 8.8 | 43.9 | 52/39/7/1 | -16.6 | 0.0 | 0 |
| heavy-poweroff-far.B.1.mp3 | 4.2 | -12.8 | -20.5 | 9.2 | 70.6 | 96/4/0/0 | -33.1 | 0.0 | 0 |
| heavy-poweroff.B.1.mp3 | 2.9 | -2.8 | -13.4 | 7.0 | 4.4 | 49/36/14/1 | -15.2 | 0.0 | 0 |
| heavy-ram-far.B.1.mp3 | 3.5 | -10.9 | -20.5 | 7.6 | 8.6 | 90/8/0/0 | -31.3 | 0.0 | 0 |
| heavy-ram.B.1.mp3 | 2.3 | -2.3 | -11.4 | 5.8 | 105.7 | 54/21/16/1 | -13.5 | 0.0 | 6 |
| heavy-rock-far.B.1.mp3 | 3.6 | -10.5 | -20.4 | 8.0 | 24.2 | 90/6/0/0 | -33.1 | 0.0 | 0 |
| heavy-rock.B.1.mp3 | 2.6 | -2.6 | -11.9 | 7.5 | 135.9 | 56/20/15/1 | -14.0 | 0.0 | 5 |
| heavy-spcdrive-hold.B.1.mp3 | 5.3 | -8.2 | -18.4 | 6.8 | 3846.1 | 47/24/28/1 | -19.8 | 0.0 | 1 |
| heavy-spcdrive.B.1.mp3 | 3.2 | -1.9 | -14.9 | 9.2 | 4.7 | 52/27/21/1 | -17.0 | 0.0 | 0 |
| heavy-tear-far.B.1.mp3 | 3.9 | -10.6 | -20.5 | 9.3 | 43.1 | 94/6/0/0 | -32.5 | 0.0 | 0 |
| heavy-tear.B.1.mp3 | 2.4 | -1.8 | -12.4 | 6.3 | 4.5 | 44/28/27/1 | -13.0 | 0.0 | 6 |
| heavy-uicannot.B.1.mp3 | 0.5 | -8.3 | -19.9 | 13.2 | 13.0 | 50/49/1/0 | -24.0 | 0.0 | 1 |
| heavy-uicdrive-hold.B.1.mp3 | 5.3 | -6.6 | -18.4 | 7.2 | 1371.0 | 42/27/30/1 | -19.6 | 0.04 | 0 |
| heavy-uicdrive.B.1.mp3 | 2.9 | -2.3 | -14.9 | 8.8 | 31.9 | 50/33/16/1 | -16.9 | 0.0 | 2 |
| heavy-uiconfirm.B.1.mp3 | 0.5 | -7.5 | -20.0 | 14.1 | 7.1 | 41/56/2/0 | -22.1 | 0.0 | 1 |
| heavy-uiselect.B.1.mp3 | 0.4 | -6.3 | -21.4 | 13.2 | 6.2 | 55/43/2/0 | -24.7 | 0.0 | 0 |
| heavy-uiwarning.B.1.mp3 | 0.9 | -5.3 | -17.4 | 12.1 | 8.9 | 44/53/2/1 | -19.8 | 0.0 | 2 |
| heavy-unclamp-far.B.1.mp3 | 3.3 | -10.3 | -20.4 | 10.4 | 14.8 | 91/7/0/0 | -31.3 | 0.0 | 0 |
| heavy-unclamp.B.1.mp3 | 1.6 | -3.0 | -13.4 | 7.6 | 14.4 | 49/22/20/1 | -15.1 | 0.0 | 1 |
| heavy-vent-far.B.1.mp3 | 4.1 | -10.9 | -20.4 | 6.9 | 21.6 | 91/8/0/0 | -32.8 | 0.0 | 0 |
| heavy-vent.B.1.mp3 | 3.4 | -2.1 | -12.9 | 6.7 | 30.2 | 48/31/20/1 | -14.9 | 0.0 | 3 |

A third fresh review (2026-12-22) found 1 major and 4 minor points: a comment in the page patch switched off the shortest pause between equal sounds, jump and reactor came 0.5 to 0.7 s late when an event plays them, a small leak played the sound of a large one, two claims in this file were wrong. All are corrected and the pause is now in the player test.

## Results, fourth part (2026-12-23): all other sounds

607 files, 27 MB, for 293 names: the 144 older sounds of the films and all names outside the films (fighters, orders, screens, charts, UIC, ASI, The Congress, debris). `tools/music/westerlund_heavy_rest.py` has one line for each. No film uses an older sound now. Not listened to.

| film version, without loops | old (278 files) | new (493 files) |
|---|---|---|
| energy at 25 to 120 Hz, median | 34% | 54% |
| files with less than 20% there | 85 | 0 |
| files with more than 45% above 600 Hz (tinny) | 36 | 0 |

- Buzz 0.12 or less in all files but three quiet far versions that no film uses now (collapse 0.29, asistrike 0.19, xtake2 0.17). More than 8 loose hits in 5 of 607 (9 or 10 each: cngmarch, cngpulse3, jsnslit, planetsl3, mlaser-hold).
- Kinds have their own loudness: blow -12.3 LUFS, machine -14.3, tool -15.8, sky and presence -16.3, screen and chart -19.2 (the signals of a fight 2 to 4 dB more), bed -23.
- Each sound differs: in 453 of 454 files the other version of the same sound is the nearest one. The closest pairs of different sounds are short screen taps (1.4 dB apart); the median is 5.1 dB.
- One or two versions for each sound, not four: they come seldom. Far away they use a common far version (impact, plate or drive); the 22 sounds with a late blow and a film version have their own.
- `previews/westerlund/sound-heavy.js` is made by the tool (`--page`): names, priority, versions, second of the main blow. The films are not changed.

A fresh review (2026-12-23) found 1 major and 5 minor points: xenofire came 2.6 s late, far versions with a late blow, a quiet engine that became a far blast, a cutter that ran on over its pauses, an old row in this table. They are corrected. Not changed: some doors (bay, gateshut, jsn-open, jsn-shut) now have their strongest moment at the end, when they stop.

In the page (Chromium, copy with all files): 84 films in 27 elements, 0 page errors, 18 voices at most in the fight.

| file | s | peak | loud | hit dB | attack ms | 25-120/-600/-4k/over % | small | buzz | grains |
|---|---|---|---|---|---|---|---|---|---|
| heavy-asistrike.B.1.mp3 | 3.8 | -1.3 | -11.3 | 8.0 | 24.9 | 57/26/16/1 | -13.1 | 0.11 | 0 |
| heavy-auto.B.1.mp3 | 2.5 | -2.0 | -12.7 | 7.6 | 35.7 | 53/31/14/1 | -14.9 | 0.0 | 5 |
| heavy-bay.B.1.mp3 | 4.1 | -2.9 | -14.8 | 6.4 | 12.2 | 52/41/7/0 | -17.0 | 0.09 | 2 |
| heavy-breach2.B.1.mp3 | 5.6 | -1.3 | -11.2 | 7.9 | 242.5 | 54/24/21/1 | -12.5 | 0.0 | 6 |
| heavy-cngshot.B.1.mp3 | 1.9 | -3.0 | -12.7 | 8.2 | 126.6 | 56/22/21/1 | -14.5 | 0.0 | 0 |
| heavy-collapse.B.1.mp3 | 3.9 | -3.3 | -11.5 | 7.4 | 20.7 | 56/26/17/1 | -12.6 | 0.11 | 1 |
| heavy-collide.B.1.mp3 | 3.6 | -2.1 | -11.7 | 7.3 | 151.5 | 55/18/25/1 | -13.0 | 0.0 | 6 |
| heavy-conc.B.1.mp3 | 13.0 | -11.3 | -23.4 | 7.9 | 64.7 | 51/46/3/0 | -26.5 | 0.12 | 0 |
| heavy-cord.B.1.mp3 | 2.8 | -2.6 | -12.7 | 6.8 | 38.9 | 57/21/21/1 | -14.7 | 0.0 | 2 |
| heavy-cutter.B.1.mp3 | 1.2 | -6.7 | -16.2 | 7.0 | 82.5 | 48/31/20/1 | -18.3 | 0.0 | 0 |
| heavy-dark.B.1.mp3 | 4.8 | -6.1 | -16.7 | 9.4 | 260.0 | 56/31/13/0 | -19.3 | 0.0 | 3 |
| heavy-flypass1.B.1.mp3 | 2.1 | -4.3 | -13.7 | 6.0 | 450.0 | 55/20/24/1 | -15.2 | 0.0 | 4 |
| heavy-gateshut.B.1.mp3 | 4.8 | -1.5 | -12.4 | 10.1 | 33.9 | 54/25/19/1 | -14.2 | 0.0 | 0 |
| heavy-hexl1.B.1.mp3 | 2.2 | -3.7 | -17.6 | 7.4 | 20.5 | 58/40/2/0 | -20.9 | 0.11 | 1 |
| heavy-orderdodge.B.1.mp3 | 1.8 | -4.1 | -14.8 | 8.6 | 52.6 | 57/30/12/1 | -17.1 | 0.0 | 2 |
| heavy-pass.B.1.mp3 | 4.6 | -1.8 | -11.9 | 7.0 | 142.2 | 55/25/17/1 | -12.9 | 0.0 | 6 |
| heavy-planetsl3.B.1.mp3 | 3.4 | -2.7 | -13.8 | 6.8 | 31.4 | 60/31/8/0 | -17.5 | 0.0 | 10 |
| heavy-scales.B.1.mp3 | 3.0 | -2.1 | -13.7 | 9.1 | 12.5 | 55/25/20/1 | -14.8 | 0.0 | 0 |
| heavy-skyl2.B.1.mp3 | 5.4 | -4.1 | -15.7 | 8.8 | 207.4 | 51/41/6/0 | -17.5 | 0.0 | 1 |
| heavy-strain-hold.B.1.mp3 | 6.2 | -7.4 | -16.2 | 6.8 | 59.6 | 55/40/4/0 | -19.2 | 0.09 | 0 |
| heavy-tapbuild.B.1.mp3 | 0.8 | -4.6 | -19.6 | 10.1 | 34.3 | 61/36/3/0 | -23.6 | 0.0 | 0 |
| heavy-wildl3.B.1.mp3 | 4.7 | -5.6 | -16.7 | 8.2 | 91.3 | 49/46/5/0 | -18.6 | 0.11 | 2 |
| heavy-worldhit.B.1.mp3 | 4.5 | -3.0 | -11.6 | 6.2 | 24.8 | 53/24/21/1 | -13.5 | 0.0 | 3 |
| heavy-xeno.B.1.mp3 | 3.6 | -3.9 | -11.7 | 6.8 | 3.6 | 33/24/41/1 | -12.1 | 0.0 | 1 |

## Proposal: free recordings as layers (only if the synthetic sounds are not heavy enough)

Nothing is downloaded. The Administrator decides. As of 2026-12-22 (Central). A recording never plays alone: it gives the first edge, the body or the tail, and our own drop, roar and mix stay, so each faction keeps its character.

| # | recording | licence shown | size, form | layer for |
|---|---|---|---|---|
| 1 | [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library), Jaszczak, Nelson, Heras, Nanney: 22 real guns, near and mid distance | CC0 | 194 MB (7z) | edge and first echo of railgun, spine gun, flak, point defence, hull hit |
| 2 | [M777 Howitzer 1](https://freesound.org/people/Logicogonist/sounds/685279/), Logicogonist | CC0 | 2.1 MB, 12.5 s, 44.1 kHz 16 bit | body and tail of spine gun, impact, ship explosion |
| 3 | [Afterburner sound](https://freesound.org/people/StoneyJ/sounds/104883/), StoneyJ: F-4 jet at full power | CC0 | 6.7 MB, 39.8 s, 44.1 kHz 16 bit | roar of launch, siege beam, drives |
| 4 | [Rocket Launch Rumble at Canaveral](https://freesound.org/people/felix.blume/sounds/613855/), felix.blume, about 20 km away | CC0 | 146.6 MB, 4 min 25 s, 96 kHz 24 bit | far versions, tail of reactor blast |
| 5 | [workers with flamethrower](https://freesound.org/people/Yuval/sounds/194794/), Yuval | CC0 | 105.8 MB, 6 min 25 s, 48 kHz 24 bit | laser, plasma, cutters |
| 6 | [Metallic Groan](https://freesound.org/people/johnzwick45/sounds/496836/), hinchinbrook: a bunker door | CC0 | not found | keel, broken module, clamps |
| 7 | [Bloop and other ice sounds](https://pmel.noaa.gov/acoustics/sounds/bloop.html), NOAA PMEL | "public information ... may be distributed freely"; NOAA asks for its name and the page address | 162 kB each, sped up 16 times | keel, gravity gun, Xenoforms |

- **REC:** start with 1, 2 and 3 (about 203 MB to download). Only short cuts go into the sounds; the size of the page changes little. Try them on railgun, impact and launch first, and compare old, synthetic and mixed side by side.
- **Confidence:** medium. Licences and sizes come from search results that quote the pages. This environment cannot open Freesound, OpenGameArt, NOAA or NASA, so each page must be read again, and its licence text and date kept, before a download.
- **Doubts:** 2 does not say who recorded it; 3 does not say how. If the origin stays unclear, leave the file out: a CC0 label is worth nothing when the uploader did not own the sound.
- **Left out:** files that ask for a name or forbid sale (05520 cannon explosion, Quarry blasting, Deep Metal Impact 37), files with two different licence notes (qubodup 161343 and 182794), mixes of other sounds, paid libraries. NASA launch sounds have their own usage rules and are not CC0.
- **Needed after a yes:** the Administrator allows opengameart.org and freesound.org in the environment, or puts the files into the project. Freesound needs an account for a download. The recordings do not go into git; the repo keeps a list with address, author, licence and checksum.
