#!/usr/bin/env python3
"""Run the checks a change needs, chosen from the files it touches (AGENTS.md "Checks").

Usage:
  python3 tools/check.py                    # diff vs merge-base with origin/main (+ uncommitted files)
  python3 tools/check.py --base HEAD~3      # diff vs another commit
  python3 tools/check.py --refactor         # behaviour must not change: adds equiv (+ scenarios when relevant)
  python3 tools/check.py --perf             # force the benchmark pairs even if no per-frame file changed
  python3 tools/check.py --dry-run          # print the plan only
  python3 tools/check.py --lint             # only the fast repo lints (no browser)
  python3 tools/check.py --no-perf          # CI: skip benchmark pairs (shared runners make timings noise)

Plan rules:
  lint      always: every chromium.launch uses BROWSER_ARGS (tools/browser.py); every tools/*.py is in the
            tools/README.md table and every table row names a real tool; node-field.html is current;
            docs/load-order.md is current; relative markdown links in live docs exist (history, archive and audit docs are skipped: they
            may cite files that no longer exist), and backticked `docs/...`/`tools/...`/`.claude/...` paths
            exist in the instruction files (briefs are skipped: they name files a task will create); no
            changed file under docs/ is over 500 KB (raw evidence goes in the PR, a summary in the repo).
  smoke     any game file changed (root *.js/*.mjs/*.css/*.html, data/, assets/, audio/, music/), or a
            browser test tool (smoke, equiv*, browser, bench*) changed, so a broken checker is caught too.
  pii-test  tools/pii_guard.py changed: its self-test must print PII GUARD TEST PASS.
  pii       a .pii-guard file is at the repo root (opt-in; AGENTS.md "Personal data"): pii_guard.py --all (not in
            GitHub Actions: the workflow's own step scans from the PR base, with the denylist secret).
  equiv     --refactor: tools/equiv.py --ref BASE must print EQUIVALENT.
  scenarios --refactor and saves/bosses/finale/cards/OVR/drawing files changed: equiv_scenarios.py --ref BASE.
  perf      per-frame files changed (weapons, world/combat systems, art drawers, terrain, HUD, CSS, index.html)
            or --perf: bench_pairs.py --ref BASE (bmr-4000, mixed-4000). Under 5% is noise; headless
            numbers compare code, they are not device FPS.

Exit code 0 only if every check that ran passed. Browser checks run one at a time.
"""
import os
import tempfile
import argparse, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
PY = sys.executable

GAME = re.compile(r"^([^/]+\.(js|mjs|css|html)|(data|assets|audio|music)/.+)$")
SCENARIO = re.compile(r"^(system-saves|system-bosses|cataclysm|drafting|progression|card-[a-z]+|editor-copy|"
                      r"[a-z-]*art|hud-ring|live-[a-z-]+|system-world|catalog|nevenite)\.(m?js)$|^data/cards\.json$|^tests/")
TESTTOOLS = re.compile(r"^tools/(smoke|equiv|equiv_scenarios|browser|bench|bench_pairs)\.py$")
PERF = re.compile(r"^(weapon-[a-z]+|system-(world|combat|response)|[a-z-]*art|terrain|hud-ring|live-[a-z-]+|"
                  r"density|fidelity|bench|camera)\.(m?js)$|^[^/]+\.css$|^index\.html$")


def sh(*args, **kw):
    return subprocess.run(args, cwd=ROOT, text=True, capture_output=True, **kw)


def changed(base):
    files = set(sh("git", "diff", "--name-only", base).stdout.split())
    files |= set(sh("git", "ls-files", "--others", "--exclude-standard").stdout.split())
    return sorted(files)


EVIDENCE_LIMIT = 500 * 1024
INSTRUCTIONS = {"CLAUDE.md", "AGENTS.md", "CODEMAP.md", "docs/claude-context.md", "docs/tasks/claude-code-instructions.md",
                "docs/tasks/claude-project-instructions.md"}
HISTORY = re.compile(r"^docs/(audit|tasks/archive|music)/|^docs/(handoff-history|changelog)\.md$")


def dead_links():
    """Relative markdown links and backticked repo paths in live docs that point at nothing."""
    out = []
    for f in sorted(ROOT.rglob("*.md")):
        rel = f.relative_to(ROOT).as_posix()
        if ".git" in f.parts or HISTORY.match(rel) or rel.startswith(("previews/", "node_modules/")):
            continue
        text = f.read_text(encoding="utf-8")
        for target in re.findall(r"\]\(([^)\s#]+)(?:#[^)]*)?\)", text):
            if not re.match(r"[a-z]+:", target) and not (f.parent / target).exists():
                out.append(f"{rel}: broken link {target}")
        if rel not in INSTRUCTIONS and not rel.startswith(".claude/"):
            continue
        for path in set(re.findall(r"`((?:docs|tools|\.claude)/[\w./-]+\.\w+)`", text)):
            if "<" not in path and "*" not in path and not (ROOT / path).exists():
                out.append(f"{rel}: names {path}, which does not exist")
    return out


def lint(files=()):
    problems = []
    for f in sorted(TOOLS.rglob("*.py")):
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if "chromium.launch(" in line and "BROWSER_ARGS" not in line and f.name != "browser.py":
                problems.append(f"{f.relative_to(ROOT)}:{n}: chromium.launch without BROWSER_ARGS (use browser.launch)")
    table = (TOOLS / "README.md").read_text(encoding="utf-8")
    # First cell of each row: "a.py", or "dir/a.py / b.py / c.py" (later names inherit dir/).
    named = []
    for row in table.splitlines():
        if not row.startswith("| ") or row.startswith("| Tool") or row.startswith("|---"):
            continue
        folder = ""
        for name in (n.strip() for n in row.split("|")[1].split(" / ")):
            folder = name.rsplit("/", 1)[0] + "/" if "/" in name else folder
            named.append(name if "/" in name else folder + name)
    real = {str(f.relative_to(TOOLS)) for f in TOOLS.rglob("*") if f.suffix in (".py", ".sh") and "__pycache__" not in f.parts}
    helpers = {"browser.py"}  # imported library, documented in tools/browser.py, not a command
    for t in sorted(real - set(named) - helpers):
        problems.append(f"tools/{t}: not in the tools/README.md table")
    for t in sorted(set(named) - real):
        problems.append(f"tools/README.md table names tools/{t}, which does not exist")
    for t in sorted({t for t in named if named.count(t) > 1}):
        problems.append(f"tools/README.md table lists {t} more than once")
    problems += dead_links()
    for f in files:  # raw evidence bloats every clone; keep a summary in the repo, the raw file in the PR
        path = ROOT / f
        if f.startswith("docs/") and path.is_file() and path.stat().st_size > EVIDENCE_LIMIT:
            problems.append(f"{f}: {path.stat().st_size // 1024} KB > {EVIDENCE_LIMIT // 1024} KB; commit a summary, attach the raw file to the PR")
    if sh(PY, "tools/codemap.py", "--check").returncode:
        problems.append("docs/load-order.md is stale: run python3 tools/codemap.py")
    if (TOOLS / "node_field.py").exists() and sh(PY, "tools/node_field.py", "--check").returncode:
        problems.append("node-field.html is stale: run python3 tools/node_field.py")
    return problems


def run(name, args, ok):
    print(f"\n== {name}: {' '.join(args)}", flush=True)
    p = subprocess.run([PY, *args], cwd=ROOT, text=True, capture_output=True)
    out = p.stdout + p.stderr
    print("\n".join(out.strip().splitlines()[-6:]))
    passed = p.returncode == 0 and (ok is None or ok in out)
    print(f"-> {'PASS' if passed else 'FAIL'}")
    return passed


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--base", help="commit to diff and compare against (default: merge-base with origin/main)")
    ap.add_argument("--refactor", action="store_true", help="behaviour must stay identical: add equiv checks")
    ap.add_argument("--perf", action="store_true", help="always run the benchmark pairs")
    ap.add_argument("--lint", action="store_true", help="only the fast lints")
    ap.add_argument("--no-perf", action="store_true", help="never run benchmark pairs (CI)")
    ap.add_argument("--dry-run", action="store_true", help="print the plan, run nothing")
    a = ap.parse_args()

    base = a.base or sh("git", "merge-base", "HEAD", "origin/main").stdout.strip() or "HEAD"
    files = changed(base)
    game = [f for f in files if GAME.match(f)]
    plan = []
    if not a.lint:
        if "tools/pii_guard.py" in files:
            plan.append(("pii-test", ["tools/pii_guard.py", "--test"], "PII GUARD TEST PASS"))
        if (ROOT / ".pii-guard").is_file() and not os.environ.get("GITHUB_ACTIONS"):  # CI: its own step scans with names
            plan.append(("pii", ["tools/pii_guard.py", "--all"], "PII GUARD PASS"))
        if game or any(TESTTOOLS.match(f) for f in files):
            plan.append(("smoke", ["tools/smoke.py"], "SMOKE PASS"))
        if a.refactor:
            plan.append(("equiv", ["tools/equiv.py", "--ref", base], "EQUIVALENT"))
            if any(SCENARIO.match(f) for f in files):
                plan.append(("scenarios", ["tools/equiv_scenarios.py", "--ref", base, "--jobs", "1"], None))
        if a.perf or (not a.no_perf and any(PERF.match(f) for f in files)):
            plan.append(("perf", ["tools/bench_pairs.py", "--ref", base, "--jobs", "1", "--json", os.path.join(tempfile.gettempdir(), "check-bench.json")], None))  # bench_pairs requires --json

    print(f"base {base[:12]}; {len(files)} changed file(s), {len(game)} game file(s)")
    print("plan: lint" + "".join(f", {n}" for n, _, _ in plan))
    if a.dry_run:
        for n, args, _ in plan:
            print(f"  {n}: python3 {' '.join(args)}")
        return 0

    problems = lint(files)
    print("\n== lint")
    print("\n".join(problems) if problems else "ok")
    results = {"lint": not problems}
    for n, args, ok in plan:
        results[n] = run(n, args, ok)
    print("\nCHECK " + ("PASS" if all(results.values()) else "FAIL") + ": " +
          ", ".join(f"{n} {'ok' if r else 'FAIL'}" for n, r in results.items()))
    return 0 if all(results.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
