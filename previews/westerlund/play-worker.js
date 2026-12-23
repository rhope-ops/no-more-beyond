// The small fights of the choice screen, away from the thread that draws. in: { id, ships, seed, n, skill }. out: { how, row } for each fight that ends (play-choice.js)
import { trial, turns } from './play-choice.js';
onmessage = ({ data: { id, ships, seed, n, skill } }) => { for (let i = 0; i < n; i++) for (const how of ['auto', 'flee']) postMessage({ how, row: turns(trial(id, ships, how, { seed: seed + i * 13, ...(skill && { skill }) })) }); postMessage({ end: true }); };
