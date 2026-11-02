# Maximum-upgrade sprite capacity benchmark

Open `bench/capacity.html` from the local game server. The benchmark uses a separate iframe and does not modify production game code. The command-line runner uses an isolated browser profile. It always launches with `--mute-audio`; game sound is also disabled before starting each setup.

Example hardware run (installed Edge, one window for the entire sweep):

```
python bench/capacity/run.py --edge --headed --all --counts 0,50,100,250,500,1000,2000,4000,8000,16000,32000 --warm 3 --seconds 12 --width 2560 --height 1263 --dpr 1.5 --output bench/results/capacity-rtx3080-near4k-final.json
```

The 2560×1263 CSS viewport at DPR 1.5 renders approximately 3840×1895 pixels. Confirm the recorded renderer is the actual GPU before interpreting FPS. The bundled headless browser exposes SwiftShader, which is unsuitable for a hardware sprite limit.

Workload:

- All six weapons; all 18 weapon paths at rank 10 using Cosmic (the highest implemented positive-power rarity). Omniversal is display-only with zero power and must not be used for max-build testing.
- Every implemented weapon legendary at its rank cap, all six weapon mythics, both supported automation modes, all 96 current permanent nodes. No invented rank values.
- Invulnerable player, unlimited NVN, enemies at 1e12 HP replenished each simulation tick (preserves on-hit health-change detection), fixed high intelligence. Enemy population survives weapon contact; actual population and submitted sprite counts are recorded.
- Every manual weapon is independently triggered as soon as its own gates allow, overlapping controls that a human could not hold together. Normal automatic sweeps, micro-drone damage, snipers, rifle echoes, shadows and repeat jobs execute inside the game update. CLR includes its full-charge duration. SLC arrival effects run but player/camera position is restored to keep enemies on screen.
- Doubled mode doubles emission count fields, relevant effect budgets, SWP path count, SLC echoes, CLR mythic repeats and the sniper stream. It is a doubled-emission stress workload, not a second player simulation. Singleton visuals such as the CLR beam still replace prior instances; unchanged secondary budgets can still cap work. Effective count fields and peak live projectiles/jobs/NAM cores are recorded.
- Four seconds of simulated warm-up, then the requested wall-clock warm-up and measurement window. Production-style 60 Hz fixed-step simulation with a 50 ms catch-up cap and the 90 Hz presentation gate; the HUD is explicitly included.
- Art density culling is disabled by default: hidden overlapping probes must not inflate a claim about sprites actually drawn. `raw=0` in the page URL restores stock culling. Resolution stays at 100%; the camera zoom is .55.
- Enemy families include ordinary swarm units, Bulwarks, Seers, Conclaves and Batteries, with periodic elites. They remain active and converge toward the player/NAM fields. This creates deliberately concentrated collisions and overdraw.
- OVR is excluded because slowing enemy clocks would make the capacity test easier. Kill/pickup churn is absent; this is not a complete production-run benchmark.

Read FPS together with p95/p99 frame time, p95 simulation and drawing costs, actual population, submitted sprites and cast counts. The sweep can find a measured limit for this workload/device; it cannot establish one universal sprite limit for all devices or different combat layouts. Do not add separate p95 simulation and p95 draw values as if they occurred in the same frame; total CPU has its own percentile.

Without `--all`, the sweep stops after two frame-budget misses. With `--all`, it intentionally continues past the playable limit to show scaling. The browser remains muted throughout. Music and effects volume are also set to zero inside the isolated game context.

After a run, validate its workload before interpreting performance:

```
python bench/capacity/validate.py bench/results/capacity-rtx3080-hit-accurate.json
```

Initial probe results using Omniversal (zero power), one simulation step per display refresh, omitted HUD, or 1e100 enemy HP are setup diagnostics only and must not set gameplay budgets. The 1e100 setup suppresses some health-change-dependent hit effects through floating-point precision. The corrected setup uses replenished 1e12 health.

The completed 32,000-enemy confirmation uses a positive health floor in addition to replenishment. Floor events are recorded because overflow can suppress later health-change triggers in the same tick. At the 100/250-enemy boundary confirmations there were zero floor events. The 32,000 test has only nine measured frames and is an extreme population/renderer diagnostic, not a precise throughput estimate.
