# Isolated performance and lifecycle hardening

User authorized an additional 2–3-hour unattended engineering block after the rebuild-readiness handoff. Worktree: `.venv/isolated-hardening`, branch `gpt/isolated-hardening`, baseline `371cba8`. The parent checkout and PR #8 stay unchanged. Start: 2026-11-01 04:19 UTC (October 31 local).

## Authorized package

- [x] Verify baseline smoke and focused behavior (SMOKE PASS, 55 checks).
- [x] Profile current DRN sniper/reflection churn with actual admission and collision paths; separate ordinary use from deliberately dense diagnostics. Preserve existing stats and specialization behavior.
- [x] If measurements justify it, implement bounded projectile reuse with explicit reset, expiry, eviction and run-reset contracts; verify exact targeting, hit history and update order.
- [x] Exercise grid membership/dirty updates and collision candidates across movement, birth, death, emergence, recycling and large-enemy handling. Fix only confirmed defects; do not change targeting or collision order as an optimization.
- [x] Run long-cycle response/entity/resource lifecycle checks, especially reused references and committed attacks.
- [x] Validate coherent checkpoints, record rejected experiments honestly, update handoff and open a successor review PR against `gpt/combat-systems`.

## Guardrails

No Card Editor access/source/generated copy changes; no per-rank values, balance policy, enemy caps, main push, history rewrite or publication. All browser launches headless and muted. Profile comparisons use the same fixture/code conditions; headless CPU is not device FPS. A confirmed defect can intentionally differ from the baseline only with explicit failing-before/passing-after evidence. Broader engine rewrites need measured benefit and stronger correctness evidence.

## Runtime

Use the existing parent `.venv/testdeps` and `.venv/browsers` through absolute environment paths, bundled Python with PYTHONUTF8=1, and the parent `.venv/run_tool.py` when invoking tools that need .mjs MIME registration. Keep temporary outputs under ignored worktree `.venv/`; commit durable reports in `docs/audit/isolated-hardening/`.

Completed: DRN reuse/first-hit query, grid and large-target contracts, confirmed Prime/shield registration and Battery warning owner fixes, native graphics recovery, 240-cycle recycling and sixty restarts. Final evidence and intentional basic-digest difference: `docs/audit/isolated-hardening/README.md`. Review PR #9 targets `gpt/combat-systems`; Claude-only migration/merge/publication and human/device/balance decisions remain.
