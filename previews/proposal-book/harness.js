/* NMB Proposal Book harness (Phase 0, lead-owned). Shared by every part file.
   Contract: docs/proposals/style-contract.md. Parts call only the PB.* API below; they never start their own rAF.

   API summary
     PB.TOK                      palette tokens (copied from GAME.palette in catalog.js + tuner LOCKED colours)
     PB.iso(cam,x,y,z)           world (ground plane, z up) -> screen [sx,sy]; cam = PB.cam(o,k)
     PB.isoEllipse(ctx,cam,x,y,r) path for a world circle (axis-aligned ellipse rx=1.2247r, ry=0.7071r)
     PB.stage(id, draw, opts)    register a mockup; draw(t, dt, ctx, o) runs only while on screen
                                 opts: {loop:s, slow:true, difficulty:false, scrub:{max:900,rate:60}, bg:true, h:360}
     PB.Swarm(n, opts)           dummy enemy field in typed arrays (bone/violet probes, rank eyes); .draw(ctx,cam,{cap})
     PB.Bullets(cap)             pooled hostile rounds (red + white core, 2 batched passes); .hit(x,y,r)
     PB.prim(name, fn)           add a pattern primitive to the move engine (code); moves themselves are data
     PB.moves / PB.bosses        move library keyed by id / boss kits keyed by `${title}-${version}`
     PB.kitMoves(boss, tier)     ordered active move ids for a difficulty tier (core, unique, ultimate, addons <= tier)
     PB.MoveSim(move)            data-driven move loop (telegraphs, emits, hazards, player path, window, hit count)
     PB.Consume(opts)            shared boss Consumption sequence (dendrite harvest) for 2000+ enemies
     PB.stats()                  {id: {ms, frames}} per stage, for headless frame-time checks
*/
(function () {
'use strict';
const PB = window.PB = window.PB || {};
PB.DATA = PB.DATA || [];
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
PB.TAU = TAU; PB.clamp = clamp; PB.lerp = lerp;
PB.ease = { out: t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), inOut: t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }, in: t => Math.pow(clamp(t, 0, 1), 3) };
function rng(seed) { let s = (Math.floor(seed) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 }
PB.rng = rng;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c };
PB.mk = mk;

/* ---------- palette (catalog.js GAME.palette; amber/safe from the Visual Tuner LOCKED set) ---------- */
PB.TOK = {
  sys: '#41e6ff', sysDeep: '#0e5f6b', danger: '#ff4d1f', dangerCore: '#fff1e8', bone: '#e8dcc8', violet: '#a98bff',
  obsidian: '#0b0d12', obsidianLit: '#171b24', obsidianHi: '#1f2530', ground: '#44464a', groundLow: '#2e3033', groundHigh: '#5c5f63',
  seam: '#58646e', vit: '#5cf2b0', ovr: '#8fb7ff', nvn: '#c8a6ff', nvnText: '#ead8ff', lvl: '#dfe6ff', omni: '#f6fbff',
  amber: '#ffb43a', safe: '#5cf2b0', bg: '#05070a', text: '#dfe5e8', dim: '#8f989e', gold: '#f4d48c'
};
function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
PB.rgba = (h, a) => { const c = hexRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})` };
PB.mix = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return '#' + [0, 1, 2].map(i => clamp(Math.round(lerp(A[i], B[i], t)), 0, 255).toString(16).padStart(2, '0')).join('') };
PB.DIFF = ['NORMAL', 'D+1', 'D+2', 'D+3'];

/* ---------- iso camera (game input mapping: world x = sy + sx/1.732, y = sy - sx/1.732) ---------- */
PB.cam = (o, k, ox = 0, oy = 0) => ({ cx: o.w / 2 + ox, cy: o.h / 2 + oy, k });
PB.iso = (c, x, y, z = 0) => [c.cx + (x - y) * .8660254 * c.k, c.cy + ((x + y) * .5 - z) * c.k];
PB.isoEllipse = (ctx, c, x, y, r, z = 0) => { const s = PB.iso(c, x, y, z); ctx.ellipse(s[0], s[1], Math.max(.1, r * 1.2247449 * c.k), Math.max(.1, r * .7071068 * c.k), 0, 0, TAU) };
PB.isoPoly = (ctx, c, pts, z = 0) => { for (let i = 0; i < pts.length; i++) { const s = PB.iso(c, pts[i][0], pts[i][1], z); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]) } };
/** screen-space angle of a world direction (for orienting sprites) */
PB.isoAngle = a => Math.atan2((Math.cos(a) + Math.sin(a)) * .5, (Math.cos(a) - Math.sin(a)) * .8660254);

/* ---------- cached layers ---------- */
const cache = new Map();
PB.cached = (key, w, h, paint) => { let c = cache.get(key); if (!c) { c = mk(w, h); paint(c.getContext('2d'), c); cache.set(key, c) } return c };
/** pre-baked additive halo stamp (art-style §4: glow is a stamp, never a live blur) */
PB.halo = (color, r = 32) => PB.cached('halo' + color + r, r * 2, r * 2, g => { const gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, PB.rgba(color, .9)); gr.addColorStop(.35, PB.rgba(color, .35)); gr.addColorStop(1, PB.rgba(color, 0)); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2) });
PB.stamp = (ctx, color, x, y, size, alpha = .35) => { const h = PB.halo(color); ctx.globalAlpha = alpha; ctx.drawImage(h, x - size, y - size, size * 2, size * 2); ctx.globalAlpha = 1 };

/** default dark ground: lunar basalt plate with iso grid, cached per size */
PB.ground = (ctx, o, opt = {}) => {
  const key = 'ground' + o.w + 'x' + o.h + (opt.tint || '');
  const g = PB.cached(key, o.w * o.dpr, o.h * o.dpr, (x, cv) => {
    x.scale(o.dpr, o.dpr); x.fillStyle = PB.TOK.bg; x.fillRect(0, 0, o.w, o.h);
    const c = PB.cam(o, opt.k || 1), R = rng(7);
    x.fillStyle = opt.tint || '#15171a'; x.beginPath(); PB.isoEllipse(x, c, 0, 0, Math.max(o.w, o.h) * .62 / (opt.k || 1)); x.fill();
    for (let i = 0; i < 260; i++) { const a = R() * TAU, d = Math.sqrt(R()) * o.w * .55, s = PB.iso(c, Math.cos(a) * d, Math.sin(a) * d); x.fillStyle = PB.rgba(i % 3 ? PB.TOK.groundLow : PB.TOK.groundHigh, .25 + R() * .25); x.fillRect(s[0], s[1], 1 + R() * 2, 1) }
    x.strokeStyle = PB.rgba(PB.TOK.seam, .14); x.lineWidth = 1; x.beginPath();
    const n = 14, st = o.w / n / (opt.k || 1);
    for (let i = -n; i <= n; i++) { let a = PB.iso(c, i * st, -n * st), b = PB.iso(c, i * st, n * st); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); a = PB.iso(c, -n * st, i * st); b = PB.iso(c, n * st, i * st); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]) }
    x.stroke();
  });
  ctx.drawImage(g, 0, 0, o.w, o.h);
};

/* ---------- player: the game's Innate diamond (ported verbatim from neon-art.js bakePlayer/drawPlayer, Nov 8) ----------
   Size s = GAME.art.playerSize (9). Baked once per size and resolution; shadow, bob and draw match the game. */
const GP_INNATE=['#f6a2ac','#f4d48c','#ace4ba','#9cdce6','#c3b0ed','#f6a2ac'],gpBake=new Map();
function gpPoly(g,pts){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath()}
function gamePlayerBake(s,scale){const key=s+'|'+scale;if(gpBake.has(key))return gpBake.get(key);const S=Math.ceil(s*3.2),px=Math.ceil(S*scale),c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d'),x=S/2,y=S*.82,col=GP_INNATE;g.scale(px/S,px/S);
  const T=[x,y-s*2.4],L=[x-s*.78,y-s*1.15],B=[x,y-s*.1],R=[x+s*.78,y-s*1.15],M=[x,y-s*1.15];
  let fill;try{fill=g.createConicGradient(-Math.PI/2,M[0],M[1]);col.forEach((k,i)=>fill.addColorStop(i/(col.length-1),k))}catch(e){fill=g.createLinearGradient(L[0],0,R[0],0);col.forEach((k,i)=>fill.addColorStop(i/(col.length-1),k))}
  for(const [pts,sh] of [[[T,L,M],'rgba(255,255,255,.18)'],[[T,M,R],'rgba(0,0,0,.10)'],[[L,B,M],'rgba(0,0,0,.22)'],[[M,B,R],'rgba(0,0,0,.38)']]){gpPoly(g,pts);g.fillStyle=fill;g.fill();g.fillStyle=sh;g.fill()}
  g.lineJoin='miter';g.strokeStyle='#f7f9ff';g.lineWidth=Math.max(1,s*.06);gpPoly(g,[T,L,B,R]);g.stroke();
  g.globalAlpha=.55;g.lineWidth=Math.max(.6,s*.03);g.beginPath();g.moveTo(L[0],L[1]);g.lineTo(R[0],R[1]);g.moveTo(T[0],T[1]);g.lineTo(B[0],B[1]);g.stroke();g.globalAlpha=1;
  if(gpBake.size>=24)gpBake.delete(gpBake.keys().next().value);const b={c,S,ox:x,oy:y};gpBake.set(key,b);return b}
/** draw at (x,y) in the current transform (upright, not iso-skewed), like the game's drawPlayer */
function gamePlayer(g,x,y,s,clock,alpha){const t=g.getTransform(),res=Math.max(Math.hypot(t.a,t.b),Math.hypot(t.c,t.d)),scale=Math.max(.5,Math.ceil(res*2)/2),b=gamePlayerBake(Math.max(6,Math.round(s)),scale);
  g.save();g.translate(x,y);if(alpha!=null)g.globalAlpha=alpha;g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.ellipse(0,0,s*.55,s*.2,0,0,Math.PI*2);g.fill();
  g.drawImage(b.c,-b.ox,-b.oy-s*.25+Math.sin(clock/.6)*s*.08,b.S,b.S);g.restore()}
/* ---------- player and enemy dummies (baked sprites, neon-art family language simplified) ---------- */
const FAM = { shiver: ['bone', 1.0], scythe: ['bone', .9], vector: ['bone', .8], stalker: ['bone', .95], lancer: ['violet', 1.0], torrent: ['violet', 1.15], rampart: ['bone', 1.4], monolith: ['bone', 2.2], hierarch: ['violet', 1.5] };
PB.FAMILIES = Object.keys(FAM);
PB.probe = (fam = 'shiver', rank = 0, px = 14) => PB.cached(`probe${fam}${rank}${px}`, px * 2, px * 2, g => {
  const [role, sz] = FAM[fam] || FAM.shiver, s = px * .8 * Math.min(1, sz) * (1 + rank * .08), cx = px, cy = px;
  const rim = PB.TOK[role];
  g.lineJoin = 'miter'; g.fillStyle = PB.TOK.obsidian; g.strokeStyle = rim; g.lineWidth = Math.max(1, px / 10);
  g.beginPath();
  if (fam === 'scythe' || fam === 'vector') { g.moveTo(cx, cy - s); g.lineTo(cx + s * .8, cy + s * .7); g.lineTo(cx, cy + s * .25); g.lineTo(cx - s * .8, cy + s * .7) }
  else if (fam === 'rampart' || fam === 'monolith') { g.moveTo(cx, cy - s); g.lineTo(cx + s * .8, cy); g.lineTo(cx, cy + s * .7); g.lineTo(cx - s * .8, cy); g.moveTo(cx - s * .95, cy - s * .55); g.lineTo(cx + s * .95, cy - s * .55) }
  else if (fam === 'torrent') { g.moveTo(cx, cy - s * .7); g.lineTo(cx + s * .9, cy); g.lineTo(cx, cy + s * .7); g.lineTo(cx - s * .9, cy) }
  else { g.moveTo(cx, cy - s); g.lineTo(cx + s * .55, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s * .55, cy) }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = PB.TOK.obsidianHi; g.beginPath(); g.moveTo(cx, cy - s * .8); g.lineTo(cx + s * .3, cy); g.lineTo(cx, cy + s * .1); g.fill();
  g.fillStyle = PB.TOK.danger; const eyes = rank + 1;   // sensors: narrow red diamonds (small red detail only)
  for (let i = 0; i < eyes; i++) { const ex = cx + (i - (eyes - 1) / 2) * s * .22, ey = cy - s * .05; g.beginPath(); g.moveTo(ex, ey - 1.6); g.lineTo(ex + .9, ey); g.lineTo(ex, ey + 1.6); g.lineTo(ex - .9, ey); g.fill() }
  if (rank >= 2) { g.strokeStyle = PB.rgba(rim, .7); g.lineWidth = 1; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * s * 1.05, cy + Math.sin(a) * s * 1.05); g.lineTo(cx + Math.cos(a) * s * 1.2, cy + Math.sin(a) * s * 1.2); g.stroke() } }
});
PB.player = (ctx, cam, x, y, t = 0, scale = 1) => {
  const s = PB.iso(cam, x, y, 0); PB.stamp(ctx, PB.TOK.sys, s[0], s[1] - 9 * scale, 9 * scale * 2.2, .16);
  gamePlayer(ctx, s[0], s[1], 9 * scale, t);
};

/* ---------- dummy swarm ---------- */
PB.Swarm = class {
  constructor(n, opt = {}) {
    this.n = n; this.cap = n; this.R = opt.radius || 260; this.inner = opt.inner || 40; this.speed = opt.speed || 22; this.seed = opt.seed || 3;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.hp = new Float32Array(n); this.fam = new Uint8Array(n); this.rank = new Uint8Array(n); this.alive = new Uint8Array(n);
    this.mix = opt.mix || { shiver: .5, scythe: .12, vector: .1, lancer: .12, torrent: .06, rampart: .06, stalker: .04 };
    this.reset();
  }
  reset() {
    const R = rng(this.seed), keys = Object.keys(this.mix), w = keys.map(k => this.mix[k]), sum = w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < this.n; i++) {
      const a = R() * TAU, d = this.inner + Math.sqrt(R()) * (this.R - this.inner);
      this.x[i] = Math.cos(a) * d; this.y[i] = Math.sin(a) * d; this.vx[i] = this.vy[i] = 0; this.hp[i] = 1; this.alive[i] = 1;
      let u = R() * sum, k = 0; while (u > w[k] && k < keys.length - 1) { u -= w[k]; k++ }
      this.fam[i] = PB.FAMILIES.indexOf(keys[k]); const rr = R(); this.rank[i] = rr > .985 ? 2 : rr > .94 ? 1 : 0;
    }
    this.count = this.n;
  }
  /** seek a target point with simple jitter; set speed 0 to freeze */
  update(dt, tx = 0, ty = 0, speed = this.speed) {
    for (let i = 0; i < this.n; i++) {
      if (!this.alive[i]) continue; const dx = tx - this.x[i], dy = ty - this.y[i], d = Math.hypot(dx, dy) || 1;
      if (d < 18) continue; this.x[i] += dx / d * speed * dt + this.vx[i] * dt; this.y[i] += dy / d * speed * dt + this.vy[i] * dt;
      this.vx[i] *= .9; this.vy[i] *= .9;
    }
  }
  kill(i) { if (this.alive[i]) { this.alive[i] = 0; this.count-- } }
  /** nearest live enemy index within r of (x,y), or -1 */
  nearest(x, y, r = 1e9) { let b = -1, bd = r * r; for (let i = 0; i < this.n; i++) { if (!this.alive[i]) continue; const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2; if (d < bd) { bd = d; b = i } } return b }
  /** draw up to cap sprites (stride cull), back to front by iso depth bucket */
  draw(ctx, cam, opt = {}) {
    const cap = opt.cap || 2000, px = opt.px || Math.max(5, Math.round(10 * cam.k)), stride = Math.max(1, Math.ceil(this.n / cap)); // stable subset: index-based, so kills never reshuffle which sprites draw
    let drawn = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.alive[i] || i % stride) continue;
      const s = PB.iso(cam, this.x[i], this.y[i], 3), sp = PB.probe(PB.FAMILIES[this.fam[i]], this.rank[i], 14);
      ctx.drawImage(sp, s[0] - px, s[1] - px * 1.2, px * 2, px * 2); drawn++;
    }
    return drawn;
  }
};

/* ---------- pooled hostile rounds ---------- */
PB.Bullets = class {
  constructor(cap = 1200) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.vx = new Float32Array(cap); this.vy = new Float32Array(cap); this.life = new Float32Array(cap); this.r = new Float32Array(cap); this.ax = new Float32Array(cap); this.ay = new Float32Array(cap); this.kind = new Uint8Array(cap); this.n = 0 }
  clear() { this.n = 0 }
  add(x, y, vx, vy, life = 6, r = 4, ax = 0, ay = 0, kind = 0) { if (this.n >= this.cap) return -1; const i = this.n++; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.life[i] = life; this.r[i] = r; this.ax[i] = ax; this.ay[i] = ay; this.kind[i] = kind; return i }
  update(dt, steer) {
    for (let i = 0; i < this.n; i++) {
      if (steer && this.kind[i] === 1) steer(this, i, dt);
      if (this.kind[i] !== 1) { this.vx[i] += this.ax[i] * dt; this.vy[i] += this.ay[i] * dt } this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.life[i] -= dt;
      if (this.life[i] <= 0) { const j = --this.n; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.life[i] = this.life[j]; this.r[i] = this.r[j]; this.ax[i] = this.ax[j]; this.ay[i] = this.ay[j]; this.kind[i] = this.kind[j]; i-- }
    }
  }
  hit(x, y, r) { for (let i = 0; i < this.n; i++) { const d = this.r[i] + r; if ((this.x[i] - x) ** 2 + (this.y[i] - y) ** 2 < d * d) return true } return false }
  /** two batched passes: vermilion body, white-hot core (art-style: danger reads in greyscale) */
  draw(ctx, cam) {
    if (!this.n) return; const k = cam.k;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? PB.TOK.dangerCore : PB.TOK.danger; ctx.beginPath();
      for (let i = 0; i < this.n; i++) {
        const sp = Math.hypot(this.vx[i], this.vy[i]) || 1, L = Math.min(10, sp * .05) + 2, s = PB.iso(cam, this.x[i], this.y[i], 4), e = PB.iso(cam, this.x[i] - this.vx[i] / sp * L, this.y[i] - this.vy[i] / sp * L, 4);
        ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]);
      }
      ctx.lineWidth = pass ? Math.max(1, this.r[0] * k * .55) : Math.max(2, this.r[0] * k * 1.6); ctx.stroke();
    }
  }
};

/* ---------- stage registry and the one shared loop ---------- */
const stages = new Map(), live = new Set();
PB.stage = (id, draw, opts = {}) => { stages.set(id, { id, draw, opts }); };
PB.hasStage = id => stages.has(id);
const stats = {}; PB.stats = () => JSON.parse(JSON.stringify(stats));
let io = null;
function ctrlBar(st) {
  const bar = document.createElement('div'); bar.className = 'pb-ctrl';
  const mkBtn = (label, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = on; bar.appendChild(b); return b };
  mkBtn('RESTART', () => { st.t = 0; st.state = {}; });
  if (st.opts.slow !== false) { const b = mkBtn('0.25×', () => { st.slow = st.slow === 1 ? .25 : 1; b.classList.toggle('on', st.slow !== 1) }); }
  if (st.opts.difficulty) {
    const s = document.createElement('select'); PB.DIFF.forEach(d => { const o = document.createElement('option'); o.value = o.textContent = d; s.appendChild(o) });
    s.onchange = () => { st.difficulty = s.value; st.t = 0; st.state = {}; st.el.dispatchEvent(new CustomEvent('pb-difficulty', { detail: s.value, bubbles: true })) }; bar.appendChild(s); st.diffSel = s;
  }
  const tiers = st.opts.tiers || (st.el.dataset.tiers ? st.el.dataset.tiers.split('|') : null);
  if (tiers) { // effect lock: tick one box to repeat that tier; untick to let the stage cycle naturally
    const grp = document.createElement('span'); grp.className = 'pb-lock'; grp.textContent = 'REPEAT ';
    const boxes = tiers.map((name, i) => { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.id = `lock-${st.id}-${i}`;
      c.onchange = () => { boxes.forEach(b => { if (b !== c) b.checked = false }); st.tier = c.checked ? name : null; st.tierIndex = c.checked ? i : -1; st.t = 0; st.state = {} };
      l.appendChild(c); l.append(' ' + name); grp.appendChild(l); return c });
    st.tier = null; st.tierIndex = -1; st.tiers = tiers; bar.appendChild(grp);
  }
  if (st.opts.scrub) {
    const max = st.opts.scrub.max || 900, rate = st.opts.scrub.rate || 60;
    const r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = max; r.step = 1; r.value = 0; r.className = 'pb-scrub';
    const lab = document.createElement('span'); lab.className = 'pb-clock';
    const play = mkBtn('PAUSE', () => { st.playing = !st.playing; play.textContent = st.playing ? 'PAUSE' : 'PLAY 60×' });
    r.oninput = () => { st.clock = +r.value }; bar.appendChild(r); bar.appendChild(lab);
    st.playing = true; st.clock = 0; st.scrubRate = rate; st.scrubMax = max; st.scrubEl = r; st.clockEl = lab;
  }
  const ms = document.createElement('span'); ms.className = 'pb-ms'; bar.appendChild(ms); st.msEl = ms;
  return bar;
}
function mountOne(el) {
  if (el._pb) return; const id = el.dataset.stage, def = stages.get(id);
  const st = { id, el, def, opts: def ? def.opts : {}, t: 0, slow: 1, difficulty: 'NORMAL', state: {}, ms: 0, frames: 0, visible: false };
  el._pb = st;
  const cv = document.createElement('canvas'); cv.className = 'pb-canvas'; el.appendChild(cv); st.cv = cv; st.ctx = cv.getContext('2d');
  if (!def) { el.classList.add('pb-missing'); el.insertAdjacentHTML('beforeend', `<div class="pb-miss">STAGE ${id} NOT REGISTERED</div>`); console.warn('PB: missing stage', id); return }
  el.appendChild(ctrlBar(st));
  const ext = el.dataset.difficulty; if (ext && st.diffSel) { st.diffSel.value = ext; st.difficulty = ext }
  io.observe(el);
}
PB.setDifficulty = (el, tier) => { const st = el && el._pb; if (st) { st.difficulty = tier; st.t = 0; st.state = {}; if (st.diffSel) st.diffSel.value = tier } };
PB.mount = (root = document) => {
  if (!io) io = new IntersectionObserver(es => es.forEach(e => { const st = e.target._pb; if (!st) return; st.visible = e.isIntersecting; e.isIntersecting ? live.add(st) : live.delete(st) }), { rootMargin: '120px' });
  root.querySelectorAll('[data-stage]').forEach(mountOne);
};
let last = 0, msTick = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; msTick += rdt;
  const dprAll = Math.min(1.5, window.devicePixelRatio || 1);
  for (const st of live) {
    const r = st.el.getBoundingClientRect(), w = Math.max(10, Math.round(st.cv.clientWidth || r.width)), h = st.opts.h || 340;
    if (st.cv.width !== Math.round(w * dprAll) || st.cv.height !== Math.round(h * dprAll)) { st.cv.width = Math.round(w * dprAll); st.cv.height = Math.round(h * dprAll); st.cv.style.height = h + 'px' }
    const dt = rdt * st.slow; st.t += dt;
    if (st.opts.loop && st.t > st.opts.loop) { st.t -= st.opts.loop; st.state = {} }
    if (st.scrubEl) { if (st.playing) { st.clock += rdt * st.scrubRate; if (st.clock > st.scrubMax) st.clock = 0; st.scrubEl.value = st.clock } const c = Math.floor(st.clock); st.clockEl.textContent = String(Math.floor(c / 60)).padStart(2, '0') + ':' + String(c % 60).padStart(2, '0') }
    const ctx = st.ctx, o = { w, h, dpr: dprAll, slow: st.slow, difficulty: st.difficulty, clock: st.clock || 0, state: st.state, el: st.el, id: st.id, tier: st.tier || null, tierIndex: st.tierIndex == null ? -1 : st.tierIndex };
    ctx.setTransform(dprAll, 0, 0, dprAll, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (st.opts.bg !== false) PB.ground(ctx, o);
    const t0 = performance.now();
    try { st.def.draw(st.t, dt, ctx, o) } catch (e) { if (!st.err) { st.err = e; console.error('PB stage ' + st.id, e) } }
    const ms = performance.now() - t0; st.ms = st.frames ? st.ms * .92 + ms * .08 : ms; st.frames++;
    stats[st.id] = { ms: +st.ms.toFixed(3), frames: st.frames, max: Math.max(stats[st.id] ? stats[st.id].max : 0, +ms.toFixed(3)) };
  }
  if (msTick > .5) { msTick = 0; for (const st of live) if (st.msEl) st.msEl.textContent = st.ms.toFixed(2) + ' MS' }
}
requestAnimationFrame(frame);

/** tier helper for stages that cycle tiers: returns the locked tier index when a REPEAT box is ticked, else the natural one */
PB.TIERS = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'];
PB.tierOf = (o, natural) => o.tierIndex >= 0 ? o.tierIndex : natural;

/* ---------- text helpers (all caps in canvas labels) ---------- */
PB.label = (ctx, txt, x, y, color = PB.TOK.text, size = 11, align = 'left') => { ctx.font = `600 ${size}px NMB,"Barlow Semi Condensed","Arial Narrow",sans-serif`; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(String(txt).toUpperCase(), x, y); ctx.textAlign = 'left' };
PB.meter = (ctx, x, y, w, v, color, label) => { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x, y, w, 4); ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(v, 0, 1), 4); if (label) PB.label(ctx, label, x, y - 4, color, 10) };

/* =====================================================================
   MOVE ENGINE: moves are data. A move = { id, slot, sim:{...} }.
   sim = { dur, boss:[[t,x,y]...], path:[[t,x,y]...], window:[t0,t1], weak:{dx,dy,r},
           tele:[{t0,t1,shape:'lane'|'circle'|'ring'|'sector'|'line', ...}],
           emit:[{t, prim, ...params}] }
   Primitives below take (sim, e, ctx) where ctx = {B: bullets, H: hazards, boss:{x,y}, player:{x,y}}.
   Add a primitive with PB.prim(name, fn). Hazards are timed shapes: {shape, t0, t1, ...}; damage only between t0..t1.
   ===================================================================== */
const PRIM = PB.PRIM = {};
PB.prim = (name, fn) => { PRIM[name] = fn };
const origin = (e, c) => e.from === 'player' ? [c.player.x + (e.ox || 0), c.player.y + (e.oy || 0)] : Array.isArray(e.from) ? e.from : [c.boss.x + (e.ox || 0), c.boss.y + (e.oy || 0)];
const aimAng = (e, o, c) => e.aim ? Math.atan2(c.player.y - o[1], c.player.x - o[0]) + (e.ang || 0) * Math.PI / 180 : (e.ang || 0) * Math.PI / 180;
const D2R = Math.PI / 180;
PB.prim('ring', (e, c) => { const o = origin(e, c), n = e.n || 24, a0 = aimAng(e, o, c) + (e.rot || 0) * D2R, gw = (e.gapW || 0) * D2R, ga = (e.gap != null ? e.gap * D2R : 0) + (e.aim ? Math.atan2(c.player.y - o[1], c.player.x - o[0]) : 0);
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; if (gw) { let d = Math.atan2(Math.sin(a - ga), Math.cos(a - ga)); if (Math.abs(d) < gw / 2) continue } c.B.add(o[0], o[1], Math.cos(a) * (e.speed || 90), Math.sin(a) * (e.speed || 90), e.life || 6, e.r || 4, 0, 0) } });
PB.prim('fan', (e, c) => { const o = origin(e, c), n = e.n || 7, a0 = aimAng(Object.assign({ aim: e.aim !== false }, e), o, c), sp = (e.spread || 40) * D2R;
  for (let i = 0; i < n; i++) { const a = a0 + (n > 1 ? (i / (n - 1) - .5) * sp : 0); c.B.add(o[0], o[1], Math.cos(a) * (e.speed || 120), Math.sin(a) * (e.speed || 120), e.life || 5, e.r || 4) } });
PB.prim('spiral', (e, c) => { // continuous: schedules sub-emits over e.dur
  const arms = e.arms || 3, rate = e.rate || 10, dur = e.dur || 2, turn = (e.turn || 90) * D2R, steps = Math.round(rate * dur);
  for (let k = 0; k < steps; k++) c.later(e.t + k / rate, () => { const o = origin(e, c), base = (e.ang || 0) * D2R + turn * k / rate; for (let a = 0; a < arms; a++) { const ang = base + a / arms * TAU; c.B.add(o[0], o[1], Math.cos(ang) * (e.speed || 80), Math.sin(ang) * (e.speed || 80), e.life || 6, e.r || 4) } }) });
PB.prim('wall', (e, c) => { // line of rounds perpendicular to travel direction with a gap
  const ang = (e.ang || 0) * D2R, dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx, W = e.width || 400, sp = e.spacing || 14, start = e.start || 220, gc = e.gapAt || 0, gw = e.gapW || 40;
  for (let s = -W / 2; s <= W / 2; s += sp) { if (Math.abs(s - gc) < gw / 2) continue; c.B.add(-dx * start + px * s + (e.cx || 0), -dy * start + py * s + (e.cy || 0), dx * (e.speed || 70), dy * (e.speed || 70), e.life || 8, e.r || 4) } });
PB.prim('converge', (e, c) => { const n = e.n || 24, R = e.R || 220, tx = e.to === 'boss' ? c.boss.x : e.to === 'player' ? c.player.x : (e.tx || 0), ty = e.to === 'boss' ? c.boss.y : e.to === 'player' ? c.player.y : (e.ty || 0), T = e.time || 2.5, gw = (e.gapW || 0) * D2R, ga = (e.gap || 0) * D2R;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + (e.rot || 0) * D2R; if (gw) { const d = Math.atan2(Math.sin(a - ga), Math.cos(a - ga)); if (Math.abs(d) < gw / 2) continue } const x = tx + Math.cos(a) * R, y = ty + Math.sin(a) * R; c.B.add(x, y, (tx - x) / T, (ty - y) / T, T * (e.overshoot || 1), e.r || 4) } });
PB.prim('homing', (e, c) => { const o = origin(e, c), n = e.n || 6; for (let i = 0; i < n; i++) { const a = i / n * TAU; const k = c.B.add(o[0], o[1], Math.cos(a) * (e.speed || 60), Math.sin(a) * (e.speed || 60), e.life || 6, e.r || 5, 0, 0, 1); if (k >= 0) c.B.ax[k] = (e.turn || 90) } });
PB.prim('orbitRelease', (e, c) => { // rounds park on a ring around the boss, then all release outward at t+hold
  const n = e.n || 16, R = e.R || 60, hold = e.hold || 1; const ids = []; const o = origin(e, c);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; const k = c.B.add(o[0] + Math.cos(a) * R, o[1] + Math.sin(a) * R, 0, 0, hold + (e.life || 5), e.r || 4); ids.push([k, a]) }
  c.later(e.t + hold, () => { for (const [k, a] of ids) if (k >= 0 && k < c.B.n) { c.B.vx[k] = Math.cos(a + (e.twist || 0) * D2R) * (e.speed || 90); c.B.vy[k] = Math.sin(a + (e.twist || 0) * D2R) * (e.speed || 90) } }) });
// hazards: lanes, sweeping beams, circular zones, rings (annulus), sectors
const hz = (e, c, h) => { h.t0 = e.t + (e.tele || 0); h.t1 = h.t0 + (e.active || .4); h.tt = e.t; c.H.push(h) };
PB.prim('lane', (e, c) => { const o = origin(e, c), a = aimAng(e, o, c); hz(e, c, { shape: 'lane', x: o[0], y: o[1], a, w: e.w || 30, len: e.len || 600 }) });
PB.prim('sweep', (e, c) => { const o = origin(e, c); hz(e, c, { shape: 'sweep', x: o[0], y: o[1], a0: (e.a0 || 0) * D2R, a1: (e.a1 || 90) * D2R, w: e.w || 14, len: e.len || 400, follow: e.follow }) });
PB.prim('zone', (e, c) => { const pts = e.at === 'player' ? [[c.player.x, c.player.y]] : e.pts || [[e.x || 0, e.y || 0]]; for (const p of pts) hz(e, c, { shape: 'circle', x: p[0] + (e.dx || 0), y: p[1] + (e.dy || 0), r: e.r || 40 }) });
PB.prim('annulus', (e, c) => { const o = origin(e, c); hz(e, c, { shape: 'ring', x: o[0], y: o[1], r0: e.r0 || 60, r1: e.r1 || 120 }) });
PB.prim('sector', (e, c) => { const o = origin(e, c), a = aimAng(e, o, c); hz(e, c, { shape: 'sector', x: o[0], y: o[1], a, half: (e.half || 30) * D2R, len: e.len || 300 }) });

function hazardHit(h, x, y, r) {
  if (h.shape === 'circle') return (x - h.x) ** 2 + (y - h.y) ** 2 < (h.r + r) ** 2;
  if (h.shape === 'ring') { const d = Math.hypot(x - h.x, y - h.y); return d + r > h.r0 && d - r < h.r1 }
  if (h.shape === 'lane' || h.shape === 'sweep') { const a = h.cur != null ? h.cur : h.a, dx = Math.cos(a), dy = Math.sin(a), rx = x - h.x, ry = y - h.y, along = rx * dx + ry * dy, perp = Math.abs(-rx * dy + ry * dx); return along > -r && along < h.len + r && perp < h.w / 2 + r }
  if (h.shape === 'sector') { const d = Math.hypot(x - h.x, y - h.y); if (d > h.len + r) return false; const da = Math.atan2(Math.sin(Math.atan2(y - h.y, x - h.x) - h.a), Math.cos(Math.atan2(y - h.y, x - h.x) - h.a)); return Math.abs(da) < h.half }
  return false;
}
function hazardPath(ctx, cam, h) {
  ctx.beginPath();
  if (h.shape === 'circle') PB.isoEllipse(ctx, cam, h.x, h.y, h.r);
  else if (h.shape === 'ring') { PB.isoEllipse(ctx, cam, h.x, h.y, h.r1); const s = PB.iso(cam, h.x, h.y); ctx.moveTo(s[0] + h.r0 * 1.2247 * cam.k, s[1]); ctx.ellipse(s[0], s[1], h.r0 * 1.2247 * cam.k, h.r0 * .7071 * cam.k, 0, 0, -TAU, true) }
  else if (h.shape === 'lane' || h.shape === 'sweep') { const a = h.cur != null ? h.cur : h.a, dx = Math.cos(a), dy = Math.sin(a), px = -dy * h.w / 2, py = dx * h.w / 2; PB.isoPoly(ctx, cam, [[h.x + px, h.y + py], [h.x + dx * h.len + px, h.y + dy * h.len + py], [h.x + dx * h.len - px, h.y + dy * h.len - py], [h.x - px, h.y - py]]); ctx.closePath() }
  else if (h.shape === 'sector') { const pts = [[h.x, h.y]]; for (let i = 0; i <= 16; i++) { const a = h.a - h.half + i / 16 * h.half * 2; pts.push([h.x + Math.cos(a) * h.len, h.y + Math.sin(a) * h.len]) } PB.isoPoly(ctx, cam, pts); ctx.closePath() }
}
/** telegraph look: red outline + smooth progress fill; active: filled red with white core edge */
PB.drawHazard = (ctx, cam, h, t) => {
  if (t < h.tt || t > h.t1) return;
  if (h.shape === 'sweep' && h.cur == null) h.cur = h.a0;
  hazardPath(ctx, cam, h);
  if (t < h.t0) { const u = (t - h.tt) / Math.max(.01, h.t0 - h.tt); ctx.fillStyle = PB.rgba(PB.TOK.danger, .08 + .22 * u); ctx.fill(); ctx.strokeStyle = PB.rgba(PB.TOK.danger, .55 + .45 * Math.sin(t * TAU * 2) ** 2); ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]) }
  else { ctx.fillStyle = PB.rgba(PB.TOK.danger, .62); ctx.fill(); ctx.strokeStyle = PB.TOK.dangerCore; ctx.lineWidth = 1.4; ctx.stroke() }
};

PB.moves = PB.moves || {}; PB.bosses = PB.bosses || {};
PB.addMoves = list => { for (const m of list) { if (PB.moves[m.id]) console.warn('PB: duplicate move id', m.id); PB.moves[m.id] = m } };
PB.addBoss = b => { PB.bosses[b.title + '-' + b.version] = b };
/** active move ids for a tier: core, unique, ultimate, then difficultyAddons of every tier up to the selected one */
PB.kitMoves = (boss, tier = 'NORMAL') => {
  const ids = [...(boss.slots.core || []), ...(boss.slots.unique || []), ...(boss.slots.ultimate || [])], lim = PB.DIFF.indexOf(tier);
  const add = boss.difficultyAddons || {}; PB.DIFF.forEach((d, i) => { if (i <= lim && add[d]) ids.push(...add[d]) });
  return ids;
};
PB.kitSlots = (boss, tier = 'NORMAL') => {
  const out = [], lim = PB.DIFF.indexOf(tier), add = boss.difficultyAddons || {};
  for (const s of ['core', 'unique', 'ultimate']) for (const id of boss.slots[s] || []) out.push({ slot: s, id, active: true, tier: 'NORMAL' });
  PB.DIFF.forEach((d, i) => { for (const id of add[d] || []) out.push({ slot: 'addon', id, active: i <= lim, tier: d }) });
  return out;
};

const pathAt = (path, t, dflt) => { if (!path || !path.length) return dflt; if (t <= path[0][0]) return [path[0][1], path[0][2]]; for (let i = 1; i < path.length; i++) if (t <= path[i][0]) { const a = path[i - 1], b = path[i], u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); const e = PB.ease.inOut(u); return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)] } const z = path[path.length - 1]; return [z[1], z[2]] };
PB.pathAt = pathAt;

PB.MoveSim = class {
  constructor(move, opt = {}) { this.m = move; this.s = move.sim || {}; this.B = new PB.Bullets(opt.cap || 1400); this.reset(); this.art = opt.art; this.version = opt.version || 'A' }
  reset() { this.B.clear(); this.H = []; this.q = []; this.fired = 0; this.hits = 0; this.wasHit = false; this.t = 0; this.lastHits = this.hitsLoop != null ? this.hitsLoop : null; this.hitsLoop = 0 }
  later(t, fn) { this.q.push([t, fn]) }
  get boss() { const p = pathAt(this.s.boss, this.t, [0, 0]); return { x: p[0], y: p[1] } }
  get player() { const p = pathAt(this.s.path, this.t, [0, 140]); return { x: p[0], y: p[1] } }
  inWindow(t = this.t) { const w = this.s.window; return !!w && t >= w[0] && t <= w[1] }
  step(dt) {
    const dur = this.s.dur || 6; this.t += dt;
    if (this.t > dur) { const h = this.hitsLoop; this.reset(); this.lastHits = h; this.t = 0 }
    const em = this.s.emit || [];
    while (this.fired < em.length && em[this.fired].t <= this.t) { const e = em[this.fired++], fn = PRIM[e.prim]; if (fn) fn(e, this); else if (!this.warned) { this.warned = 1; console.warn('PB: unknown primitive', e.prim, this.m.id) } }
    for (let i = this.q.length - 1; i >= 0; i--) if (this.q[i][0] <= this.t) { const f = this.q[i][1]; this.q.splice(i, 1); f() }
    const pl = this.player;
    this.B.update(dt, (B, i, d) => { const a = Math.atan2(B.vy[i], B.vx[i]), want = Math.atan2(pl.y - B.y[i], pl.x - B.x[i]), da = Math.atan2(Math.sin(want - a), Math.cos(want - a)), turn = B.ax[i] * D2R * d, na = a + clamp(da, -turn, turn), sp = Math.hypot(B.vx[i], B.vy[i]); B.vx[i] = Math.cos(na) * sp; B.vy[i] = Math.sin(na) * sp; });
    // homing rounds (kind 1) store their turn rate (deg/s) in ax; update() skips acceleration for them
    for (const h of this.H) if (h.shape === 'sweep' && h.follow == null) h.cur = lerp(h.a0, h.a1, clamp((this.t - h.t0) / Math.max(.01, h.t1 - h.t0), 0, 1));
    let hit = this.B.hit(pl.x, pl.y, 5);
    if (!hit) for (const h of this.H) if (this.t >= h.t0 && this.t <= h.t1 && hazardHit(h, pl.x, pl.y, 5)) { hit = true; break }
    if (hit && !this.wasHit) this.hitsLoop++; this.wasHit = hit;
  }
  draw(ctx, cam, o) {
    const s = this.s, b = this.boss, pl = this.player, t = this.t;
    // safe-path ghost (cyan dashed) + future dot
    if (s.path && s.path.length > 1) { ctx.strokeStyle = PB.rgba(PB.TOK.sys, .38); ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]); ctx.beginPath(); for (let k = 0; k <= 60; k++) { const q = pathAt(s.path, k / 60 * (s.dur || 6), [0, 0]), p = PB.iso(cam, q[0], q[1]); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) } ctx.stroke(); ctx.setLineDash([]); const g = pathAt(s.path, t + .5, [0, 0]), gp = PB.iso(cam, g[0], g[1]); ctx.strokeStyle = PB.rgba(PB.TOK.sys, .5); ctx.beginPath(); ctx.arc(gp[0], gp[1], 4, 0, TAU); ctx.stroke() }
    for (const te of s.tele || []) if (t >= te.t0 && t <= te.t1) { const h = Object.assign({}, te); h.x = te.x != null ? te.x : b.x; h.y = te.y != null ? te.y : b.y; if (te.a != null) h.a = te.a * D2R; if (te.half != null) h.half = te.half * D2R; if (te.aim) h.a = Math.atan2(pl.y - h.y, pl.x - h.x); h.tt = te.t0; h.t0 = te.t1; h.t1 = te.t1; PB.drawHazard(ctx, cam, h, t) }
    for (const h of this.H) PB.drawHazard(ctx, cam, h, t);
    // boss
    const art = this.art || PB.bossArt[this.m.art || this.m.title] || PB.bossArt.default;
    art(ctx, cam, b.x, b.y, t, { version: this.version, move: this.m, window: this.inWindow(), sim: this });
    // weak point + window highlight
    if (s.weak) { const w = PB.iso(cam, b.x + (s.weak.dx || 0), b.y + (s.weak.dy || 0), s.weak.z || 18), on = this.inWindow(); ctx.strokeStyle = on ? PB.TOK.omni : PB.rgba(PB.TOK.sys, .35); ctx.lineWidth = on ? 2 : 1; ctx.beginPath(); ctx.arc(w[0], w[1], (s.weak.r || 8) * cam.k * (on ? 1.25 + .1 * Math.sin(t * 30) : 1), 0, TAU); ctx.stroke(); if (on) { PB.stamp(ctx, PB.TOK.sys, w[0], w[1], 26, .5); PB.label(ctx, 'WINDOW', w[0] + 12, w[1] - 10, PB.TOK.sys, 10) } }
    this.B.draw(ctx, cam);
    PB.player(ctx, cam, pl.x, pl.y, t);
    // timeline bar: telegraph (red), pattern, window (cyan)
    const W = o.w - 24, y = o.h - 14, dur = s.dur || 6; ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(12, y, W, 3);
    const tt = (s.tele || []).reduce((m, x) => Math.max(m, x.t1), 0); if (tt) { ctx.fillStyle = PB.rgba(PB.TOK.danger, .6); ctx.fillRect(12, y, W * tt / dur, 3) }
    if (s.window) { ctx.fillStyle = PB.TOK.sys; ctx.fillRect(12 + W * s.window[0] / dur, y - 1, Math.max(2, W * (s.window[1] - s.window[0]) / dur), 5) }
    ctx.fillStyle = PB.TOK.text; ctx.fillRect(12 + W * t / dur - 1, y - 3, 2, 9);
    const hl = this.lastHits; PB.label(ctx, hl == null ? 'PATH HITS …' : 'PATH HITS ' + hl, o.w - 12, 18, hl ? PB.TOK.amber : PB.TOK.safe, 10, 'right');
    PB.label(ctx, `${this.m.slot || ''} · ${this.m.name || this.m.id}`, 12, 18, PB.TOK.dim, 10);
  }
};
/** boss art registry: PB.bossArt[title] = (ctx, cam, x, y, t, {version, window, move}) */
PB.bossArt = PB.bossArt || {};
PB.bossArt.default = (ctx, cam, x, y, t, o) => { const s = PB.iso(cam, x, y, 22), r = 22 * cam.k; ctx.fillStyle = PB.TOK.obsidian; ctx.strokeStyle = PB.TOK.omni; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r * .7, s[1]); ctx.lineTo(s[0], s[1] + r * .8); ctx.lineTo(s[0] - r * .7, s[1]); ctx.closePath(); ctx.fill(); ctx.stroke() };

/** register a stage that plays one move from the library (data only) */
PB.moveStage = (stageId, moveId, opt = {}) => PB.stage(stageId, (t, dt, ctx, o) => {
  const m = PB.moves[moveId]; if (!m) { PB.label(ctx, 'MOVE ' + moveId + ' MISSING', 12, 30, PB.TOK.amber); return }
  if (!o.state.sim) o.state.sim = new PB.MoveSim(m, { version: opt.version });
  const cam = PB.cam(o, opt.k || o.h / 520, 0, opt.oy || 10); o.state.sim.step(dt); o.state.sim.draw(ctx, cam, o);
}, Object.assign({ slow: true }, opt));

/** stage that runs a whole kit in order for the selected tier; adding an id to difficultyAddons adds it here with no code */
PB.kitStage = (stageId, bossKey, opt = {}) => PB.stage(stageId, (t, dt, ctx, o) => {
  const boss = PB.bosses[bossKey]; if (!boss) { PB.label(ctx, 'KIT ' + bossKey + ' MISSING', 12, 30, PB.TOK.amber); return }
  const st = o.state; if (!st.ids || st.tier !== o.difficulty) { st.ids = PB.kitMoves(boss, o.difficulty).filter(id => PB.moves[id]); st.tier = o.difficulty; st.i = 0; st.sim = null }
  if (!st.ids.length) return;
  if (!st.sim) st.sim = new PB.MoveSim(PB.moves[st.ids[st.i]], { version: boss.version });
  const cam = PB.cam(o, opt.k || o.h / 520, 0, 10), sim = st.sim; sim.step(dt); sim.draw(ctx, cam, o);
  if (sim.t + dt >= (sim.s.dur || 6)) { st.i = (st.i + 1) % st.ids.length; st.sim = null }
  PB.label(ctx, `KIT ${boss.title} ${boss.version} · ${o.difficulty} · ${st.i + 1}/${st.ids.length}`, 12, 34, PB.TOK.text, 10);
}, Object.assign({ difficulty: true }, opt));

/* =====================================================================
   CONSUMPTION (boss spawn sequence): "dendrite harvest".
   Shape: branching root filaments laid flat on the ground from the boss to the field edge.
   Motion verb: CONVEY (enemies lift off the ground and ride straight along a branch, single file, to the trunk).
   Distinct from NAM (spherical vortex at a thrown point; enemies slide and spiral inward on the ground).
   Cost method: 2000+ enemies in typed arrays (no objects); positions are a closed-form function of
   (branch, param, delay) so no per-enemy integration; sprites drawn only for a strided subset (cap, default 360);
   every branch also draws one density stroke whose width follows its live count, so culled enemies still read.
   NVN beads are parametric (no state): bead j on branch b sits at phase frac(t*v + j/k).
   Passes: 1 filament stroke, 1 density stroke batch, <= cap sprite blits, 1 bead fill, 1 boss halo stamp.
   ===================================================================== */
PB.Consume = class {
  constructor(opt = {}) {
    this.n = opt.n || 2000; this.R = opt.R || 300; this.branches = opt.branches || 18; this.cap = opt.cap || 360; this.style = opt.style || 'dendrite';
    this.accent = opt.accent || PB.TOK.omni; this.seed = opt.seed || 5; this.dur = opt.dur || 8; this.seizeAt = opt.seizeAt || .7; this.drainEnd = opt.drainEnd || 4.2;
    this.sw = new PB.Swarm(this.n, { radius: this.R, inner: 70, seed: this.seed });
    this.bi = new Uint8Array(this.n); this.s0 = new Float32Array(this.n); this.del = new Float32Array(this.n); this.off = new Float32Array(this.n);
    this.buildBranches(); this.assign();
  }
  buildBranches() {
    const R = rng(this.seed + 1), B = this.branches, st = this.style; this.paths = [];
    for (let b = 0; b < B; b++) {
      const a0 = b / B * TAU + (R() - .5) * .12, pts = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12, d = 34 + u * (this.R + 30);
        let a = a0;
        if (st === 'dendrite') a += Math.sin(u * 5 + b) * .05 + (R() - .5) * .04;
        else if (st === 'braid') a += Math.sin(u * 9 + (b % 2) * Math.PI) * .09;
        else if (st === 'terrace') a += Math.round(u * 4) / 4 * .35 * ((b % 2) ? 1 : -1);
        else if (st === 'scan') { const lx = (b / (B - 1) - .5) * this.R * 1.6; pts.push([lx * (1 - u * .0) * u + 0, -34 - u * (this.R + 30) * .9 + 0]); continue }
        pts.push([Math.cos(a) * d, Math.sin(a) * d]);
      }
      if (st === 'scan') { // parallel scan lines converging to the eye: rebuild as lines from far edge to boss
        pts.length = 0; const lx = (b / (B - 1) - .5) * this.R * 1.8; for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push([lx * u, -34 - u * this.R * 1.05]) } }
      const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      this.paths.push({ pts, L, len: L[L.length - 1], live: 0 });
    }
  }
  at(b, s) { const P = this.paths[b], d = s * P.len; let k = 1; while (k < P.L.length - 1 && P.L[k] < d) k++; const u = (d - P.L[k - 1]) / Math.max(1e-6, P.L[k] - P.L[k - 1]); return [lerp(P.pts[k - 1][0], P.pts[k][0], u), lerp(P.pts[k - 1][1], P.pts[k][1], u)] }
  assign() {
    const sw = this.sw, R = rng(this.seed + 2);
    for (let i = 0; i < this.n; i++) {
      let best = 0, bd = 1e18, bs = 1; for (let b = 0; b < this.branches; b++) { for (let k = 2; k <= 12; k += 2) { const p = this.paths[b].pts[k], d = (p[0] - sw.x[i]) ** 2 + (p[1] - sw.y[i]) ** 2; if (d < bd) { bd = d; best = b; bs = this.paths[b].L[k] / this.paths[b].len } } }
      this.bi[i] = best; this.s0[i] = bs; this.del[i] = bs * 1.1 + R() * .5; this.off[i] = (R() - .5) * 6;
    }
  }
  /** phase helpers: 0 roots extend, 1 seize + convey + drain, 2 empty field and power-up */
  phase(t) { return t < this.seizeAt ? 0 : t < this.drainEnd ? 1 : 2 }
  draw(ctx, cam, t, o = {}) {
    const sw = this.sw, ph = this.phase(t), grow = clamp(t / this.seizeAt, 0, 1), boss = PB.iso(cam, 0, 0, 0);
    for (const P of this.paths) P.live = 0;
    // filaments: one path, faint omni root with accent; laid flat on ground
    ctx.strokeStyle = PB.rgba(this.accent, ph === 2 ? .12 : .42); ctx.lineWidth = 1; ctx.beginPath();
    for (const P of this.paths) { const n = Math.max(1, Math.round(grow * (P.pts.length - 1))); for (let k = 0; k <= n; k++) { const s = PB.iso(cam, P.pts[k][0], P.pts[k][1]); k ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]) } }
    ctx.stroke();
    // enemies
    const stride = Math.max(1, Math.ceil(this.n / this.cap)), px = Math.max(4, Math.round(9 * cam.k)); let consumed = 0, drawn = 0;
    for (let i = 0; i < this.n; i++) {
      const u = ph === 0 ? 0 : clamp((t - this.seizeAt - this.del[i] * .55) / 1.6, 0, 1);
      if (u >= 1) { consumed++; continue }
      this.paths[this.bi[i]].live++;
      if (i % stride) continue;
      let x = sw.x[i], y = sw.y[i], z = 3;
      if (u > 0) { const e = PB.ease.in(u), s = this.s0[i] * (1 - e), q = this.at(this.bi[i], s), m = clamp(u * 4, 0, 1); x = lerp(x, q[0] + this.off[i], m); y = lerp(y, q[1], m); z = 3 + m * 10 * (1 - e * .6) }
      const sp = PB.iso(cam, x, y, z), img = PB.probe(PB.FAMILIES[sw.fam[i]], sw.rank[i], 14); ctx.globalAlpha = u > .85 ? (1 - u) / .15 : 1; ctx.drawImage(img, sp[0] - px, sp[1] - px * 1.2, px * 2, px * 2); drawn++;
    }
    ctx.globalAlpha = 1;
    // density strokes for culled enemies (width follows live count on the branch)
    if (ph === 1) { ctx.strokeStyle = PB.rgba(PB.TOK.bone, .16); for (const P of this.paths) { if (!P.live) continue; ctx.lineWidth = Math.min(6, .5 + P.live / 40); ctx.beginPath(); for (let k = 1; k <= 8; k++) { const s = PB.iso(cam, P.pts[k][0], P.pts[k][1], 8); k > 1 ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]) } ctx.stroke() } }
    // NVN beads ride the branch inward (parametric, no state)
    if (ph >= 1) { ctx.fillStyle = PB.TOK.nvn; ctx.beginPath(); const k = 5, v = .55; for (let b = 0; b < this.branches; b++) { if (!this.paths[b].live && ph === 1) continue; for (let j = 0; j < k; j++) { const f = 1 - ((t * v + j / k + b * .037) % 1), q = this.at(b, f), s = PB.iso(cam, q[0], q[1], 6); ctx.moveTo(s[0] + 2, s[1]); ctx.arc(s[0], s[1], ph === 2 ? 1.2 : 2, 0, TAU) } } ctx.fill() }
    // boss charge
    const charge = consumed / this.n; this.charge = charge;
    PB.stamp(ctx, PB.TOK.nvn, boss[0], boss[1] - 20 * cam.k, (30 + 50 * charge) * cam.k * 1.6, .25 + .5 * charge);
    this.drawn = drawn; this.consumed = consumed;
    if (o.hud !== false) {
      PB.meter(ctx, 12, o.h - 26, 140, charge, PB.TOK.nvn, `NVN CONSUMED ${Math.round(charge * 100)}%`);
      PB.label(ctx, `ENEMIES ${this.n - consumed} · SPRITES ${drawn}`, 12, 18, PB.TOK.dim, 10);
      if (ph === 2) PB.label(ctx, 'FIELD EMPTY · SPAWNING OFF UNTIL BOSS DIES', o.w / 2, o.h - 34, PB.TOK.lvl, 11, 'center');
      else if (ph === 0) PB.label(ctx, 'CONSUMPTION · ROOTS EXTEND', o.w / 2, o.h - 34, PB.TOK.lvl, 11, 'center');
    }
  }
};
/** ready-made Consumption stage: opts {style, accent, branches, n, cap, art} */
PB.consumeStage = (stageId, opt = {}) => PB.stage(stageId, (t, dt, ctx, o) => {
  if (!o.state.c) o.state.c = new PB.Consume(opt);
  const c = o.state.c, cam = PB.cam(o, opt.k || o.h / 760, 0, 12);
  c.draw(ctx, cam, t % c.dur, o);
  const art = PB.bossArt[opt.art] || PB.bossArt.default; art(ctx, cam, 0, 0, t, { version: opt.version || 'A', charge: c.charge || 0, consume: true });
}, Object.assign({ loop: opt.dur || 8, h: 380 }, opt));

/* ---------- card template (filled by app.js from part JSON) ---------- */
PB.esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
PB.table = obj => '<table class="pb-spec">' + Object.entries(obj || {}).map(([k, v]) => `<tr><th>${PB.esc(k.replace(/_/g, ' ').toUpperCase())}</th><td>${PB.esc(typeof v === 'object' ? JSON.stringify(v) : v)}</td></tr>`).join('') + '</table>';
PB.card = (p, extra = '') => `<article class="pb-card" id="${PB.esc(p.stage || p.id)}">
  <header><span class="pb-rank r${p.rank || 0}">${p.rank ? '#' + p.rank : PB.esc(p.badge || '')}</span><h4>${PB.esc(p.name)}</h4>${p.tag ? `<span class="pb-tag">${PB.esc(p.tag)}</span>` : ''}</header>
  <div class="pb-stage" data-stage="${PB.esc(p.stage)}"${p.difficulty ? ` data-difficulty="${PB.esc(p.difficulty)}"` : ''}${p.tiers ? ` data-tiers="${PB.esc(p.tiers.join('|'))}"` : ''}></div>
  <div class="pb-body">${p.rationale ? `<p class="pb-why">${PB.esc(p.rationale)}</p>` : ''}
  <details class="pb-det"><summary>SPECS, COST AND RANK REASON</summary>${p.why_rank ? `<p class="pb-rankwhy"><b>RANK REASON</b> ${PB.esc(p.why_rank)}</p>` : ''}
  ${PB.table(p.specs)}${p.cost ? `<h5>COST</h5>${PB.table(p.cost)}` : ''}${p.risks ? `<p class="pb-risk"><b>RISKS</b> ${PB.esc(p.risks)}</p>` : ''}${extra}</details></div></article>`;
})();
