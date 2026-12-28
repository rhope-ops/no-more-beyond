// Two things that the wounds of a ship need, with no drawing in them, so that a test can run them.
// a wound has a floor. A round ball of metres that are gone would go through a thin ship, and stars would shine in the middle of it. So the ball is flat on the side that points into the ship: uOut is the way out of the hull at each wound, and how flat it is there
export const DENT = 'uniform vec4 uOut[16];float dent(vec3 v,int i){vec3 d=v-uHit[i].xyz;d+=uOut[i].xyz*min(dot(d,uOut[i].xyz),0.)*uOut[i].w;return length(d)/uHit[i].w;}\n', FLAT = .8;
// and one clear opening instead of a lace: the edge is ragged by RAG of the hit and no more, and the metal glows in a narrow band round it that cools
export const RAG = .5;
export const dented = (t) => t.replaceAll('length(v-uHit[i].xyz)/R', 'dent(v,i)').replace('vec3 d=vO-uHit[i].xyz;float l=length(d)/R;', 'vec3 d=vO-uHit[i].xyz;float l=dent(vO,i);').replaceAll('(n-.5)*.95', `(n-.5)*${RAG}`).replaceAll('(n1-.5)*.95', `(n1-.5)*${RAG}`).replace('exp(-x*(.9+a*.1))', 'exp(-x*(4.5+a*.5))').replace('float torn(', `${DENT}float torn(`);
// every cell that the open sky does not reach: 255. d: how much plate is in a cell (the first number of each), from plating.js. WALL: this much plate stops the sky
export const WALL = 48;
export function filled(d, X, Y, Z) {
  const n = X * Y * Z, step = d.length / n, out = new Uint8Array(n).fill(255), l = new Int32Array(n); let a = 0, z = 0; const go = (i) => { if (out[i] && d[i * step] < WALL) { out[i] = 0; l[z++] = i; } }, at = (i) => [i % X, ((i / X) | 0) % Y, (i / (X * Y)) | 0];
  for (let i = 0; i < n; i++) { const [x, y, w] = at(i); if (!x || !y || !w || x === X - 1 || y === Y - 1 || w === Z - 1) go(i); }
  while (a < z) { const i = l[a++], [x, y, w] = at(i); if (x) go(i - 1); if (x < X - 1) go(i + 1); if (y) go(i - X); if (y < Y - 1) go(i + X); if (w) go(i - X * Y); if (w < Z - 1) go(i + X * Y); } return out;
}
