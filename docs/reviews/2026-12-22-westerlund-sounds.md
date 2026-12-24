# Westerlund sounds: measurements (2026-12-22)

Made by `tools/music/westerlund_sfx_world.py --measure` from the decoded MP3 files. What each column means: the docstring of that tool. Nobody has listened to these files: the numbers do not say that a sound is good.
Format: 48 kHz stereo MP3, A 64 kbps, B 112 kbps, as the files of `westerlund_sfx_arms.py`. The MP3 files are not in git: `python3 tools/music/westerlund_sfx_world.py --out previews/westerlund/audio/sfx --jobs 4` makes them again in about 25 seconds.
Test of the measure: noise with a 30 Hz pulse of half depth reads 0.49, plain noise 0; 30 loose hits added to a clean tone read 26, the clean tone 0. For comparison, the present armor-hit B3 reads 12 loose hits.
A small count in `grains` on a soft wash is chance in quiet noise: the code of those sounds has no small hits.

Before `calm()` the present files read: tether-strain B1 0.51 at 53 Hz, autocannon-burst B2 0.21 at 32 Hz, armor-hit A1 0.25 at 25 Hz.

## Theme of The Congress

Made again after the order of the owner of 2026-12-22 ("do not use any carryover themes/music/effects from the twinstick NMB music"). The first form used voices of the old music tools. This form has its own voices, drum, room and mixer; melody and chords were written for The Congress and stay.
`python3 tools/music/westerlund_congress.py --theme DIR`: 66 beats per minute, C minor (each sentence ends in C major), 174.5 s, 1.68 MB, 44.1 kHz stereo MP3. Loudness -18.4 LUFS, peak -4.1 dBFS, 0 clipped samples, largest step between two samples 0.06 (no click).
Notes (`--score`): 0 pairs of parts a semitone apart on a beat, the drum (tuned to C and G) included; 0 notes outside the scale; 41 of 42 bars or longer chords are complete (the first one has no third on purpose). The line stands 6.6 to 18.0 dB over the rest.
Buzz in parts of 15 s: 0.01 at the start, then 0.10 to 0.35. In music this value also counts the normal beating of a chord and of a note that rings into the next one, so it cannot tell harmony from a fault. The first form had 0.06 to 0.32.

## Old game: did an effect of `westerlund_sfx.py` or `westerlund_sfx_arms.py` take a recipe?

None found. The two files import nothing of the old tools. Their functions share no run of more than 7 pieces of 14 code words with `claude_*.py`, and those are general lines (a running phase, stereo, the command line). No function has the set of numbers of an old effect; common values such as 1.2 or 1500 occur in both. This compares code, not sound.

## All present effects: the rattle is out

All 446 files of `westerlund_sfx.py` and `westerlund_sfx_arms.py` were measured. 80 read 0.15 or more in buzz and 19 had ten or more loose small hits. The new step `calm()` in `westerlund_sfx.py` evens out only the fast part of the level and works only on a sound that needs it; ship-collision 1 also got a groan that stops at 66 slips a second and not at 24. 109 files changed; the other 337 are the same, byte for byte.
After it: no file above 0.15, and none with ten or more loose hits. In the 107 files that `calm()` changed, the largest change of one octave is 0.3 dB in the middle file; the largest of all is 8.6 dB, in the quiet range above 500 Hz of gravity-fire A2. The slow shape of each file agrees with the old one (0.96 or better of 1), and no length changed. A low note below 60 Hz can still sound rough: only its pulsing level is gone.

| file | buzz before | at Hz | after | loose hits before | after |
|---|---|---|---|---|---|
| armor-hit.A.1.mp3 | 0.25 | 25 | 0.12 | 0 | 0 |
| armor-hit.A.3.mp3 | 0.0 | - | 0.0 | 10 | 5 |
| armor-hit.B.1.mp3 | 0.2 | 18 | 0.1 | 0 | 0 |
| armor-hit.B.3.mp3 | 0.0 | - | 0.0 | 12 | 4 |
| autocannon-burst.A.2.mp3 | 0.19 | 24 | 0.0 | 0 | 0 |
| autocannon-burst.B.2.mp3 | 0.21 | 32 | 0.0 | 33 | 3 |
| bay-door.A.1.mp3 | 0.42 | 49 | 0.09 | 0 | 0 |
| bay-door.B.3.mp3 | 0.26 | 15 | 0.0 | 0 | 0 |
| boots-inside.B.2.mp3 | 0.21 | 15 | 0.0 | 3 | 3 |
| capacitor-charge.A.1.mp3 | 0.29 | 57 | 0.11 | 0 | 0 |
| capacitor-charge.B.1.mp3 | 0.26 | 48 | 0.11 | 0 | 0 |
| crane-cargo.A.1.mp3 | 0.21 | 21 | 0.11 | 0 | 0 |
| crane-cargo.B.1.mp3 | 0.19 | 25 | 0.08 | 0 | 0 |
| emergency-power.A.2.mp3 | 0.3 | 34 | 0.08 | 0 | 0 |
| emergency-power.A.3.mp3 | 0.46 | 28 | 0.11 | 0 | 0 |
| emergency-power.B.3.mp3 | 0.45 | 28 | 0.1 | 0 | 0 |
| first-power.A.1.mp3 | 0.27 | 24 | 0.09 | 0 | 0 |
| first-power.B.1.mp3 | 0.14 | 25 | 0.07 | 0 | 0 |
| flak-battery.B.1.mp3 | 0.0 | - | 0.0 | 15 | 4 |
| flak-battery.B.2.mp3 | 0.0 | - | 0.0 | 14 | 5 |
| folder-drive-breach.A.3.mp3 | 0.0 | - | 0.0 | 29 | 0 |
| folder-drive-breach.B.3.mp3 | 0.0 | - | 0.0 | 28 | 1 |
| folder-large.A.3.mp3 | 0.28 | 58 | 0.05 | 0 | 0 |
| folder-large.B.3.mp3 | 0.36 | 58 | 0.1 | 0 | 0 |
| folder-small.A.1.mp3 | 0.17 | 55 | 0.0 | 1 | 0 |
| folder-small.B.3.mp3 | 0.15 | 15 | 0.03 | 0 | 0 |
| gate-open.A.1.mp3 | 0.25 | 30 | 0.1 | 0 | 0 |
| gate-open.A.2.mp3 | 0.47 | 31 | 0.04 | 0 | 0 |
| gate-open.B.2.mp3 | 0.29 | 30 | 0.09 | 0 | 0 |
| gravity-charge.A.2.mp3 | 0.2 | 50 | 0.08 | 0 | 0 |
| gravity-charge.B.2.mp3 | 0.2 | 48 | 0.11 | 0 | 0 |
| gravity-fire.A.2.mp3 | 0.38 | 56 | 0.15 | 0 | 0 |
| gravity-fire.B.1.mp3 | 0.21 | 16 | 0.0 | 2 | 1 |
| gravity-fire.B.2.mp3 | 0.23 | 37 | 0.09 | 0 | 0 |
| hatch-blown.B.2.mp3 | 0.13 | 21 | 0.07 | 0 | 0 |
| heat-lance.A.2.mp3 | 0.24 | 28 | 0.1 | 0 | 0 |
| heat-lance.A.3.mp3 | 0.19 | 33 | 0.12 | 2 | 0 |
| hull-breach-venting.A.1.mp3 | 0.0 | - | 0.0 | 7 | 1 |
| hull-breach-venting.B.1.mp3 | 0.0 | - | 0.0 | 8 | 1 |
| hull-cutter.A.1.mp3 | 0.0 | - | 0.0 | 13 | 2 |
| laser-beam.A.2.mp3 | 0.24 | 57 | 0.12 | 4 | 0 |
| laser-beam.A.3.mp3 | 0.16 | 47 | 0.09 | 1 | 0 |
| laser-beam.A.4.mp3 | 0.18 | 60 | 0.12 | 0 | 0 |
| mine.A.1.mp3 | 0.28 | 18 | 0.0 | 0 | 0 |
| mine.B.2.mp3 | 0.15 | 47 | 0.07 | 0 | 0 |
| mining-laser.A.3.mp3 | 0.25 | 59 | 0.07 | 2 | 0 |
| missile-impact.B.3.mp3 | 0.16 | 15 | 0.0 | 3 | 2 |
| module-break.A.2.mp3 | 0.16 | 50 | 0.09 | 0 | 0 |
| plasma.A.2.mp3 | 0.39 | 15 | 0.0 | 0 | 0 |
| plasma.B.2.mp3 | 0.24 | 17 | 0.0 | 0 | 0 |
| plate-set.A.3.mp3 | 0.13 | 15 | 0.0 | 0 | 0 |
| point-defense-laser.A.1.mp3 | 0.48 | 60 | 0.12 | 0 | 0 |
| point-defense-laser.A.2.mp3 | 0.12 | 18 | 0.05 | 0 | 0 |
| point-defense-laser.B.1.mp3 | 0.47 | 60 | 0.09 | 161 | 2 |
| power-failure.A.1.mp3 | 0.14 | 60 | 0.11 | 0 | 0 |
| power-failure.A.2.mp3 | 0.23 | 60 | 0.06 | 0 | 0 |
| power-failure.A.3.mp3 | 0.36 | 51 | 0.1 | 0 | 0 |
| pulse-antenna.A.1.mp3 | 0.17 | 52 | 0.09 | 0 | 0 |
| railgun-fire.B.1.mp3 | 0.23 | 24 | 0.1 | 6 | 3 |
| reactor-cold.A.1.mp3 | 0.22 | 36 | 0.09 | 0 | 1 |
| scale-close.A.1.mp3 | 0.39 | 47 | 0.09 | 2 | 0 |
| scale-close.B.1.mp3 | 0.24 | 46 | 0.11 | 1 | 0 |
| scale-fail.A.3.mp3 | 0.24 | 41 | 0.09 | 0 | 0 |
| scale-fail.B.3.mp3 | 0.13 | 39 | 0.07 | 0 | 0 |
| scale-hit.A.1.mp3 | 0.25 | 52 | 0.11 | 1 | 0 |
| scale-hit.B.1.mp3 | 0.21 | 52 | 0.11 | 0 | 0 |
| shield-collapse.B.3.mp3 | 0.21 | 15 | 0.0 | 1 | 1 |
| shield-hit.B.3.mp3 | 0.0 | - | 0.0 | 10 | 4 |
| shield-overload.A.1.mp3 | 0.53 | 51 | 0.12 | 0 | 0 |
| shield-overload.A.3.mp3 | 0.25 | 60 | 0.07 | 47 | 5 |
| shield-overload.B.3.mp3 | 0.0 | - | 0.0 | 52 | 1 |
| shield-return.A.1.mp3 | 0.35 | 36 | 0.08 | 0 | 0 |
| shield-return.B.1.mp3 | 0.22 | 37 | 0.1 | 0 | 0 |
| ship-collision.A.1.mp3 | 0.18 | 15 | 0.06 | 1 | 0 |
| ship-collision.B.1.mp3 | 0.0 | - | 0.0 | 0 | 0 |
| ship-death.A.1.mp3 | 0.2 | 34 | 0.11 | 0 | 0 |
| silent-seal.A.2.mp3 | 0.0 | - | 0.0 | 6 | 1 |
| silent-seal.A.3.mp3 | 0.26 | 54 | 0.11 | 0 | 0 |
| silent-seal.B.3.mp3 | 0.22 | 55 | 0.12 | 0 | 0 |
| space-fold.A.3.mp3 | 0.12 | 26 | 0.0 | 0 | 0 |
| space-fold.B.3.mp3 | 0.15 | 21 | 0.0 | 0 | 0 |
| spine-railgun.A.1.mp3 | 0.51 | 52 | 0.13 | 0 | 0 |
| spine-railgun.A.3.mp3 | 0.12 | 30 | 0.03 | 0 | 0 |
| spine-railgun.B.3.mp3 | 0.48 | 26 | 0.08 | 0 | 0 |
| tether-strain.A.1.mp3 | 0.49 | 53 | 0.11 | 0 | 0 |
| tether-strain.A.2.mp3 | 0.35 | 38 | 0.12 | 0 | 0 |
| tether-strain.B.1.mp3 | 0.51 | 53 | 0.09 | 0 | 0 |
| tether-strain.B.2.mp3 | 0.15 | 58 | 0.12 | 0 | 0 |
| ui-fitted.A.3.mp3 | 0.17 | 47 | 0.1 | 0 | 0 |
| ui-fitted.B.3.mp3 | 0.17 | 47 | 0.1 | 0 | 0 |
| ui-removed.A.3.mp3 | 0.26 | 50 | 0.08 | 0 | 0 |
| ui-research.A.1.mp3 | 0.2 | 36 | 0.08 | 0 | 0 |
| ui-research.A.3.mp3 | 0.16 | 41 | 0.09 | 0 | 0 |
| ui-research.B.1.mp3 | 0.14 | 36 | 0.06 | 0 | 0 |
| ui-warning.B.2.mp3 | 0.0 | - | 0.0 | 25 | 6 |
| weld.A.1.mp3 | 0.0 | - | 0.0 | 27 | 7 |
| weld.A.2.mp3 | 0.17 | 16 | 0.0 | 23 | 6 |
| weld.B.2.mp3 | 0.0 | - | 0.0 | 8 | 5 |
| weld.B.3.mp3 | 0.01 | 38 | 0.01 | 12 | 3 |
| xenoform-attack.A.1.mp3 | 0.0 | - | 0.0 | 10 | 2 |
| xenoform-attack.A.2.mp3 | 0.18 | 29 | 0.07 | 1 | 1 |
| xenoform-attack.A.3.mp3 | 0.25 | 56 | 0.1 | 67 | 3 |
| xenoform-attack.B.1.mp3 | 0.22 | 50 | 0.12 | 3 | 1 |
| xenoform-attack.B.2.mp3 | 0.21 | 26 | 0.04 | 0 | 0 |
| xenoform-attack.B.3.mp3 | 0.23 | 55 | 0.11 | 85 | 2 |
| xenoform-presence.A.3.mp3 | 0.13 | 30 | 0.07 | 0 | 0 |
| xenoform-presence.B.3.mp3 | 0.14 | 52 | 0.08 | 0 | 0 |
| xenoform-take.A.3.mp3 | 0.45 | 42 | 0.12 | 0 | 0 |
| xenoform-take.B.3.mp3 | 0.34 | 35 | 0.08 | 0 | 0 |

## Group 1: seven elements, beds, armor hit

| file | s | kB | peak dBFS | loud LUFS | clipped | buzz | at Hz | grains |
|---|---|---|---|---|---|---|---|---|
| armor-hit-new.A.1.mp3 | 0.68 | 6 | -3.0 | -14.5 | 0 | 0.0 | - | 0 |
| armor-hit-new.B.1.mp3 | 0.87 | 13 | -1.9 | -12.5 | 0 | 0.0 | - | 0 |
| bed-console.A.1.mp3 | 11.01 | 89 | -19.0 | -25.4 | 0 | 0.0 | - | 0 |
| bed-console.A.2.mp3 | 11.01 | 89 | -16.5 | -25.4 | 0 | 0.0 | - | 0 |
| bed-console.A.3.mp3 | 11.01 | 89 | -19.5 | -25.4 | 0 | 0.0 | - | 0 |
| bed-console.B.1.mp3 | 11.01 | 155 | -17.6 | -23.5 | 0 | 0.0 | - | 1 |
| bed-console.B.2.mp3 | 11.01 | 155 | -15.7 | -23.4 | 0 | 0.0 | - | 0 |
| bed-console.B.3.mp3 | 11.01 | 155 | -17.8 | -23.4 | 0 | 0.0 | - | 0 |
| bed-far.A.1.mp3 | 15.01 | 121 | -21.1 | -25.4 | 0 | 0.0 | - | 0 |
| bed-far.A.2.mp3 | 15.01 | 121 | -17.9 | -25.4 | 0 | 0.0 | - | 0 |
| bed-far.A.3.mp3 | 15.01 | 121 | -17.1 | -25.4 | 0 | 0.0 | - | 0 |
| bed-far.B.1.mp3 | 15.01 | 211 | -17.8 | -23.4 | 0 | 0.0 | - | 3 |
| bed-far.B.2.mp3 | 15.01 | 211 | -16.7 | -23.4 | 0 | 0.0 | - | 0 |
| bed-far.B.3.mp3 | 15.01 | 211 | -17.3 | -23.4 | 0 | 0.0 | - | 0 |
| bed-ship.A.1.mp3 | 13.01 | 104 | -17.4 | -25.4 | 0 | 0.0 | - | 0 |
| bed-ship.A.2.mp3 | 13.01 | 104 | -16.7 | -25.4 | 0 | 0.0 | - | 0 |
| bed-ship.A.3.mp3 | 13.01 | 104 | -16.3 | -25.4 | 0 | 0.0 | - | 0 |
| bed-ship.B.1.mp3 | 13.01 | 183 | -15.1 | -23.4 | 0 | 0.0 | - | 6 |
| bed-ship.B.2.mp3 | 13.01 | 183 | -14.5 | -23.4 | 0 | 0.0 | - | 5 |
| bed-ship.B.3.mp3 | 13.01 | 183 | -14.7 | -23.4 | 0 | 0.0 | - | 0 |
| dock.A.1.mp3 | 1.09 | 9 | -14.7 | -21.4 | 0 | 0.06 | 16 | 0 |
| dock.A.2.mp3 | 0.59 | 5 | -5.6 | -21.4 | 0 | 0.0 | - | 0 |
| dock.A.3.mp3 | 0.36 | 3 | -8.7 | -21.5 | 0 | 0.0 | - | 0 |
| dock.A.4.mp3 | 0.81 | 7 | -20.0 | -21.5 | 0 | 0.0 | - | 0 |
| dock.A.5.mp3 | 1.79 | 15 | -14.6 | -21.4 | 0 | 0.0 | 15 | 2 |
| dock.A.6.mp3 | 0.84 | 7 | -4.0 | -21.5 | 0 | 0.0 | - | 0 |
| dock.A.7.mp3 | 1.19 | 10 | -16.9 | -21.4 | 0 | 0.0 | - | 0 |
| dock.A.8.mp3 | 1.61 | 13 | -11.4 | -21.4 | 0 | 0.0 | - | 0 |
| dock.A.9.mp3 | 2.01 | 17 | -15.8 | -21.4 | 0 | 0.01 | 47 | 0 |
| dock.B.1.mp3 | 1.05 | 15 | -8.1 | -19.4 | 0 | 0.05 | 16 | 0 |
| dock.B.2.mp3 | 1.61 | 24 | -10.3 | -19.4 | 0 | 0.0 | - | 0 |
| dock.B.3.mp3 | 0.71 | 11 | -6.9 | -19.4 | 0 | 0.0 | - | 0 |
| dock.B.4.mp3 | 1.62 | 24 | -17.4 | -19.4 | 0 | 0.0 | 15 | 0 |
| dock.B.5.mp3 | 2.33 | 33 | -13.6 | -19.4 | 0 | 0.0 | - | 0 |
| dock.B.6.mp3 | 1.52 | 22 | -4.9 | -19.4 | 0 | 0.0 | - | 0 |
| dock.B.7.mp3 | 1.85 | 27 | -14.3 | -19.4 | 0 | 0.06 | 16 | 0 |
| dock.B.8.mp3 | 1.82 | 26 | -12.6 | -19.4 | 0 | 0.0 | - | 0 |
| dock.B.9.mp3 | 2.55 | 37 | -16.6 | -19.4 | 0 | 0.01 | 60 | 0 |
| hex.A.1.mp3 | 2.85 | 23 | -18.2 | -20.4 | 0 | 0.0 | 15 | 0 |
| hex.A.2.mp3 | 1.7 | 14 | -12.4 | -20.4 | 0 | 0.0 | - | 4 |
| hex.A.3.mp3 | 1.85 | 15 | -13.4 | -20.5 | 0 | 0.0 | - | 0 |
| hex.A.4.mp3 | 1.61 | 13 | -16.6 | -20.4 | 0 | 0.0 | 20 | 0 |
| hex.A.5.mp3 | 1.51 | 12 | -16.1 | -20.4 | 0 | 0.0 | - | 0 |
| hex.A.6.mp3 | 2.61 | 21 | -15.2 | -20.4 | 0 | 0.02 | 41 | 0 |
| hex.A.7.mp3 | 2.65 | 22 | -12.0 | -20.4 | 0 | 0.01 | 34 | 0 |
| hex.A.8.mp3 | 1.9 | 16 | -17.9 | -20.5 | 0 | 0.0 | - | 0 |
| hex.A.9.mp3 | 1.76 | 15 | -12.0 | -20.4 | 0 | 0.0 | - | 0 |
| hex.B.1.mp3 | 2.9 | 41 | -14.0 | -18.4 | 0 | 0.0 | 16 | 0 |
| hex.B.2.mp3 | 1.86 | 27 | -11.1 | -18.4 | 0 | 0.0 | - | 0 |
| hex.B.3.mp3 | 2.1 | 30 | -13.4 | -18.4 | 0 | 0.08 | 15 | 0 |
| hex.B.4.mp3 | 1.98 | 29 | -7.6 | -18.4 | 0 | 0.0 | - | 0 |
| hex.B.5.mp3 | 1.6 | 23 | -9.0 | -18.4 | 0 | 0.01 | 15 | 0 |
| hex.B.6.mp3 | 2.83 | 40 | -12.4 | -18.4 | 0 | 0.03 | 41 | 0 |
| hex.B.7.mp3 | 2.91 | 42 | -11.7 | -18.4 | 0 | 0.0 | 36 | 0 |
| hex.B.8.mp3 | 2.21 | 32 | -15.7 | -18.4 | 0 | 0.04 | 20 | 0 |
| hex.B.9.mp3 | 2.33 | 34 | -9.4 | -18.4 | 0 | 0.0 | - | 0 |
| hub.A.1.mp3 | 1.13 | 9 | -14.3 | -22.4 | 0 | 0.0 | - | 0 |
| hub.A.2.mp3 | 1.16 | 10 | -20.7 | -22.4 | 0 | 0.0 | 16 | 0 |
| hub.A.3.mp3 | 0.91 | 8 | -13.2 | -22.4 | 0 | 0.0 | - | 0 |
| hub.A.4.mp3 | 0.91 | 8 | -14.7 | -22.5 | 0 | 0.0 | - | 1 |
| hub.A.5.mp3 | 0.96 | 8 | -14.5 | -22.4 | 0 | 0.0 | - | 0 |
| hub.A.6.mp3 | 0.93 | 8 | -16.4 | -22.4 | 0 | 0.0 | - | 0 |
| hub.A.7.mp3 | 1.01 | 8 | -18.2 | -22.4 | 0 | 0.0 | - | 0 |
| hub.A.8.mp3 | 1.31 | 11 | -17.6 | -22.5 | 0 | 0.0 | - | 2 |
| hub.A.9.mp3 | 0.87 | 8 | -19.2 | -22.4 | 0 | 0.0 | - | 0 |
| hub.B.1.mp3 | 1.07 | 16 | -12.1 | -20.4 | 0 | 0.0 | - | 0 |
| hub.B.2.mp3 | 1.28 | 19 | -16.9 | -20.4 | 0 | 0.01 | 15 | 0 |
| hub.B.3.mp3 | 1.11 | 16 | -12.9 | -20.4 | 0 | 0.0 | - | 0 |
| hub.B.4.mp3 | 0.91 | 13 | -12.3 | -20.4 | 0 | 0.0 | - | 0 |
| hub.B.5.mp3 | 0.96 | 14 | -14.2 | -20.4 | 0 | 0.04 | 16 | 0 |
| hub.B.6.mp3 | 1.21 | 18 | -9.0 | -20.4 | 0 | 0.0 | - | 0 |
| hub.B.7.mp3 | 1.21 | 18 | -18.8 | -20.4 | 0 | 0.01 | 15 | 0 |
| hub.B.8.mp3 | 1.47 | 22 | -15.5 | -20.4 | 0 | 0.0 | - | 0 |
| hub.B.9.mp3 | 1.11 | 16 | -13.1 | -20.4 | 0 | 0.0 | - | 0 |
| map.A.1.mp3 | 2.9 | 24 | -16.4 | -20.4 | 0 | 0.0 | 15 | 0 |
| map.A.2.mp3 | 1.28 | 11 | -14.0 | -20.4 | 0 | 0.0 | - | 0 |
| map.A.3.mp3 | 3.41 | 28 | -12.6 | -20.4 | 0 | 0.0 | - | 0 |
| map.A.4.mp3 | 0.36 | 3 | -7.8 | -20.4 | 0 | 0.0 | - | 1 |
| map.A.5.mp3 | 2.46 | 20 | -17.3 | -20.4 | 0 | 0.0 | - | 0 |
| map.A.6.mp3 | 1.76 | 15 | -9.0 | -20.4 | 0 | 0.0 | - | 0 |
| map.A.7.mp3 | 2.57 | 21 | -17.9 | -20.4 | 0 | 0.0 | 15 | 0 |
| map.A.8.mp3 | 1.71 | 14 | -13.2 | -20.4 | 0 | 0.0 | - | 0 |
| map.A.9.mp3 | 2.62 | 22 | -15.1 | -20.4 | 0 | 0.02 | 54 | 0 |
| map.B.1.mp3 | 3.21 | 46 | -15.9 | -18.4 | 0 | 0.0 | 15 | 0 |
| map.B.2.mp3 | 1.43 | 21 | -11.1 | -18.4 | 0 | 0.02 | 15 | 0 |
| map.B.3.mp3 | 3.49 | 50 | -11.0 | -18.4 | 0 | 0.0 | - | 0 |
| map.B.4.mp3 | 0.72 | 11 | -3.5 | -18.5 | 0 | 0.0 | - | 0 |
| map.B.5.mp3 | 2.58 | 37 | -14.6 | -18.4 | 0 | 0.01 | 26 | 0 |
| map.B.6.mp3 | 2.05 | 30 | -7.4 | -18.4 | 0 | 0.0 | - | 0 |
| map.B.7.mp3 | 2.91 | 42 | -13.7 | -18.4 | 0 | 0.03 | 20 | 0 |
| map.B.8.mp3 | 2.21 | 32 | -11.4 | -18.4 | 0 | 0.0 | - | 0 |
| map.B.9.mp3 | 3.07 | 44 | -11.9 | -18.4 | 0 | 0.04 | 54 | 0 |
| planets.A.1.mp3 | 5.42 | 44 | -15.3 | -20.4 | 0 | 0.0 | - | 0 |
| planets.A.2.mp3 | 2.21 | 18 | -9.6 | -20.4 | 0 | 0.0 | - | 2 |
| planets.A.3.mp3 | 0.87 | 8 | -6.8 | -20.4 | 0 | 0.0 | - | 0 |
| planets.A.4.mp3 | 4.5 | 36 | -11.5 | -20.4 | 0 | 0.0 | - | 0 |
| planets.A.5.mp3 | 6.48 | 52 | -13.3 | -20.5 | 0 | 0.0 | - | 6 |
| planets.A.6.mp3 | 3.0 | 24 | -12.2 | -20.4 | 0 | 0.0 | - | 0 |
| planets.A.7.mp3 | 4.84 | 39 | -13.9 | -20.4 | 0 | 0.0 | - | 0 |
| planets.A.8.mp3 | 5.45 | 44 | -11.6 | -20.4 | 0 | 0.0 | - | 1 |
| planets.A.9.mp3 | 4.02 | 33 | -16.7 | -20.4 | 0 | 0.02 | 35 | 0 |
| planets.B.1.mp3 | 5.74 | 81 | -12.3 | -17.4 | 0 | 0.0 | - | 0 |
| planets.B.2.mp3 | 2.21 | 32 | -8.6 | -17.5 | 0 | 0.0 | - | 3 |
| planets.B.3.mp3 | 1.3 | 19 | -3.0 | -17.5 | 0 | 0.0 | - | 0 |
| planets.B.4.mp3 | 4.48 | 64 | -8.2 | -17.4 | 0 | 0.0 | - | 1 |
| planets.B.5.mp3 | 6.78 | 96 | -11.8 | -17.5 | 0 | 0.0 | - | 1 |
| planets.B.6.mp3 | 2.96 | 42 | -9.5 | -17.5 | 0 | 0.0 | - | 0 |
| planets.B.7.mp3 | 4.94 | 70 | -8.9 | -17.4 | 0 | 0.0 | - | 0 |
| planets.B.8.mp3 | 5.61 | 79 | -10.3 | -17.4 | 0 | 0.0 | - | 1 |
| planets.B.9.mp3 | 4.32 | 62 | -11.4 | -17.4 | 0 | 0.02 | 17 | 0 |
| sky.A.1.mp3 | 5.89 | 48 | -14.9 | -21.5 | 0 | 0.0 | - | 2 |
| sky.A.2.mp3 | 5.45 | 44 | -13.6 | -21.4 | 0 | 0.0 | - | 3 |
| sky.A.3.mp3 | 3.49 | 28 | -16.4 | -21.4 | 0 | 0.0 | 17 | 0 |
| sky.A.4.mp3 | 5.98 | 48 | -16.3 | -21.4 | 0 | 0.0 | - | 5 |
| sky.A.5.mp3 | 5.18 | 42 | -11.3 | -21.4 | 0 | 0.0 | - | 0 |
| sky.A.6.mp3 | 6.68 | 54 | -11.5 | -21.4 | 0 | 0.0 | - | 0 |
| sky.A.7.mp3 | 5.51 | 45 | -13.6 | -21.4 | 0 | 0.0 | - | 3 |
| sky.A.8.mp3 | 2.42 | 20 | -16.1 | -21.4 | 0 | 0.0 | - | 1 |
| sky.A.9.mp3 | 4.37 | 36 | -17.4 | -21.4 | 0 | 0.02 | 15 | 0 |
| sky.B.1.mp3 | 6.01 | 85 | -12.6 | -18.4 | 0 | 0.0 | - | 0 |
| sky.B.2.mp3 | 5.5 | 78 | -12.8 | -18.5 | 0 | 0.0 | - | 5 |
| sky.B.3.mp3 | 3.95 | 56 | -15.8 | -18.4 | 0 | 0.05 | 15 | 0 |
| sky.B.4.mp3 | 5.97 | 84 | -12.6 | -18.4 | 0 | 0.0 | - | 3 |
| sky.B.5.mp3 | 5.36 | 76 | -10.0 | -18.4 | 0 | 0.0 | - | 0 |
| sky.B.6.mp3 | 6.76 | 95 | -11.2 | -18.4 | 0 | 0.0 | - | 0 |
| sky.B.7.mp3 | 5.51 | 78 | -12.1 | -18.4 | 0 | 0.0 | - | 0 |
| sky.B.8.mp3 | 2.83 | 40 | -12.3 | -18.4 | 0 | 0.0 | - | 0 |
| sky.B.9.mp3 | 4.57 | 65 | -13.9 | -18.4 | 0 | 0.02 | 15 | 0 |
| wild.A.1.mp3 | 4.47 | 36 | -14.1 | -21.6 | 0 | 0.0 | - | 3 |
| wild.A.2.mp3 | 4.74 | 38 | -17.1 | -21.4 | 0 | 0.02 | 15 | 0 |
| wild.A.3.mp3 | 4.88 | 40 | -17.4 | -21.5 | 0 | 0.0 | - | 2 |
| wild.A.4.mp3 | 3.84 | 31 | -13.2 | -21.4 | 0 | 0.0 | - | 0 |
| wild.A.5.mp3 | 5.87 | 47 | -11.4 | -21.4 | 0 | 0.0 | - | 0 |
| wild.A.6.mp3 | 4.62 | 37 | -12.6 | -21.4 | 0 | 0.0 | - | 1 |
| wild.A.7.mp3 | 3.51 | 29 | -16.4 | -21.4 | 0 | 0.0 | - | 7 |
| wild.A.8.mp3 | 6.41 | 52 | -15.3 | -21.4 | 0 | 0.0 | - | 0 |
| wild.A.9.mp3 | 4.54 | 37 | -16.9 | -21.4 | 0 | 0.0 | - | 0 |
| wild.B.1.mp3 | 4.48 | 64 | -11.7 | -18.4 | 0 | 0.0 | - | 5 |
| wild.B.2.mp3 | 5.26 | 74 | -14.4 | -18.4 | 0 | 0.03 | 15 | 0 |
| wild.B.3.mp3 | 4.93 | 70 | -13.4 | -18.5 | 0 | 0.02 | 59 | 0 |
| wild.B.4.mp3 | 4.01 | 57 | -12.1 | -18.4 | 0 | 0.0 | - | 0 |
| wild.B.5.mp3 | 5.91 | 84 | -11.0 | -18.4 | 0 | 0.0 | - | 1 |
| wild.B.6.mp3 | 4.61 | 66 | -9.9 | -18.4 | 0 | 0.0 | - | 0 |
| wild.B.7.mp3 | 3.66 | 52 | -12.3 | -18.4 | 0 | 0.0 | - | 0 |
| wild.B.8.mp3 | 6.46 | 91 | -13.2 | -18.4 | 0 | 0.04 | 15 | 0 |
| wild.B.9.mp3 | 4.74 | 67 | -11.6 | -18.4 | 0 | 0.0 | - | 3 |

## Group 2: The Congress

| file | s | kB | peak dBFS | loud LUFS | clipped | buzz | at Hz | grains |
|---|---|---|---|---|---|---|---|---|
| congress-bodies.A.1.mp3 | 4.43 | 36 | -7.8 | -18.4 | 0 | 0.0 | - | 0 |
| congress-bodies.A.2.mp3 | 3.24 | 27 | -10.2 | -18.4 | 0 | 0.08 | 16 | 0 |
| congress-bodies.A.3.mp3 | 1.12 | 9 | -12.1 | -18.4 | 0 | 0.0 | - | 0 |
| congress-bodies.B.1.mp3 | 4.46 | 63 | -4.4 | -16.5 | 0 | 0.0 | - | 0 |
| congress-bodies.B.2.mp3 | 3.25 | 46 | -6.9 | -16.4 | 0 | 0.07 | 17 | 0 |
| congress-bodies.B.3.mp3 | 1.96 | 28 | -6.3 | -16.4 | 0 | 0.0 | - | 0 |
| congress-charge.A.1.mp3 | 2.71 | 22 | -12.0 | -18.4 | 0 | 0.0 | - | 1 |
| congress-charge.A.2.mp3 | 2.71 | 22 | -10.3 | -18.4 | 0 | 0.05 | 58 | 0 |
| congress-charge.A.3.mp3 | 2.71 | 22 | -14.6 | -18.4 | 0 | 0.0 | 16 | 0 |
| congress-charge.B.1.mp3 | 2.71 | 39 | -11.6 | -16.4 | 0 | 0.0 | - | 0 |
| congress-charge.B.2.mp3 | 2.71 | 39 | -10.9 | -16.4 | 0 | 0.0 | 15 | 0 |
| congress-charge.B.3.mp3 | 2.71 | 39 | -11.3 | -16.4 | 0 | 0.01 | 19 | 0 |
| congress-dock.A.1.mp3 | 3.74 | 30 | -11.3 | -18.4 | 0 | 0.01 | 19 | 0 |
| congress-dock.A.2.mp3 | 4.43 | 36 | -11.6 | -18.4 | 0 | 0.0 | - | 1 |
| congress-dock.A.3.mp3 | 2.82 | 23 | -14.5 | -18.4 | 0 | 0.02 | 15 | 0 |
| congress-dock.B.1.mp3 | 3.88 | 55 | -9.5 | -16.4 | 0 | 0.01 | 15 | 0 |
| congress-dock.B.2.mp3 | 4.61 | 65 | -8.5 | -16.4 | 0 | 0.0 | - | 4 |
| congress-dock.B.3.mp3 | 2.83 | 40 | -11.7 | -16.4 | 0 | 0.0 | - | 0 |
| congress-drive.A.1.mp3 | 8.01 | 65 | -14.2 | -20.4 | 0 | 0.0 | - | 0 |
| congress-drive.A.2.mp3 | 8.01 | 65 | -10.6 | -20.4 | 0 | 0.0 | - | 0 |
| congress-drive.A.3.mp3 | 8.01 | 65 | -12.4 | -20.4 | 0 | 0.0 | - | 4 |
| congress-drive.B.1.mp3 | 8.01 | 113 | -10.8 | -18.4 | 0 | 0.0 | - | 6 |
| congress-drive.B.2.mp3 | 8.01 | 113 | -10.6 | -18.4 | 0 | 0.0 | - | 0 |
| congress-drive.B.3.mp3 | 8.01 | 113 | -9.5 | -18.4 | 0 | 0.0 | - | 2 |
| congress-pulse.A.1.mp3 | 1.83 | 15 | -6.3 | -14.4 | 0 | 0.07 | 15 | 0 |
| congress-pulse.A.2.mp3 | 2.49 | 20 | -7.0 | -14.4 | 0 | 0.0 | - | 0 |
| congress-pulse.A.3.mp3 | 2.25 | 18 | -5.9 | -14.4 | 0 | 0.09 | 16 | 0 |
| congress-pulse.B.1.mp3 | 2.06 | 30 | -3.7 | -12.3 | 0 | 0.0 | - | 0 |
| congress-pulse.B.2.mp3 | 2.41 | 35 | -3.0 | -12.4 | 0 | 0.0 | - | 0 |
| congress-pulse.B.3.mp3 | 2.36 | 34 | -3.0 | -12.4 | 0 | 0.07 | 17 | 0 |
| congress-relay.A.1.mp3 | 1.75 | 14 | -12.1 | -19.4 | 0 | 0.02 | 15 | 0 |
| congress-relay.A.2.mp3 | 1.41 | 12 | -13.4 | -19.4 | 0 | 0.0 | - | 0 |
| congress-relay.A.3.mp3 | 2.16 | 18 | -13.8 | -19.4 | 0 | 0.01 | 15 | 0 |
| congress-relay.B.1.mp3 | 1.93 | 28 | -13.5 | -17.4 | 0 | 0.0 | 16 | 0 |
| congress-relay.B.2.mp3 | 1.91 | 28 | -10.1 | -17.4 | 0 | 0.01 | 24 | 0 |
| congress-relay.B.3.mp3 | 2.34 | 34 | -13.3 | -17.4 | 0 | 0.07 | 15 | 0 |
| congress-shot.A.1.mp3 | 1.27 | 11 | -4.0 | -13.4 | 0 | 0.0 | - | 0 |
| congress-shot.A.2.mp3 | 1.74 | 14 | -3.2 | -13.4 | 0 | 0.0 | - | 0 |
| congress-shot.A.3.mp3 | 1.83 | 15 | -8.0 | -13.4 | 0 | 0.02 | 53 | 2 |
| congress-shot.B.1.mp3 | 1.83 | 27 | -1.9 | -11.5 | 0 | 0.0 | - | 0 |
| congress-shot.B.2.mp3 | 2.03 | 29 | -2.0 | -11.5 | 0 | 0.0 | - | 0 |
| congress-shot.B.3.mp3 | 2.5 | 36 | -5.0 | -11.4 | 0 | 0.03 | 46 | 0 |
| congress-slit.A.1.mp3 | 1.29 | 11 | -12.9 | -18.4 | 0 | 0.0 | - | 1 |
| congress-slit.A.2.mp3 | 1.31 | 11 | -14.9 | -18.4 | 0 | 0.0 | - | 1 |
| congress-slit.A.3.mp3 | 2.21 | 18 | -12.7 | -18.4 | 0 | 0.04 | 21 | 0 |
| congress-slit.B.1.mp3 | 1.78 | 26 | -10.1 | -16.4 | 0 | 0.0 | - | 0 |
| congress-slit.B.2.mp3 | 1.5 | 22 | -11.3 | -16.5 | 0 | 0.0 | - | 1 |
| congress-slit.B.3.mp3 | 2.29 | 33 | -10.4 | -16.4 | 0 | 0.04 | 15 | 0 |
| congress-weapon.A.1.mp3 | 5.55 | 45 | -3.0 | -13.3 | 0 | 0.11 | 16 | 0 |
| congress-weapon.A.2.mp3 | 5.57 | 45 | -3.3 | -13.4 | 0 | 0.0 | - | 0 |
| congress-weapon.A.3.mp3 | 5.49 | 44 | -6.6 | -13.4 | 0 | 0.03 | 53 | 0 |
| congress-weapon.B.1.mp3 | 5.83 | 83 | -1.8 | -11.5 | 0 | 0.0 | - | 1 |
| congress-weapon.B.2.mp3 | 5.85 | 83 | -1.6 | -11.5 | 0 | 0.0 | - | 0 |
| congress-weapon.B.3.mp3 | 5.77 | 82 | -5.5 | -11.4 | 0 | 0.12 | 15 | 0 |

## Group 3: fighters, machines, lids of the Navy

Made by `tools/music/westerlund_sfx_crews.py`. Fighter versions: 1 a pilot, 2 robots, 3 machine bodies, 4 a living brood.

| file | s | kB | peak dBFS | loud LUFS | clipped | buzz | at Hz | grains |
|---|---|---|---|---|---|---|---|---|
| crew-laser.A.1.mp3 | 6.01 | 49 | -13.6 | -20.4 | 0 | 0.0 | - | 0 |
| crew-laser.A.2.mp3 | 6.01 | 49 | -16.1 | -20.4 | 0 | 0.0 | - | 2 |
| crew-laser.A.3.mp3 | 6.01 | 49 | -12.1 | -20.4 | 0 | 0.0 | - | 6 |
| crew-laser.B.1.mp3 | 6.01 | 85 | -10.8 | -18.4 | 0 | 0.0 | - | 0 |
| crew-laser.B.2.mp3 | 6.01 | 85 | -12.9 | -18.4 | 0 | 0.0 | - | 2 |
| crew-laser.B.3.mp3 | 6.01 | 85 | -11.5 | -18.4 | 0 | 0.0 | - | 2 |
| fighter-landing.A.1.mp3 | 2.23 | 18 | -11.7 | -17.4 | 0 | 0.0 | - | 0 |
| fighter-landing.A.2.mp3 | 2.6 | 21 | -11.8 | -17.4 | 0 | 0.05 | 60 | 0 |
| fighter-landing.A.3.mp3 | 2.54 | 21 | -11.8 | -17.4 | 0 | 0.08 | 15 | 0 |
| fighter-landing.A.4.mp3 | 2.78 | 23 | -7.7 | -17.4 | 0 | 0.0 | - | 0 |
| fighter-landing.B.1.mp3 | 2.77 | 40 | -5.9 | -15.4 | 0 | 0.0 | - | 0 |
| fighter-landing.B.2.mp3 | 2.83 | 40 | -9.2 | -15.4 | 0 | 0.0 | - | 0 |
| fighter-landing.B.3.mp3 | 2.82 | 40 | -11.3 | -15.4 | 0 | 0.08 | 15 | 0 |
| fighter-landing.B.4.mp3 | 2.8 | 40 | -4.7 | -15.4 | 0 | 0.0 | - | 0 |
| fighter-launch.A.1.mp3 | 2.55 | 21 | -9.3 | -16.4 | 0 | 0.0 | - | 1 |
| fighter-launch.A.2.mp3 | 2.38 | 20 | -12.2 | -16.4 | 0 | 0.0 | - | 2 |
| fighter-launch.A.3.mp3 | 2.49 | 20 | -10.9 | -16.4 | 0 | 0.1 | 18 | 2 |
| fighter-launch.A.4.mp3 | 2.73 | 22 | -9.1 | -16.5 | 0 | 0.0 | - | 0 |
| fighter-launch.B.1.mp3 | 2.75 | 39 | -4.7 | -13.4 | 0 | 0.0 | - | 0 |
| fighter-launch.B.2.mp3 | 2.57 | 37 | -6.9 | -13.4 | 0 | 0.0 | - | 0 |
| fighter-launch.B.3.mp3 | 2.6 | 37 | -7.2 | -13.4 | 0 | 0.1 | 17 | 1 |
| fighter-launch.B.4.mp3 | 2.77 | 40 | -5.2 | -13.4 | 0 | 0.0 | - | 0 |
| fighter-pass.A.1.mp3 | 1.68 | 14 | -8.8 | -17.4 | 0 | 0.0 | - | 0 |
| fighter-pass.A.2.mp3 | 1.52 | 13 | -7.8 | -17.5 | 0 | 0.0 | - | 0 |
| fighter-pass.A.3.mp3 | 1.96 | 16 | -8.8 | -17.4 | 0 | 0.0 | - | 2 |
| fighter-pass.A.4.mp3 | 1.77 | 15 | -9.1 | -17.4 | 0 | 0.0 | - | 0 |
| fighter-pass.B.1.mp3 | 1.98 | 29 | -5.6 | -13.4 | 0 | 0.0 | - | 0 |
| fighter-pass.B.2.mp3 | 1.67 | 24 | -4.9 | -13.4 | 0 | 0.0 | - | 1 |
| fighter-pass.B.3.mp3 | 2.21 | 32 | -6.7 | -13.5 | 0 | 0.0 | - | 0 |
| fighter-pass.B.4.mp3 | 1.85 | 27 | -5.4 | -13.4 | 0 | 0.0 | - | 0 |
| fighter-swarm.A.1.mp3 | 4.22 | 34 | -7.3 | -15.5 | 0 | 0.0 | - | 5 |
| fighter-swarm.A.2.mp3 | 3.54 | 29 | -9.7 | -16.2 | 0 | 0.09 | 15 | 0 |
| fighter-swarm.A.3.mp3 | 4.12 | 33 | -6.6 | -15.5 | 0 | 0.0 | - | 1 |
| fighter-swarm.A.4.mp3 | 4.46 | 36 | -8.3 | -15.4 | 0 | 0.0 | - | 0 |
| fighter-swarm.B.1.mp3 | 4.31 | 61 | -4.0 | -12.4 | 0 | 0.0 | - | 2 |
| fighter-swarm.B.2.mp3 | 3.75 | 53 | -2.8 | -12.5 | 0 | 0.12 | 16 | 0 |
| fighter-swarm.B.3.mp3 | 4.38 | 62 | -7.2 | -12.4 | 0 | 0.0 | - | 0 |
| fighter-swarm.B.4.mp3 | 4.65 | 66 | -3.0 | -12.4 | 0 | 0.0 | - | 2 |
| legs-grip.A.1.mp3 | 2.35 | 19 | -5.5 | -16.4 | 0 | 0.04 | 17 | 0 |
| legs-grip.A.2.mp3 | 2.43 | 20 | -8.9 | -16.4 | 0 | 0.0 | 17 | 0 |
| legs-grip.A.3.mp3 | 2.12 | 17 | -8.9 | -16.4 | 0 | 0.0 | - | 0 |
| legs-grip.B.1.mp3 | 2.41 | 35 | -3.3 | -14.4 | 0 | 0.0 | - | 2 |
| legs-grip.B.2.mp3 | 2.43 | 35 | -4.4 | -14.4 | 0 | 0.04 | 15 | 0 |
| legs-grip.B.3.mp3 | 2.17 | 31 | -6.3 | -14.4 | 0 | 0.0 | - | 0 |
| module-torn.A.1.mp3 | 3.07 | 25 | -4.2 | -14.4 | 0 | 0.01 | 15 | 4 |
| module-torn.A.2.mp3 | 2.37 | 19 | -6.8 | -14.4 | 0 | 0.0 | 16 | 0 |
| module-torn.A.3.mp3 | 3.42 | 28 | -7.9 | -14.4 | 0 | 0.0 | - | 0 |
| module-torn.B.1.mp3 | 3.29 | 47 | -2.6 | -11.5 | 0 | 0.02 | 20 | 0 |
| module-torn.B.2.mp3 | 2.43 | 35 | -3.7 | -11.4 | 0 | 0.04 | 20 | 0 |
| module-torn.B.3.mp3 | 3.56 | 51 | -3.8 | -11.4 | 0 | 0.0 | - | 0 |
| navy-lid-open.A.1.mp3 | 2.68 | 22 | -11.7 | -17.4 | 0 | 0.0 | - | 0 |
| navy-lid-open.A.2.mp3 | 1.25 | 11 | -11.1 | -17.4 | 0 | 0.0 | - | 2 |
| navy-lid-open.A.3.mp3 | 3.26 | 27 | -11.1 | -17.4 | 0 | 0.07 | 48 | 0 |
| navy-lid-open.B.1.mp3 | 2.74 | 39 | -10.0 | -15.4 | 0 | 0.0 | - | 0 |
| navy-lid-open.B.2.mp3 | 1.81 | 26 | -9.8 | -15.4 | 0 | 0.0 | - | 0 |
| navy-lid-open.B.3.mp3 | 3.46 | 49 | -9.7 | -15.4 | 0 | 0.04 | 49 | 0 |
| navy-lid-shut.A.1.mp3 | 2.11 | 17 | -12.6 | -18.4 | 0 | 0.0 | - | 0 |
| navy-lid-shut.A.2.mp3 | 1.22 | 10 | -9.9 | -18.4 | 0 | 0.0 | - | 0 |
| navy-lid-shut.A.3.mp3 | 3.24 | 26 | -13.7 | -18.4 | 0 | 0.0 | - | 0 |
| navy-lid-shut.B.1.mp3 | 2.34 | 34 | -10.3 | -16.4 | 0 | 0.0 | - | 0 |
| navy-lid-shut.B.2.mp3 | 1.49 | 22 | -13.2 | -16.4 | 0 | 0.0 | - | 0 |
| navy-lid-shut.B.3.mp3 | 3.18 | 45 | -10.4 | -16.4 | 0 | 0.0 | - | 0 |

## Group 4: fight, guns, debris, intelligence, screens, UIC and ASI

Made by `tools/music/westerlund_sfx_orders.py` (its header names each version). The last column is the spectrum: share of the energy below 200 Hz, 200 to 2000 Hz, above 2000 Hz. ASI engines are quiet on purpose (about 12 dB below the other engines).

| file | s | kB | peak dBFS | loud LUFS | clipped | buzz | at Hz | grains | low/mid/high % |
|---|---|---|---|---|---|---|---|---|---|
| asi-alarm.A.1.mp3 | 0.85 | 7 | -17.2 | -20.7 | 0 | 0.11 | 15 | 0 | 0/100/0 |
| asi-alarm.A.2.mp3 | 0.75 | 7 | -16.8 | -20.4 | 0 | 0.0 | - | 0 | 1/99/0 |
| asi-alarm.A.3.mp3 | 1.21 | 10 | -13.5 | -20.4 | 0 | 0.0 | 16 | 0 | 0/100/0 |
| asi-alarm.B.1.mp3 | 0.85 | 13 | -16.6 | -18.7 | 0 | 0.0 | - | 0 | 0/100/0 |
| asi-alarm.B.2.mp3 | 0.75 | 11 | -13.3 | -18.4 | 0 | 0.0 | - | 0 | 49/51/0 |
| asi-alarm.B.3.mp3 | 1.21 | 18 | -11.4 | -18.4 | 0 | 0.0 | - | 0 | 12/88/0 |
| asi-engine.A.1.mp3 | 8.01 | 65 | -24.3 | -32.4 | 0 | 0.0 | - | 0 | 87/13/0 |
| asi-engine.A.2.mp3 | 1.91 | 16 | -30.5 | -32.4 | 0 | 0.07 | 34 | 0 | 63/37/0 |
| asi-engine.A.3.mp3 | 1.91 | 16 | -24.8 | -32.4 | 0 | 0.0 | - | 0 | 44/56/0 |
| asi-engine.B.1.mp3 | 8.01 | 113 | -23.3 | -30.4 | 0 | 0.0 | - | 0 | 88/12/0 |
| asi-engine.B.2.mp3 | 1.91 | 28 | -25.7 | -30.4 | 0 | 0.07 | 15 | 0 | 48/52/0 |
| asi-engine.B.3.mp3 | 1.91 | 28 | -22.9 | -30.4 | 0 | 0.0 | - | 1 | 53/47/0 |
| asi-weapon.A.1.mp3 | 0.63 | 6 | -3.0 | -12.5 | 0 | 0.0 | - | 0 | 73/27/0 |
| asi-weapon.A.2.mp3 | 1.76 | 15 | -5.0 | -12.4 | 0 | 0.0 | - | 0 | 58/42/0 |
| asi-weapon.A.3.mp3 | 0.96 | 8 | -2.9 | -12.4 | 0 | 0.0 | - | 0 | 17/83/0 |
| asi-weapon.A.4.mp3 | 3.52 | 29 | -3.0 | -12.4 | 0 | 0.02 | 15 | 0 | 76/24/0 |
| asi-weapon.B.1.mp3 | 0.63 | 10 | -2.0 | -11.8 | 0 | 0.0 | - | 0 | 92/3/5 |
| asi-weapon.B.2.mp3 | 1.76 | 26 | -2.9 | -10.6 | 0 | 0.0 | - | 0 | 52/47/1 |
| asi-weapon.B.3.mp3 | 0.9 | 13 | -1.8 | -10.5 | 0 | 0.0 | - | 0 | 24/74/2 |
| asi-weapon.B.4.mp3 | 3.43 | 49 | -1.3 | -10.7 | 0 | 0.03 | 15 | 0 | 59/26/15 |
| debris-bounce.A.1.mp3 | 0.56 | 5 | -3.0 | -18.5 | 0 | 0.0 | - | 0 | 93/7/0 |
| debris-bounce.A.2.mp3 | 0.69 | 6 | -4.5 | -18.4 | 0 | 0.0 | - | 0 | 92/8/0 |
| debris-bounce.A.3.mp3 | 0.59 | 5 | -4.8 | -18.4 | 0 | 0.0 | - | 0 | 24/76/0 |
| debris-bounce.A.4.mp3 | 1.37 | 12 | -10.2 | -18.4 | 0 | 0.0 | - | 0 | 84/16/0 |
| debris-bounce.B.1.mp3 | 0.62 | 9 | -3.0 | -16.6 | 0 | 0.0 | - | 0 | 94/6/0 |
| debris-bounce.B.2.mp3 | 0.72 | 11 | -3.0 | -16.5 | 0 | 0.0 | - | 0 | 92/8/0 |
| debris-bounce.B.3.mp3 | 0.69 | 10 | -4.1 | -16.4 | 0 | 0.0 | - | 0 | 32/68/0 |
| debris-bounce.B.4.mp3 | 1.38 | 20 | -8.3 | -16.4 | 0 | 0.0 | - | 0 | 86/14/0 |
| defense-order.A.1.mp3 | 1.5 | 12 | -8.4 | -17.4 | 0 | 0.0 | - | 3 | 23/76/0 |
| defense-order.A.10.mp3 | 1.48 | 12 | -3.1 | -17.4 | 0 | 0.0 | - | 0 | 96/4/0 |
| defense-order.A.2.mp3 | 2.2 | 18 | -9.4 | -17.4 | 0 | 0.0 | - | 0 | 57/43/0 |
| defense-order.A.3.mp3 | 2.03 | 17 | -11.2 | -17.4 | 0 | 0.05 | 58 | 0 | 30/70/0 |
| defense-order.A.4.mp3 | 1.63 | 13 | -8.8 | -17.4 | 0 | 0.0 | - | 0 | 87/13/0 |
| defense-order.A.5.mp3 | 2.01 | 17 | -13.6 | -17.4 | 0 | 0.0 | - | 1 | 59/41/0 |
| defense-order.A.6.mp3 | 2.08 | 17 | -10.5 | -17.4 | 0 | 0.0 | - | 3 | 53/43/3 |
| defense-order.A.7.mp3 | 2.34 | 19 | -9.8 | -17.4 | 0 | 0.0 | - | 1 | 81/18/2 |
| defense-order.A.8.mp3 | 1.71 | 14 | -13.8 | -17.5 | 0 | 0.01 | 15 | 0 | 47/53/0 |
| defense-order.A.9.mp3 | 2.0 | 17 | -12.8 | -17.4 | 0 | 0.0 | - | 0 | 36/64/0 |
| defense-order.B.1.mp3 | 1.66 | 24 | -7.5 | -15.4 | 0 | 0.0 | - | 2 | 10/84/5 |
| defense-order.B.10.mp3 | 1.81 | 26 | -2.9 | -15.5 | 0 | 0.0 | - | 0 | 96/4/0 |
| defense-order.B.2.mp3 | 2.21 | 32 | -8.3 | -15.4 | 0 | 0.0 | - | 0 | 55/45/0 |
| defense-order.B.3.mp3 | 2.11 | 30 | -9.2 | -15.4 | 0 | 0.05 | 58 | 0 | 43/57/0 |
| defense-order.B.4.mp3 | 1.71 | 25 | -5.3 | -15.4 | 0 | 0.0 | - | 0 | 87/13/0 |
| defense-order.B.5.mp3 | 2.11 | 30 | -9.9 | -15.4 | 0 | 0.0 | - | 0 | 59/39/2 |
| defense-order.B.6.mp3 | 2.21 | 32 | -9.7 | -15.4 | 0 | 0.0 | - | 1 | 26/48/26 |
| defense-order.B.7.mp3 | 2.49 | 36 | -10.2 | -15.2 | 0 | 0.0 | - | 0 | 33/26/41 |
| defense-order.B.8.mp3 | 1.71 | 25 | -10.7 | -15.4 | 0 | 0.01 | 15 | 0 | 46/54/0 |
| defense-order.B.9.mp3 | 2.11 | 30 | -11.1 | -15.4 | 0 | 0.0 | - | 0 | 29/71/0 |
| fight-state.A.1.mp3 | 1.41 | 12 | -12.6 | -19.4 | 0 | 0.01 | 55 | 0 | 33/67/0 |
| fight-state.A.2.mp3 | 0.91 | 8 | -17.0 | -19.4 | 0 | 0.0 | 15 | 0 | 1/99/0 |
| fight-state.A.3.mp3 | 1.51 | 12 | -12.4 | -19.4 | 0 | 0.0 | - | 3 | 27/73/0 |
| fight-state.A.4.mp3 | 1.11 | 9 | -10.0 | -19.5 | 0 | 0.0 | - | 1 | 21/77/2 |
| fight-state.A.5.mp3 | 0.76 | 7 | -12.5 | -19.4 | 0 | 0.0 | - | 1 | 44/56/0 |
| fight-state.A.6.mp3 | 2.95 | 24 | -14.3 | -19.4 | 0 | 0.09 | 40 | 0 | 11/89/0 |
| fight-state.A.7.mp3 | 2.73 | 22 | -11.3 | -19.4 | 0 | 0.0 | - | 0 | 23/77/0 |
| fight-state.A.8.mp3 | 1.36 | 11 | -12.1 | -19.4 | 0 | 0.06 | 15 | 0 | 0/100/0 |
| fight-state.B.1.mp3 | 1.41 | 21 | -10.7 | -17.4 | 0 | 0.02 | 55 | 0 | 81/19/0 |
| fight-state.B.2.mp3 | 1.11 | 16 | -13.6 | -17.4 | 0 | 0.0 | 15 | 0 | 0/100/0 |
| fight-state.B.3.mp3 | 1.71 | 25 | -11.9 | -17.4 | 0 | 0.0 | - | 0 | 72/28/0 |
| fight-state.B.4.mp3 | 1.11 | 16 | -7.4 | -17.4 | 0 | 0.0 | - | 0 | 72/27/1 |
| fight-state.B.5.mp3 | 1.08 | 16 | -11.2 | -17.4 | 0 | 0.0 | - | 0 | 79/21/0 |
| fight-state.B.6.mp3 | 2.99 | 43 | -12.3 | -17.4 | 0 | 0.1 | 41 | 0 | 61/39/0 |
| fight-state.B.7.mp3 | 3.18 | 45 | -11.1 | -17.4 | 0 | 0.0 | - | 0 | 87/13/0 |
| fight-state.B.8.mp3 | 1.51 | 22 | -7.4 | -17.4 | 0 | 0.06 | 18 | 0 | 22/78/0 |
| gun-load.A.1.mp3 | 1.14 | 10 | -12.3 | -19.5 | 0 | 0.0 | - | 0 | 48/52/0 |
| gun-load.A.2.mp3 | 0.84 | 7 | -12.6 | -19.5 | 0 | 0.0 | - | 0 | 13/87/0 |
| gun-load.A.3.mp3 | 1.84 | 15 | -11.5 | -19.4 | 0 | 0.02 | 38 | 0 | 71/29/0 |
| gun-load.A.4.mp3 | 1.64 | 14 | -11.5 | -19.5 | 0 | 0.0 | - | 0 | 49/51/0 |
| gun-load.B.1.mp3 | 1.14 | 17 | -10.7 | -17.4 | 0 | 0.0 | - | 0 | 50/49/1 |
| gun-load.B.2.mp3 | 0.84 | 12 | -9.6 | -17.5 | 0 | 0.0 | - | 0 | 22/74/4 |
| gun-load.B.3.mp3 | 1.84 | 27 | -11.1 | -17.4 | 0 | 0.0 | - | 0 | 52/47/1 |
| gun-load.B.4.mp3 | 1.64 | 24 | -9.5 | -17.4 | 0 | 0.0 | - | 0 | 38/58/4 |
| intel-desk.A.1.mp3 | 0.73 | 6 | -12.4 | -20.3 | 0 | 0.0 | - | 0 | 1/94/5 |
| intel-desk.A.2.mp3 | 0.97 | 8 | -10.9 | -20.4 | 0 | 0.0 | - | 0 | 82/18/0 |
| intel-desk.A.3.mp3 | 1.21 | 10 | -15.3 | -20.5 | 0 | 0.06 | 20 | 0 | 44/56/0 |
| intel-desk.A.4.mp3 | 1.95 | 16 | -15.0 | -20.4 | 0 | 0.01 | 28 | 0 | 2/98/0 |
| intel-desk.B.1.mp3 | 0.91 | 13 | -9.3 | -18.5 | 0 | 0.0 | - | 0 | 14/71/14 |
| intel-desk.B.2.mp3 | 1.0 | 15 | -6.9 | -18.4 | 0 | 0.0 | - | 0 | 97/3/0 |
| intel-desk.B.3.mp3 | 1.41 | 21 | -12.3 | -18.4 | 0 | 0.11 | 19 | 0 | 83/17/0 |
| intel-desk.B.4.mp3 | 2.21 | 32 | -11.9 | -18.4 | 0 | 0.03 | 29 | 0 | 26/74/0 |
| screen-tap.A.1.mp3 | 0.46 | 4 | -12.5 | -22.5 | 0 | 0.0 | - | 0 | 75/25/0 |
| screen-tap.A.2.mp3 | 0.78 | 7 | -11.0 | -22.5 | 0 | 0.0 | - | 0 | 5/95/0 |
| screen-tap.A.3.mp3 | 0.41 | 4 | -11.4 | -22.4 | 0 | 0.0 | - | 0 | 3/97/0 |
| screen-tap.A.4.mp3 | 0.61 | 5 | -14.2 | -22.4 | 0 | 0.0 | - | 0 | 13/87/0 |
| screen-tap.A.5.mp3 | 0.94 | 8 | -17.0 | -22.4 | 0 | 0.0 | 15 | 0 | 0/100/0 |
| screen-tap.A.6.mp3 | 0.26 | 3 | -9.6 | -22.5 | 0 | 0.0 | - | 0 | 15/85/0 |
| screen-tap.A.7.mp3 | 0.31 | 3 | -10.3 | -22.4 | 0 | 0.0 | - | 0 | 47/53/0 |
| screen-tap.B.1.mp3 | 0.61 | 9 | -4.7 | -20.4 | 0 | 0.0 | - | 0 | 94/6/0 |
| screen-tap.B.2.mp3 | 0.81 | 12 | -11.1 | -20.4 | 0 | 0.0 | - | 0 | 34/66/0 |
| screen-tap.B.3.mp3 | 0.61 | 9 | -11.3 | -20.4 | 0 | 0.0 | - | 0 | 26/74/0 |
| screen-tap.B.4.mp3 | 0.71 | 11 | -11.2 | -20.4 | 0 | 0.04 | 17 | 0 | 42/58/0 |
| screen-tap.B.5.mp3 | 1.18 | 17 | -14.8 | -20.4 | 0 | 0.02 | 15 | 0 | 0/100/0 |
| screen-tap.B.6.mp3 | 0.41 | 6 | -3.2 | -20.4 | 0 | 0.0 | - | 0 | 31/69/0 |
| screen-tap.B.7.mp3 | 0.51 | 8 | -7.0 | -20.4 | 0 | 0.0 | - | 0 | 77/23/0 |
| uic-alarm.A.1.mp3 | 1.41 | 12 | -13.1 | -19.5 | 0 | 0.0 | - | 0 | 0/100/0 |
| uic-alarm.A.2.mp3 | 2.11 | 17 | -13.3 | -19.4 | 0 | 0.0 | - | 1 | 0/100/0 |
| uic-alarm.A.3.mp3 | 1.91 | 16 | -12.6 | -19.4 | 0 | 0.0 | - | 0 | 0/100/0 |
| uic-alarm.B.1.mp3 | 1.41 | 21 | -11.6 | -17.4 | 0 | 0.0 | 22 | 0 | 0/100/0 |
| uic-alarm.B.2.mp3 | 2.11 | 30 | -9.7 | -17.4 | 0 | 0.0 | - | 0 | 9/91/0 |
| uic-alarm.B.3.mp3 | 2.02 | 29 | -11.8 | -17.4 | 0 | 0.0 | - | 0 | 0/100/0 |
| uic-engine.A.1.mp3 | 8.01 | 65 | -12.5 | -20.4 | 0 | 0.0 | - | 0 | 45/55/0 |
| uic-engine.A.2.mp3 | 3.34 | 27 | -14.9 | -20.5 | 0 | 0.0 | - | 7 | 58/42/0 |
| uic-engine.A.3.mp3 | 3.34 | 27 | -15.3 | -20.1 | 0 | 0.09 | 55 | 0 | 19/81/0 |
| uic-engine.B.1.mp3 | 8.01 | 113 | -11.8 | -18.4 | 0 | 0.0 | - | 0 | 71/29/0 |
| uic-engine.B.2.mp3 | 3.53 | 50 | -13.0 | -18.4 | 0 | 0.0 | - | 0 | 44/55/1 |
| uic-engine.B.3.mp3 | 3.66 | 52 | -13.0 | -18.4 | 0 | 0.1 | 54 | 0 | 15/85/0 |
| uic-weapon.A.1.mp3 | 1.53 | 13 | -3.7 | -14.2 | 0 | 0.08 | 19 | 0 | 45/55/0 |
| uic-weapon.A.2.mp3 | 2.05 | 17 | -10.1 | -14.5 | 0 | 0.0 | 24 | 2 | 2/98/0 |
| uic-weapon.A.3.mp3 | 1.23 | 10 | -2.8 | -14.5 | 0 | 0.0 | - | 0 | 90/10/0 |
| uic-weapon.B.1.mp3 | 1.86 | 27 | -3.0 | -12.3 | 0 | 0.09 | 21 | 0 | 63/36/0 |
| uic-weapon.B.2.mp3 | 2.11 | 30 | -7.2 | -12.4 | 0 | 0.0 | - | 3 | 3/95/2 |
| uic-weapon.B.3.mp3 | 1.46 | 21 | -2.3 | -12.6 | 0 | 0.0 | - | 0 | 90/8/2 |

## Group 5: the large weapons and the drives of UIC

Made by `tools/music/westerlund_sfx_orders.py --only uic-arms,uic-drive`. uic-arms: 1 siege beam, 2 spine gun, 3 missile cells, 4 guard guns, 5 cutter. uic-drive: 1 Folder jump, 2 probe or tug. Measured, not listened to. In the Ships tab a UIC ship now takes its own sound for rail, laser, spine, beam and missile cells (`sound-fight.js`). Seen on real models: rail, laser, cells. The beam and the spine gun did not come to bear in 25 seconds, so only the function was tested for them. The page has no moment yet for guard guns, cutter, jump and probe.

| file | s | kB | peak dBFS | loud LUFS | clipped | buzz | at Hz | grains | low/mid/high % |
|---|---|---|---|---|---|---|---|---|---|
| uic-arms.A.1.mp3 | 3.08 | 25 | -7.9 | -14.4 | 0 | 0.0 | - | 0 | 57/43/0 |
| uic-arms.A.2.mp3 | 1.63 | 13 | -3.1 | -14.4 | 0 | 0.0 | - | 0 | 77/23/0 |
| uic-arms.A.3.mp3 | 1.73 | 14 | -5.6 | -14.4 | 0 | 0.0 | - | 2 | 13/86/1 |
| uic-arms.A.4.mp3 | 0.6 | 5 | -3.0 | -14.4 | 0 | 0.0 | - | 0 | 37/63/0 |
| uic-arms.A.5.mp3 | 2.05 | 17 | -9.1 | -14.4 | 0 | 0.02 | 15 | 1 | 1/99/0 |
| uic-arms.B.1.mp3 | 3.25 | 46 | -5.8 | -12.4 | 0 | 0.0 | - | 2 | 59/41/0 |
| uic-arms.B.2.mp3 | 1.94 | 28 | -2.6 | -12.5 | 0 | 0.0 | - | 0 | 86/12/3 |
| uic-arms.B.3.mp3 | 1.79 | 26 | -6.1 | -12.4 | 0 | 0.0 | - | 0 | 5/83/12 |
| uic-arms.B.4.mp3 | 0.77 | 12 | -2.9 | -12.8 | 0 | 0.0 | - | 0 | 44/56/0 |
| uic-arms.B.5.mp3 | 2.11 | 30 | -8.5 | -12.4 | 0 | 0.01 | 15 | 0 | 1/99/0 |
| uic-drive.A.1.mp3 | 4.55 | 37 | -12.7 | -18.4 | 0 | 0.0 | - | 1 | 52/48/0 |
| uic-drive.A.2.mp3 | 2.2 | 18 | -14.7 | -18.4 | 0 | 0.0 | - | 0 | 82/18/0 |
| uic-drive.B.1.mp3 | 4.68 | 67 | -10.7 | -16.4 | 0 | 0.01 | 45 | 0 | 50/49/0 |
| uic-drive.B.2.mp3 | 2.31 | 33 | -10.9 | -16.4 | 0 | 0.09 | 20 | 1 | 72/28/0 |
