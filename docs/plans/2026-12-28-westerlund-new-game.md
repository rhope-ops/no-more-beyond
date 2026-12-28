# Plan: the new game of the Union on one screen (2026-12-28)

**Problem.** The Maintainer on the sandbox: "hideous and uninspired. character creation needs to be on screen instead of 3 with the player choosing their dominant traits, skills, and background. the background should have 5 options plus a custom, with each option showing the defining imagery of its background". Today: 6 steps, two ready lives with fixed skills, and 11 of 20 special rules that do nothing.

**Outcome.** One screen in the FF look on a private page. The picture of the chosen life fills it. Traits, skills, life and ship can be changed at any time, and the screen says at once what each does. The result is what `person()` gives today, so the sandbox can take it later. Done = rules tested in node against the real functions of the game; a mission starts and is played with each life; 0 page errors, 0 overlaps or cut words at 1280x720, 1920x1080 and 2560x1440 (at GitHub); a fresh reader says what each life is from its picture.

**Designs**
- A. The old page with new colors and all sections under each other. Cheapest, but it stays a form that you scroll.
- B (chosen). One picture as the screen, the six lives as a strip of small pictures along the lower edge, words on the left, two hexagons on the right: traits (a ring, two of six) and skills (a radar chart whose corners you pull). No 3D runs. Reuses `ff-kit.js` rules and `ff.css`.
- C. Live 3D scenes behind the choices. Best motion, but slow to open on a laptop that nobody has measured.

**Rules (`start-self.js`, pure).** Own `person()` with the same result as that of `start-union.js`; prices, ships and tables come from there. When the page joins the sandbox, `person()`, `mend()` and `LIVES` of the old file go. Each of the five lives has one strength, one burden, two ships and 8 points that the player places (new: ready lives had about 5, placed already); traits and points are filled in at the start, so the game can begin with one press. Custom: two strengths, one burden, 8 points, three ready ships or an empty hull with the stipend.

| Life | Strength | Burden | Ships (the first is its own) |
|---|---|---|---|
| Officer of the watch | Naval intelligence | Open beacon | Jackal, Common Watch |
| The volunteer | Freight family: money and room | In debt | Tranquility, Ilmenite |
| The surveyor | Surveyor: sells charts | Enemy in the assembly: pay 5 % smaller | Far Look, Ilmenite |
| The tow captain | Prize officer: keeps a module | Old wound | Long Haul, Tranquility |
| The delegate | Friends in the assembly: swaps an order | Pressed crew | Common Watch, Far Look |

- Against the approved table of backgrounds (decisions, 2026-12-23): the first two are the approved ones. A rescue pilot is already the Navy's, and a famous child is the Federation's, so the tow captain (brings broken Union ships home) and the delegate (lost the vote against the war, then took a ship) stand in their place. Long Haul and Far Look are the small ships, not one step larger.
- Shown are only these 5 strengths and 5 burdens, in words that say what happens today and when: charts, module, swap and payday come at the end of the first order. The other 10 are in `docs/tasks/westerlund-new-game-rules.md` with what each needs (Court-martialed bites only on an own hull). No new fight rules.
- Two small repairs in the sandbox: Naval intelligence names the enemy's weapons at the briefing (its rule, today one line about its manner); Gunnery is divided by 5 twice, so a point widens the window by 1.2 % and not by 6 %. In time that is 11 ms a point at 60 km: small. The firing solution will replace that window.

**Pictures.** Six, 2560x1440, dark and large, people from behind or in suits, no faces. Ships and people are the game's own models; light is computed by an own path tracer in C (`tools/lives/`, the way of `tools/market/`), because no browser and no Blender is here. Officer: a dark bridge, warships outside. Volunteer: a burning port. Surveyor: a lone lamp on a dark moon under a ringed giant. Tow captain: a small tug and half a warship on lines. Delegate: the empty hall after the vote. Custom: an empty suit under one lamp.

**What can go wrong**
- Too much on one screen at 1280x720: text stays 15 px or more, so details show only for what is chosen or touched.
- Six pictures are the largest risk, and they can look like toys: prove one first, judge each at three sizes before it goes in; change or drop the scene.
- Two sets of rules: a test compares each number of a skill, a trait and a rule with the scene that uses it.
- The sandbox thread changes the same files: `pass-set.js` (one number) and `union-mission.js` (one line) are shared, each in a commit of its own.

**Test.** `start-self.test.mjs`; `tests/westerlund_new_game_visual_e2e.py` (mouse and keyboard, three sizes); fresh code review; fresh reader.
**After it:** the sandbox opens this page in place of `far-start.html` (it sends the same message), when the Maintainer has seen it.
**Review:** one fresh review of this plan on 2026-12-28, six major findings, all worked in here; one fresh review of the code, six major and nine minor findings, all repaired.
