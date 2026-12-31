// Each file of these pages is read as a module: node --check alone reads a .js file as an old script first and lets a name that is there twice go through, and then the page stays empty
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, createReadStream } from 'node:fs'; import { spawn } from 'node:child_process'; import { cpus } from 'node:os';
const DIR = new URL('./', import.meta.url), read = (stream) => new Promise((ok) => { let said = ''; const p = spawn(process.execPath, ['--input-type=module', '--check', '-'], { stdio: ['pipe', 'ignore', 'pipe'] }); p.stderr.on('data', (d) => { said += d; }); p.stdin.on('error', () => { /* it stopped at a fault: said has it */ }); p.on('close', (code) => ok(code ? said : '')); stream(p.stdin); });
test('each file can be read as a module', async () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.js')), bad = [], next = async () => { for (let f; (f = files.pop());) { const said = await read((to) => createReadStream(new URL(f, DIR)).pipe(to)); if (said) bad.push(`${f}: ${said.match(/\w*Error.*/)?.[0] || said}`); } };
  assert.ok(files.length > 50); await Promise.all(cpus().map(next)); assert.deepEqual(bad, []);
});
test('a name that is there twice is found', async () => assert.match(await read((to) => to.end('export const a = 1; let b = 0; let b = 1;')), /already been declared/));
