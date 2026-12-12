// M2.5 R58 Introspection causal telemetry (pure module, no DOM): 4 compact ALL CAPS lines built from the
// per-window integer counters in engine.m25.telemetry (see TEL in sim/m25.js) plus the live Archive Interest.
import { TEL } from '../sim/m25.js';

function n0(v) {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function pct(num, den) {
  return den > 0 ? Math.max(0, Math.min(100, Math.round((100 * n0(num)) / den))) : 0;
}

// Returns [{ id, text }] in fixed order: coherence, choirs, engines, avatar. Always 4 lines, finite numbers only.
export function buildIntroTelemetryLines(m25) {
  const v = (m25 && m25.telemetry && m25.telemetry.v) || new Int32Array(TEL.COUNT);
  const interest = m25 && m25.presence && m25.presence.archiveInterest ? n0(m25.presence.archiveInterest[0]) : 0;
  const ticks = n0(v[TEL.TICKS]);
  const leach = n0(v[TEL.LEACH_MU]) / 1000; // mu -> units
  const avSec = Math.round(n0(v[TEL.AV_TICKS]) / 10);
  const imprint = Math.round(n0(v[TEL.AV_IMPRINT_PM]) / 10); // permille -> percent
  return [
    { id: 'coherence', text: `COHERENCE: DUTY ${pct(v[TEL.FC_ACTIVE], ticks)}% · DRIFT ${pct(v[TEL.DRIFT], ticks)}%` },
    { id: 'choirs', text: `CHOIRS: ${n0(v[TEL.CHOIR_DONE])} DONE · ${n0(v[TEL.CHOIR_TIMEOUT])} TIMED OUT` },
    { id: 'engines', text: `ENGINES: LEACH ${leach.toFixed(1)} · SPORES ${n0(v[TEL.SPORES_LAUNCHED])} · INTEREST ${Math.round(interest * 100)}%` },
    { id: 'avatar', text: `AVATAR: ${avSec} S ACTIVE · IMPRINT +${imprint}%` }
  ];
}
