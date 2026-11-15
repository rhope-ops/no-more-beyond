# T04: benchmark validity

Base: `eca6a6f` (current main at claim). Branch: `gpt/T04-bench-validity`.

The v54 discrepancy came from comparing different intervals. `index.html` skips callbacks whose elapsed time is below `1/90 - .0005` seconds. At e.g. 72 Hz rAF, an accepted game frame can span two browser callbacks and exceed 20 ms even though neither callback interval does. There was no evidence of clamping or double-counting: the benchmark's rAF percentiles and accepted-game-frame spike counter used different populations.

During benchmarks only, `performance.js` now accepts intervals from the same rAF samples used for the frame percentiles, suppressing the accepted-frame counter. Its bounded recorder and attribution rules remain shared. The benchmark preserves the preceding callback's completed CPU sample so the current game callback cannot replace the attribution before the interval is recorded. Ordinary Shift+P keeps its existing accepted-game-frame clock; snapshots explicitly identify the clock. Gameplay and the frame cap are unchanged.

Rows print worst frame time, observed refresh estimate (median rAF interval), and shares of 1/2/3+ intervals. The estimate can alias missed vsync when most callbacks miss a display refresh; it cannot establish physical display Hz. Percentages use nearest median multiples, with a minimum of one.

Invalidity reasons are mean >1.5 × p95, quality change, a hidden document/window blur, or any terrain bake within measurement. A ≥500 ms rAF interval or callback wall-clock gap also invalidates the attempt: on a slow headless renderer p95 itself can be high enough that the ratio alone misses a forced 500 ms stall. Focus/visibility are latched during measurement, including hidden-at-start. Invalid attempts rerun once with a new setup and full warm-up/window. Both attempts remain in JSON `attempts`, the copy panel and CLI output; `results` selects the final attempt, which can still be INVALID. No invalid final row is silently converted to valid.

## Reproduction

- `node tests/perf/bench_validity.cjs`: synthetic 72 Hz rAF vs 36 Hz accepted game cadence; 500 ms stall; every validity reason; refresh shares; preceding callback CPU attribution.
- `node tests/perf/spikes.cjs`: preceding-frame attribution, sim/draw/none, wrap, reset/pause and stable recorder storage.
- `node tests/perf/gpu_timer.cjs`: bounded nonblocking queries and existing lifecycle behavior.
- `python3 tests/perf/bench_validity.py`: production headless benchmark; one real 500 ms main-thread stall; INVALID, exactly one retry, attempts retained and spike totals bounded by rAF >20 ms.
- `python3 tools/smoke.py`.
- `python3 tools/bench.py bmr-4000 --label T04-validity --jobs 1`.
- `python3 tools/equiv.py --ref eca6a6f`.

The initial browser check is retained as `T04-bench-validity-initial.json` (tests shared the host with smoke/equivalence; no performance inference). Its forced stall was 633.3 ms, INVALID; retry VALID; rAF >20 ms / spikes were 90/90 and 70/70. Final serial evidence is `T04-bench-validity.json`; BMR evidence is `../../bench/results/T04-validity-v54.json`.

A serial verification exposed a scheduling edge case: a synchronous 500 ms Playwright evaluation between callbacks produced only a 433.3 ms maximum rAF timestamp gap (queued timestamps straddled the stall), so an rAF-only 500 ms guard missed it. The browser assertion failed before retry. The fix retains `worstCallbackMs` from `performance.now()` at consecutive bench callbacks and invalidates ≥500 ms callback gaps too. rAF spike totals and percentiles remain on the same clock; wall-clock gaps are a separate validity signal. The unit regression explicitly covers this case.

## Limits and next candidates

No device FPS or speedup claim. T04 validates samples; it does not identify the compositor regression. T05's layer isolation and T06's device runs/Chrome trace remain necessary. Candidates from the v54 analysis: HUD SVG filters, Canvas2D floor/weapon raster, CSS Chrono filters and full-resolution layer compositing; the artillery canvas is a less likely candidate while hidden. No design, art, tuning, card, version or deployment decisions were made.

## Final serial browser acceptance

`tests/perf/bench_validity.py` PASS: one real 500 ms stall yielded **433.4 ms rAF worst / 522.1 ms callback worst**, correctly INVALID, followed by exactly one **VALID** retry (233.3 ms rAF worst / 231.6 ms callback worst). Spike totals and rAF >20 ms counts were **165/165** in both attempts (174 and 169 frame samples respectively). Zero page errors. This also reproduces why the separate callback-gap guard is needed; rAF timestamps alone would miss this stall. The preserved JSON contains both attempts and all validity/clock metadata.

Final smoke: **SMOKE PASS**. Focused validity, recorder and GPU-timer suites: **PASS**. Serial canonical BMR (`--jobs 1`): attempt 1 **INVALID** (516.6 ms rAF worst / 571.5 ms callback gap), automatically retried once; attempt 2 **VALID**, sim **7.82 ms**, draw **3.03 ms**, zero page errors. Both raw attempts are retained in `bench/results/T04-validity-v54.json`. These are single-host SwiftShader observations, not a before/after performance comparison or device FPS result.

Final equivalence vs `eca6a6f`: **EQUIVALENT**, both digests `044828a6cb938da1`. Final BMR rAF/spike counts: **57/57** invalid attempt, **63/63** valid retry; zero terrain bakes in both windows. `git diff --check` and Python compilation also pass.

## Concurrent main update

The required pre-push fetch found main advanced to `c2867b4`. Merged it normally as `d5778ba`, preserving upstream's completed T02 and new T03a/T03 blocker while keeping T04 ACTIVE. No production JavaScript changed upstream; its changes are music archive removal/test fixtures and documentation. All benchmark code/evidence above is unchanged. The next ready GPT row is now T03a, CC is T10, ADMINISTRATOR is T01; DESIGN/CLAUDE-ONLY remain blocked on T03.

Post-merge smoke on `d5778ba`: **SMOKE PASS**.
