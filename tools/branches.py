#!/usr/bin/env python3
"""Branch and session state against origin/main: what is not merged yet.

Usage:
  python3 tools/branches.py               # every remote branch vs origin/main (fetches first)
  python3 tools/branches.py --session     # this checkout: uncommitted, unpushed, not on main; exit 1 if any
                                          # (HELD, exit 0: pushed, and docs/status/ has `AWAITING MERGE OK: <branch>`)
  python3 tools/branches.py --stop-hook   # Claude Code Stop hook (.claude/settings.json); reads hook JSON on stdin
  python3 tools/branches.py --no-fetch    # use the refs you already have (offline, faster)

Branch states:
  MERGED   no commits outside origin/main: safe to delete (Tyler deletes branches).
  IN-MAIN  has commits outside main, but its changes are already in main (cherry-picked or redone): safe to delete.
  OPEN     has changes main does not have: merge it, or write in a status file why it waits.

What the numbers mean: "ahead" counts commits on the branch that main lacks, merge commits included; "behind" counts
main commits the branch lacks. They say nothing about whether the work is good or still wanted; the branch's
status file or PR says that. The stop hook blocks a session's first stop when its work is not committed, pushed and on
main, so the agent either finishes (CLAUDE.md "Finish every session") or says in its close report why not; the second
stop always passes (stop_hook_active). A pushed branch with an `AWAITING MERGE OK` status line does not block.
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
    try:
        subprocess.run(['git', 'fetch', '-q', '--prune', 'origin'], capture_output=True, timeout=20)
    except subprocess.TimeoutExpired:
        print('fetch timed out; using local refs', file=sys.stderr)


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
    """The `AWAITING MERGE OK: <branch> ...` line in docs/status/, if this branch waits for Tyler."""
    import pathlib
    import re
    top = pathlib.Path(git('rev-parse', '--show-toplevel'))
    pat = re.compile(r'AWAITING MERGE OK:\s*`?' + re.escape(branch) + r'`?(\s|$)')
    for f in sorted((top / 'docs/status').glob('*.md')):
        for line in f.read_text(encoding='utf-8').splitlines():
            if pat.search(line):
                return f'{f}: {line.strip()}'
    return None


def session_problems(allow_held=False):
    probs = []
    dirty = git('status', '--porcelain')
    if dirty:
        probs.append(f'uncommitted changes in {len(dirty.splitlines())} path(s)')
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
    if subprocess.run(['git', 'merge-base', '--is-ancestor', 'HEAD', 'origin/main']).returncode:
        held = held_line(branch)
        if held and allow_held:
            return probs  # pushed and waiting for Tyler's answer: allowed
        n = int(git('rev-list', '--count', 'origin/main..HEAD'))
        probs.append(f'{n} commit(s) on {branch} not on origin/main' + (f' (HELD: {held})' if held else ''))
    return probs


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--session', action='store_true', help='check this checkout only; exit 1 if work is not on main')
    ap.add_argument('--stop-hook', action='store_true', help='Claude Code Stop hook mode (JSON on stdin)')
    ap.add_argument('--no-fetch', action='store_true', help='do not fetch origin first')
    a = ap.parse_args()

    if a.stop_hook:
        try:
            hook = json.load(sys.stdin)
        except ValueError:
            hook = {}
        if hook.get('stop_hook_active'):
            return 0
        if not a.no_fetch:
            fetch()
        probs = session_problems(allow_held=True)
        if probs:
            print(json.dumps({'decision': 'block', 'reason':
                'Work is not finished: ' + '; '.join(probs) + '. Follow CLAUDE.md "Finish every session": commit, '
                'push, run the checks, merge to main, update the artifacts the change feeds, update the status file. '
                'If something must wait on Tyler, say what and why in the close report.'}))
        return 0

    if not a.no_fetch:
        fetch()
    if a.session:
        probs = session_problems(allow_held=True)
        branch = git('rev-parse', '--abbrev-ref', 'HEAD')
        held = held_line(branch)
        for p in probs:
            print('NOT DONE:', p)
        if not probs:
            on_main = not subprocess.run(['git', 'merge-base', '--is-ancestor', 'HEAD', 'origin/main']).returncode
            print('SESSION DONE: everything is on origin/main' if on_main else f'HELD: {held}')
        return 1 if probs else 0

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
