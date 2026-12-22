// Monolith (C) zero-chrome gameplay controller for No More Beyond (Milestone 1).
import { TOKENS, VOICE } from './tokens.js';
import { GAME } from './catalog.js';
import {
  NMBEngine, CAT_DIRECTOR, isOverrideAllowedM25, AVATAR_ASPECTS, parseMutatorSeed,
  classifyGazePing, orientationBrief, commitOrientation, matchupTagFor, cardCountersFor,
  newIntelMatrix, killScouts, intelState, overlayLine, InterruptBus,
  placeHeliostat, worldToFluxSector, getFluxAtWorld, progressiveDisclosureStage,
  isSignalSpoofUnlocked, spoofUsesLeft, activateSignalSpoof
} from './sim.js';
import { NMBRenderer } from './renderer.js';
import { NMBAudio } from './audio.js';
import { createM25Hud } from './m25_hud.js';
import {
  RI, createReplayCapture, captureInput, exportReplayJson,
  importReplay, createReplayPlayer, stepReplayOnce, replayStateHash
} from './ux/replay.js';
import { createDebugReadout } from './ux/debug_readout.js';
import { liveWorldConfig, nextWorldConfig, archiveM25SaveIfDisabled, createSimClock, stepLiveEngine } from './live_loop.js';
import { createSpaceHud } from './space_hud.js';
import { createSandboxDrawer } from './ux/sandbox_drawer.js';

const RES_SVGS = {
  common: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><rect x="2" y="2" width="6" height="6" stroke="#9aa4b2" stroke-width="1.2"/></svg>',
  uncommon: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 1L9 5L5 9L1 5Z" stroke="#58b8a8" stroke-width="1.2"/></svg>',
  rare: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 0.8L8.8 3.2L8.8 6.8L5 9.2L1.2 6.8L1.2 3.2Z" stroke="#8ab5db" stroke-width="1.2"/></svg>',
  exotic: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 1L8.5 8.5H1.5Z" stroke="#b48fd8" stroke-width="1.2"/></svg>',
  nevenite: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M5 0.8L6.6 3.4L9.2 5L6.6 6.6L5 9.2L3.4 6.6L0.8 5L3.4 3.4Z" stroke="#d8a657" stroke-width="1.2"/></svg>',
  energy: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><circle cx="5" cy="5" r="3.6" stroke="#d8a657" stroke-width="1.2"/><circle cx="5" cy="5" r="1.2" fill="#d8a657"/></svg>'
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const toRoman = (n) => ROMAN[n - 1] || String(n);

function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const UI_AUDIO_PREFS_KEY = 'nmb-audio-prefs-v1';
const UI_TUT_KEY = 'nmb-tutorial-v2';

const UI_TUT_STEPS = [
  {
    id: 'directive',
    guideTab: 'cycle',
    title: 'Select an Awakening Directive',
    body: 'Choose one directive for this window. The directive locks until Recession and gains Mastery Rank across windows.',
    hint: 'Click one directive in <strong>Awakening Directive</strong>.'
  },
  {
    id: 'camera',
    guideTab: 'controls',
    title: 'Move the 3D Camera',
    body: 'Drag with the left mouse button to pan. Drag with the right mouse button to orbit and tilt. Scroll the mouse wheel to zoom.',
    hint: 'Drag the globe or scroll the mouse wheel.'
  },
  {
    id: 'ping',
    guideTab: 'swarm',
    title: 'Lock a Priority Ping',
    body: 'Press <kbd>Q</kbd> to open the <strong>Priority Ping</strong> dial. Scroll to select <strong>LOW</strong>, <strong>MEDIUM</strong>, or <strong>HIGH</strong>. Press <kbd>Q</kbd> to lock.',
    hint: 'Press <kbd>Q</kbd>, scroll the wheel to select a tier, then click <strong>Lock Ping</strong>.'
  },
  {
    id: 'lens',
    guideTab: 'terrain',
    title: 'Switch a Map Lens',
    body: 'Map lenses show swarm focus, mineral veins, and Hivemind borders across the planet. Press a lens key to switch a layer on or off.',
    hint: 'Press <kbd>A</kbd> for <strong>Attention</strong>, <kbd>R</kbd> for <strong>Resources</strong>, or <kbd>T</kbd> for <strong>Territory</strong>.'
  },
  {
    id: 'chronicle',
    guideTab: 'cycle',
    title: 'Open the Chronicle',
    body: 'The <strong>Chronicle</strong> shows <strong>Emergent drives</strong>, active trials and blueprints, and recent shifts. <strong>Doctrine posture</strong> and <strong>Active build</strong> unlock as your swarm matures.',
    hint: 'Press <kbd>C</kbd> or click <strong>Chronicle</strong>.'
  },
  {
    id: 'introspection',
    guideTab: 'replication',
    title: 'Draft Cards in Introspection',
    body: 'At window dusk, the swarm enters <strong>Introspection</strong>. Select two cards in each pool, or click <strong>Reroll Card</strong> to draw a fresh card.',
    hint: 'Press <kbd>I</kbd> twice or click <strong>End Window</strong> twice, then select or click <strong>Reroll Card</strong>.',
    compactHint: 'Select two cards in this pool, or click <strong>Reroll Card</strong>.'
  }
];

const UI_POOL_LABELS = {
  accumulation: 'Accumulation',
  hivemind: 'Memory',
  blueprint: 'Blueprint',
  core: 'Core'
};

const UI_RARITY_META = {
  Core: 'core',
  Specialized: 'specialized',
  Rare: 'rare',
  Volatile: 'volatile',
  Aberrant: 'aberrant'
};

const UI_EMBLEM_PATHS = {
  Collection: '<polygon points="14,3 23,8 23,20 14,25 5,20 5,8" stroke="currentColor" stroke-width="1.35"/><path d="M14 7V19M10 15L14 19L18 15" stroke="currentColor" stroke-width="1.4"/>',
  Replication: '<polygon points="9,7 14,14 9,21 4,14" stroke="currentColor" stroke-width="1.35"/><polygon points="19,7 24,14 19,21 14,14" stroke="currentColor" stroke-width="1.35"/><circle cx="9" cy="14" r="1.4" fill="currentColor"/><circle cx="19" cy="14" r="1.4" fill="currentColor"/>',
  Energy: '<circle cx="14" cy="14" r="6" stroke="currentColor" stroke-width="1.35"/><circle cx="14" cy="14" r="2.2" fill="currentColor"/><path d="M14 3V6M14 22V25M3 14H6M22 14H25" stroke="currentColor" stroke-width="1.35"/>',
  Expansion: '<polygon points="14,4 22,22 14,17 6,22" stroke="currentColor" stroke-width="1.35"/><path d="M9 7C11.8 5.2 16.2 5.2 19 7" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>',
  Consolidation: '<polygon points="8,7 12,9.5 12,14.5 8,17 4,14.5 4,9.5" stroke="currentColor" stroke-width="1.3"/><polygon points="20,11 24,13.5 24,18.5 20,21 16,18.5 16,13.5" stroke="currentColor" stroke-width="1.3"/><path d="M12 12L16 16" stroke="currentColor" stroke-width="1.35"/>',
  Endurance: '<polygon points="14,3 23,7.5 21.5,19 14,25 6.5,19 5,7.5" stroke="currentColor" stroke-width="1.35"/><polygon points="14,8 19,10.5 18,17 14,20.5 10,17 9,10.5" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>',
  Aggression: '<path d="M14 3L22 14L14 25L6 14Z" stroke="currentColor" stroke-width="1.35"/><path d="M14 3V25M9 12L14 8L19 12" stroke="currentColor" stroke-width="1.35"/>',
  Salvage: '<polygon points="14,5 23,21 5,21" stroke="currentColor" stroke-width="1.35"/><path d="M14 10L17.5 17H10.5Z" fill="currentColor" opacity="0.85"/><path d="M10 12L6 8M18 12L22 8" stroke="currentColor" stroke-width="1.2"/>',
  'High risk': '<polygon points="14,4 24,22 4,22" stroke="currentColor" stroke-width="1.35"/><path d="M15 10L12.5 15H15.5L13 19.5" stroke="currentColor" stroke-width="1.45"/>',
  Orbital: '<circle cx="14" cy="14" r="4.5" stroke="currentColor" stroke-width="1.35"/><ellipse cx="14" cy="14" rx="11" ry="4.5" transform="rotate(-26 14 14)" stroke="currentColor" stroke-width="1.25"/><circle cx="22.5" cy="9.5" r="1.8" fill="currentColor"/>',
  Capacity: '<rect x="4" y="4" width="20" height="20" stroke="currentColor" stroke-width="1.35"/><path d="M11 4V24M17 4V24M4 11H24M4 17H24" stroke="currentColor" stroke-width="1.15" opacity="0.8"/>',
  Relay: '<path d="M14 5L18.5 23H9.5Z" stroke="currentColor" stroke-width="1.35"/><circle cx="14" cy="5" r="1.8" fill="currentColor"/><path d="M7.5 9.5C6 11.5 6 14.5 7.5 16.5M20.5 9.5C22 11.5 22 14.5 20.5 16.5" stroke="currentColor" stroke-width="1.25"/>',
  Fidelity: '<polygon points="14,3 25,14 14,25 3,14" stroke="currentColor" stroke-width="1.35"/><rect x="10.5" y="10.5" width="7" height="7" stroke="currentColor" stroke-width="1.35"/><circle cx="14" cy="14" r="1.4" fill="currentColor"/>',
  Learning: '<path d="M5 14L14 5L23 14L14 23L8.5 17.5L14 12L17.5 15.5" stroke="currentColor" stroke-width="1.35"/><circle cx="17.5" cy="15.5" r="1.5" fill="currentColor"/>',
  Command: '<polygon points="14,4 22,12 14,20 6,12" stroke="currentColor" stroke-width="1.35"/><polygon points="14,8.5 17.5,12 14,15.5 10.5,12" fill="currentColor"/><circle cx="8" cy="23" r="1.4" fill="currentColor"/><circle cx="14" cy="24" r="1.4" fill="currentColor"/><circle cx="20" cy="23" r="1.4" fill="currentColor"/>',
  Mastery: '<path d="M6 19L14 13L22 19M6 13.5L14 7.5L22 13.5" stroke="currentColor" stroke-width="1.45"/><polygon points="14,2.5 16,5.5 14,7 12,5.5" fill="currentColor"/>',
  Delegation: '<circle cx="14" cy="14" r="9.5" stroke="currentColor" stroke-width="1.3"/><circle cx="14" cy="14" r="4" stroke="currentColor" stroke-width="1.35"/><path d="M14 2.5V6M25.5 14H22M14 25.5V22M2.5 14H6" stroke="currentColor" stroke-width="1.35"/>',
  Stability: '<path d="M14 4V22M7 10H21M6 22H22" stroke="currentColor" stroke-width="1.4"/><polygon points="14,4 17.5,8 14,12 10.5,8" stroke="currentColor" stroke-width="1.25"/>',
  Aberrant: '<path d="M12 4L4 14L11.5 24M16 4L24 14L16.5 24" stroke="currentColor" stroke-width="1.35"/><path d="M14.5 5L11.5 12.5L16.5 15.5L13 23" stroke="currentColor" stroke-width="1.45"/>',
  Diplomacy: '<polygon points="10,7 15,10 15,18 10,21 5,18 5,10" stroke="currentColor" stroke-width="1.3"/><polygon points="18,7 23,10 23,18 18,21 13,18 13,10" stroke="currentColor" stroke-width="1.3"/>',
  Improvisation: '<polygon points="14,3 17,11 25,14 17,17 14,25 11,17 3,14 11,11" stroke="currentColor" stroke-width="1.3"/><circle cx="14" cy="14" r="1.8" fill="currentColor"/>',
  Chassis: '<polygon points="14,3 23,9 21,22 14,25 7,22 5,9" stroke="currentColor" stroke-width="1.35"/><path d="M14 3V25M6 12H22M7.5 18H20.5" stroke="currentColor" stroke-width="1.15" opacity="0.75"/>',
  Protocol: '<path d="M6 8H14V20H22" stroke="currentColor" stroke-width="1.35"/><polygon points="6,5.5 8.5,8 6,10.5 3.5,8" fill="currentColor"/><polygon points="14,11.5 16.5,14 14,16.5 11.5,14" stroke="currentColor" stroke-width="1.3"/><polygon points="22,17.5 24.5,20 22,22.5 19.5,20" fill="currentColor"/>',
  Cognition: '<polygon points="14,3.5 23,8.8 23,19.2 14,24.5 5,19.2 5,8.8" stroke="currentColor" stroke-width="1.3"/><path d="M14 3.5V10.5M23 8.8L17 12.2M23 19.2L17 15.8M14 24.5V17.5M5 19.2L11 15.8M5 8.8L11 12.2" stroke="currentColor" stroke-width="1.1" opacity="0.75"/><polygon points="14,10.5 17.5,14 14,17.5 10.5,14" stroke="currentColor" stroke-width="1.35"/>',
  Structure: '<path d="M4 23H24M7 18H21V23H7ZM10 13H18V18H10ZM12.5 8H15.5V13H12.5ZM14 4V8" stroke="currentColor" stroke-width="1.3"/>',
  Volatile: '<polygon points="14,3 25,14 14,25 3,14" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2"/><polygon points="14,8.5 16.5,12.5 19.5,14 16.5,15.5 14,19.5 11.5,15.5 8.5,14 11.5,12.5" fill="currentColor"/>',
  accumulation: '<polygon points="14,4 22,12 14,20 6,12" stroke="currentColor" stroke-width="1.35"/><path d="M8 18L14 24L20 18" stroke="currentColor" stroke-width="1.35"/>',
  hivemind: '<polygon points="10,4 18,4 24,10 24,18 18,24 10,24 4,18 4,10" stroke="currentColor" stroke-width="1.35"/><circle cx="14" cy="14" r="3" stroke="currentColor" stroke-width="1.35"/>',
  blueprint: '<path d="M4 9V4H9M19 4H24V9M24 19V24H19M9 24H4V19" stroke="currentColor" stroke-width="1.35"/><polygon points="14,8 20,14 14,20 8,14" stroke="currentColor" stroke-width="1.35"/>',
  _default: '<polygon points="14,4 24,14 14,24 4,14" stroke="currentColor" stroke-width="1.35"/>'
};

function UI_buildCardIndex() {
  const map = new Map();
  if (typeof GAME === 'undefined') return map;
  const pools = [GAME.accumulationPool, GAME.hivemindPool, GAME.blueprintPool, GAME.cards];
  for (let p = 0; p < pools.length; p++) {
    const arr = pools[p];
    if (!Array.isArray(arr)) continue;
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      if (c && c.id) map.set(c.id, c);
    }
  }
  return map;
}

const UI_CARD_INDEX = UI_buildCardIndex();

function UI_escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function UI_normalizeRarity(entry, ref) {
  if (entry && entry.rarity && UI_RARITY_META[entry.rarity]) return entry.rarity;
  if (ref && ref.rarity && UI_RARITY_META[ref.rarity]) return ref.rarity;
  if (entry && (entry.kind === 'blueprint_gamble' || entry.bpType === 'Volatile' || entry.tag === 'Volatile' || entry.tag === 'High risk')) {
    return 'Volatile';
  }
  if (entry && entry.tag === 'Aberrant') return 'Aberrant';
  return 'Core';
}

function UI_cardEmblemSvg(card, poolKey, size = 24) {
  const paths = (card && card.bpType && UI_EMBLEM_PATHS[card.bpType]) ||
    (card && card.tag && UI_EMBLEM_PATHS[card.tag]) ||
    (poolKey && UI_EMBLEM_PATHS[poolKey]) ||
    UI_EMBLEM_PATHS._default;
  return `<svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" aria-hidden="true">${paths}</svg>`;
}

export function bootNMB() {
  const canvas = document.getElementById('gameCanvas');
  const renderer = new NMBRenderer(canvas);
  const audio = new NMBAudio();
  // Lag fix 2026-12-12: on-screen debug readout (F8 toggles); engine is read lazily, it is assigned below.
  const debugReadout = createDebugReadout({ renderer, getEngine: () => engine, version: GAME.version });

  // Safe load or new world (E6 / E18: archive v1 saves to .v1-backup-<ts> and corrupt payloads to .corrupt-<ts>)
  const urlParams = (typeof window !== 'undefined' && window.location) ? new URLSearchParams(window.location.search) : null;
  const urlM4Param = urlParams ? urlParams.get('m4') : null;
  const urlM4 = urlM4Param === '1' || urlM4Param === 'true';
  const urlM4Off = urlM4Param === '0' || urlM4Param === 'false';
  const urlSeedRaw = urlParams ? Number(urlParams.get('seed')) : NaN;
  const urlSeed = (Number.isFinite(urlSeedRaw) && urlSeedRaw > 0) ? (urlSeedRaw >>> 0) : null;
  const dynSeed = urlSeed ?? ((Math.floor(Math.random() * 900000000) + 100000000) >>> 0);
  let bootPendingIntro = false;
  let bootPendingTerminal = false;
  const bootStorage = typeof localStorage !== 'undefined' ? localStorage : null;
  const bootCfg = () => {
    const cfg = liveWorldConfig(GAME.presets.standard, {
      hwProfile: renderer.hwProfile,
      storage: bootStorage,
      reducedMotion: Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    });
    if (urlM4) cfg.m4 = true;
    else if (urlM4Off) cfg.m4 = false;
    return cfg;
  };
  const loadRes = (urlM4 || urlM4Off)
    ? { engine: new NMBEngine(dynSeed, bootCfg()), status: 'fresh_m4', backupKey: null, raw: null }
    : NMBEngine.loadFromStorage(bootStorage, {
      saveKey: GAME.saveKey,
      createFresh: () => new NMBEngine(dynSeed, bootCfg())
    });
  const archiveRes = archiveM25SaveIfDisabled(loadRes, bootStorage, {
    saveKey: GAME.saveKey,
    createFresh: () => new NMBEngine(dynSeed, bootCfg()),
    m25Live: Boolean(GAME.m25Live)
  });
  let engine = archiveRes.engine || new NMBEngine(dynSeed, bootCfg());
  const m25Archived = archiveRes.archived;
  if (m25Archived) {
    engine.logEvent('M2.5 swarm world archived; new world started');
  } else if (loadRes.status === 'v1_backed_up') {
    engine.logEvent('Previous v1 save archived; initialized v2 world');
  } else if (loadRes.status === 'loaded' && loadRes.raw) {
    try {
      if (engine.phase === 'introspection') {
        bootPendingIntro = true;
      } else if (engine.phase === 'victory' || engine.phase === 'core_reset') {
        bootPendingTerminal = true;
      } else if (engine.phase === 'accumulation') {
        const parsed = JSON.parse(loadRes.raw);
        const offlineSec = Math.max(0, (Date.now() - (parsed.savedAt || Date.now())) / 1000);
        let ranOfflineCycles = 0;
        if (offlineSec > 20) {
          const r = engine.simulateOffline(Math.min(offlineSec, GAME.memory.maxOfflineWindows * engine.getWindowDuration()));
          ranOfflineCycles = r.fullCycles || 0;
          if (ranOfflineCycles > 0) {
            engine.logEvent(`Offline catch-up — ${ranOfflineCycles} cycles simulated`);
          } else {
            engine.logEvent(`Offline catch-up — ${Math.round(offlineSec)}s simulated`);
          }
        }
        if (engine.phase === 'introspection') {
          bootPendingIntro = true;
        } else if (
          ranOfflineCycles > 0 &&
          engine.bankedIntrospections > 0 &&
          !engine.autoCycle &&
          engine.phase === 'accumulation' &&
          !engine.miraclePrompt &&
          !engine.collapsePrompt
        ) {
          if (engine.drainNextBankedIntrospection()) {
            bootPendingIntro = true;
          }
        } else if (engine.phase === 'victory' || engine.phase === 'core_reset') {
          bootPendingTerminal = true;
        }
      }
    } catch (_) {}
    // At most 1 card draft waits after a reload (the Maintainer, 2026-12-12): a save from an older build can hold up
    // to 5 queued drafts, which open one after another. Runs after the catch-up, which can add 1. Keep the newest
    // queued draft; keep none when a draft is already open (the catch-up opened the oldest one).
    const keepDrafts = engine.phase === 'introspection' ? 0 : GAME.memory.maxOfflineWindows;
    if (Array.isArray(engine.bankedDraftQueue) && engine.bankedDraftQueue.length > keepDrafts) {
      const dropped = engine.bankedDraftQueue.length - keepDrafts;
      engine.bankedDraftQueue.splice(0, dropped);
      engine.bankedIntrospections = engine.bankedDraftQueue.length;
      engine.logEvent(`Reload — ${dropped} old queued draft${dropped === 1 ? '' : 's'} cleared`);
    }
  }
  const seedInput = document.getElementById('cfgSeed');
  if (seedInput) seedInput.value = String(engine.seed);
  engine.interactiveCollapse = true;

  // M2.5 M4 (A5.3d): UX layer (glass HUD, theaterMode, threatTicker, chaseCam, timeLapse, codex, missionChronicle,
  // pipCanvas mini-globe + equatorialRail, replay). Built in src/m25_hud.js; inert unless GAME.m25x.ux && engine.m25.enabled.
  let m25Hud = null;
  let spaceHud = null;
  const replayActive = () => Boolean(m25Hud && m25Hud.replayActive());

  function saveNow() {
    if (replayActive()) return; // E88: a replay never writes the live save
    try { localStorage.setItem(GAME.saveKey, engine.serialize()); } catch (_) {}
  }

  // DOM refs
  const hudTopEl = document.querySelector('.hud-top');
  const hudBottomEl = document.querySelector('.hud-bottom');
  const elWorldFade = document.getElementById('worldFade');
  const elPhase = document.getElementById('hudPhase');
  const elClock = document.getElementById('hudClock');
  const elDuskTicks = document.getElementById('duskTicks');
  const elSpecies = document.getElementById('hudSpecies');
  const elTemperament = document.getElementById('hudTemperament');
  const elDirSep = document.getElementById('hudDirSep');
  const elDirective = document.getElementById('hudDirective');
  const elResRow = document.getElementById('hudResources');
  const elProbes = document.getElementById('hudProbes');
  const elExplored = document.getElementById('hudExplored');
  const elCrust = document.getElementById('hudCrust');
  const elFps = document.getElementById('hudFps');
  const elEventLog = document.getElementById('eventLog');
  const elBanner = document.getElementById('phaseBanner');
  const elHoverTip = document.getElementById('hoverTip');
  const btnDormancy = document.getElementById('btnDormancy');
  const elDormancyLbl = document.getElementById('btnDormancyLbl');
  const btnStartWorld = document.getElementById('btnStartWorld');

  // Chronicle rail
  const chronicleRail = document.getElementById('chronicleRail');
  const elChronName = document.getElementById('chronName');
  const elChronSub = document.getElementById('chronSub');
  const elChronLog = document.getElementById('chronLog');
  const elMemStats = document.getElementById('memoryStats');
  const elM4AttrStats = document.getElementById('m4AttributionStats');
  const elBpList = document.getElementById('blueprintList');
  const railDocSec = document.getElementById('railDoctrineSec');
  const railMemSec = document.getElementById('railMemorySec');
  const railBuildSec = document.getElementById('railBuildSec');
  const elActiveBuildCount = document.getElementById('activeBuildCount');
  const elActiveBuildList = document.getElementById('activeBuildList');
  let chronicleTarget = { type: 'player' };
  let chronicleOpen = false;

  // Radial dial (Q key: scroll LOW / MEDIUM / HIGH, click or Q to lock with cooldown)
  const radialEl = document.getElementById('radial');
  const radialArc = document.getElementById('radialArc');
  const radialFocusNum = document.getElementById('radialFocusNum');
  const radialFocusLbl = document.getElementById('radialFocusLbl');
  const radialCenterBtn = document.getElementById('radialCenterBtn');
  const radialLensSub = document.getElementById('radialLensSub');
  const radialOverrideSub = document.getElementById('radialOverrideSub');
  const radBtnLenses = radialEl ? radialEl.querySelector('[data-rad="lenses"]') : null;
  const radBtnOverrides = radialEl ? radialEl.querySelector('[data-rad="overrides"]') : null;
  let radialOpen = false;
  let radialWorld = {
    x: engine.bivouacs?.[0]?.x ?? 0,
    y: engine.bivouacs?.[0]?.y ?? 0,
    hit: true
  };
  let radialSubMode = null; // null | 'lenses' | 'overrides'
  let dialedTier = 2; // 0 = LOW, 1 = MEDIUM, 2 = HIGH
  let lastMouseX = window.innerWidth * 0.52;
  let lastMouseY = window.innerHeight * 0.52;

  // Spatial sheets
  const modalDirective = document.getElementById('modalDirective');
  const elDirHeading = document.getElementById('dirHeading');
  const elDirGrid = document.getElementById('directiveGrid');
  const modalMiracle = document.getElementById('modalMiracle');
  const modalCollapse = document.getElementById('modalCollapse');
  const modalIntro = document.getElementById('modalIntrospection');
  const elIntroSteps = document.getElementById('introSteps');
  const elIntroStageTitle = document.getElementById('introStageTitle');
  const elIntroStageHint = document.getElementById('introStageHint');
  const elIntroCardDeck = document.getElementById('introCardDeck');
  const elIntroTele = document.getElementById('introTelemetry');
  const elIntroObsBreakdown = document.getElementById('introObsBreakdown');
  const elIntroSummary = document.getElementById('introSummary');
  const elIntroStatus = document.getElementById('introPoolStatus');
  const btnPrevIntro = document.getElementById('btnPrevIntro');
  const btnConfirmIntro = document.getElementById('btnConfirmIntro');
  let introStageIdx = 0;
  let lastRerolledSlotKey = '';
  const modalWorld = document.getElementById('modalWorld');
  const modalEnd = document.getElementById('modalEnd');
  const modalGuide = document.getElementById('modalGuide');
  const modalMenu = document.getElementById('modalMenu');
  const btnCloseGuide = document.getElementById('btnCloseGuide');
  const btnGuideDone = document.getElementById('btnGuideDone');
  const btnRestartTut = document.getElementById('btnRestartTut');
  const elGuideTabList = modalGuide ? modalGuide.querySelector('.guide-tabs') : null;
  const elGuidePanelsWrap = modalGuide ? modalGuide.querySelector('.guide-panels') : null;
  const elGuideTabs = modalGuide ? Array.from(modalGuide.querySelectorAll('[data-guide-tab]')) : [];
  const elGuidePanels = modalGuide ? Array.from(modalGuide.querySelectorAll('[data-guide-panel]')) : [];

  // Unified Accessible Modal Dialog Focus Trap & HUD Inert Guard (M12 / R36d)
  const BLOCKING_MODALS = [modalMenu, modalGuide, modalIntro, modalWorld, modalDirective, modalEnd, modalCollapse, modalMiracle].filter(Boolean);
  const dialogPrevFocus = new WeakMap();

  function getFocusableIn(container) {
    if (!container) return [];
    const nodes = container.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])');
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.hidden || n.closest('[hidden]')) continue;
      if (n.offsetParent === null && getComputedStyle(n).position !== 'fixed') continue;
      out.push(n);
    }
    return out;
  }

  function syncHudInert() {
    const decisionOpen = Boolean((modalMiracle && !modalMiracle.hidden) || (modalCollapse && !modalCollapse.hidden));
    if (hudTopEl) hudTopEl.inert = decisionOpen;
    if (hudBottomEl) hudBottomEl.inert = decisionOpen;
  }

  function openDialog(el, initialFocusEl = null) {
    if (!el) return;
    if (el.hidden) {
      const prev = document.activeElement;
      if (prev && prev !== document.body && !el.contains(prev)) {
        dialogPrevFocus.set(el, prev);
      }
      el.hidden = false;
    }
    syncHudInert();
    const target = (initialFocusEl && !initialFocusEl.disabled && !initialFocusEl.hidden)
      ? initialFocusEl
      : getFocusableIn(el)[0];
    if (target && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
    }
  }

  function closeDialog(el) {
    if (!el || el.hidden) return;
    el.hidden = true;
    syncHudInert();
    const prev = dialogPrevFocus.get(el);
    dialogPrevFocus.delete(el);
    if (prev && prev.isConnected && !prev.disabled && !prev.closest('[hidden]') && !prev.closest('[inert]')) {
      try { prev.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    let activeModal = null;
    for (let i = 0; i < BLOCKING_MODALS.length; i++) {
      if (!BLOCKING_MODALS[i].hidden) { activeModal = BLOCKING_MODALS[i]; break; }
    }
    if (!activeModal) return;
    const focusables = getFocusableIn(activeModal);
    if (focusables.length === 0) {
      e.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !activeModal.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !activeModal.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }, true);

  // Audio controls & minimalist popover mixer
  const btnMute = document.getElementById('btnMute');
  const elMuteWave = document.getElementById('muteWave');
  const elMuteSlash = document.getElementById('muteSlash');
  const btnAudioMixer = document.getElementById('btnAudioMixer');
  const elAudioPop = document.getElementById('audioPopover');
  const elCfgMusicVol = document.getElementById('cfgMusicVol');
  const elValMusicVol = document.getElementById('valMusicVol');
  const elCfgSfxVol = document.getElementById('cfgSfxVol');
  const elValSfxVol = document.getElementById('valSfxVol');

  function loadAudioPrefs() {
    const prefs = { v: 1, muted: false, master: 1.0, music: 0.75, sfx: 0.85 };
    try {
      const raw = localStorage.getItem(UI_AUDIO_PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.muted === 'boolean') prefs.muted = p.muted;
        const mastVal = typeof p.masterVolume === 'number' ? p.masterVolume : p.master;
        const mVal = typeof p.music === 'number' ? p.music : p.musicVolume;
        const sVal = typeof p.sfx === 'number' ? p.sfx : p.sfxVolume;
        if (typeof mastVal === 'number' && Number.isFinite(mastVal)) prefs.master = Math.max(0, Math.min(1, mastVal));
        if (typeof mVal === 'number' && Number.isFinite(mVal)) prefs.music = Math.max(0, Math.min(1, mVal));
        if (typeof sVal === 'number' && Number.isFinite(sVal)) prefs.sfx = Math.max(0, Math.min(1, sVal));
      }
    } catch (_) {}
    return prefs;
  }
  const audioPrefs = loadAudioPrefs();
  function saveAudioPrefs() {
    try {
      const master = Number(audioPrefs.master.toFixed(4));
      const music = Number(audioPrefs.music.toFixed(4));
      const sfx = Number(audioPrefs.sfx.toFixed(4));
      localStorage.setItem(UI_AUDIO_PREFS_KEY, JSON.stringify({
        v: 1,
        muted: Boolean(audioPrefs.muted),
        masterVolume: master,
        musicVolume: music,
        sfxVolume: sfx,
        master,
        music,
        sfx
      }));
    } catch (_) {}
  }
  function syncAudioUI() {
    const mPct = Math.round(audioPrefs.music * 100);
    const sPct = Math.round(audioPrefs.sfx * 100);
    if (elCfgMusicVol) elCfgMusicVol.value = String(mPct);
    if (elValMusicVol) elValMusicVol.textContent = `${mPct}%`;
    if (elCfgSfxVol) elCfgSfxVol.value = String(sPct);
    if (elValSfxVol) elValSfxVol.textContent = `${sPct}%`;
    if (btnMute) {
      btnMute.setAttribute('aria-pressed', String(audioPrefs.muted));
      btnMute.style.opacity = audioPrefs.muted ? '0.45' : '1';
    }
    if (elMuteWave) elMuteWave.hidden = audioPrefs.muted;
    if (elMuteSlash) elMuteSlash.hidden = !audioPrefs.muted;
  }
  function applyAudioPrefs() {
    audio.setVolume?.(audioPrefs.master, audioPrefs.music, audioPrefs.sfx);
    if (Boolean(audio.muted) !== Boolean(audioPrefs.muted)) {
      audio.toggleMute();
    }
    syncAudioUI();
  }
  function unlockAudio() {
    const wasUnlocked = Boolean(audio.unlocked);
    audio.unlock();
    if (!wasUnlocked && audio.unlocked) {
      applyAudioPrefs();
    }
  }
  function toggleAudioMute() {
    unlockAudio();
    audioPrefs.muted = audio.toggleMute();
    syncAudioUI();
    saveAudioPrefs();
    if (!audioPrefs.muted) audio.playUiClick?.();
  }
  function closeAudioPopover() {
    if (!elAudioPop || elAudioPop.hidden) return;
    elAudioPop.hidden = true;
    if (btnAudioMixer) btnAudioMixer.setAttribute('aria-expanded', 'false');
  }

  applyAudioPrefs();

  if (btnMute) {
    btnMute.addEventListener('click', toggleAudioMute);
  }
  if (btnAudioMixer && elAudioPop) {
    btnAudioMixer.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      const willOpen = elAudioPop.hidden;
      elAudioPop.hidden = !willOpen;
      btnAudioMixer.setAttribute('aria-expanded', String(willOpen));
      audio.playUiClick?.();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!elAudioPop.hidden && !elAudioPop.contains(e.target) && !btnAudioMixer.contains(e.target)) {
        closeAudioPopover();
      }
    });
  }
  if (elCfgMusicVol) {
    elCfgMusicVol.addEventListener('input', () => {
      unlockAudio();
      audioPrefs.music = Math.max(0, Math.min(1, Number(elCfgMusicVol.value) / 100));
      audio.setMusicVolume?.(audioPrefs.music);
      syncAudioUI();
      saveAudioPrefs();
    });
  }
  if (elCfgSfxVol) {
    elCfgSfxVol.addEventListener('input', () => {
      unlockAudio();
      audioPrefs.sfx = Math.max(0, Math.min(1, Number(elCfgSfxVol.value) / 100));
      audio.setSfxVolume?.(audioPrefs.sfx);
      syncAudioUI();
      saveAudioPrefs();
    });
    elCfgSfxVol.addEventListener('change', () => {
      audio.playUiClick?.();
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      saveNow();
      audio.setSuspended?.(true);
    } else {
      audio.setSuspended?.(false);
      if (audio.unlocked) audio.unlock();
      lastTs = performance.now();
      // The sim pauses while the tab is hidden (the Maintainer, 2026-12-12): no catch-up on return.
    }
  });
  window.addEventListener('pagehide', saveNow);

  // 6-Step Interactive Auto-Detecting Onboarding Tutorial & 5-Tab Field Manual
  const elTutCard = document.getElementById('tutorialCard');
  const elTutTitle = document.getElementById('tutTitle');
  const elTutStep = document.getElementById('tutStep');
  const elTutPips = document.getElementById('tutPips');
  const elTutBody = document.getElementById('tutBody');
  const elTutActionHint = document.getElementById('tutActionHint');
  const btnTutSkipStep = document.getElementById('btnTutSkipStep');
  const btnTutHideAll = document.getElementById('btnTutHideAll');
  const btnTutOpenGuide = document.getElementById('btnTutOpenGuide');

  function loadTutState() {
    const def = {
      stepIdx: 0,
      done: UI_TUT_STEPS.map(() => false),
      hidden: false,
      completed: false
    };
    try {
      const raw = localStorage.getItem(UI_TUT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.stepIdx === 'number' && Number.isFinite(parsed.stepIdx)) {
          def.stepIdx = Math.max(0, Math.min(UI_TUT_STEPS.length - 1, Math.floor(parsed.stepIdx)));
        }
        if (Array.isArray(parsed.done) && parsed.done.length === UI_TUT_STEPS.length) {
          def.done = parsed.done.map(Boolean);
        }
        if (typeof parsed.hidden === 'boolean') def.hidden = parsed.hidden;
        if (typeof parsed.completed === 'boolean') def.completed = parsed.completed;
        return def;
      }
      if (localStorage.getItem('nmb-tut-muted') === '1') {
        def.hidden = true;
      }
    } catch (_) {}
    return def;
  }
  const tutState = loadTutState();
  function saveTutState() {
    try { localStorage.setItem(UI_TUT_KEY, JSON.stringify(tutState)); } catch (_) {}
  }

  let tutCamAnchor = null;
  let tutCamMoved = false;
  let tutPingLocked = false;
  let tutLensToggled = false;
  let tutChronicleOpened = false;
  let tutIntroActed = false;
  let tutBaseline = {
    windowNum: engine.windowNum,
    appliedCount: Array.isArray(engine.appliedCards) ? engine.appliedCards.length : 0
  };

  function isTutStepComplete(idx) {
    switch (idx) {
      case 0:
        return Boolean(
          engine.directiveLocked ||
          engine.phase === 'accumulation' ||
          engine.phase === 'introspection' ||
          engine.windowNum > tutBaseline.windowNum
        );
      case 1: {
        if (tutCamMoved) return true;
        if (!tutCamAnchor || engine.phase === 'intro') return false;
        const tLon = Number.isFinite(renderer.targetLon) ? renderer.targetLon : renderer.camLon;
        const tLat = Number.isFinite(renderer.targetLat) ? renderer.targetLat : renderer.camLat;
        const tYaw = Number.isFinite(renderer.targetYaw) ? renderer.targetYaw : renderer.camYaw;
        const tTilt = Number.isFinite(renderer.targetTilt) ? renderer.targetTilt : renderer.camTilt;
        const tZoom = Number.isFinite(renderer.targetZoom) ? renderer.targetZoom : renderer.zoom;
        const dLon = Math.abs(Math.atan2(Math.sin(tLon - tutCamAnchor.lon), Math.cos(tLon - tutCamAnchor.lon)));
        const dLat = Math.abs(tLat - tutCamAnchor.lat);
        const dYaw = Math.abs(tYaw - tutCamAnchor.yaw);
        const dTilt = Math.abs(tTilt - tutCamAnchor.tilt);
        const dZoom = Math.abs(tZoom - tutCamAnchor.zoom);
        return dLon > 0.035 || dLat > 0.035 || dYaw > 0.14 || dTilt > 0.10 || dZoom > 0.06;
      }
      case 2:
        return Boolean(tutPingLocked || (engine.pings && engine.pings.length > 0));
      case 3:
        return Boolean(tutLensToggled || renderer.lensAttention || renderer.lensResources || renderer.lensTerritory);
      case 4:
        return Boolean(tutChronicleOpened || chronicleOpen);
      case 5:
        return Boolean(
          tutIntroActed ||
          engine.windowNum > tutBaseline.windowNum ||
          (Array.isArray(engine.appliedCards) && engine.appliedCards.length > tutBaseline.appliedCount)
        );
      default:
        return true;
    }
  }

  function flashTutCard() {
    if (!elTutCard || elTutCard.hidden) return;
    elTutCard.classList.remove('tut-flash');
    void elTutCard.offsetWidth;
    elTutCard.classList.add('tut-flash');
  }

  function renderTutorialCard() {
    if (!elTutCard) return;
    const suppressed = (
      tutState.hidden ||
      tutState.completed ||
      engine.phase === 'intro' ||
      engine.phase === 'victory' ||
      engine.phase === 'core_reset' ||
      (modalGuide && !modalGuide.hidden) ||
      !modalWorld.hidden ||
      !modalMiracle.hidden ||
      !modalCollapse.hidden ||
      !modalEnd.hidden
    );
    if (suppressed) {
      elTutCard.hidden = true;
      elTutCard.classList.remove('tut-above-directive', 'tut-compact');
      return;
    }
    const idx = Math.max(0, Math.min(UI_TUT_STEPS.length - 1, tutState.stepIdx));
    const step = UI_TUT_STEPS[idx];
    if (elTutTitle) elTutTitle.textContent = step.title;
    if (elTutStep) elTutStep.textContent = `${idx + 1} / ${UI_TUT_STEPS.length}`;
    if (elTutBody) elTutBody.innerHTML = step.body;
    if (elTutActionHint) {
      elTutActionHint.innerHTML = (!modalIntro.hidden && step.compactHint) ? step.compactHint : step.hint;
    }
    if (elTutPips) {
      elTutPips.setAttribute('aria-valuenow', String(idx + 1));
      const pips = elTutPips.children;
      for (let i = 0; i < pips.length; i++) {
        pips[i].className = tutState.done[i] ? 'done' : (i === idx ? 'active' : '');
      }
    }
    elTutCard.classList.toggle('tut-above-directive', !modalDirective.hidden && modalIntro.hidden);
    elTutCard.classList.toggle('tut-compact', !modalIntro.hidden);
    elTutCard.hidden = false;
  }

  function completeAllTutorialSteps() {
    tutState.completed = true;
    for (let i = 0; i < UI_TUT_STEPS.length; i++) tutState.done[i] = true;
    saveTutState();
    renderTutorialCard();
    audio.playInsightChime?.();
    engine.logEvent('Onboarding complete — press ? to open the Field Manual');
  }

  function updateTutorial(allowFlash = true) {
    if (tutState.hidden || tutState.completed) {
      renderTutorialCard();
      return;
    }
    // Capture camera anchor lazily ONLY after intro ends and Directive closes (immune to intro ease sweep)
    if (
      tutState.stepIdx === 1 &&
      !tutCamAnchor &&
      engine.phase !== 'intro' &&
      modalDirective.hidden &&
      Number.isFinite(renderer.targetLon)
    ) {
      tutCamAnchor = {
        lon: renderer.targetLon,
        lat: renderer.targetLat,
        yaw: renderer.targetYaw,
        tilt: renderer.targetTilt,
        zoom: renderer.targetZoom
      };
    }

    let advanced = false;
    if (isTutStepComplete(tutState.stepIdx)) {
      tutState.done[tutState.stepIdx] = true;
      let nextIdx = -1;
      for (let k = tutState.stepIdx + 1; k < UI_TUT_STEPS.length; k++) {
        if (tutState.done[k]) continue;
        if (isTutStepComplete(k)) {
          tutState.done[k] = true;
        } else {
          nextIdx = k;
          break;
        }
      }
      if (nextIdx === -1) {
        for (let k = 0; k < tutState.stepIdx; k++) {
          if (!tutState.done[k]) {
            nextIdx = k;
            break;
          }
        }
      }
      if (nextIdx === -1) {
        completeAllTutorialSteps();
        return;
      }
      tutState.stepIdx = nextIdx;
      if (nextIdx === 1 && !tutCamAnchor && engine.phase !== 'intro' && modalDirective.hidden && Number.isFinite(renderer.targetLon)) {
        tutCamAnchor = {
          lon: renderer.targetLon,
          lat: renderer.targetLat,
          yaw: renderer.targetYaw,
          tilt: renderer.targetTilt,
          zoom: renderer.targetZoom
        };
      }
      saveTutState();
      advanced = true;
    }

    renderTutorialCard();
    if (advanced && allowFlash) {
      flashTutCard();
      audio.playUiClick?.();
    }
  }

  function setGuideTab(tabKey) {
    const validKeys = elGuideTabs.map(t => t.dataset.guideTab);
    const activeKey = validKeys.includes(tabKey) ? tabKey : (validKeys[0] || 'controls');
    elGuideTabs.forEach(tab => {
      const isActive = tab.dataset.guideTab === activeKey;
      tab.setAttribute('aria-selected', String(isActive));
      tab.setAttribute('tabindex', isActive ? '0' : '-1');
    });
    elGuidePanels.forEach(panel => {
      panel.hidden = panel.dataset.guidePanel !== activeKey;
    });
    if (elGuidePanelsWrap) elGuidePanelsWrap.scrollTop = 0;
  }

  function openGuide(tabKey = 'controls') {
    if (!modalGuide) return;
    unlockAudio();
    closeRadial();
    closeChronicle();
    closeAudioPopover();
    setGuideTab(tabKey);
    const activeTab = elGuideTabs.find(t => t.getAttribute('aria-selected') === 'true') || null;
    openDialog(modalGuide, activeTab);
    renderTutorialCard();
    audio.playUiClick?.();
  }

  function closeGuide(silent = false) {
    if (!modalGuide || modalGuide.hidden) return;
    closeDialog(modalGuide);
    renderTutorialCard();
    if (!silent) audio.playUiClick?.();
  }

  function restartTutorial() {
    unlockAudio();
    try { localStorage.removeItem('nmb-tut-muted'); } catch (_) {}
    tutCamAnchor = null;
    tutCamMoved = false;
    tutPingLocked = false;
    tutLensToggled = false;
    tutChronicleOpened = false;
    tutIntroActed = false;
    tutBaseline = {
      windowNum: engine.windowNum,
      appliedCount: Array.isArray(engine.appliedCards) ? engine.appliedCards.length : 0
    };
    const dirDone = Boolean(engine.directiveLocked);
    tutState.done = UI_TUT_STEPS.map((_, i) => i === 0 && dirDone);
    tutState.stepIdx = dirDone ? 1 : 0;
    tutState.hidden = false;
    tutState.completed = false;
    saveTutState();
    closeGuide(true);
    if (tutState.stepIdx === 1 && engine.phase !== 'intro' && modalDirective.hidden && Number.isFinite(renderer.targetLon)) {
      tutCamAnchor = {
        lon: renderer.targetLon,
        lat: renderer.targetLat,
        yaw: renderer.targetYaw,
        tilt: renderer.targetTilt,
        zoom: renderer.targetZoom
      };
    }
    renderTutorialCard();
    flashTutCard();
    audio.playUiClick?.();
  }

  if (btnTutSkipStep) {
    btnTutSkipStep.addEventListener('click', () => {
      unlockAudio();
      tutState.done[tutState.stepIdx] = true;
      let nextIdx = -1;
      for (let k = tutState.stepIdx + 1; k < UI_TUT_STEPS.length; k++) {
        if (!tutState.done[k]) { nextIdx = k; break; }
      }
      if (nextIdx === -1) {
        for (let k = 0; k < tutState.stepIdx; k++) {
          if (!tutState.done[k]) { nextIdx = k; break; }
        }
      }
      if (nextIdx === -1) {
        completeAllTutorialSteps();
        return;
      }
      tutState.stepIdx = nextIdx;
      saveTutState();
      renderTutorialCard();
      flashTutCard();
      audio.playUiClick?.();
    });
  }
  if (btnTutHideAll) {
    btnTutHideAll.addEventListener('click', () => {
      unlockAudio();
      tutState.hidden = true;
      saveTutState();
      renderTutorialCard();
      audio.playUiClick?.();
    });
  }
  if (btnTutOpenGuide) {
    btnTutOpenGuide.addEventListener('click', () => {
      const tab = UI_TUT_STEPS[tutState.stepIdx]?.guideTab || 'controls';
      openGuide(tab);
    });
  }

  elGuideTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      unlockAudio();
      setGuideTab(tab.dataset.guideTab);
      audio.playUiClick?.();
    });
  });
  if (elGuideTabList) {
    elGuideTabList.addEventListener('keydown', (e) => {
      const curIdx = elGuideTabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
      if (curIdx < 0) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % elGuideTabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + elGuideTabs.length) % elGuideTabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = elGuideTabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        unlockAudio();
        const nextTab = elGuideTabs[nextIdx];
        setGuideTab(nextTab.dataset.guideTab);
        nextTab.focus();
        audio.playUiClick?.();
      }
    });
  }
  if (btnCloseGuide) btnCloseGuide.addEventListener('click', () => closeGuide(false));
  if (btnGuideDone) btnGuideDone.addEventListener('click', () => closeGuide(false));
  if (btnRestartTut) btnRestartTut.addEventListener('click', restartTutorial);
  if (modalGuide) {
    modalGuide.addEventListener('click', (e) => {
      if (e.target === modalGuide) closeGuide(false);
    });
  }
  document.getElementById('btnTutorial').addEventListener('click', () => {
    if (modalGuide && !modalGuide.hidden) closeGuide(false);
    else openGuide('controls');
  });

  // Radial helpers
  function closeRadial() {
    radialOpen = false;
    radialSubMode = null;
    radialEl.classList.remove('open');
    radialEl.setAttribute('aria-hidden', 'true');
    radialLensSub.hidden = true;
    radialOverrideSub.hidden = true;
    radialEl.querySelector('[data-rad="lenses"]').setAttribute('aria-pressed', 'false');
    radialEl.querySelector('[data-rad="overrides"]').setAttribute('aria-pressed', 'false');
  }

  function syncRadialFocus() {
    const spec = GAME.delegation.tiers[dialedTier] || GAME.delegation.tiers[2];
    const cd = engine.getPingCooldown();
    const arcFrac = (dialedTier + 1) / 3;
    const circ = 301.59;
    radialArc.setAttribute('stroke', cd > 0.05 ? '#8e98a6' : spec.color);
    radialArc.setAttribute('stroke-dashoffset', (circ * (1 - arcFrac)).toFixed(2));
    radialFocusNum.textContent = spec.label;
    radialFocusNum.style.color = cd > 0.05 ? 'var(--mist-quiet)' : spec.color;
    if (radialFocusLbl) {
      radialFocusLbl.textContent = cd > 0.05
        ? `Cooldown ${cd.toFixed(1)}s · ${engine.pings.length}/3`
        : `Scroll · Lock · ${engine.pings.length}/3`;
    }
  }

  function lockDialedPing() {
    unlockAudio();
    if (engine.getPingCooldown() > 0.05) {
      audio.playCooldownDeny();
      syncRadialFocus();
      return false;
    }
    m25Hud?.recordInput('ping', radialWorld.x, radialWorld.y, dialedTier);
    const ping = engine.placePriorityPing(radialWorld.x, radialWorld.y, dialedTier);
    if (ping) {
      audio.playPingLock(dialedTier);
      tutPingLocked = true;
      closeRadial();
      updateTutorial(true);
      return true;
    }
    return false;
  }

  function getDisclosureState() {
    const hasExplorer = Boolean(
      (engine._catCounts && engine._catCounts[1] > 0) ||
      engine.windowNum >= 2 ||
      (typeof engine.getExploredPct === 'function' && engine.getExploredPct() > 1.5) ||
      renderer.lensAttention ||
      renderer.lensResources ||
      renderer.lensTerritory
    );
    const hasDoctrine = Boolean(
      engine.windowNum >= 2 ||
      engine.firstMiracleSeen ||
      engine.miraclePrompt ||
      (engine.resources && engine.resources.exotic >= 1)
    );
    const hasMemory = Boolean(
      (engine.volatileBuffer && engine.volatileBuffer.length > 0) ||
      (engine.archivedBlueprints && engine.archivedBlueprints.length > 0) ||
      (engine.activeTrials && engine.activeTrials.length > 0) ||
      (engine.appliedCards && engine.appliedCards.length > 0) ||
      engine.windowNum >= 2
    );
    const hasBuild = Boolean(
      (engine.appliedCards && engine.appliedCards.length > 0) ||
      engine.windowNum >= 2
    );
    return { hasExplorer, hasDoctrine, hasMemory, hasBuild };
  }

  function applyDisclosure() {
    const d = getDisclosureState();
    if (elExplored) elExplored.hidden = !d.hasExplorer;
    if (elCrust) elCrust.hidden = !d.hasExplorer;
    if (radBtnLenses) radBtnLenses.hidden = !d.hasExplorer;
    if (radBtnOverrides) radBtnOverrides.hidden = !d.hasDoctrine;
    if (!d.hasExplorer && radialSubMode === 'lenses') {
      radialSubMode = null;
      radialLensSub.hidden = true;
    }
    if (!d.hasDoctrine && radialSubMode === 'overrides') {
      radialSubMode = null;
      radialOverrideSub.hidden = true;
    }
    if (chronicleOpen && chronicleTarget.type === 'player') {
      railDocSec.hidden = !d.hasDoctrine;
      railMemSec.hidden = !d.hasMemory;
      if (railBuildSec) railBuildSec.hidden = !d.hasBuild;
    }
    return d;
  }

  const overrideBtnMap = new Map();
  // One radial sub-item row (name + status, meta, cost); onPick returns true when the action happened.
  function makeOverrideRow(key, name, meta, cost, onPick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sub-item';
    const row = document.createElement('span');
    row.className = 'sub-row';
    const nameEl = document.createElement('span');
    nameEl.textContent = name;
    const statusEl = document.createElement('span');
    statusEl.className = 'num';
    row.appendChild(nameEl);
    row.appendChild(statusEl);
    const metaEl = document.createElement('span');
    metaEl.className = 'sub-meta';
    metaEl.textContent = meta;
    const costEl = document.createElement('span');
    costEl.className = 'sub-cost';
    costEl.textContent = cost;
    b.appendChild(row);
    b.appendChild(metaEl);
    b.appendChild(costEl);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      if (onPick()) {
        audio.playOverrideActivate?.();
        renderRadialOverrides();
      } else {
        audio.playCooldownDeny?.();
      }
    });
    radialOverrideSub.appendChild(b);
    const rec = { btn: b, statusEl, metaEl, costEl };
    overrideBtnMap.set(key, rec);
    return rec;
  }

  // M2.5 S2 player-core entries (R46: 2 Strategic Overrides + Focal Coherence + Quorum Call + Avatar + Chains)
  const M25_RADIAL = [
    { id: 'm25:fc', name: 'Focal Coherence', meta: 'Gaze circle: faster, truer replication inside',
      pick: () => { m25Hud?.recordInput('focal', radialWorld.x, radialWorld.y); return engine.toggleFocalCoherence(radialWorld.x, radialWorld.y); } },
    { id: 'm25:quorum', name: 'Quorum Call', meta: 'Nearby probes assemble one higher-tier probe here',
      pick: () => { m25Hud?.recordInput('quorum', radialWorld.x, radialWorld.y); return engine.openQuorumCall(radialWorld.x, radialWorld.y) >= 0; } },
    { id: 'm25:avatar', name: 'Manifest Avatar', meta: '',
      pick: () => { m25Hud?.recordInput('manifestAvatar', radialWorld.x, radialWorld.y); return engine.manifestAvatar(radialWorld.x, radialWorld.y) >= 0; } },
    { id: 'm25:reabsorb', name: 'Reabsorb Avatar', meta: 'Avatar returns to the hivemind and frees its Memory',
      pick: () => { m25Hud?.recordInput('reabsorbAvatar'); return Boolean(engine.reabsorbPlayerAvatar()); } },
    { id: 'm25:avstance', name: 'Avatar Stance', meta: 'Cycle Avatar stance: Anchor, Patrol, or Follow',
      pick: () => { return engine.cyclePlayerAvatarStance() >= 0; } },
    { id: 'm25:chain', name: 'Living Chain', meta: 'Probes climb from the nearest bivouac toward orbit',
      pick: () => { m25Hud?.recordInput('livingChain', radialWorld.x, radialWorld.y); return engine.growLivingChain(radialWorld.x, radialWorld.y) >= 0; } },
    { id: 'm25:sling', name: 'Whip-Sling', meta: 'The longest chain flings its top links into orbit',
      pick: () => { m25Hud?.recordInput('whipSling'); return engine.triggerPlayerWhipSling(); } }
  ];
  const AV_STANCE_NAMES = ['Anchor', 'Patrol', 'Follow'];
  // R49 hover-ring preview: recomputed when the menu point moves or once per second of sim ticks
  let avPreview = null;
  let avPreviewX = NaN;
  let avPreviewY = NaN;
  let avPreviewTick = -1;
  function getAvatarPreview() {
    const tick = engine.m25 ? (engine.m25.tick | 0) : 0;
    if (!avPreview || avPreviewX !== radialWorld.x || avPreviewY !== radialWorld.y || tick - avPreviewTick >= 10 || tick < avPreviewTick) {
      avPreview = engine.previewAvatarImprint(radialWorld.x, radialWorld.y);
      avPreviewX = radialWorld.x;
      avPreviewY = radialWorld.y;
      avPreviewTick = tick;
    }
    return avPreview;
  }

  function renderM25RadialEntries() {
    const st = engine.getM25PlayerStatus();
    if (!st) return;
    const cfg = GAME.m25Config;
    const inAcc = engine.phase === 'accumulation';
    for (const it of M25_RADIAL) {
      const rec = overrideBtnMap.get(it.id) || makeOverrideRow(it.id, it.name, it.meta, '', it.pick);
      let status = '';
      let cost = '';
      let disabled = !inAcc;
      let on = false;
      let short = false;
      if (it.id === 'm25:fc') {
        on = st.fcActive === 1;
        status = `Q ${st.fcQ}`;
        cost = on ? `${st.fcUpkeep.toFixed(2)} Energy/s · pick to release` : `${st.fcFee.toFixed(1)} Energy · ${st.fcUpkeep.toFixed(2)} Energy/s`;
        short = !on && (st.fcQ === 0 || engine.energy < st.fcFee);
        disabled = disabled || short;
      } else if (it.id === 'm25:quorum') {
        on = st.asmOpen > 0;
        status = `${st.asmOpen} open · ${st.asmSeeds} seeds`;
        let canTier = false;
        for (let t = 5; t >= 2 && !canTier; t--) canTier = engine._canAffordRepTier(t - 1);
        const seedHere = engine.hasPlayerSeedAt(radialWorld.x, radialWorld.y);
        short = !canTier && !seedHere;
        cost = seedHere ? 'Resume the Seed here · no new cost'
          : (short ? 'Needs the alloys for an MK-II or higher probe' : 'Best affordable MK tier · cost held until done');
        disabled = disabled || short;
      } else if (it.id === 'm25:avatar') {
        const pv = getAvatarPreview();
        on = st.avAlive === 1 || st.asmAvatarPending === 1;
        status = st.avAlive ? AVATAR_ASPECTS[st.avAspect].name : `${pv.aspect.name} ${Math.round(pv.share * 100)}%`;
        rec.metaEl.textContent = st.avAlive ? 'Avatar lives' : (st.asmAvatarPending ? 'Choir convening' : 'Aspect at this site');
        cost = `${cfg.avatarCostExotic} Exotic · ${cfg.avatarCostNevenite} Nevenite · ${st.avLock} Memory`;
        const freeMem = engine.getEffectiveCapacity() - engine.getArchiveUsed();
        short = (engine.resources?.exotic || 0) < cfg.avatarCostExotic || (engine.resources?.nevenite || 0) < cfg.avatarCostNevenite
          || freeMem < st.avLock || st.avCooldown === 1;
        disabled = disabled || on || short;
      } else if (it.id === 'm25:reabsorb') {
        status = st.avAlive ? AVATAR_ASPECTS[st.avAspect].name : 'none';
        cost = st.avAlive ? `Frees ${st.avLock} Memory` : 'No Avatar';
        disabled = !st.avAlive;
      } else if (it.id === 'm25:avstance') {
        const stName = AV_STANCE_NAMES[st.avStance | 0] || 'Anchor';
        on = st.avAlive === 1 && (st.avStance | 0) > 0;
        status = st.avAlive ? stName : 'none';
        cost = st.avAlive ? 'Select to cycle Anchor / Patrol / Follow' : 'No Avatar';
        disabled = !inAcc || !st.avAlive;
      } else if (it.id === 'm25:chain') {
        on = st.chains > 0;
        status = `${st.chainLinks} links`;
        cost = engine.lowOrbitUnlocked ? 'Anchor: bivouac within 0.12' : 'Needs Low-Orbit unlock';
        short = !engine.lowOrbitUnlocked;
        disabled = disabled || short || st.chains >= 2;
      } else if (it.id === 'm25:sling') {
        on = st.slingCharging === 1;
        status = st.slingCd > 0 ? `${Math.ceil(st.slingCd)}s cd` : `${st.chainLinks}/${st.slingMin}`;
        cost = 'Chain loses the launched links';
        short = st.chainLinks < st.slingMin;
        disabled = disabled || on || short || st.slingCd > 0;
      }
      rec.btn.disabled = disabled;
      rec.btn.setAttribute('aria-pressed', String(on));
      rec.statusEl.textContent = status;
      rec.statusEl.style.color = on ? 'var(--solar)' : (short ? 'var(--rose)' : 'var(--mist-quiet)');
      rec.costEl.textContent = cost;
    }
  }

  function renderRadialOverrides() {
    const m25Menu = Boolean(engine.m25 && engine.m25.enabled && GAME.m25x.presence);
    for (const g of GAME.overrides) {
      if (m25Menu && !isOverrideAllowedM25(g.id)) continue; // R46: 3 flat Overrides retired under M2.5
      const active = engine.activeGambits[g.id] || 0;
      const cd = engine.gambitCooldowns[g.id] || 0;
      const exoNeed = g.exoticCost || 0;
      const canAfford = !exoNeed || (engine.resources?.exotic || 0) >= exoNeed;
      const rec = overrideBtnMap.get(g.id) || makeOverrideRow(g.id, g.name, g.upside,
        exoNeed > 0 ? `${exoNeed} Exotic · ${g.downside}` : g.downside, () => { m25Hud?.recordInput('gambit', g.id); return engine.activateGambit(g.id); });
      rec.btn.disabled = engine.phase !== 'accumulation' || active > 0 || cd > 0 || !canAfford;
      rec.btn.setAttribute('aria-pressed', String(active > 0));
      const status = active > 0
        ? `${Math.ceil(active)}s`
        : (cd > 0 ? `${Math.ceil(cd)}s cd` : (canAfford ? `${g.duration}s` : `${exoNeed} Exotic`));
      rec.statusEl.textContent = status;
      rec.statusEl.style.color = active > 0 ? 'var(--solar)' : (canAfford ? 'var(--mist-quiet)' : 'var(--rose)');
    }
    // R23: Active Vortex Lure radial action when unlocked
    const lureUnlocked = Boolean(engine.mods && engine.mods.vortexLure);
    const lureRec = overrideBtnMap.get('r23:vortex_lure') || (lureUnlocked ? makeOverrideRow(
      'r23:vortex_lure', 'Vortex Lure', 'Pull nearby rival probes into a 12 s spiral', '30 s cooldown',
      () => engine.castVortexLure(radialWorld.x, radialWorld.y, 0) >= 0
    ) : null);
    if (lureRec) {
      lureRec.btn.hidden = !lureUnlocked;
      if (lureUnlocked) {
        const lureCd = engine.m2?.swarm?.lureCooldown || 0;
        lureRec.btn.disabled = engine.phase !== 'accumulation' || lureCd > 0.01;
        lureRec.btn.setAttribute('aria-pressed', 'false');
        lureRec.statusEl.textContent = lureCd > 0.01 ? `${Math.ceil(lureCd)}s cd` : 'Ready (12s)';
        lureRec.statusEl.style.color = lureCd > 0.01 ? 'var(--mist-quiet)' : 'var(--solar)';
      }
    }
    // R26: Manual Quarantine Smelter upgrade when clicking near an un-upgraded player Field Cache
    let nearCacheIdx = -1;
    let nearCacheD2 = 0.0144; // 0.12 world units
    if (engine.caches && engine.caches.length > 0) {
      for (let c = 0; c < engine.caches.length; c++) {
        const ca = engine.caches[c];
        if (!ca || ca.isQuarantine) continue;
        let dx = ca.x - radialWorld.x;
        if (dx > 1.0) dx -= 2.0;
        else if (dx < -1.0) dx += 2.0;
        const dy = ca.y - radialWorld.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < nearCacheD2) { nearCacheD2 = d2; nearCacheIdx = c; }
      }
    }
    const qRec = overrideBtnMap.get('r26:quarantine') || (nearCacheIdx >= 0 ? makeOverrideRow(
      'r26:quarantine', 'Quarantine Smelter', 'Upgrade this Field Cache for safe 0.5x salvage', '12 Common · 4 Uncommon',
      () => {
        let bestIdx = -1, bestD2 = 0.0144;
        for (let c = 0; c < (engine.caches?.length || 0); c++) {
          const ca = engine.caches[c];
          if (!ca || ca.isQuarantine) continue;
          let dx = ca.x - radialWorld.x;
          if (dx > 1.0) dx -= 2.0;
          else if (dx < -1.0) dx += 2.0;
          const dy = ca.y - radialWorld.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; bestIdx = c; }
        }
        return bestIdx >= 0 && engine.upgradeCacheToQuarantine(bestIdx);
      }
    ) : null);
    if (qRec) {
      qRec.btn.hidden = nearCacheIdx < 0;
      if (nearCacheIdx >= 0) {
        const canQ = (engine.resources?.common || 0) >= 12 && (engine.resources?.uncommon || 0) >= 4;
        qRec.btn.disabled = engine.phase !== 'accumulation' || !canQ;
        qRec.btn.setAttribute('aria-pressed', 'false');
        qRec.statusEl.textContent = canQ ? 'Upgrade' : '12C · 4U';
        qRec.statusEl.style.color = canQ ? 'var(--solar)' : 'var(--rose)';
      }
    }
    if (m25Menu) renderM25RadialEntries();

    // Phase C (R97 / R105): Modular Heliostat placement (W3+) & Signal Spoof (W4+) when M4 is enabled (progressive disclosure)
    const m4On = Boolean(engine.m4 && engine.m4.enabled);
    const helioUnlocked = m4On && Boolean(progressiveDisclosureStage(engine.windowNum || 1).modularRelays);
    const helioRec = overrideBtnMap.get('m4:heliostat') || (helioUnlocked ? makeOverrideRow(
      'm4:heliostat', 'Place Heliostat', 'Mirror sunlight from a sunlit site toward your Core', 'Sunlit site · relays solar beam to Core',
      () => {
        if (!engine.m4?.enabled || !progressiveDisclosureStage(engine.windowNum || 1).modularRelays) return false;
        const flux = getFluxAtWorld(engine, radialWorld.x, radialWorld.y);
        if (flux <= 0.05) return false;
        const core = engine.bivouacs?.[0] || { x: radialWorld.x, y: radialWorld.y };
        try {
          placeHeliostat(engine, {
            faction: 0,
            sourceSunlit: true,
            sector: worldToFluxSector(radialWorld.x, radialWorld.y),
            targetSector: worldToFluxSector(core.x, core.y),
            x: radialWorld.x,
            y: radialWorld.y,
            targetX: core.x,
            targetY: core.y
          });
          return true;
        } catch {
          return false;
        }
      }
    ) : null);
    if (helioRec) {
      helioRec.btn.hidden = !helioUnlocked;
      if (helioUnlocked) {
        const relays = Array.isArray(engine.m4.modularRelays) ? engine.m4.modularRelays : [];
        let activeHelios = 0;
        for (let i = 0; i < relays.length; i++) {
          const r = relays[i];
          if (r && !r.destroyed && r.module === 'heliostat mirror' && r.faction === 0) activeHelios++;
        }
        const cap = GAME.m4Config?.maxHeliostatsPerFaction ?? 8;
        const sunlit = getFluxAtWorld(engine, radialWorld.x, radialWorld.y) > 0.05;
        helioRec.btn.disabled = engine.phase !== 'accumulation' || activeHelios >= cap || !sunlit;
        helioRec.btn.setAttribute('aria-pressed', 'false');
        helioRec.statusEl.textContent = sunlit ? `${activeHelios}/${cap}` : 'Nightside';
        helioRec.statusEl.style.color = (activeHelios >= cap || !sunlit) ? 'var(--mist-quiet)' : 'var(--solar)';
        helioRec.costEl.textContent = sunlit ? `Cap ${cap} · relays solar beam to Core` : 'Select a sunlit site';
      }
    }

    const spoofUnlocked = m4On && isSignalSpoofUnlocked(engine);
    const spoofRec = overrideBtnMap.get('m4:spoof') || (spoofUnlocked ? makeOverrideRow(
      'm4:spoof', 'Signal Spoof', 'Broadcast a false Orientation and Scale to rival scouts', '1/window · masks Orientation & Scale',
      () => {
        if (!engine.m4?.enabled || !isSignalSpoofUnlocked(engine) || spoofUsesLeft(engine, 0) <= 0) return false;
        const dirs = ['collection', 'expansion', 'aggression', 'consolidation'];
        const curDir = engine.windowDirective || 'collection';
        const idx = dirs.indexOf(curDir);
        const shownDirection = dirs[(idx >= 0 ? idx + 1 : 0) % dirs.length];
        const curScale = engine.m4.swarmScale || 'swarm';
        const shownScale = curScale === 'swarm' ? 'condensed' : 'swarm';
        const res = activateSignalSpoof(engine, 0, { shownDirection, shownScale });
        return Boolean(res && res.ok);
      }
    ) : null);
    if (spoofRec) {
      spoofRec.btn.hidden = !spoofUnlocked;
      if (spoofUnlocked) {
        const usesLeft = spoofUsesLeft(engine, 0);
        const activeSpoof = engine.m4.activeSpoofs?.[0] || null;
        spoofRec.btn.disabled = engine.phase !== 'accumulation' || usesLeft <= 0;
        spoofRec.btn.setAttribute('aria-pressed', String(Boolean(activeSpoof)));
        spoofRec.statusEl.textContent = activeSpoof ? `Spoofing ${activeSpoof.shownDirection}` : `${usesLeft}/1 left`;
        spoofRec.statusEl.style.color = activeSpoof ? 'var(--solar)' : (usesLeft <= 0 ? 'var(--mist-quiet)' : 'var(--solar)');
        spoofRec.costEl.textContent = activeSpoof ? 'Pierced at 85% rival intel or contact' : '1/window · masks Orientation & Scale';
      }
    }
  }

  function openRadialAt(clientX, clientY) {
    if (engine.phase !== 'accumulation') return;
    closeAudioPopover();
    const rect = canvas.getBoundingClientRect();
    const hitRes = renderer.screenToWorld(clientX - rect.left, clientY - rect.top);
    if (!hitRes || !hitRes.hit) {
      audio.playCooldownDeny?.();
      renderer.flashInvalidPing?.();
      return;
    }
    radialWorld = hitRes;
    const margin = 148;
    const rx = Math.max(margin, Math.min(window.innerWidth - margin, clientX));
    const ry = Math.max(margin, Math.min(window.innerHeight - margin, clientY));
    radialEl.style.left = `${rx}px`;
    radialEl.style.top = `${ry}px`;
    radialOpen = true;
    radialSubMode = null;
    radialLensSub.hidden = true;
    radialOverrideSub.hidden = true;
    applyDisclosure();
    radialEl.classList.add('open');
    radialEl.setAttribute('aria-hidden', 'false');
    syncRadialFocus();
  }

  if (radialCenterBtn) {
    radialCenterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      lockDialedPing();
    });
  }

  radialEl.querySelectorAll('.radial-node').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudio();
      const act = btn.getAttribute('data-rad');
      const rx = parseFloat(radialEl.style.left) || (window.innerWidth * 0.5);
      if (act === 'lock-ping') {
        lockDialedPing();
      } else if (act === 'clear-ping') {
        m25Hud?.recordInput('clearPing', radialWorld.x, radialWorld.y);
        if (engine.removePingAt(radialWorld.x, radialWorld.y)) {
          audio.playPingDial(0);
        }
        syncRadialFocus();
      } else if (act === 'lenses') {
        radialSubMode = radialSubMode === 'lenses' ? null : 'lenses';
        const flipLeft = rx + 392 > window.innerWidth - 12;
        radialLensSub.classList.toggle('sub-left', flipLeft);
        radialLensSub.classList.toggle('sub-right', !flipLeft);
        radialLensSub.hidden = radialSubMode !== 'lenses';
        radialOverrideSub.hidden = true;
        btn.setAttribute('aria-pressed', String(radialSubMode === 'lenses'));
        radialEl.querySelector('[data-rad="overrides"]').setAttribute('aria-pressed', 'false');
        audio.playUiClick?.();
      } else if (act === 'overrides') {
        radialSubMode = radialSubMode === 'overrides' ? null : 'overrides';
        const flipRight = rx - 392 < 12;
        radialOverrideSub.classList.toggle('sub-right', flipRight);
        radialOverrideSub.classList.toggle('sub-left', !flipRight);
        radialOverrideSub.hidden = radialSubMode !== 'overrides';
        radialLensSub.hidden = true;
        btn.setAttribute('aria-pressed', String(radialSubMode === 'overrides'));
        radialEl.querySelector('[data-rad="lenses"]').setAttribute('aria-pressed', 'false');
        if (radialSubMode === 'overrides') renderRadialOverrides();
        audio.playUiClick?.();
      }
    });
  });

  // Lens buttons
  const btnLensAttn = document.getElementById('btnLensAttn');
  const btnLensRes = document.getElementById('btnLensRes');
  const btnLensTerr = document.getElementById('btnLensTerr');
  function syncLenses() {
    btnLensAttn.setAttribute('aria-pressed', String(renderer.lensAttention));
    btnLensRes.setAttribute('aria-pressed', String(renderer.lensResources));
    btnLensTerr.setAttribute('aria-pressed', String(renderer.lensTerritory));
  }
  btnLensAttn.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockAudio();
    renderer.lensAttention = !renderer.lensAttention;
    syncLenses();
    audio.playUiClick?.();
    tutLensToggled = true;
    updateTutorial(true);
  });
  btnLensRes.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockAudio();
    renderer.lensResources = !renderer.lensResources;
    syncLenses();
    audio.playUiClick?.();
    tutLensToggled = true;
    updateTutorial(true);
  });
  btnLensTerr.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockAudio();
    renderer.lensTerritory = !renderer.lensTerritory;
    syncLenses();
    audio.playUiClick?.();
    tutLensToggled = true;
    updateTutorial(true);
  });

  // Core Chronicle Rail helpers
  function openChronicle(target = { type: 'player' }) {
    closeRadial();
    closeAudioPopover();
    chronicleTarget = target;
    chronicleOpen = true;
    chronicleRail.classList.add('open');
    renderChronicle();
    tutChronicleOpened = true;
    updateTutorial(true);
  }
  function closeChronicle() {
    chronicleOpen = false;
    chronicleRail.classList.remove('open');
  }
  function renderChronicle() {
    if (!chronicleOpen) return;
    const isPlayer = chronicleTarget.type === 'player';
    const disc = getDisclosureState();
    railDocSec.hidden = !isPlayer || !disc.hasDoctrine;
    railMemSec.hidden = !isPlayer || !disc.hasMemory;
    if (railBuildSec) railBuildSec.hidden = !isPlayer || !disc.hasBuild;

    let name = '', sub = '', drives = null, chron = [];
    if (isPlayer) {
      const sp = engine.playerSpecies || GAME.species[0];
      name = sp.name;
      sub = `${sp.epithet} · ${engine.playerPersonality}`;
      drives = engine.playerDrives || { hunger: 45, caution: 25, plasticity: 40 };
      chron = engine.playerChronicle || [];
      // Memory & Blueprints section
      const cap = engine.getEffectiveCapacity ? engine.getEffectiveCapacity() : 100;
      const used = engine.getArchiveUsed ? engine.getArchiveUsed() : 0;
      const frag = Math.round(engine.fragmentationMemory || 0);
      const coreCnt = engine.archivedBlueprints.length;
      const maxCore = GAME.memory?.maxCoreBlueprints || 12;
      const schemaCnt = engine.m2?.passiveSchemas ? engine.m2.passiveSchemas.length : 0;
      const schemaCap = engine.getSchemaCap ? engine.getSchemaCap() : (4 + (engine.hivemindLevel || 1));
      elMemStats.textContent = `Memory ${used} / ${cap}${frag > 0 ? ` (${frag} frag)` : ''} · Core ${coreCnt}/${maxCore} · Schemas ${schemaCnt}/${schemaCap} · L${engine.hivemindLevel}`;
      if (elM4AttrStats) {
        if (engine.m4?.enabled && m25Hud?.getM4Attribution) {
          const attr = m25Hud.getM4Attribution(engine);
          const fmtAttr = (arr) => arr.length
            ? arr.map((s) => `${s.name} ${s.value >= 0 ? '+' : ''}${Math.round(s.value * 100)}%`).join(' · ')
            : 'Baseline';
          elM4AttrStats.textContent = `Drift: ${fmtAttr(attr.drift)} | Fidelity: ${fmtAttr(attr.fidelity)}`;
          elM4AttrStats.hidden = false;
        } else {
          elM4AttrStats.textContent = '';
          elM4AttrStats.hidden = true;
        }
      }
      const bpLines = [];
      for (const bp of engine.activeTrials) {
        const diagPct = Math.min(100, Math.max(0, Math.round((bp.diagProgress || 0) * 100)));
        const effStr = `${(bp.efficiency || 1.0).toFixed(2)}× eff`;
        const anomPct = Math.round((bp.anomalyDelta || 0) * 100);
        const anomStr = `${anomPct >= 0 ? '+' : ''}${anomPct}% anom`;
        const statusStr = bp.diagnosed
          ? (bp.flawed ? `Flawed (${effStr}, ${anomStr})` : `Validated (${effStr}, ${anomStr})`)
          : `Field trial · ${effStr} · ${anomStr}`;
        bpLines.push(`<div class="chron-item">
          <div class="chron-top"><span>Trial: ${UI_escapeHtml(bp.name)}</span><span class="num" style="color:var(--solar);">${diagPct}%</span></div>
          <span class="chron-reason">${UI_escapeHtml(statusStr)}</span>
          <button type="button" class="chron-discard-btn" data-discard-trial="${UI_escapeHtml(bp.id)}">Discard (+14 XP)</button>
        </div>`);
      }
      const canUnslot = engine.phase === 'introspection' && (engine.m2?.swapsUsedThisIntrospection || 0) < 1;
      for (const bp of engine.archivedBlueprints.slice(-6)) {
        const unslotBtn = canUnslot
          ? `<button type="button" class="unslot-btn" data-unslot-bp="${UI_escapeHtml(bp.id)}">Unslot (20% frag)</button>`
          : '';
        bpLines.push(`<div class="chron-item"><div class="chron-top"><span>${UI_escapeHtml(bp.name)}</span><span class="num" style="color:var(--seaglass);">${bp.cost} Cap</span></div><span class="chron-reason">${UI_escapeHtml(bp.origin || bp.bpType || 'Core')} · ${(bp.efficiency || 1.15).toFixed(2)}× output</span>${unslotBtn}</div>`);
      }
      if (engine.m2?.passiveSchemas && engine.m2.passiveSchemas.length > 0) {
        for (const sc of engine.m2.passiveSchemas.slice(-4)) {
          bpLines.push(`<div class="chron-item"><div class="chron-top"><span>${UI_escapeHtml(sc.title)} ${toRoman(sc.rank || 1)}</span><span class="num" style="color:var(--mist);">0 Cap</span></div><span class="chron-reason">Passive Schema · ${UI_escapeHtml(sc.tag || 'Schema')}</span></div>`);
        }
      }
      elBpList.innerHTML = bpLines.length ? bpLines.join('') : '<div class="chron-item"><span class="chron-reason">No archived blueprints yet. Select blueprints during Introspection.</span></div>';

      // Active build deck list
      const applied = Array.isArray(engine.appliedCards) ? engine.appliedCards : [];
      if (elActiveBuildCount) {
        elActiveBuildCount.textContent = `${applied.length} ${applied.length === 1 ? 'card' : 'cards'}`;
      }
      if (elActiveBuildList) {
        if (!applied.length) {
          elActiveBuildList.innerHTML = '<div class="chron-item"><span class="chron-reason">No active build cards yet. Draft cards during Introspection.</span></div>';
        } else {
          const grouped = [];
          const seenMap = new Map();
          for (let i = applied.length - 1; i >= 0; i--) {
            const entry = applied[i];
            if (!entry) continue;
            const key = entry.id || entry.title || `card_${i}`;
            const existing = seenMap.get(key);
            if (existing) {
              existing.count++;
            } else {
              const rec = { entry, count: 1 };
              seenMap.set(key, rec);
              grouped.push(rec);
            }
          }
          elActiveBuildList.innerHTML = grouped.map(({ entry, count }) => {
            const ref = entry.id ? UI_CARD_INDEX.get(entry.id) : null;
            const rarity = UI_normalizeRarity(entry, ref);
            const raritySlug = UI_RARITY_META[rarity] || 'core';
            const poolKey = entry.pool || ref?.pool || 'core';
            const poolLbl = UI_POOL_LABELS[poolKey] || 'Core';
            const tagLbl = entry.tag || ref?.bpType || ref?.tag || poolLbl;
            const title = entry.title || ref?.title || entry.id || 'Optimization';
            const isUnique = Boolean(entry.unique ?? ref?.unique);
            const emblem = UI_cardEmblemSvg({ bpType: ref?.bpType || (tagLbl === 'Volatile' ? 'Volatile' : ''), tag: tagLbl }, poolKey, 14);
            const stackHtml = count > 1 ? `<span class="num build-stack">×${count}</span>` : '';
            const uniqueHtml = isUnique ? '<span class="unique-pip">UNIQUE</span>' : '';
            return `<div class="chron-item">
              <div class="build-item-head">
                <span class="build-item-title"><span class="card-emblem-mini" aria-hidden="true">${emblem}</span><span>${UI_escapeHtml(title)}</span>${stackHtml}</span>
                <span class="rarity-badge rarity-${raritySlug}">${UI_escapeHtml(rarity)}</span>
              </div>
              <div class="build-item-meta">
                <span>${UI_escapeHtml(poolLbl)} · ${UI_escapeHtml(tagLbl)}</span>
                ${uniqueHtml}
              </div>
            </div>`;
          }).join('');
        }
      }
    } else {
      const rv = chronicleTarget.rival;
      const sp = rv.species || rv.archetype;
      const isLive = typeof engine.isLiveVisible === 'function' ? engine.isLiveVisible(rv.x, rv.y) : true;
      const ls = (!isLive && rv.lastSeen) ? rv.lastSeen : null;
      const persKey = ls ? ls.personality : rv.personality;
      const pLbl = GAME.personalities[persKey]?.label || persKey;
      const corePct = ls
        ? ls.hpPct
        : Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp || 280)) * 100)));
      const rvProbes = Math.round(ls ? (ls.probes || 0) : (rv.probes || 0));
      name = rv.name;
      sub = ls
        ? `${sp.epithet || sp.name} · ${pLbl} · Core ${corePct}% · ${rvProbes.toLocaleString()} probes · Last seen Window ${toRoman(ls.windowNum || 1)}`
        : `${sp.epithet || sp.name} · ${pLbl} · Core ${corePct}% · ${rvProbes.toLocaleString()} probes`;
      drives = (ls && ls.drives) ? ls.drives : (rv.drives || { hunger: 50, caution: 40, plasticity: 45 });
      chron = (ls && Array.isArray(ls.chronicle)) ? ls.chronicle : (rv.chronicle || []);
    }

    elChronName.textContent = name;
    elChronSub.textContent = sub;
    const hVal = Math.round(drives.hunger ?? drives.voracity ?? 45);
    const cVal = Math.round(drives.caution ?? drives.paranoia ?? 25);
    const pVal = Math.round(drives.plasticity ?? 40);
    let exhRatio = 0;
    if (chronicleTarget.type === 'player') {
      exhRatio = engine.exhaustion || 0;
    } else if (chronicleTarget.rival) {
      const rv = chronicleTarget.rival;
      const isLive = typeof engine.isLiveVisible === 'function' ? engine.isLiveVisible(rv.x, rv.y) : true;
      const ls = (!isLive && rv.lastSeen) ? rv.lastSeen : null;
      exhRatio = ls ? (ls.exhaustion || 0) : (rv.exhaustion || 0);
    }
    const exhPct = Math.max(0, Math.min(100, Math.round(exhRatio * 100)));
    document.getElementById('drvHungerVal').textContent = `${hVal}%`;
    document.getElementById('drvHungerBar').style.width = `${hVal}%`;
    document.getElementById('drvCautionVal').textContent = `${cVal}%`;
    document.getElementById('drvCautionBar').style.width = `${cVal}%`;
    document.getElementById('drvPlastVal').textContent = `${pVal}%`;
    document.getElementById('drvPlastBar').style.width = `${pVal}%`;
    const elExhVal = document.getElementById('drvExhaustVal');
    const elExhBar = document.getElementById('drvExhaustBar');
    if (elExhVal) elExhVal.textContent = `${exhPct}%`;
    if (elExhBar) elExhBar.style.width = `${exhPct}%`;

    elChronLog.innerHTML = chron.slice(0, 8).map(c =>
      `<div class="chron-item"><div class="chron-top"><span style="color:var(--solar);">${UI_escapeHtml(c.delta)}</span><span class="num" style="color:var(--mist-quiet);">W${c.w} · ${fmtClock(c.t)}</span></div><span class="chron-reason">${UI_escapeHtml(c.reason)}</span></div>`
    ).join('') || '<div class="chron-item"><span class="chron-reason">No temperament shifts recorded yet.</span></div>';

    // Wave A4: Convergence tracker & orbital actions (player Chronicle only)
    const convSec = document.getElementById('railConvergenceSec');
    if (convSec) {
      convSec.hidden = chronicleTarget.type !== 'player';
      if (chronicleTarget.type === 'player' && typeof engine.getVictoryRouteProgress === 'function') {
        const prog = engine.getVictoryRouteProgress();
        const conv = engine.m2?.convergence;
        const pill = document.getElementById('convStatePill');
        const stateLabels = {
          contested: 'Contested',
          converging: 'Converging',
          split: 'Dynamic Split',
          sabotage: conv?.sabotagePaused ? 'Paused 50%' : 'Sabotage Assault',
          converged: 'Converged'
        };
        if (pill) {
          pill.textContent = engine.launched && engine.convergenceState !== 'converged'
            ? `${stateLabels[engine.convergenceState] || 'Contested'} · Launched`
            : (stateLabels[engine.convergenceState] || 'Contested');
        }
        const routeList = document.getElementById('convRouteList');
        if (routeList) {
          const hegPct = Math.round(prog.hegemony.powerShare * 100);
          const metPct = Math.round(prog.metabolic.share * 100);
          const metReq = Math.round(prog.metabolic.requiredShare * 100);
          routeList.innerHTML = [
            `<div class="chron-item"><div class="chron-top"><span style="color:var(--solar);">Hegemony</span><span class="num">${prog.hegemony.conqueredCores}/${prog.hegemony.conqueredTarget} Cores · ${hegPct}%</span></div><span class="chron-reason">${prog.hegemony.hostileRivals} hostile rivals remaining</span></div>`,
            `<div class="chron-item"><div class="chron-top"><span style="color:var(--seaglass);">Metabolic</span><span class="num">${metPct}%/${metReq}% · ${prog.metabolic.streak}/${prog.metabolic.streakTarget}w</span></div><span class="chron-reason">Mass-Driver Ring: ${prog.metabolic.ringBuilt ? 'Online' : 'Unbuilt'}</span></div>`,
            `<div class="chron-item"><div class="chron-top"><span style="color:var(--mist);">Cognitive</span><span class="num">Lv ${prog.cognitive.level}/${prog.cognitive.levelTarget} · ${prog.cognitive.relays}/${prog.cognitive.relaysTarget}R</span></div><span class="chron-reason">Apex BPs: ${prog.cognitive.apexCount}/${prog.cognitive.apexTarget} (${prog.cognitive.revCount}/${prog.cognitive.revTarget} Rev)</span></div>`
          ].join('');
        }
        const btnRing = document.getElementById('btnBuildRing');
        const btnTether = document.getElementById('btnLaunchTether');
        const btnLaunch = document.getElementById('btnCommitLaunch');
        if (btnRing) {
          const showRing = !prog.metabolic.ringBuilt && (engine.windowNum >= 3 || engine.discoveredResources?.rare || engine.convergenceState === 'sabotage');
          btnRing.hidden = !showRing;
          btnRing.disabled = !engine.canBuildMassDriverRing();
        }
        if (btnTether) {
          const showTether = !conv?.launchTetherUnlocked && engine.windowNum >= (GAME.convergence?.launchTetherMinWindow || 6);
          btnTether.hidden = !showTether;
          btnTether.disabled = !engine.canUnlockLaunchTether();
        }
        if (btnLaunch) {
          btnLaunch.hidden = !engine.canCommitSpaceLaunch();
          btnLaunch.textContent = engine.launched ? 'View Launch Summary' : 'Launch to Space';
        }
      }
    }
  }

  if (elBpList) {
    elBpList.addEventListener('click', (e) => {
      const discardBtn = e.target.closest('[data-discard-trial]');
      if (discardBtn) {
        unlockAudio();
        const bpId = discardBtn.getAttribute('data-discard-trial');
        if (bpId && typeof engine.discardTrial === 'function' && engine.discardTrial(bpId)) {
          audio.playUiClick?.();
          renderChronicle();
        }
        return;
      }
      const unslotBtn = e.target.closest('[data-unslot-bp]');
      if (unslotBtn) {
        unlockAudio();
        const bpId = unslotBtn.getAttribute('data-unslot-bp');
        if (bpId && typeof engine.unslotBlueprint === 'function' && engine.unslotBlueprint(bpId)) {
          audio.playUiClick?.();
          renderChronicle();
          if (engine.phase === 'introspection' && !modalIntro.hidden) renderIntroPools();
        }
      }
    });
  }

  document.getElementById('btnOpenChronicle').addEventListener('click', () => {
    unlockAudio();
    audio.playUiClick?.();
    if (chronicleOpen && chronicleTarget.type === 'player') closeChronicle();
    else openChronicle({ type: 'player' });
  });
  document.getElementById('btnChronHint').addEventListener('click', () => {
    unlockAudio();
    audio.playUiClick?.();
    if (chronicleOpen) closeChronicle();
    else openChronicle({ type: 'player' });
  });
  document.getElementById('btnCloseChronicle').addEventListener('click', () => {
    unlockAudio();
    audio.playUiClick?.();
    closeChronicle();
  });
  document.getElementById('btnOpenRadial').addEventListener('click', () => {
    unlockAudio();
    audio.playUiClick?.();
    if (radialOpen) closeRadial();
    else openRadialAt(window.innerWidth * 0.54, window.innerHeight * 0.54);
  });

  // Speed & Two-Step End Window Confirm (C2, m3, Polish #6)
  function syncSpeedUI(s) {
    document.querySelectorAll('[data-speed]').forEach(b => {
      b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-speed')) === s));
    });
  }
  function setSimSpeed(s) {
    unlockAudio();
    m25Hud?.recordInput('speed', s);
    engine.setSpeed(s);
    syncSpeedUI(s);
    audio.playUiClick?.();
  }
  document.querySelectorAll('[data-speed]').forEach(btn => {
    btn.addEventListener('click', () => {
      setSimSpeed(Number(btn.getAttribute('data-speed')));
    });
  });

  // Confirm buttons (End Window, Seed New World, New Game): the second press counts while the button shows its confirm
  // label. Only endExpiredArms() ends the arm on time, together with the label, so a press that waits behind a slow frame still counts.
  let dormancyArmedUntil = 0;
  function clearDormancyArm() {
    dormancyArmedUntil = 0;
    if (btnDormancy) btnDormancy.classList.remove('confirm-armed');
    if (elDormancyLbl) elDormancyLbl.textContent = 'End Window';
  }
  function triggerDormancyConfirm() {
    if (engine.phase !== 'accumulation') return false;
    unlockAudio();
    closeRadial();
    closeAudioPopover();
    if (dormancyArmedUntil > 0) {
      clearDormancyArm();
      // C2 / m3: Only flip engine phase; frame() phase-change branch opens Introspection & plays chime once!
      m25Hud?.recordInput('dormancy');
      return Boolean(engine.forceDormancy());
    }
    dormancyArmedUntil = performance.now() + 2000;
    if (btnDormancy) {
      btnDormancy.classList.remove('confirm-armed');
      void btnDormancy.offsetWidth;
      btnDormancy.classList.add('confirm-armed');
    }
    if (elDormancyLbl) elDormancyLbl.textContent = 'Confirm End?';
    audio.playUiClick?.();
    return false;
  }
  if (btnDormancy) {
    btnDormancy.addEventListener('click', () => { triggerDormancyConfirm(); });
  }

  // Doctrine posture buttons inside Chronicle rail
  document.querySelectorAll('[data-risk]').forEach(btn => {
    btn.addEventListener('click', () => {
      unlockAudio();
      m25Hud?.recordInput('risk', Number(btn.getAttribute('data-risk')));
      engine.setDoctrine(Number(btn.getAttribute('data-risk')), engine.priorityIdx);
      syncDoctrineUI();
      audio.playUiClick?.();
    });
  });
  document.querySelectorAll('[data-prio]').forEach(btn => {
    btn.addEventListener('click', () => {
      unlockAudio();
      m25Hud?.recordInput('priority', Number(btn.getAttribute('data-prio')));
      engine.setDoctrine(engine.riskIdx, Number(btn.getAttribute('data-prio')));
      syncDoctrineUI();
      audio.playUiClick?.();
    });
  });
  const elDoctrineWaveStatus = document.getElementById('doctrineWaveStatus');
  const btnRawCorruptOverride = document.getElementById('btnRawCorruptOverride');
  const DOC_RISK_LABELS = ['Conservative', 'Measured', 'Bold'];
  const DOC_PRIO_LABELS = ['Archive', 'Autonomy', 'Field'];
  function syncDoctrineUI() {
    const pr = engine.m25?.enabled ? engine.m25.presence : null;
    const curTick = engine.m25 ? (engine.m25.tick | 0) : 0;
    const pend = pr ? pr.docPending[0] : 255;
    const pendRisk = pend < 9 ? Math.floor(pend / 3) : -1;
    const pendPrio = pend < 9 ? (pend % 3) : -1;
    document.querySelectorAll('[data-risk]').forEach(b => {
      const v = Number(b.getAttribute('data-risk'));
      b.setAttribute('aria-pressed', String(v === engine.riskIdx));
      if (v === pendRisk) b.setAttribute('data-pending', 'true');
      else b.removeAttribute('data-pending');
    });
    document.querySelectorAll('[data-prio]').forEach(b => {
      const v = Number(b.getAttribute('data-prio'));
      b.setAttribute('aria-pressed', String(v === engine.priorityIdx));
      if (v === pendPrio) b.setAttribute('data-pending', 'true');
      else b.removeAttribute('data-pending');
    });
    if (elDoctrineWaveStatus) {
      const lockRem = pr && pr.docLockout[0] > curTick ? Math.ceil((pr.docLockout[0] - curTick) / 10) : 0;
      if (lockRem > 0) {
        const qTxt = pend < 9 ? ` · Queued: ${DOC_RISK_LABELS[pendRisk]} / ${DOC_PRIO_LABELS[pendPrio]}` : '';
        elDoctrineWaveStatus.textContent = `Lockout: ${lockRem}s${qTxt}`;
        elDoctrineWaveStatus.style.color = 'var(--solar)';
      } else {
        elDoctrineWaveStatus.textContent = 'Wave: Ready';
        elDoctrineWaveStatus.style.color = 'var(--mist-quiet)';
      }
    }
    if (btnRawCorruptOverride) {
      const rawOn = Boolean(engine.m2?.swarm?.allowRawCorruptOverride);
      btnRawCorruptOverride.setAttribute('aria-pressed', String(rawOn));
      btnRawCorruptOverride.textContent = `Raw Corrupt Override: ${rawOn ? 'On' : 'Off'}`;
    }
  }
  if (btnRawCorruptOverride) {
    btnRawCorruptOverride.addEventListener('click', () => {
      unlockAudio();
      const next = !Boolean(engine.m2?.swarm?.allowRawCorruptOverride);
      engine.setAllowRawCorruptOverride(next);
      syncDoctrineUI();
      audio.playUiClick?.();
    });
  }

  // Astronomical Altitude Scale Bar & Unified Tilt Presets + Eased Home (m9, Polish #4)
  const ALT_ZOOMS = [0.0, 0.28, 0.56, 0.90, 1.45];
  const TILT_PRESETS = [
    { label: 'Flat', val: 0.0 },
    { label: 'Horizon', val: 0.66 },
    { label: 'Low', val: 0.86 }
  ];
  let tiltIdx = 1;
  const btnTilt = document.getElementById('btnTilt');
  function setTiltPreset(idx) {
    tiltIdx = ((idx % TILT_PRESETS.length) + TILT_PRESETS.length) % TILT_PRESETS.length;
    renderer.targetTilt = TILT_PRESETS[tiltIdx].val;
    if (btnTilt) btnTilt.textContent = TILT_PRESETS[tiltIdx].label;
  }
  function goHome() {
    unlockAudio();
    setTiltPreset(1);
    if (engine.bivouacs[0]) {
      if (typeof renderer.easeToHome === 'function') {
        renderer.easeToHome(engine.bivouacs[0].x, engine.bivouacs[0].y, 0.10, TILT_PRESETS[1].val, 0.40);
      } else {
        renderer.panToWorld(engine.bivouacs[0].x, engine.bivouacs[0].y, 0.10);
      }
    }
    audio.playUiClick?.();
    if (engine.phase !== 'intro') {
      tutCamMoved = true;
      updateTutorial(true);
    }
  }
  if (btnTilt) {
    btnTilt.addEventListener('click', () => {
      unlockAudio();
      setTiltPreset(tiltIdx + 1);
      audio.playUiClick?.();
      if (engine.phase !== 'intro') {
        tutCamMoved = true;
        updateTutorial(true);
      }
    });
  }
  document.querySelectorAll('[data-alt]').forEach(btn => {
    btn.addEventListener('click', () => {
      unlockAudio();
      const idx = Number(btn.getAttribute('data-alt'));
      if (idx === 4 && !(engine.space && engine.space.unlocked)) return;
      renderer.targetZoom = ALT_ZOOMS[idx] ?? 0;
      if (idx >= 3) closeRadial();
      audio.playUiClick?.();
      if (engine.phase !== 'intro') {
        tutCamMoved = true;
        updateTutorial(true);
      }
    });
  });
  document.getElementById('btnHome').addEventListener('click', () => { goHome(); });

  // World & Lineage settings sheet + Unified bindEngine() with Fade Transition (m8, M10, Polish #5)
  const btnAuto = document.getElementById('btnAutoCycle');
  function syncAutoCycleUI() {
    if (!btnAuto) return;
    btnAuto.setAttribute('aria-pressed', String(Boolean(engine.autoCycle)));
    btnAuto.textContent = engine.autoCycle ? 'Auto-Cycle: On' : 'Auto-Cycle: Off';
  }
  btnAuto.addEventListener('click', () => {
    unlockAudio();
    engine.autoCycle = !engine.autoCycle;
    syncAutoCycleUI();
    audio.playUiClick?.();
  });

  let startWorldArmedUntil = 0;
  function clearStartWorldArm() {
    startWorldArmedUntil = 0;
    if (btnStartWorld) {
      btnStartWorld.classList.remove('confirm-armed');
      btnStartWorld.textContent = 'Seed New World';
    }
  }

  function bindEngine(newEngine, { resetIntro = true } = {}) {
    const swap = () => {
      engine = newEngine;
      engine.resetWorld(resetIntro);
      engine.interactiveCollapse = true;
      m25Hud?.markFreshWorld(engine, resetIntro);
      engine.setSpeed(1);
      syncSpeedUI(1);
      engine.autoCycle = false;
      syncAutoCycleUI();
      renderer.lensAttention = false;
      renderer.lensResources = false;
      renderer.lensTerritory = false;
      syncLenses();
      setTiltPreset(1);
      radialWorld = {
        x: engine.bivouacs?.[0]?.x ?? 0,
        y: engine.bivouacs?.[0]?.y ?? 0,
        hit: true
      };
      dilatedScale = 1.0;
      prevInDecision = false;
      miracleFollowedIdx = -1;
      combatEnterTimer = 0;
      combatHoldTimer = 0;
      musicInCombat = false;
      lastPhase = engine.phase;
      lastEventKey = '';
      lastEventTs = performance.now();
      clearDormancyArm();
      clearStartWorldArm();
      renderer.followedProbeIdx = -1;
      renderer._camInit = false;
      if (engine.bivouacs[0]) {
        renderer.panToWorld(engine.bivouacs[0].x, engine.bivouacs[0].y, 0.10);
      }
      renderer.targetTilt = TILT_PRESETS[1].val;
      audio.resetSoundscape?.();
      closeRadial();
      closeChronicle();
      closeAudioPopover();
      closeDialog(modalWorld);
      closeDialog(modalDirective);
      closeDialog(modalIntro);
      closeDialog(modalMiracle);
      closeDialog(modalCollapse);
      closeDialog(modalEnd);
      closeGuide(true);
      resBtnMap.clear();
      if (elResRow) elResRow.innerHTML = '';
      overrideBtnMap.clear();
      if (radialOverrideSub) radialOverrideSub.innerHTML = '';
      if (seedInput) seedInput.value = String(engine.seed);
      tutCamAnchor = null;
      tutCamMoved = false;
      tutPingLocked = false;
      tutLensToggled = false;
      tutChronicleOpened = false;
      tutIntroActed = false;
      tutBaseline = {
        windowNum: engine.windowNum,
        appliedCount: Array.isArray(engine.appliedCards) ? engine.appliedCards.length : 0
      };
      syncDoctrineUI();
      applyDisclosure();
      renderTutorialCard();
      saveNow();
    };
    if (elWorldFade) {
      elWorldFade.classList.add('active');
      swap();
      requestAnimationFrame(() => {
        setTimeout(() => { elWorldFade.classList.remove('active'); }, 180);
      });
    } else {
      swap();
    }
  }

  function openWorldModal() {
    unlockAudio();
    closeRadial();
    closeChronicle();
    closeAudioPopover();
    closeGuide(true);
    clearStartWorldArm();
    syncAutoCycleUI();
    openDialog(modalWorld);
    renderTutorialCard();
    audio.playUiClick?.();
  }

  document.getElementById('btnNewWorld').addEventListener('click', openWorldModal);
  document.getElementById('btnCancelWorld').addEventListener('click', () => {
    unlockAudio();
    clearStartWorldArm();
    closeDialog(modalWorld);
    renderTutorialCard();
    audio.playUiClick?.();
  });
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      unlockAudio();
      const p = GAME.presets[btn.getAttribute('data-preset')];
      if (!p) return;
      document.getElementById('cfgSize').value = p.worldSize;
      document.getElementById('cfgAggro').value = p.rivalAggression;
      document.getElementById('cfgRich').value = p.richness;
      document.getElementById('cfgStorm').value = p.stormRate;
      document.getElementById('cfgVol').value = p.volatility;
      document.getElementById('cfgDecay').value = p.decayRate;
      syncSliderLabels();
      document.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      audio.playUiClick?.();
    });
  });
  function syncSliderLabels() {
    document.getElementById('valSize').textContent = `${Number(document.getElementById('cfgSize').value).toFixed(1)}×`;
    document.getElementById('valAggro').textContent = `${Number(document.getElementById('cfgAggro').value).toFixed(1)}×`;
    document.getElementById('valRich').textContent = `${Number(document.getElementById('cfgRich').value).toFixed(1)}×`;
    document.getElementById('valStorm').textContent = `${Number(document.getElementById('cfgStorm').value).toFixed(1)}×`;
    document.getElementById('valVol').textContent = `${Number(document.getElementById('cfgVol').value).toFixed(1)}×`;
    document.getElementById('valDecay').textContent = `${Number(document.getElementById('cfgDecay').value).toFixed(1)}×`;
  }
  ['cfgSize', 'cfgAggro', 'cfgRich', 'cfgStorm', 'cfgVol', 'cfgDecay'].forEach(id => {
    document.getElementById(id).addEventListener('input', syncSliderLabels);
  });
  if (btnStartWorld) {
    btnStartWorld.addEventListener('click', () => {
      unlockAudio();
      if (engine.windowNum > 1 && startWorldArmedUntil === 0) {
        startWorldArmedUntil = performance.now() + 2000;
        btnStartWorld.classList.remove('confirm-armed');
        void btnStartWorld.offsetWidth;
        btnStartWorld.classList.add('confirm-armed');
        btnStartWorld.textContent = 'Confirm Reset?';
        audio.playUiClick?.();
        return;
      }
      clearStartWorldArm();
      const rawStr = String(document.getElementById('cfgSeed').value || '').trim();
      let parsedSeed = 0;
      let mutatorSeedStr = '';
      if (/^nmb-/i.test(rawStr)) {
        const parsed = parseMutatorSeed(rawStr);
        parsedSeed = parsed.seed >>> 0;
        if (parsed.valid) mutatorSeedStr = rawStr.toUpperCase();
      } else {
        const rawSeed = Number(rawStr);
        parsedSeed = (Number.isFinite(rawSeed) && rawSeed !== 0 ? (rawSeed >>> 0) : (Date.now() >>> 0)) || 1;
      }
      startNewWorld(parsedSeed, mutatorSeedStr);
      audio.playUiClick?.();
    });
  }
  // A new world from the World Parameters values. seed 0 = a new random seed (Esc menu "New Game").
  function startNewWorld(seed, mutatorSeed = '') {
    const checkedMuts = Array.from(document.querySelectorAll('#modalWorld input[data-mutator]:checked'))
      .map(cb => String(cb.getAttribute('data-mutator') || '').toUpperCase())
      .filter(Boolean);
    const cfg = {
      worldSize: Number(document.getElementById('cfgSize').value),
      rivalAggression: Number(document.getElementById('cfgAggro').value),
      richness: Number(document.getElementById('cfgRich').value),
      stormRate: Number(document.getElementById('cfgStorm').value),
      volatility: Number(document.getElementById('cfgVol').value),
      decayRate: Number(document.getElementById('cfgDecay').value),
      playerSpecies: document.getElementById('cfgSpecies').value || 'myrmidon'
    };
    if (checkedMuts.length > 0) cfg.mutators = checkedMuts;
    if (mutatorSeed) cfg.mutatorSeed = mutatorSeed;
    const liveCfg = liveWorldConfig(cfg);
    bindEngine(new NMBEngine(seed || (Date.now() >>> 0) || 1, m25Hud ? m25Hud.newWorldConfig(liveCfg) : liveCfg), { resetIntro: true });
  }

  // R85: Colorblind-safe shader palette selector persisted in localStorage
  const UI_COLORBLIND_KEY = 'nmb-colorblind-mode-v1';
  const elCfgColorblind = document.getElementById('cfgColorblind');
  let savedCbMode = 'normal';
  try { savedCbMode = localStorage.getItem(UI_COLORBLIND_KEY) || 'normal'; } catch {}
  const appliedCbMode = renderer.setColorblindMode ? renderer.setColorblindMode(savedCbMode) : 'normal';
  if (elCfgColorblind) {
    elCfgColorblind.value = appliedCbMode;
    elCfgColorblind.addEventListener('change', () => {
      const m = renderer.setColorblindMode ? renderer.setColorblindMode(elCfgColorblind.value) : 'normal';
      try { localStorage.setItem(UI_COLORBLIND_KEY, m); } catch {}
      audio.playUiClick?.();
    });
  }

  // Esc menu (the Maintainer, 2026-12-12): Resume, New Game, Settings, Field Manual. The sim pauses while it is open.
  const elMenuMain = document.getElementById('menuMain');
  const elMenuSettings = document.getElementById('menuSettings');
  const btnMenuNewGame = document.getElementById('btnMenuNewGame');
  const btnMenuDebug = document.getElementById('btnMenuDebug');
  const elMenuMusicVol = document.getElementById('menuMusicVol');
  const elMenuSfxVol = document.getElementById('menuSfxVol');
  let newGameArmedUntil = 0;
  function clearNewGameArm() {
    newGameArmedUntil = 0;
    if (btnMenuNewGame) {
      btnMenuNewGame.classList.remove('confirm-armed');
      btnMenuNewGame.textContent = 'New Game';
    }
  }
  function syncMenuSettings() {
    if (elMenuMusicVol && elCfgMusicVol) elMenuMusicVol.value = elCfgMusicVol.value;
    if (elMenuSfxVol && elCfgSfxVol) elMenuSfxVol.value = elCfgSfxVol.value;
    if (elCfgColorblind && renderer.colorblindMode) elCfgColorblind.value = renderer.colorblindMode;
    const mv = document.getElementById('valMenuMusicVol');
    const sv = document.getElementById('valMenuSfxVol');
    if (mv && elMenuMusicVol) mv.textContent = `${elMenuMusicVol.value}%`;
    if (sv && elMenuSfxVol) sv.textContent = `${elMenuSfxVol.value}%`;
    if (btnMenuDebug) {
      const on = Boolean(debugReadout && debugReadout.on);
      btnMenuDebug.setAttribute('aria-pressed', String(on));
      btnMenuDebug.textContent = `Performance Readout: ${on ? 'On' : 'Off'}`;
    }
  }
  function showMenuView(settings) {
    if (!elMenuMain || !elMenuSettings) return;
    elMenuMain.hidden = settings;
    elMenuSettings.hidden = !settings;
    if (settings) syncMenuSettings();
    const first = getFocusableIn(settings ? elMenuSettings : elMenuMain)[0];
    if (first) { try { first.focus({ preventScroll: true }); } catch (_) {} }
  }
  function openMenu() {
    if (!modalMenu) return;
    unlockAudio();
    closeRadial();
    closeChronicle();
    closeAudioPopover();
    clearNewGameArm();
    if (elMenuMain) elMenuMain.hidden = false;
    if (elMenuSettings) elMenuSettings.hidden = true;
    openDialog(modalMenu, document.getElementById('btnMenuResume'));
    audio.playUiClick?.();
  }
  function closeMenu() {
    if (!modalMenu || modalMenu.hidden) return;
    clearNewGameArm();
    closeDialog(modalMenu);
  }
  if (modalMenu) {
    document.getElementById('btnMenuClose').addEventListener('click', () => { closeMenu(); audio.playUiClick?.(); });
    document.getElementById('btnMenuResume').addEventListener('click', () => { closeMenu(); audio.playUiClick?.(); });
    btnMenuNewGame.addEventListener('click', () => {
      if (engine.windowNum > 1 && newGameArmedUntil === 0) {
        newGameArmedUntil = performance.now() + 3000;
        btnMenuNewGame.classList.add('confirm-armed');
        btnMenuNewGame.textContent = 'Confirm New Game?';
        audio.playUiClick?.();
        return;
      }
      closeMenu();
      startNewWorld(0);
      audio.playUiClick?.();
    });
    document.getElementById('btnMenuSettings').addEventListener('click', () => { clearNewGameArm(); showMenuView(true); audio.playUiClick?.(); });
    document.getElementById('btnMenuBack').addEventListener('click', () => { showMenuView(false); audio.playUiClick?.(); });
    document.getElementById('btnMenuGuide').addEventListener('click', () => { closeMenu(); openGuide('controls'); });
    document.getElementById('btnMenuWorld').addEventListener('click', () => { closeMenu(); openWorldModal(); });
    btnMenuDebug.addEventListener('click', () => { debugReadout?.toggle(); syncMenuSettings(); audio.playUiClick?.(); });
    [[elMenuMusicVol, elCfgMusicVol], [elMenuSfxVol, elCfgSfxVol]].forEach(([menuEl, cfgEl]) => {
      if (!menuEl || !cfgEl) return;
      ['input', 'change'].forEach(type => menuEl.addEventListener(type, () => {
        cfgEl.value = menuEl.value;
        cfgEl.dispatchEvent(new Event(type));
        syncMenuSettings();
      }));
    });
  }

  // Apex emergence & Rival collapse choice buttons
  document.querySelectorAll('[data-miracle]').forEach(btn => {
    btn.addEventListener('click', () => {
      unlockAudio();
      m25Hud?.recordInput('miracle', btn.getAttribute('data-miracle'));
      engine.resolveMiracleChoice(btn.getAttribute('data-miracle'));
      syncDoctrineUI();
      renderer.followedProbeIdx = -1;
      miracleFollowedIdx = -1;
      audio.playDirectiveLock?.();
      closeDialog(modalMiracle);
      applyDisclosure();
      renderTutorialCard();
    });
  });
  document.querySelectorAll('[data-collapse]').forEach(btn => {
    btn.addEventListener('click', () => {
      unlockAudio();
      const choice = btn.getAttribute('data-collapse');
      m25Hud?.recordInput('collapse', choice);
      engine.resolveCollapseChoice(choice);
      renderer.followedProbeIdx = -1;
      audio.playRivalCollapse?.(choice === 'dismantle' ? 'dismantle' : 'assimilate');
      closeDialog(modalCollapse);
      renderTutorialCard();
    });
  });
  function openEndModal(mode) {
    const elTitle = document.getElementById('endTitle');
    const elBody = document.getElementById('endBody');
    const elBonuses = document.getElementById('endRouteBonuses');
    const btnCont = document.getElementById('btnContinuePlanet');
    const btnEndLaunch = document.getElementById('btnEndLaunch');
    const btnEndNgPlus = document.getElementById('btnEndNgPlus');
    if (btnEndNgPlus) btnEndNgPlus.hidden = true;
    if (mode === 'seed_launch') {
      const ds = engine.getDysonScoreSummary?.() || {
        coverageDisplay: '—',
        optimumDisplay: '—',
        activeEfficiencyMult: 1,
        seedLaunchReason: 'dyson_threshold'
      };
      const ledger = ds.ledger || engine.getMassLedgerSnapshot?.();
      const routeSpec = GAME.convergence?.routeBonuses?.[engine.convergenceRoute || 'hegemony'];
      elTitle.textContent = 'Interstellar Seed Launched';
      elBody.textContent = `Your Dyson Coverage: ${ds.coverageDisplay} vs. Predetermined Optimum: ${ds.optimumDisplay} (Efficiency η ${(ds.activeEfficiencyMult || 1).toFixed(2)}× · Route: ${routeSpec?.label || 'Hegemony'}).`;
      if (elBonuses) {
        elBonuses.hidden = false;
        const rows = [
          `<div class="chron-item"><div class="chron-top"><span style="color:var(--solar);">Dyson Efficiency Score</span><span class="num">${UI_escapeHtml(ds.coverageDisplay)} / OPT ${UI_escapeHtml(ds.optimumDisplay)}</span></div><span class="chron-reason">Unlock reason: ${UI_escapeHtml(String(ds.seedLaunchReason || 'dyson_threshold').toUpperCase())}</span></div>`
        ];
        if (ledger) {
          rows.push(
            `<div class="chron-item"><div class="chron-top"><span style="color:var(--seaglass);">Finite Mass Ledger</span><span class="num">Budget ${Math.round(ledger.totalSystemMassBudget || 0).toLocaleString()}</span></div><span class="chron-reason">Dyson ${Math.round(ledger.dysonInvestedMass || 0).toLocaleString()} · Star-Lifted ${Math.round(ledger.starLiftedMass || 0).toLocaleString()} · War Burned ${Math.round(ledger.terrestrialWarBurnedMass || 0).toLocaleString()} · Kinetic Rod ${Math.round(ledger.kineticRodBurnedMass || 0).toLocaleString()} · Corsair Raided ${Math.round(ledger.corsairRaidedMass || 0).toLocaleString()} · Override Burned ${Math.round(ledger.overrideMassBurned || 0).toLocaleString()} · Remaining ${Math.round(ledger.remainingAccessibleMass || 0).toLocaleString()}</span></div>`
          );
        }
        elBonuses.innerHTML = rows.join('');
      }
      if (btnCont) btnCont.hidden = false;
      if (btnEndLaunch) btnEndLaunch.hidden = true;
      if (btnEndNgPlus) btnEndNgPlus.hidden = false;
    } else if (mode === 'launched' && engine.spaceTransition) {
      const st = engine.spaceTransition;
      elTitle.textContent = 'Launch committed';
      elBody.textContent = `Phase A orbital handoff recorded (${st.routeBonus?.label || 'Orbital Launch'}). Crust remaining: ${st.crustRemainingPct.toFixed(1)}%.`;
      if (elBonuses) {
        elBonuses.hidden = false;
        elBonuses.innerHTML = [
          `<div class="chron-item"><div class="chron-top"><span style="color:var(--seaglass);">Phase B Route Bonus</span><span class="num">W${st.windowNum} · Lv ${st.level}</span></div><span class="chron-reason">${UI_escapeHtml(st.routeBonus?.summary || '')}</span></div>`,
          `<div class="chron-item"><div class="chron-top"><span style="color:var(--solar);">Planetary State</span><span class="num">${st.holdouts} Holdouts · ${st.archivedBlueprints} BPs</span></div><span class="chron-reason">Crust mass preserved: ${Math.round(st.crustMass).toLocaleString()}</span></div>`
        ].join('');
      }
      if (btnCont) btnCont.hidden = false;
      if (btnEndLaunch) btnEndLaunch.hidden = true;
    } else if (mode === 'victory') {
      const routeSpec = GAME.convergence?.routeBonuses?.[engine.convergenceRoute || 'hegemony'];
      elTitle.textContent = routeSpec ? `Convergence complete — ${routeSpec.label}` : 'Planetary threshold reached';
      elBody.textContent = `${VOICE.victoryLine} Crust remaining: ${engine.getCrustRemainingPct().toFixed(1)}%.`;
      if (elBonuses) {
        elBonuses.hidden = !routeSpec;
        if (routeSpec) {
          elBonuses.innerHTML = `<div class="chron-item"><div class="chron-top"><span style="color:var(--seaglass);">Phase B Bonus</span><span class="num">${engine.m2?.convergence?.holdoutIds?.length || 0} Holdouts</span></div><span class="chron-reason">${UI_escapeHtml(routeSpec.summary)}</span></div>`;
        }
      }
      if (btnCont) btnCont.hidden = false;
      if (btnEndLaunch) btnEndLaunch.hidden = Boolean(engine.launched);
    } else {
      elTitle.textContent = 'Hivemind Core lost';
      elBody.textContent = VOICE.coreResetLine;
      if (elBonuses) elBonuses.hidden = true;
      if (btnCont) btnCont.hidden = true;
      if (btnEndLaunch) btnEndLaunch.hidden = true;
    }
    openDialog(modalEnd);
    m25Hud?.onEndOpen(); // R84 missionChronicle: buildChronicleSvg sparklines + JSON card
  }

  document.getElementById('btnBuildRing')?.addEventListener('click', () => {
    unlockAudio();
    if (engine.buildMassDriverRing?.()) {
      audio.playUiClick?.();
      renderChronicle();
    }
  });
  document.getElementById('btnLaunchTether')?.addEventListener('click', () => {
    unlockAudio();
    if (engine.unlockLaunchTether?.()) {
      audio.playUiClick?.();
      renderChronicle();
    }
  });
  document.getElementById('btnCommitLaunch')?.addEventListener('click', () => {
    unlockAudio();
    if (!engine.launched) engine.commitSpaceLaunch?.();
    if (engine.spaceTransition) {
      closeChronicle();
      closeDialog(modalEnd);
      if (engine.phase === 'victory') engine.continueOnPlanet?.();
      renderer.targetZoom = ALT_ZOOMS[4] ?? 1.45;
      audio.playVictoryFanfare?.();
    }
  });
  document.getElementById('btnEndLaunch')?.addEventListener('click', () => {
    unlockAudio();
    if (!engine.launched) engine.commitSpaceLaunch?.();
    if (engine.spaceTransition) {
      closeDialog(modalEnd);
      if (engine.phase === 'victory') engine.continueOnPlanet?.();
      renderer.targetZoom = ALT_ZOOMS[4] ?? 1.45;
      audio.playVictoryFanfare?.();
    }
  });
  document.getElementById('btnEndNgPlus')?.addEventListener('click', () => {
    unlockAudio();
    const relic = Array.isArray(engine.memory) && engine.memory.length > 0
      ? { id: engine.memory[0].id || 'bp_0', name: String(engine.memory[0].name || 'ARCHIVED CORE SCHEMA').toUpperCase() }
      : { id: 'archived_core_schema', name: 'ARCHIVED CORE SCHEMA' };
    const res = engine.startNewGamePlus?.({
      relicSchema: relic,
      inheritedTraits: [
        { id: 'solar_efficiency', value: 1.0, min: 0.25, max: 2.5 },
        { id: 'swarm_metabolism', value: 1.0, min: 0.25, max: 2.5 }
      ]
    });
    if (res && res.ok) {
      saveNow();
      closeDialog(modalEnd);
      spaceHud?.selectBody(0);
      spaceHud?.syncNow(true);
      audio.playVictoryFanfare?.();
    }
  });
  document.getElementById('btnContinuePlanet')?.addEventListener('click', () => {
    unlockAudio();
    engine.continueOnPlanet?.();
    closeDialog(modalEnd);
    audio.playUiClick?.();
  });
  document.getElementById('btnNextWorld').addEventListener('click', () => {
    unlockAudio();
    const keptMeta = engine.metaInsights;
    const nextSeed = ((engine.seed + 7919) >>> 0) || 1;
    const nextCfg = nextWorldConfig(engine);
    const nextEng = new NMBEngine(nextSeed, m25Hud ? m25Hud.newWorldConfig(nextCfg) : nextCfg);
    nextEng.metaInsights = keptMeta;
    bindEngine(nextEng, { resetIntro: false });
    audio.playUiClick?.();
  });

  // Canvas interactions:
  // Left-drag pans 1:1 across the 3D globe; Right-drag rotates (360° yaw) and tilts (pitch) in 3D;
  // Click Core -> Chronicle, click probe -> follow; Press Q -> Priority Ping Radial (scroll LOW/MEDIUM/HIGH, click or Q to lock)
  let dragging = false, dragMoved = false, downX = 0, downY = 0, downBtn = 0, downTime = 0, lastX = 0, lastY = 0, dragOrbit = false;
  function dispatchM4GazePing(wx, wy, elapsedMs) {
    const holdMs = GAME.m4Config?.gazeHoldMs ?? 350;
    const action = classifyGazePing(elapsedMs, holdMs);
    if (action === 'gaze') {
      m25Hud?.recordInput('focal', wx, wy);
      engine.toggleFocalCoherence?.(wx, wy);
    } else {
      m25Hud?.recordInput('ping', wx, wy, dialedTier);
      engine.placePriorityPing?.(wx, wy, dialedTier);
    }
    if (engine.m4) {
      engine.m4.lastGazePing = { action, elapsedMs, x: wx, y: wy };
    }
    return action;
  }
  function attachM4Probes(eng) {
    if (!eng || !eng.m4 || !eng.m4.enabled) return;
    eng.m4.gazePingProbe = () => {
      const c = eng.bivouacs?.[0] || { x: 0, y: 0 };
      const tap = dispatchM4GazePing(c.x, c.y, 80);
      const hold = dispatchM4GazePing(c.x, c.y, 600);
      return { tap, hold };
    };
    eng.m4.overlayProbe = () => {
      const tSec = performance.now() / 1000;
      renderer.draw(eng, tSec);
      const drawsBefore = renderer.lastDrawCalls || 0;
      const lines = m25Hud ? m25Hud.renderM4ThinkingOverlay(eng) : 0;
      renderer.draw(eng, tSec);
      const drawsAfter = renderer.lastDrawCalls || 0;
      const overlayEl = document.getElementById('m4ThinkingOverlay');
      const domLines = overlayEl ? overlayEl.querySelectorAll('.m4-think-line').length : lines;
      const wasTheater = document.body.classList.contains('theater-mode');
      const openModals = BLOCKING_MODALS.filter((mEl) => !mEl.hidden);
      for (const mEl of openModals) mEl.hidden = true;
      m25Hud?.toggleTheater(true);
      const hiddenInTheater = overlayEl ? (window.getComputedStyle(overlayEl).display === 'none') : true;
      m25Hud?.toggleTheater(wasTheater);
      for (const mEl of openModals) mEl.hidden = false;
      return {
        extraDraws: Math.max(0, drawsAfter - drawsBefore),
        lines: domLines,
        hiddenInTheater
      };
    };
    eng.m4.matchupProbe = () => {
      const sampleCards = (GAME.accumulationPool || []).slice(0, 5);
      let tagsAt49 = 0;
      let tagsAt50 = 0;
      for (let i = 0; i < sampleCards.length; i++) {
        const counters = cardCountersFor(sampleCards[i]);
        const t49 = matchupTagFor({ intelPct: 49, scale: 'swarm', rival: 'ECITON-02', cardCounters: counters });
        const t50 = matchupTagFor({ intelPct: 50, scale: 'swarm', rival: 'ECITON-02', cardCounters: counters });
        if (t49.visible && t49.text !== 'INTEL INSUFFICIENT') tagsAt49++;
        if (t50.visible && t50.text !== 'INTEL INSUFFICIENT') tagsAt50++;
      }
      const m = newIntelMatrix(eng);
      m.set(0, 1, 80);
      killScouts(m, 0, 1, { clusters: 4 });
      const pctAfter = m.get(0, 1);
      const stUncomp = intelState(pctAfter, { recentlyLostScouts: false });
      const stComp = intelState(pctAfter, { recentlyLostScouts: true });
      const lineAfter = overlayLine({ rival: 'ECITON-02', intelPct: pctAfter, contacted: true, recentlyLostScouts: false });
      return {
        tagsAt49,
        tagsAt50,
        overlayStaleAfterKill: stUncomp === 'STALE' && stComp === 'SPOOFED' && Boolean(lineAfter && lineAfter.includes('STALE'))
      };
    };
    eng.m4.interruptProbe = () => {
      const bus = new InterruptBus();
      let fired = 0;
      let minCooldownSteps = Infinity;
      let prevStep = null;
      let maxDilatedSteps = 0;
      let curDilated = 0;
      for (let step = 0; step < 5000; step++) {
        if (step % 250 === 0) {
          const ok = bus.offer({ scope: 'planet', priority: 1, eventId: step, coord: 0 }, step);
          if (ok) {
            if (prevStep !== null) minCooldownSteps = Math.min(minCooldownSteps, step - prevStep);
            prevStep = step;
            fired++;
            curDilated = 0;
          }
        }
        if (bus.simScale() < 1.0) {
          curDilated += bus.tickDilation(1);
          if (curDilated > maxDilatedSteps) maxDilatedSteps = curDilated;
        }
      }
      return {
        perWindowMax: fired,
        minCooldownSteps: Number.isFinite(minCooldownSteps) ? minCooldownSteps : 250,
        maxDilatedSteps
      };
    };
    eng.m4.replayProbe = () => {
      const seed = eng.seed >>> 0;
      // 1. Scheduler-only 0.1x dilation produces 0 replay state hash drift (E107)
      const plain = new NMBEngine(seed, { m4: true });
      const dilated = new NMBEngine(seed, { m4: true });
      plain.skipIntro();
      dilated.skipIntro();
      const cPlain = createSimClock();
      const cDilated = createSimClock();
      dilated.m4.interruptBus.offer({ scope: 'planet', priority: 1, eventId: 1, coord: 0 }, 0);
      let sPlain = 0;
      let sDilated = 0;
      let guard = 0;
      while (sPlain < 30 && guard++ < 500) sPlain += stepLiveEngine(plain, cPlain, 0.1, 1.0, 1.0, 0.1);
      guard = 0;
      while (sDilated < 30 && guard++ < 5000) sDilated += stepLiveEngine(dilated, cDilated, 0.1, 1.0, 1.0, 0.1);
      const hashPlain = replayStateHash(plain);
      const hashDilated = replayStateHash(dilated);

      // 2. Recorded command replay is bit-identical with GAME.m4 = true (E107)
      const live = new NMBEngine(seed, { m4: true });
      const cap = createReplayCapture(live);
      const dt = GAME.m25Ux.replay.fixedDt;
      for (let t = 0; t < 40; t++) {
        if (t === 0) {
          captureInput(cap, live, RI.SKIP_INTRO, 0, 0);
          live.skipIntro();
        }
        if (t === 10) {
          captureInput(cap, live, RI.RISK, 2, 0);
          live.setDoctrine(2, live.priorityIdx);
        }
        if (live.phase === 'introspection') {
          for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
            const list = live.introspectionPools?.[poolName] || [];
            const picks = live.introspectionPicks?.[poolName] || [];
            const need = Math.min(2, list.length);
            for (let s = 0; s < list.length && picks.length < need; s++) {
              if (!picks.includes(s)) live.pickPoolCard(poolName, s);
            }
          }
          captureInput(cap, live, RI.CONFIRM_POOLS, 0, 0);
          live.confirmIntrospectionPools();
        }
        const spd = live.phase === 'accumulation' ? Math.max(1, live.speedMult || 1) : 1;
        live.step(dt / spd, 0);
      }
      const liveHash = replayStateHash(live);
      const imp = importReplay(exportReplayJson(cap));
      let replayHash = -1;
      if (imp.ok) {
        const pl = createReplayPlayer(imp.data, (s, c) => new NMBEngine(s, c));
        for (let t = 0; t < 40; t++) stepReplayOnce(pl);
        replayHash = replayStateHash(pl.engine);
      }
      return { hashDilated, hashPlain, replayHash, liveHash };
    };
    eng.m4.interruptModalProbe = () => {
      const bus = new InterruptBus();
      const autoCycleFired = bus.offer({ scope: 'planet', priority: 1, eventId: 1, coord: 0 }, 100, { autoCycle: true });
      bus.offer({ scope: 'planet', priority: 2, eventId: 2, coord: 0 }, 400, { modalOpen: true });
      const modalFallback = bus.lastDisposition;
      const reducedMotionCrossfadeMs = bus.focusTransitionMs(true);
      return { autoCycleFired, modalFallback, reducedMotionCrossfadeMs };
    };
  }
  attachM4Probes(engine);
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    closeAudioPopover();
    if (engine.phase === 'intro') {
      m25Hud?.recordInput('skipIntro');
      engine.skipIntro();
      return;
    }
    if (radialOpen) {
      if (e.button === 0) lockDialedPing();
      else closeRadial();
      return;
    }
    dragging = true;
    dragMoved = false;
    dragOrbit = e.button === 2 || e.button === 1 || e.shiftKey;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    downBtn = e.button;
    downTime = performance.now();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    renderer.hoverWorld = renderer.screenToWorld(sx, sy);
    if (!dragging && !radialOpen && elHoverTip) {
      if (spaceHud && spaceHud.isSpaceView()) {
        const spTip = spaceHud.handleCanvasHover(sx, sy);
        if (spTip) {
          renderer.hoveredProbeIdx = -1;
          canvas.style.cursor = spaceHud.state.placementMode ? 'crosshair' : 'pointer';
          elHoverTip.hidden = false;
          elHoverTip.textContent = spTip;
          elHoverTip.style.borderColor = '';
          elHoverTip.style.left = `${Math.min(window.innerWidth - 320, Math.max(8, e.clientX))}px`;
          elHoverTip.style.top = `${Math.max(48, e.clientY)}px`;
        } else {
          canvas.style.cursor = spaceHud.state.placementMode ? 'crosshair' : '';
          elHoverTip.hidden = true;
        }
      } else {
        const limbHit = renderer.pickLimbPulseAt?.(sx, sy);
        if (limbHit) {
          renderer.hoveredProbeIdx = -1;
          canvas.style.cursor = 'pointer';
          elHoverTip.hidden = false;
          elHoverTip.textContent = `${limbHit.label || 'Off-hemisphere alert'} · Click to spin globe`;
          elHoverTip.style.borderColor = limbHit.color || '';
          elHoverTip.style.left = `${Math.min(window.innerWidth - 320, Math.max(8, e.clientX))}px`;
          elHoverTip.style.top = `${Math.max(48, e.clientY)}px`;
        } else {
          canvas.style.cursor = '';
          elHoverTip.style.borderColor = '';
          const label = renderer.pickEntityAt(sx, sy, engine);
          if (label) {
            elHoverTip.hidden = false;
            elHoverTip.textContent = label;
            elHoverTip.style.left = `${Math.min(window.innerWidth - 320, Math.max(8, e.clientX))}px`;
            elHoverTip.style.top = `${Math.max(48, e.clientY)}px`;
          } else {
            elHoverTip.hidden = true;
          }
        }
      }
    }
    if (!dragging) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) dragMoved = true;
    if (!dragMoved) return;
    if (elHoverTip) elHoverTip.hidden = true;
    canvas.style.cursor = '';
    if (!dragOrbit) renderer.followedProbeIdx = -1;
    if (dragOrbit) {
      renderer.orbitByScreenDrag(e.clientX - lastX, e.clientY - lastY);
    } else {
      renderer.panByScreenDrag(lastX - rect.left, lastY - rect.top, sx, sy);
    }
    if (engine.phase !== 'intro') {
      tutCamMoved = true;
      updateTutorial(true);
    }
    lastX = e.clientX;
    lastY = e.clientY;
  });
  canvas.addEventListener('pointerleave', () => {
    if (elHoverTip) {
      elHoverTip.hidden = true;
      elHoverTip.style.borderColor = '';
    }
    canvas.style.cursor = '';
    renderer.hoveredProbeIdx = -1;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (dragging && !dragMoved && downBtn === 0 && e) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      // 0. In Star System view (zoom >= 1.15), delegate placement & body selection to spaceHud
      if (engine.space && engine.space.unlocked && renderer.zoom >= (GAME.space?.zoomSystemFull ?? 1.15)) {
        if (!spaceHud || !spaceHud.handleCanvasClick(sx, sy)) {
          const hitBody = renderer.pickSpaceBodyAt?.(sx, sy, engine);
          if (hitBody) {
            engine.requestPlanetFocus?.(hitBody.id);
            audio.playUiClick?.();
          }
        }
        dragging = false;
        dragOrbit = false;
        canvas.style.cursor = '';
        return;
      }
      // 1. Clicking an R20 Equatorial Limb Pulse spins the globe to that off-hemisphere event
      const hitLimb = renderer.pickLimbPulseAt?.(sx, sy);
      if (hitLimb) {
        const lx = typeof hitLimb.wx === 'number' ? hitLimb.wx : hitLimb.x;
        const ly = typeof hitLimb.wy === 'number' ? hitLimb.wy : hitLimb.y;
        if (typeof lx === 'number' && typeof ly === 'number') {
          if (typeof renderer.focusWorld === 'function') {
            renderer.focusWorld(lx, ly, 0.25);
          } else {
            renderer.panToWorld(lx, ly, 0.25);
          }
        }
        audio.playUiClick?.();
        dragging = false;
        dragOrbit = false;
        canvas.style.cursor = '';
        return;
      }
      // 2. Clicking any revealed Hivemind Core opens its Chronicle whisper rail
      const hitHive = renderer.pickHivemindAt(sx, sy, engine);
      if (hitHive) {
        audio.playUiClick?.();
        openChronicle(hitHive);
        dragging = false;
        dragOrbit = false;
        return;
      }
      // 3. Clicking a probe smoothly follows it
      const hitProbe = renderer.pickProbeAt(sx, sy, engine);
      if (hitProbe >= 0) {
        renderer.followedProbeIdx = renderer.followedProbeIdx === hitProbe ? -1 : hitProbe;
        audio.playUiClick?.();
        dragging = false;
        dragOrbit = false;
        return;
      }
      // 4. Phase C (R103): Tap = Priority Ping, Hold = Focal Coherence Gaze
      if (engine.m4 && engine.m4.enabled && engine.phase === 'accumulation') {
        const w = renderer.screenToWorld(sx, sy);
        if (w) dispatchM4GazePing(w.x, w.y, performance.now() - downTime);
      }
    }
    dragging = false;
    dragOrbit = false;
  });
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    dragOrbit = false;
    canvas.style.cursor = '';
  });

  // Scroll: when Priority Ping Radial is open, scroll dials LOW / MEDIUM / HIGH; otherwise proportional cursor-anchored 3D zoom (m4, Polish #3)
  window.addEventListener('wheel', (e) => {
    if (
      !modalIntro.hidden ||
      !modalWorld.hidden ||
      (modalGuide && !modalGuide.hidden) ||
      !modalDirective.hidden ||
      !modalEnd.hidden ||
      (e.target && e.target.closest && e.target.closest('.chronicle-rail, .spatial-sheet, #audioPopover, #tutorialCard, .space-dock, .space-drawer'))
    ) return;
    e.preventDefault();
    unlockAudio();
    if (radialOpen) {
      const next = e.deltaY < 0 ? Math.min(2, dialedTier + 1) : Math.max(0, dialedTier - 1);
      if (next !== dialedTier) {
        dialedTier = next;
        audio.playPingDial(dialedTier);
        syncRadialFocus();
      }
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const zoomStep = Math.max(-0.06, Math.min(0.06, e.deltaY * 0.0006));
    if (Math.abs(zoomStep) > 1e-5) {
      renderer.zoomAtScreenPoint(sx, sy, zoomStep);
      if (engine.phase !== 'intro') {
        tutCamMoved = true;
        updateTutorial(true);
      }
    }
  }, { passive: false });

  // Keyboard shortcuts (M12: native Tab preserved; A toggles Attention; Space/Enter preserved on interactive elements)
  window.addEventListener('keydown', (e) => {
    // Esc still works on the menu's own sliders (the Settings view focuses the first slider).
    // A key event sent to window has a non-Node target; Node.contains would throw and drop the key.
    const inMenu = Boolean(modalMenu && e.target instanceof Node && modalMenu.contains(e.target));
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !(e.key === 'Escape' && inMenu)) return;
    if ((e.key === ' ' || e.key === 'Enter') && e.target && e.target.closest && e.target.closest('button, a, [role="tab"]')) {
      return;
    }
    unlockAudio();
    if (e.key === 'Escape') {
      const hadOverlay = (modalGuide && !modalGuide.hidden) || !modalWorld.hidden || radialOpen || chronicleOpen || (elAudioPop && !elAudioPop.hidden);
      closeGuide(true);
      closeRadial();
      closeChronicle();
      closeAudioPopover();
      if (modalMenu && !modalMenu.hidden) {
        if (elMenuSettings && !elMenuSettings.hidden) showMenuView(false);
        else closeMenu();
        audio.playUiClick?.();
        return;
      }
      const hudHandled = Boolean(spaceHud?.onEscape()) || Boolean(m25Hud?.onEscape());
      const releasedFollow = modalMiracle.hidden && renderer.followedProbeIdx >= 0;
      if (!hadOverlay && !hudHandled && !releasedFollow) {
        openMenu();
        return;
      }
      if (!modalWorld.hidden) {
        clearStartWorldArm();
        closeDialog(modalWorld);
        renderTutorialCard();
      }
      if (modalMiracle.hidden) renderer.followedProbeIdx = -1;
      if (hadOverlay) audio.playUiClick?.();
      return;
    }
    if (e.key === '?') {
      if (modalMenu && !modalMenu.hidden) return;
      if (modalGuide && modalGuide.hidden) openGuide('controls');
      else closeGuide(false);
      return;
    }
    if (e.key === 'F8') {
      e.preventDefault();
      debugReadout.toggle();
      return;
    }
    if (e.key === 'F9') {
      e.preventDefault();
      renderer.showProfiler = !renderer.showProfiler;
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      toggleAudioMute();
      return;
    }
    // Keep native keyboard navigation inside blocking dialogs (M, F8 and F9 above still work with the menu open)
    if (modalMenu && !modalMenu.hidden) return;
    if (modalGuide && !modalGuide.hidden) return;
    if (!modalWorld.hidden) {
      if (e.key === 'w' || e.key === 'W') {
        clearStartWorldArm();
        closeDialog(modalWorld);
        renderTutorialCard();
        audio.playUiClick?.();
      }
      return;
    }
    if (!modalDirective.hidden || !modalIntro.hidden || !modalMiracle.hidden || !modalCollapse.hidden || !modalEnd.hidden) {
      return;
    }
    // M2.5 M4: H = Theater Mode, V = Probe-Eye chaseCam, P = PiP mini-globe, K = field codex (flag-on only)
    if (m25Hud && m25Hud.isActive() && m25Hud.onKey(e)) return;
    // Phase 4b: Space-only hotkeys (G = drawer, [ / ] = cycle body, B = deploy relay, J = deploy jammer)
    if (spaceHud && spaceHud.onKey(e)) return;

    if (e.key === 'a' || e.key === 'A') {
      renderer.lensAttention = !renderer.lensAttention;
      syncLenses();
      applyDisclosure();
      audio.playUiClick?.();
      tutLensToggled = true;
      updateTutorial(true);
    } else if (e.key === 'r' || e.key === 'R') {
      renderer.lensResources = !renderer.lensResources;
      syncLenses();
      applyDisclosure();
      audio.playUiClick?.();
      tutLensToggled = true;
      updateTutorial(true);
    } else if (e.key === 't' || e.key === 'T') {
      renderer.lensTerritory = !renderer.lensTerritory;
      syncLenses();
      applyDisclosure();
      audio.playUiClick?.();
      tutLensToggled = true;
      updateTutorial(true);
    } else if (e.key === 'q' || e.key === 'Q') {
      if (engine.phase === 'accumulation') {
        if (radialOpen) lockDialedPing();
        else {
          openRadialAt(lastMouseX, lastMouseY);
          if (radialOpen) audio.playUiClick?.();
        }
      }
    } else if (e.key === 'c' || e.key === 'C') {
      audio.playUiClick?.();
      if (chronicleOpen) closeChronicle();
      else openChronicle({ type: 'player' });
    } else if (e.key === 'w' || e.key === 'W') {
      openWorldModal();
    } else if (e.key === 'i' || e.key === 'I') {
      triggerDormancyConfirm();
    } else if (e.key === 'h' || e.key === 'H') {
      if (modalMiracle.hidden && modalCollapse.hidden && engine.bivouacs[0]) {
        goHome();
      }
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (radialOpen) m25Hud?.recordInput('clearPing', radialWorld.x, radialWorld.y);
      if (radialOpen && engine.removePingAt(radialWorld.x, radialWorld.y)) {
        audio.playPingDial(0);
        syncRadialFocus();
      }
    } else if (e.key === ' ') {
      e.preventDefault();
      if (engine.phase === 'intro') {
        m25Hud?.recordInput('skipIntro');
        engine.skipIntro();
      } else if (radialOpen) {
        closeRadial();
        audio.playUiClick?.();
      } else {
        openRadialAt(window.innerWidth * 0.54, window.innerHeight * 0.54);
        if (radialOpen) audio.playUiClick?.();
      }
    } else if (e.key === '1') {
      setSimSpeed(1);
    } else if (e.key === '2') {
      setSimSpeed(2);
    } else if (e.key === '3' || e.key === '4') {
      setSimSpeed(4);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      const orbitStep = 0.14;
      if (e.key === 'ArrowLeft') {
        renderer.targetLon = (Number.isFinite(renderer.targetLon) ? renderer.targetLon : renderer.camLon) - orbitStep;
      } else if (e.key === 'ArrowRight') {
        renderer.targetLon = (Number.isFinite(renderer.targetLon) ? renderer.targetLon : renderer.camLon) + orbitStep;
      } else if (e.key === 'ArrowUp') {
        const curLat = Number.isFinite(renderer.targetLat) ? renderer.targetLat : renderer.camLat;
        renderer.targetLat = Math.max(-1.25, Math.min(1.25, curLat + orbitStep));
      } else if (e.key === 'ArrowDown') {
        const curLat = Number.isFinite(renderer.targetLat) ? renderer.targetLat : renderer.camLat;
        renderer.targetLat = Math.max(-1.25, Math.min(1.25, curLat - orbitStep));
      } else if (e.key === '+' || e.key === '=') {
        const curZ = Number.isFinite(renderer.targetZoom) ? renderer.targetZoom : renderer.zoom;
        renderer.targetZoom = Math.max(0.0, curZ - 0.14);
      } else if (e.key === '-' || e.key === '_') {
        const curZ = Number.isFinite(renderer.targetZoom) ? renderer.targetZoom : renderer.zoom;
        const maxZ = engine.space && engine.space.unlocked ? 1.55 : 0.95;
        renderer.targetZoom = Math.min(maxZ, curZ + 0.14);
      }
    }
  });

  // Awakening Directive Sheet
  function openDirectiveModal() {
    closeRadial();
    closeAudioPopover();
    const orientWrap = document.getElementById('m4OrientWrap');
    if (orientWrap) orientWrap.hidden = true;
    elDirHeading.textContent = `Awakening Directive — Window ${toRoman(engine.windowNum)}`;
    elDirGrid.innerHTML = '';
    for (const d of GAME.directives) {
      const rank = engine.getDirectiveRank(d.id);
      const scalePct = Math.round((1 + (rank - 1) * 0.35) * 100);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-row';
      b.innerHTML = `
        <div>
          <span class="choice-title">${d.name} <span style="color:var(--mist);font-weight:400;">· ${d.tag}</span></span>
          <span class="choice-desc">${d.summary}</span>
        </div>
        <span class="choice-yield num" style="color:${d.color};">Rank ${toRoman(rank)} · ${scalePct}%</span>
      `;
      b.addEventListener('click', () => {
        unlockAudio();
        m25Hud?.recordInput('directive', d.id);
        if (engine.chooseDirective(d.id)) {
          audio.playDirectiveLock?.();
          closeDialog(modalDirective);
          updateTutorial(true);
        }
      });
      elDirGrid.appendChild(b);
    }
    openDialog(modalDirective);
    renderTutorialCard();
  }

  // Phase C (R96 / R105): Orientation Phase Modal (Orientation Intel Brief + Binary Scale + 4 Concrete Directions)
  function openOrientationModal() {
    closeRadial();
    closeAudioPopover();
    elDirHeading.textContent = `Orientation — Window ${toRoman(engine.windowNum)}`;
    elDirGrid.innerHTML = '';

    // Mount Orientation Intel Brief + Scale toggle as a sibling before elDirGrid so #directiveGrid > * stays strictly Direction buttons
    let orientWrap = document.getElementById('m4OrientWrap');
    if (!orientWrap && elDirGrid && elDirGrid.parentNode) {
      orientWrap = document.createElement('div');
      orientWrap.id = 'm4OrientWrap';
      elDirGrid.parentNode.insertBefore(orientWrap, elDirGrid);
    }
    if (orientWrap) {
      orientWrap.hidden = false;
      orientWrap.innerHTML = '';
    }

    // Orientation Intel Brief header (E105: W1 shows no rival intel; W2+ shows scouted rivals + top-2 tells)
    const brief = orientationBrief(engine);
    const briefBox = document.createElement('div');
    briefBox.className = 'm4-orient-brief';
    const rivalLines = brief.rivals.length === 0
      ? `<div class="m4-think-line tier-STALE">${engine.windowNum <= 1 ? 'W1 — NO RIVAL INTEL (E105) · COMMIT ORIENTATION FROM SEEDED SKY' : 'NO CONTACTED RIVALS · DEPLOY EXPLORERS FOR INTEL'}</div>`
      : brief.rivals.slice(0, 2).map((rv) => {
          const tellsTxt = rv.tells && rv.tells.length > 0
            ? ` · TELLS: ${rv.tells.map((x) => x.label).join(', ')}`
            : ' · TELLS: INTEL INSUFFICIENT (<50%)';
          return `<div class="m4-think-line tier-${UI_escapeHtml(rv.state)}">${UI_escapeHtml(rv.name)} [INTEL ${rv.intelPct}% · ${UI_escapeHtml(rv.state)}] · ${UI_escapeHtml(String(rv.direction).toUpperCase())} / ${UI_escapeHtml(String(rv.scale).toUpperCase())}${UI_escapeHtml(tellsTxt)}</div>`;
        }).join('');
    briefBox.innerHTML = `<div class="m4-orient-brief-head">ORIENTATION INTEL BRIEF · WINDOW ${toRoman(engine.windowNum)}</div>${rivalLines}`;
    if (orientWrap) orientWrap.appendChild(briefBox);

    // Binary Tall-vs-Wide Scale toggle (Swarm vs Condensed, R94/R95)
    let selectedScale = (engine.m4 && engine.m4.swarmScale === 'condensed') ? 'condensed' : 'swarm';
    const scaleRow = document.createElement('div');
    scaleRow.className = 'm4-scale-toggle';
    scaleRow.style.cssText = 'display:flex;gap:8px;margin:6px 0 8px;';
    const scaleBtns = {};
    const updateScaleBtns = () => {
      for (const sKey of ['swarm', 'condensed']) {
        const sb = scaleBtns[sKey];
        const active = selectedScale === sKey;
        sb.setAttribute('aria-pressed', String(active));
        sb.style.opacity = active ? '1' : '0.6';
        sb.style.borderColor = active ? 'var(--accent, #58b8a8)' : '';
      }
    };
    for (const [sKey, sLabel, sDesc] of [
      ['swarm', 'SWARM (Wide)', 'Max headcount, fast vein stripping & scouting'],
      ['condensed', 'CONDENSED (Tall)', 'MK-II..V elites, -35% night solar, -40% Drift']
    ]) {
      const sb = document.createElement('button');
      sb.type = 'button';
      sb.className = 'choice-row';
      sb.style.cssText = 'flex:1;padding:8px 10px;';
      sb.innerHTML = `<div><span class="choice-title">${sLabel}</span><span class="choice-desc">${sDesc}</span></div>`;
      sb.addEventListener('click', () => {
        selectedScale = sKey;
        audio.playUiClick?.();
        updateScaleBtns();
      });
      scaleBtns[sKey] = sb;
      scaleRow.appendChild(sb);
    }
    updateScaleBtns();
    if (orientWrap) orientWrap.appendChild(scaleRow);

    // 4 Concrete Map Directions (R94: retired improvisation excluded)
    const dirs = GAME.directives.filter((d) => d.id !== 'improvisation');
    for (const d of dirs) {
      const rank = engine.getDirectiveRank(d.id);
      const scalePct = Math.round((1 + (rank - 1) * 0.35) * 100);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-row';
      b.innerHTML = `
        <div>
          <span class="choice-title">${d.name} <span style="color:var(--mist);font-weight:400;">· ${d.tag}</span></span>
          <span class="choice-desc">${d.summary}</span>
        </div>
        <span class="choice-yield num" style="color:${d.color};">Rank ${toRoman(rank)} · ${scalePct}%</span>
      `;
      b.addEventListener('click', () => {
        unlockAudio();
        m25Hud?.recordInput('directive', d.id);
        commitOrientation(engine, 0, { direction: d.id, scale: selectedScale });
        audio.playDirectiveLock?.();
        closeDialog(modalDirective);
        engine._enterIntrospection();
        updateTutorial(true);
      });
      elDirGrid.appendChild(b);
    }
    openDialog(modalDirective);
    renderTutorialCard();
  }

  // Introspection 1-Pool-at-a-Time Full-Screen Card Gallery + Guaranteed Single-Card Reroll
  const INTRO_STAGES = [
    { key: 'accumulation', shortLabel: 'Accumulation', title: 'Accumulation Pool', hint: 'Select 2 optimizations to shape swarm harvesting, swarming, and combat.' },
    { key: 'hivemind', shortLabel: 'Memory', title: 'Memory & Hivemind Pool', hint: 'Select 2 optimizations to expand capacity, fidelity, and learning.' },
    { key: 'blueprint', shortLabel: 'Blueprints', title: 'Blueprint Pool', hint: 'Select 2 blueprints to archive or gamble into permanent swarm capability.' }
  ];

  function renderIntroPools() {
    const st = INTRO_STAGES[introStageIdx] || INTRO_STAGES[0];
    const list = engine.introspectionPools?.[st.key] || [];
    const picks = engine.introspectionPicks?.[st.key] || [];
    const need = Math.min(2, list.length);
    const luckyIdx = (engine.introspectionRerolls && typeof engine.introspectionRerolls[st.key] === 'number')
      ? engine.introspectionRerolls[st.key]
      : -1;

    const baseCap = engine.getEffectiveCapacity ? engine.getEffectiveCapacity() : 100;
    const usedCap = engine.getArchiveUsed ? engine.getArchiveUsed() : 0;
    let pendingCapGain = 0;
    let curDirCount = 0;
    for (let i = 0; i < engine.maxProbes; i++) {
      if (engine.alive[i] && engine.faction[i] === 0 && engine.cat[i] === CAT_DIRECTOR) curDirCount++;
    }
    let dirHeadroom = Math.max(0, 8 - curDirCount);
    for (const hIdx of (engine.introspectionPicks?.hivemind || [])) {
      const hc = engine.introspectionPools?.hivemind?.[hIdx];
      if (hc?.effect?.capacityFlat) pendingCapGain += hc.effect.capacityFlat;
      if (hc?.effect?.addBivouac) pendingCapGain += hc.effect.addBivouac * (GAME.memory?.bivouacCapacityGain || 12);
      if (hc?.effect?.spawnDirectors && dirHeadroom > 0) {
        const addDirs = Math.min(dirHeadroom, hc.effect.spawnDirectors);
        pendingCapGain += addDirs * (GAME.memory?.directorCapacityGain || 14);
        dirHeadroom -= addDirs;
      }
    }
    const bpPickedCost = (engine.introspectionPicks?.blueprint || []).reduce(
      (acc, bIdx) => acc + (engine.introspectionPools?.blueprint?.[bIdx]?.cost || 0),
      0
    );

    elIntroStageTitle.textContent = `${introStageIdx + 1} / 3 · ${st.title}`;
    elIntroStageHint.textContent = st.hint;
    elIntroStatus.textContent = `${picks.length} / ${need} selected`;

    // Live projected Memory footer summary
    const t = engine.windowTelemetry || { dominantFunction: 'COLLECTION' };
    const capLabel = pendingCapGain > 0 ? `${baseCap}+${pendingCapGain}` : `${baseCap}`;
    const usedLabel = bpPickedCost > 0 ? `${usedCap}+${bpPickedCost}` : `${usedCap}`;
    const fragMem = Math.round(engine.fragmentationMemory || 0);
    const coreCnt = engine.archivedBlueprints ? engine.archivedBlueprints.length : 0;
    const maxCore = GAME.memory?.maxCoreBlueprints || 12;
    const schemaCnt = engine.m2?.passiveSchemas ? engine.m2.passiveSchemas.length : 0;
    const schemaCap = engine.getSchemaCap ? engine.getSchemaCap() : (4 + (engine.hivemindLevel || 1));
    const eraLbl = (engine.currentDraftEra || 'early').toUpperCase();
    elIntroSummary.textContent = `${eraLbl} Era · Window ${toRoman(engine.windowNum)} focus: ${(t.dominantFunction || 'collection').toLowerCase()} · Memory ${usedLabel} / ${capLabel}${fragMem > 0 ? ` (${fragMem} frag)` : ''} · Core ${coreCnt}/${maxCore} · Schemas ${schemaCnt}/${schemaCap}`;

    // Update step header indicators
    const stepEls = elIntroSteps ? elIntroSteps.querySelectorAll('[data-step]') : [];
    stepEls.forEach(sp => {
      const sIdx = Number(sp.dataset.step);
      const sKey = INTRO_STAGES[sIdx]?.key;
      const sList = engine.introspectionPools?.[sKey] || [];
      const sPicks = (engine.introspectionPicks?.[sKey] || []).length;
      sp.classList.toggle('step-active', sIdx === introStageIdx);
      sp.classList.toggle('step-done', sIdx !== introStageIdx && sPicks >= Math.min(2, sList.length));
    });

    // Phase C Wave C4 (R96 / R105): Orientation Intel Brief banner & top rival for matchup tags
    let m4TopRival = null;
    let briefEl = document.getElementById('m4OrientationBrief');
    if (engine.m4 && engine.m4.enabled) {
      const brief = orientationBrief(engine);
      m4TopRival = brief.rivals && brief.rivals.length > 0 ? brief.rivals[0] : null;
      if (!briefEl && elIntroCardDeck && elIntroCardDeck.parentNode) {
        briefEl = document.createElement('div');
        briefEl.id = 'm4OrientationBrief';
        briefEl.className = 'm4-orient-brief';
        elIntroCardDeck.parentNode.insertBefore(briefEl, elIntroCardDeck);
      }
      if (briefEl) {
        briefEl.hidden = false;
        const dirUp = (engine.windowDirective || 'collection').toUpperCase();
        const scaleUp = (engine.m4.swarmScale || 'swarm').toUpperCase();
        const rivalLines = brief.rivals.length === 0
          ? `<div class="m4-think-line tier-STALE">${engine.windowNum <= 1 ? 'W1 — NO RIVAL INTEL (E105) · COMMIT ORIENTATION FROM SEEDED SKY' : 'NO CONTACTED RIVALS · DEPLOY EXPLORERS FOR INTEL'}</div>`
          : brief.rivals.slice(0, 2).map((rv) => {
              const tellsTxt = rv.tells && rv.tells.length > 0
                ? ` · TELLS: ${rv.tells.map((x) => x.label).join(', ')}`
                : ' · TELLS: INTEL INSUFFICIENT (<50%)';
              return `<div class="m4-think-line tier-${UI_escapeHtml(rv.state)}">${UI_escapeHtml(rv.name)} [INTEL ${rv.intelPct}% · ${UI_escapeHtml(rv.state)}] · ${UI_escapeHtml(String(rv.direction).toUpperCase())} / ${UI_escapeHtml(String(rv.scale).toUpperCase())}${UI_escapeHtml(tellsTxt)}</div>`;
            }).join('');
        briefEl.innerHTML = `<div class="m4-orient-brief-head">ORIENTATION INTEL BRIEF · WINDOW ${toRoman(engine.windowNum)} · ${UI_escapeHtml(dirUp)} / ${UI_escapeHtml(scaleUp)}</div>${rivalLines}`;
      }
    } else if (briefEl) {
      briefEl.hidden = true;
    }

    elIntroCardDeck.innerHTML = '';
    list.forEach((card, idx) => {
      const on = picks.includes(idx);
      const slot = document.createElement('div');
      slot.className = 'card-slot';

      const rarity = UI_normalizeRarity(card.rarityLabel ? { ...card, rarity: card.rarityLabel } : card, null);
      const raritySlug = UI_RARITY_META[rarity] || 'core';
      const tag = card.bpType || card.tag || UI_POOL_LABELS[st.key] || st.key;
      const emblemSvg = UI_cardEmblemSvg(card, st.key, 20);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `intro-card card-rarity-${raritySlug}`;
      btn.setAttribute('aria-pressed', String(on));
      if (lastRerolledSlotKey === `${st.key}:${idx}`) {
        btn.classList.add('card-rerolled');
        lastRerolledSlotKey = '';
      }

      const ring = on
        ? '<circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="7" r="2.8" fill="currentColor"/>'
        : '<circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.2"/>';

      const cardEra = card.era || 'early';
      const eraCls = cardEra === 'late' ? 'era-badge era-late' : (cardEra === 'mid' ? 'era-badge era-mid' : 'era-badge');
      const curRank = (engine.m2?.cardRanks && engine.m2.cardRanks[card.id]) || 0;
      const maxRank = card.maxRank || (card.unique ? 1 : 3);
      const nextRank = Math.min(maxRank, curRank + 1);
      const rankHtml = maxRank > 1
        ? `<span class="rank-pip">Rank ${toRoman(nextRank)}/${toRoman(maxRank)}</span>`
        : '';

      const badgesHtml = `<div class="card-badges">
        <span class="rarity-badge rarity-${raritySlug}">${UI_escapeHtml(rarity)}</span>
        <span class="${eraCls}">${UI_escapeHtml(cardEra)}</span>
        ${rankHtml}
        ${card.unique ? '<span class="unique-pip">UNIQUE</span>' : ''}
      </div>`;

      // R29: Compute Blueprint Memory cost, Passive Schema chip & live Over-Cap Fidelity % + Pity
      let metaItems = '';
      let liveTradeoff = card.tradeoff || '';
      const pityActive = (engine.gambleFailStreak || 0) >= (GAME.memory?.gamblePityThreshold ?? 2);
      if (card.bpKind === 'schema') {
        metaItems += `<span class="schema-chip num">0 Mem · Schema ${schemaCnt}/${schemaCap}</span>`;
      } else if (card.cost > 0 || card.kind === 'blueprint_gamble') {
        let otherBpCost = 0;
        if (st.key === 'blueprint') {
          for (const bIdx of picks) {
            if (bIdx === idx) continue;
            const bc = list[bIdx];
            if (bc && bc.cost) otherBpCost += bc.cost;
          }
        }
        const availFreeCap = Math.max(0, baseCap + pendingCapGain - usedCap - otherBpCost);
        if (card.cost > 0) {
          metaItems += `<span class="mem-chip num">${card.cost} Mem</span>`;
        }
        const bpTier = card.tier || (cardEra === 'late' ? 4 : (cardEra === 'mid' ? 3 : 2));
        const pChance = typeof engine.computeOverCapGambleChance === 'function'
          ? engine.computeOverCapGambleChance(card.cost || 0, availFreeCap, bpTier, card.cat || 0)
          : ((card.cost || 0) <= availFreeCap ? 1.0 : Math.max(0.05, availFreeCap / Math.max(1, card.cost || 1)));
        const fidPct = Math.round(pChance * 100);
        if (card.kind === 'blueprint_gamble') {
          const fidCls = fidPct >= 100 ? 'fid-safe' : (fidPct >= 50 ? 'fid-warn' : 'fid-danger');
          const fidLbl = fidPct >= 100 ? '100% Fidelity' : (fidPct >= 50 ? `${fidPct}% Fidelity Gamble` : `${fidPct}% Fidelity Risk`);
          metaItems += `<span class="fidelity-badge ${fidCls} num">${fidLbl}</span>`;
          if (fidPct < 100 && pityActive) metaItems += '<span class="pity-chip">+15% Pity</span>';
          liveTradeoff = fidPct < 100
            ? `${fidPct}% fidelity — exceeds free Memory (${availFreeCap}/${card.cost}).`
            : '';
        } else if (st.key === 'blueprint' && card.cost > 0 && card.cost > availFreeCap) {
          const fidCls = fidPct >= 50 ? 'fid-warn' : 'fid-danger';
          metaItems += `<span class="fidelity-badge ${fidCls} num">${fidPct}% Fidelity · Over Cap</span>`;
          if (pityActive) metaItems += '<span class="pity-chip">+15% Pity</span>';
        }
      }
      const metaHtml = metaItems ? `<div class="card-meta-row">${metaItems}</div>` : '';
      let matchupHtml = '';
      if (engine.m4 && engine.m4.enabled) {
        const counters = card.cardCounters || cardCountersFor(card);
        const mTag = m4TopRival
          ? matchupTagFor({ intelPct: m4TopRival.intelPct, scale: m4TopRival.scale, direction: m4TopRival.direction, rival: m4TopRival.name, cardCounters: counters })
          : matchupTagFor({ intelPct: 0 });
        const mCls = !mTag.visible ? 'matchup-insufficient' : (mTag.effective ? 'matchup-effective' : 'matchup-ineffective');
        matchupHtml = `<span class="card-matchup-tag ${mCls}">${UI_escapeHtml(mTag.text)}</span>`;
      }
      const tradeCls = card.kind === 'blueprint_gamble' ? 'card-cost cost-gamble' : 'card-cost';
      const tradeHtml = liveTradeoff ? `<span class="${tradeCls}">${UI_escapeHtml(liveTradeoff)}</span>` : '';

      const padIdx = String(idx + 1).padStart(2, '0');
      const idStr = String(card.id || '') + ' ' + String(tag || '') + ' ' + String(st.key || '');
      let diagSvg = '';
      if (/solar|helio|mirror|flux|energy|vent|thermal/i.test(idStr)) {
        let pet = '';
        for (let p = 0; p < 12; p++) {
          const a1 = (p / 12) * 6.28318 + 0.06, a2 = ((p + 1) / 12) * 6.28318 - 0.06;
          const x1 = 100 + Math.cos(a1) * 18, y1 = 60 + Math.sin(a1) * 18;
          const x2 = 100 + Math.cos(a1) * 44, y2 = 60 + Math.sin(a1) * 44;
          const x3 = 100 + Math.cos(a2) * 44, y3 = 60 + Math.sin(a2) * 44;
          const x4 = 100 + Math.cos(a2) * 18, y4 = 60 + Math.sin(a2) * 18;
          pet += `<polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)} ${x3.toFixed(1)},${y3.toFixed(1)} ${x4.toFixed(1)},${y4.toFixed(1)}" fill="rgba(210,224,238,0.05)"/>`;
        }
        diagSvg = `<svg viewBox="0 0 200 120" fill="none" stroke="rgba(218,228,238,0.72)" stroke-width="0.9" aria-hidden="true"><circle cx="100" cy="60" r="49" stroke-dasharray="2 3" opacity=".35"/>${pet}<circle cx="100" cy="60" r="8" fill="rgba(216,166,87,0.72)" stroke="#f5cf78"/><path d="M142,28 L162,18 H182 M58,92 L38,102 H18" opacity=".48"/></svg>`;
      } else if (/orbit|ring|tether|space|driver|chain|relay|bridge/i.test(idStr)) {
        diagSvg = `<svg viewBox="0 0 200 120" fill="none" stroke="rgba(218,228,238,0.75)" stroke-width="0.95" aria-hidden="true"><circle cx="62" cy="108" r="44" fill="rgba(130,148,166,0.14)" stroke="rgba(200,214,226,0.45)"/><path d="M22,16 A98,98 0 0,1 162,116" stroke-width="1.25"/><path d="M14,28 A86,86 0 0,1 148,118" stroke-width="0.9"/><path d="M40,18 L35,30 M68,26 L60,37 M94,40 L84,50 M118,58 L107,67 M138,80 L127,88" opacity=".62"/><line x1="92" y1="74" x2="116" y2="50" stroke-width="1.3"/><circle cx="116" cy="50" r="2.6" fill="#d8a657" stroke="none"/><path d="M124,44 L144,30 H176" opacity=".48"/></svg>`;
      } else if (/hive|mind|memory|archive|cognit|director|quorum|spoof|intel|dyson/i.test(idStr)) {
        diagSvg = `<svg viewBox="0 0 200 120" fill="none" stroke="rgba(218,228,238,0.74)" stroke-width="0.9" aria-hidden="true"><circle cx="100" cy="60" r="38" stroke-width="1.1"/><ellipse cx="100" cy="60" rx="38" ry="15" opacity=".62"/><ellipse cx="100" cy="60" rx="15" ry="38" opacity=".62"/><circle cx="100" cy="60" r="11" fill="rgba(216,166,87,0.45)" stroke="#d8a657"/><path d="M136,40 L158,26 H182 M64,82 L42,96 H18" opacity=".48"/></svg>`;
      } else {
        diagSvg = `<svg viewBox="0 0 200 120" fill="none" stroke="rgba(218,228,238,0.74)" stroke-width="0.9" aria-hidden="true"><line x1="100" y1="8" x2="100" y2="112" stroke-dasharray="2 3" opacity=".32"/><line x1="36" y1="60" x2="164" y2="60" stroke-dasharray="2 3" opacity=".32"/><polygon points="100,14 142,37 142,83 100,106 58,83 58,37" stroke-width="1.15"/><polygon points="100,14 142,83 58,83" opacity=".62"/><polygon points="100,106 142,37 58,37" opacity=".62"/><circle cx="100" cy="14" r="2.2" fill="#eef4fa"/><circle cx="142" cy="37" r="2.2" fill="#eef4fa"/><circle cx="142" cy="83" r="2.2" fill="#eef4fa"/><circle cx="100" cy="106" r="2.2" fill="#eef4fa"/><circle cx="58" cy="83" r="2.2" fill="#eef4fa"/><circle cx="58" cy="37" r="2.2" fill="#eef4fa"/><circle cx="100" cy="60" r="2.8" fill="#d8a657" stroke="none"/><path d="M142,37 L162,25 H182 M58,83 L38,95 H18" opacity=".48"/></svg>`;
      }

      btn.innerHTML = `
        <div class="hcard-head">
          <div class="card-top">
            <span class="card-title"><span class="hcard-idx">${padIdx} //</span> ${UI_escapeHtml(card.title)}</span>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">${ring}</svg>
          </div>
          <div class="hcard-sub-row">
            <span class="card-tag">${UI_escapeHtml(tag)}</span>
            ${badgesHtml}
          </div>
          <div class="hcard-rule" aria-hidden="true"></div>
        </div>
        <div class="hcard-diagram">${diagSvg}</div>
        <div class="hcard-foot">
          ${metaHtml}
          <span class="card-effect">${UI_escapeHtml(card.desc)}</span>
          ${matchupHtml}
          ${tradeHtml}
        </div>
      `;
      btn.addEventListener('click', () => {
        unlockAudio();
        m25Hud?.recordInput('pick', st.key, idx);
        engine.pickPoolCard(st.key, idx);
        const isNowSelected = (engine.introspectionPicks?.[st.key] || []).includes(idx);
        if (typeof audio.playCardSelect === 'function') {
          audio.playCardSelect(isNowSelected);
        } else {
          audio.playDelegationTick?.(isNowSelected ? 0.65 : 0.35);
        }
        tutIntroActed = true;
        renderIntroPools();
        updateTutorial(true);
      });
      slot.appendChild(btn);

      // Guaranteed single-card Reroll button beneath the marked slot
      if (luckyIdx >= 0 && luckyIdx < list.length && luckyIdx === idx) {
        const rr = document.createElement('button');
        rr.type = 'button';
        rr.className = 'card-reroll';
        rr.setAttribute('data-reroll-pool', st.key);
        rr.setAttribute('data-reroll-idx', String(idx));
        rr.textContent = 'Reroll Card';
        rr.addEventListener('click', (e) => {
          e.stopPropagation();
          unlockAudio();
          m25Hud?.recordInput('reroll', st.key, idx);
          const ok = typeof engine.rerollPoolCard === 'function' && engine.rerollPoolCard(st.key, idx);
          if (ok) {
            const curPicks = engine.introspectionPicks?.[st.key];
            if (Array.isArray(curPicks)) {
              const pPos = curPicks.indexOf(idx);
              if (pPos >= 0) curPicks.splice(pPos, 1);
            }
            if (typeof audio.playCardReroll === 'function') {
              audio.playCardReroll();
            } else {
              audio.playDelegationTick?.(0.5);
            }
            lastRerolledSlotKey = `${st.key}:${idx}`;
            tutIntroActed = true;
            renderIntroPools();
            updateTutorial(true);
          } else {
            audio.playCooldownDeny?.();
            rr.disabled = true;
            rr.textContent = 'No Alternate';
          }
        });
        slot.appendChild(rr);
      }

      elIntroCardDeck.appendChild(slot);
    });

    btnPrevIntro.hidden = introStageIdx === 0;
    btnConfirmIntro.disabled = picks.length < need;
    btnConfirmIntro.textContent = introStageIdx < INTRO_STAGES.length - 1
      ? `Next: ${INTRO_STAGES[introStageIdx + 1].shortLabel}`
      : `Begin Window ${toRoman(engine.windowNum + 1)}`;
  }

  btnPrevIntro.addEventListener('click', () => {
    unlockAudio();
    if (introStageIdx > 0) {
      audio.playUiClick?.();
      introStageIdx--;
      renderIntroPools();
    }
  });

  btnConfirmIntro.addEventListener('click', () => {
    unlockAudio();
    if (introStageIdx < INTRO_STAGES.length - 1) {
      audio.playUiClick?.();
      introStageIdx++;
      renderIntroPools();
      return;
    }
    m25Hud?.recordInput('confirm');
    if (engine.confirmIntrospectionPools()) {
      audio.playDirectiveLock?.();
      tutIntroActed = true;
      if (engine.phase === 'introspection') {
        openIntrospectionModal();
      } else {
        closeDialog(modalIntro);
        engine._uiModalOpen = false;
      }
      applyDisclosure();
      updateTutorial(true);
      saveNow();
    } else if (engine.phase !== 'introspection') {
      closeDialog(modalIntro);
      engine._uiModalOpen = false;
    }
  });

  function renderIntroObsBreakdown(t) {
    if (!elIntroObsBreakdown) return;
    const domFunc = String(t.dominantFunction || 'COLLECTION').toUpperCase();
    const domCat = String(t.dominantCategory || 'COLLECTOR').toUpperCase();

    const domGrp = document.createElement('div');
    domGrp.className = 'intro-obs-group';
    const domLbl = document.createElement('span');
    domLbl.className = 'intro-obs-lbl';
    domLbl.textContent = 'OBSERVED FOCUS';
    const domVal = document.createElement('span');
    domVal.className = 'intro-obs-dom';
    domVal.textContent = domFunc;
    const domSep = document.createElement('span');
    domSep.className = 'intro-obs-lbl';
    domSep.textContent = '·';
    const catVal = document.createElement('span');
    catVal.className = 'intro-obs-cat';
    catVal.textContent = domCat;
    domGrp.append(domLbl, domVal, domSep, catVal);

    const fnNames = ['COLLECTION', 'EXPANSION', 'AGGRESSION', 'CONSOLIDATION', 'IMPROVISATION'];
    const fnShort = ['COL', 'EXP', 'AGG', 'CON', 'IMP'];
    const obs = Array.isArray(engine.observedFunctions) || ArrayBuffer.isView(engine.observedFunctions)
      ? engine.observedFunctions
      : [0, 0, 0, 0, 0];
    let obsSum = 0;
    for (let i = 0; i < 5; i++) obsSum += Math.max(0, Number(obs[i]) || 0);
    const fnGrp = document.createElement('div');
    fnGrp.className = 'intro-obs-group num';
    for (let i = 0; i < 5; i++) {
      const pct = obsSum > 0 ? Math.round((Math.max(0, Number(obs[i]) || 0) / obsSum) * 100) : 20;
      const sp = document.createElement('span');
      sp.className = fnNames[i] === domFunc ? 'intro-obs-fn is-dom' : 'intro-obs-fn';
      sp.title = `${fnNames[i]}: ${pct}%`;
      sp.textContent = `${fnShort[i]} ${pct}%`;
      fnGrp.appendChild(sp);
    }

    const outGrp = document.createElement('div');
    outGrp.className = 'intro-obs-group num';
    const outcomes = [
      ['INSIGHTS', Math.max(0, Math.round(Number(t.insights) || 0)), 'intro-obs-out-ins'],
      ['REVELATIONS', Math.max(0, Math.round(Number(t.revelations) || 0)), 'intro-obs-out-rev'],
      ['ANOMALIES', Math.max(0, Math.round(Number(t.anomalies) || 0)), 'intro-obs-out-anom'],
      ['ABERRATIONS', Math.max(0, Math.round(Number(t.aberrations) || 0)), 'intro-obs-out-aberr']
    ];
    for (let i = 0; i < outcomes.length; i++) {
      const [label, count, cls] = outcomes[i];
      const sp = document.createElement('span');
      sp.className = cls;
      sp.textContent = `${label} ${count}`;
      outGrp.appendChild(sp);
    }

    elIntroObsBreakdown.replaceChildren(domGrp, fnGrp, outGrp);
  }

  function openIntrospectionModal() {
    closeRadial();
    closeChronicle();
    closeAudioPopover();
    clearDormancyArm();
    introStageIdx = 0;
    lastRerolledSlotKey = '';
    const t = engine.windowTelemetry || {
      harvested: 0, replications: 0, insights: 0, revelations: 0, anomalies: 0, aberrations: 0,
      dominantFunction: 'COLLECTION', dominantCategory: 'COLLECTOR'
    };
    m25Hud?.onIntrospectionOpen();
    elIntroTele.textContent = `Window ${toRoman(engine.windowNum)} dormant · ${Math.round(t.harvested || 0).toLocaleString()} harvested · ${t.replications || 0} replicated`;
    renderIntroObsBreakdown(t);
    renderIntroPools();
    engine._uiModalOpen = true;
    openDialog(modalIntro);
    renderTutorialCard();
  }

  // m2: Cached in-place DOM updates for resource strip (eliminates 8 Hz innerHTML hover/click drops)
  const resBtnMap = new Map();
  function ensureResButton(key, svgHtml, labelName) {
    let rec = resBtnMap.get(key);
    if (rec) return rec;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'res-item';
    btn.setAttribute('data-res-jump', key);
    if (svgHtml) {
      btn.insertAdjacentHTML('beforeend', svgHtml);
    }
    let dotEl = null;
    if (key === 'memory') {
      dotEl = document.createElement('span');
      dotEl.className = 'bottleneck-dot';
      dotEl.setAttribute('aria-hidden', 'true');
      btn.appendChild(dotEl);
    }
    const valEl = document.createElement('span');
    valEl.className = key === 'memory' ? '' : 'num';
    if (key === 'memory') {
      valEl.style.color = 'var(--solar)';
      valEl.textContent = 'Memory';
    }
    btn.appendChild(valEl);
    if (key === 'energy') {
      dotEl = document.createElement('span');
      dotEl.className = 'bottleneck-dot';
      dotEl.setAttribute('aria-hidden', 'true');
      dotEl.hidden = true;
      btn.appendChild(dotEl);
    }
    const pop = document.createElement('span');
    pop.className = 'res-pop';
    const strong = document.createElement('strong');
    strong.textContent = labelName;
    const sep1 = document.createTextNode(' · ');
    const rateEl = document.createElement('span');
    rateEl.className = 'num';
    const tailEl = document.createElement('span');
    pop.appendChild(strong);
    pop.appendChild(sep1);
    pop.appendChild(rateEl);
    pop.appendChild(tailEl);
    btn.appendChild(pop);

    // Maintain deterministic order: minerals in catalog order, then energy, exhaustion, then memory
    const keyOrder = [...GAME.resources.map(r => r.id), 'energy', 'exhaustion', 'memory'];
    const myIdx = keyOrder.indexOf(key);
    let insertBeforeBtn = null;
    if (myIdx >= 0) {
      for (let k = myIdx + 1; k < keyOrder.length; k++) {
        const nextRec = resBtnMap.get(keyOrder[k]);
        if (nextRec && nextRec.btn) { insertBeforeBtn = nextRec.btn; break; }
      }
    }
    if (insertBeforeBtn) elResRow.insertBefore(btn, insertBeforeBtn);
    else elResRow.appendChild(btn);
    rec = { btn, valEl, dotEl, rateEl, tailEl };
    resBtnMap.set(key, rec);
    return rec;
  }

  function renderReserves() {
    for (const r of GAME.resources) {
      const shown = Boolean(engine.discoveredResources[r.id]);
      const existing = resBtnMap.get(r.id);
      if (!shown) {
        if (existing) existing.btn.hidden = true;
        continue;
      }
      const rec = ensureResButton(r.id, RES_SVGS[r.id], r.name);
      rec.btn.hidden = false;
      const val = Math.floor(engine.resources[r.id]);
      const rate = engine.resRates[r.id] || 0;
      const colCnt = engine.activeCollectors[r.id] || 0;
      const valStr = val.toLocaleString();
      if (rec.valEl.textContent !== valStr) {
        rec.valEl.textContent = valStr;
        rec.btn.setAttribute('aria-label', `${r.name} ${valStr}`);
      }
      rec.rateEl.className = `num ${rate >= 0 ? 'rate-pos' : 'rate-neg'}`;
      rec.rateEl.textContent = `${rate >= 0 ? '+' : ''}${rate.toFixed(1)}/s`;
      rec.tailEl.textContent = ` · ${colCnt} active`;
    }

    const eRec = ensureResButton('energy', RES_SVGS.energy, 'Energy');
    eRec.btn.hidden = false;
    const ePct = Math.round((engine.energy / Math.max(1, engine.energyCap)) * 100);
    const eSign = engine.energyNet >= 0 ? '+' : '';
    const ePctStr = `${ePct}%`;
    if (eRec.valEl.textContent !== ePctStr) {
      eRec.valEl.textContent = ePctStr;
      eRec.btn.setAttribute('aria-label', `Energy ${ePct} percent`);
    }
    eRec.valEl.style.color = engine.bottlenecks.energyLow ? 'var(--rose)' : 'var(--solar)';
    if (eRec.dotEl) eRec.dotEl.hidden = !engine.bottlenecks.energyLow;
    eRec.rateEl.className = `num ${engine.energyNet >= 0 ? 'rate-pos' : 'rate-neg'}`;
    eRec.rateEl.textContent = `${eSign}${engine.energyNet.toFixed(1)}/s`;
    eRec.tailEl.textContent = ` · ${Math.round(engine.energy)} / ${Math.round(engine.energyCap)} · click to locate vent`;

    const exhVal = engine.exhaustion || 0;
    const supVal = engine.m2 ? (engine.m2.supplyFactor ?? 1) : 1;
    const showExh = exhVal >= 0.05 || supVal < 0.95;
    const existingExh = resBtnMap.get('exhaustion');
    if (showExh) {
      const xRec = ensureResButton('exhaustion', '', 'Hivemind Exhaustion');
      xRec.btn.hidden = false;
      const xPct = Math.round(exhVal * 100);
      const sPct = Math.round(supVal * 100);
      const lbl = `Exh ${xPct}%`;
      if (xRec.valEl.textContent !== lbl) {
        xRec.valEl.textContent = lbl;
        xRec.btn.setAttribute('aria-label', `Exhaustion ${xPct} percent, Supply ${sPct} percent`);
      }
      xRec.valEl.style.color = xPct >= 40 ? 'var(--rose)' : 'var(--solar)';
      xRec.rateEl.className = `num ${xPct >= 40 ? 'rate-neg' : 'rate-pos'}`;
      xRec.rateEl.textContent = `Supply ${sPct}%`;
      xRec.tailEl.textContent = ' · click to open Chronicle';
    } else if (existingExh) {
      existingExh.btn.hidden = true;
    }

    const memFull = Boolean(engine.bottlenecks.memoryFull);
    const existingMem = resBtnMap.get('memory');
    if (memFull) {
      const mRec = ensureResButton('memory', '', 'Memory saturated');
      mRec.btn.hidden = false;
      mRec.btn.setAttribute('aria-label', 'Memory nearly full');
      mRec.rateEl.textContent = `${engine.getArchiveUsed()} / ${engine.getEffectiveCapacity()}`;
      mRec.tailEl.textContent = ' · click to open Chronicle';
    } else if (existingMem) {
      existingMem.btn.hidden = true;
    }
  }

  elResRow.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-res-jump]');
    if (!btn) return;
    unlockAudio();
    audio.playUiClick?.();
    const kind = btn.getAttribute('data-res-jump');
    if (kind === 'memory' || kind === 'exhaustion') {
      openChronicle({ type: 'player' });
    } else if (kind === 'energy' && engine.vents.length > 0) {
      const v = engine.vents.find(vt => engine.isRevealed(vt.x, vt.y)) || engine.vents[0];
      renderer.panToWorld(v.x, v.y, 0.08);
    } else {
      const tier = GAME.resources.findIndex(r => r.id === kind);
      const nd = engine.nodes.find(n => n.tier === tier && n.amount > 1 && engine.isRevealed(n.x, n.y));
      if (nd) renderer.panToWorld(nd.x, nd.y, 0.12);
    }
  });

  // Main 100 FPS loop with instant 0.02x breathing pause on Apex / Rival Collapse
  // Frame-time cap for the sim; localStorage 'nmb.maxFrameDt' (0.02..0.5 s) overrides it (a debug override; no test sets it).
  const simMaxDt = (() => {
    try {
      const v = Number(localStorage.getItem('nmb.maxFrameDt'));
      return v >= 0.02 && v <= 0.5 ? v : GAME.pacing.maxFrameDtSec;
    } catch (_) { return GAME.pacing.maxFrameDtSec; }
  })();
  let lastTs = performance.now();
  let uiAccum = 0;
  let saveAccum = 0;
  let lastPhase = (bootPendingIntro || bootPendingTerminal) ? 'accumulation' : engine.phase;
  let lastEventKey = '';
  let lastEventTs = performance.now();
  let dilatedScale = 1.0;
  const simClock = createSimClock();
  renderer.simInterp = simClock.interp; // render interpolation between fixed sim steps (src/live_loop.js)
  let prevInDecision = false;
  let miracleFollowedIdx = -1;
  let combatEnterTimer = 0;
  let combatHoldTimer = 0;
  let musicInCombat = false;

  const GLOBAL_AUDIO_TYPES = new Set([
    'revelation', 'apex', 'solar_storm', 'tectonic_quake',
    'rival_collapse', 'assimilation', 'dismantle', 'dormancy', 'awakening'
  ]);

  function _worldDist2Wrap(x1, y1, x2, y2) {
    let dx = x2 - x1;
    if (dx > 1.0) dx -= 2.0;
    else if (dx < -1.0) dx += 2.0;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  // Ends each expired confirm together with its label (performance.now() is the clock the arms are set with).
  function endExpiredArms() {
    if (dormancyArmedUntil > 0 && performance.now() >= dormancyArmedUntil) clearDormancyArm();
    if (startWorldArmedUntil > 0 && performance.now() >= startWorldArmedUntil) clearStartWorldArm();
    if (newGameArmedUntil > 0 && performance.now() >= newGameArmedUntil) clearNewGameArm();
  }

  function frame(now) {
    endExpiredArms(); // before the replay return below, so no confirm stays armed during a replay
    const frameSec = Math.max(0, (now - lastTs) / 1000);
    // rawDt (max 0.05 s) smooths visuals, audio and timers; the sim gets frameSec (stepLiveEngine caps it at GAME.pacing.maxFrameDtSec) so a low FPS does not slow the game.
    const rawDt = Math.min(0.05, frameSec);
    lastTs = now;
    if (debugReadout) debugReadout.frame(now, frameSec * 1000);
    renderer.adaptRenderScale(frameSec * 1000);

    // R87 / E88: isolated in-memory replay playback. The live engine does not step, prompt or save meanwhile.
    if (replayActive()) {
      m25Hud.replayFrame(now, rawDt);
      requestAnimationFrame(frame);
      return;
    }
    // E55 First-Avatar Birth Focus (0.10x, never stuck); 1 when the M2.5 UX layer is off.
    const m25Scale = m25Hud ? m25Hud.simScale() : 1;

    // Instant 0.02x breathing pause on Apex / Rival Collapse; smooth resume to 1.0x after choice
    const inDecision = Boolean(engine.miraclePrompt || engine.collapsePrompt);
    if (inDecision) {
      dilatedScale = 0.02;
    } else if (dilatedScale < 1.0) {
      dilatedScale += (1.0 - dilatedScale) * Math.min(1, rawDt * 4.5);
      if (dilatedScale > 0.995) dilatedScale = 1.0;
    }
    prevInDecision = inDecision;

    engine._uiModalOpen = !modalIntro.hidden || !modalDirective.hidden;
    if (modalDirective.hidden && modalWorld.hidden && (!modalGuide || modalGuide.hidden) && (!modalMenu || modalMenu.hidden)) {
      // R27: fixed 0.1 s (10 Hz) sim steps at every speed, max 4 per rendered frame (src/live_loop.js)
      const simT0 = performance.now();
      const nSteps = stepLiveEngine(engine, simClock, frameSec, dilatedScale, m25Scale, simMaxDt);
      if (debugReadout) debugReadout.sim(nSteps, performance.now() - simT0);
    }

    // Defensive sync if decision prompts are resolved programmatically
    if (!engine.miraclePrompt && !modalMiracle.hidden) {
      closeDialog(modalMiracle);
      if (miracleFollowedIdx >= 0 && renderer.followedProbeIdx === miracleFollowedIdx) {
        renderer.followedProbeIdx = -1;
      }
      miracleFollowedIdx = -1;
      renderTutorialCard();
    }
    if (!engine.collapsePrompt && !modalCollapse.hidden) {
      closeDialog(modalCollapse);
      renderTutorialCard();
    }

    // Phase C (R96): Trigger Orientation modal at start of Orientation phase (auto-commit if autoCycle is active)
    if (engine.m4 && engine.m4.enabled && engine.phase === 'orientation' && modalDirective.hidden && modalIntro.hidden && modalWorld.hidden) {
      if (engine.autoCycle) {
        if (!engine.m4.orientationLocked || engine.m4.orientationLocked[0] !== engine.windowNum) {
          commitOrientation(engine, 0, { direction: engine.windowDirective || 'collection', scale: engine.m4.swarmScale || 'swarm' });
        }
        engine._enterIntrospection();
      } else {
        openOrientationModal();
      }
    }

    // Trigger Awakening Directive at start of Contemplation (C2: auto-pick when autoCycle is active!)
    if (engine.phase === 'contemplation' && engine.directivePrompt && !engine.directiveLocked && modalDirective.hidden && modalIntro.hidden && modalWorld.hidden) {
      if (engine.autoCycle) {
        engine.chooseDirective(engine.windowDirective || GAME.directives[0].id);
      } else {
        openDirectiveModal();
      }
    }

    // Handle phase transitions (C2 / m3: sole trigger for opening Introspection modal!)
    if (engine.phase !== lastPhase) {
      if (engine.phase === 'introspection') {
        clearDormancyArm();
        if (engine.autoCycle) {
          for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
            const list = engine.introspectionPools?.[poolName] || [];
            const picks = engine.introspectionPicks?.[poolName] || [];
            const need = Math.min(2, list.length);
            for (let s = 0; s < list.length && picks.length < need; s++) {
              if (!picks.includes(s)) engine.pickPoolCard(poolName, s);
            }
          }
          engine.confirmIntrospectionPools();
        } else {
          audio.playDormancyChime?.();
          openIntrospectionModal();
        }
      } else if (engine.phase === 'victory' || engine.phase === 'core_reset') {
        clearDormancyArm();
        engine.miraclePrompt = null;
        engine.collapsePrompt = null;
        closeDialog(modalMiracle);
        closeDialog(modalCollapse);
        closeRadial();
        closeChronicle();
        closeAudioPopover();
        closeGuide(true);
        openEndModal(engine.phase === 'victory' ? 'victory' : 'core_reset');
        if (engine.phase === 'victory') audio.playVictoryFanfare?.();
        else audio.playCoreReset?.();
      }
      lastPhase = engine.phase;
      renderTutorialCard();
    }

    // Rival Collapse right-docked spatial sheet (center failing rival Core at 0.02x; priority ahead of Apex modal per R36d)
    if (engine.collapsePrompt && modalCollapse.hidden && modalMiracle.hidden) {
      closeRadial();
      closeChronicle();
      closeAudioPopover();
      closeGuide(true);
      const cp = engine.collapsePrompt;
      if (typeof renderer.focusWorld === 'function') {
        renderer.focusWorld(cp.x, cp.y, 0.14, 0.68);
      } else {
        renderer.panToWorld(cp.x, cp.y, 0.14);
        renderer.targetTilt = 0.68;
      }
      dilatedScale = 0.02;
      prevInDecision = true;
      const spName = cp.species?.name || 'Rival';
      const probeCnt = Math.round(cp.probes || 0).toLocaleString();
      document.getElementById('collapseTitle').textContent = `${cp.name} core failing`;
      document.getElementById('collapseBody').textContent = `The ${spName} (${cp.personality}) Hivemind has lost containment integrity with ${probeCnt} probes remaining. Choose whether to assimilate its architecture into Memory or dismantle it for high-tier alloys.`;
      openDialog(modalCollapse);
      renderTutorialCard();
      audio.playRivalCollapse?.('prompt');
    }

    // Apex Emergence right-docked spatial sheet (center live probe with golden 3D spotlight at 0.02x)
    if (engine.miraclePrompt && modalMiracle.hidden && !engine.collapsePrompt && modalCollapse.hidden) {
      closeRadial();
      closeChronicle();
      closeAudioPopover();
      closeGuide(true);
      const mp = engine.miraclePrompt;
      const catName = GAME.categories[mp.cat]?.name || 'Probe';
      const mk = GAME.specTiers[mp.tier - 1]?.label || `MK-${mp.tier}`;
      const fidPct = Math.round(engine.getFidelityFor(mp.tier, mp.cat, false) * 100);
      const validProbe = Number.isInteger(mp.probeIdx) && mp.probeIdx >= 0 && mp.probeIdx < engine.maxProbes && Boolean(engine.alive && engine.alive[mp.probeIdx]);
      const tx = validProbe ? engine.px[mp.probeIdx] : mp.x;
      const ty = validProbe ? engine.py[mp.probeIdx] : mp.y;

      let focused = false;
      if (typeof renderer.focusProbe === 'function' && validProbe) {
        focused = Boolean(renderer.focusProbe(mp.probeIdx, 0.045, 0.72));
      }
      if (!focused) {
        if (typeof renderer.focusWorld === 'function') {
          renderer.focusWorld(tx, ty, 0.045, 0.72);
        } else {
          renderer.panToWorld(tx, ty, 0.045);
          renderer.targetTilt = 0.72;
        }
        // panToWorld() clears followedProbeIdx = -1, so lock follow AFTER panning
        if (validProbe) renderer.followedProbeIdx = mp.probeIdx;
      }
      miracleFollowedIdx = validProbe ? mp.probeIdx : -1;
      dilatedScale = 0.02;
      prevInDecision = true;

      document.getElementById('miracleTitle').textContent = `An Apex ${catName} has emerged`;
      document.getElementById('miracleBody').textContent = VOICE.firstMiracleBody;
      document.getElementById('miracleStats').innerHTML = `
        <span>Class <strong>${mk}</strong></span>
        <span>Replication stability <strong style="color:var(--rose);">${fidPct}%</strong></span>
        <span>Yield <strong>${(GAME.specTiers[mp.tier - 1]?.mult || 2.6).toFixed(1)}×</strong></span>
      `;
      document.getElementById('apexYieldArc').textContent = `+${28 * mp.tier} Archival XP`;
      document.getElementById('apexYieldAut').textContent = `+${16 * mp.tier} Both XP`;
      document.getElementById('apexYieldFld').textContent = `+${32 * mp.tier} Field XP`;
      openDialog(modalMiracle);
      renderTutorialCard();
      audio.playApexEmergence?.();
    }

    // M2.5 M4 UX layer: theater, chase cam, ticker, PiP, codex, acoustics, history (no-op when flag-off)
    if (m25Hud) m25Hud.frame(now, rawDt);
    if (spaceHud) spaceHud.frame(now, rawDt);

    // Render live WebGL2 3D canvas + drive spatially-filtered audio, adaptive music & sim SFX (M11)
    renderer.draw(engine, now / 1000);
    const logicalProbes = typeof engine.getLogicalPlayerProbes === 'function'
      ? engine.getLogicalPlayerProbes()
      : (engine.playerProbeCount || 1);

    const camWx = (renderer.camLon || 0) / Math.PI;
    const camWy = (renderer.camLat || 0) / 1.626245;
    const core0 = engine.bivouacs && engine.bivouacs[0];
    let localCombatNow = false;
    const isNearLiveCombat = (x, y) => {
      if (typeof engine.isLiveVisible === 'function' && !engine.isLiveVisible(x, y)) return false;
      if (_worldDist2Wrap(x, y, camWx, camWy) <= 0.35 * 0.35) return true;
      if (core0 && _worldDist2Wrap(x, y, core0.x, core0.y) <= 0.20 * 0.20) return true;
      return false;
    };
    if (engine.conflicts && engine.conflicts.length > 0) {
      for (let ci = 0; ci < engine.conflicts.length; ci++) {
        if (isNearLiveCombat(engine.conflicts[ci].x, engine.conflicts[ci].y)) {
          localCombatNow = true;
          break;
        }
      }
    }
    if (!localCombatNow && engine.fxBursts && engine.fxBursts.length > 0) {
      for (let bi = 0; bi < engine.fxBursts.length; bi++) {
        if (isNearLiveCombat(engine.fxBursts[bi].x, engine.fxBursts[bi].y)) {
          localCombatNow = true;
          break;
        }
      }
    }
    if (localCombatNow) {
      combatEnterTimer = Math.min(2.0, combatEnterTimer + rawDt);
      combatHoldTimer = 6.0;
      if (combatEnterTimer >= 1.5) musicInCombat = true;
    } else {
      combatEnterTimer = Math.max(0, combatEnterTimer - rawDt * 2.0);
      if (combatHoldTimer > 0) {
        combatHoldTimer = Math.max(0, combatHoldTimer - rawDt);
        if (combatHoldTimer <= 0) musicInCombat = false;
      } else {
        musicInCombat = false;
      }
    }

    const winDurNow = typeof engine.getWindowDuration === 'function'
      ? Math.max(1, engine.getWindowDuration())
      : 120;
    const remSecNow = typeof engine.windowRemaining === 'number'
      ? engine.windowRemaining
      : Math.max(0, winDurNow - (engine.phaseTime || 0));
    const inRecessionNow = engine.phase === 'accumulation' && remSecNow <= (GAME.pacing?.twilightDuration ?? 15);
    const solarStormNow = Boolean(engine.weather && engine.weather.solarStormTimer > 0);

    audio.updateSoundscape(rawDt, renderer.zoom, engine.phase, logicalProbes, musicInCombat, solarStormNow, inRecessionNow);

    const simAudioEvs = engine.drainAudioEvents?.();
    if (simAudioEvs && simAudioEvs.length) {
      const hasLiveVis = typeof engine.isLiveVisible === 'function';
      for (let ai = 0; ai < simAudioEvs.length; ai++) {
        const ev = simAudioEvs[ai];
        if (!ev) continue;
        if (GLOBAL_AUDIO_TYPES.has(ev.type)) {
          audio.handleSimEvent?.(ev, renderer.zoom);
          continue;
        }
        const hasPos = Number.isFinite(ev.x) && Number.isFinite(ev.y);
        if (hasPos && hasLiveVis && !engine.isLiveVisible(ev.x, ev.y)) continue;
        let gainScale = 1.0;
        let panOverride = null;
        if (hasPos) {
          const dist = Math.sqrt(_worldDist2Wrap(ev.x, ev.y, camWx, camWy));
          const u = Math.max(0, Math.min(1, (dist - 0.10) / 0.40));
          gainScale = 1.0 - (u * u * (3 - 2 * u));
          if (gainScale <= 0.01) continue;
          const sp = renderer.worldToScreen?.(ev.x, ev.y, 0.002);
          if (sp && sp.visible) {
            panOverride = Math.max(-1, Math.min(1, (sp.x / Math.max(1, renderer.w)) * 2 - 1));
          }
        }
        audio.handleSimEvent?.(ev, renderer.zoom, { gainScale, panOverride });
      }
    }

    // Throttled HUD updates (8 Hz)
    uiAccum += rawDt;
    if (uiAccum >= 0.125) {
      uiAccum = 0;
      const winDur = engine.getWindowDuration();
      const prog = engine.phase === 'accumulation' ? Math.min(1, engine.phaseTime / winDur) : 0;
      const remSec = engine.phase === 'accumulation' ? Math.max(0, winDur - engine.phaseTime) : 0;
      const inRecession = engine.phase === 'accumulation' && remSec <= GAME.pacing.twilightDuration;

      const phaseNames = { intro: 'Arrival', orientation: 'Orientation', contemplation: 'Contemplation', accumulation: inRecession ? 'Recession' : 'Accumulation', introspection: 'Introspection', victory: 'Orbital', core_reset: 'Dormant' };
      elPhase.textContent = `Window ${toRoman(engine.windowNum)} · ${phaseNames[engine.phase] || engine.phase}`;
      elClock.textContent = engine.phase === 'accumulation' ? fmtClock(remSec) : fmtClock(engine.phaseTime);
      elClock.classList.toggle('recession', inRecession);

      // 8 solar ticks
      const litCount = Math.round(prog * 8);
      const ticks = elDuskTicks.children;
      for (let tIdx = 0; tIdx < ticks.length; tIdx++) {
        ticks[tIdx].className = tIdx < litCount ? (inRecession ? 'recession' : 'lit') : '';
      }

      // Species, Temperament, Directive
      elSpecies.textContent = engine.playerSpecies?.name || 'Myrmidon';
      elTemperament.textContent = engine.playerPersonality || 'Curious';
      if (engine.directiveLocked) {
        const dObj = engine.getDirective();
        elDirSep.hidden = false;
        elDirective.hidden = false;
        elDirective.textContent = `${dObj.name} ${toRoman(dObj.rank)}`;
        elDirective.style.color = dObj.color;
      } else {
        elDirSep.hidden = true;
        elDirective.hidden = true;
      }

      // Quiet phase banner during Sabotage / Contemplation / Recession / Solar Storm
      if (engine.convergenceState === 'sabotage' && engine.m2?.convergence) {
        const sc = engine.m2.convergence;
        elBanner.hidden = false;
        if (sc.sabotagePaused) {
          elBanner.textContent = 'Convergence paused at 50% — rebuild target structure to resume';
        } else {
          const pct = Math.min(100, Math.round((sc.sabotageElapsed / Math.max(1, sc.sabotageDuration)) * 100));
          elBanner.textContent = `Sabotage assault — defend convergence structure (${pct}%)`;
        }
      } else if (engine.phase === 'contemplation') {
        elBanner.hidden = false;
        const idx = Math.floor(engine.phaseTime / 1.4) % VOICE.contemplation.length;
        elBanner.textContent = VOICE.contemplation[idx];
      } else if (inRecession) {
        elBanner.hidden = false;
        elBanner.textContent = VOICE.twilight;
      } else if (engine.weather.solarStormTimer > 0) {
        elBanner.hidden = false;
        elBanner.textContent = `Solar storm — ${Math.ceil(engine.weather.solarStormTimer)}s · elevated emergence and fracture risk`;
      } else {
        elBanner.hidden = true;
      }

      // Reserves & rates (in-place DOM updates)
      renderReserves();
      applyDisclosure();

      // Swarm summary & altitude scale active state
      const lp = engine.getLogicalPlayerProbes();
      elProbes.innerHTML = `<strong class="num">${lp.toLocaleString()}</strong> ${lp === 1 ? 'probe' : 'probes'}`;
      elExplored.innerHTML = `Charted <strong class="num">${engine.getExploredPct().toFixed(1)}%</strong>`;
      elCrust.innerHTML = `Crust <strong class="num">${engine.getCrustRemainingPct().toFixed(1)}%</strong>`;
      elFps.textContent = `${renderer.frameMs.toFixed(1)} ms`;

      const btnAltSys = document.getElementById('btnAltSystem');
      if (btnAltSys) btnAltSys.hidden = !(engine.space && engine.space.unlocked);
      const elDyson = document.getElementById('hudDyson');
      if (elDyson) {
        const showDyson = Boolean(engine.space && engine.space.unlocked);
        elDyson.hidden = !showDyson;
        if (showDyson && typeof engine.getDysonScoreSummary === 'function') {
          const ds = engine.getDysonScoreSummary();
          const elVal = document.getElementById('hudDysonVal');
          const elOpt = document.getElementById('hudDysonOpt');
          if (elVal) elVal.textContent = ds.coverageDisplay;
          if (elOpt) elOpt.textContent = ds.optimumDisplay;
        }
      }
      const sysFullZ = GAME.space?.zoomSystemFull ?? 1.15;
      const altIdx = renderer.zoom >= sysFullZ ? 4 : renderer.zoom < 0.16 ? 0 : renderer.zoom < 0.40 ? 1 : renderer.zoom < 0.62 ? 2 : 3;
      document.querySelectorAll('[data-alt]').forEach(b => {
        b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-alt')) === altIdx));
      });

      // Clickable 2-line whisper event stream
      const topEv = engine.events[0];
      const topKey = topEv ? `${topEv.t}:${topEv.msg}` : '';
      if (topKey !== lastEventKey) {
        lastEventKey = topKey;
        lastEventTs = now;
        elEventLog.innerHTML = '';
        engine.events.slice(0, 2).forEach((ev, idx) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = idx === 0 ? 'event-line' : 'event-line older';
          const dot = idx === 0
            ? '<svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true"><circle cx="4" cy="4" r="2.2" fill="#d8a657"/></svg>'
            : '<svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true"><circle cx="4" cy="4" r="1.8" stroke="currentColor" stroke-width="1"/></svg>';
          b.innerHTML = `${dot}<span>${UI_escapeHtml(ev.msg)}</span>`;
          b.addEventListener('click', () => {
            unlockAudio();
            audio.playUiClick?.();
            if (typeof ev.x === 'number' && typeof ev.y === 'number') {
              renderer.panToWorld(ev.x, ev.y, Math.min(renderer.targetZoom, 0.16));
            }
          });
          elEventLog.appendChild(b);
        });
      }
      elEventLog.style.opacity = (now - lastEventTs) > 9500 ? '0.45' : '1';

      if (chronicleOpen) { renderChronicle(); syncDoctrineUI(); }
      if (radialOpen) {
        syncRadialFocus();
        if (radialSubMode === 'overrides') renderRadialOverrides();
      }
      updateTutorial(true);
    }

    saveAccum += rawDt;
    if (saveAccum >= 10) {
      saveAccum = 0;
      saveNow();
    }

    requestAnimationFrame(frame);
  }

  syncSpeedUI(engine.speedMult || 1);
  syncAutoCycleUI();
  setTiltPreset(1);
  syncDoctrineUI();
  syncLenses();
  syncSliderLabels();
  applyDisclosure();
  renderTutorialCard();
  if (GAME.m25x.ux) {
    m25Hud = createM25Hud({
      renderer,
      audio,
      getEngine: () => engine,
      // Isolated replay engine: same setup as bindEngine(), never bound, never saved.
      makeEngine: (seed, cfg, mutators) => {
        const e = new NMBEngine(seed, cfg);
        e.resetWorld(true);
        e.interactiveCollapse = true;
        e.setSpeed(1);
        e.autoCycle = false;
        if (e.m25 && Array.isArray(mutators)) e.m25.mutators = mutators.slice(0, 8);
        return e;
      },
      openDialog,
      closeDialog,
      isBlockingModalOpen: () => BLOCKING_MODALS.some((m) => !m.hidden),
      modalWorld,
      modalIntro,
      modalEnd,
      storage: typeof localStorage !== 'undefined' ? localStorage : null
    });
  }
  spaceHud = createSpaceHud({
    renderer,
    audio,
    getEngine: () => engine,
    saveNow,
    openSeedLaunchModal: () => openEndModal('seed_launch'),
    isBlockingModalOpen: () => BLOCKING_MODALS.some((m) => !m.hidden)
  });
  const sandboxDrawer = createSandboxDrawer({
    getEngine: () => engine,
    renderer,
    openIntrospectionModal,
    saveNow
  });
  window.__nmb = {
    m25Hud,
    spaceHud,
    sandboxDrawer,
    getEngine: () => engine,
    renderer,
    audio,
    bindEngine,
    applyDisclosure,
    openRadialAt,
    openChronicle,
    openGuide,
    openEndModal
  };
  requestAnimationFrame(frame);
}
