#!/usr/bin/env python3
"""Every remote branch against origin/main: what is not merged yet.

Usage:
  python3 tools/branches.py               # fetches first
  python3 tools/branches.py --no-fetch    # with the refs you already have

  MERGED   no commits outside origin/main: safe to delete (the Administrator deletes branches).
  IN-MAIN  has commits outside main, but its changes are already in main (cherry-picked or redone): safe to delete.
  OPEN     has changes that main does not have.

"ahead" counts commits on the branch that main lacks, merge commits included; "behind" counts main commits that the branch lacks.
They say nothing about whether the work is good or still wanted; the branch's status file or pull request says that.
"""
import argparse
import subprocess
import sys


def git(*args, check=True):
    r = subprocess.run(['git', *args], capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(f"git {' '.join(args)}: {r.stderr.strip()}")
    return r.stdout.strip()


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


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--no-fetch', action='store_true', help='do not fetch origin first')
    if not ap.parse_args().no_fetch:
        git('fetch', '-q', '--prune', 'origin')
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
