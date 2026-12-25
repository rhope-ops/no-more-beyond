import { registerHooks } from 'node:module'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
registerHooks({ load: (u, c, n) => u.endsWith('/show-surge.js') ? { format: 'module', shortCircuit: true, source: readFileSync(fileURLToPath(u), 'utf8').replace('g.G.quaternion.premultiply(turn);', '') } : n(u, c) });
