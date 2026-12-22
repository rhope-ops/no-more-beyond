#!/usr/bin/env python3
"""Bundle v2.html and src/**/*.js into a standalone single-file HTML artifact.

Follows Contract E (zero network fetches, zero <script type="module"> tags,
exact parity with v2.html over file://). Default output: /tmp/nmb_playable_m25.html
(the default bundle path of tests/m25_visual_e2e.py). The bundle is a build output: it
is not committed.

BUNDLE_ORDER must equal the ES module evaluation order of src/main.js; the build fails
when a module is missing, extra or out of order. `import * as NS from './x.js'` becomes a
frozen `const NS = {...}` of the exports of x.js, because the concatenated script has one
shared top-level scope.

Usage:
  python3 tools/build_v2_bundle.py
  python3 tools/build_v2_bundle.py --out /tmp/nmb_playable_m25.html --verify
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = Path(tempfile.gettempdir()) / "nmb_playable_m25.html"
ENTRY = "src/main.js"

# ES module evaluation order of src/main.js (depth-first, dependencies first, in import order).
# check_bundle_order() fails the build when this list drifts from the real import graph.
BUNDLE_ORDER: tuple[str, ...] = (
    "src/tokens.js",
    "src/catalog.js",
    "src/sim/rng.js",
    "src/sim/system/state.js",
    "src/sim/m25.js",
    "src/sim/swarm64k.js",
    "src/sim/m25_presence.js",
    "src/sim/m4_genome.js",
    "src/sim/m25_coop_avatar.js",
    "src/sim/m25_engines.js",
    "src/sim/m25_chains.js",
    "src/sim/m4_solar.js",
    "src/sim/m4_trials.js",
    "src/sim/m4_intel.js",
    "src/sim/m4.js",
    "src/sim/state.js",
    "src/sim/grid.js",
    "src/sim/events.js",
    "src/sim/economy.js",
    "src/sim/probe_kernel.js",
    "src/sim/probes.js",
    "src/sim/swarm.js",
    "src/sim/combat.js",
    "src/sim/convergence.js",
    "src/sim/save.js",
    "src/sim/system/orbits.js",
    "src/sim/system/heartbeat.js",
    "src/sim/system/relay.js",
    "src/sim/system/patrol.js",
    "src/sim/system/o2s.js",
    "src/sim/system/dyson.js",
    "src/sim/m25_player.js",
    "src/sim/m25_world.js",
    "src/sim/index.js",
    "src/sim.js",
    "src/space_renderer.js",
    "src/hw_probe.js",
    "src/ux/chase_cam.js",
    "src/ux/hud_state.js",
    "src/ux/timelapse.js",
    "src/ux/surface_juice.js",
    "src/ux/render_scale.js",
    "src/ux/profiler.js",
    "src/renderer.js",
    "src/audio.js",
    "src/ux/chronicle.js",
    "src/ux/codex.js",
    "src/ux/replay.js",
    "src/ux/hw_tier_pref.js",
    "src/ux/acoustics.js",
    "src/ux/intro_telemetry.js",
    "src/m25_hud.js",
    "src/ux/debug_readout.js",
    "src/live_loop.js",
    "src/space_hud.js",
    "src/ux/sandbox_drawer.js",
    "src/main.js",
)

IMPORT_RE = re.compile(r"^import\s+[\s\S]*?from\s+['\"][^'\"]+['\"];?\s*$", re.MULTILINE)
REEXPORT_RE = re.compile(
    r"^export\s+(?:\*|\{[\s\S]*?\})\s+from\s+['\"][^'\"]+['\"];?\s*$", re.MULTILINE
)
EXPORT_RE = re.compile(r"^export\s+", re.MULTILINE)
RESIDUAL_IMPORT_RE = re.compile(r"^import\s+", re.MULTILINE)
RESIDUAL_EXPORT_RE = re.compile(r"^export\s+", re.MULTILINE)
MODULE_SCRIPT_RE = re.compile(
    r"<script\s+type=[\"']module[\"'][^>]*>[\s\S]*?</script>", re.IGNORECASE
)
EXT_ASSET_RE = re.compile(
    r"<(?:script|link|img|audio|video)\b[^>]*(?:src|href)=[\"']https?:"
    r"|@import\s+url\([\"']?https?:"
    r"|\.(?:png|jpe?g|webp|mp3|wav|ogg|glb|gltf)\b",
    re.IGNORECASE,
)


NAMESPACE_IMPORT_RE = re.compile(
    r"^import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+['\"]([^'\"]+)['\"];?\s*$", re.MULTILINE
)
FROM_RE = re.compile(
    r"^(?:import|export)\s[^;]*?from\s+['\"]([^'\"]+)['\"]", re.MULTILINE
)
EXPORT_DECL_RE = re.compile(
    r"^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)", re.MULTILINE
)
EXPORT_LIST_RE = re.compile(r"^export\s+\{([^}]*)\}\s*;?\s*$", re.MULTILINE)


def resolve_import(importer: str, spec: str) -> str:
    """Resolve a relative import specifier to a repo-relative POSIX path."""
    if not spec.startswith("."):
        raise ValueError(f"Bare import '{spec}' in {importer}: only relative imports bundle")
    base = Path(importer).parent
    return Path(os.path.normpath(base / spec)).as_posix()


def module_imports(repo_root: Path, rel: str) -> list[str]:
    """Return the modules that rel imports or re-exports, in source order."""
    src = (repo_root / rel).read_text(encoding="utf-8")
    return [resolve_import(rel, m.group(1)) for m in FROM_RE.finditer(src)]


def evaluation_order(repo_root: Path, entry: str = ENTRY) -> list[str]:
    """Return the ES module evaluation order from entry; raise on an import cycle."""
    state: dict[str, int] = {}
    order: list[str] = []

    def visit(rel: str, trail: list[str]) -> None:
        if state.get(rel) == 2:
            return
        if state.get(rel) == 1:
            raise ValueError("Import cycle: " + " -> ".join(trail + [rel]))
        state[rel] = 1
        for dep in module_imports(repo_root, rel):
            visit(dep, trail + [rel])
        state[rel] = 2
        order.append(rel)

    visit(entry, [])
    return order


def check_bundle_order(repo_root: Path) -> None:
    """Fail when BUNDLE_ORDER differs from the real evaluation order of src/main.js."""
    real = evaluation_order(repo_root)
    if list(BUNDLE_ORDER) != real:
        missing = [m for m in real if m not in BUNDLE_ORDER]
        extra = [m for m in BUNDLE_ORDER if m not in real]
        raise ValueError(
            "BUNDLE_ORDER drifted from the import graph of src/main.js: "
            f"missing={missing} extra={extra} expected_order={real}"
        )


def module_exports(source: str) -> list[str]:
    """Return the local names a module exports (declarations and export lists)."""
    names = EXPORT_DECL_RE.findall(source)
    for m in EXPORT_LIST_RE.finditer(source):
        for item in m.group(1).split(","):
            item = item.strip()
            if not item:
                continue
            if " as " in item:
                raise ValueError(f"Aliased export '{item}' is not supported by the bundle")
            names.append(item)
    return names


def inline_namespace_imports(repo_root: Path, rel: str, source: str) -> str:
    """Replace `import * as NS from './x.js'` with a frozen object of the exports of x.js."""

    def repl(m: re.Match[str]) -> str:
        target = resolve_import(rel, m.group(2))
        names = module_exports((repo_root / target).read_text(encoding="utf-8"))
        if not names:
            raise ValueError(f"Namespace import of {target} in {rel} has no exports")
        return f"const {m.group(1)} = Object.freeze({{ {', '.join(names)} }});"

    return NAMESPACE_IMPORT_RE.sub(repl, source)


def strip_module_syntax(source: str) -> str:
    """Remove ES module import/export syntax matching Contract E."""
    out = IMPORT_RE.sub("", source)
    out = REEXPORT_RE.sub("", out)
    return EXPORT_RE.sub("", out)


def assemble_payload(repo_root: Path) -> str:
    """Concatenate all modules in evaluation order and append bootNMB()."""
    check_bundle_order(repo_root)
    parts: list[str] = []
    for rel in BUNDLE_ORDER:
        mod_path = repo_root / rel
        raw = mod_path.read_text(encoding="utf-8")
        stripped = strip_module_syntax(inline_namespace_imports(repo_root, rel, raw))
        if RESIDUAL_IMPORT_RE.search(stripped):
            raise ValueError(f"Residual column-0 import in {rel}")
        if RESIDUAL_EXPORT_RE.search(stripped):
            raise ValueError(f"Residual column-0 export in {rel}")
        parts.append(f"// === {rel} ===\n{stripped}")
    payload = "\n".join(parts) + "\nbootNMB();\n"
    if "</script" in payload.lower():
        raise ValueError("Payload contains closing </script sequence")
    return payload


def build_bundle(repo_root: Path, out_path: Path) -> int:
    """Build standalone HTML bundle and return its size in bytes."""
    html = (repo_root / "v2.html").read_text(encoding="utf-8")
    matches = MODULE_SCRIPT_RE.findall(html)
    if len(matches) != 1:
        raise ValueError(f"Expected 1 module script tag in v2.html, found {len(matches)}")
    payload = assemble_payload(repo_root)
    bundled = MODULE_SCRIPT_RE.sub(lambda _: f"<script>\n{payload}</script>", html, count=1)
    if len(bundled) <= 100_000:
        raise ValueError(f"Bundle unexpectedly small: {len(bundled)} bytes")
    if MODULE_SCRIPT_RE.search(bundled):
        raise ValueError("Built bundle still contains <script type='module'>")
    if EXT_ASSET_RE.search(bundled):
        raise ValueError("Built bundle references external network or binary asset")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(bundled, encoding="utf-8")
    return out_path.stat().st_size


def verify_bundle(repo_root: Path, out_path: Path) -> None:
    """Run the M1 and M2.5 Contract E bundle checks against the generated bundle."""
    for cmd in (
        ["node", str(repo_root / "tests" / "m1_e2e_suite.mjs"), f"--bundle={out_path}"],
        ["node", str(repo_root / "tests" / "m25_e2e_suite.mjs"), f"--bundle={out_path}"],
    ):
        proc = subprocess.run(cmd, cwd=repo_root, check=False)
        if proc.returncode != 0:
            raise SystemExit(proc.returncode)


def parse_args(argv: list[str]) -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(description="Build standalone v2.html bundle.")
    parser.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT,
        help=f"Output HTML path (default: {DEFAULT_OUT})",
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Run tests/m1_e2e_suite.mjs and tests/m25_e2e_suite.mjs with --bundle=<out> after building",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """CLI entry point."""
    args = parse_args(sys.argv[1:] if argv is None else argv)
    size = build_bundle(REPO_ROOT, args.out)
    print(f"Built {args.out} ({size:,} bytes, {len(BUNDLE_ORDER)} modules)")
    if args.verify:
        verify_bundle(REPO_ROOT, args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
