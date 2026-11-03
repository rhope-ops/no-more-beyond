# CC brief: environment check (first run)

Goal: prove the NMB validation environment can run every check, and record baseline numbers on current `main`.
Branch: `cc/env-check`. Allowed files: new files under `docs/audit/` only.

Run, in order, one at a time:
1. `python3 tools/smoke.py` -> must print SMOKE PASS.
2. `python3 tools/equiv.py --ref b02e42c` -> EQUIVALENT expected.
3. `python3 tools/bench.py bmr-4000 --label cc-baseline` and `python3 tools/bench.py mixed-4000 --label cc-baseline`
   (`tools/bench.py` takes `[scenario] [--label NAME]` and runs the bench when called; don't edit a tool to make a run pass).
4. `python3 tools/drawprof.py bmr-4000 mixed-4000 --json docs/audit/cc-env-drawprof.json`
5. `python3 tools/screens.py --out /tmp/screens` -> report page errors (should be none); don't commit PNGs.
6. `python3 tools/music/mixlive.py` -> report "music minus effects while firing" (Nov 3 reference: +2.0 dB).

Done: `docs/audit/cc-env-check.md` with each command, pass/fail, the numbers, the playwright/ffmpeg versions and
setup problems if any; PR `CC: environment check` to main. No game code changes. No design decisions.
