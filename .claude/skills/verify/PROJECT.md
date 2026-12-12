# Verify: what No More Beyond adds

Read with `.claude/skills/verify/SKILL.md`; this file wins over it (AGENTS.md "Kit origin"). Moved word for word from the old AGENTS.md "Checks" by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md). `scripts/check.sh` runs `tools/check.py` through `scripts/check.local.sh`; the rule "No GitHub Actions" is in AGENTS.md "Project rules".

## Checks (pick by what changed)
`python3 tools/check.py [--refactor] [--perf]` applies these rules to your diff and runs them one at a time (`--dry-run` shows the plan).
- Any game code: `python3 tools/smoke.py` prints SMOKE PASS.
- Refactor (behavior meant to stay the same): also `python3 tools/equiv.py --ref <ref>` prints EQUIVALENT, plus `tools/equiv_scenarios.py --ref <ref>` for saves, bosses, finale, cards, OVR or drawing. Smoke alone once passed broken behavior (253f6d9).
- Per-frame or performance-sensitive code: `python3 tools/bench.py bmr-4000` vs `bench/README.md`; under 5% is noise.
