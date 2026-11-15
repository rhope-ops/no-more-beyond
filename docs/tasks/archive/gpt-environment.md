# GPT (Codex) environment (Windows, the Administrator's machine)
Moved out of AGENTS.md on 2026-11-07; only GPT needs it.

- Bundled Python: `C:/Users/<user>/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`. Set `PYTHONUTF8=1`, `PYTHONPATH=.venv/testdeps`, `PLAYWRIGHT_BROWSERS_PATH=.venv/browsers`.
- Smoke: `.venv/run_smoke.py` (Windows serves `.mjs` as text/plain; it registers text/javascript, then runs `tools/smoke.py` unchanged). Other tools that load `.mjs`: `.venv/run_tool.py <tool> <args>`.
- All browser launches headless and muted. Browser/process tests may need elevated execution access.
- No claude.ai access: GPT cannot read or write the Card Editor, Omniversal Tuner, Music Desk or game artifacts, and cannot publish. Ask Claude (via the Administrator) for anything there; the Claude Code lane can do it from a brief.
