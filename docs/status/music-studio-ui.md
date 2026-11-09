# Music Studio UI rebuild (claude.ai lane)
- Tyler, Nov 9: the Studio is not usable on a phone after the Tactical Neon rework; rebuild it with the ICF Companion lessons. 3 layout proposals on branch `claude/music-studio-proposals`: `previews/music-studio/` (index, a.html Tabs, b.html Player, c.html Review; shared common.css/common.js/data.js; mock audio).
- Baseline (current template, 390 px, `tools/ui_audit.py`): 211 of 221 controls under 44 px, 204 of 307 text nodes under 12 px, 27 under 4.5:1, page 4,636 px. Each proposal: 0 / 0 / 0, light and dark, 390 and 1280 px.
AWAITING MERGE OK: claude/music-studio-proposals — pick A, B or C (or a mix); then port the pick onto the real engine in previews/claude-audio/desk.template.html and republish the Music Studio.
