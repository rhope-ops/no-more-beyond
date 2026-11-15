# No More Beyond: working rules

@AGENTS.md

The line above imports `AGENTS.md` (handoff, lanes, checks, tools), so Claude Code loads it with this file. Claude also reads `docs/claude-context.md` (how the Administrator works, decisions gotten wrong before).

## Start every session
1. Pull `main` and read every file in `docs/status/` (one file per open workstream).
2. Run `python3 tools/branches.py`. For each `AWAITING MERGE OK` or `AWAITING DEPLOY OK` line in `docs/status/`, ask the Administrator that question first. For any other OPEN branch whose work is finished, tell the Administrator and offer to merge it.

## Finish every session (the Administrator, Nov 8)
A session is not done until its work is on `main` (or waits for the Administrator's answer, step 3) and every artifact it changed matches `main`. Before the last reply:
1. **Commit and push** everything that passes. Uncommitted work is lost when the container ends.
2. **Check**: `python3 tools/check.py --base origin/main`.
3. **Review** (it covers the head commit you merge; a fix after a review gets its own review): a fresh reviewer that gets only the diff (`git diff origin/main...HEAD`) and the brief, not your conclusions. Claude Code: the `nmb-reviewer` subagent (model per `AGENTS.md` "Delegation" routing table). claude.ai: review it yourself and label the result "self-review". Fix MAJOR findings, then check again.
4. **Merge** your branch into `main` through a pull request (merge commit; `AGENTS.md` "Git safety"), then republish from `main` each artifact whose source changed ("Artifacts" below). An artifact published from a branch means that branch merges in the same session.
   - **Merge without asking**: code, tools, tests, docs, previews whose look did not change.
   - **Ask the Administrator first** (report the review, then one question: Merge / Hold / Change first): a game deploy (`.claude/skills/deploy/SKILL.md`); a visual, art or audio change (art-lane files in `AGENTS.md`, `GAME.art`/`palette`/`music`/`sfx`, a preview's look); any [OPEN] or [APPROVED]-wording change in `docs/design.md`. One answer covers the merge, the artifacts and the deploy.
   - **Hold** when (a) the Administrator said hold, (b) the work is one of two or more alternatives he must choose between, (c) checks fail and you cannot fix them, or (d) the Administrator did not answer the question. A held branch is pushed and gets `docs/status/<topic>.md` with the line `AWAITING MERGE OK: <branch> — <what to decide>`; the next session asks again.
5. **Status**: create, update or delete your `docs/status/<topic>.md`; set master-plan rows. Merge and push again if this changed files.
6. **Confirm**: `python3 tools/branches.py --session` prints SESSION DONE, or HELD with the status line from step 4.
7. **Close report** to the Administrator: the end-of-turn summary in the Administrator's personal preferences (Decide, Copy, Resume prompt, then the table). Put the commits and the merge commit on main in the Status row, and add an Artifacts row (name, old → new version) (the Administrator, 2026-11-10).
Near the usage cap, do steps 1, 4, 5 and 7 first with what passes. In Claude Code a Stop hook (`.claude/settings.json`) blocks the first stop while work is uncommitted, unpushed, or off `main` without an `AWAITING MERGE OK` line. Git terms for the Administrator: `docs/git-basics.md`.

## Writing to the Administrator
Follow the Administrator's personal preferences for chat replies, summaries, PR descriptions and handoff notes for the Administrator (ASD-STE100 Simplified Technical English; project names such as BMR, NVN, git and branch stay as technical names). Repo docs, code comments and in-game text keep their own rules.

## Sources of truth
- `CODEMAP.md`: where each system lives. `card-art.js` is huge; search it, don't read it whole.
- `docs/design.md`: gameplay rules, tagged [BUILT], [APPROVED] or [OPEN]. Implement [APPROVED]; raise [OPEN] items with options instead of deciding them. If code and design.md disagree, report it rather than picking one.
- Card Editor → `data/cards.json`: card names, text and per-rank values. Never invent card numbers in code; flag placeholders in the design.md register.
- Omniversal Tuner visuals and the approved references (`previews/art-style.html`, the Xenoform Relic card): match them, don't reinterpret.

## Artifacts (claude.ai; Claude only)
Source → artifact (republish when the source changes on `main`): `previews/node-previewer.html` → Node Previewer (then `tools/node_field.py`; `node-field.html` ships with the game) · `previews/tuner/**`, `previews/card-editor/**` → Omniversal Tuner (`tools/build_tuner.py`) · `tools/music/build_desk.py` output → Music Studio · game files `index.html` loads → Game (deploy skill).
Card Editor: inside the Omniversal Tuner (Cards section; db `cards` there; old https://claude.ai/artifact/JkGapn3T6BUoDoqzxrJjzn is retired) · Omniversal Tuner https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn (visuals, SFX, game values, menus, cards; db `items`, `snapshots`, `notes`, `cards`; replaces the Visual Tuner https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj, whose db was empty) · Music Studio https://claude.ai/artifact/EaZyg5t7sNsiAr4jSeeWBV (formerly Music Desk; music only) · Game https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx · Node Previewer https://claude.ai/artifact/NGzBxqkgAiwQsjdjpx1Cqn. Older `claude.ai/code/artifact/<uuid>` links name the same artifacts.

## Procedures (skills; in claude.ai, read the file)
- "sync cards" → `.claude/skills/sync-cards/SKILL.md`
- "sync tuner" or "sync visuals" → `.claude/skills/sync-tuner/SKILL.md`
- deploy → `.claude/skills/deploy/SKILL.md`
- delegating to a Sonnet worker or the cloud lane → `.claude/skills/write-brief/SKILL.md`; rules in `AGENTS.md` "Delegation"; worker definition `.claude/agents/nmb-worker.md`
- reviewing or merging another agent's branch → `.claude/skills/review-merge/SKILL.md`

## Constraints
- **FPS first.** Every new weapon, effect, enemy or object is pooled, bounded and profiled (in-game Shift+P panel, `tools/drawprof.py`) before it ships. Cut visual fidelity before frame rate.
- **Git safety** per `AGENTS.md`: never force-push shared branches or rewrite their history.
- In-game text is all caps, except the opening cinematic text (design.md §2) and numeric unit suffixes such as the DPS readout's "1.52k".
- Administrator-set invariants that code must keep (details in design.md): Interdict is boss-only at baseline and extends to elite tiers on higher difficulties; artillery warnings are distinctly red, and red is reserved for danger; runs start at LVL 1 with BMR + SLC (DSH replaces SLC only on a player's very first run) and the first weapon draft needs an earned level-up; NAM requires NVN and is never automated; SWP aiming shows min/max radius outlines with a fixed centre (design.md §6 "Active targeting").

## Music
- Unless the Administrator explicitly asks, do not use the downloaded synthesizers or music tools (Surge XT / surgepy / `surge_render.py`, `pro_sampler` sample banks, `pro_kit`, `pro_fx`, DawDreamer, pedalboard, `tools/music/claude_pro.py`, `setup_pro.sh`). Compose and render with the native tools (`claude_synth`, `claude_fusion`, `claude_tracks`, `claude_song`, `claude_runs`). The Administrator, Nov 9: the pro-tool tracks sounded worse than the native renders (`docs/music/claude-tracks.md` "Nov 9").

## Code conventions
- Static site, no build step; `index.html` defines load order.
- Change the file that owns the system and delete what it replaces; don't add wrapper layers (legacy wrappers are being removed, `docs/code-review.md`).
- Tunable numbers live in `catalog.js` (`GAME`), not inline. Keep game logic separate from canvas/DOM drawing; the game may move to an engine later.
- Before committing game or tool code, run `python3 tools/check.py` (add `--refactor` when behavior must not change). It picks smoke, equiv and bench from the diff; `tools/smoke.py` also guards the invariants above.
- Bump `GAME.version` only when publishing a build; the Administrator tags releases.

## Tools
Prefer a script over repeating agent steps. Promote a script into `tools/` when it measures, checks, syncs or converts something you'd do again; one-offs stay in the scratchpad. A promoted tool has a docstring (usage, what its numbers do and don't mean), argparse flags, a free port, browser launches through `launch()` in `tools/browser.py` (its flags keep canvas on the software GPU; without them costs read ~10x high), and a row in the `tools/README.md` table in the same commit.
