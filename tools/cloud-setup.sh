#!/bin/bash
# Setup script for the "NMB" Claude Code cloud environment (claude.ai/code -> environment selector -> settings icon ->
# Setup script). Kept in the repo so changes are versioned; paste the whole file into the field.
# Runs as root on Ubuntu 24.04 before Claude Code starts; must exit 0 and finish in about 5 minutes so the
# environment snapshot is cached (later sessions skip it). Changing the script or the allowed hosts rebuilds the cache.
# Network: Limited + "Allow package managers" on, no extra domains (= default list: PyPI, Ubuntu archives; the Administrator 2026-11-11).
# The UI no longer offers "Trusted"; this is its equivalent. No Playwright download hosts are needed:
# Playwright 1.63.0 uses the image's preinstalled Chromium build 1243 in /opt/pw-browsers (verified 2026-11-10).
# Sessions in another environment get Playwright from the SessionStart hook .claude/hooks/session-start.sh.
set -u
export DEBIAN_FRONTEND=noninteractive PIP_BREAK_SYSTEM_PACKAGES=1 PIP_DISABLE_PIP_VERSION_CHECK=1

# ffmpeg: Opus encode/decode for tools/music (claude_sfx.py, mixcheck.py). Skip when the image already has it.
if ! command -v ffmpeg >/dev/null; then
  ( apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null ) || echo "ffmpeg install failed (music tools only)" &
fi

# Python test + audio stack, pinned. Playwright 1.63 matches the preinstalled Chromium; scipy, soundfile and numba
# are the versions of docs/audit/cc-env-check.md, numpy the image version (this set installs and imports together, 2026-12-03).
python3 -m pip install -q "playwright==1.63.0" "numpy==2.5.3" "scipy==1.18.1" "soundfile==0.14.0" "numba==0.68.1" || echo "pip install had errors"
wait

# Report what the session will have (shows in the setup log). Never download a browser here.
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}"
python3 -c "
from importlib.metadata import version
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); print('playwright', version('playwright'), 'chromium', b.version); b.close()
" || echo "chromium launch failed: check that /opt/pw-browsers has the build Playwright 1.63.0 expects"
ffmpeg -version 2>/dev/null | head -1 || true
exit 0
