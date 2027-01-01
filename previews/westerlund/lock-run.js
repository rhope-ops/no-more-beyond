// Job 16 Step 11: The Run (random fights, hull carried over, port after every 3 fights,
// bounties, Combat Efficiency %, Commander Renown F..S starting at D, 1-2 rivals after paths cross,
// rare elites) + Terrain (cover & ambush in rocks and gas) + Fights with a goal (convoy, courier, holdout).
// Pure rules (no DOM, no Three.js).
import { ROSTER, randomCustom } from './lock-roster.js';
import { createDefaultCrew } from './lock-aftermath.js';
import { FLEETS } from './lock-fleets.js';
import { classOfLen } from './lock-real.js';
const _COURIER_SPOOL = [18, 22, 30, 40, 52, 65, 78];
const _folderOf = (ship) => _COURIER_SPOOL[Math.max(0, Math.min(_COURIER_SPOOL.length - 1, classOfLen(ship?.len || 400)))];

// ---------- Terrain: Cover & Ambush in Rocks and Gas
export const TERRAINS = {
  open: { id: 'open', name: 'Open space', coverMul: 1.0, lockMul: 1.0, ambush: false },
  rocks: { id: 'rocks', name: 'Asteroid belt', coverMul: 0.65, lockMul: 0.9, ambush: true },
  gas: { id: 'gas', name: 'Gas nebula', coverMul: 0.85, lockMul: 0.55, ambush: true },
};

export class TerrainSystem {
  constructor(f, kind = 'open') {
    this.f = f;
    this.kind = TERRAINS[kind] ? kind : 'open';
    this.cfg = TERRAINS[this.kind];
    this.inCover = this.kind === 'rocks';
    this.inGas = this.kind === 'gas';
    this.ambushReady = this.cfg.ambush;
    this.ambushUsed = false;
  }

  step(dt) {
    const f = this.f;
    if (this.kind === 'open' || f.over) return;
    // Rocks give cover when weaving or at mid/far range; gas slows enemy firing solutions
    this.inCover = this.kind === 'rocks' && (f.weaving || f.range !== 'near');
    if (this.kind === 'gas') {
      for (const s of f.foes) if (!s.gone && !s.flare) s.T = Math.max(0, s.T - dt * 0.06);
    }
    if (this.ambushReady && f.t > 4.0) this.ambushReady = false;
  }

  consumeAmbush() {
    if (!this.ambushReady) return false;
    this.ambushReady = false;
    this.ambushUsed = true;
    this.f.say('ambush', { terrain: this.kind });
    return true;
  }
}

// ---------- Fights with a goal: guard a convoy, stop a courier, hold out
export const GOAL_KINDS = {
  convoy: { id: 'convoy', name: 'Guard a convoy', targetTime: 35 },
  courier: { id: 'courier', name: 'Stop a courier', targetTime: 22 },
  holdout: { id: 'holdout', name: 'Hold out', targetTime: 40 },
};

export class GoalSystem {
  constructor(f, kind = 'convoy') {
    this.f = f;
    this.kind = GOAL_KINDS[kind] ? kind : 'convoy';
    this.cfg = GOAL_KINDS[this.kind];
    this.elapsed = 0;
    this.done = false;
    this.won = null;
    // Convoy: 2 allied freighters transiting to fold point
    this.convoy = this.kind === 'convoy'
      ? [{ name: 'Freighter I', hull: 120, full: 120, alive: true }, { name: 'Freighter II', hull: 120, full: 120, alive: true }]
      : [];
    // Courier: fast enemy ship spooling its fixed folder drive based strictly on its engine/ship size
    this.courierIdx = this.kind === 'courier' ? (f.foes[0]?.k ?? 1) : null;
    this.targetTime = this.kind === 'courier' ? _folderOf(f.s[this.courierIdx]) : this.cfg.targetTime;
  }

  get progress() { return Math.min(1, this.elapsed / Math.max(1, this.targetTime)); }

  step(dt) {
    const f = this.f;
    if (f.over || this.done) return;
    this.elapsed += dt;

    if (this.kind === 'convoy') {
      // Live enemies chip convoy unless player holds their attention
      const aliveFoes = f.foes.filter((s) => !s.gone).length;
      const aliveFreighters = this.convoy.filter((c) => c.alive);
      if (aliveFoes > 0 && aliveFreighters.length) {
        const tgt = aliveFreighters[0];
        const dps = aliveFoes * (f.plan?.order === 'screen' ? 1.1 : 2.1);
        tgt.hull -= dps * dt;
        if (tgt.hull <= 0) { tgt.hull = 0; tgt.alive = false; f.say('convoyloss', { name: tgt.name }); }
      }
      if (!this.convoy.some((c) => c.alive)) {
        this.done = true; this.won = false;
        f.over = { won: false, why: 'convoy_lost', t: f.t };
      } else if (this.elapsed >= this.targetTime || aliveFoes === 0) {
        this.done = true; this.won = true;
        f.over = { won: true, why: 'convoy_saved', t: f.t };
      }
    } else if (this.kind === 'courier') {
      const c = f.s[this.courierIdx];
      if (!c || c.gone) {
        this.done = true; this.won = true;
        f.over = { won: true, why: 'courier_stopped', t: f.t };
      } else if (this.elapsed >= this.targetTime) {
        this.done = true; this.won = false;
        f.over = { won: false, why: 'courier_escaped', t: f.t };
      }
    } else if (this.kind === 'holdout') {
      if (this.elapsed >= this.targetTime || !f.foes.some((s) => !s.gone)) {
        this.done = true; this.won = true;
        f.over = { won: true, why: 'held_out', t: f.t };
      }
    }
  }
}

// ---------- Step 11: The Run — Renown F E D C B A S (start D), Efficiency %, Port after 3, Rivals, Rare Elites
export const RENOWN_RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
export const PORT_EVERY = 3;

export function combatEfficiency({ hullFrac = 1, perfect = 0, strikes = 1, dodges = 0, struck = 0 } = {}) {
  const hullScore = Math.max(0, Math.min(1, hullFrac));
  const hitScore = strikes > 0 ? Math.min(1, perfect / Math.max(1, strikes)) : 0.5;
  const dodgeScore = (dodges + struck) > 0 ? Math.min(1, dodges / (dodges + struck)) : 1;
  return Math.round((hullScore * 0.45 + hitScore * 0.30 + dodgeScore * 0.25) * 100);
}

const RIVAL_NAMES = ['Capt. Vane', 'Cmdr. Orlov', 'Warden Kael', 'Broker Solis'];
const ELITE_NAMES = ['Obsidian Verdict', 'Pale Crown', 'Silent Dividend', 'Iron Psalm'];

export class CombatRun {
  constructor({ seed = 1, ownModel = 'exuPship2' } = {}) {
    this.seed = seed;
    this.z = (seed * 7919 + 13) % 2147483647 || 1;
    this.ownModel = ownModel;
    this.fightNo = 0;
    this.hullFrac = 1.0; // hull carried over across fights
    this.bounty = 0;
    this.renownIdx = RENOWN_RANKS.indexOf('D'); // ALWAYS start at D
    this.history = [];
    this.rivals = []; // 1-2 persistent rivals after paths have crossed
    this.atPort = false;
    this.portsVisited = 0;
    this.crew = createDefaultCrew(String(ownModel || 'exu').slice(0, 3), seed);
    this.inv = { plate: 0, parts: 0, modules: [] };
    this.lastEject = null;
  }

  toJSON() {
    return {
      seed: this.seed, z: this.z, ownModel: this.ownModel, fightNo: this.fightNo,
      hullFrac: this.hullFrac, bounty: this.bounty, renownIdx: this.renownIdx,
      history: this.history, rivals: this.rivals, atPort: this.atPort, portsVisited: this.portsVisited,
      crew: this.crew, inv: this.inv, lastEject: this.lastEject,
    };
  }

  static fromJSON(raw) {
    const r = new CombatRun({ seed: raw?.seed || 1, ownModel: raw?.ownModel || 'exuPship2' });
    if (raw && typeof raw === 'object') {
      r.z = Number(raw.z) || r.z;
      r.fightNo = Number(raw.fightNo) || 0;
      r.hullFrac = typeof raw.hullFrac === 'number' ? raw.hullFrac : 1.0;
      r.bounty = Number(raw.bounty) || 0;
      r.renownIdx = typeof raw.renownIdx === 'number' ? Math.max(0, Math.min(RENOWN_RANKS.length - 1, raw.renownIdx)) : r.renownIdx;
      r.history = Array.isArray(raw.history) ? raw.history : [];
      r.rivals = Array.isArray(raw.rivals) ? raw.rivals : [];
      r.atPort = !!raw.atPort;
      r.portsVisited = Number(raw.portsVisited) || 0;
      if (Array.isArray(raw.crew) && raw.crew.length) r.crew = raw.crew;
      if (raw.inv && typeof raw.inv === 'object') {
        r.inv = {
          plate: Number(raw.inv.plate) || 0,
          parts: Number(raw.inv.parts) || 0,
          modules: Array.isArray(raw.inv.modules) ? raw.inv.modules : [],
        };
      }
      if (raw.lastEject && typeof raw.lastEject === 'object') r.lastEject = raw.lastEject;
    }
    return r;
  }

  rng() { this.z = (this.z * 16807) % 2147483647; return this.z / 2147483647; }
  get renown() { return RENOWN_RANKS[this.renownIdx]; }

  // Generate next random fight (injecting rival after paths crossed, rare elite, terrain, optional goal)
  nextFight() {
    if (this.atPort) return { port: true, fightNo: this.fightNo, hullFrac: this.hullFrac, bounty: this.bounty, renown: this.renown };
    const n = this.fightNo + 1;
    const custom = randomCustom(() => this.rng());
    custom.own.model = this.ownModel;

    // Terrain roll: open / rocks / gas
    const rT = this.rng();
    const terrain = rT < 0.38 ? 'rocks' : rT < 0.72 ? 'gas' : 'open';

    // Goal roll (~50% of run fights have an objective: convoy / courier / holdout)
    const rG = this.rng();
    const goal = rG < 0.18 ? 'convoy' : rG < 0.36 ? 'courier' : rG < 0.52 ? 'holdout' : null;
    if (goal === 'courier' && custom.foes[0]) {
      // Put a fast corvette/frigate hull in the courier slot so its engine-size folder spool is genuinely swift
      const small = ROSTER.filter((x) => x.cls <= 2);
      if (small.length) custom.foes[0] = { model: small[Math.floor(this.rng() * small.length)].model, level: Math.max(4, Math.min(8, Math.round(custom.foes[0].level || 5))), does: 'runs' };
    }

    // Rare elite (~18% chance after fight 2)
    const isElite = n >= 3 && this.rng() < 0.18;
    const eliteName = isElite ? ELITE_NAMES[n % ELITE_NAMES.length] : null;
    if (isElite && custom.foes[0]) custom.foes[0].level = Math.min(10, (custom.foes[0].level || 5) + 3);

    // 1-2 Rivals return after paths have crossed (from fight 3 onward); put in slot 1 if slot 0 is elite so neither overwrites the other
    let rival = null;
    const activeRival = this.rivals.find((rv) => rv.alive && rv.lastSeen < n - 1);
    if (activeRival && n >= 3 && this.rng() < 0.55) {
      rival = activeRival;
      rival.lastSeen = n;
      const rSlot = isElite && custom.foes.length > 1 ? 1 : 0;
      if (rSlot === 0 && isElite) {
        custom.foes.push({ model: rival.model, level: Math.min(10, rival.level + 1), does: 'attack' });
      } else {
        custom.foes[rSlot] = { model: rival.model, level: Math.min(10, rival.level + 1), does: 'attack' };
      }
    }

    const reward = 250 + custom.foes.length * 110 + (isElite ? 450 : 0) + (rival ? 350 : 0);
    return {
      port: false, fightNo: n, custom, terrain, goal,
      isElite, eliteName, rival, reward,
      hullFrac: this.hullFrac, renown: this.renown,
    };
  }

  // Record fight outcome, update hull carry-over (never free-heal on goal failure!), bounties (including mercy offers & replacement fee), Efficiency %, Renown F..S, rivals, and port-after-3
  record(encounter, { won = true, hullFrac = 0.8, perfect = 2, strikes = 4, dodges = 2, struck = 0, mercyBounty = 0, mercyHonor = 0, shipLost = false, escapedFoe = null } = {}) {
    this.fightNo++;
    const eff = combatEfficiency({ hullFrac, perfect, strikes, dodges, struck });
    // Keep real remaining hull even when a goal fails; on true ship loss, deduct a replacement fee (50% bounty) + renown drop
    if (shipLost) {
      const fee = Math.round(this.bounty * 0.5);
      this.bounty = Math.max(0, this.bounty - fee);
      this.hullFrac = 1.0;
    } else {
      this.hullFrac = Math.max(0.05, Math.min(1, hullFrac));
    }

    if (won) {
      this.bounty += (encounter.reward || 300) + Math.max(0, mercyBounty);
      if (eff >= 75 || encounter.isElite || encounter.rival || mercyHonor > 0) this.renownIdx = Math.min(RENOWN_RANKS.length - 1, this.renownIdx + 1);
      if (encounter.rival) encounter.rival.alive = false;
    } else {
      this.bounty += Math.max(0, mercyBounty);
      this.renownIdx = Math.max(0, this.renownIdx - 1);
    }

    // Create 1-2 rivals after paths have crossed (surviving/escaped foe or memorable opponent on fights 1..4)
    if (this.rivals.length < 2 && (escapedFoe || this.fightNo === 1 || this.fightNo === 3)) {
      const src = escapedFoe || encounter.custom?.foes?.[0];
      if (src) {
        this.rivals.push({
          id: this.rivals.length + 1,
          name: RIVAL_NAMES[this.rivals.length % RIVAL_NAMES.length],
          model: src.model,
          fleet: String(src.model || '').slice(0, 3),
          level: Math.min(9, (src.level || 5) + 1),
          alive: true,
          lastSeen: this.fightNo,
        });
      }
    }

    // Port stop strictly after every 3 fights!
    this.atPort = this.fightNo % PORT_EVERY === 0;
    const entry = { fightNo: this.fightNo, won, eff, renown: this.renown, hullFrac: this.hullFrac, bounty: this.bounty, atPort: this.atPort };
    this.history.push(entry);
    return entry;
  }

  // Visit port after every 3 fights: repair ONLY the share of hull the player can pay for
  visitPort({ repair = true } = {}) {
    if (!this.atPort) return { ok: false };
    let spent = 0;
    if (repair && this.hullFrac < 1 && this.bounty > 0) {
      const fullCost = Math.round((1 - this.hullFrac) * 400);
      const spend = Math.min(this.bounty, fullCost);
      const gain = fullCost > 0 ? (1 - this.hullFrac) * (spend / fullCost) : 0;
      this.bounty -= spend;
      spent = spend;
      this.hullFrac = Math.min(1.0, this.hullFrac + gain);
    }
    // Port medical bay heals wounded crew even when hull is already full
    let healed = 0;
    for (const m of this.crew || []) {
      if (m.status === 'wounded') { m.status = 'fit'; m.woundedAt = null; healed++; }
    }
    this.portsVisited++;
    this.atPort = false;
    return { ok: true, spent, healed, hullFrac: this.hullFrac, bounty: this.bounty, portsVisited: this.portsVisited };
  }
}

void ROSTER; void FLEETS;
