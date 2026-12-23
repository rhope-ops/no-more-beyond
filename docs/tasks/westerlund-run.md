# Plan: the frame of a run (order of 2026-12-23; pure modules, no pictures)

**Outcome.** A sandbox run ends only through the home gate of the Demiurges. Factions hunt whoever holds their work. A campaign can start again as New Game+. Done = the tests below pass on 200 seeds.

**Problem.** Nothing gives a run an end, a hunt or a memory between runs. The end must take real steps, differ by seed, need more than one lucky find, and never be lost.

**Designs for the search, simplest first**
1. One chain of clues in a fixed order. Easy to test; each run has the same shape, and one lost clue blocks all.
2. Three threads (where, how to open, how to arrive). Each thread is 2 to 4 steps, drawn from a pool by the seed. A step is a kind of act at a kind of place in one star system. Sources are generated without end: a failed or lost source is replaced by the next one.
3. A deduction over many candidate worlds. Rich; a lucky guess can finish early, and it is hard to prove that each seed ends.
**Choice: 2.** Findability is true by construction, and the earliest end is countable.

**Rules (`run.js`)** Westerlund is 24 systems made from the run seed; they stay after the pod, and all are reachable (assumption). Each step binds one system and one place made by space-gen with a family that it asks for, so it exists. Threads hold 7 to 10 steps together, each in its own system. Sources have no end. lose(step) is the one road for every loss of a carried key (wreck, boarding, gift, sale, mutiny); the step gets its next source; knowledge stays. A key is not Demiurge technology. The home world has no place until all threads are complete, then: find it, fly to its gate, leave.

**Hunt (`hunt.js`)** A sight (scan, use, witness) becomes a report with a day of arrival, by the ways of intel-run.js: a ship that gets away, a message by chance (STYLE.relay), a pod by chance, the mind of a Reach pilot. A report can be caught on the way. bring() of intel.js takes it once; the fact is kept in K.demi (bring alone stores only ships). The Navy and UIC pass it on, the Spacers sell it. Once known, the faction stays hostile (war, ports shut, no trade) while the player holds anything Demiurge; only the last sighting fades. Each faction acts by its own ladder and by the boarding answers of 2026-12-23: Union and Federation demand, then board with military crews; NMB offers, then boards; Spacers cut the part off and flee; ASI offers, then cuts it out, never takes the ship; Congress offers, boards only a dead bridge; the Reach takes the pilot and valuable people; Navy and UIC never board (the Navy strikes to disable; UIC asks and shuts its ports, and fights only if fired on); the Xenoforms come, and no reason is known.
GIVE_ENDS_HUNT (one switch, default true): the gift wins that faction; the others stop when word of the gift reaches them; it counts only when nothing Demiurge is left aboard (assumption, confidence low).

**New Game+ (`runsave.js`)** Save v1: { v: 1, run, points, unlocked: [ids] }. next(save) keeps half the points (sample) and all unlocks; ships, crew, money are not in the form. ngPlus(run number, seed): same missions; a data record { strength: +15 % each time, cap +60 %, wars, events } that the campaign screen reads later (not wired: campaign-nmb.js is not mine to change here). A bad or newer save is refused with a reason.

**Quests (`quests-run.js`, joined to QUESTS)** Frames: delivery of each of the 5 goods (food only to a colony), rescue, prisoners, rare crew, ruins. New tags: the goods, jobs prisoner and specialist, demi:*; quest-world.js makes them with an own random source. Ruin texts draw evidence evenly for the three ideas (their heirs, seekers from outside, something else): an observation or a named believer's claim, never proof.

**What can go wrong**
- A source asks for a place that no system has: each step kind names a place tag that space-gen gives, and the test proves it over seeds.
- The player waits out the hunt: knowledge fades, but use and witnesses renew it; that is the intent.
- Quest texts settle the mystery: a test reads all of them.
- Other sessions change interfaces: stand-ins sit in one object each, so a swap is one line.

**State (2026-12-23).** Code and tests are in `run.js`, `hunt.js`, `runsave.js`, `quests-run.js`; names and keys are stand-ins; no screen reads them. The home world is also the last choice of the campaign: leave (New Game+) or stay (the same world as a sandbox, the gate stays). Quest lines to leadership belong to the campaigns work.
**Open.** Pay of the delivery quests is a sample until eco.js is merged (pay from the price, never more than the worth of goods that the player can buy).

**Test** (`run.test.mjs`): 200 seeds finish with random failures, 3 wrecks and losses of carried keys each; none finishes in fewer than 7 finds; runs differ; the hunt reaches the player by each faction's way and never before it knows; save round trip and refusals; quests fit and can be finished.
