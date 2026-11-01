# Three-track soundtrack handoff — November 1, 2026

Branch `gpt/core-collapse-music`, PR #10. This checkpoint supersedes the first Core Collapse r1/r2 listening handoff. Tyler explicitly requested pushing the current music regardless of whether the latest new Core layer is accepted.

## Current listening status

| Song | Current content | Listening status |
| --- | --- | --- |
| Core Collapse | Collapse surge replaces the rejected foreground tune with eight harmony-derived pressure/release swells. New bass-locked and original aggression choices remain. | New surge is an unapproved audition. Earlier melody and aggression attempts were rejected; do not mistake historical fixtures for approved music. |
| Kaleidoscope | Renamed from Isolation. Latest theme is the restrained root–fifth–root pattern with rests. | Listening draft; no acceptance received. |
| Tidal Dominion | 168 BPM, 48-bar, seven-layer water/gravity/ancient-alien audition. | Tyler approved it immediately. Its palette, levels, timing, source assets and downloads are unchanged. |

Approval of a sound is separate from publication of a game/editor revision. All current review manifests intentionally remain drafts. `data/music/index.json` records listening status; no new published game revision is silently minted. The historical Core `.published.json` and `.draft.json` are retained regression fixtures, not current recommendations. The game adapter rejects drafts by design; Claude must explicitly promote the reviewed track metadata before activating a game hook. No existing game hook was changed.

## Review locally

```sh
python tools/music/preflight.py
python tools/music/serve.py
```

Open `http://127.0.0.1:8000/previews/sound-workshop/`. The complete three-song review site, layers, solo/mute, with/without comparisons, levels, presets, mode previews, looping, seeking, section jumps and downloads work from the checkout. There are no private Site, Library, signed URL, GitHub token or CORS dependencies. Ratings and layer-note forms remain removed; feedback happens in chat.

`data/music/workshop.json` selects exact current revisions. `audio/music/` contains hashed section FLACs; `audio/music/audition/` contains the full mixes and independent full-length layer downloads. The import report records exact source-copy hashes. The older music-lab entry redirects to this workshop to avoid presenting a rejected historic draft as current.

## Sources and validation

- Existing shared music engine, session policy, revisions, schema, local-file loader and explicit game adapter are retained.
- `tools/music/composition.py` contains portable pure synthesis extracted without arithmetic changes from the original authoring sources. `rebuild_current_parts.py --output FRESH_DIRECTORY` regenerates Collapse surge, bass-locked aggression, Kaleidoscope's current theme all seven Tidal layers and all six preserved Kaleidoscope backing layers, and compares the quantized PCM exactly with repository assets.
- `docs/music/workshop/composition-source.zip` retains the source-only historical composition recipes. Some historical derivative scripts reference Site Git baselines; the portable current-parts builder does not require them. Original Core backing assets and historical Core regression fixtures remain included.
- Music preflight covers runtime regression tests, the current three-track catalog, file integrity and complete lossless decoding of every current/historical manifest asset. `tests/music/workshop.py` covers actual muted browser decoding, aligned start times, current layer controls and loop boundaries. Playwright is needed only for that optional browser suite.
- Baseline and final game smoke are recorded separately. No audio-enabled game benchmark, integrated gameplay acceptance, fifteen-minute arrangement, boss score or deployed game is claimed.

## Claude's next work

Use `docs/music/claude-handoff.md` for the API/lifecycle and Music Editor storage requirements. Review/merge PR #10, preserve Tidal's accepted sound, obtain listening acceptance for Core/Kaleidoscope before promoting them, build the editor artifact, explicitly promote the appropriate approved manifest, connect owning game hooks and remove the old RingMusic route. Run the required game equivalence/scenarios and an audio-enabled performance check before a separate game release. Only Claude publishes the playable game artifact; this handoff updates the listening workshop and repository only.

Current listening Site: https://nmb-music-review.perkyhorse15.chatgpt.site (version 16, source f687f11c4d3f14789be596c31360bd9c85fcc08a). Repository copy preserves all current asset/download bytes; relative URLs are adapted for the local preview.

Validation at handoff: 20 music tests PASS; 96 unique runtime FLACs across six current/historical manifests fully decoded with exact hashes/bytes/frames/channels; 16 portable synthesized parts reproduce quantized PCM exactly; repository workshop browser PASS with no page errors; baseline and final unchanged-game SMOKE PASS.

`tools/music/build_isolation_source.py` preserves the original Isolation/Kaleidoscope foundation recipe and seed. The current-part rebuild includes its six unchanged backing layers as exact PCM comparisons, so the renamed track has its original synthesis source as well as the latest theme source.
