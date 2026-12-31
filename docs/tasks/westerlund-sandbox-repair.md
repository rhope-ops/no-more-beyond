# Plan: the sandbox pays each trade, and there is somebody to fight (coordinator's order, 2026-12-23)

**Problem.** `docs/reviews/2026-12-23-westerlund-sandbox.md`: 48 games of 730 days. Hardly a fight, quests with a fight fail, a finished quest is no good deed, a trader has 10 times more than the others.
**Rule of the Administrator (through the coordinator).** Careful players live well, no trade is a money press, and none is hopeless.
**Done, measured with `sandbox-play.mjs`, 6 seeds, start 40,000 credits.** The player's odds follow the strength of both ships (today a fixed number).
1. Day 90: the trader's middle is at most 3 times the middle of all trades. 2. Day 730: trader, builder, quester, miner, fighter and pirate each have a middle above 222,500 (40,000 and port work alone, 250 a day), and the richest of them at most 5 times the poorest. Joiner and seeker work for an office and for knowledge: they end above 40,000. 3. The fighter has 15 fights or more in 730 days; 5 to 20 % of its fights cost the ship. 4. Half or more of the quests with a fight that are taken end well. 5. In 3 of 6 games or more the joiner takes the first step to an office. 6. No crash, no lost kg, no dead end.

**Designs.** A. *More enemies out of nothing* near the player: quick, but the world says "never an invented ship". B. *An order to attack what is really there*, with an answer from the people on board, the law that exists, and pay from real purses. C. *A new system for bounties and prey*: clean, but a second home for what `game-me.js`, the pirates and the leaders have already. **Choice: B.**

**1. Attack** (`game-me.js`: new act `attack { ship }`; `view.me.here.ships` gets `id`). Which ships: fit, not the own one, no Xenoform (the fight has no data for one), and in the same hex, or on its way to this place and there in 3 days or less. The second kind matters: a convoy has a load only on its way, never at a port (measured by the review: 0 of 5,469 days). The target always answers itself, by strength (`might`, wear):
| The target is | Answer |
|---|---|
| stronger | it fights, or tells the player to go: the meeting opens, and the player can still leave |
| about equal | half fight, half run: a mark keeps it out of reach for 5 days; it does not leave its fleet |
| much weaker | it gives up: the player takes the load, lets it go, or shoots |

*Help:* if a guard of the same owner is at the place, the strongest ship of it comes after the fight and is the next meeting. So a quest target stays the target, and who robs at a guarded port pays for it.
**Crimes.** `join-pirates.js` judges a fight that the player began (`fight.start`). I say `crime` only where no fight starts (it ran: `attack`; it gave up its load: `robbery`). The leaders today count one attack two times, from `fight.end` and from `crime.known`: `fight.end` says nothing when the law judges the fight. Who lets a ship go after an own attack gets no good deed.
**2. Good deed.** `quest.done` gets `faction` (the giver) and `reward`. The leaders hear `done` as the deed `serve`, its size from the pay, and not when a choice of the same quest was a deed already. The story names no faction, so a campaign counts one time.
**3. Quest ships.** No role goes to an economy convoy, except in quests that ask for a trader. `view.quests` shows where the ship is now, or its port and the day it arrives. A target that is taken also ends a step `disable` or `destroy` (`ship.taken`).
**4. Pay for a fight.** The winner takes the load of the loser as far as the hold has room. The prize and the 20 t of parts out of nothing go. A bounty comes from the purse of a faction at war with the loser: sample 12,000 x 3^class; the last number comes from requirement 2. For pirates only `join-pirates.js` pays, so nobody pays two times. No bounty when a quest pays for the same ship. A captured ship is sold through `yard.sell`, made wider for foreign hulls, from the purse of that port.
**5. Prices, after 1 to 4 are measured, together with the economy session.** Proposal: the depth of the market. The price falls with the stock already (`phi` in `join-economy.js`): make it steeper for what one ship can carry, no second mechanism. Risk grows with the worth of the load, because pirates see it. Mined goods: more kg for a day of work, not a higher price.

**What can go wrong.** *Farming the weak:* each attack is a crime where it is known, and a ship that gave up its load has nothing more. *War fleets lose ships to the player:* `game-war.js` already drops ships that others took. *A bounty press:* it needs a real enemy ship, a purse, and wears the own ship. *Two sessions in one file:* the world session works in `game-me.js` too: I touch only `fight.end`, the new act and `here` in `view`. *Only the number moves:* each number above is a sample, and the tests ask for the behaviour, not the sum.
**Test.** One test for each row of the table, for each crime and for no double crime; the good deed; a taken target; load, bounty and purse in balance; then the 48 games before and after, in the report.
**Order.** On the joined head: 2, 3, 1, 4, then the 48 games, then 5. A fresh review of the code before I name a head.
**Review of 2026-12-23** (fresh, before code): 6 MAJOR, 9 MINOR, all worked into this text. The new text has no second review.
