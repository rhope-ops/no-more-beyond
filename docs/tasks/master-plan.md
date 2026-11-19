# Master plan (regenerated Nov 5)

The queue every agent picks from. Previous queue (T01–T32, decisions D1–D26, full log to Nov 5): `docs/tasks/archive/master-plan-archive-2026-11-05.md`. DONE and DROPPED rows and the log to 2026-11-15: `docs/tasks/archive/master-plan-archive-2026-11-15.md`; a `Needs` ID that is not in the queue is DONE there.

## How the queue works

**Pick:** the first `TODO` row whose lane is yours and whose `Needs` are `DONE`. **Claim:** set `ACTIVE <branch>` in your first commit. **Finish:** run the checks, merge to main (`.claude/skills/deliver/PROJECT.md` "Finish every session"), set `DONE <commit>` (or `HELD <reason>`), add one Log line (date, task, result, numbers), then end your reply with a paste-ready prompt for each lane that has a ready row. **Blocked on the Administrator:** `WAIT-ADMINISTRATOR`, question under Decisions, move on.

Prompt (Claude Code orchestrator): > No More Beyond: read AGENTS.md, `.claude/skills/delegate/PROJECT.md`, docs/claude-context.md, then docs/tasks/master-plan.md. Take the first ready CLAUDE row yourself; delegate the first ready WORKER row to one `nmb-worker` (isolation "worktree", brief in the prompt), then review its branch with `.claude/skills/review-merge/SKILL.md`.

Prompt (GPT): removed 2026-11-13; standing instructions archived in docs/tasks/archive/gpt-project-instructions.md.

## Lanes

| Lane | Who | Gets |
|---|---|---|
| CLAUDE | Claude Code orchestrator (cloud, Opus) | Queue, review/merge to main, artifacts (Omniversal Tuner with the Card Editor, Music Studio, Node Previewer, deploys), card/visual sync, perf/bench, `GAME.version`, code tasks too small to delegate (`.claude/skills/delegate/PROJECT.md`). |
| WORKER | `nmb-worker` subagent, started by the orchestrator | One brief-ready code task on its own branch (`.claude/skills/delegate/PROJECT.md` "Who pushes where"); size, model and review rules: AGENTS.md "Delegation". |
| DESIGN | Claude + the Administrator | Values, specs, previews, design.md decisions. |
| ADMINISTRATOR | Administrator | Approvals, playtests, device benches, GitHub settings, branch deletes. |

## Queue

| ID | Task | Lane | Needs | Status |
|---|---|---|---|---|
| T01 | Branch cleanup: delete every MERGED / IN-MAIN branch `tools/branches.py` lists; turn on "Automatically delete head branches" | ADMINISTRATOR | – | TODO |
| T06 | Shift+B per T05 layer flag + one Chrome trace on v55; paste results | ADMINISTRATOR | – | TODO |
| T33 | Playtest the current game ([Game artifact](https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx)); focus: T12 NVN economy, T13 spawn curve, T14 Torrents, T25c NVN roots, T26 Echo income; note anything off (the GPT-era site link is retired, the Administrator, 2026-11-15) | ADMINISTRATOR | – | TODO |
| T30 | Node field build (phased brief: `docs/tasks/cc-t30-node-field.md`, T30a data/saves → T30b screen → T30c capstone switch → T34) (spec = T29 proposal, design.md §9 "T29 node field", Node Previewer https://claude.ai/artifact/NGzBxqkgAiwQsjdjpx1Cqn): replace the tabbed pyramids (`design.js`, `pyramid-data.js`, `menus.css` §7) and the v56 stop-gap (`node-field.html`, built by `tools/node_field.py`, opened by the Skills button `#skills-field`; delete all three and its AGENTS.md tools row when the real screen ships) with the T29 field exactly as the Node Previewer shows it (`previews/node-previewer.html`; same layout, constellation stars, root-only labels, zoom/pan/tilt, hover/purchase/keystone sounds, idle arena drawn by `NEON`/`NMBHUD`); tree data from the previewer's TREES/UTIL; full-refund migration (D19 rule, schema 34 → 35); capstone switching from the pause menu (D26b proposal); Opening Armory (T34). Pool and bound the arena; profile the screen with `tools/bench.py`-style timing (it is a menu, but must hold 144 Hz). Node effects: keep every T24 effect whose node survives; new nodes without an effect are listed EFFECT PENDING in the inspector | WORKER | – | WAIT-ADMINISTRATOR (D43 per-node feedback; then build T30a data new on the approved nodes (the held branch was deleted, the Administrator, 2026-11-15); deploy T30a+T30b together) |
| T34 | Opening Armory (Drafting capstone, design.md §9 T29): run-start selection of every weapon not carried, Innate face, cards shrunk to fit one screen; first earned level-up draft excludes owned weapons. Default for D26g: weapons only, DAB only once its root is owned | WORKER | T30 | TODO |
| T19 | DAB build (`weapon-dab.js`), pooled + profiled; after T30 (the Administrator, Nov 7) | WORKER | T18, T30 | TODO |
| T22 | Card review + missing Legendary/Mythic/Omniversal cards in the Card Editor; sync | CLAUDE | T21 | TODO |
| T32 | First run DSH-only (D24b): DSH for the first run, SLC root from the post-run screen; ships with the opening cinematic | CLAUDE | opening cinematic | TODO |
| T38 | Difficulty follow-up: playtest D28 (enemy HP on the spawn clock); if still too tanky, choose from D28 options | ADMINISTRATOR | T35 | TODO |
| T40 | SLC arrival: displace movable enemies, validate the destination (terrain, Needles, immune enemies), Interdict refusal + `DISABLED: SLC` (§6 SLC; D32) | WORKER | – | TODO |
| T41 | NAM conformity (T37 done): siphon external NVN only (Nov 2 correction), no explosion-scale cap (`GAME.response.nam.maxExplosionScale` 2.5; D33), one core per cast unless a Mythic grants more; `namCasts` card list for T22. Coordinate with T37 (NAM fuel, D29) | WORKER | T37 | TODO |
| T42 | CLR revision: falloff per obstructing enemy (50%-obscured rule), Needles block CLR + preview, shield 100% unless reduced (§6 CLR; D34) | WORKER | – | TODO |
| T43 | BMR tight fan + the fan-widening milestone (§6 BMR; D35) | WORKER | – | TODO |
| T44 | SWP passive interception (counter pool, amber → green, profile O-45), `OUT-OF-BOUNDS` label, elite delayed second barrage, pocket rule behind a GAME flag (O-50), `docs/audit/artillery-matrix.md` (D36: ≥ 3 counters, 6 s recovery, no card: comes with SWP) | WORKER | – | TODO |
| T45 | Aim controls (§3): NAM Q enters aim / LMB confirms / RMB cancels / releasing Q does nothing; BMR resumes after aim if LMB held; CLR charge moves in real time (D37); no movement in other aims; input-sequence tests | WORKER | – | TODO |
| T46 | OVR redesign (§7): C(t)=10−2.5t floor 5 s from the end, press again to end early, Needles not displaced; a Needle inside the bubble stops spawning (D38, Nov 7), Indivisible immune | WORKER | T45 | TODO |
| T47 | Enemy data layer (§11): external NVN reserve by spawn tier (D39), `e.response.tier`, `nvnShield`/`nvnShieldMax`, atlas per-instance rank scale + tier attribute (bench) | WORKER | T41 (`system-response.js`) | TODO |
| T48 | New families: Stalker, Monolith, Vector dodge, Lancer bursts/beam (D40); Rampart body-block waits on O-40 | WORKER | T47 | TODO |
| T49 | Hierarch rebuild (O-48/49, D41), aura links, intelligence probability model; alerts (stable ids, serial queue, `DELEGATION: NULL`, swarm copy); Indivisible deadline at every intelligence level | WORKER | T47 | TODO |
| T52 | Baseline round tests (the Administrator, Nov 7, Q33): scripted runs at several real upgrade states (no nodes, roots, half tree, full tree; card loadouts), report round length, kills, average damage per weapon; basis for node strength, NVN shields (D39b) and difficulty | WORKER | T30 | TODO |
| T53 | First-run tutorial (Q13, Nov 7): first run ends with exactly the Echoes for the SLC root + BMR root; those two first, then the rest unlocks; SLC root no longer granted (D24b) | CLAUDE | T32, T30 | TODO |

## Branches
Live list: `python3 tools/branches.py`. Nov 8 cleanup: `claude/epic-euler-ikjral` (with `cc/wd1-sky`), `claude/adoring-euler-2gl8uo`, `claude/sleepy-carson-ghgno4`, `claude/zealous-bohr-2vlaj3`, `claude/proposal-book` (= `claude/upbeat-wright-eehdac`) merged to main. Held: `claude/design-tokens` vs `claude/gifted-ritchie-x91nu6` (`docs/status/design-tokens.md`), `cc/t30a-field-data` (D43), `gpt/T07-atlas-mipmaps` (T07; no common history with main after the Oct 30 rewrite). Every other branch is MERGED or IN-MAIN: the Administrator deletes them (T01).

## Decisions for the Administrator

Each has a provisional default already built or listed; changing one is a small edit.
- **Answered Nov 7 (the Administrator, 41 questions):** written into design.md (lines tagged "[APPROVED — the Administrator, Nov 7]"). Queue owner: the chat the Administrator works in orchestrates and delegates by complexity per the repo docs. Still open from this batch: D29 drop rate (T37, measured table in Log), D43 per-node feedback, D26f vs D27 cost check (×1.0 gives the first capstone in ~6 runs, under the 8–12 target).
- **D6–D10** (Nov 4, spawn curve / Torrents / artillery range / NVN drop / retreat speed): defaults in design.md §2 "Normal difficulty", now built by T12–T14; confirm after the T33 playtest.
- **D26b** capstone switching in game: pause menu (default), hotkey + 5 s lock, or between runs only.
- **D26c** own both capstones of a tree and switch freely (default) vs buying the second refunds the first.
- **D26d** OVR is its own tree; utility loses the Overdrive gate (default yes).
- **D26e** the T29 capstones replace Materiel Breach, Overpressure, Vector Seam, Event Horizon (default yes; keep any?).
- **D26f** T29 costs: placeholders sized before T26; at T26 income the first T29 capstone (138) comes in ~6 normal runs, under the 8–12 target. Default: T29 costs ×1.5 (root 9, tiers 6/12/21, merge 45, capstone 75 → first capstone 207).
- **D26g** Opening Armory offers weapons only (OVR stays a draft card); DAB once its root is owned (default).
- **D28** [ANSWERED Nov 7: keep the schedule clock and lower the HP base; `GAME.probeHealth.base` 2.2 → 1.76 (−20%), the amount PROVISIONAL until the T38 playtest] (T35) Enemy HP growth after T13: HP kept real run time while spawns (and EXP) slowed, kills at 3:00 −38%. Built default: HP reads s(t) (`GAME.probeHealth.clock:'schedule'`; −25% at 3:00, −33% at 5:00, same from 10:00; bosses too). Options: keep; `'run'` (pre-T35); lower the 2.2 HP base in `power.js`; raise BMR base damage.
- **D29** [Nov 7: the Administrator gave no preference yet; T37/T41 still wait] (T35) NAM fuel: enhanced NAM 75 NVN vs T12 income (~0.125 NVN per ordinary kill). Options: lower the NAM cost (O-04 provisional); with too little NVN, throw the free base form instead of refusing (changes D24); raise NAM-specific income (siphon share). Note: the ChatGPT Site is a separate origin, so its save has no nodes and NAM is the base form (never pulls) there.
- **D27** Echo income (T26): see design.md §4 Echoes; confirm the target (first capstone in 8–12 normal runs, full tree 50+).
- **D30a–g** (T18) DAB spec: activation, base form, geometry, damage, cooldown, interactions, draft placement; proposal + alternatives in design.md §6 "DAB". T19 waits on these.
- **D31** Zero starting NVN (design.md §4) before the opening/discovery flow (T32): build now (early runs start empty) or wait for T32 (default: wait).
- **D32–D41** (T21) numbers T40–T49 need, each with a default and an alternative: `docs/tasks/archive/t21-values.md`.
- **D43** (T30) Filler nodes: the Administrator chose entirely new designs (Nov 7). 94 PLACEHOLDER nodes in Node Previewer v7; give feedback per node (name, effect, number). T30a data follows the result.
- **D42** [APPROVED Nov 7: defaults a–e kept; written into design.md §6 DRN] (T31 DRN, worker defaults in `cc/t31-drn`): **a** sniper pace kept at the pre-T31 2.52 s (`sniper.interval` 14 × Deploy Again scaling) vs the new 10 s cooldown (1.8 s, +40% sniper rate); **b** Convergent Orbit pulse = one 0.1 s hit × 35% (≈ 4.9 base vs legacy 14.7, −67%) vs 1 s × 35% (49, +233%); **c** drone count 3 + (cards − 1) vs card count literally (1 drone at start); **d** Persistent Array acts on the conventional 5 s only (enhanced is toggled) vs also lengthening the 1 s shutdown; **e** small choices: sniper on-screen rule kept, fixed polygon (no rotation), link half-width 5, closing pulse also on OVR/empty-NVN end. Dead legacy card hooks for T22: Recurrence "orbits", `p.drnDuration`, DRN mythic rings.

## Log
Older lines (to 2026-11-15): `docs/tasks/archive/master-plan-archive-2026-11-15.md`.
