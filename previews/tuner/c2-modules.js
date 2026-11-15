/* ================= module registry (Nov 8): plug-in items with their own scene =================
   A module file registers one tunable item: registerModule({key, group, name, role, params, draw, loop, swatch}).
   draw(t, dt, ctx, o) has the proposal-book stage signature: o = {w, h, dpr, state, p (current slider values), tier, tierIndex}.
   A module item behaves like any other item: sliders, presets, approval and version history in the db.
   Weapon effects use it first (w-*.js); enemies and terrain can move onto it later the same way.
   PB below is the proposal-book kit (iso camera, baked probes, swarm, pooled rounds, glow stamps), copied from
   previews/proposal-book/harness.js so ported stages run with minimal changes. */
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
const MODULES=[];
function registerModule(m){MODULES.push(m);return m}
/* pick module -> current-game fx item, for the PICK / CURRENT GAME version switch (the Administrator, Nov 8) */
const VERSION_PAIRS={'wfx-bmr':'fx-bmr','wfx-slc':'fx-slc','wfx-swp':'fx-swp','wfx-nam':'fx-nam','wfx-drn':'fx-drn','wfx-clr':'fx-clr','wfx-ovr':'fx-ovr'};
const PICK_OF=Object.fromEntries(Object.entries(VERSION_PAIRS).map(([a,b])=>[b,a]));
/* called by d-items once R/C/SEL/H exist: adds the shared Preview controls */
function finishModule(m){const it=Object.assign({kind:'module',swatch:null},m,{group:'Weapon effects'});it.params=(typeof m.params==='function'?m.params():(m.params||[])).concat(m.tiers===false?[]:[H('Preview'),SEL('tier','Repeat tier',[['-1','Cycle all'],['0','Rank 1'],['1','Rank 10'],['2','Legendary'],['3','Mythic']],'-1')]);return it}
const MODSTATE=new Map();
function sceneModule(g,W,H,t,it,p,dt){let s=MODSTATE.get(it.key);const tier=+p.tier;
  if(!s||s.tier!==tier||s.ver!==state.ver){s={t:0,state:{},tier,ver:state.ver};MODSTATE.set(it.key,s)}
  s.t+=dt;if(it.loop&&s.t>it.loop){s.t-=it.loop;s.state={}}
  const o={w:W,h:H,dpr:1,state:s.state,p,tier:tier>=0?PB.TIERS[tier]:null,tierIndex:tier,slow:1,clock:0,id:it.key};
  g.save();PB.ground(g,o);it.draw(s.t,dt,g,o);g.restore()}
const PB=(function(){
const PB={};
'use strict';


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


/** tier helper for stages that cycle tiers: returns the locked tier index when a REPEAT box is ticked, else the natural one */
PB.TIERS = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'];
PB.tierOf = (o, natural) => o.tierIndex >= 0 ? o.tierIndex : natural;

/* ---------- text helpers (all caps in canvas labels) ---------- */
PB.label = (ctx, txt, x, y, color = PB.TOK.text, size = 11, align = 'left') => { ctx.font = `600 ${size}px NMB,"Barlow Semi Condensed","Arial Narrow",sans-serif`; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(String(txt).toUpperCase(), x, y); ctx.textAlign = 'left' };
PB.meter = (ctx, x, y, w, v, color, label) => { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x, y, w, 4); ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(v, 0, 1), 4); if (label) PB.label(ctx, label, x, y - 4, color, 10) };

/* scenes keep the proposal book's look (the Administrator, Nov 8): its dark ground, iso grid and palette, not the tuner terrain */
return PB})();
