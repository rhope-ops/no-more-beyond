# Lessons learned: NMB sessions of 2026-12-11 and 2026-12-12

For the next agent (Antigravity). Each lesson: what happened, what it cost, the cause, and what to do. Evidence: git history on main, the PRs named, and the Claude session log of the coordinator "NMB · Lag fix and probe look · 2026-12-12".

## A. The top lessons (most time lost first)

1. **Do not put a change that alters what the player sees into the live game before the features that justify it exist, and never before the Administrator compares in-game screenshots with the approved reference.**
   - What happened: S1 (#95, 2026-12-11) turned M2.5 on in the live game before S2 (player core), S4 (visuals) and S5 (events) existed. M2.5 replaces the probe models with a 64k swarm of tiny diamonds (R62) and one marker per grid cell when zoomed out (R61). The Blend look (#104) was then built as a recolor of those diamonds. The "512k probes" bench measured diamonds drawn, not a styled probe a player sees. On 2026-12-12 07:35 CST the Administrator opened the game and saw colored squares and diamonds, no probes, and heavy lag: "I APPROVED A MASSIVE PROBE VISUAL OVERHAUL WITH NEW STYLES. IF THERE'S NO PROBES BUT JUST \"1\" ICON PER CELL, THERE'S A CLEAR DISCONNECT." Fix: #111 (M2.5 off, old probes back, M2.5 saves backed up), #114 (probes rebuilt to match the preview; the Administrator: "looks correct."), #117 (M2.5 on again). About 75 minutes plus a pause of both lanes.
   - Do: a probe-count or performance claim names the zoom level and the drawing it was measured with. Before any visual change goes live: in-game screenshots at Close, Basin and Far next to the approved preview, and the Administrator's yes (this is now the "visual gate" decision of 2026-12-12). State what a PR does NOT do (Blend was presented as "rings and territory" with no warning that it was not the probe overhaul).

2. **Test the page the player opens, with an old save and a fresh game, before every publish.**
   - What happened: the game published at 05:54 CST started at window ~60 and chained card drafts without end (offline catch-up granted up to 60 windows and 5 queued drafts). The Administrator found it at 06:08: "that artifact is bugged. it starts on window 60? and doesn't let me play the game. just endlessly select cards." Fix: #106 and #107 (cap catch-up to 1 window, pause sim while the tab is hidden, keep at most 1 queued draft). About 70 minutes.
   - Do: before a publish, headless-load the file with a save that is 10 hours old and with a fresh game; assert the window count, the draft queue, 0 console errors, and that the Esc menu opens.

3. **Publish only what the Administrator cleared for publish.**
   - What happened: a republish included Blend #104, which the Administrator had said to keep unpublished. The Administrator chose to keep it, but it was a miss.
   - Do: before a publish, list the commits since the last published version (`git log <last published commit>..main`) and check each against the decisions.

4. **Build the one-file bundle on every PR that adds or renames a module.**
   - What happened: S2 (#105) added `src/sim/m25_player.js`. No check builds the bundle, so main could not build the playable page after the merge. The fix for that then showed a second break: two modules declared the same top-level `const BIT_AIRBORNE`/`BIT_CHAIN`, and the flat bundle threw "Identifier 'BIT_AIRBORNE' has already been declared" at load. The republish of the game stopped for about 2 hours.
   - Cause: the dev page loads ES modules (each module has its own scope), but `tools/build_v2_bundle.py` joins them into one script (one scope). Code that works in dev can break in the bundle. CI does not run the bundle build.
   - Do: after any change in `src/` imports, run `python3 tools/build_v2_bundle.py --out /tmp/b.html` and the headless check (`headless_check.py` in this folder) before you ask for review. Never declare a top-level `const`, `let` or `class` with a name another bundled module already uses: export it once and import it. Suggest to the Administrator that the bundle build and a load check become a CI step (a guard-file change: only the Administrator can approve it).

5. **Two PRs that pass alone can break main together. Re-run the browser tests on main after each merge.**
   - What happened: #117 (M2.5 on in live) and #105 (S2) merged one after the other. The S2 browser test patched the catalog text `m25Live: false,` and failed on main with "catalog flag text changed" once #117 made it `true`. Two lanes then made two fixes for the same test (#119 and #120).
   - Cause: tests that patch source text are brittle; CI ran on each PR against its own base, not on the merged result; lanes did not see each other's fixes.
   - Do: before you merge a PR whose base is behind main, merge main into it and let CI run again. Do not write tests that string-patch source files; read the real flag. Before you open a fix PR, list open PRs that touch the same file.

6. **Do not flip a live flag twice in a day without the Administrator playing it first.**
   - What happened: M2.5 was turned off in the live game (561a2e7, with a save-backup path), then turned on again by #117 a few hours later. Each flip needed code, tests (`tests/live_loop.test.mjs`, `tests/live_entry_visual_e2e.py`), a review and a rebuild.
   - Do: ask the Administrator the end state once ("off until I play it" vs "on"), and build only that.

7. **Background jobs: always give them a timeout and their own log, and check CPU before you wait.**
   - What happened: `python3 tools/build_v2_bundle.py --verify` (it also runs a 108-test e2e suite) ran in a chained shell command with S2/S3 node tests. It moved to the background after 600 s, wrote nothing, and its processes showed 0:00 CPU. It was stuck, and the work waited on it.
   - Do: run long checks one at a time as `timeout 900 <cmd> > <log> 2>&1`. If the log is empty and CPU is 0 after 2 minutes, stop it and run the parts one by one.

8. **Keep reports to the Administrator short. No "how to undo" tables.**
   - What happened: each turn ended with a large status table and a "Fix action / Why / How the Administrator undoes it" table. The Administrator said: "you're spamming shit every turn that's annihilating context. be concise and stop telling me how to undo shit".
   - Do: report only when something merged, failed, or needs the Administrator. One status line, then questions (in a dialog, 2–4 options, recommendation first). Evidence goes in the PR body, not in chat.

9. **One owner per file area; tell lanes when their work is replaced.**
   - What happened: PR #98 was owned by an archived session; its work had to be moved to #113 and #98 closed. #120 (Sim lane) and #119 (coordinator) fix the same test.
   - Do: before you start work, list open PRs and the files they touch (`gh api repos/rhope-ops/no-more-beyond/pulls?state=open`, then `.../pulls/<N>/files`). If a PR's owner is gone, move its commits to a new PR of yours and close the old one with a link.

10. **A fresh review covers one exact head. Any later commit needs a new review.**
   - What happened: the review of #119 at `a343f82` found the bundle MAJOR. The fix `e5182b5` is not reviewed yet. A merge of a main-only update keeps the review valid only when the code diff does not change.
   - Do: always merge with `-f sha=<reviewed head>` so the API refuses a different head.

11. **CI `browser` is red by design on one row. Read the failing row names; do not read "red" as "broken" or as "fine".**
   - What happened: `V4-SWARM-64K-QUARRY` fails on every PR (CI Low tier cap 16,384 < 65,535) until S4. Other real failures could hide behind it, and `browser.yml` stops at the first failing test file.
   - Do: open the job log and list every failing row. Merge only when V4 is the only one.

12. **Long checks: run them in the background with a log, never as a foreground wait loop.**
   - What happened: `build_v2_bundle.py --verify` ran 10+ minutes in the foreground (T4-PARITY-5BOT is slow) and the Administrator stopped it; foreground until-loops that waited for CI were stopped 4 more times (05:50, 06:00, 07:22, 07:35 CST). A Playwright repro script hung for 15+ minutes. About 90 minutes in total with lesson 7.
   - Do: every Playwright probe has hard timeouts and prints as it goes. Wait for CI through notifications or one short status read, not a loop.

13. **Run perf rows alone.** T4-PERF-65K failed (p99 4.08 ms > 2 ms) while other browser jobs ran at the same time, and passed 3 of 3 alone.

14. **A new regression test must fail on the old head before you trust it.**
   - What happened: one new test crashed (a `None` cap) instead of failing on main; another passed on the old head because the game was in Introspection, not Accumulation; reviews of #107 and #108 found real bugs after "tests pass" (a trim that ran before the offline simulation; Esc in Settings with a focused slider; a HUD button that wrapped the row and hid 5 buttons). Each fix and re-review cost 10–20 minutes.
   - Do: run each new test on main first and see an explicit FAIL line; take desktop screenshots of HUD changes before you open the PR.

15. **Merge in a fixed order; merge main into the next PR right before its final review.** PR #105 fell behind main 4 times in 30 minutes (each merge of another PR forced a new merge of main, a new CI run and a new review).

16. **Do not wait on a CI runner that is offline.** logs PR #91 waited more than 1 hour on an offline self-hosted runner; a merge by API was correctly refused. Record the log row another way (AGENTS.md "Project log" fallback) and move on.

17. **Check before you state what was or was not measured.** A claim "512k was never shown on a GPU" was wrong (a 521,034-probe bench exists in `docs/reviews/2026-12-11-probe-budget-gpu.md`). A no-op command was reported as a rule breach. Read the docs first.

18. **Show first, then ask.** A merge question about Blend #104 was asked before the Administrator saw in-game shots; the Administrator asked for an explanation instead of an answer.

19. **No mobile work.** The Administrator (07:22 CST): "don't optimize the game for phones. don't even worry about mobile." A phone-layout finding cost a rework. It is a recorded decision.

20. **Size caps: screenshots under 500 KB (resize before commit); `docs/NEXT_PROMPT.md` under the session-load cap (about 5,500 tokens, 40 lines).** Each miss cost one rework cycle.

21. **Before you archive a session, make it push and report a clean tree.** 3 stale sessions reported `unpushed_work: true`; checking them cost time.

22. **Too many notifications cost turns.** One hourly task per lane plus a coordinator task and PR subscriptions gave 16 queued notifications at once. Unsubscribe from a PR after it merges; keep one coordinator check.

23. **A goal that spans days needs an exit condition.** A Stop hook held the turn open 7 times on a multi-day goal; each refusal produced long status text.

## B. Process lessons

24. **Read the decisions before you build.** `docs/DECISIONS.md` holds every decision of the Administrator with its scope. Search it before you change an approved value, look or order. The visual gate (screenshots next to the approved preview, then the Administrator's yes) applies to every visual change.
25. **Ask all questions in one round, early.** Each separate question cost a round trip of minutes to hours. Phase C cannot start before Q0–Q14 are answered; ask them while M2.5 work runs, not after.
26. **"Done" means a player can reach it in the live game.** A module with unit tests is not done (decision 2A). Check each feature from `v2.html` → `src/main.js`, with the M2.5 flag as it is in live.
27. **Provisional values are not decisions.** S2 and S3 contain PROVISIONAL numbers (Avatar cost, FC radius, assembly rate, phage costs). They are listed in `docs/status/m25-expansion.md` and `docs/handoff-history.md`. Do not treat them as approved; list them for the Administrator at the end of a stage.
28. **Node test files run in no CI lane.** `tests/*.test.mjs` run only by hand. After a change, run every node test that imports the changed module (`grep -l <module> tests/*.mjs`).
29. **Republish after every merge that changes the game, or the Administrator plays an old build.** The game artifact is now 3 merges behind main (#114, #117, #105). The publish needs a Claude session (claude-artifacts tools); plan for it.
30. **Keep handoff state in the repo, not in chat.** `docs/NEXT_PROMPT.md` (40 lines max) points to the current handoff; one status file per workstream in `docs/status/`.

## C. Technical facts that cost time to find

- Bundle: `tools/build_v2_bundle.py` has `BUNDLE_ORDER`; it must list every module in import order. It fails with "BUNDLE_ORDER drifted ... missing=[...]" when a module is new. Duplicate top-level `function` declarations (`clamp`, `esc`) are allowed; duplicate `const`/`let`/`class` break the page.
- The swarm packed-word bits (`BIT_AIRBORNE = 0x00800000`, `BIT_CHAIN = 0x08000000`) live in `src/sim/m25_chains.js` after #119; the layout is in `src/sim/swarm64k.js`.
- `GAME.m25Live` (`src/catalog.js`) sets M2.5 for new worlds through `liveWorldConfig`; a config with an explicit `m25` wins; saves keep their own flag; New Game in the Esc menu starts a world with the live flag. While `m25Live` is false, `src/main.js` backs up M2.5 saves at boot.
- Headless Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL; `window.__nmb.getEngine()` exposes the engine for checks.
- A fresh checkout needs `scripts/check.sh --kit-install` before checks and pushes.
- The pre-push hook (`scripts/git-hooks/pre-push`, via `core.hooksPath`) runs the fast lane and the content check on every push; do not run them by hand first, and never use `--no-verify`.
- The repo is public: PR Actions (`checks`, `browser`) run on PRs only, never on push.
- Python Playwright is not installed in a fresh container: `pip install playwright==1.63.0 pillow==13.0.0` (the CI pins) before the first `scripts/check.sh`, else it reports CHECK FAIL with `ModuleNotFoundError`.
- A new git worktree needs its own `scripts/check.sh --kit-install`, else the pre-push hook fails.
- `offsetParent` is null for fixed-position dialogs; check `!el.hidden` and the computed `display` instead.
- In this Claude container a foreground command stops after 600 s and moves to the background with an empty output; Antigravity may have other limits, but use `timeout` and a log anyway.

## D. Suggested rule for the Administrator (not approved, not in AGENTS.md)

"A feature that changes what the player sees goes live only after the Administrator compares in-game screenshots with the approved reference; a probe-count claim names the zoom and the drawing it was measured with." Only the Administrator can add it (AGENTS.md "Rule text").
