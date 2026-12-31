// La vita in più, dalla parte dell'operaio: operaio.js la chiama per ogni tessera, subito dopo vie().
// Aggiunge a «vie»:
//   corse     altra gente che cammina (di più lungo le vie principali, scelte dal nome)
//   gente     altra gente ferma: gruppi nei campi, chi guarda l'acqua dalle rive, chi aspetta il battello, chi sta ai banchi
//   piccioni  altri stormi nei campi
//   approdi   dove fermano i battelli: (x, z del punto d'accosto, direzione x e z del pontone, x e z del centro del pontone)
//   posatoi   dove si posano i gabbiani (x, y, z, giro);   voli: dove girano in tondo (x, z, raggio, altezza, quanti)
//   cose*     panni stesi, banchi, pensiline e pontoni, lanterne e lampioni: una maglia sola per tessera, già in triangoli
//   aloni*    le pozze di luce sotto lanterne e lampioni, per la sera
//   conti     [quanta gente ferma resta di sera, quanti indici delle «cose» si vedono anche da lontano]
// Ha i suoi numeri a caso: quelli dell'operaio restano gli stessi, e ciò che c'era prima non cambia di posto.

import { liberoPerTuristi } from './turisti-liberi.js'; // dove ci si può fermare nelle piazze rifatte a mano
const TERRA = 1;
// i luoghi davanti ai quali ci si ferma a fotografare: x, z (da data/indice.json), da che distanza a che distanza, quante scenette circa
const LUOGHI_FOTO = [[108, -64, 30, 95, 14], [42, -4, 12, 70, 8], [136, -24, 40, 100, 8], [34, -82, 15, 55, 4], [184, -7, 25, 60, 5], // Basilica, campanile, Ducale, Orologio, Sospiri
  [-203, -450, 25, 110, 14], [-294, 382, 25, 80, 8], [-171, 355, 15, 60, 4], [377, 511, 30, 90, 4], [-945, -322, 30, 70, 4], [288, -587, 30, 75, 5], // Rialto, Salute, Dogana, San Giorgio, Frari, Zanipolo
  [-479, 1007, 25, 70, 3], [-747, 258, 25, 80, 6], [-1232, -795, 20, 70, 4], [-358, -767, 30, 90, 2], [-1447, -851, 25, 80, 4], [904, -94, 20, 70, 4], [-1034, -282, 15, 45, 3]]; // Redentore, Accademia, Scalzi, Ca' d'Oro, stazione, Arsenale, San Rocco
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const col = hex => { const n = parseInt(hex.slice(1), 16); return [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]; };
const tavola = lista => lista.map(col);
function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- i colori ----------
const CORDA = col('#cfcabb'), FERRO = col('#23262a'), GHISA = col('#2f3a34'), VETRO_LUME = col('#ffe2ae'), LEGNO = col('#8a6a48'), LEGNO_SCURO = col('#4f3b2a'), CASSA = col('#b99a68');
const LENZUOLA = tavola(['#f3f0e8', '#ece7da', '#f5f3ee', '#dfe9f0', '#f0e2d6', '#e9efe2', '#f4ecc8', '#e6d9e8']);
const MAGLIE = tavola(['#c8473c', '#3d6aa3', '#e2b23f', '#f1eee6', '#3f8a63', '#22262c', '#d9793a', '#8a5aa0', '#e58fa6', '#5aa7b8', '#9b2f3a', '#f1eee6']);
const BRAGHE = tavola(['#34507c', '#2a3140', '#5b6f8f', '#3d3a36', '#7c7466', '#9aa7b6']);
const TELI = [['#f1ead8', '#3d7a52'], ['#f1ead8', '#b4372f'], ['#efe6cf', '#efe6cf'], ['#f1ead8', '#2f5f8f'], ['#e7dcc0', '#c58a2e']].map(tavola);
const TELO_PESCE = tavola(['#a82e28', '#a82e28']), GHIACCIO = col('#dfeaf0'), ACCIAIO = col('#aab2b6');
const FRUTTA = tavola(['#d23a2e', '#e8892b', '#f0c93a', '#6ea33c', '#8a2f4f', '#e9dc8c', '#3f7d35', '#c9432f', '#f3a53c', '#a9c24a', '#6b3b7a', '#d9c7a0']);
const PESCI = tavola(['#b9c2c8', '#d8a79a', '#8f9aa3', '#e3b9ad', '#c9ced2', '#a34e44']);
const RICORDI = tavola(['#c8362e', '#2f6fb0', '#e8c23a', '#f3f0e6', '#2e8f5e', '#d9488a', '#111317', '#e58a2e', '#7a4fb0', '#3fb0b8']);
const SCAFO = col('#4d5c58'), PONTE_PONTONE = col('#8f8c82'), GIALLO = col('#e7b416'), TETTO_PENSILINA = col('#dfe2e0'), VETRO_SCURO = col('#51646c'), PALO_CHIARO = col('#d9d5c8');

// ---------- un mucchio di triangoli: posizione, normale, colore e «moto» (quanto si muove al vento, la fase, quanto fa luce) ----------
class Mucchio {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.moto = []; this.base = []; this.fini = []; this.n = 0; }
  // quattro punti in giro: la normale viene dal verso, così luce e facce vanno sempre d'accordo
  quad(a, b, c, d, colore, { fini = false, luce = 0, vento = null, fase = 0 } = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = this.n, P = [a, b, c, d];
    for (let q = 0; q < 4; q++) { this.pos.push(P[q][0], P[q][1], P[q][2]); this.nor.push(nx, ny, nz); this.col.push(colore[0], colore[1], colore[2]); this.moto.push(vento ? vento[q] : 0, fase, luce); }
    this.n += 4; (fini ? this.fini : this.base).push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, colore, { fini = false, luce = 0 } = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = this.n; for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(colore[0], colore[1], colore[2]); this.moto.push(0, 0, luce); }
    this.n += 3; (fini ? this.fini : this.base).push(k, k + 1, k + 2);
  }
  // una scatola girata attorno alla verticale: (ux, uz) è il suo lato lungo; hx, hy, hz le mezze misure; sotto: anche la faccia di sotto
  scatola(cx, cy, cz, ux, uz, hx, hy, hz, colore, opz = {}) {
    const p = (sx, sy, sz) => [cx + ux * hx * sx - uz * hz * sz, cy + hy * sy, cz + uz * hx * sx + ux * hz * sz];
    this.quad(p(-1, 1, -1), p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), opz.sopra ?? colore, opz);
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), colore, opz); this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), colore, opz);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), colore, opz); this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), colore, opz);
    if (opz.sotto) this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), colore, opz);
  }
  // un palo a più lati, col coperchio
  prisma(x, z, r0, r1, y0, y1, lati, colore, opz = {}) {
    for (let q = 0; q < lati; q++) { const a = q / lati * 6.2832, b = (q + 1) / lati * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad([x + cb * r0, y0, z + sb * r0], [x + ca * r0, y0, z + sa * r0], [x + ca * r1, y1, z + sa * r1], [x + cb * r1, y1, z + sb * r1], colore, opz);
      if (opz.cima !== false && r1 > 0.02) this.tri([x, y1, z], [x + cb * r1, y1, z + sb * r1], [x + ca * r1, y1, z + sa * r1], opz.sopra ?? colore, opz); }
  }
  get triangoli() { return (this.base.length + this.fini.length) / 3; }
}

// le pozze di luce: ventagli che sfumano nel nero (si sommano alla scena, solo di sera)
class Aloni {
  constructor() { this.pos = []; this.col = []; this.ind = []; this.n = 0; }
  // a terra: un disco col cuore più chiaro
  pozza(x, y, z, r, forza) { const k = this.n, L = 8, c = [forza, forza * 0.64, forza * 0.32]; this.pos.push(x, y, z); this.col.push(c[0], c[1], c[2]);
    for (let q = 0; q < L; q++) { const a = q / L * 6.2832, cs = Math.cos(a), sn = Math.sin(a), b = k + 1 + q * 2, d = k + 1 + (q + 1) % L * 2;
      this.pos.push(x + cs * r * 0.4, y, z + sn * r * 0.4, x + cs * r, y, z + sn * r); this.col.push(c[0] * 0.34, c[1] * 0.34, c[2] * 0.34, 0, 0, 0); this.ind.push(k, d, b, b, d, d + 1, b, d + 1, b + 1); }
    this.n += L * 2 + 1; }
  // sul muro dietro la lanterna: un disco in piedi (nx, nz: verso la via)
  muro(x, y, z, nx, nz, r, forza) { const k = this.n, L = 8, tx = -nz, tz = nx; this.pos.push(x, y, z); this.col.push(forza, forza * 0.64, forza * 0.32);
    for (let q = 0; q < L; q++) { const a = q / L * 6.2832; this.pos.push(x + tx * Math.cos(a) * r, y + Math.sin(a) * r * 1.25, z + tz * Math.cos(a) * r); this.col.push(0, 0, 0); this.ind.push(k, k + 1 + (q + 1) % L, k + 1 + q); }
    this.n += L + 1; }
}

// ---------- le vie: quali contano di più, dal nome ----------
const PRINCIPALI = /^(strada n|lista |salizada|salizzada|ruga |marzaria|merceria|frezzaria|riva |rio ter|calle larga|via |viale |piazz|molo|campo |ponte di rialto|ponte de la paglia|ponte della paglia|fondamenta zattere|fondamenta de le zattere|fondamente nove|fondamenta nove|naranzeria|parangon|erbaria)/;
const MINORI = /^(ramo|corte|sotoportego|sottoportego|calletta|calle drio|calle dietro)/;
function importanza(nome) { const n = (nome ?? '').toLowerCase(); if (!n) return 1; if (PRINCIPALI.test(n)) return 3; if (MINORI.test(n)) return 1; return 2; }

// dove si stendono i panni: tanto a Castello e a Cannaregio, niente attorno a San Marco e a Rialto
function vogliaDiPanni(x, z) {
  if (Math.hypot(x - 20, z + 10) < 330 || Math.hypot(x + 203, z + 450) < 170 || Math.hypot(x + 294, z - 382) < 120) return 0;
  if (x > 420 && z > -720 && z < 430) return 0.8;
  if (z < -640 && x < 320) return 0.66;
  if (z > 650) return 0.55;
  if (x < -900 && z > -260) return 0.4;
  return 0.16;
}
const MERCATO = [-255, -545]; // lo spiazzo del mercato di Rialto: i campi che gli stanno attorno prendono i banchi

export function vitaInPiu({ t, ox, oz, vie, impronte, quota, distanzaDaiMuri, sgombro = null, inLuogo = null, lato = 400, piano = null, poca = false }) {
  const LATO = lato, N = Math.round(LATO), rnd = casuale(((Math.round(ox / LATO) + 300) * 92821 + (Math.round(oz / LATO) + 300) * 68917) ^ 0x5bd1e995);
  const qui = (x, z) => x >= ox && x < ox + LATO && z >= oz && z < oz + LATO;
  const muri = (x, z, fino) => distanzaDaiMuri(impronte, x - ox, z - oz, fino);
  const libero = (x, z) => !sgombro || !sgombro(x, z);
  // dentro il riquadro di un luogo rifatto a mano (che ha già i suoi lampioni e i suoi arredi)
  const fattoAMano = (x, z) => !!inLuogo && inLuogo(x - 1, z - 1, x + 1, z + 1);
  // il suolo metro per metro: 0 acqua, 9 pontile, 10 terra, di più sui ponti; -1 fuori dalla tessera
  const suolo = (x, z) => { const i = Math.floor(x - ox), j = Math.floor(z - oz); return !piano || i < 0 || j < 0 || i >= N || j >= N ? -1 : piano[j * N + i] & 127; };
  const terra = (x, z) => suolo(x, z) === 10, acqua = (x, z) => suolo(x, z) === 0;
  const intero = n => Math.floor(rnd() * n);

  // ---- le vie della tessera, come le ha scritte vie(): stesso ordine di t.s (senza la ferrovia e le vie di un punto solo)
  const S = vie.strade, V = []; { let o = 0;
    for (const w of t.s) { const n = w[3].length / 2; if (w[0] === 5 || n < 2) continue;
      const p = []; let lungo = 0; for (let k = 0; k < n; k++) { p.push(S[o + 4 + k * 2], S[o + 5 + k * 2]); if (k) lungo += Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]); }
      V.push({ o, cl: w[0], larga: w[1] / 10, n, ponte: w[2], nome: t.n?.[w[4]] ?? '', imp: importanza(t.n?.[w[4]]), p, lungo }); o += 4 + n * 2; } }
  // il punto a d metri dall'inizio di una via, spostato di lato, e la direzione lì
  const puntoDi = (v, d, fuori = 0) => { const p = v.p; let fatto = 0;
    for (let k = 0; k + 3 < p.length; k += 2) { const l = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); if (d <= fatto + l || k + 5 >= p.length) { const f = l ? Math.max(0, Math.min(1, (d - fatto) / l)) : 0, ux = l ? (p[k + 2] - p[k]) / l : 1, uz = l ? (p[k + 3] - p[k + 1]) / l : 0; return [p[k] + (p[k + 2] - p[k]) * f - uz * fuori, p[k + 1] + (p[k + 3] - p[k + 1]) * f + ux * fuori, ux, uz]; } fatto += l; }
    return [p[0], p[1], 1, 0]; };

  // ---- griglie di venti metri: i tratti delle vie dove si cammina, e i muri delle case (per sapere dove appendere)
  const CELLA = 20, chiave = (i, j) => i * 4096 + j;
  const mette = (griglia, x0, z0, x1, z1, k) => { const i0 = Math.floor(Math.min(x0, x1) / CELLA), i1 = Math.floor(Math.max(x0, x1) / CELLA), j0 = Math.floor(Math.min(z0, z1) / CELLA), j1 = Math.floor(Math.max(z0, z1) / CELLA);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = chiave(i, j); let l = griglia.get(c); if (!l) griglia.set(c, l = []); l.push(k); } };
  const passi = [], gPassi = new Map();
  for (const v of V) if (v.cl === 3 || v.cl === 4) for (let k = 0; k + 3 < v.p.length; k += 2) { passi.push(v.p[k], v.p[k + 1], v.p[k + 2], v.p[k + 3]); mette(gPassi, v.p[k] - 3, v.p[k + 1] - 3, v.p[k + 2] + 3, v.p[k + 3] + 3, passi.length - 4); }
  // quanto è lontano l'asse della via più vicina dove si cammina (cercando entro tre metri)
  const daiPassi = (x, z) => { let m = 3; for (const k of gPassi.get(chiave(Math.floor(x / CELLA), Math.floor(z / CELLA))) ?? []) { const ax = passi[k], az = passi[k + 1], dx = passi[k + 2] - ax, dz = passi[k + 3] - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - ax - dx * f, z - az - dz * f)); } return m; };
  const muro = [], gMuri = new Map(), case_ = [];
  t.e.forEach((e, k) => { const r = e[7], n = r.length / 2; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < n; q++) { const ax = ox + r[q * 2] / 10, az = oz + r[q * 2 + 1] / 10, bx = ox + r[(q + 1) % n * 2] / 10, bz = oz + r[(q + 1) % n * 2 + 1] / 10; x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); z0 = Math.min(z0, az); z1 = Math.max(z1, az); mette(gMuri, ax, az, bx, bz, muro.length); muro.push(ax, az, bx, bz, k); }
    case_.push({ alta: e[0] / 10, da: e[1] / 10, luogo: e[4] || 0, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 }); });
  for (const r of t.q ?? []) { const n = r.length / 2; for (let q = 0; q < n; q++) { const ax = ox + r[q * 2] / 10, az = oz + r[q * 2 + 1] / 10, bx = ox + r[(q + 1) % n * 2] / 10, bz = oz + r[(q + 1) % n * 2 + 1] / 10; mette(gMuri, ax, az, bx, bz, muro.length); muro.push(ax, az, bx, bz, -1); } }
  // il primo muro lungo una semiretta: { s: a quanti metri, k: quale casa (-1 se è di una tessera accanto) } oppure niente
  const colpo = (px, pz, dx, dz, fino) => { let meglio = null; const i0 = Math.floor(Math.min(px, px + dx * fino) / CELLA), i1 = Math.floor(Math.max(px, px + dx * fino) / CELLA), j0 = Math.floor(Math.min(pz, pz + dz * fino) / CELLA), j1 = Math.floor(Math.max(pz, pz + dz * fino) / CELLA);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const m of gMuri.get(chiave(i, j)) ?? []) { const ax = muro[m], az = muro[m + 1], ex = muro[m + 2] - ax, ez = muro[m + 3] - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
      const s = ((ax - px) * ez - (az - pz) * ex) / den, f = ((ax - px) * dz - (az - pz) * dx) / den; if (s > 0.05 && s < fino && f >= 0 && f <= 1 && (!meglio || s < meglio.s)) meglio = { s, k: muro[m + 4] }; }
    return meglio; };
  const monumenti = case_.filter(c => c.luogo);
  const pressoMonumento = (x, z, margine) => monumenti.some(c => Math.hypot(x - c.x, z - c.z) < c.r + margine);

  const corse = [], gente = [], piccioni = [], approdi = [], posatoi = [], voli = [], M = new Mucchio(), A = new Aloni(), luci = [];
  const ombrelloni = vie.ombrelloni ?? [], daOmbrelloni = (x, z, r) => { for (let k = 0; k < ombrelloni.length; k += 5) if (Math.hypot(ombrelloni[k] - x, ombrelloni[k + 2] - z) < r) return false; return true; };
  const ingombri = [], sgombroDa = (x, z, r) => ingombri.every(g => Math.hypot(g[0] - x, g[1] - z) > r + g[2]);
  // chi sta insieme porta lo stesso numero di gruppo: di sera i gruppi restano o se ne vanno interi
  const gruppoDi = []; let gruppo = 0; const nuovoGruppo = () => { gruppo++; };
  // az: che cosa fa (vedi AZIONI in folla3d.js): 0 lo decide la pagina, 1 fotografa, 2 si guarda attorno, 3 saluta, 4 indica, 5 telefona,
  // 6 scrive sul telefono, 7 ha le cuffie, 8 ha il trolley, 9 ha la borsa, 11 ascolta, 12 sta in posa
  const azioni = [], mettePersona = (x, y, z, giro, az = 0) => { gente.push(x, y, z, giro, intero(96)); gruppoDi.push(gruppo); azioni.push(az); };
  const persona = (x, y, z, versoX, versoZ, az = 0) => mettePersona(x, y, z, Math.atan2(-versoZ, versoX), az);
  // un sorteggio a parte per le azioni: quello di sempre (rnd) resta com'era, e con lui tutto ciò che la tessera aveva già
  let seme2 = ((Math.floor(ox) * 73856093) ^ (Math.floor(oz) * 19349663) ^ 0x9e3779b9) >>> 0; const rnd2 = () => { seme2 = (Math.imul(seme2, 1664525) + 1013904223) >>> 0; return seme2 / 4294967296; };
  const fra = (...coppie) => { const r = rnd2(); let somma = 0; for (let k = 0; k < coppie.length; k += 2) { somma += coppie[k + 1]; if (r < somma) return coppie[k]; } return 0; };
  // un capannello: da soli, in due, in tre... in cerchio, a parlarsi
  const capannello = (x, z, y, n) => { const g0 = rnd() * 6.283; nuovoGruppo(); if (n === 1) { mettePersona(x, y, z, g0); return; }
    for (let k = 0; k < n; k++) { const g = g0 + k / n * 6.283 + (rnd() - 0.5) * 0.5, rr = 0.42 + n * 0.09; mettePersona(x + Math.cos(g) * rr, y, z + Math.sin(g) * rr, Math.atan2(Math.sin(g), -Math.cos(g))); } };

  // ================= 1. più gente che cammina =================
  for (const v of V) { if ((v.cl !== 3 && v.cl !== 4) || v.lungo <= 8 || !qui(v.p[0], v.p[1])) continue;
    let passo = v.imp === 3 ? 9 : v.imp === 2 ? 30 : 0; if (!passo) continue; if (poca) passo *= 3;
    const mezza = Math.max(0, v.larga / 2 - 0.38), stretta = v.larga < 2.1;
    for (let d = rnd() * passo; d < v.lungo; d += passo * (0.4 + rnd() * 1.2)) {
      const vel = (0.8 + rnd() * 0.65) * (rnd() < 0.5 ? 1 : -1), caso = rnd(), quanti = caso < 0.42 ? 1 : caso < 0.78 ? 2 : caso < 0.92 ? 3 : v.imp === 3 && !stretta ? 4 + intero(3) : 2;
      let fuori = (rnd() - 0.5) * 2 * Math.min(mezza, v.cl === 3 ? v.larga * 0.36 : 0.55), p = puntoDi(v, d, fuori);
      if (muri(p[0], p[1], 0.4) < 0.35) { fuori = 0; p = puntoDi(v, d, 0); if (muri(p[0], p[1], 0.35) < 0.3) continue; }
      const verso = -Math.sign(fuori || 1), fianco = Math.min(0.8, mezza);
      for (let q = 0; q < quanti; q++) { // a due a due, spalla a spalla; nelle calli strette in fila
        const fila = stretta ? q : q >> 1, lato = stretta ? 0 : (q & 1) * fianco * verso + (fila % 2 ? 0.25 * verso : 0);
        corse.push(v.o, Math.min(v.lungo - 0.2, d + fila * 1.2), vel, Math.max(-mezza, Math.min(mezza, fuori + lato)), 1, intero(96)); } } }

  // ================= 2. più gente ferma: nei campi =================
  const campi = [];
  for (const a of t.a) { if (a[0] !== 0) continue; const r = a[1], o = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, mx = 0, mz = 0;
    for (let k = 0; k < r.length; k += 2) { const x = ox + r[k] / 10, z = oz + r[k + 1] / 10; o.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); mx += x; mz += z; }
    campi.push({ o, x0, x1, z0, z1, mx: mx / o.length, mz: mz / o.length }); }
  const nelCampo = (x, z, o) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[i], b = o[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const delMercato = c => { for (const p of c.o) if (Math.hypot(p[0] - MERCATO[0], p[1] - MERCATO[1]) < 75) return true; return Math.hypot(c.mx - MERCATO[0], c.mz - MERCATO[1]) < 75; };

  // ================= 5 (prima, perché occupano posto). i banchi del mercato di Rialto =================
  // il davanti del banco guarda verso (fx, fz); davanti stanno i clienti, dietro chi vende
  const cassetta = (x, y, z, ux, uz, hx, hz, frutto) => { M.scatola(x, y + 0.07, z, ux, uz, hx, 0.07, hz, CASSA, { fini: true }); M.scatola(x, y + 0.16, z, ux, uz, hx - 0.04, 0.035, hz - 0.04, frutto, { fini: true }); };
  const tenda = (x, y, z, ux, uz, fx, fz, hx, hz, tinte, alta) => { // quattro pali e un telo a due falde, a strisce
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.scatola(x + ux * hx * sx + fx * hz * sz, y + alta / 2, z + uz * hx * sx + fz * hz * sz, ux, uz, 0.03, alta / 2, 0.03, PALO_CHIARO, { fini: true });
    const strisce = 6, colmo = alta + 0.55, P = (s, f, h) => [x + ux * hx * s + fx * f, y + h, z + uz * hx * s + fz * f];
    for (let q = 0; q < strisce; q++) { const s0 = -1.08 + q / strisce * 2.16, s1 = -1.08 + (q + 1) / strisce * 2.16, c = tinte[q % 2];
      M.quad(P(s0, hz + 0.45, alta), P(s1, hz + 0.45, alta), P(s1, 0, colmo), P(s0, 0, colmo), c); M.quad(P(s1, -hz - 0.3, alta + 0.05), P(s0, -hz - 0.3, alta + 0.05), P(s0, 0, colmo), P(s1, 0, colmo), c);
      M.quad(P(s0, hz + 0.45, alta - 0.22), P(s1, hz + 0.45, alta - 0.22), P(s1, hz + 0.45, alta), P(s0, hz + 0.45, alta), c, { vento: [0.05, 0.05, 0, 0], fase: q * 1.3 + x }); }
    M.scatola(x, y + alta - 0.12, z, ux, uz, 0.06, 0.05, 0.06, VETRO_LUME, { luce: 1, sotto: true }); A.pozza(x, y + 0.06, z, 5.2, 0.5); luci.push([x, z]);
    return colmo; };
  const banco = (x, z, ux, uz, fx, fz, genere) => { const y = TERRA;
    if (genere === 1) { // il pesce: il banco d'acciaio col ghiaccio, il telo rosso
      M.scatola(x, y + 0.42, z, ux, uz, 1.35, 0.42, 0.62, ACCIAIO, { fini: false }); M.scatola(x, y + 0.88, z, ux, uz, 1.3, 0.05, 0.58, GHIACCIO);
      for (let q = 0; q < 9; q++) { const s = -1.05 + (q % 5) * 0.52 + (rnd() - 0.5) * 0.1, f = (q < 5 ? 0.2 : -0.22) + (rnd() - 0.5) * 0.08, g = (rnd() - 0.5) * 0.9, c = Math.cos(g), sn = Math.sin(g);
        M.scatola(x + ux * s + fx * f, y + 0.95, z + uz * s + fz * f, ux * c - fx * sn, uz * c - fz * sn, 0.17 + rnd() * 0.08, 0.025, 0.05, PESCI[intero(PESCI.length)], { fini: true }); }
      tenda(x, y, z, ux, uz, fx, fz, 1.5, 0.8, TELO_PESCE, 2.25);
    } else { // frutta e verdura: le cassette in due file, quella dietro più alta
      M.scatola(x, y + 0.36, z, ux, uz, 1.4, 0.36, 0.7, LEGNO_SCURO);
      for (let q = 0; q < 4; q++) { const s = -1.05 + q * 0.7; cassetta(x + ux * s + fx * 0.34, y + 0.72, z + uz * s + fz * 0.34, ux, uz, 0.31, 0.24, FRUTTA[intero(FRUTTA.length)]); cassetta(x + ux * s - fx * 0.22, y + 0.9, z + uz * s - fz * 0.22, ux, uz, 0.31, 0.24, FRUTTA[intero(FRUTTA.length)]); }
      M.scatola(x - fx * 0.22, y + 0.81, z - fz * 0.22, ux, uz, 1.38, 0.09, 0.28, LEGNO_SCURO, { fini: true });
      for (let q = 0; q < 2; q++) if (rnd() < 0.7) cassetta(x + ux * (q ? 1.85 : -1.85) + fx * 0.5, y, z + uz * (q ? 1.85 : -1.85) + fz * 0.5, ux, uz, 0.31, 0.24, FRUTTA[intero(FRUTTA.length)]);
      tenda(x, y, z, ux, uz, fx, fz, 1.55, 0.85, TELI[intero(TELI.length)], 2.2);
    }
    nuovoGruppo(); { const s = rnd() - 0.5; persona(x - fx * 1.15 + ux * s, y, z - fz * 1.15 + uz * s, fx, fz); } // chi vende
    for (let q = 0, n = 1 + intero(3); q < n; q++) { const s = (rnd() - 0.5) * 2.4, f = 1.45 + rnd() * 0.5; persona(x + ux * s + fx * f, y, z + uz * s + fz * f, -fx, -fz); }
    ingombri.push([x, z, 2.4]); };
  const banchiFatti = [];
  for (const c of campi) { if (!delMercato(c)) continue;
    // la direzione del lato più lungo del campo: i banchi stanno in file parallele
    let ux = 1, uz = 0, lungo = 0; for (let k = 0; k < c.o.length; k++) { const a = c.o[k], b = c.o[(k + 1) % c.o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > lungo) { lungo = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; } }
    const fx = -uz, fz = ux, raggio = Math.hypot(c.x1 - c.x0, c.z1 - c.z0) / 2 + 4; let fatti = 0;
    for (let f = -raggio; f <= raggio && fatti < 26; f += 6.4) for (let s = -raggio; s <= raggio && fatti < 26; s += 4.6) {
      const x = c.mx + ux * s + fx * f, z = c.mz + uz * s + fz * f, verso = Math.round(f / 6.4) % 2 ? -1 : 1; if (!qui(x, z) || !libero(x, z)) continue;
      let buono = true; for (const [a, b] of [[0, 0], [1.6, 0.9], [-1.6, 0.9], [1.6, -1.3], [-1.6, -1.3], [0, 2.1 * verso]]) { const px = x + ux * a + fx * b, pz = z + uz * a + fz * b; if (!nelCampo(px, pz, c.o) || !terra(px, pz) || muri(px, pz, 0.9) < 0.9) { buono = false; break; } }
      if (!buono || daiPassi(x, z) < 2.5 || !daOmbrelloni(x, z, 3.8) || !sgombroDa(x, z, 2.2)) continue;
      let pozzo = false; for (let k = 0; k + 1 < (t.w?.length ?? 0); k += 2) if (Math.hypot(ox + t.w[k] / 10 - x, oz + t.w[k + 1] / 10 - z) < 4.5) pozzo = true; if (pozzo) continue;
      // il pesce nel campo a monte del mercato (la Pescaria), il resto è frutta e verdura
      const genere = c.mz < -556 && c.mx < -246 ? 1 : 0; banco(x, z, ux, uz, fx * verso, fz * verso, genere); banchiFatti.push([x, z, genere]); fatti++; } }

  // ---- i banchi dei ricordi lungo la Riva degli Schiavoni: fra chi passa e l'acqua, col davanti verso chi passa
  const rive = (t.r ?? []).map(r => { const p = []; for (let k = 0; k < r.length; k += 2) p.push(ox + r[k] / 10, oz + r[k + 1] / 10); return p; });
  // la riva più vicina: il punto, la direzione del tratto e da che parte è l'acqua
  const rivaVicina = (x, z, fino) => { let m = null; for (const p of rive) for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (l < 0.3) continue; const f = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 1]) * dz) / (l * l))), qx = p[k] + dx * f, qz = p[k + 1] + dz * f, d = Math.hypot(x - qx, z - qz);
    if (d < fino && (!m || d < m.d)) m = { d, x: qx, z: qz, ux: dx / l, uz: dz / l, ax: dz / l, az: -dx / l }; } return m; };
  const carretto = (x, z, ux, uz, fx, fz) => { const y = TERRA;
    M.scatola(x, y + 0.45, z, ux, uz, 1.2, 0.45, 0.5, LEGNO); M.scatola(x, y + 0.93, z, ux, uz, 1.26, 0.03, 0.56, LEGNO_SCURO);
    for (let q = 0; q < 10; q++) { const s = -1.0 + (q % 5) * 0.5, f = q < 5 ? 0.24 : -0.2; M.scatola(x + ux * s + fx * f, y + 1.02 + (q < 5 ? 0 : 0.1), z + uz * s + fz * f, ux, uz, 0.14 + rnd() * 0.06, 0.06 + (q < 5 ? 0 : 0.1), 0.13, RICORDI[intero(RICORDI.length)], { fini: true }); }
    // dietro, una stanga da cui pendono sciarpe e stoffe, che si muovono al vento
    M.scatola(x - fx * 0.5, y + 2.0, z - fz * 0.5, ux, uz, 1.25, 0.02, 0.02, FERRO, { fini: true });
    for (let q = 0; q < 7; q++) { const s0 = -1.15 + q * 0.33, s1 = s0 + 0.24, lunga = 0.55 + rnd() * 0.4, c = RICORDI[intero(RICORDI.length)], P = (s, h) => [x + ux * s - fx * 0.5, y + h, z + uz * s - fz * 0.5];
      M.quad(P(s0, 2.0 - lunga), P(s1, 2.0 - lunga), P(s1, 2.0), P(s0, 2.0), c, { vento: [0.1, 0.1, 0, 0], fase: q * 1.9 + x }); }
    tenda(x, y, z, ux, uz, fx, fz, 1.35, 0.72, TELI[intero(TELI.length)], 2.2);
    nuovoGruppo(); persona(x - fx * 0.2 + ux * 1.75, y, z - fz * 0.2 + uz * 1.75, fx, fz);
    for (let q = 0, n = intero(3); q < n; q++) { const s = (rnd() - 0.5) * 2, f = 1.3 + rnd() * 0.5; persona(x + ux * s + fx * f, y, z + uz * s + fz * f, -fx, -fz); }
    ingombri.push([x, z, 2.2]); };
  for (const v of V) { if (v.cl !== 4 || v.ponte || !/^riva degli schiavoni/i.test(v.nome)) continue;
    for (let d = 6 + rnd() * 10; d < v.lungo - 4; d += 17 + rnd() * 12) { const p = puntoDi(v, d), riva = rivaVicina(p[0], p[1], 70); if (!riva || riva.d < 6.2) continue;
      // tre metri e mezzo dentro la riva: il davanti verso terra
      const x = riva.x - riva.ax * 3.4, z = riva.z - riva.az * 3.4, fx = -riva.ax, fz = -riva.az; if (!qui(x, z) || !libero(x, z) || fattoAMano(x, z) || !sgombroDa(x, z, 3) || daiPassi(x, z) < 2.2 || muri(x, z, 2.4) < 2.4 || !daOmbrelloni(x, z, 3.6)) continue;
      let buono = true; for (const [a, b] of [[1.6, 1.2], [-1.6, 1.2], [1.6, -1.2], [-1.6, -1.2], [0, 2.2]]) if (!terra(x + riva.ux * a + fx * b, z + riva.uz * a + fz * b)) buono = false;
      for (let k = 0; k + 1 < (t.g?.length ?? 0); k += 2) if (Math.hypot(ox + t.g[k] / 10 - x, oz + t.g[k + 1] / 10 - z) < 26) buono = false; // non davanti agli approdi
      for (const o of t.o ?? []) { const r = o[2]; if (Math.hypot(ox + r[0] / 10 - x, oz + r[1] / 10 - z) < 7 || Math.hypot(ox + r[r.length - 2] / 10 - x, oz + r[r.length - 1] / 10 - z) < 7) buono = false; } // né all'imbocco dei pontili
      if (buono) { carretto(x, z, riva.ux, riva.uz, fx, fz); banchiFatti.push([x, z, 2]); } } }

  // ---- i capannelli nei campi (dove non ci sono banchi, tavolini, vie di passo)
  for (const c of campi) { const x0 = Math.max(ox, c.x0), z0 = Math.max(oz, c.z0), x1 = Math.min(ox + LATO, c.x1), z1 = Math.min(oz + LATO, c.z1); if (x1 <= x0 || z1 <= z0) continue;
    const superficie = (x1 - x0) * (z1 - z0), prove = Math.min(60, Math.round(superficie / (poca ? 520 : 170)));
    for (let q = 0; q < prove; q++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!nelCampo(x, z, c.o) || !libero(x, z) || !terra(x, z) || muri(x, z, 1.3) < 1.3 || daiPassi(x, z) < 1.5 || !daOmbrelloni(x, z, 2.9) || !sgombroDa(x, z, 1.2)) continue;
      const caso = rnd(), n = caso < 0.22 ? 1 : caso < 0.58 ? 2 : caso < 0.82 ? 3 : caso < 0.94 ? 4 : 5; capannello(x, z, quota(x, z), n); ingombri.push([x, z, 1.1]); }
    // altri stormi di piccioni
    if (!poca) for (let q = 0, messi = 0, vuole = superficie < 220 ? (rnd() < 0.35 ? 1 : 0) : Math.min(2, 1 + Math.floor(superficie / 1300)); q < 24 && messi < vuole; q++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!nelCampo(x, z, c.o) || !terra(x, z)) continue;
      const largo = muri(x, z, 18); if (largo < (libero(x, z) ? 3 : 16) || !sgombroDa(x, z, 2)) continue; piccioni.push(x, quota(x, z), z, 6 + intero(9), Math.min(14, largo)); messi++; } }

  // ================= chi guarda l'acqua dalle rive =================
  const sulleRive = [];
  for (const p of rive) { let prossimo = 10 + rnd() * 30, fatto = 0;
    for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (l < 0.3) continue; const ux = dx / l, uz = dz / l, ax = uz, az = -ux;
      for (; prossimo < fatto + l; prossimo += (26 + rnd() * 34) * (poca ? 3 : 1)) { const d = prossimo - fatto, x = p[k] + ux * d - ax * 0.7, z = p[k + 1] + uz * d - az * 0.7;
        if (!qui(x, z) || !libero(x, z) || !terra(x, z) || !terra(x - ax * 1.2, z - az * 1.2) || !acqua(x + ax * 1.6, z + az * 1.6) || muri(x, z, 0.7) < 0.7 || !sgombroDa(x, z, 1) || daiPassi(x, z) < 0.55) continue;
        const caso = rnd(), y = quota(x, z); nuovoGruppo();
        if (caso < 0.5) persona(x, y, z, ax, az, fra(1, 0.32, 2, 0.22, 6, 0.1, 5, 0.07, 7, 0.05)); /* da solo davanti all'acqua: fotografa, guarda, sta al telefono */
        else if (caso < 0.82) { persona(x - ux * 0.34, y, z - uz * 0.34, ax + ux * 0.15, az + uz * 0.15, fra(1, 0.3, 4, 0.15)); persona(x + ux * 0.34, y, z + uz * 0.34, ax - ux * 0.15, az - uz * 0.15, fra(2, 0.3)); }
        else { persona(x - ux * 0.45, y, z - uz * 0.45, ux, uz); persona(x + ux * 0.45, y, z + uz * 0.45, -ux, -uz); }
        sulleRive.push([x, z]); ingombri.push([x, z, 1]); }
      fatto += l; } }

  // ================= 2. gli approdi dei battelli =================
  const lanternaSuPalo = (x, z, y0, alta) => { M.prisma(x, z, 0.05, 0.035, y0, y0 + alta, 5, GHISA, { fini: true, cima: false }); M.prisma(x, z, 0.13, 0.16, y0 + alta, y0 + alta + 0.3, 6, VETRO_LUME, { luce: 1, cima: false }); M.prisma(x, z, 0.21, 0.0, y0 + alta + 0.3, y0 + alta + 0.46, 6, GHISA, { cima: false }); };
  for (let k = 0; k + 1 < (t.g?.length ?? 0); k += 2) { const x = ox + t.g[k] / 10, z = oz + t.g[k + 1] / 10; if (!qui(x, z)) continue;
    // c'è già la cabina galleggiante (una casetta bassa sull'acqua)? Allora il pontone è quello
    let cab = null, dCab = 9; t.e.forEach((e, q) => { if (e[0] > 45) return; const r = e[7]; let mx = 0, mz = 0; for (let i = 0; i < r.length; i += 2) { mx += r[i]; mz += r[i + 1]; } mx = ox + mx / r.length * 2 / 10; mz = oz + mz / r.length * 2 / 10;
      let d = 1e9; for (let i = 0; i < r.length; i += 2) d = Math.min(d, Math.hypot(ox + r[i] / 10 - x, oz + r[i + 1] / 10 - z)); d = Math.min(d, Math.hypot(mx - x, mz - z)); if (d < dCab && !terra(mx, mz)) { dCab = d; cab = { e, mx, mz }; } });
    const riva = rivaVicina(x, z, 40); let cx = x, cz = z, ux = 1, uz = 0, hl = 6, hw = 2.2;
    if (cab) { // il rettangolo che la contiene, lungo il suo lato più lungo
      const r = cab.e[7]; let lungo = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = (r[j] - r[i]) / 10, dz = (r[j + 1] - r[i + 1]) / 10, l = Math.hypot(dx, dz); if (l > lungo) { lungo = l; ux = dx / l; uz = dz / l; } }
      let s0 = 1e9, s1 = -1e9, f0 = 1e9, f1 = -1e9; for (let i = 0; i < r.length; i += 2) { const px = ox + r[i] / 10, pz = oz + r[i + 1] / 10, s = px * ux + pz * uz, f = -px * uz + pz * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); f0 = Math.min(f0, f); f1 = Math.max(f1, f); }
      const sm = (s0 + s1) / 2, fm = (f0 + f1) / 2; cx = ux * sm - uz * fm; cz = uz * sm + ux * fm; hl = (s1 - s0) / 2; hw = (f1 - f0) / 2;
    } else if (riva) { ux = riva.ux; uz = riva.uz; }
    else { let m = 1e9; for (const v of V) if (v.cl === 6) for (let d = 0; d <= v.lungo; d += 12) { const p = puntoDi(v, d), q = Math.hypot(p[0] - x, p[1] - z); if (q < m) { m = q; ux = p[2]; uz = p[3]; } } }
    // da che parte è l'acqua aperta: quella dove, allontanandosi dal pontone, non si trova terra per più strada
    const fx = -uz, fz = ux, largo = verso => { let d = hw + 1; for (; d < 60; d += 2) { let s = 0; for (const a of [-hl * 0.7, 0, hl * 0.7]) if (acqua(cx + ux * a + fx * d * verso, cz + uz * a + fz * d * verso)) s++; if (s < 3) break; } return d; };
    const la = largo(1), lb = largo(-1); let verso = la >= lb ? 1 : -1; if (Math.abs(la - lb) < 3 && riva) verso = (cx - riva.x) * fx + (cz - riva.z) * fz >= 0 ? 1 : -1;
    const wx = fx * verso, wz = fz * verso, sulPontile = suolo(x, z) === 9, inAcqua = acqua(x, z);
    if (Math.max(la, lb) < hw + 7) continue; // non c'è acqua per accostare
    let yPonte = TERRA;
    if (!cab) { // niente cabina nei dati: il pontone (se il punto è in acqua) e la pensilina
      if (inAcqua) { yPonte = 0.55; hl = 6; hw = 2.3;
        M.scatola(cx, 0.2, cz, ux, uz, hl, 0.35, hw, SCAFO, { sopra: PONTE_PONTONE }); M.scatola(cx + wx * (hw - 0.12), 0.56, cz + wz * (hw - 0.12), ux, uz, hl, 0.012, 0.12, GIALLO, { fini: true });
        // la passerella fino alla riva, se è vicina
        const capo = hl - 1.1, r2 = rivaVicina(cx + ux * capo - wx * hw, cz + uz * capo - wz * hw, 14); if (r2 && r2.d > 0.8) { const ax0 = cx + ux * capo - wx * (hw - 0.3), az0 = cz + uz * capo - wz * (hw - 0.3), bx = r2.x - r2.ax * 0.3, bz = r2.z - r2.az * 0.3, l = Math.hypot(bx - ax0, bz - az0) || 1, tx = (bx - ax0) / l, tz = (bz - az0) / l, nx = -tz * 0.8, nz = tx * 0.8;
          M.quad([ax0 + nx, 0.57, az0 + nz], [ax0 - nx, 0.57, az0 - nz], [bx - nx, TERRA + 0.05, bz - nz], [bx + nx, TERRA + 0.05, bz + nz], PONTE_PONTONE);
          for (const s of [1, -1]) M.quad([ax0 + nx * s, 0.57, az0 + nz * s], [bx + nx * s, TERRA + 0.05, bz + nz * s], [bx + nx * s, TERRA + 1.05, bz + nz * s], [ax0 + nx * s, 1.57, az0 + nz * s], VETRO_SCURO, { fini: true }); }
      } else yPonte = sulPontile ? 0.86 : TERRA;
      // la pensilina: quattro pali, il tetto con la fascia gialla, la parete di fondo, la panca, due lumi sotto il tetto
      const px = cx - wx * (inAcqua ? 0.7 : 0), pz = cz - wz * (inAcqua ? 0.7 : 0), ml = Math.min(4, hl - 1.2), y = yPonte;
      if (inAcqua || sulPontile || muri(px, pz, 2.2) >= 2.2) {
        for (const s of [-1, 1]) for (const f of [-1, 1]) M.scatola(px + ux * ml * s + wx * 0.95 * f, y + 1.25, pz + uz * ml * s + wz * 0.95 * f, ux, uz, 0.045, 1.25, 0.045, GHISA, { fini: true });
        M.scatola(px, y + 2.56, pz, ux, uz, ml + 0.35, 0.06, 1.3, TETTO_PENSILINA, { sotto: true }); M.scatola(px + wx * 1.3, y + 2.5, pz + wz * 1.3, ux, uz, ml + 0.35, 0.1, 0.02, GIALLO);
        M.scatola(px - wx * 0.95, y + 1.3, pz - wz * 0.95, ux, uz, ml, 0.85, 0.02, VETRO_SCURO); M.scatola(px - wx * 0.6, y + 0.45, pz - wz * 0.6, ux, uz, ml * 0.7, 0.03, 0.2, LEGNO, { fini: true, sotto: true });
        for (const s of [-0.5, 0.5]) { M.scatola(px + ux * ml * s, y + 2.46, pz + uz * ml * s, ux, uz, 0.3, 0.035, 0.07, VETRO_LUME, { luce: 1, sotto: true }); A.pozza(px + ux * ml * s, y + 0.07, pz + uz * ml * s, 4.6, 0.55); }
        luci.push([px, pz]); { const s = (rnd() - 0.5) * ml; posatoi.push(px + ux * s + wx * 0.4, y + 2.62, pz + uz * s + wz * 0.4, rnd() * 6.283); }
        // chi aspetta, sotto la pensilina e sul bordo
        for (let q = 0, n = (poca ? 1 : 3) + intero(4); q < n; q++) { const s = (rnd() - 0.5) * 2 * (ml - 0.3), f = -0.3 + rnd() * (inAcqua ? 1.9 : 0.9); nuovoGruppo(); persona(px + ux * s + wx * f, y, pz + uz * s + wz * f, wx + ux * (rnd() - 0.5) * 0.8, wz + uz * (rnd() - 0.5) * 0.8, fra(8, 0.24, 9, 0.16, 6, 0.14, 5, 0.1, 7, 0.08, 2, 0.1)); } /* chi aspetta il battello: trolley, borse, telefoni */
      }
    } else { // la cabina c'è: la fascia gialla sul bordo verso l'acqua, due lanterne agli angoli, e chi aspetta sulla riva o sul pontile lì accanto
      M.scatola(cx + wx * (hw + 0.03), 1.28, cz + wz * (hw + 0.03), ux, uz, hl, 0.12, 0.02, GIALLO);
      for (const s of [-1, 1]) { const lx = cx + ux * (hl + 0.25) * s + wx * (hw - 0.3), lz = cz + uz * (hl + 0.25) * s + wz * (hw - 0.3); if (!acqua(lx, lz)) continue; M.prisma(lx, lz, 0.13, 0.11, -0.6, 2.9, 6, LEGNO_SCURO, { sopra: PALO_CHIARO }); M.prisma(lx, lz, 0.1, 0.12, 2.9, 3.16, 6, VETRO_LUME, { luce: 1, cima: false }); M.prisma(lx, lz, 0.17, 0, 3.16, 3.3, 6, GHISA, { cima: false }); A.pozza(lx, 0.06, lz, 4.5, 0.3); if (rnd() < 0.5) posatoi.push(lx, 3.3, lz, rnd() * 6.283); }
      luci.push([cx, cz]);
      let messi = 0; const vuole = (poca ? 1 : 3) + intero(4); for (let q = 0; q < 70 && messi < vuole; q++) { const g = rnd() * 6.283, d = Math.max(hl, hw) * 0.4 + rnd() * (Math.max(hl, hw) + 7), px = cx + Math.cos(g) * d, pz = cz + Math.sin(g) * d, s = suolo(px, pz);
        if ((s !== 10 && s !== 9) || !qui(px, pz) || muri(px, pz, 0.6) < 0.6 || !sgombroDa(px, pz, 0.7) || daiPassi(px, pz) < 0.5) continue; nuovoGruppo(); persona(px, s === 9 ? 0.88 : TERRA, pz, cx - px + (rnd() - 0.5) * 3, cz - pz + (rnd() - 0.5) * 3); ingombri.push([px, pz, 0.35]); messi++; }
    }
    // il punto dove il battello accosta: il suo fianco (2,1 metri) a settanta centimetri dal bordo
    approdi.push(cx + wx * (hw + 2.8), cz + wz * (hw + 2.8), ux, uz, cx, cz);
    ingombri.push([cx, cz, Math.max(hl, hw) + 1]);
  }

  // ================= 4. i panni stesi =================
  // un filo da muro a muro, a quota y: la corda un po' lasca e i panni appesi, che il vento muove (di più in basso)
  const filo = (ax, az, bx, bz, y) => { const L = Math.hypot(bx - ax, bz - az), wx = (bx - ax) / L, wz = (bz - az) / L, lasco = 0.04 + L * 0.02;
    const yDi = s => y - lasco * Math.min(1, Math.min(s, L - s) / (L / 3)), P = (s, giu) => [ax + wx * s, yDi(s) - giu, az + wz * s];
    for (const [s0, s1] of [[0, L / 3], [L / 3, L * 2 / 3], [L * 2 / 3, L]]) M.quad(P(s0, 0.012), P(s1, 0.012), P(s1, -0.012), P(s0, -0.012), CORDA, { fini: true });
    let s = 0.22 + rnd() * 0.3; const fine = L - 0.22;
    while (s < fine - 0.25) { const caso = rnd(), fase = rnd() * 6.283, resta = fine - s;
      if (caso < 0.3 && resta > 1.0) { // un lenzuolo, a cavallo del filo: tre fasce, la più bassa è la più mossa
        const w = Math.min(resta, 1.0 + rnd() * 0.8), h = 0.95 + rnd() * 0.5, c = LENZUOLA[intero(LENZUOLA.length)];
        for (let q = 0; q < 3; q++) M.quad(P(s, h * (q + 1) / 3), P(s + w, h * (q + 1) / 3), P(s + w, h * q / 3), P(s, h * q / 3), c, { vento: [(q + 1) / 3 * 0.2, (q + 1) / 3 * 0.2, q / 3 * 0.2, q / 3 * 0.2], fase });
        s += w + 0.08 + rnd() * 0.2;
      } else if (caso < 0.55 && resta > 0.75) { // una maglia: il busto e le due maniche
        const c = MAGLIE[intero(MAGLIE.length)], w = 0.44 + rnd() * 0.08, h = 0.56 + rnd() * 0.12, m = s + 0.14;
        M.quad(P(m, h), P(m + w, h), P(m + w, 0), P(m, 0), c, { vento: [0.13, 0.13, 0, 0], fase });
        M.quad(P(m - 0.14, 0.3), P(m, 0.34), P(m, 0), P(m - 0.02, 0), c, { vento: [0.07, 0.07, 0, 0], fase }); M.quad(P(m + w, 0.34), P(m + w + 0.14, 0.3), P(m + w + 0.02, 0), P(m + w, 0), c, { vento: [0.07, 0.07, 0, 0], fase });
        s += w + 0.28 + 0.06 + rnd() * 0.15;
      } else if (caso < 0.72 && resta > 0.5) { // un paio di braghe: la vita e le due gambe
        const c = BRAGHE[intero(BRAGHE.length)], w = 0.38, h = 0.82 + rnd() * 0.2;
        M.quad(P(s, 0.26), P(s + w, 0.26), P(s + w, 0), P(s, 0), c, { vento: [0.04, 0.04, 0, 0], fase });
        M.quad(P(s, h), P(s + 0.17, h), P(s + 0.18, 0.26), P(s, 0.26), c, { vento: [0.16, 0.16, 0.04, 0.04], fase }); M.quad(P(s + w - 0.17, h), P(s + w, h), P(s + w, 0.26), P(s + w - 0.18, 0.26), c, { vento: [0.16, 0.16, 0.04, 0.04], fase: fase + 0.5 });
        s += w + 0.08 + rnd() * 0.15;
      } else if (caso < 0.9 && resta > 0.6) { // un asciugamano
        const w = 0.42 + rnd() * 0.2, h = 0.7 + rnd() * 0.3, c = rnd() < 0.5 ? LENZUOLA[intero(LENZUOLA.length)] : MAGLIE[intero(MAGLIE.length)];
        M.quad(P(s, h), P(s + w, h), P(s + w, 0), P(s, 0), c, { vento: [0.15, 0.15, 0, 0], fase }); s += w + 0.08 + rnd() * 0.15;
      } else { // panni piccoli, due o tre in fila
        for (let q = 0, n = 2 + intero(2); q < n && s < fine - 0.2; q++) { const c = MAGLIE[intero(MAGLIE.length)]; M.quad(P(s, 0.26 + rnd() * 0.1), P(s + 0.13, 0.28), P(s + 0.13, 0), P(s, 0), c, { vento: [0.06, 0.06, 0, 0], fase: fase + q }); s += 0.2; }
        s += 0.1; } } };
  let quantiFili = 0;
  for (const v of V) { const calle = v.cl === 4 && !v.ponte && v.larga <= 3.6 && v.imp <= 2, rio = v.cl === 6 && v.larga <= 7.5; if (!calle && !rio) continue;
    const fino = calle ? 4.4 : v.larga / 2 + 3;
    for (let d = 3 + rnd() * 10; d < v.lungo - 2; d += 7 + rnd() * 12) { const p = puntoDi(v, d); if (!qui(p[0], p[1])) continue;
      const voglia = vogliaDiPanni(p[0], p[1]) * (rio ? 0.4 : 1) * (poca ? 0.33 : 1); if (rnd() >= voglia || pressoMonumento(p[0], p[1], 45)) continue;
      // uno, due o tre fili vicini, a piani diversi
      for (let q = 0, n = 1 + (rnd() < 0.45 ? 1 : 0) + (rnd() < 0.2 ? 1 : 0); q < n; q++) { const s = (q ? (q === 1 ? 1 : -1) * (1.1 + rnd() * 0.9) : 0), px = p[0] + p[2] * s, pz = p[1] + p[3] * s, nx = -p[3], nz = p[2];
        const a = colpo(px, pz, nx, nz, fino), b = colpo(px, pz, -nx, -nz, fino); if (!a || !b || a.k < 0 || b.k < 0 || a.k === b.k) continue;
        const ca = case_[a.k], cb = case_[b.k], luce = a.s + b.s; if (ca.luogo || cb.luogo || ca.da > 0 || cb.da > 0 || luce < 1.4 || luce > (calle ? 5.2 : 9)) continue;
        const tetto = TERRA + Math.min(ca.alta, cb.alta), piani = [5.0, 7.8, 10.6].filter(y => y + 1.1 <= tetto); if (!piani.length) continue;
        const y = piani[Math.min(piani.length - 1, rnd() < 0.3 ? 0 : rnd() < 0.75 ? 1 : 2)] + (rnd() - 0.5) * 0.5;
        filo(px + nx * (a.s - 0.04), pz + nz * (a.s - 0.04), px - nx * (b.s - 0.04), pz - nz * (b.s - 0.04), y); quantiFili++; } } }

  // ================= 6. le luci: lanterne a muro lungo le calli, lampioni dove il muro non c'è e lungo le rive =================
  const lontanaDalleLuci = (x, z, r) => luci.every(l => Math.hypot(l[0] - x, l[1] - z) > r); let quanteLanterne = 0, quantiLampioni = 0;
  // la lanterna a braccio: (x, z) sul muro, (nx, nz) verso la via
  const lanterna = (x, y, z, nx, nz) => { const tx = -nz, tz = nx, lx = x + nx * 0.5, lz = z + nz * 0.5;
    M.scatola(x + nx * 0.27, y + 0.3, z + nz * 0.27, nx, nz, 0.27, 0.016, 0.016, FERRO, { fini: true, sotto: true }); M.scatola(x + nx * 0.02, y + 0.12, z + nz * 0.02, nx, nz, 0.02, 0.22, 0.03, FERRO, { fini: true });
    M.prisma(lx, lz, 0.075, 0.12, y - 0.1, y + 0.2, 4, VETRO_LUME, { luce: 1, cima: false }); M.prisma(lx, lz, 0.16, 0.0, y + 0.2, y + 0.33, 4, FERRO, { fini: true, cima: false }); M.scatola(lx, y - 0.11, lz, tx, tz, 0.06, 0.012, 0.06, FERRO, { fini: true, sotto: true });
    A.pozza(lx, TERRA + 0.06, lz, 6.4, 0.6); A.muro(x + nx * 0.04, y - 0.5, z + nz * 0.04, nx, nz, 2.6, 0.42); luci.push([lx, lz]); quanteLanterne++; };
  const lampione = (x, z) => { const y = TERRA; M.prisma(x, z, 0.11, 0.06, y, y + 0.55, 6, GHISA, { fini: true, cima: false }); M.prisma(x, z, 0.05, 0.035, y + 0.55, y + 3.35, 5, GHISA, { cima: false });
    M.prisma(x, z, 0.11, 0.17, y + 3.35, y + 3.72, 6, VETRO_LUME, { luce: 1, cima: false }); M.prisma(x, z, 0.23, 0.0, y + 3.72, y + 3.9, 6, GHISA, { cima: false });
    A.pozza(x, y + 0.06, z, 8.5, 0.62); luci.push([x, z]); quantiLampioni++; if (rnd() < 0.3) posatoi.push(x, y + 3.9, z, rnd() * 6.283); };
  for (const v of V) { if ((v.cl !== 3 && v.cl !== 4) || v.ponte) continue; const passo = (v.imp === 3 ? 19 : v.imp === 2 ? 25 : 36) * (poca ? 2 : 1); let lato = rnd() < 0.5 ? 1 : -1;
    for (let d = 4 + rnd() * passo; d < v.lungo - 2; d += passo * (0.8 + rnd() * 0.4)) { const p = puntoDi(v, d); lato = -lato; if (!qui(p[0], p[1]) || !libero(p[0], p[1]) || (v.imp === 1 && rnd() < 0.45) || !lontanaDalleLuci(p[0], p[1], 11)) continue;
      let fatta = false; for (const s of [lato, -lato]) { const nx = -p[3] * s, nz = p[2] * s, c = colpo(p[0], p[1], nx, nz, 5.5); if (!c) continue; if (c.k >= 0 && (case_[c.k].alta < 4.3 || case_[c.k].da > 0 || case_[c.k].luogo)) continue;
        lanterna(p[0] + nx * (c.s - 0.02), TERRA + 3.25, p[1] + nz * (c.s - 0.02), -nx, -nz); fatta = true; break; }
      // niente muri attorno (un campo, una riva larga): un lampione in piedi, discosto dal passo
      if (!fatta) for (const s of [lato, -lato]) { const x = p[0] - p[3] * s * 2.3, z = p[1] + p[2] * s * 2.3; if (!fattoAMano(x, z) && terra(x, z) && terra(x - p[3] * s, z + p[2] * s) && muri(x, z, 1.2) >= 1.2 && sgombroDa(x, z, 1.2) && daOmbrelloni(x, z, 2.5)) { lampione(x, z); ingombri.push([x, z, 0.4]); break; } } } }
  for (const p of rive) { let prossimo = 6 + rnd() * 20, fatto = 0;
    for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (l < 0.3) continue; const ux = dx / l, uz = dz / l, ax = uz, az = -ux;
      for (; prossimo < fatto + l; prossimo += (26 + rnd() * 10) * (poca ? 2 : 1)) { const d = prossimo - fatto, x = p[k] + ux * d - ax * 0.75, z = p[k + 1] + uz * d - az * 0.75;
        if (!qui(x, z) || !libero(x, z) || fattoAMano(x, z) || !terra(x, z) || !terra(x - ax * 1.6, z - az * 1.6) || muri(x, z, 1.5) < 1.5 || !lontanaDalleLuci(x, z, 15) || !sgombroDa(x, z, 0.8) || daiPassi(x, z) < 0.5) continue;
        lampione(x, z); ingombri.push([x, z, 0.4]); }
      fatto += l; } }

  // ================= 3. i gabbiani: dove si posano e dove girano =================
  // sulle bricole (in cima ai tre pali), sul bordo delle rive, sui pontili, sui teli dei banchi
  for (let k = 0; k + 2 < (t.d?.length ?? 0); k += 3) if (t.d[k + 2] === 1 && rnd() < 0.55) { const x = ox + t.d[k] / 10, z = oz + t.d[k + 1] / 10; if (qui(x, z)) posatoi.push(x, 3.22, z, rnd() * 6.283); }
  for (const p of rive) { let prossimo = rnd() * 60, fatto = 0;
    for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (l < 0.3) continue; const ux = dx / l, uz = dz / l, ax = uz, az = -ux;
      for (; prossimo < fatto + l; prossimo += 30 + rnd() * 60) { const d = prossimo - fatto, x = p[k] + ux * d - ax * 0.22, z = p[k + 1] + uz * d - az * 0.22;
        if (!qui(x, z) || !terra(x - ax * 0.5, z - az * 0.5) || !acqua(x + ax * 1.2, z + az * 1.2) || muri(x, z, 0.5) < 0.5 || sulleRive.some(q => Math.hypot(q[0] - x, q[1] - z) < 3)) continue;
        posatoi.push(x, TERRA + 0.04, z, Math.atan2(-az, ax) + (rnd() - 0.5) * 1.6); if (rnd() < 0.35) posatoi.push(x + ux * 0.7, TERRA + 0.04, z + uz * 0.7, Math.atan2(-az, ax) + (rnd() - 0.5) * 1.6); }
      fatto += l; } }
  for (const o of t.o ?? []) { if (o[1] === 1) continue; const r = o[2], mezzo = o[0] / 20; for (let k = 0; k + 3 < r.length; k += 2) { const ax = ox + r[k] / 10, az = oz + r[k + 1] / 10, bx = ox + r[k + 2] / 10, bz = oz + r[k + 3] / 10, l = Math.hypot(bx - ax, bz - az); if (l < 6 || rnd() < 0.6) continue;
    const f = 0.3 + rnd() * 0.6, s = rnd() < 0.5 ? 1 : -1, x = ax + (bx - ax) * f + (bz - az) / l * (mezzo - 0.2) * s, z = az + (bz - az) * f - (bx - ax) / l * (mezzo - 0.2) * s; if (qui(x, z)) posatoi.push(x, 0.86, z, rnd() * 6.283); } }
  for (const b of banchiFatti) if (rnd() < (b[2] === 1 ? 0.6 : 0.2)) posatoi.push(b[0] + (rnd() - 0.5), TERRA + (b[2] === 1 ? 2.8 : 2.75), b[1] + (rnd() - 0.5) * 0.3, rnd() * 6.283);
  // i voli: sopra i canali larghi e il bacino, sopra il mercato del pesce, davanti alla Riva
  for (const v of V) { if (v.cl !== 6 || v.larga < 28) continue; for (let d = 60; d < v.lungo; d += 210) { const p = puntoDi(v, d, (rnd() - 0.5) * v.larga * 0.5); if (qui(p[0], p[1])) voli.push(p[0], p[1], 16 + rnd() * 22, 13 + rnd() * 16, 2 + intero(3)); } }
  { const pesce = banchiFatti.filter(b => b[2] === 1); if (pesce.length) { let mx = 0, mz = 0; for (const b of pesce) { mx += b[0]; mz += b[1]; } voli.push(mx / pesce.length, mz / pesce.length, 13, 13, 5); }
    const ricordi = banchiFatti.filter(b => b[2] === 2); for (let k = 0; k < ricordi.length; k += 3) voli.push(ricordi[k][0], ricordi[k][1] + 14, 15 + rnd() * 10, 12 + rnd() * 8, 2 + intero(2)); }

  // ================= le barche in marcia stanno nella tessera dove si trovano =================
  // navi() (operaio-laguna.js) mette le barche di un canale nella tessera dove il canale comincia, lungo tutto il canale: sul Canal Grande, che è
  // una via sola di quattro chilometri, a Rialto ne passavano solo finché restava caricata la tessera di piazzale Roma. Qui ogni tessera tiene,
  // fra quelle, solo le barche che partono dentro di lei, e per i canali che arrivano da fuori mette quelle del proprio tratto, con la stessa
  // cadenza e gli stessi generi. Nei rii stretti, a senso unico, il senso è lo stesso in tutte le tessere (lo decide la via, non il suo indice).
  const viaDi = new Map(V.map(v => [v.o, v])), senso = v => (v.p[v.n * 2 - 2] - v.p[0]) + 0.37 * (v.p[v.n * 2 - 1] - v.p[1]) >= 0 ? 1 : -1 /* verso est (un poco sud): lo stesso di sensoRio in vita.js. Tirato a sorte, un incrocio di rii su quattro restava senza uscita */, restano = [], barche = [];
  { const c = vie.corse ?? [];
    for (let k = 0; k + 5 < c.length; k += 6) { const v = c[k + 4] >= 10 ? viaDi.get(c[k]) : null; let vel = c[k + 2];
      if (v) { const p = puntoDi(v, c[k + 1]); if (!qui(p[0], p[1])) continue; if (v.larga < 8) vel = Math.abs(vel) * senso(v); }
      restano.push(c[k], c[k + 1], vel, c[k + 3], c[k + 4], c[k + 5]); } }
  for (const v of V) { if (v.cl !== 6 || v.lungo <= 25 || qui(v.p[0], v.p[1])) continue;
    const larga = v.larga, grande = larga >= 25, medio = larga >= 7, passo = (grande ? 85 : medio ? 110 : 150) * (poca ? 2 : 1);
    for (const verso of larga < 8 ? [senso(v)] : [1, -1]) for (let d = rnd() * passo; d < v.lungo; d += passo * (0.5 + rnd())) {
      const caso = rnd(), sorteV = rnd(), tinta = intero(96), p = puntoDi(v, d); if (!qui(p[0], p[1])) continue;
      let genere = grande ? (caso < 0.26 ? 11 : caso < 0.5 ? 12 : caso < 0.7 ? 13 : caso < 0.86 && larga < 90 ? 10 : 14) : medio ? (caso < 0.45 ? 10 : caso < 0.65 ? 14 : caso < 0.85 ? 13 : 12) : caso < 0.62 ? 10 : caso < 0.9 ? 14 : 13;
      if (genere === 13 && larga < 4.6) genere = 14; if (genere === 12 && larga < 4.6) genere = 10;
      let vel = genere === 10 ? 1.0 + sorteV * 0.5 : genere === 11 ? 3.2 + sorteV * 1.2 : genere === 12 ? 3 + sorteV * 2.2 : genere === 13 ? 2 + sorteV * 1.2 : 1.8 + sorteV * 1.6; if (!medio) vel = Math.min(vel, 2.2);
      barche.push(v.o, d, verso * vel, larga < 8 ? Math.max(0, Math.min(larga * 0.22, larga / 2 - 1)) : Math.min(grande ? 9 : 5, larga * 0.23), genere, tinta); /* la stessa corsia di corsiaBarca in vita.js */ } }

  // ================= 7. i turisti davanti ai luoghi famosi =================
  // Chi fotografa il monumento, chi si fa fotografare col monumento alle spalle, la guida col suo gruppo, chi lo indica a chi gli sta accanto.
  // I posti si sorteggiano attorno a ogni luogo con un seme suo, uguale in tutte le tessere: ogni tessera tiene quelli che le cadono dentro,
  // se lì c'è spazio aperto e la vista verso il luogo è libera per una quindicina di metri.
  // nelle piazze rifatte a mano la gente generica non c'è (libero è falso): i turisti sì, dove la mappa dice che il selciato è libero
  const posto = (x, z) => libero(x, z) || liberoPerTuristi(x, z), sta = (x, z) => qui(x, z) && posto(x, z) && terra(x, z) && muri(x, z, 0.6) >= 0.6;
  for (let q = 0; q < LUOGHI_FOTO.length; q++) { const [lx, lz, r0, r1, quanti] = LUOGHI_FOTO[q];
    if (lx + r1 < ox || lx - r1 > ox + LATO || lz + r1 < oz || lz - r1 > oz + LATO) continue;
    let sl = (Math.imul(q + 1, 2654435761) + 12345) >>> 0; const caso = () => { sl = (Math.imul(sl, 1664525) + 1013904223) >>> 0; return sl / 4294967296; };
    for (let k = 0, prove = quanti * (poca ? 2 : 6); k < prove; k++) { const g = caso() * 6.2832, r = r0 + (r1 - r0) * Math.sqrt(caso()), x = lx + Math.cos(g) * r, z = lz + Math.sin(g) * r, tipo = caso();
      if (!qui(x, z) || !posto(x, z) || !terra(x, z) || muri(x, z, 3) < 3 || daiPassi(x, z) < 1.2 || !daOmbrelloni(x, z, 3) || !sgombroDa(x, z, 2.4)) continue;
      const vx = (lx - x) / r, vz = (lz - z) / r, tx = -vz, tz = vx; let vista = true; /* v: verso il luogo; t: di traverso */
      for (let d = 2; d <= Math.min(16, r - 4); d += 2) { const px = x + vx * d, pz = z + vz * d; if (qui(px, pz) && ((!terra(px, pz) && !acqua(px, pz)) || muri(px, pz, 0.8) < 0.8)) { vista = false; break; } }
      if (!vista) continue; const y = quota(x, z); nuovoGruppo();
      if (tipo < 0.4) { // la foto ricordo: uno o due in posa col luogo alle spalle, e chi li fotografa due o tre metri più in là
        const d = 2.5 + rnd2() * 1.3, fx = x - vx * d, fz = z - vz * d, due = rnd2() < 0.45;
        if (sta(fx, fz)) { persona(fx, quota(fx, fz), fz, vx, vz, 1);
          if (due && sta(x + tx * 0.56, z + tz * 0.56)) { persona(x - tx * 0.05, y, z - tz * 0.05, -vx, -vz, 12); persona(x + tx * 0.56, quota(x + tx * 0.56, z + tz * 0.56), z + tz * 0.56, -vx, -vz, rnd2() < 0.4 ? 3 : 12); }
          else persona(x, y, z, -vx, -vz, rnd2() < 0.35 ? 3 : 12); }
        else persona(x, y, z, vx, vz, 1);
      } else if (tipo < 0.66) persona(x, y, z, vx + tx * (rnd2() - 0.5) * 0.3, vz + tz * (rnd2() - 0.5) * 0.3, fra(1, 0.7, 2, 0.3)); // da solo: fotografa o guarda
      else if (tipo < 0.84) { // la guida, col luogo alle spalle, e il gruppo ad arco davanti a lei
        persona(x, y, z, -vx, -vz, 4);
        for (let p = 0, n = 4 + Math.floor(rnd2() * 4); p < n; p++) { const a = (p / (n - 1) - 0.5) * 2.1 + (rnd2() - 0.5) * 0.16, rr = 2.1 + rnd2() * 0.9 + (p % 2) * 0.55, px = x - (vx * Math.cos(a) - tx * Math.sin(a)) * rr, pz = z - (vz * Math.cos(a) - tz * Math.sin(a)) * rr;
          if (sta(px, pz)) persona(px, quota(px, pz), pz, x - px, z - pz, fra(11, 0.56, 1, 0.2, 2, 0.14, 12, 0.1)); }
      } else if (sta(x + tx * 0.6, z + tz * 0.6)) { persona(x, y, z, vz - vx * 0.35, -vx - vz * 0.35, 4); persona(x + tx * 0.6, quota(x + tx * 0.6, z + tz * 0.6), z + tz * 0.6, vx - tx * 0.12, vz - tz * 0.12, fra(2, 0.6, 1, 0.4)); } // in due: uno indica (il gesto va verso la sua destra: sta di fianco al luogo), l'altro guarda
      else persona(x, y, z, vx, vz, 2);
      ingombri.push([x, z, 2.6]); } }

  // ================= si chiude: gli elenchi di prima più quelli nuovi =================
  const unisce = (prima, dopo) => { const a = new Float32Array((prima?.length ?? 0) + dopo.length); if (prima?.length) a.set(prima); a.set(dopo, prima?.length ?? 0); return a; };
  // la gente in più, un gruppo dopo l'altro in ordine sparso: i primi (un terzo) sono quelli che restano anche di sera
  const quantiPrima = (vie.gente?.length ?? 0) / 5, inPiu = gente.length / 5, sorte = []; for (let k = 0; k <= gruppo; k++) sorte.push(rnd());
  const ordine = [...gruppoDi.keys()].sort((a, b) => sorte[gruppoDi[a]] - sorte[gruppoDi[b]] || a - b), sparsa = []; let diSera = 0;
  const azioniTutte = new Uint8Array(quantiPrima + inPiu); /* una per persona ferma, nell'ordine di vie.gente: quelle di prima restano a zero */
  for (const k of ordine) { azioniTutte[quantiPrima + sparsa.length / 5] = azioni[k]; for (let q = 0; q < 5; q++) sparsa.push(gente[k * 5 + q]); if (sorte[gruppoDi[k]] < 0.34) diSera++; }
  vie.azioni = azioniTutte;
  vie.corse = unisce(unisce(restano, barche), corse); vie.gente = unisce(vie.gente, sparsa); vie.piccioni = unisce(vie.piccioni, piccioni);
  vie.approdi = new Float32Array(approdi); vie.posatoi = new Float32Array(posatoi); vie.voli = new Float32Array(voli); vie.banchi = new Float32Array(banchiFatti.flat());
  vie.coseP = new Float32Array(M.pos); vie.coseN = new Float32Array(M.nor); vie.coseC = new Float32Array(M.col); vie.coseM = new Float32Array(M.moto);
  const ind = new Uint32Array(M.base.length + M.fini.length); ind.set(M.base); ind.set(M.fini, M.base.length); vie.coseI = ind;
  vie.aloniP = new Float32Array(A.pos); vie.aloniC = new Float32Array(A.col); vie.aloniI = new Uint32Array(A.ind);
  // di sera resta la gente di prima e un terzo di quella in più; da lontano si disegna solo la prima parte degli indici
  // ---- quanto posto c'è ai lati di ogni via dove si cammina, oltre la sua larghezza: in un campo o su una riva la gente non sta
  // in riga sull'asse ma si sparge (vita.js, sparso). Ogni due metri, per parte: (via, quanti, passo, poi sinistra e destra in metri).
  // Ai capi della via vale zero e cresce piano, così nessuno scarta di colpo né salta quando svolta.
  { const occupati = new Set(), segna = (x, z, r) => { for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) occupati.add(i * 65536 + j); };
    for (let k = 0; k < vie.gente.length; k += 5) segna(vie.gente[k], vie.gente[k + 2], 0.8);
    for (let k = 0; k < (vie.arredi?.length ?? 0); k += 5) segna(vie.arredi[k], vie.arredi[k + 2], 0.9);
    for (let k = 0; k < (vie.fontane?.length ?? 0); k += 4) segna(vie.fontane[k], vie.fontane[k + 2], 1.6);
    for (let k = 0; k < (vie.lampioni?.length ?? 0); k += 4) segna(vie.lampioni[k], vie.lampioni[k + 2], 0.4);
    for (let k = 0; k < ombrelloni.length; k += 5) segna(ombrelloni[k], ombrelloni[k + 2], 1.7);
    for (const g of ingombri) segna(g[0], g[1], g[2] + 0.5);
    for (const b of banchiFatti) segna(b[0], b[1], 2.2);
    const buono = (x, z) => qui(x, z) && terra(x, z) && !occupati.has(Math.floor(x) * 65536 + Math.floor(z)) && (libero(x, z) || liberoPerTuristi(x, z)) && muri(x, z, 0.7) >= 0.65; /* nelle piazze rifatte a mano vale la mappa del selciato libero */
    const PASSO = 2, FINO = 9, larghi = [];
    for (const v of V) { if ((v.cl !== 3 && v.cl !== 4) || v.ponte || v.lungo < 14) continue;
      const n = Math.floor(v.lungo / PASSO) + 1, m = Math.max(0, v.larga / 2 - 0.38), L = new Float32Array(n * 2); let qualcosa = false;
      for (let i = 1; i < n - 1; i++) { const p = puntoDi(v, i * PASSO); if (!qui(p[0], p[1])) { L[i * 2] = L[i * 2 + 1] = -1; continue; } /* fuori dalla tessera: non si sa (lo dice la tessera vicina, e la pagina fonde) */ if (!terra(p[0], p[1])) continue;
        for (let lato = 0; lato < 2; lato++) { const sx = lato ? 1 : -1; let fin = 0;
          for (let d = m + 0.6; d <= m + FINO; d += 0.6) { const x = p[0] - p[3] * d * sx, z = p[1] + p[2] * d * sx; if (!buono(x, z) || !terra(x - p[3] * 0.7 * sx, z + p[2] * 0.7 * sx)) break; fin = d - m; }
          L[i * 2 + lato] = Math.max(0, fin - 0.3); } }
      for (let lato = 0; lato < 2; lato++) { const r = new Float32Array(n);
        const noto = j => { const q = L[j * 2 + lato]; return q < 0 ? 99 : q; };
        for (let i = 1; i < n - 1; i++) r[i] = L[i * 2 + lato] < 0 ? -1 : Math.min(noto(i - 1), noto(i), noto(i + 1)); /* uno spigolo fra due campioni non si taglia */
        for (let i = 1; i < n; i++) if (r[i] >= 0 && r[i - 1] >= 0) r[i] = Math.min(r[i], r[i - 1] + 0.3 * PASSO);
        for (let i = n - 2; i >= 0; i--) if (r[i] >= 0 && r[i + 1] >= 0) r[i] = Math.min(r[i], r[i + 1] + 0.3 * PASSO);
        for (let i = 0; i < n; i++) { L[i * 2 + lato] = r[i]; if (r[i] > 0.4) qualcosa = true; } }
      if (qualcosa) { larghi.push(v.o, n, PASSO); for (let i = 0; i < n * 2; i++) larghi.push(L[i]); } }
    vie.larghi = new Float32Array(larghi); }
  vie.conti = new Float32Array([quantiPrima + diSera, M.base.length, quantiFili, banchiFatti.length, inPiu, corse.length / 6, quanteLanterne, quantiLampioni, piccioni.length / 5]);
  return vie;
}
