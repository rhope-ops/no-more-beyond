#!/usr/bin/env python3
"""Sync card data from the Card Editor into the game.

The Card Editor (a claude.ai artifact) stores one JSON document per card in its
`cards` collection. This script turns an export of that collection into:

  data/cards.json   the full editor records (the versioned source of truth)
  editor-copy.js    the EDITOR_COPY text table the game reads at runtime

Usage (from the repo root):
  python3 tools/sync_cards.py <export-dir>   # dir of <card-id>.json files
  python3 tools/sync_cards.py                # rebuild editor-copy.js from data/cards.json
  python3 tools/sync_cards.py --writeback <export-dir> <edited-dir> --versions <versions-dir> \
      --note "Sync: filled X from the note" --pin <id>=<version> ... [--out batch.json]

Write-back (step 5 of the sync skill): for every card in <edited-dir> (plain card JSON files you changed,
named <card-id>.json) it writes ArtifactData batch files, each a JSON list of up to 48 `writes` entries:
  1. if the editor's current card differs from its latest version: versions/<n+1> "Before sync" (current card);
  2. set cards/<id> to the edited card, pinned with if_version from the export;
  3. versions/<next> with savedAt, the full card and the --note text.
<export-dir> and <versions-dir> are ArtifactData reads saved with out_dir (`cards/<id>.json` and
`cards/<id>/versions/<n>.json`). out_dir files carry no document version: pass each edited card's current
version (shown in the ArtifactData read result, e.g. "BMR_force ... version 7") as --pin BMR_force=7; the
set is pinned to it so a concurrent edit by the Administrator makes the batch fail instead of being overwritten.
Version documents match the editor's own: {n, card, note, savedAt}. Pass each batch file's list as `writes`
in one ArtifactData "batch" call. Nothing is written to the editor by this script.

This script does not change gameplay code. It prints a change report: every
card whose content differs from the last sync (with the fields that changed)
and every card's design notes. The person running the sync must read that
report and carry value changes and note instructions into the game code
(see .claude/skills/sync-cards/SKILL.md).
"""
import argparse
import json
import sys
from datetime import datetime, timezone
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


def read_doc(path):
    """(document fields, version or None) from an ArtifactData out_dir file or a plain JSON object."""
    doc = json.loads(Path(path).read_text())
    if isinstance(doc.get("data"), dict):
        return doc["data"], doc.get("version")
    return {k: v for k, v in doc.items() if k not in ("version", "__version__")}, doc.get("version") or doc.get("__version__")


def find(folder, *names):
    for name in names:
        hits = sorted(Path(folder).rglob(name))
        if hits:
            return hits[0]
    return None


def writeback(export_dir, edited_dir, versions_dir, note, out, pins):
    if not note.startswith("Sync:"):
        sys.exit('--note must start with "Sync:" (the editor History shows it to the Administrator)')
    now = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    groups, summary = [], []
    for f in sorted(Path(edited_dir).glob("*.json")):
        edited = json.loads(f.read_text())
        cid = edited.get("id", f.stem)
        cur_path = find(export_dir, f"cards/{cid}.json", f"{cid}.json")
        if not cur_path:
            sys.exit(f"{cid}: not in the export; new cards are created by hand (no if_version to pin)")
        current, cur_ver = read_doc(cur_path)
        cur_ver = pins.get(cid, cur_ver)
        if cur_ver is None:
            sys.exit(f"{cid}: no document version; pass --pin {cid}=<version from the ArtifactData read>")
        if "updatedAt" in current:
            edited["updatedAt"] = now
        vdir = Path(versions_dir) / "cards" / cid / "versions"
        if not vdir.is_dir():
            vdir = Path(versions_dir) / cid
        versions = []
        for v in (vdir.glob("*.json") if vdir.is_dir() else []):
            data, _ = read_doc(v)
            if v.stem.isdigit():
                versions.append((int(v.stem), data))
        versions.sort(key=lambda x: x[0])
        n = last_n = versions[-1][0] if versions else 0
        latest = versions[-1][1].get("card") if versions else None
        extra = {k: val for k, val in (versions[-1][1].items() if versions else []) if k not in ("card", "savedAt", "note")}
        def version_doc(num, card, text):
            # a numbering field in the version document (equal to its doc id) follows the new number
            d = {**{k: (num if isinstance(val, int) and val == last_n else val) for k, val in extra.items()},
                 "savedAt": now, "card": card, "note": text}
            return {"op": "set", "collection": f"cards/{cid}/versions", "doc_id": str(num), "data": d}
        writes = []
        if latest is None or clean(dict(latest)) != clean(dict(current)):
            n += 1
            writes.append(version_doc(n, current, "Before sync"))
        if clean(dict(edited)) == clean(dict(current)):
            sys.exit(f"{cid}: edited card equals the editor's current card; nothing to write back")
        writes.append({"op": "set", "collection": "cards", "doc_id": cid, "data": edited, "if_version": cur_ver})
        n += 1
        writes.append(version_doc(n, edited, note))
        groups.append(writes)
        summary.append(f"{cid}: version {n}" + (" (+ Before sync)" if len(writes) == 3 else ""))
    if not groups:
        sys.exit(f"No edited cards in {edited_dir}")
    batches, batch = [], []
    for g in groups:  # a card's writes never split across batches
        if len(batch) + len(g) > 48:
            batches.append(batch); batch = []
        batch += g
    batches.append(batch)
    for i, b in enumerate(batches, 1):
        path = Path(out if len(batches) == 1 else f"{Path(out).with_suffix('')}-{i}.json")
        path.write_text(json.dumps(b, indent=1, ensure_ascii=False) + "\n")
        print(f"{path}: {len(b)} writes")
    print("\n".join(summary))


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--writeback":
        ap = argparse.ArgumentParser(prog="sync_cards.py --writeback")
        ap.add_argument("export_dir"); ap.add_argument("edited_dir")
        ap.add_argument("--versions", required=True, help="ArtifactData out_dir holding cards/<id>/versions/<n>.json")
        ap.add_argument("--note", required=True, help='version note, starting "Sync:"')
        ap.add_argument("--pin", action="append", default=[], metavar="ID=VERSION",
                        help="current document version of an edited card (from the ArtifactData read result)")
        ap.add_argument("--out", default="writeback.json")
        a = ap.parse_args(sys.argv[2:])
        pins = {k: int(v) for k, v in (p.split("=", 1) for p in a.pin)}
        return writeback(a.export_dir, a.edited_dir, a.versions, a.note, a.out, pins)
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
