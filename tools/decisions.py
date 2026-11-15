#!/usr/bin/env python3
"""Check which decision-ledger bullets are reflected in docs/design.md.

Usage:
  python3 tools/decisions.py                         # default ledger: docs/tasks/design-decisions-nov3.md
  python3 tools/decisions.py --ledger docs/tasks/archive/design-decisions-nov2.md
  python3 tools/decisions.py --missing --threshold .45   # only bullets below the threshold
  python3 tools/decisions.py --approved              # only decision bullets ([APPROVED]/[HOLD] or a Q number)
  python3 tools/decisions.py --json out.json

For every "- " bullet in the ledger it finds the design.md paragraph with the highest share of the
bullet's distinctive words (5+ letters, minus stopwords) and prints that share as `cover`.

What the numbers mean: cover is word overlap, not meaning. >= .6 almost always means the decision is
written into design.md; < .4 usually means it is missing or reworded heavily. A low score is a lead to
read both texts, not proof that a decision is missing; a high score does not prove the wording agrees
(a later correction can reuse the same words). `qcited` lists Q numbers in the bullet that design.md
cites anywhere.
"""
import argparse, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STOP = set("""about above after again against because before being below between could does doing during
each every first from further have having into itself more most other ought same should some such than that
their theirs them then there these they this those through under until very were what when where which while
whom with would your remains remain retained retain approved administrator latest earlier exact value values
editor owned invent invented option options""".split())


def words(text):
    return {w for w in re.findall(r"[a-z][a-z\-]{4,}", text.lower()) if w not in STOP}


def bullets(ledger):
    section, out = "", []
    for line in ledger.splitlines():
        if line.startswith("#"):
            section = line.lstrip("# ").strip()
        elif line.startswith("- ") and len(line) > 40:
            out.append((section, line[2:].strip()))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--ledger", default="docs/tasks/design-decisions-nov3.md")
    ap.add_argument("--design", default="docs/design.md")
    ap.add_argument("--threshold", type=float, default=0.45, help="cover below this counts as likely missing")
    ap.add_argument("--missing", action="store_true", help="print only likely-missing bullets")
    ap.add_argument("--approved", action="store_true",
                    help="keep only decision bullets: [APPROVED], [HOLD] or a Q number; drops session logs")
    ap.add_argument("--json", help="write all rows to this file")
    a = ap.parse_args()

    design = (ROOT / a.design).read_text(encoding="utf-8")
    paras = [p for p in re.split(r"\n\s*\n|\n(?=[>*|#-])", design) if p.strip()]
    pw = [words(p) for p in paras]
    cited = set(re.findall(r"Q(\d{1,3})", design))

    rows = []
    for section, b in bullets((ROOT / a.ledger).read_text(encoding="utf-8")):
        bw = words(b)
        if a.approved and not re.search(r"\[(APPROVED|HOLD)|\bQ\d", b):
            continue
        if not bw:
            continue
        best = max(range(len(paras)), key=lambda i: len(bw & pw[i]))
        cover = len(bw & pw[best]) / len(bw)
        qs = sorted(set(re.findall(r"Q(\d{1,3})", b)), key=int)
        rows.append(dict(section=section, bullet=b, cover=round(cover, 2), qcited=[q for q in qs if q in cited],
                         quncited=[q for q in qs if q not in cited],
                         design_line=design[: design.find(paras[best])].count("\n") + 1))

    miss = [r for r in rows if r["cover"] < a.threshold]
    for r in (miss if a.missing else rows):
        flag = "MISSING?" if r["cover"] < a.threshold else "ok      "
        print(f"{flag} {r['cover']:.2f}  design.md:{r['design_line']:<5} [{r['section'][:40]}] {r['bullet'][:110]}")
    print(f"\n{len(rows)} bullets; {len(rows) - len(miss)} covered ({(len(rows) - len(miss)) / max(1, len(rows)):.0%}), "
          f"{len(miss)} below {a.threshold}. Q numbers cited by design.md: {len(cited)}.")
    if a.json:
        Path(a.json).write_text(json.dumps(rows, indent=1), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
