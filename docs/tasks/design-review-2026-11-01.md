# Section-by-section design review — November 1, 2026

Documentation branch: `gpt/design-review-nov1`, based on PR #8. PR #9 remains a separate successor and is not merged into this branch. PRs #7, #8 and #9 were all open/unmerged at review start.

## Progress
- [x] §1: provisional population ambition, survival loop and approved Wall role recorded.
- [x] §2 combat-clock start: first hostile spawn on normal and skipped openings.
- [x] §2 previous mission time means both date and run duration.
- [x] §2 mission date: start, user’s local day/month, fictional year after 2200.
- [x] §2 previous-mission NVN extracted: total collected, including spent fuel; starting fuel excluded.
- [x] §2 mission continuity: lifetime totals, deployment ID/new-run boundary, interrupted records, first-life display, local date/duration formats and advancing fictional year approved.
- [ ] §2 remaining opening timing — next: grouped pacing, skip and first-encounter decisions. Exact initial fictional year, diagnostic copy and save cadence remain open.
- [ ] Continue in document order through controls, resources, paths/weapons, OVR, drafts/progression, world, enemies/bosses, presentation/audio and performance.

## Implementation backlog
- [ ] Opening mission records: approved date/duration, lifetime totals, deployment IDs and interruption-safe persistence in §2; implement and verify migration/non-duplication/restart behavior. Exact initial year, diagnostic copy and checkpoint cadence remain O-31. Standalone `previews/opening-claude.html` is on main and #7–#9; it is not integrated with the playable game or persistent mission records.
- [ ] Opening combat-clock gate: approved first-hostile start (§2); implement with the complete opening. Not implemented, merged or human accepted.
- [ ] Wall enemy: approved role, not implemented or human accepted. Resolve O-40 before implementation; no geometry, counter or numeric values chosen.
- Existing engineering packages are complete within their scopes; review/merge, Card Editor migration and human/device acceptance remain separate. Retain the rebuild/hardening reports and combat-card migration checklist as evidence/backlog sources.

No gameplay, Card Editor, publication or version changes are authorized by this review.

Review preference: ask larger batches of related questions so Tyler can answer several decisions together; wait for answers before moving to the next segment.
