// The crew of the own ship at work: three orders, one price each (test 4; ours, open to change). Pure, no picture. f.crew is there while f.how.crews
//   crew.rack → [{ id, name, good, on, says }]   crew.order(id) → true when they begin   crew.step(dt, w): w: the ship weaves   crew.now: { id, left, secs } or null   crew.rests: the work waits while he dodges
// A full hit loses the work, a new order takes the place of the old one. The work itself asks for nothing: no window, no second key
import { factors } from './lock-ships.js';
import { canRepairInBattle, repairRealTurret } from './lock-real.js';
import { moduleSummary, repairShipModule } from './lock-modules.js';
export const ORDERS = [
  { id: 'guns', name: 'Repair guns', secs: 8, says: '8 s. Slow turns and no break with A or D meanwhile' },
  { id: 'engines', name: 'Repair engines', secs: 8, says: '8 s. Guns load at half speed meanwhile' },
  { id: 'shield', name: 'Restore shield', secs: 5, says: '5 s for 40% of it. Your aim builds at half speed meanwhile' }];
export const CREW = { half: .5, back: .4 /* of the whole shield */, rest: 1.1 /* s that they hold on after a dodge */ };
export class Crew {
  constructor(f) { this.f = f; this.now = null; this.rests = 0; this.did = { guns: 0, engines: 0, shield: 0, lost: 0 }; }
  // does this order have anything to do? Only Battlecruisers and larger repair in battle
  needs(id) {
    const M = this.f.me; if (!canRepairInBattle(M)) return false;
    const modDmg = !!M.modSys?.mods?.some((m) => m.role === id && m.state === 1);
    const roleOut = M.modOut?.roles?.[id]?.output ?? 1;
    const clearableHurt = M.hurt.includes(id) && (!this.f.how.realModules || (!M.dead?.includes(id) && roleOut > .65));
    if (id === 'guns') {
      const gunTurDmg = !!M.real?.guns?.some((g) => g.hurt === 1);
      return modDmg || gunTurDmg || clearableHurt;
    }
    if (id !== 'shield') return modDmg || clearableHurt;
    return modDmg || (M.walls ? Object.values(M.walls).some((x) => x < M.top * .95) : M.sh < M.top * .95);
  }
  get rack() { return ORDERS.map((o) => ({ ...o, good: this.needs(o.id), on: this.now?.id === o.id })); }
  order(id) { const { f } = this, o = ORDERS.find((q) => q.id === id); if (!o || f.over || f.painting || !this.needs(id) || this.now?.id === id) return false; this.now = { id, left: o.secs, secs: o.secs }; f.say('order', { id }); return true; }
  pauses() { this.rests = CREW.rest; }
  loses() { if (!this.now) return; const { id } = this.now; this.now = null; this.did.lost++; this.f.say('spoiled', { id }); }
  // the price, while an order runs, also while the work waits: 'guns' costs turning, 'engines' loading, 'shield' the own solution
  get turn() { return this.now?.id === 'guns' ? CREW.half : 1; } get load() { return this.now?.id === 'engines' ? CREW.half : 1; } get grow() { return this.now?.id === 'shield' ? CREW.half : 1; }
  get waits() { return this.rests > 0; }
  step(dt, w = 0) {
    const N = this.now, { f } = this; if (w) this.rests = Math.max(this.rests, .15); else this.rests = Math.max(0, this.rests - dt); if (!N) return; if (!this.needs(N.id)) { this.now = null; return; } /* the shield is whole again without them */ if (this.waits) return; N.left -= dt; if (N.left > 0) return;
    const M = f.me; this.now = null; let didFix = false;
    if (N.id === 'shield') {
      M.gap = 0; const rMod = repairShipModule(M, 'shield'); if (M.modSys) M.modOut = moduleSummary(M);
      if (M.walls) for (const q of Object.keys(M.walls)) { if (M.walls[q] < M.top) didFix = true; M.walls[q] = Math.min(M.top, M.walls[q] + CREW.back * M.top); }
      else { if (M.sh < M.top) didFix = true; M.sh = Math.min(M.top, Math.max(0, M.sh) + CREW.back * M.top); }
      if (rMod) didFix = true;
    } else {
      if (repairShipModule(M, N.id)) didFix = true;
      if (N.id === 'guns' && repairRealTurret(M)) didFix = true;
      if (M.modSys) M.modOut = moduleSummary(M);
      const roleOut = M.modOut?.roles?.[N.id]?.output ?? 1;
      const stillDead = !!M.dead?.includes(N.id);
      if (!stillDead && (!f.how.realModules || roleOut > .65) && M.hurt.includes(N.id)) {
        M.hurt = M.hurt.filter((p) => p !== N.id);
        delete M.since[N.id];
        didFix = true;
      }
      M.x = factors({ ...M.has, hurt: M.hurt, dead: M.dead });
    }
    if (didFix) { this.did[N.id]++; f.say('mended', { id: N.id }); }
  }
}
// What a spectacular end does for his crew: for some seconds they solve and reload faster (the Maintainer, 2026-12-31: a boost to crew morale for such a kill, "starting only with 3 hits (low boost)", moderate with 6, huge with 8 or 9, and a disabled ship gives a low one). Samples, all in this one table. hits: from so many hits of the kill chain on. x: so much faster. secs: s of the player. They never add up: the stronger one counts
export const MORALE = [{ id: 'small', hits: 3, x: .1, secs: 15 }, { id: 'moderate', hits: 6, x: .2, secs: 30 }, { id: 'huge', hits: 8, x: .4, secs: 45 }];
export const moraleOf = (hits) => MORALE.findLast((m) => hits >= m.hits) || null;
// m: a row of the table. An equal one begins anew, a weaker one changes nothing while a stronger one lasts
export function lifts(f, m) { if (!m || f.practice || !f.law?.morale || f.morale && f.morale.x > m.x) return false; f.morale = { ...m, left: m.secs }; f.say('morale', { id: m.id, x: m.x, secs: m.secs }); return true; }
