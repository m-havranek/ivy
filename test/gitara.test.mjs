// Gitara: rozloženie na struny, ladička a rozpoznávanie na umelých brnknutiach. Nenahrádza skutočnú gitaru.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KNIZNICA, vyber } from '../piesne.js';
import { STRUNY, PRAZCE, NAJNIZSI, NAJVYSSI, naGitaru, prsty, Ladicka } from '../gitara.js';
import { posud, frekvencia, OKNO } from '../ton.js';
const sr = 48000; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** Brnknutie: [midi, začiatok v s, rozladenie v centoch, sila]. */
function brnk(tony, sek, snr = 30) {
  const x = new Float32Array(sek * sr | 0);
  for (const [m, od, centy = 0, sila = 1] of tony) {
    const f0 = frekvencia(m) * 2 ** (centy / 1200), kde = 0.13 + rnd() * 0.12, z = od * sr | 0;
    for (let k = 1; k <= 14; k++) { const f = k * f0 * Math.sqrt(1 + 0.00006 * k * k), a = 0.12 * sila * Math.sin(Math.PI * k * kde) / k * (f * f / (f * f + 90 * 90)), fi = rnd() * 6.28, tau = 1.6 / (1 + 0.25 * k); for (let i = z; i < x.length; i++) { const t = (i - z) / sr; x[i] += a * Math.min(1, t / 0.003) * Math.exp(-t / tau) * Math.sin(6.283185307 * f * t + fi); } }
  }
  const s = 0.05 * 10 ** (-snr / 20); for (let i = 0; i < x.length; i++) x[i] += s * (rnd() + rnd() + rnd() - 1.5) * 2; return x;
}
const konc = x => x.subarray(x.length - OKNO);

test('všetky pesničky sa zmestia na hmatník a melódia ostane celá', () => {
  for (const p of KNIZNICA) { const g = naGitaru(p); for (const u of ['easy', 'medium', 'hard']) for (const r of ['P', 'L', 'O']) {
    const pred = vyber(g, u, r, 0, p.taktov), n = prsty(pred);
    for (const x of n) { assert.equal(STRUNY[x.s] + x.f, x.m); assert.ok(x.f >= 0 && x.f <= PRAZCE); }
    for (const x of n) for (const y of n) if (x !== y && Math.abs(x.b - y.b) < 0.04) assert.notEqual(x.s, y.s, p.id);
    if (r === 'P') { const orig = vyber(p, u, 'P', 0, p.taktov); assert.equal(n.length, orig.length, p.id); assert.ok(n.every((x, i) => x.m - orig[i].m === g.posun), p.id + ' melódia je zmenená'); }
    if (u === 'hard' && r === 'O') { const b = pred.filter(x => x.r === 'L').length, z = n.filter(x => x.r === 'L').length; console.log(p.id, 'posun', g.posun, 'bas', z + '/' + b, 'najvyšší pražec', Math.max(...n.map(x => x.f))); assert.ok(z >= b * 0.6, p.id + ' stratila priveľa basu'); }
  } }
});
test('tóny mimo rozsahu sa presunú o oktávu', () => {
  const m = [30, 52, 60, 64, 90].map((x, i) => [i, 1, x]), g = naGitaru({ taktov: 2, takt: 4, R: m, Rm: m, L: [], Lm: [] });
  assert.ok(g.R.every(n => n[2] >= NAJNIZSI && n[2] <= NAJVYSSI)); assert.equal(prsty(vyber(g, 'hard', 'P', 0, 2)).length, 5);
});
for (const [meno, od] of [['hrubé', 0], ['tenké', 3]]) test('ladička meria na 2 centy presne a nájde strunu: ' + meno, () => {
  let naj = 0; for (let s = od; s < od + 3; s++) for (const c of [-180, -40, -12, -7, 0, 3, 4, 9, 30, 150]) {
    const x = brnk([[STRUNY[s], 0.02, c]], 1.1), l = new Ladicka(sr); let v; for (let i = OKNO, k = 0; i < x.length; i += 1600, k++) v = l.okno(x.subarray(i - OKNO, i), k * 33.3) || v;
    assert.equal(v.s, s); naj = Math.max(naj, Math.abs(v.centy - c)); assert.ok(Math.abs(v.centy - c) < 2, `struna ${s}, ${c}: ${v.centy}`); if (Math.abs(Math.abs(c) - 5) >= 2) assert.equal(v.stav, Math.abs(c) <= 5 ? 'ladi' : c < 0 ? 'nizko' : 'vysoko'); if (Math.abs(Math.abs(c) - 5) >= 2) assert.equal(v.hotovo, Math.abs(c) <= 5);
  } console.log('najväčšia chyba ladičky', naj.toFixed(2), 'centa'); assert.ok(naj < 2);
});
test('ladička mlčí pri tichu a drží vybranú strunu', () => {
  const l = new Ladicka(sr); assert.equal(l.okno(new Float32Array(OKNO), 0), null); l.vyber(0); let v; const x = brnk([[44, 0.02]], 1); for (let i = OKNO, k = 0; i < x.length; i += 1600, k++) v = l.okno(x.subarray(i - OKNO, i), k * 33.3) || v; assert.equal(v.s, 0); assert.equal(v.stav, 'vysoko');
});
test('hra spozná brnknutý tón, susedný pražec aj tón, ktorý doznieva', () => {
  const r = { ok: 0, sused: 0, susedOk: 0, dozn: 0, doznZle: 0, dva: 0, dvaZle: 0, n: 0, d: 0 };
  for (let m = NAJNIZSI; m <= NAJVYSSI; m++) for (let q = 0; q < 2; q++) {
    r.n++; const x = konc(brnk([[m, 0.12]], 0.55, 25)); r.ok += posud(x, sr, [m]).stav === 'ok'; const z = posud(x, sr, [m + (q ? 1 : -1)]).stav; r.sused += z === 'zle'; r.susedOk += z === 'ok';
    const y = konc(brnk([[m > 52 ? m - 5 : m + 5, 0, 0, 0.8], [m, 0.5]], 0.95, 25)), d = posud(y, sr, [m]).stav; r.dozn += d === 'ok'; r.doznZle += d === 'zle';
    if (m <= 52) { r.d++; const w = [m, m + 16], e = posud(konc(brnk(w.map(k => [k, 0.12]), 0.55, 25)), sr, w).stav; r.dva += e === 'ok'; r.dvaZle += e === 'zle'; }
  }
  console.log(`správny ${r.ok}/${r.n}, susedný označený ${r.sused}/${r.n}, susedný omylom uznaný ${r.susedOk}, s doznievaním ${r.dozn}/${r.n} (zle ${r.doznZle}), bas a melódia ${r.dva}/${r.d} (zle ${r.dvaZle})`);
  assert.ok(r.ok >= r.n * 0.97); assert.ok(r.sused >= r.n * 0.8); assert.equal(r.susedOk, 0); assert.ok(r.dozn >= r.n * 0.9); assert.equal(r.doznZle, 0); assert.ok(r.dva >= r.d * 0.85);
});
