// M2.5 M4 (Wave A5.3d) R86 Emergent Living Field Codex (0 GPU draws).
// Pure module: entry text (ALL CAPS, ASD-STE100), inline pure-SVG schematics, first-encounter detection and
// the unlock tracker. E86: an unlock during an open modal only sets a badge; it never opens or focuses anything.
import { ASM_SLOTS_PER_FAC, ASM_FREE } from '../sim/m25_coop_avatar.js';

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" class="m25-codex-svg" width="96" height="64" viewBox="0 0 96 64" aria-hidden="true">${body}</svg>`;

export const CODEX_ENTRIES = Object.freeze([
  Object.freeze({
    id: 'quorum',
    title: 'MK-II QUORUM CALL',
    rule: 'A MK-II PROBE NEEDS HELPER PROBES. THE HELPERS COME TO ONE CELL. THE NEW PROBE STARTS WHEN ALL HELPERS ARE THERE. IF THE TIME STOPS FIRST, THE MASS GOES BACK.',
    svg: svg('<circle cx="48" cy="32" r="9" fill="none" stroke="#7fe3ff" stroke-width="2"/><circle cx="18" cy="14" r="3" fill="#7fe3ff"/><circle cx="78" cy="14" r="3" fill="#7fe3ff"/><circle cx="18" cy="50" r="3" fill="#7fe3ff"/><circle cx="78" cy="50" r="3" fill="#7fe3ff"/><path d="M21 16L40 27M75 16L56 27M21 48L40 37M75 48L56 37" stroke="#7fe3ff" stroke-dasharray="3 3"/>')
  }),
  Object.freeze({
    id: 'quarry',
    title: 'QUARRY POCKET',
    rule: 'PROBES DIG THE CRUST AT ONE CELL. THE CELL GETS DEEPER IN 15 STEPS. THE FLOOR STAYS ABOVE SEA LEVEL. DEEP PROBES BECOME DEEP-EXCAVATORS.',
    svg: svg('<path d="M4 20H30L40 46H56L66 20H92" fill="none" stroke="#ffc46b" stroke-width="2"/><path d="M4 54H92" stroke="#3a6ea5" stroke-dasharray="4 3"/><circle cx="48" cy="40" r="3" fill="#ffc46b"/>')
  }),
  Object.freeze({
    id: 'bolide',
    title: 'BOLIDE CRATER',
    rule: 'AN ORBITAL ROCK HITS THE CRUST. THE MASS COMES ONLY FROM THAT ROCK. NO BOLIDE HITS A CORE OR THE DEEP OCEAN.',
    svg: svg('<circle cx="74" cy="10" r="5" fill="#ff8fa3"/><path d="M70 14L50 38" stroke="#ff8fa3" stroke-dasharray="3 2"/><path d="M4 42H34Q48 58 62 42H92" fill="none" stroke="#ffc46b" stroke-width="2"/>')
  }),
  Object.freeze({
    id: 'launch',
    title: 'PILOBOLUS LAUNCH',
    rule: 'A CHAIN CHARGES FOR 3 SECONDS. THEN IT THROWS ITS PROBES TO ORBIT. THE CHAIN USES NO NEW MASS.',
    svg: svg('<path d="M10 56Q30 40 48 30" fill="none" stroke="#9dff9a" stroke-width="2"/><circle cx="48" cy="30" r="4" fill="#9dff9a"/><path d="M52 26L84 6" stroke="#9dff9a" stroke-dasharray="4 3"/><path d="M4 58H92" stroke="#9fb3c8"/>')
  }),
  Object.freeze({
    id: 'reef',
    title: 'FERAL BERSERKER REEF',
    rule: 'A FERAL REEF IS IN THE OUTER BELT. IT ATTACKS ALL HIVES. IF YOU TAKE A SCHEMA FROM IT, THE BELT CLOSES.',
    svg: svg('<polygon points="48,8 60,26 80,30 64,42 68,60 48,50 28,60 32,42 16,30 36,26" fill="none" stroke="#ff8fa3" stroke-width="2"/><circle cx="48" cy="34" r="5" fill="#ff8fa3"/>')
  }),
  Object.freeze({
    id: 'phage',
    title: 'PHAGE STRIKE',
    rule: 'A RIVAL PHAGE INFECTS PART OF YOUR SWARM. AFTER A STRIKE, YOUR HIVE IS IMMUNE FOR 180 SECONDS.',
    svg: svg('<polygon points="48,10 58,20 58,34 48,44 38,34 38,20" fill="none" stroke="#ff8fa3" stroke-width="2"/><path d="M48 44V58M40 58L48 50L56 58" stroke="#ff8fa3"/>')
  }),
  Object.freeze({
    id: 'chain',
    title: 'PROBE CHAIN',
    rule: 'PROBES LINK INTO A CHAIN. A CHAIN HOLDS UP TO 192 LINKS. IF A LINK DIES, THE CHAIN GETS SHORTER.',
    svg: svg('<path d="M8 52Q30 30 48 30T88 10" fill="none" stroke="#7fe3ff" stroke-width="2"/><circle cx="8" cy="52" r="3" fill="#7fe3ff"/><circle cx="28" cy="36" r="3" fill="#7fe3ff"/><circle cx="48" cy="30" r="3" fill="#7fe3ff"/><circle cx="68" cy="22" r="3" fill="#7fe3ff"/><circle cx="88" cy="10" r="3" fill="#7fe3ff"/>')
  })
]);

export const CODEX_IDS = Object.freeze(CODEX_ENTRIES.map((e) => e.id));

export function getCodexEntry(id) {
  return CODEX_ENTRIES.find((e) => e.id === id) || null;
}

// First-encounter detection: a pure read of engine state (no writes).
export function detectCodexEncounters(engine) {
  const found = [];
  const m = engine && engine.m25;
  if (!m || !m.enabled) return found;
  const coop = m.coop;
  if (coop) {
    let quorum = coop.facSeedCount && coop.facSeedCount[0] > 0;
    for (let s = 0; !quorum && s < ASM_SLOTS_PER_FAC; s++) {
      if (coop.asmState[s] !== ASM_FREE) quorum = true;
    }
    if (quorum) found.push('quorum');
    if (coop.bolideCount > 0) found.push('bolide');
    if (coop.crisprUntil && coop.crisprUntil[0] > 0) found.push('phage');
  }
  const pres = m.presence;
  if (pres && pres.quarryDepth) {
    const qd = pres.quarryDepth;
    for (let i = 0; i < qd.length; i++) {
      if (qd[i] > 0) { found.push('quarry'); break; }
    }
  }
  const ch = m.chains;
  if (ch) {
    if (ch.lastLaunchEvent) found.push('launch');
    for (let s = 0; s < ch.active.length; s++) {
      if (ch.active[s] && ch.faction[s] === 0) { found.push('chain'); break; }
    }
  }
  const sp = engine.space;
  if (sp && sp.unlocked && sp.feralReef && sp.feralReef.active) found.push('reef');
  return found;
}

export function createCodexTracker(unlockedIds = []) {
  const unlocked = [];
  for (const id of Array.isArray(unlockedIds) ? unlockedIds : []) {
    if (CODEX_IDS.includes(id) && !unlocked.includes(id)) unlocked.push(id);
  }
  return { unlocked, unseen: [], badge: 0 };
}

// Unlocks new ids. Returns { newIds, toast }: toast is null while a modal is open (E86: silent unlock).
export function updateCodexTracker(tracker, encounteredIds, modalOpen) {
  const newIds = [];
  for (const id of Array.isArray(encounteredIds) ? encounteredIds : []) {
    if (!CODEX_IDS.includes(id) || tracker.unlocked.includes(id)) continue;
    tracker.unlocked.push(id);
    tracker.unseen.push(id);
    newIds.push(id);
  }
  tracker.badge = tracker.unseen.length;
  const toast = (!modalOpen && newIds.length > 0) ? `FIELD ENTRY ADDED: ${getCodexEntry(newIds[newIds.length - 1]).title}` : null;
  return { newIds, toast };
}

export function markCodexSeen(tracker) {
  tracker.unseen.length = 0;
  tracker.badge = 0;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Drawer body HTML: unlocked entries only, in catalog order. Locked entries show as a count line.
export function buildCodexHtml(tracker) {
  const parts = [];
  for (const e of CODEX_ENTRIES) {
    if (!tracker.unlocked.includes(e.id)) continue;
    const fresh = tracker.unseen.includes(e.id) ? ' m25-codex-new' : '';
    parts.push(`<article class="m25-codex-entry${fresh}" data-codex="${e.id}"><h3>${esc(e.title)}</h3>${e.svg}<p>${esc(e.rule)}</p></article>`);
  }
  const locked = CODEX_ENTRIES.length - tracker.unlocked.length;
  if (parts.length === 0) parts.push('<p class="m25-codex-empty">NO FIELD ENTRIES YET. ENTRIES APPEAR WHEN YOU FIND A NEW SYSTEM.</p>');
  if (locked > 0) parts.push(`<p class="m25-codex-locked">${locked} ENTRIES LOCKED.</p>`);
  return parts.join('');
}
