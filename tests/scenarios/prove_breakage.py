#!/usr/bin/env python3
"""Prove scenario sensitivity using disposable worktrees, never the working game.

python3 tests/scenarios/prove_breakage.py --ref HEAD --json /tmp/breakage.json
Each game mutation must remain stable, produce no errors, and change a digest.
Two extra subprocess controls must exit 1 for page errors and unstable digests.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import equiv_scenarios as scenarios

MUTATIONS = {
    "saves": ("system-saves.js", "(win?10:0)", "(win?11:0)", "Change the victory Echo reward"),
    "skills": ("design.js", "$('skill-name').textContent=n.name;", "$('skill-name').textContent=n.name+' / MUTATED';", "Corrupt the selected skill label"),
    "bosses": ("system-bosses.js", "const count=Math.min(48,16+Math.floor(roundElapsed()/90)*4);", "const count=0;", "Drop the boss-spawn escort layer"),
    "finale": ("system-combat.js", "amount*=3;if(time>=e.designVulnerableUntil)", "amount*=2;if(time>=e.designVulnerableUntil)", "Reduce Indivisible's vulnerable damage multiplier"),
    "cards": ("drafting.js", "p.blkMythic=true;p.damage*=1.5;", "p.blkMythic=true;p.damage*=1.6;", "Alter the BLK Mythic damage effect"),
    "ovr": ("live-interface.js", "return .01+.99*(1-(1-x)**2);", "return .02+.98*(1-(1-x)**2);", "Alter the OVR world-speed curve"),
    "draw": ("siege-art.js", None, "\ndrawSiegeBosses=function(){};\n", "Remove boss drawing (no pixel comparison)"),
}


def copy_runner(root):
    shutil.copy2(ROOT / "tools/equiv_scenarios.py", root / "tools/equiv_scenarios.py")
    shutil.copytree(ROOT / "tests/scenarios", root / "tests/scenarios", dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns("evidence", "__pycache__"))


def cli_control(root, name):
    output = root / "control.json"
    result = subprocess.run([sys.executable, str(root / "tools/equiv_scenarios.py"), "--scenario", "draw", "--json", str(output)],
                            text=True, capture_output=True, timeout=120)
    report = json.loads(output.read_text())
    value = report["working"]["draw"]
    if name == "pageerror":
        detected = result.returncode == 1 and any("coverage pageerror sentinel" in e for e in value["errors"])
    else:
        detected = result.returncode == 1 and not value["errors"] and value["digest"] != value["repeatDigest"]
    return {"detected": detected, "exitCode": result.returncode, "digest": value["digest"],
            "repeatDigest": value["repeatDigest"], "errors": value["errors"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref", default="HEAD")
    parser.add_argument("--json", type=Path, required=True)
    args = parser.parse_args()
    started = time.monotonic()
    evidence = {"reference": subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", args.ref]).decode().strip(),
                "mutations": {}, "controls": {}}
    with tempfile.TemporaryDirectory(prefix="nmb-breakage-") as tmp:
        root = Path(tmp)
        subprocess.run(["git", "-C", str(ROOT), "worktree", "add", "-q", "--detach", tmp, args.ref], check=True)
        try:
            for name, (file, old, new, description) in MUTATIONS.items():
                baseline = scenarios.stable_run(root, name)
                path = root / file
                original = path.read_text()
                if old is not None and original.count(old) != 1:
                    raise RuntimeError(f"Mutation anchor changed: {file}: {old}")
                path.write_text(original.replace(old, new, 1) if old is not None else original + new)
                try:
                    broken = scenarios.stable_run(root, name)
                finally:
                    path.write_text(original)
                difference = scenarios.first_difference(baseline["phases"], broken["phases"])
                detected = baseline["stable"] and broken["stable"] and difference is not None
                evidence["mutations"][name] = {"description": description, "file": file,
                    "baseline": baseline["digest"], "baselineRepeat": baseline["repeatDigest"],
                    "mutated": broken["digest"], "mutatedRepeat": broken["repeatDigest"],
                    "firstChangedPhase": difference["phase"] if difference else None,
                    "baselineErrors": baseline["errors"], "mutatedErrors": broken["errors"], "detected": detected}
                print(f"{name}: {'DETECTED' if detected else 'FAIL'} {baseline['digest']} -> {broken['digest']}", flush=True)
            copy_runner(root)
            path = root / "siege-art.js"
            original = path.read_text()
            path.write_text(original + "\nsetTimeout(()=>{throw new Error('coverage pageerror sentinel')},0);\n")
            try:
                evidence["controls"]["pageerror"] = cli_control(root, "pageerror")
            finally:
                path.write_text(original)
            fixture = root / "tests/scenarios/draw.js"
            fixture.write_text(fixture.read_text() + "\nphases.at(-1).unstable=crypto.randomUUID();\n")
            evidence["controls"]["instability"] = cli_control(root, "instability")
        finally:
            subprocess.run(["git", "-C", str(ROOT), "worktree", "remove", "--force", tmp], check=True)
    evidence["seconds"] = round(time.monotonic()-started, 3)
    evidence["ok"] = all(r["detected"] for r in [*evidence["mutations"].values(), *evidence["controls"].values()])
    args.json.parent.mkdir(parents=True, exist_ok=True)
    args.json.write_text(json.dumps(evidence, indent=2) + "\n")
    print(f"{'BREAKAGE PASS' if evidence['ok'] else 'BREAKAGE FAIL'} ({evidence['seconds']:.2f}s)")
    return int(not evidence["ok"])


if __name__ == "__main__":
    sys.exit(main())
