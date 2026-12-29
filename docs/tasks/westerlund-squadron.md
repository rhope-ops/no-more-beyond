# Four against four: captains, places, the leader's call

The Maintainer (2026-12-29): "i don't like how all my union ships are pointed the same direction--i'm hoping to see like, individual combat between them and other ships while i fight my own, and see enemy ships gang up on one vulnerable target and vice versa."

**How it works** (`lock-captains.js`, only for the fight `squad`; the old fights give the same events, seed by seed). Each ship has one opponent, `s.on` (0: the player). Its captain looks round every 4 s, at once when the opponent is gone, and gives points: opponent weak (under 60 % hull or a part gone) 4, a friend is on it already 1.5 more, the present one 2, nearest 1, it attacks a friend under 35 % hull 3, two on it already -4, three: never. At most two enemies are on the player. One is always there. A second one comes when he hits it or keeps his cursor on it for 1.5 s, and leaves when he leaves it alone.

**A duel without the player:** each ship solves its opponent and fires a volley. No flares, no slow motion, no red lines: only a shot at the player warns. Own ships lose shields and parts and break up by the same rules as enemies.

**Places:** the enemies keep their places round the player, and an enemy that turns to an own ship comes toward it. An own ship goes to its opponent: right of it (the cruiser), left of it, or high behind it. Duels are fought 2.7 km away (more with a capital ship), nearer than the ships that line up on the player: a cruiser is about 120 to 150 px long on a small screen, an escort 60 px. In the picture for 95 to 100 % of the time at three screen sizes, by the eye alone.

**Measured** (test players, 20 battles each, Union against Congress):

| Ship, hand | Won | Played | His part of the harm | Own ships lost | Two on one of theirs | Two on one of ours |
|---|---|---|---|---|---|---|
| Cruiser, poor | 20 % | 57 s | 31 % | .7 | 44 % of the time | 33 % |
| Cruiser, average | 85 % | 81 s | 43 % | .5 | 65 % | 23 % |
| Cruiser, good | 100 % | 76 s | 52 % | .1 | 77 % | 15 % |
| Capital ship, average | 95 % | 71 s | 56 % | .3 | 76 % | 13 % |
| Escort, average | 90 % | 99 s | 23 % | .7 | 68 % | 20 % |
| Cruiser, only dodges | 0 % | 64 s | 0 % | 1.9 | 16 % | 61 % |

A duel of cruisers takes about 47 s, of escorts 45 s, a cruiser needs about 44 s for an escort. Three captains against three, without leaders, win 10 %: theirs have 1.4 times the hull, so the battle hangs on the player.

**The picture:** each ship points at its opponent. Only what comes at the player is red, a shot between others has the light of its maker, and its sound lies 5 dB lower. No words for what breaks between others. When two or more attack one own ship, its name says so in red ("2 on it"): there help is needed. The own fight keeps its camera, slow motion and close-ups, and a kill by an own ship never takes the picture away.

**Not proved:** a real hand, and the speed on a real graphics card.
