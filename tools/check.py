#!/usr/bin/env python3
"""Run the checks a change needs, chosen from the files it touches (AGENTS.md "Checks").

Usage:
  python3 tools/check.py                    # diff vs merge-base with origin/main (+ uncommitted files)
  python3 tools/check.py --base HEAD~3      # diff vs another commit
  python3 tools/check.py --refactor         # behaviour must not change: adds equiv (+ scenarios when relevant)
  python3 tools/check.py --perf             # force the benchmark pairs even if no per-frame file changed
  python3 tools/check.py --dry-run          # print the plan only
  python3 tools/check.py --lint             # only the fast repo lints (no browser)
  python3 tools/check.py --no-perf          # workers: skip benchmark pairs (the orchestrator runs perf)
  python3 tools/check.py --test             # self-test of the plan rules and the git error handling (no browser)

Plan rules:
  lint      always: every chromium.launch uses BROWSER_ARGS (tools/browser.py); every tools/*.py is in the
            tools/README.md table and every table row names a real tool; node-field.html is current;
            docs/load-order.md is current; relative markdown links in live docs exist (history, archive and audit docs are skipped: they
            may cite files that no longer exist), and backticked `docs/...`/`tools/...`/`.claude/...` paths
            exist in the instruction files (briefs are skipped: they name files a task will create); a file
            .check.lock lists counts as present (in package mode the kit scripts exist only after
            scripts/check.sh --kit-install); no changed file under docs/ is over 500 KB (raw evidence goes in
            the PR, a summary in the repo).
  smoke     any game file changed (root *.js/*.mjs/*.css/*.html, data/, assets/, audio/, music/), or a
            browser test tool (smoke, equiv*, browser, bench*) changed, so a broken checker is caught too.
  equiv     --refactor: tools/equiv.py --ref BASE must print EQUIVALENT.
  acceptance any game file or tests/acceptance/ changed: each tests/acceptance/*.js scenario (one per feature,
            written from the request before the feature code) through tests/hardening/run.py --dir tests/acceptance
            (same server and BROWSER_ARGS). An empty folder plans nothing. Lock: a change that edits tests/acceptance/
            and a game file together fails, unless env NMB_ACCEPTANCE_CHANGE=1 (CI sets it from the PR label
            "acceptance-change"). Lint: a status row marked done with `[done]`, `[x]` or `status: done` (in a list item
            or table row of docs/status/*.md) must hold `test: tests/acceptance/<id>.js`, and that file must exist.
            Old rows in the prose form ("done", "Done:") are not checked (no retrofit).
  hardening a root *.js/*.mjs file or tests/hardening/ changed: each tests/hardening/*.js scenario through
            tests/hardening/run.py (working tree only; projectile_fixture.js is a shared fixture, not a scenario).
  scenarios saves/bosses/finale/cards/OVR/drawing files changed: equiv_scenarios.py (working tree: no errors and
            stable); with --refactor: equiv_scenarios.py --ref BASE (and no drift from BASE).
  perf      per-frame files changed (weapons, world/combat systems, art drawers, terrain, HUD, CSS, index.html)
            or --perf: bench_pairs.py --ref BASE (bmr-4000, mixed-4000). Under 5% is noise; headless
            numbers compare code, they are not device FPS.

Exit code 0 only if every check that ran passed. Browser checks run one at a time. A git error (for example a
--base or origin/main that does not exist) stops the run with exit 1: an empty diff must never pass as "no change".
"""
import os
import json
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
HARDENING = re.compile(r"^[^/]+\.m?js$|^tests/hardening/")
HARDENING_FIXTURES = {"projectile_fixture.js"}
ACCEPT_DIR = "tests/acceptance/"
DONE_ROW = re.compile(r"^\s*(?:[-*]|\|).*(?:\[(?:done|x)\]|status:\s*done\b)", re.I)
ACCEPT_TEST = re.compile(r"\btest:\s*`?(tests/acceptance/[\w.-]+\.js)`?")
PERF = re.compile(r"^(weapon-[a-z]+|system-(world|combat|response)|[a-z-]*art|terrain|hud-ring|live-[a-z-]+|"
                  r"density|fidelity|bench|camera)\.(m?js)$|^[^/]+\.css$|^index\.html$")


def sh(*args, **kw):
    return subprocess.run(args, cwd=ROOT, text=True, capture_output=True, **kw)


def git(*args):
    """Output of a git command; a failed command stops the run (exit 1) instead of reading as an empty result."""
    p = sh("git", *args)
    if p.returncode:
        sys.exit(f"CHECK FAIL: git {' '.join(args)} failed: {p.stderr.strip() or f'exit {p.returncode}'}")
    return p.stdout


def changed(base):
    files = set(git("diff", "--name-only", base).splitlines())
    files |= set(git("ls-files", "--others", "--exclude-standard").splitlines())
    return sorted(f for f in files if f)


EVIDENCE_LIMIT = 500 * 1024
INSTRUCTIONS = {"CLAUDE.md", "AGENTS.md", "CODEMAP.md", "docs/claude-context.md", "docs/tasks/claude-code-instructions.md",
                "docs/tasks/claude-project-instructions.md"}
HISTORY = re.compile(r"^docs/(audit|tasks/archive|music)/|^docs/(handoff-history|changelog)\.md$")


def lock_files():
    """Files .check.lock lists. In package mode git does not track them; they exist after scripts/check.sh --kit-install."""
    try:
        return set(json.loads((ROOT / ".check.lock").read_text(encoding="utf-8")).get("files", {}))
    except (OSError, ValueError, AttributeError):
        return set()


def present(path, locked):
    """True when path exists, or is a repo file that .check.lock lists."""
    if path.exists():
        return True
    try:
        return Path(os.path.normpath(path)).relative_to(ROOT).as_posix() in locked
    except ValueError:  # outside the repo
        return False


def dead_links():
    """Relative markdown links and backticked repo paths in live docs that point at nothing."""
    out = []
    locked = lock_files()
    for f in sorted(ROOT.rglob("*.md")):
        rel = f.relative_to(ROOT).as_posix()
        if ".git" in f.parts or HISTORY.match(rel) or rel.startswith(("previews/", "node_modules/")):
            continue
        text = f.read_text(encoding="utf-8")
        for target in re.findall(r"\]\(([^)\s#]+)(?:#[^)]*)?\)", text):
            if not re.match(r"[a-z]+:", target) and not present(f.parent / target, locked):
                out.append(f"{rel}: broken link {target}")
        if rel not in INSTRUCTIONS and not rel.startswith(".claude/"):
            continue
        for path in set(re.findall(r"`((?:docs|tools|\.claude)/[\w./-]+\.\w+)`", text)):
            # <name>, * and YYYY-MM-DD (the kit's file-name pattern for dated reviews) mark a pattern, not a path.
            if "<" not in path and "*" not in path and "YYYY" not in path and not present(ROOT / path, locked):
                out.append(f"{rel}: names {path}, which does not exist")
    return out


def acceptance_lock(files):
    """Problem text when one change edits tests/acceptance/ and a game file (unless NMB_ACCEPTANCE_CHANGE=1)."""
    if os.environ.get("NMB_ACCEPTANCE_CHANGE") == "1":
        return []
    tests = [f for f in files if f.startswith(ACCEPT_DIR)]
    game = [f for f in files if GAME.match(f)]
    if tests and game:
        return [f"acceptance lock: this change edits {tests[0]} and the game file {game[0]}; split it, or the Maintainer "
                f"adds the PR label acceptance-change (CI sets NMB_ACCEPTANCE_CHANGE=1)"]
    return []


def done_rows(rows, root=ROOT):
    """Problems for status rows marked done that do not name an existing acceptance test. rows: (label, text) pairs."""
    out = []
    for label, text in rows:
        if not DONE_ROW.match(text):
            continue
        m = ACCEPT_TEST.search(text)
        if not m:
            out.append(f"{label}: row marked done names no test (add `test: tests/acceptance/<id>.js`)")
        elif not (root / m.group(1)).is_file():
            out.append(f"{label}: row marked done names {m.group(1)}, which does not exist")
    return out


def status_rows():
    return [(f"{f.relative_to(ROOT)}:{n}", line) for f in sorted((ROOT / "docs/status").glob("*.md"))
            for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1)]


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
    problems += done_rows(status_rows())
    problems += acceptance_lock(files)
    for f in files:  # raw evidence bloats every clone; keep a summary in the repo, the raw file in the PR
        path = ROOT / f
        if f.startswith("docs/") and path.is_file() and path.stat().st_size > EVIDENCE_LIMIT:
            problems.append(f"{f}: {path.stat().st_size // 1024} KB > {EVIDENCE_LIMIT // 1024} KB; commit a summary, attach the raw file to the PR")
    if sh(PY, "tools/codemap.py", "--check").returncode:
        problems.append("docs/load-order.md is stale: run python3 tools/codemap.py")
    if (TOOLS / "node_field.py").exists() and sh(PY, "tools/node_field.py", "--check").returncode:
        problems.append("node-field.html is stale: run python3 tools/node_field.py")
    return problems


def run(name, cmds, ok):
    """Run each command of one plan step; the step passes when every command passes."""
    passed = True
    for args in cmds:
        print(f"\n== {name}: {' '.join(args)}", flush=True)
        p = subprocess.run([PY, *args], cwd=ROOT, text=True, capture_output=True)
        out = p.stdout + p.stderr
        print("\n".join(out.strip().splitlines()[-6:]))
        good = p.returncode == 0 and (ok is None or ok in out)
        print(f"-> {'PASS' if good else 'FAIL'}")
        passed &= good
    return passed


def make_plan(files, base, refactor=False, perf=False, lint_only=False, no_perf=False):
    """The checks after lint: (name, [args, ...], text the output must hold or None)."""
    plan = []
    if lint_only:
        return plan
    game = [f for f in files if GAME.match(f)]
    if game or any(TESTTOOLS.match(f) for f in files):
        plan.append(("smoke", [["tools/smoke.py"]], "SMOKE PASS"))
    if any(HARDENING.match(f) for f in files):
        out = os.path.join(tempfile.gettempdir(), "check-hardening.json")
        names = sorted(p.name for p in (ROOT / "tests/hardening").glob("*.js") if p.name not in HARDENING_FIXTURES)
        plan.append(("hardening", [["tests/hardening/run.py", "--scenario", n, "--json", out] for n in names],
                     "HARDENING PASS"))
    names = sorted(p.name for p in (ROOT / "tests/acceptance").glob("*.js"))
    if names and (game or any(f.startswith(ACCEPT_DIR) for f in files)):
        out = os.path.join(tempfile.gettempdir(), "check-acceptance.json")
        plan.append(("acceptance", [["tests/hardening/run.py", "--dir", "tests/acceptance", "--scenario", n, "--json", out]
                                    for n in names], "HARDENING PASS"))
    if refactor:
        plan.append(("equiv", [["tools/equiv.py", "--ref", base]], "EQUIVALENT"))
    if any(SCENARIO.match(f) for f in files):
        ref = ["--ref", base] if refactor else []
        plan.append(("scenarios", [["tools/equiv_scenarios.py", *ref, "--jobs", "1"]], None))
    if perf or (not no_perf and any(PERF.match(f) for f in files)):
        plan.append(("perf", [["tools/bench_pairs.py", "--ref", base, "--jobs", "1", "--json",
                               os.path.join(tempfile.gettempdir(), "check-bench.json")]], None))  # bench_pairs requires --json
    return plan


def selftest():
    """Plan rules and git error handling, without a browser. Prints CHECK SELF-TEST PASS/FAIL."""
    fails = []

    def case(name, cond):
        print(("ok    " if cond else "FAIL  ") + name)
        if not cond:
            fails.append(name)

    names = lambda files, **kw: [n for n, _, _ in make_plan(files, "BASE", **kw)]
    bad = subprocess.run([PY, __file__, "--dry-run", "--base", "no-such-ref-for-check-selftest"], cwd=ROOT,
                         text=True, capture_output=True)
    case("a base ref that does not exist fails (exit 1), no empty plan",
         bad.returncode == 1 and "CHECK FAIL: git" in bad.stderr and "plan:" not in bad.stdout)
    case("a game file change plans smoke and hardening", names(["performance.js"])[:2] == ["smoke", "hardening"])
    case("a CSS change plans smoke, not hardening", "hardening" not in names(["menus.css"]) and "smoke" in names(["menus.css"]))
    case("a tests/ change plans scenarios on the working tree",
         make_plan(["tests/scenarios/saves.js"], "BASE")[-1][:2] == ("scenarios", [["tools/equiv_scenarios.py", "--jobs", "1"]]))
    case("a save file change plans scenarios without --refactor", "scenarios" in names(["system-saves.js"]))
    case("--refactor compares the scenarios with BASE",
         ["--ref", "BASE"] == make_plan(["system-saves.js"], "BASE", refactor=True)[-1][1][0][1:3])
    case("a docs-only change plans lint only", names(["README.md", "docs/LOG.md"]) == [])
    case("--lint plans lint only", names(["system-world.js"], lint_only=True) == [])
    case("the hardening step skips the fixture",
         all(c[2] not in HARDENING_FIXTURES for c in dict((n, c) for n, c, _ in make_plan(["ring.js"], "B"))["hardening"]))
    case("a lock-listed file counts as present", present(ROOT / "scripts/check.sh", {"scripts/check.sh"})
         and present(ROOT / "scripts/no-such-kit-file.py", {"scripts/no-such-kit-file.py"})
         and not present(ROOT / "scripts/no-such-kit-file.py", set()))
    fake = [("fake-status.md:1", "- [done] Invented feature. test: tests/acceptance/no-such-feature.js"),
            ("fake-status.md:2", "- status: done Invented feature with no test"),
            ("fake-status.md:3", "- Invented feature, done (old prose form)"),
            ("fake-status.md:4", "- [done] Real test. test: tests/acceptance/x.js")]
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "tests/acceptance").mkdir(parents=True)
        (Path(tmp) / "tests/acceptance/x.js").write_text("return 1;")
        rep = done_rows(fake, Path(tmp))
    case("planted fake: a done row with a missing test is reported", any(r.startswith("fake-status.md:1") and "does not exist" in r for r in rep))
    case("planted fake: a done row with no test is reported", any(r.startswith("fake-status.md:2") for r in rep))
    case("an old prose row and a done row with an existing test pass", len(rep) == 2)
    case("the status files hold no done row without a test", done_rows(status_rows()) == [])
    case("lock: a test and a game file in one change fail", len(acceptance_lock(["tests/acceptance/a.js", "performance.js"])) == 1)
    case("lock: a test alone, or a game file alone, passes",
         acceptance_lock(["tests/acceptance/a.js"]) == [] and acceptance_lock(["performance.js"]) == [])
    os.environ["NMB_ACCEPTANCE_CHANGE"] = "1"
    case("lock: NMB_ACCEPTANCE_CHANGE=1 allows both", acceptance_lock(["tests/acceptance/a.js", "performance.js"]) == [])
    del os.environ["NMB_ACCEPTANCE_CHANGE"]
    print("CHECK SELF-TEST " + ("FAIL: " + "; ".join(fails) if fails else "PASS"))
    return 1 if fails else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--base", help="commit to diff and compare against (default: merge-base with origin/main)")
    ap.add_argument("--refactor", action="store_true", help="behaviour must stay identical: add equiv checks")
    ap.add_argument("--perf", action="store_true", help="always run the benchmark pairs")
    ap.add_argument("--lint", action="store_true", help="only the fast lints")
    ap.add_argument("--no-perf", action="store_true", help="never run benchmark pairs (workers)")
    ap.add_argument("--dry-run", action="store_true", help="print the plan, run nothing")
    ap.add_argument("--test", action="store_true", help="self-test of the plan rules (no browser)")
    a = ap.parse_args()
    if a.test:
        return selftest()

    # No fallback to HEAD: a missing base would make an empty diff and a plan of lint only (a false PASS).
    base = a.base or git("merge-base", "HEAD", "origin/main").strip()
    files = changed(base)
    game = [f for f in files if GAME.match(f)]
    plan = make_plan(files, base, a.refactor, a.perf, a.lint, a.no_perf)

    print(f"base {base[:12]}; {len(files)} changed file(s), {len(game)} game file(s)")
    print("plan: lint" + "".join(f", {n}" for n, _, _ in plan))
    if a.dry_run:
        for n, cmds, _ in plan:
            for args in cmds:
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
