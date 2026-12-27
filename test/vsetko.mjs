// Spustí nezávislé časti testov naraz.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cesta = f => fileURLToPath(new URL(f, import.meta.url));
const beh = [['--test', cesta('hra.test.mjs')], ...['hrubé', 'tenké'].map(c => ['--test', '--test-name-pattern=' + c, cesta('gitara.test.mjs')]), ['--test', '--test-skip-pattern=hrubé|tenké', cesta('gitara.test.mjs')], ...['35', '20', '12', 'nazivo'].map(c => [cesta('ton.test.mjs'), c])];
const kody = await Promise.all(beh.map(a => new Promise(ok => {
  const p = spawn(process.execPath, a); let o = '';
  p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d);
  p.on('close', k => { console.log(o.trim() + '\n'); ok(k); });
})));
process.exitCode = kody.some(Boolean) ? 1 : 0;
