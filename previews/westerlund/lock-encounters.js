// Job 16 Steps 4, 5, 6, 7: The Chase (both ways, fixed folder spool by engine size, hazards),
// Boarding (both ways, NEVER on Congress/ASI/Reach), Reach Grab/Pull/Bite, Guild Cutters,
// and the unified Single-Prompt CombatPlan coordinator wired into Fight.
// Pure rules (no DOM, no Three.js). Every prompt is a real moving object on its way to the ship,
// strictly ONE AT A TIME; a miss changes the fight and never ends it.
import { classOfLen } from './lock-real.js';
import { FighterSwarm, MercySystem, Q_TOP, Q_BOTTOM, slugOf, tacticOf } from './lock-plan.js';
import { TerrainSystem, GoalSystem } from './lock-run.js';

// ---------- Step 4: Fixed folder spool time strictly by engine/ship size (smaller is faster; flying never changes it!)
export const FOLDER_SPOOL = [18, 22, 30, 40, 52, 65, 78]; // by class index 0..6 (Corvette..Sovereign)
export const folderTimeOf = (ship) => FOLDER_SPOOL[Math.max(0, Math.min(FOLDER_SPOOL.length - 1, classOfLen(ship?.len || 400)))];

// ---------- Step 5: Boarding eligibility (NEVER on Congress, ASI, or Reach)
export const NO_BOARD_FLEETS = new Set(['cng', 'asi', 'mma']);
export const canBoardFleet = (fleet) => !NO_BOARD_FLEETS.has(String(fleet || '').toLowerCase());

// ---------- Step 4: The Chase (both ways: 'hunt' enemy fleeing, or 'flee' player escaping)
export class ChaseSystem {
  constructor(f, mode = 'hunt') {
    this.f = f;
    this.mode = mode === 'flee' ? 'flee' : 'hunt';
    this.runner = this.mode === 'flee' ? f.me : f.foes[0];
    // Fixed purely by engine/ship size; NOTHING in flying changes spoolTotal or spool rate!
    this.spoolTotal = folderTimeOf(this.runner);
    this.spool = 0;
    this.folded = false;
    this.hazards = [
      { kind: 'mine', at: this.spoolTotal * 0.20, label: 'MINE', key: 'Right', done: false },
      { kind: 'trap', at: this.spoolTotal * 0.42, label: 'SNARE TRAP', key: 'Right', done: false },
      { kind: 'wreck', at: this.spoolTotal * 0.64, label: 'WRECK COVER', key: 'W', done: false },
      { kind: 'ambush', at: this.spoolTotal * 0.84, label: 'AMBUSH', key: 'Right', done: false },
    ];
    this.canShoot = true;
    this.hazardsCleared = 0;
  }

  get progress() { return Math.min(1, this.spool / Math.max(1, this.spoolTotal)); }

  step(dt, plan) {
    const f = this.f;
    if (f.over || this.folded) return;
    if (this.mode === 'hunt' && (!this.runner || this.runner.gone)) return;
    // Folder spool advances strictly by real dt — flying, dodging, weaving, or boosting NEVER changes it!
    this.spool += dt;
    this.canShoot = !plan.terrain?.inWreck && f.range !== 'far';

    for (const h of this.hazards) {
      if (h.done || this.spool < h.at) continue;
      if (plan.busyPrompt) continue; // strictly one prompt at a time (including mercy hails)
      h.done = true;
      plan.enqueue({
        kind: h.kind,
        label: h.label,
        key: h.key,
        dur: 1.7,
        onCounter: () => {
          this.hazardsCleared++;
          f.say('chaseclear', { kind: h.kind });
        },
        onMiss: () => {
          if (h.kind === 'mine') plan.chipPlayer(18, 'mine');
          else if (h.kind === 'trap') { f.me.heat = Math.min(92, f.me.heat + 22); plan.chipPlayer(8, 'trap'); }
          else if (h.kind === 'ambush') plan.chipPlayer(14, 'ambush');
          else plan.chipPlayer(6, 'wreck');
        },
      });
    }

    if (this.spool >= this.spoolTotal) {
      this.folded = true;
      if (this.mode === 'flee') {
        f.over = { won: true, why: 'folded', t: f.t };
        f.say('folded', { who: 'me', t: f.t });
      } else {
        if (this.runner) this.runner.gone = true;
        f.over = { won: false, why: 'escaped', t: f.t };
        f.say('folded', { who: 'foe', k: this.runner?.k, t: f.t });
      }
    }
  }
}

// ---------- Step 5: Boarding (both ways, never on Congress, ASI, or Reach)
export class BoardingSystem {
  constructor(f) {
    this.f = f;
    this.nextEnemyPod = 6.5;
    this.playerPods = [];
    this.podsLeft = 3;
    this.podReadyAt = 0;
    this.enemyBoardedCount = 0;
    this.captured = [];
  }

  // Player launches a boarding pod at target ship s (blocked on CNG, ASI, MMA; 1 in flight, cooldown, limited supply!)
  launchPlayerPod(k) {
    const f = this.f, s = f.s[k];
    if (!s || s.gone || s.mate) return { ok: false, why: 'target' };
    if (!canBoardFleet(s.fleet)) {
      f.say('noboard', { k, fleet: s.fleet, why: 'forbidden' });
      return { ok: false, why: 'forbidden' };
    }
    if (s.sh > 5) {
      f.say('noboard', { k, fleet: s.fleet, why: 'shield' });
      return { ok: false, why: 'shield' };
    }
    if (this.podsLeft <= 0) {
      f.say('noboard', { k, fleet: s.fleet, why: 'empty' });
      return { ok: false, why: 'empty' };
    }
    if (this.playerPods.some((p) => !p.done)) {
      f.say('noboard', { k, fleet: s.fleet, why: 'inflight' });
      return { ok: false, why: 'inflight' };
    }
    if (f.t < this.podReadyAt) {
      f.say('noboard', { k, fleet: s.fleet, why: 'cooldown' });
      return { ok: false, why: 'cooldown' };
    }
    this.podsLeft--;
    this.podReadyAt = f.t + 5.0;
    const pod = { k, land: f.t + 2.2, done: false };
    this.playerPods.push(pod);
    f.say('boardlaunch', { by: 0, to: k, left: this.podsLeft });
    return { ok: true, land: pod.land, left: this.podsLeft };
  }

  step(dt, plan) {
    const f = this.f;
    if (f.over || f.practice) return;
    // Resolve player boarding pods
    for (const p of this.playerPods) {
      if (p.done || f.t < p.land) continue;
      p.done = true;
      const s = f.s[p.k];
      if (!s || s.gone) continue;
      s.boarded = (s.boarded || 0) + 1;
      s.T = 0; s.flare = null;
      const weakened = s.hull < s.full * 0.60;
      const crewHurt = s.hurt.includes('crew');
      if (weakened && (s.boarded >= 1 && crewHurt || s.hull < s.full * 0.50 || s.boarded >= 2)) {
        s.captured = true;
        this.captured.push(s.k);
        if (f.ends) f.ends(s, 'adrift'); else { s.gone = true; s.adrift = true; }
        f.say('captured', { k: s.k, name: s.name });
      } else {
        if (f.wreck) f.wreck(s, 'crew'); else if (!s.hurt.includes('crew')) s.hurt.push('crew');
        f.say('boardhit', { by: 0, to: s.k });
      }
    }
    // Enemy boarding pods (only from boarding-capable factions, NEVER targeting CNG/ASI/MMA)
    if (!canBoardFleet(f.me.fleet)) return;
    const boarder = f.foes.find((s) => !s.gone && canBoardFleet(s.fleet) && tacticOf(s.fleet).boards);
    if (!boarder) return;
    this.nextEnemyPod -= dt;
    if (this.nextEnemyPod <= 0 && !plan.busyPrompt) {
      this.nextEnemyPod = 11.0;
      plan.enqueue({
        kind: 'boarding',
        from: boarder.k,
        label: 'BOARDING POD',
        key: 'Right',
        dur: 1.9,
        onCounter: () => { f.say('poddown', { from: boarder.k }); },
        onMiss: () => {
          // Miss changes the fight (marine fight damages crew/heat via f.wreck), NEVER ends it
          this.enemyBoardedCount++;
          f.me.heat = Math.min(90, f.me.heat + 16);
          if (f.wreck && !f.me.hurt.includes('crew')) f.wreck(f.me, 'crew');
          plan.chipPlayer(10, 'boarding');
          f.say('boarded', { from: boarder.k, count: this.enemyBoardedCount });
        },
      });
    }
  }
}

// ---------- Step 6: Perdition's Reach — grabs, pulls, and bites
export class ReachGrabSystem {
  constructor(f) {
    this.f = f;
    this.nextAttempt = 4.0;
    this.state = 'idle'; // 'idle' | 'grabbed' | 'pulling'
    this.holdTime = 0;
    this.grabber = null;
    this.bites = 0;
  }

  breakFree() {
    if (this.state === 'idle') return false;
    const k = this.grabber;
    this.state = 'idle'; this.holdTime = 0; this.grabber = null;
    this.f.say('reachfree', { k });
    return true;
  }

  step(dt, plan) {
    const f = this.f;
    if (f.over || f.practice) return;
    const reach = f.foes.find((s) => !s.gone && (s.fleet === 'mma' || s.bone));
    if (!reach) { this.breakFree(); return; }

    if (this.state !== 'idle') {
      if (f.s[this.grabber]?.gone) { this.breakFree(); return; }
      this.holdTime += dt;
      // Pull phase reels player closer to 'near'
      if (this.holdTime > 1.2 && this.state === 'grabbed') {
        this.state = 'pulling';
        f.range = 'near';
        f.say('reachpull', { k: this.grabber });
      }
      // Bite phase chews hull every ~2.2s (never instant-loss!)
      if (this.holdTime >= 2.6) {
        this.holdTime = 0.6;
        this.bites++;
        plan.chipPlayer(14, 'reachbite');
        f.say('reachbite', { k: this.grabber, bites: this.bites });
      }
      return;
    }

    this.nextAttempt -= dt;
    if (this.nextAttempt <= 0 && !plan.busyPrompt) {
      this.nextAttempt = 9.0;
      plan.enqueue({
        kind: 'reachgrab',
        from: reach.k,
        label: 'REACH TETHER',
        key: 'Right',
        dur: 1.7,
        onCounter: () => { f.say('reachcut', { k: reach.k }); },
        onMiss: () => {
          this.state = 'grabbed';
          this.grabber = reach.k;
          this.holdTime = 0;
          f.say('reachgrab', { k: reach.k });
        },
      });
    }
  }
}

// ---------- Step 7: Guild Cutters take parts off a crippled ship in battle
export class GuildCutterSystem {
  constructor(f) {
    this.f = f;
    this.nextRun = 3.5;
    this.partsTaken = [];
  }

  step(dt, plan) {
    const f = this.f;
    if (f.over || f.practice) return;
    const guild = f.foes.find((s) => !s.gone && s.fleet === 'spc');
    if (!guild) return;
    // Cutters launch whenever a ship (player or enemy) is crippled (< 65% hull or hurt part)
    const crippledPlayer = f.me.hull < f.me.full * 0.65 || f.me.hurt.length > 0;
    const crippledOther = f.foes.find((s) => !s.gone && s.k !== guild.k && (s.hull < s.full * 0.65 || s.hurt.length > 0));
    if (!crippledPlayer && !crippledOther) return;

    this.nextRun -= dt;
    if (this.nextRun <= 0 && !plan.busyPrompt) {
      this.nextRun = 8.5;
      if (crippledPlayer) {
        plan.enqueue({
          kind: 'cutters',
          from: guild.k,
          label: 'GUILD CUTTERS',
          key: 'Right',
          dur: 1.7,
          onCounter: () => { f.say('cutterdown', { from: guild.k }); },
          onMiss: () => {
            const pool = ['sensors', 'engines', 'guns'].filter((p) => !f.me.hurt.includes(p));
            const part = pool[0] || 'plating';
            // Route through f.wreck() so s.x factors genuinely degrade!
            if (part !== 'plating') { if (f.wreck) f.wreck(f.me, part); else f.me.hurt.push(part); }
            this.partsTaken.push({ k: 0, part, by: guild.k });
            plan.chipPlayer(9, 'cutters');
            f.say('partcut', { k: 0, part, by: guild.k });
          },
        });
      } else if (crippledOther) {
        const part = ['engines', 'guns', 'sensors'].find((p) => !crippledOther.hurt.includes(p)) || 'plating';
        if (part !== 'plating') { if (f.wreck) f.wreck(crippledOther, part); else crippledOther.hurt.push(part); }
        this.partsTaken.push({ k: crippledOther.k, part, by: guild.k });
        f.say('partcut', { k: crippledOther.k, part, by: guild.k });
      }
    }
  }
}

// ---------- Unified CombatPlan Coordinator attached to Fight (f.plan)
export class CombatPlan {
  constructor(f, opts = {}) {
    this.f = f;
    this.slug = slugOf(opts.slug || f.how?.slug || 'standard').id;
    this.order = 'hold';
    this.prompt = null; // strictly ONE active prompt at a time (real approaching object)
    this.promptsHandled = 0;
    this.promptsMissed = 0;

    // Step 9: Apply distinctive faction tactics on enemy ships (flanks & preferred engagement role)
    for (const s of f.foes) {
      const tac = tacticOf(s.fleet);
      s.tactic = tac.style;
      if (tac.flanks && !s.does) s.does = 'flanks';
      s.solveMul = tac.solveMul;
      s.rangePref = tac.rangePref;
    }

    // Step 1: Fighters & carriers
    const carrierIdx = opts.carrierIdx ?? f.foes.findIndex((s) => s.len >= 900 || opts.fighters);
    this.fighters = (opts.fighters || f.how?.fighters) && carrierIdx >= 0
      ? new FighterSwarm(f, f.foes[carrierIdx].k)
      : null;

    // Step 3: Mercy & flight
    this.mercy = new MercySystem(f);

    // Step 4: The chase (both ways)
    const chaseMode = opts.chase || f.how?.chase || null;
    this.chase = chaseMode ? new ChaseSystem(f, chaseMode) : null;

    // Step 5: Boarding (both ways, never on CNG/ASI/MMA)
    this.boarding = new BoardingSystem(f);

    // Step 6: Perdition's Reach grab/pull/bite
    this.reach = new ReachGrabSystem(f);

    // Step 7: Spacers Guild cutters
    this.cutters = new GuildCutterSystem(f);

    // Step 11: Terrain (rocks / gas) & Mission Goals (convoy / courier / holdout)
    this.terrain = new TerrainSystem(f, opts.terrain || f.how?.terrain || 'open');
    const goalKind = opts.goal || f.how?.goal || null;
    this.goal = goalKind ? new GoalSystem(f, goalKind) : null;
  }

  get busyPrompt() { return !!this.prompt || !!this.mercy.hail || this.reach.state !== 'idle'; }

  // Strictly one prompt at a time — real moving object approaching the ship (waits if mercy hail or Reach grab is active)
  enqueue(p) {
    if (this.busyPrompt) return false;
    const t0 = this.f.t;
    this.prompt = {
      ...p,
      t0,
      hit: t0 + (p.dur || 1.6),
      progress: 0,
      resolved: false,
    };
    this.f.say('prompt', { kind: p.kind, label: p.label, key: p.key, from: p.from ?? null, hit: this.prompt.hit });
    return true;
  }

  // Player counters the active prompt (dodge/roll/flak/burn/cover W)
  counter(via = 'dodge') {
    const p = this.prompt;
    if (p && !p.resolved) {
      const keyOk = (p.key === 'W' && via === 'cover') || (p.key !== 'W' && via !== 'cover');
      if (keyOk) {
        p.resolved = true;
        this.prompt = null;
        this.promptsHandled++;
        p.onCounter?.(via);
        this.f.say('promptclear', { kind: p.kind, via });
        return true;
      }
    }
    // Also break free from an active Reach grab on dodge/burn
    if (via !== 'cover' && this.reach.state !== 'idle') return this.reach.breakFree();
    return false;
  }

  // Incoming damage multiplier from terrain cover (rocks OR gas nebula)
  coverMul() { return (this.terrain?.inCover || this.terrain?.inGas) ? this.terrain.cfg.coverMul : 1.0; }

  // Enemy firing-solution speed multiplier from faction tactics + desperate mercy refusal + gas/rocks terrain + press order
  enemySolveMul(s) {
    const fMul = s?.solveMul ?? tacticOf(s?.fleet).solveMul;
    const tMul = this.terrain?.cfg?.lockMul ?? 1.0;
    const pressMul = this.order === 'press' ? 1.08 : this.order === 'break' ? 0.92 : 1.0;
    const despMul = s?.desperate ? 1.18 : 1.0;
    return fMul * tMul * pressMul * despMul;
  }

  // A missed prompt changes the fight (chips shields/hull) and NEVER ends it (hull floor >= 1)
  chipPlayer(dmg, why) {
    const m = this.f.me;
    if (m.sh > 0) {
      const soak = Math.min(m.sh, dmg);
      m.sh -= soak;
      dmg -= soak;
    }
    if (dmg > 0) m.hull = Math.max(1, m.hull - dmg);
    m.hit = this.f.t;
    this.f.say('promptmiss', { why, hull: m.hull });
  }

  // Step 2: Issue a radial Q escort/squadron order (all 6 have real gameplay effects!)
  setOrder(id) {
    const valid = [...Q_TOP, ...Q_BOTTOM].some((o) => o.id === id);
    if (!valid) return false;
    this.order = id;
    const f = this.f;
    for (const m of f.mates) {
      if (m.gone) continue;
      m.flanking = id === 'flank';
      if (id === 'focus') m.target = f.cur;
      else if (id === 'flank') {
        m.target = f.cur;
        m.way?.slide?.([Math.cos(m.k) * 280, 0, Math.sin(m.k) * 280], f.t, 1.4, 3);
      } else if (id === 'break') {
        m.recover = f.t + 5;
        m.sh = Math.min(m.top, m.sh + m.top * 0.15);
      } else if (id === 'press') {
        m.gun = Math.min(m.gun || 3, 1.2);
      }
    }
    f.say('qorder', { id });
    return true;
  }

  // Damage multiplier from pre-battle slug choice + continuous escort press/flank bonus + carrier weak point + terrain ambush
  slugMultiplier(target, hitShield, fromMate = false) {
    const s = slugOf(this.slug);
    let mul = hitShield ? s.shield : s.hull;
    if (fromMate && this.order === 'flank') mul *= 1.35;
    if (fromMate && this.order === 'press') mul *= 1.22;
    if (target?.isCarrier) mul *= 1.25;
    if (this.terrain?.ambushReady) mul *= 1.3;
    return mul;
  }

  step(dt) {
    const f = this.f;
    if (f.over) return;
    // Update single active prompt object
    if (this.prompt) {
      const p = this.prompt;
      p.progress = Math.min(1, (f.t - p.t0) / Math.max(0.1, p.hit - p.t0));
      if (f.t >= p.hit && !p.resolved) {
        p.resolved = true;
        this.prompt = null;
        this.promptsMissed++;
        p.onMiss?.();
      }
    }
    // Apply continuous escort Q-order effects
    if (this.order === 'break') {
      for (const m of f.mates) if (!m.gone) m.sh = Math.min(m.top, m.sh + m.top * 0.06 * dt);
    } else if (this.order === 'press') {
      for (const m of f.mates) if (!m.gone && m.gun > 0) m.gun = Math.max(0, m.gun - dt * 0.25);
    }
    // Step all subsystems
    this.terrain.step(dt);
    this.fighters?.step(dt, this);
    this.mercy.step(dt, this, folderTimeOf);
    this.chase?.step(dt, this);
    this.boarding.step(dt, this);
    this.reach.step(dt, this);
    this.cutters.step(dt, this);
    this.goal?.step(dt, this);
  }
}
