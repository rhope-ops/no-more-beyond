# Task brief: per-minute balance simulation report for O-33 (GPT lane)

**Owner:** GPT (Codex). **Branch:** `gpt/o33-balance-sim`. **Deliver:** one pull request to `main`; do not push to `main`.
Read `AGENTS.md`, `CLAUDE.md`, `CODEMAP.md`, and `docs/design.md` §2 (run length, level curve) and open item **O-33** first.
Expected size: 4 to 6 hours. Push after each part.

## Why
The user's baseline is **LVL 60 at 15:00** (`GAME.progression.levelCurve`, set in v46). An earlier auto-play
simulation (v44) reached only LVL 26 by 15:00: kill income collapses once the swarm outscales the build, so EXP
stops arriving. O-33 wants balance worked backwards from pacing, but nobody can yet say what a "fair" build looks
like. This report gives the user the numbers to decide: per minute, how much enemy health arrives versus how much
damage a build can deliver, for weak, average and strong builds.

## Part A: simulator (`tools/balance_sim.py`)
Headless Chromium, same harness style as `tools/equiv.py` (seeded `Math.random`, fake clock, frame loop driven
manually, `sound=false`). Run a full 15:00 round per seed with auto-play:
1. **Player bot:** keeps moving in a slow circle at a fixed radius from spawn, holds LMB toward the densest nearby
   cluster, casts every owned manual weapon when ready (SLC at the densest point in range, SWP across the densest
   line, NAM at the densest point, DRN when ready, CLR full charge, OVR when NVN allows). Keep the bot simple and
   document its rules; the point is a consistent yardstick, not a strong player.
2. **Drafting policies** (choose from the real offers via `takeOffer`, never by editing state):
   - `none`: never takes EXP cards (Assimilation), random otherwise.
   - `some`: takes Assimilation when offered at most every third draft, random otherwise.
   - `all`: always prefers Assimilation, then the most-invested weapon's paths.
   - `focused`: always prefers the most-invested weapon's Force > Recurrence > Generation (a "strong build" proxy).
3. **Invincibility switch** `--immortal`: player cannot die (set `p.hp=p.max` each tick) so every run reaches 15:00
   and you measure income, not survival. Also run without it and record time of death.
4. Per simulated minute record: level, total EXP, kills, enemies alive, **enemy health spawned per second**
   (sum of `maxHp` of enemies created that minute / 60), **player damage dealt per second** (from `weaponTotals`
   deltas), the ratio dealt/spawned, cards held, and `simMs` average (to flag runs that hit engine budgets).
5. At least 5 seeds per policy. Output `data/balance/<policy>.json` (one object per minute, per seed) and a summary
   CSV `data/balance/summary.csv` (median and min/max across seeds per minute).

## Part B: report (`docs/audit/balance-o33.md`)
- One table per policy: minute 1..15 rows; columns level, EXP, kills, alive, spawned HP/s, dealt DPS, ratio.
- The minute where the ratio first drops below 1.0 and stays there ("overrun minute") per policy.
- Level reached at 15:00 per policy vs the 60 target, and which minutes lose the most levels against the curve.
- Plain-language findings: for example "average build deals 0.6x the arriving health from 7:00 on". No design
  decisions: list 2 to 3 candidate margins (e.g. average build ratio ≥ 1.1 through 12:00) for the user to pick.

## Rules
- New files only: `tools/balance_sim.py`, `data/balance/*`, `docs/audit/balance-o33.md`. No game code, `catalog.js`,
  design.md or Card Editor changes. If the harness needs a game hook, describe it in the PR instead of adding it.
- Do not retune anything. Card power and spawn curves stay as built (v46, `main` at or after `6a25561`).
- Bound runtime: if a full 15:00 run is too slow headless, simulate at a fixed timestep with drawing disabled
  (`draw = () => {}` inside the page) and say so in the report.
- Report any crash, budget saturation (`SWARM_LIMIT`, `hostileLimit`) or engine cap that distorts the numbers.
