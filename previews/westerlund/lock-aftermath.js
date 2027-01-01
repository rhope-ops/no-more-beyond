// Job 17: After the Fight — pure rules (no DOM, no Three.js).
// Persistent drifting wrecks, flying to each wreck, EVA cutting & carrying modules aboard,
// part-gated time-lapse repairs (from wrecks or calling faction/nearby ships),
// escalating discovery risk, crew casualties/wounded/survivors joining, and ship-loss eject -> rescued/captured.
import { FLEETS, fleetOf } from './lock-fleets.js';

export const AFTERMATH_CFG = {
  travelMin: 6,           // base minutes to fly close to another wreck
  evaCutSpeed: 1.0,       // progress multiplier per fit engineer/deck hand
  evaCarryMin: 4,         // minutes to ferry a cut module back to the own ship
  stripKg: { plate: 220, parts: 95 },
  stripMin: 12,
  help: {
    faction: { name: 'Call faction tender', plate: 360, parts: 180, cost: 160, delayMin: 24, noise: 0.22 },
    nearby: { name: 'Hail nearby ship', plate: 220, parts: 110, cost: 240, delayMin: 14, noise: 0.34 },
  },
  riskBase: 0.04,         // starting discovery risk right after battle
  riskPerMin: 0.0085,     // continuous escalating discovery risk per minute stayed
  riskEvaNoise: 0.0045,   // extra risk/min while cutters work outside
  riskRepairNoise: 0.006, // extra risk/min while welding flares run during repair
  riskCap: 0.96,
  timeLapseMinPerSec: 6.5, // accelerated clock during active time-lapse work
  idleMinPerSec: 0.45,     // slow ambient drift while player inspects wrecks
};

// Per-faction leaning when picking up spilled/ejected pilots (per Dec 23 decisions: leaning, not absolute)
export const FACTION_CREW_LEAN = {
  exu: { label: 'Extrasolar Union', tend: 'rescued', say: 'Union recovery vessel pulled your pod aboard and transferred you to port.' },
  nmb: { label: 'No More Beyond', tend: 'rescued', say: 'A recovery craft hauled your pod in before debris closed over it.' },
  uic: { label: 'UIC', tend: 'rescued', say: 'A UIC research picket retrieved your pod and stabilized the survivors.' },
  spc: { label: 'Spacers Guild', tend: 'rescued', say: 'A Guild tender picked up your pod and billed a salvage recovery fee.' },
  gfd: { label: 'Golden Federation', tend: 'captured', say: 'Federation interceptors secured your pod and held the crew for ransom.' },
  jsn: { label: 'Jovian Systems Navy', tend: 'captured', say: 'Navy security swept the field and placed your pod under detention.' },
  cng: { label: 'The Congress', tend: 'captured', say: 'Congress recovery drones towed your pod to a holding berth.' },
  asi: { label: 'ASI', tend: 'captured', say: 'An ASI picket collected your pod for telemetry extraction.' },
  mma: { label: "Perdition's Reach", tend: 'captured', say: 'Reach raiders boarded the drifting pod and seized the crew.' },
};

const CREW_NAMES = [
  'M. Alvarez', 'T. Okafor', 'H. Lindqvist', 'R. Takahashi', 'D. Kowalski', 'S. Haddad',
  'N. Petrov', 'K. Mensah', 'E. Morales', 'J. Watanabe', 'A. Novak', 'C. Gallagher',
  'P. Desai', 'L. Brennan', 'V. Sorokin', 'R. Chen', 'B. Ibrahim', 'G. Conti',
];
const CREW_ROLES = ['Engineer', 'Gunner', 'Medic', 'Sensors', 'Deck', 'Pilot'];
const MOD_KINDS = [
  { kind: 'guns', name: 'Turret mount', kg: 140, plate: 90, parts: 55, cutMin: 14 },
  { kind: 'engines', name: 'Drive pod', kg: 185, plate: 120, parts: 70, cutMin: 18 },
  { kind: 'sensors', name: 'Sensor array', kg: 80, plate: 45, parts: 40, cutMin: 10 },
  { kind: 'shield', name: 'Shield emitter', kg: 115, plate: 65, parts: 60, cutMin: 15 },
  { kind: 'power', name: 'Power relay', kg: 95, plate: 55, parts: 50, cutMin: 12 },
];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function makeRng(seed = 1) {
  let z = ((Math.floor(seed) || 1) * 7919 + 13) % 2147483647;
  if (z <= 0) z += 2147483646;
  return () => { z = (z * 16807) % 2147483647; return (z - 1) / 2147483646; };
}

export function repairCost(hullFrac = 1, shipLen = 400) {
  const missing = clamp(1 - hullFrac, 0, 1);
  if (missing < 0.01) return { plate: 0, parts: 0, minutes: 0, gain: 0 };
  const scale = Math.max(0.65, Math.min(2.6, Math.sqrt(Math.max(100, shipLen) / 360)));
  // Repair up to +40% hull per field repair pass so field patches stay meaningful & part-gated
  const gain = Math.min(missing, 0.42);
  const plate = Math.max(40, Math.round(gain * 420 * scale));
  const parts = Math.max(20, Math.round(gain * 210 * scale));
  const minutes = Math.max(12, Math.round(gain * 55 * scale));
  return { plate, parts, minutes, gain };
}

export function createDefaultCrew(fleet = 'exu', seed = 1, count = 6) {
  const r = makeRng(seed * 31 + 7);
  const out = [];
  for (let i = 0; i < count; i++) {
    const kind = fleet === 'asi' ? 'machine' : (i === count - 1 && r() < 0.45 ? 'cyborg' : 'person');
    out.push({
      id: `c${i + 1}`,
      name: CREW_NAMES[(Math.floor(seed) + i * 3) % CREW_NAMES.length],
      role: CREW_ROLES[i % CREW_ROLES.length],
      kind,
      status: 'fit', // fit | wounded | dead | missing
      origin: fleet,
      loyalty: { captain: 72 + Math.floor(r() * 18), origin: 60 + Math.floor(r() * 25), current: 68 + Math.floor(r() * 20) },
      woundedAt: null,
    });
  }
  return out;
}

export function applyBattleCasualties(crew = [], { hullFrac = 1, struck = 0, won = true, shipLost = false, seed = 1, fleet = 'exu' } = {}) {
  const r = makeRng(seed * 97 + Math.round(hullFrac * 1000) + struck * 13);
  const list = crew.length ? crew.map((m) => ({ ...m, loyalty: { ...(m.loyalty || { captain: 75, origin: 65, current: 70 }) } })) : createDefaultCrew(fleet, seed);
  const events = [];
  const damage = clamp(1 - hullFrac, 0, 1);
  // Higher hull damage or ship loss drives real casualties (dead persist, wounded need care)
  const riskPer = shipLost ? 0.42 : clamp(damage * 0.48 + struck * 0.04, 0, 0.72);
  for (const m of list) {
    if (m.status !== 'fit') continue;
    if (r() < riskPer * (won ? 0.72 : 1.0)) {
      const fatalChance = shipLost ? 0.38 : (damage > 0.65 ? 0.32 : 0.16);
      if (r() < fatalChance) {
        m.status = 'dead';
        events.push({ kind: 'dead', id: m.id, name: m.name, role: m.role });
      } else {
        m.status = 'wounded';
        m.woundedAt = 0;
        events.push({ kind: 'wounded', id: m.id, name: m.name, role: m.role });
      }
    }
  }
  return { crew: list, events };
}

export function discoveryChance(minutesSpent = 0, { evaMin = 0, repairMin = 0, noise = 0 } = {}) {
  const t = Math.max(0, minutesSpent);
  const raw = AFTERMATH_CFG.riskBase + t * AFTERMATH_CFG.riskPerMin + evaMin * AFTERMATH_CFG.riskEvaNoise + repairMin * AFTERMATH_CFG.riskRepairNoise + noise;
  return clamp(raw, 0, AFTERMATH_CFG.riskCap);
}

export function resolveEject({ ownFleet = 'exu', foeFleet = 'gfd', alliesPresent = 0, foePresent = 1, bounty = 0, crew = [], seed = 1 } = {}) {
  const r = makeRng(seed * 131 + alliesPresent * 17 + foePresent * 29);
  const foeLean = FACTION_CREW_LEAN[foeFleet] || FACTION_CREW_LEAN.gfd;
  // Probability of rescue scales with allied ships present, own faction recovery tendency, and absence of hostiles
  let rescueProb = 0.28 + alliesPresent * 0.28 - foePresent * 0.16;
  if (foeLean.tend === 'rescued') rescueProb += 0.24;
  if (ownFleet === 'nmb' || ownFleet === 'uic' || ownFleet === 'exu') rescueProb += 0.08;
  rescueProb = clamp(rescueProb, 0.1, 0.92);
  const rescued = r() < rescueProb;
  const byFleet = rescued ? (alliesPresent > 0 || foeLean.tend !== 'rescued' ? ownFleet : foeFleet) : foeFleet;
  const byMeta = FACTION_CREW_LEAN[byFleet] || { label: FLEETS[byFleet]?.name || byFleet };
  const penaltyPct = rescued ? (byFleet === 'spc' ? 0.22 : 0.12) : 0.45;
  const penaltyCredits = Math.round(Math.max(0, bounty) * penaltyPct);
  const surviving = crew.filter((m) => m.status !== 'dead' && m.status !== 'missing');
  const crewFate = crew.map((m) => {
    if (m.status === 'dead' || m.status === 'missing') return { ...m };
    if (!rescued && m.status === 'fit' && r() < 0.2) return { ...m, status: 'wounded' };
    return { ...m };
  });
  return {
    outcome: rescued ? 'rescued' : 'captured',
    byFleet,
    byName: byMeta.label || byFleet.toUpperCase(),
    summary: rescued
      ? (byFleet === 'spc'
        ? `A ${byMeta.label} tender recovered your escape pod for a salvage fee (${surviving.length} aboard).`
        : `${byMeta.label} recovery craft retrieved your escape pod with ${surviving.length} crew aboard.`)
      : `${byMeta.label} patrol captured your drifting escape pod. ${penaltyCredits ? `Ransom deducted ${penaltyCredits} cr.` : 'Ship lost; crew processed for release.'}`,
    penaltyCredits,
    standingDelta: rescued ? 0 : -1,
    crew: crewFate,
    rescueProb: Math.round(rescueProb * 100),
  };
}

function makeModulesForWreck(wreckId, fleet, len, disabled, seed, idPrefix = '') {
  const r = makeRng(seed * 53 + wreckId.length * 11);
  const count = len >= 900 ? 4 : len >= 400 ? 3 : 2;
  const start = Math.floor(r() * MOD_KINDS.length);
  const chosen = [];
  for (let i = 0; i < count; i++) {
    const base = MOD_KINDS[(start + i) % MOD_KINDS.length];
    const sizeMul = clamp(len / 420, 0.7, 2.0);
    const quality = ['nmb', 'uic'].includes(fleet) ? (r() < 0.55 ? 3 : 2) : (['exu', 'jsn', 'cng', 'asi'].includes(fleet) ? (r() < 0.45 ? 2 : 1) : 1);
    const hurt = disabled ? +(0.12 + r() * 0.28).toFixed(2) : +(0.28 + r() * 0.45).toFixed(2);
    chosen.push({
      id: `${idPrefix}${wreckId}-m${i + 1}`,
      kind: base.kind,
      name: `${FLEETS[fleet]?.short || fleet.toUpperCase()} ${base.name}`,
      maker: fleet,
      quality,
      hurt,
      kg: Math.round(base.kg * sizeMul),
      plate: Math.round(base.plate * sizeMul * (1 - hurt * 0.3)),
      parts: Math.round(base.parts * sizeMul * (1 - hurt * 0.25)),
      cutMin: Math.max(6, Math.round(base.cutMin * (0.85 + sizeMul * 0.25))),
      taken: false,
      inProgress: false,
    });
  }
  return chosen;
}

export function buildWrecksFromFight(f, { seed = 1, runTag = '' } = {}) {
  const r = makeRng(seed * 41 + 19);
  const prefix = runTag ? `${runTag}-` : `s${Math.abs(Math.floor(seed)) % 100000}-`;
  const dead = (f?.s || []).filter((s) => s.k && s.gone && !s.absent && !s.escaped);
  const list = dead.length ? dead : [];
  return list.map((s, idx) => {
    const id = `w${idx + 1}`;
    const fleet = fleetOf(s.model) || s.fleet || 'gfd';
    const len = s.long || s.len || 360;
    const disabled = !!s.adrift;
    const angle = (idx / Math.max(1, list.length)) * Math.PI * 1.45 - 0.55 + (r() - 0.5) * 0.35;
    const dist = 560 + idx * 340 + len * 0.85;
    const pos = [Math.cos(angle) * dist, (r() - 0.5) * 140, Math.sin(angle) * dist - 180];
    const hasSurvivors = fleet !== 'asi' && fleet !== 'cng' && (disabled || r() < 0.65);
    const survivors = hasSurvivors
      ? Array.from({ length: disabled ? 2 : 1 }, (_, j) => ({
          id: `${prefix}${id}-s${j + 1}`,
          name: CREW_NAMES[(Math.floor(seed) + idx * 5 + j * 2 + 1) % CREW_NAMES.length],
          role: CREW_ROLES[(idx + j + 2) % CREW_ROLES.length],
          kind: 'person',
          origin: fleet,
          rescued: false,
        }))
      : [];
    const plateKg = Math.round((len / 340) * (disabled ? 420 : 280));
    const partsKg = Math.round((len / 340) * (disabled ? 190 : 125));
    return {
      id,
      name: s.name || `${FLEETS[fleet]?.short || fleet} wreck`,
      fleet,
      model: s.model || 'gfdAship2',
      len,
      kind: s.kind || 'cruiser',
      disabled,
      pieces: disabled ? 1 : 2, // matches the 2 jagged drifting hull halves rendered in lock-aftermath-view.js
      pos,
      rot: [(r() - 0.5) * 0.4, r() * Math.PI * 2, (r() - 0.5) * 0.3],
      drift: [(r() - 0.5) * 2.2, (r() - 0.5) * 0.8, (r() - 0.5) * 2.2],
      spin: [0.008 + r() * 0.015, 0.01 + r() * 0.016, 0.005 + r() * 0.01],
      plateKg,
      partsKg,
      modules: makeModulesForWreck(id, fleet, len, disabled, seed + idx * 7, prefix),
      survivors,
      stripped: false,
    };
  });
}

export function defaultDemoWrecks(seed = 7) {
  return buildWrecksFromFight({
    s: [
      { k: 1, name: 'Praetorian', model: 'gfdAship2', fleet: 'gfd', len: 520, kind: 'cruiser', gone: true, adrift: false },
      { k: 2, name: 'Litany', model: 'mmaPship2', fleet: 'mma', len: 430, kind: 'cruiser', gone: true, adrift: true },
      { k: 3, name: 'Thebe', model: 'jsnPship1', fleet: 'jsn', len: 290, kind: 'escort', gone: true, adrift: false },
    ],
  }, { seed });
}

export class AftermathState {
  constructor({
    seed = 1,
    ownModel = 'exuPship2',
    ownFleet = 'exu',
    ownName = 'Arsia Mons',
    ownLen = 480,
    hullFrac = 0.52,
    bounty = 420,
    crew = null,
    inv = null,
    wrecks = null,
    casualtyEvents = [],
  } = {}) {
    this.seed = seed;
    this.r = makeRng(seed * 211 + 3);
    this.ownModel = ownModel;
    this.ownFleet = ownFleet || fleetOf(ownModel) || 'exu';
    this.ownName = ownName;
    this.ownLen = ownLen;
    this.hullFrac = clamp(hullFrac, 0.08, 1.0);
    this.bounty = Math.max(0, Math.round(bounty));
    this.crew = Array.isArray(crew) && crew.length
      ? crew.map((m) => ({ ...m, loyalty: { ...(m.loyalty || { captain: 75, origin: 65, current: 70 }) } }))
      : createDefaultCrew(this.ownFleet, seed);
    this.inv = {
      plate: Math.max(0, Math.round(inv?.plate || 0)),
      parts: Math.max(0, Math.round(inv?.parts || 0)),
      modules: Array.isArray(inv?.modules) ? inv.modules.map((m) => ({ ...m })) : [],
    };
    this.wrecks = Array.isArray(wrecks) && wrecks.length ? wrecks.map((w) => structuredClone(w)) : defaultDemoWrecks(seed);
    this.selectedId = this.wrecks[0]?.id || 'own';
    this.travel = null;   // { fromId, toId, progress }
    this.eva = null;      // { wreckId, moduleId, phase: 'cutting'|'carrying'|'returning', progress, totalMin, elapsedMin, workers, result }
    this.repair = null;   // { progress, totalMin, elapsedMin, gain, startHull, spentPlate, spentParts }
    this.help = null;     // { kind, progress, totalMin, elapsedMin, plate, parts, cost }
    this.minutes = 0;
    this.evaMin = 0;
    this.repairMin = 0;
    this.noise = 0;
    this.risk = discoveryChance(0);
    this.lastRollAt = 12;
    this.visitor = null;  // { kind: 'patrol'|'scavengers'|'rival', fleet, label, foes, threatMin }
    this.visitorsSeen = 0;
    this.leftBehind = [];
    this.ended = false;
    this.log = [];
    for (const ev of casualtyEvents) {
      this.pushLog(ev.kind === 'dead' ? `${ev.name} (${ev.role}) killed in battle.` : `${ev.name} (${ev.role}) wounded in battle.`);
    }
    this.pushLog(`${this.wrecks.length} drifting ${this.wrecks.length === 1 ? 'wreck' : 'wrecks'} in sensor range.`);
  }

  pushLog(text) {
    this.log.push({ min: Math.round(this.minutes), text });
    if (this.log.length > 10) this.log.shift();
  }

  get selectedWreck() {
    return this.wrecks.find((w) => w.id === this.selectedId) || null;
  }

  get fitCrew() {
    return this.crew.filter((m) => m.status === 'fit');
  }

  get woundedCrew() {
    return this.crew.filter((m) => m.status === 'wounded');
  }

  get deadCrew() {
    return this.crew.filter((m) => m.status === 'dead');
  }

  get crewOutside() {
    return !!(this.eva && (this.eva.phase === 'cutting' || this.eva.phase === 'carrying' || this.eva.phase === 'returning'));
  }

  get timeLapsing() {
    return !!(this.eva || this.repair || this.help);
  }

  flyTo(targetId) {
    if (this.ended) return { ok: false, why: 'ended' };
    if (targetId !== 'own' && !this.wrecks.some((w) => w.id === targetId)) return { ok: false, why: 'missing' };
    if (this.crewOutside && targetId !== this.eva.wreckId) {
      return { ok: false, why: 'crew_outside' };
    }
    if (targetId === this.selectedId) return { ok: true, already: true };
    const fromId = this.selectedId;
    this.selectedId = targetId;
    this.minutes += AFTERMATH_CFG.travelMin;
    this.travel = { fromId, toId: targetId, progress: 0 };
    this.updateRisk();
    const label = targetId === 'own' ? this.ownName : this.selectedWreck.name;
    this.pushLog(`Moved alongside ${label}.`);
    return { ok: true, toId: targetId, minutes: AFTERMATH_CFG.travelMin };
  }

  evaStart(wreckId = this.selectedId, moduleId = null) {
    if (this.ended) return { ok: false, why: 'ended' };
    if (this.visitor) return { ok: false, why: 'visitor' };
    if (this.eva) return { ok: false, why: 'busy' };
    if (this.repair) return { ok: false, why: 'repairing' };
    const w = this.wrecks.find((q) => q.id === wreckId);
    if (!w) return { ok: false, why: 'no_wreck' };
    if (this.selectedId !== wreckId) this.flyTo(wreckId);
    const fit = this.fitCrew;
    if (!fit.length) return { ok: false, why: 'no_crew' };

    let mod = null;
    if (moduleId === 'strip') {
      if (w.plateKg <= 0 && w.partsKg <= 0) return { ok: false, why: 'stripped' };
    } else if (moduleId) {
      mod = w.modules.find((m) => m.id === moduleId && !m.taken);
      if (!mod) return { ok: false, why: 'taken' };
    } else {
      mod = w.modules.find((m) => !m.taken) || null;
      if (!mod && w.plateKg <= 0 && w.partsKg <= 0) return { ok: false, why: 'empty' };
    }

    const workers = Math.min(fit.length, mod ? 3 : 2);
    const speed = 0.72 + workers * 0.28;
    const totalMin = mod ? Math.max(5, Math.round(mod.cutMin / speed)) : Math.max(6, Math.round(AFTERMATH_CFG.stripMin / speed));
    if (mod) mod.inProgress = true;
    this.eva = {
      wreckId: w.id,
      moduleId: mod ? mod.id : 'strip',
      label: mod ? mod.name : `${w.name} hull plate`,
      phase: 'cutting',
      elapsedMin: 0,
      totalMin,
      carryMin: AFTERMATH_CFG.evaCarryMin,
      progress: 0,
      workers: fit.slice(0, workers).map((m) => m.id),
      isStrip: !mod,
    };
    this.pushLog(`EVA team (${workers}) cutting ${this.eva.label}.`);
    return { ok: true, eva: this.eva };
  }

  evaRecall() {
    if (!this.eva) return { ok: false, why: 'none' };
    if (this.eva.phase === 'returning') return { ok: true, already: true };
    const w = this.wrecks.find((q) => q.id === this.eva.wreckId);
    const mod = w?.modules.find((m) => m.id === this.eva.moduleId);
    if (mod) mod.inProgress = false;
    this.eva.phase = 'returning';
    this.eva.elapsedMin = 0;
    this.eva.totalMin = AFTERMATH_CFG.evaCarryMin;
    this.eva.progress = 0;
    this.pushLog('Recalling EVA team aboard.');
    return { ok: true, min: this.eva.totalMin };
  }

  rescueSurvivors(wreckId = this.selectedId) {
    if (this.ended) return { ok: false, why: 'ended' };
    if (this.visitor) return { ok: false, why: 'visitor' };
    const w = this.wrecks.find((q) => q.id === wreckId);
    if (!w) return { ok: false, why: 'no_wreck' };
    const open = (w.survivors || []).filter((s) => !s.rescued);
    if (!open.length) return { ok: false, why: 'none' };
    const joined = [];
    for (const s of open) {
      s.rescued = true;
      const member = {
        id: `surv-${s.id}`,
        name: s.name,
        role: s.role,
        kind: s.kind || 'person',
        status: 'fit',
        origin: s.origin,
        rescued: true,
        loyalty: { captain: 78, origin: 68, current: 74 },
      };
      this.crew.push(member);
      joined.push(member);
    }
    this.minutes += 4;
    this.updateRisk();
    this.pushLog(`Rescued ${joined.length} ${joined.length === 1 ? 'survivor' : 'survivors'} from ${w.name}.`);
    return { ok: true, joined };
  }

  callHelp(kind = 'faction') {
    if (this.ended) return { ok: false, why: 'ended' };
    if (this.visitor) return { ok: false, why: 'visitor' };
    if (this.help) return { ok: false, why: 'busy' };
    const cfg = AFTERMATH_CFG.help[kind];
    if (!cfg) return { ok: false, why: 'invalid' };
    if (this.bounty < cfg.cost) return { ok: false, why: 'credits', need: cfg.cost, have: this.bounty };
    this.bounty -= cfg.cost;
    this.noise += cfg.noise;
    this.updateRisk();
    this.help = {
      kind,
      label: cfg.name,
      elapsedMin: 0,
      totalMin: cfg.delayMin,
      progress: 0,
      plate: cfg.plate,
      parts: cfg.parts,
      cost: cfg.cost,
    };
    this.pushLog(`${cfg.name} dispatched (${cfg.cost} cr, ${cfg.delayMin}m ETA).`);
    return { ok: true, help: this.help };
  }

  canRepair() {
    if (this.visitor) return { ok: false, why: 'visitor', need: { plate: 0, parts: 0 }, have: { ...this.inv }, gain: 0 };
    if (!this.fitCrew.length) return { ok: false, why: 'no_crew', need: { plate: 0, parts: 0 }, have: { ...this.inv }, gain: 0 };
    const need = repairCost(this.hullFrac, this.ownLen);
    if (need.gain <= 0) return { ok: false, why: 'full', need: { plate: 0, parts: 0 }, have: { ...this.inv }, gain: 0 };
    if (this.inv.plate < need.plate || this.inv.parts < need.parts) {
      return {
        ok: false,
        why: 'no_parts',
        need: { plate: need.plate, parts: need.parts },
        have: { plate: this.inv.plate, parts: this.inv.parts },
        gain: need.gain,
      };
    }
    return { ok: true, need: { plate: need.plate, parts: need.parts }, have: { plate: this.inv.plate, parts: this.inv.parts }, gain: need.gain, minutes: need.minutes };
  }

  startRepair() {
    if (this.ended) return { ok: false, why: 'ended' };
    if (this.visitor) return { ok: false, why: 'visitor' };
    if (this.repair) return { ok: false, why: 'busy' };
    if (this.crewOutside) return { ok: false, why: 'crew_outside' };
    const chk = this.canRepair();
    if (!chk.ok) return chk;
    this.inv.plate -= chk.need.plate;
    this.inv.parts -= chk.need.parts;
    this.selectedId = 'own';
    this.repair = {
      elapsedMin: 0,
      totalMin: chk.minutes,
      progress: 0,
      startHull: this.hullFrac,
      gain: chk.gain,
      spentPlate: chk.need.plate,
      spentParts: chk.need.parts,
    };
    this.pushLog(`Time-lapse repair started (-${chk.need.plate} plate, -${chk.need.parts} parts).`);
    return { ok: true, repair: this.repair };
  }

  updateRisk() {
    this.risk = discoveryChance(this.minutes, { evaMin: this.evaMin, repairMin: this.repairMin, noise: this.noise });
    return this.risk;
  }

  spawnVisitor(forcedKind = null) {
    const kinds = ['patrol', 'scavengers', 'rival'];
    const kind = forcedKind || kinds[Math.floor(this.r() * kinds.length)];
    const foeFleets = ['gfd', 'jsn', 'cng', 'mma', 'spc'].filter((f) => f !== this.ownFleet);
    const fleet = kind === 'scavengers' ? 'spc' : foeFleets[Math.floor(this.r() * foeFleets.length)] || 'gfd';
    const label = kind === 'patrol'
      ? `${FLEETS[fleet]?.short || fleet} patrol`
      : kind === 'scavengers' ? 'Guild scavengers' : 'Rival hunter';
    const foes = kind === 'patrol'
      ? [{ model: `${fleet}Pship1`.replace('gfdPship1', 'gfdAship1').replace('cngPship1', 'cngAship1'), level: 5, does: 'attack' },
         { model: `${fleet}Pship1`.replace('gfdPship1', 'gfdAship1').replace('cngPship1', 'cngAship1'), level: 4, does: 'flanks' }]
      : kind === 'scavengers'
        ? [{ model: 'spcPship1', level: 4, does: 'flanks' }]
        : [{ model: 'jsnPship2', level: 6, does: 'attack' }];
    // Real-second countdown (22 s) so time-lapse never rushes past the player before they can recall or MOVE ON
    this.visitor = { kind, fleet, label, foes, arrivedAt: Math.round(this.minutes), etaSec: 22, etaMin: 22, forced: false };
    this.visitorsSeen++;
    this.pushLog(`Sensor alert: ${label} closing in.`);
    return this.visitor;
  }

  dismissVisitor() {
    this.visitor = null;
  }

  advance(dtSec = 0) {
    if (this.ended || !(dtSec > 0)) return [];
    const events = [];
    // Drop to idle clock rate once a visitor is sighted so time-lapse never forces an instant ambush
    const rate = this.visitor ? AFTERMATH_CFG.idleMinPerSec : (this.timeLapsing ? AFTERMATH_CFG.timeLapseMinPerSec : AFTERMATH_CFG.idleMinPerSec);
    const dMin = dtSec * rate;
    this.minutes += dMin;
    if (this.travel) {
      this.travel.progress = Math.min(1, this.travel.progress + dtSec * 0.9);
      if (this.travel.progress >= 1) this.travel = null;
    }

    // Active visitor closes in on real seconds (never starved by 6.5x time-lapse!)
    if (this.visitor && !this.visitor.forced) {
      this.visitor.etaSec = Math.max(0, (this.visitor.etaSec ?? 22) - dtSec);
      this.visitor.etaMin = Math.ceil(this.visitor.etaSec);
      if (this.visitor.etaSec <= 0) {
        this.visitor.forced = true;
        events.push({ kind: 'visitor_forced', visitor: this.visitor });
      }
    }

    // Gentle passive recovery for wounded crew over time (so a fully wounded crew can never soft-lock)
    for (const m of this.crew) {
      if (m.status === 'wounded') {
        m.woundedAt = (m.woundedAt || 0) + dMin;
        if (m.woundedAt >= 48) {
          m.status = 'fit';
          m.woundedAt = null;
          this.pushLog(`${m.name} cleared for duty.`);
        }
      }
    }

    // EVA salvage cutting -> carrying aboard -> deposit
    if (this.eva) {
      this.evaMin += dMin;
      this.eva.elapsedMin += dMin;
      this.eva.progress = clamp(this.eva.elapsedMin / Math.max(1, this.eva.totalMin), 0, 1);
      if (this.eva.progress >= 1) {
        const w = this.wrecks.find((q) => q.id === this.eva.wreckId);
        if (this.eva.phase === 'cutting') {
          this.eva.phase = 'carrying';
          this.eva.elapsedMin = 0;
          this.eva.totalMin = this.eva.carryMin || AFTERMATH_CFG.evaCarryMin;
          this.eva.progress = 0;
          events.push({ kind: 'eva_carry', wreckId: this.eva.wreckId, label: this.eva.label });
        } else if (this.eva.phase === 'carrying') {
          let msg = '';
          if (this.eva.isStrip && w) {
            const p = Math.min(w.plateKg, AFTERMATH_CFG.stripKg.plate);
            const pt = Math.min(w.partsKg, AFTERMATH_CFG.stripKg.parts);
            w.plateKg -= p;
            w.partsKg -= pt;
            if (w.plateKg <= 0 && w.partsKg <= 0) w.stripped = true;
            this.inv.plate += p;
            this.inv.parts += pt;
            msg = `Stowed ${p} plate and ${pt} parts from ${w.name}.`;
          } else if (w) {
            const mod = w.modules.find((m) => m.id === this.eva.moduleId);
            if (mod && !mod.taken) {
              mod.taken = true;
              mod.inProgress = false;
              this.inv.plate += mod.plate;
              this.inv.parts += mod.parts;
              this.inv.modules.push({ id: mod.id, name: mod.name, kind: mod.kind, maker: mod.maker, quality: mod.quality, hurt: mod.hurt, kg: mod.kg });
              msg = `Brought aboard ${mod.name} (+${mod.plate} plate, +${mod.parts} parts).`;
            }
          }
          // Small EVA accident risk on damaged wrecks
          if (this.r() < 0.14 && this.eva.workers.length) {
            const target = this.crew.find((m) => m.id === this.eva.workers[0] && m.status === 'fit');
            if (target) {
              target.status = 'wounded';
              this.pushLog(`${target.name} injured cutting inside ${w?.name || 'wreck'}.`);
              events.push({ kind: 'crew_wounded', name: target.name });
            }
          }
          if (msg) this.pushLog(msg);
          events.push({ kind: 'eva_done', text: msg });
          this.eva = null;
        } else if (this.eva.phase === 'returning') {
          this.pushLog('EVA team back aboard.');
          events.push({ kind: 'eva_returned' });
          this.eva = null;
        }
      }
    }

    // Time-lapse repair (crews working visibly on hull)
    if (this.repair) {
      this.repairMin += dMin;
      this.repair.elapsedMin += dMin;
      this.repair.progress = clamp(this.repair.elapsedMin / Math.max(1, this.repair.totalMin), 0, 1);
      this.hullFrac = Math.min(1.0, this.repair.startHull + this.repair.gain * this.repair.progress);
      if (this.repair.progress >= 1) {
        const pct = Math.round(this.hullFrac * 100);
        // Medic or calm repair pass recovers one wounded crew member
        const medicBonus = this.fitCrew.some((m) => m.role === 'Medic');
        const wounded = this.woundedCrew[0];
        if (wounded && (medicBonus || this.r() < 0.5)) {
          wounded.status = 'fit';
          this.pushLog(`${wounded.name} recovered during repairs.`);
        }
        this.pushLog(`Repairs complete. Hull at ${pct}%.`);
        events.push({ kind: 'repair_done', hullFrac: this.hullFrac });
        this.repair = null;
      }
    }

    // Faction / nearby ship supply delivery
    if (this.help) {
      this.help.elapsedMin += dMin;
      this.help.progress = clamp(this.help.elapsedMin / Math.max(1, this.help.totalMin), 0, 1);
      if (this.help.progress >= 1) {
        this.inv.plate += this.help.plate;
        this.inv.parts += this.help.parts;
        const msg = `${this.help.label} delivered ${this.help.plate} plate and ${this.help.parts} parts.`;
        this.pushLog(msg);
        events.push({ kind: 'help_arrived', plate: this.help.plate, parts: this.help.parts });
        this.help = null;
      }
    }

    // Escalating discovery risk check
    this.updateRisk();
    if (!this.visitor && this.minutes >= this.lastRollAt) {
      this.lastRollAt = this.minutes + 14;
      if (this.r() < this.risk * 0.45) {
        const v = this.spawnVisitor();
        events.push({ kind: 'visitor', visitor: v });
      }
    }
    return events;
  }

  // Always available so the player is never trapped in aftermath
  moveOn({ leaveCrew = false } = {}) {
    if (this.ended) return { ok: true, already: true, hullFrac: this.hullFrac, inv: this.inv, crew: this.crew, leftBehind: this.leftBehind };
    const leftBehind = [];
    if (this.crewOutside) {
      for (const id of this.eva.workers) {
        const m = this.crew.find((q) => q.id === id);
        if (!m || m.status !== 'fit') continue;
        if (leaveCrew && m.kind === 'person') {
          m.status = 'missing';
          leftBehind.push(m.name);
        } else if (m.kind === 'cyborg' || m.kind === 'machine') {
          // cyborgs and machines survive exposure longer (Dec 25 Q27)
          m.loyalty.captain = Math.max(0, (m.loyalty.captain || 70) - 5);
        } else if (leaveCrew) {
          m.status = 'missing';
          leftBehind.push(m.name);
        }
      }
      this.eva = null;
    }
    if (this.repair) this.repair = null;
    if (this.help) this.help = null;
    this.leftBehind = leftBehind;
    this.ended = true;
    if (leftBehind.length) this.pushLog(`Departed leaving ${leftBehind.join(', ')} outside.`);
    else this.pushLog('Left the wreck field.');
    return {
      ok: true,
      hullFrac: this.hullFrac,
      bounty: this.bounty,
      inv: { plate: this.inv.plate, parts: this.inv.parts, modules: [...this.inv.modules] },
      crew: this.crew.map((m) => ({ ...m })),
      leftBehind,
      minutes: Math.round(this.minutes),
      risk: Math.round(this.risk * 100),
      visitorsSeen: this.visitorsSeen,
    };
  }
}
