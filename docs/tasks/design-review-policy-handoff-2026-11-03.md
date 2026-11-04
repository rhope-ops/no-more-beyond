# Policy review handoff — Q1–119

Branch: gpt/design-decisions-nov3. PR: https://github.com/Duxalian/no-more-beyond/pull/20
Authoritative decision/correction ledger: design-decisions-nov3.md.
Scope: documentation approvals and read-only source inspection, not gameplay implementation or deployment.

## Completed

- Broad policy questions through Q119 recorded; latest corrections supersede older option labels and checkpoint wording.
- ALL barrage text alerts retired (ID29 and policy43). Visual warnings and existing elite-Torrent swarm alerts retained. No fabricated swarm event per artillery shot.
- Percentage enemy armor; BMR ignores a percent of armor, not percentage points. Rampart blocks walking/DSH; SLC may cross with valid endpoint. Source contact audit confirms ordinary movement has overlap/contact damage, not hard body blocking/player push-aside.
- Aura precedence elite rank then potency. Boss contraction follows encounter-time fraction, severity from intelligence. Full-run time-weighted intelligence, 1–3s requested sampling/accuracy priority; current main integrates every simulation update. Deadline tier mapping remains balance work.
- SWP default click-trigger, drag-radius, LMB-confirm, RMB-cancel; optional hold/drag/release control mode. Clamp beyond-range in-arena targets toward cursor; rejected wholly outside targeting remains active/no charge. Preserve current outside-arena waste rules.
- Controller mapping deferred until keyboard/mouse stable; fixed difficulty aim-speed presets chosen, values require tests.
- SURGE: EXP copy, collection-time +100% base EXP additive stacking. Random-only biomes for now, independent equal chances/repeats allowed. Aggression-exclusive resource idea shelved.

## One focused clarification

Q109 literal: "left-click immediately fires it at the minimum distance". Does minimum distance mean distance from player or the smallest strike-footprint radius at the already-chosen center? Preserve wording and do not silently infer either. This does not block saving/reviewing the other approvals.

## Next work and owners

1. Documentation reconciliation/review: ensure older owner paragraphs, register summaries and engineering briefs use latest ledger. Historical evidence stays historical. This branch makes no implementation claims.
2. Claude review/merge of PR #20 after branch-current smoke from a credentialed executable runner. Static checks cannot replace runtime smoke; PR stays draft until that gate passes.
3. Claude design proposals for Tyler: redesigned Indivisible attack roster BEFORE encounter implementation (Q108), and specific mechanics for each biome (Q118). Proposed attacks/hazards are not yet approved.
4. Claude/Card Editor migration: recipes, path ranks, individual card/stat values and generated copy remain editor-owned; do not invent missing numbers.
5. Separately scoped engineering blocks implement only approved mechanics with focused behavior tests/equivalence/performance checks as appropriate. Rampart solid collision needs its own tests; ordinary enemies are not implicitly redesigned.
6. Balance/performance/playtest: economy costs, regeneration, armor/penetration coefficients, exact aura limits, warning/front/display timing, biome support/terrain budgets, real-device acceptance and boss deadline tier mapping. No unsupported FPS or balance claims.

## Holds and unresolved details

- Permanent progression/activation architecture and discovery Echo/SLC guarantee remain HELD.
- OVR duration-upgrade/cooldown normalization remains HELD.
- Q107 answers full-run averaging/cadence, not a choice of shared versus boss-only deadline tier table.
- Biome available-pool/unlock membership was not selected by "random at this time"; do not infer a progression-unlock system.
- Q109 minimum-distance wording above; exact values/geometry/clock details recorded as OPEN in the ledger.
- No new broad questionnaire is required to re-ask held, editor-owned, numerical or testing-only work.

## Validation

Docs-only changes and source checks, pinned to current main ecfeecf79519992355b68fa101f00e060296fc72. No local git metadata writes; connected GitHub used. Branch-current smoke NOT RUN, no inherited PASS. No equivalence/bench/human acceptance, game/card/art/audio/version edits or publication.
