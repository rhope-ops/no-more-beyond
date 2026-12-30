#!/usr/bin/env python3
"""The check for keys and personal data: e-mail addresses, phone and ID numbers, access keys, and names from a list that is never in the repo.

  python3 scripts/check_content.py --all            every tracked file
  python3 scripts/check_content.py --range A..B     the commits between two points: added lines, messages, senders
  python3 scripts/check_content.py --push           the push hook: reads git's lines from the standard input
  python3 scripts/check_content.py FILE ...         these files, also outside the repo
  python3 scripts/check_content.py --stdin          a text before it goes out
  python3 scripts/check_content.py --status         whether the list of names is there and how long it is, never a name
  python3 scripts/check_content.py --test           its own test
  --require-denylist   without the list of names: fail. The line `denylist: warn` in .check turns that into a warning
  --allow-from REF     read .check from another commit (GitHub: from main's side, so a pull request can't allow itself anything)

The list: one name on a line, `#` for a comment; the variable PII_GUARD_DENYLIST (GitHub: the secret of that name), else the file in
PII_GUARD_DENYLIST_FILE, else ~/.config/pii-guard/denylist.txt. CHECK_TERMS holds words of the Administrator's own in the same way.
`.check` in the top folder: a text that is allowed, `skip: path or glob`, `block: path or glob` (must not be committed).
A finding shows its place, its kind and its length, never the text. A file with a zero byte (picture, sound) is not read; if you
name it yourself, that is a finding, so that nobody takes it for checked."""
import argparse, fnmatch, hashlib, os, re, subprocess, sys, tempfile, unicodedata
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from pathlib import Path

LIMIT = 5_000_000  # a longer text file is a finding: it can't pass unseen
FIND = [(kind, re.compile(rx)) for kind, rx in (
    ("phone", r"(?<![\w./-])\(?\d{3}\)?[-. ]\d{3}[-.]\d{4}(?![\w-])"),
    ("phone", r"(?<![\w./-])\(\d{3}\) ?\d{3}[-. ]\d{4}(?![\w-])"),
    ("phone", r"(?<![\w+])\+\d{1,3}[ -]\(?\d{1,4}\)?[ -]\d{2,4}[ -]\d{3,4}(?![\w-])"),
    ("phone", r"(?<![\w+])\+1\d{10}\b"),
    ("phone", r"(?i)\b(?:phone|tel|cell|mobile|fax|call)\b[^\d\n]{0,20}?(\+?1?[ .-]?\d{3}[ .-]?\d{3}[ .-]?\d{4})\b"),
    ("id", r"(?<![\w-])\d{3}-\d{2}-\d{4}(?![\w-])"),
    ("id", r"(?i)\b(?:SSN|social security)\b[^\d\n]{0,20}?(\d{3}[ -]?\d{2}[ -]?\d{4})\b"),
    ("key", r"\bgh[pousr]_[A-Za-z0-9]{36,}\b"),
    ("key", r"\bgithub_pat_[A-Za-z0-9_]{60,}\b"),
    ("key", r"\bglpat-[A-Za-z0-9_-]{20,}"),
    ("key", r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b"),
    ("key", r"\bAIza[0-9A-Za-z_-]{35}(?![0-9A-Za-z_-])"),
    ("key", r"\bxox[abposr]-[A-Za-z0-9-]{10,}"),
    ("key", r"\b[rs]k_live_[0-9A-Za-z]{24,}"),
    ("key", r"\bsk-ant-[A-Za-z0-9_-]{20,}"),
    ("key", r"\bsk-(?:proj-|svcacct-)?(?=[A-Za-z0-9_-]*[A-Z])(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{32,}"),
    ("key", r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----"))]
FREE = re.compile(r"(?i)(@users\.noreply\.github\.com$|^no-?reply@|@example\.(com|org|net)$|\.(example|invalid|test|localhost)$)")
AFTER = re.compile(r"@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
LOCAL = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._%+-")
HELP = "the list of names is missing. Set PII_GUARD_DENYLIST_FILE to its path (docs/checks.md); never put it into the repo or a chat"


def git(*args, root="."):
    return subprocess.run(["git", "-c", "core.quotepath=off", *args], cwd=root, check=True, capture_output=True).stdout.decode("utf-8", "replace")


def mails(text):
    """Every address: from each @ back to where its first part begins (however long it is), but not into the address before it."""
    end = 0
    for at in re.finditer("@", text):
        m, start = AFTER.match(text, at.start()), at.start()
        while m and start > end and text[start - 1] in LOCAL:
            start -= 1
        if m and start < at.start():
            end = m.end()
            yield start, "email", text[start:end]


def words(var, home):
    """The entries of a list of words, and where they are from."""
    for raw, src in ((os.environ.get(var, ""), "the variable " + var), (os.environ.get(var + "_FILE") or os.path.expanduser(home), "a file")):
        if src == "a file":
            raw = Path(raw).read_text(errors="replace") if os.path.isfile(raw) else ""
        found = [w.split("#", 1)[0].strip().strip("<>\"'").strip() for w in re.split(r"[\n,]", raw)]
        found = [w for w in found if len(w) > 1 and re.search(r"\w", w)]
        if found:
            return found, src
    return [], None


class Rules:
    def __init__(self, text, names=(), terms=()):
        text = "".join(c for c in text if unicodedata.category(c) != "Cf")  # an invisible character must not switch a line off
        lines = [x for x in (re.split(r"(?:^|\s)#", x, maxsplit=1)[0].strip() for x in text.splitlines()) if x]
        self.warn = "denylist: warn" in lines
        self.skip, self.block = ([x[len(k):].strip() for x in lines if x.startswith(k)] for k in ("skip:", "block:"))
        self.free = {x for x in lines if not x.startswith(("skip:", "block:", "denylist:"))}
        self.names = {w.lower() for w in names}
        every = [*names, *terms]
        self.name = re.compile(r"(?i)(?<![A-Za-z0-9])(" + "|".join(map(re.escape, every)) + r")(?![A-Za-z0-9])") if every else None
        self.inside = re.compile("(?i)" + "|".join(map(re.escape, self.free))) if self.free else None

    def skips(self, path):  # a bare * would switch everything off, so it counts for nothing
        return any(g.strip("*/") and (fnmatch.fnmatchcase(path, g) or path.startswith(g.rstrip("/") + "/")) for g in self.skip)

    def blocks(self, path):  # wider than skips(): in any letter case, and `*.xlsx` in every folder
        low = path.lower()
        return any(g.strip("*/") and (fnmatch.fnmatchcase(low, g) or low.startswith(g.rstrip("/") + "/")
                   or ("/" not in g and fnmatch.fnmatchcase(low.rsplit("/", 1)[-1], g))) for g in map(str.lower, self.block))


def look(text, where, rules):
    """The findings of one text: (place, line, kind, length)."""
    hits = {(m.start(m.lastindex or 0), kind, m.group(m.lastindex or 0).strip(" .-" if kind == "phone" else " ")) for kind, rx in FIND for m in rx.finditer(text)} | set(mails(text))
    hits = {(at, kind, x) for at, kind, x in hits if x not in rules.free and not (kind == "email" and FREE.search(x))}
    if rules.name and (named := list(rules.name.finditer(text))):
        free = [m.span() for m in rules.inside.finditer(text)] if rules.inside else []
        hits |= {(m.start(), "name" if m[1].lower() in rules.names else "term", m[1]) for m in named if not any(a <= m.start() and m.end() <= b for a, b in free)}
    return [(where, text.count("\n", 0, at) + 1, kind, f"{len(x)} characters") for at, kind, x in sorted(hits)]


def look_file(path, name, rules, named=False):
    """named: someone gave this file on the command line, so "not read" is an answer and not silence."""
    unread = lambda why: [(name, 0, "unread", why)]
    if rules.blocks(name):
        return [(name, 0, "blocked", "a `block:` line in .check names it")]
    if rules.skips(name):
        return []
    if not os.path.isfile(path):
        return [] if not named and (os.path.islink(path) or os.path.isdir(path)) else unread("no such file" if not os.path.isdir(path) else "a folder: name its files")
    data = Path(path).read_bytes()
    if b"\0" in data[:8192]:
        return unread("not a text file: look at it yourself") if named else []
    return unread(f"longer than {LIMIT} bytes") if len(data) > LIMIT else look(data.decode("utf-8", "replace"), name, rules)


def look_commits(revs, root, rules):
    """Each commit's senders, message, added lines, and the names of the files it adds or changes. A merge counts with what it changes itself."""
    found, ids = [], git("rev-list", *revs, root=root).split()
    for c in ids:
        found += look(git("show", "-s", "--format=%an%n%ae%n%cn%n%ce%n%B", c, root=root), f"commit {c[:7]}: sender or message", rules)
        for name in git("show", "--format=", "--name-only", "-z", "--no-renames", "-m", "--first-parent", "--diff-filter=d", c, root=root).split("\0"):
            if name and rules.blocks(name):
                found.append((f"commit {c[:7]}: {name}", 0, "blocked", "a `block:` line in .check names it"))
        name, head, signs, added = "?", False, 1, []

        def done():
            if added and not rules.skips(name):
                found.extend((w, 0, k, x) for w, _, k, x in look("\n".join(added), f"commit {c[:7]}: {name}", rules))
            added.clear()
        for line in git("show", "--format=", "--unified=0", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames", "--src-prefix=a/", "--dst-prefix=b/", c, root=root).split("\n"):
            if line.startswith("diff --"):
                done(); head, name = True, line.split(" b/", 1)[-1] if " b/" in line else line.split(" ", 2)[-1]
            elif line.startswith("@@"):  # a merge has one more @, and one more column of signs, for each parent
                head, signs = False, len(line) - len(line.lstrip("@")) - 1
            elif head and line.startswith("+++ b/"):
                name = line[6:].split("\t")[0]
            elif not head and "+" in line[:signs]:
                added.append(line[signs:])
        done()
    return found, len(ids)


def look_tags(text, root, rules):
    """The tags of a push: a tag has a sender and a message of its own."""
    found = []
    for new in {x.split()[1] for x in text.splitlines() if len(x.split()) == 4}:
        while new.strip("0") and git("cat-file", "-t", new, root=root).strip() == "tag":
            tag = git("cat-file", "tag", new, root=root)
            found += look(tag, f"tag {new[:7]}: sender or message", rules); new = tag.split()[1]
    return found


def pushed(text, root):
    """git's lines for a push hook, as arguments for rev-list."""
    out = []
    for _, new, _, old in (x.split() for x in text.splitlines() if len(x.split()) == 4):
        if new.strip("0"):
            known = old.strip("0") and subprocess.run(["git", "cat-file", "-e", old + "^{commit}"], cwd=root, capture_output=True).returncode == 0
            out.append([f"{old}..{new}"] if known else [new, "--not", "--remotes"])
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("files", nargs="*")
    for flag in ("all", "push", "stdin", "status", "test", "require-denylist"):
        ap.add_argument("--" + flag, action="store_true")
    ap.add_argument("--range"); ap.add_argument("--allow-from", metavar="REF")
    a = ap.parse_args(argv)
    if a.test:
        return test()
    names, src = words("PII_GUARD_DENYLIST", "~/.config/pii-guard/denylist.txt")
    if a.status:
        print(f"names: {len(names)} from {src}; mark {hashlib.sha256(chr(10).join(sorted({n.lower() for n in names})).encode()).hexdigest()[:8]}" if names else "names: none, " + HELP)
        return 0 if names else 1
    if not (a.files or a.all or a.push or a.stdin or a.range):
        ap.error("give --all, --range, --push, --stdin, --status or files")
    try:
        root = git("rev-parse", "--show-toplevel").strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        root = "."
    if a.allow_from:
        settings = git("show", a.allow_from + ":.check", root=root) if git("ls-tree", "--name-only", a.allow_from, ".check", root=root).strip() else ""
    else:
        settings = Path(root, ".check").read_text("utf-8", "replace") if Path(root, ".check").is_file() else ""
    rules = Rules(settings, names, words("CHECK_TERMS", "~/.config/check/terms.txt")[0])
    lines = sys.stdin.read() if a.push else ""
    revs = ([[a.range]] if a.range else []) + pushed(lines, root)
    if a.require_denylist and not names:
        print(("CONTENT CHECK WARNING: names are not checked: " if rules.warn else "CONTENT CHECK FAIL: ") + HELP)
        if not rules.warn:
            return 1
    found, seen = look_tags(lines, root, rules), 0
    if a.all:
        tracked = [f for f in git("ls-files", "-z", root=root).split("\0") if f and os.path.lexists(os.path.join(root, f))]
        with ProcessPoolExecutor() as pool:
            for r in pool.map(partial(look_file, rules=rules), [os.path.join(root, f) for f in tracked], tracked, chunksize=16):
                found += r; seen += 1
    for f in a.files:
        found += look_file(f, os.path.relpath(os.path.realpath(f), os.path.realpath(root)).replace(os.sep, "/"), rules, named=True); seen += 1
    if a.stdin:
        found += look(sys.stdin.read(), "the text", rules)
    commits = 0
    for r in revs:
        more, n = look_commits(r, root, rules)
        found += more; commits += n
    for where, line, kind, what in found:
        print(f"{where}{f':{line}' if line else ''}: {kind} ({what})")
    print(f"CONTENT CHECK {'FAIL' if found else 'PASS'}: {len(found)} finding(s) in {seen} file(s) and {commits} commit(s); "
          + (f"{len(names)} names checked" if names else "names NOT checked"))
    return 1 if found else 0


def test():
    """Runs this file on invented samples; they are put together here, so that this file holds none."""
    fails, at, d = [], "@", "-"
    mail, tel = "ann.lee" + at + "city.org", "555" + d + "867" + d + "5309"
    bad = {"email": [mail, "write to " + mail + "."], "phone": [tel, "(555) 867" + d + "5309", "+44 20 7946 " + "0958", "call 555867" + "5309", "+1555867" + "5309"],
           "id": ["078" + d + "05" + d + "1120", "SSN 07805" + "1120"], "key": ["ghp_" + "a1" * 18, "AKIA" + "Z9" * 8, "sk-ant-" + "x" * 24, "AIza" + "b" * 35, "-----BEGIN RSA " + "PRIVATE KEY-----"],
           "name": ["Zorblat", "says ZORBLAT, twice", "a_zorblat_b"]}
    bad["email"] += ["Lee " + "." * 90 + mail, "?body=" + "Hello%20" * 12 + mail, "x" * 80 + at + "city.org", "me" + at + "example.com%2C" + mail, "me" + at + "example.com_" + mail]
    good = ["x" + at + "users.noreply.github.com", "noreply" + at + "anthropic.com", "me" + at + "example.com", "three" + at + "0.170.0", "12.5" + d + "3.25", "2026-12-30", "zorblatter", "Zorblat Drive", "0.123 456.789"]
    rules = Rules("# a comment\nZorblat Drive\nskip: old/**\nblock: *.xlsx\n", ["Zorblat"])

    def check(what, ok):
        print(("ok   " if ok else "FAIL ") + what); fails.append(what) if not ok else None
    for kind, texts in bad.items():
        check(f"{kind}: found in line 2, never shown", all((r := look("first\n" + t, "f", rules)) and all(x[:3] == ("f", 2, kind) for x in r) and t not in str(r) for t in texts))
    check("what only looks like it passes", not any(look(t, "f", rules) for t in good))
    check("a line of .check counts with a comment and behind an invisible character; skip: names one place only", (q := Rules("\ufeffblock: *.xlsx  # sheets\nskip: a.md\nskip: old/*.TXT")).blocks("x/B.XLSX")
          and q.skips("a.md") and not q.skips("x/a.md") and not q.skips("old/a.txt"))
    check("a long line stays fast to read", look("a" * 400_000, "f", rules) == [])
    with tempfile.TemporaryDirectory() as tmp:
        env = {**{k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "PII_", "CHECK_"))}, "HOME": tmp, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}
        me, repo = os.path.abspath(__file__), Path(tmp, "r")
        repo.mkdir(); (repo / "old").mkdir()

        def g(*args):
            return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=noreply" + at + "github.com", "-c", "commit.gpgsign=false", *args], cwd=repo, env=env, check=True, capture_output=True, text=True).stdout.strip()

        def run(*args, names="Zorblat", text=""):
            r = subprocess.run([sys.executable, me, *args], cwd=repo, env={**env, "PII_GUARD_DENYLIST": names}, input=text, capture_output=True, text=True)
            return r.returncode, r.stdout + r.stderr
        put = lambda name, text: ((repo / name).write_text(text), g("add", "-A"), g("commit", "-qm", "step"), g("rev-parse", "HEAD"))[-1]
        g("init", "-q", "-b", "main")
        a = put("a.txt", "clean\n"); put(".check", "skip: old/**\nblock: *.xlsx\n"); b = put("old/x.txt", mail)
        check("clean files and a skipped folder pass", run("--all", "--range", f"{a}..{b}")[0] == 0)
        c = put("b.txt", tel + "\n"); e = put("b.txt", "gone\n")
        check("a number that a later commit removed is found in the commits only", run("--all")[0] == 0 and run("--range", f"{b}..{e}")[0] == 1)
        check("the push hook looks at the new commits", run("--push", text=f"refs/heads/main {e} refs/heads/main {b}\n")[0] == 1 and run("--push", text=f"refs/heads/main {e} refs/heads/main {e}\n")[0] == 0)
        f = put("c.xlsx", "x")
        check("a blocked file stops, in the files and in a commit", run("--all")[0] == 1 and run("--range", f"{e}..{f}")[0] == 1)
        g("rm", "-q", "c.xlsx"); h = put("d.txt", "++ " + mail + "\n")
        check("an added line that starts with a plus is read", run("--range", f"{f}..{h}")[0] == 1)
        for n, line in enumerate(("+1 555 867 " + "5309", "+1555867" + "5309", "+49 30 123 " + "4567")):
            k = put("d.txt", line + "\n")
            check(f"a number that starts a line with its own plus is read ({n + 1})", run("--range", f"{k}~1..{k}")[0] == 1)
        g("checkout", "-q", "-b", "side", f); put("d.txt", "one\n"); g("checkout", "-q", "main"); subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t", "merge", "-q", "side"], cwd=repo, env=env, capture_output=True)
        m = put("d.txt", "+1 555 867 " + "5309\n"); check("a merge's own line is read", len(g("rev-list", "--parents", "-1", m).split()) == 3 and run("--range", f"{m}~1..{m}")[0] == 1)
        s = put("a.wav", mail); check("a text named like a sound is read, in the files and in a commit", run("a.wav")[0] == 1 and run("--range", f"{s}~1..{s}")[0] == 1)
        x = put('q"\t.xlsx', "x"); check("a blocked file with an odd name stops in a commit, and taking it out passes", run("--range", f"{x}~1..{x}")[0] == 1
                                          and (g("rm", "-q", 'q"\t.xlsx'), g("commit", "-qm", "out"), run("--range", f"{x}..HEAD")[0])[-1] == 0)
        (repo / "p.png").write_bytes(b"\x89PNG\0"); check("a picture or a folder that you name is not called checked", run("p.png")[0] == 1 and run("old")[0] == 1); (repo / "p.png").unlink()
        g("tag", "-a", "v1", "-m", "call " + tel); check("a tag's own message is read in a push", run("--push", text=f"refs/tags/v1 {g('rev-parse', 'v1')} refs/tags/v1 {'0' * 40}\n")[0] == 1)
        g("tag", "-d", "v1"); put("d.txt", "clean\n"); put("a.wav", "clean\n")
        i = put(".check", mail + "\n" + "skip: old/**\n")
        check("a pull request can't allow itself anything", run("--all")[0] == 0 and run("--all", "--allow-from", a)[0] == 1)
        g("commit", "-q", "--allow-empty", "-m", "for Zorblat")
        check("a name in a message is found and not shown", (r := run("--range", f"{i}..HEAD"))[0] == 1 and "orblat" not in r[1])
        check("without the list a push stops, and `denylist: warn` lets it go", run("--all", "--require-denylist", names="")[0] == 1
              and put(".check", mail + "\ndenylist: warn\nskip: old/**\n") and run("--all", "--require-denylist", names="")[0] == 0)
        check("a file that isn't there stops", run("nowhere.txt")[0] == 1)
        check("the state never shows a name", "1 from" in run("--status")[1] and "orblat" not in run("--status")[1])
    print("CONTENT CHECK TEST " + ("FAIL" if fails else "PASS"))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
