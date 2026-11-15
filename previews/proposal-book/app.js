/* NMB Proposal Book: renders sections from PB.DATA (part JSON) and mounts stages. Lead-owned. */
(function () {
'use strict';
const E = PB.esc, $ = s => document.querySelector(s);
const parts = PB.DATA, by = sec => parts.filter(p => p.section === sec);
const lead = parts.find(p => p.id === 'lead') || { open: [], matrix: [] };

/* collect moves and kits first so stages can be auto-registered */
for (const p of parts) { if (p.moves) PB.addMoves(p.moves); for (const k of p.kits || []) PB.addBoss(k) }
for (const id in PB.moves) if (!PB.hasStage('mv-' + id)) PB.moveStage('mv-' + id, id, { version: PB.moves[id].version || 'A' });
for (const key in PB.bosses) if (!PB.hasStage('kit-' + key)) PB.kitStage('kit-' + key, key);

const winLen = m => { const w = m.sim && m.sim.window; return w ? +(w[1] - w[0]).toFixed(2) : null };
function moveCard(m) {
  const sp = Object.assign({}, m.spec || {}); sp.window_measured = winLen(m) + ' S (SIM)'; sp.matrix_pattern = (m.matrix || {}).pattern; sp.matrix_trigger = (m.matrix || {}).trigger;
  return PB.card({ stage: 'mv-' + m.id, name: m.name, badge: (m.slot || '').toUpperCase(), tag: m.id, specs: sp, rationale: m.rationale, risks: m.risks });
}
function kitPanel(kit, tiers = PB.DIFF) {
  const key = kit.title + '-' + kit.version;
  return `<div class="pb-kit" data-kit="${E(key)}"><div class="pb-kit-head"><b>MOVE KIT ${E(kit.title)} ${E(kit.version)}</b>
    <label>DIFFICULTY <select class="pb-kit-diff">${tiers.map(d => `<option>${d}</option>`).join('')}</select></label></div>
    <ul class="pb-slots"></ul>${PB.card({ stage: 'kit-' + key, name: 'KIT RUN: ACTIVE SLOTS IN ORDER', badge: 'KIT' })}</div>`;
}
function renderSlots(el) {
  const kit = PB.bosses[el.dataset.kit], tier = el.querySelector('.pb-kit-diff').value;
  el.querySelector('.pb-slots').innerHTML = PB.kitSlots(kit, tier).map(s => `<li class="${s.active ? 'on' : 'off'}"><span>${E(s.slot.toUpperCase())}</span> ${E((PB.moves[s.id] || {}).name || s.id)} <i>${E(s.id)}${s.slot === 'addon' ? ' · ' + E(s.tier) : ''}</i></li>`).join('') +
    (Object.values(kit.difficultyAddons || {}).every(a => !a.length) ? '<li class="note">DIFFICULTY ADDONS: EMPTY (ADD MOVE IDS IN DATA; NO CODE CHANGE)</li>' : '');
  const stage = el.querySelector('[data-stage]'); if (stage) PB.setDifficulty(stage, tier);
}

/* ---------- sections ---------- */
const out = [];
out.push(`<section id="weapons"><h2>WEAPONS</h2><p class="lede">${E(lead.weaponsLede || '')}</p>`);
const groups = by('weapons').flatMap(p => p.groups || []);
const order = lead.weaponOrder || [];
groups.sort((a, b) => (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99));
for (const g of groups) {
  out.push(`<div class="pb-group" id="w-${E(g.key)}"><h3>${E(g.title || g.key)}</h3>${g.doc ? `<p class="pb-doc"><b>MECHANICS (FIXED)</b> ${E(g.doc)}</p>` : ''}`);
  const sorted = (g.proposals || []).slice().sort((a, b) => a.rank - b.rank), isOld = p => /^(ORIGINAL|KEEP)$/.test(p.tag || '');
  const card = p => PB.card(Object.assign({}, p, { tag: p.tag || '', tiers: p.tiers || PB.TIERS }));
  for (const p of sorted.filter(p => !isOld(p))) out.push(card(p));
  const old = sorted.filter(isOld);
  if (old.length) out.push(`<details class="pb-more"><summary>SHOW EARLIER VERSIONS (${old.length})</summary>${old.map(card).join('')}</details>`);
  out.push('</div>');
}
out.push('</section>');

out.push('<section id="final"><h2>FINAL WEAPON</h2>');
for (const p of by('final')) { if (p.intro) out.push(`<p class="lede">${E(p.intro)}</p>`); for (let q of (p.proposals || []).slice().sort((a, b) => a.rank - b.rank)) { q = Object.assign({ tiers: PB.TIERS }, q); const extra = `<h5>KILL MECHANIC</h5><p>${E(q.kill_mechanic)}</p><h5>ROLE AND GAP</h5><p>${E(q.role)} <b>GAP:</b> ${E(q.gap_filled)}</p><h5>SKILL PATHS</h5>${PB.table(q.paths)}`; out.push(PB.card(q, extra)) } }
out.push('</section>');

out.push('<section id="terrain"><h2>TERRAIN</h2>');
for (const p of by('terrain')) for (const b of p.biomes || []) {
  const st = `<h5>DECONSTRUCTION STAGES</h5><table class="pb-spec">${(b.stages || []).map(s => `<tr><th>${E(s.t)}</th><td><b>${E(s.name)}</b> ${E(s.desc)}</td></tr>`).join('')}</table>`;
  out.push(PB.card(Object.assign({ badge: b.key }, b), st));
}
out.push('</section>');

function bossSection(sec, title) {
  out.push(`<section id="${sec}"><h2>${title}</h2>`);
  for (const p of by(sec)) {
    if (p.intro) out.push(`<p class="lede">${E(p.intro)}</p>`);
    for (const T of p.titles || p.versions || []) {
      out.push(`<div class="pb-boss" id="b-${E(T.key)}"><h3>${E(T.name || T.key)}</h3>${PB.table(Object.assign({ silhouette: T.silhouette, weak_point: T.weak_point }, T.specs || {}))}`);
      if (T.consume) out.push(PB.card(Object.assign({ name: 'CONSUMPTION: SPAWN SEQUENCE', badge: 'SPAWN' }, T.consume)));
      if (T.core && T.core.length) { out.push('<h4 class="pb-sub">CORE MOVES (SHARED BY A AND B)</h4>'); for (const id of T.core) if (PB.moves[id]) out.push(moveCard(PB.moves[id])) }
      if (T.versions) {
        const vs = Object.keys(T.versions);
        out.push(`<div class="pb-tabs">${vs.map((v, i) => `<button type="button" class="pb-tab${i ? '' : ' on'}" data-tab="${E(T.key)}-${E(v)}">VERSION ${E(v)}</button>`).join('')}</div>`);
        vs.forEach((v, i) => {
          const V = T.versions[v], kit = PB.bosses[T.key + '-' + v];
          out.push(`<div class="pb-pane${i ? '' : ' on'}" data-pane="${E(T.key)}-${E(v)}">${V.accents ? `<p class="pb-doc"><b>MARKS AND ACCENTS</b> ${E(V.accents)}</p>` : ''}`);
          for (const id of [...(V.unique || []), ...(V.ultimate || [])]) if (PB.moves[id]) out.push(moveCard(PB.moves[id]));
          if (kit) out.push(kitPanel(kit)); out.push('</div>');
        });
      } else {
        const kit = PB.bosses[T.kit ? T.kit.title + '-' + T.kit.version : ''] || Object.values(PB.bosses).find(k => k.title === 'INDIVISIBLE' && k.version === T.key);
        if (kit) { out.push('<h4 class="pb-sub">MOVES</h4>'); for (const id of PB.kitMoves(kit, 'NORMAL')) if (PB.moves[id]) out.push(moveCard(PB.moves[id])); out.push(kitPanel(kit)) }
      }
      out.push('</div>');
    }
  }
  out.push('</section>');
}
bossSection('bosses', 'BOSSES'); bossSection('indivisible', 'THE INDIVISIBLE');

/* ---------- saved effects and archive ---------- */
const arch = parts.flatMap(p => (p.archive || []).map(a => Object.assign({ from: p.id }, a)));
out.push('<section id="archive"><h2>SAVED EFFECTS AND ARCHIVE</h2><p class="lede">SAVED: EFFECTS THE ADMINISTRATOR WANTS KEPT FOR ANOTHER USE. ARCHIVED: EARLIER VERSIONS KEPT FOR COMPARISON.</p>');
for (const kind of ['saved', 'archived']) {
  const list = arch.filter(a => (a.kind || 'archived') === kind); if (!list.length) continue;
  const cards = list.map(a => PB.card(Object.assign({ badge: kind === 'saved' ? 'SAVED' : 'ARCHIVE', tag: a.for || a.from }, a), a.note ? `<p class="pb-doc"><b>NOTE</b> ${E(a.note)}</p>` : '')).join('');
  out.push(kind === 'saved' ? `<h3>SAVED FOR LATER</h3>${cards}` : `<details class="pb-more"><summary>ARCHIVED VERSIONS (${list.length})</summary>${cards}</details>`);
}
out.push('</section>');

/* ---------- matrices ---------- */
const rows = [...(lead.matrix || [])];
for (const g of groups) for (const p of g.proposals || []) if (p.matrix) rows.push(Object.assign({ row: `${g.key} #${p.rank}`, owner: g.key }, p.matrix));
for (const p of by('final')) for (const q of p.proposals || []) if (q.matrix) rows.push(Object.assign({ row: `FINAL #${q.rank}`, owner: 'FINAL-' + q.rank }, q.matrix));
for (const sec of ['bosses', 'indivisible']) for (const p of by(sec)) for (const T of p.titles || p.versions || []) if (T.consume && T.consume.matrix) rows.push(Object.assign({ row: `CONSUME ${T.key}`, owner: 'CONSUMPTION' }, T.consume.matrix));
const pair = r => (String(r.shape || '').toLowerCase().trim() + ' + ' + String(r.verb || '').toLowerCase().trim());
const seen = {}; rows.forEach(r => { (seen[pair(r)] = seen[pair(r)] || []).push(r.owner) });
const clash = r => (seen[pair(r)] || []).some(o => o !== r.owner);
out.push(`<section id="matrices"><h2>MATRICES</h2><h3>OVERLAP MATRIX (PRIMARY SHAPE + MOTION VERB MUST BE UNIQUE PER ROW OWNER)</h3>
<table class="pb-matrix"><tr><th>ROW</th><th>SHAPE</th><th>COLOUR ROLE</th><th>MOTION VERB</th><th>AUDIO CUE</th><th>CHECK</th></tr>
${rows.map(r => `<tr class="${clash(r) ? 'bad' : ''}"><td>${E(r.row)}</td><td>${E(r.shape)}</td><td>${E(r.color)}</td><td>${E(r.verb)}</td><td>${E(r.audio)}</td><td>${clash(r) ? 'CLASH' : 'OK'}</td></tr>`).join('')}</table>`);
const mv = Object.values(PB.moves), mkey = m => ((m.matrix || {}).pattern || '?') + ' | ' + ((m.matrix || {}).trigger || '?'), mseen = {};
mv.forEach(m => (mseen[mkey(m)] = mseen[mkey(m)] || []).push(m.id));
out.push(`<h3>MOVE MATRIX (CORE PATTERN + WINDOW TRIGGER MUST BE UNIQUE)</h3><table class="pb-matrix"><tr><th>ID</th><th>BOSS</th><th>SLOT</th><th>PATTERN</th><th>WINDOW TRIGGER</th><th>WINDOW S</th><th>TELEGRAPH</th><th>CHECK</th></tr>
${mv.map(m => { const w = winLen(m), bad = mseen[mkey(m)].length > 1 || w == null || (m.slot !== 'ultimate' && (w < .3 || w > .8)); return `<tr class="${bad ? 'bad' : ''}"><td>${E(m.id)}</td><td>${E(m.title)}${m.version ? ' ' + E(m.version) : ''}</td><td>${E((m.slot || '').toUpperCase())}</td><td>${E((m.matrix || {}).pattern)}</td><td>${E((m.matrix || {}).trigger)}</td><td>${w}</td><td>${E((m.spec || {}).telegraph || '')}</td><td>${bad ? 'CHECK' : 'OK'}</td></tr>` }).join('')}</table>
<p class="pb-doc">COUNTS: ${mv.filter(m => m.title !== 'INDIVISIBLE').length} BOSS MOVES (CORE ${mv.filter(m => m.title !== 'INDIVISIBLE' && m.slot === 'core').length} · UNIQUE ${mv.filter(m => m.title !== 'INDIVISIBLE' && m.slot === 'unique').length} · ULTIMATE ${mv.filter(m => m.title !== 'INDIVISIBLE' && m.slot === 'ultimate').length}) · ${mv.filter(m => m.title === 'INDIVISIBLE').length} INDIVISIBLE MOVES</p></section>`);

/* ---------- open items ---------- */
const open = [...(lead.open || []).map(o => Object.assign({ from: 'LEAD' }, o))];
for (const p of parts) if (p.id !== 'lead') for (const o of p.open || []) open.push(Object.assign({ from: p.id.toUpperCase() }, o));
out.push(`<section id="open"><h2>OPEN ITEMS</h2><p class="lede">THE ADMINISTRATOR DECIDES THESE. AGENTS PROPOSE OPTIONS ONLY.</p><table class="pb-matrix"><tr><th>ID</th><th>FROM</th><th>QUESTION</th><th>OPTIONS</th></tr>
${open.map((o, i) => `<tr><td>${E(o.id || 'PB-' + String(i + 1).padStart(2, '0'))}</td><td>${E(o.from)}</td><td>${E(o.q)}</td><td>${(o.options || []).map(x => '· ' + E(x)).join('<br>')}</td></tr>`).join('')}</table></section>`);

$('#book').innerHTML = out.join('\n');
document.querySelectorAll('.pb-tab').forEach(b => b.onclick = () => { const k = b.dataset.tab, base = k.replace(/-[^-]+$/, ''); document.querySelectorAll(`.pb-tab[data-tab^="${base}-"]`).forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll(`.pb-pane[data-pane^="${base}-"]`).forEach(x => x.classList.toggle('on', x.dataset.pane === k)) });
document.querySelectorAll('.pb-kit').forEach(el => { el.querySelector('.pb-kit-diff').onchange = () => renderSlots(el); renderSlots(el) });
PB.mount(document);
})();
