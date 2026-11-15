# T21: numbers the next build rows need (Claude, Nov 7; for the Administrator)

Each row below is an [APPROVED] mechanic whose number is not in `docs/design.md`. The worker builds the **default** as `// PROVISIONAL D3x` in `GAME`, so play can test it; the Administrator picks or edits. Card per-rank values stay in the Card Editor (T22). Only one value per line; ratios are against the current base value.

| ID | Row | Number | Default | Alternative | Trade-off |
|---|---|---|---|---|---|
| D32a | T40 SLC | Displacement of movable enemies on arrival | push to the blast edge (85 + body radius), 0.25 s | push 40 past the edge | edge: no contact the frame after arrival; +40: more safety, enemies scatter further |
| D32b | T40 SLC | Destination clearance (blocked if terrain/immune body is inside) | player radius + 8 | player radius only | +8 avoids touching on arrival; tighter allows more destinations near rocks |
| D32c | T40 SLC | Transition protection | 0 s (displacement does the job) | 0.15 s (= DSH invulnerability) | 0 s keeps SLC honest; 0.15 s hides edge cases |
| D33 | T41 NAM | Blast growth with fuel after the cap is removed | linear to 125 fuel (×2.5 radius), then √ growth: ×2.5·√(fuel/125) (400 fuel → ×4.5) | linear forever (400 fuel → ×5.8) | √ keeps "no cap" while a 400-fuel blast stays inside one screen at zoom 1 |
| D34a | T42 CLR | Energy carried through each obstructing enemy | 80% | 65% | 80%: ~11% left after 10 bodies; 65%: ~1% left, CLR becomes a front-line weapon |
| D34b | T42 CLR | Shield damage reduction vs CLR | 0% ordinary, 20% elite, +5% per aggression tier above 0 | 0% everywhere until cards add it | design asks for a reduction that grows with elite status and aggression; 0% is the simplest test |
| D35 | T43 BMR | Tight fan width | fixed at today's cap (`maxSpread` 0.5 rad); extra rounds overlap inside it | 0.3 rad | 0.5 keeps today's coverage; 0.3 is tighter, the milestone then matters more |
| D36a | T44 SWP | Counter-missile pool (base, when the card is owned) | 4 counters, shared recovery 8 s | 6 counters, 12 s | design: incoming artillery always exceeds counters, so the pool must stay below the smallest barrage |
| D36b | T44 SWP | Amber / bright green stage times | 0.2 s / 0.2 s, then faint green to impact | 0.1 s / 0.2 s | the Administrator's Nov 2 figures; shorter amber gives the escape decision earlier |
| D37 | T45 controls | Movement speed while charging CLR | 60% of normal | 100% | design: "upgrade-modified movement penalty"; 60% leaves room for upgrades |
| D38 | T46 OVR | Displacement around Needles | push units 1.2× the Needle radius out of the bubble path | stop the bubble at Needles | push keeps the bubble round |
| D39a | T47 enemies | External NVN reserve by spawn aggression tier (0–6) | 0, 2, 4, 6, 8, 10, 12 NVN | 0, 1, 2, 4, 6, 9, 12 | linear is easy to read; the curve keeps early tiers lean |
| D39b | T47 enemies | NVN shield max from reserve | 4 HP per NVN of reserve | 2 HP per NVN | shields are a by-product and do not drain the reserve (§11) |
| D40a | T48 Stalker | Dash range / cooldown | 260 / 4 s | 180 / 3 s | longer dash reads as a threat; shorter makes it frequent |
| D40b | T48 Monolith | Shield arc growth per elite tier (base 120°) | +20° per elite tier (140°, 160°, 180°) | +30° per tier | design gives only the base |
| D40c | T48 Lancer | Burst | 3 rounds, 0.12 s apart, every 3 s | 5 rounds, 0.08 s, every 4 s | — |
| D41 | T49 Hierarch | Subordinate capacity at spawn | ordinary 4, elite 6, +1 per aggression tier | 3 / 5 / +1 | O-48/49 are open; these keep today's 6-link scale for elites |

Approved numbers the rows use as written (no choice needed): DRN all O-44 values (T31); OVR base 2 s, C(t)=10−2.5t floor 5 s (T46); Hierarch DR 30/60/90%, berserk +100% speed, 2 s return to baseline (T49); Indivisible T = max(60, 180−10D−10I) (T49).
