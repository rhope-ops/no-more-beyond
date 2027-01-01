# Plan: the new game of the Union, third version (2026-12-31)

**Problem.** The second version has the right order (name, two traits, job, ship). Four faults: (1) the skill chart is dragged, and a point that goes into one skill is taken out of another one; (2) the ships turn on a bad angle: seen from above, half of the time end on and small, each one the other way round; (3) the window shows rooms and grounds with an eye height of their own, so it looks like a screen on a wall and not like a window; (4) the sky at the start is no place: a blue arc of nothing. The looks need a polish.

**Designs**
- A. New pictures in the same page: quick, but the window stays a screen.
- B (chosen). One place and one eye. The page is a way through three views: the home world low on the horizon (name) -> the capital comes up over it (traits) -> inside a bay of the capital, that world and the capital outside (job, ship). Everything outside the bay is drawn from the one eye of the bay.
- C. All of it live in three.js: the best movement, but 280,000 triangles, a packing step and a slow laptop.

**The views (layers of still pictures, drawn by tools/lives; a little parallax with the pointer).**
- Union: Earth at night with its real coasts and cities (Natural Earth, public domain) and the first sun on the edge. Capital: Two Rivers, the model of the game. Bay: a wide opening with three fields; Earth below, and the rest of the capital to the left and to the right. It steps back when a job is chosen, so that the ships stand out.
- Spacers Guild, no home world: a line of drifting ships and lamps low where a horizon would be -> The Gathering -> a window of an old hull that looks down its street.
- Perdition's Reach, no home world: a dark back of bone low in the picture, which one takes for land -> the whole body, The Answer, a ship -> an opening between two ribs, with a look along its hollow. No person stands there.
- The table `VIEW` in new-game.js names the pictures of a faction. Only the Union has jobs. `?faction=spc` or `mma` shows the views of the other two; without jobs the page ends at the question, sends nothing, and keeps its own saved copy. The other six factions have no pictures yet.

**The jobs.** What hangs outside the bay changes, the place does not; each one comes in from the side. Officer: a line of warships. Volunteer: an old freighter that loads at the pier. Surveyor: a rock under lamps with a survey ship. Tow captain: a tug with half a warship on its lines. Delegate: a Union ship and a Congress ship, bow to bow, with a lit bridge between them. Someone else: an empty berth with its guide lamps on. One subject each, each with an outline and a light of its own; all six are judged as thumbnails first. The questions of "Someone else" stand in the same bay, dimmed.

**The ships** hang in the two side fields of the bay. The eye is lower than before (12 degrees over the ship; 8 and 16 were compared on all hulls), both turn the same way and start again when the ship changes, both start with the bow at three quarters towards the middle, one turn takes 60 s, slow where the side is seen and quick where the ship is end on.

**The skills.** `point(c, k, n)` never takes a point from another skill: a plus needs a free point. "Someone else" starts with eight free points. `fit()` gives points that no longer fit back to the player. The chart stays as a picture; each corner has minus, name, value, plus. Keys: Tab to the buttons, or up and down on them. What the past gives stays marked. One press is always one point: a skill that a burden takes from shows −1, and the line below says that the first point makes up for it. Points that are not spent do not wipe the captain: the page goes on at the chart. A button at its limit keeps the focus (aria-disabled). Drag code goes away.

**Stays.** The person who looks up, "Take command" in the middle, the message `{ start }` with the same fields.

**Polish.** One grid: the four texts under the bay stand on one line. No text on a bright part. The step changes are a move of the eye, not a cut. Steady text sizes (15 px and more).

**What can go wrong.** Words over a bright picture: contrast measured at each word. Weight: views load when they are near, target under 3 MB for the way of one player. Alpha edges: bloom in the picture (premultiplied). An old save has a stolen or a full chart: `mend()` accepts it. No WebGL: names and words stay. Reduced motion: no parallax, no turn.

**Test.** start-self.test.mjs (points never move by themselves; every sum; every past). A walk in a browser at 1366 x 768 and 2560 x 1440 with mouse, then with keys only: no overlap of texts and buttons, no fault in the console. The browser test of the repo follows the new controls. Then pictures before beside after, and a fresh code review.
**Review** (2026-12-31, fresh reader, before code): 6 major and 9 minor findings, all worked in above.
