# T27: SWP missile artillery

Branch `gpt/t27-swp-missiles`, from main `16d74be`. Baseline smoke PASS.
Queue claim ACTIVE. Deliver a PR after the required decisions and implementation.

## Latest instruction / confirmed behavior

Tyler: take T27, raise O-41/O-45 gaps without deciding them; cover O-41–44 in
bulk first, then proceed. Latest explicit O-45 confirmation: spreading the
fixed payload over a larger footprint thins its damage density. Concentrating
it permits full overlapping damage. Resizing changes neither count nor cost.
This confirms behavior, not missing numerical damage/range/cost/cooldown values.

Pending latest policy ledger: PR #27 at d7f50b6
(`docs/tasks/design-decisions-nov3.md` and corrected design.md). Main still has
older summaries. Preserve already-settled Q1–119 corrections; no duplicate
questionnaire about CLR confirmation, DRN target ordering, SWP minimum-radius
click or Interdict nearest-valid endpoint. First-node/progression guarantee
architecture remains HELD; Claude owns T24–T26 and editor/card definitions.

## Bulk discussion scope

- O-41: DSH provisional distance/cooldown/invulnerability; no-valid-SLC-destination
  behavior; SWP enhanced blast geometry beyond already-approved greater damage
  and counter effectiveness. Node costs/migration/guarantee remain with T24 and
  the explicit hold, not invented here.
- O-42: tutorial reveal/camera pause synchronization and automatic-collection
  handling after reveal. Actual first-NVN collection already completes discovery;
  zero starting fuel without upgrades is already the intended economy direction.
- O-43: numerical harder-aim presets for testing. Baseline0.5%, no aggression
  scaling, CLR hold-second-click/release/cancel and fresh confirmation after pause
  are settled; controller mapping remains deferred.
- O-44: base polygon count/radius; conventional duration/recovery; enhanced fee,
  ongoing drain and shutdown cooldown<2 s; contact damage/slow/tick settings.
  Target order, perfect following, no per-interception fee, ordinary rounds only,
  beam passage by default and OVR restart rules are settled.

No answers or candidate numerical values have been adopted. Answers for DSH,
tutorial, aim presets or DRN are documentation/handoffs, not permission to add
those implementations to the SWP PR. SWP numeric O-45 gaps still need explicit
resolution; visual tuner defaults alone are not gameplay-damage specifications.
