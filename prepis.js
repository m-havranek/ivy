// Odhad melódie zo zvuku. Vždy je len približný a hra to hráčovi povie.
import { OKNO, spektrum, vrcholy, frekvencia } from './ton.js';
import { zostav } from './midi.js';
const BPM = 100;
export async function odhadni(x, sr, postup = () => {}) {
  const krok = Math.round(sr * 0.05), rad = []; let z = 0;
  for (let i = 0; i + OKNO <= x.length; i += krok) {
    const w = x.subarray(i, i + OKNO), v = vrcholy(spektrum(w), sr); let naj = null, s1 = 0, s2 = 0, h = 0;
    for (let q = 0; q < OKNO; q += 4) h += w[q] * w[q];
    if (Math.sqrt(h / (OKNO / 4)) > 0.004 && v.length) {
      const max = Math.max(...v.map(p => p.db));
      for (let m = 55; m <= 84; m++) { let s = 0; const f = frekvencia(m);
        for (let k = 1; k <= 4; k++) for (const p of v) if (Math.abs(1200 * Math.log2(p.f / (k * f))) < 40) { s += Math.max(0, p.db - max + 40) / k ** .7; break; }
        if (!v.some(p => Math.abs(1200 * Math.log2(p.f / f)) < 40 && p.db > max - 25)) s = 0;
        if (s > s1) { s2 = s1; s1 = s; naj = m; } else if (s > s2) s2 = s; }
    }
    rad.push(naj && { m: naj, i: s1 ? 1 - s2 / s1 : 0, h });
    if (performance.now() - z > 40) { postup(i / x.length); await new Promise(r => setTimeout(r)); z = performance.now(); }
  }
  // Vyhladenie osamotených skokov a rozdelenie na tóny, opakovaný úder spozná podľa nárastu hlasitosti.
  for (let i = 1; i < rad.length - 1; i++) if (rad[i - 1]?.m === rad[i + 1]?.m && rad[i]?.m !== rad[i - 1]?.m) rad[i] = rad[i - 1] && { ...rad[i - 1], i: 0 };
  const noty = []; let a = 0; const dob = 0.05 * BPM / 60, q = v => Math.round(v * 4) / 4;
  for (let i = 1; i <= rad.length; i++) {
    const iny = rad[i]?.m !== rad[a]?.m, uder = !iny && i - a > 3 && rad[i] && rad[i].h > rad[i - 2].h * 1.6;
    if (i < rad.length && !iny && !uder) continue;
    if (rad[a] && i - a >= 3) { const c = rad.slice(a, i), ist = c.reduce((s, r) => s + r.i, 0) / c.length; noty.push([q(a * dob), Math.max(.25, q((i - a) * dob)), rad[a].m, ist < 0.12 || i - a < 5 ? 1 : 0]); }
    a = i;
  }
  if (!noty.length) throw new Error('V nahrávke sa nepodarilo nájsť melódiu.');
  return { ...zostav(noty, [], BPM, 4), odhad: true };
}
