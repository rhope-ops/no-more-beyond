#!/bin/bash
# Setup script for the "NMB validation" Claude Code cloud environment (claude.ai/code -> environment selector ->
# New environment -> Setup script). Kept in the repo so changes are versioned; paste the whole file into the field.
# Runs as root on Ubuntu 24.04 before Claude Code starts; must exit 0 and finish in about 5 minutes so the
# environment snapshot is cached (later sessions skip it).
# Network (environment dialog, Nov 3 UI): Limited + "Allow package managers" (PyPI for pip, Ubuntu archives for apt).
# Chromium comes from Playwright's own download hosts, not a package manager. If the dialog lets you add domains, add
#   cdn.playwright.dev   playwright.download.prss.microsoft.com   playwright.azureedge.net
# otherwise use Full. A blocked download shows as "chromium install failed" in the setup log; the session still starts.
set -u
export DEBIAN_FRONTEND=noninteractive PIP_BREAK_SYSTEM_PACKAGES=1 PIP_DISABLE_PIP_VERSION_CHECK=1

# ffmpeg: Opus encode/decode for tools/music (claude_sfx.py, mixcheck.py)
( apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null ) || echo "ffmpeg install failed (music tools only)" &

# Python test + audio stack. Playwright 1.63 matches GPT's environment so results are comparable.
python3 -m pip install -q "playwright==1.63.0" numpy scipy soundfile numba || echo "pip install had errors"
python3 -m playwright install --with-deps chromium || echo "chromium install failed: check the Playwright hosts in Allowed domains"
wait

# Report what the session will have (shows in the setup log)
python3 -c "import playwright; print('playwright', playwright.__version__)" || true
ffmpeg -version 2>/dev/null | head -1 || true
exit 0
