# Reference analysis: "You're Mine" (Carpenter Brut, Furi OST)

Written 2026-11-02 by Claude for the audio overhaul. Purpose: extract *techniques* to apply in original writing. No melody, chord progression or rhythm from the reference is transcribed here or used in any project file. The reference audio is not stored in the repository.

## Method and confidence
Signal analysis of the Administrator's MP3 (librosa 0.11/1.0, 22.05 kHz mono): beat tracking, chroma (pitch-class energy) per 2-bar window, five-band spectrum (sub <60 Hz, bass 60–250, low-mid 250–1k, mid 1–4k, high 4–11k), onset density, autocorrelation of percussive/harmonic parts, and a harmonic-only pitch track.

| Claim type | Confidence |
|---|---|
| Tempo, length, section boundaries (±1 bar), tonal centres, spectral and loudness shape | High: consistent across methods |
| Melodic pitch-class emphasis, syncopation share, short-cell repetition | Medium: harmonic separation of a heavily limited, distorted mix |
| Exact hook intervals, note-by-note rhythm | Not measured reliably. Would need stem separation (Demucs). Deliberately not pursued further: we don't need the notes, only the principles. |

## Measured facts
- 6:16, ~143.5 BPM. One bar = 1.67 s; 16 bars = 26.8 s. Sections are 16-bar multiples (one 24-bar intro, one 12-bar breakdown).
- Strongest rhythmic periodicity is the half bar (2 beats): autocorrelation 0.55–0.79 vs 0.39–0.57 at one beat. The groove is a backbeat that feels "half-time heavy" under a fast pulse.
- Loudness is flat: RMS −10 to −11 dBFS for 6 minutes. Only the breakdown dips (−12.6 dBFS, −2 dB). **Energy changes come from spectrum and density, not level.**
- Measurable bass ducking in the full mix is only 0.5–1.1 dB per beat: the sidechain exists but the master limiter does most of the gluing.

## Timeline (2-bar resolution)
| Time | Bars | Tonal colour | Spectrum / density | Role |
|---|---|---|---|---|
| 0:00–0:40 | 24 | F centre with a strong F–G♭ half-step (Phrygian) | High band low (6–7 dB), sub full | Dark statement; the half-step pedal is the tension engine |
| 0:40–1:06 | 16 | Shifts to the B♭-minor area (B♭, D♭, E♭, A♭) | High +3–4 dB, low-mid +2, sub −2 | First lift: brighter, sub thins so the lead owns the mix |
| 1:06–1:47 | 24 | B♭/A♭ with A natural rubbing | Low-mid lowest (19–20), onset density highest | Rhythmic section: pads pulled, drums forward. Resets energy without stopping the groove |
| 1:47–2:17 | 18 | B♭-minor area again | High peaks (11 dB at 2:13) | Payoff of the lift |
| 2:17–2:43 | 16 | F/G♭ returns, E natural appears | Back to dark balance | Home again, now with the leading tone (E→F) adding pull |
| 2:43–3:10 | 16 | A/A♭ colour over F | High 9 dB | Contrast block: major/minor third ambiguity |
| 3:10–3:37 | 16 | F/G♭ | Dark balance | Home |
| 3:37–4:04 | 16 | A/A♭ over F | High 9 dB | Contrast block repeated |
| 4:04–4:24 | 12 | Moves to C (the dominant of F) | **Sub −10 dB**, RMS −2 dB | Breakdown: the only real energy drop; sits on the dominant, so it *demands* resolution |
| 4:24–5:14 | 30 | F with C and E (dominant colour) | Sub returns, high rises steadily | Rebuild over unresolved dominant colour |
| 5:14–6:07 | 32 | B♭-minor area, longest stay | High 9–10 dB sustained ~53 s | Final climax: the lift region held the longest |
| 6:07–6:16 | 5 | F | Fast fall to silence | Hard ending |

## Why it works (techniques to reuse)
1. **One dissonant interval as identity.** The root-to-flat-second rub (Phrygian colour) is the track's fingerprint. It returns in every home section, so the listener recognizes "home" by an interval, not by a melody.
2. **Hooks orbit root and fifth, colour on flat 3/6/7.** Melody-band pitch-class weight is highest on the root and fifth, then the flat seventh, flat third and flat sixth. Stable anchors make the hook singable; the flat degrees supply the darkness.
3. **Short cells, repeated.** Melody repeats strongly at a one-bar lag (~0.4 similarity) inside a section and weakly at 4+ bars: one- to two-bar cells repeat and vary, rather than long through-composed lines.
4. **Syncopation.** About half of melodic note starts fall on off-sixteenths, only ~25–30% on beats. The hook pushes against a straight backbeat.
5. **Tension via key areas, payoff via return.** Lifts move to a neighbouring minor key area (up a fourth) and brighten; the home key returns darker. The breakdown sits on the dominant, the strongest unresolved chord, then the rebuild keeps the leading tone sounding until the climax.
6. **Energy without volume.** With flat loudness, lifts are spectral: +3–4 dB of highs, −2 dB of sub, more onsets. Resets pull the mid pads, not the drums.
7. **Long final climax.** The climax region is held ~2× longer than any earlier visit (32 vs 16–18 bars). The payoff is earned by having previously cut it short.
8. **16-bar grammar.** Everything changes on 16-bar boundaries (one 12-bar exception at the breakdown), so changes feel inevitable.

## How we apply this (original writing rules)
- Each track gets its own identity interval (not F–G♭ Phrygian in F; each song chooses a different mode/colour and key).
- Hooks: 1–2-bar cells, ≥40% off-sixteenth starts, anchored on root/fifth, colour notes delayed to phrase ends. Hook repeats with variation on the third/fourth statement (call-and-response).
- Game-driven "sections": key-area lift layers enter on aggression; a dominant-pedal tension layer enters on low health / elites; payoff layers enter on kill bursts. Run time unlocks variant sets, giving the "longer climax" effect late in a run.
- Spectral energy staging: lift layers add highs and thin the sub; quiet bed (pause/cards) is sub + pad only.
- Originality check: every new hook is compared against the reference's measurable fingerprint (key/mode identity, cell length, pitch-class profile and syncopation pattern) and against all existing project hooks; results recorded per track in `docs/music/claude-tracks.md`.
