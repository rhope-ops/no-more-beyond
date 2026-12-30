---
name: verify
description: Which checks a change needs, and how to see that it works. Use before you say that something works.
---
# Check a change
`python3 tools/check.py` picks the checks from the files you changed and runs them one at a time (`--dry-run` shows the plan).

| Change | Check |
|---|---|
| Westerlund rules | `node --test previews/westerlund/<name>.test.mjs`; all of them run on the pull request |
| Westerlund's look | the workflow `browser` on GitHub draws pictures (`tests/*_visual_e2e.py`). Judge them at the distance and in the motion of the game, and ask whether anything hides an attack |
| Older game, any code | `python3 tools/smoke.py` prints SMOKE PASS |
| Behavior must stay the same | also `python3 tools/equiv.py --ref <ref>` prints EQUIVALENT, and `tools/equiv_scenarios.py --ref <ref>` for saves, bosses, cards or drawing. Smoke alone once passed broken behavior |
| Drawn or computed in every frame | `python3 tools/bench.py bmr-4000` against `bench/README.md`; under 5 % is noise |

- Before you run it, write down what you will see when it works and when it doesn't.
- Speed on a computer without a graphics chip says nothing about the Administrator's. Compare before and after only.
- `node .claude/skills/verify/measure.mjs <page>` measures contrast, button sizes and sideways scrolling.
