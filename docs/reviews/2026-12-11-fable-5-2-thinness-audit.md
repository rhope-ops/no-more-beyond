# Claude Fable 5.2 Review — Full-Stack System Thinness Audit (R1–R102)

Date: 2026-12-11 · Consultation source: `claude-fable-5-2` (`effort: medium`, `18,756` input / `7,713` output tokens, `6,543` text chars) via Anthropic Messages API.

---

**Basis:** I'm scoring from the spec text and the two code notes you gave; I haven't seen the card list, the caste code, or a playtest. Verdicts on groups 3, 4 and 7 are inferences from how the spec describes them.

## 1. Scores

| # | System | Verdict | Thin spots |
|---|---|---|---|
| 1 | Doctrine Matrix + Wave | **THIN** | Priority axis is three XP multipliers with no map behavior. Risk has one visible behavior: `Bold` holds at Twilight. |
| 2 | Directions + Scale + Tax | **THICK, one thin limb** | The exchange table is real. `Balanced` is a `+10%` patch to stop it being dominated. Only `Consolidation` has stated mechanics; the other three Directions are flavor text in the spec. |
| 3 | 6 Castes | **MIXED** | `Director` is a scalar aura and `Architect` is "counts as 2". Caste × 5 tiers is 30 cells nobody will read. |
| 4 | Cards + Draft | **MIXED → THIN** | 15 offered and 6 picked per window over ~10 windows is ~150 offers and ~60 picks from 108 cards. You see nearly the whole pool every run. |
| 5 | Trials / Memory / Volatile / Black-Box | **THIN** | Active Trials are background RNG timers. Volatile decay is passive. Only Black-Box salvage is spatial. |
| 6 | Active Presence | **MIXED** | Pings, Gaze and Avatar are three ways to say "care about here". The two Overrides are untargeted global buttons. |
| 7 | Swarm Biology | **MIXED / BLOAT** | Arteries, Chains, Endospores and Biofilm are spatial. Ecotypes, Plasmids and Shimmering Waves read as auto-applied modifiers. There are nine subsystems with heavy overlap (see section 3). |
| 8 | Environment | **MIXED** | The M4 solar layer is thick. Shipped storms and quakes are thin. Eclipses (1–2 per run, 20–30 s) are an event, not a system. Cold-as-Cognition is two scalars on a day/night timer, because Cores don't move. |
| 9 | Species + Rival AI | **MIXED** | Species anatomy and Truce/Apex Pivot are fine. The genome, `±15%` jitter and Behavioural Plasmids are invisible to the player. |
| 10 | Victory Routes | **MIXED** | Route 3 is a checklist of counters fed by passive XP. Sabotage is a single window. |
| 11 | Space (M3 + R74–R79) | **THIN + BLOAT** | Dyson trial is one RNG roll and Star-Lifting is a counter. Seven extensions are stacked on that core. |

## 2. Top 6 thin systems and the one fix each

1. **Active Trials and Dyson Trials (timed RNG).** Make trials sited. A trial occupies a sector, and its outcome odds are read from that sector's existing state: Flux, heat, Drift and contested status. Cold-trap sectors favor Revelation and hot or contested ones favor Aberration. Rivals can raid the site. This costs one lookup per trial tick and reuses the `R97` grid. It also gives Cold-as-Cognition a placement decision.

2. **Doctrine Priority axis (XP splits).** Cut it as a multiplier and make it a routing rule for where XP banks. `Archive` banks only at the Core, `Field` banks at Forward Relays, and `Autonomy` banks in place but stays Volatile longer. It is still one enum, but it now changes haul paths and dusk exposure.

3. **Shipped storms and quakes.** Route storms through the Flux Pipeline as occluders: Dust as an occluder term, Solar as an `L_star` spike, Ion as a zero on `coherenceCapacity`. Make quakes move existing mass along a seeded fault line and sever Arteries and Chains that cross it, with a forecast in the Intel Brief. This also fixes a bug: the current quake mints 960–1180 mass from nothing, which contradicts the `=== 0` ledger in `A85`/`A90`.

4. **Star-Lifting and the Dyson counter.** Pull Phase D Hook #2 forward for these two only. Lifted mass lowers `L_star` and Dyson coverage sets `sysOcclusion` per world. Building the endgame then dims planets, yours included, and where you build decides whose. The pipeline already accepts both terms.

5. **Policy Genome jitter and Behavioural Plasmids.** These are solid engineering, but nothing here is player-facing. Show each scouted rival's top two axes as tells in the Intel Brief, and let the player choose which row Phage scrambles. If the genome stays invisible, the "no two sessions alike" claim rests on a 15% shift nobody can perceive.

6. **Card draft volume.** Go to pick 1 per pool, which halves picks to ~30 per run. Then cut or rewrite any card that is a bare `+X%`; each card should name a map entity or change a rule. I can't count how many fail that test without the list, but the offer math alone kills variety.

Smaller fixes that didn't make the six:
- **`Balanced`:** cut to binary Tall/Wide. Mixed armies already exist through the no-split de-condensation rule.
- **`Director`:** make it a mobile `coherenceCapacity` source, so it moves the tax formula and gives `decapitation` a target.
- **`Architect`:** merge into `Logistic`.

## 3. Bloat and overlap

- **Six things called "Relay":** Forward, Light-lag, Heliostat, Capacitor, Lagrange and Route-3. Make it one Relay structure with modules.
- **Three ground networks:** Physarum Arteries, Mycelial Mats and Living Chains. Keep one network primitive with lineage skins.
- **Four ground pickups:** wrecks, Slag/Corrupted Salvage, Frost Deposits and Black-Boxes. Use one Deposit type with a flag, so the Dawn Surge reads as one rule.
- **Three XP halvings:** Volatile Buffer 50%, dusk field-XP 50%, and window-boundary decay. As written, the same XP can be halved twice in one window. Keep the terminator one and delete the others.
- **Four "bank knowledge" knobs:** `Archive` Priority, `Consolidation` Interest, Cold-as-Cognition and `archiveFocus`. Fix 2 above removes one; fold Interest into the cold bonus.
- **Drift has at least seven modifiers:** Scale, Tax, nightside, Forced Condensation, Director aura, Doctrine and cards. Fidelity has at least five. Players can't attribute a Mill to a cause. Cap each at three named sources on the HUD.
- **Three failure modes from one variable:** Mills, Schism and Ecotypes. Keep Mills as the warning and Schism as the consequence, and cut Ecotypes or reduce them to a visual.
- **Three attention tools:** merge Pings into Gaze as tap versus hold. Bandwidth and the interrupt cap are two throttles on the same resource.
- **Three decode timers:** Active Trials, Dyson Trials and Spire decode. Run all three through the sited-trial rule.
- **Space extensions:** freeze Feral Reef, Rogue Visitor and Lagrange Jammers until fix 4 lands.

M4 is the thickest layer in the stack, and it sits on thin shipped foundations (groups 1, 5, 11 and the old weather). Fix those before Wave C2, or the solar ecology will be modulating systems that don't respond to it.