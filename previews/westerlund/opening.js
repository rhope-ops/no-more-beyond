// The opening mission: faction pick -> Gate near Mercury (joint expeditionary force folds together,
// player arrives late) -> massive live firefight against a colossal XFT using the settled ag/combat
// engine (No Quarter plays; un-winnable; player cannot die, ends crippled) -> XFT folds away ->
// brief unexplained glimpse of the Demi homeworld in its wake -> blackout -> wake to a beep,
// hailed by the rescuing faction -> living 3D new-game screens at the chosen faction's port.
// Pure data and state machine: zero DOM, zero Three.js.
import { FLEETS, modelOf } from './lock-fleets.js';
import { KIND } from './lock-ships.js';
import { STRONG, FEW, loadOf } from './lock-few.js';
import { BACKGROUNDS } from './backgrounds.js';

// Defaults (one named switch each, per owner ruling):
export const JOINT_FORCE = true;          // expeditionary fleet is a joint force of several factions
export const WAKE_AT_FACTION_PORT = true; // player wakes in Westerlund at their chosen faction's port
export const OPENING_MUSIC = 'no-quarter';
export const REPLACES_FIRST_ORDER = 'Nobody answered';

export const DEFAULT_LOAD = STRONG.map((m) => m.id);
export const PHASES = ['faction', 'gate', 'arrive', 'fight', 'crippled', 'fold', 'glimpse', 'blackout', 'wake', 'handoff'];

// All nine playable factions: serious rescuing sender and plain, urgent hail (no jokes, no lore hints).
// For Perdition's Reach (mma), the ship itself speaks per writing.md.
export const OPENING_FACTIONS = [
  {
    id: 'exu',
    name: 'Extrasolar Union',
    short: 'Union',
    summary: 'Inner planets coalition. Standard wedge hulls and heavy spinal railguns.',
    defaultBg: 'exu.officer',
    sender: 'Relay Watch',
    hail: 'Unknown pod on our vector. Stay on this channel. Recovery tug is inbound.',
  },
  {
    id: 'spc',
    name: 'Spacers Guild',
    short: 'Guild',
    summary: 'Independent trading families. Freighters, salvage hulls, and open docks.',
    defaultBg: 'spc.born',
    sender: 'Harbor Master',
    hail: 'We have your beacon. Hold power on comms. Bringing a tow line across.',
  },
  {
    id: 'gfd',
    name: 'Golden Federation',
    short: 'Federation',
    summary: 'Outer-planet noble houses. Armored missile fleets and heavy escorts.',
    defaultBg: 'gfd.heir',
    sender: 'Watch Commander',
    hail: 'Unregistered hull at the buoy. Stand by for recovery. Do not vent your drive.',
  },
  {
    id: 'jsn',
    name: 'Jovian Systems Navy',
    short: 'Navy',
    summary: 'Closed black-hull patrol fleet. Internal weapons and cyber-linked crews.',
    defaultBg: 'jsn.cadet',
    sender: 'Rescue Desk',
    hail: 'Signal confirmed. Keep your transponder live. Boarding cutter is two minutes out.',
  },
  {
    id: 'nmb',
    name: 'No More Beyond',
    short: 'NMB',
    summary: 'High-tech corporate fleet. Few hulls, strong shields, keel-built frames.',
    defaultBg: 'nmb.pilot',
    sender: 'Deck Officer',
    hail: 'Your hull survived the wake. Maintain beacon output. We are coming alongside.',
  },
  {
    id: 'uic',
    name: 'UIC',
    short: 'UIC',
    summary: 'Research combine. Clean white vessels with long-range sensors and shields.',
    defaultBg: 'uic.researcher',
    sender: 'Survey Watch',
    hail: 'We read life signs. Leave your sensors quiet. Tug is matching velocity now.',
  },
  {
    id: 'cng',
    name: 'The Congress',
    short: 'Congress',
    summary: 'Uncrewed silver geometry. Symmetrical hulls built around beam emitters.',
    defaultBg: 'cng.new',
    sender: 'Transit Clerk',
    hail: 'Distress ping received. Your vessel is without drive. Retrieval craft is dispatched.',
  },
  {
    id: 'mma',
    name: "Perdition's Reach",
    short: 'Reach',
    summary: 'Grown hulls with bone plate and living keels. No bridges, no windows.',
    defaultBg: 'mma.taken',
    sender: 'Hull Voice',
    hail: 'Broken shell, we hear your pulse. Stop drifting. We are pulling you in.',
  },
  {
    id: 'asi',
    name: 'ASI',
    short: 'ASI',
    summary: 'Dark autonomous slivers. Single-gun hulls with minimal signature.',
    defaultBg: 'asi.splinter',
    sender: 'Node Watch',
    hail: 'Survival probability exceeds threshold. Hold course. Retrieval unit en route.',
  },
];

export const FACTION_BY_ID = Object.fromEntries(OPENING_FACTIONS.map((f) => [f.id, f]));

export const COLOSSAL_XFT = {
  fleet: 'xft',
  model: 'xftAship4',
  kind: 'flag',
  name: 'Xenoform Contact',
  sort: 'Colossal',
  len: 2909,
  hull: 2600,
  shield: 1200,
  harm: 46,
  speed: 0.36,
  arms: ['beam'],
  invulnerable: true,
  colossal: true,
  floorShare: 0.88,
};

// Joint force escorts from distinct factions (when JOINT_FORCE is true).
const JOINT_POOL = [
  { fleet: 'exu', kind: 'cruiser', name: 'Arsia Mons', model: 'exuPship2' },
  { fleet: 'jsn', kind: 'escort', name: 'Europa Watch', model: 'jsnPship1' },
  { fleet: 'gfd', kind: 'escort', name: 'Standard Bearer', model: 'gfdAship1' },
  { fleet: 'uic', kind: 'escort', name: 'Kepler', model: 'uicAship1' },
  { fleet: 'nmb', kind: 'escort', name: 'Zirconium', model: 'nmbPship1' },
  { fleet: 'spc', kind: 'escort', name: 'Muscat', model: 'spcPship1' },
];

// Short, serious, urgent fleet orders — strictly one control at a time, plain sentences.
export const OPENING_ORDERS = [
  { id: 'aim', control: 'aim', key: 'Mouse', who: 'Flight Lead', text: 'Move your reticle onto the contact.' },
  { id: 'fire', control: 'fire', key: 'Left-click', who: 'Flight Lead', text: 'Left-click as the ring closes.' },
  { id: 'dodge', control: 'dodge', key: 'Right-click', who: 'Sensor Deck', text: 'Beam inbound. Right-click as the red arc closes.' },
  { id: 'turn', control: 'face', key: 'A / D', who: 'Flight Lead', text: 'Hold A or D. Turn an intact side toward it.' },
  { id: 'burn', control: 'burn', key: 'Double right-click', who: 'Sensor Deck', text: 'Heavy sweep incoming. Double right-click to burn clear.' },
  { id: 'missile', control: 'missile', key: '1', who: 'Flight Lead', text: 'Guns are not holding it. Press 1 to launch a missile.' },
  { id: 'hold', control: 'hold', key: '', who: 'Fleet Command', text: 'Escorts are down. Keep your fire on the contact.' },
];

// Timing in seconds for non-combat beats (glimpse is intentionally brief and unexplained).
export const TIMING = {
  gate: 6.0,
  arrive: 1.6,
  crippled: 1.4,
  fold: 3.4,
  glimpse: 2.5,
  blackout: 1.4,
  orderMinSec: 5.5,
  maxFightSec: 48,
};

export function factionInfo(id) {
  return FACTION_BY_ID[id] || FACTION_BY_ID.exu;
}

export function defaultBgForFaction(id) {
  const f = factionInfo(id);
  return Object.hasOwn(BACKGROUNDS, f.defaultBg) ? f.defaultBg : 'exu.officer';
}

// Build the allied wing + colossal XFT roster for the opening firefight.
export function buildOpeningForce({ faction = 'exu', joint = JOINT_FORCE } = {}) {
  const ownFac = FLEETS[faction] ? faction : 'exu';
  const ownShipKind = modelOf(ownFac, 'own') ? 'own' : 'small';
  const ownModel = modelOf(ownFac, ownShipKind) || 'exuPship2';
  const wing = [];
  const azList = [-42, 42, -68];

  if (joint) {
    const others = JOINT_POOL.filter((s) => s.fleet !== ownFac);
    for (let i = 0; i < 3; i++) {
      const pick = others[i];
      const base = KIND[pick.kind] || KIND.escort;
      wing.push([
        pick.kind,
        pick.name,
        azList[i],
        {
          fleet: pick.fleet,
          model: pick.model,
          hull: Math.round(base.hull * 0.55),
          shield: Math.round(base.shield * 0.45),
          harm: Math.round((base.harm || 20) * 0.7),
          sort: pick.kind === 'cruiser' ? 'Cruiser' : 'Escort',
        },
      ]);
    }
  } else {
    const names = FLEETS[ownFac]?.wing || ['Escort 1', 'Escort 2', 'Escort 3'];
    const escModel = modelOf(ownFac, 'small') || ownModel;
    const base = KIND.escort;
    for (let i = 0; i < 3; i++) {
      wing.push([
        'escort',
        names[i] || `Escort ${i + 1}`,
        azList[i],
        {
          fleet: ownFac,
          model: escModel,
          hull: Math.round(base.hull * 0.55),
          shield: Math.round(base.shield * 0.45),
          harm: Math.round((base.harm || 20) * 0.7),
          sort: 'Escort',
        },
      ]);
    }
  }

  return {
    ownFac,
    ownShipKind,
    ownModel,
    joint: !!joint,
    wing,
    foe: { ...COLOSSAL_XFT },
  };
}

// Build a config object consumed directly by the settled ag/combat Fight constructor (lock.js).
export function buildOpeningFightConfig({ faction = 'exu', joint = JOINT_FORCE, load = null, seed = 2447 } = {}) {
  const force = buildOpeningForce({ faction, joint });
  const kit = (() => {
    const v = loadOf(load);
    return v.length === FEW.most ? v : [...DEFAULT_LOAD];
  })();
  const ownBase = KIND[force.ownShipKind] || KIND.own;
  const fMeta = factionInfo(force.ownFac);

  const config = {
    fight: 0,
    seed,
    ship: force.ownShipKind,
    fleet: force.ownFac,
    foe: 'xft',
    size: 'capital',
    crew: 'steady',
    sensors: 'fair',
    counter: 'some',
    jets: 'some',
    theirs: 'veteran',
    list: [[
      'flag',
      COLOSSAL_XFT.name,
      {
        fleet: 'xft',
        model: COLOSSAL_XFT.model,
        len: COLOSSAL_XFT.len,
        hull: COLOSSAL_XFT.hull,
        shield: COLOSSAL_XFT.shield,
        harm: COLOSSAL_XFT.harm,
        speed: COLOSSAL_XFT.speed,
        arms: ['beam'],
        sort: COLOSSAL_XFT.sort,
        invulnerable: true,
        colossal: true,
      },
    ]],
    how: {
      realGuns: false,
      flies: false,
      tells: false,
      few: true,
      load: kit,
      wing: force.wing,
      ownHull: Math.round(ownBase.hull * 0.92),
      ownShield: Math.round(ownBase.shield * 0.8),
      ownName: `${fMeta.short} Vanguard`,
      tune: OPENING_MUSIC,
      opening: {
        active: true,
        tune: OPENING_MUSIC,
        noWin: true,
        noDie: true,
        crippleAt: 0.14,
        enemyFloor: COLOSSAL_XFT.floorShare,
        maxFightSec: TIMING.maxFightSec,
      },
      // Fast, heavy pressure so the firefight feels desperate immediately
      back: 0.72,
      sharp: 1.25,
      deaths: false,
      drags: false,
      paint: 'off',
      chain: false,
      learn: false,
      dips: true,
      cross: false,
      sweep: true,
    },
  };

  const meta = {
    kind: 'opening',
    faction: force.ownFac,
    joint: force.joint,
    tune: OPENING_MUSIC,
    replaces: REPLACES_FIRST_ORDER,
    wakeAtFactionPort: WAKE_AT_FACTION_PORT,
    ownSpec: { name: `${fMeta.short} Vanguard`, sort: force.ownShipKind === 'own' ? 'Cruiser' : 'Escort', fleet: force.ownFac, model: force.ownModel },
    foeSpec: { ...COLOSSAL_XFT },
    wingSpecs: force.wing.map(([k, name, , m]) => ({ kind: k, name, fleet: m.fleet, model: m.model })),
  };

  return { config, meta };
}

// Pure state machine governing the entire opening mission flow.
export class OpeningMission {
  constructor({ faction = 'exu', joint = JOINT_FORCE, wakeAtFactionPort = WAKE_AT_FACTION_PORT } = {}) {
    this.faction = FACTION_BY_ID[faction] ? faction : 'exu';
    this.joint = !!joint;
    this.wakeAtFactionPort = !!wakeAtFactionPort;
    this.phase = 'faction';
    this.phaseTime = 0;
    this.orderIdx = 0;
    this.orderTime = 0;
    this.seenControls = new Set();
    this.lateArrival = true;
    this.crippled = false;
    this.killed = false;
    this.xftDestroyed = false;
    this.xftFolded = false;
    this.glimpsedDemi = false;
    this.demiExplained = false; // strictly never explained
    this.wakeBeeped = false;
    this.music = null;
    this.history = ['faction'];
  }

  chooseFaction(id) {
    if (!FACTION_BY_ID[id]) return false;
    this.faction = id;
    return true;
  }

  begin() {
    if (this.phase !== 'faction') return false;
    this.setPhase('gate');
    return true;
  }

  setPhase(next) {
    if (!PHASES.includes(next)) return false;
    this.phase = next;
    this.phaseTime = 0;
    if (this.history.at(-1) !== next) this.history.push(next);
    if (next === 'arrive' || next === 'fight') this.music = OPENING_MUSIC;
    if (next === 'crippled') { this.crippled = true; this.killed = false; }
    if (next === 'fold') { this.xftFolded = true; this.music = null; }
    if (next === 'glimpse') { this.glimpsedDemi = true; this.demiExplained = false; }
    if (next === 'wake') { this.wakeBeeped = true; }
    return true;
  }

  get currentOrder() {
    if (this.phase !== 'fight') return null;
    return OPENING_ORDERS[Math.min(this.orderIdx, OPENING_ORDERS.length - 1)];
  }

  get rescueHail() {
    const f = factionInfo(this.faction);
    return { faction: f.id, factionName: f.name, sender: f.sender, text: f.hail };
  }

  get newGameUrl() {
    return `./new-game.html?faction=${encodeURIComponent(this.faction)}&lock=1`;
  }

  // Called when the player performs a control during the firefight.
  recordControl(control) {
    if (this.phase !== 'fight') return false;
    this.seenControls.add(control);
    const cur = this.currentOrder;
    if (cur && cur.control === control && this.orderIdx < OPENING_ORDERS.length - 1) {
      this.orderIdx++;
      this.orderTime = 0;
      return true;
    }
    return false;
  }

  // Advance timed phases (never skips player's initial faction choice or final wake handoff).
  step(dt, { fightReady = true } = {}) {
    const d = Math.max(0, Number(dt) || 0);
    this.phaseTime += d;
    if (this.phase === 'gate' && this.phaseTime >= TIMING.gate) this.setPhase('arrive');
    else if (this.phase === 'arrive' && this.phaseTime >= TIMING.arrive) this.setPhase('fight');
    else if (this.phase === 'fight') {
      if (fightReady) {
        this.orderTime += d;
        if (this.orderIdx < OPENING_ORDERS.length - 1 && this.orderTime >= TIMING.orderMinSec) {
          this.orderIdx++;
          this.orderTime = 0;
        }
      }
    } else if (this.phase === 'crippled' && this.phaseTime >= TIMING.crippled) this.setPhase('fold');
    else if (this.phase === 'fold' && this.phaseTime >= TIMING.fold) this.setPhase('glimpse');
    else if (this.phase === 'glimpse' && this.phaseTime >= TIMING.glimpse) this.setPhase('blackout');
    else if (this.phase === 'blackout' && this.phaseTime >= TIMING.blackout) this.setPhase('wake');
    return this.phase;
  }

  onFightEvent(e) {
    if (!e) return;
    if (e.kind === 'crippled') {
      this.crippled = true;
      this.killed = false;
      if (this.phase === 'fight') this.setPhase('crippled');
    } else if (e.kind === 'fire') {
      this.recordControl('fire');
    } else if (e.kind === 'perfect' || e.kind === 'good') {
      this.recordControl('dodge');
    } else if (e.kind === 'face') {
      this.recordControl('face');
    } else if (e.kind === 'burn') {
      this.recordControl('burn');
    } else if (e.kind === 'missiles' || (e.kind === 'shot' && e.k === 0 && e.what === 'missile')) {
      this.recordControl('missile');
    }
  }

  handoff() {
    if (this.phase !== 'wake') return false;
    this.setPhase('handoff');
    return true;
  }

  snapshot() {
    return {
      phase: this.phase,
      phaseTime: this.phaseTime,
      faction: this.faction,
      joint: this.joint,
      wakeAtFactionPort: this.wakeAtFactionPort,
      music: this.music,
      replaces: REPLACES_FIRST_ORDER,
      lateArrival: this.lateArrival,
      order: this.currentOrder,
      orderIdx: this.orderIdx,
      crippled: this.crippled,
      killed: this.killed,
      xftDestroyed: this.xftDestroyed,
      xftFolded: this.xftFolded,
      glimpsedDemi: this.glimpsedDemi,
      demiExplained: this.demiExplained,
      wakeBeeped: this.wakeBeeped,
      newGameUrl: this.newGameUrl,
      history: [...this.history],
    };
  }
}
