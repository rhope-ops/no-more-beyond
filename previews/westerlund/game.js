// The game page: it shows the world, takes the orders of the player and gives them to the world (game-host.js). It holds no rule of the game. One scene is open at one time: the map, the view from the ship, or a fight; each loads its parts when it opens
import { Show } from './show.js';
import { sheet, put, num } from './show-charts-kit.js';
import { NAMES } from './intel-data.js';
import { Host } from './game-host.js';
import { mapView, hereView, tint } from './game-look.js';
import { ship } from './game-models.js';
import { isHex, fieldOf } from './game-hex.js';
import { GameSound } from './game-sound.js';
import { BACKGROUNDS, promises } from './backgrounds.js';
import { fresh as freshRun, read as readRun, write as writeRun } from './runsave.js';
import { TABS, GOOD, WHO, pod, contact, tug, gate, ESCORT, revolt, hush, talk, gang, summary, asked, around, data, redo, said } from './game-panels.js';
import { onPage } from './radar-page.js';
import { shipOn } from './radar.js';
import { openOpening } from './opening-page.js';
import { WAKE_AT_FACTION_PORT, defaultBgForFaction } from './opening.js';
const $ = (s) => document.querySelector(s), face = $('#face'), hud = $('#hud'), esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const el = (tag, o = {}, ...kids) => { const { attr, ...p } = o, e = Object.assign(document.createElement(tag), p); for (const k in attr) e.setAttribute(k, attr[k]); e.append(...kids.filter((k) => k != null)); return e; };
const SAVE = 'westerlund-game', RUNSAVE = 'westerlund-run', LOOK = 'westerlund-look', store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`, t = (kg) => (kg >= 1e5 ? num(kg / 1000) : kg >= 1000 ? (kg / 1000).toFixed(1) : (kg / 1000).toFixed(2)), REL = { war: 'Enemy', cold: 'They do not like you', none: 'Neutral', trade: 'Friendly', ally: 'Ally', own: 'You' };

// the engine that draws: the one of the show room, without its bars. It keeps the light level for a weak computer
class Stage extends Show {
  constructor() { let S = {}; try { S = JSON.parse(store.get(LOOK) || '{}'); } catch { /* a new one */ } const keep = () => store.set(LOOK, JSON.stringify(S)); super({ root: face, el, rate: () => null, note: () => null, ship, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, state: S, keep, sound: new GameSound(S, keep) }); this.on = true; this.play = true; this.group = 'game'; this.e = { id: 'game' }; this.face = face; }
  build() {} fail(key, x) { console.error(key, x); this.drop(); this.broke?.(x); }
  async show(make, wait = '') { this.drop(); const me = ++this.job; $('#load').textContent = wait; this.mood(); let v; try { v = await this.start(make, false); if (me === this.job) await this.prepare(v, face, me); } catch (x) { v?.dispose?.(); if (me !== this.job) return null; throw x; } if (me !== this.job) { v.dispose?.(); return null; } this.view = v; this.t = 0; v.changed ??= () => { this.dirty = true; }; v.changed = () => { this.dirty = true; }; face.replaceChildren(...(v.scene ? [this.gl().domElement] : [])); if (v.el) { face.append(v.el); this.fit(v.el, face); } this.dirty = true; this.settle(); v.step(0, 0); $('#load').textContent = ''; return v; }
}

class Page {
  constructor() { this.host = new Host(); this.stage = new Stage(); this.v = null; this.mode = 'opening'; this.opening = null; this.openingFaction = 'exu'; this.openingResult = null; this.tab = 'trade'; this.news = []; this.says = ''; this.sheet = sheet('hud'); this.ears = this.stage.sound; hud.append(this.sheet, this.ears.panel()); this.radar = onPage(this, hud); this.busy = false; this.frames = []; this.ui = { form: {} }; this.desk = false;
    this.sheet.addEventListener('input', (q) => { if (q.target.name) this.ui.form[q.target.name] = q.target.value; }); this.sheet.addEventListener('change', (q) => { if (q.target.tagName === 'SELECT') { if (q.target.name) { this.ui.form[q.target.name] = q.target.value; if (/^(built|use)/.test(q.target.name)) this.ui.cost = null; } this.draw(); } });
    this.sheet.addEventListener('click', (q) => { const b = q.target.closest('[data-do]'); if (b && !b.disabled) this.order(...b.dataset.do.split('|')); }); addEventListener('keydown', (q) => { if (q.target.matches('input,select,summary')) return; if (this.mode === 'fight' || this.mode === 'opening') return; if (this.mode === 'hub') { if (this.stage.view?.key?.(q.key)) q.preventDefault(); else if (q.key === 'Escape') { q.preventDefault(); this.order('here'); } return; } if (q.key === 'm' && this.v && this.v.me.ship && !this.v.me.meet) this.order(this.mode === 'map' ? 'here' : 'map', 'field'); if (q.key === 'Escape' && this.mode === 'map') this.order(this.field ? 'map' : 'here'); });
    let hold = null; face.addEventListener('pointerdown', (q) => { if (q.target.closest('button,input,select,summary,.pan,a,[data-live]')) return; hold = [q.clientX, q.clientY]; }); addEventListener('pointermove', (q) => { if (!hold || !q.buttons) { hold = null; return; } this.stage.view?.drag?.((q.clientX - hold[0]) / face.clientWidth, (q.clientY - hold[1]) / face.clientHeight); hold = [q.clientX, q.clientY]; this.stage.dirty = true; }); face.addEventListener('wheel', (q) => { if (!this.stage.view?.zoom) return; q.preventDefault(); this.stage.view.zoom(Math.exp(q.deltaY * .001)); this.stage.dirty = true; }, { passive: false });
    addEventListener('message', (e) => { const f = face.querySelector('.start-live'); if (!f || e.source !== f.contentWindow || (location.origin !== 'null' && e.origin !== location.origin) || !e.data?.start?.ok || this.mode !== 'start') return; this.order('new', e.data.start); });
    this.stage.broke = (x) => { if (this.mode === 'fight') { this.mode = 'broken'; hud.hidden = false; this.draw(); return; } this.says = `This view stopped: ${x.message}`; this.mode = 'map'; this.draw(); }; const size = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); hud.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`; }; size(); addEventListener('resize', size);
    let was = performance.now(); const turn = (now) => { const ms = now - was; was = now; if (!document.hidden) { this.frames.push(ms); if (this.frames.length > 1200) this.frames.splice(0, 600); this.stage.frame(ms); this.ears.frame(this); } requestAnimationFrame(turn); }; requestAnimationFrame(turn); this.draw(); $('#load').textContent = ''; }

  // ---------- orders
  async order(k, ...a) {
    if (this.busy) return; this.busy = true; this.ears.order(k, a[0]); this.sheet.classList.add('wait'); try { await this[`do_${k}`]?.(...a); } catch (x) { console.error(x); this.says = `That did not work: ${x.message}`; $('#load').textContent = ''; this.draw(); } finally { this.busy = false; this.sheet.classList.remove('wait'); }
  }
  take(q) { this.v = q.view; this.ears.news(q.news, q.view); for (const e of q.news || []) { const l = this.line(e); if (l) this.news.unshift(l); } this.news.length = Math.min(this.news.length, 4); return q.a; }
  line(e) { const p = this.v.map.places[e.place]?.name; if (e.kind === 'debt.ask') return `${WHO[e.f]} asks for ${num(e.credits)} credits of your debt until day ${e.until}.`; if (e.kind === 'debt.missed') return `You did not pay ${WHO[e.f]}. That is payment ${e.n} of ${e.most} before a hunter comes.`; if (e.kind === 'thieves') return `Thieves took ${num(e.credits)} credits from you.`; if (ESCORT[e.kind]) return ESCORT[e.kind](e); if (!p) return null; return e.kind === 'place.taken' ? (e.own ? `${WHO[e.own]} now holds ${p}.` : null) : e.kind === 'place.lost' ? `The station at ${p} is lost.` : e.kind === 'visit' ? `Xenoforms were seen at ${p}.` : null; }
  runMeta() { const raw = store.get(RUNSAVE); return (raw && readRun(raw).save) || freshRun(); }
  async recordEnd(was = null) { if (!this.v?.run?.ended || was?.run?.ended || this.recordedEnd) return; this.recordedEnd = true; const next = await this.host.call('ask', { id: 'story', what: 'runSave', q: { save: this.runMeta() } }); if (next) store.set(RUNSAVE, writeRun(next)); }
  async save() { if (!store.set(SAVE, await this.host.call('save')) && !this.full) { this.full = true; this.news.unshift('This browser cannot save the game. It is lost when you close the page.'); } }
  async do_new(fromStart) {
    this.opening?.dispose?.(); this.opening = null; hud.hidden = false;
    const pickedFac = (fromStart && typeof fromStart === 'object' ? fromStart.faction : null) || this.openingFaction || 'exu';
    const seed = +this.sheet.querySelector('.seed')?.value || 1 + Math.floor(Math.random() * 99999);
    let chosenBg;
    if (fromStart && typeof fromStart === 'object') {
      chosenBg = fromStart.bg || ((fromStart.life === 'volunteer' || fromStart.life === 'custom') && pickedFac === 'exu' ? 'exu.volunteer' : defaultBgForFaction(pickedFac));
    } else {
      const formBg = this.sheet.querySelector('select[name="bg"]')?.value ?? this.ui.form.bg;
      if (formBg === 'sandbox') chosenBg = '';
      else if (formBg) chosenBg = formBg;
      else chosenBg = this.openingResult ? defaultBgForFaction(pickedFac) : '';
    }
    const hasBg = Object.hasOwn(BACKGROUNDS, chosenBg), B = hasBg ? BACKGROUNDS[chosenBg] : null;
    const targetFaction = (hasBg && B.faction) ? B.faction : pickedFac;
    const rawFam = (fromStart && typeof fromStart === 'object' ? fromStart.family : null) || this.sheet.querySelector('select[name="family"]')?.value || this.ui.form.family || (B?.families ? Object.keys(B.families)[0] : '');
    const hasFam = hasBg && Object.hasOwn(B.families || {}, rawFam);
    const old = store.get(SAVE); if (old) store.set(`${SAVE}-old`, old);
    this.news = []; this.recordedEnd = false; this.startChoice = fromStart && typeof fromStart === 'object' ? fromStart : null;
    const r = await this.host.call('new', { seed, ...(hasBg && { bg: chosenBg }), ...(hasFam && { family: rawFam }), faction: targetFaction, wakeAtFactionPort: WAKE_AT_FACTION_PORT, sandbox: true, save: this.runMeta() });
    this.take(r);
    this.says = r.a && !r.a.ok ? (r.a.why || 'Could not start that background.') : fromStart?.captain ? `Welcome aboard${fromStart.ship?.name ? ` ${fromStart.ship.name}` : ''}, Captain ${fromStart.captain}.${B ? ` ${B.name}.` : ''}` : hasBg ? `${B.name}. ${B.who}` : 'You start with an old ship and a small sum of money. Buy goods here, or open the map and choose a place.';
    await this.save(); await this.see();
  }
  async do_load() { this.opening?.dispose?.(); this.opening = null; hud.hidden = false; try { this.take(await this.host.call('load', { text: store.get(SAVE) })); this.recordedEnd = !!this.v?.run?.ended; } catch (x) { console.error(x); this.says = 'This saved game does not open. Start a new game.'; this.mode = 'start'; this.draw(); return; } this.says = ''; await (this.v.fight ? this.fight() : this.see()); }
  do_start() { this.battle?.dispose?.(); this.battle = null; this.opening?.dispose?.(); this.opening = null; hud.hidden = false; this.mode = 'opening'; this.says = ''; this.stage.drop(); face.replaceChildren(); this.draw(); }
  async act(id, name, o) { const was = this.v, a = this.take(await this.host.call('act', { id, name, o })); this.says = a.said || (a.ok ? '' : a.why || ''); this.ears.told(id, name, a, was, this.v); await this.recordEnd(was); await this.save(); return a; }

  // the maps: the star system, or the field of one body (f: its id; 'field': the one where you are). star: another star system, that a gate leads to
  get M() { return this.other || this.v.map; }
  async do_star(y) { this.other = y === this.v.map.id ? null : await this.host.call('ask', { id: 'map', what: 'system', q: { y } }); await this.do_map(null, true); }
  async do_map(f = null, stay = false) { if (!stay && (!f || !this.M.bodies[f])) this.other = null; const v = { ...this.v, map: this.M }, me = this, here = v.me.hex && fieldOf(v.me.hex); if (f === 'field') f = v.map.bodies[here] ? here : null; this.mode = 'map'; this.field = f; this.pick = this.info = null; const field = f ? await this.host.call('ask', { id: 'map', what: 'field', q: { f } }) : null, looks = f ? null : await this.host.call('ask', { id: 'map', what: 'looks', q: { y: v.map.id } }); await this.stage.show((ctx) => mapView(ctx, { view: v, looks, seed: v.seed, field, chosen: null, way: null, pick: (id) => me.order('pick', id) }), 'The map opens.'); this.draw(); }
  async do_pick(id) { this.pick = id; const { places, bodies } = this.M; if (bodies[id]) { this.info = null; this.stage.view.set?.({ chosen: id, way: null }); this.draw(); return; } const [h, w] = await Promise.all([this.host.call('ask', { id: 'map', what: 'hex', q: { key: places[id]?.hex || id } }), this.v.me.ship ? this.host.call('ask', { id: 'map', what: 'way', q: { ship: this.v.me.ship.id, to: id } }) : null]); for (const [from, to] of w?.gates || []) { const g = await this.host.call('ask', { id: 'gates', what: 'pass', q: { from, to, who: 'me' } }); w.toll = (w.toll || 0) + (g.ok ? g.toll : 0); if (!g.ok) w.shut = `${g.why} You can pay ${num(g.toll)} credits, ask, or try to slip through.`; } this.info = { h, w }; this.stage.view.set?.({ chosen: id, way: w && !w.no ? w.stops : null }); this.draw(); }
  async do_go(id) { await this.travel('go', { to: id, toll: true }); }
  async do_gate(how) { const a = await this.act('me', 'gate', { how }); void a; await this.after(); }
  async do_on() { await this.travel('on'); }
  // the world calculates the way to the next stop that asks for the player, then the map shows it: jumps on the star map, days with the drive on the map of the field
  async travel(name, o) {
    const from = this.v.me.hex, was = this.v.me, day = this.v.day, all = name === 'go' ? (this.info?.w?.stops || []).map((s) => ({ ...s, day: s.day + day })) : was.trip.stops.slice(was.trip.n).map((s) => ({ ...s, day: s.day + (was.at && was.trip.n ? day - was.trip.stops[was.trip.n - 1].day : 0) })), hops = all.some((s) => s.what !== 'fly' || s.hex.includes('.o:')), f = hops ? null : fieldOf(all[0]?.hex || from); if (this.mode !== 'map' || this.field !== f || this.other) await this.do_map(f); const map = this.stage.view, a = await this.act('me', name, o); if (!a.ok) { this.draw(); return; }
    const path = all.slice(0, Math.max(1, all.filter((s) => s.day <= this.v.day).length)).map((s) => s.hex); this.mode = 'fly'; this.ears.leaves(all.slice(0, path.length).some((s) => s.what === 'hop'), !!was.here?.welcome); map.set?.({ way: all }); this.draw(); if (map.fly) await map.fly(from, path, Math.min(5, .5 + path.length * .5)); await this.after(); }
  async after() { if (this.v.fight) return this.fight(); await this.see(); }

  // the view from the ship: a place, a hex, or who stands in front of you
  async do_here() { await this.see(); }
  async see() { this.other = null; const { me, map } = this.v, m = me.meet, at = me.at || this.v.rescue.call?.at, place = map.places[at] || null; this.mode = 'here'; if (!at) { this.draw(); return; } const key = me.hex || map.places[at]?.hex || at, [h, sky] = await Promise.all(['hex', 'sky'].map((what) => this.host.call('ask', { id: 'map', what, q: { key } }))), look = { id: at, seed: this.v.seed, place, kind: h.kind, sky, ship: m?.hull ? m.hull.split('-') : null, coat: m ? { name: m.name, kills: m.kills, robbed: m.robbed } : null }; this.hexInfo = h; this.draw(); await this.stage.show((ctx) => hereView(ctx, look), 'Your sensors look around.'); this.draw(); }
  async do_tab(k) { this.tab = k; if (k === 'ship' && this.v.supply?.port) this.ui.fill = await this.host.call('ask', { id: 'supply', what: 'price', q: {} }); this.draw(); }
  async do_buy(g, kg) { const a = await this.act('trade', 'buy', { good: g, kg: +kg }); if (a.ok) this.says = `You bought ${g === 'nevenite' ? `${num(a.kg)} kg` : `${t(a.kg)} t`} of ${GOOD[g]} for ${num(-a.credits)} credits.`; this.draw(); }
  async do_sell(g) { const a = await this.act('trade', 'sell', { good: g, kg: 1e12 }); if (a.ok) this.says = said('trade', 'sell', { ...a, good: g }); this.draw(); }
  async do_me(name) { const a = await this.act('me', name); if (a.ok && !this.says) this.says = name === 'repair' ? 'Your ship is whole again.' : name === 'work' ? `You worked for ten days and got ${num(a.credits)} credits.` : a.kg ? `You took ${t(a.kg)} t of ${GOOD[a.good]}${a.nev ? ` and ${num(a.nev)} kg of nevenite` : ''} on board.` : ''; else if (a.ok && a.credits) this.says += ` They paid ${num(a.credits)} credits.`; await this.after(); }
  // every order of the desk goes this way. The fields that stand on the page give what the player did not touch
  async do_x(sys, name, text) {
    const form = {}; for (const q of this.sheet.querySelectorAll('input[name],select[name]')) form[q.name] = q.value; const o = data(sys, name, text, form), day = this.v.day, at = this.v.me.at; if (sys === 'yard' && name === 'price') { const [refit, fresh] = [await this.act(sys, name, o), await this.act(sys, name, { ...o, fresh: true })].map((a) => (a.ok ? a : { why: a.why })); this.ui.cost = { refit, fresh: fresh }; if (refit.ok) refit.cost ??= 0; this.says = ''; this.draw(); return; }
    const a = await this.act(sys, name, o), k = `${sys}.${name}`; if (a.ok || sys === 'leaders' && name === 'ask') { this.says = a.said || a.says || (a.why && sys !== 'leaders' ? a.why : said(sys, name, a)); if (k === 'yard.parts') { this.ui.parts = a.parts; this.says = ''; } if (k === 'yard.refit' || k === 'yard.build') { this.ui.design = null; this.ui.cost = null; } if (k === 'leaders.call') this.ui.talk = o.id; }
    if (sys === 'life' && name === 'choose' && a.ok && !this.v.me.meet && !this.v.life.ask && this.v.me.trip && !this.v.me.gate && !this.v.me.find && this.v.me.at) { const said = this.says; this.draw(); await this.travel('on'); this.says = this.says || said; this.draw(); return; }
    if (this.v.fight || !this.v.me.ship || this.v.me.meet || this.v.day !== day || this.v.me.at !== at || k === 'demis.search') await this.after(); else this.draw(); }
  do_part(how, i) { const r = how === 'back' ? { design: null } : redo(this.ui.design || this.v.yard.design, how, how === 'in' ? this.sheet.querySelector('select[name=part]')?.value : i); this.ui.fault = r.fault || ''; if (!r.fault) this.ui.design = r.design; this.ui.cost = null; this.draw(); }
  do_power(f) { this.ui.f = f || null; this.ui.talk = null; this.draw(); }
  do_talk() { this.ui.talk = null; this.draw(); }
  do_desk() { this.desk = !this.desk; this.draw(); }
  async do_stop() { await this.act('me', 'stop'); this.draw(); }

  // the fight: uses the one settled ag/combat engine (lock-play.js via game-fight.js)
  async fight() { this.battle?.dispose?.(); this.battle = null; this.stage.drop(); this.ears.still(.2); this.ears.bed(null); this.mode = 'fight'; hud.hidden = true; this.draw(); $('#load').textContent = 'Both ships get ready.'; try { const [{ openSandboxFight }, setup] = await Promise.all([import('./game-fight.js'), this.host.call('setup')]); if (!setup) { hud.hidden = false; await this.see(); return; } $('#load').textContent = ''; this.battle = openSandboxFight(face, setup, { onEnd: (r) => { this.battle = null; hud.hidden = false; this.order('end', r); }, onAuto: () => { this.battle = null; hud.hidden = false; this.order('auto'); } }); } catch (x) { console.error(x); $('#load').textContent = ''; hud.hidden = false; this.mode = 'broken'; this.draw(); } }
  async do_fight() { await this.fight(); }
  async do_auto() { this.battle?.dispose?.(); this.battle = null; hud.hidden = false; const a = this.take(await this.host.call('auto')); void a; await this.save(); this.says = this.v.me.ship ? 'The fight is over. You still have your ship.' : 'Your ship is lost. You are in a pod.'; await this.after(); }
  async do_end(r) { this.battle?.dispose?.(); this.battle = null; hud.hidden = false; this.take(await this.host.call('end', { o: r })); await this.save(); this.says = r.won === 0 ? (r.fled.length ? 'The other ship got away.' : 'You won.') : r.fled.length ? 'You got away.' : r.won === 1 ? 'Your ship is lost. You are in a pod.' : 'Both ships are silent. You go on.'; await this.after(); }

  // the ship hub: loads existing hub-view.js and hub.css on demand, moves are real crew.post acts saved to the browser
  async do_hub() {
    if (!this.v?.me?.ship || this.v.me.meet) return;
    if (!document.querySelector('link[data-hub-css]')) document.head.append(el('link', { rel: 'stylesheet', href: 'hub.css', attr: { 'data-hub-css': '' } }));
    const data = await this.host.call('hub'); this.take(data);
    if (!data.hub || !data.people || !data.screen) { this.says = 'You cannot walk through this ship right now.'; this.draw(); return; }
    this.mode = 'hub'; this.draw(); $('#load').textContent = 'Your ship opens.';
    const [{ hubView }, { moveAll }] = await Promise.all([import('./hub-view.js'), import('./join-hub.js')]);
    const wrap = async (fn) => { const r = await fn(); if (!r?.ok) return r; const next = await this.host.call('hub'); this.take(next); chart?.set(next.radar); return { ok: true, hub: next.hub, people: next.people }; };
    let chart = null; const hub = await this.stage.show((ctx) => hubView(ctx, {
      hub: data.hub, people: data.people, screen: data.screen,
      plan: (moves) => this.host.call('ask', { id: 'hub', what: 'plan', q: { moves } }),
      move: (moves) => wrap(() => moveAll((id, what, q) => this.host.call('ask', { id, what, q }), (id, name, o) => this.act(id, name, o), moves)),
      auto: () => wrap(() => this.act('crew', 'assign', {})),
      again: () => this.order('hub'),
      note: 'Move a person to another module. Changes save to your game.',
    }), 'Your ship opens.');
    if (hub) { chart = shipOn(hub); chart.set(data.radar); }
    this.draw();
  }

  // ---------- what stands on the screen
  draw() {
    const v = this.v;
    if (this.mode === 'opening') {
      hud.hidden = true;
      face.querySelector('.start-live')?.remove();
      if (!this.opening) {
        this.opening = openOpening(face, {
          initialFaction: this.openingFaction,
          hasSave: !!store.get(SAVE),
          onContinue: () => { this.opening = null; hud.hidden = false; this.order('load'); },
          onDone: (snap) => {
            this.opening = null;
            this.openingFaction = snap.faction || this.openingFaction;
            this.openingResult = snap;
            this.mode = 'start';
            hud.hidden = false;
            this.draw();
          },
        });
      }
      this.ears.look(this);
      put(this.sheet, '');
      this.radar?.look();
      return;
    }
    if (this.opening) { this.opening.dispose(); this.opening = null; }
    if (this.mode === 'start' && !face.querySelector('.start-live')) {
      const f = el('iframe', { className: 'start-live', title: 'New game', src: `./new-game.html?faction=${encodeURIComponent(this.openingFaction || 'exu')}&lock=1` });
      face.replaceChildren(f);
    } else if (this.mode !== 'start') {
      face.querySelector('.start-live')?.remove();
    }
    this.ears.look(this);
    put(this.sheet, this.mode === 'start' ? this.first() : this.mode === 'fight' ? '' : this.mode === 'hub' ? '<div class="bar"><span class="end"><button data-do="here">Close the ship</button></span></div>' : this.mode === 'broken' ? '<div class="pan"><h3>The fight does not open</h3><p>Try it again, or let your crew fight without pictures.</p><div class="acts"><button class="go" data-do="fight">Try again</button><button class="two" data-do="auto">Let the crew fight</button></div></div>' : `${this.bar(v)}${this.mode === 'map' ? this.card(v) : this.mode === 'here' ? this.here(v) : ''}<p class="say" aria-live="polite">${esc(this.mode === 'fly' ? 'You are on your way.' : this.says)}</p><div class="news">${this.news.slice(0, 3).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`);
    this.radar?.look();
  }
  first() { const old = store.get(SAVE), meta = this.runMeta(), rawBg = this.ui.form.bg ?? (this.openingResult ? defaultBgForFaction(this.openingFaction || 'exu') : 'sandbox'), bg = Object.hasOwn(BACKGROUNDS, rawBg) ? rawBg : '', B = bg ? BACKGROUNDS[bg] : null, fams = B?.families ? Object.keys(B.families) : null, fam = fams ? (fams.includes(this.ui.form.family) ? this.ui.form.family : fams[0]) : '', notes = bg ? promises(bg) : [], opts = [['sandbox', 'Standard sandbox (Second Shift)'], ...Object.entries(BACKGROUNDS).map(([k, q]) => [k, `${q.faction ? WHO[q.faction] : 'Independent'} — ${q.name}`])]; return `<div class="start quick"><div class="acts">${old ? '<button class="go" data-do="load">Continue</button>' : ''}<button class="two" data-do="new">Quick start</button></div><label>World seed<input class="seed" inputmode="numeric" placeholder="any" value="${esc(this.ui.form.seed ?? '')}" name="seed"></label><details><summary>Independent / Family</summary><label>Background <select name="bg">${opts.map(([k, label]) => `<option value="${esc(k)}"${k === rawBg ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>${fams ? `<label>Family <select name="family">${fams.map((k) => `<option value="${esc(k)}"${k === fam ? ' selected' : ''}>${esc(k[0].toUpperCase() + k.slice(1))} (${esc(B.families[k].trade)})</option>`).join('')}</select></label>` : ''}${notes.map((q) => `<p>${esc(q.name)}: ${esc(q.text)}</p>`).join('')}</details>${meta.run > 1 ? `<p>New Game+ (run ${meta.run})</p>` : ''}${this.says ? `<p role="alert">${esc(this.says)}</p>` : ''}</div>`; }
  bar(v) { const s = v.me.ship, y = 2447 + Math.floor(v.day / 365), d = v.day % 365 + 1; return `<div class="bar"><span><b>Year ${y}, day ${d}</b></span><span><b>${num(v.me.credits)}</b> credits</span>${s ? `<span><b>${num(s.hold.nevenite || 0)} kg</b> nevenite</span><span${s.wear > .3 ? ' class="warn"' : ''}>Hull <b>${Math.round(100 * (1 - s.wear))}%</b></span><span>Free space <b>${t(s.room)} t</b></span>${v.supply?.stores?.length ? ((n) => `<span${n < 10 ? ' class="warn"' : ''}>Stores <b>${many(n, 'day')}</b></span>`)(Math.min(...v.supply.stores.map((q) => q.days))) : ''}` : ''}${v.rescue.debt + v.me.owe + (v.story?.debt || 0) ? `<span>Debt <b>${num(v.rescue.debt + v.me.owe + (v.story?.debt || 0))}</b></span>` : ''}<span class="end">${this.mode === 'map' && v.me.at ? '<button data-do="here">Close the map</button>' : this.mode === 'here' && !v.me.meet && s ? '<button data-do="hub">Go through the ship</button><button data-do="map|field">Hexes</button><button data-do="map">Star system</button>' : ''}${this.mode === 'here' && s && !v.me.meet && !v.me.here?.welcome ? `<button data-do="desk" aria-pressed="${this.desk}">Desk</button>` : ''}<button data-do="start">Menu</button></span></div>`; }
  who(f) { return f ? `<p class="o" style="color:${tint(f)}">${esc(WHO[f] || f)}</p>` : '<p class="o">Nobody owns it</p>'; }
  card(v) {
    const id = this.pick, q = this.info, M = this.M, back = this.field ? `<button class="two" data-do="star|${M.id}">Star system</button>` : this.other ? `<button class="two" data-do="map">Back to ${esc(v.map.system)}</button>` : '', B = M.bodies[id]; if (B) { const L = Object.entries(M.places).filter(([, p]) => p.field === id), much = (n) => (n > 2.5 ? 'very much' : n > 1.2 ? 'much' : n > .5 ? 'some' : 'little'); return `<div class="pan"><h3>${esc(B.name)}</h3><p class="o">${esc(B.word[0].toUpperCase() + B.word.slice(1))}, ${many(B.hexes, 'hex').replace('hexs', 'hexes')}, ${many(B.moons, 'moon')}${B.ring ? ', a ring' : ''}</p><p>Metal: ${much(B.metal)}. Ice and gas: ${much(B.ice)}. Nevenite: ${much(B.nev)}.</p>${B.danger > .45 ? '<p class="warn">Dangerous for you</p>' : ''}${L.map(([p, P]) => { const w = v.me.ways?.[p]; return `<button class="row" data-do="look|${p}"><span style="color:${tint(P.own)}">${esc(P.name)}</span><span>${p === v.me.at ? 'You are here' : w && !w.no ? many(w.days, 'day') : ''}</span></button>`; }).join('')}<button class="go" data-do="map|${id}">Show its hexes</button></div>`; }
    if (!id || !q) return `<div class="pan"><h3>${esc(this.field ? M.bodies[this.field].name : M.system)}</h3>${this.field ? '<p>Choose a place or a hex. A dark part is not known yet: your sensors see only what is near.</p>' : `<p>${{ poor: 'A poor and quiet star system.', fair: 'A star system with some wealth.', rich: 'A rich star system. Many want it.', great: 'One of the richest star systems. All want it.' }[M.rank]} Worth ${num(M.worth)}.</p><p>${this.other ? 'You are in another star system.' : 'Choose a world. You are at the white arrow.'}</p>`}${back}</div>`;
    const p = M.places[id], { h, w } = q, st = p?.own && v.me.standing[p.own], fuel = v.me.ship?.hold.nevenite || 0; return `<div class="pan"><h3>${esc(p?.name || h.name)}</h3>${p ? p.kind === 'gate' ? `<p class="o">${p.link ? `Gate to the star ${esc(p.leads)}` : 'Gate to another star. It is shut.'}</p>${p.link ? `<p>This end: ${esc(WHO[p.own] || 'nobody')}. Far end: ${esc(WHO[p.far] || 'nobody')}.</p>` : ''}` : this.who(p.own) : ''}${st ? `<p>${REL[st.rel]}</p>` : ''}${((l) => (l.length ? `<p>Seen here:</p>${l.slice(0, 5).map((s) => `<p style="opacity:${.4 + .6 * s.fade}">${esc(s.name)} (${esc(WHO[s.f] || s.f)}), ${s.age < 1 ? 'today' : `${many(s.age, 'day')} ago`}</p>`).join('')}${l.length > 5 ? `<p>And ${many(l.length - 5, 'more ship')}.</p>` : ''}` : ''))((v.log?.marks || []).filter((s) => s.at === id).sort((a, b) => a.age - b.age))}${p?.front ? '<p class="warn">There was a fight here a short time ago.</p>' : ''}${!w ? '<p>You have no ship.</p>' : w.no ? `<p class="cost">${esc(w.no)}</p>` : `<p class="cost">${many(w.days, 'day')}${w.hops ? `, ${many(w.hops, 'jump')}` : ''}</p><p>${w.hops ? `${w.kg} kg of nevenite` : 'Your drive brings you there. It needs no nevenite.'}</p>${this.tolls(w, M)}${w.danger > .45 ? '<p class="warn">Dangerous way</p>' : ''}${w.kg > fuel ? '<p class="warn">You do not have enough nevenite.</p>' : v.me.trip && !v.me.at ? '' : `<button class="go" data-do="go|${id}">Go to ${esc(p?.name || 'this hex')}</button>`}`}${p?.link ? `<button class="two" data-do="star|${p.star}">Look at ${esc(p.leads)}</button>` : ''}${back}</div>`;
  }
  // what the gates on this way ask for. The toll is paid on the way
  tolls(w) { return !w.gates?.length ? '' : `<p>Through ${many(w.gates.length, 'gate')}. ${w.toll ? `Toll: ${num(w.toll)} credits.` : 'No toll now.'}</p>${w.shut ? `<p class="warn">${esc(w.shut)}</p>` : ''}`; }
  async do_look(id) { await this.do_map(this.M.places[id].field); await this.do_pick(id); }
  here(v) {
    const m = v.me, s = m.ship; if (v.rescue.call) return `<div class="pan wide"><div class="body">${pod(v)}</div></div>`; if (v.crew?.revolt) return `<div class="pan wide">${revolt(v)}</div>`; if (v.crew?.secrets) return `<div class="pan wide"><div class="body">${hush(v)}</div></div>`; if (v.pirates?.talk) return `<div class="pan wide"><h3>${esc(m.meet?.name || 'Pirates')}</h3>${this.who('pir')}${m.meet?.sign ? `<p><b>Strength:</b> ${esc(m.meet.sign)}${m.meet.signWhy ? ` (${esc(m.meet.signWhy)})` : ''}.</p>` : ''}<div class="body">${talk(v)}${gang(v, this.ui)}</div></div>`;
    if (v.life?.ask && !m.meet) return `<div class="pan wide">${asked(v)}</div>`;
    if (m.meet) { const q = m.meet; return `<div class="pan"><h3>${esc(q.name)}</h3>${q.sort ? `<p class="o">${esc(q.sort)}</p>` : ''}${this.who(q.f)}<p>${q.yields ? 'They gave up. Take the load, or let them go.' : q.foe ? '<span class="warn">It wants to stop you.</span>' : 'It asks who you are.'}${q.n > 1 ? ` ${many(q.n - 1, 'more ship')} of its fleet ${q.n === 2 ? 'is' : 'are'} near.` : ''}</p>${q.sign ? `<p><b>Strength:</b> ${esc(q.sign)}${q.signWhy ? ` (${esc(q.signWhy)})` : ''}.</p>` : ''}<div class="acts">${q.yields ? '<button class="go" data-do="me|rob">Take the load</button>' : ''}<button class="${q.foe ? 'go' : 'two'}" data-do="me|fight">Fight</button>${q.yields ? '' : q.asks ? `<button class="two" data-do="me|pay">Pay ${num(q.asks)} credits</button>` : `<button class="${q.foe ? 'two' : 'go'}" data-do="me|talk">Talk</button>`}<button class="two" data-do="me|leave">${q.foe ? 'Run away' : 'Fly on'}</button></div>${q.foe ? `<p>To run away you need ${Math.round(q.leaves)} kg of nevenite. It can fail.</p>` : ''}</div>`; }
    const asks = gate(v); if (asks) return asks;
    const p = v.map.places[m.at], h = this.hexInfo, call = s ? tug(v, this.ui) : ''; if (!m.at || !h) return m.trip ? '<div class="pan"><h3>On your way</h3><button class="go" data-do="on">Fly on</button></div>' : v.salvage?.tows?.some((q) => !q.tug) ? `<div class="pan"><h3>On your way, with a wreck on the line</h3><button class="go" data-do="x|salvage|onward|{}">Fly on</button></div>` : ''; const trip = m.trip ? `<button class="go" data-do="on">Fly on to ${esc(v.map.places[m.trip.to]?.name || 'the hex')}</button><button class="two" data-do="stop">Stay here</button>` : '';
    if (!p) { const f = m.find, does = f && { search: 'Search it', mine: `Mine here`, help: 'Go and help' }[f.act]; return `<div class="pan"><h3>${esc(h.name)}</h3>${f ? `<p>${{ wreck: 'A broken ship. Something in it can still be of use.', cache: 'Containers without an owner.', signal: 'Somebody calls for help. It can be true, or a trap.', rocks: 'Your laser can cut plate out of these rocks, and sometimes nevenite.', ice: 'The ice gives supplies: water and air.', gas: 'Your ship can take fuel out of this gas.', ring: 'Pieces of ice, close together. They give supplies.', moon: 'A small moon. Its ground holds metal, and sometimes nevenite.' }[f.what]}</p>` : '<p>Nothing here needs you.</p>'}<div class="acts">${f ? `<button class="${trip ? 'two' : 'go'}" data-do="me|${f.act}">${does}, ${many(f.days, 'day')}</button>` : ''}${trip}</div>${around(v, this.ui)}${call}</div>${this.side(v)}`; }
    if (!m.here.welcome) return `<div class="pan"><h3>${esc(p.name)}</h3>${p.kind === 'gate' ? `<p class="o">Gate to another star</p><p>${p.link ? `It leads to ${esc(p.leads)}. Open the map and choose a place there.` : 'It is shut.'}</p>${p.link ? `<button class="go" data-do="star|${p.star}">Look at ${esc(p.leads)}</button>` : ''}${call}` : `${this.who(p.own)}<p>${p.own ? 'They do not let you in.' : 'There is no station here.'}</p>${call}`}${around(v, this.ui)}<div class="acts">${trip}</div></div>${this.side(v)}`;
    return `<div class="pan wide"><h3>${esc(p.name)}</h3>${this.who(p.own)}${v.rivals?.scene ? around(v, this.ui) : ''}${this.tabs(v, [['trade', 'Trade', this.trade(v, s)]])}${call}${trip}${v.rivals?.scene ? '' : around(v, this.ui)}</div>`;
  }
  // the desk: a panel for each joined system that has something to say here
  tabs(v, first = []) { const L = [...first, ...TABS.map((q) => [q.id, q.name, q.html(v, this.ui)])].filter((q) => q[2]), now = L.find((q) => q[0] === this.tab) || L[0]; return now ? `${summary(v)}<div class="seg">${L.map(([k, n]) => `<button data-do="tab|${k}" aria-pressed="${now[0] === k}">${n}</button>`).join('')}</div><div class="body">${now[2]}</div>` : ''; }
  side(v) { return this.desk ? `<div class="pan wide right">${this.tabs(v)}</div>` : v.rescue.signal || v.salvage?.here.length || v.salvage?.hauls?.length || v.holdings?.band ? `<div class="pan right"><p>${v.rescue.signal ? 'Somebody calls for help here.' : v.salvage?.hauls?.length ? 'You have a wreck on your tow line.' : v.salvage?.here.length ? `${many(v.salvage.here.length, 'wreck')} of a fight ${v.salvage.here.length === 1 ? 'drifts' : 'drift'} here.` : 'You have settlers on board.'}</p><button class="two" data-do="desk">Open the desk</button></div>` : ''; }
  trade(v, s) { if (!v.trade.goods) return ''; return `<table><tr><th>Goods</th><th>You have</th><th>In stock</th><th>Credits</th><th></th></tr>${v.trade.goods.map((g) => { const k = g.price / g.usual, have = s.hold[g.id] || 0, nev = g.id === 'nevenite'; return `<tr><td>${g.name}</td><td>${nev ? `${num(have)} kg` : `${t(have)} t`}</td><td>${g.stock > 1e9 ? 'very much' : `${t(g.stock)} t`}</td><td class="${k < .75 ? 'low' : k > 1.15 ? 'high' : ''}">${nev ? num(g.price / 1000) : num(g.price)}</td><td><button data-do="buy|${g.id}|${nev ? 100 : 50000}">Buy ${nev ? '100 kg' : '50 t'}</button><button data-do="sell|${g.id}"${have > 0 && !nev ? '' : ' disabled'}>Sell all</button></td></tr>`; }).join('')}</table><p>The price is for 1 t, for nevenite 1 kg. Green is cheap, orange is expensive.${v.map.places[v.me.at]?.own === 'free' ? ' This is a free port: they take everybody, they pay badly, and thieves live here.' : ''}</p>${contact(v)}`; }
}
window.page = new Page();
