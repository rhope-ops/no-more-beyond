# GPT task: Tyler's pending design decisions (Nov 2)

**Branch:** `gpt/design-decisions-nov2` from current `origin/main` → pull request to `main`. Claude reviews and merges.
**Allowed files:** `docs/design.md` (small find-and-replace edits only, never a whole-file rewrite), `docs/changelog.md`, this file, plus new files under `docs/tasks/` or `docs/audit/`. No game code, no `catalog.js`, no `data/cards.json`/`editor-copy.js`, no Card Editor writes, no deploy.

## How to run the session
Tyler decides; you propose. For each item give 2–3 options with trade-offs (numbers where possible), recommend nothing as settled, and record only what Tyler explicitly answers. Mark answered items [APPROVED] (or [APPROVED provisional tuning]) with "Tyler, Nov 2". Leave unanswered items [OPEN]. Keep a running summary at the end of this file so the session can resume.

## Decision queue (blocking order)
1. **Card Editor migration (blocks Claude's card sync):** the four Force policies from `docs/audit/rebuild-readiness-2026-10-31.md` (MANUAL in conformance); NAM card wording for the siphon model (O-37, `docs/tasks/combat-card-migration.md` table: NAM_force, NAM_generation, NAM_recurrence, Event Horizon, Tidal Lock, Singularity, permanent NAM nodes); Delta P role; Generation vs Recurrence cycle rows (O-07). The output should be wording/values Claude can enter into the editor, or an explicit "hold".
2. **O-48** (Hierarch tactical control, the six Segment 17 questions) and **O-49** (NAM blast-link severance vs pull/network siphoning; old takeover/recovery rules vs permanent enslavement/fusion/berserk).
3. **O-50 remainder.** The aim time scale is resolved: 0.5% is BUILT in v50. Still open: CLR movement while charging vs stationary aim; whether another ability cancels the current aim; shield energy/penetration vs full CLR bypass; OVR clock/boundary/legacy upgrades/projectile budgets; instant interception vs amber/green feedback; artillery saturation vs a guaranteed SLC pocket; whether aggression applies to new or existing enemies.
4. **Tuning items Tyler can judge after the v50 playtest:** O-34 artillery, O-35 alert wording/priorities, O-36 boss/Mega emergence, O-37 NAM/OVR numbers, O-38 aggression curves.
5. **Music (O-23):** which Core Collapse revision ships in-run (r1 original aggression vs r2 revised), which Indivisible proposal (Sovereign / Siege Mind / Fracture-Unison) becomes the boss score, and what role the other five songs play (phase tracks, menu, death screen, unused).

## Checks before pushing
`git fetch origin` and confirm `git merge-base --is-ancestor origin/main HEAD`; `git diff --check`; smoke (`.venv/run_smoke.py`) must still pass. Docs only, so equiv/bench are not needed. Never force-push.

## Running summary
- [APPROVED] Tyler, Nov 2: SLC Force/PWR policy B — retain damage, travel-range and explosion-radius gains through 10 ranks, with no restored retired geometry caps. Exact gains remain editor-owned; engine safety budgets unchanged.
- Session preference: batch several related questions per response; record only explicit answers.
- [OPEN] Next batch: SWP/NAM/CLR Force policies, NAM migration wording/hold, Delta P role and GEN/AUX cycle ownership. All later queue items remain open.
- Remote branch created from main at `0fa989ca93fab7ac6807c515b7c64b47507773a7`. Local fetch failed (`.git/FETCH_HEAD`: permission denied); use GitHub APIs and verify main ancestry before branch writes. No local game/card files edited.
- Validation limitation: local checkout is older than the remote branch. A local smoke run cannot validate current main; Claude must run branch-current smoke before merge. No equivalence or performance claim.
