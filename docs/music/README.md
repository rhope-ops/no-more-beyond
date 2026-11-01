# Modular music

Start with [Claude's handoff](claude-handoff.md). Task status is in [the implementation checklist](../tasks/core-collapse-music.md).

The runtime and development harness are implemented. Existing game hooks and the Music Editor artifact remain Claude's work. The audio files are delivered separately while automatic approval review blocks their GitHub upload; the handoff links the complete verified pack. Do not merge as a finished live integration.

## Local development

After installing the pack locally:

```sh
python3 tools/music/install_asset_pack.py /path/to/Core_Collapse_Integration_Audio.zip
node --test tests/music/runtime.test.mjs
python3 tools/music/audit_assets.py
python3 -m http.server 8000
```

Open `http://localhost:8000/previews/music-lab.html`. The harness lets you compare original/reworked aggression, independently adjust layers, seek, solo, simulate music states and export a draft. This is an integration test tool, not the finished artifact editor. A selected local audio folder is an alternative to serving the assets from the repository.

## Regenerating audio

Requires Python numpy/scipy and libsndfile or Python soundfile, plus FFmpeg. The original full-length layer pack is `NMB_Core_Collapse_Loops_and_Layers.zip` from the music review. Extract it and use its `audio/core-loops/` directory as input:

```sh
python3 tools/music/build_core_collapse.py --source /path/to/audio/core-loops --output-root /path/to/fresh-build
```

The builder refuses to overwrite existing published manifests. Content hashes can change across encoders even when decoded PCM is equivalent; generate a new revision and review it, rather than silently rewriting a published revision.

All material is original project synthesis. No reference recording, copyrighted song extract or third-party sample is included in the audio delivery. File checks and numerical measurements do not certify subjective listening quality.
