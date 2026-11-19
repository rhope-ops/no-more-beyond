#!/bin/bash
# Cloud sessions: make tools/smoke.py and the other browser checks runnable even when the session did not
# start in the "NMB" environment (whose setup script, tools/cloud-setup.sh, already does this).
set -euo pipefail
# Git hooks for every agent (the kit's scripts/git-hooks/pre-push blocks force-pushes; the Administrator 2026-11-11; kit
# conversion 2026-11-19). When no hooks path is set, or it is the old tools/git-hooks, point it at the kit's folder (the
# same absolute path scripts/session_checkin.sh sets). The old folder counts in any form: relative or absolute, with or
# without a trailing slash. Another hooks path is kept.
hp=$(git -C "${CLAUDE_PROJECT_DIR:-.}" config --get core.hooksPath || true)
case "${hp%/}" in ''|tools/git-hooks|*/tools/git-hooks) old=1 ;; *) old=0 ;; esac
if [ "$old" = 1 ]; then
  git -C "${CLAUDE_PROJECT_DIR:-.}" config core.hooksPath "$(cd "${CLAUDE_PROJECT_DIR:-.}" && pwd -P)/scripts/git-hooks" || true
fi
# Personal-data guard: list source, entry count, fingerprint (compare it between places) and tier; never the names.
if [ -f "${CLAUDE_PROJECT_DIR:-.}/.check" ]; then (cd "${CLAUDE_PROJECT_DIR:-.}" && bash scripts/check.sh --status) || true; fi
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then exit 0; fi
cd "${CLAUDE_PROJECT_DIR:-.}"

# Python Playwright, pinned to 1.63.0 to match the preinstalled Chromium build.
PW_VERSION=1.63.0
pyhashes="$(python3 -I -c 'import sysconfig; print(sysconfig.get_path("purelib"))')/.session-start.sha256"
if ! sha256sum --check --status "$pyhashes" 2>/dev/null \
   || ! python3 -I -c "import importlib.metadata as m; assert m.version('playwright') == '$PW_VERSION'" 2>/dev/null; then
  rm -f "$pyhashes"
  PIP_BREAK_SYSTEM_PACKAGES=1 python3 -m pip install -q --disable-pip-version-check "playwright==$PW_VERSION"
  sha256sum .claude/hooks/session-start.sh > "$pyhashes" || rm -f "$pyhashes"
fi

# Reuse a preinstalled Chromium instead of downloading one (blocked on Limited networks).
if [ -d /opt/pw-browsers ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo 'export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers' >> "$CLAUDE_ENV_FILE"
fi
