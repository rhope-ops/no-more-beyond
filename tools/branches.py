#!/usr/bin/env python3
"""Branch and session state against origin/main: what is not merged yet.

Usage:
  python3 tools/branches.py               # every remote branch vs origin/main (fetches first)
  python3 tools/branches.py --session     # this checkout: uncommitted, unpushed, not on main; exit 1 if any
                                          # (HELD, exit 0: pushed, and docs/status/ has `AWAITING MERGE OK: <branch>`)
  python3 tools/branches.py --stop-hook   # Claude Code Stop hook (.claude/settings.json); reads hook JSON on stdin
  python3 tools/branches.py --no-fetch    # use the refs you already have (offline, faster)
  python3 tools/branches.py --test        # self-test of the session/stop-hook rules in temp repos; prints BRANCHES TEST PASS

Branch states:
  MERGED   no commits outside origin/main: safe to delete (the Administrator deletes branches).
  IN-MAIN  has commits outside main, but its changes are already in main (cherry-picked or redone): safe to delete.
  OPEN     has changes main does not have: merge it, or write in a status file why it waits.

What the numbers mean: "ahead" counts commits on the branch that main lacks, merge commits included; "behind" counts
main commits the branch lacks. They say nothing about whether the work is good or still wanted; the branch's
status file or PR says that. The stop hook blocks a session's first stop when its work is not committed, pushed and on
main, so the agent either finishes (CLAUDE.md "Finish every session") or says in its close report why not; the second
stop always passes (stop_hook_active). A pushed branch with an `AWAITING MERGE OK` status line does not block.
A clean checkout (no uncommitted or untracked paths, no stash) whose HEAD is origin/main or an ancestor of it has no work to
lose, so it does not block even when its branch has no remote copy (read-only session; the Administrator, 2026-11-11, item 5A).
The hook fails closed (the Administrator, 2026-11-11, item 7A): when origin/main cannot be resolved, also after the one fetch of origin, or
when the hook raises an unexpected error, it blocks with exit 2 and the reason on stderr (Claude Code lets a stop pass
on any other non-zero exit). stop_hook_active still passes. --session reports the same cases as NOT DONE, exit 1.
"""
import argparse
import json
import subprocess
import sys


def git(*args, check=True):
    r = subprocess.run(['git', *args], capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(f"git {' '.join(args)}: {r.stderr.strip()}")
    return r.stdout.strip()


def fetch():
    """One fetch of origin (12 s cap, leaves ~18 s of the 30 s Stop hook timeout for local checks; the Administrator 2026-11-11, 8B). Return a short note on how it went."""
    try:
        r = subprocess.run(['git', 'fetch', '-q', '--prune', 'origin'], capture_output=True, text=True, timeout=12)
    except subprocess.TimeoutExpired:
        print('fetch timed out; using local refs', file=sys.stderr)
        return 'fetch of origin timed out after 12 s'
    except OSError as e:
        return f'fetch of origin failed: {e}'
    return f'fetch of origin failed: {r.stderr.strip() or r.returncode}' if r.returncode else "fetch of origin ran"


def main_ref_problem(fetch_note):
    """None if origin/main resolves to a commit; else the reason. fetch_note: how the one fetch before it went.
    No second fetch: two fetches could pass the 30 s hook timeout, and a killed hook lets the stop pass."""
    if git('rev-parse', '--verify', '-q', 'origin/main^{commit}', check=False):
        return None
    note = fetch_note or 'no fetch: --no-fetch'
    return (f'origin/main cannot be resolved ({note}), so the hook cannot tell whether the work is on main. '
            'Fix the remote (git remote -v; git fetch origin main) and run python3 tools/branches.py --session')


def branch_table():
    rows = []
    for ref in git('for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin').splitlines():
        if ref in ('origin', 'origin/HEAD', 'origin/main'):
            continue
        ahead = int(git('rev-list', '--count', f'origin/main..{ref}'))
        behind = int(git('rev-list', '--count', f'{ref}..origin/main'))
        base = git('merge-base', 'origin/main', ref, check=False)
        if ahead == 0:
            state = 'MERGED'
        elif not base:
            state = 'OPEN'  # no common history (main was rewritten on 2026-10-30): review by hand
        else:
            # changes vs the merge base; IN-MAIN when main already has every changed file as the branch has it
            files = git('diff', '--name-only', f'origin/main...{ref}').splitlines()
            same = all(not git('diff', '--name-only', 'origin/main', ref, '--', f, check=False) for f in files)
            state = 'IN-MAIN' if same else 'OPEN'
        date, subj = git('log', '-1', '--format=%cs%x09%s', ref).split('\t', 1)
        rows.append((state, ref.removeprefix('origin/'), ahead, behind, date, subj[:70]))
    order = {'OPEN': 0, 'IN-MAIN': 1, 'MERGED': 2}
    rows.sort(key=lambda r: (order[r[0]], r[4]), reverse=False)
    return rows


def held_line(branch):
    """The `AWAITING MERGE OK: <branch> ...` line in docs/status/, if this branch waits for the Administrator."""
    import pathlib
    import re
    top = pathlib.Path(git('rev-parse', '--show-toplevel'))
    pat = re.compile(r'AWAITING MERGE OK:\s*`?' + re.escape(branch) + r'`?(\s|$)')
    for f in sorted((top / 'docs/status').glob('*.md')):
        for line in f.read_text(encoding='utf-8').splitlines():
            if pat.search(line):
                return f'{f}: {line.strip()}'
    return None


def on_main():
    return not subprocess.run(['git', 'merge-base', '--is-ancestor', 'HEAD', 'origin/main'], capture_output=True).returncode


def session_problems(allow_held=False):
    probs = []
    dirty = git('status', '--porcelain', '--untracked-files=all')
    if dirty:
        probs.append(f'uncommitted changes in {len(dirty.splitlines())} path(s)')
    elif on_main() and not git('stash', 'list'):
        return probs  # clean, no stash, every commit on origin/main: nothing to lose, pushed or not (the Administrator, 2026-11-11)
    branch = git('rev-parse', '--abbrev-ref', 'HEAD')
    up = git('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}', check=False)
    if up:
        n = int(git('rev-list', '--count', f'{up}..HEAD'))
        if n:
            probs.append(f'{n} commit(s) on {branch} not pushed to {up}')
    elif branch != 'main':
        remote = f'origin/{branch}'
        if git('rev-parse', '--verify', '-q', remote, check=False):
            n = int(git('rev-list', '--count', f'{remote}..HEAD'))
            if n:
                probs.append(f'{n} commit(s) on {branch} not pushed to {remote}')
        else:
            probs.append(f'branch {branch} is not pushed')
    if not on_main():
        held = held_line(branch)
        if held and allow_held:
            return probs  # pushed and waiting for the Administrator's answer: allowed
        n = int(git('rev-list', '--count', 'origin/main..HEAD'))
        probs.append(f'{n} commit(s) on {branch} not on origin/main' + (f' (HELD: {held})' if held else ''))
    return probs


def selftest():
    """Build a bare origin and a clone in a temp dir, then run --stop-hook (and --session) on each case."""
    import os
    import pathlib
    import tempfile
    me = os.path.abspath(__file__)
    drop = ('GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE')
    env = {**{k: v for k, v in os.environ.items() if k not in drop}, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't',
           'GIT_COMMITTER_EMAIL': 't@t', 'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1'}

    def run(cwd, *args):
        r = subprocess.run(['git', *args], cwd=cwd, env=env, capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError(f"git {' '.join(args)}: {r.stderr.strip()}")

    def commit(cwd, name, text='x'):
        (pathlib.Path(cwd) / name).write_text(text)
        run(cwd, 'add', name)
        run(cwd, 'commit', '-q', '-m', name)

    def hook(cwd, payload='{}', *flags, fetch=False):
        r = subprocess.run([sys.executable, me, *([] if fetch else ['--no-fetch']), *flags], cwd=cwd, env=env,
                           input=payload, capture_output=True, text=True)
        return r.stdout.strip(), r.returncode, r.stderr.strip()

    fails = 0

    def expect(label, cwd, block, payload='{}', reason='', fetch=False):
        """block = JSON decision=block on exit 0, or exit 2 with a reason on stderr. Any other exit fails the case."""
        nonlocal fails
        out, rc, err = hook(cwd, payload, '--stop-hook', fetch=fetch)
        blocked = '"block"' in out or (rc == 2 and bool(err))
        ok = blocked == block and rc in (0, 2) and reason in (err if rc == 2 else out)
        fails += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {label}: {'block' if blocked else 'pass'} rc={rc} "
              f"(want {'block' if block else 'pass'}{f', reason has {reason!r}' if reason else ''})")

    with tempfile.TemporaryDirectory() as tmp:
        origin, w = f'{tmp}/origin.git', f'{tmp}/w'
        run(tmp, 'init', '-q', '--bare', '-b', 'main', origin)
        run(tmp, 'clone', '-q', origin, w)
        run(w, 'checkout', '-q', '-b', 'main')
        commit(w, 'a.txt')
        commit(w, 'b.txt')
        run(w, 'push', '-q', '-u', 'origin', 'main')
        run(w, 'fetch', '-q', 'origin')

        run(w, 'checkout', '-q', '-b', 'claude/readonly')
        expect('clean, branch not pushed, HEAD = origin/main', w, block=False)
        out, rc, _ = hook(w, '{}', '--session')
        ok = rc == 0 and out.startswith('SESSION DONE')
        fails += not ok
        print(f"{'ok  ' if ok else 'FAIL'} --session on the same checkout: rc={rc} {out!r}")
        run(w, 'checkout', '-q', '-b', 'claude/behind', 'HEAD~1')
        expect('clean, branch not pushed, HEAD an ancestor of origin/main', w, block=False)
        run(w, 'checkout', '-q', 'claude/readonly')
        (pathlib.Path(w) / 'a.txt').write_text('changed')
        expect('modified file, HEAD = origin/main', w, block=True)
        run(w, 'checkout', '-q', '--', 'a.txt')
        (pathlib.Path(w) / 'new' ).mkdir()
        (pathlib.Path(w) / 'new/untracked.txt').write_text('u')
        expect('untracked file in a new dir, HEAD = origin/main', w, block=True)
        (pathlib.Path(w) / 'new/untracked.txt').unlink()
        (pathlib.Path(w) / 'a.txt').write_text('stashed')
        run(w, 'stash', '-q')
        expect('clean, branch not pushed, HEAD = origin/main, one stash', w, block=True)
        run(w, 'stash', 'drop', '-q')
        commit(w, 'c.txt')
        expect('one unpushed commit, branch not pushed', w, block=True)
        expect('one unpushed commit, stop_hook_active', w, block=False, payload='{"stop_hook_active": true}')
        run(w, 'push', '-q', '-u', 'origin', 'claude/readonly')
        expect('pushed commit not on origin/main, no AWAITING line', w, block=True)
        (pathlib.Path(w) / 'docs/status').mkdir(parents=True)
        (pathlib.Path(w) / 'docs/status/t.md').write_text('AWAITING MERGE OK: claude/readonly \u2014 test\n')
        run(w, 'add', 'docs')
        run(w, 'commit', '-q', '-m', 'status')
        expect('commit not pushed, with AWAITING line', w, block=True)
        run(w, 'push', '-q')
        expect('pushed, not on origin/main, with AWAITING line (HELD)', w, block=False)

        # Fail closed (item 7A): origin/main missing, or an unexpected error.
        run(w, 'update-ref', '-d', 'refs/remotes/origin/main')
        expect('origin/main missing, --no-fetch', w, block=True, reason='origin/main cannot be resolved')
        expect('origin/main missing, stop_hook_active', w, block=False, payload='{"stop_hook_active": true}')
        out, rc, _ = hook(w, '{}', '--session')
        ok = rc == 1 and 'NOT DONE: origin/main cannot be resolved' in out
        fails += not ok
        print(f"{'ok  ' if ok else 'FAIL'} --session, origin/main missing: rc={rc} {out[:70]!r}")
        url = f'{tmp}/origin.git'
        run(w, 'remote', 'set-url', 'origin', f'{tmp}/gone.git')
        expect('origin/main missing, fetch fails', w, block=True, reason='fetch of origin failed', fetch=True)
        run(w, 'remote', 'set-url', 'origin', url)
        expect('origin/main missing, the fetch restores it (HELD)', w, block=False, fetch=True)
        expect('unexpected error (payload not an object)', w, block=True, payload='[]', reason='Stop hook error')

    print('BRANCHES TEST PASS' if not fails else f'BRANCHES TEST FAIL: {fails} case(s)')
    return 1 if fails else 0


def stop_hook(hook, no_fetch):
    """Return the hook exit code. Exit 2 + stderr blocks the stop; exit 0 + JSON decision=block also blocks."""
    if not isinstance(hook, dict):
        raise TypeError(f'hook payload is {type(hook).__name__}, not a JSON object')
    bad = main_ref_problem(None if no_fetch else fetch())
    if bad:
        print(f'Stop blocked: {bad}.', file=sys.stderr)
        return 2
    probs = session_problems(allow_held=True)
    if probs:
        print(json.dumps({'decision': 'block', 'reason':
            'Work is not finished: ' + '; '.join(probs) + '. Follow CLAUDE.md "Finish every session": commit, '
            'push, run the checks, merge to main, update the artifacts the change feeds, update the status file. '
            'If something must wait on the Administrator, say what and why in the close report.'}))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--session', action='store_true', help='check this checkout only; exit 1 if work is not on main')
    ap.add_argument('--stop-hook', action='store_true', help='Claude Code Stop hook mode (JSON on stdin)')
    ap.add_argument('--no-fetch', action='store_true', help='do not fetch origin first')
    ap.add_argument('--test', action='store_true', help='self-test the session/stop-hook rules in temp repos')
    a = ap.parse_args()

    if a.test:
        return selftest()
    if a.stop_hook:
        try:
            hook = json.load(sys.stdin)
        except ValueError:
            hook = {}
        if isinstance(hook, dict) and hook.get('stop_hook_active'):
            return 0
        try:
            return stop_hook(hook, a.no_fetch)
        except Exception as e:  # fail closed: Claude Code lets the stop pass on exit 1
            print(f'Stop hook error, blocking this stop: {type(e).__name__}: {e}. Check the work by hand with '
                  'python3 tools/branches.py --session, or fix tools/branches.py.', file=sys.stderr)
            return 2

    note = None if a.no_fetch else fetch()
    if a.session:
        try:
            bad = main_ref_problem(note)
            probs = [bad] if bad else session_problems(allow_held=True)
        except Exception as e:
            probs = [f'check failed: {type(e).__name__}: {e}']
        if probs:
            for p in probs:
                print('NOT DONE:', p)
            return 1
        held = held_line(git('rev-parse', '--abbrev-ref', 'HEAD'))
        print('SESSION DONE: everything is on origin/main' if on_main() else f'HELD: {held}')
        return 0

    rows = branch_table()
    w = max([len(r[1]) for r in rows] + [6])
    print(f"{'state':8} {'branch':{w}} ahead behind last       subject")
    for s, b, ah, be, d, subj in rows:
        print(f'{s:8} {b:{w}} {ah:5} {be:6} {d} {subj}')
    n = sum(r[0] == 'OPEN' for r in rows)
    print(f'\n{n} OPEN, {sum(r[0] != "OPEN" for r in rows)} safe to delete')
    return 0


if __name__ == '__main__':
    sys.exit(main())
