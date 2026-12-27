import { Pocuvac, OKNO, nazov, hlasitost, frekvencia } from './ton.js';
import { KNIZNICA, casti, vyber } from './piesne.js';
import { Partia, SKORO } from './partia.js';
import { citajMidi } from './midi.js';
import { odhadni } from './prepis.js';
import * as P from './postup.js';

// ---------- pomocníci ----------
const app = document.getElementById('app'), $ = s => document.querySelector(s);
const e = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sv = (i, s = 24, h = 2.4, tr = '') => `<svg class="${tr}" aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${h}" stroke-linecap="round" stroke-linejoin="round">${i}</svg>`;
const MIK = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
const I = { spat: sv('<path d="M15 5l-7 7 7 7"/>', 24, 3), pauza: sv('<path d="M8 5v14M16 5v14"/>', 26, 4), hraj: sv('<path d="M8 5l11 7-11 7z"/>'), mik: sv(MIK), mikx: sv(MIK + '<path d="M4 3l16 18"/>'), ok: sv('<path d="M4 12.5l5.5 5.5L20 6.5"/>', 18, 3.6), hladaj: sv('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', 22), hore: sv('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', 22), zamok: sv('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18), klavir: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v8M15 5v8M9 13v6M15 13v6"/>', 24, 2), displej: sv('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>', 24, 2), von: sv('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>') };
const b = (a, text, tr = '', attr = '') => `<button type="button" data-a="${a}" class="${tr}" ${attr}>${text}</button>`;
const UROVNE = { easy: { n: 'Easy', ruky: 'P', rychlost: 50, cakat: true }, medium: { n: 'Medium', ruky: 'O', rychlost: 75, cakat: true }, hard: { n: 'Hard', ruky: 'O', rychlost: 100, cakat: false } };
const RUKY = { L: 'Ľavá', P: 'Pravá', O: 'Obe' }, RUKYT = { L: 'ľavá ruka', P: 'pravá ruka', O: 'obe ruky' };

// ---------- uložené údaje ----------
const KLUC = 'ivy';
const S = { ...P.novy(), vlastne: [], miesto: 'klavir', uroven: 'easy', pesnicka: 'oda', mikOk: false, metronom: false };
try { const u = JSON.parse(localStorage.getItem(KLUC)); if (u?.v === 1) Object.assign(S, u); } catch { /* poškodené alebo nedostupné úložisko */ }
function uloz() { try { localStorage.setItem(KLUC, JSON.stringify(S)); return true; } catch { return false; } }
const vsetky = () => [...KNIZNICA, ...S.vlastne], piesen = id => vsetky().find(p => p.id === id) || KNIZNICA[0];
let toastC; function toast(t) { $('.toast')?.remove(); clearTimeout(toastC); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); toastC = setTimeout(() => d.remove(), 4500); }

// ---------- zvuk ----------
let ctx; const zvuk = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); return ctx; };
function zahraj(m, trv = .9, sila = .22) {
  const c = zvuk(), t = c.currentTime, g = c.createGain(), f = frekvencia(m), kon = t + Math.max(.35, trv) + .25;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(sila, t + .006); g.gain.exponentialRampToValueAtTime(sila * .35, t + .3); g.gain.exponentialRampToValueAtTime(.0001, kon); g.connect(c.destination);
  [[1, 1], [2, .45], [3, .2], [4, .08]].forEach(([k, s]) => { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f * k; q.gain.value = s; o.connect(q).connect(g); o.start(t); o.stop(kon); });
}
function klik(tazka) { const c = zvuk(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o.frequency.value = tazka ? 1500 : 1000; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .07); }
const mik = {
  prud: null, an: null, buf: new Float32Array(OKNO), chyba: null,
  get ide() { return !!this.prud?.active; },
  async zapni() {
    if (this.ide) return true; this.chyba = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotSupportedError' });
      if (navigator.audioSession) try { navigator.audioSession.type = 'play-and-record'; } catch { /* staršie Safari */ }
      const c = zvuk(); this.prud = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      this.prud.getAudioTracks()[0]?.addEventListener('ended', () => { this.prud = null; this.chyba = 'AbortError'; });
      this.zdroj = c.createMediaStreamSource(this.prud); this.an = c.createAnalyser(); this.an.fftSize = OKNO; const g = c.createGain(); g.gain.value = 0;
      this.zdroj.connect(this.an); this.an.connect(g); g.connect(c.destination); return true;
    } catch (x) { this.chyba = x.name; this.vypni(); return false; }
  },
  vypni() { this.prud?.getTracks().forEach(t => t.stop()); this.zdroj?.disconnect(); this.an?.disconnect(); this.prud = this.zdroj = this.an = null; },
  okno() { this.an.getFloatTimeDomainData(this.buf); return this.buf; },
  dovod() { return { NotAllowedError: 'Povoľ ho v nastaveniach prehliadača.', NotFoundError: 'Pripoj mikrofón a skús to znova.', NotReadableError: 'Používa ho iná aplikácia.', NotSupportedError: 'Prehliadač ho na tejto adrese nedovolí.' }[this.chyba] || 'Skús ho zapnúť znova.' },
};

// ---------- obrazovky ----------
let N = null;                                  // nastavenie hrania
let hra = null, upratat = null;
function kresli(html, po) { upratat?.(); upratat = null; hra = null; $('.toast')?.remove(); app.innerHTML = html; scrollTo(0, 0); po?.(); const h = app.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
const hlava = (t, dalej = '', kam = 'domov') => `<header class="tmave plocha"><div class="spolu">${b(kam, I.spat, 'spat', 'aria-label="Späť"')}<h1>${e(t)}</h1></div>${dalej}</header>`;
function rekord(p, u) { const s = P.stav(S, p.id, u), n = Object.keys(s.casti).length; return s.cela !== null ? `rekord ${s.cela}\u00a0%` : n ? `${Object.values(s.casti).filter(x => x >= P.PRAH).length} z ${casti(p).length} častí` : 'nehrané'; }
const najRekord = p => { for (const u of ['hard', 'medium', 'easy']) { const r = rekord(p, u); if (r !== 'nehrané') return `${UROVNE[u].n} ${r.replace('rekord ', '')}`; } return 'nehrané'; };
const urovne = (p, akt) => `<div class="mriezka" role="group" aria-label="Úroveň">${Object.entries(UROVNE).map(([k, u]) => b('uroven', `${u.n}<small>${rekord(p, k)}</small>`, 'uroven', `data-u="${k}" aria-pressed="${k === akt}"`)).join('')}</div>`;
const pole = (v = '') => `<label class="hl">${I.hladaj}<input type="search" id="q" aria-label="Hľadať pesničku" placeholder="Názov pesničky" value="${e(v)}" enterkeyhint="search"></label>`;
const riadok = p => `<button type="button" class="riadok" data-a="pesnicka" data-id="${e(p.id)}"><span><b>${e(p.nazov)}</b><span class="m">${e(p.odhad ? 'Odhad z nahrávky, môže mať chyby' : p.autor)}</span></span><i>${najRekord(p)}</i></button>`;
function vyberObr() {
  const t = P.najtazsie(S), tp = t && vsetky().find(p => p.id === t.id), p = tp || piesen(S.pesnicka), u = tp ? t.uroven : S.uroven, st = P.stav(S, p.id, u), dalsia = Math.min(st.odomk - 1, casti(p).length - 1);
  const takty = tp && (t.takty[0] === t.takty[1] ? `ti nešiel takt ${t.takty[0] + 1}` : `ti nešli takty ${t.takty[0] + 1} až ${t.takty[1] + 1}`), meno = c => c >= casti(p).length ? 'celá' : `časť ${c + 1}`;
  kresli(`<main><header class="tmave plocha"><h1 style="font-size:36px">Čo si zahráš?</h1><div class="mriezka" role="group" aria-label="Kde hráš">${b('miesto', I.klavir + 'Na klavíri', '', `data-m="klavir" aria-pressed="${S.miesto === 'klavir'}"`)}${b('miesto', I.displej + 'Na displeji', '', `data-m="displej" aria-pressed="${S.miesto === 'displej'}"`)}</div></header>
  <section class="losos plocha stlpec"><div><h2 style="font-size:28px">${tp ? 'Dnes stačí 5 minút' : 'Začni tu'}</h2><p>${e(p.nazov)}, ${tp ? `${meno(t.cast)}. Naposledy ${takty}.` : `${meno(dalsia)}.`}</p></div>${tp ? '' : urovne(p, u)}${tp ? b('tazke', t.cast >= casti(p).length ? 'Precvičiť pomalšie' : `Precvičiť časť ${t.cast + 1}`, 'pri') : b('priprava', `Pripraviť časť ${dalsia + 1}`, 'pri', `data-id="${e(p.id)}" data-c="${dalsia}"`)}</section>
  <section class="plocha stlpec" style="gap:8px"><div class="spolu">${pole()}${b('nahrat', I.hore + 'Nahrať', 'so')}</div><div class="riadky">${vsetky().map(riadok).join('')}</div></section></main>`);
}
const bezD = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function hladanieObr(q) {
  const n = vsetky().filter(p => bezD(p.nazov + ' ' + p.autor).includes(bezD(q))), u = encodeURIComponent(q);
  const W = [['musescore.com', 'Noty, MIDI môže chcieť účet', `https://musescore.com/sheetmusic?text=${u}`], ['bitmidi.com', 'MIDI súbory', `https://bitmidi.com/search?q=${u}`], ['imslp.org', 'Len noty, tie sa nahrať nedajú', `https://imslp.org/index.php?search=${u}`]];
  kresli(`${hlava('Hľadať pesničku')}<main><div class="plocha telo"><div class="spolu">${pole(q)}</div><div><h2>V tvojej knižnici</h2><div class="riadky">${n.map(riadok).join('') || '<p class="male" style="padding:12px 0">Túto pesničku tu nemáš. Skús stránky nižšie.</p>'}</div></div>
  <div><h2>Stránky s notami a MIDI</h2><div class="riadky">${W.map(w => `<a class="riadok" style="color:inherit;text-decoration:none" href="${w[2]}" target="_blank" rel="noopener noreferrer"><span><b>${w[0]}</b><span class="m">${w[1]}</span></span><span class="b ik">${I.von}</span></a>`).join('')}</div></div>
  <p class="pozn">Stránka sa otvorí na novej karte. Stiahni si MIDI a potom ho nahraj sem.</p></div><div class="plocha spodok">${b('nahrat', I.hore + 'Nahrať stiahnutý súbor', 'pri')}</div></main>`);
}
let odhad = null;
function nahratieObr() {
  const p = odhad, n = p.Rm.slice(0, 60), a = n[0][0], z = Math.max(a + 8, Math.max(...n.map(x => x[0] + x[1]))), lo = Math.min(...n.map(x => x[2])) - 1, hi = Math.max(...n.map(x => x[2])) + 1;
  kresli(`${hlava(p.nazov)}<main><div class="plocha telo"><h2 style="font-size:27px">Toto je len odhad</h2><p>Hra sa pokúsila zistiť melódiu zo zvuku. Niektoré tóny budú chýbať alebo sedieť zle a rytmus nemusí sedieť.</p>
  <svg role="img" aria-label="Náhľad odhadnutých tónov" viewBox="0 0 354 166" style="width:100%;background:var(--tm);border-radius:14px">${n.map(x => `<rect x="${12 + 330 * (x[0] - a) / (z - a)}" y="${12 + 130 * (hi - x[2]) / (hi - lo)}" width="${Math.max(5, 330 * x[1] / (z - a) - 2)}" height="10" rx="4" ${x[3] ? 'fill="none" stroke="#FFF7F0" stroke-width="2" stroke-dasharray="4 3"' : 'fill="#FFB49C"'}/>`).join('')}</svg>
  <p class="male">Plné tóny sú istejšie, čiarkované neisté.</p><p class="pozn">Presné tóny dostaneš z MIDI súboru. Ak ho k pesničke nájdeš, použi radšej ten.</p></div>
  <div class="plocha spodok">${b('odhadPocuj', I.hraj + 'Vypočuť odhad', 'ln')}${b('odhadUloz', 'Uložiť a hrať', 'pri')}${b('nahrat', 'Radšej nahrať MIDI')}</div></main>`);
}
function nastav(id, uroven, cast, ine = {}) { const u = UROVNE[uroven]; N = { id, uroven, cast, ruky: u.ruky, rychlost: u.rychlost, cakat: u.cakat, palicky: 'vsetky', slucka: false, ...ine }; S.pesnicka = id; S.uroven = uroven; uloz(); }
function pripravaObr() {
  const p = piesen(N.id), cc = casti(p), st = P.stav(S, p.id, N.uroven), pr = (k, t, m = '') => `<button type="button" class="prep" role="switch" data-a="prepni" data-k="${k}" aria-checked="${!!(k === 'metronom' ? S.metronom : N[k])}"><span>${t}${m ? `<small>${m}</small>` : ''}</span><em></em></button>`;
  const seg = (k, o) => `<div class="mriezka" role="group" aria-label="${k === 'ruky' ? 'Ruky' : 'Paličky'}">${o.map(([v, t]) => b('volba', t, '', `data-k="${k}" data-v="${v}" aria-pressed="${N[k] === v}"`)).join('')}</div>`;
  const skore = c => c === cc.length ? st.cela : st.casti[c];
  kresli(`${hlava(p.nazov, urovne(p, N.uroven))}<main><div class="plocha telo">${p.odhad ? '<p class="pozn">Odhad z nahrávky. Niektoré tóny môžu byť zle.</p>' : ''}
  <div class="stlpec" style="gap:6px"><h2 style="font-size:18px">Časť po 4 taktoch</h2><div class="casti">${[...cc.keys(), cc.length].map(c => { const od = P.odomknuta(S, p.id, N.uroven, c), t = c === cc.length ? 'Celá' : c + 1; return b('cast', t + (!od ? I.zamok : skore(c) >= P.PRAH ? I.ok : ''), od ? '' : 'zamok', `data-c="${c}" aria-pressed="${N.cast === c}" ${od ? '' : `aria-label="${c === cc.length ? 'Celá pesnička' : 'Časť ' + (c + 1)}, zamknutá"`}`); }).join('')}</div></div>
  <div class="stlpec" style="gap:6px"><h2 style="font-size:18px">Ruky</h2>${seg('ruky', Object.entries(RUKY))}</div><div class="stlpec" style="gap:6px"><h2 style="font-size:18px">Paličky</h2>${seg('palicky', [['vsetky', 'Všetky'], ['menej', 'Menej'], ['ziadne', 'Žiadne']])}</div>
  <div class="spolu medzi"><h2 style="font-size:18px">Rýchlosť</h2>${rychl()}</div><div>${pr('cakat', 'Čakať na správny tón')}${pr('slucka', 'Slučka', 'Po čistom zahraní o 10 % rýchlejšie')}${pr('metronom', 'Metronóm', S.miesto === 'klavir' ? 'Pri mikrofóne iba obrazom' : '')}</div></div>
  <div class="plocha spodok"><div class="spolu">${b('ukazka', I.hraj + 'Ukážka', 'ln', 'style="min-height:58px"')}${b('hrat', 'Hrať', 'pri ras')}</div></div></main>`);
}
const rychl = () => `<div class="spolu">${b('rychlost', '−', 'ik', 'data-d="-10" aria-label="Pomalšie" style="font-size:28px"')}<b id="ry" style="font-size:26px;min-width:84px;text-align:center" aria-live="polite">${N.rychlost}\u00a0%</b>${b('rychlost', '+', 'ik', 'data-d="10" aria-label="Rýchlejšie" style="font-size:28px"')}</div>`;

function skuskaObr() {
  const T = [60, 64, 67]; let i = 0, konci = false, raf;
  kresli(`${hlava('Skúška mikrofónu', '<p>Polož zariadenie ku klavíru a zahraj tri tóny od stredného C. Hra overí, či ich počuje.</p>', 'priprava2')}<main><div class="plocha telo"><div class="mriezka" id="tri"></div><div class="stred"><p id="sk" style="font-size:22px" role="status">Povoľ mikrofón</p><div class="velky" id="vt">C</div><div class="vlna" aria-hidden="true">${'<i></i>'.repeat(10)}</div></div></div><div class="plocha spodok"><p class="male">Ukážku si púšťaj cez slúchadlá, inak ju mikrofón započíta ako tvoje hranie.</p>${b('preskoc', I.displej + 'Preskočiť, hrať na displeji')}</div></main>`);
  const tri = () => { $('#tri').innerHTML = T.map((m, j) => `<div class="b ${j < i ? 'so' : j === i ? 'tm' : 'ln'}" style="font-size:28px;cursor:default">${nazov(m)}${j < i ? I.ok : ''}</div>`).join(''); $('#vt').textContent = nazov(T[Math.min(i, 2)]); }; tri();
  upratat = () => { konci = true; cancelAnimationFrame(raf); };
  mik.zapni().then(ok => {
    if (konci) return; if (!ok) { $('#sk').textContent = `Mikrofón nejde. ${mik.dovod()}`; $('.spodok').insertAdjacentHTML('afterbegin', b('skuska', 'Skúsiť znova', 'pri')); return; }
    const p = new Pocuvac(ctx.sampleRate), vl = [...document.querySelectorAll('.vlna i')]; p.ciel([T[0]]); $('#sk').textContent = 'Teraz zahraj'; let posl = 0, volno = 0;
    const f = t => { if (konci) return; raf = requestAnimationFrame(f); if (t - posl < 33) return; posl = t; if (!mik.ide) return; const w = mik.okno(), h = Math.sqrt(hlasitost(w)); vl.forEach((x, j) => x.style.height = 8 + Math.min(36, h * 90 * (.5 + .5 * Math.abs(Math.sin(t / 130 + j * 1.7)))) + 'px'); if (t < volno || i > 2) return;
      const v = p.okno(w, t); if (!v.stav) return;
      if (v.stav === 'ok') { i++; tri(); volno = t + 500; if (i > 2) { S.mikOk = true; uloz(); $('#sk').textContent = 'Počujem ťa dobre'; setTimeout(() => { if (!konci) hraObr(); }, 900); return; } $('#sk').textContent = 'Teraz zahraj'; }
      else $('#sk').textContent = v.pocul != null ? `Znelo ${nazov(v.pocul)}, zahraj ${nazov(T[i])}` : 'Nepočul som to jasne, skús ešte raz'; p.ciel([T[i]]); };
    raf = requestAnimationFrame(f);
  });
}

// ---------- hranie ----------
const BIELE = [0, 2, 4, 5, 7, 9, 11], jeBiely = m => BIELE.includes(m % 12);
function rozsah(noty, sirka) {
  let lo = Math.min(...noty.map(n => n.m)), hi = Math.max(...noty.map(n => n.m)); if (!jeBiely(lo)) lo--; if (!jeBiely(hi)) hi++;
  const bi = [], cil = sirka >= 1000 ? 22 : sirka >= 640 ? 15 : 8; const napln = () => { bi.length = 0; for (let m = lo; m <= hi; m++) if (jeBiely(m)) bi.push(m); }; napln();
  for (let k = 0; bi.length < cil; k++) { if (k % 2 && lo > 21) { lo--; if (!jeBiely(lo)) lo--; } else { hi++; if (!jeBiely(hi)) hi++; } napln(); }
  return bi;
}
function hraObr(ukazka = false, naspat = null) {
  const p = naspat?.p || piesen(N.id), cc = casti(p), cela = N.cast >= cc.length, [t0, t1] = cela ? [0, p.taktov] : cc[N.cast], od = t0 * p.takt, po = t1 * p.takt;
  let noty = vyber(p, N.uroven, N.ruky, t0, t1);
  if (!noty.length) { toast('V tejto časti nemá zvolená ruka žiadne tóny. Skús obe ruky.'); return pripravaObr(); }
  const poh = matchMedia('(prefers-reduced-motion: reduce)'), easy = N.uroven === 'easy', hard = N.uroven === 'hard', spam = !ukazka && N.palicky === 'ziadne', prve = new Set();
  for (const n of noty) { const t = Math.floor(n.b / p.takt + 1e-6); if (![...prve].some(x => Math.floor(x.b / p.takt + 1e-6) === t && x.b < n.b - .04)) prve.add(n); }
  const klavir = () => !ukazka && S.miesto === 'klavir';
  const nova = () => new Partia({ noty, cakat: ukazka ? false : N.cakat, bpm: p.bpm, rychlost: N.rychlost, od: od - 3, po, takt: p.takt });
  let par = nova(), faza = 'hra', raf, minuly = 0, odp = 0, poc = null, pocI = null, poslDoba = null, pomoc = false, stojiOd = 0, stavT = '', stavDo = 0, znelo = 0, K = 1, bi = [], posl = null, sirka = 0;
  kresli(`<div id="hra"><div id="titul"><h1>${e(p.nazov)}</h1><p>${ukazka ? 'Ukážka, ' : ''}${cela ? 'celá' : `časť ${N.cast + 1} z ${cc.length}`}, ${RUKYT[N.ruky]}</p><div class="pok" role="img" aria-label="Priebeh">${(cela ? [0] : cc).map(() => '<i></i>').join('')}</div><div id="met" aria-hidden="true" hidden>${'<i></i>'.repeat(p.takt | 0)}</div></div>
  <div id="ton" ${easy || spam ? '' : 'hidden'} aria-hidden="true"></div><div id="pole"><canvas></canvas><div id="spam" hidden><h2>Hráš spamäti</h2><p>Paličky sa ukážu, keď sa zasekneš.</p></div><div id="cislo" aria-hidden="true"></div></div><div id="klav" role="group" aria-label="Klaviatúra"></div><div id="stav" role="status"></div><div id="ovl"></div><div id="pauza" hidden role="dialog" aria-label="Pauza"></div></div>`);
  const cv = $('#pole canvas'), g = cv.getContext('2d'), kl = $('#klav'), kla = new Map(), stred = new Map(), casy = new Map();
  const stav = (a, c = '', trva = 0) => { const t = `<b>${a}</b>${c ? `<span>${c}</span>` : ''}`; stavDo = trva ? performance.now() + trva : 0; if (t !== stavT) { stavT = t; $('#stav').innerHTML = t; } };
  let ovlT = ''; const ovl = t => { if (t !== ovlT) { ovlT = t; $('#ovl').innerHTML = t; } };
  const ovlHra = () => ovl(ukazka ? b('ukazkaStop', 'Skončiť ukážku', 'bi ras') : (S.miesto === 'klavir' ? b('mikVyp', I.mik + '<span class="skry">Počúvam</span>', 'bi ras', 'aria-label="Mikrofón počúva, vypnúť"') : b('mikZap', I.mikx + '<span class="skry">Mikrofón vypnutý</span>', 'ob ras', 'aria-label="Mikrofón je vypnutý, zapnúť"')) + (spam && !pomoc ? b('pomoc', 'Ukázať paličky', 'ob') : b('pauza', `${N.rychlost}\u00a0%`, 'ob', `aria-label="Rýchlosť ${N.rychlost} percent, zmeniť"`)) + b('pauza', I.pauza, 'ob ik', 'aria-label="Pauza"'));

  function postavKlavir() {
    sirka = kl.clientWidth; bi = rozsah(noty, sirka); K = sirka / bi.length; kla.clear(); stred.clear(); let h = '';
    bi.forEach((m, i) => { stred.set(m, (i + .5) * K); h += `<button type="button" class="w" data-m="${m}" aria-label="Kláves ${nazov(m)}" style="left:${i * K}px;width:${K}px;padding-inline:0">${sv('<path d="M4 12.5l5.5 5.5L20 6.5"/>', 26, 3.6, 'fa')}${sv('<path d="M5 5l14 14M19 5L5 19"/>', 20, 4, 'kr')}<span>${easy ? nazov(m) : ''}</span></button>`; });
    const cs = Math.min(30, K * .62); bi.forEach((m, i) => { if (i < bi.length - 1 && !jeBiely(m + 1)) { stred.set(m + 1, (i + 1) * K); h += `<button type="button" class="c" data-m="${m + 1}" aria-label="Kláves ${nazov(m + 1)}" style="left:${(i + 1) * K - cs / 2}px;width:${cs}px">${sv('<path d="M4 12.5l5.5 5.5L20 6.5"/>', 16, 4, 'fa')}${sv('<path d="M5 5l14 14M19 5L5 19"/>', 16, 4, 'kr')}</button>`; } });
    kl.style.setProperty('--f', Math.min(24, K * .5) + 'px'); kl.innerHTML = h; for (const x of kl.children) kla.set(+x.dataset.m, x); posl = null;
    const r = devicePixelRatio || 1; cv.width = Math.round(cv.clientWidth * r); cv.height = Math.round(cv.clientHeight * r);
  }
  function znac(m, tr, ms) { const x = kla.get(m); if (!x) return; const k = tr + m; clearTimeout(casy.get(k)); x.classList.add(tr); if (tr === 'zly' && !x.querySelector('span')?.textContent && jeBiely(m)) { x.querySelector('span').textContent = nazov(m); } casy.set(k, setTimeout(() => { x.classList.remove(tr); if (tr === 'zly' && !easy && jeBiely(m)) x.querySelector('span').textContent = ''; }, ms)); }
  const dlzka = m => { const n = noty.find(x => x.m === m && Math.abs(x.b - par.teraz) < .6); return Math.min(1500, Math.max(280, (n?.d || .5) * 60000 / (p.bpm * par.rychlost / 100) * .85)); };
  function spracuj(m, zMik) {
    if (faza !== 'hra' || ukazka) return; const cakam = par.udalost && par.zostava(), v = par.uder(m);
    if (v.typ === 'ok') { znac(m, 'dobre', dlzka(m)); stav(v.hotovo ? 'Správne' : `Ešte ${easy ? cakam.filter(x => x !== m).map(nazov).join(' a ') : 'ďalší tón'}`, '', 900); if (v.hotovo) pomoc = false; }
    else if (v.typ === 'zle') { znac(m, 'zly', 900); const c = v.cakam.reduce((a, x) => Math.abs(x - m) < Math.abs(a - m) ? x : a), d = Math.abs(bi.indexOf(c) - bi.indexOf(m)); stav(easy ? `Znelo ${nazov(m)}, hraj ${v.cakam.map(nazov).join(' a ')}` : `Znelo ${nazov(m)}`, jeBiely(c) && jeBiely(m) && d === 1 && easy ? `${nazov(c)} je hneď ${c < m ? 'vľavo' : 'vpravo'} od ${nazov(m)}.` : hard ? '' : c < m ? 'Skús nižší tón, viac vľavo.' : 'Skús vyšší tón, viac vpravo.', 1800); }
  }
  // Čierne klávesy majú dotykovú plochu širokú aspoň 44 px, kým je pod nimi miesto.
  function klaves(ev) { const r = kl.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, i = Math.max(0, Math.min(bi.length - 1, Math.floor(x / K))); if (y < r.height * .57) { const pol = Math.min(22, K * .42); for (const j of [i - 1, i]) if (bi[j] !== undefined && j < bi.length - 1 && !jeBiely(bi[j] + 1) && Math.abs(x - (j + 1) * K) <= pol) return bi[j] + 1; } return bi[i]; }
  const dotyk = m => { if (faza !== 'hra' || ukazka) return; if (!klavir()) zahraj(m); spracuj(m); };
  kl.addEventListener('pointerdown', ev => { ev.preventDefault(); dotyk(klaves(ev)); }); kl.addEventListener('click', ev => { if (ev.detail === 0 && ev.target.closest('[data-m]')) dotyk(+ev.target.closest('[data-m]').dataset.m); });

  function mikrofon(t) {
    if (!klavir()) return; if (!mik.ide) { if (faza === 'hra') bezMik(); return; }
    if (!poc) { poc = new Pocuvac(ctx.sampleRate); pocI = null; } if (pocI !== par.i) { pocI = par.i; poc.ciel(par.zostava()); }
    const w = mik.okno(); znelo = hlasitost(w); if (!par.udalost) return; const v = poc.okno(w, t); if (!v.stav) return;
    const u = par.udalost, blizko = u.b - par.teraz <= SKORO; if (blizko) { if (v.stav === 'ok') for (const m of par.zostava()) spracuj(m, 1); else if (v.stav === 'zle') spracuj(v.pocul, 1); else if (par.cakat) { faza = 'neiste'; return neiste(); } else { u.vynechat = true; stav('Nepočul som to jasne', 'Neráta sa to ako chyba.', 1200); } }
    pocI = null;
  }
  function neiste() { const z = par.zostava().map(nazov).join(' '); stav('Nepočul som to jasne', 'Neráta sa to ako chyba. Potvrď tón alebo ho zahraj znova.'); ovl(b('potvrd', I.ok + (easy ? `Zahral som ${z}` : 'Zahral som správne'), 'bi ras') + b('pauza', I.pauza, 'ob ik', 'aria-label="Pauza"')); pocI = null; }
  function bezMik() { faza = 'bezmik'; stav(`<span class="spolu" style="justify-content:center;font:inherit">${I.mikx}Mikrofón nejde</span>`, mik.dovod()); ovl(b('mikVyp', 'Hrať na displeji', 'bi ras') + b('mikZap', 'Skúsiť znova', 'ob ras')); }
  function pauza(auto) { if (faza === 'pauza' || ukazka) return; faza = 'pauza'; const v = par.vysledok(), n = par.udalosti.slice(0, par.i), z = n.length ? Math.round(100 * n.filter(x => !x.chyba && !x.minute).length / n.length) : null, d = $('#pauza');
    d.innerHTML = `<div class="stlpec" style="gap:10px"><h2>Pauza</h2><p>${cela ? 'Celá pesnička' : `Časť ${N.cast + 1}`}${z === null ? '' : `, zatiaľ ${z}\u00a0%`}. Po návrate ťa hra odpočíta 3, 2, 1.</p></div><div class="stlpec tmave" style="gap:10px">${b('pokracuj', I.hraj + 'Pokračovať', 'pri')}<div class="spolu medzi" style="min-height:60px"><span>Rýchlosť</span>${rychl()}</div>${b('znova', 'Od začiatku', 'ob')}${b('priprava2', 'Zmeniť ruky a paličky', 'ob')}${S.miesto === 'klavir' ? b('mikVyp', I.mikx + 'Vypnúť mikrofón', 'ob') : b('mikZap', I.mik + 'Zapnúť mikrofón', 'ob')}${b('domov', 'Skončiť', '', 'style="background:transparent;color:#fff"')}</div>`; d.hidden = false; if (!auto) d.querySelector('button').focus(); }

  function karta() { const t = $('#ton'); if (t.hidden) return; let k; if (spam && !pomoc) k = `<span><strong style="font-size:48px">${Math.min(par.i, par.udalosti.length)}</strong>z ${par.udalosti.length}</span>`; else if (!easy) k = ''; else { const pr = u => { if (!u) return '–'; const m = [...u.m].filter(x => !u.hotove.has(x)), r = noty.filter(n => Math.abs(n.b - u.b) < .04 && m.includes(n.m)), q = r.filter(n => n.r === 'P'); return (q.length ? q : r).map(n => nazov(n.m)).join(' ') || '–'; }, a = pr(par.udalost); k = `<b class="${a.length > 1 ? 'dlhy' : ''}">${a}</b><span>potom<strong>${pr(par.udalosti[par.i + 1])}</strong></span>`; } if (k !== posl) { posl = k; t.innerHTML = k; } }
  function kresliPole() {
    const r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, U = Math.max(46, Math.min(84, H / 6.4)); if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r) || kl.clientWidth !== sirka) postavKlavir();
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#4A1427'; for (let i = 1; i < bi.length; i++) g.fillRect(i * K - 1, 0, 2, H);
    for (let t = t0; t <= t1; t++) { const y = H - (t * p.takt - par.teraz) * U; if (y > 0 && y < H) g.fillRect(0, y - 1.5, W, 3); }
    if (spam && !pomoc) return; g.textAlign = 'center'; const sp = Math.min(40, K * .84);
    for (const n of noty) {
      const y1 = Math.min(H, H - (n.b - par.teraz) * U - 3), y0 = H - (n.b + n.d - par.teraz) * U + 3; if (y0 >= H || y1 <= 0) continue; if (!ukazka && N.palicky === 'menej' && !prve.has(n)) continue;
      const h = Math.max(4, y1 - y0), c = !jeBiely(n.m), w = (n.r === 'P' ? sp : sp * .9) * (c ? .76 : 1), x = stred.get(n.m) - w / 2; g.beginPath(); g.roundRect(x, y0, w, h, Math.min(9, h / 2, w / 2));
      if (n.r === 'P' && !n.neisty) { g.fillStyle = '#FFB49C'; g.fill(); } else { g.fillStyle = '#3A0A1B'; g.fill(); g.save(); g.clip(); g.lineWidth = w > 24 ? 8 : 5; g.strokeStyle = n.r === 'P' ? '#FFB49C' : '#FFF7F0'; if (n.neisty) g.setLineDash([6, 5]); g.stroke(); g.restore(); }
      if (easy && h >= 18 && w >= 14) { const f = Math.min(h < 26 ? 17 : h < 34 ? 21 : 25, w * (c ? .5 : .68)); g.font = `800 ${f}px Gabarito, system-ui, sans-serif`; g.fillStyle = n.r === 'P' && !n.neisty ? '#3A0A1B' : '#FFF7F0'; g.fillText(nazov(n.m), x + w / 2, y1 - (h < 26 ? 4 : 8)); }
    }
  }
  function slucka(t) {
    raf = requestAnimationFrame(slucka); const dt = Math.min(.1, (t - (minuly || t)) / 1000); minuly = t;
    if (faza === 'navrat') { odp -= dt; if (odp <= 0) { faza = 'hra'; pocI = null; poslDoba = Math.floor(par.teraz + 1e-6); } }
    if (faza === 'hra') {
      const pred = par.teraz; par.tik(dt); const doba = Math.floor(par.teraz + 1e-6);
      if (doba !== poslDoba) { poslDoba = doba; if ((S.metronom || par.teraz < od) && !klavir()) klik(((doba - od) % p.takt + p.takt) % p.takt === 0); }
      if (ukazka) for (const n of noty) if (n.b >= pred && n.b < par.teraz || n.b === od && pred < od && par.teraz >= od && n.b < par.teraz) { const ms = n.d * 60000 / (p.bpm * par.rychlost / 100); zahraj(n.m, ms / 1000 * .9, .16); znac(n.m, 'dobre', ms * .85); }
      if (par.koniec) return koniec();
      if (par.stoji) { stojiOd ||= t; if (spam && !pomoc && t - stojiOd > 5000) { pomoc = true; posl = null; } } else stojiOd = 0;
    }
    if ((faza === 'hra' || faza === 'neiste') && !ukazka) { if (faza === 'neiste') { faza = 'hra'; mikrofon(t); if (faza === 'hra' && stavT.includes('Nepočul')) faza = 'neiste'; } else mikrofon(t); }
    const blizko = par.udalost && par.udalost.b - par.teraz <= SKORO && !hard && !ukazka && (!spam || pomoc) && faza !== 'pauza' ? par.zostava() : [];
    for (const [m, x] of kla) { x.classList.toggle('cakaj', blizko.includes(m)); x.classList.toggle('meno', easy); }
    const c = faza === 'navrat' ? Math.ceil(odp) : par.teraz < od ? Math.ceil(od - par.teraz) : ''; if ($('#cislo').textContent !== String(c)) $('#cislo').textContent = c;
    $('#spam').hidden = !(spam && !pomoc && c === '');
    if (faza === 'hra' || faza === 'navrat') { ovlHra(); if (performance.now() > stavDo) { if (c !== '') stav(ukazka ? 'Počúvaj a pozeraj' : hlaska || 'Priprav si ruky', ukazka || !easy ? '' : `Začínaš: ${par.zostava().map(nazov).join(' a ')}`); else if (ukazka) stav('Ukážka'); else if (par.stoji && t - stojiOd > 700) stav(easy && !(spam && !pomoc) ? `Čakám na ${par.zostava().map(nazov).join(' a ')}` : 'Čakám na tón', 'Hra stojí, nič ti neujde.'); else if (!stavT.includes('Správne')) stav('Hraj'); } }
    if (c !== '' && par.udalost) $('#cislo').style.left = stred.get([...par.udalost.m].at(-1)) > sirka / 2 ? '-25%' : '25%';
    const pp = Math.max(0, Math.min(1, (par.teraz - od) / (po - od))); document.querySelectorAll('.pok i').forEach((x, i) => x.style.setProperty('--w', (cela ? pp : i < N.cast ? 1 : i === N.cast ? pp : 0) * 100 + '%'));
    $('#met').hidden = !S.metronom; if (S.metronom) { const q = ((Math.floor(par.teraz + 1e-6) - od) % p.takt + p.takt) % p.takt; [...$('#met').children].forEach((x, i) => x.classList.toggle('on', i === q)); }
    karta(); kresliPole();
  }
  let hlaska = '';
  function znova() { par = nova(); faza = 'hra'; poslDoba = null; stojiOd = 0; pomoc = false; pocI = null; posl = null; stavT = ''; stavDo = 0; $('#pauza').hidden = true; }
  function koniec() {
    if (ukazka) return naspat ? naspat.f() : pripravaObr();
    const v = par.vysledok(), z = P.zapis(S, { id: p.id, uroven: N.uroven, cast: N.cast, pocet: cc.length, ruky: N.ruky, rychlost: N.rychlost, v }); uloz();
    if (N.slucka) { if (v.pct === 100) { const r = Math.min(100, N.rychlost + 10); hlaska = r > N.rychlost ? `Čisto! Teraz ${r}\u00a0%` : 'Čisto! Ešte raz'; N.rychlost = r; } else hlaska = v.pct === null ? 'Ešte raz' : `${v.pct}\u00a0%, ešte raz`; return znova(); }
    vysledokObr(p, v, z);
  }
  hra = {
    pauza, znova() { hlaska = ''; znova(); }, pomoc() { pomoc = true; posl = null; }, pokracuj() { $('#pauza').hidden = true; if (klavir() && !mik.ide) return bezMik(); par.rychlost = N.rychlost; stavT = ''; stavDo = 0; if (par.teraz < od) { par.teraz = od - 3; faza = 'hra'; poslDoba = null; } else { faza = 'navrat'; odp = 3; } },
    potvrd() { par.potvrd(); faza = 'hra'; pocI = null; stav('Ideme ďalej', '', 700); }, async mikZap() { S.miesto = 'klavir'; uloz(); const ok = await mik.zapni(); if (!$('#hra')) return; if (!ok) { $('#pauza').hidden = true; bezMik(); } else hra?.pokracuj(); }, mikVyp() { S.miesto = 'displej'; uloz(); mik.vypni(); poc = null; hra.pokracuj(); }, koniecUkazky: koniec,
    rychlost() { par.rychlost = N.rychlost; }, get stav() { return { faza, teraz: par.teraz, cakam: par.zostava(), i: par.i, stoji: par.stoji }; },
  };
  const skryte = () => { if (document.hidden) { if (ukazka) koniec(); else if (faza !== 'bezmik') pauza(true); } }; document.addEventListener('visibilitychange', skryte);
  upratat = () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', skryte); for (const c of casy.values()) clearTimeout(c); };
  zvuk(); postavKlavir(); document.fonts?.ready.then(() => { posl = null; }); raf = requestAnimationFrame(slucka);
}
async function start() { if (S.miesto === 'klavir') { if (!S.mikOk) return skuskaObr(); await mik.zapni(); } hraObr(); }

// ---------- výsledok ----------
function vysledokObr(p, v, z) {
  const cc = casti(p), n = cc.length, cela = N.cast >= n, st = P.stav(S, p.id, N.uroven), ok = v.pct !== null && v.pct >= P.PRAH, rek = cela ? st.cela : st.casti[N.cast], meno = c => c >= n ? 'celá' : `časť ${c + 1}`, dalsia = N.cast + 1;
  const sk = Object.entries(st.casti).map(([c, x]) => [+c, x]), slaba = sk.length ? sk.reduce((a, x) => x[1] < a[1] ? x : a) : null, vie = sk.find(([, x]) => x >= 90), ta = v.takty && (v.takty[0] === v.takty[1] ? `V takte ${v.takty[0] + 1}` : `V taktoch ${v.takty[0] + 1} až ${v.takty[1] + 1}`);
  const veta = v.pct === null ? 'Mikrofón nezachytil žiadny tón isto, preto výsledok neukazujem.' : cela ? (z.rekord ? (z.predtym === null ? 'Prvý výsledok celej pesničky.' : `Nový rekord, predtým ${z.predtym}\u00a0%.`) : `Rekord ${rek}\u00a0%.`) : (z.odomkol ? (dalsia >= n ? 'Odomkla sa celá pesnička. ' : `Odomkla sa časť ${dalsia + 1}. `) : !ok && !P.odomknuta(S, p.id, N.uroven, dalsia) ? `Ešte ${P.PRAH - v.pct}\u00a0% a odomkneš ${dalsia >= n ? 'celú pesničku' : `časť ${dalsia + 1}`}. ` : '') + (z.rekord && z.predtym !== null ? `Nový rekord, predtým ${z.predtym}\u00a0%.` : `Rekord ${rek}\u00a0%.`);
  const slabaC = cela && slaba && slaba[1] < 95 ? slaba[0] : N.cast, pomalsie = b('pomalsie', cela && slabaC !== N.cast ? `Precvičiť časť ${slabaC + 1} pomalšie` : `Precvičiť ${cela ? 'pomalšie' : `časť ${N.cast + 1} pomalšie`}`, ok ? 'so ras' : 'pri', `data-c="${slabaC}"`), dalej = cela ? b('domov', 'Iná pesnička', ok ? 'pri' : 'so ras') : b('dalej', ok ? (dalsia >= n ? 'Hrať celú pesničku' : `Hrať časť ${dalsia + 1}`) : 'Ísť ďalej aj tak', ok ? 'pri' : 'so ras'), znova = b('hrat', 'Hrať znova', 'so ras');
  kresli(`<header class="tmave plocha" style="gap:6px"><p style="font-weight:700">${e(p.nazov)}, ${meno(N.cast)}, ${UROVNE[N.uroven].n}</p><h1 class="pct">${v.pct === null ? '–' : v.pct + '\u00a0%'}</h1><p>${veta}</p></header>
  <main><div class="plocha telo"><h2>${slaba && slaba[1] < P.PRAH ? `Najťažšia je časť ${slaba[0] + 1}` : 'Tvoje rekordy v častiach'}</h2><div class="graf">${cc.map((_, c) => { const x = st.casti[c], od = P.odomknuta(S, p.id, N.uroven, c); return `<span>Časť ${c + 1}</span><div>${x === undefined ? '' : `<i class="${x < P.PRAH ? 'zle' : ''}" style="width:${x}%"></i>`}</div><span>${x !== undefined ? x + '\u00a0%' : od ? '–' : I.zamok}</span>`; }).join('')}</div>
  <div>${v.zamena ? `<p>${ta || 'Najčastejšie'} znelo namiesto ${nazov(v.zamena.cakal)} často ${nazov(v.zamena.znelo)}.</p>` : ta ? `<p>${ta} niečo nesedelo.</p>` : v.pct === 100 ? '<p>Zahrané bez jedinej chyby.</p>' : ''}${v.nezachytene ? `<p class="male">Tóny, ktoré mikrofón nezachytil: ${v.nezachytene}. Do výsledku sa nerátajú.</p>` : ''}${p.odhad ? '<p class="male">Pesnička je odhad z nahrávky, chyba môže byť aj v nej.</p>' : ''}</div>
  ${vie ? `<div class="vyzva" style="margin-top:auto"><span>Časť ${vie[0] + 1} už vieš. Skús ju bez paličiek.</span>${b('bezPal', 'Skúsiť', 'tm', `data-c="${vie[0]}"`)}</div>` : ''}</div><div class="plocha spodok">${ok ? dalej : pomalsie}<div class="spolu">${znova}${ok ? pomalsie : dalej}</div>${b('domov', 'Výber pesničky', 'ln')}</div></main>`);
}

// ---------- súbory ----------
const vstup = document.getElementById('subor');
vstup.addEventListener('change', async () => {
  const f = vstup.files[0]; vstup.value = ''; if (!f) return; const nazovS = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 80) || 'Bez názvu', id = 'v' + Date.now();
  try {
    if (f.size > 40e6) throw new Error('Súbor je väčší ako 40 MB.'); const buf = await f.arrayBuffer(), hl = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (/\.midi?$/i.test(f.name) || String.fromCharCode(...hl) === 'MThd') { const p = { id, nazov: nazovS, autor: 'Nahraté MIDI', ...citajMidi(buf) }; pridaj(p); return; }
    kresli(`${hlava(nazovS)}<main><div class="stred plocha"><h2>Hľadám melódiu</h2><p id="po" role="status">0 %</p><p class="male">Zvuk ostáva v tomto zariadení.</p></div></main>`); const moja = $('#po');
    let z; try { z = await zvuk().decodeAudioData(buf); } catch { throw new Error('Tento zvukový súbor sa nedá prečítať. Skús MP3 alebo MIDI.'); }
    const x = new Float32Array(Math.min(z.length, z.sampleRate * 180)); for (let c = 0; c < z.numberOfChannels; c++) { const k = z.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += k[i] / z.numberOfChannels; }
    const o = await odhadni(x, z.sampleRate, q => { if (moja.isConnected) moja.textContent = Math.round(q * 100) + ' %'; }); if (!moja.isConnected) return;
    odhad = { id, nazov: nazovS, autor: 'Odhad z nahrávky', ...o }; nahratieObr(); if (z.duration > 180) toast('Použili sa prvé 3 minúty nahrávky.');
  } catch (x) { vyberObr(); toast(x.message || 'Súbor sa nepodarilo prečítať.'); }
});
function pridaj(p) { S.vlastne.push(p); const ok = uloz(); nastav(p.id, S.uroven, 0); pripravaObr(); if (!ok) toast('V zariadení nie je miesto. Pesnička ostane len do zatvorenia.'); }

// ---------- ovládanie ----------
const A = {
  domov() { mik.vypni(); vyberObr(); }, miesto(d) { S.miesto = d.m; if (d.m === 'displej') mik.vypni(); uloz(); vyberObr(); if (d.m === 'displej') toast('Na displeji sa naučíš melódiu. Prstom pomôže až skutočný klavír.'); },
  uroven(d) { if ($('.prep')) { nastav(N.id, d.u, 0, { cast: Math.min(P.stav(S, N.id, d.u).odomk - 1, casti(piesen(N.id)).length) }); pripravaObr(); } else { S.uroven = d.u; uloz(); vyberObr(); } },
  pesnicka(d) { nastav(d.id, S.uroven, Math.min(P.stav(S, d.id, S.uroven).odomk - 1, casti(piesen(d.id)).length)); pripravaObr(); }, priprava(d) { nastav(d.id, S.uroven, +d.c); pripravaObr(); }, priprava2() { mik.vypni(); pripravaObr(); },
  tazke() { const t = P.najtazsie(S); nastav(t.id, t.uroven, t.cast, { ruky: t.ruky, rychlost: Math.max(30, t.rychlost - 20), cakat: true }); start(); },
  cast(d) { const c = +d.c; if (!P.odomknuta(S, N.id, N.uroven, c)) return toast(`Odomkne sa, keď predošlú časť zahráš aspoň na ${P.PRAH} %.`); N.cast = c; pripravaObr(); }, volba(d) { N[d.k] = d.v; obnov(d); }, prepni(d) { if (d.k === 'metronom') { S.metronom = !S.metronom; uloz(); } else N[d.k] = !N[d.k]; obnov(d); },
  rychlost(d) { N.rychlost = Math.max(20, Math.min(150, N.rychlost + +d.d)); $('#ry').textContent = N.rychlost + '\u00a0%'; hra?.rychlost(); },
  hrat: start, ukazka() { mik.vypni(); hraObr(true); }, ukazkaStop() { hra.koniecUkazky(); }, nahrat() { vstup.click(); }, skuska: skuskaObr, preskoc() { S.miesto = 'displej'; uloz(); mik.vypni(); hraObr(); },
  odhadPocuj() { const z = N; N = { id: '', uroven: 'medium', cast: casti(odhad).length, ruky: 'P', rychlost: 100, cakat: false, palicky: 'vsetky' }; hraObr(true, { p: odhad, f() { N = z; nahratieObr(); } }); }, odhadUloz() { pridaj(odhad); },
  pauza() { hra.pauza(); }, pokracuj() { hra.pokracuj(); }, znova() { hra.znova(); }, pomoc() { hra.pomoc(); }, potvrd() { hra.potvrd(); }, mikZap() { hra.mikZap(); }, mikVyp() { hra.mikVyp(); },
  dalej() { const c = N.cast + 1; P.odomkni(S, N.id, N.uroven, c); uloz(); N.cast = c; N.palicky = 'vsetky'; start(); }, pomalsie(d) { N.cast = +d.c; N.rychlost = Math.max(30, N.rychlost - 20); N.cakat = true; N.palicky = 'vsetky'; start(); }, bezPal(d) { N.cast = +d.c; N.palicky = 'ziadne'; N.cakat = true; start(); },
};
function obnov(d) { const y = scrollY; pripravaObr(); scrollTo(0, y); app.querySelector(`[data-k="${d.k}"]${d.v ? `[data-v="${d.v}"]` : ''}`)?.focus({ preventScroll: true }); }
document.addEventListener('click', ev => { const x = ev.target.closest('[data-a]'); if (x) A[x.dataset.a](x.dataset); });
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'q' && ev.target.value.trim()) hladanieObr(ev.target.value.trim()); if (ev.key === 'Escape' && hra) { if ($('#pauza')?.hidden === false) hra.pokracuj(); else hra.pauza(); } });
document.addEventListener('search', ev => { if (ev.target.id === 'q' && ev.target.value.trim() && !$('.riadky a')) hladanieObr(ev.target.value.trim()); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
vyberObr();
