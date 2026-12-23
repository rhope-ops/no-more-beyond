# Westerlund: people adrift, what comes after the fight (plan, 2026-12-23)

**Status:** plan, waits for its fresh review. Order: coordinator, 2026-12-23 ("people adrift after a fight: rescue them, or leave them, with results"). Split agreed with the boarding session: the field is theirs (`adrift.js`, plan `westerlund-spill.md`), the world after it is mine. Words of the Maintainer: `westerlund-decisions.md`, "people in open space", and "depends."

**Problem.** After a fight `aftermath(b)` says for each person who went out: saved, taken, left or dead. The world hears nothing of it. People of others whom the player took on board vanish, and nobody can act on people who were left alive.

**Input.** In my `look()`: `q = aftermath(b)`; into `e.ships[id].rescue`: `fate` (their word where it is not null, else mine from `boats()`), `adrift` = lines with `side` or `by` of this side: `{ who, side, id, fleet, kind, name, state, by, what, inside, hurt, air }`. In a group only the first ship of a side carries the list, so nobody is counted two times.

**Designs, simplest first.**
A. Only words: a line in the log and a change of standing. Cheap, but no choice after the fight.
B. *Guests*: people of others on board are a small list in my state until a port; there the player chooses. People left alive become a call that lives for hours. Uses `answer()`, `fate()`, `feel()`, which exist.
C. Each guest is a full person in the crew system, with needs and mood. Rich, but it is a second crew, and prisoners have a home there already (`cells`).
**Choice: B**, and a prisoner goes to `cells` of the crew system, not to my list.

**1. Who becomes what** (only lines with `by` = the side of the player, and people of another side):
| `what` on the field | after the fight |
|---|---|
| save | guest |
| exchange, ransom | guest, marked as a prisoner: the port of their people pays |
| recruit | event `crew.join`; if the crew system refuses: guest |
| convert, join, repair, study, keep, food | event `people.taken { what, people }`; the crew, research and economy systems decide. Nobody hears it: guest, and food never becomes a gain by itself |
Own people who were saved: only `fate`, the crew system does the rest.

**2. Guests.** `my.guests = [{ f, kind, name, hurt, held, day }]`, at most 24 (a small ship 8, by class). No room: the rest goes into a pod with a beacon, so it becomes a call. They cost nothing until the supply system asks (`asks guests -> n`). When the ship is lost, they are in the pods with the others and go home. When another ship is boarded, they come along.
**3. At a port that lets the player in** the act `guests { f, how }`, one choice for all of one faction:
- `free`: any port that is not at war with them. Standing with them as for a pod (`FEEL.rescued`), each 10 people count one time more, at most 3.
- `fee`: only at a place of their own or of a friend of theirs: `REWARD.other` for each, a third of the standing.
- `ransom`: only for `held`: 2 x the fee, no thanks, standing down as `robbed`.
- `hand:<f>`: to an enemy of theirs who is the owner here: money and standing as `answer()` has it.
After 60 days without a choice they leave at the next port by themselves, as `free` without thanks. So the list never stays full.
**4. Left alive** (`state: left`, air of 1 to 6 h: machines and Congress bodies). One entry for each hex and faction in `my.calls`: `{ hex, f, n, kinds, day, until: day, hours }`. The player who is still there can answer it, as any call. At the next day `R.fate` decides with who is really near; a finder who needs more than `hours` comes too late. No new ship and nobody out of nothing.
**5. Deeds.** What was done on the field is said by the fight (their `deeds`), never by me. I say `rescue.fact` only for the choice at the port. One deed, one fact.
**6. Not mine:** air, boats, shooting, the Reach in the fight, the picture, how many die.

**What can go wrong.**
- *A money press:* sink a ship, sell its crew. The fee comes from the purse of the faction, only for people who really lived, and an attack is a crime already. Test: a year of it earns less than trade.
- *People two times:* as crew and as guest. Test: out = saved + taken + left + dead, and guests + prisoners + joined + calls = taken + left.
- *The save grows:* limits of 24 guests and 12 calls.
- *An old save:* version 3 of my state adds `guests: []`.
- *Their code changes:* one function `after(q, k)` reads it; without `adrift.js` or a fight without a list everything is as today.

**Test** (`join-rescue.test.mjs`): each row of the table with a made list; each choice at right and wrong ports; no room; loss of the ship with guests; 60 days; a call of hours with and without a finder; 40 real fights through `aftermath` with the two sums above; the money test; old save; guard mode, books, one seed one game.
