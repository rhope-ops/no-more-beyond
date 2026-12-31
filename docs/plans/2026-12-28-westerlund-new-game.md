# Plan: the new game of the Union, one thing at a time (2026-12-28, second version)

**Problem.** The first version put everything on one screen. The Administrator on it: "this screen is just wildly busy and needs to be more simple. i couldn't even tell those were ships in the bottom to select between". His design, in his words (comment on the page, 2:36 PM Central):

1. "Identify yourself to the {faction leader name(s)}". The player types a name, with or without a surname.
2. "Define yourself, {name}.", "I'm..." and the traits "floating loosely near each other in their hex below; if you pick one, a line of energy tethers to it and follows the cursor until the player picks another. then it fades away".
3. "How do you serve/work/obey/follow (faction dependent) the {FactionName}?" and "the 6 jobs on a single screen, and as the player clicks through them they cycle in and out like peering through a window into space".
4. "remove the skill selection, as the job gives it to the player, unless they pick someone else, and then they customize it".
5. "a silhouette of a human at the bottom of the screen staring up and at the jobs with the ships on either side slowly rotating in 3d so it's clear they pick the job then pick the ship with a \"take command\" below and centered. align, minimize, elegance."

**Designs for the ships in 3D**
- A. The pages with three.js. Same models, but the page then needs the packing step and opens slower.
- B (chosen). A small own WebGL 2 view (`turn.js`, no library): the four models are packed once with the open sky of each corner (`tools/lives/models.py`, 250 to 520 KB each), one shadow map, one lamp, the light of the window. They load while the player types a name.
- C. A film of each ship. Looks best, but it steps when it turns slowly, and it cannot take the light of the picture.

**Rules (`start-self.js`).** `fresh()` is empty: no name, trait, job or ship. A job brings strength, burden and eight points; only `custom` ("Someone else") takes `past()` and `point()`: two strengths, one burden, then the skill chart, each on a screen of its own. A new job asks for a ship again. `person()` gives what it gave before, and `captain`, the name. Only strengths and burdens that work today are offered; the rest: `docs/tasks/westerlund-new-game-rules.md`. The two repairs in the sandbox (Naval intelligence, Gunnery) stay.

**Pictures.** The six pictures stay and are now seen through the window. New: the hall (`lives.py room`), drawn in white light with a hole for the window; the page colours it with the light of the picture. `lives.py sky`: space before there is a job.

**What can go wrong**
- No WebGL: the names and words of the ships stay, and the game can start.
- A slow laptop: 17 to 30 thousand triangles a ship and one shadow of 1024 x 1024; not measured on one yet.
- The keys: the traits, jobs and ships take the arrow keys, Escape goes back; the line then goes to the word that has the focus.
- The sandbox reads `{ start }` as before; it does not use `captain` yet.

**Test.** `start-self.test.mjs`; `tests/westerlund_new_game_visual_e2e.py` at three sizes; fresh code review; fresh player.
**Review:** the design is the Administrator's own; one fresh review of the code and one fresh player before it goes to the page.
