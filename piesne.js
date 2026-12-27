// Knižnica voľných skladieb. Tón = [doba, trvanie, midi]. R/L = všetko, Rm/Lm = melódia a jednoduchý bas.
const TON = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: 10 };
export function midiZNazvu(s) { const [, n, k, o] = s.match(/^([A-H])(is)?(\d)$/); return TON[n] + (k ? 1 : 0) + 12 * (+o + 1); }
export function melodia(zapis, takt) {
  const out = [];
  zapis.trim().split('|').forEach((t, i) => {
    let b = i * takt;
    for (const s of t.trim().split(/\s+/)) { const [n, d = '1'] = s.split(':'); if (n !== '-') out.push([b, +d, midiZNazvu(n)]); b += +d; }
    if (Math.abs(b - (i + 1) * takt) > 1e-6) throw new Error(`Takt ${i + 1} má ${b - i * takt} dôb: ${t}`);
  });
  return out;
}
const AK = { C: [0, 4, 7], F: [5, 9, 12], G: [7, 11, 14], Ami: [9, 12, 16], E: [4, 8, 11] };
function sprievod(akordy, takt, najnizsi) {
  const Lm = [], L = [];
  akordy.trim().split('|').forEach((t, i) => {
    const a = t.trim().split(/\s+/).filter(Boolean), d = takt / a.length;
    a.forEach((n, j) => {
      if (n === '-') return;
      const b = i * takt + j * d; let z = AK[n].map(x => x + 48); if (z[0] > 53) z = z.map(x => x - 12);
      Lm.push([b, d, z[0]]);
      const vzor = takt === 3 ? [z[0], z[1], z[2]] : [z[0], z[2], z[1], z[2]];
      for (let q = 0; q < d; q++) L.push([b + q, 1, vzor[q % vzor.length]]);
    });
  });
  const ok = x => x[2] < najnizsi(x[0], x[0] + x[1]);
  return { Lm: Lm.filter(ok), L: L.filter(ok) };
}
function piesen(id, nazov, autor, bpm, takt, mel, ak) {
  const Rm = melodia(mel, takt), taktov = mel.trim().split('|').length;
  // Ľavá ruka nikdy nesiaha na tón, ktorý práve hrá pravá.
  const naj = (od, d) => Math.min(127, ...Rm.filter(n => n[0] < d && n[0] + n[1] > od).map(n => n[2]));
  const { L, Lm } = sprievod(ak, takt, naj);
  // Plná verzia: na ťažkej dobe dlhého tónu pribudne spodná tercia alebo sexta z akordu.
  const akordy = ak.trim().split('|').map(t => t.trim().split(/\s+/)), R = [...Rm];
  for (const [b, d, m] of Rm) {
    const t = Math.floor(b / takt), a = akordy[t], n = a?.[Math.floor((b - t * takt) / (takt / a.length))];
    if (d < 1 || (b - t * takt) % takt || !n || n === '-') continue;
    const pc = AK[n].map(x => x % 12); for (let q = m - 3; q >= m - 9 && q >= 60; q--) if (pc.includes(q % 12)) { R.push([b, d, q]); break; }
  }
  R.sort((x, y) => x[0] - y[0] || x[2] - y[2]);
  return { id, nazov, autor, bpm, takt, taktov, R, Rm, L, Lm };
}
const O1 = 'E4 E4 F4 G4|G4 F4 E4 D4|C4 C4 D4 E4|', O2 = 'D4:1.5 C4:.5 C4:2';
const FE = 'E5:.5 Dis5:.5 E5:.5 H4:.5 D5:.5 C5:.5', FA = 'A4 -:.5 C4:.5 E4:.5 A4:.5', FH = 'H4 -:.5 E4:.5 Gis4:.5 H4:.5', FC = 'C5 -:.5 E4:.5 E5:.5 Dis5:.5', FK = 'H4 -:.5 E4:.5 C5:.5 H4:.5';
const J = 'E4 E4 E4:2|E4 E4 E4:2|E4 G4 C4:1.5 D4:.5|E4:4|F4 F4 F4:1.5 F4:.5|F4 E4 E4 E4:.5 E4:.5|';
export const KNIZNICA = [
  piesen('oda', 'Óda na radosť', 'Ludwig van Beethoven', 108, 4, O1 + 'E4:1.5 D4:.5 D4:2|' + O1 + O2 + '|D4 D4 E4 C4|D4 E4:.5 F4:.5 E4 C4|D4 E4:.5 F4:.5 E4 D4|C4 D4 G3:2|' + O1 + O2,
    'C|G|C|C G|C|G|C|G C|G|G C|G C|C G|C|G|C|G C'),
  piesen('jakub', 'Majster Jakub', 'Francúzska ľudová', 108, 4, 'C4 D4 E4 C4|C4 D4 E4 C4|E4 F4 G4:2|E4 F4 G4:2|G4:.5 A4:.5 G4:.5 F4:.5 E4 C4|G4:.5 A4:.5 G4:.5 F4:.5 E4 C4|C4 G3 C4:2|C4 G3 C4:2', 'C|C|C|C|C|C|C|C'),
  piesen('hviezdicka', 'Žiari, žiari hviezdička', 'Francúzska ľudová', 100, 4, 'C4 C4 G4 G4|A4 A4 G4:2|F4 F4 E4 E4|D4 D4 C4:2|G4 G4 F4 F4|E4 E4 D4:2|G4 G4 F4 F4|E4 E4 D4:2|C4 C4 G4 G4|A4 A4 G4:2|F4 F4 E4 E4|D4 D4 C4:2', 'C|F C|F C|G C|C F|C G|C F|C G|C|F C|F C|G C'),
  piesen('rolnicky', 'Rolničky', 'James Lord Pierpont', 120, 4, J + 'E4 D4 D4 E4|D4:2 G4:2|' + J + 'G4 G4 F4 D4|C4:4', 'C|C|C|C|F|C|G|G|C|C|C|C|F|C|G|C'),
  piesen('tichanoc', 'Tichá noc', 'Franz Xaver Gruber', 84, 3, 'G4:1.5 A4:.5 G4|E4:3|G4:1.5 A4:.5 G4|E4:3|D5:2 D5|H4:3|C5:2 C5|G4:3|A4:2 A4|C5:1.5 H4:.5 A4|G4:1.5 A4:.5 G4|E4:3|A4:2 A4|C5:1.5 H4:.5 A4|G4:1.5 A4:.5 G4|E4:3|D5:2 D5|F5:1.5 D5:.5 H4|C5:3|E5:3|C5 G4 E4|G4:1.5 F4:.5 D4|C4:3|C4:3',
    'C|C|C|C|G|G|C|C|F|F|C|C|F|F|C|C|G|G|C|C|C|G|C|C'),
  piesen('eliska', 'Pre Elišku (začiatok, zjednodušené)', 'Ludwig van Beethoven', 120, 3, ['-:2 E5:.5 Dis5:.5', FE, FA, FH, FC, FE, FA, FK, 'A4 - E5:.5 Dis5:.5', FE, FA, FH, FC, FE, FA, FK, 'A4:3'].join('|'), '-|-|Ami|E|Ami|-|Ami|E|Ami|-|Ami|E|Ami|-|Ami|E|Ami'),
];
/** Časti po 4 taktoch. Osamotený posledný takt sa pripojí k predošlej časti. */
export function casti(p) {
  const out = []; for (let t = 0; t < p.taktov; t += 4) out.push([t, Math.min(p.taktov, t + 4)]);
  if (out.length > 1 && out.at(-1)[1] - out.at(-1)[0] < 2) { const z = out.pop(); out.at(-1)[1] = z[1]; }
  return out;
}
/** Tóny pre úroveň, ruky (P, L, O) a rozsah taktov. */
export function vyber(p, uroven, ruky, od, po) {
  const plne = uroven === 'hard', P = plne ? p.R : p.Rm, L = plne ? p.L : p.Lm, a = od * p.takt, b = po * p.takt;
  return [...(ruky !== 'L' ? P.map(n => ({ b: n[0], d: n[1], m: n[2], r: 'P', neisty: !!n[3] })) : []), ...(ruky !== 'P' ? L.map(n => ({ b: n[0], d: n[1], m: n[2], r: 'L', neisty: !!n[3] })) : [])]
    .filter(n => n.b >= a - 1e-6 && n.b < b - 1e-6).sort((x, y) => x.b - y.b || x.m - y.m);
}
