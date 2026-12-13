# Claude Fable 5.2 Consult — Phase F Gaps, Failures & Remediation (2026-12-13)

Date: 2026-12-13 · Consultation source: `claude-fable-5-2` (`effort: medium`, `5,292` input / `9,692` output tokens, `8,012` text chars) via Anthropic Messages API.

---

I haven't read the code; everything below is inferred from your report, and I flag where a quick measurement should confirm it before you act.

## 1. A23-06 (35.09% hydrate/dehydrate drift)

**Likely root cause:** the heartbeat is a linear per-probe model (`heartbeatHarvestPerProbeSec`, `heartbeatRepPerProbeSec`), and the branch added two effects to the hydrated sim that it cannot represent.

- **Replication bootstrap:** the faster early `repTimer` exists only in the hydrated path. Population error compounds, so a small rate mismatch becomes a large mass drift over 300s.
- **Contact geometry:** at `stopRad 0.0028` / `dReach 0.0044`, either few probes fit around a node (harvest saturates with N), or separation pushes probes back out past `dReach` so they flicker in and out of harvest.

**Confirm first (about an hour):**
- Check the sign of the drift. Hydrated above heartbeat points to the bootstrap; hydrated below points to contact geometry.
- Run a 2×2 revert of the two changes to split the 35%.

**Fix, in order:**
1. **Gate the bootstrap by state, and mirror it in the heartbeat.** Apply it to the player faction below a probe-count threshold, and make the heartbeat use the identical piecewise function from a shared helper. Early responsiveness is untouched.
2. **Add harvest hysteresis.** Enter at `0.0044`, release at roughly `0.006`, with the render beam still clamped to `0.0045`. This keeps flush contact visually and removes duty-cycle flicker.
3. **Model saturation if the 2×2 shows it.** Use `min(N, slotsPerNode × nodes) × rate` in the heartbeat.
4. **Recalibrate by measurement.** Fit the heartbeat constants from hydrated runs over 3 seeds, 60/300/900s horizons and low/mid/high probe counts. Tuning one scalar to pass the single 300s case will overfit.

Don't widen the 10% tolerance.

**Perf failures:** p99 of 4.7ms against a 2.0ms budget is 2.3× over, which is not borderline. Run both perf suites on `main` on the same VM, 10 times each. If `main` passes, the branch has a regression; F1 will multiply Thinking cost about 6×, so this matters.

## 2. Traps by wave

**F0**
- The G4 target says contact `<= 0.0045`, but F0 allows a `0.0068` spark radius. Reconcile these.
- Split the sandbox drawer into its own PR and exclude it from hash runs.

**F1**
- **Golden hash:** raising the cap from 650 to 4,000 and feeding the swarm from Window 1 changes sim outcomes. "Hash preserved" only holds if this is flag-gated; otherwise re-baseline in a dedicated commit.
- **Balance:** you will have three economic models (Thinking, Swarm, heartbeat). Moving the tier boundary repeats the A23-06 problem unless swarm per-probe rates are equivalence-tested too.
- **Tier boundary:** promotion and demotion need hysteresis, or probes will pop and thrash.
- **Extrapolation:** a full K-block cycle is 16 ticks, so data is stale for that long (about 267ms if the sim ticks at 60Hz).
  - Linear `pos + vel * sliceAge` leaves the sphere surface, so renormalize.
  - It overshoots targets, so clamp at arrival.
  - It snaps when a block refreshes, so blend the correction.
  - It keeps dead or stopped probes moving, so push state changes out-of-band.
  - Use per-block timestamps in relative sim time (float32 precision; pause and time-scale).
- **144Hz mismatch:** if Thinking probes step at tick rate while the swarm extrapolates, the two tiers will visibly move differently.
- **Right-sizing 131,072:** check instance buffers, picking and save/snapshot formats that assume that size.
- **DPR <= 1.0:** on high-DPI displays this is an upscale blur, and sub-pixel diamonds will shimmer without analytic AA.

**F2**
- **Cause of the jitter:** it is probably attraction fighting repulsion at equilibrium under explicit integration, not just the weave. Damping the weave alone won't fix it; it needs slot assignment or a dead-band, plus contact distance at or above separation rest distance.
- **Removing `sepScale`:** it also prevents stacking, so removing it collapses probes to a point.
- **Lowest-risk design:** keep sim positions authoritative and make lunge and recoil a render-only offset derived from probe id, tick and cell combat intensity. This avoids a hash change.
- **Sparks:** drive them from `combat.js` cell damage, since no per-pair hit events exist. Aggregate per cell at Region zoom.
- **Swarm tier:** these probes won't run melee kinematics, so front lines will look different across the tier boundary.

**F3 (highest risk)**
- **Reference:** the Iter 3 shaders were never committed, so this is authoring from an image. Commit the reference images and fixed camera poses first.
- **Draw budget:** write the 20-draw table before coding.
  - Eleven structure meshes cannot be one instanced call without `WEBGL_multi_draw`, so use a merged dynamic buffer.
  - Post passes such as bloom count as draws.
  - Probe reflections inside the same batch mean doubled instances. Limit them to the Thinking tier; puddles should reflect only sky and Core analytically.
- **Terrain truth:** the heightmap must be baked from the sim's terrain function, or probes will walk on water and nodes will float.
- **Texture detail:** one planet-wide texture is blurry at Surface zoom, so it needs a cubemap plus tiled detail. Check the base64 bundle size.
- **Diamond probes:** real octahedra at 524K is about 4M triangles. Use a shaded impostor for the swarm and true geometry only for Thinking.
- **Readability:** fifteen faction colors must stay distinguishable against monochrome terrain.

**F4**
- **Gas giants:** body plus ring-behind plus ring-front per planet will blow the 24-draw budget. Use one instanced impostor call with analytic ring and shadow in the fragment shader.
- **Dyson shell:** draw tiles as one instanced call with a completion mask.
- **Picking:** keep the projection and picking functions that the M3 tests depend on.
- **GL state:** watch for depth, blend and VAO state leaking between the two renderers, and for the combined draw count during cross-fades.

**F5**
- **Cinematic RNG:** the "random streak" must use a non-sim PRNG, or it will change the hash.
- **Test boot:** auto-skip the cinematic for tests and saved-game resume, or every E2E boot will time out.
- **Crater time-lapse:** a baked heightmap can't morph cheaply; use a cross-fade or decal. This depends on F3 and F4.
- **HUD and draft:** restyle with CSS only and keep ids and selectors, since 108 E2E tests depend on them.

## 3. Execution order and gates

1. **Baseline:** run the `main`-versus-branch perf comparison, set up a named reference GPU (cloud-VM or software-GL numbers are meaningless for 144 FPS), and commit the reference images and camera poses.
2. **F0a:** bug fixes plus the A23-06 fix, sim only. **F0b:** the sandbox, separately.
3. **F1a:** render-only work (extrapolation, buffer right-sizing, DPR), with the hash identical.
4. **F1b:** the cap and swarm feed, behind a flag, with an explicit re-baseline.
5. **F2:** render-only kinematics, then freeze the sim.
6. **F3 and F4 in parallel:** they touch different files. Only one open PR should touch `renderer.js` at a time.
7. **F5:** HUD and draft CSS can land any time; the cinematic goes last.

**Gates on every PR:**
- **Suites:** all Node suites green with no known-fail list.
- **Hash:** identical, or re-baselined in its own commit.
- **A23-06:** within 10% across the seed, horizon and probe-count matrix.
- **Draws:** `drawprof.py` at or under 20 (planet) and 24 (space), counted at the worst-case scene and including post passes.
- **Frame time:** p99 at or under 6.94ms on the reference GPU at 4K Thinking + 524K Swarm.
- **Extrapolation:** maximum snap at block refresh under a set pixel threshold at Basin zoom.
- **Melee:** a numeric jitter metric (velocity sign-flip rate in a scripted clash), not only a screenshot.
- **Visual:** fixed-pose captures against the reference, plus maintainer sign-off.
- **E2E:** zero console errors.

No review can promise 144 FPS with zero regressions; these gates make it checkable.
