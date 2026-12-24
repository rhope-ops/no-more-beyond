#!/usr/bin/env bash
# No More Beyond project checks, run last by the kit's scripts/check.sh. Pass = exit 0.
# Full lane (no argument): python3 tools/check.py --base origin/main, which picks lint, smoke, equiv and bench from the
# diff (.claude/skills/verify/PROJECT.md "Checks"). Fast lane (--fast, each push to a branch): the fast lints only
# (python3 tools/check.py --lint); the full lane runs before each merge (.claude/skills/deliver/PROJECT.md).
# The full lane then runs the simulation tests of the Westerlund preview (node --test, about 2 min; the Maintainer, 2026-12-21).
# Both lanes first run the self-test of tools/check.py (python3 tools/check.py --test; no browser, about 1 s).
# CI (GITHUB_ACTIONS=true) runs those simulation tests in parallel jobs of their own, .github/workflows/simulation.yml (one
# job reached its 20-minute limit; the Maintainer, 2026-12-23), and fails here when that workflow does not run them.
# CI also adds --no-perf: the bench is too slow for the 2-core runner; the orchestrator runs perf
# locally before a merge (the Maintainer, 2026-12-12, docs/DECISIONS.md).
# Network: none itself (smoke and bench start a local server and a headless browser).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
case "${1:-}" in --fast|"") python3 tools/check.py --test >/dev/null || { python3 tools/check.py --test; exit 1; } ;; esac
if [ -z "${1:-}" ]; then
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then
    grep -q 'run-tests.mjs --part=' .github/workflows/simulation.yml || { echo "FAIL: .github/workflows/simulation.yml does not run the simulation tests" >&2; exit 1; }
    echo "simulation tests: in the jobs of .github/workflows/simulation.yml"
  else node --test previews/westerlund/*.test.mjs; fi
fi
case "${1:-}" in
  --fast) exec python3 tools/check.py --lint ;;
  "") if [ "${GITHUB_ACTIONS:-}" = "true" ]; then exec python3 tools/check.py --base origin/main --no-perf; fi
      exec python3 tools/check.py --base origin/main ;;
  *) echo "usage: scripts/check.local.sh [--fast]" >&2; exit 2 ;;
esac
