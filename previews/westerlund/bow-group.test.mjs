// The long part of bow.test.mjs: two ships against two between rocks, 20 fights for each hull, in 4 threads
import test from 'node:test'; import { Worker } from 'node:worker_threads'; import { join, judge } from './bow-kit.mjs';
const kind = 'made fields, 2 against 2', part = (i) => new Promise((ok, no) => { const w = new Worker(new URL('./bow-kit.mjs', import.meta.url), { workerData: { kind, part: i, parts: 4 } }); w.once('message', ok); w.once('error', no); });
test(`a bow at the enemy is no armour. ${kind}: with the law no hull wins 10 points more or less, and the mean is 2 or less`, async () => judge(kind, join(await Promise.all([0, 1, 2, 3].map(part)))));
