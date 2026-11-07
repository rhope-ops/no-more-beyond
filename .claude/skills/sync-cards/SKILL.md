---
name: sync-cards
description: Sync card names, text, per-rank values and design notes from the Card Editor artifact into data/cards.json and the game. Use when Tyler or a brief says "sync cards", or a task needs current card values.
---
# Card sync

The Card Editor is the only source of card names, text and per-rank values. `editor-copy.js` is generated; never hand-edit it.

1. Read the `cards` collection from the Card Editor artifact (ArtifactData; no export needed) into a scratch folder, then run `python3 tools/sync_cards.py <folder>`.
2. Read the whole report: every changed card **and every design note**. The notes field at the bottom of each card is Tyler's instructions to you.
3. Carry changes into gameplay, not just text. A changed before/after stat row, rarity, max rank or a note asking for a mechanic change means updating the owning code and `GAME` values. Stat rows are display values at a fixed test baseline: derive the underlying change (e.g. the per-rank multiplier) from them.
4. Ask instead of guessing when a change or note is ambiguous, contradicts `docs/design.md`, or needs an [OPEN] decision. Before "fixing" code, check which side is stale: in one audit ~86% of 973 mismatches were stale editor rows.
5. Write back anything Tyler did not type himself (numbers chosen from a note, card text, stat rows, rarity, new cards), so he can review and roll back in History. Per card:
   - if the card differs from its latest version, save it first as a version with note `Before sync`;
   - write the updated card to `cards/<id>`;
   - add `cards/<id>/versions/<next n>` with `savedAt`, the full `card`, and a note starting `Sync:` that says what you filled in.
   Use one ArtifactData batch for multiple writes.
6. Run the checks in `AGENTS.md`, commit, and report card by card: what changed in game, which cards got a new editor version (with number), and anything not carried into code.
