# Four against four: captains, places, the leader's call

The Maintainer (2026-12-29): "i don't like how all my union ships are pointed the same direction--i'm hoping to see like, individual combat between them and other ships while i fight my own, and see enemy ships gang up on one vulnerable target and vice versa."

**How it works** (`lock-captains.js`, only for the fight `squad`; the old fights give the same events, seed by seed). Each ship has one opponent, `s.on` (0: the player). Its captain looks round every 3 s, at once when the opponent is gone, and gives points: opponent weak (under 80 % hull or a part gone) 4, a friend is on it already 2.5 more, the present one 2, nearest 1, it attacks a friend under 35 % hull 3 (the player is a friend too: own ships come when he is nearly done), two on it already -4, three: never. At most two enemies are on the player, three when he has less than 60 % of his hull. One is always there. A second one comes when he hits it or keeps his cursor on it for 1.5 s, and leaves when he leaves it alone.

**A duel without the player:** each ship solves its opponent and fires a volley. No flares, no slow motion, no red lines: only a shot at the player warns. Own ships lose shields and parts and break up by the same rules as enemies.

**Places:** the enemies keep their places round the player, and an enemy that turns to an own ship comes toward it. An own ship goes to its opponent: right of it (the cruiser), left of it, or high behind it. Duels are fought 2.7 km away (a little more with a capital ship), and the big pair stands 4 degrees higher, so that it is not behind the numbers of the display, nearer than the ships that line up on the player: a cruiser is about 120 to 150 px long on a small screen, an escort 60 px. In the picture for 95 to 100 % of the time at three screen sizes, by the eye alone.

**The call of the leader** (key F; the Maintainer agreed to it on 2026-12-29): each perfect shot and each perfect dodge of the player gives one point, a kill chain of three hits or more gives one more. With 4 points the gold line below the ship is full and F is ready.
- Cursor on one of theirs: all own ships turn to it and fire about twice as fast for 5 s, with 1.2 times their usual harm. The harm is 2.3 times more when its shield broke less than 3 s before the call.
- Cursor on one of ours, or on the player's own ship: they fire at its attackers for 6 s. The attackers lose their solutions, nobody new can choose the ship, and it takes half of the harm (the player's ship too). An order given in the pause or in slow motion waits, and is dropped without a price when that ship is gone.
- **Its price:** whoever fought a called ship keeps it, solves it twice as fast and hits it 1.35 times as hard, from behind.
- The word "No" comes with its reason: not full yet, nobody left, nobody attacks that ship.

**Harder captains** (22d; the average player won 88 % before): they look round every 3 s, solve our ships 1.4 times as fast and the player 1.7 times as fast as in the other fights. A third one goes for the player when he has less than 60 % of his hull. Their hull went down from 1.4 to 1.2 times.

**Measured** (test players, 80 battles for each line, 100 for the average cruiser, Union against Congress; about 5 points of chance in each number). Good calls: at a broken shield, or for a ship in need. Any: as soon as it is ready, on any ship.

| Ship, hand | Without the call | With good calls | Other calls |
|---|---|---|---|
| Cruiser, poor | 6 % | 16 % | |
| Cruiser, average | 60 % | 69 % | any 71 %, at once on a whole ship 61 % |
| Cruiser, good | 99 % | | |
| Capital ship, average | 65 % | 84 % | |
| Escort, average | 63 % | 75 % | |

A battle of the average player takes 55 to 70 s. He does 45 % of the harm with a cruiser, 61 % with a capital ship, 33 % with an escort. Two or more are on one of theirs for about 64 % of the time, on one of ours for 13 to 19 %. **Weak points:** a poor hand nearly always loses, a good one nearly always wins, and the test players do not show that a well-timed call beats a call at any time.

**The picture:** each ship points at its opponent. Only what comes at the player is red, a shot between others has the light of its maker, and its sound lies 5 dB lower. No words for what breaks between others. When two or more attack one own ship, its name says so in red ("2 on it"): there help is needed. The own fight keeps its camera, slow motion and close-ups, and a kill by an own ship never takes the picture away.

**Not proved:** a real hand, and the speed on a real graphics card.
