// Pravidlá jedného hrania. Bez obrazu a zvuku, čas je v dobách.
export const SKORO = 0.5;            // o koľko dôb skôr sa dá tón zahrať
export class Partia {
  constructor({ noty, cakat, bpm, rychlost, od, po, takt }) {
    Object.assign(this, { noty, cakat, bpm, rychlost, od, po, takt });
    this.teraz = od; this.i = 0; this.koniec = false; this.navyse = 0; this.zameny = new Map(); this.udalosti = [];
    for (const n of noty) { const p = this.udalosti.at(-1); if (p && Math.abs(p.b - n.b) < 0.04) p.m.add(n.m); else this.udalosti.push({ b: n.b, m: new Set([n.m]), hotove: new Set(), chyba: false, minute: false, vynechat: false }); }
  }
  get okno() { return Math.min(SKORO, 0.22 * this.bpm * this.rychlost / 6000); }   // 0,22 s pri hre bez čakania
  get udalost() { return this.udalosti[this.i]; }
  get stoji() { return this.cakat && !!this.udalost && this.teraz >= this.udalost.b - 1e-9; }
  /** Tóny, ktoré ešte treba zahrať v najbližšej udalosti. */
  zostava(e = this.udalost) { return e ? [...e.m].filter(m => !e.hotove.has(m)) : []; }
  tik(s) {
    if (this.koniec) return;
    let ciel = this.teraz + s * this.bpm * this.rychlost / 6000;
    if (this.cakat && this.udalost) ciel = Math.min(ciel, Math.max(this.teraz, this.udalost.b));
    this.teraz = ciel;
    if (!this.cakat) while (this.udalost && this.teraz > this.udalost.b + this.okno) { if (this.zostava().length && !this.udalost.vynechat) this.udalost.minute = true; this.i++; }
    if (!this.udalost && this.teraz >= this.po) this.koniec = true;
  }
  #hotovo(e) { if (!this.zostava(e).length) while (this.udalost && !this.zostava().length) this.i++; }
  /** Zahraný tón. Vráti ok | zle | nic. */
  uder(m) {
    if (this.koniec) return { typ: 'nic' };
    const okolo = this.cakat ? (this.udalost && this.udalost.b - this.teraz <= SKORO ? [this.udalost] : []) : this.udalosti.slice(this.i).filter(e => Math.abs(e.b - this.teraz) <= this.okno);
    for (const e of okolo) if (e.m.has(m) && !e.hotove.has(m)) { e.hotove.add(m); this.#hotovo(e); return { typ: 'ok', hotovo: !this.zostava(e).length }; }
    if (!okolo.length || okolo.some(e => e.m.has(m))) return { typ: 'nic' };
    const e = okolo.find(q => this.zostava(q).length); if (!e) return { typ: 'nic' };
    const cakam = this.zostava(e); e.chyba = true; const k = cakam[0] + '>' + m; this.zameny.set(k, (this.zameny.get(k) || 0) + 1);
    return { typ: 'zle', cakam };
  }
  /** Mikrofón si nebol istý a hráč tón potvrdil: tón sa do výsledku neráta. */
  potvrd() { const e = this.udalost; if (!e) return; e.vynechat = true; for (const m of e.m) e.hotove.add(m); this.#hotovo(e); }
  vysledok() {
    let spolu = 0, dobre = 0, nezachytene = 0; const takty = new Map();
    for (const e of this.udalosti) {
      const v = e.m.size; if (e.vynechat) { nezachytene += v; continue; }
      spolu += v; if (!e.chyba && !e.minute && !this.zostava(e).length) dobre += v;
      else { const t = Math.floor(e.b / this.takt + 1e-6); takty.set(t, (takty.get(t) || 0) + 1); }
    }
    let zamena = null, naj = 1; for (const [k, n] of this.zameny) if (n > naj) { naj = n; const [c, z] = k.split('>').map(Number); zamena = { cakal: c, znelo: z, n }; }
    const t = [...takty.keys()].sort((a, b) => a - b);
    return { pct: spolu ? Math.floor(100 * dobre / spolu + 1e-9) : null, nezachytene, zamena, takty: t.length ? [t[0], t.at(-1)] : null, chyb: spolu - dobre };
  }
}
