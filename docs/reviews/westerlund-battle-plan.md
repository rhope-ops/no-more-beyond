# Review of the combat plan (2026-12-22, fresh reviewer, two rounds)

Plan: `docs/tasks/westerlund-battle.md`. Round 1: 10 MAJOR, 2 MINOR. Round 2: 10 closed, 2 changed the tests, 2 new MAJOR (test wording, crew in `sim.js`), all taken in.
All values are samples. The dose values come from general knowledge and must be checked before they are called law.

| 8 km/s slugs, 3:1, 30 km | 150 m | 600 m | 1500 m |
|---|---|---|---|
| Guns x MW | 2 x 24 | 6 x 60 | 12 x 220 |
| Slug kg / goes through steel | 4 / 0.20 m | 9 / 0.28 m | 34 / 0.43 m |
| Plate round vital parts (round 2) | 0.40 m | 0.55 m | 0.85 m |
| Laser MW / burn-through | 8 / 19 s | 40 / 6 s | 150 / 2 s |
| Shield GJ / cooling MW | 0.2 / 12 | 2.2 / 80 | 14 / 480 |
| Shield full after / off (back at 40%) | 20 / 10 s | 30 / 15 s | 30 / 18 s |
| Off, with half of the cooling | 20 s | 30 s | 35 s |
| Flak bursts per second | 1 | 4 | 10 |
| Radiator | component, 900 K, 67 kW/m2 | module, 1200 K, 212 kW/m2 | same |
| Powered belt MW | none | 10 | 40 |
| Heat lance: beam / heat drawn, MW | none | 30 / 200 | 120 / 800 |
| Particle beam MW | 8 | 40 | 150 |

Duel of two equal 600 m ships (simplified, 150 fights for each pair, about +-4 points): stagger wins 68% against all at once; the best counter (drop your own shield early) holds stagger to 53%. Nearby values gave 56 to 73%.

| Dose, gray | Effect on a person |
|---|---|
| 4 to 5 | half die, in weeks; still fights today |
| 10 to 30 | sick within the hour |
| 30 to 80 | down within about 5 minutes, may come back for a short time |
| 80 and more | down in minutes, for good |
| 200 | down within one turn (weakly documented) |

Neutral hydrogen beam, 1 GeV, spot of 10 m; energy for 200 Gy: bare skin 0.9 MJ/m2, 0.15 m steel 2.2, 0.55 m steel 24, 1 m water 3, 2 m water 10. Secondary particles are not in these numbers.
