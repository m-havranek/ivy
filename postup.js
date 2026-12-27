// Rekordy, odomykanie a ťažké miesta. Čisté dáta, ukladá ich app.js.
export const PRAH = 80;
export const novy = () => ({ v: 1, zaznam: {}, tazke: [] });
const kl = (id, u) => `${id}|${u}`;
export function stav(s, id, u) { return s.zaznam[kl(id, u)] || { casti: {}, cela: null, odomk: 1 }; }
export const odomknuta = (s, id, u, cast) => cast < stav(s, id, u).odomk;           // cast === počet častí znamená celú pesničku
export function odomkni(s, id, u, cast) { const z = s.zaznam[kl(id, u)] = stav(s, id, u); z.odomk = Math.max(z.odomk, cast + 1); }
export function zapis(s, { id, uroven, cast, pocet, ruky, rychlost, v }) {
  if (v.pct === null) return { rekord: false, predtym: null, odomkol: false };
  const z = s.zaznam[kl(id, uroven)] = stav(s, id, uroven), cela = cast === pocet, predtym = cela ? z.cela : z.casti[cast] ?? null, rekord = predtym === null || v.pct > predtym;
  if (rekord) { if (cela) z.cela = v.pct; else z.casti[cast] = v.pct; }
  let odomkol = false; if (!cela && v.pct >= PRAH && z.odomk < cast + 2) { z.odomk = cast + 2; odomkol = true; }
  s.tazke = s.tazke.filter(t => !(t.id === id && t.uroven === uroven && t.cast === cast));
  if (v.pct < 95 && v.takty) s.tazke.unshift({ id, uroven, cast, ruky, rychlost, pct: v.pct, takty: v.takty });
  s.tazke = s.tazke.slice(0, 20);
  return { rekord, predtym, odomkol };
}
export const najtazsie = s => s.tazke.length ? s.tazke.reduce((a, t) => t.pct < a.pct ? t : a) : null;
