#!/usr/bin/env bash
# The checks of this repo. Last line: CHECK PASS or CHECK FAIL.
#   scripts/check.sh          before a merge: private data, the self-tests of the tools, the simulations of Westerlund, the game tests that fit the change
#   scripts/check.sh --fast   on each push: private data and the quick lints
#   scripts/check.sh --fast --no-content   the same without the private data (the pre-push hook looks at that itself)
# On GitHub (GITHUB_ACTIONS=true) the simulations run in .github/workflows/simulation.yml, private data in a step of its own, and the
# speed test is left out (the computers there are too slow for it; the Administrator, 2026-12-12).
set -uo pipefail
# A push from a linked worktree hands these to the hook. With them the self-tests would commit into this repo and not into their own.
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_PREFIX GIT_COMMON_DIR GIT_IMPLICIT_WORK_TREE GIT_CONFIG_PARAMETERS GIT_CONFIG_COUNT
cd "$(git rev-parse --show-toplevel)" || exit 1
fast=0 content=1 ci="${GITHUB_ACTIONS:-}"
for a in "$@"; do case "$a" in --fast) fast=1 ;; --no-content) content=0 ;; *) echo "usage: scripts/check.sh [--fast] [--no-content]" >&2; exit 2 ;; esac; done
failed=0
run() { local name=$1 out; shift; if out=$("$@" 2>&1); then echo "PASS  $name$(case "$out" in *"names NOT checked"*) echo " (the list of names is missing: names NOT checked)" ;; esac)"; else printf '%s\n' "$out"; echo "FAIL  $name"; failed=1; fi; }
[ "$content" = 0 ] || [ "$ci" = true ] || run "private data" python3 scripts/check_content.py --all
run "tools/check.py itself" python3 tools/check.py --test
if [ "$fast" = 1 ]; then run "lints" python3 tools/check.py --lint
else
  run "the private-data check itself" python3 scripts/check_content.py --test
  run "the push hook itself" bash scripts/git-hooks/pre-push --test
  if [ "$ci" = true ]; then
    run "every simulation has its part" node --test previews/westerlund/run-tests.test.mjs
    run "game tests" python3 tools/check.py --base origin/main --no-perf
  else
    run "simulations" node --test previews/westerlund/*.test.mjs
    run "game tests" python3 tools/check.py --base origin/main
  fi
fi
[ "$failed" = 0 ] && echo "CHECK PASS" || { echo "CHECK FAIL"; exit 1; }
