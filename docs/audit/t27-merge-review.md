# T27 merge review

Reviewed PR [#37](https://github.com/Duxalian/no-more-beyond/pull/37) at
`60844281364c00bee36471b5ce0a334cfd9e8aa9`. Review date: 2026-11-04 UTC
(2026-11-04 America/Chicago). **Do not merge this head.**

## Blocking finding: pause clears unrelated aim and charge

`system-ui.js:12` adds unconditional `cancelAim()` when entering pause. That
calls `cancelCLR()` through `cancelAimBase()`, clearing `clrHolding` and
`clrWindup`, and also clears SLC, NAM and DRN targeting. The approved Nov 3
rule in design.md §3 / §6 CLR and ledger Q27–36 preserves aim/charge across
pause and requires fresh confirmation after resume. A SWP control change
must not erase another weapon's charge.

Reproduced with Node's VM using the actual `togglePause`, `cancelAim`,
`cancelAimBase`, `cancelAimAfterConvergence` and `cancelCLR` function bodies,
with only DOM class-list operations stubbed. Starting at CLR charge 1.2 s:
main enters pause with `clrHolding=true, clrWindup=1.2`; #37 enters pause with
`clrHolding=false, clrWindup=0`. Existing unaffected-weapon cast checks do not
exercise this transition. Preserve other weapons' stored aim/charge and add
a focused pause/resume regression check, including no menu-release commit.
Keep SWP's approved control and cancellation behavior; do not expand this
review into a new input policy decision.

## BMR performance gate

Original evidence `docs/audit/t27-bmr-pairs.json`: three serial alternating
pairs, simulation 8.643 → 9.107 ms (+5.36%), drawing 8.353 → 8.570 ms (+2.59%).
Per-pair simulation changes are +17.21%, −6.69%, +7.61%. Reference simulation
spans 7.73–9.27 ms. This is inconsistent across pairs and insufficient to name
a regression cause or declare the aggregate within the documented 5% noise
band. The source fingerprint predates the final recharge-clock correction.
BMR owns only BLK/SLC and does not fire SWP, so that correction is not an
obvious explanation. Keep the unfavorable evidence and the unresolved gate.

An independent comparison of the exact reviewed head against `16d74be` uses
`tools/bench_pairs.py --ref 16d74be --scenarios bmr-4000 --jobs 1`.
All six independent samples are retained in `docs/audit/t27-review-bmr-pairs.json`.
Simulation 11.923 → 8.793 ms (**−26.25%**); drawing 15.170 → 16.880 ms
(**+11.27%**). No page errors or terrain bakes; 4,000 probes, WebGL2 and 100%
quality throughout. Reference simulation rose 11.02 → 11.93 → 12.82 ms;
current simulation was 8.06 / 9.20 / 9.12 ms. Thus the original simulation
slowdown does **not reproduce**. Drawing was 13.27 / 15.63 / 16.61 ms on the
reference versus 20.36 / 14.76 / 15.52 ms on #37: the unfavorable first current
sample drives the positive aggregate. There is no consistent per-pair drawing
regression, but +11.27% is outside the documented 5% band and has no demonstrated
cause. Do not relabel it a pass or discard that first sample. This exact-head
comparison predates integration with newly merged T04 benchmark validity fixes;
resolve the variable drawing result on the corrected integration candidate before
merging T27. No device-FPS or whole-game speedup claim follows.

Software WebGL measures
relative host CPU/submission cost; it does not establish device FPS.
An initial attempted run overlapped smoke and was terminated before retaining
any pair. It is excluded from the clean matrix, not treated as passing evidence.

## Decisions and holds preserved

The authority for later O-41–45 approvals and the Q72 clarification remains
[the task brief at the reviewed head](https://github.com/Duxalian/no-more-beyond/blob/60844281364c00bee36471b5ce0a334cfd9e8aa9/docs/tasks/t27-swp-missiles.md).
These later approvals supersede older open summaries without authorizing new
tree nodes, card ranks or recipes:

- Conventional free SWP first: 16 missiles, damage 60 each, blast 12, cast-centre
  range 600, footprint radius 45–180, recovery 9 s, return 1 simulation second.
  Fixed payload/payment; spreading reduces density, concentration allows overlap.
- Enhanced cost 25 NVN, damage ×2 and blast 18 are approved for later activation
  through T24; explosion upgrades can enlarge blasts further. They stay inactive.
- Q72: use the visible bubble boundary and matching hemisphere. Descending contact
  replaces ground impact, clips interior damage and cannot produce a second hit.
- O-41 handoffs: DSH 90 / 1.5 s / 0.15 s; already-inside-Interdict SLC refuses
  without payment with exact `DISABLED: SLC` copy. Outside-to-field shortening
  still pays. Do not generalize rejection to all obstructed endpoints.
- O-42: resume only after bar reveal and camera return; manually approach the first
  discovery pickup, without Magnet/arena-wide completion.
- O-43: baseline 0.5%; test fixed 1%, 2%, 5%; no aggression scaling/controller pass.
- O-44: three DRN bodies, closed triangle radius 150; free deployment 5 s, recovery
  10 s after ending; enhanced activation 20 NVN plus 4/s, shutdown recovery 1 s;
  140/280 contact DPS, enhanced 25% slow, 0.1 s per-enemy interval, simulation clocks.
- Existing saves/SLC ownership and SWP node IDs remain. All incompatible SWP
  upgrade offers stay held; acquisition remains available. Claude owns replacement
  editor values/recipes and passive-counter allowance/shared recovery. T24–26
  remain Claude-only; progression guarantees and OVR duration normalization stay held.

## Correction and queue coordination

Reviewed all 41 original excerpts against the correction map; restored Hierarch
command/aura/future-difficulty/death rules and the complete 0/30/60/90% linked-brain
reduction table are present. #27 merged into #20 as `9ace8ab`. During the refresh,
Claude independently merged main into #20 (`d0f8d0d`) and merged #20 to main
(`b00cb31`). Both required merges are complete in the requested order; T03 and
T03a are DONE. No duplicate merge or history rewrite was attempted.

Current-main runtime (`c993b68`, unchanged by the documentation-only #20 merge)
passed smoke when run alone. A preceding smoke attempt overlapped the abandoned
benchmark attempt and failed to land NAM/CLR damage; it is retained here as an
invalid verification attempt, not attributed to T27 or hidden as a pass.

T27 stays REVIEW with changes required; T16 waits for T27 DONE. T08 and T24 are
now ready in their owning lanes. Open #30/#32/#33/#36 are existing work,
not new TODO tasks. During this review Claude also merged T04/#26 (`a77b96a`);
its row is DONE. T17's #35 is already merged. No deployment/version bump.

## Paste-ready queue prompts

GPT:
> No More Beyond: read AGENTS.md, CLAUDE.md, then docs/tasks/master-plan.md. Address the T27 pause/charge finding on PR #37 using docs/audit/t27-merge-review.md and docs/tasks/t27-swp-missiles.md. Preserve O-41–45/Q72 approvals, saved IDs, T24 and card holds. Add focused pause/resume coverage and reassess the BMR gate before requesting merge. End with queue prompts. Other GPT TODO work waits on T08.

CC:
> No More Beyond: read AGENTS.md, CLAUDE.md, docs/claude-context.md, then docs/tasks/master-plan.md. Review and merge the docs/queue PR #38, then existing T05 PR #30 and T09 PR #33; T04 PR #26 is already merged; preserve current main and queue history. T03a/#27 and T03/#20 are already merged. Hold T27/#37 for its review findings and keep T16 blocked until T27 DONE. Update rows and end with queue prompts.

DESIGN:
> No More Beyond: read docs/claude-context.md and docs/tasks/master-plan.md. Take T08 now that T03 is DONE; use T08e PR #36 as evidence/candidates. Preserve D1–D5, the later O-41–45/Q72 approvals in T27's brief, T24 ownership and card/editor holds. Propose unresolved values to Tyler; update rows and end with queue prompts.

CLAUDE-ONLY:
> No More Beyond: read docs/claude-context.md and docs/tasks/master-plan.md. Take T24 now that T03 is DONE: design the three-branch weapon pyramids and separate utility/OVR tree, map old nodes and propose refunds/costs in an independent preview. Preserve the progression and card holds until approval. Update rows and end with queue prompts.

TYLER:
> No More Beyond: guide me through T01 using docs/audit/branch-cleanup-2026-11-04.md, including branch cleanup and GitHub's automatic head-branch deletion setting. T06 still waits for T05 to be merged.
