# Design-review merge preparation — November 1, 2026

Source: `gpt/design-review-nov1` at `62393fc59a13048da708d50a7167d674ba1faa1e`. Preparation: `gpt/design-review-merge-prep`. Fetched origin and merged origin/main; already up to date. Source contains prior unmerged engineering (including PR #8 ancestry); the PR to main is cumulative, not documentation-only as a whole. This turn edits documentation only. No gameplay/card data/generated copy/internal IDs/version changes, Card Editor sync, deployment or main merge.

## Sources and scope
Read AGENTS.md Current task/Git safety/Lanes, CLAUDE.md, CODEMAP.md, full design, design-review task brief and code-review progress. The conversation reader returned only the five latest exchanges, with no older cursor; these supply Segments 13–16 and all six unanswered Segment 17 questions. The user then supplied the complete summary for Segments 1–12 and initial NAM/DRN review, archived in `docs/audit/design-review-conversation-summary-2026-11-01.txt`. This summary plus checkpoint and recovered exchanges now cover the requested decision scope; the raw earlier transcript was not independently available.

Preserved checkpoint onboarding/economy/PWR-GEN-AUX/card boundary/base-NVN forms and initial NAM/DRN approvals. Incorporated moving/obstruction-based CLR, revised OVR, cross-system restrictions, missile/counter-missile separation, artillery, global aggression, independent mobile roles, ranged roles, temporary auras, Monolith/Rampart, permanent Hierarch enslavement/fusion and nine names. Historical reports/changelog entries and compatibility-sensitive IDs remain untouched. Code map distinguishes approved missile/barrier design from legacy runtime.

## Decisions still required
Canonical questions live in design §16:
- O-48: all six Segment 17 questions remain unanswered: intelligence source/time growth, influence propagation, overlapping influence, probability extremes, fused defenses, fusion interruption.
- O-49: new permanent/berserk/fusion model versus old takeover/nested/recovery rules; NAM blast-radius link severance versus pull/network siphoning and reacquisition. Old link-based defense table retained as provisional baseline.
- O-50: moving CLR versus stationary aim; ability-switch cancel versus trigger suppression; CLR energy consumption versus bypass; aim 0.1% versus provisional 1%; OVR clock/boundary/legacy upgrades/budgets; instant interception versus prior delay/amber-green; artillery saturation versus safe-pocket guarantee; aggression for new versus existing enemies.
- Existing O-04/O-14/O-15/O-18/O-19/O-34/O-37/O-38/O-41–O-47 remain where not expressly resolved. DRN health/distance target ordering and editor-defined values/recipes remain open. No new card values selected.

## Implementation and merge follow-up
Claude reviews cumulative branch ancestry/earlier engineering and performs Card Editor migration separately. Approved new designs remain implementation backlog; existing engineering tests do not establish they are implemented. Preserve finite NVN conservation, no NAM automation, independent free passives, once-per-cast enhanced fees, terrain/arena collision rules, committed readable telegraphs, and disclosure of budgets that reduce gameplay output. Resolve conflicts before affected implementation. Human balance/readability/device acceptance remains outstanding.

## Validation
Baseline smoke at 62393fc: SMOKE PASS. Basic equivalence after documentation edits: digest `57434db69b158a82`, EQUIVALENT to 62393fc. Final smoke: SMOKE PASS; drafting ok, all seven damage checks positive. Documentation-only scope and required decision coverage: PASS. git diff --check: PASS. No runtime refactor or performance change in this turn, so no new benchmark required. Cumulative inherited engineering retains its own reports; these checks do not replace reviewer validation of that scope.
