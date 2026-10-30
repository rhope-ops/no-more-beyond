# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Git safety (every agent, no exceptions)
A force-push rewrote `main`'s history on 2026-10-30. No code was lost, but other sessions' work can be erased this way. Rules:
- **Never force-push.** No `--force`, `-f` or `--force-with-lease`, and never delete and re-push a branch. If a push is rejected, run `git pull --rebase origin main` and push again. If that still fails, stop and write the problem in `## Current task
<!-- Overwrite this section at every handoff. -->
- State (2026-10-30 ~19:15 CT): game artifact published at **v47** (artifact version 12; v47 = enemy-shot halo limit + 4.3 folds). Done this session: 4.1 live tuning panel (`tuning.js`, Shift+T); 4.2 for weapons, drafting, combat, enemy attacks (see docs/code-review.md 4.2 for the remaining scope and findings); Chrono unified; level curve LVL 60 at 15:00.
- Equivalence reference: **7e05c74** (level curve 60) for `equiv.py` and all scenarios except `draw`; for the `draw` scenario use **386c2c1** (v47 shot halo) (it intentionally changes canvas call counts). Every later commit is behavior-identical to it (equiv + equiv_scenarios --fast passed at ef4b171).
- User answers (2026-10-30): Chrono is 0.1% while aiming, OVR has its own curve (code was right; design.md §3 fixed). Level baseline LVL 60 at 15:00; user cannot yet define a "fair build" margin, more balance work later. Do not retune card power until O-33 margins exist.
- 4.3 progress: NAM, CLR and combat chains folded (18 of 53). Remaining 35: system-world 11, system-saves 6, system-ui 5, system-bosses 5, index core 6, combat 2 (collectConvergencePowerup, playWeaponSound). Startup-assigned functions not started.
- 5.1 progress: shot halo done (−54% shot draw at 1,800 shots). Next 5.1 suspect: swarm draw (`drawSwarm`/`submitDenseSwarm`); still want the user's real-device Shift+P at ~10:00 on v47.
- Next, in order: finish 4.3, 4.4 legacy moves (also delete unused OVR state machine in dilation-model.mjs, keep its `arc`), 5.2/5.3, then 3 (adaptive resolution).
- Card Editor: Generation rows still stale after v45 cap removal. Rerun `python3 tools/card_rows.py --merge <file>`, write back per CLAUDE.md "Card sync" step 5, then sync.
- Bench baseline this machine (bmr-4000 headless): sim ≈5.0 ms, draw ≈1.6 ms (README numbers are from a different machine; always compare against a same-session worktree run).
- Dev keys: Shift+T tuning; Shift+P/F4 perf snapshot; Shift+L/K +50 levels; Shift+B/1-4 benchmark.
- Next command: python3 tools/smoke.py && python3 tools/equiv.py --ref 7e05c74
