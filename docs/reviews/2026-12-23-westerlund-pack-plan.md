# Plan: packed copy of the Westerlund page (2026-12-23)

Problem: the artifact holds 508 files; the limit is 512. The page loads hundreds of small code files.
Aim: a copy for the artifact with 120 or fewer code files that starts faster. The source and local use stay as they are.

Designs, simplest first:
1. No tool, join files by hand or script. Not possible: module scope, name clashes, import order. No.
2. esbuild --splitting. Measured: 372 output files, because each `import(`./x-${f}.js`)` target is an entry.
   esbuild has no manual chunk groups, so the sources of the copy would need a rewrite. No.
3. Rollup with `output.manualChunks` and @rollup/plugin-dynamic-import-vars. Groups without a source rewrite. CHOSEN.

Tool: `node previews/westerlund/pack-page.mjs <folder with rollup> <out folder>`; Rollup 5.2.1 in a temporary folder.
After the plan review (3 build errors, start too big, 139 files) these rules replace the first ones:
- No plugin. The tool rewrites each `import(`./x-${f}.js`)` form in the copy to the list of its files.
- Groups: each module gets the set of "doors" that need it (start, worker, one faction, one show part, other).
  Modules with the same set go into one file. No group pulls code that its door does not need.
- Source import cycles exist, so cycle warnings are not errors; the browser run is the proof.
- The tool fails on: a missing import, a path made at run time, a worker that gets three.
- content.js and tags.js are not reached from the page: not packed, not changed in the source.

Test (done): the packed copy in headless Chromium: all tabs, all 10 factions, one fight, one film, no page error;
compare the same run on the source. Numbers before/after: files, bytes, requests and time until the first ship,
without and with 40 ms delay per request. No test changes.

## Result (2026-12-23, headless Chromium, software drawing)
Code files 100 (at the start the page loaded 108, the copy 25). Bodies and rigs are their own doors (review). Code ready: about 12 to 15 s before, 11 to 15 s after;
with 150 ms per request 13 to 14 s before, 12 s after. The time is almost all computing, not loading.
All tabs, 10 factions, one version of each element, one shot and the speed test page ran. One error stays, and
the source has it too: element World "intel" c1, `scenes is not iterable` (show.js, `lighten`).

## Second form (order of the coordinator: 45 files at most, fixed names)
Groups by name (f-, show-, base-...) made one ring of 13 files and "cannot access before initialization".
Rule now: a file holds what only one door needs, or what the same factions need (shared-<factions>; shared-many
from 7 factions), so no ring can form. Result: 41 code files (42 with the speed test page), each under 1.9 MB,
the same names and bytes in two builds; first ship 4.5 to 4.9 s, the same as the source. An opened faction loads
about 40 KB more than in the source, a suit about 120 KB more.
