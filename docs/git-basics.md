# Git basics for No More Beyond

For the Administrator. Agents do not need this page; their rules are in `.claude/skills/deliver/PROJECT.md` "Git safety" and AGENTS.md
(`.claude/skills/deliver/PROJECT.md` "Finish every session"). Adapted from a claude.ai chat (Nov 8); the NMB-specific notes replace that chat's
general advice where they differ.

## Three places work can be

| Place | What it is | Who can see it |
|---|---|---|
| Working tree | The files on disk that are being edited now | Only that machine |
| Local repository | The history (commits) in `.git/` on that machine | Only that machine |
| Remote repository | The shared copy on GitHub (`rhope-ops/no-more-beyond`) | Everyone with access |

Agents work in cloud containers. A container's working tree and local repository are deleted when the session
ends, so work that is not pushed is lost. That is why every session must commit and push before it stops.

## The commands

- **Commit**: saves a snapshot of the staged changes into local history. Each commit has an ID (hash), a parent,
  a message and an author. Nobody else sees it until it is pushed.
- **Checkout / switch**: changes which branch or commit the working tree shows. It makes no new history; git
  rewrites the files on disk to match. Checking out a commit directly ("detached HEAD") makes new commits easy to lose.
- **Merge**: joins one branch's history into another. If the target has no new commits, git moves its pointer
  forward ("fast-forward", no new commit). If both have new commits, git makes a merge commit with two parents. If
  both changed the same lines, someone must resolve the conflict by hand.
- **Push**: sends local commits to GitHub. **Fetch**: downloads GitHub's commits without changing files.
  **Pull**: fetch, then merge.

| Command | New history? | Changes files on disk? | Changes GitHub? |
|---|---|---|---|
| commit | Yes (1 commit) | No | No |
| checkout | No | Yes | No |
| merge | Sometimes (merge commit) | Yes | No |
| push | No | No | Yes |
| fetch | No | No | No |
| pull | Sometimes | Yes | No |

## Points that people often confuse

- "Local checkout" can mean the checkout command or the whole local clone. A clone has the full history.
- Commit is not save-to-server. Only push puts work on GitHub.
- **Rebase** replays commits on top of another branch and gives them new IDs. **This repo does not rebase**: on
  2026-10-30 a force-push after a bad merge rewrote `main`. Branches here are updated by merging, and force-pushes to
  `main` are blocked on GitHub. The only exception is an agent's own merged branch (`.claude/skills/deliver/PROJECT.md` "Git safety").
- Pull merges at once. To look first: `git fetch origin`, then `git log HEAD..origin/main`.

## How work moves in this repo

| Branch | Who | What happens to it |
|---|---|---|
| `main` | everyone reads it | The source of truth; every artifact must match it |
| `claude/<name>` | a Claude session | Merged by that session at its end (code and docs without asking; deploys and design/visual/audio changes after your yes) |
| `cc/<topic>` | a Sonnet worker, in its own worktree | Reviewed by a fresh reviewer and the orchestrator, then merged |
| `gpt/<topic>` | GPT (paused) | Reviewed and merged by Claude |

A worktree is a second folder with its own checkout of the same repository, so two agents never edit the same
files on disk. Workers get one automatically (`isolation: "worktree"`).

To see what is not on `main` yet: `python3 tools/branches.py`. MERGED and IN-MAIN branches are safe to delete.
