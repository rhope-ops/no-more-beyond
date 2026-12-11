#!/usr/bin/env python3
"""Bundle v2.html and src/**/*.js into a standalone single-file HTML artifact.

Follows Contract E (zero network fetches, zero <script type="module"> tags,
exact parity with v2.html over file://). Default output: /tmp/nmb_playable_m2.html.

Usage:
  python3 tools/build_v2_bundle.py
  python3 tools/build_v2_bundle.py --out /tmp/nmb_playable_m2.html --verify
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = Path(tempfile.gettempdir()) / "nmb_playable_m2.html"

BUNDLE_ORDER: tuple[str, ...] = (
    "src/tokens.js",
    "src/catalog.js",
    "src/sim/rng.js",
    "src/sim/system/state.js",
    "src/sim/state.js",
    "src/sim/grid.js",
    "src/sim/events.js",
    "src/sim/economy.js",
    "src/sim/probe_kernel.js",
    "src/sim/probes.js",
    "src/sim/swarm.js",
    "src/sim/combat.js",
    "src/sim/convergence.js",
    "src/sim/system/orbits.js",
    "src/sim/system/heartbeat.js",
    "src/sim/system/relay.js",
    "src/sim/system/patrol.js",
    "src/sim/system/o2s.js",
    "src/sim/system/dyson.js",
    "src/sim/save.js",
    "src/sim/index.js",
    "src/audio.js",
    "src/space_renderer.js",
    "src/renderer.js",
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


def strip_module_syntax(source: str) -> str:
    """Remove ES module import/export syntax matching Contract E."""
    out = IMPORT_RE.sub("", source)
    out = REEXPORT_RE.sub("", out)
    return EXPORT_RE.sub("", out)


def assemble_payload(repo_root: Path) -> str:
    """Concatenate all modules in topological order and append bootNMB()."""
    parts: list[str] = []
    for rel in BUNDLE_ORDER:
        mod_path = repo_root / rel
        raw = mod_path.read_text(encoding="utf-8")
        stripped = strip_module_syntax(raw)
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
    """Run m1_e2e_suite.mjs Contract E check against the generated bundle."""
    cmd = ["node", str(repo_root / "tests" / "m1_e2e_suite.mjs"), f"--bundle={out_path}"]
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
        help="Run tests/m1_e2e_suite.mjs --bundle=<out> after building",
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
