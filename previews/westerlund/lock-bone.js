// Perdition's Reach living bone armor (Job 4): a very weak shield, then dense bone plates that crack where hit.
// Hit a cracked zone again and it splits wide open, exposing soft organs beneath to amplified damage. Pure rules, no picture.
//   boned(s)            initializes per-ship bone state (never shared between ships)
//   boneHit(s, raw, zone, what) → { damage, event: 'bonecrack' | 'boneopen' | null, zone, state }
import { SIDES } from './lock-walls.js';

export const BONE = {
  absorb: .30,       // intact bone carapace absorbs 70% of hull damage ("insane armor/bone")
  openHitMult: 1.15, // the blow that splits an already-cracked plate open deals full + slight bonus damage
  openMult: 1.80,    // subsequent hits through an opened crack deal 180% into exposed flesh/organs
  crackMin: 8,       // minimum bare-hull damage to fracture intact bone
  heavyOpen: 95,     // massive single strike (railgun / torpedo) cracks and splits open in one blow
};

export function boned(s) {
  s.bone = Object.fromEntries(SIDES.map((k) => [k, 0])); // 0 = intact, 1 = cracked, 2 = open
  s.boneHits = [];
  return s;
}

export function boneHit(s, raw, zone = 'bow', what = 'slug') {
  if (!s.bone || raw <= 0) return { damage: raw, event: null, zone, state: 0 };
  const z = SIDES.includes(zone) ? zone : 'bow';
  if (what === 'chain') return { damage: raw, event: null, zone: z, state: s.bone[z] };
  const st = s.bone[z] ?? 0;
  // railgun (flat 170) and torpedo finishers deal their exact unscaled damage while still opening bone
  if (what === 'railgun' || what === 'torpedo') {
    const opened = st < 2;
    s.bone[z] = 2;
    if (opened) s.boneHits.push({ zone: z, state: 2, what });
    return { damage: raw, event: opened ? 'boneopen' : null, ...(opened && st === 0 && { cracked: true }), zone: z, state: 2 };
  }
  if (st === 0) {
    if (raw >= BONE.heavyOpen) {
      s.bone[z] = 2;
      s.boneHits.push({ zone: z, state: 2, what });
      return { damage: raw * .75, event: 'boneopen', cracked: true, zone: z, state: 2 };
    }
    const damage = raw * BONE.absorb;
    if (raw >= BONE.crackMin) {
      s.bone[z] = 1;
      s.boneHits.push({ zone: z, state: 1, what });
      return { damage, event: 'bonecrack', zone: z, state: 1 };
    }
    return { damage, event: null, zone: z, state: 0 };
  }
  if (st === 1) {
    s.bone[z] = 2;
    s.boneHits.push({ zone: z, state: 2, what });
    return { damage: raw * BONE.openHitMult, event: 'boneopen', zone: z, state: 2 };
  }
  return { damage: raw * BONE.openMult, event: null, zone: z, state: 2 };
}

export const wholeBone = (s) => {
  if (!s.bone) return;
  for (const k of SIDES) s.bone[k] = 0;
  s.boneHits = [];
};
