# Code size debt (kit 11.0.0 C4 cap)

Kit 11.0.0 sets the C4 file cap for hand-written code at 450 lines (`code-paste:` files keep 600). This repo has no code-standard baseline yet (`scripts/check.sh` shows `SKIP  code standard`), so no check fails on these files today. Measured 2026-11-25 with `wc -l` on tracked code files (.py, .js, .mjs, .sh, .c, .css, .html) that `.check.lock` does not list.

451-600 lines (the 11.0.0 step: list as debt or split): tools/music/claude_tracks.py 594, tools/music/claude_synth.py 575, previews/menu-claude.html 536, previews/claude-audio/desk.template.html 527, system-world.js 508, previews/proposal-book/harness.js 508, previews/proposal-book/parts/w3.js 473.

Over 600 lines: previews/proposal-book/index.html 3612, previews/omniversal-tuner.html 2769, tools/music/claude_fusion.py 1487, node-field.html 1368, previews/node-previewer.html 1363, previews/opening-claude.html 1101, previews/art-style.html 1019, previews/card-editor/index.html 989, tools/music/claude_sfx.py 755, previews/claude-audio/index.html 707, tools/music/claude_runs.py 680, tools/music/claude_song.py 636. Some are built or generated pages: mark them `code-paste:` or exclude them when the baseline is adopted.

Next: the Administrator decides when to adopt the code-standard baseline (`python3 scripts/code_standard.py --init`, docs/code-standard.md) and which files to split. A split of game code follows `.claude/skills/nmb-rules/SKILL.md` and keeps identical tests (`tools/equiv.py`).
