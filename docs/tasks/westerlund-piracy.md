# Plan: piracy as three trades (order of the Maintainer, 2026-12-23; pure modules, no pictures)

Status: draft for a fresh review. Words of the Maintainer: "take initiative and flesh them out with meaningful rewards and decisions."

**Outcome.** The player can live as a victim, a hunter or a pirate, and each has choices with a price and a reward that no other trade gives. All of it moves real loads and real ships. A group stays a handful, and no firm faction comes. Done = the tests below pass in the whole game.

**Problem.** Groups live, hide, demand and sell, but they have no home that one can find, a load is lost for ever, nobody can lay a trap, and the player who joins gets only a share.

**Designs, simplest first.** (1) More rows in the talk: cheap, but all choices happen in one meeting. (2) Five small deals with a state between two meetings (`my.deals`), each made of parts that exist: hexes, ships, holds, the law. (3) A pirate town as a place of the core: rich, but it breaks the roads of the war, gets taxes, and is a firm faction in all but name. **Choice: 2.**

**What is new** (`piracy-data.js`, `piracy.js`; `join-pirates.js` calls it)
| Thing | Choice of the player | Reward that no other trade gives | Price |
|---|---|---|---|
| **Den.** A group that lives long keeps its loot in one hiding hex (at most 3 in a star system). It is found by search, by a tip, or by following | take it (fight the guard) · sell the place to a faction · keep quiet · trade there | the loot of many raids, with the names of its owners; guns and paint without a question | they hunt you · they move away · you are an accomplice if somebody sees you there · dear |
| **Owner of goods.** Each stolen load keeps the faction that lost it | bring it back · sell it to a fence · keep it | standing and a finder's share of 30 % · 42 to 60 % of the price at once | time · a port of the owner can know it (hash of the load, never a dice after a reload) |
| **Protection.** A group sells peace for 60 days, for one body | pay · refuse · pay and inform | no demand there, and a warning when another group waits | dear for a poor ship; other groups do not care; a crime for some laws |
| **Escort.** A hired group or a hired captain flies with a load of the player | whom to trust | a full slow ship passes a bad place | a hungry group with a bold leader can turn on you; the sign is there before |
| **Bait and trap.** The hunter shows a full hold and waits in a hex | what to load, where, how long | they come to you, one by one, with the reward on their ships | they take the load if you lose; a careful leader smells it |
| **Ransom.** People taken by pirates are real people of a real ship | pay · free them by force · carry the ransom for a faction | thanks of a faction or a family, a person who joins | they die or leave with them after 60 days |
| **Amnesty.** The player carries the offer of a faction to a group | speak true · sell the group out at the meeting | a captain who owes you, ships for the faction and its thanks | your word is known: each other group hears of a lie |
| **What the crew of Deserters wants.** Each group has one wish: home, a doctor, revenge on an officer, a new hull, food for a family | help or use it | they fly for you one time without pay, or tell their den | goods, time, or a crime |

**The player as a pirate.** With a group of its own the player says who is prey (`order`), and what happens to the people: let go, ransom, take in. Each way makes its own name: a crew that lets people go gets more payments and fewer fights, a cruel one gets more fear, larger guards and a higher price on its head. This name is one number for each group, made from its deeds, and it is known only by those who lived to tell.

**Best prey.** Loads for the great structures (`join-kilo.js`): when that module says that a place collects for one, a group prefers its loads. Without it, nothing changes.

**Where it lives.** The den is the hold of one worn ship of the group that stays in the hiding hex. So no kg is outside the books, and who takes the den takes a ship. A group of one ship has no den.

**What can go wrong.** A money pump (buy at a den, bring back for a share): the finder's share is paid only for goods that the player did not buy. · Dens end all hunger: a den holds what its ship can hold. · The answer of a turncoat leaks: `view` gives only the sign. · Too many choices at once: at most three at a time on the screen, each with one line of price and one of reward. · Slow: all deals are looked at in the daily step of the group that has one; limit 1.5 ms a day.

**Order of work.** a. owner of goods and den. b. protection, bait, escort. c. ransom, amnesty, wishes (they need people of the crew module). d. the name of a pirate player, best prey.

**Test, numbers fixed before the code** (whole game, 20 seeds, 3 years). A den exists in 30 to 90 % of the seeds at some time, never more than 3 in a star system. Each choice of the table is possible in at least 5 seeds, shows price and reward before, and changes the books only through the tools; balance under 1e-9. Three simple players (victim who pays, hunter, pirate) and a trader with the same first ship: each earns, none more than 3 times the median of the others. A bait draws a group in 20 to 60 % of 10-day waits in a bad place, and in under 5 % in a quiet one. An escort turns in 5 to 25 %, and in at least 70 % of these a sign came before. Save and load in the middle give the same end. Pirates stay under 9 ships in a star system. No secret in `view`.
