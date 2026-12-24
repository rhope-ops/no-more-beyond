// The fight: one duel in turns of 10 s, playable. The rules are in field-battle.js (battle.js with places, rocks and sight). This file joins them to the stage (show-field-kit.js) and to the panel (show-field-view.js).
// The page plays the turn while the rules calculate it, tick by tick. The other captain plans with plan() and the habit of its faction, from what its own ship can see.
import { Film, Stage, V } from './show-field-kit.js';
import { Panel } from './show-field-view.js';
import { match, outfit, placeOf, options, toll } from './field-battle.js';
import { Melee, shipOrders, fightDanger } from './melee.js';
import { obey, instead, says as loyalSays } from './loyal.js';
import { signs, forecast, eyes, sight, contacts } from './sight.js';
import { offers } from './adrift.js';
import { block, world, hide, step as stepOut, shadow, middle } from './field.js';
import { clearAt, route, surge, highest } from './field-move.js';
import { MOVE, COUCH } from './field-data.js';
import { shipFrom } from './shipdata.js';
import { TICK } from './battle.js';
import { defenses, TRIALS, autoOrders, fleeOrders, jump, trial as sample, add, empty, range, heat, NEV, asked } from './play-choice.js';
import { Eyes, ARMS, keep, orders as strikeList, onTarget, split, join, budget, late, guess, best, scans } from './play-plan.js';
import { FAC } from './show-charts-kit.js';
import { FightEar } from './sound-fight.js';

const RATE = 1.5, WAIT = 9, AGAIN = 45, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sec = (t) => `${t.toFixed(1)} s`, km = (d) => `${(d / 1000).toFixed(1)} km`, pause = () => new Promise((r) => setTimeout(r, 0)), P3 = V();
const NOTE = { auto: 'The crew fights alone. Press C to take command.', flee: 'Your ship runs. Press C to take command.' }, SIZE = ['frigate', 'cruiser', 'battleship', 'Sovereign'], WHO = { exu: 'Union', spc: 'Spacer', jsn: 'Jovian', nmb: 'Corporation', gfd: 'Federation', uic: 'Combine', asi: 'ASI', mma: 'Reach', cng: 'Congress', xft: 'Xenoform' };
const GROUPS = [['rail', 'Railguns', (p) => p.arm === 'rail'], ['beams', 'Laser', (p) => p.kind === 'gun' && p.arm !== 'rail'], ['cells', 'Missile cells', (p) => p.kind === 'missiles'], ['flak', 'Point defence', (p) => p.kind === 'flak'], ['shield', 'Shield', (p) => p.kind === 'shield'], ['bridge', 'Bridge', (p) => p.kind === 'bridge'], ['reactor', 'Reactor', (p) => p.kind === 'reactor'], ['battery', 'Battery', (p) => p.kind === 'battery'], ['folder', 'Folder engine', (p) => p.kind === 'folder'], ['relay', 'Relays', (p) => p.kind === 'relay'], ['drive', 'Drives', (p) => p.kind === 'drive']];
const NAMES = { rail: 'Railguns', laser: 'Laser', lance: 'Heat lance', beam: 'Particle beam', emp: 'Pulse', missiles: 'Missiles' }, ARM = new Set(ARMS), HAMMER = new Set(['rail', 'laser', 'lance']) /* what breaks a rock */, copy = (x) => JSON.parse(JSON.stringify(x));
const GUARDS = [ // [order, name, price in a few words, what it does]
  ['dodge', 'Dodge', 'propellant, guns wait', 'For 4 s slugs land beside their aim. Your guns wait, then the jets rest 20 s. Use it when the shield is off'], ['roll', 'Roll', 'battery', 'Each hit meets fresh plate, and your own guns spread wider'],
  ['overcharge', 'Overcharge', 'gun charge', 'The shield takes 50% more for 5 s. If it fails, it stays off longer'], ['barrage', 'Flak barrage', '20 s empty', 'The flak fires 2.5 times faster for 6 s, then it must load'],
  ['decoy', 'Decoys', 'guns silent 6 s', 'About half of the missiles follow the decoys'], ['sand', 'Sand', 'your light too', 'A cloud takes three quarters of all light for 8 s'],
  ['vent', 'Vent heat', 'coolant, one time', 'Most of the heat goes at once. Later it cools less well'], ['drop', 'Shield down', 'no shield', 'It cools without a load. Shield up brings it back'],
  ['raise', 'Shield up', 'free', 'A shield that you took down comes back'], ['seal', 'Seal the doors', 'free', 'Boarders come forward slowly']], GUARD = new Set(GUARDS.map((g) => g[0]));
const BIG = [[/reactor breaches/, 'reactor breaks open.', true], [/magazine explodes/, 'missiles explode on board.', true], [/(hull|bow|stern) breaks/, 'ship breaks apart.', false]];
const HIGH = 100, MOVES = { hold: 'Stay', hide: 'Hide', out: 'Step out', over: 'Over it', under: 'Under it', hex: 'Go to this place', near: 'Go closer', far: 'Go away', flee: 'Break off' };

// plain ship data from the model on the page, so the rules hit what you see
const hull = (id, name, u) => shipFrom({ id, name, fleet: u.spec.fleet, len: u.len, mods: u.spec.units.flatMap((q, i) => q.mods.map((m, k) => ({ name: m.m.name, p: [m.m.p.x, m.m.p.y, m.m.p.z], r: m.m.r, sim: [i, k] }))), folder: u.marks.folder, spec: u.spec });

class Fight {
  constructor(ctx, id, own = null) { Object.assign(this, { ctx, id, own, place: placeOf(id), mode: 'plan', idle: 0, touched: false, games: 0, clock: 0, acc: 0, hold: 0, who: 0, lines: [], sel: 0, last: 0, stamp: 0, cost: { rules: [], frame: [] } }); this.ear = new FightEar(); this.film = new Film(ctx, { sky: this.place.sky, sun: 1.05, fill: 1.15, fov: 38 }); }
  async load() {
    const names = {}; for (const [f, l, k] of this.place.ships.map((s) => s.split('-'))) { const G = f === 'own' ? this.own.G : this.place.lend?.[this.film.ships.length]; if (G) { this.film.lend(G); continue; } await this.film.ship(f, l, k); names[`${f}-${l}-${k}`] = (await (l === 'P' ? import(`./new-${f}.js`) : import(`./fleet-${f}.js`))).models[l][k][0]; await pause(); }
    this.hulls = Object.fromEntries(this.place.ships.map((s, k) => [s, s === 'own' ? this.own.ship : this.place.lend?.[k] ? this.place.ready[k] : hull(s, names[s], this.film.ships[k].u)])); if (this.place.ready) this.place.ready = this.place.ready.map((q, k) => (this.place.lend[k] ? q : pictured(q, this.hulls[this.place.ships[k]]))); this.stage = new Stage(this.film, this.film.ships); if (this.film.ships.length > 2) this.wrapStage(); await pause(); this.film.ice = !!this.place.ice; this.film.near = this.place.near; this.film.kind = this.place.kind; this.film.wrecks = []; for (const q of this.place.rocks) if (q.thin) { const n = q.balls.length >> 1; /* two halves of a hull lie end to end, so a cut can part them */ for (const [l, side] of [[q.balls.slice(0, n), 1], [q.balls.slice(n), -1]]) { const a = l[0], z = l.at(-1), w = await this.film.extra('spc', 'B', 'ship2', { burn: 0 }); w.g.rotation.set(1.1 * side, -Math.atan2(z[2] - a[2], z[0] - a[0]) + (side < 0 ? Math.PI : 0), 0, 'YXZ'); { const s = (Math.hypot(z[0] - a[0], z[2] - a[2]) + a[3]) / w.len, fat = Math.max(s, a[3] / 75); w.g.scale.set(s, fat, fat); } /* as thick as the rule says that it hides */ w.burn?.(0, 0); this.char(w); this.film.wrecks.push(w.g); await pause(); } } this.panel = new Panel((a, x) => this.act(a, x), this.place.rocks.length > 0 || !!this.place.clouds, this.place.look); this.begin();
    if (this.place.rocks.length || this.place.clouds) { this.far = Math.max(15000, this.place.at[1][0] * (1 + (this.place.vary || 0)) + 1700); const c = this.cells = [], R = this.cellR = 260; for (let i = 0; i * R * Math.sqrt(3) < this.far + 200; i++) for (let j = -9; j <= 9; j++) { const x = -900 + (i + (j & 1) / 2) * R * Math.sqrt(3), z = j * R * 1.5; if (Math.abs(z) < 1850) c.push([x, 0, z]); } } this.brief(); return this;
  }
  // a wreck is burned and dark: fire marks of the damage shader along the whole hull. free() takes them away, because the shader can belong to other copies of this model
  char({ g, len }) { g.traverse((x) => { const u = x.material?.userData?.u; if (!u?.uHit || (this.burned ??= new Map()).has(u)) return; this.burned.set(u, [u.uHit.value.map((v) => v.clone()), [...u.uAge.value]]); u.uAge.value.fill(999); /* cold for a long time */ u.uHit.value.forEach((v, i) => v.set((i / 15 - .5) * len, 0, 0, len * .11)); }); g.userData.dark?.(0); g.traverse((x) => { if (x.userData?.u?.uG || x.material?.uniforms?.uG) x.visible = false; }); }
  begin(replay = null) {
    this.replay = replay; if (!replay) { this.games++; this.hist = []; } this.seed = replay ? this.seed : this.place.seed + (this.games - 1) * 17; this.eyes = new Eyes(); this.P = null; this.ready = false; this.pilot = null;
    this.capOrders = new Map();
    const ships = outfit(this.id, this.hulls);
    if (ships.length > 2) {
      const teams = this.place.teams || this.place.team || ships.map((_, k) => (k === 0 ? 0 : 1));
      const b = new Melee(ships, { seed: this.seed, sims: false, at: this.place.at, teams, ...(this.place.come && { come: this.place.come }), rocks: this.place.rocks, sheet: this.place.sheet, clouds: this.place.clouds, mines: this.place.mines, sun: this.place.sun, yaw: this.place.yaw, skill: ships.map((_, k) => (k === 0 ? .7 + (this.own?.skill || 0) : .6)), ...(this.place.jump && { leave: this.place.jump[0], bare: this.place.jump[1] }) });
      const self = this;
      this.targetK = teams.findIndex((t, k) => k > 0 && t !== teams[0]);
      if (this.targetK < 0) this.targetK = 1;
      this.m = {
        id: this.id, place: this.place, b, D: [], enemy: [], ai: [], view: null,
        next() {
          const aliveFoe = b.mark(b.sides[0]);
          if (self.b.sides[self.targetK]?.end || !b.hostile(b.sides[0], b.sides[self.targetK])) self.targetK = aliveFoe?.k ?? self.targetK;
          const myTeam = b.sides[0]?.team ?? 0;
          this.ai = b.sides.map((S, k) => {
            if (k === 0 || S.end || !b.arrived(S) || (S.team ?? k) === myTeam) return [];
            return shipOrders(b, k, { style: 'full', on: null, cover: b.rocks.bodies.length ? 'peek' : null }).orders;
          });
          this.enemy = this.ai[self.targetK] || [];
          this.view = self.eyes.see(sight(b, 0, this.enemy, self.targetK), b);
          return this;
        },
      };
      this.b = b;
    } else {
      this.targetK = 1;
      this.m = match(this.id, ships, { seed: this.seed, sims: false, ...(this.own && { skill: [.7 + this.own.skill, .6] }), style: null, see: (v, b) => this.eyes.see(v, b) });
      this.b = this.m.b;
    }
    this.stage.begin(this.b);
    this.lines = []; this.count = [0, 0]; this.lost = this.b.sides.map(() => []); this.told = this.b.sides.map(() => 0); this.saw = this.b.sides.map((_, k) => k === 0);
  }
  captainOrder(k) {
    const S = this.b?.sides?.[k];
    const saved = this.capOrders?.get(k);
    const fallbackOn = S ? (this.b.mark(S)?.k ?? this.targetK) : this.targetK;
    const on = saved?.on != null && this.b?.sides?.[saved.on] && !this.b.sides[saved.on].end && this.b.hostile(S, this.b.sides[saved.on]) ? saved.on : fallbackOn;
    return { style: saved?.style || 'full', on };
  }
  foeShip() { return this.b.sides[this.targetK] || this.b.sides[1]; }
  wrapStage() {
    const st = this.stage, self = this;
    const origBegin = st.begin.bind(st), origPose = st.pose.bind(st), origEvent = st.event.bind(st), origDraw = st.draw.bind(st), origShoot = st.shoot.bind(st);
    const ensureBufs = (b) => { if (!b?.sides) return; while (st.prev.length < b.sides.length) st.prev.push([0, 0, 0, 0, 0]); while (st.cur.length < b.sides.length) st.cur.push([0, 0, 0, 0, 0]); };
    st.mark = () => { if (!st.b) return; ensureBufs(st.b); st.b.sides.forEach((S, k) => { const p = st.prev[k], c = st.cur[k]; for (let i = 0; i < 5; i++) p[i] = c[i]; c[0] = S.at[0]; c[1] = S.at[1]; c[2] = S.yaw; c[3] = S.roll; c[4] = S.y; }); };
    st.begin = (b) => { ensureBufs(b); st.b = b; return origBegin(b); };
    st.pose = (x) => {
      if (!st.b) return origPose(x);
      for (const [g, a, z] of st.wrecks) if (g) { g.position.set((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2); g.updateMatrixWorld(true); }
      for (let k = 0; k < st.ships.length; k++) {
        const p = st.prev[k], c = st.cur[k], s = st.ships[k], S = st.b.sides[k];
        if (!p || !c || !s || !S) continue;
        s.G.position.set(p[0] + (c[0] - p[0]) * x, p[4] + (c[4] - p[4]) * x, p[1] + (c[1] - p[1]) * x);
        s.G.rotation.set(p[3] + (c[3] - p[3]) * x, p[2] + (c[2] - p[2]) * x, 0, 'YXZ');
        s.G.updateMatrixWorld(true);
        st.bits?.[k]?.move?.(s.G.position.x, s.G.position.z);
        s.u?.step?.(0, false);
        s.dark?.(S.thrust && S.dv > 0 && !S.end ? Math.min(1.6, .75 + .25 * S.k1) : 0);
        if (k > 0) s.G.visible = !S.end?.gone && st.b.arrived(S);
      }
    };
    st.event = (e) => {
      if (e.kind === 'launch') {
        const b = st.b, fly = b.fly.find((m) => m.id === e.id);
        const to = fly?.to ?? e.to ?? (e.side === 0 ? self.targetK : 0);
        if (!b.sides[to]) return;
        const q = st.item(e.what === 'slug' ? 'slug' : 'missile', e.t);
        q.t1 = e.t1; q.side = e.side; q.to = to; q.id = e.id; q.at = e.at; q.what = e.what;
        if (e.o) q.o.set(...e.o); else st.part(e.side, e.from, q.o);
        st.part(to, e.at, q.p); st.byId.set(e.id, q);
        return;
      }
      if (e.kind === 'stopped' || e.kind === 'plate' || e.kind === 'impact') {
        const q = e.id != null ? st.byId.get(e.id) : null; if (!q) return;
        q.end = e.t;
        if (e.kind === 'stopped' && q.to != null && st.shields[q.to]) st.guard(q.to, q, e.t);
        else if (e.kind !== 'stopped' && q.to != null && st.b.sides[q.to]) { const f = st.item('strike', e.t); st.part(q.to, q.at, f.p); f.d.copy(q.d).negate(); f.s = q.what === 'slug' ? 13 : 24; }
        return;
      }
      return origEvent(e);
    };
    st.draw = (t, rate, hidden, still) => {
      if (!st.b || st.b.sides.length <= 2 || still) return origDraw(t, rate, hidden, still);
      const savedB = st.b, savedItems = st.items;
      st.b = Object.assign(Object.create(savedB), { sides: savedB.sides.slice(0, 2) });
      st.items = savedItems.filter((q) => q.side < 2);
      try { return origDraw(t, rate, hidden, still); } finally { st.b = savedB; st.items = savedItems; }
    };
    st.shoot = (who, x, fresh) => {
      const me = st.ships[who] || st.ships[0];
      const otherK = who === 0 ? self.targetK : 0;
      const ot = st.ships[otherK] || st.ships[1];
      if (!me || !ot) return origShoot(0, x, true);
      if (st.cut && st.cut.kind == null) { st.cut.kind = 0; fresh = true; }
      const saved = st.ships[1];
      if (who === 0 && otherK !== 1) st.ships[1] = ot;
      const ok = origShoot(who < 2 ? who : 0, x, fresh);
      st.ships[1] = saved;
      return ok;
    };
  }
  renderShipList() {
    if (!this.b?.many || !this.panel?.el) return;
    if (!this.shipsEl) {
      const el = document.createElement('div');
      el.dataset.role = 'ships-list';
      this.panel.el.appendChild(el);
      this.shipsEl = el;
    }
    const list = contacts(this.b, 0, this.eyes);
    if (!list.length) { this.shipsEl.textContent = ''; return; }
    this.shipsEl.innerHTML = list.map((c) => {
      const tag = c.hostile ? 'enemy' : 'ally';
      const sh = c.shield ? (c.shield.has ? (c.shield.on ? `${Math.round(c.shield.Q / Math.max(1, c.shield.cap) * 100)}%` : 'off') : 'none') : 'unknown';
      const dm = c.hurt != null ? `${c.hurt}% dmg` : 'no parts';
      const aim = c.aimedAtMe ? ' [aims at you]' : '';
      const sel = c.k === this.targetK ? ' *' : '';
      const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
      return `<button type="button" data-act="ship:${c.k}"${c.seen !== 'now' && !c.hostile ? ' disabled' : ''}>${sel}${esc(c.name)} (${tag}) ${km(c.d)} | shield ${sh} | ${dm}${aim}</button>`;
    }).join(' ');
    for (const btn of this.shipsEl.querySelectorAll('[data-act^="ship:"]')) {
      btn.onclick = () => this.act(btn.dataset.act);
    }
    this.renderCaptainOrders(list);
  }
  renderCaptainOrders(list = contacts(this.b, 0, this.eyes)) {
    if (!this.b?.many || !this.panel?.el) return;
    const myTeam = this.b.sides[0]?.team ?? 0;
    const allies = this.b.sides.filter((S, k) => k > 0 && (S.team ?? k) === myTeam && !S.end && this.b.arrived(S));
    if (!allies.length) { this.capsEl?.remove(); this.capsEl = null; return; }
    if (!this.capsEl) {
      const el = document.createElement('div');
      el.dataset.role = 'captain-orders';
      this.panel.el.appendChild(el);
      this.capsEl = el;
    }
    const foes = list.filter((c) => c.hostile && c.seen === 'now');
    const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
    const styles = [['full', 'Full'], ['outlast', 'Safe'], ['now', 'Fast'], ['save', 'Hold']];
    this.capsEl.innerHTML = allies.map((S) => {
      const ord = this.captainOrder(S.k);
      const d = fightDanger(this.b, S);
      const foeShip = ord.on != null ? this.b.sides[ord.on] : this.b.mark(S);
      const foeFleet = foeShip?.ship?.fleet || null;
      const p = S.missed ? 1 : obey(S.ship.captain, d, foeFleet);
      const alt = S.missed ? [] : instead(S.ship.captain, d, foeFleet);
      const note = S.ship.captain?.captain == null ? 'obeys (no captain penalty)' : `${Math.round(p * 100)}% ${loyalSays(p)}${S.missed ? ' (will obey after last miss)' : alt.length ? ` | else: ${alt.map((q) => `${q.does} ${Math.round(q.chance * 100)}%`).join(', ')}` : ''}`;
      const stBtns = styles.map(([id, label]) => `<button type="button" data-act="cap:${S.k}:style:${id}">${ord.style === id ? '* ' : ''}${label}</button>`).join(' ');
      const tgBtns = foes.map((f) => `<button type="button" data-act="cap:${S.k}:on:${f.k}">${ord.on === f.k ? '* ' : ''}${esc(f.name)}</button>`).join(' ');
      return `<div><b>${esc(S.ship.name)}</b>: ${esc(note)} | Style: ${stBtns}${tgBtns ? ` | Target: ${tgBtns}` : ''}</div>`;
    }).join('');
    for (const btn of this.capsEl.querySelectorAll('[data-act^="cap:"]')) {
      btn.onclick = () => this.act(btn.dataset.act);
    }
  }

  // ---------- planning
  // ---------- before the fight: fight, auto or flee. The numbers come from small fights that run while the player reads
  brief() { this.m.next(); this.ready = true; this.v = this.m.view; this.warm = this.v.seen === 'now' ? [] : signs(this.b, 0); this.P = { S: [], guard: [], move: { what: 'hold' }, watch: null }; this.mode = 'brief'; this.idle = 0; this.table = { auto: empty(), flee: empty() }; this.runs = null; this.fleet ??= outfit(this.id, this.hulls); this.panel.mode('brief'); this.stage.mark(); this.stage.mark(); this.stage.pose(1); this.sel = 0; this.frame(); this.choice(); this.estimate(); }
  // the small fights run in a worker. Where the page may not start one, a timer makes one turn at a time here
  estimate() {
    this.hush(); if (this.ctx.small) return; const ask = asked(this.id, this.seed, this.games, this.own), slow = () => { if (this.dead || this.timer || this.mode !== 'brief') return; this.worker = null; this.timer = setInterval(() => { if (this.dead || this.mode !== 'brief' || this.table.flee.n >= TRIALS && this.table.auto.n >= TRIALS) this.hush(); else if (!document.hidden) this.think(); }, 30); };
    try { const w = this.worker = new Worker(new URL('./play-worker.js', import.meta.url), { type: 'module' }), t = this.table; w.onmessage = ({ data }) => { if (this.worker !== w) return; if (data.end) { this.hush(); return; } add(t[data.how], data.row); if (this.mode === 'brief') this.choice(); }; w.onerror = (e) => { e.preventDefault(); if (this.worker !== w) return; w.terminate(); slow(); }; w.postMessage({ id: this.done ? { ...this.id, ready: null, lend: null } /* the ships go beside it, and a model cannot be sent */ : this.id, ships: this.fleet.map(({ spec, ...s }) => s), n: TRIALS, ...ask }); } catch { slow(); }
  }
  hush() { clearInterval(this.timer); this.timer = 0; this.worker?.terminate(); this.worker = null; }
  // one turn of one small fight for each picture of the screen
  think() { const t = this.table, how = t.auto.n <= t.flee.n ? 'auto' : 'flee'; if (t[how].n >= TRIALS) return; const ask = asked(this.id, this.seed, this.games, this.own); this.runs ??= [how, sample(this.id, this.fleet, how, { ...ask, seed: ask.seed + t[how].n * 13 })]; const q = this.runs[1].next(); if (!q.done) return; add(t[this.runs[0]], q.value); this.runs = null; this.choice(); }
  choice() {
    const { auto: a, flee: f } = this.table, S = this.b.sides[0], pc = (word, t) => { const [x, y] = range(t.good, t.n); return t.n < 4 ? 'The crew works it out' : `${word} ${Math.round(x * 20) * 5} to ${Math.round(y * 20) * 5}%`; }, few = (x) => (x < .5 ? 'no part' : `about ${Math.round(x)} part${Math.round(x) === 1 ? '' : 's'}`), v = this.v;
    this.panel.brief({ title: v.foe.name || 'Nobody in sight', sub: v.seen === 'now' ? `${WHO[v.foe.fleet]} ${SIZE[this.foeShip().ship.cls]}, ${km(v.d)} away${this.place.startNote ? ` (${this.place.startNote})` : ''}. Time stands still.` : 'A ship can be near. Time stands still.', me: `<b>${S.ship.name}</b>, your ship: ${((n) => `${n} gun${n === 1 ? '' : 's'}`)(S.guns.filter((p) => p.ok).length)}, ${this.stock() || 'no'} missiles, ${S.shields.length ? `a shield for ${Math.round(this.b.cap(S) / 1e6).toLocaleString('en-US')} MJ` : 'no shield'}.${S.low ? ' <b>Your reactor gas is empty: the shield starts at half.</b>' : ''}${this.place.dangerSign ? `<br><b>Strength:</b> ${this.place.dangerSign.sign}${this.place.dangerSign.why ? ` (${this.place.dangerSign.why})` : ''}.` : ''}${v.seen === 'now' && !this.own ? (this.place.mass > 1 ? ' Both ships have the same technology, but it carries more weapons.' : ' Both ships have the same technology.') : ''}${this.place.danger ? `<br><b>This place.</b> ${this.place.danger} ${this.place.use}` : ''}`, home: !!this.own && !this.done, cards: [
      ['fight', 'Fight', 'You decide', ['You aim each weapon and set its second.', 'Your timing decides, and you can flee later.']],
      ['auto', 'Auto', pc('Wins', a), ['The crew fights without a captain: few orders, no plan, at any part.', a.n < 4 ? '' : `Your ship loses ${few(a.lost / a.n)}.`]],
      ['flee', 'Flee', pc('Escapes', f), [`The jump costs ${jump(this.b, this.burn)} kg of nevenite now, and more later.`, f.n < 4 ? '' : `For the last ${Math.round(this.b.bare)} s your ship has no shield. Heat goes up to ${Math.round(Math.min(1, f.hot / f.n) * 100)}%. Your ship loses ${few(f.lost / f.n)}.`]]] });
  }
  get burn() { return this.own?.burn || NEV; }

  // P: { S: strikes (play-plan.js), guard: defences, move, watch: a rock, scan }. The guns start at the nearest gun. Timing, missiles and defense are the work of the player
  plan() {
    this.hush(); if (!this.ready) this.m.next(); this.ready = false; this.v = this.m.view; this.markSeen(); this.warm = this.v.seen === 'now' ? [] : signs(this.b, 0); if (this.pilot) return this.runTurn(); this.panel.note(''); const S = this.b.sides[0]; S.quits = false; S.leaves = 0; /* a player decides alone when to leave */ const near = this.nearest(), onShip = this.b.many ? this.targetK : undefined, P = this.P = { S: keep(S, this.P?.S), guard: [], move: { what: 'hold' }, watch: null, scan: false };
    for (const s of P.S) if (s.own && s.on && this.target(s) == null) s.own = false; for (const s of P.S) { s.onShip = onShip; if (!s.own) { const k = S.P[s.guns.find((i) => S.P[i].aim != null)]; s.at = k ? [].concat(k.aim) : near; s.on = !!near.length && (!!k || s.arm === 'rail' || s.arm === 'laser'); if (this.target(s) == null) s.at = near; } }
    if (this.stock() > 0) P.S.push({ arm: 'missiles', on: false, t: 0, at: near, onShip }); if (S.flee) P.move = { what: 'flee' }; else if (S.go) P.move = { what: 'go on', ...(S.go.to && { to: [...S.go.to], hard: S.go.hard }) }; else if (S.thrust) P.move = { what: S.thrust < 0 ? 'near' : 'far', way: S.thrust }; this.sel = Math.min(this.sel, this.rows().length - 1); this.msg = '';
    this.ear.mode('plan'); this.mode = 'plan'; this.idle = 0; this.hints = null; this.panel.mode('plan'); this.stage.mark(); this.stage.mark(); this.stage.pose(1); this.frame(); this.render();
  }
  // the known parts, the nearest gun first
  nearest() { const F = this.foeShip(), a = this.b.sides[0].at, far = (p) => { const q = world(F, F.P[p.i].p, this.v.place || F.at); return Math.hypot(q[0] - a[0], q[1] - this.b.sides[0].y, q[2] - a[1]); }, l = this.v.foe.parts.filter((p) => p.ok).sort((x, y) => !!y.arm - !!x.arm || !!y.line - !!x.line || far(x) - far(y)); return l.map((p) => p.i); }
  rows() { return [...this.P.S, { row: 'guard' }, { row: 'move' }]; }
  row() { const r = this.rows()[this.sel]; return r.arm || r.row; }
  price() { return this.orders().filter((o) => o.do !== 'take' && o.do !== 'mark').length; }
  stock() { return this.b.sides[0].P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0); }
  all() { return this.v.foe.parts.filter((p) => p.ok).sort((a, b) => !!b.arm - !!a.arm).map((p) => p.i); }
  // the place that the plan is against: the ship, its last place, or the rock that is too warm
  from() { const v = this.v; if (v.place) return [v.place[0], v.place[2] || 0, v.place[1]]; const w = this.warm[0]; if (!w) return [12000, 0, 0]; if (this.b.rocks.bodies.find((q) => q.id === w.body).balls[0].r > 1000) return [...w.p]; const { c, r } = this.b.rocks.bodies.find((q) => q.id === w.body).balls[0], a = this.b.sides[0].at, x = a[0] - c[0], z = a[1] - c[2], k = r * 1.6 / Math.hypot(x, z); return [c[0] + x * k, c[1], c[2] + z * k]; } // in front of the warm rock: its centre is always blocked
  orders() { const P = this.P, S = this.b.sides[0], l = strikeList(S, P.S.filter((s) => (P.watch == null || s.arm === 'missiles') && !(P.cut != null && (s.arm === 'laser' || s.arm === 'lance')) && !(P.smash != null && HAMMER.has(s.arm))), late(this.b)); if (P.watch != null) l.push({ t: 0, do: 'watch', body: P.watch }); if (P.scan) l.push({ t: 0, do: 'scan' }); if (P.cut !== undefined) l.push({ t: 0, do: 'cut', body: P.cut }); if (P.smash != null) l.push({ t: 0, do: 'smash', body: P.smash }); if (P.couch) l.push({ t: 0, do: 'couches' }); for (const g of P.guard) l.push(g); const m = P.move; if (m.what === 'go on') { /* it is on its way: no new order */ } else if (m.to) l.push({ t: 0, do: 'go', to: m.to, ...(m.hard && { hard: true }) }); else if (m.way) { if (S.thrust !== m.way || S.go || S.flee) l.push({ t: 0, do: 'burn', way: m.way }); } else if (m.what === 'flee') { if (!S.flee) l.push({ t: 0, do: 'flee' }); } else if (m.what === 'hold' && (S.go || S.thrust)) l.push({ t: 0, do: 'stop' }); const on = this.b.many ? this.targetK : undefined; if (on != null && S.mark !== on) l.unshift({ t: 0, do: 'mark', on }); return (on != null ? l.map((o) => (o.do === 'fire' || o.do === 'missiles' || o.do === 'board' ? { ...o, on } : o)) : l).sort((x, y) => (x.t || 0) - (y.t || 0)); }

  // the line of a gun: the same test that the rules use when it shoots
  line(gun, at) { const v = this.v, S = this.b.sides[0]; if (v.seen === 'now') return this.b.many ? this.b.line3Pair(0, this.targetK, gun, at) : this.b.line3(0, gun, at); if (!v.place && !this.warm.length) return null; const a = world(S, S.P[gun].p), b = this.from(), body = block(this.b.rocks, a, b); return { body, at: this.b.rocks.at, a, b }; }
  aims() { return this.P.S[this.sel] || null; }
  target(o) { return o?.at.find((i) => this.v.foe.parts.find((p) => p.i === i)?.ok); }
  gun(s) { const S = this.b.sides[0]; return (S.P[s?.guns?.find((i) => S.P[i].ok)] || S.guns.find((p) => p.ok && p.arm === 'rail') || S.guns.find((p) => p.ok) || S.P[0]).i; }
  groups() { const f = this.v.foe.parts; return GROUPS.map(([id, name, is]) => { const l = f.filter(is); return { id, name, l, ok: l.filter((p) => p.ok) }; }).filter((g) => g.l.length); }

  frame() { // the telescope
    this.light(this.place.look === 'a' && this.v.seen === 'now' && !this.v.scan ? .1 : 1);
    const v = this.v, g = this.stage, gun = this.gun(this.aims()), at = this.from(); if (v.seen === 'now') { const tk = this.b.many ? this.targetK : 1, a = this.film.ships[tk] || this.film.ships[1], L = a.len, u = a.u.box.getSize(P3), y = this.foeShip().yaw; g.scope(gun, at, Math.abs(L * Math.sin(y)) + u.z * Math.abs(Math.cos(y)), u.y * (this.cells ? 1.3 : 1), { x: 0, y: this.cells ? .1 : .2, fill: .64 }); a.G.visible = true; } else { g.scope(gun, at, 1500, 700, { x: 0, y: .2, fill: .8 }); (this.film.ships[this.b.many ? this.targetK : 1] || this.film.ships[1]).G.visible = false; }
  }
  // the sensor picture is dark until a scan lights the other ship. k: share of the light
  light(k) { const L = this.film.lights; this.lit ??= [L.sun.intensity, L.fill.intensity, L.back.intensity, this.film.scene.environmentIntensity]; [L.sun, L.fill, L.back].forEach((q, i) => { q.intensity = this.lit[i] * k; }); this.film.scene.environmentIntensity = this.lit[3] * k; }
  tags() {
    const v = this.v, out = [], o = this.aims(), aim = this.target(o), pts = []; let lead = ''; if (v.seen !== 'now') { const w = this.warm[0], q = w && this.b.rocks.bodies.find((r) => r.id === w.body).balls[0], s = [0, 0, 0]; if (!q) return { tags: [], lead: '' }; const c = this.film.cam, r = q.r * 1.12 / (P3.set(...q.c).distanceTo(c.position) * Math.tan(c.fov * Math.PI / 360)) * 540; this.film.screen(P3, s); const name = `${w.name}: ${w.kelvin.toFixed(1)} degrees too warm`, x = clamp(s[0] - 170, 60, 1450); return { tags: [{ id: `rock${w.body}`, act: `watch:${w.body}`, name, sub: '', x, y: s[1] + r + 14, on: this.P.watch === w.body }], lead: `<circle cx="${s[0]}" cy="${s[1]}" r="${r}" fill="none" stroke="#f2a65a" stroke-width="3" stroke-dasharray="3 9"/>` }; } const s = [0, 0, 0], F = this.foeShip();
    for (const g of this.groups()) { const far = g.ok.length > 0 && g.ok.every((x) => x.old), one = g.ok.length && g.ok.length === 1 ? g.ok[0] : null, on = o?.on && g.ok.some((p) => p.i === aim), p = (on && g.ok.find((q) => q.i === aim)) || g.ok[0] || g.l[0], q = world(F, p.p || F.P[p.i].p); this.film.screen(P3.set(...q), s); const open = g.ok.some((x) => x.line), lock = on && this.P.only === aim; out.push({ id: g.id, name: lock ? p.name : g.name, sub: !g.ok.length ? 'lost' : !open ? 'blocked' : far ? 'seen before' : lock ? 'only' : g.l.length > 1 ? `${g.ok.length} of ${g.l.length}` : one.hurt > .1 ? `${Math.round(one.hurt * 100)}% hit` : '', on, dead: !g.ok.length, shut: g.ok.length > 0 && !open, ax: s[0], ay: s[1] }); if (on) for (const x of g.ok) { this.film.screen(P3.set(...world(F, F.P[x.i].p)), s); pts.push([s[0], s[1], x.i === aim]); } }
    out.sort((a, b) => a.ax - b.ax); const mid = out.reduce((n, g) => n + g.ay, 0) / Math.max(1, out.length); for (const k of [0, 1]) { const l = out.filter((_, i) => i % 2 === k), w = (g) => 26 + (g.name.length + g.sub.length * .85) * 11.4 + (g.sub ? 8 : 0); let x = !k && v.unseen ? 420 : 60; /* the scan button stands there */ for (const g of l) { g.w = w(g); g.x = Math.max(x, g.ax - g.w / 2); x = g.x + g.w + 16; } x = 1860; for (const g of [...l].reverse()) { g.x = Math.min(g.x, x - g.w); x = g.x - 16; } for (const g of l) { g.y = k ? Math.min(626, mid + 150) : Math.max(this.cells ? 328 : 262, mid - 190); /* under the chart */ lead += `<path d="M${g.ax} ${g.ay}L${clamp(g.ax, g.x + 14, g.x + g.w - 14)} ${k ? g.y : g.y + 40}" stroke="#fff" stroke-opacity="${g.on ? .9 : .3}" stroke-width="${g.on ? 2.4 : 1.4}"/>`; } }
    for (const [x, y, hot] of pts) lead += `<circle cx="${x}" cy="${y}" r="${hot ? 15 : 8}" fill="none" stroke="#fff" stroke-width="${hot ? 3 : 1.6}"/>`; return { tags: out, lead };
  }

  // each known part as a point of the picture: [x, y, seen before, works, damage, aimed at]
  dots() { if (this.v.seen !== 'now') return []; const s = [0, 0, 0], F = this.foeShip(), aim = this.target(this.aims()); return this.v.foe.parts.map((p) => { this.film.screen(P3.set(...world(F, F.P[p.i].p)), s); return [s[0], s[1], p.old, p.ok, p.hurt, p.i === aim]; }); }
  // the name of a strike: its kind, and which guns when the player has split them
  title(s) { const all = this.b.sides[0].guns.filter((p) => p.arm === s.arm && p.ok).map((p) => p.i), l = this.P.S.filter((q) => q.arm === s.arm); if (s.arm === 'missiles') return l.length > 1 ? `Missiles, salvo ${l.indexOf(s) + 1}` : NAMES.missiles; if (l.length < 2) return NAMES[s.arm]; const a = all.indexOf(s.guns[0]) + 1, z = all.indexOf(s.guns.at(-1)) + 1; return `${NAMES[s.arm]} ${a}${z > a ? ` to ${z}` : ''}`; }
  // what a strike will do, in a few words: { short, long, first: second of the first hit, ok }
  result(s, fc) {
    const v = this.v, at = this.target(s), what = v.foe.parts.find((p) => p.i === at)?.name; if (!s.on || at == null) return { short: '' }; const open = (t) => fc.off.some(([a, z]) => t >= a && t < z), any = fc.off.find(([, z]) => z > s.t), k = JSON.stringify([s.arm, s.guns, at, s.arm === 'lance' && s.guns.map((i) => Math.round((fc.lance.get(i) || 0) / 1e5))]), g = (this.memo?.key === v.t ? this.memo : (this.memo = { key: v.t, m: new Map() })).m, q = g.get(k) || (g.set(k, guess(this.b, v, s, 0, fc)), g.get(k)), hits = q && (q.lo === q.hi ? `${q.lo}` : `${q.lo} to ${q.hi}`), name = v.foe.parts.find((p) => p.i === q?.first)?.name || what;
    if (s.arm === 'missiles') { const n = onTarget(Math.min(s.n || this.stock(), this.stock()), s.at), to = s.t + fc.fall; if (!open(to)) return { short: 'On the shield', long: `They land at ${sec(to)}, on the shield.`, first: to, ok: false }; return q.never ? { short: 'Stopped by plate', long: `They land with the shield off, but the plate of ${what} is too thick for them.`, first: to, ok: false } : { short: n >= q.hi ? 'Breaks it' : n >= q.lo ? 'Can break it' : 'Damages it', long: `They land with the shield off. ${what} breaks after ${hits} hits, if its flak lets them through.`, first: to, ok: true }; }
    if (s.arm === 'rail') { const l = fc.shots.filter(([t, i]) => s.guns.includes(i) && t <= 20), n = l.filter(([t]) => open(t)).length, first = l[0]?.[0]; if (!l.length) return { short: 'Still loads', long: 'The guns still load. They do not fire in this turn.' }; if (!n) return { short: 'Fills the shield', long: `Each shot fills the shield. When it is off, ${what} breaks after ${q.never ? 'very many' : hits} hits.`, first, ok: true, fill: true }; return { short: q.never ? 'Stopped by plate' : n >= q.hi ? 'Breaks it' : n >= q.lo ? 'Can break it' : 'Damages it', long: q.never ? `The plate of ${what} stops these slugs. Choose another part.` : `${n} shot${n === 1 ? ' lands' : 's land'} with the shield off. ${what} breaks after ${hits} hits.`, first, ok: !q.never }; }
    if (!any || any[0] > 20) return { short: s.arm === 'beam' || s.arm === 'emp' ? 'The shield stops it' : 'Fills the shield', long: 'The shield takes it, and fills.', first: s.t, ok: s.arm === 'laser' || s.arm === 'lance', fill: true }; const from = Math.max(s.t, any[0]);
    if (s.arm === 'beam') return { short: 'Puts people out', long: `It stops the people in ${what} through the plate, and the ship stays whole.`, first: from, ok: true }; if (s.arm === 'emp') return { short: 'Stops machines', long: 'Automatic parts and machines stop for 30 s. People feel nothing.', first: from, ok: true };
    const end = from + q.sec; return { short: end <= Math.min(20, any[1]) ? 'Burns it' : 'Burns the plate', long: q.sec > 60 ? `It needs more than a minute for ${what}.` : `It needs ${sec(q.sec)} without the shield to burn ${name}.`, first: from, ok: true };
  }
  render() {
    const { v, P, b } = this, S = b.sides[0], sel = this.aims(), fc = this.fc = forecast(v, this.orders(), { line: (p) => { const s = P.S.find((q) => q.guns?.includes(p.i)), at = this.target(s), l = at == null ? null : this.line(p.i, at); return v.seen === 'now' && b.runs(S, p) && l && !l.body; } }), cap = b.cap(S), blind = v.seen !== 'now'; if (blind) { fc.off = []; fc.fill = []; } const { tags, lead } = this.tags(), off = fc.off.find(([a, e]) => e - a > .6), gun = this.gun(sel), rail = P.S.find((s) => s.on && s.arm === 'rail') || P.S[0], aim = this.target(sel) ?? this.target(rail) ?? -1, L = this.L = S.guns.some((p) => p.ok) ? this.line(gun, aim) : null, eta = v.missiles.filter((m) => m.kind !== 'pod');
    const done = this.done = new Map(P.S.map((s) => [s, blind ? { short: '' } : this.result(s, fc)])), order = P.S.filter((s) => done.get(s).first != null).sort((x, y) => done.get(x).first - done.get(y).first);
    const rows = this.rows().map((o) => { const r = { name: o.arm ? this.title(o) : o.row === 'guard' ? 'Defense' : 'Move', notes: [], line: [], late: 0 }, to = o.arm && this.target(o), done1 = o.arm && done.get(o); if (o.arm) Object.assign(r, { on: o.on && to != null, leave: o.t, land: done1.first, what: to != null ? v.foe.parts.find((p) => p.i === to).name : '' });
      if (ARM.has(o.arm)) { const at = this.target(o), l = o.on && at != null ? this.line(this.gun(o), at) : null, q = done.get(o); r.shut = !!l?.body || blind; if (P.smash != null && HAMMER.has(o.arm)) { r.notes.push({ t: 0, text: `Breaks ${this.rock(P.smash)}` }); return r; } if (P.watch != null) { r.notes.push({ t: 0, text: `Waits for ${this.rock(P.watch)}` }); return r; } if (!o.on || at == null) { r.notes.push({ t: 0, text: 'Hold' }); return r; } r.line.push([o.t, 10]); r.late = late(b); r.n = order.indexOf(o) + 1; r.end = r.shut ? '' : q.short; r.good = q.ok; r.notes.push({ t: o.t, text: l?.body ? `Blocked by ${l.body.name}` : blind ? 'No target in sight' : '', bad: true }); if (o.arm === 'rail' && !r.shut) for (const [t, i] of fc.shots) if (o.guns.includes(i) && t <= 20) r.notes.push({ t, dot: true }); return r; }
      if (o.arm) { if (this.target(o) == null) { r.notes.push({ t: 0, text: 'No target in sight' }); return r; } if (!o.on) { r.notes.push({ t: 0, text: `${this.stock()} ready` }); return r; } const to = o.t + fc.fall, q = done.get(o); r.late = late(b); r.n = order.indexOf(o) + 1; r.end = q.short; r.good = q.ok; r.notes.push({ t: o.t, to, ok: q.ok, text: `${o.n || this.stock()}` }); return r; }
      if (o.row === 'guard') { for (const g of P.guard) r.notes.push({ t: g.t || 0, text: GUARDS.find((q) => q[0] === g.do)?.[1] }); if (eta.length) r.notes.push({ t: clamp(eta[0].eta, 0, 20), text: `${eta.length} missiles arrive`, bad: true }); if (!r.notes.length) r.notes.push({ t: 0, text: 'Dodge, overcharge, decoys and more: press D' }); const own = r.notes.filter((n) => !n.bad).sort((a, c) => a.t - c.t); if (own.length > 1) { const all = [...new Set(own.map((n) => n.text))].join(', '); own.forEach((n, i) => { n.text = i === own.length - 1 ? all : ''; }); } return r; }
      r.notes.push({ t: 0, text: `${MOVES[P.move.what] || 'The ship is on its way'}${P.move.to && this.cells ? `, height ${this.high(P.move.to[2])}` : ''}${P.move.hard ? ', hard burn' : ''}` }); if (P.move.what !== 'hold') r.line.push([0, 10]); return r; });
    for (const r of rows) { let x = -9; r.notes.sort((a, c) => a.t - c.t); for (const n of r.notes) if (n.text) { if ((n.t - x) < 0) n.text = ''; else x = n.t + n.text.length * .28 + .8; } }
    const heat = (S.T - S.T0) / (S.Tmax - S.T0), fill = S.Q / Math.max(1, cap), n = this.price(), most = budget(b);
    this.renderShipList();
    this.panel.plan({ title: v.foe.name || 'Nobody in sight', sub: v.seen === 'now' ? `${WHO[v.foe.fleet]} ${SIZE[this.foeShip().ship.cls]}, ${km(v.d)} away. Time stands still.` : v.seen === 'memory' ? `Last seen ${Math.round(v.age)} s ago. Time stands still.` : 'A ship can be near. Time stands still.', scan: v.seen === 'now' && v.unseen ? { on: P.scan, text: P.scan ? 'The scan starts with this turn' : 'Scan: show the parts inside' } : null, hint: this.msg || this.hint(off, L, fc), warn: !!this.msg, lead, tags, dots: this.dots(), fc, blind, rows, sel: this.sel, home: !!this.own && !this.done, side: this.side(fc), orders: [n, most],
      me: `<b>${S.ship.name}</b>, your ship: shield ${S.on ? `${Math.round(fill * 100)}% full` : '<span class="alarm">off</span>'}, heat ${S.hot ? '<span class="alarm">too high, the guns stop</span>' : `${Math.round(clamp(heat, 0, 1) * 100)}%`}, ${this.stock()} missiles, ${S.guns.filter((p) => p.ok).length} of ${S.guns.length} guns. Turn ${b.turns + 1}. Your pilot: <b>${n} of ${most}</b> orders.` });
    if (this.cells) this.map(L);
  }
  rock(id) { return id === 'ring' ? 'The ring' : this.b.rocks.bodies.find((q) => q.id === id)?.name || 'the rock'; }
  hint(off, L, fc) {
    const in0 = this.v.missiles.filter((m) => m.kind === 'missile'); if (in0.length > 3 && in0[0].eta < 14 && !this.P.guard.length) return `${in0.length} missiles arrive in ${sec(in0[0].eta)}. Press D: flak barrage, decoys or a full shield can stop them.`;
    const v = this.v, s = v.foe.shield, S = this.b.sides[0], P = this.P; if (!this.b.turns && v.seen === 'now' && !s.has) return 'It has no shield. Plate protects its bridge and reactor, and its guns less. Aim at its guns, then press Run.'; if (!this.b.turns && v.seen === 'now') return `Its shield stops everything. ${off ? `Your guns fill it. With this plan it goes off at ${sec(off[0])}.` : 'Your guns fill it until it goes off.'} Your guns aim at its nearest gun. Click a part to change that, then press Run.`; if (v.seen === 'never') { const w = this.warm[0]; return w ? `${w.name} is ${w.kelvin.toFixed(1)} degrees too warm. A ship hides behind it. Click ${w.name}: your guns wait and shoot when the ship comes out.` : 'Look at the chart: a ship can hide in the black cells.'; }
    if (v.seen === 'memory') return `You do not see it now. ${this.warm[0] ? `${this.warm[0].name} is too warm: it hides there.` : 'It is behind a rock.'}`; if (L?.body && P.S.some((q) => q.on)) return `${L.body.name} blocks your guns. ${P.move.what === 'out' ? 'Your ship steps out now.' : 'Step out to shoot.'}`;
    if (!S.on) return this.place.rocks.length ? 'Your shield is off. A rock can stop what comes.' : 'Your shield is off and cools. Break their guns, or press D for defense.'; if (!s.has) return 'It has no shield now. Every shot hits.'; if (this.v.foe.flees) return this.v.foe.flees.bare <= 0 && !s.on ? 'It is about to jump, and it has no shield. Break its Folder engine now.' : 'It loads its Folder engine to jump away. Break that engine or its drives.'; if (!s.on && !s.broke) return 'They took their shield down to cool it. Strike now: it can come back at any second.'; if (!s.on) { const e = fc.off[0]?.[1] ?? 0; return e >= 25.9 ? 'Its shield is off. Strike now.' : `Its shield is off for ${Math.max(1, Math.round(e))} s more. Strike now.`; }
    if (off && off[0] < 20) return `Your guns fill its shield. It goes off at ${sec(off[0])}. ${this.stock() ? 'Let the missiles land after that.' : 'After that your guns reach the hull.'}`; if (v.foe.hot) return 'It is too hot and its guns stop. Fill its shield now.'; return `Its shield is ${Math.round(s.Q / Math.max(1, s.cap) * 100)}% full. Keep your guns on it until it goes off.`;
  }
  side(fc) {
    const b0 = this.b, { P, v } = this, S = this.b.sides[0], T = (on) => [['t:-0.5', '&minus; 0.5 s', false, !on], ['t:0.5', '+ 0.5 s', false, !on]], row = this.row(), o = this.aims(), at = this.target(o), what = at != null ? v.foe.parts.find((p) => p.i === at).name : null, w = this.warm[0] && v.seen !== 'now' ? this.warm[0] : null;
    if (o) { const name = this.title(o), arm = o.arm, q = this.done.get(o), same = P.S.filter((s) => s.arm === arm).length, more = [...(arm === 'missiles' ? same < 3 : o.guns.length > 1) ? [['split', arm === 'missiles' ? 'One more salvo' : 'Split']] : [], ...same > 1 ? [['join', 'Join']] : []];
      if (arm === 'missiles') { const win = best(fc), n = this.stock(); return { title: o.on ? `${name}: ${what || 'no target'}` : `${name}: hold`, what: o.on && q.long ? q.long : `They fly for ${sec(fc.fall)}. A shield stops them all, so let them land when it is off.`, chips: [['on', o.on ? 'Hold' : 'Launch', false, at == null], ...(win != null ? [['best', 'Best time', false, at == null]] : []), ...T(o.on), ['half', o.n ? `Send all ${n}` : 'Send half', false, !o.on || n < 2], ...more] }; }
      const live = o.guns.map((i) => S.P[i]).filter((p) => p.ok), does = { rail: () => { const k = live.map((p) => (1 - p.cap / p.need) * p.need / (p.mw * 1e6)); return `${live.length} gun${live.length === 1 ? '' : 's'}, one shot each in 10 s. ${Math.min(...k) < .1 ? 'Ready now.' : `Ready in ${sec(Math.min(...k))}.`}`; }, laser: () => 'It fills the shield, then it burns through plate.', lance: () => 'It shoots the heat of your own ship, and cools you.', beam: () => 'It stops people behind plate. No use on machines.', emp: () => 'It stops machines and automatic parts for 30 s.' }[arm]();
      return { title: P.smash != null && HAMMER.has(arm) ? `${name}: break ${this.rock(P.smash)}` : P.watch != null ? `${name}: wait for ${this.rock(P.watch)}` : o.on && what ? `${name}: ${what}` : `${name}: hold`, what: P.smash != null && HAMMER.has(arm) && this.smashText() ? this.smashText() : `${does} ${o.on && q.long ? q.long : v.seen === 'now' ? 'Click a part of the ship to aim.' : ''}`, chips: [['on', o.on && at != null ? 'Hold fire' : 'Fire', false, at == null && !v.foe.parts.length], ...T(o.on && at != null), ...more, ...(arm === 'laser' || arm === 'lance' ? this.cutChip() : []), ...(HAMMER.has(arm) ? this.smashChip() : []), ...(w && arm === 'rail' ? [[`watch:${w.body}`, `Aim at ${w.name}`, P.watch === w.body]] : [])] }; }
    if (row === 'guard') { const g = P.guard.at(-1), d = GUARDS.find((q) => q[0] === g?.do), has = (k) => P.guard.some((q) => q.do === k), D = defenses(b0), no = (k) => (k === 'raise' && has('drop') ? '' : D[k].no), left = { decoy: `, ${Math.floor(S.decoys / 3)} left`, sand: `, ${S.sands} left` };
      return { def: true, title: d ? `${d[1]} at ${sec(g.t || 0)}` : 'Defense', what: d ? `${d[3]}.` : 'Each one has a price. Choose one, then set its second.', chips: [...GUARDS.map(([k, t, cost]) => [`guard:${k}`, t, has(k), !!no(k) && !has(k), no(k) || `${cost}${left[k] || ''}`]), ...T(!!g)] }; }
    const m = P.move, rocks = !!this.cells, k0 = Math.min(MOVE.most, surge(S, b0.push(S)) * (P.couch && !S.couched ? COUCH.g : 1)), chips = rocks ? [...['hold', 'near', 'far', 'hide', 'over', 'under', 'out'].map((k) => [`move:${k}`, MOVES[k], m.what === k]), ['hard', 'Hard burn', !!m.hard, !m.to || k0 <= 1, m.to && k0 > 1 ? `${k0.toFixed(1)} x, ${Math.round(this.costs(m, true).cost)} m/s` : ''], ['high:1', 'Up 100 m', false, false, 'Page Up'], ['high:-1', 'Down 100 m', false, false, 'Page Down'], ['couches', 'All in couches', !!P.couch, S.couched || !P.couch && !!S.couchEnd && b0.t < S.couchEnd + COUCH.rest, S.couchEnd && b0.t < S.couchEnd + COUCH.rest ? 'the crew rests' : 'guns wait'], ['move:flee', MOVES.flee, m.what === 'flee']] : ['hold', 'near', 'far', 'flee'].map((k) => [`move:${k}`, MOVES[k], m.what === k]); return { def: rocks, title: rocks && m.to ? `${MOVES[m.what] || 'On its way'}: height ${this.high(m.to[2])}` : MOVES[m.what] || 'On its way', what: m.no || rocks && m.to && this.trip(m) || rocks && m.what === 'hold' && 'Click a hex on the chart, or choose a move.' || { hold: 'The ship stays where it is.', near: 'Shots and missiles arrive sooner, for both ships.', far: 'Shots and missiles need more time, for both ships.', flee: `The jump needs ${Math.round(this.b.leaveIn)} s, your drives and your Folder engine. For the last ${Math.round(this.b.bare)} s you have no shield. The jump costs ${jump(b0, this.burn)} kg of nevenite now, and more with each turn and with heat.` }[m.what] || 'The ship goes on to its place.', chips };
  }
  // the choice that the ground gives the guns: break a rock, and its dust hides both ships. options() of field-battle.js, so the page and the captains have the same numbers
  ground() { const key = `${this.b.turns}/${this.b.t}`; if (this.gkey !== key) { this.gkey = key; this.gnow = options(this.b, 0, this.v); } return this.gnow; }
  smashChip() { const o = this.ground().find((q) => q.what === 'smash'); return o ? [[`smash:${o.order.body}`, `Break ${this.rock(o.order.body)}`, this.P.smash === o.order.body]] : []; }
  smashText() { const o = this.ground().find((q) => q.what === 'smash'); return o && this.P.smash != null ? `${o.gain} ${o.price}` : ''; }
  // light can cut a wreck open: first the one that stands in the way, else the nearest one with a free line. While the guns cut, the button stops them
  cutChip() { const S = this.b.sides[0], P = this.P, R = this.b.rocks, me = [S.at[0], S.y, S.at[1]], far = (q) => { const m = middle(q); return Math.hypot(m[0] - me[0], m[1] - me[1], m[2] - me[2]); }, id = P.cut ?? S.cut ?? (this.L?.body?.thin ? this.L.body.id : R.bodies.filter((q) => q.thin && !q.piece && q.balls.length > 1 && far(q) < 4000 && (block(R, me, middle(q)) ?? q) === q).sort((a, c) => far(a) - far(c))[0]?.id), q = R.bodies.find((x) => x.id === id); return q?.thin && !q.piece && q.balls.length > 1 ? [[`cut:${q.id}`, `Cut ${q.name}`, P.cut !== undefined ? P.cut != null : S.cut === q.id, false, q.slit ? `${Math.round(q.slit * 100)}%` : '']] : []; }
  news(e) { const own = e.side === 0; if (own && e.kind === 'order' && e.do === 'missiles' && e.wait) this.say('The missiles wait until the crew is back.'); else if (e.kind === 'mine' && (own || this.seen())) this.say(own ? 'A mine wakes and flies at you.' : 'A mine wakes and flies at them.'); else if (e.kind === 'cut' && (own || this.seen())) this.say(`${this.rock(e.body)}: the light cuts it in two.`); else if (e.kind === 'order' && e.do === 'smash' && !e.failed && (own || this.seen())) this.say(own ? `The guns break ${this.rock(e.body)}. The dust spreads.` : `They break ${this.rock(e.body)}. The dust spreads.`); else if (e.kind === 'piece' && (own || this.seen())) this.say('A large piece breaks off. It can hide a ship.'); else if (own && e.kind === 'order' && e.do === 'couches' && !e.failed) this.say('All people lie down. The guns wait.'); else if (own && e.kind === 'order' && e.do === 'stations' && e.hurt) this.say(`The hard burn hurt ${e.hurt} ${e.hurt === 1 ? 'person' : 'people'}.`); }
  // ---------- height. The chart shows what the ship sees at the height of its goal
  high(y = this.b.sides[0].y) { const h = Math.round(y / 10) * 10; return h ? `${h > 0 ? '+' : '&minus;'}${Math.abs(h)} m` : '0 m'; }
  goal() { const S = this.b.sides[0], to = this.P.move.to; return to ? [to[0], to[1], to[2] ?? S.y] : [S.at[0], S.at[1], S.y]; }
  // a new goal. It says why when the ship cannot go there
  aimAt(to, what) { const S = this.b.sides[0], R = this.b.rocks, m = this.P.move, hard = !!m.hard; if (Math.abs(to[2]) > highest(S)) this.msg = `The pilot goes no more than ${Math.round(highest(S))} m up or down.`; else if (!clearAt(R, S, to)) this.msg = 'A rock is there. Choose another height or another place.'; else if (!route(R, S, to)) this.msg = 'There is no free way to that place.'; else this.P.move = { what, to, hard }; }
  costs(m, hard = m.hard) { return this.b.trip(this.b.sides[0], m.to, !!hard, !!this.P.couch); }
  // what the move costs, in words
  trip(m) { const S = this.b.sides[0], p = this.b.push(S), q = this.costs(m); return !(p > 0) ? 'No drive works. The ship cannot move.' : q.short > 5 ? `A rock stops it ${Math.round(q.short)} m before that place.` : !(q.time < 300) ? 'Too little propellant is left for this way.' : `It needs about ${Math.round(q.time)} s, and ${Math.round(q.cost)} of ${Math.round(S.dv)} m/s of propellant.${q.soft ? ' That is too little for a hard burn, so it burns as usual.' : ''}${this.ringCost(m.to)}`; }
  // the ring breaks parts of a ship on its way through the plane: the same number as the captains use
  ringCost(to) { const n = this.b.terrain ? toll(this.b.sides[0], this.b.rocks.sheet, to) : 0; return n < .3 ? '' : ` The ring breaks about ${n < 1.5 ? '1 part' : `${Math.round(n)} parts`} of your ship on this way.`; }
  map(L) {
    const { v, b } = this, S = b.sides[0], G = this.goal(); for (const c of this.cells) c[1] = G[2]; this.dark = shadow(b.rocks, eyes(b, S), this.cells, this.dark); const col = FAC, rocks = b.rocks.bodies, extra = { clouds: b.rocks.clouds, mines: b.mines.filter((m) => m.live).map((m) => m.c), sun: b.sun?.dir }, ships = [{ at: [...S.at, S.y], yaw: S.yaw, len: S.ship.len, col: '#ffffff' }], names = [['You', [...S.at, S.y], 'up']]; if (v.place) { ships.push({ at: v.place, yaw: v.seen === 'now' ? this.foeShip().yaw : Math.PI, len: 560, col: col[v.foe.fleet]?.[1] || '#c9b38a', old: v.seen !== 'now' }); names.push([v.seen === 'now' ? v.foe.name : 'Last place', v.place, 'up']); }
    for (const w of this.warm.slice(0, 1)) { const q = rocks.find((r) => r.id === w.body).balls[0].c; names.push(['Too warm', [q[0], q[2], q[1]], 'r']); } if (L?.body && v.place) names.push([`Blocked by ${L.body.name}`, [L.a[0] + (L.b[0] - L.a[0]) * L.at / 13000, 300], 'r']); this.panel.draw({ ...extra, far: this.far, height: G[2], cells: this.cells, r: this.cellR, dark: this.dark, rocks, ships, warm: this.warm.slice(0, 1), line: v.seen === 'now' || v.place ? L : null, goal: this.P.move.to && G, names, ring: !!b.rocks.sheet, note: `${this.P.move.to ? 'Your goal' : 'Your ship'}: height ${this.high(G[2])}. ${b.rocks.sheet ? `The ring lies at height ${Math.round(b.rocks.sheet.y)}. ` : ''}At this height you see nothing in the black cells.<br>The chart draws heights larger than they are. The numbers are true.` });
  }

  // ---------- what the player does. Every touch ends the demonstration
  act(a, x) { const r = this.order(a, x); this.changed?.(); return r; } // a paused page draws again after each order
  order(a, x) {
    if (this.dead) return false; const key = a === 'key' ? x : null; if (key === 'Tab' && this.b?.many && this.mode === 'plan') { const list = contacts(this.b, 0).filter((c) => c.hostile && c.seen === 'now'); if (list.length > 1) { const i = list.findIndex((c) => c.k === this.targetK); this.act(`ship:${list[(i + 1) % list.length].k}`); return true; } } if (key && (key === 'Tab' || key === 'Shift' || key === 'Escape' && !this.own)) return false; if (this.own && (key === 'Escape' || a === 'dock')) { this.own.back(); return true; } if (this.auto || !this.touched) { const was = this.auto; this.touched = true; this.auto = false; if (was) this.pilot = null; this.panel.note(''); if (was && this.mode === 'film') return true; } this.idle = 0;
    if ((a === 'mine' || key === 'c' || key === 'C') && this.pilot && this.mode === 'film') { this.pilot = null; this.panel.note('You take command after this turn.'); return true; }
    if (key) { if (key === ' ' && document.activeElement?.dataset?.act) return false; // Space presses the button with the focus. Enter always runs the turn
       if (this.mode === 'done') { if (key === 'Enter' && document.activeElement?.dataset?.act) return false; if (key === 'Enter' || key === ' ') { this.act(this.done ? 'dock' : 'again'); return true; } return false; } if (this.mode === 'brief') { if (key === 'Enter' && document.activeElement?.dataset?.act) return false; /* it presses the card with the focus */ const q = { 1: 'fight', f: 'fight', Enter: 'fight', 2: 'auto', a: 'auto', 3: 'flee', l: 'flee' }[key]; if (!q) return false; this.act(`choose:${q}`); return true; } if (this.mode !== 'plan') return false; const n = this.rows().length, q = { ArrowLeft: 't:-0.5', ArrowRight: 't:0.5', ...(this.cells && { PageUp: 'high:1', PageDown: 'high:-1' }), r: 'hard', h: 'move:hide', o: 'move:over', u: 'move:under', t: 'next', Enter: 'go', ' ': 'on', f: 'on', s: 'split', j: 'join', g: 'scan', b: 'best', d: 'tab:guard', m: 'tab:move', w: 'tab:' }[key.length === 1 ? key.toLowerCase() : key]; if (key >= '1' && key <= '9' && +key <= n) this.sel = +key - 1; else if (key === 'ArrowUp' || key === 'ArrowDown') this.sel = (this.sel + (key === 'ArrowUp' ? n - 1 : 1)) % n; else if (q) return this.act(q), true; else return false; this.msg = ''; this.frame(); this.render(); return true; }
    const [k, q] = a.split(':'); this.ear.order(k, q); if (k === 'again' || k === 'see') { if (this.done) return; this.begin(k === 'see' ? this.hist : null); if (k === 'see') { this.turnNo = 0; this.panel.note('Replay with both ships in sight'); this.runTurn(); } else this.brief(); return; } if (k === 'choose' && this.mode === 'brief') { this.pilot = q === 'fight' ? null : q; if (this.pilot) this.panel.note(NOTE[this.pilot]); this.plan(); return; } if (this.mode !== 'plan') return; if (k === 'tab') { const i = q ? this.rows().findIndex((r) => r.row === q) : 0; this.sel = i; this.msg = ''; this.frame(); this.render(); return; }
    if (k === 'cap' && this.b?.many) { const [, ck, field, val] = a.split(':'), slot = +ck, S = this.b.sides[slot]; if (S && slot > 0 && !S.end && (S.team ?? slot) === (this.b.sides[0]?.team ?? 0)) { const cur = this.captainOrder(slot); if (field === 'style' && ['full', 'outlast', 'now', 'save'].includes(val)) this.capOrders.set(slot, { ...cur, style: val }); else if (field === 'on' && this.b.sides[+val] && !this.b.sides[+val].end && this.b.hostile(S, this.b.sides[+val])) this.capOrders.set(slot, { ...cur, on: +val }); this.renderCaptainOrders(); } return; }
    if (k === 'ship' && this.b?.many) { const nk = +q; if (this.b.sides[nk] && !this.b.sides[nk].end && this.b.hostile(this.b.sides[0], this.b.sides[nk])) { this.targetK = nk; this.v = this.eyes.see(sight(this.b, 0, this.m.ai?.[nk] || null, nk), this.b); this.P.S.forEach((s) => { s.onShip = nk; s.at = this.nearest(); }); this.frame(); this.render(); } return; } if (k === 'go') return void this.runTurn(); this.msg = ''; const was = copy(this.P), old = this.price(); this.change(k, q, x); if (['at', 't', 'on', 'split', 'join', 'next', 'aim'].includes(k)) { const o = this.aims(); if (o?.guns) for (const s of this.P.S) if (s.arm === o.arm) s.own = true; } // a pilot has a limit. The order that is too many goes back, and the player hears why
    if (this.price() > budget(this.b) && this.price() > old) { this.P = was; this.sel = Math.min(this.sel, this.rows().length - 1); this.msg = `Your pilot can give ${budget(this.b)} orders in one turn. Join some guns, or hold one.`; } this.render();
  }
  change(k, q, x) {
    const P = this.P, row = this.row(), o = this.aims();
    if (k === 'row') { this.sel = +q; this.frame(); } if (k === 'at') { this.sel = +q; this.set(clamp(Math.round(x * 2) / 2, 0, 9.5)); }
    if (k === 't') { const c = o || (row === 'guard' ? P.guard.at(-1) : null); if (c) this.set(clamp((c.t || 0) + +q, 0, 9.5)); }
    if (k === 'on' && o) { o.on = !(o.on && this.target(o) != null); if (o.on && this.target(o) == null) o.at = this.all(); } if (k === 'half' && o) { const n = this.stock(), rest = P.S.reduce((a, s) => a + (s !== o && s.arm === 'missiles' && s.on ? s.n || n : 0), 0); o.n = o.n ? rest ? Math.max(1, n - rest) : undefined : Math.ceil(n / 2); } if (k === 'best' && o?.arm === 'missiles') { const t = best(this.fc); if (t != null) { o.on = true; o.t = t; } }
    if (k === 'split' && o) { P.S = split(P.S, this.sel); if (o.arm === 'missiles' && P.S[this.sel + 1]?.arm === 'missiles') { const n = this.stock(), h = Math.ceil(n / P.S.filter((s) => s.arm === 'missiles').length); for (const s of P.S) if (s.arm === 'missiles') s.n = h; } } if (k === 'join' && o) { P.S = join(P.S, this.sel); this.sel = P.S.findIndex((s) => s.arm === o.arm); if (o.arm === 'missiles') delete P.S[this.sel].n; } if (k === 'scan' && this.v.unseen && this.v.seen === 'now') P.scan = !P.scan;
    if (k === 'next' && o) { const g = this.groups().filter((c) => c.ok.length), i = g.findIndex((c) => c.ok.some((p) => p.i === this.target(o))); if (g.length) this.aim(o, g[(i + 1) % g.length]); } if (k === 'aim') { const g = this.groups().find((c) => c.id === q); if (!o) this.sel = 0; const c = this.aims(); if (c && g?.ok.length) this.aim(c, g); }
    if (k === 'smash') P.smash = P.smash === +q ? undefined : +q; if (k === 'cut') { const S = this.b.sides[0], on = P.cut !== undefined ? P.cut != null : S.cut === +q; P.cut = on ? S.cut == null ? undefined : null : S.cut === +q ? undefined : +q; } if (k === 'couches') { P.couch = !P.couch; if (P.couch && P.move.to) P.move = { ...P.move, what: P.move.what === 'go on' ? 'hex' : P.move.what, hard: true }; } if (k === 'watch') { this.sel = 0; P.watch = P.watch === +q ? null : +q; } if (k === 'guard') { const i = P.guard.findIndex((g) => g.do === q); if (i >= 0) { P.guard.splice(i, 1); if (q === 'drop') P.guard = P.guard.filter((g) => g.do !== 'raise'); } else P.guard.push({ t: q === 'raise' ? Math.min(9.5, (P.guard.find((g) => g.do === 'drop')?.t ?? -4) + 4) : defenses(this.b)[q].from, do: q, ...(q === 'roll' && { dur: 10 }) }); }
    if (k === 'hex' && x && this.cells) { const G = this.goal(), c = this.panel.pick3(x, this.cells); if (c) { this.sel = this.rows().length - 1; this.aimAt([c[0], c[2], G[2]], 'hex'); } } if (k === 'high' && this.cells) { const G = this.goal(), to = [G[0], G[1], Math.round((G[2] + +q * HIGH) / HIGH) * HIGH]; for (let h = to[2] + +q * HIGH; Math.abs(h) <= highest(this.b.sides[0]) && !clearAt(this.b.rocks, this.b.sides[0], to); h += +q * HIGH) to[2] = h; /* over a rock that is in the way */ this.sel = this.rows().length - 1; this.aimAt(to, 'hex'); } if (k === 'hard' && P.move.to && this.cells) P.move = { ...P.move, what: P.move.what === 'go on' ? 'hex' : P.move.what, hard: !P.move.hard };
    if (k === 'move' && (this.cells || !['hide', 'out', 'over', 'under'].includes(q))) { this.sel = this.rows().length - 1; const S = this.b.sides[0], R = this.b.rocks, from = this.from(), up = { over: 1, under: -1 }[q], to = q === 'hide' ? hide(R, S, from, { close: true }) : q === 'out' ? stepOut(R, S, from) : up ? R.sheet && (S.y - R.sheet.y) * up < 0 && hide(R, S, from, { up }) /* through the ring */ || stepOut(R, S, from, { up }) || hide(R, S, from, { up }) : null; P.move = { what: q, ...(to && { to, hard: !!P.move.hard }), ...(q === 'near' && { way: -1 }), ...(q === 'far' && { way: 1 }) }; if (['hide', 'out', 'over', 'under'].includes(q) && !to) P.move = { what: 'hold', no: q === 'hide' ? 'No rock near you can hide the ship.' : 'There is no free place near the ship.' }; else if (to && Math.hypot(to[0] - S.at[0], to[1] - S.at[1], (to[2] ?? S.y) - S.y) < 20) P.move = { what: 'hold', no: q === 'hide' ? 'The ship is behind the rock now.' : 'The ship has a free line now.' }; }
  }
  set(t) { const o = this.aims(); if (o) { if (this.target(o) == null) return; o.on = true; o.t = t; } else if (this.row() === 'guard' && this.P.guard.length) this.P.guard.at(-1).t = t; }
  // first click: the group, then one part after the other
  aim(o, g) { const now = this.target(o), i = g.ok.findIndex((p) => p.i === now), here = o.on && i >= 0; const one = here && g.ok.length > 1 ? g.ok[this.P.only === now ? (i + 1) % g.ok.length : i] : g.ok.find((p) => p.line) || g.ok[0]; this.P.only = here && g.ok.length > 1 ? one.i : null; o.on = true; o.at = [one.i, ...g.ok.filter((p) => p !== one).map((p) => p.i), ...this.all().filter((j) => !g.ok.some((p) => p.i === j))]; this.P.watch = null; }

  // ---------- the turn
  runTurn() {
    let own; if (this.replay) { this.m.next(); own = this.replay[this.turnNo++]; } else { own = this.pilot === 'auto' ? autoOrders(this.b, (v, b) => this.eyes.see(v, b)) : this.pilot === 'flee' ? fleeOrders(this.b, (v, b) => this.eyes.see(v, b)) : this.orders(); this.hist.push(own); } { const F = this.foeShip(), s = this.v?.foe.shield; this.bias = !this.replay && this.v?.seen === 'now' && s?.has && s.cap ? s.Q / s.cap - F.Q / Math.max(1, this.b.cap(F)) : 0; } /* the film shows their shield as the sensors measure it, with the same error as the plan */ this.light(1); if (this.b.many) { const myTeam = this.b.sides[0]?.team ?? 0; const all = this.b.sides.map((S, k) => { if (k === 0) return own; if (S.end || !this.b.arrived(S)) return []; if ((S.team ?? k) === myTeam) { const ord = this.captainOrder(k); return shipOrders(this.b, k, { style: ord.style, on: ord.on, cover: this.b.rocks.bodies.length ? 'peek' : null }).orders; } return this.m.ai?.[k] || []; }); this.b.begin(all); } else this.b.begin([own, this.m.enemy]); this.t0 = this.b.t; this.ear.mode('film'); this.mode = 'film'; this.clock = this.acc = 0; this.lines = []; this.rules = 0; this.panel.mode('film'); this.who = 0; this.hold = 0; this.fresh = true; this.want = null; this.more = true; this.stage.mark(); this.stage.mark(); if (this.ctx.calm) this.finish();
  }
  finish() { while (this.more) this.tock(); this.close(); }
  markSeen() { if (!this.b?.sides) return; this.saw ??= this.b.sides.map((_, k) => k === 0); for (let k = 1; k < this.b.sides.length; k++) if (!this.saw[k] && (this.b.many ? this.b.seesPair(0, k) : this.b.sides[0].sees)) this.saw[k] = true; }
  tock() { const a = performance.now(); this.stage.mark(); this.more = this.b.tock(); this.rules += performance.now() - a; this.markSeen(); this.stage.read((e) => { this.tell(e); this.news(e); }); this.big(); }
  // the hull model says what breaks. The camera is there when it starts, and stays for five seconds
  big() { const myTeam = this.b.sides[0]?.team ?? 0; this.b.sides.forEach((S, k) => { const l = S.sim?.log || []; if (this.told[k] > l.length) this.told[k] = 0; for (; this.told[k] < l.length; this.told[k]++) { const e = BIG.find(([q]) => q.test(l[this.told[k]].text)); if (!e) continue; const mine = k === 0, ally = !mine && (S.team ?? k) === myTeam; if (!mine && !ally && !(this.b.many ? this.b.seesPair(0, k) : this.seen())) continue; const text = `${mine ? 'Your' : ally ? 'Your escort\'s' : 'Their'} ${e[1]}`; if (!this.lines.includes(text)) this.say(text); if (e[2]) { this.who = k; this.hold = -2; this.fresh = true; } else if (!mine && !ally) this.want = 1; } }); }
  say(l) { if (this.b.rocks.sheet) l = l.replace('The rock hides', 'The ring or a rock hides').replace('from behind the rock', 'into sight'); this.age = 0; this.lines.push(l); if (this.lines.length > 2) this.lines.shift(); }
  tell(e) {
    this.ear.log(e, this.b.sides[e.side]?.ship.fleet);
    if (e.kind === 'sight' && e.on && !e.side) this.bias = 0; const S = this.b.sides[e.side]; if (!S) return; const myTeam = this.b.sides[0]?.team ?? 0, mine = e.side === 0, ally = !mine && (S.team ?? e.side) === myTeam, friendly = mine || ally, see = friendly || this.replay || (this.b.many ? this.b.seesPair(0, e.side) : this.seen()); let l = null; if (e.kind === 'shield') l = e.on ? mine ? 'Your shield is on again.' : ally ? 'Your escort\'s shield is on again.' : 'Their shield is on again.' : e.why === 'full' ? mine ? 'Your shield is full and goes off.' : ally ? 'Your escort\'s shield is full and goes off.' : 'Their shield is full and goes off. Strike now.' : e.why === 'jump' ? mine ? 'Your shield goes down for the jump.' : ally ? 'Your escort\'s shield goes down for the jump.' : 'Their shield goes down for the jump. Strike now.' : null; else if (e.kind === 'order' && (e.do === 'stay' || e.do === 'flee' && e.failed) && see) l = `${mine ? 'You' : ally ? 'Your escort' : 'They'} cannot jump: ${this.b.stuck(S)}.`; else if (e.kind === 'lost') { const known = friendly || this.replay || this.eyes.sees(this.b, e.part, e.side); this.lost[e.side].push(known); if (!known && see) l = 'Something inside it breaks.'; else if (see) l = `${mine ? 'You lose' : ally ? 'Your escort loses' : 'They lose'}: ${S.P[e.part]?.name || 'a part'}.`; } else if (e.kind === 'sight' && mine) { l = e.on ? 'A ship comes out from behind the rock.' : 'The rock hides the other ship.'; if (e.on) this.want = 1; } else if (e.kind === 'heat' && e.hot) l = mine ? 'Your ship is too hot. The guns stop.' : ally ? 'Your escort is too hot. Its guns stop.' : see ? 'They are too hot. Their guns stop.' : null; else if (e.kind === 'blocked' && mine && e.body != null && !this.lines.some((q) => q.includes('blocks'))) l = `${this.rock(e.body)} blocks your guns.`; else if (e.kind === 'miss' && e.what === 'slug' && !this.lines.some((q) => q.includes('miss'))) l = mine ? 'You moved: their shots miss.' : ally ? 'Your escort moved: their shots miss.' : 'It moved: your shots miss.'; else if (e.kind === 'rock' && !this.lines.some((q) => q.includes('stops'))) l = `${this.rock(e.body)} stops ${friendly ? 'their' : 'your'} shot.`; else if (e.kind === 'order' && e.do === 'missiles' && !e.failed) l = mine ? 'Your missiles leave.' : ally ? 'Your escort\'s missiles leave.' : see ? 'Their missiles leave.' : 'Missiles come from behind a rock.'; else if (e.kind === 'leave') l = mine ? 'Your crew leaves the ship.' : ally ? 'Your escort\'s crew leaves the ship.' : 'Their crew leaves the ship.'; else if (e.kind === 'stun' && mine && !this.lines.some((q) => q.includes('pulse'))) l = 'A pulse stops your machines for 30 s.'; if (l) this.say(l);
  }
  seen() { return this.replay || this.b.sides[0].sees; }
  close() {
    this.markSeen(); this.b.end(); this.cost.rules.push(this.rules); const o = this.b.over; if (!o) { if (this.replay && this.turnNo < this.replay.length) return this.runTurn(); if (!this.replay) return this.plan(); } this.mode = 'done'; this.idle = 0; this.panel.note(''); this.panel.mode('done'); if (this.replay) { this.replay = null; return; } const myTeam = this.b.sides[0]?.team ?? 0, nameOf = (S) => (S && ((S.team ?? S.k) === myTeam || this.saw?.[S.k]) ? S.ship.name : 'an unknown ship'), f = nameOf(this.foeShip()), me = this.b.sides[0].ship.name, win = o.winner === 0, how = o.how, n = this.b.turns; this.ear.end(o.winner == null ? null : win);
    if (this.b.many && this.done) { const lines = this.b.sides.map((S) => `${nameOf(S)}: ${S.end ? S.end.how : (win === (S.team === 0) ? 'standing' : 'beaten')}`).join('; '); this.panel.over(win ? 'Victory' : o.winner == null ? 'No winner' : 'Lost', [lines, ...this.sum()], [['dock', 'Go on']]); this.renderOffers(); return; }
    const [h, t] = o.winner == null ? ['No winner', 'Both ships are out of the fight.'] : win ? how === 'capture' ? ['Captured', `${f} is yours.`] : how === 'leaves' || how === 'breaks off' ? ['Victory', `${f} breaks off and leaves.`] : how === 'arms' ? ['Victory', `${f} has no weapon left.`] : ['Victory', `${f} is out of the fight.`] : this.b.sides[0].flee && how === 'leaves' ? ['Retreat', `${me} gets away. The jump costs ${jump(this.b, this.burn)} kg of nevenite.`] : how === 'capture' ? ['Lost', `They have ${me}.`] : how === 'leaves' || how === 'breaks off' ? ['Retreat', `${me} cannot win and leaves.`] : ['Lost', how === 'arms' ? `${me} has no weapon left.` : `${me} is out of the fight.`];
    if (this.done) { this.panel.over(h, [t, ...this.sum()], [['dock', 'Go on']]); this.renderOffers(); return; }
    this.panel.over(h, [t, `${n} turns, ${Math.round(this.b.t)} s. You lost ${this.lost[0].length} part${this.lost[0].length === 1 ? '' : 's'}. You saw ${this.lost[1].filter(Boolean).length} of theirs break.`], [['again', 'Fight again'], ['see', 'See it again'], ...(this.own ? [['dock', 'Back to the yard']] : [])]); this.fresh = true; this.who = o.winner === 0 && this.seen() ? 1 : 0; this.hold = 0;
  }
  renderOffers() {
    if (this.offersEl) { this.offersEl.remove(); this.offersEl = null; }
    if (!this.done || !this.panel?.el || !this.b?.out) return;
    const myTeam = this.b.sides[0]?.team ?? 0;
    const live = this.b.out.filter((p) => (this.b.sides[p.side]?.team ?? p.side) !== myTeam && (p.alive || p.is === 'taken'));
    if (!live.length) return;
    const fleet = this.b.sides[0].ship.own || this.b.sides[0].ship.fleet;
    const list = offers(live, fleet);
    if (!list.length) return;
    const el = document.createElement('div');
    el.dataset.role = 'adrift-offers';
    const draw = () => {
      const pick = this.b.choice?.[0]?.do || 'save';
      const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
      el.innerHTML = `<p>${live.length} ${live.length === 1 ? 'person' : 'people'} outside:</p>` + list.map((o) => `<button type="button" data-offer="${esc(o.do)}">${o.do === pick ? '* ' : ''}${esc(o.say)} (${esc(o.gain)} ${esc(o.price)})</button>`).join(' ');
      for (const btn of el.querySelectorAll('[data-offer]')) {
        btn.onclick = () => { this.b.choice = [{ do: btn.dataset.offer }]; draw(); };
      }
    };
    draw();
    this.panel.el.appendChild(el);
    this.offersEl = el;
  }
  // the end of a fight of the world, in words
  sum() { const S = this.b.sides[0], n = S.crew.filter((m) => m.state === 'dead').length, gone = this.b.over.winner === 1 && !/leaves|breaks off/.test(this.b.over.how), was = this.had ?? 0, used = was - this.stock(), l = S.P.filter((p) => p.kind !== 'none' && !p.ok && !(p.worn >= 1)).map((p) => p.name); return [l.length ? `Lost: ${l.slice(0, 4).join(', ')}${l.length > 4 ? ` and ${l.length - 4} more` : ''}.` : 'No part of your ship is lost.', `${gone ? '' : n ? `${n} of your crew ${n === 1 ? 'is' : 'are'} down. ` : 'All of your crew can still work. '}${used > 0 ? `${used} of ${was} missiles are gone.` : was ? 'No missile is gone.' : ''}`]; }
  // a turn in which nothing flies and nobody is in sight goes faster
  slow() { return this.seen() || this.b.fly.length > 0 || this.lines.length > 0; }
  // which ship the picture shows: the one that is about to be hit, for 1.5 s or longer
  choose(dt) { this.hold += dt; const b = this.b, t = b.t; let out = false, come = false; for (const m of b.fly) if (m.t1 - t < 1.6 && m.t1 - t > .2) m.side ? come = true : out = true; let w = this.who; if (this.want === 1 && this.seen() && this.hold > .5) { w = 1; this.want = null; } else if (this.hold < 1.7) return; else if (out && this.who === 0 && this.seen()) w = 1; else if (come && this.who === 1) w = 0; else if (this.hold > 3) { w = this.seen() ? 1 - this.who : 0; this.fresh = true; } else return; if (w !== this.who || this.fresh) { this.who = w; this.fresh = true; this.hold = 0; } }

  step(t, dt) {
    if (!this.open && this.panel.el.isConnected) { this.open = true; this.panel.el.focus({ preventScroll: true }); } const jump = t - this.last; this.last = t; if (jump < -.5 && dt && !this.done) { this.begin(); this.plan(); } let d = jump > .5 ? jump : dt; const a = performance.now(); if (this.mode === 'film' && dt === 0) this.finish(); else while (d > 1e-6) { const h = Math.min(d, .1); d -= h; this.go(h); } this.draw(dt); this.cost.frame.push(performance.now() - a); if (this.cost.frame.length > 4000) this.cost.frame.length = 0;
  }
  demo() { this.auto = true; this.touched = false; this.pilot = 'auto'; this.ready = true; this.panel.note('Demonstration. Click or press a key to take command.'); this.plan(); }
  go(h) {
    this.idle += h; if (this.mode === 'plan') { if (!this.ctx.calm && !this.touched && this.idle > WAIT) { this.demo(); } return; }
    if (this.mode === 'brief') { if (!this.ctx.calm && !this.touched && this.idle > WAIT * 1.6) this.demo(); return; }
    if (this.mode === 'film') { this.acc += h * (this.pilot ? RATE * 2 : this.slow() ? RATE : RATE * 2.4); if ((this.age += h) > 4.5 && this.lines.length) { this.lines.shift(); this.age = 2; } while (this.acc >= TICK && this.more) { this.acc -= TICK; this.tock(); } this.choose(h); if (!this.more && this.acc > .8) this.close(); return; }
    if (this.done) { this.idle = Math.min(this.idle, 26); } /* a fight of the world is over one time */ else if (!this.ctx.calm && this.idle > (this.touched ? AGAIN : 11)) { this.begin(); this.brief(); if (!this.touched) this.idle = WAIT; } else if (this.idle < 25) for (const s of this.film.ships) s.u.step(h, true);
  }
  draw() {
    const film = this.film, g = this.stage, b = this.b, now = b.t + (this.mode === 'film' ? Math.min(this.acc, this.more ? TICK : 1) - TICK : 0), vis = this.seen(); if (this.mode === 'plan' || this.mode === 'brief') { g.draw(b.t, RATE, false, true); return; } g.pose(this.mode === 'film' ? clamp(this.acc / TICK, 0, 1) : 1); if (b.many) { for (let k = 1; k < film.ships.length; k++) film.ships[k].G.visible = !b.sides[k].end?.gone && b.arrived(b.sides[k]) && (b.seesPair(0, k) || this.mode === 'done'); } else film.ships[1].G.visible = !!vis || this.mode === 'done';
    g.shoot(this.who, clamp(this.hold / 4, 0, 3), this.fresh); this.fresh = false; if ((this.stamp = (this.stamp + 1) % 12) === 0) film.lights.sun.shadow.needsUpdate = true; g.draw(now, RATE, !vis); if (this.mode === 'film') this.panel.film(this.lines, b.t - this.t0, [b.many ? this.targetK : 1, 0].map((k) => { const S = b.sides[k] || b.sides[0]; return [S.on, clamp(S.Q / Math.max(1, b.cap(S)) + (k ? this.bias : 0), 0, 1), k === 0 || (b.many ? b.seesPair(0, k) : vis)]; }));
  }
  view() { const P = this.stage.vfx.pane, me = this; return { heard: this.ear.heard, names: FightEar.namesOf(...(this.b?.sides || []).map((q) => q.ship.fleet)), set changed(f) { me.changed = f; }, scene: P.scene, cam: P.cam, el: this.panel.el, loop: 0, still: 3, warm: (draw) => this.stage.warm(draw), step: (t, dt) => this.step(t, dt), drag: (x, y) => { if (this.mode === 'plan' || this.mode === 'brief') return; this.film.turn[0] -= x * 4; this.film.turn[1] = clamp(this.film.turn[1] + y * 2.5, -1.2, 1.2); }, zoom: (k) => { this.film.turn[2] = clamp(this.film.turn[2] * k, .4, 2.2); if (this.mode === 'plan' || this.mode === 'brief') { this.frame(); if (this.mode === 'plan') this.render(); } }, dispose: () => this.free(), fight: this }; }
  free() { if (this.dead) return; this.dead = true; this.offersEl?.remove(); this.shipsEl?.remove(); this.capsEl?.remove(); for (const [u, was] of this.burned || []) { u.uHit.value.forEach((v, i) => v.copy(was[0][i])); was[1].forEach((v, i) => { u.uAge.value[i] = v; }); } this.hush(); this.panel?.free(); this.stage?.free(); this.film.free(); }
}
const make = (id) => async (ctx) => { const f = new Fight(ctx, id); try { await f.load(); } catch (e) { f.free(); throw e; } return f.view(); };
// a fight in a field of makeField() (field-make.js), for the hexes of the map
export const inField = (place) => make(place);
// a ship from the builder in a fight: own = { G, ship, skill, burn, back } (yard-ship.js)
// the ship of the rules gets its places in the picture. The numbers of the parts differ between both, so the same kind of part within 1 m is the same one. A part that armed() added has no picture
export function pictured(ship, seen) { const free = [...seen.parts]; const parts = ship.parts.map((p) => { const i = free.findIndex((q) => q.part === p.part && Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1], q.p[2] - p.p[2]) < 1); if (i < 0) return p; const [q] = free.splice(i, 1); return { ...p, sim: q.sim }; }); return { ...ship, spec: seen.spec, parts }; }
// a fight of the world between two finished ships (play-world.js). place: from arena(). own, foe: { ship, G }: the ship for battle.js, and its model when it comes from a design. Without G the hull names the model. done(battle): one time, when the player goes on
export async function open(ctx, { place, own, foe, all = null, teams = null, come = null, done }) {
  const list = all?.length > 2 ? all : [own, foe];
  let over = false; const f = new Fight(ctx, { ...place, ships: list.map((q) => q.ship.hull || 'own'), ready: list.map((q) => q.ship), lend: list.map((q) => q.G), ...(teams && { teams }), ...(come && { come }) }, { skill: .5, back: () => { if (over || !f.b?.over) return; over = true; done(f.b); } }); f.touched = f.done = true;
  try { await f.load(); } catch (e) { f.free(); throw e; } f.had = f.stock(); return f.view();
}
export const trial = async (ctx, own, place = null) => { const f = new Fight(ctx, place || (own.ship.cls ? 'yard2' : 'yard1'), own); f.touched = true; try { await f.load(); } catch (e) { f.free(); throw e; } return f.view(); };
export const field = { id: 'field', group: 'combat', name: 'The fight', brief: 'A real fight in turns of 10 seconds. You aim each weapon at a part and set its second. Your ship shows only what it can see: scan to find the parts inside. Then time runs, and the rules decide what happens.',
  versions: { c1: ['In the open', 'A Union cruiser and no cover. Fill its shield, then let the missiles land.', make('c1')], l1: ['Between the rocks', 'A Spacer cruiser that knows the rocks. Go over or under a rock: it stops shots, light and sight.', make('l1')], a1: ['The ambush', 'A Jovian cruiser hides near you. One rock is too warm.', make('a1')], c2: ['The ring', 'A Reach cruiser that turns and burns harder than any human ship. Dive through the ring to hide.', make('c2')] } };
