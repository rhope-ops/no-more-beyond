# Interface "3 In the place": its faults, and the repairs

The Administrator chose this proposal (2026-12-23, `docs/specs/westerlund-decisions.md`, last section) and asked for the faults first. Sources: all five screens and the states in them at 1859 x 935 and 1280 x 720, the code, and one critic who saw only pictures. Not tried: Firefox, a real graphics card, how the flights feel at full speed.

## The main fault

Only the words went into the place. They are tilted beside a thing, and the thing itself says nothing. Title, purse, screen ladder and the lists of the talk are flat page parts on top. In the finished form the world carries the state (who owns it, what it holds, where you are, how you get there, what is hurt), and words are only for the thing that you choose.

## Part A. Wrong under any taste: repair now

1. **You are not there.** No own ship on the star system, the world or in the fight. No way is drawn to the goal (`lines()` draws it for look 1 only).
2. **"Speak with them" opens the wrong people.** `go:talk` does not carry the owner of the place; from Sable (Golden Federation) the Xenoforms or the last people open.
3. **Things leave the picture.** On the world the near look cuts off neighbours, stations, the planet and "You are here"; labels lie under the title or are cut at the edge. The chosen thing, your ship and the way between them must be in the picture; what is outside gets a mark at the edge.
4. **Words on words and on lines.** Labels do not avoid the title, the ladder, each other, hulls, rings and orbits. The text of the chosen thing nearly touches the ladder, covers the hull in the ship and hides neighbours.
5. **Pins miss.** Command and the shield emitter point into empty space; the chosen thing has a small ring with no line to its big name.
6. **One underline for four meanings:** button, tab, choice, focus. In a talk "Eleven days" looks chosen and is only in focus.
7. **The dim main button gives no reason.** Say what is missing, in the button's place.
8. **Facts change their place** with the length of the text, so two worlds cannot be compared. Fixed places, the same order each time.
9. **Trade without numbers.** Not seen: what you have, what they have, price, worth of both sides, what is missing. Minus and plus change nothing that you can see until the first step.
10. **Fight without the fight.** Not seen: your ship, shield and hull of both, heat now, what comes at you, the order of shots. "Sooner" and "Later" move a number with no time line.
11. **Empty words.** "Rocks. / Rocks.", "much", "very much", "1" with no unit, "A quiet side, and a side that you do not see". Say yield, risk, need and gain in numbers or say nothing. "The Congress" and "Spacers Guild" are the full names.
12. **Poor pictures.** Stations of the world are pixels, and the white hex cuts through them; the talks are nearly black; the ring of the ice giant has a bite with steps; a black smear lies on the disc.
13. **The ladder jumps** from the middle to the foot in a talk, and it stands 190 px inside a wide window. One place, at the real edge.
14. **Supplies.** Day, credits and nevenite are there; food, fuel, ammunition and people are not, and nothing warns.

## Part B. Taste: my answer, and it waits for the Administrator's direction

1. **Tilt.** The slant makes long text slow to read and looks like italics. Answer: names and one number lie in the world and hold its perspective; sentences, facts and buttons stand straight, tied to the thing by its own edge.
2. **Size.** The name shouts (84 px), the decision whispers. Answer: name at half the size; the act with its price and risk is the strongest part.
3. **Tone.** All is white and grey on black. Answer: colour comes from the world: mark and paint of the owner, light on the thing, red for danger only.
4. **Labels.** Each thing always shows two lines. Answer: far: a mark and a name; under the pointer: one number that counts; chosen: all.
5. **Nearer means more.** Now a choice slides the camera a little. Answer: one flight without a cut, from star to world to port to the deck where you talk, and back; the ladder only shows how deep you are.
6. **Touch.** Only the colour of a name changes. Answer: the thing itself answers: the orbit lights, the hex rises, the module opens, the hull part turns to you, with a sound.
7. **Talk.** Two word lists with a small instrument between them. Answer: the goods are the picture: your hold on the left, theirs on the right, both on the deck; you move a crate, and the balance moves.

## Proof of part A

Pictures before and after for each point, at 1859 x 935 and 1280 x 720; a test that no two texts overlap and none is cut on each screen with each choice; "Speak with them" opens the owner, tested for each port; at most as slow as now on the software renderer; a fresh critic with pictures only names none of the 14 again.

## Plan for part A (branch `claude/westerlund-interface`, 2026-12-23)

**Problem.** Each text finds its place alone, the camera does not know what must be seen, and the talk and the fight show no numbers. **Done:** the proof above, at both sizes.

**Designs.** (a) Move each text by hand on each screen: quick, and it breaks at the next size. (b) One layout for all screens: the screen says what must be in the picture and what is a word, and one pure part finds the camera and the places. (c) Straight panels at the edge: safe, but that is part B and not "in the place". **Choice: b.**

**Parts.**
- `one-place.js`, new, pure, no DOM and no three: `TUNE` (tilt, sizes, what a label shows far and chosen, margins, seconds of a flight: all values of part B in one place) · `frame(points, eye, safe)`: the distance and the middle at which all points lie in the free part of the window · `spread(words, blocks, lines)`: a place for each word: 12 places round its thing, the cheapest that touches no word, no HUD part and no hull; lines and orbits cost a little; a word without a free place shows only its mark; a thing outside gets a mark with its name at the edge. It is worked out for the end of the flight, one time for each choice, drag or new size, so words do not jump on the way.
- `one-look.js`: look 3 only gets the new parts. The model of a screen stays plain and gets: `must` (points that must be seen), `facts` with fixed keys, `need` (why the act is not possible), `gauge` and `time` (fight). Looks 1 and 2 keep what they have and must still open with the new models.
- `one-fight.js`, new: the fight by the real rules: `fightIn` (field-battle.js), `fighter` (play-world.js), `forecast` (sight.js), `Eyes`, `strikes`, `orders`, `guess`, `budget` (play-plan.js). Own ship `nmb-P-role5` against `gfd-A-ship2` at 14 km, no rocks. The player sees only what `Eyes` gives. The setup is a sample and the screen says so; the numbers are real. "Let ten seconds run" runs a turn, and then the events are read as lines.
- `one-stores.js`: the line of stores, from `view().supply`, `me.ship`, the crew.

**What each fault gets** (order 2, 1, 3, 4, 5, 8, 9, 10, 6, 7, 11 to 14).
2: `go:talk/<owner>`, no button where the owner has no talk (nobody, free ports); the ship is back at its place after the talk. 1: the own ship as a model in system, world and fight; the way is drawn to the goal. 3, 4: `frame` and `spread`. 5: pins on the marks of the model or on the hull under them (a ray), parts of the enemy from its real list; a line from the ring to the name. 8: a grid with the same keys in the same order; "none" stays in its place.
9: a table on each side: name, you have / they have, price for a t (nevenite: a kg), on the table, worth; under the instrument both sums and what is missing. Minus and plus always stand on the chosen row. For a leave: credits that are missing, asked with a copy of the talk (`fair`), one time for each new table. No number of an opinion, and nothing of the secret patience of the ASI. 10: two gauges (shield, heat, parts that work), what flies at you with its seconds, and one time line of ten seconds with your shots, their hits and the seconds when the shield is off; Left and Right move the chosen shot, a click on a part aims at it.
6: act = underline; tab = a dot before it; choice = a filled mark before the row; focus = a light band. 7: the reason stands where the button was. 11: numbers from the rules (`FIND`: days and most kg of nevenite; metal, ice and nevenite of a world as "2.8 x the usual"), full names. 12: stations nearer or simpler when they are small, the hex lies under the station as an edge, more light in the talks, a soft edge of the shadow on the ring, no hole in the dust. 13: right edge of the window, middle, on all screens. 14: day, credits, nevenite, food, fuel, ammunition, people; red with the levels of `WARN`.

**Tests.** `one.test.mjs` (node): `frame` keeps all points in the free part at both sizes; `spread` gives no overlap for 200 random sets; the fight model: shots in order, sooner and later change the landing, a turn runs; the owner for each port. `one-check.mjs` (browser, by hand like `aim-check.mjs`): each screen, each choice, both sizes: no two texts overlap, none is cut, none on the HUD. Time of a picture before: 139 to 199 ms (software, 1280 x 720).
**What can go wrong.** Too many words for the world: the find with the lowest worth shows only its mark · the fight is slow to load: the rules are 0.1 s, the hull data 0.6 MB · a talk gets too full: numbers are small and grey, the voice stays the largest · the real fight has no "breaker" or "pulse": the weapons are those of the ship.
**Steps.** 1 plan and review · 2 faults 2, 1, 3, 4, 5, 8 · 3 fault 9 · 4 fault 10 · 5 the rest · 6 code review, critic with pictures only, repairs. A push and pictures after each step.

**After the review (5 MAJOR, 9 MINOR; this part wins).**
- Fight: the events go through the same sieve as in `show-field.js` (no order of the enemy, no part that `Eyes` has not seen), and a test proves it. The screen opens after one real turn with a full plan, missiles too. The line shows 20 seconds, with a mark where this turn ends. Start from `PLACES.c1`. The own ship has technology level 3.8 and the enemy its usual one; the screen calls the setup a sample.
- Place of the ship: `one.js` keeps it once, when a talk opens from another screen, and gives it back before it makes any other view. A change of subject or people does not touch it. Pirates too: only the place comes back, not the days.
- What is missing: the credits of `fair` for the whole deal, only when it finds a deal, never for one leader; else what blocks (the purse, the votes, their no). The Form, the ASI and the radio say it in words.
- Goods: worth comes from the lines of the real deal, the price is "for the first t", and beside what they have stands what they deal today when that is less.
- Hulls: ship and fight give a chain of balls along the hull for `spread`. The chosen word always has a place; the test also limits the hidden words. A mark stays a button with a name.
- Who talks: a pure function over all places, tested. The ASI yes, the Reach no (its door is shut), nobody and free ports no.
- Stores: tank and cargo apart; "none on board" for a ship without magazines.
- Part B later: B5 needs a stage that keeps its view, B6 and B7 are new parts; the rest is values.
- More tests: drawn text 14 px at 1280, focus, looks 1 and 2 with the new models.

## State of part A (2026-12-23)

- All 14 are built on `claude/westerlund-interface`, in proposal 3 only. The files: `one-place.js` (camera, places of the words, all values of part B in `TUNE`), `one-space.js` (the same on the screen), `one-fight.js` (the real fight), and the talk with numbers (`needs()` in `talk.js`).
- Proof: `one.test.mjs` and `talk.test.mjs`; `one-check.mjs`, 150 pictures and the ways through the page at 1280 x 720 and 1859 x 935: no text on text, none cut, none under 14 px. Stills: `one-place-1-before.jpg`, `-after`, `one-place-2-before.jpg`, `-after`. Three critics who saw only pictures and four code reviews; their findings are repaired but for the list below. The repairs after the third critic (two rows of words at the enemy hull, one place for the block of each ship, a new choice forgets the hand of the player) have tests, but no review of their own.
- Drawing (software renderer): star system about 4 % and world about 6 % slower than before, others the same; two runs differ by 15 %.
- Left: the edges of the Congress bodies are stepped in still pictures without edge smoothing · a module does not say what it replaces (the yard has no answer for it) · a promise has no price in credits · the way is drawn before the world when it goes round it · the station of the Intelligence and your own hull in the fight are dark.
- NOT RUN: Firefox, a real graphics card.
- Samples, marked on the screen: the setup of the fight, the four modules. In "What it is": ransom, the Form.
