// Job 16 Steps 1, 2, 3, 9: Fighters & Carriers, Radial Q Escort/Squadron Orders,
// Mercy & Flight, Faction Tactics, Pre-battle Slug Types, and the Single-Prompt Queue.
// Pure rules (no DOM, no Three.js). Every prompt represents a real moving object on its way
// to the ship, in the look of the ring, strictly ONE AT A TIME; a miss changes the fight and never ends it.
import { places } from './lock-cursor.js';

// ---------- Step 9: Pre-battle slug types (picked before battle like the 4 strong missiles)
export const SLUGS = [
  { id: 'standard', name: 'Standard', shield: 1.0, hull: 1.0, fighter: 1.0, short: 'Balanced rail slugs' },
  { id: 'sabot', name: 'Sabot', shield: .85, hull: 1.35, fighter: .8, short: 'Dense armor and bone penetrators' },
  { id: 'ion', name: 'Ion', shield: 1.4, hull: .85, fighter: 1.0, short: 'Heavy shield-drain rounds' },
  { id: 'flak', name: 'Flak', shield: .85, hull: .85, fighter: 2.4, short: 'Airburst rounds against fighters, pods, and cutters' },
];
export const slugOf = (id) => SLUGS.find((s) => s.id === id) || SLUGS[0];

// ---------- Step 9: Distinctive weapons & tactics per faction
export const FACTION_TACTICS = {
  exu: { style: 'broadside', solveMul: 1.0, rangePref: 'mid', boards: true, cutters: false, grabs: false, flanks: false },
  gfd: { style: 'missile_board', solveMul: 1.02, rangePref: 'mid', boards: true, cutters: false, grabs: false, flanks: false },
  jsn: { style: 'ambush_beam', solveMul: 1.08, rangePref: 'far', boards: false, cutters: false, grabs: false, flanks: true },
  cng: { style: 'sync_volley', solveMul: 1.06, rangePref: 'mid', boards: false, cutters: false, grabs: false, flanks: false },
  mma: { style: 'grab_bite', solveMul: .96, rangePref: 'near', boards: false, cutters: false, grabs: true, flanks: true },
  nmb: { style: 'ace_focus', solveMul: 1.15, rangePref: 'mid', boards: true, cutters: false, grabs: false, flanks: false },
  spc: { style: 'cutter_raid', solveMul: .94, rangePref: 'near', boards: true, cutters: true, grabs: false, flanks: true },
  uic: { style: 'shield_kite', solveMul: 1.05, rangePref: 'far', boards: false, cutters: false, grabs: false, flanks: false },
  asi: { style: 'precision_beam', solveMul: 1.12, rangePref: 'far', boards: false, cutters: false, grabs: false, flanks: false },
};
export const tacticOf = (fleet) => FACTION_TACTICS[fleet] || FACTION_TACTICS.exu;

// ---------- Step 2: Radial Q Escort & Squadron Orders (uses lock-cursor.js places() + ghost cursor)
export const Q_TOP = [
  { id: 'press', name: 'Press', says: 'Push forward and increase fire' },
  { id: 'hold', name: 'Hold', says: 'Hold formation and steady fire' },
  { id: 'break', name: 'Break off', says: 'Pull back to recover shields' },
];
export const Q_BOTTOM = [
  { id: 'focus', name: 'Focus my target', says: 'All escorts fire on your current target' },
  { id: 'flank', name: 'Flank', says: 'Swing wide for flank shots' },
  { id: 'screen', name: 'Screen me', says: 'Intercept fighters, pods, and tailing ships' },
];
export const Q_ORDERS = places(
  Q_TOP.map((o) => ({ ...o, good: true, qOrder: true })),
  Q_BOTTOM.map((o) => ({ ...o, good: true, qOrder: true })),
);
export const qChoices = (f) => {
  const cur = f.plan?.order || 'hold';
  return Q_ORDERS.map((o) => ({ ...o, on: o.id === cur }));
};

// ---------- Step 1: Fighters & Carriers
// Swarm in 2 groups, fighter shield holds ~3 s under fire, own guns & flak pick single fighters,
// ship rolls clear of passes, "the carrier itself is the weak point".
export const FIGHTER_CFG = {
  groups: 2,
  perGroup: 4,
  shieldSecs: 3.0,
  hp: 18,
  passTime: 4.5,
  damagePerFighter: 2.2,
  carrierWeakMul: 1.25,
};

export class FighterSwarm {
  constructor(f, carrierIdx, { groups = FIGHTER_CFG.groups, perGroup = FIGHTER_CFG.perGroup } = {}) {
    this.f = f;
    this.carrierIdx = carrierIdx;
    this.groups = [];
    this.fighters = [];
    let id = 1;
    for (let g = 0; g < groups; g++) {
      const members = [];
      for (let i = 0; i < perGroup; i++) {
        const craft = {
          id: id++, group: g, alive: true,
          shield: FIGHTER_CFG.shieldSecs, shieldMax: FIGHTER_CFG.shieldSecs,
          hp: FIGHTER_CFG.hp, maxHp: FIGHTER_CFG.hp,
          az: (g ? 1 : -1) * (0.45 + i * 0.14),
          dist: 2400 + g * 450 + i * 80,
        };
        members.push(craft);
        this.fighters.push(craft);
      }
      this.groups.push({ id: g, nextPass: 2.6 + g * 3.4, members, attacking: false, hitAt: null });
    }
    const carrier = f.s[carrierIdx];
    if (carrier) carrier.isCarrier = true;
    this.carrierLost = false;
    this.scattered = false;
  }
  get alive() { return this.fighters.filter((c) => c.alive); }
  get aliveGroups() { return this.groups.filter((g) => g.members.some((c) => c.alive)); }

  // Own guns & flak pick off single fighters; fighter shield holds ~3 s before hull takes fire
  hitSingle(dps, dt, { flak = false } = {}) {
    const target = this.alive[0];
    if (!target) return null;
    const mul = flak ? slugOf('flak').fighter : 1.0;
    const eff = dps * mul;
    if (target.shield > 0) {
      // Fighter shield holds ~3.0 s under nominal point-defense fire (flak strips faster, never double-multiplied)
      const drain = dt * Math.max(0.5, Math.min(1.4, eff / 18));
      target.shield = Math.max(0, target.shield - drain);
      return { id: target.id, shield: target.shield, killed: false };
    }
    target.hp -= eff * dt;
    if (target.hp <= 0) {
      target.alive = false;
      this.f.say('fighterkill', { id: target.id, group: target.group, left: this.alive.length });
      return { id: target.id, shield: 0, killed: true };
    }
    return { id: target.id, shield: 0, killed: false };
  }

  step(dt, plan) {
    const f = this.f;
    const carrier = f.s[this.carrierIdx];
    // "the carrier itself is the weak point": losing the carrier scatters/strands remaining fighters
    if (!carrier || carrier.gone) {
      if (!this.carrierLost) {
        this.carrierLost = true;
        this.scattered = true;
        for (const c of this.fighters) { if (c.alive) c.dist += 1800; }
        f.say('carrierdown', { k: this.carrierIdx, scattered: this.alive.length });
      }
      return;
    }
    // Own guns / escorts screening / flak passively engage single fighters (flak multiplier applied strictly once inside hitSingle)
    const flak = slugOf(plan.slug).id === 'flak';
    const screenBonus = plan.order === 'screen' && f.mates.some((m) => !m.gone) ? 1.6 : 1.0;
    const pdDps = (f.me.real ? Math.max(12, f.me.real.guns.filter((g) => g.hurt < 2).length * 1.4) : 14) * screenBonus;
    if (this.alive.length) this.hitSingle(pdDps, dt, { flak });

    // Two fighter groups stage alternating attack passes through the single-prompt queue
    for (const grp of this.groups) {
      const live = grp.members.filter((c) => c.alive);
      if (!live.length) continue;
      for (const c of live) c.dist = Math.max(320, c.dist - dt * 160);
      grp.nextPass -= dt;
      if (grp.nextPass <= 0 && !plan.busyPrompt) {
        grp.nextPass = FIGHTER_CFG.passTime + grp.id * 1.4;
        const n = live.length;
        plan.enqueue({
          kind: 'fighters',
          from: this.carrierIdx,
          group: grp.id,
          count: n,
          label: `FIGHTERS ×${n}`,
          key: 'Right',
          dur: 1.5,
          onCounter: () => {
            // Ship rolls clear; flak/guns pick off a fighter on a clean roll
            this.hitSingle(45, 0.5, { flak: true });
            f.say('rollclear', { group: grp.id, left: this.alive.length });
          },
          onMiss: () => {
            // Miss changes the fight (shield/hull chip + heat) and NEVER ends it
            const dmg = Math.round(n * FIGHTER_CFG.damagePerFighter);
            plan.chipPlayer(dmg, 'fighters');
          },
        });
      }
    }
  }
}

// ---------- Step 3: Mercy & Flight (losing enemies flee or hail for mercy with an offer)
export const MERCY_OFFERS = [
  { id: 'bounty', label: 'Transfer 450 cr & cargo manifest', bounty: 450, heal: 0 },
  { id: 'parts', label: 'Jettison repair plates (+12% hull)', bounty: 200, heal: 0.12 },
  { id: 'intel', label: 'Broadcast sector codes (+300 cr, truce)', bounty: 300, heal: 0 },
];
export const MERCY_TIMEOUT = 8.0; // s before an unanswered hail expires as a refusal so the queue never freezes

export class MercySystem {
  constructor(f) {
    this.f = f;
    this.hail = null; // { k, name, fleet, offer, t, deadline }
    this.decided = new Map(); // k -> 'flee' | 'hail' (decided once on crossing 28% hull)
    this.handled = new Set();
    this.fleeing = new Map(); // k -> { spool, total }
    this.spared = [];
    this.offersTaken = [];
  }

  step(dt, plan, folderTimeFn = null) {
    const f = this.f;
    if (f.practice || f.over) return;
    // Expire unanswered hail after MERCY_TIMEOUT seconds as a refusal so queue resumes cleanly
    if (this.hail) {
      if (f.s[this.hail.k]?.gone) this.hail = null;
      else if (f.t >= this.hail.deadline) this.decide('refuse');
    }
    // Advance folder timers for fleeing foes so losing enemies actually fold out of the battle
    for (const [k, fl] of [...this.fleeing.entries()]) {
      const s = f.s[k];
      if (!s || s.gone) { this.fleeing.delete(k); continue; }
      fl.spool += dt;
      if (fl.spool >= fl.total) {
        this.fleeing.delete(k);
        if (f.ends) f.ends(s, 'adrift'); else { s.gone = true; s.adrift = true; }
        f.say('foefled', { k, name: s.name });
      }
    }
    for (const s of f.foes) {
      if (s.gone || this.handled.has(s.k) || s.fleet === 'asi' || s.fleet === 'cng' || s.fleet === 'mma') continue;
      const ratio = s.hull / Math.max(1, s.full);
      if (ratio > 0.28) continue;
      // Decide flee vs hail ONCE per foe when it crosses 28% hull
      if (!this.decided.has(s.k)) {
        const flees = (s.k % 3 === 0) && f.foes.length > 1;
        this.decided.set(s.k, flees ? 'flee' : 'hail');
      }
      if (this.decided.get(s.k) === 'flee') {
        this.handled.add(s.k);
        const total = folderTimeFn ? folderTimeFn(s) : 24;
        this.fleeing.set(s.k, { spool: 0, total });
        s.does = 'runs';
        f.say('foeflees', { k: s.k, name: s.name, total });
      } else if (!this.hail && !plan?.busyPrompt) {
        // Strictly one prompt at a time: hold the hail until no object prompt / Reach grab is active
        this.handled.add(s.k);
        const offer = MERCY_OFFERS[s.k % MERCY_OFFERS.length];
        this.hail = { k: s.k, name: s.name, fleet: s.fleet, offer, t: f.t, deadline: f.t + MERCY_TIMEOUT };
        f.say('mercyhail', { k: s.k, name: s.name, offer });
      }
    }
  }

  // Player picks: 'accept' (spare + honor renown bonus), 'refuse' (desperate buff), or 'offer' (credits/hull)
  decide(choice) {
    const h = this.hail;
    if (!h) return null;
    const f = this.f, s = f.s[h.k];
    this.hail = null;
    if (!s || s.gone) return null;
    if (choice === 'accept') {
      s.spared = true;
      this.spared.push({ k: s.k, name: s.name, fleet: s.fleet, honor: true });
      if (f.ends) f.ends(s, 'adrift'); else { s.gone = true; s.adrift = true; }
      f.say('mercy', { choice: 'accept', k: s.k, name: s.name, honor: true });
      return { choice: 'accept', k: s.k, bounty: 0, honor: true };
    }
    if (choice === 'offer') {
      s.spared = true;
      if (h.offer.heal > 0) f.me.hull = Math.min(f.me.full, f.me.hull + Math.round(f.me.full * h.offer.heal));
      this.offersTaken.push({ k: s.k, name: s.name, offer: h.offer });
      if (f.ends) f.ends(s, 'adrift'); else { s.gone = true; s.adrift = true; }
      f.say('mercy', { choice: 'offer', k: s.k, name: s.name, bounty: h.offer.bounty });
      return { choice: 'offer', k: s.k, bounty: h.offer.bounty, heal: h.offer.heal };
    }
    // refuse: enemy fights desperately with faster lock & harder shots
    s.desperate = true;
    s.harm = Math.round((s.harm || 18) * 1.15);
    f.say('mercy', { choice: 'refuse', k: s.k, name: s.name });
    return { choice: 'refuse', k: s.k, bounty: 0 };
  }
}
