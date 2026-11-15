**Indivisible proposals added:** seven-song workshop, with Sovereign, Siege Mind and Fracture / Unison selectable under Indivisible. All are compact listening drafts; no game integration. See `docs/tasks/archive/indivisible-proposals.md` for current counts and remaining work.

**Great Red Silence r2:** fully recomposed at 104 BPM for death, despair and dread; all seven layers replaced. The other five songs are unchanged. See the current soundtrack handoff and `workshop/red-descent.json`.

**Current six-track extension:** Jovian Mass, Great Red Silence and Celestial Ascendant are added as layered auditions. Original Jovian references remain downloadable. Existing three songs are unchanged. Use `docs/tasks/archive/soundtrack-handoff.md` for current counts and approval state; the three-track notes below are historical foundation context.

# Current soundtrack handoff

**The current three-track package supersedes the r1/r2 notes below. Read [soundtrack-handoff.md](../tasks/archive/soundtrack-handoff.md) first.** Core Collapse now auditions Collapse surge; Kaleidoscope has the latest root/fifth theme; Tidal Dominion has the Administrator's listening approval and remains unchanged. Current review catalog: `data/music/workshop.json`; local workshop: `previews/sound-workshop/`. Historical Core published/draft files remain regression fixtures, not approved current content. No game hook or release was activated.

The game adapter intentionally accepts only published revisions. Claude must promote the reviewed approved manifest explicitly before hooking it into gameplay; none of the current review drafts should bypass that guard. In the API example below, `approvedPublishedManifestURL` is the URL Claude sets after that promotion.

## Historical foundation and integration API

# Claude handoff: modular music and Core Collapse

## Read this first

The Administrator approved the implementation plan in this conversation. Arrangement **Core Collapse A** is the first track; its in-game identity is **Core Collapse** / `core-collapse`. The user wants a Music Editor artifact similar in workflow to the Card Editor, with independent layers, editable rules, audition, revision history and an explicit publish action. Claude builds that artifact and owns the existing game hooks and live artifact deployment under `AGENTS.md`.

**Status:** shared modules, configuration, asset builder, local-file loader, revision operations, development harness and regression tests are implemented. Existing game files have not been changed. This is not a live-game deployment, the completed fifteen-minute arrangement, a finished Music Editor artifact, or a boss-fight score.

## Audio delivery

The Administrator explicitly authorized the 32-asset upload to private `rhope-ops/no-more-beyond` on `gpt/core-collapse-music` on November 1, resolving the earlier approval blocker. All 32 manifest-listed FLAC assets are included under `audio/music/core-collapse/`; fresh checkouts need no separate pack.

The supplied ZIP passed installer SHA-256 and exact byte checks. Music preflight passes 19 tests and full FLAC decoding with exact frame/channel counts for all 32 files. The unchanged game now prints SMOKE PASS in Windows headless Chromium with the retained MIME setup. This is not validation of future game/music hookups or audio-enabled performance. No merge or live publication.

The separately saved ZIP remains a backup; its MP3 comparisons and full revised aggression track are not part of this repository upload.

## What changed musically

The old aggression layer followed the bass's root/fifth motion in overlapping low frequencies and was perceptually masked. Its RMS measured about -36.23 dBFS. The replacement is an original fixed-filter, restrained harmonic/noise texture concentrated in the midrange, with longer, irregular answer phrases and more space during the foreground theme. It measures about -27.00 dBFS; this is an orchestration and envelope change, not a volume-only edit. Revised full-mix sample peak is about 0.744. Measurements are not an assertion of listening quality.

The other six musical parts retain their notes, sound recipes, timing and relative levels. Runtime export includes standard 16-bit quantization; byte-identical source containers are not claimed. Rooted bass and aggression are stored mono with an equal-power panner that reconstructs their fixed authored position. All other layers retain stereo. No Carpenter Brut audio or other reference recording is included. The exact rejected `nova_brass`, related newer brass/solar/reed/horn recipes, detached shrill repeating notes and piano-like instruments are excluded from the new part.

## Files and contracts

| File | Responsibility |
|---|---|
| `data/music/track.schema.json` | Editor-facing JSON Schema; shared JS validation still enforces cross-field constraints |
| `music/digest.mjs` | Native or portable SHA-256 file integrity checks |
| `music/config.mjs` | Shared version-1 validation, gain/curve evaluation, section lookup and memory estimates |
| `music/engine.mjs` | Audio-clock scheduling, independent gains/pans, checksum-verified loading, bounded section cache, seek/pause/loop, failure recovery and disposal |
| `music/session.mjs` | Music state policy, aggression hold/deadband, bar-quantized changes, audition-only solo, independent overrides, suspension reasons and boss handoff |
| `music/game-adapter.mjs` | Explicit API for the owning game hooks; consumes normalized aggression without inventing gameplay mechanics |
| `music/local-assets.mjs` | FileList-backed fetcher so an artifact can load user-selected audio without private Site authentication/CORS assumptions |
| `music/revisions.mjs` | Pure draft, guarded publish and restore-as-draft operations; storage/CAS remains Claude's task |
| `data/music/index.json` | Track registry, default track and revision manifest URLs |
| `data/music/core-collapse.published.json` | Current r1 palette using original aggression |
| `data/music/core-collapse.draft.json` | r2 audition palette using revised aggression; parent is r1 |
| `previews/music-lab.html` / `.mjs` | Development audition harness using the same engine and policy |
| `tools/music/build_core_collapse.py` | Reproducible section export and revised sound synthesis |
| `tests/music/runtime.test.mjs` | Scheduling, schema, corruption, cancellation, buffering, state, revisions and local-loading regressions |

The editor-facing JSON Schema is `data/music/track.schema.json`; always also call `validateTrack()` for cross-field validation. The manifests contain BPM, exact PCM length, sections, content-addressed files and hashes, channels/pan, enabled state, gain dB, aggression curves, simulation-time curves, mode multipliers, optional named modifier curves and transition settings. Do not bake these into the editor or game code. Every layer remains independently disableable and adjustable. Solo is transient and must never be exported as saved mutes.

## Playback and memory

Each loop is 64 bars at 156 BPM, C minor, 4,342,154 frames at 44.1 kHz (98.46154 seconds). There are four contiguous 16-bar sections. The original seven full-length stereo buffers would occupy about 231.9 MiB of float PCM. Two current/upcoming sections with the two mono parts occupy about 99.4 MiB, excluding decoder/compressed-file transients and browser overhead. Verify real peak memory on target devices; this number is not a process-memory benchmark.

Every layer in a section starts at the same AudioContext timestamp. Next sections are scheduled ahead on that clock. Simulation slowdown does not alter playback rate. Delayed loading holds/restarts all layers together rather than letting individual instruments drift. A delayed scheduler tick reanchors the whole mix. Cache entries and source references are released as sections end; only three asset loads decode concurrently. Run end and boss handoff release the remaining buffers; external/shared audio contexts are never closed by music disposal. Checksums use Web Crypto on HTTPS/localhost, with a tested portable SHA-256 implementation for local HTTP preview. Production should use native Web Crypto to avoid synchronous hashing on the render thread.

## Exact game integration work remaining (Claude's lane)

Do not install wrappers. Replace the old owner at its existing call sites. At inspected base `5d6156f43695e283cee605ad13ed837cf3be4bf3`, `ring.js` owns `RingMusic`, `startAfterRing()` calls its reset, and `updateFlourishesAfterRing()` calls its sync. `system-bosses.js` has a separate boss stinger call. Those must not keep playing alongside the new owner.

1. Preload the module and manifest at boot, but do not block gameplay on audio/network failure. Report one bounded music error and keep effects/gameplay available.
2. Reuse the game's AudioContext through a factory and mark it externally owned. `startBase()` already creates/resumes it from New Game's trusted click. Do not close that context when disposing music:

```js
const musicReady = import('./music/game-adapter.mjs').then(({createGameMusic}) =>
  createGameMusic({
    manifestURL: approvedPublishedManifestURL,
    contextFactory: () => audioCtx,
    ownsContext: false,
    onStatus: handleMusicStatus,
    onBossScoreRequested: handOffToBossScore
  })
);
```

`handleMusicStatus` and `handOffToBossScore` are integration callbacks to implement, not new existing game functions. Retain the effects-volume bus. `setMaster` controls only the music gain node.

3. At the event that actually starts the combat timer, call `music.combatClockStarted(uniqueRunId)`. The opening's final timer-start event remains O-30; attach the hook at the actual clock start in the current build and relocate it when O-30 is decided. Do not score orbital/landing scenes by guessing a duration.
4. Call `music.update(snapshot, performance.now()/1000)`. It throttles policy work to 10 Hz, except state changes. Snapshot fields:

```js
{
  simulationSeconds: roundElapsed(),
  aggression: null, // Until the real normalized 0..1 signal exists.
  modifiers: {},  // Future normalized signals, never musical heuristics.
  chrono: aimingOrOVR,
  paused: state === 'pause',
  cards: state === 'upgrade',
  emerging: finalBossIsSpawning,
  volume: meta.settings.musicVolume
}
```

`aimingOrOVR` and `finalBossIsSpawning` denote real owning-state reads to wire, not invented globals. The current code uses several aim flags and OVR state; select those in the adapter call, not inside this independent module. Avoid polling enemy arrays or recomputing DPS for music.

5. Pause and cards keep a quiet compatible bass/harmony/atmosphere mix running. Chrono changes mix weight, not tempo. Developer pause and hidden-tab handling use `developerPaused(boolean)` and `visibilityChanged(boolean)`; their suspension reasons compose, so clearing one cannot resume over another.
6. When Indivisible finishes spawning, call `bossSpawnComplete()` once. It requests a separate boss score and fades this session score out over the configured short handoff. Spawn animation timing is WIP; do not hard-code a presumed duration. The reserved unheard emergence instrument and separate boss-fight music are not delivered here. Implement a deliberate fallback if no boss cue exists yet, rather than silently selecting an unrelated track.
7. On death, retirement, return to menu or a new run, stop/reset the session and cancel obsolete starts. Remove old RingMusic reset/sync/stinger routes or move intentional stingers under one owner. Keep settings and game save behavior intact.
8. Run smoke, equivalence/scenarios and an audio-enabled 4k-enemy performance comparison before merging/publishing. Add the new modules to CODEMAP; do not mark the original fifteen-minute score complete.

## Music Editor artifact specification

Build the editor around the modules above rather than reimplementing scheduling or curves. Initial views: track library, layer mixer, rule editor, event/state simulator and revision history. Preview the same published/draft manifest the game consumes. Provide gain dB, enable, solo, master volume, seek, loop, normalized aggression, run-minute, pause/cards/Chrono and spawn-complete controls. Show which revision is draft/live. Include both full-mix and isolated audition.

Support local folder selection through `localAssetFetcher`, or an explicitly approved media host with appropriate access/CORS. Private review-Site URLs, GitHub raw tokens and temporary signed URLs are not durable artifact asset storage. Do not make files public as a workaround. Replacing a layer requires a new content hash and verified duration/channel layout across all four sections; do not overwrite an old revision's asset.

Suggested persistent-storage interface: `loadPublished(trackId)`, `saveDraft(trackId, draft, expectedDraftVersion)`, `listVersions(trackId)`, `publishDraft(trackId, draftVersion, expectedPublishedRevision, note)`, `restoreAsDraft(trackId, version)`. Publish must compare-and-swap atomically. The pure revision helper checks the expected parent, but is not itself a database transaction. Preserve immutable snapshots and notes; restore creates a new draft. Browser-local preview settings are not the source of truth.

Initially the repository's published JSON is the game contract. If the artifact owns authoring records, provide an explicit sync/export back into that contract, with visible review and version history, like the Card Editor workflow. Prevent two independent published datasets.

## Remaining scope

- Audio delivery complete: 32 verified FLAC assets included on this branch.
- Claude builds the artifact UI/storage, wires the owning game hooks, runs game-level checks, merges and republishes.
- The Administrator auditions the new aggression instrument before promoting r2.
- Gameplay aggression/intelligence implementation and its final mappings are separate work; the music simulator is available now.
- Later: full-session musical development, additional tracks, and an extendable boss-emergence passage once visual timing is known.
