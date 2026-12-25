# What the winner asks when you give up, plan

The Maintainer, 2026-12-24, 8:30 PM Central: "it's at the discretion of the victorious captain and faction politics. if you fought valiantly or if you're known as honorable, the federation might let you keep the ship, or demand a future favor, or make you join the faction. if you're dishonorable or part of a faction they dislike, they take the whole ship, or capture your crew, or jettison them if they hate you/your faction. be dynamic"

**Problem.** A fixed table makes giving up a price that you know by heart. It must be a judgement on how you fought and who you are, and you must be able to read it before you give up.

**Designs.** 1: each faction has five steps from hate to respect; the fight, your name, politics and the captain pick the step (as `COMES` in `rescue-data.js` does for rescues). 2: 1, and you may answer one time. 3: a full talk, as with pirates. **Choice: 2.** 1 leaves nothing to say; 3 is a second game after each lost fight. Build 1 first, then the answer.

**What the captain reads** (all exists)
| Reading | From |
|---|---|
| You fought well | Share of his weapons that you broke, times his size against yours, and a little for each turn. Your own damage counts nothing. A shot at pods or people outside takes all of it away |
| Your name | News that this faction has of you (`leaders-know.js`): saved, spared, fed, promises kept, against robbed, sold, left to die, broken promises. A shot in a war is no shame. Only what they heard counts |
| Politics | How they stand to you, and to your flag (`standing`, `TOWARD`); `hates()` when you hold a Demiurge thing |
| The captain | His two traits. A known captain (`join-rivals.js`) keeps his; each other one gets them from the seed and his ship, never from the shared dice. A captain that you once spared asks one step less |
| Before | Each time you gave up to them in the last 200 days: worse. Without a real fight nobody but the UIC gives the best step |

**What each one asks**, from hate to respect. In brackets: what a captain of another nature asks
| Faction | Hate | Low | Middle | Good | Best |
|---|---|---|---|---|---|
| Golden Federation | people thrown out into space, ship taken | the ship (cold: prisoners) | prisoners (greedy: load) | favour (loyal: join us) | go, with your ship |
| Union | the ship and a trial | prisoners (cold: ship) | load (careful: weapons) | your word not to fight them (greedy: load) | go |
| Navy | prisoners for 21 days | weapons (cold: prisoners) | weapons (kind: favour) | favour (kind: go) | go |
| No More Beyond | the ship | a debt (greedy: ship) | load (careful: debt) | a contract, which is a favour (greedy: load) | a small invoice |
| Spacers Guild | the ship | load (cold: ship) | load (honest: favour) | favour (greedy: invoice) | go |
| UIC | weapons | weapons (kind: favour) | favour (kind: go) | go | go |
| The Congress | prisoners, and the offer | the same (greedy: load) | load (loyal: join us) | join us (honest: favour) | go |
| ASI: one mind, no captain; the fight means nothing to it | the ship | the ship | load | favour | favour |
| Pirates | thrown out, ship taken | load (cold: ship) | load | load (kind: go) | go |

"Load": a cargo worth 3,000 cr or more, else one module that this faction wants. The Reach eats and the Xenoforms do not speak: there "Give up" is grey, with the reason; the pod is the way out (`rescue-data.js`). Prisoners are a third of the crew, taken by him, never offered by you: they wait in his cells (`lostTo`, `join-crew.js`) and come back by exchange or ransom. A favour is a promise with 200 days (`PROMISE`, at most 2 open; a third is not taken). To join breaks an older oath, and is always a question: join, or the load.

**What the player sees.** Before the fight, one line with two ends: "If you give up now: your ship. If you fight well: a favour." In the fight, the line follows the fight. At the end, two or three lines: "Captain Sorn of the Golden Federation decides. You fought well. Your name is known here. He asks for a favour." The page and the result use one function without dice, so they are the same. Then one answer: accept; name a deed that he has not heard of (honest or loyal captains, one step better); pay 30 % of the ship's worth (greedy captains, No More Beyond, Spacers Guild, pirates); or fight on. No answer names people.

**A bad end has a warning.** Thrown out happens only at hate (a hunt for a Demiurge thing, a standing of -75, or shots at pods), never by a kind captain. The line before the fight says it in red, with the reason. Those people are then outside (`adrift.js`), and you are in a pod: the game goes on.
**After the last ship:** what exists. The rescue call, then a loan ship for 20 days of work, or a debt with 10 % a year (`WORK`, `LENT`, `FEE`). A kind captain does not ask much from a last ship.
**Truce.** @@TRUCE@@

**Tests and first numbers.** @@TESTS@@
