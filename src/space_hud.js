// Phase 4b: Unified Space Input Surface (M3 Reachability R38, R40-R43 + D1 R74-R78, R83).
// Pure-DOM obsidian glass instrument: 0 GPU draws, hidden outside Space view & Theater Mode (H).
// Uses safe DOM APIs only (no raw innerHTML). Flat-bundle safe (no shared top-level const/let/class).

import { GAME } from './catalog.js';

export function createSpaceHud(opts) {
  const {
    renderer,
    audio,
    getEngine,
    saveNow,
    openSeedLaunchModal,
    isBlockingModalOpen
  } = opts || {};

  const TABS = [
    { id: 'orbital', label: 'ORBITAL' },
    { id: 'fleet', label: 'FLEET' },
    { id: 'dyson', label: 'DYSON' },
    { id: 'hazards', label: 'HAZARDS' },
    { id: 'ngplus', label: 'NG+' }
  ];

  const TRAIT_OPTIONS = [
    { id: 'solar_efficiency', label: 'SOLAR EFFICIENCY', value: 1.0, min: 0.25, max: 2.5 },
    { id: 'swarm_metabolism', label: 'SWARM METABOLISM', value: 1.0, min: 0.25, max: 2.5 },
    { id: 'relay_bandwidth', label: 'RELAY BANDWIDTH', value: 1.0, min: 0.25, max: 2.5 },
    { id: 'shell_resilience', label: 'SHELL RESILIENCE', value: 1.0, min: 0.25, max: 2.5 }
  ];

  const state = {
    open: false,
    tab: 'orbital',
    selectedBodyId: 0,
    placementMode: null, // null | 'relay' | 'jammer'
    kineticRodArmedBodyId: -1,
    kineticRodArmTs: 0,
    relayDropMode: 'relay',
    standingOrder: 'expand',
    shepherdMode: 'dyson_orbit',
    shepherdTargetBodyId: 0,
    patrolWaypoints: [],
    patrolRule: 'engage',
    selectedRelicIdx: 0,
    selectedTraitIds: ['solar_efficiency', 'swarm_metabolism'],
    feedbackMsg: '',
    feedbackTone: 'info',
    feedbackUntil: 0,
    lastSyncTs: 0,
    lastDrawerSig: ''
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clickSfx() {
    if (audio && typeof audio.playUiClick === 'function') audio.playUiClick();
  }

  function setFeedback(msg, tone) {
    state.feedbackMsg = String(msg || '');
    state.feedbackTone = tone || 'info';
    state.feedbackUntil = Date.now() + 4500;
    syncNow(true);
  }

  function isSpaceView() {
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    if (!eng || !eng.space || !eng.space.unlocked) return false;
    const zFull = GAME.space?.zoomSystemFull ?? 1.15;
    return Boolean(renderer && renderer.zoom >= zFull);
  }

  function getBodies(eng) {
    return Array.isArray(eng?.space?.bodies) ? eng.space.bodies : [];
  }

  function getSelectedBody(eng) {
    const bodies = getBodies(eng);
    if (bodies.length === 0) return null;
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].id === state.selectedBodyId) return bodies[i];
    }
    state.selectedBodyId = bodies[0].id;
    return bodies[0];
  }

  function getBodyPos(eng, bodyId) {
    const sp = eng?.space;
    if (!sp || !Array.isArray(sp.bodies) || !sp.bodyX || !sp.bodyY) return { wx: 0.35, wy: 0.15 };
    for (let i = 0; i < sp.bodies.length; i++) {
      if (sp.bodies[i].id === bodyId) {
        return { wx: sp.bodyX[i] || 0, wy: sp.bodyY[i] || 0 };
      }
    }
    return { wx: 0.35, wy: 0.15 };
  }

  function fmtLagShort(preview) {
    if (!preview || !preview.reachable || preview.occluded || !Number.isFinite(preview.lagSec)) {
      return 'OCCLUDED';
    }
    const sec = Math.round(preview.lagSec);
    const hops = Array.isArray(preview.hops) ? Math.max(0, preview.hops.length - 1) : 0;
    if (sec <= 0) return 'LAG 0S';
    return hops > 1 ? `LAG ${sec}S · ${hops} HOPS` : `LAG ${sec}S`;
  }

  function fmtNum(v) {
    if (!Number.isFinite(v)) return '0';
    return Math.round(v).toLocaleString();
  }

  function setPlacementMode(mode) {
    state.placementMode = state.placementMode === mode ? null : mode;
    if (renderer && renderer.spaceRenderer) {
      renderer.spaceRenderer.placementMode = state.placementMode;
      if (!state.placementMode) renderer.spaceRenderer.placementHover = null;
    }
    if (state.placementMode === 'relay') {
      setFeedback('CLICK MAP TO DEPLOY LAGRANGE RELAY · ESC CANCEL', 'info');
    } else if (state.placementMode === 'jammer') {
      setFeedback('CLICK MAP TO DEPLOY LAGRANGE JAMMER · ESC CANCEL', 'warn');
    } else {
      syncNow(true);
    }
  }

  function selectBody(bodyId) {
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    const bodies = getBodies(eng);
    const found = bodies.find((b) => b.id === (bodyId | 0));
    if (!found) return false;
    state.selectedBodyId = found.id;
    state.kineticRodArmedBodyId = -1;
    if (renderer && renderer.spaceRenderer) {
      renderer.spaceRenderer.selectedBodyId = found.id;
    }
    syncNow(true);
    return true;
  }

  function cycleBody(delta) {
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    const bodies = getBodies(eng);
    if (bodies.length === 0) return;
    let idx = bodies.findIndex((b) => b.id === state.selectedBodyId);
    if (idx < 0) idx = 0;
    idx = (idx + delta + bodies.length) % bodies.length;
    selectBody(bodies[idx].id);
    clickSfx();
  }

  function openTab(tabId) {
    if (!TABS.some((t) => t.id === tabId)) return;
    if (state.open && state.tab === tabId) {
      state.open = false;
    } else {
      state.tab = tabId;
      state.open = true;
    }
    state.lastDrawerSig = '';
    clickSfx();
    syncNow(true);
  }

  function closeDrawer() {
    if (!state.open) return false;
    state.open = false;
    state.lastDrawerSig = '';
    syncNow(true);
    return true;
  }

  // ---- DOM Construction (pure safe DOM APIs, zero innerHTML) ----
  const hasDom = typeof document !== 'undefined' && document.body;
  let dockEl = null;
  let dockPrevBtn = null;
  let dockBodyName = null;
  let dockNextBtn = null;
  let dockLagBadge = null;
  let dockEnergyBadge = null;
  let dockBanner = null;
  const dockTabBtns = Object.create(null);

  let drawerEl = null;
  let drawerTitleEl = null;
  let drawerCloseBtn = null;
  let drawerFeedbackEl = null;
  let drawerBodyEl = null;

  if (hasDom) {
    // 1. Compact bottom-left Command Dock
    dockEl = el('div', 'space-dock');
    dockEl.id = 'spaceCommandDock';
    dockEl.hidden = true;
    dockEl.setAttribute('role', 'region');
    dockEl.setAttribute('aria-label', 'Space Command Dock');

    dockBanner = el('div', 'space-dock-banner');
    dockBanner.id = 'spacePlacementBanner';
    dockBanner.hidden = true;
    dockEl.appendChild(dockBanner);

    const dockRow = el('div', 'space-dock-row');
    const bodyPill = el('div', 'space-body-pill');
    dockPrevBtn = el('button', 'space-pill-btn', '<');
    dockPrevBtn.type = 'button';
    dockPrevBtn.id = 'btnSpacePrevBody';
    dockPrevBtn.setAttribute('aria-label', 'Previous star system body');
    dockPrevBtn.addEventListener('click', () => cycleBody(-1));

    dockBodyName = el('span', 'space-body-name', 'HOME WORLD');
    dockBodyName.id = 'spaceSelectedBodyName';

    dockNextBtn = el('button', 'space-pill-btn', '>');
    dockNextBtn.type = 'button';
    dockNextBtn.id = 'btnSpaceNextBody';
    dockNextBtn.setAttribute('aria-label', 'Next star system body');
    dockNextBtn.addEventListener('click', () => cycleBody(1));

    bodyPill.appendChild(dockPrevBtn);
    bodyPill.appendChild(dockBodyName);
    bodyPill.appendChild(dockNextBtn);
    dockRow.appendChild(bodyPill);

    dockLagBadge = el('span', 'space-badge num', 'LAG 0S');
    dockLagBadge.id = 'spaceLagBadge';
    dockRow.appendChild(dockLagBadge);

    dockEnergyBadge = el('span', 'space-badge space-badge-energy num', 'E 60/100');
    dockEnergyBadge.id = 'spaceEnergyBadge';
    dockRow.appendChild(dockEnergyBadge);

    const tabsWrap = el('div', 'space-tabs');
    tabsWrap.setAttribute('role', 'tablist');
    tabsWrap.setAttribute('aria-label', 'Space command categories');
    for (let i = 0; i < TABS.length; i++) {
      const t = TABS[i];
      const b = el('button', 'space-tab-btn', t.label);
      b.type = 'button';
      b.id = `tabSpace_${t.id}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('data-space-tab', t.id);
      b.setAttribute('aria-selected', 'false');
      b.addEventListener('click', () => openTab(t.id));
      dockTabBtns[t.id] = b;
      tabsWrap.appendChild(b);
    }
    dockRow.appendChild(tabsWrap);
    dockEl.appendChild(dockRow);
    document.body.appendChild(dockEl);

    // 2. Collapsible right-edge Command Drawer
    drawerEl = el('aside', 'space-drawer');
    drawerEl.id = 'spaceCommandDrawer';
    drawerEl.hidden = true;
    drawerEl.setAttribute('aria-label', 'Space Command Drawer');

    const head = el('div', 'space-drawer-head');
    drawerTitleEl = el('h2', 'space-drawer-title', 'ORBITAL COMMAND');
    drawerTitleEl.id = 'spaceDrawerTitle';
    drawerCloseBtn = el('button', 'space-close-btn', '×');
    drawerCloseBtn.type = 'button';
    drawerCloseBtn.id = 'btnSpaceCloseDrawer';
    drawerCloseBtn.setAttribute('aria-label', 'Close Space Command Drawer');
    drawerCloseBtn.addEventListener('click', () => {
      clickSfx();
      closeDrawer();
    });
    head.appendChild(drawerTitleEl);
    head.appendChild(drawerCloseBtn);
    drawerEl.appendChild(head);

    drawerFeedbackEl = el('div', 'space-feedback');
    drawerFeedbackEl.id = 'spaceFeedback';
    drawerFeedbackEl.hidden = true;
    drawerEl.appendChild(drawerFeedbackEl);

    drawerBodyEl = el('div', 'space-drawer-body');
    drawerBodyEl.id = 'spaceDrawerBody';
    drawerEl.appendChild(drawerBodyEl);

    document.body.appendChild(drawerEl);
  }

  // ---- Action Helpers ----
  function deployNearSelected(kind) {
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    if (!eng || !eng.space) return;
    const body = getSelectedBody(eng);
    const pos = getBodyPos(eng, body ? body.id : 0);
    const count = kind === 'relay'
      ? (eng.space.relays?.nodes?.length || 1)
      : (eng.space.jammers?.nodes?.length || 0);
    const ang = (count * 1.15) + 0.45;
    const wx = Math.max(-1.4, Math.min(1.4, pos.wx + Math.cos(ang) * 0.14));
    const wy = Math.max(-1.4, Math.min(1.4, pos.wy + Math.sin(ang) * 0.14));
    deployAtWorld(kind, wx, wy, body ? body.id : -1);
  }

  function deployAtWorld(kind, wx, wy, targetBodyId) {
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    if (!eng || !eng.space) return false;
    if (kind === 'relay') {
      const res = eng.buildLagrangeRelay?.(wx, wy, 0, false);
      if (res && res.ok) {
        clickSfx();
        setFeedback(`LAGRANGE RELAY #${res.node?.id ?? ''} ONLINE`, 'ok');
        return true;
      }
      setFeedback(`RELAY BLOCKED: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
      return false;
    }
    if (kind === 'jammer') {
      const res = eng.deployLagrangeJammer?.({
        x: wx,
        y: wy,
        radius: 0.22,
        jamLagSec: 25,
        faction: 0,
        targetBodyId: Number.isFinite(targetBodyId) ? targetBodyId : -1
      });
      if (res && res.ok) {
        clickSfx();
        setFeedback(`LAGRANGE JAMMER #${res.jammerId} DEPLOYED`, 'ok');
        return true;
      }
      setFeedback(`JAMMER BLOCKED: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
      return false;
    }
    return false;
  }

  function getRelicOptions(eng) {
    const out = [];
    const mem = eng?.memory;
    if (Array.isArray(mem)) {
      for (let i = 0; i < mem.length; i++) {
        const bp = mem[i];
        if (bp && bp.name) {
          out.push({ id: bp.id || `bp_${i}`, name: String(bp.name).toUpperCase(), kind: bp.kind || 'blueprint' });
        }
      }
    }
    if (out.length === 0) {
      out.push({ id: 'archived_core_schema', name: 'ARCHIVED CORE SCHEMA', kind: 'core' });
    }
    return out;
  }

  function buildSelectedTraits() {
    const picked = [];
    for (let i = 0; i < state.selectedTraitIds.length && picked.length < 2; i++) {
      const id = state.selectedTraitIds[i];
      const spec = TRAIT_OPTIONS.find((t) => t.id === id);
      if (spec) picked.push({ id: spec.id, value: spec.value, min: spec.min, max: spec.max });
    }
    return picked;
  }

  // ---- Tab Renderers (safe DOM only) ----
  function makeCard(titleText) {
    const card = el('section', 'space-card');
    if (titleText) card.appendChild(el('h3', 'space-card-title', titleText));
    return card;
  }

  function makeKvRow(label, value, toneClass) {
    const row = el('div', 'space-kv');
    row.appendChild(el('span', 'space-kv-label', label));
    row.appendChild(el('span', `space-kv-val num${toneClass ? ' ' + toneClass : ''}`, value));
    return row;
  }

  function makeBtn(id, label, cls, onClick, disabled) {
    const b = el('button', `space-btn${cls ? ' ' + cls : ''}`, label);
    b.type = 'button';
    if (id) b.id = id;
    b.disabled = Boolean(disabled);
    b.addEventListener('click', onClick);
    return b;
  }

  function renderOrbitalTab(eng, body) {
    const frag = document.createDocumentFragment();
    const sp = eng.space;
    const bodyId = body ? body.id : 0;
    const tel = eng.getLaggedBodyTelemetry?.(bodyId);
    const prev = eng.previewSpaceCommandLag?.(bodyId);
    const lagTag = fmtLagShort(prev);
    const avatarBodyId = sp.avatar ? (sp.avatar.bodyId | 0) : (sp.avatarBody ?? 0);

    // Card 1: Telemetry & Focus
    const cTel = makeCard(`${(body?.name || 'HOME WORLD').toUpperCase()} · TELEMETRY`);
    cTel.appendChild(makeKvRow('TELEMETRY', (tel?.label || 'LIVE').toUpperCase(), tel?.occluded ? 'tone-rose' : 'tone-seaglass'));
    cTel.appendChild(makeKvRow('CMD LAG', lagTag, prev?.occluded ? 'tone-rose' : 'tone-solar'));
    const ownerLabel = body?.owner === 0 ? 'PLAYER' : (body?.owner > 0 ? `RIVAL #${body.owner}` : 'UNCLAIMED');
    cTel.appendChild(makeKvRow('CONTROL', ownerLabel));
    const snapProbes = tel?.snapshot ? (tel.snapshot.playerProbes ?? tel.snapshot.probes ?? 0) : (body?.id === 0 ? (eng.probes?.length || 0) : 0);
    cTel.appendChild(makeKvRow('PROBES (LAGGED)', fmtNum(snapProbes)));
    cTel.appendChild(makeKvRow('MASS REMAINING', fmtNum(body?.remainingMass || 0)));
    cTel.appendChild(makeKvRow('SPACE AVATAR', avatarBodyId === bodyId ? 'STATIONED HERE (0S LAG)' : `AT BODY #${avatarBodyId}`, avatarBodyId === bodyId ? 'tone-seaglass' : ''));

    const quickGrid = el('div', 'space-btn-grid');
    quickGrid.appendChild(makeBtn('btnSpaceFocusBody', 'FOCUS PLANET', '', () => {
      eng.requestPlanetFocus?.(bodyId);
      clickSfx();
      setFeedback(`FOCUSED ${body?.name?.toUpperCase() || 'BODY'}`, 'ok');
    }, false));
    quickGrid.appendChild(makeBtn('btnSpaceAvatarTransfer', 'TRANSFER AVATAR', '', () => {
      const res = eng.avatarTransfer?.(bodyId);
      if (res && res.ok) {
        clickSfx();
        setFeedback(res.alreadyThere ? 'AVATAR ALREADY HERE' : `AVATAR TRANSIT ${Math.round(res.transitSec || 0)}S`, 'ok');
      } else {
        setFeedback(`AVATAR BLOCKED: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
      }
    }, avatarBodyId === bodyId));
    quickGrid.appendChild(makeBtn('btnSpaceMassDriver', `MASS DRIVER · ${lagTag}`, '', () => {
      let res = null;
      if (body && body.owner === 0) {
        res = eng.installMassDriver?.(bodyId, 0);
      } else {
        res = eng.issueSpaceCommand?.({
          targetNodeId: bodyId,
          targetType: 'body',
          targetEntityId: bodyId,
          action: 'build_mass_driver'
        });
      }
      if (res && res.ok) {
        clickSfx();
        setFeedback(`MASS DRIVER ORDERED (${body?.name?.toUpperCase() || bodyId})`, 'ok');
      } else {
        setFeedback(`MASS DRIVER: ${String(res?.reason || res?.msg || 'BLOCKED').toUpperCase()}`, 'warn');
      }
    }, Boolean(body?.hasMassDriver)));
    cTel.appendChild(quickGrid);

    // Standing Order row (R40)
    const orderRow = el('div', 'space-inline-row');
    const orderSel = el('select', 'space-select');
    orderSel.id = 'selSpaceStandingOrder';
    orderSel.setAttribute('aria-label', 'Standing order');
    const orders = [
      { v: 'expand', t: 'ORDER: EXPAND' },
      { v: 'fortify', t: 'ORDER: FORTIFY' },
      { v: 'conserve', t: 'ORDER: CONSERVE' }
    ];
    for (let i = 0; i < orders.length; i++) {
      const o = el('option', '', orders[i].t);
      o.value = orders[i].v;
      if (orders[i].v === state.standingOrder) o.selected = true;
      orderSel.appendChild(o);
    }
    orderSel.addEventListener('change', () => { state.standingOrder = orderSel.value; });
    orderRow.appendChild(orderSel);
    orderRow.appendChild(makeBtn('btnSpaceSendOrder', `SEND · ${lagTag}`, '', () => {
      const res = eng.issueSpaceCommand?.({
        targetNodeId: bodyId,
        targetType: 'body',
        targetEntityId: bodyId,
        action: 'set_standing_order',
        payload: { order: state.standingOrder }
      });
      if (res && res.ok) {
        clickSfx();
        setFeedback(`ORDER ${state.standingOrder.toUpperCase()} DISPATCHED (${Math.round(res.lagSec || 0)}S)`, 'ok');
      } else {
        setFeedback(String(res?.msg || res?.reason || 'OCCLUDED').toUpperCase(), 'warn');
      }
    }, Boolean(prev?.occluded)));
    cTel.appendChild(orderRow);
    // R40: Director-led Autonomous Seed Vessel Expedition launcher
    const expRow = el('div', 'space-inline-row');
    expRow.appendChild(makeBtn('btnSpaceLaunchExpedition', `LAUNCH SEED VESSEL · 20C 2E`, '', () => {
      const res = eng.launchSeedVesselExpedition?.(bodyId, { standingOrder: state.standingOrder });
      if (res && res.ok) {
        clickSfx();
        setFeedback(`SEED VESSEL #${res.expedition.id} LAUNCHED (${Math.round(res.transitSec || 0)}S)`, 'ok');
      } else {
        setFeedback(`EXPEDITION: ${String(res?.reason || 'BLOCKED').toUpperCase()}`, 'warn');
      }
    }, false));
    cTel.appendChild(expRow);
    frag.appendChild(cTel);

    // Card 2: O2S Warfare (R38)
    const o2s = sp.o2s;
    const cap = GAME.space?.o2s?.orbitalEnergyCap ?? 100;
    const curE = o2s ? Math.floor(o2s.orbitalEnergy || 0) : 0;
    const cO2s = makeCard(`ORBITAL WARFARE (O2S) · E ${curE}/${cap}`);
    const barTrack = el('div', 'space-bar-track');
    const barFill = el('div', 'space-bar-fill');
    barFill.style.width = `${Math.max(0, Math.min(100, (curE / Math.max(1, cap)) * 100))}%`;
    barTrack.appendChild(barFill);
    cO2s.appendChild(barTrack);

    const dropRow = el('div', 'space-inline-row');
    const dropSel = el('select', 'space-select');
    dropSel.id = 'selSpaceRelayDropMode';
    dropSel.setAttribute('aria-label', 'Relay drop payload mode');
    const dropModes = [
      { v: 'relay', t: 'DROP MODE: RELAY' },
      { v: 'squad', t: 'DROP MODE: SQUAD' },
      { v: 'quarantine_smelter', t: 'DROP MODE: SMELTER' }
    ];
    for (let i = 0; i < dropModes.length; i++) {
      const o = el('option', '', dropModes[i].t);
      o.value = dropModes[i].v;
      if (dropModes[i].v === state.relayDropMode) o.selected = true;
      dropSel.appendChild(o);
    }
    dropSel.addEventListener('change', () => { state.relayDropMode = dropSel.value; });
    dropRow.appendChild(dropSel);
    cO2s.appendChild(dropRow);

    const tools = GAME.space?.o2s?.tools || {};
    const tickHz = GAME.space?.tickRateHz || 10;
    const o2sGrid = el('div', 'space-btn-col');
    const toolDefs = [
      { id: 'shade_array', name: 'SHADE ARRAY', warn: '0 CRUST BURN' },
      { id: 'kinetic_rod', name: 'KINETIC ROD', warn: 'BURNS 1800 CRUST' },
      { id: 'relay_drop', name: 'RELAY DROP', warn: state.relayDropMode.toUpperCase() },
      { id: 'signal_jam', name: 'SIGNAL JAM', warn: 'DISRUPTS RIVAL' }
    ];
    for (let i = 0; i < toolDefs.length; i++) {
      const td = toolDefs[i];
      const cfg = tools[td.id] || { energyCost: 20 };
      const cdTicks = o2s?.cooldowns?.[td.id] || 0;
      const cdSec = Math.ceil(cdTicks / tickHz);
      const isArmedRod = td.id === 'kinetic_rod' && state.kineticRodArmedBodyId === bodyId && (Date.now() - state.kineticRodArmTs) < 8000;
      const lbl = isArmedRod
        ? `CONFIRM KINETIC ROD (${cfg.energyCost}E · BURNS CRUST)`
        : `${td.name} (${cfg.energyCost}E · ${cdSec > 0 ? `CD ${cdSec}S` : lagTag})`;
      const disabled = Boolean(prev?.occluded) || cdTicks > 0 || curE < cfg.energyCost;
      const cls = isArmedRod ? 'space-btn-danger' : (td.id === 'kinetic_rod' ? 'space-btn-warn' : '');
      o2sGrid.appendChild(makeBtn(`btnO2s_${td.id}`, lbl, cls, () => {
        if (td.id === 'kinetic_rod' && !isArmedRod) {
          state.kineticRodArmedBodyId = bodyId;
          state.kineticRodArmTs = Date.now();
          clickSfx();
          setFeedback('ARMED: CLICK KINETIC ROD AGAIN TO CONFIRM UNCONDITIONAL CRUST BURN', 'warn');
          return;
        }
        state.kineticRodArmedBodyId = -1;
        const res = eng.issueO2STool?.({
          tool: td.id,
          targetBodyId: bodyId,
          payloadMode: state.relayDropMode
        });
        if (res && res.ok) {
          clickSfx();
          setFeedback(res.warning || `${td.name} DISPATCHED (${Math.round(res.lagSec || 0)}S)`, td.id === 'kinetic_rod' ? 'warn' : 'ok');
        } else {
          setFeedback(`${td.name}: ${String(res?.reason || res?.msg || 'FAILED').toUpperCase()}`, 'warn');
        }
      }, disabled));
    }
    cO2s.appendChild(o2sGrid);
    frag.appendChild(cO2s);

    // Card 3: Contextual Body Actions (Gas Giant R75 / Mineable Asteroid R76)
    const ggRec = sp.starLift?.gasGiants?.find((g) => g.bodyId === bodyId);
    if (body?.kind === 'gas_giant' || ggRec) {
      const cGg = makeCard('GAS-GIANT SKIMMING');
      const remExo = ggRec ? Math.round(ggRec.exoticReservoir || 0) : 0;
      cGg.appendChild(makeKvRow('EXOTIC RESERVOIR', fmtNum(remExo), 'tone-violet'));
      cGg.appendChild(makeBtn('btnSpaceSkimGasGiant', 'SKIM GAS GIANT (500 EXOTIC)', 'space-btn-primary', () => {
        const res = eng.skimGasGiant?.(bodyId, 500);
        if (res && res.ok) {
          clickSfx();
          setFeedback(`SKIMMED ${Math.round(res.skimmed)} EXOTIC (${Math.round(res.remainingReservoir)} LEFT)`, 'ok');
        } else {
          setFeedback(`SKIM: ${String(res?.reason || 'DEPLETED').toUpperCase()}`, 'warn');
        }
      }, remExo <= 0));
      frag.appendChild(cGg);
    }

    if (body?.kind === 'asteroid' || body?.kind === 'moon') {
      const cSh = makeCard('ASTEROID SHEPHERDING');
      const modeSel = el('select', 'space-select');
      modeSel.id = 'selSpaceShepherdMode';
      modeSel.setAttribute('aria-label', 'Shepherding transfer mode');
      const modes = [
        { v: 'dyson_orbit', t: 'TO: DYSON ORBIT' },
        { v: 'crater', t: 'TO: CRATER MASS DROP' },
        { v: 'impactor', t: 'TO: KINETIC IMPACTOR' }
      ];
      for (let i = 0; i < modes.length; i++) {
        const o = el('option', '', modes[i].t);
        o.value = modes[i].v;
        if (modes[i].v === state.shepherdMode) o.selected = true;
        modeSel.appendChild(o);
      }
      modeSel.addEventListener('change', () => {
        state.shepherdMode = modeSel.value;
        syncNow(true);
      });
      cSh.appendChild(modeSel);

      const tgtSel = el('select', 'space-select');
      tgtSel.id = 'selSpaceShepherdTarget';
      tgtSel.setAttribute('aria-label', 'Shepherding target body');
      const bodies = getBodies(eng);
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.id === bodyId) continue;
        const o = el('option', '', `TARGET: ${b.name.toUpperCase()}`);
        o.value = String(b.id);
        if (b.id === state.shepherdTargetBodyId) o.selected = true;
        tgtSel.appendChild(o);
      }
      if (tgtSel.options.length > 0 && !bodies.some((b) => b.id === state.shepherdTargetBodyId && b.id !== bodyId)) {
        state.shepherdTargetBodyId = Number(tgtSel.options[0].value);
      }
      tgtSel.addEventListener('change', () => { state.shepherdTargetBodyId = Number(tgtSel.value); });
      if (state.shepherdMode !== 'dyson_orbit') cSh.appendChild(tgtSel);

      cSh.appendChild(makeBtn('btnSpaceShepherd', 'SHEPHERD ASTEROID', 'space-btn-primary', () => {
        const res = eng.shepherdAsteroid?.({
          asteroidBodyId: bodyId,
          targetBodyId: state.shepherdTargetBodyId,
          mode: state.shepherdMode
        });
        if (res && res.ok) {
          clickSfx();
          setFeedback(`ASTEROID TRANSFER #${res.transferId} LAUNCHED (${state.shepherdMode.toUpperCase()})`, 'ok');
        } else {
          setFeedback(`SHEPHERD: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
        }
      }, (body.remainingMass || 0) <= 0));
      frag.appendChild(cSh);
    }

    return frag;
  }

  function renderFleetTab(eng, body) {
    const frag = document.createDocumentFragment();
    const sp = eng.space;
    const rel = sp.relays;
    const pat = sp.patrols;
    const aliveNodes = (rel?.nodes || []).filter((n) => n.alive).length;
    const maxNodes = GAME.space?.relay?.maxNodes ?? 64;

    // Card 1: Relays & Jammers (R40, R77)
    const cRel = makeCard(`RELAYS & JAMMERS · ${aliveNodes}/${maxNodes} NODES`);
    const cost = GAME.space?.relay?.relayBuildCost || { uncommon: 15, rare: 6, exotic: 2 };
    cRel.appendChild(makeKvRow('RELAY COST', `${cost.uncommon}U · ${cost.rare}R · ${cost.exotic}E`));
    const relGrid = el('div', 'space-btn-grid');
    relGrid.appendChild(makeBtn('btnSpaceDeployRelayMap', state.placementMode === 'relay' ? 'CANCEL RELAY (B)' : 'DEPLOY RELAY (MAP · B)', state.placementMode === 'relay' ? 'space-btn-primary' : '', () => {
      clickSfx();
      setPlacementMode('relay');
    }, false));
    relGrid.appendChild(makeBtn('btnSpaceDeployRelayNear', 'RELAY NEAR BODY', '', () => deployNearSelected('relay'), false));
    relGrid.appendChild(makeBtn('btnSpaceDeployJammerMap', state.placementMode === 'jammer' ? 'CANCEL JAMMER (J)' : 'DEPLOY JAMMER (MAP · J)', state.placementMode === 'jammer' ? 'space-btn-warn' : '', () => {
      clickSfx();
      setPlacementMode('jammer');
    }, false));
    relGrid.appendChild(makeBtn('btnSpaceDeployJammerNear', 'JAMMER NEAR BODY', '', () => deployNearSelected('jammer'), false));
    cRel.appendChild(relGrid);

    const aliveJammers = (sp.jammers?.nodes || []).filter((j) => j.alive);
    if (aliveJammers.length > 0) {
      const jList = el('div', 'space-list');
      for (let i = 0; i < aliveJammers.length; i++) {
        const jm = aliveJammers[i];
        const row = el('div', 'space-list-row');
        const tag = jm.faction === 0 ? 'ALLIED' : 'HOSTILE';
        row.appendChild(el('span', 'space-list-label num', `JAMMER #${jm.id} (${tag} · +${Math.round(jm.jamLagSec)}S)`));
        row.appendChild(makeBtn(`btnDestroyJammer_${jm.id}`, 'DESTROY', 'space-btn-xs space-btn-danger', () => {
          const res = eng.destroyLagrangeJammer?.(jm.id);
          if (res && res.ok) {
            clickSfx();
            setFeedback(`JAMMER #${jm.id} DESTROYED · ${res.flushedCount || 0} PACKETS FLUSHED`, 'ok');
          }
        }, false));
        jList.appendChild(row);
      }
      cRel.appendChild(jList);
    }
    frag.appendChild(cRel);

    // Card 2: Patrol Routes (R41)
    const routes = (pat?.routes || []).filter((r) => r.alive !== false && r.faction === 0);
    const maxRoutes = GAME.space?.patrol?.maxRoutesPerFaction ?? 8;
    const cPat = makeCard(`PATROL ROUTES · ${routes.length}/${maxRoutes}`);
    const wpSummary = state.patrolWaypoints.length > 0
      ? state.patrolWaypoints.map((w) => `#${w.id}`).join(' → ')
      : `NONE (WILL USE #0 → #${body ? body.id : 0})`;
    cPat.appendChild(makeKvRow('WAYPOINTS', wpSummary));
    const wpRow = el('div', 'space-btn-grid');
    wpRow.appendChild(makeBtn('btnSpaceAddWp', 'ADD SELECTED WP', '', () => {
      if (state.patrolWaypoints.length >= 6) {
        setFeedback('MAX 6 WAYPOINTS PER ROUTE', 'warn');
        return;
      }
      state.patrolWaypoints.push({ kind: 'body', id: body ? body.id : 0 });
      clickSfx();
      syncNow(true);
    }, state.patrolWaypoints.length >= 6));
    wpRow.appendChild(makeBtn('btnSpaceClearWp', 'CLEAR WPS', '', () => {
      state.patrolWaypoints = [];
      clickSfx();
      syncNow(true);
    }, state.patrolWaypoints.length === 0));
    cPat.appendChild(wpRow);

    const ruleRow = el('div', 'space-inline-row');
    const ruleSel = el('select', 'space-select');
    ruleSel.id = 'selSpacePatrolRule';
    ruleSel.setAttribute('aria-label', 'Patrol standing rule');
    const rules = ['engage', 'escort', 'retreat'];
    for (let i = 0; i < rules.length; i++) {
      const o = el('option', '', `RULE: ${rules[i].toUpperCase()}`);
      o.value = rules[i];
      if (rules[i] === state.patrolRule) o.selected = true;
      ruleSel.appendChild(o);
    }
    ruleSel.addEventListener('change', () => { state.patrolRule = ruleSel.value; });
    ruleRow.appendChild(ruleSel);
    ruleRow.appendChild(makeBtn('btnSpaceCreatePatrol', 'CREATE PATROL', 'space-btn-primary', () => {
      const wps = state.patrolWaypoints.length > 0
        ? state.patrolWaypoints.slice()
        : [{ kind: 'body', id: 0 }, { kind: 'body', id: body ? body.id : 0 }];
      const res = eng.createPatrolRoute?.({
        waypoints: wps,
        squadTemplate: 'escort',
        standingRule: state.patrolRule,
        faction: 0
      });
      if (res && res.ok) {
        state.patrolWaypoints = [];
        clickSfx();
        setFeedback(`PATROL ROUTE #${res.route?.id} ACTIVE`, 'ok');
      } else {
        setFeedback(`PATROL: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
      }
    }, routes.length >= maxRoutes));
    cPat.appendChild(ruleRow);

    if (routes.length > 0) {
      const rList = el('div', 'space-list');
      for (let i = 0; i < routes.length; i++) {
        const rt = routes[i];
        const row = el('div', 'space-list-row');
        row.appendChild(el('span', 'space-list-label num', `R#${rt.id} · ${rt.standingRule.toUpperCase()} · ${Math.round(rt.strength)}/${Math.round(rt.maxStrength)}`));
        const actWrap = el('div', 'space-row-actions');
        actWrap.appendChild(makeBtn(`btnPatrolRule_${rt.id}`, 'RULE', 'space-btn-xs', () => {
          const nextIdx = (rules.indexOf(rt.standingRule) + 1) % rules.length;
          eng.issueManualMilitarySpaceCommand?.(rt.id, 'set_rule', { standingRule: rules[nextIdx] });
          clickSfx();
          setFeedback(`ROUTE #${rt.id} RULE → ${rules[nextIdx].toUpperCase()}`, 'ok');
        }, false));
        actWrap.appendChild(makeBtn(`btnPatrolRefill_${rt.id}`, 'REFILL', 'space-btn-xs', () => {
          eng.issueManualMilitarySpaceCommand?.(rt.id, 'force_refill');
          clickSfx();
          setFeedback(`ROUTE #${rt.id} REFILL ORDERED`, 'ok');
        }, false));
        row.appendChild(actWrap);
        rList.appendChild(row);
      }
      cPat.appendChild(rList);
    }

    // Active Seed Vessel expeditions readout (R40)
    const exps = Array.isArray(rel?.expeditions) ? rel.expeditions.filter(e => e && e.alive) : [];
    if (exps.length > 0) {
      cPat.appendChild(makeKvRow('ACTIVE EXPEDITIONS', String(exps.length), 'tone-seaglass'));
      for (let i = 0; i < exps.length; i++) {
        const ex = exps[i];
        const pct = Math.round((ex.progress || 0) * 100);
        const stLbl = ex.status === 'in_transit' ? `${pct}% TRANSIT` : String(ex.status || 'ACTIVE').toUpperCase();
        cPat.appendChild(makeKvRow(
          `SEED #${ex.id} → ${String(ex.targetName || ex.targetBodyId).toUpperCase()}`,
          `${stLbl} · ${String(ex.standingOrder || 'expand').toUpperCase()}`,
          ex.status === 'completed' ? 'tone-seaglass' : 'tone-solar'
        ));
      }
    }
    frag.appendChild(cPat);

    // Card 3: Space Overrides (R41)
    const cOv = makeCard('SPACE OVERRIDES');
    const ovList = GAME.space?.overrides || [];
    for (let i = 0; i < ovList.length; i++) {
      const ov = ovList[i];
      const actSec = pat?.activeOverrides?.[ov.id] || 0;
      const cdSec = pat?.overrideCooldowns?.[ov.id] || 0;
      const canAfford = (eng.resources?.exotic || 0) >= ov.exoticCost && (eng.resources?.nevenite || 0) >= ov.neveniteCost;
      const ovBox = el('div', 'space-subcard');
      const top = el('div', 'space-kv');
      top.appendChild(el('span', 'space-kv-label', ov.name.toUpperCase()));
      const statusTxt = actSec > 0
        ? `ACTIVE ${Math.ceil(actSec)}S`
        : (cdSec > 0 ? `CD ${Math.ceil(cdSec)}S` : `${ov.exoticCost}E · ${ov.neveniteCost}NVN`);
      top.appendChild(el('span', `space-kv-val num ${actSec > 0 ? 'tone-solar' : (canAfford ? '' : 'tone-rose')}`, statusTxt));
      ovBox.appendChild(top);
      ovBox.appendChild(el('div', 'space-subtext', `${ov.upside} | ${ov.downside}`));
      ovBox.appendChild(makeBtn(`btnSpaceOverride_${ov.id}`, actSec > 0 ? 'ACTIVE' : 'ACTIVATE', actSec > 0 ? 'space-btn-primary' : '', () => {
        const res = eng.activateSpaceOverride?.(ov.id, false);
        if (res && res.ok) {
          clickSfx();
          setFeedback(`${ov.name.toUpperCase()} ENGAGED`, 'ok');
        } else {
          setFeedback(`OVERRIDE: ${String(res?.reason || 'BLOCKED').toUpperCase()}`, 'warn');
        }
      }, actSec > 0 || cdSec > 0 || !canAfford));
      cOv.appendChild(ovBox);
    }
    frag.appendChild(cOv);

    return frag;
  }

  function renderDysonTab(eng, body) {
    const frag = document.createDocumentFragment();
    const sp = eng.space;
    const dys = sp.dyson;
    const score = eng.getDysonScoreSummary?.() || {
      coverageDisplay: '—',
      optimumDisplay: '—',
      activeEfficiencyMult: 1,
      seedLaunchUnlocked: false,
      seedLaunchReason: null
    };
    const ledger = eng.getMassLedgerSnapshot?.();

    // Card 1: Dyson Lattice Trial & Quorum (R42, R57)
    const cDys = makeCard('DYSON LATTICE & QUORUM');
    cDys.appendChild(makeKvRow('COVERAGE / OPTIMUM', `${score.coverageDisplay} / ${score.optimumDisplay}`, 'tone-solar'));
    cDys.appendChild(makeKvRow('EFFICIENCY η', `${(score.activeEfficiencyMult || 1).toFixed(2)}×`, 'tone-seaglass'));
    if (dys?.activeTrial) {
      const pct = Math.round(Math.max(0, Math.min(1, dys.activeTrial.progress / Math.max(1, dys.activeTrial.duration))) * 100);
      cDys.appendChild(makeKvRow('ACTIVE TRIAL', `${dys.activeTrial.id} · ${pct}%`, 'tone-solar'));
    }
    cDys.appendChild(makeBtn('btnSpaceDysonTrial', dys?.activeTrial ? 'TRIAL IN PROGRESS' : 'START DYSON TRIAL', 'space-btn-primary', () => {
      const res = eng.startDysonLatticeTrial?.();
      if (res && res.ok) {
        clickSfx();
        setFeedback(`DYSON TRIAL ${res.trial?.id} STARTED`, 'ok');
      } else {
        setFeedback(`TRIAL: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
      }
    }, Boolean(dys?.activeTrial)));

    if (sp.quorum && sp.quorum.pending) {
      cDys.appendChild(makeKvRow('QUORUM PENDING', `${sp.quorum.confirmations}/${sp.quorum.required}`, 'tone-solar'));
      cDys.appendChild(makeBtn('btnSpaceConfirmQuorum', `CONFIRM QUORUM (NODE #${body ? body.id : 0})`, 'space-btn-primary', () => {
        const res = eng.confirmDysonQuorumNode?.(body ? body.id : 0);
        if (res && res.ok) {
          clickSfx();
          setFeedback(res.locked ? 'DYSON QUORUM LOCKED — REVELATION' : `QUORUM CONFIRMED (${res.confirmations}/${sp.quorum.required})`, 'ok');
        }
      }, false));
    }

    // Cradle Ledger (R57 / D35 / E46)
    const ringFrac = Math.max(sp.ring?.arcFrac || 0, (dys?.dysonCoveragePct || 0) / 100);
    if (sp.cradle && ringFrac >= 0.5 && sp.cradle.decision === 0) {
      const avOnHome = (sp.avatar?.bodyId | 0) === 0;
      const cradleBox = el('div', 'space-subcard');
      cradleBox.appendChild(el('div', 'space-kv-label', 'CRADLE LEDGER (IRREVERSIBLE)'));
      if (avOnHome) {
        cradleBox.appendChild(el('div', 'space-subtext tone-rose', 'TRANSFER SPACE AVATAR OFF HOME WORLD BEFORE CONSUMING (E46)'));
      }
      const cRow = el('div', 'space-btn-grid');
      cRow.appendChild(makeBtn('btnSpaceCradlePreserve', 'PRESERVE HOME', '', () => {
        const res = eng.chooseCradleFate?.('preserved');
        if (res && res.ok) {
          clickSfx();
          setFeedback('HOME WORLD PRESERVED (+5% ARCHIVE CAP)', 'ok');
        }
      }, false));
      cRow.appendChild(makeBtn('btnSpaceCradleConsume', 'CONSUME HOME', 'space-btn-danger', () => {
        const res = eng.chooseCradleFate?.('consumed');
        if (res && res.ok) {
          clickSfx();
          setFeedback('HOME WORLD CONSUMED INTO DYSON RING', 'warn');
        } else {
          setFeedback(`CRADLE: ${String(res?.reason || 'BLOCKED').toUpperCase()}`, 'warn');
        }
      }, avOnHome));
      cradleBox.appendChild(cRow);
      cDys.appendChild(cradleBox);
    }
    frag.appendChild(cDys);

    // Card 2: Megastructures (R74)
    const mg = sp.megastructure;
    const ringClosed = Boolean(sp.ring?.closureBonusActive);
    const cMega = makeCard('MEGASTRUCTURES');
    cMega.appendChild(makeKvRow('ACTIVE', mg?.active ? String(mg.type || mg.kind || '').toUpperCase() : 'NONE', mg?.active ? 'tone-seaglass' : ''));
    const mGrid = el('div', 'space-btn-col');
    mGrid.appendChild(makeBtn('btnMegaStarLance', ringClosed ? `STAR-LANCE → ${(body?.name || 'BODY').toUpperCase()}` : 'STAR-LANCE (REQUIRES CLOSED RING)', '', () => {
      const res = eng.activateMegastructure?.('star_lance', body ? body.id : 1);
      if (res && res.ok) {
        clickSfx();
        setFeedback('NICOLL-DYSON STAR-LANCE CHARGING', 'warn');
      } else {
        setFeedback(`STAR-LANCE: ${String(res?.reason || 'LOCKED').toUpperCase()}`, 'warn');
      }
    }, !ringClosed));
    mGrid.appendChild(makeBtn('btnMegaShkadov', 'SHKADOV FOUNDRY (1.5× MASS)', '', () => {
      const res = eng.activateMegastructure?.('shkadov_foundry');
      if (res && res.ok) {
        clickSfx();
        setFeedback('SHKADOV STELLAR FOUNDRY ONLINE', 'ok');
      }
    }, false));
    mGrid.appendChild(makeBtn('btnMegaMatrioshka', 'MATRIOSHKA SHELLS (0-LAG RELAYS)', '', () => {
      const relayIds = (sp.relays?.nodes || [])
        .filter((n) => n.alive && n.kind === 'relay' && n.faction === 0)
        .map((n) => n.id);
      const res = eng.activateMegastructure?.('matrioshka_shells', -1, relayIds);
      if (res && res.ok) {
        clickSfx();
        setFeedback(`MATRIOSHKA SHELLS ONLINE (${relayIds.length} RELAYS LINKED)`, 'ok');
      }
    }, false));
    cMega.appendChild(mGrid);
    frag.appendChild(cMega);

    // Card 3: Magnetic Star-Lifting (R75)
    const sl = sp.starLift;
    const fluxPct = Math.round((sl?.siphonFlux || 0) * 100);
    const stabPct = Math.round((sl?.solarStability ?? 1) * 100);
    const cLift = makeCard('MAGNETIC STAR-LIFTING');
    cLift.appendChild(makeKvRow('SOLAR STABILITY', `${stabPct}%`, stabPct < 35 ? 'tone-rose' : 'tone-solar'));
    cLift.appendChild(makeKvRow('CORONA RESERVOIR', fmtNum(sl?.coronaReservoir || 0)));
    if ((sl?.quenchTimer || 0) > 0) {
      cLift.appendChild(el('div', 'space-subtext tone-rose', `AUTO-QUENCH ACTIVE (${Math.ceil(sl.quenchTimer)}S) · CME BACKLASH`));
    }
    const sliderRow = el('div', 'space-slider-row');
    const sliderLbl = el('span', 'space-kv-label num', `FLUX ${fluxPct}%`);
    sliderLbl.id = 'spaceStarLiftVal';
    const slider = el('input', 'space-range');
    slider.id = 'rngSpaceStarLiftFlux';
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.step = '5';
    slider.value = String(fluxPct);
    slider.disabled = (sl?.quenchTimer || 0) > 0;
    slider.setAttribute('aria-label', 'Magnetic Star-Lifting flux percent');
    slider.addEventListener('input', () => {
      const v = Number(slider.value) / 100;
      sliderLbl.textContent = `FLUX ${slider.value}%`;
      const res = eng.setStarLiftFlux?.(v);
      if (res && !res.ok) {
        setFeedback(`STAR-LIFT: ${String(res.reason || 'QUENCHED').toUpperCase()}`, 'warn');
      }
    });
    sliderRow.appendChild(sliderLbl);
    sliderRow.appendChild(slider);
    cLift.appendChild(sliderRow);
    frag.appendChild(cLift);

    // Card 4: Finite Mass Accounting Ledger (R42) & Seed Launch (R43)
    const cLed = makeCard('FINITE MASS LEDGER');
    if (ledger) {
      const tbl = el('div', 'space-ledger');
      tbl.appendChild(makeKvRow('SYSTEM BUDGET', fmtNum(ledger.totalSystemMassBudget)));
      tbl.appendChild(makeKvRow('STAR-LIFTED', fmtNum(ledger.starLiftedMass), 'tone-solar'));
      tbl.appendChild(makeKvRow('DYSON INVESTED', fmtNum(ledger.dysonInvestedMass), 'tone-seaglass'));
      tbl.appendChild(makeKvRow('WAR BURNED', fmtNum(ledger.terrestrialWarBurnedMass), 'tone-rose'));
      tbl.appendChild(makeKvRow('KINETIC ROD BURNED', fmtNum(ledger.kineticRodBurnedMass), 'tone-rose'));
      tbl.appendChild(makeKvRow('CORSAIR RAIDED', fmtNum(ledger.corsairRaidedMass), 'tone-rose'));
      tbl.appendChild(makeKvRow('OVERRIDE BURNED', fmtNum(ledger.overrideMassBurned), 'tone-rose'));
      tbl.appendChild(makeKvRow('REMAINING MASS', fmtNum(ledger.remainingAccessibleMass)));
      cLed.appendChild(tbl);
    }
    const seedUnlocked = Boolean(score.seedLaunchUnlocked);
    cLed.appendChild(makeBtn('btnSpaceSeedLaunch', seedUnlocked ? 'LAUNCH INTERSTELLAR SEED' : 'SEED LAUNCH LOCKED (<20% DYSON)', 'space-btn-primary', () => {
      const res = eng.launchInterstellarSeed?.();
      if (res && res.ok) {
        clickSfx();
        if (typeof openSeedLaunchModal === 'function') openSeedLaunchModal(res.summary);
        setFeedback('INTERSTELLAR SEED LAUNCHED', 'ok');
      } else {
        setFeedback(`SEED LAUNCH: ${String(res?.reason || 'LOCKED').toUpperCase()}`, 'warn');
      }
    }, !seedUnlocked));
    frag.appendChild(cLed);

    return frag;
  }

  function renderHazardsTab(eng, body) {
    const frag = document.createDocumentFragment();
    const sp = eng.space;
    const bodyId = body ? body.id : 0;
    const avatarBodyId = sp.avatar ? (sp.avatar.bodyId | 0) : (sp.avatarBody ?? 0);

    // Card 1: Kinetic Impactors & Lagrange Focal Beam (R76 / R57)
    const transfers = (sp.shepherding?.activeTransfers || []).filter((t) => t.active);
    const impactors = transfers.filter((t) => t.mode === 'impactor' && (t.splitDepth | 0) < 1);
    const cImp = makeCard(`IMPACTOR DEFENSE & FOCAL BEAM (${impactors.length})`);
    if (impactors.length === 0) {
      cImp.appendChild(el('div', 'space-subtext', 'NO INCOMING KINETIC IMPACTORS DETECTED.'));
    } else {
      const list = el('div', 'space-list');
      for (let i = 0; i < impactors.length; i++) {
        const imp = impactors[i];
        const row = el('div', 'space-list-row');
        row.appendChild(el('span', 'space-list-label num', `IMP #${imp.id} · ${fmtNum(imp.mass)}M · T−${Math.ceil(imp.etaSec || 0)}S`));
        row.appendChild(makeBtn(`btnDeflectImpactor_${imp.id}`, 'DEFLECT', 'space-btn-xs space-btn-primary', () => {
          const srcPos = getBodyPos(eng, avatarBodyId);
          const res = eng.deflectKineticImpactor?.(imp.id, 40, { x: srcPos.wx, y: srcPos.wy });
          if (res && res.ok) {
            clickSfx();
            setFeedback(`IMPACTOR #${imp.id} SPLIT INTO ${res.fragments?.length || 2} FRAGMENTS`, 'ok');
          } else {
            setFeedback(`DEFLECT: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
          }
        }, false));
        list.appendChild(row);
      }
      cImp.appendChild(list);
    }
    cImp.appendChild(makeBtn('btnSpaceFocalBeam', `FIRE FOCAL BEAM → ${(body?.name || 'BODY').toUpperCase()}`, '', () => {
      const srcId = avatarBodyId !== bodyId ? avatarBodyId : 0;
      const res = eng.fireLagrangeFocalBeam?.(srcId, bodyId, 40, 1.0);
      if (res && res.ok) {
        clickSfx();
        setFeedback(`FOCAL BEAM FIRED (LAG ${Math.round(res.lagSec || 0)}S${res.occluded ? ' · OCCLUDED' : ''})`, 'ok');
      } else {
        setFeedback(`BEAM: ${String(res?.reason || 'FAILED').toUpperCase()}`, 'warn');
      }
    }, false));
    frag.appendChild(cImp);

    // Card 2: Feral Berserker Reef (R78 / E76)
    const fr = sp.feralReef;
    const reefStatus = !fr?.active ? 'SHATTERED' : (fr.provoked ? 'PROVOKED' : 'QUARANTINE');
    const cReef = makeCard('FERAL BERSERKER REEF');
    cReef.appendChild(makeKvRow('STATUS', reefStatus, fr?.provoked ? 'tone-rose' : 'tone-seaglass'));
    cReef.appendChild(makeKvRow('REEF STRENGTH', fmtNum(fr?.reefStrength || 0)));
    cReef.appendChild(makeKvRow('SCHEMAS HARVESTED', String(fr?.schemasHarvested || 0)));
    const reefRow = el('div', 'space-btn-grid');
    reefRow.appendChild(makeBtn('btnSpaceHarvestReef', 'HARVEST SCHEMA', '', () => {
      const res = eng.harvestFeralReef?.();
      if (res && res.ok) {
        clickSfx();
        setFeedback(`SCHEMA HARVESTED (#${res.schemasHarvested}) — REEF PROVOKED`, 'warn');
      } else {
        setFeedback(`REEF: ${String(res?.reason || 'INACTIVE').toUpperCase()}`, 'warn');
      }
    }, !fr?.active));
    reefRow.appendChild(makeBtn('btnSpaceShatterReef', 'SHATTER REEF (35)', 'space-btn-danger', () => {
      const res = eng.shatterFeralReef?.(35);
      if (res && res.ok) {
        clickSfx();
        setFeedback(res.active ? `REEF STRENGTH ${Math.round(res.reefStrength)}` : 'FERAL BERSERKER REEF SHATTERED', 'ok');
      } else {
        setFeedback(`REEF: ${String(res?.reason || 'INACTIVE').toUpperCase()}`, 'warn');
      }
    }, !fr?.active));
    cReef.appendChild(reefRow);
    frag.appendChild(cReef);

    // Card 3: Rogue Interstellar Visitor (R78 / E77)
    const rv = sp.rogueVisitor;
    const isTransiting = Boolean(rv && rv.state === 'transiting');
    const eta = isTransiting ? Math.max(0, Math.round((rv.durationSec || 600) - (rv.elapsedSec || 0))) : 0;
    const visStatus = isTransiting ? `TRANSITING T−${eta}S` : String(rv?.state || 'DORMANT').toUpperCase();
    const cVis = makeCard('ROGUE INTERSTELLAR VISITOR');
    cVis.appendChild(makeKvRow('STATUS', visStatus, isTransiting ? 'tone-seaglass' : ''));
    cVis.appendChild(makeKvRow('ISOTOPES HARVESTED', fmtNum(rv?.isotopesHarvested || 0)));
    const visGrid = el('div', 'space-btn-col');
    visGrid.appendChild(makeBtn('btnSpaceWhipSlingHarvest', 'WHIP-SLING HARVEST (10 PROBES)', '', () => {
      const res = eng.whipSlingToVisitor?.(10, false);
      if (res && res.ok) {
        clickSfx();
        setFeedback(`WHIP-SLING HARVEST COMPLETE (${res.isotopesHarvested} ISOTOPES)`, 'ok');
      } else {
        setFeedback(`VISITOR: ${String(res?.reason || 'NOT TRANSITING').toUpperCase()}`, 'warn');
      }
    }, !isTransiting));
    visGrid.appendChild(makeBtn('btnSpaceWhipSlingHitchhike', 'HITCHHIKE VICTORY (50 PROBES)', 'space-btn-primary', () => {
      const res = eng.whipSlingToVisitor?.(50, true);
      if (res && res.ok) {
        clickSfx();
        setFeedback('INTERSTELLAR HITCHHIKE VICTORY — SEED LAUNCH UNLOCKED', 'ok');
      } else {
        setFeedback(`VISITOR: ${String(res?.reason || 'NOT TRANSITING').toUpperCase()}`, 'warn');
      }
    }, !isTransiting));
    cVis.appendChild(visGrid);
    frag.appendChild(cVis);

    return frag;
  }

  function renderNgPlusTab(eng) {
    const frag = document.createDocumentFragment();
    const sp = eng.space;
    const ngCycle = (sp.ngCycle | 0) || 0;
    const score = eng.getDysonScoreSummary?.();
    const eligible = Boolean(sp.dyson?.seedLaunched || sp.dyson?.seedLaunchUnlocked || score?.seedLaunchUnlocked || sp.rogueVisitor?.hitchhikeVictory);

    const cNg = makeCard('GENERATIONAL TRANSIT DRIFT');
    cNg.appendChild(makeKvRow('CYCLE', ngCycle > 0 ? `NG+#${ngCycle}` : 'SYSTEM #1', 'tone-solar'));
    cNg.appendChild(makeKvRow('CURRENT STAR', `${(sp.star?.name || 'HELIOS-PRIME').toUpperCase()} (${String(sp.starType || 'main_sequence').toUpperCase()})`));
    if (sp.ngCarry?.relicSchema) {
      cNg.appendChild(makeKvRow('CARRIED RELIC', String(sp.ngCarry.relicSchema.name || sp.ngCarry.relicSchema.id).toUpperCase(), 'tone-seaglass'));
    }
    if (Array.isArray(sp.ngCarry?.inheritedTraits) && sp.ngCarry.inheritedTraits.length > 0) {
      const trText = sp.ngCarry.inheritedTraits.map((t) => `${t.id.toUpperCase()} ${t.value.toFixed(2)}×${t.drifted ? '*' : ''}`).join(' · ');
      cNg.appendChild(makeKvRow('INHERITED TRAITS', trText));
    }

    // Relic Schema select
    const relics = getRelicOptions(eng);
    if (state.selectedRelicIdx >= relics.length) state.selectedRelicIdx = 0;
    const rSel = el('select', 'space-select');
    rSel.id = 'selSpaceNgRelic';
    rSel.setAttribute('aria-label', 'Archived Relic Schema');
    for (let i = 0; i < relics.length; i++) {
      const o = el('option', '', `RELIC: ${relics[i].name}`);
      o.value = String(i);
      if (i === state.selectedRelicIdx) o.selected = true;
      rSel.appendChild(o);
    }
    rSel.addEventListener('change', () => { state.selectedRelicIdx = Number(rSel.value) || 0; });
    cNg.appendChild(rSel);

    // 2 Trait checkboxes
    cNg.appendChild(el('div', 'space-subtext', 'SELECT UP TO 2 INHERITED LINEAGE TRAITS (1 DRIFTS IN TRANSIT):'));
    const trWrap = el('div', 'space-trait-grid');
    for (let i = 0; i < TRAIT_OPTIONS.length; i++) {
      const tr = TRAIT_OPTIONS[i];
      const checked = state.selectedTraitIds.includes(tr.id);
      const lbl = el('label', 'space-trait-item');
      const cb = el('input', 'space-checkbox');
      cb.type = 'checkbox';
      cb.id = `chkSpaceTrait_${tr.id}`;
      cb.checked = checked;
      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (state.selectedTraitIds.length >= 2) {
            state.selectedTraitIds.shift();
          }
          if (!state.selectedTraitIds.includes(tr.id)) state.selectedTraitIds.push(tr.id);
        } else {
          state.selectedTraitIds = state.selectedTraitIds.filter((x) => x !== tr.id);
        }
        syncNow(true);
      });
      lbl.appendChild(cb);
      lbl.appendChild(el('span', '', tr.label));
      trWrap.appendChild(lbl);
    }
    cNg.appendChild(trWrap);

    cNg.appendChild(makeBtn('btnSpaceStartNgPlus', eligible ? 'JUMP TO NEXT SYSTEM (NG+)' : 'NG+ LOCKED (UNLOCK SEED LAUNCH FIRST)', 'space-btn-primary', () => {
      const relic = relics[state.selectedRelicIdx] || relics[0];
      const traits = buildSelectedTraits();
      const res = eng.startNewGamePlus?.({ relicSchema: relic, inheritedTraits: traits, force: false });
      if (res && res.ok) {
        state.selectedBodyId = 0;
        if (typeof saveNow === 'function') saveNow();
        clickSfx();
        setFeedback(`ARRIVED AT ${(eng.space?.star?.name || 'NEXT SYSTEM').toUpperCase()} (NG+#${res.ngCycle})`, 'ok');
      } else {
        setFeedback(`NG+: ${String(res?.reason || 'LOCKED').toUpperCase()}`, 'warn');
      }
    }, !eligible));

    frag.appendChild(cNg);
    return frag;
  }

  function computeDrawerSignature(eng, body) {
    const sp = eng.space;
    const bId = body ? body.id : -1;
    if (state.tab === 'orbital') {
      const o2sE = Math.floor((sp.o2s?.orbitalEnergy || 0) / 5);
      const cdReady = sp.o2s?.cooldowns
        ? Object.values(sp.o2s.cooldowns).map((c) => (c > 0 ? 1 : 0)).join('')
        : '';
      return [
        'orbital', bId, body?.owner, Boolean(body?.hasMassDriver),
        sp.avatar?.bodyId, sp.avatar?.phase, o2sE, cdReady,
        state.kineticRodArmedBodyId, state.shepherdMode, state.relayDropMode
      ].join('|');
    }
    if (state.tab === 'fleet') {
      const relCount = (sp.relays?.nodes || []).filter((n) => n.alive).length;
      const jamIds = (sp.jammers?.nodes || []).filter((j) => j.alive).map((j) => j.id).join(',');
      const rtSig = (sp.patrols?.routes || []).map((r) => `${r.id}:${r.standingRule}:${r.status}`).join(',');
      const ovSig = GAME.space?.overrides?.map((o) => `${(sp.patrols?.activeOverrides?.[o.id] || 0) > 0 ? 1 : 0}/${(sp.patrols?.overrideCooldowns?.[o.id] || 0) > 0 ? 1 : 0}`).join(',') || '';
      return ['fleet', bId, state.placementMode, relCount, jamIds, rtSig, state.patrolWaypoints.length, ovSig].join('|');
    }
    if (state.tab === 'dyson') {
      const dysPct = Math.round((sp.dyson?.dysonCoveragePct || 0) * 10);
      const trialOn = Boolean(sp.dyson?.activeTrial);
      const quorumSig = `${Boolean(sp.quorum?.pending)}:${sp.quorum?.confirmations || 0}:${sp.cradle?.decision || 0}`;
      const megaSig = `${sp.megastructure?.active}:${sp.megastructure?.type || ''}:${Boolean(sp.ring?.closureBonusActive)}`;
      const liftSig = `${Math.round((sp.starLift?.siphonFlux || 0) * 20)}:${(sp.starLift?.quenchTimer || 0) > 0 ? 1 : 0}`;
      return ['dyson', bId, dysPct, trialOn, quorumSig, megaSig, liftSig, Boolean(sp.dyson?.seedLaunchUnlocked)].join('|');
    }
    if (state.tab === 'hazards') {
      const impIds = (sp.shepherding?.activeTransfers || []).filter((t) => t.active && t.mode === 'impactor').map((t) => t.id).join(',');
      const visState = `${sp.rogueVisitor?.state || ''}:${Math.round(sp.rogueVisitor?.isotopesHarvested || 0)}`;
      const reefState = `${sp.feralReef?.active}:${sp.feralReef?.provoked}:${Math.round(sp.feralReef?.reefStrength || 0)}:${sp.feralReef?.schemasHarvested || 0}`;
      return ['hazards', bId, impIds, visState, reefState].join('|');
    }
    const eligible = Boolean(sp.dyson?.seedLaunched || sp.dyson?.seedLaunchUnlocked || sp.rogueVisitor?.hitchhikeVictory);
    return ['ngplus', sp.ngCycle, sp.star?.name || '', eligible, state.selectedTraitIds.join(',')].join('|');
  }

  function syncNow(force) {
    if (!hasDom || !dockEl || !drawerEl) return;
    const visible = isSpaceView();
    if (!visible) {
      dockEl.hidden = true;
      drawerEl.hidden = true;
      if (state.placementMode) {
        state.placementMode = null;
        if (renderer?.spaceRenderer) {
          renderer.spaceRenderer.placementMode = null;
          renderer.spaceRenderer.placementHover = null;
        }
      }
      return;
    }

    const eng = typeof getEngine === 'function' ? getEngine() : null;
    if (!eng || !eng.space) return;
    const body = getSelectedBody(eng);
    if (renderer && renderer.spaceRenderer) {
      renderer.spaceRenderer.selectedBodyId = body ? body.id : -1;
    }

    dockEl.hidden = false;
    dockBodyName.textContent = (body?.name || 'HOME WORLD').toUpperCase();
    const prev = eng.previewSpaceCommandLag?.(body ? body.id : 0);
    dockLagBadge.textContent = fmtLagShort(prev);
    dockLagBadge.classList.toggle('tone-rose', Boolean(prev?.occluded));
    const cap = GAME.space?.o2s?.orbitalEnergyCap ?? 100;
    const curE = Math.floor(eng.space.o2s?.orbitalEnergy || 0);
    dockEnergyBadge.textContent = `E ${curE}/${cap}`;

    if (state.placementMode) {
      dockBanner.hidden = false;
      dockBanner.textContent = state.placementMode === 'relay'
        ? 'CLICK MAP TO DEPLOY RELAY · ESC CANCEL'
        : 'CLICK MAP TO DEPLOY JAMMER · ESC CANCEL';
    } else {
      dockBanner.hidden = true;
    }

    for (let i = 0; i < TABS.length; i++) {
      const t = TABS[i];
      const active = state.open && state.tab === t.id;
      dockTabBtns[t.id].setAttribute('aria-selected', String(active));
      dockTabBtns[t.id].classList.toggle('is-active', active);
    }

    drawerEl.hidden = !state.open;
    if (!state.open) return;

    const tabObj = TABS.find((t) => t.id === state.tab) || TABS[0];
    drawerTitleEl.textContent = `${tabObj.label} COMMAND`;

    const showFb = Boolean(state.feedbackMsg) && Date.now() < state.feedbackUntil;
    drawerFeedbackEl.hidden = !showFb;
    if (showFb) {
      drawerFeedbackEl.textContent = state.feedbackMsg;
      drawerFeedbackEl.className = `space-feedback tone-${state.feedbackTone}`;
    }

    // Avoid tearing down DOM while user holds focus on a range slider inside drawer
    const activeTag = document.activeElement && drawerBodyEl.contains(document.activeElement)
      ? document.activeElement.tagName
      : '';
    if (!force && (activeTag === 'INPUT' || activeTag === 'SELECT')) return;

    const sig = computeDrawerSignature(eng, body);
    if (!force && sig === state.lastDrawerSig) return;
    state.lastDrawerSig = sig;

    let content = null;
    if (state.tab === 'orbital') content = renderOrbitalTab(eng, body);
    else if (state.tab === 'fleet') content = renderFleetTab(eng, body);
    else if (state.tab === 'dyson') content = renderDysonTab(eng, body);
    else if (state.tab === 'hazards') content = renderHazardsTab(eng, body);
    else content = renderNgPlusTab(eng);
    drawerBodyEl.replaceChildren(content);
  }

  function frame(now) {
    const ts = Number.isFinite(now) ? now : Date.now();
    if (ts - state.lastSyncTs < 400) return;
    state.lastSyncTs = ts;
    syncNow(false);
  }

  function handleCanvasHover(sx, sy) {
    if (!isSpaceView()) return null;
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    if (!eng) return null;
    if (state.placementMode && renderer && typeof renderer.screenToSpaceWorld === 'function') {
      const wpos = renderer.screenToSpaceWorld(sx, sy);
      if (renderer.spaceRenderer) renderer.spaceRenderer.placementHover = wpos;
      return state.placementMode === 'relay'
        ? 'Click to deploy Lagrange Relay (15U · 6R · 2E)'
        : 'Click to deploy Lagrange Jammer (+25s lag)';
    }
    const hit = renderer?.pickSpaceBodyAt?.(sx, sy, eng);
    if (hit) {
      const tel = eng.getLaggedBodyTelemetry?.(hit.id);
      const prev = eng.previewSpaceCommandLag?.(hit.id);
      return `${hit.name.toUpperCase()} · ${fmtLagShort(prev)} · ${(tel?.label || 'LIVE').toUpperCase()}`;
    }
    return null;
  }

  function handleCanvasClick(sx, sy) {
    if (!isSpaceView()) return false;
    const eng = typeof getEngine === 'function' ? getEngine() : null;
    if (!eng) return false;
    if (state.placementMode) {
      const wpos = renderer?.screenToSpaceWorld?.(sx, sy);
      if (wpos && Number.isFinite(wpos.wx) && Number.isFinite(wpos.wy)) {
        const mode = state.placementMode;
        state.placementMode = null;
        if (renderer?.spaceRenderer) {
          renderer.spaceRenderer.placementMode = null;
          renderer.spaceRenderer.placementHover = null;
        }
        deployAtWorld(mode, wpos.wx, wpos.wy, state.selectedBodyId);
        return true;
      }
      return false;
    }
    const hitBody = renderer?.pickSpaceBodyAt?.(sx, sy, eng);
    if (hitBody) {
      selectBody(hitBody.id);
      eng.requestPlanetFocus?.(hitBody.id);
      clickSfx();
      return true;
    }
    return false;
  }

  function onEscape() {
    if (!isSpaceView()) return false;
    if (state.placementMode) {
      setPlacementMode(null);
      clickSfx();
      return true;
    }
    if (state.open) {
      closeDrawer();
      clickSfx();
      return true;
    }
    return false;
  }

  function onKey(e) {
    if (!isSpaceView()) return false;
    if (typeof isBlockingModalOpen === 'function' && isBlockingModalOpen()) return false;
    const k = e.key;
    if (k === 'g' || k === 'G') {
      state.open = !state.open;
      state.lastDrawerSig = '';
      clickSfx();
      syncNow(true);
      return true;
    }
    if (k === '[') {
      cycleBody(-1);
      return true;
    }
    if (k === ']') {
      cycleBody(1);
      return true;
    }
    if (k === 'b' || k === 'B') {
      clickSfx();
      setPlacementMode('relay');
      return true;
    }
    if (k === 'j' || k === 'J') {
      clickSfx();
      setPlacementMode('jammer');
      return true;
    }
    return false;
  }

  return {
    frame,
    syncNow,
    onKey,
    onEscape,
    handleCanvasClick,
    handleCanvasHover,
    selectBody,
    openTab,
    closeDrawer,
    setPlacementMode,
    isSpaceView,
    state
  };
}
