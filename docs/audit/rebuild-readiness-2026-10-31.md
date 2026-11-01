# Rebuild readiness — October 31, 2026

Work in progress. Reference: `a47036f`; main documentation `5d6156f` merged. PR #8 remains stacked on `gpt/art-followups`.

## Save ownership checkpoint

`loadMeta` owns the base load, pre-Ring refund, audio migration, Memory refund, swarm settings and design migration in execution order. Six historical snapshots remain separate; the innermost parse alone marks read failure unavailable. The Ring refund helper was removed from `ring.js`. No schema, balance or refund formula changed.

`tests/rebuild/saves.py --ref a47036f` passes twelve fixtures, comparing every read, intermediate saved object, final state, availability and repeated load. Covers missing, malformed, primitive, partial, pre-Ring, schema 26/30/33, invalid fields, old audio and storage read/write failures. Failed writes cannot guarantee persisted idempotency; the fixture retries a successful write before checking repeat loads. Zero-rank materialization on reload is existing behavior, so the contract compares invested ranks. Trace digest `bb689f20cb80d872`.

Baseline: SMOKE PASS; 48 focused checks PASS. Save checkpoint: SMOKE PASS; deterministic digest `57434db69b158a82` equivalent to `a47036f`. Browser tests use headless Chromium with audio muted.

## Remaining

UI/world consolidation and startup assignments; justified legacy ownership and dead-code audit; representative profiling and allocation work; interaction/final validation; localhost and fractal verification. Card migration, balance policy, real-device/human acceptance and publication remain separate. No readiness claim yet.
