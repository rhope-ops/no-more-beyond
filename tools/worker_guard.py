#!/usr/bin/env python3
"""PreToolUse hook for the nmb-worker and nmb-reviewer subagents: blocks git commands they must never run.

Usage (wired in .claude/agents/nmb-worker.md frontmatter `hooks:`; runs only while that subagent is active):
  python3 tools/worker_guard.py            # reads the hook JSON on stdin
  python3 tools/worker_guard.py --readonly # nmb-reviewer: also blocks git verbs that change the repo and shell
                                           # writes into the repo (see "Read-only file writes" below)
  python3 tools/worker_guard.py --test     # self-test of the block rules; prints GUARD TEST PASS

Blocks Bash commands that push to main (also a bare push or HEAD while on main), rebase, force-push (--force, -f in
grouped flags, +refspec, --force-with-lease), --mirror/--all, reset --hard or delete remote branches. It parses each
simple command into words (quotes respected), so "main" inside a branch name or a commit message is not a match.
Exit 2 with the reason on stderr blocks the call; exit 0 lets the normal permission flow decide. A command built at run
time (eval, a script file) is not seen: it is a seat belt for honest mistakes, not a security boundary.

Read-only file writes (--readonly; the Administrator, 2026-11-15, after a reviewer left scratch files in the checkout):
blocks output redirection (>, >>, >|, &>) and tee, cp, mv, ln, install, rsync, rm, rmdir, touch, mkdir, truncate,
sed -i/--in-place and perl -i (also after sudo; cp/mv -t DIR) when a target path resolves inside the repo (CLAUDE_PROJECT_DIR, else the git top level).
/dev/*, /tmp and every path outside the repo stay allowed, so a throwaway copy (cp -r . /tmp/x; cd /tmp/x) still
works. Paths expand ~ and $VAR and resolve against the hook's cwd and any `cd DIR` earlier in the same command. Not
seen: writes a program makes itself (python3 -c, a script, a tool's --record flag), bash -c "...", dd of=,
find -delete, cd -.
"""
import argparse
import json
import os
import re
import shlex
import subprocess
import sys

SEPARATORS = {';', '&&', '||', '|', '&', '(', ')'}
GIT_OPTS_WITH_VALUE = {'-C', '-c', '--git-dir', '--work-tree', '--namespace'}
# --readonly (nmb-reviewer): also block git verbs that change the repo.
WRITE_VERBS = {'commit', 'add', 'rm', 'mv', 'merge', 'checkout', 'switch', 'restore', 'stash', 'tag', 'apply', 'am',
               'cherry-pick', 'revert', 'reset', 'push', 'pull', 'clean'}


REDIRECTS = {'>', '>>', '>|', '&>', '&>>'}
WRITE_LAST = {'cp', 'mv', 'ln', 'install', 'rsync'}             # the last path argument is written
WRITE_ALL = {'rm', 'rmdir', 'touch', 'mkdir', 'truncate', 'tee'}  # every path argument is written
IN_PLACE = {'sed', 'perl'}                                       # with -i / -i.bak: every file argument is written


def repo_root(cwd):
    env = os.environ.get('CLAUDE_PROJECT_DIR')
    if env:
        return os.path.realpath(env)
    r = subprocess.run(['git', '-C', cwd, 'rev-parse', '--show-toplevel'], capture_output=True, text=True)
    return os.path.realpath(r.stdout.strip()) if r.returncode == 0 and r.stdout.strip() else None


def expand(path):
    return os.path.expandvars(os.path.expanduser(path))


def inside(path, cwd, root):
    if not root or not path or path.startswith('/dev/'):
        return False
    full = os.path.realpath(os.path.join(cwd, expand(path)))
    return full == root or full.startswith(root + os.sep)


HEREDOC = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1")


def strip_heredocs(cmd):
    """Drop heredoc bodies: they are program input (python, text), not shell commands."""
    out, end = [], None
    for line in cmd.splitlines():
        if end is not None:
            if line.strip() == end:
                end = None
            continue
        out.append(line)
        m = HEREDOC.search(line)
        if m:
            end = m.group(2)
    return '\n'.join(out)


def write_reason(cmd, cwd, root):
    """Return a reason when a simple command in cmd writes a file inside root, else None."""
    for seg in segments(strip_heredocs(cmd)):
        if seg[0] == 'cd':
            dest = expand(seg[1]) if len(seg) > 1 else os.path.expanduser('~')
            cwd = os.path.realpath(os.path.join(cwd, dest))
            continue
        used = set()                 # indexes of redirect operators, their targets and fd numbers
        for k, w in enumerate(seg):
            if w not in REDIRECTS and w not in ('>&', '<', '<<', '<<<'):
                continue
            used.add(k)
            if k > 0 and seg[k - 1].isdigit():
                used.add(k - 1)      # the fd number in 2> or 2>&1 (shlex splits it off)
            if k + 1 < len(seg):
                used.add(k + 1)
                target = seg[k + 1]
                fd_dup = w == '>&' and (target.isdigit() or target == '-')
                if w not in ('<', '<<', '<<<') and not fd_dup and inside(target, cwd, root):
                    return f'no file writes in the repo ({w} {target}); write to /tmp instead'
        words = [w for k, w in enumerate(seg) if k not in used]
        while words and os.path.basename(words[0]) in ('sudo', 'command', 'nice', 'time'):
            words = words[1:]
        if not words:
            continue
        prog = os.path.basename(words[0])
        paths = [w for w in words[1:] if not w.startswith('-')]
        target_dir = [words[k + 2] for k, w in enumerate(words[1:-1]) if w == '-t'] + \
                     [w.split('=', 1)[1] for w in words[1:] if w.startswith('--target-directory=')]
        if prog in IN_PLACE and any(w.startswith(('-i', '-pi', '--in-place')) for w in words[1:]):
            targets = paths
        elif prog in WRITE_LAST:
            targets = target_dir or paths[-1:]
        elif prog in WRITE_ALL:
            targets = paths
        else:
            continue
        for t in targets:
            if inside(t, cwd, root):
                return f'no file writes in the repo ({prog} {t}); work in a copy under /tmp'
    return None


def segments(cmd):
    """Yield the word lists of each simple command (split on newlines and ; && || | &, quotes respected)."""
    for line in cmd.splitlines():
        try:
            lex = shlex.shlex(line, posix=True, punctuation_chars=True)
            lex.whitespace_split = True
            words = list(lex)
        except ValueError:          # unbalanced quotes: fall back to a plain split
            words = line.split()
        seg = []
        for w in words:
            if w in SEPARATORS:
                if seg:
                    yield seg
                seg = []
            else:
                seg.append(w)
        if seg:
            yield seg


def current_branch():
    r = subprocess.run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], capture_output=True, text=True)
    return r.stdout.strip()


def check_git(args, branch, readonly=False):
    """args: the words after `git`. Returns a reason to block, or None."""
    i = 0
    while i < len(args) and args[i].startswith('-'):
        i += 2 if args[i] in GIT_OPTS_WITH_VALUE else 1
    if i >= len(args):
        return None
    sub, rest = args[i], args[i + 1:]
    if readonly and sub in WRITE_VERBS:
        return f'reviewers are read-only: no git {sub}'
    if sub == 'rebase':
        return 'no rebase; update a branch by merging (AGENTS.md "Git safety")'
    if sub == 'reset' and '--hard' in rest:
        return 'no reset --hard; ask the orchestrator'
    if sub != 'push':
        return None
    pos = []
    for w in rest:
        if w.startswith('--'):
            if w in ('--force', '--mirror', '--all', '--delete', '--prune') or w.startswith('--force-with-lease'):
                return f'workers may not push with {w} (AGENTS.md "Git safety")'
        elif w.startswith('-') and len(w) > 1:
            if 'f' in w[1:] or 'd' in w[1:]:
                return f'workers may not push with {w} (force or delete)'
        else:
            pos.append(w)
    refspecs = pos[1:]               # pos[0] is the remote
    if not refspecs:
        refspecs = ['HEAD']
    for ref in refspecs:
        if ref.startswith('+'):
            return 'no force-push (+refspec)'
        src, _, dst = ref.partition(':')
        if _ and not src:
            return 'workers do not delete remote branches'
        target = dst or (branch if src == 'HEAD' else src)
        if target in ('main', 'refs/heads/main'):
            return 'workers never push main; push your cc/<topic> branch'
    return None


def reason(cmd, branch=None, readonly=False):
    for seg in segments(cmd):
        for k, w in enumerate(seg):
            if w == 'git' or w.endswith('/git'):
                why = check_git(seg[k + 1:], branch if branch is not None else current_branch(), readonly)
                if why:
                    return why
                break
    return None


def selftest():
    block = ['git push origin main', 'git push -u origin HEAD:main', 'git push origin cc/x:main', 'git push --force origin cc/x',
             'git push -f', 'git push -fu origin cc/x', 'git push origin "+cc/x"', 'git push origin +cc/x',
             'git rebase origin/main', 'cd x && git rebase -i HEAD~2', 'git -C sub rebase main', 'git reset --hard origin/main',
             'git push origin --delete cc/x', 'git push origin :cc/x', 'git push --mirror origin', 'git push --all',
             'git push --force-with-lease origin cc/x', 'git status; git push origin main']
    allow = ['git push -u origin cc/t40-slc', 'git push -u origin cc/main-menu', 'git push origin cc/fix-main',
             'git merge origin/main', 'git status', 'python3 tools/check.py --no-perf', 'git log --oneline main..HEAD',
             'git fetch origin main', 'git commit -m "push main menu fix"', 'git commit -m "fix rebase of main"',
             'git push', 'git push origin HEAD']
    bad = [c for c in block if not reason(c, 'cc/x')] + [c for c in allow if reason(c, 'cc/x')]
    for c in ['git push', 'git push origin HEAD']:     # on main these must block
        if not reason(c, 'main'):
            bad.append(c + ' (on main)')
    for c in ['git commit -m x', 'git checkout -b y', 'git add .', 'cd a && git merge origin/main']:
        if not reason(c, 'cc/x', readonly=True):
            bad.append(c + ' (readonly)')
    for c in ['git diff origin/main...HEAD', 'git log -p', 'git show HEAD:x', 'git status', 'git fetch origin']:
        if reason(c, 'cc/x', readonly=True):
            bad.append(c + ' (readonly allow)')
    os.environ.update(CLAUDE_PROJECT_DIR='/repo', TMPDIR='/tmp', HOME='/home/u')
    root, cwd = '/repo', '/repo/tools'
    wblock = ['grep x y > a1', 'git show HEAD:x >> /repo/a2', 'git diff | tee out.txt', 'cp /tmp/x .', 'mv /tmp/a ../b',
              'rm a1 a2', 'touch new.md', 'mkdir scratch', "sed -i 's/a/b/' f.md", 'perl -pi -e s/a/b/ f.md',
              'cd /tmp && echo x > /repo/f', 'echo x &> log.txt', 'cd .. && echo x>f',
              "python3 - <<'EOF'\nprint(1)\nEOF\necho done > out.md",
              'cd /tmp && echo x > $CLAUDE_PROJECT_DIR/a', 'cd /tmp && cd $CLAUDE_PROJECT_DIR && echo > a',
              'sudo rm a1', 'cp -t . /tmp/x', "sed --in-place 's/a/b/' f.md", 'echo x >& a1', 'rm a1 2>/dev/null']
    wallow = ['git diff > /tmp/d.diff', 'cp -r /repo /tmp/copy', 'cd /tmp/copy && echo x > f && rm f',
              'python3 tools/check.py 2>&1 | tail -3', 'git log 2>/dev/null', 'grep -n "a > b" f.md', "sed -n 1,5p f.md",
              'ls > /dev/null', 'echo hi >&2', 'cat a 2>&1 >/tmp/x', 'rm -rf /tmp/copy',
              "python3 - <<'EOF'\nprint(1 > 0)\nrm = 3\nEOF\ngit status", 'cat <<EOF > /tmp/n\nx > y\nEOF',
              'cp -r . /tmp/x 2>/dev/null && cd /tmp/x', 'cp -r . /tmp/x 2>&1 | tail -1', 'rm -rf /tmp/x 2>/dev/null',
              'mkdir -p /tmp/x 2>/dev/null', 'git diff > $TMPDIR/d', 'cd; echo x > a', 'sort < f.md > /tmp/s']
    for c in wblock:
        if not write_reason(c, cwd, root):
            bad.append(c + ' (write block)')
    for c in wallow:
        if write_reason(c, cwd, root):
            bad.append(c + ' (write allow)')
    for c in bad:
        print('WRONG:', c)
    print('GUARD TEST PASS' if not bad else 'GUARD TEST FAIL')
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--test', action='store_true', help='run the self-test')
    ap.add_argument('--readonly', action='store_true', help='also block git verbs that change the repo (nmb-reviewer)')
    opts = ap.parse_args()
    if opts.test:
        return selftest()
    try:
        hook = json.load(sys.stdin)
    except ValueError:
        return 0
    if hook.get('tool_name') != 'Bash':
        return 0
    cmd = hook.get('tool_input', {}).get('command', '')
    why = reason(cmd, readonly=opts.readonly)
    if not why and opts.readonly:
        cwd = hook.get('cwd') or os.getcwd()
        why = write_reason(cmd, cwd, repo_root(cwd))
    if why:
        print(f'Blocked by tools/worker_guard.py: {why}. Report the need to the orchestrator instead.', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
