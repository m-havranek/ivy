// Gitara v štandardnom ladení: kde sa ktorý tón hrá a ladička. Bez obrazu a zvuku.
import { nazov, midiZ, jedenTon, hlasitost } from './ton.js';
export const STRUNY = [40, 45, 50, 55, 59, 64];                       // od hrubej E po tenkú E
export const MENA = ['hrubá struna E', 'struna A', 'struna D', 'struna G', 'struna H', 'tenká struna E'];
export const STRUNU = ['hrubú strunu E', 'strunu A', 'strunu D', 'strunu G', 'strunu H', 'tenkú strunu E'];
export const PRAZCE = 4, NAJNIZSI = STRUNY[0], NAJVYSSI = STRUNY[5] + PRAZCE;
/** Miesta na hmatníku, kde tón m znie, od najnižšieho pražca. */
export const miesta = m => STRUNY.map((z, s) => ({ s, f: m - z })).filter(x => x.f >= 0 && x.f <= PRAZCE).sort((a, b) => a.f - b.f);
export const popis = ({ s, f }) => f ? `${MENA[s]}, ${f}. pražec` : `prázdna ${MENA[s]}`;
const doRozsahu = m => { while (m < NAJNIZSI) m += 12; while (m > NAJVYSSI) m -= 12; return m; };

/** Pesnička posunutá tak, aby sa melódia dala hrať na prvých štyroch pražcoch. */
const hotove = new WeakMap();
export function naGitaru(p) {
  if (hotove.has(p)) return hotove.get(p);
  const mel = [...p.R, ...p.Rm]; let naj = 0, cena = Infinity;
  for (let t = -36; t <= 36; t++) {
    let c = t % 12 ? 0.6 + Math.abs(t) * 0.001 : Math.abs(t) * 0.01;
    for (const n of mel) { const x = miesta(n[2] + t)[0]; c += (x ? x.f * 0.12 + (x.f === 4 ? 0.3 : 0) : 6) / mel.length; }
    if (c < cena - 1e-9) { cena = c; naj = t; }
  }
  const posun = a => a.map(n => [n[0], n[1], doRozsahu(n[2] + naj), n[3]]);
  const g = { ...p, R: posun(p.R), Rm: posun(p.Rm), L: posun(p.L), Lm: posun(p.Lm), posun: naj };
  hotove.set(p, g); return g;
}

/** Ku každému tónu pridá strunu s a pražec f. Súčasné tóny sú vždy na rôznych strunách; bas, ktorý sa nezmestí, vynechá. */
export function prsty(noty) {
  const von = [], drzi = Array(6).fill(-1), skup = [];
  for (const n of noty) { const g = skup.at(-1); if (g && Math.abs(g[0].b - n.b) < 0.04) g.push(n); else skup.push([n]); }
  for (const g of skup) {
    const vid = new Set(), rad = [...g].sort((a, b) => (a.r === b.r ? b.m - a.m : a.r === 'P' ? -1 : 1)), mel = rad.filter(n => n.r === 'P').map(n => n.m), dno = mel.length ? Math.min(...mel) : Infinity;
    let naj = null, cena = Infinity;
    const skus = (i, vyb, c) => {
      if (c >= cena) return; if (i === rad.length) { cena = c; naj = vyb; return; }
      const n = rad[i], moz = n.r === 'P' ? [n.m] : [n.m, n.m - 12, n.m + 12].filter(m => m < dno);
      for (const m of moz) for (const x of miesta(m)) if (!vyb.some(v => v.s === x.s || v.m === m)) skus(i + 1, [...vyb, { ...n, m, ...x }], c + x.f * 0.1 + (x.f === 4 ? 0.4 : 0) + (m === n.m ? 0 : 0.5) + (drzi[x.s] > n.b + 0.04 ? 0.3 : 0));
      skus(i + 1, vyb, c + (n.r === 'P' ? 100 : 10));                 // vynechať
    };
    skus(0, [], 0);
    for (const v of naj) if (!vid.has(v.m)) { vid.add(v.m); drzi[v.s] = v.b + v.d; von.push(v); }
  }
  return von.sort((a, b) => a.b - b.b || a.m - b.m);
}

// Vyššie tóny tuhej struny znejú o pár centov vyššie. Pred presným meraním ich stlmíme.
function stlm(x, sr, f) {
  const a = 1 - Math.exp(-2 * Math.PI * f / sr), y = Float32Array.from(x);
  for (let k = 0; k < 3; k++) { let p = 0; for (let i = 0; i < y.length; i++) y[i] = p += a * (y[i] - p); }
  return y;
}

/** Ladička. Struna sa určí sama, alebo ju vyberie hráč cez struna = 0 až 5. */
export const PRESNE = 5;                                                // centy, ktoré ešte berieme ako naladené
export class Ladicka {
  constructor(sr) { this.sr = sr; this.vyber(null); }
  vyber(struna) { this.struna = struna; this.hist = []; this.s = null; this.dobre = null; this.cas = -Infinity; }
  okno(x, t) {
    const nic = () => { if (t - this.cas > 400) { this.hist = []; this.dobre = null; } return null; };
    if (hlasitost(x, 4096) < 0.002) return nic();
    const j = jedenTon(x, this.sr); if (!j || j.istota < 0.9) return nic();
    const p = jedenTon(stlm(x, this.sr, j.f * 1.2), this.sr), m = midiZ(p && Math.abs(1200 * Math.log2(p.f / j.f)) < 30 ? p.f : j.f), s = this.struna ?? STRUNY.reduce((a, z, i) => Math.abs(z - m) < Math.abs(STRUNY[a] - m) ? i : a, 0);
    if (s !== this.s) { this.s = s; this.hist = []; this.dobre = null; }
    this.cas = t; this.hist.push(100 * (m - STRUNY[s])); if (this.hist.length > 7) this.hist.shift(); if (this.hist.length < 3) return null;
    const c = [...this.hist].sort((a, b) => a - b)[this.hist.length >> 1], ok = Math.abs(c) <= PRESNE;
    if (!ok) this.dobre = null; else this.dobre ??= t;
    return { s, centy: c, znie: nazov(Math.round(m)), stav: ok ? 'ladi' : c < 0 ? 'nizko' : 'vysoko', hotovo: ok && t - this.dobre >= 500 };
  }
}
