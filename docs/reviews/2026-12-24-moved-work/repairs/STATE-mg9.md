# State of the fight repairs and the join (paused by the coordinator, 2026-12-25)
Work folder: /tmp/claude-0/s/709436638306/scratchpad/mg9, branch local/westerlund-ag3-battle, head 4077d0da, clean, not pushed.

## Done
- 8d711b4d merge of local/westerlund-ag3 at 6d6f6224. Conflicts in game-me.js and game-panels.js: their text of the pay kept, our mine signs put in.
- 1855e11c merge of origin/ag/westerlund-3 at 9fc86435. join-story.js keeps our asks block.
- b99ea913 the ring test: 64 seeds, same shares, 4 parts of 36 to 43 s: by hand 41 (needs 40), auto 17. Its commit text lists the 12 stored fights, old end -> new end.
- 4077d0da game-arena.js gone(): a side with an empty list of parts was counted as destroyed (red from my repair 91bbe4f7, seen by ag-g5). ag-g5 and game-arena pass now.
- False trail (intel-trail), 120 seeds each, code 28424794 (before the rule) against 954293dd (after): followed 32 and 32, not won 18 and 15, believed .95 and .95, got .48 and .56. In groups of 40: 9, 9, 14 and 7, 7, 18. No loss, so nothing to repair. The test asks 8 of 40 and gets 7. Test not changed: the coordinator must decide (more seeds with the same share, as the ring: 24 of 120, in parts).

## Not done
- The whole suite: stopped after 10 of 182 files (ag-a5, ag-g1, g10, g2, g3, g4, g6, g7, adrift pass; ag-g5 was red, repaired after). Logs: log-mg9/.
- The newer commit of local/westerlund-ag3 (sold mission fuel, reward text, old saves) was not there: the join has 6d6f6224. Merge the rest, then run the start and pirate tests again.
- intel-odds.mjs and the lesson film (--find): wait for the coordinator.

## Next step
1. git merge local/westerlund-ag3 (if it has the new commit).
2. rm -r log-mg9, then nohup bash suite.sh mg9 > g9log/suite.txt & (3 workers; some hours at load 30; timeout of 1500 s for each file can hit ag-x1, intel-trail, game-long).
3. For each red file: run it on b137446b (git archive previews/westerlund into g9base, 211 MB) and mark it: old, repair or time limit.
Known red on b137446b: intel-film (2 tests), intel (odds table), fix-gate-tow (4 haul tests), time limits in build-grow, build-war, eco. Known red from the rule: intel-trail, intel-film (4 more tests).
