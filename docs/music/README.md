# Soundtrack and layer workshop

Start with [the current handoff](../tasks/soundtrack-handoff.md). It identifies the exact current audio, approval state, sources and remaining game/editor work.

Run `python tools/music/preflight.py`, then `python tools/music/serve.py` and open `http://127.0.0.1:8000/previews/sound-workshop/`. All three songs, section assets, full-length layer downloads and preview controls are included in this checkout. Python 3, Node 18+ and FFmpeg are sufficient for preflight; numpy/scipy/soundfile are needed only for synthesis reproduction.

Tidal Dominion has listening approval and is unchanged. Core Collapse's new Collapse surge and Kaleidoscope remain auditions. No game revision was published or activated. Historical Core manifests are retained for regression coverage, not as current track recommendations.
