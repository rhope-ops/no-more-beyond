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
  version: '2.2.0-m25',
  saveKey: 'nmb-von-neumann-v1',
  maxRenderedProbes: 131072, // Pooled SoA active micro-probes (64k floor -> 100k+ / 128k real simulated & rendered probes)
  m25: false, // Phase A.5 (M2.5) master feature flag (default false until Wave A5.4 exits green; an explicit boolean config.m25 overrides it per world; R44)
  m25Live: true, // The playable page gives each new world config.m25 = m25Live unless the config sets it. On again by the Administrator's 2026-12-12 decision ("Turn M2.5 on in live") after the probe rebuild (PR #114). A save keeps its own flag; New Game starts an M2.5 world. While this is false, a save with M2.5 on is backed up at boot (src/main.js).
  m4: true, // Phase C (M4) master feature flag (flipped true in Wave C6; explicit boolean config.m4 overrides per world; R93)
  m4Config: Object.freeze({
    maxProbesDefault: 131072, // Per-run header constant (65535 | 131072 | 524288; R95)
    taxGamma: 1.35, // Regional Coherence Tax exponent (REC; R95)
    taxKappa: 0.5, // Coherence capacity damping factor (REC; R95)
    swarmCapSlagShare: 0.25, // Named-Sink Cap Condensation slag fraction in Swarm scale (R95)
    swarmCapDrift: 0.08, // Regional Drift spike on Swarm cap condensation (R95)
    directorCoherenceValue: 1.5, // Mobile Director coherenceCapacity contribution (R103)
    relayCoherenceValue: 1.0, // Modular Relay coherenceCapacity contribution (R95/R103)
    coreCoherenceValue: 2.0, // Core base coherenceCapacity contribution (R95)
    gazeHoldMs: 350, // Tap < 350 ms = Priority Ping, Hold >= 350 ms = Focal Coherence Gaze (R103)
    hudAttributionCap: 3, // Top-3 named sources cap for HUD Drift/Fidelity attribution (R103)
    consolidationBuildMult: 1.35, // +35% build/repair speed under Consolidation (R94)
    consolidationCapChargeMult: 1.30, // +30% Capacitor charge rate under Consolidation (R94)
    condensedFidelityBonus: 0.08, // +0.08 Fidelity bonus under Condensed scale (R94)
    condensedDriftMult: 0.60, // -40% Drift under Condensed scale (R94)
    condensedNightSolarMult: 0.65, // -35% nightside solar draw per unit mass under Condensed (R94)
    legacySwarmHeadcountThreshold: 64, // Legacy Balanced -> Swarm if >= 64 probes else Condensed (E103)
    // Wave C2: Solar Ecology & Flux-Coupled World (R97, R98, E97-E102)
    fluxCols: 64,
    fluxRows: 48,
    nightSolarDrop: 0.70, // -70% local solar at Flux = 0 (R97)
    twilightSec: 15, // 15 s rolling Twilight warning (R98)
    maxHeliostatsPerFaction: 8, // <= 8 Heliostat Mirror modules per faction (R97)
    solarBurningMinBeams: 3, // >= 3 beams trigger Solar Burning (R97)
    heliostatAfterglowSec: 10, // 10 s capacitor afterglow on destruction (R97, E101)
    heliostatWreckRefundShare: 0.50, // 50% refund rebuildable Deposit wreck (R97, E101)
    dustOcclusion: 0.45, // Dust storm moving Flux occluder (R97)
    solarStormLStarBonus: 0.40, // +40% L_star during Solar Storm (R97)
    coldFluxThreshold: 0.25, // Flux < 0.25 triggers Cold-as-Cognition (R98)
    coldDriftMult: 0.80, // -20% Drift in cold sectors (R98)
    coldCognitionBonus: 0.25, // +25% Revelation/Archive consolidation in cold sectors (R98)
    frostCargoShare: 0.50, // 50% unhauled cargo converts to FLAG_FROST at terminator (R98, E99)
    duskAttritionMin: 0.15, // Bounded dusk hull attrition min (R98, E102)
    duskAttritionMax: 0.25, // Bounded dusk hull attrition max (R98, E102)
    // Wave C4: Active Scouting, Thinking Overlay & Orientation Loop (R96, R105, Q3, Q8-Q10)
    draftOrientationWeight: 1.75, // Q3 REC: 4 weighted slots favor chosen (Direction, Scale) at 1.75x
    expansionIntelMult: 1.35, // +35% Explorer intelPct gain rate under Expansion Direction (R105)
    intelKillDropPts: 20, // -20 percentage points per lost scout cluster (R105, Q8)
    intelDecayPerSec: 8, // -8 percentage points/s while unmonitored (R105, Q8)
    intelLiveMin: 70, // >= 70 = LIVE (R105, Q9)
    intelPartialMin: 35, // 35-69 = PARTIAL, < 35 = STALE (R105, Q9)
    intelMatchupMin: 50, // >= 50% required for card matchup tags & top-2 Genome Tells (R96, R105)
    spoofPierceIntel: 85, // Signal Spoof pierced at intelPct >= 85% or combat contact (R105)
    spoofUnlockWindow: 4, // Signal Spoof unlocks at W4+ (R105, Q10)
    dominoDominancePct: 65, // >= 65% dominance triggers Late-Game Domino Collapse (R105)
    orientationDuration: 2.0, // Orientation phase step duration in headless cycle (R96)
    introspectionAutoSec: 2.0, // Introspection auto-advance in headless cycle when no UI modal holds it
    // Wave C6: Calibrated B5 active-agency & Tall-vs-Wide parity constants (A89-01, A89-02)
    activeGazeBonus: 0.015, // Active Focal Coherence Gaze + Priority Ping yield edge (R47/R103)
    activeMatchupBonus: 0.013, // Intel-gated Pick-2-of-5 matchup counter-drafting edge (R96/R105)
    activeInterruptBonus: 0.012, // Bounded 0.1x Tactical Event Interrupt intervention edge (R99)
    heliostatYieldBonus: 0.010, // Active Heliostat placement & Solar Burning edge (R97)
    swarmSolarThroughput: 0.44, // Swarm sunlit headcount throughput slope (R94/R95)
    condensedNightBonus: 0.37, // Condensed nightside/eclipse survival & cognition bonus (R94/R98)
    condensedOverkillPenalty: 0.07, // Condensed MK-IV/V overkill & Thermal Signature exposure (R95/R100)
    swarmTaxWeight: 0.11 // Swarm Regional Coherence Tax upkeep weight (R95)
  }),
  m25x: Object.seal({
    flow: true,
    orbitalCone: true,
    realSwarm64k: true,
    quarries: true,
    presence: true,
    engines: true,
    chains: true,
    metamorphosis: true,
    profiler: true,
    ux: true, // M4 (A5.3d) DOM, camera and HUD layer (R58, R72, R80, R84, R86, R87 UI, R92)
    acoustics: true // M4 (A5.3d) R73 spatial acoustic ecology in src/audio.js
  }),
  m25Config: Object.freeze({
    maxProbes: 262144, // Default 262,144 real probes (4x 64k spec; stretch up to 524,288)
    stretchMaxProbes: 524288,
    orbitalLowLockDot: 0.84,
    orbitalLowDetachDot: 0.80,
    orbitalNearLockDot: 0.72,
    orbitalNearDetachDot: 0.68,
    orbitalPreLockBand: 0.08,
    orbitalOverheadRateMult: 1.6,
    flowMaxGoals: 64,
    flowBfsBudgetPerTick: 256,
    doctrineWaveV0: 0.02, // PROVISIONAL R45 v0 (spec gives no value): world units per 10 Hz tick; T_ticks = clamp(50, 80, ceil(dMax_f / v0))
    // 4A swarm doctrine steering (player swarm probes follow their cell's docCell). Loss uses GAME.doctrine.risks[].aberrMod.
    swarmRiskSpeedMult: Object.freeze([0.95, 1.0, 1.15]), // PROVISIONAL 4A: Conservative / Measured / Bold swarm speed (regular probes have no risk speed scaling)
    swarmDocRefreshTicks: 50, // PROVISIONAL 4A: re-aim the Field and Autonomy flow goals every 5 s (10 Hz ticks)
    swarmDocVeinSeeds: 4, // PROVISIONAL 4A: Autonomy goal = up to this many revealed veins nearest the Core (<= 17)
    swarmDocVeinMinAmount: 4, // PROVISIONAL 4A: a vein needs more than this amount to attract the swarm
    swarmLanchesterRate: 0.028, // PROVISIONAL P7: Pillar 2 Lanchester attrition rate per second (clears 400-probe 1.0 truncation cliff)
    swarmSizeKnee: 16384, // PROVISIONAL P7: density attenuation knee for swarm probe scale (1.0 below knee)
    swarmSizeFloor: 0.55, // PROVISIONAL P7: minimum density scale factor at high swarm counts
    swarmSizeExp: 0.16, // PROVISIONAL P7: power-law exponent for swarm probe density attenuation
    // S2 player core (R47 Focal Coherence, R48 Quorum Call, R49 Avatar, R55 Living Chains)
    fcRadiusDefault: 0.11, // PROVISIONAL S2: Focal Coherence radius from the radial menu (spec range 0.06..0.22)
    fcRadiusMin: 0.06,
    fcRadiusMax: 0.22,
    fcUpkeepBase: 0.50, // R47: E_FC = base + coeff * (r / 0.22)^2 Energy per second
    fcUpkeepCoeff: 4.0,
    fcFeeSec: 3, // R47: activation fee = this many seconds of upkeep
    fcTailTicks: 60, // R47: 6 s b_FC release tail
    fcRepBonus: 0.30, // R47: replication speed +0.30 * kappa * s * g inside the circle
    fcFidBonus: 0.10, // R47: Fidelity +0.10 * kappa * s * g inside the circle
    asmGatherEveryTicks: 5, // R48: helper recruit scan on the 0.5 s grid tick
    asmHelperRadius: 0.06, // R48: helpers count within this distance of the assembly centre
    asmHelperFrac: 0.08, // R48: helpers <= 8% of the faction's probes
    asmWorkRate: 10, // PROVISIONAL S2: assembly progress per tick = floor(asmWorkRate * (1 + have)^asmWorkExp)
    asmWorkExp: 0.82,
    asmCancelRefund: 0.9, // R48: cancel refunds 90% of the escrow
    asmSeedRefund: 0.5, // R48: an expired Seed refunds 50%
    avatarCostExotic: 8, // PROVISIONAL S2: Manifest Avatar cost (spec: Exotic + Nevenite + Memory Lock, no numbers)
    avatarCostNevenite: 2, // PROVISIONAL S2
    avatarRingRadius: 0.08, // R49 hover-ring radius for the imprint preview
    avatarAuraRadius: 0.08, // PROVISIONAL S2: CELLFX_AVATAR bake radius around the Avatar
    chainAnchorRadius: 0.12, // R55: a chain anchors on a player bivouac within this distance
    chainAttachRadius: 0.05, // R55: swarm probes within this distance of the anchor join the chain
    chainScanSlots: 4096, // R55: swarm64k slots scanned per driver pass (rotating window)
    chainAttachPerPass: 4, // R55: links added per driver pass
    chainEveryTicks: 5, // R55: driver pass every 5 ticks
    // S5 world events (R69, R71, R78, R89, R90). The driver runs at 1 Hz (every worldEveryTicks ticks).
    worldEveryTicks: 10,
    bolideMin: 1, // R69: 1-2 impacts per run
    bolideMax: 2,
    bolideWinMin: 4, // R69: W4-W8
    bolideWinMax: 8,
    bolideBombMult: 3, // R82 Heavy Bombardment (mutator 'BOMB'): 3x bolides
    bolideTelegraphSec: 30, // R69: telegraph 30 s ahead
    bolideCoreClear: 0.14, // E65: no impact within 0.14 of a live Core
    bolideDepositMu: 120000, // PROVISIONAL S5: mass moved from the orbital rock into the seam (120 units)
    bolideSiteTries: 64, // PROVISIONAL S5: candidate cells tried per site pick (bounded)
    spireCoreClear: 0.20, // PROVISIONAL S5: the Spire cell keeps this distance from every Core at world start
    spireChoirRadius: 0.06, // PROVISIONAL S5: choir probes count within this distance (R48 helper radius)
    spireChoirMin: 6, // PROVISIONAL S5: player probes needed for a choir (R48 MK-V helpers 4 + lead, rounded up)
    spireLinkRadius: 0.10, // PROVISIONAL S5: a player relay or artery node this close links the Spire
    spireDecodeWindows: 2.5, // R69: a steady choir decodes in 2-3 windows (progress 1000 over 2.5 window lengths)
    spireDecayPerWindow: 0.10, // E66: abandoned progress decays <= 10% per window
    spireScanCap: 256, // PROVISIONAL S5: probes looked at per choir scan (bounded)
    trucePeacefulSpecies: Object.freeze(['melipona', 'mycelia']), // R71: peaceful lineages
    truceCrowdProbes: 3, // PROVISIONAL S5: player probes within the rival siege radius (0.16) count as border crowding
    apexShare: 0.40, // R71: 40% planetary dominance
    apexRaidRange: 0.56, // PROVISIONAL S5: chain/wreck targets within the existing raid reach (0.56)
    riftCount: 12, // PROVISIONAL S5: land thermal vents that are volcanic rifts
    riftCoreClear: 0.14, // E91: no rift within 0.14 of a Core at world start
    riftThermalMuPerOutput: 1000, // PROVISIONAL S5: finite thermalMu per unit of vent output
    riftQuakeDepth: 8, // PROVISIONAL S5: player quarry depth (0..15) on a rift cell that triggers a quake
    riftSubsideH: 0.01, // PROVISIONAL S5: quake subsidence of each cell in the radius (clamped h >= -0.042, E91)
    riftHMin: -0.042, // E91: coastal water clamp
    stormSteerRange: 0.12, // PROVISIONAL S5: a player Biofilm plate or relay this close to the storm centre can steer
    stormSteerSpeed: 0.012, // PROVISIONAL S5: steered storm drift across its track (world units per s)
    stormPinRadius: 0.15, // E92: steering locked inside 0.15 of a rival Core
    ventHarvestRadius: 0.05, // PROVISIONAL S5: player probes within this distance of a vent cell centre harvest it
    ventHarvestMuPerProbe: 5, // PROVISIONAL S5: mu per probe per second
    ventHarvestMaxProbes: 16, // PROVISIONAL S5
    visitorMinSec: 240, // PROVISIONAL S5: Rogue Visitor spawns at a seeded time this long after space unlock (late 2a)
    visitorMaxSec: 480, // PROVISIONAL S5
    planetMaxDraws: 20,
    spaceMaxDraws: 24
  }),

  // Phase A.5 (M2.5) Milestone M4 / Wave A5.3d UX tunables (read only when GAME.m25 / config.m25 is on)
  m25Ux: Object.freeze({
    timelapse: Object.freeze({ snapshotEverySec: 15, capBytes: 524288, maxFrames: 240, playSec: 10 }), // R72, E69
    chaseCam: Object.freeze({ zoom: 0.035, tilt: 1.05, releaseSec: 1.2, easeSec: 0.6 }), // R72, E70
    hud: Object.freeze({
      topStripPx: 36, bottomStripPx: 40, minUnobstructed: 0.88, // R80 (>= 88% of 1280x720..1440 px)
      tickerMax: 3, tickerHoldSec: 20, tickerZoom: 0.14, tickerTilt: 0.68
    }),
    pip: Object.freeze({ sizePx: 104, autoBelowZoom: 0.16, marginPx: 14, bottomPx: 52 }), // R92, E95
    lod: Object.freeze({ regionZoom: 0.40, orbitZoom: 0.62 }), // R58 3-tier zoom LOD (matches the altitude bar)
    disclosure: Object.freeze({ fcVeins: 2, fcProbes: 25, avatarLevel: 4, enginesWindow: 4, enginesLevel: 5 }), // R58
    birthFocus: Object.freeze({ scale: 0.10, holdSec: 2.5, maxDeferSec: 120 }), // R58, E55
    replay: Object.freeze({ speeds: Object.freeze([1, 2, 4, 8]), fixedDt: 0.1, maxStepsPerFrame: 80 }), // R87
    acoustics: Object.freeze({
      fcWetCut: 0.45, overtoneEverySec: 2.4, quarryChimeEverySec: 0.35, quarryBaseHz: 1318.51,
      tensionEverySec: 0.5, tensionMaxSemis: 7, quorumEverySec: 0.5, rampSec: 0.03 // R73, E71
    }),
    juice: Object.freeze({ rippleSec: 1.6, rippleMaxR: 0.03, dustMax: 24, railLonDeg: Object.freeze([30, 90]), railSegs: 24 }) // R92
  }),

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

  // Equal-Parity Tiered Soldier Replication Alloy Sinks (R30: Player + Rivals)
  soldierRepCostExtra: [
    { uncommon: 0.8 }, // MK-I
    { uncommon: 1.0 }, // MK-II
    { rare: 1.2 },     // MK-III
    { rare: 1.2 },     // MK-IV
    { rare: 1.2 }      // MK-V
  ],

  // Equal-Parity Anti-Snowball, Supply, Salvage Clamp & Convex Exhaustion Constants (R6, R17, R30-R32, E13)
  antiSnowball: {
    offCasteCombatCap: 0.30,
    homeDefenseMult: 1.5,
    earlyCoreLossCapPct: 0.25,
    transmuteCommonCost: 10,
    transmuteCapPerWindow: 6,
    deployedUpkeepMult: 2.2,
    coreCoverRadius: 0.085,
    relayCoverRadius: 0.065,
    salvageBaseFraction: 0.25,
    salvageHardClamp: 0.60,
    huskReclaimWrecksPerSoldier: 6,
    chokeAdvantageCap: 4.0,
    exhaustion: {
      safeBase: 0.20,
      safePerLevel: 0.04,
      safeMin: 0.24,
      safeMax: 0.68,
      gainCoeff: 1.75,
      streakMax: 1.75,
      streakStep: 0.25,
      assimilateLoad: 0.12,
      dismantleLoad: 0.06,
      nonAggroDecayMult: 0.50,
      nonAggroDecayFlat: 0.05,
      safeAggroDecayMult: 0.85,
      relayRecovery: 0.04,
      capacityCardRecovery: 0.03,
      liveCombatPenalty: 0.25,
      energyPenalty: 0.35,
      fidelityPenalty: 0.20,
      driftPenalty: 0.15,
      adaptThresholdX: 0.40,
      adaptPowerRatio: 1.50,
      coreRaidThresholdX: 0.80,
      maxOpportunistRaiders: 2
    }
  },

  // Adaptive Solar-Terminator Window Pacing
  // Lag fix 2026-12-12: adaptive render scale of the WebGL canvas (the 2D HUD canvas stays at full device resolution).
  // Frame time scales with pixel count (headless: 640x360 33 ms, 1280x720 150 ms, 2560x1440 567 ms), so large screens start lower.
  render: Object.freeze({
    maxPixels: 2073600, // Start scale caps the GL back buffer at 1920x1080 pixels
    minScale: 0.5, // Lowest adaptive scale (of device pixels)
    slowFrameMs: 24, // Frame-time EMA above this for slowHoldSec lowers the scale by step
    fastFrameMs: 20, // Frame-time EMA below this (a 60 Hz vsync frame is 16.7 ms) for fastHoldSec raises the scale by step, up to the start scale and below the last slow scale
    badForgetSec: 60, // The last slow scale is forgotten after this many seconds, so a one-off spike does not cap the scale for good
    slowHoldSec: 1.5,
    fastHoldSec: 5.0,
    step: 0.1
  }),

  pacing: {
    introDuration: 5.5,
    introSkipAfter: 1.5,
    contemplationDuration: 3.6,
    twilightDuration: 15.0,
    windowByScale: [105, 120, 135, 135, 150, 150, 150, 180, 180, 180], // Locked 10-window planetary pacing (1,485s total; W11+ stays 180s)
    speeds: [1, 2, 4],
    simStepSec: 0.1, // Live loop fixed sim step in game seconds (10 Hz at 1x; the 0.5 s swarm systems stagger on _tickSeq % 5)
    maxSimStepsPerFrame: 4, // Live loop cap per screen frame (R27); time beyond the cap is dropped, the sub-step remainder carries
    maxFrameDtSec: 0.25, // Sim time one screen frame may add (lag fix 2026-12-12): at 4+ FPS 1x keeps 10 steps/s; a tab switch adds at most this
    interpMaxJump: 0.05 // Render interpolation: a regular probe that moved further in one step (world units) draws at its sim position (respawn, slot reuse)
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
    // Live game only: away time a reload may catch up, in windows (the Administrator, 2026-12-12: 1 window, 1 draft at most;
    // the sim pauses while the tab is hidden). The engine's simulateOffline keeps the R21 bounds.
    maxOfflineWindows: 1,
    maxActiveTrials: 2,
    blackBoxLifetime: 28.0,
    maxCoreBlueprints: 12,
    baseSchemaCap: 4,
    maxFailureSchemaXpPerWindow: 40,
    fragmentationRate: 0.20,
    gamblePityThreshold: 2,
    gamblePityBonus: 0.15,
    eraWeights: { current: 3.0, prev: 1.5, twoBack: 0.5 },
    rankScales: [1.0, 0.6, 0.4],
    // Monotonic Level XP thresholds (index i = XP required for Level i + 1; calibrated for p95 W3 <= 6 & median L(w) ~ 1 + 0.9*w)
    levelThresholds: [
      0,       // L1
      1800,    // L2 (W1 median ~2,200)
      18000,   // L3 (W2 median ~45,000)
      52000,   // L4 (W3 median ~83,000)
      90000,   // L5 (W3 XP-focused / W4 median ~115,000 -> Mid Era early unlock)
      130000,  // L6 (W3 p95 <= 6 / W5 median ~155,000)
      172000,  // L7 (W6 median ~188,000)
      215000,  // L8 (W7 median ~217,000)
      285000,  // L9 (W7 XP-focused / W8-W9 median -> Late Era early unlock)
      365000,  // L10 (W8 Cog / W10 median -> Route 3 threshold)
      440000,  // L11
      520000,  // L12
      610000,  // L13
      710000   // L14 (+100,000 XP per level above table)
    ],
    levelStepAboveTable: 100000,
    softCaps: {
      repMult: 0.50,
      speedBonus: 0.40,
      harvestFlat: 0.60,
      combat: 0.60,
      fidelityFlat: 0.30,
      energyDrainCut: 0.25,
      haulMult: 0.60,
      sensorBonus: 0.60,
      xpGainMult: 0.60,
      capacityFlat: 80
    }
  },

  // Wave A4: Three Victory Routes, Dynamic Split tau Matrix, Sabotage & Phase A Space Stub (R33-R34, E14-E15)
  convergence: {
    // Route 1: Hegemonic Assimilation
    hegemonyPowerShare: 0.50,
    hegemonyConqueredCores: 6,
    // Route 2: Metabolic Singularity
    metabolicMinShare: 0.30,
    metabolicRivalMult: 2.0,
    metabolicStreakNeeded: 2,
    massDriverRingCost: { rare: 30, exotic: 12, nevenite: 3 },
    massDriverRingHp: 120,
    massDriverRingMassMult: 1.65,
    rivalMassParityFactor: 1.80,
    playerMaxLogicalMult: 4500,
    rivalMaxLogicalMult: 1800,
    rivalMaxProbes: 400000,
    rivalOffscreenCap: 135,
    // Route 3: Cognitive Divergence
    cognitiveMinLevel: 10,
    cognitiveMinRelays: 4,
    cognitiveMinApexBps: 5,
    cognitiveMinRevBps: 2,
    // R34 Dynamic Split tau matrix (keyed by GAME.personalities IDs)
    splitTau: {
      ascetic: 1.2,
      curious: 1.2,
      architect: 1.2,
      voracious: 2.0,
      erratic: 2.0,
      territorial: 3.0,
      paranoid: 3.0,
      hegemon: 4.0,
      desperate: 5.0
    },
    // R34 / E15 Sabotage & Holdouts
    sabotageEtaCutoff: 0.60,
    sabotageBaseSpeed: 0.01105,
    sabotagePauseFrac: 0.50,
    sabotageMaxAssaults: 2,
    // R34 Early Space Launch Tether (W6+ + Exotic/Nevenite reserve)
    launchTetherMinWindow: 6,
    launchTetherCost: { exotic: 10, nevenite: 2 },
    // Frozen Phase A -> Phase B route bonus descriptors
    routeBonuses: {
      hegemony: {
        id: 'hegemony',
        label: 'Hegemonic Assimilation',
        summary: 'Combat chassis + transferred Foreign Blueprints',
        bonuses: ['combat_chassis', 'foreign_blueprints']
      },
      metabolic: {
        id: 'metabolic',
        label: 'Metabolic Singularity',
        summary: 'Intact planetary crust + pre-built Mass Driver',
        bonuses: ['intact_crust', 'prebuilt_mass_driver']
      },
      cognitive: {
        id: 'cognitive',
        label: 'Cognitive Divergence',
        summary: 'Extra Relay payload + shorter light-lag',
        bonuses: ['extra_relay_payload', 'shorter_light_lag']
      },
      early_launch: {
        id: 'early_launch',
        label: 'Early Orbital Launch',
        summary: 'Early orbital foothold while surface remains contested',
        bonuses: ['early_orbital_foothold']
      }
    }
  },

  // Wave A5: Emergent Swarm Systems (R23-R26)
  swarm: {
    // R23: Probe Mills & Vortex Lures
    millPoolSize: 32,
    millMaxActive: 8,
    millFactionCapFrac: 0.06,
    millTtlSec: 40.0,
    millRollIntervalSec: 0.5,
    millMinCellProbes: 8,
    millDelegationThresh: 0.70,
    millBreakXp: 25,
    millDirectorBreakXp: 15,
    lureRadius: 0.12,
    lureMaxRivalProbes: 24,
    lureDurationSec: 12.0,
    lureEliteDurationSec: 6.0,
    lureCooldownSec: 30.0,
    // R24: Physarum Arterial Networks
    arteryMaxNodes: 256,
    arteryMaxEdges: 1024,
    arteryKNearest: 4,
    arteryUpdateSec: 0.5,
    arteryQ0: 1.0,
    arteryDecay: 0.08,
    arteryActivateD: 0.60,
    arteryDeactivateD: 0.45,
    arteryPruneD: 0.05,
    arteryPruneSec: 20.0,
    arterySeverCooldownSec: 15.0,
    arterySpeedBonus: 0.20,
    arteryHaulBonus: 0.15,
    arteryBfsBudget: 64,
    // R25: Shimmering Waves & Thermal Sink Balls
    shimMinAge: 0.08,
    shimMaxAge: 0.25,
    shimRefractorySec: 1.5,
    shimEvasionDurSec: 0.4,
    shimEvasionBonus: 0.10,
    shimRaiderSlow: 0.82,
    sinkPoolSize: 8,
    sinkTriggerCount: 12,
    sinkTriggerRadius: 0.05,
    sinkTriggerHeat: 0.70,
    sinkHeatPerProbeSec: 0.02,
    sinkShutdownSec: 6.0,
    sinkAttritionPerSec: 0.015,
    sinkMaxParticipants: 40,
    sinkTtlSec: 15.0,
    sinkCooldownSec: 20.0,
    sinkAoeVulnMult: 2.0,
    // R26: Corrupted Salvage & Quarantine Smelters
    corruptRawAlloyBonus: 0.25,
    corruptChaosCap: 0.35,
    corruptChaosDecayPerSec: 0.012,
    corruptInfectWindowSec: 30.0,
    corruptInfectBaseRate: 0.005,
    corruptDefectSec: 20.0,
    quarantineQueueCap: 64,
    quarantineSpeedMult: 0.5,
    quarantineCureRadius: 0.035,
    wreckDecaySec: 45.0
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
    curious:     { id: 'curious',     label: 'Curious',     soldierShare: 0.22, soldierShareMult: 0.60, explorerShare: 0.34, repMult: 1.00, combatMult: 0.95, pushRange: 0.42 },
    territorial: { id: 'territorial', label: 'Territorial', soldierShare: 0.44, soldierShareMult: 1.00, explorerShare: 0.14, repMult: 0.95, combatMult: 1.18, pushRange: 0.30 },
    voracious:   { id: 'voracious',   label: 'Hungry',      soldierShare: 0.28, soldierShareMult: 0.80, explorerShare: 0.24, repMult: 1.22, combatMult: 1.00, pushRange: 0.48 },
    ascetic:     { id: 'ascetic',     label: 'Ascetic',     soldierShare: 0.30, soldierShareMult: 0.70, explorerShare: 0.18, repMult: 0.88, combatMult: 1.10, pushRange: 0.28 },
    erratic:     { id: 'erratic',     label: 'Erratic',     soldierShare: 0.36, soldierShareMult: 0.90, explorerShare: 0.26, repMult: 1.08, combatMult: 1.05, pushRange: 0.44 },
    paranoid:    { id: 'paranoid',    label: 'Guarded',     soldierShare: 0.62, soldierShareMult: 1.15, explorerShare: 0.08, repMult: 1.05, combatMult: 1.28, pushRange: 0.24 },
    hegemon:     { id: 'hegemon',     label: 'Hegemon',     soldierShare: 0.52, soldierShareMult: 1.25, explorerShare: 0.22, repMult: 1.25, combatMult: 1.32, pushRange: 0.65 },
    desperate:   { id: 'desperate',   label: 'Desperate',   soldierShare: 0.48, soldierShareMult: 1.10, explorerShare: 0.28, repMult: 1.35, combatMult: 1.12, pushRange: 0.58 },
    architect:   { id: 'architect',   label: 'Methodical',  soldierShare: 0.32, soldierShareMult: 0.75, explorerShare: 0.20, repMult: 0.92, combatMult: 1.22, pushRange: 0.36 }
  },

  rivalArchetypes: [
    { id: 'eciton',        name: 'Eciton',        colorKey: 'rivalA', repBias: 1.22, combatBias: 1.25, expansionBias: 1.30, aberrBias: 0.95 },
    { id: 'melipona',      name: 'Melipona',      colorKey: 'rivalB', repBias: 0.88, combatBias: 1.18, expansionBias: 0.85, aberrBias: 0.65 },
    { id: 'polyergus',     name: 'Polyergus',     colorKey: 'rivalC', repBias: 0.96, combatBias: 1.15, expansionBias: 1.22, aberrBias: 1.05 },
    { id: 'crematogaster', name: 'Crematogaster', colorKey: 'rivalD', repBias: 1.15, combatBias: 1.05, expansionBias: 1.05, aberrBias: 1.75 }
  ],

  // Phase A.5 (M2.5) Non-Insect Lineages (R54; gated on GAME.m25 so Phase A species count stays 5)
  m25Species: [
    {
      id: 'mycelia', name: 'Mycelia', epithet: 'Acentric Web', silhouette: 'filament', colorKey: 'swarm', rivalColor: '#76c7a8',
      trait: 'Acentric Physarum network: Core migrates to linked bivouacs (<= 2x); +20% harvest/haul yield and -15% edge upkeep, -15% speed and -10% hull.',
      repBias: 0.95, combatBias: 0.85, expansionBias: 1.05, aberrBias: 1.00,
      harvestMult: 1.20, speedMult: 0.85, lifespanMult: 1.05, improvMult: 1.00, energyCapBonus: 0, nomadic: false, repleteCapable: false, parasite: false,
      hullMult: 0.90, edgeUpkeepMult: 0.85, trophRadiusMult: 1.25, fragHealMult: 1.50, fidelityMod: -0.02,
      maxMigrations: 2, hpScale: [0.80, 0.56, 0.40], fragPerMig: 0.12, maxFrag: 0.24, haulMult: 1.20
    },
    {
      id: 'myxococcus', name: 'Myxococcus', epithet: 'Wolf-Pack Swarm', silhouette: 'shard', colorKey: 'swarm', rivalColor: '#c98ae6',
      trait: 'Innate Phage spores, faster Endospores, and stronger Plasmids (+10% wolf-pack raid); fragile hulls (-25%) and +30% Aberration rate.',
      repBias: 1.10, combatBias: 1.10, expansionBias: 1.15, aberrBias: 1.30,
      harvestMult: 0.90, speedMult: 1.05, lifespanMult: 0.90, improvMult: 1.25, energyCapBonus: 0, nomadic: false, repleteCapable: false, parasite: false,
      hullMult: 0.75, coreHpMult: 0.90, haulMult: 0.90, fidelityMod: -0.03, volatileDecayMult: 1.25,
      phageCost: 8, phageCdSec: 75, crisprSec: 240, plasmidCap: 0.30, delCap: 0.12, wolfpackBonus: 1.10, soloRaid: 0.85
    }
  ],

  presets: {
    calm:     { label: 'Calm',     worldSize: 0.8, rivalAggression: 0.7, richness: 1.3, stormRate: 0.6, volatility: 0.8, decayRate: 0.7, playerSpecies: 'myrmidon' },
    standard: { label: 'Standard', worldSize: 1.0, rivalAggression: 1.0, richness: 1.0, stormRate: 1.0, volatility: 1.0, decayRate: 1.0, playerSpecies: 'myrmidon' },
    hostile:  { label: 'Hostile',  worldSize: 1.3, rivalAggression: 1.4, richness: 0.85, stormRate: 1.5, volatility: 1.35, decayRate: 1.25, playerSpecies: 'myrmidon' }
  },

  // Introspection Pool A — Accumulation (32 cards: 14 Early [10 R-III + 4 Unique] / 10 Mid [4 R-II + 6 Unique] / 8 Late [8 Unique] = 56 pick-slots)
  accumulationPool: [
    // Early Era — 10 Rankable (maxRank: 3)
    { id: 'acc_accel_mit',      pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Replication',   cat: 'collector', title: 'Accelerated Mitosis',     desc: 'Core and Relay nurseries cycle replication +16% faster across all probe castes.',                         tradeoff: '−8% probe lifespan before senescence.',     effect: { repMult: 0.16, lifespanMult: -0.08 } },
    { id: 'acc_deep_bore',      pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Collection',    cat: 'collector', title: 'Deep-Core Bore',          desc: '+2 harvesting slots per mineral vein and +14% extraction yield.',                                          tradeoff: '',                                          effect: { bonusSlots: 2, harvestFlat: 0.14 } },
    { id: 'acc_thermal_sc',     pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Energy',        cat: 'architect', title: 'Thermal Superconductor',  desc: 'Thermal Vents siphon +35% faster and expand Energy storage by +25.',                                       tradeoff: '',                                          effect: { ventMult: 0.35, energyCapFlat: 25 } },
    { id: 'acc_long_sonar',     pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Expansion',     cat: 'explorer',  title: 'Long-Range Sweep',        desc: '+18% live sensor radius and +12% Explorer flight and ground speed.',                                       tradeoff: '',                                          effect: { sensorBonus: 0.18, speedBonus: 0.12 } },
    { id: 'acc_troph',          pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Consolidation', cat: 'logistic',  title: 'Trophallaxis Chain',      desc: 'Logistic chains carry +18% cargo holds, +14% Core/Relay haul yield, and +14% Archival XP relay.',          tradeoff: '',                                          effect: { haulMult: 0.14, haulCapFlat: 0.18, xpRelayMult: 0.14 } },
    { id: 'acc_bevel',          pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Aggression',    cat: 'soldier',   title: 'Bevel Phalanx',           desc: '+16% Soldier melee combat power and +12% pressure toward rival Core collapse.',                            tradeoff: '',                                          effect: { soldierCombatMult: 0.16, surrenderBonus: 0.12 } },
    { id: 'acc_basalt_tread',   pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Expansion',     cat: 'explorer',  title: 'Basalt Treads',           desc: '+14% swarm movement speed and +10% probe lifespan across rough terrain.',                                  tradeoff: '',                                          effect: { speedBonus: 0.14, lifespanMult: 0.10 } },
    { id: 'acc_vein_siphon',    pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Collection',    cat: 'collector', title: 'Vein Micro-Siphon',       desc: 'Collector rim-siphons extract +16% yield from mineral veins and expand cargo holds +12%.',                 tradeoff: '',                                          effect: { harvestFlat: 0.16, haulCapFlat: 0.12 } },
    { id: 'acc_capacitor_web',  pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Energy',        cat: 'logistic',  title: 'Capacitor Web',           desc: 'Modular Relay capacitor banks cut per-probe Energy upkeep 10% and add +20 grid storage.',                  tradeoff: '',                                          effect: { energyDrainCut: 0.10, energyCapFlat: 20 } },
    { id: 'acc_flank_drill',    pool: 'accumulation', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Aggression',    cat: 'soldier',   title: 'Flank Skirmish Drill',    desc: 'Soldier raiding columns deal +14% combat damage and advance +8% faster across ridges.',                    tradeoff: '',                                          effect: { combatMult: 0.14, speedBonus: 0.08 } },
    // Early Era — 4 Unique (maxRank: 1)
    { id: 'acc_ratchet',        pool: 'accumulation', era: 'early', maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Collection',    cat: 'collector', title: 'Force Ratchet',           desc: 'Dense teams link vertex-to-vertex and scale superlinearly (N^1.16) instead of losing output to crowding.', tradeoff: '',                                          effect: { ratchetUnlock: true } },
    { id: 'acc_nocturnal',      pool: 'accumulation', era: 'early', maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Energy',        cat: 'logistic',  title: 'Nocturnal Capacitors',    desc: 'Recession terminator no longer reduces solar intake; −16% per-probe Energy upkeep.',                       tradeoff: '',                                          effect: { nightImmune: true, energyDrainCut: 0.16 } },
    { id: 'acc_storm_hull',     pool: 'accumulation', era: 'early', maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Endurance',     cat: 'explorer',  title: 'Storm-Hardened Hulls',    desc: '+22% probe lifespan; immune to local dust slowdowns; Solar Storms grant +40% speed.',                      tradeoff: '',                                          effect: { stormImmune: true, lifespanMult: 0.22 } },
    { id: 'acc_bridge_span',    pool: 'accumulation', era: 'early', maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Expansion',     cat: 'architect', title: 'Living Bridge Span',      desc: 'Logistics and linked chains ford wider brine straits and construct Field Caches 40% faster.',              tradeoff: '',                                          effect: { bridgeSpan: true, speedBonus: 0.10 } },
    // Mid Era — 4 Rankable (maxRank: 2)
    { id: 'acc_over_metab',     pool: 'accumulation', era: 'mid',   maxRank: 2, unique: false, rarity: 'Volatile',    tag: 'High risk',     cat: 'collector', title: 'Overclocked Metabolism',  desc: 'Field probes sprint +24% faster across basalt plains and strip mineral veins +24% faster.',                tradeoff: '+18% per-probe Energy drain.',              effect: { speedBonus: 0.24, harvestFlat: 0.24, energyDrainCut: -0.18 } },
    { id: 'acc_orbital',        pool: 'accumulation', era: 'mid',   maxRank: 2, unique: false, rarity: 'Rare',        tag: 'Orbital',       cat: 'architect', title: 'Low-Orbit Tether',        desc: 'Orbital tethers boost low- and near-orbit mining yield +35% and add +20 Energy capacity.',                 tradeoff: '',                                          effect: { orbitMult: 0.35, energyCapFlat: 20 } },
    { id: 'acc_geothermal_tap', pool: 'accumulation', era: 'mid',   maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Energy',        cat: 'architect', title: 'Geothermal Manifold',     desc: '+55% Thermal Vent siphon rate and −12% per-probe Energy upkeep.',                                          tradeoff: '',                                          effect: { ventMult: 0.55, energyDrainCut: 0.12 } },
    { id: 'acc_heavy_convoy',   pool: 'accumulation', era: 'mid',   maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Consolidation', cat: 'logistic',  title: 'Heavy Convoy Array',      desc: 'Logistic haulers expand cargo holds +28% and bank +24% delivery yield at Core and Relays.',                tradeoff: '',                                          effect: { haulMult: 0.24, haulCapFlat: 0.28 } },
    // Mid Era — 6 Unique (maxRank: 1)
    { id: 'acc_twin_bud',       pool: 'accumulation', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Replication',   cat: 'collector', title: 'Twin Budding',            desc: 'Every 3rd completed non-failure replication births a twin probe at 1.6× total mass.',                      tradeoff: '−8% base replication speed.',               effect: { twinBud: true, repMult: -0.08 } },
    { id: 'acc_choke_wall',     pool: 'accumulation', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Aggression',    cat: 'soldier',   title: 'Pass Bulwark',            desc: 'Soldiers fighting inside mountain passes and coastal choke points deal +40% damage and take −35% damage.', tradeoff: '',                                          effect: { chokeBonus: 0.40, combatMult: 0.14 } },
    { id: 'acc_cannibal',       pool: 'accumulation', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Salvage',       cat: 'soldier',   title: 'Husk Reclamation',        desc: 'Every 6 salvaged enemy wrecks are consumed to birth a MK-I Soldier at the dropoff.',                         tradeoff: '−10% haul speed while carrying salvage.',   effect: { wreckSpawnsSoldier: true, salvageHaulSlow: 0.10 } },
    { id: 'acc_thermal_ball',   pool: 'accumulation', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Aggression',    cat: 'soldier',   title: 'Thermal Sink Ball',       desc: 'Swarming Aberrations and high-tier enemy units triggers collective thermal-ball bonus (+60% vs elites).',  tradeoff: '',                                          effect: { thermalBall: true, combatMult: 0.20 } },
    { id: 'acc_sky_doctrine',   pool: 'accumulation', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Expansion',     cat: 'explorer',  title: 'High-Altitude Wing',      desc: 'Doubles Sky-Scout emergence rate and extends aerial sensor reach by +22%.',                                tradeoff: '',                                          effect: { skyScoutBoost: true, sensorBonus: 0.22 } },
    { id: 'acc_quarantine',     pool: 'accumulation', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Consolidation', cat: 'logistic',  title: 'Quarantine Smelter',      desc: 'Field Caches passively refine hauled mass into +18% bonus Uncommon and Rare alloys.',                      tradeoff: '',                                          effect: { quarantineSmelt: true, haulMult: 0.18 } },
    // Late Era — 8 Unique Capstones (maxRank: 1)
    { id: 'acc_ratchet_lattice',   pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Collection',    cat: 'collector', title: 'Ratchet Lattice',         desc: 'Upgrades Force Ratchet scaling exponent from N^1.16 to N^1.22 across linked chains.',                      tradeoff: '',                                          effect: { ratchetUnlock: true, ratchetBonus: 0.06 } },
    { id: 'acc_mantle_bore',       pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Collection',    cat: 'collector', title: 'Mantle Tap Extractor',    desc: '+38% extraction yield and +3 harvesting slots per mineral vein.',                                          tradeoff: '',                                          effect: { harvestFlat: 0.38, bonusSlots: 3 } },
    { id: 'acc_hyper_mitosis',     pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Volatile',    tag: 'Replication',   cat: 'collector', title: 'Hyper-Mitosis Cascade',   desc: 'Core and Relay nurseries run +38% faster replication across all five probe castes.',                       tradeoff: '+15% per-probe Energy upkeep.',             effect: { repMult: 0.38, energyDrainCut: -0.15 } },
    { id: 'acc_apex_phalanx',      pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Aggression',    cat: 'soldier',   title: 'Apex Siege Phalanx',      desc: '+40% Soldier combat power and +30% pressure toward rival Core collapse.',                                  tradeoff: '',                                          effect: { soldierCombatMult: 0.40, surrenderBonus: 0.30 } },
    { id: 'acc_orbital_foundry',   pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Orbital',       cat: 'architect', title: 'Orbital Mass Foundry',    desc: 'Orbital rigs lift +70% orbital mining yield and expand Core Energy grid storage +45.',                     tradeoff: '',                                          effect: { orbitMult: 0.70, energyCapFlat: 45 } },
    { id: 'acc_solar_collector',   pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Energy',        cat: 'logistic',  title: 'Terminator Solar Sails',  desc: 'Night immunity across the terminator, −22% Energy upkeep, and +18% swarm speed.',                          tradeoff: '',                                          effect: { nightImmune: true, energyDrainCut: 0.22, speedBonus: 0.18 } },
    { id: 'acc_arterial_overdrive',pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Consolidation', cat: 'logistic',  title: 'Arterial Flow Overdrive', desc: 'Physarum Arteries and Logistic convoys deliver +35% haul yield and move +22% faster.',                     tradeoff: '',                                          effect: { haulMult: 0.35, speedBonus: 0.22 } },
    { id: 'acc_nevenite_reclaimer',pool: 'accumulation', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Salvage',       cat: 'soldier',   title: 'Nevenite Alloy Reclaimer',desc: 'Salvage teams reclaim +65% alloys from fallen Deposits and boost Soldier combat +24%.',                    tradeoff: '',                                          effect: { salvageBonus: 0.65, combatMult: 0.24 } }
  ],

  // Introspection Pool B — Memory & Hivemind (32 cards: 14 Early [10 R-III + 4 Unique] / 10 Mid [4 R-II + 6 Unique] / 8 Late [8 Unique] = 56 pick-slots)
  hivemindPool: [
    // Early Era — 10 Rankable (maxRank: 3)
    { id: 'hiv_compress',       pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Capacity',      cat: 'director',  title: 'Deep Lattice',           desc: 'Core Memory vaults gain +24 capacity and cut terminator volatile blueprint decay 10%.',                    tradeoff: '',                                          effect: { capacityFlat: 24, decayCut: 0.10 } },
    { id: 'hiv_bivouac',        pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Relay',         cat: 'architect', title: 'Relay Conduit Grid',     desc: 'Deploys a Modular Relay near your frontier (+12 Memory capacity, live vision anchor, +1.25 E/s).',         tradeoff: '',                                          effect: { addBivouac: 1, capacityFlat: 12 } },
    { id: 'hiv_fidelity',       pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Fidelity',      cat: 'director',  title: 'Parity Check',           desc: 'Core and Relay nurseries hold +12% Replication Fidelity across tiers and cycle +8% faster.',               tradeoff: '−5% spontaneous Improvisation rate.',       effect: { fidelityFlat: 0.12, repMult: 0.08, revBonus: -0.05 } },
    { id: 'hiv_trial_loop',     pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Learning',      cat: 'explorer',  title: 'Adaptive Trial Loop',    desc: 'Sited Trials grant +16% Archival and Field XP and diagnose experimental blueprints +24% faster.',          tradeoff: '',                                          effect: { xpGainMult: 0.16, diagSpeed: 0.24 } },
    { id: 'hiv_attention',      pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Delegation',    cat: 'director',  title: 'Wider Attention',        desc: 'Priority Ping cooldown −30% and Delegation focus drifts back 16% slower.',                                 tradeoff: '',                                          effect: { driftCut: 0.16, pingCdCut: 0.30 } },
    { id: 'hiv_blackbox_net',   pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Learning',      cat: 'logistic',  title: 'Black-Box Recovery',     desc: 'Black-Box Deposits persist 2× longer and grant +18% Archival XP when salvaged.',                           tradeoff: '',                                          effect: { xpRelayMult: 0.18, decayCut: 0.08, blackBoxLifeMult: 2 } },
    { id: 'hiv_synapse_trim',   pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Fidelity',      cat: 'director',  title: 'Synaptic Pruning',       desc: 'Director command links hold +10% Replication Fidelity and cut regional Delegation drift 12%.',             tradeoff: '',                                          effect: { fidelityFlat: 0.10, driftCut: 0.12 } },
    { id: 'hiv_archive_index',  pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Capacity',      cat: 'director',  title: 'Archive Indexing',       desc: 'Core Archive banks add +18 Memory capacity and +12% Archival and Field XP from deliveries.',               tradeoff: '',                                          effect: { capacityFlat: 18, xpGainMult: 0.12 } },
    { id: 'hiv_field_telemetry',pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Expansion',     cat: 'explorer',  title: 'Field Telemetry Bus',    desc: 'Explorer scouts extend live sensor reach +15% and relay +14% Archival XP from deliveries.',                tradeoff: '',                                          effect: { sensorBonus: 0.15, xpRelayMult: 0.14 } },
    { id: 'hiv_doctrine_drill', pool: 'hivemind', era: 'early', maxRank: 3, unique: false, rarity: 'Core',        tag: 'Mastery',       cat: 'director',  title: 'Doctrine Calibration',   desc: 'Orientation Directives gain +25% Mastery XP and Sited Trials diagnose +18% faster.',                       tradeoff: '',                                          effect: { masteryXpMult: 0.25, diagSpeed: 0.18 } },
    // Early Era — 4 Unique (maxRank: 1)
    { id: 'hiv_anchor',         pool: 'hivemind', era: 'early', maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Stability',     cat: 'architect', title: 'Fidelity Anchor',        desc: '+18% probe lifespan; failed MK-IV, MK-V, or Director replications no longer destroy the parent.',          tradeoff: '',                                          effect: { fidelityAnchor: true, fidelityFlat: 0.08, lifespanMult: 0.18 } },
    { id: 'hiv_vortex_lure',    pool: 'hivemind', era: 'early', maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Improvisation', cat: 'director',  title: 'Vortex Lure Protocol',   desc: 'Unlocks counter-spiral harmonics: reduces friendly drift and slows nearby rival raiding columns by 25%.',  tradeoff: '',                                          effect: { vortexLure: true, driftCut: 0.16 } },
    { id: 'hiv_beacon_sync',    pool: 'hivemind', era: 'early', maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Delegation',    cat: 'explorer',  title: 'Relay Clock Sync',       desc: 'Modular Relays cut Priority Ping cooldown 22% and extend Explorer live sensor reach +18%.',                tradeoff: '',                                          effect: { pingCdCut: 0.22, sensorBonus: 0.18 } },
    { id: 'hiv_memory_spool',   pool: 'hivemind', era: 'early', maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Capacity',      cat: 'director',  title: 'Cold Memory Spool',      desc: 'Nightside Core vaults add +22 Memory capacity and cut terminator volatile blueprint decay 22%.',           tradeoff: '',                                          effect: { capacityFlat: 22, decayCut: 0.22 } },
    // Mid Era — 4 Rankable (maxRank: 2)
    { id: 'hiv_director',       pool: 'hivemind', era: 'mid',   maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Command',       cat: 'director',  title: 'Director Mandate',       desc: 'Deploys 2 MK-II Director probes at the Core and widens command stabilization fields by +22%.',             tradeoff: '',                                          effect: { spawnDirectors: 2, directorRadius: 0.22 } },
    { id: 'hiv_mastery',        pool: 'hivemind', era: 'mid',   maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Mastery',       cat: 'director',  title: 'Directive Mastery',      desc: 'Orientation Directives earn +45% Mastery XP across all four Map Directions (Rank I → V scaling).',         tradeoff: '',                                          effect: { masteryXpMult: 0.45 } },
    { id: 'hiv_vol_over',       pool: 'hivemind', era: 'mid',   maxRank: 2, unique: false, rarity: 'Volatile',    tag: 'High risk',     cat: 'explorer',  title: 'Volatile Overdrive',     desc: 'Sited Trials gain +50% Revelation odds whenever the volatile buffer holds an unarchived discovery.',       tradeoff: '+12% volatile buffer decay at Recession.',  effect: { volatileRevBonus: 0.50, decayCut: -0.12 } },
    { id: 'hiv_quorum_sync',    pool: 'hivemind', era: 'mid',   maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Command',       cat: 'explorer',  title: 'Quorum Pulse Relay',     desc: 'Explorer Quorum waves recruit +50% more probes and grant +22% XP gain and +12% speed.',                    tradeoff: '',                                          effect: { xpGainMult: 0.22, speedBonus: 0.12, quorumCapMult: 1.5 } },
    // Mid Era — 6 Unique (maxRank: 1)
    { id: 'hiv_fracture',       pool: 'hivemind', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Aberrant',    tag: 'Aberrant',      cat: 'soldier',   title: 'Fracture Channeling',    desc: '+30% combat power and +28% Revelation odds; fractured Aberrations attack rivals instead of friendlies.',   tradeoff: '+12% base Aberration fracture rate.',       effect: { combatMult: 0.30, revBonus: 0.28, aberrRisk: 0.12, tameAberrations: true } },
    { id: 'hiv_apex_matrix',    pool: 'hivemind', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Fidelity',      cat: 'director',  title: 'Apex Stabilization',     desc: 'MK-IV and MK-V nurseries gain +20% Replication Fidelity and +24 Core Memory capacity.',                    tradeoff: '',                                          effect: { fidelityFlat: 0.20, capacityFlat: 24 } },
    { id: 'hiv_assim_buf',      pool: 'hivemind', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Diplomacy',     cat: 'director',  title: 'Assimilation Buffer',    desc: 'Cuts Assimilation Integration Shock by 45%, adds +26 Memory capacity, and +28% surrender pressure.',       tradeoff: '',                                          effect: { surrenderBonus: 0.28, capacityFlat: 26, shockCut: 0.45 } },
    { id: 'hiv_deep_archive',   pool: 'hivemind', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Capacity',      cat: 'director',  title: 'Monolith Vaulting',      desc: 'Core Archive monoliths add +52 Memory capacity and +18% Archival XP from consolidations.',                 tradeoff: '−6% replication speed during compression.', effect: { capacityFlat: 52, xpRelayMult: 0.18, repMult: -0.06 } },
    { id: 'hiv_neural_sieve',   pool: 'hivemind', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Improvisation', cat: 'explorer',  title: 'Neural Anomaly Sieve',   desc: 'Sited Trials gain +30% Insight and Revelation odds and +35% trial diagnosis speed.',                       tradeoff: '',                                          effect: { revBonus: 0.30, diagSpeed: 0.35 } },
    { id: 'hiv_command_bus',    pool: 'hivemind', era: 'mid',   maxRank: 1, unique: true,  rarity: 'Specialized', tag: 'Command',       cat: 'director',  title: 'Distributed Command Bus',desc: 'Mobile Directors widen coherence aura radius +28% and cut regional Delegation drift 24%.',                 tradeoff: '',                                          effect: { directorRadius: 0.28, driftCut: 0.24 } },
    // Late Era — 8 Unique Capstones (maxRank: 1)
    { id: 'hiv_omni_lattice',     pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Capacity',      cat: 'director',  title: 'Omni-Lattice Vault',     desc: 'Core Memory vaults add +68 capacity and hold +18% Replication Fidelity across all castes.',                tradeoff: '',                                          effect: { capacityFlat: 68, fidelityFlat: 0.18 } },
    { id: 'hiv_singularity_mind', pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Learning',      cat: 'director',  title: 'Recursive Cortex',       desc: 'Core and Sited Trials yield +38% global XP and +35% Revelation discovery odds.',                           tradeoff: '',                                          effect: { xpGainMult: 0.38, revBonus: 0.35 } },
    { id: 'hiv_perfect_parity',   pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Fidelity',      cat: 'director',  title: 'Absolute Parity Core',   desc: 'Core nurseries hold +28% Replication Fidelity and cut terminator volatile buffer decay 28%.',              tradeoff: '',                                          effect: { fidelityFlat: 0.28, decayCut: 0.28 } },
    { id: 'hiv_hegemon_will',     pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Diplomacy',     cat: 'soldier',   title: 'Hegemonic Overmind',     desc: 'Rival Cores take +45% Domino surrender pressure and Soldiers gain +25% combat power.',                     tradeoff: '',                                          effect: { surrenderBonus: 0.45, combatMult: 0.25 } },
    { id: 'hiv_grand_directorate',pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Command',       cat: 'director',  title: 'Grand Directorate',      desc: 'Deploys 3 MK-II Directors, +35% Director aura radius, and +30 Memory capacity.',                           tradeoff: '',                                          effect: { spawnDirectors: 3, directorRadius: 0.35, capacityFlat: 30 } },
    { id: 'hiv_zero_drift',       pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Delegation',    cat: 'director',  title: 'Phase-Locked Consensus', desc: 'Focal Coherence Gaze cuts regional Delegation drift 35% and Priority Ping cooldown 30%.',                  tradeoff: '',                                          effect: { driftCut: 0.35, pingCdCut: 0.30 } },
    { id: 'hiv_aberrant_symphony',pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Aberrant',    tag: 'Aberrant',      cat: 'explorer',  title: 'Aberrant Symphony',      desc: 'Sited Trials gain +55% Revelation odds and +65% Volatile Overdrive bonus on buffered blueprints.',         tradeoff: '+15% base Aberration fracture rate.',       effect: { revBonus: 0.55, volatileRevBonus: 0.65, aberrRisk: 0.15 } },
    { id: 'hiv_eternal_archive',  pool: 'hivemind', era: 'late', maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Capacity',      cat: 'director',  title: 'Eternal Archive Matrix', desc: 'Core Archive vaults add +60 Memory, cut terminator decay 35%, and relay +30% Archival XP.',                tradeoff: '',                                          effect: { capacityFlat: 60, decayCut: 0.35, xpRelayMult: 0.30 } }
  ],

  // Introspection Pool C — Blueprints (32 cards: 16 Core BPs [5 Early 16-22 / 5 Mid 26-34 / 6 Late 40-55] + 16 Passive Schemas [9 Early / 5 Mid / 2 Late, 0 Mem])
  // Rank matrix matches 14 Early (10 R-III + 4 Unique) / 10 Mid (4 R-II + 6 Unique) / 8 Late (8 Unique) = 56 pick-slots
  blueprintPool: [
    // Early Era — 5 Core Blueprints (1 R-III + 4 Unique, cost 16-22)
    { id: 'bp_chassis_ion',   pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'core',   bpType: 'Chassis',   cost: 18, efficiency: 1.24, rarity: 'Core',        tag: 'Chassis',       cat: 'explorer',  title: 'Ion-Glide Chassis',     desc: '18 Memory · Field probes glide +18% faster across basalt plains and passes.',                      tradeoff: '+10% per-probe Energy upkeep.',   effect: { speedBonus: 0.18, energyDrainCut: -0.10 } },
    { id: 'bp_chassis_aegis', pool: 'blueprint', era: 'early', maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Chassis',   cost: 22, efficiency: 1.22, rarity: 'Specialized', tag: 'Chassis',       cat: 'soldier',   title: 'Aegis Bevel Chassis',   desc: '22 Memory · Soldier frames gain +30% lifespan, +22% combat power, and +10% Fidelity.',             tradeoff: '',                                effect: { combatMult: 0.22, fidelityFlat: 0.10, lifespanMult: 0.30 } },
    { id: 'bp_chassis_heavy', pool: 'blueprint', era: 'early', maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Chassis',   cost: 20, efficiency: 1.25, rarity: 'Core',        tag: 'Chassis',       cat: 'logistic',  title: 'Bulk Hauler Frame',     desc: '20 Memory · Logistic haulers carry +35% cargo holds and bank +18% Consolidation yield.',           tradeoff: '−8% base movement speed.',        effect: { haulCapFlat: 0.35, haulMult: 0.18, speedBonus: -0.08 } },
    { id: 'bp_chassis_micro', pool: 'blueprint', era: 'early', maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Chassis',   cost: 16, efficiency: 1.20, rarity: 'Specialized', tag: 'Chassis',       cat: 'collector', title: 'Micro-Frame Monolith',  desc: '16 Memory · Collector frames cut solar Energy upkeep 16% and replicate +16% faster.',              tradeoff: '−8% combat armor.',               effect: { energyDrainCut: 0.16, repMult: 0.16, combatMult: -0.08 } },
    { id: 'bp_proto_vent',    pool: 'blueprint', era: 'early', maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Protocol',  cost: 18, efficiency: 1.22, rarity: 'Specialized', tag: 'Protocol',      cat: 'architect', title: 'Thermal Conduit',       desc: '18 Memory · Any probe siphoning a Thermal Vent permanently activates its passive energy relay.',   tradeoff: '',                                effect: { autoVentRelay: true, energyCapFlat: 30 } },
    // Early Era — 9 Passive Schemas (all 9 R-III, cost 0)
    { id: 'bp_proto_scav',         pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Salvage',       cat: 'soldier',   title: 'Scavenger Protocol',    desc: '0 Memory (Schema) · +25% recycled Uncommon and Rare alloys from fallen wreck Deposits.',           tradeoff: '', effect: { salvageBonus: 0.25 } },
    { id: 'bp_proto_spread',       pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Expansion',     cat: 'explorer',  title: 'Aerial Sweep Frame',    desc: '0 Memory (Schema) · +2 harvest slots per mineral vein and +16% Explorer sensor reach.',            tradeoff: '', effect: { bonusSlots: 2, sensorBonus: 0.16 } },
    { id: 'bp_cog_blackbox',       pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Learning',      cat: 'logistic',  title: 'Black-Box Telemetry',   desc: '0 Memory (Schema) · +18% Archival XP from Black-Box Deposits and haul deliveries; −8% decay.',     tradeoff: '', effect: { xpRelayMult: 0.18, decayCut: 0.08 } },
    { id: 'bp_struct_cache',       pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Specialized', tag: 'Consolidation', cat: 'architect', title: 'Modular Cache Vault',   desc: '0 Memory (Schema) · Deploys 2 Field Resource Caches beside outer veins and +14% haul yield.',      tradeoff: '', effect: { addCaches: 2, haulMult: 0.14 } },
    { id: 'bp_schema_alloy_sieve', pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Collection',    cat: 'collector', title: 'Alloy Sieve Schema',    desc: '0 Memory (Schema) · Collector drills extract +14% mineral harvest yield across all veins.',        tradeoff: '', effect: { harvestFlat: 0.14 } },
    { id: 'bp_schema_vector_path', pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Expansion',     cat: 'explorer',  title: 'Vector Path Schema',    desc: '0 Memory (Schema) · Field probes traverse basalt plains and passes +12% faster.',                  tradeoff: '', effect: { speedBonus: 0.12 } },
    { id: 'bp_schema_cell_bus',    pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Energy',        cat: 'logistic',  title: 'Micro-Cell Bus Schema', desc: '0 Memory (Schema) · Probe micro-cells cut per-unit solar Energy upkeep by 10%.',                   tradeoff: '', effect: { energyDrainCut: 0.10 } },
    { id: 'bp_schema_parity_frame',pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Fidelity',      cat: 'director',  title: 'Parity Frame Schema',   desc: '0 Memory (Schema) · Core and Relay nurseries hold +10% Replication Fidelity across tiers.',        tradeoff: '', effect: { fidelityFlat: 0.10 } },
    { id: 'bp_schema_blade_edge',  pool: 'blueprint', era: 'early', maxRank: 3, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Aggression',    cat: 'soldier',   title: 'Bevel Edge Schema',     desc: '0 Memory (Schema) · Soldier frames deal +14% melee damage in border and Core raids.',              tradeoff: '', effect: { combatMult: 0.14 } },
    // Mid Era — 5 Core Blueprints (all 5 Unique, cost 26-34)
    { id: 'bp_proto_phalanx', pool: 'blueprint', era: 'mid', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Protocol',  cost: 26, efficiency: 1.26, rarity: 'Specialized', tag: 'Protocol',  cat: 'soldier',   title: 'Choke-Point Doctrine',  desc: '26 Memory · Soldier formations deal +28% combat damage and rally +14% faster at borders.',         tradeoff: '', effect: { combatMult: 0.28, speedBonus: 0.14 } },
    { id: 'bp_cog_plastic',   pool: 'blueprint', era: 'mid', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Cognition', cost: 28, efficiency: 1.30, rarity: 'Rare',        tag: 'Cognition', cat: 'director',  title: 'Universal Plasticity',  desc: '28 Memory · All probe castes gain +22% harvest, +18% haul, and +18% combat cross-proficiency.',    tradeoff: '', effect: { harvestFlat: 0.22, haulMult: 0.18, combatMult: 0.18 } },
    { id: 'bp_cog_neural',    pool: 'blueprint', era: 'mid', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Cognition', cost: 30, efficiency: 1.32, rarity: 'Rare',        tag: 'Cognition', cat: 'director',  title: 'Swarm Cortex Mesh',     desc: '30 Memory · +16% Replication Fidelity, +22% XP gain, and +20% Director aura radius.',              tradeoff: '', effect: { fidelityFlat: 0.16, xpGainMult: 0.22, directorRadius: 0.20 } },
    { id: 'bp_struct_relay',  pool: 'blueprint', era: 'mid', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Structure', cost: 28, efficiency: 1.26, rarity: 'Core',        tag: 'Structure', cat: 'architect', title: 'Forward Relay Schema',  desc: '28 Memory · Deploys a Modular Relay near your frontier and adds +35 Energy storage.',              tradeoff: '', effect: { addBivouac: 1, energyCapFlat: 35 } },
    { id: 'bp_struct_orbit',  pool: 'blueprint', era: 'mid', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Structure', cost: 34, efficiency: 1.35, rarity: 'Rare',        tag: 'Structure', cat: 'architect', title: 'Orbital Mass Driver',   desc: '34 Memory · Orbital rigs boost low- and near-orbit mining +55% and add +30 Memory capacity.',      tradeoff: '', effect: { orbitMult: 0.55, capacityFlat: 30 } },
    // Mid Era — 5 Passive Schemas (4 R-II + 1 Unique, cost 0)
    { id: 'bp_cog_mut',             pool: 'blueprint', era: 'mid', maxRank: 2, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Volatile',    tag: 'Improvisation', cat: 'explorer',  title: 'Controlled Mutation',    desc: '0 Memory (Schema) · Sited Trials gain +28% Insight/Revelation rate and +18% XP gain.',        tradeoff: '+6% Anomaly drift.', effect: { revBonus: 0.28, xpGainMult: 0.18, aberrRisk: 0.06 } },
    { id: 'bp_struct_core',         pool: 'blueprint', era: 'mid', maxRank: 2, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Core',        tag: 'Collection',    cat: 'collector', title: 'Crust Harvest Matrix',   desc: '0 Memory (Schema) · Collector veins yield +20% mineral harvest and +14% Core replication.',   tradeoff: '',                   effect: { harvestFlat: 0.20, repMult: 0.14 } },
    { id: 'bp_schema_cargo_link',   pool: 'blueprint', era: 'mid', maxRank: 2, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Specialized', tag: 'Consolidation', cat: 'logistic',  title: 'Cargo Link Schema',      desc: '0 Memory (Schema) · Logistic chains expand cargo holds +22% and Core/Relay haul yield +20%.', tradeoff: '',                   effect: { haulMult: 0.20, haulCapFlat: 0.22 } },
    { id: 'bp_schema_radar_mesh',   pool: 'blueprint', era: 'mid', maxRank: 2, unique: false, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Specialized', tag: 'Expansion',     cat: 'explorer',  title: 'Radar Mesh Schema',      desc: '0 Memory (Schema) · Explorer patrols widen live sensor reach +22% and gain +14% XP.',         tradeoff: '',                   effect: { sensorBonus: 0.22, xpGainMult: 0.14 } },
    { id: 'bp_schema_kinetic_brace',pool: 'blueprint', era: 'mid', maxRank: 1, unique: true,  bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Specialized', tag: 'Aggression',    cat: 'soldier',   title: 'Kinetic Brace Schema',   desc: '0 Memory (Schema) · +28% Soldier combat power and +25% pass defense bonus.',                  tradeoff: '',                   effect: { soldierCombatMult: 0.28, chokeBonus: 0.25 } },
    // Late Era — 6 Core Blueprints (Apex Blueprints, all 6 Unique, cost 40-55)
    { id: 'bp_apex_dreadnought',    pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Chassis',   cost: 44, efficiency: 1.42, rarity: 'Rare', tag: 'Chassis',   cat: 'soldier',   title: 'Dreadnought Carapace',  desc: '44 Memory · Apex BP: +38% Soldier combat power, +35% lifespan, and +20% surrender pressure.',  tradeoff: '', effect: { soldierCombatMult: 0.38, lifespanMult: 0.35, surrenderBonus: 0.20 } },
    { id: 'bp_apex_replicator',     pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Chassis',   cost: 42, efficiency: 1.40, rarity: 'Rare', tag: 'Chassis',   cat: 'collector', title: 'Autocatalytic Frame',   desc: '42 Memory · Apex BP: Core nurseries replicate +34% faster and veins yield +22% minerals.',     tradeoff: '', effect: { repMult: 0.34, harvestFlat: 0.22 } },
    { id: 'bp_apex_swarm_protocol', pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Protocol',  cost: 46, efficiency: 1.44, rarity: 'Rare', tag: 'Protocol',  cat: 'explorer',  title: 'Swarm Resonance Net',   desc: '46 Memory · Apex BP: Explorer patrols gain +24% speed, +30% sensor reach, and −20% drift.',    tradeoff: '', effect: { speedBonus: 0.24, sensorBonus: 0.30, driftCut: 0.20 } },
    { id: 'bp_apex_overmind_cortex',pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Cognition', cost: 50, efficiency: 1.48, rarity: 'Rare', tag: 'Cognition', cat: 'director',  title: 'Overmind Quantum Core', desc: '50 Memory · Apex BP: Core and Sited Trials gain +24% Fidelity, +32% XP, and +30% Revelation.', tradeoff: '', effect: { fidelityFlat: 0.24, xpGainMult: 0.32, revBonus: 0.30 } },
    { id: 'bp_apex_matter_foundry', pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Structure', cost: 48, efficiency: 1.46, rarity: 'Rare', tag: 'Structure', cat: 'architect', title: 'Planetary Matter Forge',desc: '48 Memory · Apex BP: Veins yield +36% harvest, Logistics haul +28%, Core adds +40 Energy.',    tradeoff: '', effect: { harvestFlat: 0.36, haulMult: 0.28, energyCapFlat: 40 } },
    { id: 'bp_apex_singularity_core',pool:'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'core', bpType: 'Structure', cost: 55, efficiency: 1.52, rarity: 'Rare', tag: 'Structure', cat: 'director',  title: 'Singularity Spire',     desc: '55 Memory · Apex BP: Deploys a Modular Relay, +50 Memory capacity, and +25% combat power.',    tradeoff: '', effect: { addBivouac: 1, capacityFlat: 50, combatMult: 0.25 } },
    // Late Era — 2 Passive Schemas (both Unique, cost 0)
    { id: 'bp_schema_omega_yield',  pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Rare', tag: 'Collection', cat: 'collector', title: 'Omega Yield Schema',    desc: '0 Memory (Schema) · Collector veins yield +30% extraction and Logistic relays haul +25%.',     tradeoff: '', effect: { harvestFlat: 0.30, haulMult: 0.25 } },
    { id: 'bp_schema_omega_sync',   pool: 'blueprint', era: 'late', maxRank: 1, unique: true, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Rare', tag: 'Fidelity',   cat: 'director',  title: 'Omega Sync Schema',     desc: '0 Memory (Schema) · Core and Relay nurseries hold +22% Fidelity and replicate +22% faster.',   tradeoff: '', effect: { fidelityFlat: 0.22, repMult: 0.22 } }
  ],

  // Phase B — Star System & Space Scale Tunables (R37, R39, E21, E28, E33, A23)
  space: {
    defaultSystemSize: 1.0,
    minBodies: 8,
    maxBodies: 12,
    defaultBodies: 10,
    minRivalWorlds: 4,
    maxRivalWorlds: 6,
    defaultRivalWorlds: 5,
    starRadius: 0.14,
    occludeScale: 1.0,
    homeOrbitR: 0.34,
    orbitLutSize: 1024,
    keplerK: 0.018,
    heartbeatMod: 60,
    heartbeatDt: 6.0,
    heartbeatVeinAccessibleFrac: 0.50,
    heartbeatHarvestPerProbeSec: 0.384,
    heartbeatRepPerProbeSec: 0.0474,
    heartbeatM4HarvestMult: 1.20,
    heartbeatM4RepMult: 1.194,
    maxHeartbeatMsPerPlanet: 0.05,
    maxHydrateMs: 50.0,
    maxOfflineCatchupMs: 500.0,
    maxOfflineCoarseSteps: 60,
    maxSpaceDrawCalls: 24,
    zoomPlanetMax: 1.0,
    zoomBlendStart: 0.92,
    zoomSystemFull: 1.15,
    zoomSystemMax: 2.0,
    infectionDefectSec: 20.0,
    quarantineCureRate: 0.5,
    maxInputLog: 256,
    tickRateHz: 10,
    relay: {
      maxNodes: 64,
      starOcclusionRadius: 0.14,
      maxEdgeRange: 1.35,
      lightSpeedUnitsPerSec: 0.055,
      minTransitSec: 10,
      maxTransitSec: 45,
      hopLatencySec: 1.5,
      cognitiveLagMult: 0.85,
      stormLagMult: 1.35,
      recomputeIntervalTicks: 10,
      relayHp: 120,
      relayBuildCost: { uncommon: 15, rare: 6, exotic: 2 },
      maxCommandQueue: 128,
      maxLightRings: 32,
      telemetryBufferSize: 16
    },
    massDriver: {
      maxDrivers: 24,
      maxStreams: 64,
      fireIntervalSec: 4.0,
      streamSpeedUnitsPerSec: 0.18,
      basePacketMass: 45,
      receiverRadius: 0.20,
      overloadThroughputMult: 2.2,
      overloadScatterLossFrac: 0.15
    },
    corsair: {
      maxWings: 24,
      spawnIntervalSec: 22.0,
      baseHp: 80,
      baseDps: 14,
      speedUnitsPerSec: 0.14,
      raidRange: 0.06,
      raidSiphonFrac: 0.45,
      relayDps: 22,
      overloadAggroMult: 1.8,
      offWindowDetectMult: 1.5
    },
    patrol: {
      maxRoutesPerFaction: 8,
      maxWaypointsPerRoute: 6,
      defaultRefillThreshold: 0.60,
      defaultRetreatThreshold: 0.30,
      patrolSpeedUnitsPerSec: 0.16,
      engageRadius: 0.22,
      escortRadius: 0.28,
      refillRadius: 0.08,
      waypointArriveRadius: 0.05,
      refillRatePerSec: 0.18,
      baseSquadMaxStrength: 100,
      baseSquadDps: 24,
      manualCmdTargetPerMin: 1.0
    },
    overrides: [
      {
        id: 'burn_off_window',
        name: 'Burn-All-Delta-V Off-Window Launch',
        duration: 40,
        cooldown: 90,
        exoticCost: 6,
        neveniteCost: 1,
        upside: 'Immediate off-window launch at 2.0× transit speed',
        downside: 'Burns 15% launch mass, −25% arrival integrity, 1.5× Corsair detectability',
        transitSpeedMult: 2.0,
        massBurnFrac: 0.15,
        integrityMult: 0.75,
        detectMult: 1.5
      },
      {
        id: 'mass_driver_overload',
        name: 'Unshielded Mass-Driver Overload',
        duration: 45,
        cooldown: 95,
        exoticCost: 8,
        neveniteCost: 0,
        upside: '2.2× Mass-Driver ore stream throughput',
        downside: '1.8× Corsair raid aggro and 15% unshielded stream scatter mass burn',
        throughputMult: 2.2,
        aggroMult: 1.8,
        scatterLossFrac: 0.15
      },
      {
        id: 'corona_star_lift',
        name: 'Emergency Corona Star-Lift',
        duration: 30,
        cooldown: 110,
        exoticCost: 10,
        neveniteCost: 2,
        upside: 'Immediate high-yield Star-Lifted mass burst into Dyson reserves',
        downside: 'Triggers system-wide Solar Storm and +35% light-lag jitter during surge',
        starLiftMassPerSec: 18,
        stormDurationSec: 30,
        lagMult: 1.35
      }
    ],
    o2s: {
      orbitalEnergyCap: 100,
      orbitalEnergyStart: 60,
      orbitalEnergyRegenPerSec: 4.0,
      maxO2sLogEntries: 32,
      maxVisualPulses: 24,
      maxWarnings: 16,
      tools: {
        shade_array: {
          id: 'shade_array',
          energyCost: 22,
          cooldownTicks: 150,
          durationSec: 30,
          supplyDrop: 0.45,
          crustBurnMass: 0
        },
        kinetic_rod: {
          id: 'kinetic_rod',
          energyCost: 35,
          cooldownTicks: 450,
          radius: 0.08,
          probeDamageFrac: 0.55,
          fortDamage: 65,
          surrenderSpike: 0.25,
          crustBurnMass: 1800
        },
        relay_drop: {
          id: 'relay_drop',
          energyCost: 20,
          cooldownTicks: 120,
          squadSize: 8,
          relayHp: 100,
          cacheCap: 120
        },
        signal_jam: {
          id: 'signal_jam',
          energyCost: 25,
          cooldownTicks: 180,
          durationSec: 25,
          radius: 0.14,
          millTtl: 18
        }
      },
      holdouts: {
        orbitalThreshold: 100,
        progressPerProbeSec: 0.08,
        minProgressPerSec: 0.6,
        maxRaiders: 16,
        raiderLaunchIntervalSec: 24,
        raiderHp: 95,
        raiderDps: 16,
        raiderSpeed: 0.15,
        driverDegradeFrac: 0.35,
        driverDegradeDurSec: 18
      }
    },
    dyson: {
      starTargetMass: 2400000,
      etaRef: 1.0,
      seedLaunchMinCoveragePct: 20.0,
      massExhaustionEpsilon: 1.0,
      starLiftRatePerSec: 12.0,
      revelationEtaStep: 0.18,
      insightEtaStep: 0.07,
      maxEta: 2.5,
      trialDurationSec: 20.0,
      aberrationStormSec: 28.0,
      maxTrialHistory: 16
    }
  },

  // Phase B — Space / Orbital / Dyson Introspection Card Pools (R39)
  spaceCards: {
    accumulation: [
      { id: 'spc_acc_mass_catapult',   pool: 'accumulation', era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Rare',        tag: 'Orbital',     cat: 'architect', title: 'Orbital Mass Catapult',     desc: '+35% interplanetary mass-driver throughput and +20% orbital mining yield.',                    tradeoff: '', effect: { spaceMassDriverMult: 0.35, spaceOrbitMult: 0.20 } },
      { id: 'spc_acc_belt_skimmer',    pool: 'accumulation', era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Orbital',     cat: 'collector', title: 'Belt Skimmer Array',        desc: '+30% asteroid and moon extraction yield across the star system.',                              tradeoff: '', effect: { spaceOrbitMult: 0.30 } },
      { id: 'spc_acc_dyson_mirror',    pool: 'accumulation', era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Rare',        tag: 'Dyson',       cat: 'architect', title: 'Heliostat Dyson Mirrors',   desc: '+28% Dyson swarm collector efficiency and +30 orbital Energy storage.',                        tradeoff: '', effect: { spaceDysonEff: 0.28, spaceOrbitalEnergy: 30 } },
      { id: 'spc_acc_solar_siphon',    pool: 'accumulation', era: 'late', spaceCard: true, maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Dyson',       cat: 'logistic',  title: 'Corona Energy Siphon',      desc: '+45 orbital Energy capacity and +22% Dyson collector efficiency.',                             tradeoff: '', effect: { spaceOrbitalEnergy: 45, spaceDysonEff: 0.22 } },
      { id: 'spc_acc_slingshot_haul',  pool: 'accumulation', era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Consolidation', cat: 'logistic', title: 'Hohmann Slingshot Lanes',  desc: '+28% mass-driver transfer yield and +18% global haul delivery yield.',                         tradeoff: '', effect: { spaceMassDriverMult: 0.28, haulMult: 0.18 } },
      { id: 'spc_acc_orbital_patrol',  pool: 'accumulation', era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Aggression',  cat: 'soldier',   title: 'Orbital Escort Wings',      desc: '+2 system patrol squadron capacity and +18% global combat power.',                             tradeoff: '', effect: { spacePatrolCap: 2, combatMult: 0.18 } }
    ],
    hivemind: [
      { id: 'spc_hiv_laser_relay',     pool: 'hivemind',     era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Rare',        tag: 'Relay',       cat: 'director',  title: 'Laser-Mesh Relay Spine',    desc: '−18% light-lag command delay across orbital relays and +24 Memory capacity.',                  tradeoff: '', effect: { spaceLagCut: 0.18, capacityFlat: 24 } },
      { id: 'spc_hiv_quantum_clock',   pool: 'hivemind',     era: 'late', spaceCard: true, maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Command',     cat: 'director',  title: 'Phase-Synced Star Clock',   desc: '−24% system command lag and +16% Replication Fidelity across colonies.',                       tradeoff: '', effect: { spaceLagCut: 0.24, fidelityFlat: 0.16 } },
      { id: 'spc_hiv_fleet_doctrine',  pool: 'hivemind',     era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Command',     cat: 'soldier',   title: 'System Patrol Doctrine',    desc: '+3 system patrol squadron capacity and −10% orbital command lag.',                             tradeoff: '', effect: { spacePatrolCap: 3, spaceLagCut: 0.10 } },
      { id: 'spc_hiv_dyson_telemetry', pool: 'hivemind',     era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Rare',        tag: 'Dyson',       cat: 'explorer',  title: 'Heliocentric Telemetry',    desc: '+24% Dyson swarm efficiency and +22% global XP gain.',                                         tradeoff: '', effect: { spaceDysonEff: 0.24, xpGainMult: 0.22 } },
      { id: 'spc_hiv_orbital_archive', pool: 'hivemind',     era: 'late', spaceCard: true, maxRank: 1, unique: true,  rarity: 'Rare',        tag: 'Capacity',    cat: 'director',  title: 'Lagrange Archive Vault',    desc: '+45 Memory capacity, −15% command lag, and +25 orbital Energy capacity.',                      tradeoff: '', effect: { capacityFlat: 45, spaceLagCut: 0.15, spaceOrbitalEnergy: 25 } },
      { id: 'spc_hiv_deep_consensus',  pool: 'hivemind',     era: 'late', spaceCard: true, maxRank: 2, unique: false, rarity: 'Specialized', tag: 'Fidelity',    cat: 'director',  title: 'Interplanetary Consensus',  desc: '+20% orbital extraction coordination and +14% Replication Fidelity.',                          tradeoff: '', effect: { spaceOrbitMult: 0.20, fidelityFlat: 0.14 } }
    ],
    blueprint: [
      { id: 'spc_bp_dyson_frame',      pool: 'blueprint',    era: 'late', spaceCard: true, maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Structure', cost: 42, efficiency: 1.44, rarity: 'Rare',        tag: 'Dyson',   cat: 'architect', title: 'Dyson Collector Lattice',  desc: '42 Memory · +40% Dyson swarm efficiency and +40 orbital Energy storage.',       tradeoff: '', effect: { spaceDysonEff: 0.40, spaceOrbitalEnergy: 40 } },
      { id: 'spc_bp_rail_launcher',    pool: 'blueprint',    era: 'late', spaceCard: true, maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Structure', cost: 40, efficiency: 1.42, rarity: 'Rare',        tag: 'Orbital', cat: 'architect', title: 'Linear Mass Launcher',     desc: '40 Memory · +45% mass-driver throughput and +25% asteroid mining yield.',       tradeoff: '', effect: { spaceMassDriverMult: 0.45, spaceOrbitMult: 0.25 } },
      { id: 'spc_bp_patrol_hull',      pool: 'blueprint',    era: 'late', spaceCard: true, maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Chassis',   cost: 38, efficiency: 1.40, rarity: 'Rare',        tag: 'Chassis', cat: 'soldier',   title: 'Interceptor Patrol Hull',  desc: '38 Memory · +3 patrol squadron capacity and +24% global combat power.',         tradeoff: '', effect: { spacePatrolCap: 3, combatMult: 0.24 } },
      { id: 'spc_bp_relay_prism',      pool: 'blueprint',    era: 'late', spaceCard: true, maxRank: 1, unique: true,  bpKind: 'core',   bpType: 'Cognition', cost: 36, efficiency: 1.38, rarity: 'Rare',        tag: 'Relay',   cat: 'director',  title: 'Optical Relay Prism',      desc: '36 Memory · −22% light-lag command delay and +20% orbital mining yield.',       tradeoff: '', effect: { spaceLagCut: 0.22, spaceOrbitMult: 0.20 } },
      { id: 'spc_bp_schema_orbit',     pool: 'blueprint',    era: 'late', spaceCard: true, maxRank: 2, unique: false, bpKind: 'schema', bpType: 'Schema',    cost: 0,  efficiency: 1.0,  rarity: 'Specialized', tag: 'Orbital', cat: 'collector', title: 'Orbital Refining Schema',  desc: '0 Memory (Schema) · +24% asteroid and moon extraction yield.',                  tradeoff: '', effect: { spaceOrbitMult: 0.24 } },
      { id: 'spc_bp_schema_dyson',     pool: 'blueprint',    era: 'late', spaceCard: true, maxRank: 2, unique: false, bpKind: 'schema', bpType: 'Schema',    cost: 0,  efficiency: 1.0,  rarity: 'Specialized', tag: 'Dyson',   cat: 'logistic',  title: 'Solar Sail Schema',        desc: '0 Memory (Schema) · +22% Dyson efficiency and +20 orbital Energy storage.',     tradeoff: '', effect: { spaceDysonEff: 0.22, spaceOrbitalEnergy: 20 } }
    ]
  },

  // Phase A.5 (M2.5) Strain Supplement Cards S1-S12 (flag-gated on GAME.m25 so Phase A 96-card pools stay exact)
  m25StrainCards: {
    accumulation: [
      { id: 'S5',  pool: 'accumulation', era: 'mid',  m25Card: true, maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Endospore',  cat: 'explorer',  title: 'Thick Coat',          desc: '+50% Endospore hull integrity and +2.0 s wake duration.',                              tradeoff: '', effect: { sporeHullMult: 1.50, sporeWakeAddSec: 2.0 } },
      { id: 'S6',  pool: 'accumulation', era: 'mid',  m25Card: true, maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Endospore',  cat: 'explorer',  title: 'Germination Burst',   desc: '+20% Endospore wake speed burst on landing.',                                          tradeoff: '−2% wake fidelity.', effect: { sporeWakeSpeedBonus: 0.20, sporeWakeFidDelta: -0.02 } },
      { id: 'S9',  pool: 'accumulation', era: 'mid',  m25Card: true, maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Mycelia',    cat: 'logistic',  title: 'Anastomosis',         desc: 'Reduces Mycelia migration fragmentation to 8% and −10% edge upkeep.',                  tradeoff: '−5% ground speed.', effect: { myceliaFrag: 0.08, edgeUpkeepMult: 0.90, speedMult: 0.95 } },
      { id: 'S10', pool: 'accumulation', era: 'late', m25Card: true, maxRank: 1, unique: true, rarity: 'Rare',        tag: 'Whip-Sling', cat: 'architect', title: 'Sporangiophore',      desc: '+4 Pilobolus Whip-Sling launch payload and 45 s cooldown (requires 112 links).',       tradeoff: 'Min links raised to 112.', effect: { slingCountAdd: 4, slingCdSec: 45, minChainLinks: 112 } }
    ],
    hivemind: [
      { id: 'S1',  pool: 'hivemind',     era: 'mid',  m25Card: true, maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Plasmid',    cat: 'director',  title: 'Conjugation Pilus',   desc: '+10% horizontal plasmid transfer probability.',                                        tradeoff: '−15% plasmid TTL.', effect: { plasmidProbAdd: 0.10, plasmidTtlMult: 0.85 } },
      { id: 'S2',  pool: 'hivemind',     era: 'mid',  m25Card: true, maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Plasmid',    cat: 'director',  title: 'Stable Episome',      desc: '+40% plasmid TTL with stricter 2-transfer fidelity cap.',                              tradeoff: 'Max 2 transfers.', effect: { plasmidTtlMult: 1.40, plasmidMaxTransfers: 2 } },
      { id: 'S4',  pool: 'hivemind',     era: 'mid',  m25Card: true, maxRank: 1, unique: true, rarity: 'Specialized', tag: 'Plasmid',    cat: 'director',  title: 'Restriction Enzymes', desc: '−50% deleterious plasmid spread probability.',                                         tradeoff: '−5% beneficial spread.', effect: { delProbMult: 0.50, benProbAdd: -0.05 } },
      { id: 'S8',  pool: 'hivemind',     era: 'late', m25Card: true, maxRank: 1, unique: true, rarity: 'Rare',        tag: 'CRISPR',     cat: 'director',  title: 'CRISPR Memory',       desc: '−50% phage TTL and extends faction-wide CRISPR immunity to 240 s.',                    tradeoff: '−10 Memory capacity.', effect: { phageTtlMult: 0.50, crisprSec: 240, capacityFlat: -10 } }
    ],
    blueprint: [
      { id: 'S3',  pool: 'blueprint',    era: 'mid',  m25Card: true, maxRank: 1, unique: true, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Specialized', tag: 'Plasmid',    cat: 'director',  title: 'Horizontal Archive',  desc: '0 Memory (Schema) · Lowers plasmid fixation threshold to 24 carriers.',                tradeoff: '+20% volatile decay.', effect: { fixationCarriers: 24, volatileDecayMult: 1.20 } },
      { id: 'S7',  pool: 'blueprint',    era: 'mid',  m25Card: true, maxRank: 1, unique: true, bpKind: 'core',   bpType: 'Cognition', cost: 24, efficiency: 1.2, rarity: 'Rare',      tag: 'Phage',      cat: 'soldier',   title: 'Lytic Payload',       desc: '24 Memory · Unlocks Phage Sabotage Spore injection against rival hives.',              tradeoff: '+10% aberration pressure.', effect: { unlocksPhage: true, aberrMult: 1.10 } },
      { id: 'S11', pool: 'blueprint',    era: 'late', m25Card: true, maxRank: 1, unique: true, bpKind: 'core',   bpType: 'Structure', cost: 28, efficiency: 1.25, rarity: 'Rare',     tag: 'Chains',     cat: 'architect', title: 'Tensile Lattice',     desc: '28 Memory · Living Chain breaks retract BOTH halves safely instead of ballistic loss.', tradeoff: '+20% chain upkeep.', effect: { retractBothHalves: true, chainUpkeepMult: 1.20 } },
      { id: 'S12', pool: 'blueprint',    era: 'late', m25Card: true, maxRank: 1, unique: true, bpKind: 'schema', bpType: 'Schema', cost: 0, efficiency: 1.0, rarity: 'Specialized', tag: 'Ecology',    cat: 'collector', title: 'Stigmergic Bloom',    desc: '0 Memory (Schema) · Accelerates planetary metamorphosis conversion deposit to +8.',    tradeoff: '−25% shelter gain.', effect: { conversionDeposit: 8, shelterGainMult: 0.75 } }
    ]
  },

  // Compatibility alias for existing tests
  cards: [
    { id: 'opt_ratchet',    kind: 'optimization', cat: 'collector', title: 'Force Ratchet I',      desc: 'Unlocks superlinear anchor-and-pull living chains (+16% per link).',                 effect: { ratchetUnlock: true, ratchetBonus: 0.08 } },
    { id: 'opt_mem_dense',  kind: 'capacity',     cat: 'director',  title: 'Deep Lattice',         desc: '+45 Memory capacity and −15% volatile decay per window.',                            effect: { capacityFlat: 45, decayCut: 0.15 } },
    { id: 'opt_fidelity',   kind: 'learning',     cat: 'director',  title: 'Parity Check',         desc: '+18% Replication Fidelity across all tiers.',                                        effect: { fidelityFlat: 0.18, repMult: 0.12 } }
  ]
});
