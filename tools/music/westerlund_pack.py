#!/usr/bin/env python3
"""Pack the Westerlund sounds for the page: all versions of one sound in one MP3 file, because an artifact holds at most 512 files.

  python3 tools/music/westerlund_pack.py [--dir previews/westerlund/audio] [--groups weapons,defenses]

Reads DIR/sfx.json and DIR/sfx/*.mp3. Writes DIR/pack/<sound>.mp3 (the files one after the other, no new encoding) and DIR/pack.json:
the same rows, each with "at": [first byte, number of bytes]. The page cuts its version out of the file (show-sound.js).
--groups: the groups of sfx.json to include; rows without a group (the first list) are always in. Default: all groups.
A row whose file is missing stops the script. It does not judge a sound: it only moves bytes.
"""
import argparse
import json
import pathlib
import sys


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--dir", default="previews/westerlund/audio", help="audio folder of the page")
    p.add_argument("--groups", default="", help="comma list of groups; empty = all")
    a = p.parse_args()
    root, groups = pathlib.Path(a.dir), {g for g in a.groups.split(",") if g}
    rows = [r for r in json.loads((root / "sfx.json").read_text(encoding="utf-8")) if not r.get("group") or not groups or r["group"] in groups]
    missing = [r["file"] for r in rows if not (root / "sfx" / r["file"]).is_file()]
    if missing:
        sys.exit(f"{len(missing)} files are missing, first: {missing[0]}")
    packs = {}
    for r in rows:
        b, pack = (root / "sfx" / r["file"]).read_bytes(), packs.setdefault(r["sound"], bytearray())
        r["at"] = [len(pack), len(b)]
        pack += b
    (root / "pack").mkdir(exist_ok=True)
    for name, b in packs.items():
        (root / "pack" / f"{name}.mp3").write_bytes(b)
    (root / "pack.json").write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n", encoding="utf-8")
    print(f"{len(rows)} versions in {len(packs)} files, {sum(map(len, packs.values())) / 1e6:.1f} MB, largest {max(map(len, packs.values())) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
