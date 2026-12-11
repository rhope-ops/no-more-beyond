// M2.5 M4 (Wave A5.3d) R62-HW 5-tier probe selector: preference, resolution and persistence.
// Pure module: the storage object is injected (localStorage in the browser, a Map-like stub in tests).
import { HW_TIERS, HW_TIER_ORDER, HW_TIER_META, resolveMaxProbes } from '../hw_probe.js';

export const HW_TIER_PREF_KEY = 'nmb-hw-tier-v1';
export const HW_TIER_AUTO = 'AUTO';

export function normalizeTierChoice(v) {
  if (typeof v !== 'string') return HW_TIER_AUTO;
  const low = v.trim().toLowerCase();
  if (low === 'auto' || low === '') return HW_TIER_AUTO;
  return HW_TIER_ORDER.find((k) => k.toLowerCase() === low) || HW_TIER_AUTO;
}

export function loadTierChoice(storage) {
  try {
    return normalizeTierChoice(storage && typeof storage.getItem === 'function' ? storage.getItem(HW_TIER_PREF_KEY) : null);
  } catch (_) {
    return HW_TIER_AUTO;
  }
}

export function saveTierChoice(storage, choice) {
  const c = normalizeTierChoice(choice);
  try {
    if (storage && typeof storage.setItem === 'function') storage.setItem(HW_TIER_PREF_KEY, c);
  } catch (_) { /* storage full or blocked: the choice still applies to this session */ }
  return c;
}

// Detected tier (name or hwProfile object) + player choice -> { tier, maxProbes, source }.
export function resolveActiveTier(detected, choice) {
  const c = normalizeTierChoice(choice);
  const detTier = typeof detected === 'string' ? detected : (detected && typeof detected.tier === 'string' ? detected.tier : 'Mid');
  const detKey = HW_TIER_ORDER.find((k) => k.toLowerCase() === String(detTier).toLowerCase()) || 'Mid';
  if (c === HW_TIER_AUTO) {
    return { tier: detKey, maxProbes: resolveMaxProbes(detKey), source: 'auto' };
  }
  return { tier: c, maxProbes: resolveMaxProbes(detKey, c), source: 'override' };
}

export function tierFromMaxProbes(n) {
  if (!Number.isFinite(n)) return null;
  return HW_TIER_ORDER.find((k) => HW_TIERS[k] === (n | 0)) || null;
}

// Writes the cap into a new-world config. It never changes a running engine (determinism).
export function applyTierToConfig(cfg, active) {
  const out = { ...(cfg || {}) };
  if (active && Number.isFinite(active.maxProbes)) {
    out.maxProbes = active.maxProbes;
    out.hwTier = active.tier;
  }
  return out;
}

export function tierOptions() {
  return [{ value: HW_TIER_AUTO, label: 'AUTO' }].concat(HW_TIER_ORDER.map((k) => ({
    value: k,
    label: `${k.toUpperCase()} · ${HW_TIERS[k].toLocaleString('en-US')} PROBES`,
    desc: HW_TIER_META[k].desc
  })));
}
