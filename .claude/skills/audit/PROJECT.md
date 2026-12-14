# Audit: what No More Beyond adds

Read with the `audit` skill (plugin `anthropic-skills:audit`); this file wins over it (AGENTS.md "Skills"). Source: the Administrator, 2026-11-13.

- When: every 14 days or 30 commits to main, whichever comes first; before a release; and when a timed operation is 25% slower than its baseline (the Administrator 1A, 2026-11-13; per-repo values in `.check`: `audit-every-commits: 30`, and the `max_slowdown` of each timing in `.check.state.json`). Report each number before and after.
- Report: write the dated bloat-audit summary under `docs/audit/` (`.claude/skills/handoff/PROJECT.md` "Handoff"), not under docs/reviews/.
- Timings in `.check.state.json` compare only on this machine type: Claude Code cloud container, 4 vCPU Intel Xeon 2.10 GHz, 15 GB RAM (the `machine` value of the old `.bloat-audit.json`, which the settings migration dropped).

## The archive step (kept from the repo copy of 2026-12-14; the plugin skill has no such section)

Item 16 in Step 2 finds the candidates; this step archives them. Run it when the check-in says ARCHIVE DUE and the Maintainer says yes. ARCHIVE DUE prints when the archivable files reach 20 files or 200 KB (decimal KB; code: `archive_due` in `scripts/bloat_check_files.py`). The total size of docs/reviews/ does not count: files that a check reads stay there.

The retention schedule (the Maintainer, 2026-11-25; source: the kit's archival inventory report of 2026-11-25 in its docs/reviews folder):

| File class | Archive when | Test |
|---|---|---|
| Plan (`*-plan.md`) | 7 days after it closes (a release row in CHANGELOG, or every box checked and the handoff does not name it) | script: the boxes, a live link, the age (7 days after the last change of the plan and of the handoff); person: a release row in CHANGELOG |
| Plan evidence (worker reports, coverage list, briefs, prompts, plan handoff) | with its plan; a coverage list stays while check.sh runs it | person |
| Audit reports (per repo and parent) | when the open questions of the parent close, or at the next audit of the same scope; keep the last audit in `.check.state.json` "audit" | person |
| Test fixtures and one-off notes (folders) | 14 days after they are added, if no live file links them | script |
| Handoff archives (`*-kit-handoff-archive.md`) | the older ones; keep the newest | script (the handoff links the newest) |
| Conflict and debt records | keep until phase 3 of the archival plan decides whether the gate needs records for merged hashes | script (its `rule-conflict-check:` or `debt-check:` line); person: a record with no such line |
| DECISIONS, LOG, CHANGELOG, scripts, skills, instruction files, docs outside docs/reviews/ | never | script (not in docs/reviews/; docs/reviews/README.md is kept) |

Exceptions, always kept: a plan that is open and approved, a file that a check reads (a `rule-conflict-check:` or `debt-check:` line, a `*-coverage.md` list, the fixed paths of the checks), and a conflict or debt record. A live link is a link from a tracked file outside docs/reviews/, DECISIONS.md, LOG.md and CHANGELOG.md, or from an open plan in docs/reviews/.

The script (`archivable` in `scripts/bloat_check_files.py`) makes these tests: the age, a live link, a check reads the file, and a plan with a checked box and no open box (`[ ]`, `[~`) is closed. It counts a plan with no box as open, and a shallow clone as age unknown. The script cannot make the person tests, so its count is an upper bound: the dry run removes the files that fail a person test. The 7 days of a plan also count from the last change of the handoff, so in a repo whose handoff changes each week the script seldom lists a plan: a person adds a closed plan to the dry run by the close tests of the schedule (a release row, or every box checked and the handoff does not name it), 7 days after the close. A person makes these tests: a plan closed by a release row in CHANGELOG, the evidence of a closed plan, that a candidate is not the evidence of an open plan (an open plan does not always link its evidence), the close of an audit report, and a coverage list that check.sh no longer runs.

1. Make the list: the units that pass every test, with path, bytes and reason. This is the dry run: change no file. Send the list and the totals (files, bytes) to the Maintainer.
2. For each file, record the last commit on main before you delete it: `git log -1 --format=%H origin/main -- <path>`.
3. Add one row for each file to the archive index, docs/reviews/archive-index.md: path, the link `https://github.com/<owner>/<repo>/blob/<sha>/<path>`, the date, the reason. Make the file if it is not there.
4. Delete the files with `git rm`. In each kept file that links a deleted file, change the link to its row in the index.
5. Prove it in the pull request: `scripts/check.sh` passes, 0 broken links, `git cat-file -e <sha>:<path>` passes for each row, the files and bytes before and after, and one restore: `git show <sha>:<path> > <path>`, then delete that file again.
