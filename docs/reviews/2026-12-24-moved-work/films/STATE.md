# Weapon films: paused 2026-12-25 (order of the coordinator)
Tree: /tmp/claude-0/s/709436638306/scratchpad/fixf, branch local/westerlund-films, head b5c262c8 (merge of local/westerlund-own; no lint, no tests run after the merge).
NOT committed (6 files in previews/westerlund; copy: film-state/wip.patch). Do not merge: not checked.

## In the tree
- l2: UIC siege ship role8 (was Union ship role5), camera of shot 0 moved, text says Ultramarine Interstellar Combine. Pictures: l2-before.jpg, l2-after.jpg.
- l1: new film `pair` (Golden Federation "State Salute", two missiles, one is shot down, 1,000 t wound, enemy fires back). Strip draft: l1strip.jpg (made before the return fire was made visible).
- hole-law.js: COPY = 1000, `limit` replaces `feeds`; 6 tests pass.
- l3: code, cue, rank and page entry are out. Its still file is still there. The recordings gcharge2 and gcharge3 stay in the shared sound library; no film cue uses them now.
- c1: the wound fires moved to a class `Wound`. This broke c1 (name `burn` used two times); renamed to `scar`, NOT run again.

## Open, in this order
1. l1 pause at the hit: 235 ms at 9.27 s and 142 ms at 9.30 s, first pass, load 47. Setting sim.fx.length = 0 in the hit did not cure it. Profile again with prof4.mjs (window 9.15 to 9.5 s). Suspects from the last profile: wreck yard.js:335, rand sim.js:56.
2. l2 first pass: 85 ms at 9.93 s, 73 ms at 12.77 s (load about 40). Measure again.
3. Use cost.mjs (one pass) for the 50 ms rule. cost3.mjs shows the best of three passes and hides first-pass pauses, so the costs reported before from cost3 (c1 32/29/73 ms and others) are too kind. Measure those films again.
4. Run c1 again (picture and cost).
5. Stills l1 (12.2 s) and l2 (9.9 s), remove stills/gravity-l3.jpg, sheets.py, strips film-pics/gravity-l1.jpg and gravity-l2.jpg (the files there now are the OLD films), sheet film-pics/gravity-l2-before-after.jpg.
6. /verify, lint, tests.sh (with draft.test.mjs), page check page2.mjs, commit, hand back.
7. c1 rails: yokes, conductors, clamps, worn mouth edges; one round.
8. scales-c3; mines c1, c3; mines l1, l2, l3; new film for the gravity well (slot mines-c2).
