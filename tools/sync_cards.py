#!/usr/bin/env python3
"""Sync card data from the Card Editor into the game.

The Card Editor (a claude.ai artifact) stores one JSON document per card in its
`cards` collection. This script turns an export of that collection into:

  data/cards.json   the full editor records (the versioned source of truth)
  editor-copy.js    the EDITOR_COPY text table the game reads at runtime

Usage (from the repo root):
  python3 tools/sync_cards.py <export-dir>   # dir of <card-id>.json files
  python3 tools/sync_cards.py                # rebuild editor-copy.js from data/cards.json

This script does not change gameplay code. It prints a change report: every
card whose content differs from the last sync (with the fields that changed)
and every card's design notes. The person running the sync must read that
report and carry value changes and note instructions into the game code
(see .claude/skills/sync-cards/SKILL.md).
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "cards.json"
OUT = ROOT / "editor-copy.js"
RARITIES = ["Planetary", "Stellar", "Cluster", "Intergalactic", "Supercluster", "Cosmic", "Omniversal"]
VOLATILE = {"updatedAt"}  # dropped so diffs only show real content changes


def clean(card):
    card = {k: v for k, v in card.items() if k not in VOLATILE}
    card["subtitle"] = card.get("subtitle") or ""
    for r in card.get("ranks", []):
        # Empty per-tier row overrides add noise without content.
        if isinstance(r.get("tierRows"), dict) and not any(r["tierRows"].values()):
            r.pop("tierRows")
    return card


def load_export(folder):
    cards = []
    for f in sorted(Path(folder).glob("*.json")):
        doc = json.loads(f.read_text())
        doc = doc.get("data", doc)  # tolerate {id, version, data} wrappers
        doc.setdefault("id", f.stem)
        cards.append(clean(doc))
    if not cards:
        sys.exit(f"No card JSON files found in {folder}")
    return cards


def to_game(card):
    """Map one editor record to the EDITOR_COPY shape used by nevenite.js."""
    return {
        "id": card["id"],
        "name": card.get("name", ""),
        "subtitle": card.get("subtitle") or "",
        "innate": bool(card.get("innate", False)),
        "maxRank": card.get("maxRank", 1),
        "text": card.get("goal", ""),
        "flavor": "",
        "levels": [
            {
                "rank": r.get("rank", i + 1),
                "rarity": RARITIES[max(0, min(6, int(r.get("tier", 0))))],
                "text": r.get("text", ""),
                "flavor": r.get("flavor", ""),
            }
            for i, r in enumerate(card.get("ranks", []))
        ],
    }


def describe(old, new):
    """List the fields that differ between two versions of one card."""
    out = []
    for k in sorted(set(old) | set(new)):
        if k == "ranks":
            continue
        if old.get(k) != new.get(k):
            out.append(k)
    o, n = old.get("ranks", []), new.get("ranks", [])
    for i in range(max(len(o), len(n))):
        a = o[i] if i < len(o) else {}
        b = n[i] if i < len(n) else {}
        for k in ("text", "flavor", "tier"):
            if a.get(k) != b.get(k):
                out.append(f"rank {i + 1} {k}")
        if a.get("rows") != b.get("rows"):
            rows = []
            for j in range(max(len(a.get("rows", [])), len(b.get("rows", [])))):
                ra = (a.get("rows") or [])[j] if j < len(a.get("rows") or []) else None
                rb = (b.get("rows") or [])[j] if j < len(b.get("rows") or []) else None
                if ra != rb:
                    def fmt(r):
                        return "none" if not r else f"{r.get('label')} {r.get('before')} -> {r.get('after')}"
                    rows.append(f"{fmt(ra)}  =>  {fmt(rb)}")
            out.append(f"rank {i + 1} stat rows: " + "; ".join(rows))
    return out


def report(old_cards, new_cards):
    old = {c["id"]: c for c in old_cards}
    new = {c["id"]: c for c in new_cards}
    print("\n=== CARD CHANGES SINCE LAST SYNC ===")
    changed = False
    for cid in sorted(set(old) | set(new)):
        if cid not in old:
            print(f"+ {cid}: new card"); changed = True
        elif cid not in new:
            print(f"- {cid}: removed"); changed = True
        elif old[cid] != new[cid]:
            print(f"* {cid}: " + " | ".join(describe(old[cid], new[cid]))); changed = True
    if not changed:
        print("(none)")
    print("\n=== DESIGN NOTES (read every one) ===")
    notes = [(c["id"], c.get("notes", "").strip()) for c in new_cards if c.get("notes", "").strip()]
    for cid, note in notes:
        print(f"[{cid}] {note}")
    if not notes:
        print("(none)")
    print()


def main():
    if len(sys.argv) > 1:
        old_cards = json.loads(DATA.read_text()) if DATA.exists() else []
        cards = load_export(sys.argv[1])
        report(old_cards, cards)
        cards.sort(key=lambda c: (c.get("weapon", "SYSTEM"), c.get("order", 999), c["id"]))
        DATA.parent.mkdir(exist_ok=True)
        DATA.write_text(json.dumps(cards, indent=1, ensure_ascii=False, sort_keys=True) + "\n")
        print(f"data/cards.json: {len(cards)} cards")
    cards = json.loads(DATA.read_text())
    game = [to_game(c) for c in cards]
    OUT.write_text(
        "/* GENERATED by tools/sync_cards.py from data/cards.json (Card Editor export). Do not edit by hand.\n"
        "   Text only: card stat values in gameplay code are unaffected. */\n"
        "const EDITOR_COPY=" + json.dumps(game, ensure_ascii=False) + ";\n"
    )
    print(f"editor-copy.js: {len(game)} cards")


if __name__ == "__main__":
    main()
