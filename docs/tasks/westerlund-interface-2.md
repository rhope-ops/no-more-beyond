# Plan: one interface, and a negotiation for each faction (order of the coordinator, 2026-12-23)

Status: reviewed on 2026-12-23 (7 MAJOR, 4 MINOR); "After the review" at the end wins over the text before it. Branch `claude/westerlund-interface`. Files in `previews/westerlund/`. Words of the Administrator: `docs/specs/westerlund-decisions.md`, "The search for the home world…".

**Outcome.** One page, `one.html`, beside the old previews. Part 1: three proposals for the whole interface, each on the same five screens. Part 2: talks that you can play, one grammar, one living instrument for each people, on the real rules. **Done:** `talk.test.mjs` passes; a scripted browser closes a deal with each people by mouse and again by keys; no clipped text, and no text under 14 px, at 1280 x 720, 1859 x 935 and 3840 x 2160; no picture is drawn at rest; three rounds by a fresh reviewer with pictures.

**What the picks say** (page database, read 2026-12-23). Yes: dock a1, dock a3 ("i love this. the abberation menus are great"), hub a3 ("great representation for an AI controlling a ship"), hub l1, l2, l3, hex a1, a2, a3, l1, l2, build c1. No: 6 of 9 system maps, all with boxes and legends; two of three builders. Dock c1, maybe: "wouldn't work with tons of items". So they like the real thing large, words on the dark without a box, one thin line from thing to word, one sentence that says what it means; and lists must hold many rows.

**Three proposals.** Common to all: Barlow Semi Condensed for facts, Spectral italic only for a voice, white is yours, red is danger, violet is not human; every screen is at most 2 steps from every other.
1. *One line.* No panels. A line leaves your ship and ends in what you touch; the words hang on it, and the act stands at its end. The way between screens is the same line, at the foot, with five knots. From dock a3, hub l2, hub a3.
2. *The sill.* You look through a window. All instruments stand in its lower edge, dark metal lit by the sun outside; nothing covers the picture. One ruler in the middle measures the thing that counts here: days, people, nearness, seconds. From hub l3, combat c1, hex l1.
3. *In the place.* Words lie in the world, on the plane of the hexes, along the hull, on the orbit. You go from star to world to ship by moving nearer. From hex a1, a2, l2, menu c2, hub l1.

REC: 1. It is what they said yes to, it is the talk with the Xenoforms made into a whole game, and it can go into `game.js` part by part (its panels are HTML on the same 1920 x 1080 sheet). For long lists it takes the table of hub l2. Weak side: a line through a full picture; so one line at a time, and it never crosses text.

**Designs for the talks, simplest first.** (a) Pictures with sample numbers: quick, but the order says real rules. (b) A pure layer over the present rules, and one view that gets an instrument as a part. (c) New rules for talks in each session's module: many owners. **Choice: b.**
- `talk-data.js`: for each people its topics, its voice (lines for far, nearer, almost, yes, too much, the end), its instrument.
- `talk.js`, pure: `begin`, `put(id, n)`, `want(id)`, `hear` (near 0 to 1, feel, who is for it, what is missing, numbers on demand), `close`, `again` (the last deal). It has no price of its own. Goods: `quote`, `buy`, `sell` of `join-economy.js`. Treaties, leave, protection, loan, pardon, work, votes: `reach`, `audience`, `ask` of `leaders-talk.js`. To hear without asking, it asks a copy of the state. A close is tried on a copy first, so half a deal is not possible. Money is one purse: the core pays.
- `talk-view.js`: the grammar on the screen: left what you give, right what you want, the instrument between them, below what they say, then Agree and Leave. Keys: arrows, Enter, Space agrees, R repeats the last deal, N shows numbers, Escape leaves.
- `talk-<people>.js`: only the instrument: `draw(state, t, dt)`.

| First four | Instrument | Near | Feeling | Rule under it |
|---|---|---|---|---|
| Xenoforms | threads from each thing to a knot; each pulls as much as it is worth | the knot reaches your wish | how it trembles; its leaves lean to you | none exists: a small sample rule, hidden tastes from the seed |
| The Congress | a division: nine upright ships, some come over the line to your side | their weight on your side, half wins | how fast each one turns | `ask` for each mind, weight of the House |
| Spacers Guild | real containers on a deck, four cords of four families | each cord pulls tight | a slack cord sways | `quote` for goods, opinion of each head |
| Golden Federation | a line of ships by rank; you go forward to the throne ship | how far you come | who turns away and stands in the lane | `ask` of the Emperor, opinion of each rank |

Then: No More Beyond (a ledger that both sign, its clock costs credits), UIC (two waves that lock), Navy (doors of guns close, ships come nearer), Union (a writ read clause by clause), Reach (tissue leans to you), ASI (it offers, and the offer grows absurd), pirates (a voice in the noise, after `pirates-talk.js` is on the main round).

**Steps.** 1 this plan, review · 2 `talk.js` and tests · 3 page and Part 1 · 4 first four · 5 criticism, round 1, head to the coordinator · 6 the other seven, rounds 2 and 3.
**What can go wrong.** A picture that nobody can read: each instrument passes the test "a stranger says from one still how near it is" · too slow on the laptop: ships are baked to one mesh, all rests when nothing moves · a fine show, but slow the tenth time: `R`, `Space` closes in two keys · ransom and passage have no rule in the repo: they are marked as sample.

## After the review (this part wins)

1. **Money.** The rules have two purses (`C.me.money`, `w.money.me`). `talk.js` joins them in one place, `onCourt()`; the core pays, tested.
2. **The door.** Nobody shows what he thinks before you are in: a talk that costs says its price first (Congress 8,000 cr, throne 20,000 cr). A closed door says why. After that, copies are asked. The hook of the law session (`source.pardon`) is shut off in a copy, tested.
3. **Votes.** Today one leader can give a leave alone. In a talk, four peoples who decide by a vote (Congress, Union, Navy, Combine) ask for more: that leader and more than half of the weight (`HOUSE`). An open choice, below.
4. **Throne.** How far you come is the Emperor's answer and nothing else. The ranks at the side show only their own opinion.
5. **Goods.** The price is the quote of the economy. One rule on top (`favour` of the leaders): the family that looks after a good ties its cord sooner or later than the price; what is above the price is a gift. The table shows the real amount of the day, tried on a copy, so half a deal cannot happen.
6. **Keys.** Arrows choose and change, Enter puts one step or takes it away, F fills up with credits until they agree, Space closes, R brings the last deal back. A word, a loan, a treaty and the Form ask one time more. Keys of a talk do not reach the page around it.
7. **Every people can do every subject that its rules allow:** goods, leave, protection, peace, pardon, loan, work, votes; passage and ransom are samples until the gates (`westerlund-star-systems.md`) and the rescue have a rule.

**The three proposals, side by side**

| | 1 One line | 2 The sill | 3 In the place |
|---|---|---|---|
| Type | Barlow Semi Condensed, thin and large; Spectral italic for a voice | IBM Plex Sans Condensed, engraved small capitals for places on the sill, tabular numbers | Saira Condensed, wide spaced, drawn on surfaces; one size near, one size far |
| Line | one white line, 2 px, from the thing to its words | the ruler: one scale with fine marks | the edge of the place itself: orbit, hex, hull |
| Colour | white = yours, grey = rest, violet = not human, red = danger | cold light = what you hold, dim metal = the rest, red = danger | light on the thing = chosen, red = danger |
| Opens | the line grows out of the thing, the words follow it | a shutter in the sill turns; the picture never moves aside | you go nearer, and the words are there |
| Moves | the end of the line glides to the next thing | the ruler slides under a fixed mark | the camera flies, 0.6 s |
| Closes | the line runs back into the ship | the shutter turns back | you go away again |
| Sound | a thread that is pulled; a low note when it is tight | a soft detent; a heavy latch for an act | air and distance; a far bell for an act |
| Way between screens | five knots on the line at the foot, always there: 1 step | five stops on the sill, always there: 1 step | nearer or farther: 1 step; talk and fight open from the ship or a neighbour: 2 steps at most, and a thin ladder at the right edge gives 1 |
| Into `game.js` | `card()`, `here()`, `bar()` give their words to one part `line()`; `game.css` loses `.pan` | `bar()` and `card()` move into one sill; the stage gets 200 px less | the labels of `mapView` become planes; most work |

Map of all screens: star system, world (hexes), ship and crew, talk, fight are the five places; all others hang on one of them: market, yard, hire, research on *ship* at a port; pirates, rescue, xenoform on *talk*; powers and news on *star system*; menu on Escape everywhere.

## State (2026-12-23)

- Base: the joined world (`game-systems.js`, all systems), two months old at the start. `talk.js` reads the leaders and changes the world only by acts: `trade` buy and sell, `leaders` call, ask, passage, gift, hold, part. One purse, that of the core. The preview only: `room()` gives goods, credits and opinions, `visit()` puts the ship at the port.
- Built: three proposals on five screens; talks with all eleven peoples. Pirates use `pirates-talk.js` by the act `answer`: each answer shows its price and its odds in words, and the voice in the noise is as clear as the odds are good.
- Three rounds of criticism with pictures, two code reviews (6 MAJOR in pushed code, 1 in work in progress; all corrected, with tests). The corrections after round 3 and the pirates had no look by a fresh critic.
- Kept against the critic: the white selected row (the Administrator said yes to it in the ship hub l2), flat lists in the talks of proposal 3 (tilted ones were hard to read).
- Samples without a rule: ransom (the rescue session makes `held` and `ransom`), the Form, `HOUSE`. `BID` is gone: the leaders have the ask `bid` and the acts `hold` and `part`. `GRUDGE` is gone: the leaders answer `favour`. Modules: the ship screen has a second list, one module in one model (`moduleModel` in `one-scene.js`: maker, level, what it does better, what it costs); four invented samples until the yard answers `ask('yard', 'module', { id })` (research b15835aa has it; tried together with this page, and the real ones show). The own ship is a stand-in model until the session of the ship hub delivers.
- NOT RUN: a real graphics card, Firefox.

## Open choices

| # | Question | Options, REC first |
|---|---|---|
| 1 | Which proposal for the whole interface | One line (REC) · The sill · In the place · parts of two |
| 2 | Congress, Union, Navy, Combine: who gives a leave | all of them vote, more than half (REC) · one leader is enough, as in `leaders-talk.js` now |
| 3 | A family of the Spacers moves the price of its goods: 15 % less at most for a friend, 40 % more at most for one that it hates (`favour` of the leaders). What is above the price is a gift; below the price nobody sells | yes (REC) · no, only its cord shows it |
| 4 | The Form takes things that are not goods: days, a name, a memory, one night of your cook | keep, with a real effect for each (REC, needs the crew and world sessions) · only goods and days |
| 5 | The ASI: 45,000 cr for a part, each silence adds 22,500, after 2 to 5 times it takes nothing for 60 days, 3 parts at most in that time (rule of the leaders) | yes (REC) · one fixed price |
| 6 | Opinion that the talks start with in the preview | only in `one.js`, so that each talk can be seen; the game uses the real opinion (told, not asked) |
