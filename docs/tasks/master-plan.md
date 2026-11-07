# Master plan (regenerated Nov 5)

The queue every agent picks from. Previous queue (T01–T32, decisions D1–D26, full log to Nov 5): `docs/tasks/archive/master-plan-archive-2026-11-05.md`.

## How the queue works

**Pick:** the first `TODO` row whose lane is yours and whose `Needs` are `DONE`. **Claim:** set `ACTIVE <branch>` in your first commit. **Finish:** run the checks, set `DONE <commit>` (interim branch) or `REVIEW <PR>`, add one Log line (date, task, result, numbers), then end your reply with a paste-ready prompt for each lane that has a ready row. **Blocked on Tyler:** `WAIT-TYLER`, question under Decisions, move on.

Prompt (Claude Code orchestrator): > No More Beyond: read CLAUDE.md, AGENTS.md (including "Delegation"), docs/claude-context.md, then docs/tasks/master-plan.md. Take the first ready CLAUDE row yourself; delegate the first ready WORKER row to one `nmb-worker` (isolation "worktree", brief in the prompt), then review its branch with `.claude/skills/review-merge/SKILL.md`.

Prompt (GPT, only if Tyler wakes it): > No More Beyond: read AGENTS.md, CLAUDE.md, then docs/tasks/master-plan.md. Take the WORKER row Tyler names on a `gpt/<topic>` branch from main, run the checks, open a PR, and end with the next prompts per the queue rules.

## Lanes

| Lane | Who | Gets |
|---|---|---|
| CLAUDE | Claude Code orchestrator (cloud, Opus) | Queue, review/merge to main, artifacts (Card Editor, Tuner, Music Desk, deploys), card/visual sync, perf/bench, `GAME.version`, small code tasks (< ~30 min). |
| WORKER | Sonnet `nmb-worker` subagent, started by the orchestrator | One brief-ready code task (> ~30 min, allowed files, measurable done criteria) on its own `cc/<topic>` branch; AGENTS.md "Delegation". GPT may take one only if Tyler wakes it. |
| DESIGN | Claude + Tyler | Values, specs, previews, design.md decisions. |
| TYLER | Tyler | Approvals, playtests, device benches, GitHub settings, branch deletes. |

## Queue

| ID | Task | Lane | Needs | Status |
|---|---|---|---|---|
| T01 | Branch cleanup: delete the branches listed in "Branches" below; turn on "Automatically delete head branches" | TYLER | – | TODO |
| T06 | Shift+B per T05 layer flag + one Chrome trace on v55; paste results | TYLER | – | TODO |
| T33 | Playtest [T36 NMB Site](https://no-more-beyond.saeraneth.chatgpt.site) (game v56 + T12 NVN economy, T13 spawn curve, T14 Torrents, T25c NVN roots, T26 Echo income); note anything off | TYLER | – | TODO |
| T36 | Integrate T12, T13, T14 into `gpt/interim` in that order (merge commits). Resolve conflicts keeping both sides: T25b node effects (Reserve N1–N3 NVN gains, capstones) and T12's 0.5 NVN / p 0.25 / 10 s pickups. Note: T13's spawn clock lowers kills before 5:00, so rerun `tools/balance_sim.py --curve --seconds 480 --seeds 11 --immortal --slc --movement loot --policy focused` and `tools/echo_income.py` and log the Echo change (the T26 income is time-led, so expect under 10%). Checks per task brief + smoke | GPT | – | DONE a210a05 |
| T07 | Zoom aliasing (mipmapped atlas): merge `gpt/interim` into `gpt/T07-atlas-mipmaps` (91 behind), rerun its checks, merge into `gpt/interim` if smoke PASS; native GPU gate stays for Tyler's Shift+B | WORKER | – | TODO |
| T30 | Node field build (spec = T29 proposal, design.md §9 "T29 node field", Node Previewer https://claude.ai/artifact/NGzBxqkgAiwQsjdjpx1Cqn): replace the tabbed pyramids (`design.js`, `pyramid-data.js`, `menus.css` §7) and the v56 stop-gap (`node-field.html`, built by `tools/node_field.py`, opened by the Skills button `#skills-field`; delete all three and its AGENTS.md tools row when the real screen ships) with the T29 field exactly as the Node Previewer shows it (`previews/node-previewer.html`; same layout, constellation stars, root-only labels, zoom/pan/tilt, hover/purchase/keystone sounds, idle arena drawn by `NEON`/`NMBHUD`); tree data from the previewer's TREES/UTIL; full-refund migration (D19 rule, schema 34 → 35); capstone switching from the pause menu (D26b proposal); Opening Armory (T34). Pool and bound the arena; profile the screen with `tools/bench.py`-style timing (it is a menu, but must hold 144 Hz). Node effects: keep every T24 effect whose node survives; new nodes without an effect are listed EFFECT PENDING in the inspector | WORKER | – | TODO |
| T34 | Opening Armory (Drafting capstone, design.md §9 T29): run-start selection of every weapon not carried, Innate face, cards shrunk to fit one screen; first earned level-up draft excludes owned weapons. Default for D26g: weapons only, DAB only once its root is owned | WORKER | T30 | TODO |
| T28 | SWP canonical copy: write the values Tyler approved in `docs/tasks/t27-swp-missiles.md` into design.md §3/§6 SWP (copy only, no new values); list held SWP card offers for T22 | CLAUDE | – | DONE (Nov 7, Claude Code; see AGENTS.md history) |
| T31 | DRN rebuild (D24e): sniper + linked triangle perimeter (design.md §6 DRN, O-44 values), replacing the legacy laser orbit; DRN root (20 NVN + 4 NVN/s) and Low Drain land with it | WORKER | – | ACTIVE cc/t31-drn (nmb-worker pilot, from 8ec241f) |
| T18 | DAB spec: design.md §6 entry with activation, values relative to CLR/SWP, shield rule (D3) | DESIGN | – | TODO |
| T19 | DAB build (`weapon-dab.js`), pooled + profiled | WORKER | T18 | TODO |
| T21 | Values/curves for [APPROVED] mechanics without numbers; split into WORKER rows | DESIGN | – | TODO |
| T22 | Card review + missing Legendary/Mythic/Omniversal cards in the Card Editor; sync | CLAUDE | T21 | TODO |
| T32 | First run DSH-only (D24b): DSH for the first run, SLC root from the post-run screen; ships with the opening cinematic | CLAUDE | opening cinematic | TODO |
| T35 | Interim review: `gpt/interim` → main (smoke, equiv_scenarios vs main, bench pairs), merge, deploy v57 | CLAUDE | – | DONE (merge on main, `docs/audit/t35-review.md`) |
| T37 | NAM fuel economy: after T12, one enhanced NAM (75 NVN) needs ≈ 400–600 collected ordinary kills; Tyler reports NAM "stops pulling after wave 1". Answer D29, then apply | DESIGN | – | WAIT-TYLER |
| T38 | Difficulty follow-up: playtest D28 (enemy HP on the spawn clock); if still too tanky, choose from D28 options | TYLER | T35 | TODO |

## Branches (Nov 5)

| Branch | State | Action |
|---|---|---|
| `claude/kind-mendel-i41sdp`, `claude/kind-mendel-i41sdp-roots`, `claude/v55-interim` | merged (PR #51, #52, v55 release PR) | delete |
| `claude/friendly-newton-yp9ljr` | identical to an older main, no own commits | delete |
| `gpt/t12-nvn-economy`, `gpt/t13-spawn-curve`, `gpt/t14-torrent-kiting` | integrated into `gpt/interim` by T36 (original PRs #40/#46/#48) | T36 integration complete; Tyler handles branch cleanup under T01 |
| `gpt/review-t27-queue` | docs-only review evidence for T27 (merged Nov 4); 60 behind | delete (the evidence is in PR #37's audit) |
| `gpt/T07-atlas-mipmaps` | draft PR #32, 91 behind | keep: T07 row |

## Decisions for Tyler

Each has a provisional default already built or listed; changing one is a small edit.
- **D6–D10** (Nov 4, spawn curve / Torrents / artillery range / NVN drop / retreat speed): defaults in design.md §2 "Normal difficulty", now built by T12–T14; confirm after the T33 playtest.
- **D26b** capstone switching in game: pause menu (default), hotkey + 5 s lock, or between runs only.
- **D26c** own both capstones of a tree and switch freely (default) vs buying the second refunds the first.
- **D26d** OVR is its own tree; utility loses the Overdrive gate (default yes).
- **D26e** the T29 capstones replace Materiel Breach, Overpressure, Vector Seam, Event Horizon (default yes; keep any?).
- **D26f** T29 costs: placeholders sized before T26; at T26 income the first T29 capstone (138) comes in ~6 normal runs, under the 8–12 target. Default: T29 costs ×1.5 (root 9, tiers 6/12/21, merge 45, capstone 75 → first capstone 207).
- **D26g** Opening Armory offers weapons only (OVR stays a draft card); DAB once its root is owned (default).
- **D28** (T35) Enemy HP growth after T13: HP kept real run time while spawns (and EXP) slowed, kills at 3:00 −38%. Built default: HP reads s(t) (`GAME.probeHealth.clock:'schedule'`; −25% at 3:00, −33% at 5:00, same from 10:00; bosses too). Options: keep; `'run'` (pre-T35); lower the 2.2 HP base in `power.js`; raise BMR base damage.
- **D29** (T35) NAM fuel: enhanced NAM 75 NVN vs T12 income (~0.125 NVN per ordinary kill). Options: lower the NAM cost (O-04 provisional); with too little NVN, throw the free base form instead of refusing (changes D24); raise NAM-specific income (siphon share). Note: the ChatGPT Site is a separate origin, so its save has no nodes and NAM is the base form (never pulls) there.
- **D27** Echo income (T26): see design.md §4 Echoes; confirm the target (first capstone in 8–12 normal runs, full tree 50+).

## Log
- 2026-11-05 T26 DONE (PR #51) and T25c DONE (PR #52), merged to main `fc547e5`; v55 = main + version bump. Node Previewer v5 published (T29 revision: 1:1 game sprites/HUD, constellation field, zoom/pan/tilt, sounds, Opening Armory).
- 2026-11-05 Plan regenerated (Claude Code) for the interim: old queue archived; open rows carried over; T30/T34/T28 opened to GPT (GPT-OK); branch audit above.
- 2026-11-05 v56 (Claude Code): previewer perf (no backdrop blur, baked vignette, solid BMR trails, ring re-res on settle, zoom cap 3.5); idle enemies 10–17 HP (1–2 BMR rounds), BMR auto-fires within 70 u, weapons cycle in order; Node Field preview in game (`node-field.html`); menu theme decodes before the run prefetch. Merged to main with gpt/interim (T25c bench results); gpt/interim fast-forwarded to main.
- 2026-11-06 T36 DONE (GPT), runtime `a210a05`: ordered T12/T13/T14 merge commits, T25b/c Reserve effects/root costs retained. Smoke + focused/regression/stress checks PASS. Eight-minute immortal seed-11 run: 96,884 kills, 17 Echoes vs recorded T26 21 (−19%, above expected <10%); no retuning. BMR 2/3 valid pairs, mixed 0/3; device performance remains open. Audit `docs/audit/T36-integration.md`; NMB Site v42 published successfully for testing: https://no-more-beyond.saeraneth.chatgpt.site.
- 2026-11-07 T35 DONE (Claude Code): gpt/interim (T12–T14, T36) merged to main with the Torrent planning bound (mixed-4000 sim +80% → +7%), 3 oversized PNGs dropped, round tails by aggression, PROVISIONAL D28; smoke PASS; scenarios saves/skills/ovr EQUIVALENT, bosses/finale/cards/draw DIFFERENT as intended. Deploy v57. Plan relabelled for the orchestrator/worker setup.
- 2026-11-07 v57 deployed (Claude Code): game artifact version 25 (`1794068995-4211`, was `1793850978-4529`); 300 files before and after; replaced index.html + 9 scripts (bench, catalog, design, fidelity, live-interface, nevenite, power, system-response, system-world) + node-field.html; read-back sha256 of catalog/system-world/power identical to main `8ec241f`. Live load check: Tyler's first load.
