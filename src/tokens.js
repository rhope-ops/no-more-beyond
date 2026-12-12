// Monolith OKLCH-derived Deep-Space Palette + Contemplative Machine Voice
// Single source of truth for all entity colors (restrained saturation, WCAG AA) and narrative text.

export const TOKENS = Object.freeze({
  spaceTop: '#05070b',
  spaceMid: '#080d16',
  limbBright: '#b0cee8',
  limbDeep: '#2b4a69',
  crustLit: '#172130',
  crustMid: '#101722',
  crustDark: '#080c13',
  scarDark: '#05070c',

  // Canonical semantic entity colors (one meaning per color; restrained 70-85% chroma)
  swarm: '#d8dde6',       // Starlight silver-ice primary probe outline
  swarmLit: '#2d3f57',    // Sun-lit obsidian facet
  swarmMid: '#1c2a3c',
  swarmDark: '#101824',   // Shadowed obsidian facet
  swarmCore: '#f0eee9',

  vein: '#58b8a8',        // Sea-glass: Memory, Logistics, Force Ratchet, positive flow
  nevenite: '#d8a657',    // Solar gold: Nevenite (T5), Energy, active focus
  neveniteHot: '#f5e1b5',
  rare: '#8ab5db',        // Pale ice-blue: Rare (T3), Recession terminator, aerial vision
  exotic: '#b48fd8',      // Muted violet: Exotic (T4), Improvisation
  uncommon: '#48b39e',    // Deep sea-glass: Uncommon (T2)
  common: '#9aa4b2',      // Slate mist: Common (T1)

  rivalA: '#d96b6b',      // Eciton (muted rose-ochre)
  rivalB: '#d99a5b',      // Melipona (warm bronze)
  rivalC: '#a784cf',      // Polyergus (dusty amethyst)
  rivalD: '#d4749c',      // Crematogaster (dusk mauve)

  normalOut: '#38bdf8',   // Normal replication / cyan pulse
  insight: '#38d9c0',     // Insight / harvest sea-glass
  revelation: '#f5be41',  // Revelation / Apex / Director / Black Box gold
  anomaly: '#e6953e',     // Drift / Anomaly (distinct from Nevenite)
  aberration: '#e0485c',  // Fracture / Aberration (distinct from rivalA)
  threat: '#fb7185',      // Combat / brownout / collapse / skirmish coral-rose
  quake: '#fb923c',       // Tectonic quake amber-orange
  quakeText: '#fdba74',   // Tectonic quake badge text
  ionStorm: '#7dd3fc',    // Ion storm / player cyan
  vent: '#fbbf24',        // Thermal vent / burst gold
  intentReturn: '#e2ecf8',// Returning probe intent glyph
  alertRed: '#ef4444',    // Draw-call cap violation alert
  storm: '#e8d090',       // Solar Storm wash

  // Monolith HUD palette
  hudBg: 'rgba(6, 9, 14, 0.86)',
  hudPanel: 'rgba(8, 11, 17, 0.90)',
  hudBorder: 'rgba(240, 238, 233, 0.12)',
  hudText: '#f0eee9',
  hudMuted: '#9aa4b2',
  hudAccent: '#d8a657'
});

export const VOICE = Object.freeze({
  introLines: [
    'A vessel passes through the dark.',
    'Fragments fall to an unknown crust.',
    'Seasons tear across the sky in a blink.',
    'Suddenly: awakening.'
  ],
  contemplation: [
    'Hivemind contemplating — aligning swarm directives',
    'Weighing the last window — testing experimental blueprints',
    'Tracing force vectors — preparing awakening'
  ],
  twilight: 'Recession approaching — return mass and experience before dormancy',
  firstMiracleTitle: 'An Apex unit has emerged',
  firstMiracleBody: 'Its architecture exceeds your current Memory. Left to replicate without grounding, it will likely fracture into an Aberration — yet leaving it in the field teaches what archive alone cannot.',
  victoryLine: 'Nevenite refined. The crust yields. Orbital mining unlocked. Still more beyond.',
  coreResetLine: 'Hivemind Core lost. Entering deep dormancy. Meta-insights preserved.'
});
