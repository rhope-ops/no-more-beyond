# Claude's soundtrack drafts

Status (Nov 2, evening): **Perihelion approved and the only run track in game**; everything else is a draft. GPT's tracks were deleted from the repository (Tyler, Nov 4). Tyler approves each one before it joins (then its manifest is promoted to `status: "published"`). Builder: `tools/music/claude_tracks.py`; toolkit: `tools/music/claude_synth.py`; checks: `tools/music/originality.py`, `tools/music/mixcheck.py`. Techniques come from `reference-analysis.md`; no reference melody, progression or rhythm is used.

## Engine features these tracks use (Nov 2)
- **Variant takes**: a section's layer can list up to 6 takes. One is chosen and decoded per section load, never the same take twice in a row, and `minSeconds` unlocks takes by run time. Memory stays at one take per layer.
- **Named signals** (`system-music.js`, 0..1): `health`, `elites`, `elite-spawn`, `chrono`, `ovr` (separate from Chrono), `kills` (burst envelope), `boss-health`, `boss-vulnerable`, `boss-pressure`, `boss-defeat`. Layers map them through their own curves; curves multiply.
- Per-layer smoothing (fast for kill bursts, slow for tension); 1-beat quantize.

## 1. Perihelion (claude-r1)
150 BPM, 48 bars = 76.8 s loop, six 8-bar sections (12.8 s). A minor with a raised-4th colour. 16 layers, 26 MB, 150 Opus files; 107.7 MiB decoded for two sections (same as Core Collapse).

| Section | Bars | Harmony | Role |
|---|---|---|---|
| s0 | 1–8 | Am F G E | Groove; answer motif leads, no hook |
| s1 | 9–16 | Am F G E | Hook enters (call), answer replies |
| s2 | 17–24 | Cm A♭ B♭ G (minor third up) | Lift: hook transposed, heavy doubling, crash |
| s3 | 25–32 | Cm A♭ B♭ G | Lift held; soaring harmony take from 7:00 |
| s4 | 33–40 | E pedal | Tension: half-time kick, downlifter, snare-roll build, riser |
| s5 | 41–48 | Am F G E | Climax: impact, hook + heavy hook; G→Am closes the loop |

**Identity:** D♯→E (sharp four rising into the fifth). It appears in the answer motif, the tension layer and the hook cadence. The reference's identity resolves *down* onto the root (F–G♭); ours resolves *up* into the fifth.

**Hook:** four 2-bar cells over the four chords. Root/fifth anchors, colour notes (C, G♯, D♯) at cell ends, 40–50% of note starts on off-16ths. Cells A and C leave the last 9 sixteenths open for the answer (call and response). Cell C repeats A's shape a step lower (sequence), and cell D cadences through G♯ and D♯ back to E.

| Layer | Reacts to | Takes (unlock) |
|---|---|---|
| kick | always; quiet bed off | 1 |
| clap | aggression ≥ .1, from 0:30 | 1 |
| hats | aggression | base, shuffle (4:00) |
| break | aggression ≥ .45, from 2:30; kill bursts | base, alt (4:00), fills (6:40) |
| sub | always; quiet bed .7 | 1 |
| drive | aggression ≥ .15, from 0:25 | roll, DnB step (3:00), reese (8:00) |
| pad | thins as aggression rises; quiet bed | 1 |
| arp | from 1:20; aggression; dips while aiming | up, 3-against-4 (5:00) |
| hook | aggression ≥ .18, from 0:40; muffled < 35% health | base, anticipation (2:00), soar + harmony (7:00) |
| answer | aggression; kill bursts | base, rising (3:20) |
| heavy | aggression ≥ .55, from 5:00; kill bursts; high health | 1 |
| tension | health < 50% | 1 |
| alarm | elites alive | 1 |
| chrono | Chrono aiming | 1 |
| ovr | OVR active | 1 |
| fx | aggression; section changes | 1 |

**Originality check** (`originality.py` against a pitch-salience melody line extracted from the reference; the extraction stays outside the repo). Random-line baseline is 300 random diatonic lines at the same density.

| Line | Longest shared interval run | Random lines (median / 95th) | Best rhythm match | Random (median / 95th) | Result |
|---|---|---|---|---|---|
| hook | 3 | 2 / 3 | 0.45 | 0.42 / 0.55 | PASS |
| hook (anticipation) | 3 | 2 / 3 | 0.44 | 0.42 / 0.55 | PASS |
| hook (soar) | 3 | 2 / 3 | 0.45 | 0.42 / 0.55 | PASS |
| answer | 2 | 2 / 3 | 0.45 | 0.40 / 0.57 | PASS |
| answer (rising) | 3 | 2 / 3 | 0.43 | 0.38 / 0.50 | PASS |

Limits: the reference line is a non-ML extraction of a dense mix (Demucs weights are unreachable from this workspace), so this is a strong pattern check, not a transcription comparison.

**Mix check** (`mixcheck.py`, engine master .75; bands relative to 1–4 kHz):

| State | RMS dB | Peak | Sub | Bass | Low-mid | High |
|---|---|---|---|---|---|---|
| start 0:20 | −23.8 | 0.28 | +35.7 | +27.6 | +14.6 | −5.3 |
| mid 4:00, aggr .5 | −20.7 | 0.73 | +22.8 | +15.4 | +5.3 | −7.0 |
| peak 10:00, aggr 1 | −19.9 | 0.75 | +21.1 | +15.1 | +6.5 | −6.2 |
| reference 0:40–1:06 | −9.6 (mastered) | 1.11 | +20.8 | +17.2 | +9.6 | −4.7 |
| GPT Core Collapse, any state | −20.6 | 0.55 | +37 | +34 | +19 | −3.5 |

Perihelion grows 3.9 dB from start to peak; the shipped tracks stay within 0.1 dB across those states.

## Music Studio (previewer; was Music Desk)
**Nov 9:** rebuilt as layout A "Tabs" for phones (Tyler picked A of three proposals, commit c341385). Phone: Tracks, Mix, State and Versions in a bottom tab bar; Play and position stay fixed under the header. Desktop: 3 columns. Layer rows: S, M and details (verdict, takes, note, WAV, previous/next layer); verdicts sit inline in each row at 1280 px and wider. Review aids: verdict bar, Next not judged, Solo moves with the layer. Light and dark themes. Rules from ICF: controls 44 px or more, text 14 px or more, contrast 4.5:1 or more; check with `python3 tools/ui_audit.py`. Same engine, keys and db `feedback` keys as before.
**Nov 8:** renamed Music Studio and rebuilt in Tactical Neon: library on the left (click a track; notes count per track), transport with version chips, part buttons (keys 1–8) and A/B swap (X), mixer rows (solo, mute, WAV, takes, Keep/Change/Cut with a coloured edge, note), game state on the right. Keys: Space play/stop, ↑↓ track, ←→ version, Esc clear solo and mutes. The SFX tab is gone: sound effects belong to the Omniversal Tuner and stay in `audio/sfx/` (`samples.json` + Opus files). Current artifact: CLAUDE.md. The notes below describe the earlier Desk.

Artifact: https://claude.ai/artifact/2UsQzBsG9CBVwagBC6rxjT. Source `previews/claude-audio/desk.template.html`; `python3 tools/music/build_desk.py` inlines the game's music modules and writes `index.html` plus the publish file list (`.opus` must be published with contentType `audio/ogg`, in batches under 255 files).
- Song and version pickers, compare-and-switch (A ⇄ B keeps the position and game state), section jumps.
- Simulator: aggression, run time, health, elites, Chrono, OVR, pause, card screen, kill burst, elite spawn; boss controls for boss scores. Presets.
- Per layer: name, role, live level meter, solo, mute, WAV download, takes (click one to hold it), Keep/Change/Cut + note.
- Feedback is stored in the artifact database (`feedback`, `sfx`); Claude reads it with ArtifactData.

## SFX A/B
`audio/sfx/` (3 samples, 44 KB total) + `previews/claude-audio/sfx-ab.js`. Nodes per trigger: BMR live 9 vs hybrid 4; NAM live 16 vs hybrid 4; hover live 9 vs hybrid 2. Voice caps: weapon 10, explosion 4, UI 3; per-frame trigger budgets 3/1/2; minimum retrigger gap 28/120/35 ms; the oldest voice is faded and stolen at the cap.

## Open items (Tyler decides)
0. Resolved Nov 2: SFX method = hybrid; no compression until ship or near a size limit; boss score per deadline escalation; GW track in rotation, darker.
1. **Chrono vs OVR in the music mode.** `system-music.js` still merges aiming and OVR into one `chrono` mode for GPT's tracks (pre-existing). My tracks use separate `chrono` and `ovr` signals. Options: (a) leave as is; (b) split the mode for every track (changes how GPT's tracks react to OVR); (c) GPT's tracks ignore OVR.
2. **Indivisible has no explicit phases in code.** Boss music phases are currently: damage dealt (0-100%), shield broken, arena pressure (high-intelligence deadline) and defeat. Options: (a) use these; (b) define phases in the design doc (e.g. health thirds with distinct behaviour) first.
3. **Repo size.** Perihelion is 26 MB (150 files); four tracks would add ~100 MB (estimate was 50-80). Options: (a) accept (repo 243 -> ~320 MB); (b) mono layers at 64 kbps (~-20%); (c) fewer variant takes per layer.
4. **SFX method**: live or hybrid (pick on the Desk's SFX tab).

## Nov 2 evening: the full set (drafts)
Tyler: re-imagine Core Collapse, Kaleidoscope and Tidal Dominion (renamed **Tidal Lock**) with new melodies; two originals; an Indivisible boss score; a Geometry Wars: Retro Evolved-inspired run track pulled darker; a start-screen theme. Run tracks use `claude_song.run_track` (Perihelion's 15-layer structure without the elite alarm); specs in `tools/music/claude_runs.py`.

| Track | BPM, key | Concept | Loop | Peak RMS / start RMS |
|---|---|---|---|---|
| Core Collapse | 160, E minor | Hook falls in leaps and claws back; fall sections drop a major third; chromatic-slide answer | 72.0 s | −20.0 / −23.7 dB |
| Kaleidoscope | 144, G modal | One melody in scale degrees, played in Dorian, Lydian and Phrygian | 80.0 s | −19.9 / −23.7 |
| Tidal Lock | 140, B minor | Long swelling hook over a dotted tide bass; flood sections rise a fifth; choir pad | 82.3 s | −20.0 / −23.7 |
| Heliopause | 147, G minor → B♭ major | Trance anthem; the lift replays the hook cells in a new order over a major progression | 78.4 s | −20.0 / −23.8 |
| Null Grid | 180, C minor | GW-inspired: pedal bass under moving chords, square-wave bursts, drumless "void" breakdown | 64.0 s | −20.1 / −23.8 |
| Indivisible (boss) | 175, D minor | Held approach, fight loop; fixed foe motif vs climbing hero; layers enter at each sixth of the deadline | 65.8 s | −19.0 at SUPERCRITICAL |
| No More Beyond (menu) | 84, E Lydian → ♭VI | Choir bed, unresolved "beyond" motif, stars and a distant beacon; not dynamic | 68.6 s | −26.2 |

Originality (salience melody lines, chance baseline = 300 random lines): every hook's longest shared interval run is 3 (random 95th: 3) after fixing four over-chance lines (Kaleidoscope cell D, Heliopause cell C, Core Collapse anticipation take moved to cells B/D, Indivisible hero rhythm). Short 4-note answers reach rhythm 0.57 (= random 95th) with no pitch match. Null Grid was also checked against the Geometry Wars line: run 2, rhythm 0.46 (chance).

Engine/game for these: `loopFrom` + `holdIndex`/`releaseHold()` (boss approach), `.ogg` accepted for desk copies. Boss flow in game (test-only override): fades in at 14:55, holds the approach in emergence mode; release at full emergence verified by unit test and on the Desk, not yet seen in a real run (the final Needle sequence is very slow on the 2-core test host).

Music Desk moved to a new artifact (the old one held too many files): https://claude.ai/artifact/EaZyg5t7sNsiAr4jSeeWBV. It plays desk copies with two long sections per track (built by `tools/music/build_desk.py` into `.venv/desk`, not committed); the game uses the 8-bar files.

Desk feedback so far: Perihelion elite alarm cut (done, r1b); SFX: hybrid for BMR and NAM; Chrono aim layer liked.

## Sound effects catalog (Nov 2 evening)
Method: hybrid (Tyler). `system-sfx.js` replaced `synthesizeSound`/`warmSounds`/`soundBank` (arsenal.js) and `playWeaponSound`/`blockSoundCache` (system-combat.js); every call site now calls `sfx()` directly. 51 sounds, 52 samples, 544 KB in `audio/sfx/`.

| Group | Sounds (trigger owner) |
|---|---|
| Weapons | BMR fire (index.html) and hit (damageEnemy); SLC aim (Space hold), release + blast sized by enemies hit (weapon-slc); SWP missiles (weapon-swp); NAM throw, pull (vortex start), siphon (while NVN flows), detonation sized by NVN siphoned (weapon-nam); DRN deploy, laser tick, sniper shot (weapon-drn); CLR charge, release (weapon-clr); OVR activate + bubble (live-interface), collapse (system-combat); DSH (landing whoosh; tap-Space DSH itself is not built yet) |
| Enemies | Threat alert on elite telegraphs (system-response) and boss warn states (system-bosses); artillery warning + impact (system-world); Needle doors + wake (system-world); elite spawn; shield hit/break (convergence-enemies, Indivisible); Conclave link; Indivisible emergence (design.js); deaths per family type 0-7 and giants (siege.js) |
| Interface | Hover, click, scroll tick (delegated listeners); card reveal; level up (bankLevels); purchase / keystone (memory.js); DISABLED and danger alerts (hud-ring critical); power-up; landing |

Limits (`GAME.sfx`): voices weapon 10, hit 6, blast 4, enemy 6, death 6, alert 2, UI 3; triggers per frame 3/2/1/2/2/1/2; per-sound retrigger gaps. BMR and BMR hits: level / sqrt(1 + rate/10) and a bus high-pass 60 -> 380 Hz with fire rate. Variation uses its own RNG, so gameplay random numbers are unchanged with sound on (equiv EQUIVALENT).
Not hooked yet: SWP interception (no interception event in code), the "XXX DISABLED" copy (pending the alert revision; the sound fires for any critical containing DISABLED), tap-Space DSH (not built).

## Nov 2 night: Tyler's 23 notes (session 4)
**SFX rework** (all in `system-sfx.js`, recipes in `tools/music/claude_sfx.py`; 50 samples, 648 KB):
- CHRONO: one shared aim sound for every aiming skill: in (a chord tape-stops while two heartbeats stretch apart), a looping near-still hold, out. `sfxTick()` (main frame) plays it on `chronoActive()` changes. Replaces SLC aim.
- Remade: BMR (inharmonic energy zap that never forms a chord when dense) and hit, SLC release (heavier), SWP (three jet screams roaring away; `swpCounter` weaker version, unhooked), NAM throw (mortar tube, clank, rush), NAM siphon (soft drain at most every 0.35 s, was ticks up to ~14/s), DRN deploy (rotors and a howling wind), DRN laser/sniper (thick beam, railgun crack), OVR activate (the bubble forming), elite spawn (rumble).
- Deaths: one shared glass shatter for every ordinary enemy; `deathElite` for elites and Hierarch brains (`e.brain`); `deathBoss` built from the old giant explosion. Per-type and giant deaths removed.
- Removed: OVR bubble, level up, card reveal, SWP interception. Added: card hover, one-note weapon READY (hud-ring `notice(...,'ready')`), four hover proposals (`GAME.sfx.hover`, default hoverGlass). `GAME.sfx.ui:false` turns off the game's UI listeners (the Music Desk does).

**Music r2 (first batch, Tyler chose these three first):**
| Track | Change |
|---|---|
| Kaleidoscope r2 | Remade for Bradbury's story, bespoke builder (not `run_track`). 128 BPM half-time, E-flat minor. Solo cello = Hollis; wordless radio voices (male formant voice through a helmet-radio filter, squelch on key-up) answer from four directions and drop out one per chord in Apart while the bass falls chromatically; Burn = re-entry over a B-flat pedal (four-on-the-floor, roar); Star = G-flat major, theme an octave up, a falling-star streak. Radio clicks replace hats; tumbling hull debris replaces the break. |
| Tidal Lock r2 | Remade with techniques studied from Zimmer's "Mountains" (no notes taken): a clock tick that never stops (quarters, 8ths, 16ths in the wave), pipe organ (additive ranks with chiff), a rocking organ-flute ostinato, swells that break every 4 bars, timpani on the crests. 126 BPM, C-sharp minor; C# is held under the whole song (the locked face) and only the chords move. |
| Indivisible r2 | Approach and intro unchanged. New male chant (unison octaves plus a fifth on long notes; own melody per section, recalled a step up in the Last Stand) replaces the choir pad and is present from the first fight bar; hero moved from supersaw to brass, heavy hero to driven low brass, rolling bass to driven cellos, so it shares no synth voices with Perihelion. Siren alarm kept for Tyler's listen. |
Originality: all three new lines PASS against both reference melodies (longest shared interval run at or under the random 95th percentile; no pitch+rhythm match above chance).

## Nov 2 late night: Tyler's second listen (rest of the music changes)
| Track | Revision | Change |
|---|---|---|
| Kaleidoscope | r3 | r2 "sounds like end-credit music": now 150 BPM with full-time drums (half-time only for 4 bars of Apart), driven 16th cellos, a stabbing syncopated theme; radio voices, Apart, Burn, Star kept. |
| Indivisible | r3 | Rebuilt from scratch: a war-like call to power. One theme (brass call on D-A-D), no counter-motifs (hero, heavy hero, foe motif, hope line and siren removed). 11 layers (was 16): kick, war drums (taiko ensemble), martial snare, sub, galloping strings, brass section, male chant (long notes only), high brass, shield-broken stabs, Approach (kept), FX. 140 BPM, D minor with a Phrygian E-flat. Escalation: snare at warning 1, high brass at 2 (half) and SUPERCRITICAL (full), war drums full at CRITICAL. |
| Core Collapse | r2 | Own palette: industrial. Folded FM lead, grinding fifth drone instead of a chord pad, metal clank backbeat and hats, metallic arp. |
| Heliopause | r2 | Own palette: FM bell lead, trance-gated chords. |
| Null Grid | r2 | 180 -> 140 BPM (-22%); darker square lead with a sub octave, square pad and plucks, heavier kick. |
| No More Beyond | r2 | Darker: E minor with a flat-five shadow, unresolved minor-major seventh ending, a low swell every 8 bars; stars sparser (35% -> 20%), an octave lower, filtered and 4 dB quieter. |
Palettes live in `claude_song.PALETTES` (lead, pad, pluck per track; drums switch on `palette`). New synth voice: `brass_section` (4 detuned, time-offset players).
SFX from the Desk notes: SLC blast = displaced mass ejected outward; SWP missiles shorter and muffled (modelled on the counter-missile); DRN deploy abstract (rising whine that pulses and swirls); Needle wakes = vast low horn with presence; Conclave link = detuned tones converging as a charge swells; elite spawn removed (hook, definition and sample).
Desk: one button per 8-bar part plus a scrub bar to skip anywhere (engine.seek).

## Nov 8: ten drum-and-bass x synthwave drafts (claude_fusion.py)
Tyler: remove Redshift (done: manifest, audio, spec, Desk). Perihelion stays the gold standard for a loop that can repeat. Ten new songs from the lessons below, not from Perihelion's material: a hint of drum and bass (Pendulum, Matrix & Futurebound), fast and frenetic, still synthwave. Inspirations (technique only): Hans Zimmer, Ilan Bluestone, Royksopp, Maduk, Dimension, Koven. At least two with a powerful choir in the manner of Masayoshi Soken's "Away" (FFXVI): rolling drums, organ, a massed choir that turns terror into triumph.

**Lessons applied (from Tyler's notes, Nov 2-3):**
1. One theme per track, no counter-motifs (Indivisible r2: "hero and heavy hero aren't really good"). Other layers are rhythm, harmony, texture or doublings of the theme.
2. Each track has its own palette, key, progression and groove (Heliopause/Redshift: "blend together", "a faster Perihelion"). No track reuses Perihelion's i-VI-VII-V progression, its supersaw lead, its call-and-answer cells or its D#-E rub.
3. Combat energy: never mournful, airy or "end-credit" (Kaleidoscope r2).
4. No sped-up feel (Null Grid r1, "like the game at 3x speed"): at 160-175 BPM the drums run, while the theme, chords and voices move in quarters and halves (half time).
5. Every loop ends on a chord that leads into its first bar (why Perihelion repeats well).

| Track | BPM, key | Technique / concept | Theme voice | Loop |
|---|---|---|---|---|
| Accretion | 175, B minor | Pendulum: hammered repeated-note riff, off-beat rave stabs, talking growl bass; lift +2 | Rave hoover | 87.8 s |
| Magnetar (choir) | 168, D minor + Phrygian E-flat | "Away": choir chant in the dread sections, the full choir sings the theme over rolling drums and organ, the same theme turns major (Rebirth) | Massed choir | 91.4 s |
| Roche Limit | 175, E minor | Dimension / M&F: syncopated vocal chops that fall and leap, tearing reese, relative-major "Ring" lift | Vocal chops | 87.8 s |
| Parallax | 160, B-flat minor | Ilan Bluestone: breakbeat trance, long emotional line, 3-against-4 pluck sequence, gated chords | Trance pluck lead | 96.0 s |
| Penumbra | 168, F-sharp Dorian | Royksopp: half-time synthwave drums with a big snare room, squelching analog sequence, drum-and-bass break in the drops | Vocoder voice | 91.4 s |
| Barycenter | 175, F minor | Koven / Maduk: liquid DnB, rolled piano, descending Fm Eb Db C, bright side-chained stabs | Gliding liquid lead | 87.8 s |
| Quasar | 160, G minor + Phrygian A-flat | Darksynth x jungle: galloping sequenced bass, chopped breaks, brass hits | Distorted saw | 96.0 s |
| Syzygy | 168, C minor | Zimmer x DnB: 16th string ostinato, four-note theme held long, braams, endless rising tone, lament bass C Bb Ab G | Synth brass | 91.4 s |
| Ergosphere (choir) | 175, C-sharp minor | "Away", haunting: high choir sings the theme in long notes over a held "oo" choir and a male drone; tom rolls into the drops | Massed choir | 87.8 s |
| Lightcone (choir) | 175, G-sharp minor | Pendulum x "Away": choir in hammered syllables over power chords; chant and organ in builds | Massed choir | 87.8 s |

All: 64 bars = eight 8-bar sections, 14-16 layers, ~22 takes, 25-29 MB of Opus each (~270 MB for the ten). Drum modes per section: two-step, rolling, half time, build (snare roll 8ths -> 16ths -> 32nds) or none. Signals as the other run tracks (`claude_runs.run_rules`); Chrono = frozen chords sagging in pitch with spreading heartbeats; OVR = an endless rising tone over a pumping fifth (both new, not Perihelion's).

New instruments (`claude_fusion.py`): hoover, talking FM growl, reese with a comb "tear", felt piano, mixed choir (`singers`: female formants from G3, male below, consonant onsets k/t/d/m/n/s, sung syllables), vocal chop, 16-band vocoder, bowed strings, darksynth saw, liquid lead, trance pluck, CS-80-style synth brass, chord stab, poly brass pad, power chord, braam, Shepard tone, DnB snare.

**Originality** (`originality.py` method, Perihelion's five lines as the reference; FAIL at a shared run of 6 intervals): all ten PASS, longest shared run 3-5. Roche Limit r0 failed at 6 (its rising arpeggio matched Perihelion's cell B contour) and was rewritten before rendering. Between the new themes the longest shared run is 6 (stepwise lines), most pairs 3-5.

**Mix** (`mixcheck.py`, after a drum trim of kick -2.5, snare -3, FX -2.5, break -1.5 and -0.5 dB on all layers): peak state -20.0 to -20.6 dB RMS with peaks 0.83-0.95 (Perihelion -19.9 dB, 0.75). The bass band sits 2-5 dB above Perihelion's, which is normal for drum and bass. Not heard by Claude: Tyler's listen on the Desk is the real check.

**Desk:** an artifact version holds at most 511 files and 256 MiB. Run and menu tracks now play one joined audition section per take (was two halves), Desk audio is Opus 56 kbps (the game keeps 96 kbps), and Heliopause (cut by Tyler on the Desk, Nov 3) is off the Desk; its draft stays in data/music. The part buttons and scrub bar are unchanged. Fixed: the Desk failed to play ("NMBLoad is not defined") since system-sfx.js began to use the game's load bar; build_desk now stubs it.

## Nov 8, round 2: Tyler's notes on the ten drafts
Removed: Accretion, Lightcone (and the hoover and Lightcone's chant/organ layer). New drafts (r2): Magnetar, Roche Limit, Parallax, Penumbra, Barycenter, Quasar, Syzygy, Ergosphere. Tyler now allows Perihelion's working parts (similar chords, the minor-third lift, call and response, the supersaw lead); still no copied melody.

| Track | Note | r2 |
|---|---|---|
| Magnetar | Potential; both Rebirth blocks discordant; add a counter-motif | Cause: the choir's middle part used a fixed D-minor "third below" set that held both C and C#, so it sang C# over C major. Now `chord_thirds` takes it from the chord. Organ doubling of the theme removed (full stops add fifths). Low cello counter-line. |
| Roche Limit | Break perfect (haunting chorus); build, ring, climax squeaky and weak | Rebuilt around the Break, which is unchanged: choir theme in long notes, dark-saw answer in its gaps, Break voices carried into the build, lift = home a minor third up; vocal chops, stabs and the major Ring removed. |
| Parallax | Unserious, "a child's racing game"; try a late second lead | Bbm Gb Ebm F, dark supersaw lead, dark brass, lower sequence, reese/growl; second lead (distorted saw, an octave under, against the theme) from 5:00 in the last two sections. |
| Penumbra | More serious; rework freely with counter-melody or call and response | F-sharp natural minor (F#m E D E), low vocoder call in long notes, dark FM bell answer in the gaps. |
| Barycenter | Great until the build; build and lift too light | Lift = plain minor triads Bbm Fm Db C, dark brass instead of piano there, darker stabs, lift theme lowered an octave. |
| Quasar | Almost perfect; show a darker, heavier version | Phrygian Ab throughout, riff an octave lower on a darker saw, power-chord chug, growl from the start, lower sub, heavier kick. r1 kept. |
| Syzygy | Perfect; best of the batch, likely boss music; draft the moving low line anyway | r1 + cello low line (other layers are the same audio). r1 kept. |
| Ergosphere | Very good; add a soprano descant | r1 + descant (`descant_events`: chord tones, half-bar steps, a minor third or more above the theme, rests above D6) + chord-taken middle part (r1 sang B# over G#m). r1 kept. |

**Counter-melody rules** (from Tyler's question, Nov 8; used by every counter-line above): at least an octave from the theme; opposite rhythm (moves while the theme holds, holds while it moves); opposite direction; a different sound; about 6 dB under the theme; never on top of another melody; a call-and-response answer plays only in the theme's gaps (Perihelion's answer). Builder: `counter` (+ `counter_late` for a 5:00 unlock) and `answer` layers in `claude_fusion.fusion_track`.

## Why Syzygy works (Tyler, Nov 8: best of the batch, likely boss music). Start here for later tracks.
1. **The energy comes from rhythm, the emotion from long notes.** A relentless 16th string ostinato and drum-and-bass drums carry the speed; the theme is four notes held long (4-4-4-12 sixteenths). Nothing melodic hurries.
2. **A tiny theme with one leap.** G-C-D-E-flat: a rising fourth, then steps up to the minor third, held. Easy to recognise in a fight after one hearing; each cell only changes its peak note.
3. **A lament bass under a minor key.** C, B-flat, A-flat, G (i, i over its 7th, VI, V): the bass walks down a step at a time while the top holds, and every loop ends on G, which pulls back into C minor.
4. **Few layers, one job each.** Ostinato = motion, brass = theme, taiko = weight, braam + endless rising tone = section marks, sub = floor. No layer competes with the theme.
5. **Synthwave and film score in one sound.** The theme is CS-80-style synth brass, not an orchestra sample: it bridges the synthwave identity and the Zimmer scale.
6. **Low weight.** Bass down to G1 (the track sets `low=31`), taiko and braams fill the bottom, so the high parts can stay sparse.
7. **Drops are marked by events, not by more melody.** A braam and an endless rising tone (Shepard) announce each drop; the theme stays the same.
For a boss version: the same theme over a held approach (Indivisible's structure), the ostinato speeding from 8ths to 16ths with the deadline warnings.

## Nov 8, round 3 (Tyler's notes on round 2)
Kept as is: Magnetar r2, Parallax r2, Barycenter r2 (first drafts deleted). Deleted: Syzygy r2 (the low line made it "a bit too noisy": keep r1), Ergosphere r2 (the descant hurt it: keep r1). New:
| Track | Note | Change |
|---|---|---|
| Roche Limit r3 | Break and Build amazing, "perfect buildup to an epic explosion"; the lift jarred into the climax | The song is Break -> Build -> drop, twice. Break and Build as in r2; drops in E minor (no lift, no key change) with the choir theme, the dark-saw answer, braam + impact + crash on each drop. |
| Penumbra r3 | Better with the bass muted | Only the bass changes: `round_bass('analog')`, one round low note per kick, low-passed near 230 Hz. |
| Quasar r3 | Better with the bass muted | Only the bass changes: `round_bass('deep')`, one held low note per chord with a slow filter swell. |
| Core Collapse r3 | Better with Answer muted | Only the answer changes: a falling chord-tone figure below the hook on a round low pluck (was a chromatic slide in the hook's register on a metallic pluck). |
| Kaleidoscope r4 | Bones good (second half of Burn, start of Voices); voices, debris, sonar and random noises ruin it; make it fractal light through a prism | Kept: cellos, theme, strings, drums, Burn and its roar. Removed: radio voices, debris, sonar, radio clicks, the falling-star streak, the G-flat major ending. New: Prism (a glass tone splits into the chord), Facets (a self-similar arpeggio), tight hats. |
| Tidal Lock r3 | Wave only slightly less like a real wave | Less noise wash (60%), a resonant sweep and a filtered C# chord inside the swell, a darker and quieter crash. |
| Null Grid r3 | Hook angrier, heavier, darker | Palette `square_dark`: a saw an octave under the square, a pitch scoop on each note, lower filter, hard drive. The heavy layer uses the same voice. |
| The Long Fall (menu option) | Another start-screen track: falling, dreaming, staring into the abyss | 70 BPM, D minor, 82 s. The bass only falls (D C Bb A G F Eb, then A back to D); felt piano drifts down each chord; choir "oo" and dark pad; a very quiet endless falling tone. |

**What Tyler muted, and the rule it gives** (less is more):
- Busy basses (growl, gallop, reese, 16th rolls) under a strong kick and sub: muted in Penumbra and Quasar. A bass should be one round note per kick or per chord unless the track is about the bass.
- An answer in the hook's own register on a bright, metallic sound (Core Collapse r2): muted. Answers sit below or above the hook, on a softer sound, and only in its gaps.
- Extra lines added to a finished track (Syzygy low line, Ergosphere descant): "too noisy". A track that works is not improved by one more melodic voice.
- Random or literal noises (radio voices, debris, sonar, clicks, a too-real wave): they read as sound effects, not music.
- What he praised: Roche Limit's Break (held high choir over Cmaj7-Am-B, no drums) and Build (the same with a snare roll): space before impact.

## Pro sound test (Nov 8, Perihelion claude-pro1)
Tyler heard a Suno render and asked for that production level. Option B: keep our notes, engine and loop, and swap the sound sources.
- Synths: Surge XT (GPL-3 program; the audio we render is ours) built as the Python module surgepy (`tools/music/setup_pro.sh`). One Surge instance plays a whole layer, so polyphony and release tails are real. `surge_render.octave_offset` undoes a patch's built-in octave shift so notes play at the written register.
- Drums: CC0 one-shots in `tools/music/kit/` (sources in `kit/SOURCES.md`).
- Mix: zita_rev1 hall reverb (Faust through DawDreamer) applied circularly so the loop seam keeps its tail; pedalboard high-pass, compression and drive per layer.
- Audition: hook, answer, arp, pad and kick hold one take per candidate patch, RMS-matched; Tyler pins takes in the Music Studio. Chosen sounds then get the musical takes back (vary, soar, rise, three).
- Loudness matches r1b (mixcheck: -20.1 dB RMS at peak vs -19.9; peak 0.83). Highs are 1-3 dB brighter (sampled hats and crash).
- Tyler (Nov 8): PRO1 "sounds like a pixel game vibe; different, not necessarily better". Lesson: Surge factory patches read as retro/chiptune here; prefer recorded instruments (pro_sampler) and keep our own synth voices where they already work.
- The Long Fall claude-pro1: recorded instruments only. Piano takes orig / grand (VCSL Steinway B, CC0) / felt (same, low-passed at 5.2 kHz); Bed takes orig / strings (VSCO-2 viola + cello sections replace the synth brass pad under the original choir and drone) / strings-high (+ violins on the top note). Each recorded take is RMS-matched to the original take.

## Nov 9: three pro-sound run tracks (claude-pro1 drafts)
Brief (Tyler): three in-run tracks, synthwave with a hint of drum and bass like the Nov 8 tracks he liked (Syzygy, Quasar r3, Barycenter r2, Roche Limit's Break and Build); at least one with the haunting choir; less is more. Builder: `tools/music/claude_pro_runs.py` (structure, kick grid and game rules from `claude_fusion.fusion_track`; sounds swapped). Render: `python3 tools/music/claude_pro.py corona|ecliptic|zenith`.

| Track | BPM, key | Progression | What it tries, and why |
|---|---|---|---|
| Corona (choir) | 168, B minor | Home Bm G Em F#; Break Gmaj7 D/F# Em9 F# | Roche Limit's Break -> Build -> drop, twice (the part Tyler called perfect). Held high choir and strings with no drums, a snare-roll Build, then the choir theme in long notes over rolling drums. The second Break runs over half-time drums, so the frame is not a copy of Roche Limit. Answer: recorded grand piano, below the hook, only in its gaps. |
| Ecliptic | 175, G-sharp minor | Home G#m F# E D#; lift Bm A G D# | A lament bass that only falls (the Syzygy lesson) under a hook that falls, then leaps up a sixth. The lift goes a minor third up for three chords and keeps the home V (D#), so it falls straight back home (Roche Limit's lift jarred because it did not). Answer: soft FM pluck an octave under the hook; it moves up a minor third with the hook in the lift. |
| Zenith | 160, E-flat minor | Home Ebm Cb Gb Bb; low Ebm Ebm/Db Cb Bb | Each hook cell climbs in a dotted 3-3-4 figure to a held peak, then steps down: energy from rhythm, emotion from the held note. The low sections walk the bass down with no hook; the answer leads there (Perihelion rule 4). Answer: low dark saw. |

**Rules applied** (Why Perihelion works, Why Syzygy works, What Tyler muted):
- One sound and one job per layer. No heavy layer and no counter-line (Tyler called extra lines "too noisy" twice).
- Call and response by turns: hook cells 0 and 2 end by step 24; the answer plays steps 24-31 only. Measured: 0 overlapping notes in all three tracks (`claude_pro_runs.overlaps`).
- Bass: one round low note per chord (Corona, Zenith: `deep`) or per kick (Ecliptic: `analog`); in Build sections (no hook) fusion_track holds one reese note per chord. No growl, reese or roll unlocks by run time.
- Each loop ends on the major V (F#, D#, Bb), which pulls into bar 1.

**Sounds** (Tyler on Perihelion PRO1: Surge factory patches read as a "pixel game vibe"):
- Hook takes (same notes, RMS-matched within 0.1 dB): Corona choir / strings / brass; Ecliptic supersaw / brass / strings; Zenith brass / supersaw / strings. "strings" = recorded VSCO-2 violin section with violas an octave under; choir, supersaw and brass are our own voices from claude_fusion and claude_tracks.
- Pad takes: strings (recorded cello, viola and violin sections) / brass (our brass pad); Ecliptic adds gate (trance-gated brass, synthwave).
- Drums: CC0 one-shots (`pro_kit`): one kick per track (deep, snappy, synth), sdb snare + synth clap, x0x snare roll in builds, acoustic ghost snare break, sampled hats and ride, big crash on each drop.
- Surge XT only as texture: `Pads/Ghost Pad.fxp`, one high note per chord, high-passed at 900 Hz, 14 dB under Corona's Break choir.
- The Long Fall PRO1 picks are still open, so the default instruments do not follow them yet.

**Originality** (`originality.py perihelion SONG`; FAIL at a shared run of 6): longest shared interval run with Perihelion's lines: Corona theme 2, answer 2; Ecliptic theme 2, answer 2; Zenith theme 3, answer 2. Zenith's first draft shared 4 and then 4 again with Perihelion cells B and C (a climb +3 +4 then -2 -2); Zenith's third cell was rewritten to peak on D-flat. Against every other theme in the repo the longest run is 5 (Ecliptic vs Quasar, Zenith vs Magnetar; Zenith was at 6 vs Magnetar until its second cell ended on E-flat).

**Mix** (`mixcheck.py`, engine master .75):

| Track | Start RMS | Mid RMS | Peak RMS | Peak sample | Cards (bed) |
|---|---|---|---|---|---|
| Corona | -23.1 | -20.5 | -20.0 | 0.71 | -27.9 |
| Ecliptic | -22.8 | -20.3 | -20.0 | 0.83 | -27.6 |
| Zenith | -22.7 | -20.3 | -20.0 | 0.67 | -27.6 |
| Perihelion r1b | -23.8 | -20.7 | -19.9 | 0.75 | |

**Loop seam fix (affects later renders of every track).** The lossless masters showed a step at the loop seam of up to 0.62 (39 times the layer's normal largest step) in the hook layer. Cause: `pro_fx.bus` (high-pass, compressor) and `claude_tracks.finish`'s reverb ran once over the loop, so their state started from rest at bar 1. Now `claude_pro.loopbus` runs every loop-level bus circularly, and `finish` runs its effect circularly (two loops, keep the second). After the fix the worst seam step is 2.1 times the layer's normal largest step, and it is a sound that starts on bar 1 (downlifter, OVR pulse). The Perihelion and Long Fall PRO1 renders on main were made before this fix; their next rebuild picks it up.

**Studio size.** With the three tracks the Studio build was 268.9 MiB (artifact limit 256 MiB), so Perihelion PRO1 is off the Studio (Tyler's verdict was in); its draft stays in data/music.

**Studio audition.** Pin a Hook take, then a Pad take, at the same position to compare. Takes are sound candidates, so the musical takes (vary, soar) are not in these drafts; the chosen sound gets them back in the next round.

## Why Perihelion works (the gold standard for a loop that repeats)
1. **A progression with a strong pull home.** A minor: Am F G E (i VI VII V) with the major V (G#): every 8 bars the E chord leans back into A minor, and the loop seam is the same move (the climax ends on E, bar 1 is Am).
2. **Contrast without new material.** The lift plays the same progression a minor third up (Cm Ab Bb G); the tension section holds an E pedal in half time with a snare roll; the climax returns home. Four moods from one idea.
3. **A hook made of cells.** Four 2-bar cells, one per chord; root and fifth on strong beats, colour notes at cell ends; 40-50% of notes start on off-16ths (it drives without being busy). Cell C repeats cell A a step lower (a sequence, so it is learned fast); cell D cadences.
4. **Call and response by turns, never on top.** Cells A and C leave their last 9 sixteenths empty; a short 4-note answer on a soft pluck fills exactly that gap. Where there is no hook, the answer leads.
5. **One signature interval everywhere.** D#->E (sharp four rising into the fifth) is in the answer, the tension layer and the hook's cadence: the track has an identity, not just a tune.
6. **Synthwave drive with a drum-and-bass hint.** Four-on-the-floor kick, clap on 2 and 4, off-beat open hats; a ghost-snare break joins on top only at high aggression.
7. **It grows over a run.** Bass takes unlock with time (16th roll, then drum-and-bass step at 3:00, then reese at 8:00); hook anticipation at 2:00 and soaring harmony at 7:00; arp 3-against-4 at 5:00; fills at 6:40. Minute 12 has material minute 1 does not, so 77 s never feels like a short loop.
8. **Dynamics follow the game.** Layers enter by aggression; +3.9 dB from calm start to peak; low health muffles the hook and raises the tension layer.
9. **One sound per job.** Supersaw lead with a filter envelope and a 3/16 delay; supersaw pad that ducks under the kick; pulse pluck for the answer and arp; sine sub in quarters with an octave pop on the last beat of each chord.
Use with "Why Syzygy works": energy from rhythm and emotion from long notes, few layers, a bass that walks, and section changes marked by events rather than by more melody.
