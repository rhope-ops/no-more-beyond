# T35 review: gpt/interim → main (Claude Code, 2026-11-07)

Branch `gpt/interim` at `dfc3792` (T12, T13, T14 via T36; 25 commits, 184 files). Reviewed on `review/gpt-interim` = gpt/interim + origin/main `42631bb` (merge commit; doc conflicts in AGENTS.md, CODEMAP.md, docs/code-review.md took main's version, bench_pairs row gained the valid-pairs note, `docs/load-order.md` regenerated).

## Checks

| Check | Result |
|---|---|
| `tools/check.py --lint` | FAIL: 3 PNGs over 500 KB (`docs/audit/T36/busy-combat-stress.png` 1774 KB, `busy-combat-stress-1500.png` 1690 KB, `packaged-nvn.png` 899 KB). Branch adds 7.0 MB under `docs/audit/`. |
| `tools/smoke.py` | SMOKE PASS |
| `equiv_scenarios --ref origin/main --jobs 1` (per scenario) | saves, skills, ovr EQUIVALENT; bosses, finale, cards, draw DIFFERENT; every tree STABLE twice |
| `bench_pairs --ref origin/main --jobs 1` | bmr-4000: 2/3 valid pairs, sim 8.07 → 7.99 ms (−0.9%), draw 6.16 → 6.53 ms (+6.1%). mixed-4000: 0/3 valid (≥500 ms stalls in both trees); sim base 9.59 / 9.87 / 10.41 vs current 17.85 / 17.87 / 18.05 ms (mean +80%, every pair), draw 4.56–4.85 vs 4.79–5.04 ms (≈ +3%) |
| `drawprof mixed-4000 --cpu` (current) | self time: `steerTorrent` 0.7%, `torrentInSwarm` 0.6%, `rebuildTorrentField` 0.4% vs `updateSiegeSwarm` 0.8%; Torrent planning is the largest sim cost |

Raw JSON: scratchpad of this session, not committed (headless SwiftShader; code-change comparison only).

## Scenario differences (all expected from T12–T14)
- finale: Sanctum/Null source NVN reserves exactly ×0.5 (T12 Normal values).
- draw: one fewer fill call per phase (T12 loot batches, 0.25 drop probability); Torrent positions and fire timers (T14 band, 10 − 2I beat).
- bosses, cards: enemy positions and hit counts; per-weapon damage moves both ways (e.g. SWP 179k → 154k in one phase, NAM +1.5k in another); `megaCreated` later (T13 schedule clock, `megaAt` 180 on s(t)).

## Design conformance (design.md §2 "Normal difficulty")
T12 (0.5 internal, ×0.5 elite/boss/link/external, p 0.25, 10 s life, shimmer 1→6 Hz over the last 60%, drop-time merge only, oldest replaced at 384), T13 (s(t) through (60,60), (300,180), (600,600); early Torrent groups 3–6, one per 20 s, ≤27 by 3:00, no swarm-event Torrents before 3:00) and T14 (range 880, band 704–880, retreat 0.9 × speed, spacing 220, swarm 3 within 300, interval 10 − 2I) match the [PROVISIONAL] rows. Acceptance targets not met and not retuned: T13 bot survival 142 s (target ≥180 s), 7/10 mapped-rate windows; Echoes at 8:00 21 → 17 (−19%, D27).

## Findings
- MAJOR: mixed-4000 sim +80% (≈ +8 ms/frame at 4,000 enemies, ~570 Torrents); cause is per-Torrent `torrentInSwarm` scans (up to 3 per Torrent per frame, 9 cells each, early exit only on success). Violates "FPS first" unless fixed or accepted.
- MAJOR (process): 4.4 MB of PNG evidence over the 500 KB limit; a merge commit puts it in main's history.
- MINOR: bmr-4000 draw +6.1% (just over noise); likely the 8 opacity-bucket loot fills.
- MINOR: saturated `nvnDeposit` scans all 384 pickups for the oldest on each deposit (bounded).
- NOTE: T36 published the build to an external public ChatGPT Site (v42), recorded as the Administrator's Nov 6 request.

## After the Administrator's decisions (A2 fix, B1, deploy v57)
- Torrent planning bounded (`4a3b9cd`): field rebuild every `planInterval` 0.1 s, at most `plansPerFrame` 16 replans per frame. In-page timers, mixed-4000: `rebuildTorrentField` 1.7 → 0.9 ms/frame, `steerTorrent` 3.5 → 1.9 ms/frame. T14 contracts unchanged (`d0fdde790c65ca22` STABLE, HARDENING PASS).
- Bench pairs on `227e788` vs main: bmr-4000 3/3 valid, sim 6.93 → 6.90 ms (−0.4%), draw 5.80 → 5.66 ms (−2.3%). mixed-4000 0/3 valid (stalls in both trees), diagnostic sim 10.58/10.44/10.08 → 10.63/12.32/10.26 ms (mean +6.8%, median +1.8%; was +80%).
- Three PNGs removed (B1); lint PASS.
- Also in this merge (the Administrator, Nov 7): round tails scale with aggression (`GAME.presentation.hostileTail`); PROVISIONAL D28 enemy HP on the spawn clock.
- NAM probe (response harness): with the root owned, pull works on every cast at 0:05, 4:00 and 8:00 (mean distance to core 88 → 6–13 in 1.35 s); without the root the base form never pulls (D24d). At 25 NVN the enhanced cast is refused (cost 75).
