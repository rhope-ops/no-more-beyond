// The world in its own thread: a slow day never stops a picture. in: { n, cmd, args }, out: { n, ok, out }
import { serve } from './game-serve.js';
onmessage = ({ data: { n, cmd, args } }) => { try { postMessage({ n, ok: true, out: serve(cmd, args) }); } catch (e) { postMessage({ n, ok: false, out: String(e?.message || e) }); } };
postMessage({ n: 0, ok: true });
