// Local A/B comparison and DSP audit page for Westerlund music (Job 14).
import { CATALOG, GROUPS } from './music-catalog.js';
import { computeEfficiency, victoryCue, victoryLines, scheduleVictoryLines } from './victory-stats.js';

const STORAGE_KEY = 'nmb-music-compare-v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const audioBase = params.get('audio') || '';

let activeGroup = 'job14';
let metrics = {};
let verdicts = loadVerdicts();
let localFiles = new Map(); // filename.mp3 -> blob URL (when loaded via directory picker)
let current = null; // { audio, key, deckEl, btnEl, barEl, timeEl, raf }
let volume = 0.7;
let stopVictoryTimers = null;
let victoryAudio = null;

function loadVerdicts() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
  catch { return {}; }
}

function saveVerdicts() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(verdicts)); } catch { /* ignore */ }
  updateCounts();
}

function setVerdict(id, patch) {
  verdicts[id] = { verdict: '', note: '', ...verdicts[id], ...patch, at: new Date().toISOString() };
  saveVerdicts();
  const card = document.querySelector(`[data-card="${id}"]`);
  if (card) {
    card.classList.remove('verdict-yes', 'verdict-maybe', 'verdict-no');
    if (verdicts[id].verdict) card.classList.add(`verdict-${verdicts[id].verdict}`);
    card.querySelectorAll('.vbtn').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.v === verdicts[id].verdict));
    });
  }
}

function updateCounts() {
  const vals = Object.values(verdicts);
  const yes = vals.filter((v) => v.verdict === 'yes').length;
  const maybe = vals.filter((v) => v.verdict === 'maybe').length;
  const no = vals.filter((v) => v.verdict === 'no').length;
  $('verdictCounts').textContent = `${yes} Yes · ${maybe} Maybe · ${no} No`;
}

function resolveUrl(stem, side) {
  if (!stem) return null;
  const file = stem.endsWith('.mp3') ? stem : `${stem}.mp3`;
  if (localFiles.has(`${side}/${file}`)) return localFiles.get(`${side}/${file}`);
  if (localFiles.has(file)) return localFiles.get(file);
  if (audioBase) {
    const clean = audioBase.replace(/\/+$/, '');
    return `${clean}/${side}/${file}`;
  }
  return null;
}

function fmtTime(s) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

function stopAudio() {
  stopVictoryTimers?.();
  stopVictoryTimers = null;
  if (current) {
    cancelAnimationFrame(current.raf);
    current.audio.pause();
    current.audio.src = '';
    current.deckEl?.classList.remove('active');
    if (current.btnEl) {
      current.btnEl.classList.remove('playing');
      current.btnEl.textContent = current.btnEl.dataset.label || 'Play';
    }
    if (current.barEl) current.barEl.style.width = '0%';
    current = null;
  }
  if (victoryAudio) {
    victoryAudio.pause();
    victoryAudio.src = '';
    victoryAudio = null;
  }
}

function playTrack(url, key, deckEl, btnEl, barEl, timeEl) {
  if (!url) return;
  if (current && current.key === key) {
    stopAudio();
    return;
  }
  stopAudio();
  const audio = new Audio(url);
  audio.volume = volume;
  deckEl.classList.add('active');
  btnEl.classList.add('playing');
  btnEl.textContent = 'Stop';
  const state = { audio, key, deckEl, btnEl, barEl, timeEl, raf: 0 };
  current = state;

  const tick = () => {
    if (current !== state) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      barEl.style.width = `${Math.min(100, (audio.currentTime / audio.duration) * 100).toFixed(1)}%`;
      timeEl.textContent = `${fmtTime(audio.currentTime)} / ${fmtTime(audio.duration)}`;
    }
    state.raf = requestAnimationFrame(tick);
  };
  audio.addEventListener('ended', () => { if (current === state) stopAudio(); });
  audio.addEventListener('error', () => {
    if (current === state) {
      timeEl.textContent = 'Audio file not loaded';
      stopAudio();
    }
  });
  audio.play().then(() => { state.raf = requestAnimationFrame(tick); }).catch(() => {
    if (current === state) stopAudio();
  });
}

function metricDetails(m, likeness, item) {
  if (!m) return '<span class="muted">Not measured yet</span>';
  const hfOk = m.peak_hf_db <= -14.0;
  const beepOk = (m.beep_db ?? 0) <= 45.0;
  const ok = m.clicks === 0 && m.tp_db <= -1.0 && hfOk && beepOk;
  const sumCls = ok ? 'metric-ok' : 'metric-bad';
  const sumText = ok
    ? `DSP: PASS · ${m.lufs.toFixed(1)} LUFS · 0 clicks`
    : `DSP: CHECK · ${m.clicks} click${m.clicks === 1 ? '' : 's'} · TP ${m.tp_db.toFixed(1)} dB`;
  const likeHtml = typeof likeness === 'number' && item?.status !== 'new'
    ? `<span class="metric-ok">${item?.id === 'theme-spacers-recorded' ? 'Likeness to former NMB theme' : 'Likeness'} <b>${likeness.toFixed(1)}%</b></span>`
    : '';
  const clickCls = m.clicks === 0 ? 'metric-ok' : 'metric-bad';
  const tpCls = m.tp_db <= -1.0 ? 'metric-ok' : 'metric-bad';
  const hfCls = hfOk ? 'metric-ok' : 'metric-bad';
  const beepCls = beepOk ? 'metric-ok' : 'metric-bad';
  return `<details class="dsp-details">
    <summary><span class="${sumCls}">${sumText}</span>${likeHtml ? ` · ${likeHtml}` : ''} <span class="muted">(Details)</span></summary>
    <div class="metrics-row">
      <span>LUFS <b>${m.lufs.toFixed(1)}</b></span>
      <span>RMS <b>${(m.rms_db ?? 0).toFixed(1)}</b> dB</span>
      <span class="${tpCls}">TP <b>${m.tp_db.toFixed(1)}</b> dB</span>
      <span class="${clickCls}">Clicks <b>${m.clicks}</b></span>
      <span>DC <b>${m.dc.toFixed(4)}</b></span>
      <span>Seam <b>${(m.seam ?? 0).toFixed(3)}</b></span>
      <span class="${hfCls}">HFpk <b>${m.peak_hf_db.toFixed(1)}</b> dB</span>
      <span>Harsh <b>${m.harsh_db >= 0 ? '+' : ''}${m.harsh_db.toFixed(1)}</b> dB</span>
      <span class="${beepCls}">Beep <b>${(m.beep_db ?? 0).toFixed(1)}</b></span>
      ${likeHtml}
    </div>
  </details>`;
}

function makeDeck(item, side, stem, m, likeness) {
  const isNew = side === 'after';
  const deck = document.createElement('div');
  deck.className = 'deck';
  const url = resolveUrl(stem, side);
  if (!stem) deck.classList.add('missing');

  const top = document.createElement('div');
  top.className = 'deck-top';
  const lbl = document.createElement('span');
  lbl.className = `deck-label${isNew ? ' new' : ''}`;
  lbl.textContent = isNew ? 'New / After' : (stem ? 'Old / Before' : 'No Prior Version');

  const time = document.createElement('span');
  time.className = 'deck-time';
  time.textContent = m ? `0:00 / ${fmtTime(m.seconds)}` : (stem ? 'Ready when folder loaded' : '—');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = isNew ? 'Play New' : 'Play Old';
  btn.dataset.label = btn.textContent;
  btn.disabled = !url;
  if (!url && stem) btn.title = 'Load rendered MP3 folder or open with ?audio=URL to play';

  top.append(lbl, time, btn);

  const prog = document.createElement('div');
  prog.className = 'progress';
  const fill = document.createElement('i');
  prog.append(fill);

  const key = `${item.id}:${side}`;
  btn.addEventListener('click', () => playTrack(resolveUrl(stem, side), key, deck, btn, fill, time));
  prog.addEventListener('click', (e) => {
    if (current?.key !== key || !Number.isFinite(current.audio.duration)) return;
    const rect = prog.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    current.audio.currentTime = frac * current.audio.duration;
  });

  const mRow = document.createElement('div');
  mRow.innerHTML = stem ? metricDetails(m, isNew ? likeness : undefined, item) : '<span class="muted">Brand new piece</span>';

  deck.append(top, prog, mRow);
  return deck;
}

function visibleItems() {
  const showVictory = activeGroup === 'job14' || activeGroup === 'victory' || activeGroup === 'all';
  $('victoryDemo')?.classList.toggle('hidden', !showVictory);
  if (activeGroup === 'all') return CATALOG;
  if (activeGroup === 'job14') return CATALOG.filter((i) => i.job14);
  if (activeGroup === 'audit9') return CATALOG.filter((i) => i.audit9);
  return CATALOG.filter((i) => i.group === activeGroup);
}

function renderCards() {
  const host = $('cards');
  host.innerHTML = '';
  for (const item of visibleItems()) {
    const saved = verdicts[item.id] || { verdict: '', note: '' };
    const rec = metrics[item.id] || {};
    const card = document.createElement('article');
    card.className = `card${saved.verdict ? ` verdict-${saved.verdict}` : ''}`;
    card.dataset.card = item.id;

    const head = document.createElement('div');
    head.className = 'card-head';
    const titleBox = document.createElement('div');
    titleBox.className = 'card-title';
    const h3 = document.createElement('h3');
    h3.textContent = item.title;
    const badge = document.createElement('span');
    badge.className = `badge ${item.status}`;
    badge.textContent = item.status === 'audit-9' ? '9-Audit' : item.status;
    titleBox.append(h3, badge);

    const tags = document.createElement('div');
    tags.className = 'tags';
    for (const t of item.tags) {
      const span = document.createElement('span');
      span.className = 'tag';
      span.textContent = t;
      tags.append(span);
    }
    head.append(titleBox, tags);

    const when = document.createElement('p');
    when.className = 'when-line';
    when.innerHTML = `<strong>Plays when:</strong> ${item.when}`;

    const noteLine = document.createElement('p');
    noteLine.className = 'note-line';
    noteLine.textContent = item.note;

    const ab = document.createElement('div');
    ab.className = 'ab-grid';
    ab.append(
      makeDeck(item, 'before', item.oldId, rec.before, undefined),
      makeDeck(item, 'after', item.id, rec.after, rec.likeness)
    );

    const vRow = document.createElement('div');
    vRow.className = 'verdict-row';
    const vGroup = document.createElement('div');
    vGroup.className = 'verdicts';
    vGroup.setAttribute('role', 'group');
    vGroup.setAttribute('aria-label', `Verdict for ${item.title}`);
    for (const [val, text] of [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vbtn';
      b.dataset.v = val;
      b.textContent = text;
      b.setAttribute('aria-pressed', String(saved.verdict === val));
      b.addEventListener('click', () => {
        const next = verdicts[item.id]?.verdict === val ? '' : val;
        setVerdict(item.id, { verdict: next });
      });
      vGroup.append(b);
    }
    const ta = document.createElement('textarea');
    ta.className = 'note-input';
    ta.rows = 1;
    ta.placeholder = 'Note (what works, what needs fixing)…';
    ta.value = saved.note || '';
    ta.addEventListener('input', () => setVerdict(item.id, { note: ta.value }));
    vRow.append(vGroup, ta);

    card.append(head, when, noteLine, ab, vRow);
    host.append(card);
  }
}

function renderTabs() {
  const nav = $('tabs');
  nav.innerHTML = '';
  for (const g of GROUPS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab';
    b.role = 'tab';
    b.textContent = g.label;
    b.setAttribute('aria-selected', String(g.id === activeGroup));
    b.addEventListener('click', () => {
      stopAudio();
      activeGroup = g.id;
      renderTabs();
      renderCards();
    });
    nav.append(b);
  }
}

// ---- Victory Stats Interactive Demo ----
function currentVictoryStats() {
  const hullRatio = Number($('vHull').value) / 100;
  const hitRatio = Number($('vHits').value) / 100;
  const dodgeRatio = Number($('vDodges').value) / 100;
  $('vHullOut').textContent = `${Math.round(hullRatio * 100)}%`;
  $('vHitsOut').textContent = `${Math.round(hitRatio * 100)}%`;
  $('vDodgesOut').textContent = `${Math.round(dodgeRatio * 100)}%`;
  return computeEfficiency({ hullRatio, hitRatio, dodgeRatio });
}

function renderVictoryPreview(revealAll = true) {
  stopVictoryTimers?.();
  stopVictoryTimers = null;
  const faction = $('vFaction').value;
  const stats = currentVictoryStats();
  const cue = victoryCue(faction, stats.efficiency);
  const lines = victoryLines(stats, faction);
  $('vCueFile').textContent = `${cue.file}.mp3 (${cue.duration.toFixed(1)}s)`;
  $('vNotesAt').textContent = `Notes: ${cue.notes.map((n) => `${n.toFixed(2)}s`).join(' · ')}`;
  const ul = $('vReadout');
  ul.innerHTML = '';
  lines.forEach((l, i) => {
    const li = document.createElement('li');
    li.dataset.vi = String(i);
    if (l.emphasis) li.classList.add('emph');
    if (l.grade) li.classList.add(`g-${l.grade}`);
    if (revealAll) li.classList.add('on');
    li.innerHTML = `<span class="at">${l.at.toFixed(2)}s</span><span>${l.label}</span><b>${l.value}</b>`;
    ul.append(li);
  });
  return { cue, lines };
}

function playVictoryDemo() {
  stopAudio();
  const { cue, lines } = renderVictoryPreview(false);
  const url = resolveUrl(cue.file, 'after');
  const startTimers = () => {
    stopVictoryTimers = scheduleVictoryLines(lines, (_, idx) => {
      $('vReadout').querySelector(`[data-vi="${idx}"]`)?.classList.add('on');
    });
  };
  if (url) {
    const audio = new Audio(url);
    audio.volume = volume;
    victoryAudio = audio;
    audio.play().then(() => {
      if (victoryAudio === audio) startTimers();
    }).catch(() => {
      if (victoryAudio === audio) startTimers();
    });
  } else {
    startTimers();
  }
}

// ---- Export ----
function openExport() {
  const rows = CATALOG.map((item) => {
    const v = verdicts[item.id] || {};
    return { id: item.id, title: item.title, verdict: v.verdict || '', note: v.note || '' };
  }).filter((r) => r.verdict || r.note);
  const empty = rows.length === 0;
  const dlg = $('exportDialog');
  dlg.classList.toggle('empty', empty);
  const ta = $('exportText');
  ta.rows = empty ? 3 : Math.min(16, Math.max(6, rows.length + 2));
  ta.value = empty
    ? 'No verdicts recorded yet. Mark a piece Yes, Maybe, or No first.'
    : rows.map((r) => `- [${(r.verdict || 'note').toUpperCase()}] ${r.title} (${r.id})${r.note ? `: ${r.note}` : ''}`).join('\n');
  $('copyExport').disabled = empty;
  $('downloadExport').disabled = empty;
  dlg.showModal();
}

async function init() {
  let metricsLoaded = false;
  try {
    const r = await fetch('./music-metrics.json');
    if (r.ok) { metrics = await r.json(); metricsLoaded = Object.keys(metrics).length > 0; }
  } catch { /* metrics optional */ }

  if (audioBase) {
    $('audioStatus').textContent = metricsLoaded ? `Audio source: ${audioBase}` : `Audio source: ${audioBase} · DSP metrics missing`;
    $('audioStatus').className = metricsLoaded ? 'status-pill ok' : 'status-pill warn';
  } else {
    $('audioStatus').textContent = metricsLoaded
      ? 'DSP metrics loaded · Load Audio Folder or pass ?audio=URL to play MP3s'
      : 'DSP metrics missing · Load Audio Folder or pass ?audio=URL to play MP3s';
    $('audioStatus').className = 'status-pill warn';
  }

  $('stopBtn').addEventListener('click', stopAudio);
  $('volSlider').addEventListener('input', (e) => {
    volume = Number(e.target.value) / 100;
    if (current) current.audio.volume = volume;
    if (victoryAudio) victoryAudio.volume = volume;
  });
  $('dirPicker').addEventListener('change', (e) => {
    stopAudio();
    for (const url of localFiles.values()) URL.revokeObjectURL(url);
    localFiles.clear();
    for (const f of e.target.files || []) {
      const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
      const url = URL.createObjectURL(f);
      localFiles.set(f.name, url);
      if (rel.includes('/before/')) localFiles.set(`before/${f.name}`, url);
      if (rel.includes('/after/')) localFiles.set(`after/${f.name}`, url);
    }
    $('audioStatus').textContent = `Loaded ${e.target.files?.length || 0} local audio files`;
    $('audioStatus').className = 'status-pill ok';
    renderCards();
  });

  $('exportBtn').addEventListener('click', openExport);
  $('closeDialog').addEventListener('click', () => $('exportDialog').close());
  $('copyExport').addEventListener('click', () => { navigator.clipboard?.writeText($('exportText').value).catch(() => {}); });
  $('downloadExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(verdicts, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'westerlund-music-verdicts.json';
    a.click();
  });

  for (const id of ['vFaction', 'vHull', 'vHits', 'vDodges']) {
    $(id).addEventListener('input', () => renderVictoryPreview(true));
  }
  $('playVictoryBtn').addEventListener('click', playVictoryDemo);

  renderTabs();
  renderVictoryPreview(true);
  renderCards();
  updateCounts();
}

init();
