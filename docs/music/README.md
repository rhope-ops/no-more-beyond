**Indivisible proposals added:** seven-song workshop, with Sovereign, Siege Mind and Fracture / Unison selectable under Indivisible. All are compact listening drafts; no game integration. See `docs/tasks/indivisible-proposals.md` for current counts and remaining work.

**Great Red Silence r2:** fully recomposed at 104 BPM for death, despair and dread; all seven layers replaced. The other five songs are unchanged. See the current soundtrack handoff and `workshop/red-descent.json`.

# Soundtrack and layer workshop

Start with [the current six-track handoff](../tasks/soundtrack-handoff.md). It records the exact current audio, approval state, sources and remaining game/editor work.

Run `python tools/music/preflight.py`, then `python tools/music/serve.py`; open `http://127.0.0.1:8000/previews/sound-workshop/`. All six songs, section assets, full-length layer downloads and previews are included. Python 3, Node 18+ and FFmpeg suffice for preflight; numpy/scipy/soundfile are needed only for synthesis reproduction.

Core Collapse's Collapse surge was positively received. Tidal Dominion has explicit listening approval. Those songs and Kaleidoscope are unchanged in this extension. The Jovian developments and Celestial Ascendant await listening feedback. No game revision was published or activated. Historical Core fixtures remain for regression coverage only.
