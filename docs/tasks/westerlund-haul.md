# Westerlund: space by role, and how a wreck comes home (plan, 2026-12-23)

**Status:** plan, waits for its fresh review. Order of the Maintainer (2026-12-23): "how do players or ships haul wrecks? do they have a transport ship they load salvaged items into? some kind of towing? a depending on role a ship should have limited internal space for salvage" and "a cargo bay is a module, yes. ships would have different sized ones or multiples of them based on their role." Also: a fighter must be able to live from wrecks. Every number is a sample.
**Problem.** `HOLD` in `game-me.js` goes by size only (300 / 3,000 / 20,000 / 50,000 t): a warship carries as much as a hauler. A wreck comes home in the hold, by a tow or by a tug, and nobody else ever fetches one.
**Done.** One function gives the space of every ship; each way home shows cost, days and risk before; others fetch wrecks with real ships; measured: what a small warship, a hauler and a pair bring home from the same wreck. Old saves open.

**Designs, simplest first.** A. A factor for each role tag on `HOLD`: one line, but the builder makes no choice and a lost bay changes nothing. B. *The space follows from the parts of the design*, worked out when it is asked, never saved. C. Each bay with its own list of goods: true, but each system that moves goods must name a bay. **Choice: B**; a hit in a bay costs its share of the goods.

**1. Space** (`space.js`, pure; `room(s)` in `game-me.js` calls it, so trade, pirates, quests and yard follow without a change). `space(S)` → `{ t, m3, door }` = rest + bays + containers.
- *Rest*, any ship: 200 / 1,200 / 6,000 / 15,000 t by size, door 6 m (small) or 8 m: one or two small modules.
- *Bays* (`bay`, `bay2`, `bay3` in `parts.js`, research session): 300 / 1,100 / 3,200 t, 1,500 / 5,500 / 16,000 m3, door 6 / 10 / 12 m. *Containers* (`cargo`): 350 t, 1,200 m3, open. Ship of the builder: from its design text, kept in a map by text.
- *Hull of a faction*: from its parts, plus a table hull → bays in `space.js` (warships none; scouts and gunboats half of the rest; carriers one `bay2`; the two Spacers ships have containers already). A ship with the tag `role:trader` or `role:salvage` has bays in place of its guns: 25 % of its tonnes. Today a convoy loads 12,000 t into 3,000; then 15,000 t are real.
- A place in `gone` with a bay gives no space. *Volume*: m3 for each t: metal .3, parts .8, supplies and food 1.5, electronics 3, fuel and gas 2, modules 1.25. The smaller of both limits counts.
- *Door*: width of a module = cube root of its volume. Reactor of 420 t: 8 m, so not into a small bay.
- More on board than fits (old save, a lost bay): nothing vanishes by itself, `room` is 0, and nothing more goes in.
- A hit: when a fight leaves a new bay place in `gone`, or wear rises by more than .1 in a ship with bays, that share of the goods is lost (`x.use`, "lost with the bay").
**2. Ways home.** `asks hauls { ship, to }` gives all of them at once: `{ way, ok, why, days, credits, nevenite, tonnes, worth, risk, says }`.
| way | cost | risk |
|---|---|---|
| load: best for each t first, only what fits | days of work | the rest stays: others, 60 days |
| tow whole (`tow.js`, exists) | slower, nevenite by mass | seen 3 hexes farther, no escape while the line holds; act `cast` cuts it: the wreck drifts there, then the usual escape |
| tug (exists) | money, waits for the tug's way | a real ship of the port's people: can be robbed on the way |
| second ship | its days and pay | act `load { from, to }` between two own ships in one hex; `lead { ship }`: the other own ship flies along or tows, with 4 people or a captain |
| come back | 0 | act `buoy`: my mark on the map and a claim that friends respect (`claims`), others not |
| outside | 1 module per ship, any size up to 10 % of the ship's tonnes | no door; 1.3 x nevenite; each fight in which the wear rises hits it (.5) |
**3. Others do it too.** After `ship.lost` a wreck without the player's claim draws at most one crew: the winner, the owner, the Spacers, then pirates, by who is near and by worth. A real ship with `role:salvage`: each faction builds one from its store as it builds convoys (Spacers two, pirates use a group that is near). It flies there, works by the same rules (`R.work`, one step in 5 days), loads its space or tows, flies home, and the goods go to the store there. At most 8 trips at one time. The player can meet it: help (a share), pay (it leaves the wreck), or rob it (its hold is real). `COMES.claim` stays for ships that are near by chance.
**4. A big wreck** (60,000 t and more): `hauls` shows the number of trips; the ledger, the buoy and 60 days after each visit keep it (exists).

**What can go wrong.** Careful trade earns more or less at once: before and after with `sandbox-play.mjs`, prices by the economy session · a story gives cargo that does not fit: `join-story` and quests ask `room` first; test all 18 stories · convoys fail when the tag is missing in old saves: `Convoy` ships have it since the first version, test · war fleets lose wreck goods that they got for nothing before: books and 20 seeds of 5 years · the start ship gets 550 t in place of 300: wanted, it is a trader with guns · too many acts: the page shows `hauls` as one list.
**Steps, each one green head.** 1: `space.js`, hits, doors. 2: ways and `hauls`. 3: others. 4: measure, then numbers with the economy session. Pictures (line, module on the hull): waiting list.
**Test.** Each hull and each role has the space of its table; no system puts in more than fits; door; lost bay; old save; each way: shown = real cost; a line that is cut; a tug that is robbed; others fetch, and the books close; warship, hauler and pair on 20 equal wrecks; stories, long run, time of a step under 2 ms.
