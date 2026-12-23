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

Nobody has listened yet; these are measurements. 12 of the 52 near film files miss the target "loudest 2 ms 6 dB over the level at 50 to 100 ms" (they have 4.9 to 5.9 dB). All 99 files: 0.12 or less buzz, 8 or fewer loose hits (the flak loop has 15: its own 12 shots), peak -1 dBFS or less. The railgun and the laser reach their loudest point about 6 ms after the start (old railgun: 100 ms). Blasts with several blows and the reactor (it draws in first) reach it later, so the 15 ms target does not hold for all of them. The far versions have 80 to 97% of their energy at 25 to 120 Hz: a small speaker plays them only faintly.

| through the mix | peak of the first 40 ms, dB: new / old | loudest 400 ms: new / old |
|---|---|---|
| railgun | -6.4 / -11.2 | -13.2 / -13.4 |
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
| heavy-flak-far.B.1.mp3 | 3.5 | -9.8 | -20.5 | 8.2 | 15.9 | 91/9/0/0 | -30.8 | 0.0 | 0 |
| heavy-flak-hold.B.1.mp3 | 5.6 | -3.2 | -15.0 | 9.9 | 5.6 | 42/41/16/1 | -16.4 | 0.0 | 15 |
| heavy-flak.B.1.mp3 | 1.9 | -2.5 | -13.0 | 7.2 | 5.0 | 52/34/12/2 | -14.8 | 0.0 | 2 |
| heavy-hull-far.B.1.mp3 | 3.1 | -11.6 | -20.4 | 8.0 | 5.3 | 90/10/0/0 | -31.1 | 0.0 | 0 |
| heavy-hull.B.1.mp3 | 1.6 | -2.3 | -12.5 | 7.8 | 35.6 | 51/35/13/1 | -14.5 | 0.0 | 0 |
| heavy-impact-far.B.1.mp3 | 3.7 | -10.6 | -20.5 | 14.2 | 8.1 | 92/8/0/0 | -33.2 | 0.0 | 0 |
| heavy-impact.B.1.mp3 | 2.5 | -2.5 | -11.9 | 7.2 | 90.7 | 55/29/14/1 | -14.0 | 0.0 | 1 |
| heavy-laser-far.B.1.mp3 | 3.5 | -12.6 | -20.5 | 7.5 | 12.3 | 94/6/0/0 | -33.1 | 0.0 | 0 |
| heavy-laser-hold.B.1.mp3 | 4.5 | -7.3 | -15.4 | 5.7 | 3847.0 | 50/22/26/1 | -16.6 | 0.04 | 0 |
| heavy-laser.B.1.mp3 | 1.9 | -2.5 | -13.5 | 7.7 | 4.6 | 47/33/19/1 | -15.1 | 0.0 | 1 |
| heavy-launch-far.B.1.mp3 | 3.4 | -10.3 | -20.5 | 9.3 | 14.8 | 92/8/0/0 | -32.4 | 0.0 | 0 |
| heavy-launch.B.1.mp3 | 2.7 | -3.9 | -12.9 | 7.9 | 3.2 | 42/34/23/1 | -14.3 | 0.0 | 6 |
| heavy-pd-far.B.1.mp3 | 2.6 | -10.5 | -20.4 | 10.5 | 5.2 | 96/4/0/0 | -32.9 | 0.0 | 0 |
| heavy-pd-hold.B.1.mp3 | 5.6 | -2.5 | -16.0 | 9.3 | 4.6 | 53/31/14/1 | -18.0 | 0.0 | 7 |
| heavy-pd.B.1.mp3 | 1.0 | -2.6 | -14.0 | 8.6 | 9.9 | 53/31/14/1 | -15.9 | 0.0 | 1 |
| heavy-rail-far.B.1.mp3 | 3.4 | -9.9 | -20.4 | 7.1 | 47.1 | 94/6/0/0 | -32.2 | 0.0 | 0 |
| heavy-rail.B.1.mp3 | 1.6 | -3.2 | -12.9 | 6.7 | 5.7 | 53/31/15/1 | -14.7 | 0.0 | 2 |
| heavy-reactor-far.B.1.mp3 | 6.3 | -12.1 | -20.5 | 7.1 | 38.5 | 93/6/0/0 | -33.1 | 0.0 | 0 |
| heavy-reactor.B.1.mp3 | 6.1 | -3.3 | -11.4 | 7.0 | 60.0 | 60/18/19/1 | -13.0 | 0.0 | 2 |
| heavy-shield-far.B.1.mp3 | 3.4 | -10.0 | -20.5 | 10.8 | 10.9 | 90/10/0/0 | -30.1 | 0.0 | 0 |
| heavy-shield.B.1.mp3 | 2.1 | -2.4 | -12.9 | 6.7 | 22.2 | 53/33/13/1 | -15.0 | 0.0 | 0 |
| heavy-siege-far.B.1.mp3 | 5.3 | -11.6 | -20.5 | 7.6 | 10.9 | 91/9/0/0 | -32.1 | 0.0 | 0 |
| heavy-siege-hold.B.1.mp3 | 4.7 | -5.3 | -14.3 | 5.6 | 24.4 | 38/26/35/1 | -15.2 | 0.04 | 0 |
| heavy-siege.B.1.mp3 | 4.5 | -1.3 | -12.9 | 5.7 | 24.4 | 51/29/19/1 | -15.0 | 0.0 | 6 |
| heavy-spine-far.B.1.mp3 | 4.4 | -10.2 | -20.5 | 9.5 | 17.9 | 80/20/0/0 | -30.8 | 0.0 | 0 |
| heavy-spine.B.1.mp3 | 3.4 | -2.9 | -11.9 | 5.2 | 3.3 | 54/26/18/1 | -13.2 | 0.0 | 6 |
