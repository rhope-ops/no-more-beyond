/* v33 permanent progression. Selected draft roster; IDs are saved canonically. */
const PYRAMID_DATA = {
  "weapons": [
    {
      "key": "blk",
      "name": "BLK",
      "a": "Penetration",
      "b": "Ballistics",
      "nodes": [
        [
          "A1",
          "Foundation",
          "Dense Rounds",
          "damage",
          "+15% BLK damage."
        ],
        [
          "A2",
          "Foundation",
          "Muzzle Energy",
          "speed",
          "+15% BLK projectile speed."
        ],
        [
          "A3",
          "Foundation",
          "Piercing Thought",
          "pierce",
          "+1 BLK pierce, stacking with upgrades 3/6/9. This is the requested permanent pierce node."
        ],
        [
          "A4",
          "Specialization",
          "Impact Mass",
          "impact",
          "+15% BLK damage."
        ],
        [
          "A5",
          "Specialization",
          "Throughput",
          "velocity",
          "+10% BLK projectile speed."
        ],
        [
          "A6",
          "Mastery",
          "Penetrator",
          "penetrator",
          "+20% damage to BLK hits after the projectile has pierced its first enemy."
        ],
        [
          "B1",
          "Foundation",
          "Long Barrel",
          "range",
          "+15% BLK projectile travel range."
        ],
        [
          "B2",
          "Foundation",
          "Broad Rounds",
          "width",
          "+10% BLK projectile width."
        ],
        [
          "B3",
          "Foundation",
          "Cycle Rate",
          "cycle",
          "Reduce BLK firing interval by 5%."
        ],
        [
          "B4",
          "Specialization",
          "Field of Fire",
          "coverage",
          "+15% BLK projectile width."
        ],
        [
          "B5",
          "Specialization",
          "Rapid Cycling",
          "rapidCycle",
          "Reduce BLK firing interval by another 5%."
        ],
        [
          "B6",
          "Mastery",
          "Extended Ballistics",
          "extendedRange",
          "+20% BLK projectile travel range."
        ],
        [
          "P",
          "Shared apex",
          "Ricochet Lattice",
          "ricochetLattice",
          "After exhausting pierce, an original BLK projectile can ricochet once toward a nearby enemy for 35% source damage. Short Division children cannot ricochet; the ricochet cannot fracture or echo. Postcognition replays may inherit this once without creating another replay."
        ]
      ]
    },
    {
      "key": "slc",
      "name": "SLC",
      "a": "Arrival",
      "b": "Traversal",
      "nodes": [
        [
          "A1",
          "Foundation",
          "Arrival Force",
          "blastDamage",
          "+15% SLC destination explosion damage."
        ],
        [
          "A2",
          "Foundation",
          "Blast Envelope",
          "blastRadius",
          "+10% SLC destination explosion radius."
        ],
        [
          "A3",
          "Foundation",
          "Cutting Edge",
          "routeDamage",
          "+15% SLC route damage."
        ],
        [
          "A4",
          "Specialization",
          "Impact Focus",
          "impact",
          "+15% SLC destination explosion damage."
        ],
        [
          "A5",
          "Specialization",
          "Expanding Arrival",
          "radius",
          "+10% SLC destination explosion radius."
        ],
        [
          "A6",
          "Mastery",
          "Terminal Force",
          "terminalForce",
          "+20% SLC destination explosion damage."
        ],
        [
          "B1",
          "Foundation",
          "Long Vector",
          "range",
          "+10% SLC travel range."
        ],
        [
          "B2",
          "Foundation",
          "Quick Recovery",
          "cooldown",
          "Reduce SLC charge-recovery cooldown by 5%."
        ],
        [
          "B3",
          "Foundation",
          "Wider Cut",
          "width",
          "+10% SLC route width."
        ],
        [
          "B4",
          "Specialization",
          "Far Reach",
          "reach",
          "+15% SLC travel range."
        ],
        [
          "B5",
          "Specialization",
          "Recovery Rate",
          "recovery",
          "Reduce SLC charge-recovery cooldown by another 5%; destination-hit refunds remain a separate modifier."
        ],
        [
          "B6",
          "Mastery",
          "Traversal Mastery",
          "traversal",
          "+20% SLC route damage."
        ],
        [
          "P",
          "Shared apex",
          "Return Vector",
          "returnVector",
          "After a manual SLC arrival, briefly offer an optional return along the original route without consuming another charge. The return deals 25% route damage and has no destination explosion, refunds, healing or Legion trigger. Obey ring collision and Interdict; permit one return per original cast."
        ]
      ]
    },
    {
      "key": "swp",
      "name": "SWP",
      "a": "Intensity",
      "b": "Coverage",
      "nodes": [
        [
          "A1",
          "Foundation",
          "Beam Energy",
          "damage",
          "+15% SWP damage."
        ],
        [
          "A2",
          "Foundation",
          "Fast Alignment",
          "cooldown",
          "Reduce manual SWP cooldown by 5%."
        ],
        [
          "A3",
          "Foundation",
          "Long Meridian",
          "range",
          "+10% SWP path range."
        ],
        [
          "A4",
          "Specialization",
          "Focused Energy",
          "power",
          "+15% SWP damage."
        ],
        [
          "A5",
          "Specialization",
          "Rapid Retargeting",
          "recovery",
          "Reduce manual SWP cooldown by another 5%."
        ],
        [
          "A6",
          "Mastery",
          "Orbital Intensity",
          "intensity",
          "+20% SWP damage."
        ],
        [
          "B1",
          "Foundation",
          "Extended Path",
          "reach",
          "+15% SWP path range."
        ],
        [
          "B2",
          "Foundation",
          "Orbital Yield",
          "yield",
          "+10% SWP damage."
        ],
        [
          "B3",
          "Foundation",
          "Aligned Support",
          "autoCooldown",
          "+10% SWP damage."
        ],
        [
          "B4",
          "Specialization",
          "Far Incision",
          "extendedRange",
          "+15% SWP path range."
        ],
        [
          "B5",
          "Specialization",
          "Support Yield",
          "autoDamage",
          "Reduce manual and acquired automatic SWP cooldowns by 5%; this never grants Automation."
        ],
        [
          "B6",
          "Mastery",
          "Sustained Output",
          "output",
          "+20% SWP damage for manual and acquired automatic casts."
        ],
        [
          "P",
          "Shared apex",
          "Ion Trace",
          "ionTrace",
          "SWP leaves a one-second damaging energy trace along its actual paths, totaling 15% source damage. Same-path recasts refresh the trace rather than stack independent zones. Refraction/Sunshard follow their actual path pattern; automatic traces inherit automatic scaling. Traces cannot recast SWP or apply bonuses to other weapons."
        ]
      ]
    },
    {
      "key": "nam",
      "name": "NAM",
      "a": "Collapse",
      "b": "Capture",
      "nodes": [
        [
          "A1",
          "Foundation",
          "Collapse Force",
          "damage",
          "+15% NAM collapse damage."
        ],
        [
          "A2",
          "Foundation",
          "Dense Core",
          "massDamage",
          "+10% NAM captured-mass damage contribution."
        ],
        [
          "A3",
          "Foundation",
          "Quick Deployment",
          "cooldown",
          "Reduce manual NAM cooldown by 5%."
        ],
        [
          "A4",
          "Specialization",
          "Core Pressure",
          "pressure",
          "+15% NAM collapse damage."
        ],
        [
          "A5",
          "Specialization",
          "Mass Efficiency",
          "massEfficiency",
          "+10% NAM captured-mass damage contribution."
        ],
        [
          "A6",
          "Mastery",
          "Terminal Collapse",
          "terminalCollapse",
          "+20% NAM collapse damage."
        ],
        [
          "B1",
          "Foundation",
          "Capture Field",
          "radius",
          "+10% NAM capture radius before Event Horizon's multiplier."
        ],
        [
          "B2",
          "Foundation",
          "Long Throw",
          "range",
          "+15% NAM throw range."
        ],
        [
          "B3",
          "Foundation",
          "Persistent Pull",
          "duration",
          "+0.15 seconds to NAM gravitational-pull duration."
        ],
        [
          "B4",
          "Specialization",
          "Expanded Horizon",
          "captureRadius",
          "+10% NAM capture radius before Event Horizon's multiplier."
        ],
        [
          "B5",
          "Specialization",
          "Support Recovery",
          "autoCooldown",
          "Reduce manual and acquired automatic NAM cooldowns by 5%; this never grants Automation."
        ],
        [
          "B6",
          "Mastery",
          "Deep Capture",
          "captureMastery",
          "+15% NAM captured-mass damage contribution; projectile growth remains separately accounted under Tidal Lock."
        ],
        [
          "P",
          "Shared apex",
          "Tidal Wake",
          "tidalWake",
          "The final collapse of a NAM core emits one outward shockwave reaching 25% beyond the capture radius and dealing 20% source collapse damage. Singularity produces this only after its final collapse. The wave cannot capture mass, capture projectiles or create another core/wave; automatic waves retain source scaling."
        ]
      ]
    },
    {
      "key": "drn",
      "name": "DRN",
      "a": "Sniper",
      "b": "Orbit",
      "nodes": [
        [
          "A1",
          "Foundation",
          "Sniper Energy",
          "sniperDamage",
          "+15% passive DRN sniper damage."
        ],
        [
          "A2",
          "Foundation",
          "Long Sight",
          "sniperRange",
          "+15% passive DRN target-search range."
        ],
        [
          "A3",
          "Foundation",
          "Quick Shot",
          "sniperCycle",
          "Reduce passive DRN sniper firing interval by 5%."
        ],
        [
          "A4",
          "Specialization",
          "Heavy Sniper",
          "sniperPower",
          "+15% passive DRN sniper damage."
        ],
        [
          "A5",
          "Specialization",
          "Rapid Acquisition",
          "sniperRecovery",
          "Reduce passive DRN sniper firing interval by another 5%; keep highest-health-nearby targeting."
        ],
        [
          "A6",
          "Mastery",
          "Longshot Array",
          "sniperMastery",
          "+20% passive DRN sniper damage."
        ],
        [
          "B1",
          "Foundation",
          "Wall Energy",
          "orbitDamage",
          "+15% manual DRN ground-laser damage."
        ],
        [
          "B2",
          "Foundation",
          "Orbit Radius",
          "orbitRadius",
          "+10% manual DRN orbit radius."
        ],
        [
          "B3",
          "Foundation",
          "Deploy Again",
          "cooldown",
          "Reduce manual DRN deployment cooldown by 5%."
        ],
        [
          "B4",
          "Specialization",
          "Dense Wall",
          "wallDamage",
          "+15% manual DRN ground-laser damage."
        ],
        [
          "B5",
          "Specialization",
          "Micro Energy",
          "microDamage",
          "+15% manual ground-laser and acquired micro-drone damage. Keep the micro-drone 50% source scaling and do not grant it early."
        ],
        [
          "B6",
          "Mastery",
          "Orbital Yield",
          "orbitMastery",
          "+20% manual DRN ground-laser damage."
        ],
        [
          "P",
          "Shared apex",
          "Convergent Orbit",
          "convergentOrbit",
          "At the end of the final manual orbit, deployed drones sweep inward with terrain-directed lasers for one closing pulse at 35% source damage. Trigger once per deployment regardless of extra orbits or Lightcrown formations. It does not add a colored connecting ring, alter passive target priority, trigger micro-drones or reflect projectiles without Diffraction."
        ]
      ]
    },
    {
      "key": "clr",
      "name": "CLR",
      "a": "Pressure",
      "b": "Projection",
      "nodes": [
        [
          "A1",
          "Foundation",
          "Rupture Energy",
          "damage",
          "+15% CLR damage."
        ],
        [
          "A2",
          "Foundation",
          "Shield Pressure",
          "shieldPressure",
          "+15% CLR shield-fracture pressure; do not change Indivisible's fixed 50% CLR resistance."
        ],
        [
          "A3",
          "Foundation",
          "Ready Rupture",
          "cooldown",
          "Reduce manual CLR cooldown by 5%; this does not change charge time."
        ],
        [
          "A4",
          "Specialization",
          "Pressure Gain",
          "pressureGain",
          "+15% CLR damage."
        ],
        [
          "A5",
          "Specialization",
          "Fracture Gain",
          "fractureGain",
          "+15% CLR shield-fracture pressure."
        ],
        [
          "A6",
          "Mastery",
          "Peak Pressure",
          "peakPressure",
          "+20% CLR damage."
        ],
        [
          "B1",
          "Foundation",
          "Long Rupture",
          "range",
          "+15% CLR reach."
        ],
        [
          "B2",
          "Foundation",
          "Wide Rupture",
          "arc",
          "+10% CLR fan angle, subject to the reviewed arc limit."
        ],
        [
          "B3",
          "Foundation",
          "Release Energy",
          "releaseDamage",
          "+10% CLR damage."
        ],
        [
          "B4",
          "Specialization",
          "Far Rupture",
          "reach",
          "+15% CLR reach."
        ],
        [
          "B5",
          "Specialization",
          "Broad Front",
          "front",
          "+10% CLR fan angle, subject to the reviewed arc limit."
        ],
        [
          "B6",
          "Mastery",
          "Projection Mastery",
          "projection",
          "+20% CLR damage. No node reduces the selected 0.50-second full-charge endpoint."
        ],
        [
          "P",
          "Shared apex",
          "Pressure Lance",
          "pressureLance",
          "A fully charged manual CLR activation sends one narrow central lance 25% beyond the fan's reach for 25% source damage. It uses CLR shield rules and cannot create another lance. Culmination's additional executions do not independently spawn extra lances. No Automation is introduced."
        ]
      ]
    }
  ],
  "utility": [
    [
      "D1",
      "Foundation",
      "Possibility",
      "possibility",
      "+1 permanent card choice; one purchase. Stacks with Dyson Swarm and Dyson Sphere."
    ],
    [
      "D2",
      "Foundation",
      "Revision",
      "revision",
      "+1 reroll per run per rank, up to 10 ranks."
    ],
    [
      "D3",
      "Foundation",
      "Erasure",
      "erasure",
      "+1 banish per run per rank, up to 10 ranks."
    ],
    [
      "D4",
      "Specialization",
      "Guided Thought",
      "guidedThought",
      "Weapon affinity grows 35% per invested ordinary weapon upgrade, capped at 3× base weight. Never bypass offer eligibility."
    ],
    [
      "D5",
      "Specialization",
      "Foresight",
      "foresight",
      "+10% relative rarity weight toward higher ordinary card tiers; exact distribution remains deferred. This does not grant Legendaries/Mythics."
    ],
    [
      "D6",
      "Utility cap",
      "Consideration",
      "consideration",
      "Each normal level-up allows one free redraw of one unselected card, once per draft. Respect duplicates, banishes and eligibility; it does not refresh itself."
    ],
    [
      "S1",
      "Foundation",
      "Vital Frame",
      "vitalFrame",
      "+10% maximum vitality."
    ],
    [
      "S2",
      "Foundation",
      "Recovery Cycle",
      "recoveryCycle",
      "+0.25 vitality per second regeneration."
    ],
    [
      "S3",
      "Foundation",
      "Plated Frame",
      "platedFrame",
      "+1 flat damage guard."
    ],
    [
      "S4",
      "Specialization",
      "Reinforced Frame",
      "reinforcedFrame",
      "+10% maximum vitality."
    ],
    [
      "S5",
      "Specialization",
      "Glancing Impact",
      "glancingImpact",
      "Reduce incoming hostile-projectile damage by 10%. Reflected/nullified projectiles do not count as damage taken."
    ],
    [
      "S6",
      "Utility cap",
      "Failsafe Shell",
      "failsafeShell",
      "After taking damage, gain 1 second of immunity on a 30-second cooldown. Five ranks; subsequent ranks add 0.25 seconds, up to 2 seconds. No weapon activation is required."
    ],
    [
      "C1",
      "Foundation",
      "Assimilation Reserve",
      "assimilationReserve",
      "+5% XP gain, with value conserved when crystals merge."
    ],
    [
      "C2",
      "Foundation",
      "Collection Reach",
      "collectionReach",
      "+10% XP collection radius. At arena-wide Accumulation, improve pickup travel speed instead of exceeding arena coverage."
    ],
    [
      "C3",
      "Foundation",
      "Light Frame",
      "lightFrame",
      "+5% player movement speed."
    ],
    [
      "C4",
      "Specialization",
      "Experience Reserve",
      "experienceReserve",
      "+5% XP gain."
    ],
    [
      "C5",
      "Specialization",
      "Crystal Transit",
      "crystalTransit",
      "+20% attracted-crystal travel speed; crystals must reach a moving player without stalling."
    ],
    [
      "C6",
      "Utility cap",
      "Collection Pulse",
      "collectionPulse",
      "Every 30 simulated seconds, attract all existing experience crystals until collected. Conserve XP and reuse Magnet logic. At arena-wide collection, accelerate current attraction; do not issue duplicate XP."
    ]
  ]
};
