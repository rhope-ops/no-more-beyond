// the hit places of gfd-R-role9. argv 2: "old" reads the gun files from commit 3deb6894
import { registerHooks } from 'node:module'; import { execFileSync } from 'node:child_process'; const B = '/tmp/claude-0/s/709436638306/scratchpad/mn/previews/westerlund/';
const { hooks, load } = await import(B + 'audit-geo.mjs'); hooks(process.env.THREE_DIR);
if (process.argv[2] === 'old') registerHooks({ load: (u, c, n) => (['roles-gfd.js', 'fleet-gfd.js', 'arms.js', 'arms-nmb.js'].includes(u.split('/').at(-1)) ? { format: 'module', shortCircuit: true, source: execFileSync('git', ['-C', B, 'show', `3deb6894:./${u.split('/').at(-1)}`]) } : n(u, c)) });
const { u, k } = await load('gfd', 'R', 'role9'); for (const q of k.mods) console.log(JSON.stringify([q.kind, q.name, ...q.p.toArray().map((v) => +v.toFixed(3)), q.r, q.move, u.parts.indexOf(q.part)]));
