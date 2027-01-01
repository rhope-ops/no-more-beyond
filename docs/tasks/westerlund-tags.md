# Plan: content tags and quests (ordered by the Administrator, 2026-12-22)

**Outcome.** Every ship, station, colony, place and phenomenon carries tags. A hand-made quest and a generated quest find their cast with the same search. Done: the tests below pass, and a page panel shows the tags of the model in view.

**Problem.** Content has a name and a role line for people, and nothing that code can search. Quests that name a model by its key break when a game picks other variants or another seed.

**Designs**
1. Tags typed by hand on each model. Simple, but 246 models and endless generated places drift from what they show.
2. Tags derived from the content (module list, size, fleet, place data), plus a short hand list for what code cannot see (mood, story), all checked against one vocabulary.
3. A full entity database with relations. Strong, but there is no simulation yet that would fill it.

**Choice: 2.** A derived tag cannot be forgotten. Relations (who owns whom, who is near) are plain fields on the thing in the world, not tags, so 3 stays possible.

**Shape**
- `tags.js` (pure, no three.js): `VOCAB` = { group: [values] }. A tag is `group:value`, for example `kind:ship`, `faction:spc`, `size:capital`, `role:freighter`, `has:folder`, `can:mine`, `cargo:containers`, `body:ringed`, `matter:ice`, `sky:comet`, `danger:radiation`, `mood:lonely`, `rare:unique`.
- Three sources, kept apart: `fixed` (derived from the model or the place), `told` (typed by hand), `live` (set and removed by the simulation: `state:wreck`, `state:besieged`, `state:hidden`). A search sees the union.
- `modelTags(fleet, set, key, k)` reads the built Yard. The page cannot build 246 models to search them, so `node tags.mjs` writes `content.js` (id, name, tags); its `--check` fails when the file is old.
- `placeTags(place)` lives beside the generator in `space-gen.js` and uses the same vocabulary.
- `find(things, query)`: `'kind:ship can:mine -faction:xft size:small|large'` = all words must fit, `|` is or, `-` is not. An unknown tag throws, so a typing error is found by a test and not by a player.
- `quests.js` (pure): a quest = { id, title, needs: { role: query, ... }, link: [[role, relation, role]], steps: [{ do, role, text }], pay }. `cast(quest, world, seed)` fills each role with a different thing, or returns the role that nobody could fill. Hand-made: narrow searches or one fixed id. Generated: `offer(world, seed)` picks a template whose cast exists now. The same format and the same code for both.
- Xenoforms: the tags know what a ship is, the player does not. Tags have `secret` groups that a quest text or label may not print.

**What can go wrong.** A quest with no cast (return the reason, never half a quest). A target that dies in a quest (each step names what happens then: `lost`). The vocabulary grows without order (the test lists tags used by nothing). Same seed, other result (own random source, sorted ids). Quest text shows a secret.

**Test** (`tags.test.mjs`, node): every tag is in the vocabulary; every model has kind, faction and size; known ships have the right tags (a miner can mine, a Sovereign has no cargo); search logic; 5 hand-made quests and 10 templates over 2,000 invented worlds: each quest has a full cast of different things or a reason, the same seed gives the same quest, no secret is printed, and no template is never used. Quest rules and rewards are samples until the economy interview.

## State (2026-12-23)

- `content.js` holds each model of `catalog()` (data.js). Run `node tag-models.mjs <three folder>` after a model or the catalog changes.
- Quests by hand: `quests-hand.js`. Frames: `quests-frames.js`. Training missions, the fight and its cost: `training.js` (a screen calls `start`, `tick`, `judge`, `outcome`).
- Tests: `tags.test.mjs`, `variety.test.mjs`, `training.test.mjs`.
- Open: `shipdata.js` table `NAMED` has no line for the new module names. No page panel or screen shows tags, quests or missions yet.
- Two new factions: `factions.js` (crew stories, diplomacy lines, deals, the ASI and UIC rules), quests in `quests-hand.js` and `quests-frames.js`, tests `factions.test.mjs`. UIC ships are the old white NMB models (tag in `tag-models.mjs`; ids stay `nmb/...`). ASI has no models yet: `quest-world.js` makes its ships from tags.
