# Task brief: behavior coverage for consolidation (GPT lane)

**Owner:** GPT (Codex). **Branch:** `gpt/coverage`. **Deliver:** a pull request to `main`; do not push to `main`.
Read `AGENTS.md` ("Lanes", "After every step") and `CLAUDE.md` first.

## Why
Claude is consolidating the remaining legacy systems (drawing, saves and progression, world, bosses
and finale). Each step must keep behavior identical, checked by `tools/equiv.py`, which runs a seeded,
frame-loop-free script and compares a state digest against a reference commit. That script does not
yet reach several systems, so a refactor there could break them unnoticed (this happened once:
commit 253f6d9). Your job: extend the coverage so those breaks would be caught.

## What to build
A new file `tools/equiv_scenarios.py` that reuses `tools/equiv.py`'s harness (import `run`, `INIT`,
the digest approach; do not edit `equiv.py`) and adds scenarios, each producing its own digest phase:
1. **Saves and permanent progression:** buy permanent skill nodes with Echoes, reset the tree, record
   a run (win and loss), reload meta from `localStorage` (`loadMeta`), and digest `meta` (skills,
   echoes, settings, run history) plus the player stats a new run starts with (`start()` after load).
2. **Skill tree UI:** open the Skills screen, select nodes, buy along a route to an apex; digest the
   resulting meta and any DOM state the code writes (selected node, labels).
3. **Bosses:** force each siege boss (Breaker, Crown, Weaver) and the Watcher; tick through their
   attacks; digest boss HP, positions, hostile projectiles and player damage taken.
4. **Final boss and finale:** reach 15:00, spawn Indivisible, break its shield, defeat it, run the
   discharge and results screen; digest state at each stage and the recorded run.
5. **Every Legendary and Mythic once:** take each card (use `takeOffer` with a fixed tier), cast the
   weapon, digest damage and relevant state.
6. **OVR:** activate, run through dilation and collapse; digest.
7. **Draw coverage:** call `draw()` in each of the above states so rendering code runs (no pixel
   comparison; page errors fail the run).
Fail (exit 1) on any page error. Same CLI as equiv.py: no args prints digests; `--ref REF` compares
against another commit in a temporary worktree.

## Rules
- Deterministic: same seed, `requestAnimationFrame` disabled, fake clock (see `INIT` in equiv.py).
  Reset per-run counters (`aiTick`, `enemyId`) and keep `sound=false`; sound playback consumes
  random numbers. Run each scenario twice in fresh pages and fail if digests differ.
- Only new files: `tools/equiv_scenarios.py`, optional `tests/scenarios/` helpers. Do not touch game
  code, `equiv.py`, `smoke.py` or anything in Claude's lane. If a scenario needs a hook in game code,
  describe it in the PR instead.
- Must pass on current `main`: digests stable across two runs, and EQUIVALENT against itself.
- Also prove it catches breakage: in a scratch copy (not committed), break one thing per scenario
  (e.g. skip a boss wrapper) and show the digest changes. List these checks in the PR.
- Keep total runtime under 6 minutes headless.

## Done means
PR with the new script, a short README section in the PR description (how to run), the stability
and breakage evidence above, and anything not covered.
