# Plan: packed copy of the Westerlund page (2026-12-23)

Problem: the artifact holds 508 files; the limit is 512. The page loads hundreds of small code files.
Aim: a copy for the artifact with 120 or fewer code files that starts faster. The source and local use stay as they are.

Designs, simplest first:
1. No tool, join files by hand or script. Not possible: module scope, name clashes, import order. No.
2. esbuild --splitting. Measured: 372 output files, because each `import(`./x-${f}.js`)` target is an entry.
   esbuild has no manual chunk groups, so the sources of the copy would need a rewrite. No.
3. Rollup with `output.manualChunks` and @rollup/plugin-dynamic-import-vars. Groups without a source rewrite. CHOSEN.

Tool: `previews/westerlund/pack-page.mjs <three not needed> <out folder>`; Rollup and the plugin are installed
by the person in a temporary folder (pinned versions, given in the docstring); not a dependency of the repo.
- Inputs: app.js, fleet-bench.js, fleet-worker.js, play-worker.js (entry names kept, flat folder, so that
  `new URL('./fleet-worker.js', import.meta.url)` and the CSS links still resolve).
- External: three, three/addons/*, node:*. The import map stays. No identifier minify.
- Groups: fleet/roles/colony/works/new/livery/rig/body of one faction -> `f-<faction>`; plan and plan-big of one
  faction -> `plan-<faction>`; show-<part>*.js -> `show-<part>`. All other modules: Rollup decides.
- A group member that a module outside its group imports statically is NOT grouped (else one faction pulls another).
- Other files (html, css, stills, audio JSON and packs) are copied without change. Tests and .mjs tools are not copied.
- content.js and tags.js are not reached from the page; they are not packed and not deleted in the source.

What can go wrong:
- Chunk cycles give "cannot access before initialization". Treat Rollup CIRCULAR warnings as errors.
- A worker gets a chunk that imports three; the import map does not work in a worker. The tool checks the static
  import closure of each worker output and fails if it names three.
- A dynamic pattern that the plugin does not match stays a runtime path to a file that is not in the copy.
  The plugin is set to error on that; the tool also checks that each relative specifier in the output exists.
- A pattern matches too much (`fleet-*.js` matches fleet-bench.js): check the file count and the closure.

Test (done): the packed copy in headless Chromium: all tabs, all 10 factions, one fight, one film, no page error;
compare the same run on the source. Numbers before/after: files, bytes, requests and time until the first ship,
without and with 40 ms delay per request. No test changes.
