// Single source of truth for all Milestone 1 tunable constants (no magic numbers in simulation or renderer).

const OVERRIDES = [
  {
    id: 'overclock_rep',
    name: 'Overclocked Replication',
    duration: 30,
    cooldown: 65,
    exoticCost: 4,
    upside: '2.2× replication speed',
    downside: '−30% fidelity (Anomaly and Aberration surge)',
    repMult: 2.2,
    fidelityDelta: -0.30
  },
  {
    id: 'cannibalize',
    name: 'Cannibalize Infrastructure',
    duration: 45,
    cooldown: 90,
    exoticCost: 5,
    upside: '+35% Soldier mass and combat power',
    downside: '−25% Memory capacity until window ends',
    combatMult: 1.35,
    capacityMult: 0.75
  },
  {
    id: 'decapitation',
    name: 'Decapitation Strike',
    duration: 45,
    cooldown: 95,
    exoticCost: 6,
    upside: '+65% pressure toward rival core collapse',
    downside: '−35% vein defense and Logistic haul speed',
    surrenderPressure: 1.65,
    haulMult: 0.65
  },
  {
    id: 'unfiltered_mut',
    name: 'Unfiltered Mutation',
    duration: 50,
    cooldown: 100,
    exoticCost: 5,
    upside: '3× Revelation odds and 2× Field XP',
    downside: '2.2× Aberration risk; Director stabilization off',
    revelationMult: 3.0,
    appliedXpMult: 2.0,
    aberrMult: 2.2
  },
  {
    id: 'volatile_compress',
    name: 'Volatile Compression',
    duration: 60,
    cooldown: 110,
    exoticCost: 6,
    upside: '+50% temporary Memory capacity',
    downside: '+50% Delegation drift; risk of buffer purge',
    capacityMult: 1.50,
    driftMult: 1.50
  }
];

export const GAME = Object.freeze({
  version: '2.1.0-m1',
  saveKey: 'nmb-von-neumann-v1',
  maxRenderedProbes: 8192, // Pooled SoA active micro-probes; GPU Swarm Fan-Out scales visuals to 32,000+ probes at 100 FPS

  // 5-Tier Resource Ladder
  resources: [
    { id: 'common',   name: 'Common',   short: 'COM', tier: 1, colorKey: 'common',   baseYield: 2.2, depletionRate: 0.015 },
    { id: 'uncommon', name: 'Uncommon', short: 'UNC', tier: 2, colorKey: 'uncommon', baseYield: 1.5, depletionRate: 0.010 },
    { id: 'rare',     name: 'Rare',     short: 'RAR', tier: 3, colorKey: 'rare',     baseYield: 1.0, depletionRate: 0.004 },
    { id: 'exotic',   name: 'Exotic',   short: 'EXO', tier: 4, colorKey: 'exotic',   baseYield: 0.6, depletionRate: 0.002 },
    { id: 'nevenite', name: 'Nevenite', short: 'NVN', tier: 5, colorKey: 'nevenite', baseYield: 0.35, depletionRate: 0.001 }
  ],

  // 6 Probe Categories with Universal Plasticity
  categories: [
    { id: 'collector', name: 'Collector', short: 'COL', role: 'collection',    complexityMult: 1.0 },
    { id: 'explorer',  name: 'Explorer',  short: 'EXP', role: 'expansion',     complexityMult: 1.05 },
    { id: 'logistic',  name: 'Logistic',  short: 'LOG', role: 'consolidation', complexityMult: 1.05 },
    { id: 'soldier',   name: 'Soldier',   short: 'SOL', role: 'aggression',    complexityMult: 1.15 },
    { id: 'architect', name: 'Architect', short: 'ARC', role: 'architecture',  complexityMult: 1.25 },
    { id: 'director',  name: 'Director',  short: 'DIR', role: 'command',       complexityMult: 1.95 }
  ],

  // 5 Specialization Tiers (MK-I to MK-V): exponentially rarer & higher complexity
  specTiers: [
    { tier: 1, label: 'MK-I',   mult: 1.00, complexity: 15,  promotionChance: 0.34, bpCost: 15 },
    { tier: 2, label: 'MK-II',  mult: 1.35, complexity: 35,  promotionChance: 0.20, bpCost: 35 },
    { tier: 3, label: 'MK-III', mult: 1.85, complexity: 70,  promotionChance: 0.11, bpCost: 70 },
    { tier: 4, label: 'MK-IV',  mult: 2.60, complexity: 125, promotionChance: 0.05, bpCost: 120 },
    { tier: 5, label: 'MK-V',   mult: 3.80, complexity: 210, promotionChance: 0.02, bpCost: 180 }
  ],

  // Tiered Replication Sinks (MK-I Common -> MK-II Uncommon -> MK-III Rare -> MK-IV Exotic -> MK-V/Director Nevenite)
  repCostByTier: [
    { common: 5.2 },
    { common: 7.4, uncommon: 1.5 },
    { common: 9.6, uncommon: 2.0, rare: 1.2 },
    { common: 11.8, rare: 2.2, exotic: 0.8 },
    { common: 14.0, exotic: 1.4, nevenite: 0.5 }
  ],

  // Adaptive Solar-Terminator Window Pacing
  pacing: {
    introDuration: 5.5,
    introSkipAfter: 1.5,
    contemplationDuration: 3.6,
    twilightDuration: 15.0,
    windowByScale: [120, 180, 210, 240], // W1 2:00 -> W2 3:00 -> W3 3:30 -> W4+ 4:00 (locked at window start)
    speeds: [1, 2, 4]
  },

  // Locked Window Directives (chosen on every Awakening; gains Mastery Rank I -> V over time)
  directives: [
    {
      id: 'collection',
      name: 'Collection',
      tag: 'Extraction',
      color: '#58b8a8',
      summary: '+30% harvest yield; every extraction strips bonus trace minerals.',
      harvestMult: 1.30, sensorMult: 1.0, combatMult: 1.0, salvageMult: 1.0, haulCapMult: 1.0, schemaMult: 1.0, improvMult: 1.0
    },
    {
      id: 'expansion',
      name: 'Expansion',
      tag: 'Charting',
      color: '#8ab5db',
      summary: '+55% sensor radius and +25% scout speed; charting new sectors yields Mass and Field XP.',
      harvestMult: 1.0, sensorMult: 1.55, combatMult: 1.0, salvageMult: 1.0, haulCapMult: 1.0, schemaMult: 1.0, improvMult: 1.0
    },
    {
      id: 'aggression',
      name: 'Aggression',
      tag: 'Combat and salvage',
      color: '#d96b6b',
      summary: '+35% combat power; fallen enemy probes leave salvage wrecks recycled into 2× alloys.',
      harvestMult: 1.0, sensorMult: 1.0, combatMult: 1.35, salvageMult: 2.0, haulCapMult: 1.0, schemaMult: 1.0, improvMult: 1.0
    },
    {
      id: 'consolidation',
      name: 'Consolidation',
      tag: 'Logistics and memory',
      color: '#d8a657',
      summary: '+40% cargo capacity, +30% vent charge, and +35% Archival XP per delivery.',
      harvestMult: 1.0, sensorMult: 1.0, combatMult: 1.0, salvageMult: 1.0, haulCapMult: 1.40, schemaMult: 1.35, improvMult: 1.0
    },
    {
      id: 'improvisation',
      name: 'Improvisation',
      tag: 'Emergence',
      color: '#b48fd8',
      summary: '+45% Insight and Revelation rate; every breakthrough triggers an Energy surge and Field XP.',
      harvestMult: 1.0, sensorMult: 1.0, combatMult: 1.0, salvageMult: 1.0, haulCapMult: 1.0, schemaMult: 1.0, improvMult: 1.45
    }
  ],

  // 3 Unique Priority Slots (HIGH / MEDIUM / LOW) with Cooldown & Real Hive Dispatch
  delegation: {
    baseDriftPerSec: 0.008,
    maxActivePings: 3,
    pingRadius: 0.22,
    cooldownSec: 5.5,
    autonomyEmergenceBonus: 0.35,
    tiers: [
      { id: 'low',    label: 'LOW',    delegation: 0.65, focusShare: 0.15, pullWeight: 1.6, dispatchShare: 0.16, color: '#7dd3fc' },
      { id: 'medium', label: 'MEDIUM', delegation: 0.35, focusShare: 0.30, pullWeight: 3.2, dispatchShare: 0.30, color: '#38d9c0' },
      { id: 'high',   label: 'HIGH',   delegation: 0.00, focusShare: 0.50, pullWeight: 5.8, dispatchShare: 0.50, color: '#d8a657' }
    ]
  },

  // Ringelmann vs. Force Ratchet Scaling
  synergy: {
    ringelmannExponent: 0.82,
    ratchetExponentBase: 1.16,
    directorAuraRadius: 0.18,
    directorStabilityBonus: 0.22
  },

  // Hivemind Memory Capacity, Decay & Blueprints
  memory: {
    baseCapacity: 100,
    bivouacCapacityGain: 12,
    directorCapacityGain: 14,
    volatileDecayPerWindow: 0.50,
    maxBankedIntrospections: 5,
    maxActiveTrials: 2,
    blackBoxLifetime: 28.0
  },

  // 3x3 Doctrine Matrix — Approved Lexicon: Conservative / Measured / Bold × Archive / Autonomy / Field
  doctrine: {
    risks: [
      { id: 'low',  label: 'Conservative', fidelityMod: +0.20, improvMod: 0.65, aberrMod: 0.35 },
      { id: 'med',  label: 'Measured',     fidelityMod:  0.00, improvMod: 1.00, aberrMod: 1.00 },
      { id: 'high', label: 'Bold',         fidelityMod: -0.22, improvMod: 1.75, aberrMod: 2.15 }
    ],
    priorities: [
      { id: 'consolidate', label: 'Archive',  schemaXpMult: 1.65, appliedXpMult: 0.65, emergenceMod: 0.85 },
      { id: 'self',        label: 'Autonomy', schemaXpMult: 1.10, appliedXpMult: 1.10, emergenceMod: 1.35 },
      { id: 'operate',     label: 'Field',    schemaXpMult: 0.60, appliedXpMult: 1.70, emergenceMod: 1.05 }
    ]
  },

  // Temporary High-Risk Overrides (aliased to gambits for engine/test compatibility)
  overrides: OVERRIDES,
  gambits: OVERRIDES,

  // 5 Hivemind Lineages (Myrmidon default for player; random or any race in World settings)
  species: [
    {
      id: 'myrmidon', name: 'Myrmidon', epithet: 'Trail-Weavers', silhouette: 'diamond', colorKey: 'swarm', rivalColor: '#d96b6b',
      trait: 'Strong stigmergic trails (+25% trail pull), tandem running, and balanced expansion.',
      repBias: 1.05, combatBias: 1.00, expansionBias: 1.05, aberrBias: 0.90,
      harvestMult: 1.05, speedMult: 1.00, lifespanMult: 1.05, improvMult: 1.00, energyCapBonus: 0, nomadic: false, repleteCapable: false, parasite: false
    },
    {
      id: 'eciton', name: 'Eciton', epithet: 'Nomadic Raiders', silhouette: 'chevron', colorKey: 'swarm', rivalColor: '#d99a5b',
      trait: 'Nomadic Relay Core migrates toward rich veins; +25% combat power and salvage yield.',
      repBias: 1.22, combatBias: 1.25, expansionBias: 1.30, aberrBias: 0.95,
      harvestMult: 1.00, speedMult: 1.12, lifespanMult: 0.92, improvMult: 1.05, energyCapBonus: -5, nomadic: true, repleteCapable: false, parasite: false
    },
    {
      id: 'melipona', name: 'Melipona', epithet: 'Vault Builders', silhouette: 'hex', colorKey: 'swarm', rivalColor: '#d8a657',
      trait: '+35% probe lifespan and +20 Energy capacity; anchors stationary Replete battery probes.',
      repBias: 0.88, combatBias: 1.18, expansionBias: 0.85, aberrBias: 0.65,
      harvestMult: 1.08, speedMult: 0.92, lifespanMult: 1.35, improvMult: 0.90, energyCapBonus: 20, nomadic: false, repleteCapable: true, parasite: false
    },
    {
      id: 'polyergus', name: 'Polyergus', epithet: 'Brood Parasites', silhouette: 'needle', colorKey: 'swarm', rivalColor: '#b48fd8',
      trait: '+22% scout speed and +35% Archival XP; infiltrates rivals to siphon alloys and foreign blueprints.',
      repBias: 0.96, combatBias: 1.15, expansionBias: 1.22, aberrBias: 1.05,
      harvestMult: 0.88, speedMult: 1.22, lifespanMult: 1.00, improvMult: 1.15, energyCapBonus: 0, nomadic: false, repleteCapable: false, parasite: true
    },
    {
      id: 'crematogaster', name: 'Crematogaster', epithet: 'Volatile Mutators', silhouette: 'prong', colorKey: 'swarm', rivalColor: '#d4749c',
      trait: '+65% Improvisation and mutation rate; shorter lifespans (−18%) and frequent ripple cascades.',
      repBias: 1.15, combatBias: 1.05, expansionBias: 1.05, aberrBias: 1.75,
      harvestMult: 1.00, speedMult: 1.06, lifespanMult: 0.82, improvMult: 1.65, energyCapBonus: 0, nomadic: false, repleteCapable: false, parasite: false
    }
  ],

  // Dynamic Hivemind Temperaments
  personalities: {
    curious:     { id: 'curious',     label: 'Curious',     soldierShare: 0.22, explorerShare: 0.34, repMult: 1.00, combatMult: 0.95, pushRange: 0.42 },
    territorial: { id: 'territorial', label: 'Territorial', soldierShare: 0.44, explorerShare: 0.14, repMult: 0.95, combatMult: 1.18, pushRange: 0.30 },
    voracious:   { id: 'voracious',   label: 'Hungry',      soldierShare: 0.28, explorerShare: 0.24, repMult: 1.22, combatMult: 1.00, pushRange: 0.48 },
    ascetic:     { id: 'ascetic',     label: 'Ascetic',     soldierShare: 0.30, explorerShare: 0.18, repMult: 0.88, combatMult: 1.10, pushRange: 0.28 },
    erratic:     { id: 'erratic',     label: 'Erratic',     soldierShare: 0.36, explorerShare: 0.26, repMult: 1.08, combatMult: 1.05, pushRange: 0.44 },
    paranoid:    { id: 'paranoid',    label: 'Guarded',     soldierShare: 0.62, explorerShare: 0.08, repMult: 1.05, combatMult: 1.28, pushRange: 0.24 },
    hegemon:     { id: 'hegemon',     label: 'Hegemon',     soldierShare: 0.52, explorerShare: 0.22, repMult: 1.25, combatMult: 1.32, pushRange: 0.65 },
    desperate:   { id: 'desperate',   label: 'Desperate',   soldierShare: 0.48, explorerShare: 0.28, repMult: 1.35, combatMult: 1.12, pushRange: 0.58 },
    architect:   { id: 'architect',   label: 'Methodical',  soldierShare: 0.32, explorerShare: 0.20, repMult: 0.92, combatMult: 1.22, pushRange: 0.36 }
  },

  rivalArchetypes: [
    { id: 'eciton',        name: 'Eciton',        colorKey: 'rivalA', repBias: 1.22, combatBias: 1.25, expansionBias: 1.30, aberrBias: 0.95 },
    { id: 'melipona',      name: 'Melipona',      colorKey: 'rivalB', repBias: 0.88, combatBias: 1.18, expansionBias: 0.85, aberrBias: 0.65 },
    { id: 'polyergus',     name: 'Polyergus',     colorKey: 'rivalC', repBias: 0.96, combatBias: 1.15, expansionBias: 1.22, aberrBias: 1.05 },
    { id: 'crematogaster', name: 'Crematogaster', colorKey: 'rivalD', repBias: 1.15, combatBias: 1.05, expansionBias: 1.05, aberrBias: 1.75 }
  ],

  presets: {
    calm:     { label: 'Calm',     worldSize: 0.8, rivalAggression: 0.7, richness: 1.3, stormRate: 0.6, volatility: 0.8, decayRate: 0.7, playerSpecies: 'myrmidon' },
    standard: { label: 'Standard', worldSize: 1.0, rivalAggression: 1.0, richness: 1.0, stormRate: 1.0, volatility: 1.0, decayRate: 1.0, playerSpecies: 'myrmidon' },
    hostile:  { label: 'Hostile',  worldSize: 1.3, rivalAggression: 1.4, richness: 0.85, stormRate: 1.5, volatility: 1.35, decayRate: 1.25, playerSpecies: 'myrmidon' }
  },

  // Introspection Pool A — Accumulation (18 build-defining cards; 5 offered, pick 2)
  accumulationPool: [
    { id: 'acc_ratchet',      pool: 'accumulation', rarity: 'Rare',        unique: true,  tag: 'Collection',    cat: 'collector', title: 'Force Ratchet',          desc: 'Dense teams link vertex-to-vertex and scale superlinearly (N^1.16) instead of losing output to crowding.', tradeoff: '',                                           effect: { ratchetUnlock: true } },
    { id: 'acc_accel_mit',    pool: 'accumulation', rarity: 'Core',        unique: false, tag: 'Replication',   cat: 'collector', title: 'Accelerated Mitosis',    desc: '+45% replication speed across all probe roles.',                                                            tradeoff: '−20% probe lifespan before senescence.',     effect: { repMult: 0.45, lifespanMult: -0.20 } },
    { id: 'acc_deep_bore',    pool: 'accumulation', rarity: 'Core',        unique: false, tag: 'Collection',    cat: 'collector', title: 'Deep-Core Bore',         desc: '+3 harvesting slots per mineral vein and +28% extraction yield.',                                           tradeoff: '',                                           effect: { bonusSlots: 3, harvestFlat: 0.28 } },
    { id: 'acc_twin_bud',     pool: 'accumulation', rarity: 'Rare',        unique: true,  tag: 'Replication',   cat: 'collector', title: 'Twin Budding',           desc: 'Every completed non-failure replication births two probes side by side.',                                   tradeoff: '+25% assembly channel duration.',            effect: { twinBud: true, repMult: -0.12 } },
    { id: 'acc_thermal_sc',   pool: 'accumulation', rarity: 'Core',        unique: false, tag: 'Energy',        cat: 'architect', title: 'Thermal Superconductor', desc: 'Thermal Vents siphon 2× faster and expand Energy storage by +50.',                                          tradeoff: '',                                           effect: { ventMult: 1.0, energyCapFlat: 50 } },
    { id: 'acc_nocturnal',    pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Energy',        cat: 'logistic',  title: 'Nocturnal Capacitors',   desc: 'Recession terminator no longer reduces solar intake; −28% per-probe Energy upkeep.',                        tradeoff: '',                                           effect: { nightImmune: true, energyDrainCut: 0.28 } },
    { id: 'acc_long_sonar',   pool: 'accumulation', rarity: 'Core',        unique: false, tag: 'Expansion',     cat: 'explorer',  title: 'Long-Range Sweep',       desc: '+50% live sensor radius and +25% Explorer flight and ground speed.',                                        tradeoff: '',                                           effect: { sensorBonus: 0.50, speedBonus: 0.25 } },
    { id: 'acc_troph',        pool: 'accumulation', rarity: 'Core',        unique: false, tag: 'Consolidation', cat: 'logistic',  title: 'Trophallaxis Chain',     desc: '+35% cargo capacity, +28% haul delivery yield, and +25% Archival XP relay.',                                tradeoff: '',                                           effect: { haulMult: 0.28, haulCapFlat: 0.35, xpRelayMult: 0.25 } },
    { id: 'acc_storm_hull',   pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Endurance',     cat: 'explorer',  title: 'Storm-Hardened Hulls',   desc: '+35% probe lifespan; immune to local dust slowdowns; Solar Storms grant +40% speed.',                       tradeoff: '',                                           effect: { stormImmune: true, lifespanMult: 0.35 } },
    { id: 'acc_bevel',        pool: 'accumulation', rarity: 'Core',        unique: false, tag: 'Aggression',    cat: 'soldier',   title: 'Bevel Phalanx',          desc: '+38% Soldier melee combat power and +25% pressure toward rival Core collapse.',                             tradeoff: '',                                           effect: { soldierCombatMult: 0.38, surrenderBonus: 0.25 } },
    { id: 'acc_choke_wall',   pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Aggression',    cat: 'soldier',   title: 'Pass Bulwark',           desc: 'Soldiers fighting inside mountain passes and coastal choke points deal +45% damage and take −35% damage.',  tradeoff: '',                                           effect: { chokeBonus: 0.45, combatMult: 0.15 } },
    { id: 'acc_cannibal',     pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Salvage',       cat: 'soldier',   title: 'Husk Reclamation',       desc: 'Recycling fallen enemy wrecks returns +75% alloys and births a MK-II Soldier at the dropoff.',              tradeoff: '−10% haul speed while carrying salvage.',    effect: { salvageBonus: 0.75, wreckSpawnsSoldier: true, salvageHaulSlow: 0.10 } },
    { id: 'acc_over_metab',   pool: 'accumulation', rarity: 'Volatile',    unique: false, tag: 'High risk',     cat: 'collector', title: 'Overclocked Metabolism', desc: '+45% global swarm movement speed and +45% extraction yield.',                                               tradeoff: '+35% per-probe Energy drain.',               effect: { speedBonus: 0.45, harvestFlat: 0.45, energyDrainCut: -0.35 } },
    { id: 'acc_orbital',      pool: 'accumulation', rarity: 'Rare',        unique: false, tag: 'Orbital',       cat: 'architect', title: 'Low-Orbit Tether',       desc: '+55% low- and near-orbit mining yield and +20 Energy capacity.',                                            tradeoff: '',                                           effect: { orbitMult: 0.55, energyCapFlat: 20 } },
    { id: 'acc_bridge_span',  pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Expansion',     cat: 'architect', title: 'Living Bridge Span',     desc: 'Architects and linked chains ford wider brine straits and construct Field Caches 40% faster.',              tradeoff: '',                                           effect: { bridgeSpan: true, speedBonus: 0.12 } },
    { id: 'acc_thermal_ball', pool: 'accumulation', rarity: 'Rare',        unique: true,  tag: 'Aggression',    cat: 'soldier',   title: 'Thermal Sink Ball',      desc: 'Swarming Aberrations and high-tier enemy units triggers collective thermal-ball bonus (+60% vs elites).',   tradeoff: '',                                           effect: { thermalBall: true, combatMult: 0.22 } },
    { id: 'acc_sky_doctrine', pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Expansion',     cat: 'explorer',  title: 'High-Altitude Wing',     desc: 'Doubles Sky-Scout emergence rate and extends aerial vision persistence by +50%.',                           tradeoff: '',                                           effect: { skyScoutBoost: true, sensorBonus: 0.25 } },
    { id: 'acc_quarantine',   pool: 'accumulation', rarity: 'Specialized', unique: true,  tag: 'Consolidation', cat: 'logistic',  title: 'Quarantine Smelter',     desc: 'Field Caches passively refine hauled mass into +18% bonus Uncommon and Rare alloys.',                       tradeoff: '',                                           effect: { quarantineSmelt: true, haulMult: 0.18 } }
  ],

  // Introspection Pool B — Memory & Hivemind (16 cards; 5 offered, pick 2)
  hivemindPool: [
    { id: 'hiv_compress',     pool: 'hivemind', rarity: 'Core',        unique: false, tag: 'Capacity',      cat: 'director',  title: 'Deep Lattice',           desc: '+55 Memory capacity and −20% volatile blueprint decay between windows.',                                    tradeoff: '',                                           effect: { capacityFlat: 55, decayCut: 0.20 } },
    { id: 'hiv_bivouac',      pool: 'hivemind', rarity: 'Core',        unique: false, tag: 'Relay',         cat: 'architect', title: 'Relay Conduit Grid',     desc: 'Deploys a Forward Relay near your frontier (+32 Memory capacity, live vision anchor, +1.25 E/s).',          tradeoff: '',                                           effect: { addBivouac: 1, capacityFlat: 20 } },
    { id: 'hiv_fidelity',     pool: 'hivemind', rarity: 'Core',        unique: false, tag: 'Fidelity',      cat: 'director',  title: 'Parity Check',           desc: '+24% Replication Fidelity across all tiers and +15% replication speed.',                                    tradeoff: '−10% spontaneous Improvisation rate.',       effect: { fidelityFlat: 0.24, repMult: 0.15, revBonus: -0.10 } },
    { id: 'hiv_trial_loop',   pool: 'hivemind', rarity: 'Core',        unique: false, tag: 'Learning',      cat: 'explorer',  title: 'Adaptive Trial Loop',    desc: '+35% Archival and Field XP gain; experimental blueprints diagnose 45% faster.',                             tradeoff: '',                                           effect: { xpGainMult: 0.35, diagSpeed: 0.45 } },
    { id: 'hiv_director',     pool: 'hivemind', rarity: 'Specialized', unique: false, tag: 'Command',       cat: 'director',  title: 'Director Mandate',       desc: 'Deploys 2 MK-II Director probes at the Core and widens command stabilization fields by +30%.',              tradeoff: '',                                           effect: { spawnDirectors: 2, directorRadius: 0.30 } },
    { id: 'hiv_mastery',      pool: 'hivemind', rarity: 'Specialized', unique: false, tag: 'Mastery',       cat: 'director',  title: 'Directive Mastery',      desc: '+65% Mastery XP toward all five Awakening Directives (accelerated Rank I → V scaling).',                    tradeoff: '',                                           effect: { masteryXpMult: 0.65 } },
    { id: 'hiv_attention',    pool: 'hivemind', rarity: 'Core',        unique: false, tag: 'Delegation',    cat: 'director',  title: 'Wider Attention',        desc: 'Priority Ping cooldown −30% and Delegation focus drifts back 35% slower.',                                  tradeoff: '',                                           effect: { driftCut: 0.35, pingCdCut: 0.30 } },
    { id: 'hiv_anchor',       pool: 'hivemind', rarity: 'Rare',        unique: true,  tag: 'Stability',     cat: 'architect', title: 'Fidelity Anchor',        desc: '+30% probe lifespan; failed MK-IV, MK-V, or Director replications no longer destroy the parent.',           tradeoff: '',                                           effect: { fidelityAnchor: true, fidelityFlat: 0.10, lifespanMult: 0.30 } },
    { id: 'hiv_vol_over',     pool: 'hivemind', rarity: 'Volatile',    unique: false, tag: 'High risk',     cat: 'explorer',  title: 'Volatile Overdrive',     desc: '+85% Revelation odds whenever the volatile buffer holds an unarchived discovery.',                          tradeoff: '+20% volatile buffer decay at Recession.',   effect: { volatileRevBonus: 0.85, decayCut: -0.20 } },
    { id: 'hiv_fracture',     pool: 'hivemind', rarity: 'Aberrant',    unique: true,  tag: 'Aberrant',      cat: 'soldier',   title: 'Fracture Channeling',    desc: '+50% combat power and +35% Revelation odds; fractured Aberrations attack rivals instead of friendlies.',    tradeoff: '+15% base Aberration fracture rate.',        effect: { combatMult: 0.50, revBonus: 0.35, aberrRisk: 0.15, tameAberrations: true } },
    { id: 'hiv_apex_matrix',  pool: 'hivemind', rarity: 'Rare',        unique: true,  tag: 'Fidelity',      cat: 'director',  title: 'Apex Stabilization',     desc: 'Cuts MK-IV/MK-V replication complexity penalty in half and grants +25 Memory capacity.',                    tradeoff: '',                                           effect: { fidelityFlat: 0.28, capacityFlat: 25 } },
    { id: 'hiv_quorum_sync',  pool: 'hivemind', rarity: 'Specialized', unique: false, tag: 'Command',       cat: 'explorer',  title: 'Quorum Pulse Relay',     desc: 'Explorer Quorum waves recruit twice as many probes and grant +25% Field XP.',                               tradeoff: '',                                           effect: { xpGainMult: 0.25, speedBonus: 0.14, quorumCapMult: 2 } },
    { id: 'hiv_assim_buf',    pool: 'hivemind', rarity: 'Specialized', unique: true,  tag: 'Diplomacy',     cat: 'director',  title: 'Assimilation Buffer',    desc: 'Halves Assimilation Integration Shock duration and increases rival surrender pressure by +35%.',            tradeoff: '',                                           effect: { surrenderBonus: 0.35, capacityFlat: 30, shockCut: 0.5 } },
    { id: 'hiv_blackbox_net', pool: 'hivemind', rarity: 'Core',        unique: false, tag: 'Learning',      cat: 'logistic',  title: 'Black-Box Recovery',     desc: 'Black-Box Signals persist 2× longer and grant +45% Archival XP when salvaged.',                             tradeoff: '',                                           effect: { xpRelayMult: 0.45, decayCut: 0.12, blackBoxLifeMult: 2 } },
    { id: 'hiv_vortex_lure',  pool: 'hivemind', rarity: 'Rare',        unique: true,  tag: 'Improvisation', cat: 'director',  title: 'Vortex Lure Protocol',   desc: 'Unlocks counter-spiral harmonics: reduces friendly drift and slows nearby rival raiding columns by 25%.',   tradeoff: '',                                           effect: { vortexLure: true, driftCut: 0.20 } },
    { id: 'hiv_deep_archive', pool: 'hivemind', rarity: 'Rare',        unique: false, tag: 'Capacity',      cat: 'director',  title: 'Monolith Vaulting',      desc: '+90 Memory capacity and +15% Archival XP from all consolidations.',                                         tradeoff: '−8% replication speed during compression.',  effect: { capacityFlat: 90, xpRelayMult: 0.15, repMult: -0.08 } }
  ],

  // Introspection Pool C — Typed Blueprints (16 schemas; 5 offered with up to 2 live Volatile discoveries, pick 2)
  blueprintPool: [
    { id: 'bp_chassis_ion',   pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Chassis',   cost: 18, efficiency: 1.24, title: 'Ion-Glide Chassis',     desc: '18 Memory · +35% swarm movement speed across basalt plains and passes.',                           tradeoff: '+15% per-probe Energy upkeep.',   effect: { speedBonus: 0.35, energyDrainCut: -0.15 } },
    { id: 'bp_chassis_aegis', pool: 'blueprint', rarity: 'Specialized', unique: false, bpType: 'Chassis',   cost: 22, efficiency: 1.22, title: 'Aegis Bevel Chassis',   desc: '22 Memory · +45% probe lifespan, +28% combat power, and +10% Fidelity.',                           tradeoff: '',                                effect: { combatMult: 0.28, fidelityFlat: 0.10, lifespanMult: 0.45 } },
    { id: 'bp_chassis_heavy', pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Chassis',   cost: 20, efficiency: 1.25, title: 'Bulk Hauler Frame',     desc: '20 Memory · +50% cargo hold capacity and +22% Consolidation yield.',                               tradeoff: '−8% base movement speed.',        effect: { haulCapFlat: 0.50, haulMult: 0.22, speedBonus: -0.08 } },
    { id: 'bp_chassis_micro', pool: 'blueprint', rarity: 'Specialized', unique: false, bpType: 'Chassis',   cost: 16, efficiency: 1.20, title: 'Micro-Frame Monolith',  desc: '16 Memory · −25% Energy upkeep per probe and +22% replication speed.',                             tradeoff: '−10% combat armor.',              effect: { energyDrainCut: 0.25, repMult: 0.22, combatMult: -0.10 } },
    { id: 'bp_proto_scav',    pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Protocol',  cost: 16, efficiency: 1.18, title: 'Scavenger Protocol',    desc: '16 Memory · Probes prioritize fallen wrecks for +55% recycled Uncommon and Rare alloys.',          tradeoff: '',                                effect: { salvageBonus: 0.55 } },
    { id: 'bp_proto_vent',    pool: 'blueprint', rarity: 'Specialized', unique: true,  bpType: 'Protocol',  cost: 18, efficiency: 1.22, title: 'Thermal Conduit',       desc: '18 Memory · Any probe siphoning a Thermal Vent permanently activates its passive energy relay.',   tradeoff: '',                                effect: { autoVentRelay: true, energyCapFlat: 30 } },
    { id: 'bp_proto_spread',  pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Protocol',  cost: 15, efficiency: 1.20, title: 'Aerial Sweep Frame',    desc: '15 Memory · +2 harvest slots per mineral deposit and +35% aerial & ground sensor reach.',          tradeoff: '',                                effect: { bonusSlots: 2, sensorBonus: 0.35 } },
    { id: 'bp_proto_phalanx', pool: 'blueprint', rarity: 'Specialized', unique: false, bpType: 'Protocol',  cost: 22, efficiency: 1.26, title: 'Choke-Point Doctrine',  desc: '22 Memory · +35% Soldier combat power and faster border rally speed.',                             tradeoff: '',                                effect: { combatMult: 0.35, speedBonus: 0.14 } },
    { id: 'bp_cog_mut',       pool: 'blueprint', rarity: 'Volatile',    unique: false, bpType: 'Cognition', cost: 24, efficiency: 1.28, title: 'Controlled Mutation',   desc: '24 Memory · +50% Insight/Revelation rate and +25% Field XP.',                                      tradeoff: '+8% Anomaly drift.',              effect: { revBonus: 0.50, xpGainMult: 0.25, aberrRisk: 0.08 } },
    { id: 'bp_cog_blackbox',  pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Cognition', cost: 16, efficiency: 1.18, title: 'Black-Box Telemetry',   desc: '16 Memory · +40% Archival XP from deliveries and salvage; −15% Memory decay.',                     tradeoff: '',                                effect: { xpRelayMult: 0.40, decayCut: 0.15 } },
    { id: 'bp_cog_plastic',   pool: 'blueprint', rarity: 'Rare',        unique: true,  bpType: 'Cognition', cost: 26, efficiency: 1.30, title: 'Universal Plasticity',  desc: '26 Memory · All probe castes operate at +25% harvest, haul, and combat cross-proficiency.',        tradeoff: '',                                effect: { harvestFlat: 0.25, haulMult: 0.20, combatMult: 0.20 } },
    { id: 'bp_cog_neural',    pool: 'blueprint', rarity: 'Rare',        unique: false, bpType: 'Cognition', cost: 28, efficiency: 1.32, title: 'Swarm Cortex Mesh',     desc: '28 Memory · +18% Replication Fidelity, +25% XP gain, and +20% Director aura radius.',              tradeoff: '',                                effect: { fidelityFlat: 0.18, xpGainMult: 0.25, directorRadius: 0.20 } },
    { id: 'bp_struct_relay',  pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Structure', cost: 26, efficiency: 1.26, title: 'Forward Relay Schema',  desc: '26 Memory · Deploys a Forward Relay near your frontier and adds +35 Energy storage.',              tradeoff: '',                                effect: { addBivouac: 1, energyCapFlat: 35 } },
    { id: 'bp_struct_core',   pool: 'blueprint', rarity: 'Core',        unique: false, bpType: 'Structure', cost: 24, efficiency: 1.24, title: 'Crust Harvest Matrix',  desc: '24 Memory · +30% mineral harvest yield and +20% replication speed across the swarm.',              tradeoff: '',                                effect: { harvestFlat: 0.30, repMult: 0.20 } },
    { id: 'bp_struct_cache',  pool: 'blueprint', rarity: 'Specialized', unique: false, bpType: 'Structure', cost: 20, efficiency: 1.24, title: 'Modular Cache Vault',   desc: '20 Memory · Deploys 2 Field Resource Caches beside outer veins and +25% haul yield.',              tradeoff: '',                                effect: { addCaches: 2, haulMult: 0.25 } },
    { id: 'bp_struct_orbit',  pool: 'blueprint', rarity: 'Rare',        unique: false, bpType: 'Structure', cost: 30, efficiency: 1.35, title: 'Orbital Mass Driver',   desc: '30 Memory · +60% low- and near-orbit mining output and +35 Memory capacity.',                      tradeoff: '',                                effect: { orbitMult: 0.60, capacityFlat: 35 } }
  ],

  // Compatibility alias for existing tests
  cards: [
    { id: 'opt_ratchet',    kind: 'optimization', cat: 'collector', title: 'Force Ratchet I',      desc: 'Unlocks superlinear anchor-and-pull living chains (+16% per link).',                 effect: { ratchetUnlock: true, ratchetBonus: 0.08 } },
    { id: 'opt_mem_dense',  kind: 'capacity',     cat: 'director',  title: 'Deep Lattice',         desc: '+45 Memory capacity and −15% volatile decay per window.',                            effect: { capacityFlat: 45, decayCut: 0.15 } },
    { id: 'opt_fidelity',   kind: 'learning',     cat: 'director',  title: 'Parity Check',         desc: '+18% Replication Fidelity across all tiers.',                                        effect: { fidelityFlat: 0.18, repMult: 0.12 } }
  ]
});
