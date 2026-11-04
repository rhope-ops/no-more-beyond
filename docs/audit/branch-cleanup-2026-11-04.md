# Branch cleanup 2026-11-04

Remote branches to delete: each is ancestors of origin/main (`git merge-base --is-ancestor` true) or patch-equivalent (`git cherry` = 0 unique). Deleting loses nothing: every commit is in main's history. Restore any one with `git push origin <sha>:refs/heads/<name>`.

| Branch | Tip SHA | Why safe |
|---|---|---|
| art/tactical-neon | 152bc395cc2cf8fa4225e0fec619230b4e85ee02 | merged into main |
| backup/main-2026-10-30 | 8d72ef43601e4e0b1e5842ba52077e453a53f737 | merged into main |
| backup/pre-rewrite-285fc5b | 285fc5bf83cb7ca8058c8ed610d22915273f8e05 | merged into main |
| cc/artillery-gpu | 4ca19a1a4a58f46c248ff808f6a97fa89d2faf1e | merged into main |
| cc/bench-zoom-copy | 7c5e2e35bf5999d6c548e09897b00064f5f5bead | merged into main |
| cc/deploy-v53 | d752c3a1b21a0d2c55608bfe208cb32ab251dbab | merged into main |
| cc/deploy-v54 | 5ff474010a038af37bdd6c88734e246952daa942 | merged into main |
| cc/env-check | 1b5ce9b2eb963c42030df6aa9d10b02ac05554d9 | merged into main |
| gpt/0-cleanup | 146d5b887259a58798adfeac3088d37dc623284b | merged into main |
| gpt/7-frame-spikes | 4575c57a92e966ed42f46aec5b62d20d378b91e5 | merged into main |
| gpt/art-followups | a0c5a2bab939e9b1bd11bd0a140d5e01249c4611 | merged into main |
| gpt/audit | ec9b9ce82ddcb02be71be561afecbe12443d9a2b | merged into main |
| gpt/card-faces | d5b5281dd73330afa1af99f56ff66041b721d2cf | merged into main |
| gpt/combat-systems | 371cba871ce21c0317e7f14b23405777f1807abb | merged into main |
| gpt/coverage | 3871ed37c732c00dd0cb81ec3bc604d45192a6a7 | merged into main |
| gpt/design-decisions-2026-10-31 | 6d278bcf495431c05369384829750421541bbaed | merged into main |
| gpt/design-decisions-nov2 | fe27e78ea77342ee81e56967f5ff0b5b4ee33e41 | merged into main |
| gpt/design-review-merge-prep | 1493eb38e5e323612e46aa8f2f338bf695f9acc2 | merged into main |
| gpt/design-review-nov1 | 62393fc59a13048da708d50a7167d674ba1faa1e | merged into main |
| gpt/isolated-hardening | 15b92db25576311e727def767232b6c12dc30f07 | merged into main |
| gpt/legacy-cleanup | ff915f74eda8fe1728c0aa4e9f0341f121b0e19d | merged into main |
| gpt/card-rows | 69f4b4c80ea8b400b6bdb022e6a6ce3c1589414f | 2 commits, both patch-equivalent to commits in main |

**Status: not yet deleted.** Cloud sessions can push only to their own branch, so the delete must run on Tyler's machine (or GitHub → Branches → trash icon per row):

```bash
git push origin --delete art/tactical-neon backup/main-2026-10-30 backup/pre-rewrite-285fc5b cc/artillery-gpu cc/bench-zoom-copy cc/deploy-v53 cc/deploy-v54 cc/env-check gpt/0-cleanup gpt/7-frame-spikes gpt/art-followups gpt/audit gpt/card-faces gpt/combat-systems gpt/coverage gpt/design-decisions-2026-10-31 gpt/design-decisions-nov2 gpt/design-review-merge-prep gpt/design-review-nov1 gpt/isolated-hardening gpt/legacy-cleanup gpt/card-rows
```

Kept: `main`; `gpt/design-decisions-nov3` (open draft PR #20); `gpt/core-collapse-music` (11 unmerged commits, 416 files of Core Collapse music engine/assets; needs Tyler's keep/drop decision, task T02 in docs/tasks/master-plan.md); the active `claude/*` working branch.

Best practice going forward: enable GitHub **Settings → General → Automatically delete head branches** (only Tyler can), so a branch disappears when its PR merges.
