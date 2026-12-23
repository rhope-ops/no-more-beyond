# Plan: the kilo structures in the nine campaigns (plan only; the rules are in `westerlund-kilo.md`)

**Outcome.** In each campaign the player works for the structure of the faction and hears how it stands, up to the end. Done: the walk test finds no dead end in any state of the structure, and the played games (18 campaigns, 6 seeds) still end.
**The hard fact.** A structure needs 1,100 days or more to first light and 300 or more to find. A campaign ends after about 400 days (median 394 to 458 in the four parts of 108 played games; the longest 1,415). So a story that shows it running would almost never be true.
**Designs.** 1. Only lines in present missions: cheap, but the first goal is then only talk. 2. One new mission for each faction about the building, and lines that follow its state. 3. Two new missions, the second about the running: false in most games today. **Choice: 2;** 9 new missions, 190 in all. Design 3 comes back only if the Maintainer picks B below.
**Fit already (36 of 181), each gets lines (`also`) that appear only in the fitting state:** the 18 trail missions, the 9 last ones, and one war mission for each faction (table). The other 145 stay word for word, `training.js` too.

| Faction, structure | War mission that fits | New mission, directly before the first `trail` mission, so newcomers play it too |
|---|---|---|
| No More Beyond, The Due Date | `nmb.both-sides` | The last nevenite of a poor port is for sale. Pay the price, pay what it is worth, or report the port as empty |
| UIC, Open Question | `uic.a-year-of-silence` | The best mirror was ground by a prisoner of war. Use it, name the prisoner on it, or ask first if it may be used |
| Union, The Meridian | `exu.lane-twelve` | People read it, and 400 readers were drafted from one town. Send half home, draw lots, or ask who wants to stay |
| Federation, The Crown | `gfd.tribute` | Machines build it, nobles sign it. Put the name of a machine on it, or not |
| Spacers Guild, an ally | `spc.a-word-for-sale` | Two builders ask for freighters. Speak for one, for the other, or for a full price. The Guild decides; the player only urges |
| Navy, The Long Watch | `jsn.the-listener` | Living people call from a wreck beside the quiet yard, and a rescue makes noise. Go, go dark and slow, or ask others |
| The Congress, Quorum | `cng.how-many` | It wants more minds than have offered. Ask loudly, wait, or lend your own for a night |
| The Reach, First Nerve | `mma.the-harvest` | It grows towards a hall where the young sleep. Cut it, move the young, or lie down between |
| ASI, one that is taken | `asi.the-mirror` | A builder leaves a door open, and does not know it. Report the door, shut it from inside, or tell the builder |

**The lines.** States: none known, secret but known to the player, building, runs, fallen, taken. A new mission is true in each state: the scene is about a part, a person or a price, not about the finished thing. In stages 1 and 2 only the own faction speaks of its structure, and only to its people; one of another faction gets no name before stage 3, a rumour or a spy ("somebody builds something large").
**What a choice does.** A flag that a later mission reads, and one event `story.kilo { f, deed }` with deed `guard`, `leak`, `noise`, `open` or `urge`. The kilo session decides its weight. The story gives no goods, no share and no thinking days: a share comes only from goods that the player brings.
**No dead end.** The mission stands at the capital, or where casting finds a place. One option has no condition. Nothing waits for a stage; the trail waits only for the search, as now, and a `kilo.lead` shortens it.
**The ends.** Still two: through the door, or stay. New is one line for the state: it is not ready, it still thinks, it fell, it was taken, or it found the place (then the faction waits at the shut gate, only if kilo question 1 is A). Who stays sees it finished in the sandbox. No text says what the makers or the Xenoforms are.
**Work.** `campaign.js`: the state of the structure as one more thing that a condition may read (`READS`), also in the walk; `join-story.js`: the only calls to kilo. Needed from kilo, not agreed yet: `asks.state { f }` with only what the player may know, and an ear for `story.kilo`. Order: No More Beyond and the ASI as a trial, then seven. Test: the walk in all six states, the 108 games with `join-kilo.js`, secrecy of stages 1 and 2, each new flag is read later, one fresh reader for the texts.
**Question for the Maintainer.** Shall a structure run inside a campaign? A: no, the campaign shows the building, and the sandbox shows the rest. B: yes, a campaign starts when all structures are years old already (stage 3), and each faction gets a second new mission about the running (REC: the first goal of the war is then seen in the story; it costs 9 more missions and new bills in kilo). C: a campaign gets longer.
