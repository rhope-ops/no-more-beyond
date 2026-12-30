# Westerlund: sound and music in the playable game

Paths are in `previews/westerlund/`. Order of the Administrator: "guns should scream and roar with thudding presence", immense weight; fights with "slick synthwave and dnb energy"; Xenoforms "terrifying and dreadful"; nothing from the first game's music.

**Problem.** `game.html` is silent. The fight already says what it hears (`FightEar` in `show-field.js` fills `view.heard`), but the stage of the game page has no `Sound`, so nobody plays the list. The music (`audio/music.json`) is only a list of samples on the shipyard page.

**Designs**
1. *Give the game's stage a `Sound`, nothing more.* A few lines. The fight sounds, but ASI guns use the common sound, all other ships have one distance and one side, no engine, no reactor or magazine, plan time is only a cue, no music, no settings.
2. *1, with a class of the game on top.* `game-sound.js`: `GameSound extends Sound` (names of the game, two levels, one roof for effects and music, limited retries) and `GameEar extends FightEar` (real distance and side of each ship, guns of ASI). What a hull does (magazine, reactor, vent, pods) goes through `Sound.ship()`, the path of the shipyard. `game-music.js`: a player with streaming `<audio>` elements. The engine files do not change, so the shipyard cannot break.
3. *A new engine for the game.* Two engines to keep, and the measured mix of `sound-bus.js` would be lost.

**Choice: 2.**
- *Fight.* `GameEar` takes the place of `fight.ear` before the first picture. It gives shots, hits, shields, orders; it drops `ship` events, because `Sound.ship()` alone voices the log of the hull (tank, magazine, reactor, breach, alarm, vent, pods, large parts). Own ship near and left; others by distance and by the side of the picture. An enemy that the player cannot see is silent, only its missiles are heard. A rest between equal sounds counts for each ship. Engine: a loop of the faction while a ship burns, own ship and the one in the picture.
- *Time stands still.* The voices of the fight fade in .5 s, then one low console bed and the planning piece. Voices of the interface and the bed belong to no fight: they go on when the picture changes.
- *Map.* Low bed; select, confirm, refuse, dock, cast off, folder jump, gate, meeting, stores low. By order, never by hover; a warning comes one time for each time that it becomes true.
- *Music.* Roles: map, plan, fight (own pieces against ASI and UIC), xeno; after a fight one quiet map piece for won, one for lost. Second edition only (`westerlund_score.py`: own instruments, not refused). Each role keeps its place in the piece, because a turn of a fight lasts about 6 s. Linear fades of 1.5 to 4 s whose sum is never over 1. On the map a pause follows each piece.
- *Xenoforms.* The game has no meeting and no fight with them yet (`game-me.js` lets them pass by: no hull data). What it reports is the news `visit`: Xenoforms at a place. In the player's field, and only if the two days of the visit are not over: the dread sound and the Xenoform piece; elsewhere: nothing. A fight with one, when it comes, takes the piece too.
- *Settings.* `Sound` and `Music` with a level each, in `westerlund-look` (the settings of the page), not in the save. They stand in their own element, visible in each view, also in a fight; their keys do not reach the fight. The context runs while one of the two is on; Sound off closes only the way of the effects.
- *Files.* `game-audio.mjs` reads the lists of the two modules and writes a folder with only these sounds in packs of 1.8 MB at most and only these pieces. It counts what the player loads (all versions, far and hold), not only what is heard. Bytes are moved, not encoded again.

**What can go wrong**
- A browser gives no sound before a click: the context is made in the first click, music starts only when it runs.
- Many events in one step (a catch-up picture): `Bus` lets priority 3 and more pass its limit, so `GameBus` starts at most 5 in 50 ms (7 for the largest).
- Files are missing: each file gets two tries, a missing list ends all tries of this visit; a piece that fails is left out. No text for the player.
- Memory: a fight decodes many versions. Pieces stream. Measured: decoded seconds and MB.
- A pause on the main thread: making a loop costs some ms, so it is made in steps of about 1 ms, before it is needed.
- The browser may not tell a level inside a fade (Firefox): each voice and piece works out its own level.
- A hidden page: the context stops and the `<audio>` elements pause; fades are on the clock of the context.
- Effects and music together clip: one soft roof after both.
- A closed fight leaves voices: `stop()` fades the voices of the fight; the test counts voices after the end and in a second fight.
- A new name in `FightEar` is not in the upload: the test plays fights without a page and compares each heard name with the list.

**Test.** `game-sound.test.mjs` (node, a pretended AudioContext): names, sides, guns for each faction, no double cue, plan silence, fades, no retries, settings. `game-hear.mjs` (by hand, Chromium): new game, two fights, level each .1 s for map, plan and fight, peak, voices after the end, Sound off, missing folder, only the exported folder (no 404), page errors, script time of a frame with and without sound.
