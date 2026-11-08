#!/usr/bin/env python3
"""PreToolUse hook for the nmb-worker subagent: blocks git commands a worker must never run.

Usage (wired in .claude/agents/nmb-worker.md frontmatter `hooks:`; runs only while that subagent is active):
  python3 tools/worker_guard.py            # reads the hook JSON on stdin
  python3 tools/worker_guard.py --test     # self-test of the block rules; prints GUARD TEST PASS

Blocks Bash commands that push to main, rebase, force-push, reset --hard or delete branches. Exit 2 with the reason on
stderr blocks the call; exit 0 lets the normal permission flow decide. It reads the command text only, so a command
built at run time (eval, a script file) is not seen: it is a seat belt for honest mistakes, not a security boundary.
"""
import argparse
import json
import re
import sys

RULES = [
    (r'\bgit\b[^;&|]*\bpush\b[^;&|]*(\bmain\b|HEAD:main|:main\b)', 'workers never push main; push your cc/<topic> branch'),
    (r'\bgit\b[^;&|]*\bpush\b[^;&|]*(\s--force\b|\s-f\b|\s--force-with-lease\b|\s\+\S)', 'no force-push (AGENTS.md "Git safety")'),
    (r'\bgit\b[^;&|]*\brebase\b', 'no rebase; update a branch by merging (AGENTS.md "Git safety")'),
    (r'\bgit\b[^;&|]*\breset\b[^;&|]*--hard', 'no reset --hard; ask the orchestrator'),
    (r'\bgit\b[^;&|]*\bpush\b[^;&|]*(\s--delete\b|\s-d\b|\s:\S)', 'workers do not delete remote branches'),
]


def reason(cmd):
    for pat, why in RULES:
        if re.search(pat, cmd):
            return why
    return None


def selftest():
    block = ['git push origin main', 'git push -u origin HEAD:main', 'git push --force origin cc/x', 'git push -f',
             'git rebase origin/main', 'cd x && git rebase -i HEAD~2', 'git reset --hard origin/main',
             'git push origin --delete cc/x', 'git push origin +cc/x']
    allow = ['git push -u origin cc/t40-slc', 'git merge origin/main', 'git status', 'python3 tools/check.py --no-perf',
             'git log --oneline main..HEAD', 'git fetch origin main']
    bad = [c for c in block if not reason(c)] + [c for c in allow if reason(c)]
    for c in bad:
        print('WRONG:', c)
    print('GUARD TEST PASS' if not bad else 'GUARD TEST FAIL')
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--test', action='store_true', help='run the self-test')
    if ap.parse_args().test:
        return selftest()
    try:
        hook = json.load(sys.stdin)
    except ValueError:
        return 0
    if hook.get('tool_name') != 'Bash':
        return 0
    why = reason(hook.get('tool_input', {}).get('command', ''))
    if why:
        print(f'Blocked by tools/worker_guard.py: {why}. Report the need to the orchestrator instead.', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
