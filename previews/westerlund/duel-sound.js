// The sound of the fight (pass-page.js): what the log of a turn says becomes a heavy sound, near for the own ship, far and dark for the enemy. The engine and the sounds are those of the shipyard (show-sound.js, sound-bus.js, sound-cues.js).
//   const ears = new DuelSound(['exu', 'cng'], d => km); ears.hear(e) for each entry of duel.js at its moment in the film; ears.say(name, level)
// The files are not in this repository (audio/pack.json and audio/pack/: tools/music/westerlund_heavy.py). The page that has them beside it says <body data-sound>; every other page is silent.
import { Sound } from './show-sound.js'; import { one } from './sound-cues.js'; import { victoryCue } from './victory-stats.js';
const KEY = 'nmb-fight-sound', REST = { pop: .5, shield: .3, hit: .3 };
// [name, level] for an entry of the log, or null. fleets: the factions of both ships
export function cueOf(e, fleets) {
  const f = fleets[e.k], cold = f === 'xft'; switch (e.kind) {
    case 'launch': return e.what === 'slug' ? ['exu-rail', f === 'exu' && /1$/.test(e.gun || '') ? 1 : .8] : e.what === 'light' ? ['pop', .45] : e.what === 'pulse' ? ['emp', .5] : [f === 'exu' ? 'exu-cells' : 'launch', .8];
    case 'beam': return cold ? ['heat', .9] : [`${f}-beam`, .9]; case 'flak': return ['pop', .4]; case 'chaff': return ['order-decoy', .8];
    case 'hit': return e.what === 'pulse' ? ['emp', .9] : e.held > e.bite * .7 ? ['shield', .8] : e.held > 0 && e.what !== 'light' ? ['down', .8] : e.what === 'slug' ? ['bendhull', 1] : e.what === 'light' ? ['hit', .45] : ['slab', .85];
    case 'lost': return ['shear', .9]; case 'nofold': return ['shear', .7]; case 'burnt': return ['warn', .5]; case 'spool': return ['foldup', .8]; case 'fold': return ['jump', 1]; case 'blind': return ['ram', .9]; case 'yields': return ['broken', 1]; default: return null;
  }
}
export const NAMES = ['exu-rail', 'exu-beam', 'exu-cells', 'cng-beam', 'pop', 'emp', 'launch', 'order-decoy', 'heat', 'shield', 'down', 'bendhull', 'hit', 'slab', 'shear', 'warn', 'foldup', 'jump', 'ram', 'broken', 'time-runs', 'victory', 'defeat', 'dark'];
// two versions of a sound are in the pack, three of a gun: the others give way to them
export const slim = (f) => { const m = /^(heavy-([a-z0-9]+)\.B\.)(\d+)$/.exec(f), n = m && /^(exu|cng)(rail|beam|cells)$/.test(m[2]) ? 3 : 2; return m && +m[3] > n ? `${m[1]}${(m[3] - 1) % n + 1}` : f; };
export class DuelSound extends Sound {
  constructor(fleets, km) { const S = {}; try { S.sound = localStorage.getItem(KEY) !== '0'; } catch { /* sound is on */ } super(S, () => { try { localStorage.setItem(KEY, S.sound ? '1' : '0'); } catch { /* not kept */ } }); this.fleets = fleets; this.km = km; this.at0 = new Map(); this._vt = 0; this.vict = null; }
  names() { const other = this.fleets[1] === 'xft' ? /^cng/ : /^(heat|dark)$/; return NAMES.filter((n) => !other.test(n)); }
  load() {
    if (!this.ctx || !this.on) return;
    for (const n of this.names()) this.fetchAll(one(n)[0], true);
    const f0 = this.fleets?.[0] || 'neutral';
    for (const eff of [40, 75, 95]) {
      const c = victoryCue(f0, eff);
      this.get?.(c.file);
      if (c.fallback !== c.file) this.get?.(c.fallback);
    }
  }
  get(f) { return super.get(slim(f)); }
  hear(e) { const q = cueOf(e, this.fleets); if (!q || !this.ctx || !this.on) return; const t = performance.now() / 1000, id = `${e.k} ${q[0]}`; if (t - (this.at0.get(id) ?? -9) < (REST[q[0]] ?? .12)) return; this.at0.set(id, t); const own = e.k === 0; this.say(q[0], q[1], own ? -.12 : .28, own ? 0 : Math.min(.85, .3 + this.km() / 400)); }
  stopVictory() {
    this._vt++;
    if (this.vict && this.ctx) {
      const { s, g } = this.vict, t = this.ctx.currentTime;
      try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .05); s.stop(t + .06); } catch { /* ended */ }
    }
    this.vict = null;
  }
  async victory(faction, efficiency, onStart) {
    this.stopVictory();
    const tok = this._vt, cue = victoryCue(faction, efficiency);
    if (!this.ctx || !this.on) { onStart?.(cue); return cue; }
    let played = cue, buf = await this.get?.(cue.file);
    if (!buf && cue.fallback !== cue.file) {
      buf = await this.get?.(cue.fallback);
      if (buf) played = victoryCue('neutral', efficiency);
    }
    if (tok !== this._vt) return played;
    if (!buf || !this.ctx || !this.on) { this.say('victory', .6); onStart?.(played); return played; }
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; g.gain.value = [.65, .8, 1][played.grade.index];
    s.connect(g).connect(this.bus?.out || this.ctx.destination);
    s.start(t); this.vict = { cue: played, s, g, t };
    s.onended = () => { if (this.vict?.s === s) this.vict = null; };
    onStart?.(played);
    return played;
  }
}
