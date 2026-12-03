#!/usr/bin/env bash
# No More Beyond project checks, run last by the kit's scripts/check.sh. Pass = exit 0.
# Full lane (no argument): python3 tools/check.py --base origin/main, which picks lint, smoke, equiv and bench from the
# diff (.claude/skills/verify/PROJECT.md "Checks"). Fast lane (--fast, each push to a branch): the fast lints only
# (python3 tools/check.py --lint); the full lane runs before each merge (.claude/skills/deliver/PROJECT.md).
# Both lanes first run the self-test of tools/check.py (python3 tools/check.py --test; no browser, about 1 s).
# Network: none itself (smoke and bench start a local server and a headless browser).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
case "${1:-}" in --fast|"") python3 tools/check.py --test >/dev/null || { python3 tools/check.py --test; exit 1; } ;; esac
case "${1:-}" in
  --fast) exec python3 tools/check.py --lint ;;
  "") exec python3 tools/check.py --base origin/main ;;
  *) echo "usage: scripts/check.local.sh [--fast]" >&2; exit 2 ;;
esac
