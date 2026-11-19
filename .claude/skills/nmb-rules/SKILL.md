---
name: nmb-rules
description: Use before you change game code, tools, docs/design.md, art, audio, cards or music in No More Beyond: sources of truth, FPS first, invariants, code and tool rules.
---

# No More Beyond: game and tool rules

Moved word for word from the old CLAUDE.md by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md); AGENTS.md "Project rules" points here. Background and decisions gotten wrong before: `docs/claude-context.md`.

## Sources of truth
- `CODEMAP.md`: where each system lives. `card-art.js` is huge; search it, don't read it whole.
- `docs/design.md`: gameplay rules, tagged [BUILT], [APPROVED] or [OPEN]. Implement [APPROVED]; raise [OPEN] items with options instead of deciding them. If code and design.md disagree, report it rather than picking one.
- Card Editor → `data/cards.json`: card names, text and per-rank values. Never invent card numbers in code; flag placeholders in the design.md register.
- Omniversal Tuner visuals and the approved references (`previews/art-style.html`, the Xenoform Relic card): match them, don't reinterpret.

## Constraints
- **FPS first.** Every new weapon, effect, enemy or object is pooled, bounded and profiled (in-game Shift+P panel, `tools/drawprof.py`) before it ships. Cut visual fidelity before frame rate.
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
Check `tools/README.md` before writing a script; extend a tool with a flag rather than copy it. Each tool's docstring has usage; `python3 tools/check.py --lint` fails if a tool is missing from that table.

## Procedures (skills; in claude.ai, read the file)
- "sync cards" → `.claude/skills/sync-cards/SKILL.md`
- "sync tuner" or "sync visuals" → `.claude/skills/sync-tuner/SKILL.md`
- deploy → `.claude/skills/deploy/SKILL.md`
- delegating to a Sonnet worker or the cloud lane → `.claude/skills/write-brief/SKILL.md`; rules in `.claude/skills/delegate/PROJECT.md`; worker definition `.claude/agents/nmb-worker.md`
- reviewing or merging another agent's branch → `.claude/skills/review-merge/SKILL.md`
