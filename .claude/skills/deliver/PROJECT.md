# Deliver: what No More Beyond adds

Read with `.claude/skills/deliver/SKILL.md`; this file wins over it (AGENTS.md "Kit files"). Moved word for word from the old AGENTS.md and CLAUDE.md by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md); only file pointers changed.

## Git safety
On 2026-10-30 a force-push rewrote `main` after a bad merge. GitHub now blocks force-pushes to `main`. Other agents' work lives on shared branches, so:
- Never force-push `main` or another agent's branch, and never rebase, amend or reset commits that someone else may have pulled. Update a branch by merging. If a push is rejected, `git pull origin <branch>` (merge) and push again; if that fails, stop and write the problem in your `docs/status/<topic>.md` file ("Current task" in `.claude/skills/handoff/PROJECT.md`).
- No exceptions (the Administrator, 2026-11-10): to reuse work after a merge, create a new branch; do not reset and force-push an old one. `.claude/settings.json` blocks the common force-push forms for Claude Code; the rule covers every form.
- Before merging into `main`, confirm `git merge-base --is-ancestor origin/main HEAD`.
- Delete a remote branch when all its work is on main (`python3 tools/branches.py`: MERGED or IN-MAIN), stale ones included; never one with unmerged work: list it for the Administrator with a recommendation (the Administrator, 2026-11-13).
- The kit hook `scripts/git-hooks/pre-push` now does what `tools/git-hooks/pre-push` did (AGENTS.md "Git history").

## Who pushes where
- **Claude** (claude.ai or Claude Code) merges its own work to `main` at the end of every session (the Administrator, Nov 8) through a pull request (the Administrator, 2026-11-13): checks, a fresh review, a merge commit, then the artifacts. Code, tools and docs merge without asking only as step 4 below says (a fresh review, not a self-review, with no MAJOR finding, and a change that is not lane C in AGENTS.md "Delivery"); deploys and design/visual/audio changes wait for the Administrator's yes. Steps: "Finish every session" below.

## Finish every session (the Administrator, Nov 8)
A session is not done until its work is on `main` (or waits for the Administrator's answer, step 3) and every artifact it changed matches `main`. Before the last reply:
1. **Commit and push** everything that passes. Uncommitted work is lost when the container ends.
2. **Check**: `scripts/check.sh` (it runs `python3 tools/check.py --base origin/main` through `scripts/check.local.sh`).
3. **Review** (it covers the head commit you merge; a fix after a review gets its own review): a fresh reviewer that gets only the diff (`git diff origin/main...HEAD`) and the brief, not your conclusions. Claude Code: the `nmb-reviewer` subagent (model per `.claude/skills/delegate/PROJECT.md` routing table). claude.ai: review it yourself and label the result "self-review"; a self-review makes the merge lane C: ask the Administrator (AGENTS.md "Fresh review"). Fix MAJOR findings, then check again. The routing row for a routine review (sonnet) waits for the Administrator's decision; until then the kit default "Fresh review" applies (a model tier no lower than the author's; `.claude/skills/delegate/PROJECT.md`).
4. **Merge** your branch into `main` through a pull request (merge commit; "Git safety" below), then republish from `main` each artifact whose source changed ("Artifacts" below). An artifact published from a branch means that branch merges in the same session.
   - **Merge without asking**: code, tools, tests, docs, previews whose look did not change, when a fresh review (not a self-review) found no MAJOR finding and the change is not lane C (AGENTS.md "Delivery").
   - **Ask the Administrator first** (report the review, then one question: Merge / Hold / Change first): a game deploy (`.claude/skills/deploy/SKILL.md`); a visual, art or audio change (art-lane files in `.claude/skills/delegate/PROJECT.md`, `GAME.art`/`palette`/`music`/`sfx`, a preview's look); any [OPEN] or [APPROVED]-wording change in `docs/design.md`. One answer covers the merge, the artifacts and the deploy.
   - **Hold** when (a) the Administrator said hold, (b) the work is one of two or more alternatives he must choose between, (c) checks fail and you cannot fix them, or (d) the Administrator did not answer the question. A held branch is pushed and gets `docs/status/<topic>.md` with the line `AWAITING MERGE OK: <branch> — <what to decide>`; the next session asks again.
5. **Status**: create, update or delete your `docs/status/<topic>.md`; set master-plan rows. Merge and push again if this changed files.
6. **Confirm**: `python3 tools/branches.py --session` prints SESSION DONE, or HELD with the status line from step 4.
7. **Close report** to the Administrator: the end-of-turn summary in the Administrator's personal preferences (Decide, Copy, Resume prompt, then the table). Put the commits and the merge commit on main in the Status row, and add an Artifacts row (name, old → new version) (the Administrator, 2026-11-10).
Near the usage cap, do steps 1, 4, 5 and 7 first with what passes. In Claude Code a Stop hook (`.claude/settings.json`) blocks the first stop while work is uncommitted, unpushed, or off `main` without an `AWAITING MERGE OK` line. Git terms for the Administrator: `docs/git-basics.md`.

## Artifacts (claude.ai; Claude only)
Source → artifact (republish when the source changes on `main`): `previews/node-previewer.html` → Node Previewer (then `tools/node_field.py`; `node-field.html` ships with the game) · `previews/tuner/**`, `previews/card-editor/**` → Omniversal Tuner (`tools/build_tuner.py`) · `tools/music/build_desk.py` output → Music Studio · game files `index.html` loads → Game (deploy skill).
Card Editor: inside the Omniversal Tuner (Cards section; db `cards` there; old https://claude.ai/artifact/JkGapn3T6BUoDoqzxrJjzn is retired) · Omniversal Tuner https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn (visuals, SFX, game values, menus, cards; db `items`, `snapshots`, `notes`, `cards`; replaces the Visual Tuner https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj, whose db was empty) · Music Studio https://claude.ai/artifact/EaZyg5t7sNsiAr4jSeeWBV (formerly Music Desk; music only) · Game https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx · Node Previewer https://claude.ai/artifact/NGzBxqkgAiwQsjdjpx1Cqn. Older `claude.ai/code/artifact/<uuid>` links name the same artifacts.

## Environment limits
- Pushing tags and editing GitHub releases is blocked; the Administrator does those.
- Deploy = republish the game artifact; only Claude can (`.claude/skills/deploy/SKILL.md`).
