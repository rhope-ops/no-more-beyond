# State: beam weapons, paused
Worktree: S/mn, branch local/westerlund-mines. S = /tmp/claude-0/s/709436638306/scratchpad
Committed: last commit, live fight only (mouths.js follow/clear, Stage.bore in show-field-kit.js, test in field-stage.test.mjs).
Uncommitted in the worktree, copy in S/w/batch2-paused.patch: the rest of batch 2 (c3, l1, l2, c2 mouth; throat only in l1; gun ship turned by stance(); content.js made again; neven c1 slug gun turned).

## Results
- Test "each beam lies on the axis": 7 films at most 0.052 degrees. Without the turn of the ship it fails with 8 to 11 degrees (S/w/mut.mjs), so it measures the fault that the user saw.
- l2 swarm: ships 55.7 m apart, light 53.7 m from a hull. Same 63 Reach models as HEAD (S/w/same.mjs).
- tags 12 pass, field-stage 24 pass, lint ok.
- Live, S/angle.mjs, 4 fights: turrets were 16 to 70 degrees off, now 0.000 mean. Rest: two lasers that share one mount, up to 1.3 degrees in about 1% of laser pictures. Measured before the gun data moved to a WeakMap (Stage.bores): measure again.

## Next
1. Render l2, a1, c1, c2, c3, neven-a1, neven-c1 and one live fight, one browser at a time (only l1 seen: S/w/l1-a.jpg). l2 crashed once with "Target crashed" on the loaded machine: find out if load or a fault.
2. Run draft, arms, tags, ship-rules, fleet, fx-surge (all), field-stage, lint, each as its own command. Commit, hand back.
3. Decision open: fixed guns in the live fight (no turret with a free line; all ASI ships, some CNG ships). To turn only the drawn ship shows a heading that the rules do not have. Recommended: the rules turn the ship (battle.js, not open to this task).
4. Then Reach wounds (c1 film first, not tied to one hull shape), then the older list, then delete own temp files.
