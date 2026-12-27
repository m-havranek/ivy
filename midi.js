// Čítanie štandardného MIDI súboru do tvaru pesničky.
export function citajMidi(buf) {
  const d = new DataView(buf), b = new Uint8Array(buf); let p = 0;
  const txt = n => { let s = ''; while (n--) s += String.fromCharCode(b[p++]); return s; }, u32 = () => (p += 4, d.getUint32(p - 4)), u16 = () => (p += 2, d.getUint16(p - 2));
  const vlq = () => { let v = 0, x; do { x = b[p++]; if (x === undefined) throw new Error('Súbor je neúplný.'); v = v * 128 + (x & 127); } while (x & 128); return v; };
  if (b.length < 14 || txt(4) !== 'MThd') throw new Error('Toto nie je MIDI súbor.');
  const hl = u32(); u16(); const stop = u16(), dielik = u16(); p = 8 + hl;
  if (dielik & 0x8000 || !dielik) throw new Error('Tento druh MIDI (SMPTE) hra nevie prečítať.');
  let bpm = 0, takt = 0; const stopy = [];
  for (let s = 0; s < stop && p + 8 <= b.length; s++) {
    const druh = txt(4), dl = u32(), kon = Math.min(b.length, p + dl);
    if (druh !== 'MTrk') { p = kon; s--; continue; }
    let t = 0, st = 0; const zap = new Map(), noty = {};
    while (p < kon) {
      t += vlq(); if (b[p] & 128) st = b[p++];
      if (st === 255) { const m = b[p++], n = vlq(); if (m === 0x51 && !bpm) bpm = 6e7 / (b[p] << 16 | b[p + 1] << 8 | b[p + 2]); if (m === 0x58 && !takt) takt = b[p] * 4 / 2 ** b[p + 1]; p += n; st = 0; if (m === 0x2f) break; continue; }
      if (st === 0xf0 || st === 0xf7) { p += vlq(); st = 0; continue; }
      const c = st & 15, k = st >> 4;
      if (k < 8) throw new Error('Súbor je poškodený.');
      const x = b[p++], y = k === 12 || k === 13 ? 0 : b[p++];
      if (c === 9) continue;                                   // bicie
      const id = c * 128 + x;
      if ((k === 9 && !y || k === 8 || k === 9) && zap.has(id)) { const z = zap.get(id); zap.delete(id); (noty[c] ||= []).push([z / dielik, Math.max(.125, (t - z) / dielik), x]); }
      if (k === 9 && y) zap.set(id, t);
    }
    p = kon; for (const n of Object.values(noty)) stopy.push(n);
  }
  const plne = stopy.filter(n => n.length); if (!plne.length) throw new Error('V súbore nie sú žiadne tóny.');
  const pr = n => n.reduce((a, x) => a + x[2], 0) / n.length; let R, L;
  if (plne.length > 1) { plne.sort((a, z) => pr(z) - pr(a)); const stred = (pr(plne[0]) + pr(plne.at(-1))) / 2; R = plne.filter(n => pr(n) >= stred).flat(); L = plne.filter(n => pr(n) < stred).flat(); }
  else { R = plne[0].filter(n => n[2] >= 60); L = plne[0].filter(n => n[2] < 60); }
  if (!R.length) { R = L; L = []; }
  return zostav(R, L, bpm || 120, takt || 4);
}
/** Z dvoch rúk pripraví aj ľahšie verzie. */
export function zostav(R, L, bpm, takt) {
  const zac = Math.floor(Math.min(...[...R, ...L].map(n => n[0])) / takt) * takt;
  // Krátky prstový posun by hra vzala ako dva údery, preto začiatky zarovnáme na 1/8 doby.
  const cisti = n => { const v = new Map(); for (const [b, d, m, q] of n) { const z = Math.round((b - zac) * 8) / 8, k = z + '|' + m; if (!v.has(k) || v.get(k)[1] < d) v.set(k, q ? [z, d, m, 1] : [z, d, m]); } return [...v.values()].sort((a, z) => a[0] - z[0] || a[2] - z[2]); };
  R = cisti(R); L = cisti(L);
  const kraj = (n, naj) => { const v = new Map(); for (const x of n) if (!v.has(x[0]) || (naj ? x[2] > v.get(x[0])[2] : x[2] < v.get(x[0])[2])) v.set(x[0], x); return [...v.values()]; };
  const Rm = kraj(R, true), Lm = kraj(L, false).filter(n => Math.abs(n[0] / (takt / 2) - Math.round(n[0] / (takt / 2))) < 1e-6);
  const kon = Math.max(...[...R, ...L].map(n => n[0])) + .01;
  return { bpm: Math.round(Math.min(300, Math.max(20, bpm))), takt, taktov: Math.max(1, Math.ceil(kon / takt)), R, L, Rm, Lm };
}
