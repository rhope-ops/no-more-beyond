# Plan: Xenoform behavior (no code yet, 2026-12-23)
Status: draft for review before any code. Administrator: "Worth making deeper: ... Xenoform behavior."
**Hard limits.** Not playable. Nothing of theirs is installed on a ship; recovered pieces go to research only. Mystery is never solved (evidence fits all three ideas: Demiurge legacy, seekers of Demiurges, or something else). Equal-size combat target: five equal-size Union ships match one Xenoform ship; other factions keep their own strength ranks. Dread comes from the unknown, not warnings or dialogue.
**Problem.** Today `game-war.js` `visit()` spawns one Xenoform ship every 48 days (`day % 48 === 30`) at the busiest place, fights for 2 days, then vanishes. There are no patterns to learn, no way to use their presence, no tension before arrival, and no lasting trace after they leave.
**Designs (simplest first).**
1. **Triggered visits:** keep `visit()`, replace the 48-day clock with a seeded schedule biased by nevenite mining, kilo structures, and Demiurge tech carried; leave a hex trace. Low cost (<0.1 ms/day), still mostly random.
2. **Seeded motives, hidden state, observable signs:** each game rolls hidden weights (never in `view`) driving *watch* (stays at sensor edge, leaves unless provoked), *harvest* (drains/seals nevenite or wrecks), and *strike* (destroys fleets or running kilo structures). Quiet signs precede arrival (sensor dropouts, cold hexes, lost probes); traces remain after departure. Factions also attack Xenoforms to capture their technology for research.
3. **Full strategic AI:** territories, fleets, economy, diplomacy states. Breaks the limit that nobody understands them, costs heavy CPU, and turns them into a tenth human faction.
**Choice and why: Design 2.** Replaces the predictable clock with real dread and player agency without humanizing Xenoforms. Hidden weights keep motives unsolved while observable signs reward careful play.
**What the player can learn.**
- Which hexes went quiet before arrivals (correlate dates, nevenite extraction, and kilo runs).
- What provokes *watch* into *strike* (target lock, close approach, carrying Demiurge tech).
- Where *harvest* leaves intact wrecks or cold `xenotech`, and that rare temperament shifts break old rules.
**What the player can use.**
- Stay silent and evade during *watch* instead of facing a Xenoform ship alone.
- Time salvage right after a Xenoform clears a busy faction fleet (`xenotech` + wrecks).
- Study `xenotech` at a lab, or report/sell sightings to leaders for credits and standing.
- Watch faction fleets raid Xenoform contacts to take `xenotech`, and scavenge the aftermath.
**What the player can fear.**
- Silent loss of convoys, probes, or forts near rich nevenite with no radio report.
- Unreadable sensors (dropouts, wrong hull size) before sudden contact.
- A *strike* against a running kilo structure or the player's own station when staying too loud.
- Total loss if caught without jump fuel or escape pods.
**What can go wrong.**
- *Predictability:* no fixed modulo day, no UI label naming motives, no guaranteed safe rule.
- *Unfair wipes:* zero spawns on player during days 1-15; never lock the only exit gate; >=1 silent sign before a *strike* at a player-occupied place.
- *Balance break:* `xenotech` stays research-only and rare; faction war must not collapse (<=1 faction wiped per 6 seeds).
- *Secret leak:* `view()` exposes only observed signs, traces, and witnessed/bought reports—never hidden weights or next arrival day.
**Tests with numbers (before any code merges).**
- **Union 5:1 combat:** 200 equal-size 5v1 fights (`strength.mjs`): five equal-size Union ships match one Xenoform ship (near 50% wins); other factions are measured separately against their own ranks.
- **No fixed clock:** 6 seeds × 365 days: arrival gaps std dev >= 12 days; no modulo day holds >50% of visits.
- **Signs & fairness:** >=90% of *strike* visits at player-occupied places have >=1 sign 2-10 days prior; 0 spawns on player on days 1-15.
- **Survival & books:** 6 seeds × 5 years: <=1 faction wiped; `game.balance()` error < 1e-6; step cost < 0.2 ms/day avg.
- **Secrets & determinism:** zero hidden-motive keys in `view()`; save/load mid-run gives identical visits and hexes.
- **Hard limits:** `research` forbids installing `xft` parts; `leaders` has zero `xft` diplomacy/alliance acts; `xft` unselectable as player faction.
- **Tech raids:** 6 seeds × 365 days: factions attack Xenoforms to obtain `xenotech` (>=1 faction attack/salvage attempt per game).

**Review repairs (against `game-war.js`, 2026-12-24):**
1. Store hidden seeded motive weights, schedule, and two-phase pending queue in `w.sys.war.xeno` (never in `view()`); gate `meet()` and `block()` so passive *watch* does not auto-fight or stall convoys.
2. Execute Xenoform actions in `xenoAct()` (never `Staff.raid()`): never target gates, capture places, or raze capitals; *harvest* drains nevenite via `x.use` and sets a temporary extraction seal checked in `Staff.dig()`.
3. Spot `xft` visits in `watch()`, dispatch faction tech raids in `staff()` (`forecast() >= 0.35`, setting `provoked = true` and emitting `xeno.raid`), skip auto-scrapping `xft` wrecks in `applyFight()`, and allow AI salvagers in `join-salvage.js` to salvage unheld `xft` wrecks and haul `xenotech`.
4. Mask `xft` contacts in `game-life.js` (unreadable sensors, distorted hull size, no faction flag, silent evasion during *watch*, provocation on approach/call or Demiurge tech), and keep `game-bot.js` from suiciding into `xft`.
5. Keep `join-research.js` `seat()` aligned with `war.home`, drop `xenotech` on `xft` wrecks when no lab takes it, and keep `war` <-> `research` decoupled via events/asks.
6. Null-guard all `x.ask()` calls across optional systems; add `asks.running` + `on['xeno.strike']` in `join-kilo.js`, `asks.loud` + `on['xeno.strike']` in `join-holdings.js`, and emit `news.new` (`what: 'xeno'`) for leader sighting reports.
7. Keep `visit` events with valid `place` in `w.places`, reject `me.faction === 'xft'` in `game-core.js`, bias spawned `xft` visits ~80% `cls: 1` (scoping the 5:1 test to `cls: 1`), enforce 2-10 day pre-arrival signs and days 1-15 player safety, avoid forbidden `view()` keys (`mask`/`probes`/`heard`/`mail`/`rest`) and raw IDs in player text, and keep Xenoform step cost < 0.2 ms/day.

