// Rozpoznávanie tónov klavíra. Bez knižníc, rovnaký modul použije aj hra.
export const NAZVY = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'];
export const nazov = m => NAZVY[((m % 12) + 12) % 12];
export const frekvencia = m => 440 * 2 ** ((m - 69) / 12);
export const midiZ = f => 69 + 12 * Math.log2(f / 440);
export const OKNO = 8192;

const cos = new Float64Array(OKNO / 2), sin = new Float64Array(OKNO / 2), hann = new Float64Array(OKNO);
for (let i = 0; i < OKNO / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / OKNO); sin[i] = Math.sin(2 * Math.PI * i / OKNO); }
for (let i = 0; i < OKNO; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / OKNO);

/** Spektrum v dB pre OKNO vzoriek. */
export function spektrum(x) {
  const n = OKNO, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0, j = 0; i < n; i++) {
    re[j] = x[i] * hann[i];
    let b = n >> 1;
    while (j & b) { j ^= b; b >>= 1; }
    j |= b;
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, s = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const c = cos[k * s], d = -sin[k * s], a = i + k, b = a + h;
      const tr = re[b] * c - im[b] * d, ti = re[b] * d + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
  const m = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) m[i] = 10 * Math.log10(re[i] ** 2 + im[i] ** 2 + 1e-12);
  return m;
}

/** Vrcholy spektra, ktoré vyčnievajú nad okolitý šum. */
export function vrcholy(db, sr) {
  const bin = sr / OKNO, out = [], kon = Math.min(db.length - 3, Math.floor(6000 / bin));
  let max = -Infinity;
  for (let i = 5; i < kon; i++) if (db[i] > max) max = db[i];
  for (let i = 5; i < kon; i++) {
    if (db[i] < max - 50 || !(db[i] > db[i - 1] && db[i] >= db[i + 1])) continue;   // tichšie sa aj tak nepoužijú
    const w = Math.max(12, Math.round(i * 0.12)), okolie = db.slice(Math.max(2, i - w), i + w).sort();
    if (db[i] - okolie[okolie.length >> 1] < 10) continue;
    const a = db[i - 1], b = db[i], c = db[i + 1], p = 0.5 * (a - c) / (a - 2 * b + c);
    out.push({ f: (i + p) * bin, db: b - 0.25 * (a - c) * p });
  }
  return out;
}

/** Je tón m naozaj v zvuku? */
export function pritomny(peaks, m, cakane = [m]) {
  if (!peaks.length) return false;
  const f0 = frekvencia(m), max = Math.max(...peaks.map(p => p.db));
  const naj = (f, centy = 38) => {
    let r = null;
    for (const p of peaks) if (Math.abs(1200 * Math.log2(p.f / f)) < centy && p.db > max - 42 && (!r || p.db > r.db)) r = p;
    return r;
  };
  const h = k => naj(k * f0 * Math.sqrt(1 + 0.0004 * k * k));
  const h1 = h(1), h2 = h(2), h3 = h(3), h4 = h(4);
  const jadro = h1 && h1.db > max - 30 && (f0 > 1000 || h2 || h3);
  const hlboky = f0 < 180 && h2 && h3 && h4;            // mikrofón mobilu môže základ stratiť
  if (!jadro && !hlboky) return false;
  // Nie je to len vyšší harmonický tón niečoho nižšieho?
  if (h1) for (const d of [2, 3]) {
    const nizsi = naj(f0 / d);
    if (nizsi && nizsi.db > h1.db - 10 && !cakane.includes(Math.round(midiZ(f0 / d)))) return false;
  }
  return true;
}

/** Jeden tón cez autokoreláciu (NSDF). */
export function jedenTon(x, sr) {
  const N = 4096, y = x.subarray(x.length - N), max = Math.min(Math.floor(sr / 60), N >> 1), nsdf = new Float64Array(max + 1);
  for (let t = Math.floor(sr / 2200); t <= max; t++) {
    let ac = 0, e = 0;
    for (let i = 0; i < N - t; i += 2) { const a = y[i], b = y[i + t]; ac += a * b; e += a * a + b * b; }
    nsdf[t] = e ? 2 * ac / e : 0;
  }
  let t = Math.floor(sr / 2200), top = 0; const kand = [];
  while (t < max && nsdf[t] > 0) t++;
  while (t < max) {
    while (t < max && nsdf[t] <= 0) t++;
    let b = t;
    while (t < max && nsdf[t] > 0) { if (nsdf[t] > nsdf[b]) b = t; t++; }
    if (b < max && nsdf[b] > 0) { kand.push(b); top = Math.max(top, nsdf[b]); }
  }
  const b = kand.find(k => nsdf[k] >= 0.9 * top);
  if (!b) return null;
  const p = nsdf[b - 1], q = nsdf[b], r = nsdf[b + 1], f = sr / (b + 0.5 * (p - r) / (p - 2 * q + r));
  return { f, midi: Math.round(midiZ(f)), istota: q };
}

export function hlasitost(x, n = 1024) {
  let s = 0; for (let i = x.length - n; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / n);
}

/** Verdikt jedného okna: ok | zle | nejasne. „zle“ len pri istote, inak nejasne. */
export function posud(x, sr, cakane) {
  const peaks = vrcholy(spektrum(x), sr), su = cakane.filter(m => pritomny(peaks, m, cakane));
  if (su.length === cakane.length) return { stav: 'ok', su };
  const j = jedenTon(x, sr);
  if (j && j.istota > 0.92 && !su.length && !cakane.some(m => (m - j.midi) % 12 === 0) && pritomny(peaks, j.midi)) return { stav: 'zle', su, pocul: j.midi };
  return { stav: 'nejasne', su, pocul: j && j.istota > 0.92 ? j.midi : null };
}

/** Priebežné počúvanie. Reaguje až na nový úder a chce viac rovnakých okien za sebou. */
export class Pocuvac {
  constructor(sr) { this.sr = sr; this.sum = 0.002; this.hist = []; this.vypadky = 0; this.ciel([]); }
  ciel(cakane) { this.cakane = cakane; this.uder = null; this.rad = 0; this.posl = ''; this.hotovo = false; this.hist = []; this.cas0 = undefined; }
  okno(x, t) {
    const h = hlasitost(x);
    // Telefón na chvíľu nestíhal: rozohratý tón radšej zahodíme, než by sme ho posúdili zle.
    if (this.cas0 !== undefined && t - this.cas0 > 250) { this.vypadky++; this.uder = null; }
    this.cas0 = t;
    this.hist = this.hist.filter(q => t - q.t < 200);
    const dno = Math.min(h, ...this.hist.map(q => q.h));
    this.hist.push({ t, h });
    if (h < this.sum * 2) this.sum += (h - this.sum) * 0.02;
    if (h > Math.max(0.004, this.sum * 3) && h > dno * 1.7 && (this.uder === null || t - this.uder > 250)) { this.uder = t; this.rad = 0; this.posl = ''; this.hotovo = false; }
    if (this.uder === null || this.hotovo || !this.cakane.length || t - this.uder < 60) return { h };
    const v = posud(x, this.sr, this.cakane), id = v.stav + (v.pocul ?? '');
    this.rad = id === this.posl ? this.rad + 1 : 1; this.posl = id;
    const cas = t - this.uder;
    if (v.stav === 'ok' && this.rad >= 2) { this.hotovo = true; return { h, ...v, cas }; }
    if (v.stav === 'zle' && this.rad >= 4 && cas > 220) { this.hotovo = true; return { h, ...v, cas }; }
    if (cas > 900) { this.hotovo = true; return { h, ...v, stav: 'nejasne', cas }; }
    return { h };
  }
}
