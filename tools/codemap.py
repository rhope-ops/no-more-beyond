#!/usr/bin/env python3
"""Regenerate the generated tables in docs/load-order.md (linked from CODEMAP.md) from the source.

Run from the repo root:  python3 tools/codemap.py [--check]   (--check: exit 1 if the tables are stale)

It rewrites everything between the GENERATED markers in docs/load-order.md:
load order, per-file size and function counts, and the override chains
(which files wrap which functions, in the order they are installed).
Hand-written text outside the markers, and all of CODEMAP.md, are left untouched.
"""
import re
import sys
from pathlib import Path
from htmlscripts import game_core_match

ROOT = Path(__file__).resolve().parent.parent
BEGIN, END = "<!-- GENERATED:BEGIN -->", "<!-- GENERATED:END -->"
IMPORT = re.compile(r"(?:from\s*|import\s*(?:\(\s*)?)[\"\']([^\"\']+\.mjs(?:\?[^\"\']*)?)[\"\']")

FN_DEF = re.compile(r"(?<![\w.$])function\s+([A-Za-z_$][\w$]*)\s*\(")
REASSIGN = re.compile(r"(?<![\w.$])([A-Za-z_$][\w$]*)\s*=\s*(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)")
INSTALL_CALL = re.compile(r"(?<![\w.])(install\w+)\s*\(\s*\)")


def load():
    html = (ROOT / "index.html").read_text()
    order = re.findall(r'<script[^>]*src="([^"?]+)', html)
    inline = game_core_match(html).group(1)
    src = {f: (ROOT / f).read_text() for f in order}
    src["index.html (inline core)"] = inline
    pending = list(src)
    while pending:
        owner = pending.pop(0)
        for ref in IMPORT.findall(src[owner]):
            if not ref.startswith('.'):
                continue
            path = (ROOT / owner).parent / ref.split('?')[0]
            name = path.resolve().relative_to(ROOT).as_posix()
            if name not in src:
                src[name] = path.read_text()
                pending.append(name)
    return order, inline, src


def install_owner(src):
    """Map installX -> file that defines it."""
    owner = {}
    for f, t in src.items():
        for name in FN_DEF.findall(t):
            if name.startswith("install"):
                owner.setdefault(name, f)
    return owner


def build():
    order, inline, src = load()
    core = "index.html (inline core)"
    defs, wraps = {}, {}
    for f, t in src.items():
        for n in FN_DEF.findall(t):
            defs.setdefault(n, []).append(f)
        for n in set(REASSIGN.findall(t)):
            wraps.setdefault(n, []).append(f)

    # Effective override order: files whose install*() the core calls, in call order.
    owner = install_owner(src)
    calls = [c for c in INSTALL_CALL.findall(inline)]
    install_order = []
    for c in calls:
        f = owner.get(c)
        if f and f != core and f not in install_order:
            install_order.append(f)
            # Sub-installers called from inside this module (e.g. installSiegeArt from siege.js)
            for sub in INSTALL_CALL.findall(src[f]):
                g = owner.get(sub)
                if g and g not in (f, core) and g not in install_order:
                    install_order.append(g)

    def chain_key(f):
        return install_order.index(f) if f in install_order else len(install_order) + order.index(f) if f in order else 999

    out = ["## Load order", "",
           "Scripts load in this order, then the inline core in `index.html` runs last. "
           "The core defines the base functions and calls each module's `install*()` "
           "in the sequence below. System owners call named steps directly; remaining assignments are listed for cleanup.", "",
           "| # | File | KB | Functions | Wraps |", "|---|---|---|---|---|"]
    for i, f in enumerate(order + [core], 1):
        t = src[f]
        n_wraps = sum(1 for n, fs in wraps.items() if f in fs and n in defs)
        out.append(f"| {i} | `{f}` | {len(t)//1024} | {len(FN_DEF.findall(t))} | {n_wraps} |")
    modules = [f for f in src if f not in order and f != core]
    out += ["", "Imported ES modules: " + ", ".join(f"`{m}`" for m in modules), "",
            "## Install sequence", "",
            " → ".join(f"`{c}()`" for c in calls), "",
            "## Override chains", "",
            "Functions wrapped by 3+ files, in install order. The **last** file listed "
            "runs first when the function is called; it usually calls the previous one. "
            "To change behavior, edit the layer that owns it, or add the change at the end of the chain.", "",
            "| Function | Base | Wrapped by (install order) |", "|---|---|---|"]
    chains = []
    for n, fs in wraps.items():
        if n not in defs:
            continue
        layers = sorted(set(fs) - {defs[n][0]}, key=chain_key)
        if len(layers) >= 3:
            chains.append((n, defs[n][0], layers))
    for n, base, layers in sorted(chains, key=lambda x: (-len(x[2]), x[0])):
        out.append(f"| `{n}` | `{base}` | {' → '.join(f'`{l}`' for l in layers)} |")
    return "\n".join(out)


def main():
    path = ROOT / "docs" / "load-order.md"
    text = path.read_text()
    a, b = text.index(BEGIN) + len(BEGIN), text.index(END)
    new = text[:a] + "\n" + build() + "\n" + text[b:]
    if "--check" in sys.argv:
        print("docs/load-order.md " + ("current" if new == text else "STALE: run python3 tools/codemap.py"))
        return 0 if new == text else 1
    path.write_text(new)
    print("docs/load-order.md regenerated")


if __name__ == "__main__":
    sys.exit(main())
