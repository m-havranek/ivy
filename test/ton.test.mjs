// Umelé klavírne tóny. Overuje logiku, nenahrádza skutočný klavír a iPhone.
import { posud, Pocuvac, OKNO, frekvencia, nazov } from '../ton.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sr = 48000;
export function zvuk(tony, { sek = 0.6, od = 0.15, snr = 25, bezBasov = true } = {}) {
  const x = new Float32Array(sek * sr | 0);
  for (const m of tony) {
    const f0 = frekvencia(m) * 2 ** ((rnd() - 0.5) * 10 / 1200), sila = 0.7 + rnd() * 0.6, z = od * sr + rnd() * 0.02 * sr | 0;
    for (let k = 1; k <= 12; k++) {
      const f = k * f0 * Math.sqrt(1 + 0.0004 * k * k); if (f > 9000) break;
      let a = sila * k ** -(0.9 + rnd() * 0.6) * (0.5 + rnd()); if (bezBasov) a *= f * f / (f * f + 130 * 130);
      const fi = rnd() * 6.28, tau = 1.4 / (1 + k * 0.35 + f0 / 900);
      for (let i = z; i < x.length; i++) { const t = (i - z) / sr; x[i] += 0.1 * a * Math.min(1, t / 0.004) * Math.exp(-t / tau) * Math.sin(2 * Math.PI * f * t + fi); }
    }
    for (let i = z; i < Math.min(x.length, z + 900); i++) x[i] += 0.03 * (rnd() - 0.5) * (1 - (i - z) / 900);
  }
  const s = 0.07 * 10 ** (-snr / 20); for (let i = 0; i < x.length; i++) x[i] += s * (rnd() + rnd() + rnd() - 1.5) * 2;
  return x;
}
const okno = x => x.subarray(x.length - OKNO);
const stat = (n, pole, chcem) => { const p = {}; pole.forEach(v => p[v] = (p[v] || 0) + 1); const r = (p[chcem] || 0) / pole.length; console.log(`${n.padEnd(46)} ${(100 * r).toFixed(1).padStart(5)} % ${chcem}   ${JSON.stringify(p)}`); return p; };
const zly = [];
const chyba = (ok, t) => { if (!ok) zly.push(t); };
const cast = process.argv[2];   // 35 | 20 | 12 | nazivo, bez argumentu všetko
for (const snr of [35, 20, 12].filter(q => !cast || cast === String(q))) {
  console.log(`\nodstup od šumu ${snr} dB`);
  const s = [], po = [], ok8 = [];
  for (let m = 48; m <= 84; m++) for (let r = 0; r < 3; r++) {
    const x = okno(zvuk([m], { snr }));
    s.push(posud(x, sr, [m]).stav);
    for (const d of [-2, -1, 1, 2]) po.push(posud(x, sr, [m + d]).stav);
    for (const d of [-12, 12, 7, 19]) ok8.push(posud(x, sr, [m + d]).stav);
  }
  const a = stat('správny tón C3 až C6', s, 'ok'), b = stat('vedľajší kláves', po, 'zle'), c = stat('oktáva alebo kvinta vedľa', ok8, 'zle');
  const tr = [], chyb = [], dve = [];
  for (let m = 55; m <= 72; m++) for (const tv of [[0, 4, 7], [0, 3, 7], [0, 5, 9]]) {
    const ak = tv.map(d => m + d);
    tr.push(posud(okno(zvuk(ak, { snr })), sr, ak).stav);
    for (let i = 0; i < 3; i++) chyb.push(posud(okno(zvuk(ak.filter((_, j) => j !== i), { snr })), sr, ak).stav);
  }
  for (const l of [43, 45, 47, 48, 50, 52, 55]) for (const p of [60, 62, 64, 65, 67, 69, 71, 72]) dve.push(posud(okno(zvuk([l, p], { snr })), sr, [l, p]).stav);
  const d = stat('trojzvuk', tr, 'ok'), e = stat('trojzvuk, jeden tón chýba', chyb, 'nejasne'), f = stat('dve ruky, bas a melódia', dve, 'ok');
  if (snr >= 20) {
    chyba((a.ok || 0) / s.length > 0.97, 'správne tóny'); chyba(!(a.zle), 'správny tón označený ako chyba');
    chyba((b.ok || 0) / po.length < 0.01, 'vedľajší kláves prijatý'); chyba((c.ok || 0) / ok8.length < 0.05, 'oktáva prijatá');
    chyba((d.ok || 0) / tr.length > 0.85, 'trojzvuky'); chyba((e.ok || 0) / chyb.length < 0.1, 'neúplný akord prijatý'); chyba((f.ok || 0) / dve.length > 0.85, 'dve ruky');
  }
}
// priebežné počúvanie: čas od úderu, ticho a rýchlosť výpočtu
if (!cast || cast === 'nazivo') {
const beh = (x, c) => { const p = new Pocuvac(sr); p.ciel(c); for (let i = OKNO; i <= x.length; i += 1440) { const v = p.okno(x.subarray(i - OKNO, i), i / 48); if (v.stav) return v; } return null; };
const casy = []; for (let m = 55; m <= 79; m++) { const v = beh(zvuk([m], { sek: 1.6, od: 0.5 }), [m]); chyba(v?.stav === 'ok', `naživo ${nazov(m)}${m}: ${v?.stav}`); if (v) casy.push(v.cas); }
casy.sort((a, b) => a - b); console.log(`\nnaživo: rozpoznané do ${casy[casy.length >> 1]} ms (stred), najdlhšie ${casy.at(-1)} ms`);
{ // výpadok snímok hneď po údere nesmie dať žiaden verdikt
  const p = new Pocuvac(sr), x = zvuk([62], { sek: 2.5, od: 0.5 }); p.ciel([62]); let v = null;
  for (let i = OKNO; i <= x.length; i += 1440) { const t = i / 48; if (t > 540 && t < 1600) continue; v = p.okno(x.subarray(i - OKNO, i), t).stav || v; }
  console.log(`výpadok snímok: ${v || 'bez verdiktu'}, zachytené výpadky ${p.vypadky}`); chyba(!v && p.vypadky === 1, 'výpadok snímok');
}
let falos = 0; for (let i = 0; i < 20; i++) if (beh(zvuk([], { sek: 3 }), [60])) falos++;
console.log(`ticho so šumom: ${falos} falošných z 20`); chyba(!falos, 'falošný tón v tichu');
const vz = okno(zvuk([55, 64])), t0 = performance.now(); for (let i = 0; i < 100; i++) posud(vz, sr, [55, 64]);
const ms = (performance.now() - t0) / 100; console.log(`výpočet jedného okna: ${ms.toFixed(1)} ms`); chyba(ms < 8, 'pomalý výpočet');
}
console.log(zly.length ? '\nNEPREŠLO: ' + zly.join(', ') : '\nPREŠLO'); process.exitCode = zly.length ? 1 : 0;
