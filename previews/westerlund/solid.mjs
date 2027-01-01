// Is a place inside the metal of a built ship, or in an open window of its frame? For parts that no model shows (FITOUT and ENGINES in shipdata.js). Used by intel-hulls.mjs, which refuses a part in the open. Needs three.js, so it is a tool and not for the page
import * as T from 'three';
// g: what assemble() of yard.js gave. Gives holds(p): true when a closed solid of the model holds the point. Method: along an axis each solid is entered and left one time, so the sum of the faces behind a point says how many solids hold it. Two of the three axes must agree, for faces that are not closed
export function solid(g, cell = 6) {
  g.updateMatrixWorld(true); const tri = [], grid = [new Map(), new Map(), new Map()], at = (a, b) => a * 100003 + b;
  g.traverse((q) => {
    const P = q.isMesh && q.geometry?.attributes?.position; if (!P) return; const I = q.geometry.index, n = I ? I.count : P.count, all = q.isInstancedMesh ? Array.from({ length: q.count }, (_, i) => { const m = new T.Matrix4(); q.getMatrixAt(i, m); return m.premultiply(q.matrixWorld); }) : [q.matrixWorld];
    for (const m of all) for (let i = 0; i < n; i += 3) tri.push([0, 1, 2].map((k) => new T.Vector3().fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m).toArray()));
  });
  tri.forEach((q, n) => { for (let k = 0; k < 3; k++) { const [u, v] = [(k + 1) % 3, (k + 2) % 3].map((x) => q.map((p) => p[x])), [a0, a1, b0, b1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)].map((x) => Math.floor(x / cell)); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = grid[k].get(at(a, b)); if (l) l.push(n); else grid[k].set(at(a, b), [n]); } } });
  const depth = (p, k) => { const u = (k + 1) % 3, v = (k + 2) % 3, x = p[u] + .0137, y = p[v] + .0211; /* never on an edge */ let sum = 0; for (const n of grid[k].get(at(Math.floor(x / cell), Math.floor(y / cell))) || []) { const [a, b, c] = tri[n], s = (b[u] - a[u]) * (c[v] - a[v]) - (b[v] - a[v]) * (c[u] - a[u]); if (Math.abs(s) < 1e-9) continue; const f = ((x - a[u]) * (c[v] - a[v]) - (y - a[v]) * (c[u] - a[u])) / s, h = ((b[u] - a[u]) * (y - a[v]) - (b[v] - a[v]) * (x - a[u])) / s; if (f >= 0 && h >= 0 && f + h <= 1 && a[k] + f * (b[k] - a[k]) + h * (c[k] - a[k]) > p[k]) sum += Math.sign(s); } return sum; };
  return (p) => [0, 1, 2].filter((k) => depth(p, k) > 0).length >= 2;
}
// how many of 7 points of a ball are in metal: the middle and one on each side
export const buried = (holds, p, r) => [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter((d) => holds(p.map((x, k) => x + d[k] * r))).length;
