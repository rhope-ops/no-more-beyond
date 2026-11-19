---
name: sync-cards
description: Sync card names, text, per-rank values and design notes from the Card Editor (in the Omniversal Tuner artifact) into data/cards.json and the game. Use when the Administrator or a brief says "sync cards", or a task needs current card values.
---
# Card sync

The Card Editor is the only source of card names, text and per-rank values. `editor-copy.js` is generated; never hand-edit it.

1. Read the `cards` collection from the Card Editor, which now runs inside the Omniversal Tuner (https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn, Cards section; the old https://claude.ai/artifact/JkGapn3T6BUoDoqzxrJjzn is retired) with ArtifactData `list` and `out_dir` (no export needed; page with `query.cursor`) into a scratch folder, then run `python3 tools/sync_cards.py <folder>`.
2. Read the whole report: every changed card **and every design note**. The notes field at the bottom of each card is the Administrator's instructions to you.
3. Carry changes into gameplay, not just text. A changed before/after stat row, rarity, max rank or a note asking for a mechanic change means updating the owning code and `GAME` values. Stat rows are display values at a fixed test baseline: derive the underlying change (e.g. the per-rank multiplier) from them.
4. Ask instead of guessing when a change or note is ambiguous, contradicts `docs/design.md`, or needs an [OPEN] decision. Before "fixing" code, check which side is stale: in one audit ~86% of 973 mismatches were stale editor rows.
5. Write back anything the Administrator did not type himself (numbers chosen from a note, card text, stat rows, rarity, new cards), so he can review and roll back in History:
   - save each changed card as `<id>.json` in an `edited/` folder; read its versions with ArtifactData `list` (`cards/<id>/versions`, same `out_dir`);
   - `python3 tools/sync_cards.py --writeback <export> edited --versions <export> --note "Sync: <what you filled in>" --pin <id>=<version> ...` (the version is in the read result);
   - pass each output file's list as `writes` to one ArtifactData `batch`. It adds a `Before sync` version when the editor drifted from its last version, sets `cards/<id>` pinned to the version you read, and adds the `Sync:` version. New cards are created by hand.
6. Run the checks in `.claude/skills/verify/PROJECT.md`, commit, and report card by card: what changed in game, which cards got a new editor version (with number), and anything not carried into code.
