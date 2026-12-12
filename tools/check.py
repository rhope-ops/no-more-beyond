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
  acceptance any game file, tests/acceptance/ or docs/status/ changed: each tests/acceptance/*.js scenario (one per feature,
            written from the request before the feature code) through tests/hardening/run.py --dir tests/acceptance
            (same server and BROWSER_ARGS). An empty folder plans nothing. Lock: a change that edits tests/acceptance/
            and a game file together fails, unless env NMB_ACCEPTANCE_CHANGE=1 (the Maintainer sets it; CI wiring
            from the PR label "acceptance-change" is pending). The lock and the acceptance step count v2.html, src/,
            tests/scenarios/common.js and tests/hardening/{projectile_fixture.js,run.py} as game files too; only
            tests/acceptance/*.js is locked (not its README). A test may start with `// page: v2.html` (default
            index.html). A done line may say `test: none (<reason>)` for non-feature work. Lint: a line ADDED to docs/status/*.md (git diff vs base; old lines are never
            checked) that holds done, merged, deployed, live, shipped, complete(d), finished, released, landed (whole
            word, any case; not when it touches - . / _), or a check mark or [x], must hold
            `test: tests/acceptance/<id>.js`, and that file must exist. Every tests/acceptance/*.js must hold a real
            check( call or pass: true (comments and strings do not count).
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
# A done word counts as a whole word; it does not count when it touches - . / _ (file names such as live-fx.js).
DONE_ROW = re.compile(r"(?<![\w./-])(?:done|merged|deployed|live|shipped|complete|completed|finished|released|landed)"
                      r"(?![\w/-]|\.\w)|[\u2705\u2713\u2714\u2611]|\[x\]", re.I)
ACCEPT_TEST = re.compile(r"\btest:\s*`?(tests/acceptance/[\w.-]+\.js)`?")
# What the lock and the acceptance step treat as the game: the GAME set, the live game (v2.html, src/) and the shared test support.
ACCEPT_GAME = re.compile(r"^(v2\.html|src/.+|tests/scenarios/common\.js|tests/hardening/(projectile_fixture\.js|run\.py)|tools/equiv_scenarios\.py)$")
ACCEPT_TEST_FILE = re.compile(r"^tests/acceptance/.+\.js$")
ACCEPT_NONE = re.compile(r"\btest:\s*none\s*\(\s*[^)\s][^)]*\)", re.I)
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
    files = set(git("diff", "--name-only", "--no-renames", base).splitlines())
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
    tests = [f for f in files if ACCEPT_TEST_FILE.match(f)]
    game = [f for f in files if GAME.match(f) or ACCEPT_GAME.match(f)]
    if tests and game:
        return [f"acceptance lock: this change edits {tests[0]} and the game file {game[0]}; split it, or the Maintainer "
                f"sets NMB_ACCEPTANCE_CHANGE=1 (CI wiring from the PR label acceptance-change is pending)"]
    return []


def done_rows(rows, root=ROOT):
    """Problems for status rows marked done that do not name an existing acceptance test. rows: (label, text) pairs."""
    out = []
    for label, text in rows:
        if not DONE_ROW.search(text):
            continue
        if ACCEPT_NONE.search(text):  # explicit, visible exemption for work that is not a feature
            continue
        m = ACCEPT_TEST.search(text)
        if not m:
            out.append(f"{label}: row marked done names no test (add `test: tests/acceptance/<id>.js`, or `test: none (<reason>)` for non-feature work)")
        elif not (root / m.group(1)).is_file():
            out.append(f"{label}: row marked done names {m.group(1)}, which does not exist")
    return out


def added_lines(diff):
    """(path, text) of each line a unified diff adds. A header counts only before the first @@ of a file;
    inside a hunk every + line is content (an added line "++ x" shows as "+++ x")."""
    rows, cur, hunk = [], "", False
    for line in diff.splitlines():
        if line.startswith("diff --git"):
            hunk = False
        elif not hunk and line.startswith("+++ "):
            cur = line[4:].removeprefix("b/")
        elif line.startswith("@@"):
            hunk = True
        elif hunk and line.startswith("+"):
            rows.append((cur, line[1:]))
    return rows


def status_rows(base):
    """Lines ADDED to docs/status/*.md since base (old lines are never checked: no retrofit)."""
    mb = git("merge-base", base, "HEAD").strip()
    rows = added_lines(git("diff", "--no-color", "--no-ext-diff", "--text", "-M", "-U0", mb, "--", ":(glob)docs/status/*.md"))
    for f in git("ls-files", "--others", "--exclude-standard", "--", "docs/status").splitlines():
        if f.endswith(".md"):
            rows += [(f, t) for t in (ROOT / f).read_text(encoding="utf-8", errors="replace").splitlines()]
    return rows


JS_NOISE = re.compile(r"//[^\n]*|/\*.*?\*/|'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\"|`(?:\\.|[^`\\])*`", re.S)


def weak_tests(root=ROOT):
    """Acceptance test files that assert nothing: after comments and strings are removed, no check( call and no pass: true."""
    out = []
    for f in sorted((root / "tests/acceptance").glob("*.js")):
        code = JS_NOISE.sub("", f.read_text(encoding="utf-8", errors="replace"))
        if not re.search(r"\bcheck\s*\(|\bpass\s*:\s*true\b", code):
            out.append(f"tests/acceptance/{f.name}: empty or asserts nothing (needs a check( call or pass: true)")
    return out


def lint(files=(), base="HEAD"):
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
    problems += done_rows(status_rows(base)) + weak_tests()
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


def make_plan(files, base, refactor=False, perf=False, lint_only=False, no_perf=False, accept_dir=ROOT / "tests/acceptance"):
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
    names = sorted(p.name for p in accept_dir.glob("*.js"))
    if names and any(GAME.match(f) or ACCEPT_GAME.match(f) or f.startswith((ACCEPT_DIR, "docs/status/")) for f in files):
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
    global ROOT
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
    fake = [("fake-status.md", "- [done] Invented feature. test: tests/acceptance/no-such-feature.js"),
            ("fake-status.md", "- status: done Invented feature with no test"),
            ("fake-status.md", "- [done] Real test. test: tests/acceptance/x.js"),
            ("fake-status.md", "- Weapon X: MERGED and live"),
            ("fake-status.md", "- Weapon Y: MERGED and live. test: tests/acceptance/x.js"),
            ("fake-status.md", "- Weapon Z: design notes only")]
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "tests/acceptance").mkdir(parents=True)
        (Path(tmp) / "tests/acceptance/x.js").write_text("check(true, 'x');")
        rep = done_rows(fake, Path(tmp))
        (Path(tmp) / "tests/acceptance/empty.js").write_text(" \n")
        (Path(tmp) / "tests/acceptance/mute.js").write_text("return 1;")
        weak = weak_tests(Path(tmp))
    case("planted fake: a done row with a missing test is reported", any("no-such-feature" in r for r in rep))
    case("planted fake: a done row with no test is reported", any("no test" in r for r in rep))
    case("an added prose row MERGED and live with no test is reported", sum("names no test" in r for r in rep) == 2)
    case("the same row with an existing test, and a row with no done word, pass", len(rep) == 3)
    case("an empty acceptance test and one with no check( are reported", len(weak) == 2)
    if sh("git", "rev-parse", "--verify", "-q", "origin/main").returncode:
        print("skip  the added status lines of this change name their tests (origin/main is missing in this clone)")
    else:
        case("the added status lines of this change name their tests",
             done_rows(status_rows(git("merge-base", "HEAD", "origin/main").strip())) == [])
    words = ["done", "merged", "deployed", "live", "shipped", "complete", "completed", "finished", "released", "landed"]
    case("every done word is detected", all(done_rows([("s.md", f"- Feature: {w.upper()}.")]) for w in words))
    case("every done mark is detected", all(done_rows([("s.md", f"- Feature {m}")]) for m in ["\u2705", "\u2713", "\u2714", "\u2611", "[x]"]))
    case("a file name with live in it is not a done word",
         done_rows([("s.md", "- Edited live-fx.js and the_live.js and a/live/b, see live.css")]) == [])
    diff = ("diff --git a/docs/status/a.md b/docs/status/a.md\n--- a/docs/status/a.md\n+++ b/docs/status/a.md\n"
            "@@ -1,0 +2,2 @@\n++ Feature Q: merged\n+++ not a header, merged\n")
    case("an added line that starts with ++ is content, not a file header", added_lines(diff) ==
         [("docs/status/a.md", "+ Feature Q: merged"), ("docs/status/a.md", "++ not a header, merged")]
         and len(done_rows(added_lines(diff))) == 2)
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "tests/acceptance").mkdir(parents=True)
        (Path(tmp) / "tests/acceptance/c.js").write_text("// check(true)\n/* pass: true */\nconst s = 'check(1)';\nreturn 1;")
        (Path(tmp) / "tests/acceptance/r.js").write_text("// note\ncheck(a === 1, 'one');")
        weak2 = weak_tests(Path(tmp))
    case("a comment-only test is reported, a real one is not", weak2 == ["tests/acceptance/c.js: empty or asserts nothing (needs a check( call or pass: true)"])
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "a").mkdir()
        (Path(tmp) / "a/x.js").write_text("check(1);")
        plan = [n for n, _, _ in make_plan(["docs/status/menus.md"], "B", accept_dir=Path(tmp) / "a")]
        none = [n for n, _, _ in make_plan(["docs/status/menus.md"], "B", accept_dir=Path(tmp) / "missing")]
        live = [("acceptance" in [n for n, _, _ in make_plan([f], "B", accept_dir=Path(tmp) / "a")]) for f in ["src/main.js", "v2.html"]]
    case("make_plan: a docs/status change plans acceptance when a scenario exists", "acceptance" in plan and "acceptance" not in none)
    case("make_plan: src/ or v2.html plans acceptance when a scenario exists",
         all(live))
    case("a test: none (reason) done row is exempt; none without a reason is reported",
         done_rows([("s.md", "- Docs merged. test: none (docs only)")]) == []
         and len(done_rows([("s.md", "- Docs merged. test: none"), ("s.md", "- Docs merged. test: none ()")])) == 2)
    sys.path.insert(0, str(ROOT / "tests/hardening"))
    import run as hrun
    case("a test header picks the page, default index.html",
         hrun.page_of("// page: v2.html\nx") == "v2.html" and bool(ACCEPT_GAME.match("tools/equiv_scenarios.py")) and hrun.page_of("x") == "index.html")
    keep = os.environ.pop("NMB_ACCEPTANCE_CHANGE", None)
    try:
        case("lock: v2.html, src/, run.py and shared test support count as game files",
             all(len(acceptance_lock(["tests/acceptance/a.js", g])) == 1 for g in
                 ["v2.html", "src/main.js", "src/sim/x.js", "tests/hardening/run.py", "tests/scenarios/common.js",
                  "tests/hardening/projectile_fixture.js"]))
        case("lock: the acceptance README is not locked", acceptance_lock(["tests/acceptance/README.md", "performance.js"]) == [])
        case("lock: a test and a game file in one change fail", len(acceptance_lock(["tests/acceptance/a.js", "performance.js"])) == 1)
        case("lock: a test alone, or a game file alone, passes",
             acceptance_lock(["tests/acceptance/a.js"]) == [] and acceptance_lock(["performance.js"]) == [])
        os.environ["NMB_ACCEPTANCE_CHANGE"] = "1"
        case("lock: NMB_ACCEPTANCE_CHANGE=1 allows both", acceptance_lock(["tests/acceptance/a.js", "performance.js"]) == [])
        del os.environ["NMB_ACCEPTANCE_CHANGE"]
        # A test moved out of tests/acceptance/ with a game file in one change: git must list the delete, not only the new name.
        saved, ROOT = ROOT, None
        with tempfile.TemporaryDirectory() as tmp:
            ROOT = Path(tmp)
            env = ["-c", "user.name=t", "-c", "user.email=t@example.com"]
            g = lambda *a: subprocess.run(["git", *env, *a], cwd=tmp, check=True, capture_output=True)
            g("init", "-q")
            (ROOT / "tests/acceptance").mkdir(parents=True)
            (ROOT / "tests/acceptance/a.js").write_text("check(1);\n" * 20)
            (ROOT / "game.js").write_text("1\n")
            g("add", "."); g("commit", "-qm", "base")
            (ROOT / "tests/old").mkdir()
            g("mv", "tests/acceptance/a.js", "tests/old/a.js")
            (ROOT / "game.js").write_text("2\n")
            moved = changed("HEAD")
        ROOT = saved
        case("lock: a test moved out of tests/acceptance/ plus a game file in one change fails",
             len(acceptance_lock(moved)) == 1 and "tests/acceptance/a.js" in moved)
    finally:
        if keep is not None:
            os.environ["NMB_ACCEPTANCE_CHANGE"] = keep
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

    problems = lint(files, base)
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
