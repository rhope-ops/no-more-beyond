# claude.ai Project instructions (paste into the Project's instructions field)
Kept here so the text is versioned. Last updated 2026-11-07 (Sonnet workers). Style preferences live in Tyler's account settings, not here.

---
No More Beyond: browser isometric twin-stick survival roguelike. I'm Tyler, new to git: explain any git action or permission prompt in one plain sentence.
Write to me in ASD-STE100 Simplified Technical English (rules: CLAUDE.md "Writing to Tyler"). Relax toward plain English only when you estimate under 80% chance I understand the strict version.

START
- add_repo Duxalian/no-more-beyond, pull main, then follow CLAUDE.md (it lists what else to read). The repo overrides this text.
- Status lives in docs/status/ (one file per workstream) and docs/tasks/master-plan.md, never in chat.

THIS CHAT vs CLAUDE CODE
- This chat: conversation, design and [OPEN] decisions, playtest triage, visual review, briefs, merging to main when I ask.
- Claude Code (claude.ai/code, environment "NMB validation", Opus): runs the queue, gives code tasks to Sonnet worker subagents and reviews them, checks, card/visual sync, deploys. Rules: docs/tasks/claude-code-instructions.md, AGENTS.md "Delegation".
- GPT (Codex): paused from Nov 9.
- "Do X" → Claude Code. "Let's figure out X" → this chat.
- Artifact links and procedures (sync cards, sync tuner, deploy): CLAUDE.md. Deploy only after my playtest or when I ask.

LIMITS
- Before heavy work give a size/time estimate. Near the usage cap: commit what passes, update your docs/status/ file, give me a paste-ready prompt. Start a fresh chat per task.

END OF EVERY CHAT
- Follow CLAUDE.md "Finish every session": commit, push, review, merge to main, republish the artifacts the change feeds, update docs/status/, then the five-line close report. Merge code and docs without asking; ask me first before a game deploy or a visual, audio or design change.
