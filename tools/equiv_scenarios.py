#!/usr/bin/env python3
"""Deterministic consolidation coverage, using equiv.py's unmodified browser harness.

python3 tools/equiv_scenarios.py [--ref REF] [--scenario NAME] [--json PATH]
Each scenario runs twice in fresh pages. Errors, instability or reference drift fail.
The same injected scenarios run against both trees, even if REF predates this file.
"""
import argparse
import hashlib
import http.server
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time

import equiv as harness
from equiv import INIT, run

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "tests/scenarios"
SCENARIOS = ("saves", "skills", "bosses", "finale", "cards", "ovr", "draw")
# Native new Date() ignores a replaced Date.now(). RecordRun uses the constructor.
FROZEN_DATE = """(() => {
  const NativeDate = Date;
  window.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [NativeDate.now()])); }
  };
})()"""


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, allow_nan=False).encode()).hexdigest()[:16]


def first_difference(before, after):
    for i in range(max(len(before), len(after))):
        a = before[i] if i < len(before) else None
        b = after[i] if i < len(after) else None
        if a != b:
            return {"phase": (b or a)["label"], "before": a, "after": b}
    return None


def run_scenario(root, name):
    """Public entry point for the scratch-copy mutation checks."""
    old_init, old_script = harness.INIT, harness.SCRIPT
    original_server = http.server.ThreadingHTTPServer
    servers = []

    class ScenarioServer(original_server):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            servers.append(self)

        def handle_error(self, request, client_address):
            # Closing a fresh browser cancels unused media downloads. These are
            # peer disconnects, not page errors; keep all other server diagnostics.
            if not isinstance(sys.exception(), (BrokenPipeError, ConnectionResetError)):
                super().handle_error(request, client_address)

    http.server.ThreadingHTTPServer = ScenarioServer
    harness.INIT = INIT + ";\n" + FROZEN_DATE + ";"
    harness.SCRIPT = "() => {\n" + (FIXTURES / "common.js").read_text() + "\n" + (FIXTURES / (name + ".js")).read_text() + "\nreturn phases;\n}"
    try:
        phases, errors = run(Path(root))
        return {"phases": phases, "errors": errors, "digest": digest(phases)}
    except Exception as error:
        return {"phases": [], "errors": [str(error)], "digest": None}
    finally:
        harness.INIT, harness.SCRIPT = old_init, old_script
        http.server.ThreadingHTTPServer = original_server
        for server in servers:
            server.shutdown()
            server.server_close()


def stable_run(root, name):
    first, repeat = run_scenario(root, name), run_scenario(root, name)
    return {"digest": first["digest"], "repeatDigest": repeat["digest"],
            "stable": first == repeat and not first["errors"],
            "errors": first["errors"] + repeat["errors"], "phases": first["phases"],
            "instability": first_difference(first["phases"], repeat["phases"])}


def suite(root, names, label):
    results = {}
    for name in names:
        result = stable_run(root, name)
        results[name] = result
        print(f"{label} {name}: {result['digest']} / {result['repeatDigest']} "
              f"{'STABLE' if result['stable'] else 'FAIL'}", flush=True)
        for phase in result["phases"]:
            print(f"  {phase['label']}: {digest(phase)}", flush=True)
        for error in result["errors"]:
            print(f"  ERROR: {error}", file=sys.stderr)
        if result["instability"]:
            print(f"  UNSTABLE at {result['instability']['phase']}", file=sys.stderr)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref")
    parser.add_argument("--scenario", choices=SCENARIOS)
    parser.add_argument("--json", type=Path)
    args = parser.parse_args()
    names = (args.scenario,) if args.scenario else SCENARIOS
    started = time.monotonic()
    evidence = {"working": suite(ROOT, names, "working")}
    failed = any(not r["stable"] for r in evidence["working"].values())
    if args.ref:
        with tempfile.TemporaryDirectory(prefix="nmb-scenarios-") as tmp:
            subprocess.run(["git", "-C", str(ROOT), "worktree", "add", "-q", "--detach", tmp, args.ref], check=True)
            try:
                evidence["reference"] = suite(Path(tmp), names, args.ref)
            finally:
                subprocess.run(["git", "-C", str(ROOT), "worktree", "remove", "--force", tmp], check=True)
        for name in names:
            a, b = evidence["reference"][name], evidence["working"][name]
            diff = first_difference(a["phases"], b["phases"])
            if not a["stable"] or diff or a["digest"] != b["digest"]:
                failed = True
                print(f"DIFFERENT {name}: first phase {(diff or {}).get('phase', 'error')}", file=sys.stderr)
    evidence["seconds"] = round(time.monotonic() - started, 3)
    evidence["ok"] = not failed
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(evidence, indent=2, allow_nan=False) + "\n")
    print(f"{'FAIL' if failed else 'EQUIVALENT' if args.ref else 'STABLE'} ({evidence['seconds']:.2f}s)")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
