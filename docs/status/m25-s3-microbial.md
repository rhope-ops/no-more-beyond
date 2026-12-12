# M2.5 Stage 3 microbial engines (Lane D) and Phase C test plans (Lane E)
- Lane E DONE: PR #94 merged 2026-12-11 (`de38bed`): `docs/specs/phase-c-test-plan.md` + pending tests `tests/m4_*`, `tests/m3_m4_seam.test.mjs` (SKIP until each wave lands). Open spec questions Q0–Q14 in the plan (A94–A96 not defined).
- Lane D: PR #96 (`claude/m25-s3-microbial`, head a58e9fc) fresh review 0 MAJOR (3rd round); checks.sh PASS; m25 e2e 63/63; S3 tests 14/14 + 11/11.
- AWAITING: PR #95 (Stage 1, other session) on main; then merge main into #96, run `scripts/check.sh`, merge #96.
- CI `browser` red on main: `V4-SWARM-64K-QUARRY` (64k swarm not wired); fix belongs to Stage 1.
- PROVISIONAL in #96 (Maintainer to decide): spores launch from Core/Relays (no Fruiting Spires, no player input); "12 mass" = 12 common; plasmid stat effects (PLAS_LUT) and Lytic phage not built (spec gives no values/field); plasmids and phage infections reset on load.
- MINOR left: dead top-slot carrier count stays high until reuse (fix in killProbe, next M2.5 stage); tunables in `MB` constant belong in `GAME.m25Config`.
