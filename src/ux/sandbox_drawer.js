// Live Sandbox & Preview Toggle Drawer wired directly to the real NMBEngine + WebGL2 renderers.
// Zero extra GPU draw calls; persists tab/open state in localStorage.
import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL
} from '../sim/state.js';
import { placeHeliostat } from '../sim/m4_solar.js';
import { activateSignalSpoof, commitOrientation } from '../sim/m4_intel.js';
import { launchEndospore } from '../sim/m25_engines.js';
import { triggerWhipSling } from '../sim/m25_chains.js';

const SANDBOX_STORAGE_KEY = 'nmb-sandbox-drawer-v1';

export function createSandboxDrawer({
  getEngine,
  renderer,
  openIntrospectionModal,
  saveNow
}) {
  const btnToggle = document.getElementById('btnSandboxToggle');
  const drawer = document.getElementById('sandboxDrawer');
  const body = document.getElementById('sandboxBody');
  const statsEl = document.getElementById('sandboxStats');
  if (!btnToggle || !drawer || !body) return null;

  let activeTab = 'probes';
  let isOpen = false;
  try {
    const saved = JSON.parse(localStorage.getItem(SANDBOX_STORAGE_KEY) || '{}');
    if (saved.tab) activeTab = saved.tab;
    if (typeof saved.open === 'boolean') isOpen = saved.open;
  } catch {}
  if (typeof location !== 'undefined' && /[?&]sandbox=1/.test(location.search)) {
    isOpen = true;
  }

  function persist() {
    try { localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify({ open: isOpen, tab: activeTab })); } catch {}
  }

  function ensureLiveAccumulation(eng) {
    if (!eng) return;
    if (eng.phase === 'intro' || eng.phase === 'contemplation') {
      eng.skipIntro?.();
    }
    if (eng.phase === 'orientation') {
      commitOrientation(eng, 0, { direction: eng.windowDirective || 'collection', scale: eng.m4?.swarmScale || 'swarm' });
      eng._enterIntrospection?.();
    }
    if (eng.phase === 'introspection') {
      for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
        const list = eng.introspectionPools?.[poolName] || [];
        const picks = eng.introspectionPicks?.[poolName] || [];
        const need = Math.min(2, list.length);
        for (let s = 0; s < list.length && picks.length < need; s++) {
          if (!picks.includes(s)) eng.pickPoolCard?.(poolName, s);
        }
      }
      eng.confirmIntrospectionPools?.();
    }
    const md = document.getElementById('modalDirective');
    const mi = document.getElementById('modalIntro');
    if (md) md.hidden = true;
    if (mi) mi.hidden = true;
    eng._uiModalOpen = false;
  }

  function spawnPlayerBatch(eng, count) {
    ensureLiveAccumulation(eng);
    const core = eng.bivouacs?.[0] || { x: 0, y: 0 };
    const cats = [CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR];
    for (let k = 0; k < count; k++) {
      const ang = (k / Math.max(1, count)) * Math.PI * 2;
      const rad = 0.006 + (k % 5) * 0.004;
      const cat = cats[k % cats.length];
      const tier = cat === CAT_DIRECTOR ? 4 : (1 + (k % 3));
      eng.spawnProbe?.(core.x + Math.cos(ang) * rad, core.y + Math.sin(ang) * rad * 0.7, cat, tier, 0, OUT_NORMAL);
    }
    eng.logEvent?.(`SANDBOX: SPAWNED +${count} PLAYER PROBES`, core.x, core.y);
  }

  function renderStats() {
    const eng = getEngine();
    if (!eng || !statsEl) return;
    let rTot = 0, rAir = 0, pMov = 0;
    for (let i = 0; i < eng.maxProbes; i++) {
      if (!eng.alive[i]) continue;
      if (eng.faction[i] === 0) {
        if (Math.hypot(eng.vx[i], eng.vy[i]) > 0.0005) pMov++;
      } else {
        rTot++;
        if (eng.isAerial && eng.isAerial[i]) rAir++;
      }
    }
    const r = eng.resources || {};
    statsEl.textContent = `P:${eng.playerProbeCount || 0} (MOV ${pMov}) · R:${rTot} (AIR ${rAir}) · W${eng.windowNum || 1} ${String(eng.phase || '').toUpperCase()} · COM ${Math.round(r.common || 0)}`;
  }

  function renderTab() {
    const eng = getEngine();
    drawer.querySelectorAll('.sb-tab').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.tab === activeTab));
    });

    if (activeTab === 'probes') {
      body.innerHTML = `
        <div class="sb-sec">Quick Boot &amp; Simulation Speed</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn primary" data-act="startNow">Jump to Live Play</button>
          <button type="button" class="sb-btn" data-act="grantRes">+500 All Resources</button>
          <button type="button" class="sb-btn" data-act="spd1">1× Speed</button>
          <button type="button" class="sb-btn" data-act="spd2">2× Speed</button>
          <button type="button" class="sb-btn" data-act="spd4">4× Speed</button>
          <button type="button" class="sb-btn" data-act="spd8">8× Speed</button>
        </div>
        <div class="sb-sec">Spawn Live Player Probes (All 6 Roles)</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn" data-act="spawn10">+10 Probes</button>
          <button type="button" class="sb-btn" data-act="spawn50">+50 Probes</button>
          <button type="button" class="sb-btn" data-act="spawn200">+200 Probes</button>
          <button type="button" class="sb-btn" data-act="groundRivals">Ground Rival Air</button>
        </div>`;
    } else if (activeTab === 'monoliths') {
      body.innerHTML = `
        <div class="sb-sec">Camera Focus (Real 3D Globe)</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn" data-act="camCore">Zoom Core</button>
          <button type="button" class="sb-btn" data-act="camVein">Zoom Vein</button>
          <button type="button" class="sb-btn" data-act="camRival">Zoom Rival</button>
          <button type="button" class="sb-btn" data-act="camOrbit">Orbit View</button>
        </div>
        <div class="sb-sec">Deploy Live Structures</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn" data-act="placeHelio">Place Heliostat (R97)</button>
          <button type="button" class="sb-btn" data-act="addHub">Build Hub</button>
          <button type="button" class="sb-btn" data-act="addCache">Build Cache</button>
          <button type="button" class="sb-btn" data-act="addRelay">Build Relay</button>
        </div>`;
    } else if (activeTab === 'swarm') {
      body.innerHTML = `
        <div class="sb-sec">Trigger Real Phase C / M2.5 Swarm Mechanics</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn" data-act="pingCore">Drop Ping Ring</button>
          <button type="button" class="sb-btn" data-act="endospore">Launch Endospore</button>
          <button type="button" class="sb-btn" data-act="whipSling">Trigger Whip-Sling</button>
          <button type="button" class="sb-btn" data-act="vortexLure">Drop Vortex Lure</button>
        </div>`;
    } else if (activeTab === 'hive') {
      const dirs = (GAME.directives || []).map((d) => `<button type="button" class="sb-btn" data-dir="${d.id}" aria-pressed="${eng?.windowDirective === d.id}">${d.name}</button>`).join('');
      const ovs = (GAME.overrides || []).map((o) => `<button type="button" class="sb-btn" data-ov="${o.id}">${o.name}</button>`).join('');
      body.innerHTML = `
        <div class="sb-sec">Live Window Directive</div>
        <div class="sb-grid">${dirs}</div>
        <div class="sb-sec">Activate Override / Gambit</div>
        <div class="sb-grid">${ovs}</div>
        <div class="sb-sec">Phase C Intel &amp; Card Draft</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn primary" data-act="openDraft">Open Pick 2/5 Draft</button>
          <button type="button" class="sb-btn" data-act="signalSpoof">Signal Spoof (R105)</button>
        </div>`;
    } else if (activeTab === 'world') {
      body.innerHTML = `
        <div class="sb-sec">World Visibility &amp; Events</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn primary" data-act="revealMap">Reveal Full Planet</button>
          <button type="button" class="sb-btn" data-act="solarStorm">Trigger Solar Storm</button>
          <button type="button" class="sb-btn" data-act="quake">Trigger Tectonic Quake</button>
          <button type="button" class="sb-btn" data-act="nextWin">Advance Window +1</button>
        </div>`;
    } else if (activeTab === 'space') {
      const cov = Math.round((eng?.space?.dyson?.coveragePct || 0));
      const mega = eng?.space?.megastructure?.type || 'none';
      body.innerHTML = `
        <div class="sb-sec">Solar System &amp; Dyson Sphere</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn primary" data-act="enterSpace">Unlock &amp; Enter Space</button>
          <button type="button" class="sb-btn" data-act="enterPlanet">Return to Planet</button>
          <button type="button" class="sb-btn" data-act="dyson25">Dyson 25%</button>
          <button type="button" class="sb-btn" data-act="dyson65">Dyson 65%</button>
          <button type="button" class="sb-btn" data-act="dyson100">Dyson 100% (${cov}%)</button>
          <button type="button" class="sb-btn" data-act="starLift">Corona Star-Lift</button>
        </div>
        <div class="sb-sec">Kardashev-II Megastructure (R74)</div>
        <div class="sb-grid">
          <button type="button" class="sb-btn" data-mega="star_lance" aria-pressed="${mega === 'star_lance'}">Star-Lance</button>
          <button type="button" class="sb-btn" data-mega="shkadov_foundry" aria-pressed="${mega === 'shkadov_foundry'}">Shkadov Foundry</button>
          <button type="button" class="sb-btn" data-mega="matrioshka_shells" aria-pressed="${mega === 'matrioshka_shells'}">Matrioshka Shells</button>
          <button type="button" class="sb-btn" data-mega="none" aria-pressed="${mega === 'none'}">Clear Mega</button>
        </div>`;
    }

    body.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => handleAction(b.dataset.act));
    });
    body.querySelectorAll('[data-dir]').forEach((b) => {
      b.addEventListener('click', () => {
        const e = getEngine();
        if (!e) return;
        e.windowDirective = b.dataset.dir;
        e.directiveLocked = true;
        e.logEvent?.(`SANDBOX: DIRECTIVE → ${b.dataset.dir.toUpperCase()}`);
        renderTab();
      });
    });
    body.querySelectorAll('[data-ov]').forEach((b) => {
      b.addEventListener('click', () => {
        const e = getEngine();
        if (!e) return;
        ensureLiveAccumulation(e);
        if (e.activeGambits) e.activeGambits[b.dataset.ov] = 35;
        e.logEvent?.(`SANDBOX: OVERRIDE ACTIVE → ${b.dataset.ov.toUpperCase()}`);
      });
    });
    body.querySelectorAll('[data-mega]').forEach((b) => {
      b.addEventListener('click', () => {
        const e = getEngine();
        if (!e) return;
        if (e.space && !e.space.unlocked && typeof e.unlockSpace === 'function') e.unlockSpace();
        if (e.space?.megastructure) {
          e.space.megastructure.type = b.dataset.mega;
          e.space.megastructure.progress = b.dataset.mega === 'none' ? 0 : 1;
        }
        if (renderer) { renderer.zoom = 1.65; renderer.targetZoom = 1.65; }
        renderTab();
      });
    });
  }

  function handleAction(act) {
    const eng = getEngine();
    if (!eng) return;
    const core = eng.bivouacs?.[0] || { x: 0, y: 0 };

    if (act === 'startNow') {
      ensureLiveAccumulation(eng);
    } else if (act === 'grantRes') {
      if (eng.resources) {
        eng.resources.common = (eng.resources.common || 0) + 500;
        eng.resources.uncommon = (eng.resources.uncommon || 0) + 500;
        eng.resources.rare = (eng.resources.rare || 0) + 500;
        eng.resources.exotic = (eng.resources.exotic || 0) + 250;
        eng.resources.nevenite = (eng.resources.nevenite || 0) + 50;
      }
    } else if (act === 'spd1') { eng.setSpeed?.(1); }
    else if (act === 'spd2') { eng.setSpeed?.(2); }
    else if (act === 'spd4') { eng.setSpeed?.(4); }
    else if (act === 'spd8') { eng.speedMult = 8; }
    else if (act === 'spawn10') { spawnPlayerBatch(eng, 10); }
    else if (act === 'spawn50') { spawnPlayerBatch(eng, 50); }
    else if (act === 'spawn200') { spawnPlayerBatch(eng, 200); }
    else if (act === 'groundRivals') {
      for (let i = 0; i < eng.maxProbes; i++) {
        if (eng.alive[i] && eng.faction[i] > 0) eng.isAerial[i] = 0;
      }
      eng.logEvent?.('SANDBOX: ALL RIVAL PROBES GROUNDED');
    } else if (act === 'camCore') {
      if (renderer) { renderer.targetZoom = 0.16; renderer.focusWorld?.(core.x, core.y); }
    } else if (act === 'camVein') {
      const nd = (eng.nodes || []).find((n) => n && n.amount > 10 && Math.hypot(n.x - core.x, n.y - core.y) < 0.25) || eng.nodes?.[0];
      if (nd && renderer) { renderer.targetZoom = 0.14; renderer.focusWorld?.(nd.x, nd.y); }
    } else if (act === 'camRival') {
      const rv = (eng.rivals || []).find((r) => r && r.alive);
      if (rv && renderer) {
        eng.revealFog?.(rv.x, rv.y, 0.25);
        renderer.targetZoom = 0.22;
        renderer.focusWorld?.(rv.x, rv.y);
      }
    } else if (act === 'camOrbit') {
      if (renderer) { renderer.targetZoom = 0.72; }
    } else if (act === 'placeHelio') {
      ensureLiveAccumulation(eng);
      placeHeliostat(eng, 0, core.x + 0.035, core.y + 0.015, core.x, core.y);
      eng.logEvent?.('SANDBOX: MODULAR HELIOSTAT DEPLOYED', core.x + 0.035, core.y + 0.015);
    } else if (act === 'addHub') {
      ensureLiveAccumulation(eng);
      eng.bivouacs?.push({ x: core.x - 0.04, y: core.y + 0.025, hp: 100, maxHp: 100, isCore: false, builtAt: eng.totalTime || 0 });
      eng.logEvent?.('SANDBOX: BIOFILM HUB DEPLOYED', core.x - 0.04, core.y + 0.025);
    } else if (act === 'addCache') {
      ensureLiveAccumulation(eng);
      eng.caches?.push({ x: core.x + 0.03, y: core.y - 0.02, hp: 80, maxHp: 80, stored: 0 });
      eng.logEvent?.('SANDBOX: RESOURCE CACHE DEPLOYED', core.x + 0.03, core.y - 0.02);
    } else if (act === 'addRelay') {
      ensureLiveAccumulation(eng);
      eng.relays?.push({ x: core.x + 0.05, y: core.y + 0.02, hp: 80, maxHp: 80, radius: 0.08 });
      eng.logEvent?.('SANDBOX: SIGNAL RELAY DEPLOYED', core.x + 0.05, core.y + 0.02);
    } else if (act === 'pingCore') {
      ensureLiveAccumulation(eng);
      eng.placePing?.(core.x + 0.025, core.y + 0.015, 0.2);
    } else if (act === 'endospore') {
      ensureLiveAccumulation(eng);
      launchEndospore(eng, 0, core.x, core.y, core.x + 0.08, core.y - 0.04);
      eng.logEvent?.('SANDBOX: ENDOSPORE LAUNCHED', core.x, core.y);
    } else if (act === 'whipSling') {
      ensureLiveAccumulation(eng);
      triggerWhipSling(eng, 0);
      eng.logEvent?.('SANDBOX: WHIP-SLING TRIGGERED', core.x, core.y);
    } else if (act === 'vortexLure') {
      ensureLiveAccumulation(eng);
      eng.triggerVortexLure?.(core.x + 0.04, core.y - 0.02);
    } else if (act === 'openDraft') {
      eng._enterIntrospection?.();
      openIntrospectionModal?.();
    } else if (act === 'signalSpoof') {
      ensureLiveAccumulation(eng);
      const decoy = eng.windowDirective === 'expansion' ? 'aggression' : 'expansion';
      activateSignalSpoof(eng, 0, { shownDirection: decoy, shownScale: 'swarm' });
      eng.logEvent?.(`SANDBOX: SIGNAL SPOOF ACTIVE (${decoy.toUpperCase()})`);
    } else if (act === 'revealMap') {
      for (let gx = -0.9; gx <= 0.9; gx += 0.3) {
        for (let gy = -0.75; gy <= 0.75; gy += 0.3) {
          eng.revealFog?.(gx, gy, 0.35);
        }
      }
      eng.logEvent?.('SANDBOX: FULL PLANET FOG REVEALED');
    } else if (act === 'solarStorm') {
      ensureLiveAccumulation(eng);
      if (eng.weather) eng.weather.solarStormTimer = 25;
      eng.logEvent?.('SANDBOX: SOLAR STORM TRIGGERED');
    } else if (act === 'quake') {
      ensureLiveAccumulation(eng);
      eng.triggerQuake?.();
    } else if (act === 'nextWin') {
      eng.windowNum = (eng.windowNum || 1) + 1;
      eng.logEvent?.(`SANDBOX: ADVANCED TO WINDOW ${eng.windowNum}`);
    } else if (act === 'enterSpace') {
      ensureLiveAccumulation(eng);
      if (eng.space && !eng.space.unlocked && typeof eng.unlockSpaceSystem === 'function') eng.unlockSpaceSystem();
      else if (eng.space) eng.space.unlocked = true;
      if (renderer) { renderer.zoom = 1.65; renderer.targetZoom = 1.65; }
    } else if (act === 'enterPlanet') {
      if (renderer) { renderer.zoom = 0.24; renderer.targetZoom = 0.24; renderer.focusWorld?.(core.x, core.y); }
    } else if (act === 'dyson25' || act === 'dyson65' || act === 'dyson100') {
      if (eng.space && !eng.space.unlocked && typeof eng.unlockSpaceSystem === 'function') eng.unlockSpaceSystem();
      const pct = act === 'dyson25' ? 25 : (act === 'dyson65' ? 65 : 100);
      if (eng.space?.dyson) {
        eng.space.dyson.coveragePct = pct;
        eng.space.dyson.ringCoverage = pct / 100;
        eng.space.dyson.ringClosed = pct >= 100;
      }
      if (renderer) { renderer.zoom = 1.65; renderer.targetZoom = 1.65; }
    } else if (act === 'starLift') {
      if (eng.space && !eng.space.unlocked && typeof eng.unlockSpaceSystem === 'function') eng.unlockSpaceSystem();
      eng.activateSpaceOverride?.('corona_star_lift');
      if (renderer) { renderer.zoom = 1.65; renderer.targetZoom = 1.65; }
    }

    renderStats();
    renderTab();
    saveNow?.();
  }

  function syncOpen() {
    drawer.hidden = !isOpen;
    btnToggle.setAttribute('aria-expanded', String(isOpen));
    btnToggle.setAttribute('aria-pressed', String(isOpen));
    if (isOpen) {
      renderStats();
      renderTab();
    }
  }

  btnToggle.addEventListener('click', () => {
    isOpen = !isOpen;
    persist();
    syncOpen();
  });

  drawer.querySelectorAll('.sb-tab').forEach((b) => {
    b.addEventListener('click', () => {
      activeTab = b.dataset.tab;
      persist();
      renderTab();
    });
  });

  const timer = setInterval(() => {
    if (isOpen) renderStats();
  }, 350);

  syncOpen();
  return {
    open: () => { isOpen = true; persist(); syncOpen(); },
    close: () => { isOpen = false; persist(); syncOpen(); },
    destroy: () => clearInterval(timer)
  };
}
