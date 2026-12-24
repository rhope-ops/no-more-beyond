# Plan: Xenoform behavior (no code yet, 2026-12-23)
Status: draft for review before any code. Maintainer: "Worth making deeper: ... Xenoform behavior."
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
