// A clean picture at fighting distance: no loose points on the hulls. Fine detail that is smaller than a point of the screen was read once for each point, so it broke into dots that flicker when the ship moves. Three small repairs, all on the hull itself:
// 1. The noise of the hull (plates, wear, heat, torn edges) has smaller copies of itself (mipmaps). Far away the graphics chip takes the copy that fits, so a detail fades before it is smaller than a point. It costs nothing: small copies are read faster.
// 2. Far away no sample of a hull is much brighter than white (TOP). One sample of a lamp at 20 times white made a whole point white, whatever the other samples said.
// 3. The join smooths what is left, such as the torn edge of a hole, which the samples of the picture cannot see (pane.both, fx-pane.js).
//   clear(group, noise): once for each ship before its first picture. noise: from an earlier call, so that all ships share one → noise
import { THREE } from './fx-core.js';
export const TOP = 1.15, FROM = .12, TO = .7 /* metres of the hull in one point of the screen: from here on the light is held down, from there on fully */, CAP = 'gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,60.);';
export const HELD = `{float pt=length(fwidth(vO)),mb=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)),tp=mix(60.,${TOP.toFixed(2)},pow(smoothstep(${FROM.toFixed(2)},${TO.toFixed(2)},pt),.35));gl_FragColor.rgb=max(gl_FragColor.rgb,0.);if(mb>tp)gl_FragColor.rgb*=tp/mb;}`;
export function clear(group, noise = null) {
  group.traverse((o) => { const m = o.material, u = m?.userData?.u; if (!u?.uN) return; if (m.userData.clear) { noise ??= u.uN.value; return; } m.userData.clear = 1; if (!noise) { noise = u.uN.value.clone(); noise.generateMipmaps = true; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.needsUpdate = true; } u.uN.value = noise;
    const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (s, r) => { was.call(m, s, r); if (!s.fragmentShader.includes(CAP)) throw Error('lock-clear: stage.js has changed'); s.fragmentShader = s.fragmentShader.replace(CAP, HELD); }; m.customProgramCacheKey = () => `${key}-clear`; m.needsUpdate = true; }); return noise;
}
