**Current extension:** Indivisible adds three increasingly experimental boss proposals under one entry. See [indivisible-proposals.md](indivisible-proposals.md). Current catalog: seven songs / ten versions; 256 active sections, 80 full-mix/layer downloads plus two references; audit 264 assets / twelve manifests; 58 reproducible parts. Existing six songs are unchanged. Six-track figures below describe the preceding checkpoint.

# Six-track soundtrack handoff — November 1, 2026

Branch `gpt/core-collapse-music`, PR #10. The current review catalog is `data/music/workshop.json`; historical Core fixtures are not current listening recommendations.

| Song | Current listening state |
| --- | --- |
| Core Collapse | Collapse surge was positively received by the Administrator. Its harmonic swells and both aggression choices are preserved unchanged. |
| Kaleidoscope | Latest root–fifth–root theme remains a listening draft. |
| Tidal Dominion | Explicitly approved immediately. All audio, levels, timing and assets are unchanged. |
| Jovian Mass | New 160 BPM, 48-bar / 72-second layered development of the old slow gravity study. Original motifs, harmonic route and piano-to-bowed character retained; new percussion/pressure foundation. Audition pending. |
| Great Red Silence | Entirely recomposed at 104 BPM, 32 bars / 73.85 seconds: death, despair and dread. Funeral heartbeat, sinking minor harmony, falling lament and slow abrasion replace all seven layers. Listening draft; user feedback pending. |
| Celestial Ascendant | New 170 BPM, 48-bar / 67.76-second hopeful triumph cue: open major harmony, rising string-like motifs and unpitched starlight shimmer. Audition pending. |

The two original Jovian MP3 studies are preserved as exact reference downloads in addition to the new layered arrangements. Older sparse piano is retained only in Jovian Mass; the new Great Red Silence uses none; Celestial Ascendant uses no piano, bell, mallet, horn or shrill lead recipe. All audio is original project synthesis, with no reference-recording samples.

## Review and validate

Run `python tools/music/preflight.py`, then `python tools/music/serve.py`; open `http://127.0.0.1:8000/previews/sound-workshop/`. Six songs, seven layers each, solo/mute/hear-alone, levels, presets, mode preview, section jumps, seek/loop, full-mix downloads and layer downloads are self-contained. Ratings and notes remain removed; feedback happens in chat. Historical music-lab redirects here.

Current active media: 172 hashed section FLACs, 56 full-mix/layer downloads and two original-study MP3s. The full preflight also checks eight retained historical Core section assets: 180 unique runtime FLACs across nine manifests. Twenty music tests pass. The six-song muted browser suite covers actual playback, new-song solos and loop wraps, original references and mobile layout, with no page errors. Source-level and numerical checks do not assert listening acceptance.

`tools/music/rebuild_current_parts.py --output FRESH_DIRECTORY` regenerates 37 current parts and compares quantized PCM exactly: two current Core parts, all seven Kaleidoscope parts, all seven Tidal parts and all 21 new-song parts. Requires numpy/scipy/soundfile. Pure portable synthesis is in `tools/music/composition.py`; the original Kaleidoscope foundation is `build_isolation_source.py`. The source-only historical archive retains original composition recipes; old derivative scripts may refer to Site Git baselines, while the portable builder does not. Import and preservation reports are in `docs/music/workshop/`.

## Approval, game integration and handoff

All current review manifests remain drafts. Listening approval is recorded separately in `data/music/index.json`; no published game revision or game-hook activation is silently performed. The game adapter intentionally rejects drafts. Historical Core `.published.json` and `.draft.json` remain regression fixtures, not approved current content.

Claude owns review/merge, explicit promotion of reviewed metadata, the Music Editor UI/storage, owning game hooks and replacement of old RingMusic routing. See `docs/music/claude-handoff.md` for API/lifecycle/storage details. Game equivalence/scenarios and an audio-enabled performance comparison are required before a separate playable-game release. This music package does not claim a completed fifteen-minute arrangement, boss score, integrated game acceptance or new game publication.

Hosting note: the Sites source Git endpoint enforces a 64 MiB per-push limit. This extension was uploaded as three song-sized asset commits followed by final metadata, without rewriting any pushed history. The final source tree matches the verified complete build exactly; no partial Site version was deployed.

Previous listening publication (superseded by the Great Red Silence rework): https://nmb-music-review.perkyhorse15.chatgpt.site, version 17, source 7dd234b2d92f745fce82f01c3eb8e9fa41fdd8e0. The repository preview uses the same audio and adapted local URLs. No playable-game publication is included.

Great Red Silence r2 source: `scripts/red_descent.py` in the source snapshot; portable `composition.despair_song()`. `rebuild_red_descent.py` supersedes the old three-song builder for this song. All other five songs were protected (207 files, unchanged hashes); all 28 replacement sections fully decoded. Existing original-study MP3 remains available as historical reference.

Current Great Red Silence listening publication: version 18, source fb160be7b07e486d785d16cf6f1235db48c97657. Validation: 20 music tests; 180 fully decoded assets across nine manifests; 37 exact rebuilt PCM matches; six-song browser PASS; baseline and final game SMOKE PASS.
