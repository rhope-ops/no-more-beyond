# Conformance and performance audit

This branch adds measurement tools and reports. It changes no game code or source-of-truth design/card data. `AGENTS.md`, `CLAUDE.md`, `CODEMAP.md` and `docs/tasks/archive/conformance-audit.md` define the lane. The final verification record identifies the exact main revision tested.

Run from the repository root with Python 3.12+, Playwright and its Chromium browser installed:

```sh
python3 tools/equiv_scenarios.py --ref main --json /tmp/coverage.json
python3 tools/equiv_scenarios.py --ref main --fast
python3 tools/audit_cards.py --json docs/audit/cards.json
python3 tests/conformance/run.py
python3 bench/profile.py --json docs/audit/profile-data.json
python3 tests/conformance/prove_checks.py --json /tmp/audit-sensitivity.json
python3 tests/scenarios/prove_breakage.py --ref main --json /tmp/coverage-breakage.json
```

`main` must exist locally and point at the main revision you intend to test; `origin/main` or an exact SHA also works. Coverage defaults to four parallel isolated contexts in one browser, with two observations per scenario/tree. `--fast` deliberately skips stability proof; its JSON records `stable: null`, not a false stability claim. Each coverage scenario prints its elapsed time. The existing smoke/equivalence tools remain unchanged.

Card and design runners intentionally return **1 when they find discrepancies**. Read their JSON/Markdown, rather than treating exit 1 as a harness crash or an instruction to change gameplay. Catalog-only cards are NOT IMPLEMENTED by definition; their absence is expected. Numeric editor claims, runtime state and normalization are all retained. Ordinary tiers 4/5 are additional synthetic editor-row probes; current natural ordinary offers stop at tier 3. A fixed-baseline row that promises a gain after the runtime has already hit a safety cap is a review item; this is not automatically a missing upgrade. Unspecified metrics remain NOT MEASURABLE. The tests do not silently choose between a card, prose, and design document that disagree.

The user clarified during this audit (2026-10-30): **aiming should slow the world to 0.1%**. Runtime checks use 0.001, and the design document's 12% paragraph is reported as stale documentation. The user also said stated gameplay limits are likely outdated. Range-limit differences therefore request design review; they do not recommend clamping live weapons.

The design inventory includes every paragraph, bullet and data row in sections 1–15 under the current heading/status structure, plus the hard constraints. Its totals differ from the brief's obsolete 40 BUILT / 12 APPROVED count. MANUAL means the full claim was not established, even when a smaller state sample passes. It includes a concrete reproduction/review instruction. Visual fidelity against the approved mockups, original audio quality, hardware FPS and long-run storage/device behavior still need human review.

The profiler runs two 60-second simulated heavy workloads per weapon plus ALL. All intended weapons must deal positive damage and repeat state digests must match. Timing distributions, sampled CPU/allocations, transient pool peaks and scenario ratios are saved in `profile-data.json`; the top-five estimates and source allocation review are in `performance.md`. Profiling exposes the existing benchmark's setup/hold through a test-only served response; the repository's `bench.js` is untouched. No proposed optimization is implemented. Headless Canvas/SwiftShader timings cannot establish player-device FPS, GPU completion or a memory leak.

Contract assertions are intentionally explicit: if a design contract changes, review its check along with the new source hash. This is a test suite, not a prose-to-code interpreter.
