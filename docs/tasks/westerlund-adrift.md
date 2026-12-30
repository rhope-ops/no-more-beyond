# Westerlund: people adrift, what comes after the fight (plan, version 3, 2026-12-23)

**Status:** two fresh reviews (8 MAJOR and 4 MINOR, then 5 MAJOR); all are worked into this text, the last five without a third review. Order: coordinator, 2026-12-23. The field belongs to the boarding session (`adrift.js`, plan `westerlund-spill.md`), the world after it to me. Words of the Administrator: `westerlund-decisions.md`, "people in open space", and "depends."

**Problem.** `aftermath(b)` says for each person who went out: saved, taken, left or dead. The world hears nothing of it: people of others on board vanish, people left alive too, and no deed counts.

**Designs, simplest first.** A. Only words and a change of standing: no choice after the fight. B. *Guests*: a small list in my state until a port, and the choice is there. C. Full persons in the crew system: a second crew. **Choice: B.**

**1. Input.** The page asks the player on the field and calls `aftermath(b, choice)` once, before `looks()` (boarding session, in `game-fight.js`). My `look()` only reads `b.after`; when it is missing, there is no list and all is as today. The full list and the deeds go one time into the first ship of the side of the player: `rescue: { fate, adrift, deeds }`. `fate`: their word where it is not null; mine from `boats()` only for a lost ship.
The owner of a person is the owner of the ship in the world, not `fleet` (the builder of the hull). I note the owners at `fight.start`; a pirate stays `pir`.
**2. Who becomes a guest.** Only lines of people from the other side, `state: taken`, `by` = side of the player, `inside: false`. Captives (`inside`) out of a ship that is in `e.taken` stay with the crew system, which makes prisoners for each taken ship already; captives out of a destroyed ship are guests as the others. Own people: only `fate`.
Each guest: `{ id, f, kind, name, hurt, held, aim, day }`. `aim` = `what` of the field. `held` = all but `save`. I say `guests.new { guests }`. Another system can take some: it says `guests.took { ids, why }`, and only then I drop them (crew: recruit, join, convert; research: study; economy: food). When nobody listens, they stay guests, and the port decides.
**3. Room:** 8, 16, 24, 24 by class. Who has no place goes into a pod with a beacon: a call as those of `ship.lost`. The ship is lost or taken: the guests are in pods too, a call in that hex. The player changes the ship: they come along.
**4. At a port that lets the player in:** act `guests { f, how }` for all of one owner. `view.rescue.guests` = for each owner: number, names, hurt, held, days, and each `how` with `{ ok, why, cr, says }`; the page shows only that.
| how | where | money | fact |
|---|---|---|---|
| free | any port not at war with them | 0 | `rescued` |
| fee | their port or a friend of theirs, not `held` | 300 each | `help`, smaller than `rescued` |
| ransom | the same ports, `held` | 600 each | `robbed-pod` |
| hand | port of an enemy of theirs | 1,200 each | `handed-over` |

Pirates: only `hand` (any port: 300 each, no thanks from pirates) or `free` (no fact).
Money comes only from the purse of the one who pays, never from nothing; an empty purse pays nothing, and the screen says so first. The one who pays does it for at most 10 people in 90 days (so two enemies of one faction pay for 10 each); the others stay guests, and only `free` is open for them there. After 60 days the guests leave at the next port as `free`, without a fact; so nobody is stuck with a full list.
**5. Left alive** (`state: left`, 1 to 6 h of air). The world steps in days, and no finder can come in 6 h (measured by the review: 9 % at the least distance). So only the player can still save them, on the same day: a call `{ hex, f, n, kinds, day, until: day }` of people of the other side. Its boat is built from `n` and `kinds` (today a call has 5 people at most and one kind: that is repaired with it). Who waits a day finds nobody alive. Calls become one only with the same hex, owner and last day; the one that ends first is shown first. When 12 calls exist, the one with the fewest people goes.
**5b. Each answered call goes the same way.** `answer` takes the living people on board as guests, as far as there is room, and pays nothing at once. Money, limit, purse and fact are only at the port. So a call is no way around the limit, and one rescue has one thanks.
**6. Deeds.** I say them: for each kind and owner one `rescue.fact` at `fight.end`, with the number of people: shoot → `murder`; left → `left-to-die`, for people with a call only when the call ends without an answer; save and refused → nothing: the choice at the port says the one fact. Only deeds with `by` = side of the player and `own: false`. When `guests.took` says food, study or keep: `murder`. `seen` = the owner only when somebody of them was near or got away, else nobody.

**What can go wrong.** A money press (limit, purse, test) · people two times (each person has an id; test by id) · the save grows (24 guests, 12 calls) · old saves (version 3 adds `guests: []`, `paid: {}`) · deeds two times (the boarding session says none).
**Test.** Each row with a made list · 40 real fights: each foreign `who` that is taken, by id, is exactly one of guest, call, taken over · nobody listens; somebody takes some · leaders on: fee thanks less than free · 12 people left · a pirate in a Union hull brings no thanks of the Union · own ship lost and taken · an empty purse · a year of selling crews earns less than trade, also at war · 60 days · old save, guard mode, books, one seed one game.
