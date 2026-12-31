// Il pavimento della Piazzetta, del Molo, dei portici e del cortile del Palazzo Ducale (trachite a corsi e liste di pietra d'Istria), e
// dove si passa a piedi sotto il Palazzo Ducale (3), la Libreria Marciana (4) e le Prigioni Nuove (20): i portici,
// e i muri contro cui lì sotto si urta (il fondo, le testate chiuse, le colonne e i pilastri).
// Le misure ripetono quelle di ducale.js: linee di facciata, profondità dei portici, passo delle colonne. Chi cambia là cambi anche qui.
// Gira dentro gli operai: niente three, niente DOM.

// una facciata: chi cammina da a verso b ha il fuori alla sua destra; s corre lungo il muro, d in fuori
function facciata(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  return { L, s: (x, z) => (x - a[0]) * ux + (z - a[1]) * uz, d: (x, z) => (x - a[0]) * nx + (z - a[1]) * nz, p: (s, d) => [a[0] + ux * s + nx * d, a[1] + uz * s + nz * d] };
}
const cm = v => Math.round(v * 100) / 100;
// un muro da (s0, d0) a (s1, d1) nel telaio di una facciata, a pezzi di venti metri al più
function muro(lista, F, s0, d0, s1, d1) {
  const n = Math.max(1, Math.ceil(Math.hypot(s1 - s0, d1 - d0) / 20));
  for (let k = 0; k < n; k++) { const a = F.p(s0 + (s1 - s0) * k / n, d0 + (d1 - d0) * k / n), b = F.p(s0 + (s1 - s0) * (k + 1) / n, d0 + (d1 - d0) * (k + 1) / n); lista.push([cm(a[0]), cm(a[1]), cm(b[0]), cm(b[1])]); }
}
// un pilastro o una colonna: un rettangolo di quattro muri
function pilastro(lista, F, s0, s1, d0, d1) { muro(lista, F, s0, d0, s1, d0); muro(lista, F, s1, d0, s1, d1); muro(lista, F, s1, d1, s0, d1); muro(lista, F, s0, d1, s0, d0); }

// quanto la striscia di un portico sporge in fuori dalla linea di facciata: così vale anche sul muro dell'impronta
const FUORI = 0.5;

// ---------- il Palazzo Ducale ----------
// Il portico gira lungo il Molo (17 archi) e lungo la Piazzetta (18 archi), profondo cinque metri; in testa, verso la Porta della Carta,
// si apre con l'arco del risvolto. Verso il Ponte della Paglia è chiuso dal muro sul rio.
const NW = [97.6, -19], SW = [118.4, 55.5], SE = [189.3, 35.4], A2 = [102.9, -20.5], FONDO_PORTICO = 5.0;
const fS = facciata(SW, SE), fO = facciata(NW, SW), fN = facciata(A2, NW);
function sottoIlPalazzo(x, z) {
  let s = fS.s(x, z), d = fS.d(x, z);
  if (d > -FONDO_PORTICO && d <= FUORI && s >= -FUORI && s <= fS.L - 0.35) return true;
  s = fO.s(x, z); d = fO.d(x, z);
  if (d > -FONDO_PORTICO && d <= FUORI && s >= 0.3 && s <= fO.L + FUORI) return true;
  return s >= -FUORI && s < 0.3 && d >= -4.85 && d <= -0.15;
}
function muriDelPalazzo() {
  const m = [];
  // il fondo dei due bracci, che si incontrano allo spigolo interno
  muro(m, fS, FONDO_PORTICO, -FONDO_PORTICO, fS.L, -FONDO_PORTICO); muro(m, fO, 0, -FONDO_PORTICO, fO.L - FONDO_PORTICO, -FONDO_PORTICO);
  // le colonne tozze: una per imposta d'arco, più grosse quelle d'angolo; sulla Piazzetta l'ultima è quella d'angolo del Molo
  const colonne = (F, archi, ultima) => { const passo = F.L / archi;
    for (let k = 0; k <= archi - (ultima ? 0 : 1); k++) { const s = Math.min(F.L - 0.62, Math.max(0.62, k * passo)), r = (k === 0 || k === archi ? 1.2 : 1) * 0.46; pilastro(m, F, s - r, s + r, -0.55 - r, -0.55 + r); } };
  colonne(fS, 17, true); colonne(fO, 18, false);
  // il pilastro del risvolto, contro la Porta della Carta
  pilastro(m, fN, 0, 0.62, -1.15, 0);
  return m;
}

// ---------- la Libreria Marciana ----------
// Il portico corre lungo la Piazzetta (21 arcate), profondo cinque metri dietro i pilastri; alle due testate si entra dalla prima arcata,
// verso la Piazza e verso il Molo. Le altre arcate delle testate sono cieche; la Zecca è chiusa.
const NE = [53.9, 8.4], SEL = [84.4, 86.7], NO = [41.7, 12.9], SOZ = [46.7, 101.8], FONDO_LIBRERIA = 5.0, TESTATA = 13.0;
const lE = facciata(SEL, NE), lN = facciata(NE, NO), lS = facciata(SOZ, SEL);
// il vano di un'arcata è largo 2,5 m su una campata di 4: il pilastro prende 0,75 m per parte
const passoN = lN.L / 3, mezzoN = 0.75 * passoN / 4, passoS = TESTATA / 3, mezzoS = 0.75 * passoS / 4;
function sottoLaLibreria(x, z) {
  let s = lE.s(x, z), d = lE.d(x, z);
  if (d > -FONDO_LIBRERIA && d <= FUORI && s >= 0.3 && s <= lE.L - 0.3) return true;
  s = lN.s(x, z); d = lN.d(x, z);
  if (d >= -1.3 && d <= FUORI && s >= mezzoN && s <= passoN - mezzoN) return true;
  s = lS.s(x, z); d = lS.d(x, z);
  return d >= -1.3 && d <= FUORI && s >= lS.L - passoS + mezzoS && s <= lS.L - mezzoS;
}
function muriDellaLibreria() {
  const m = [], passo = lE.L / 21, mezzo = 0.75 * passo / 4;
  muro(m, lE, 0, -FONDO_LIBRERIA, lE.L, -FONDO_LIBRERIA);
  // i pilastri delle arcate sulla Piazzetta
  for (let k = 0; k <= 21; k++) pilastro(m, lE, Math.max(0, k * passo - mezzo), Math.min(lE.L, k * passo + mezzo), -1.2, 0);
  // i pilastri delle due testate, ai lati dell'arcata da cui si entra
  pilastro(m, lN, 0, mezzoN, -1.2, 0); pilastro(m, lN, passoN - mezzoN, passoN + mezzoN, -1.2, 0);
  pilastro(m, lS, lS.L - mezzoS, lS.L, -1.2, 0); pilastro(m, lS, lS.L - passoS - mezzoS, lS.L - passoS + mezzoS, -1.2, 0);
  return m;
}

// ---------- le Prigioni Nuove ----------
// Le sette arcate sulla riva sono un portico vero, profondo fino al muro di fondo a 4,5 m; le due testate sono chiuse.
const PA = [201.1, 32.1], PB = [233.3, 25], FONDO_PRIGIONI = 4.5;
const fP = facciata(PA, PB);
function sottoLePrigioni(x, z) { const s = fP.s(x, z), d = fP.d(x, z); return d > -FONDO_PRIGIONI && d <= FUORI && s >= 0.3 && s <= fP.L - 0.3; }
function muriDellePrigioni() {
  const m = [], passo = fP.L / 7, mezzo = 0.75 * passo / 4;
  // il fondo arriva ai due muri di testata, che non sono proprio in squadra con la facciata
  muro(m, fP, -0.2, -FONDO_PRIGIONI, fP.L + 0.15, -FONDO_PRIGIONI);
  for (let k = 0; k <= 7; k++) pilastro(m, fP, Math.max(0, k * passo - mezzo), Math.min(fP.L, k * passo + mezzo), -1.1, -0.2);
  return m;
}

// vero dove sotto uno dei tre edifici si passa a piedi
function aperto(x, z) { return sottoIlPalazzo(x, z) || sottoLaLibreria(x, z) || sottoLePrigioni(x, z); }

// ---------- il pavimento ----------
// Si dipinge dopo piazza-suolo.js (che stende la trachite su piazza, Piazzetta e Molo) e qui se ne rifanno tre pezzi guardando il vero:
// la Piazzetta coi due tappeti a greca in asse con le due colonne, il Molo liscio con l'orlo bianco della riva, il cortile del Palazzo.
const TRACHITE = '#a2a09b', ISTRIA = '#e8e5db';
// la Piazzetta fra la Libreria e il Palazzo, dall'angolo della Libreria fino alla linea del Molo
const PIAZZETTA = [[53, 8.8], [99, -19.5], [116.5, 44.4], [119.5, 54.6], [83.6, 87]];
const MOLO = [[84.4, 86.7], [118.4, 55.5], [189.6, 34.6], [194.5, 58.5], [192.5, 64], [116.5, 93.5], [52.5, 119], [45.5, 102.6]];
const CORTILE = [[115.3, -22.8], [128.3, 25.3], [161.9, 15.6], [152.2, -20.9], [148.7, -32.6], [135, -27.2], [127.3, -25]];
// l'orlo della riva del Molo, com'è nelle tessere (coi suoi denti)
const RIVA_MOLO = [[191.7, 62.4], [116.1, 91], [116.7, 92.7], [92.6, 101.5], [92, 99.9], [82.1, 103.8], [82.7, 105.4], [78.3, 107.1], [77.7, 105.6], [68.8, 109.1], [69.4, 110.6], [64.7, 112.4], [64.1, 110.9], [56.6, 113.9], [57, 115], [52.4, 116.9]];
// i telai: lungo la Libreria (dall'angolo verso il Molo), lungo la riva (da ponente a levante), lungo l'ala di ponente del cortile
const T_LIBRERIA = { o: [53.9, 8.4], a: [0.363, 0.932] }, T_RIVA = { o: [52.4, 116.9], a: [0.931, -0.364] }, T_CORTILE = { o: [115.3, -22.8], a: [0.261, 0.966] };
function sentiero(...zone) { const p = new Path2D(); for (const P of zone) { p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); } return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// mette la tela nel telaio di una zona: x lungo l'asse, y di traverso
function telaio(c, t) { c.transform(t.a[0], t.a[1], -t.a[1], t.a[0], t.o[0], t.o[1]); }
// il fondo di una zona: la trachite, le lastre un po' diverse l'una dall'altra e i giunti dei corsi, di traverso all'asse del telaio
function corsi(c, t, zona, a0, a1, b0, b1, fine, giunti, seme) {
  c.save(); c.clip(sentiero(zona)); c.fillStyle = TRACHITE; c.fill(sentiero(zona)); telaio(c, t);
  if (fine) { for (let i = Math.floor(a0 / 1.25); i < a1 / 1.25; i++) for (let j = Math.floor(b0 / 3.5) - 1; j < b1 / 3.5; j++) { const q = caso(i + seme, j + 77); c.fillStyle = q < 0.5 ? `rgba(60,58,54,${(0.5 - q) * 0.16})` : `rgba(255,255,250,${(q - 0.5) * 0.12})`; c.fillRect(i * 1.25, j * 3.5 + caso(i, seme) * 3.5, 1.25, 3.5); }
    c.strokeStyle = 'rgba(66,63,58,.2)'; c.lineWidth = giunti; c.beginPath(); for (let a = Math.ceil(a0 / 1.25) * 1.25; a < a1; a += 1.25) { c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke(); }
  c.restore();
}
// un tappeto della Piazzetta: la cornice doppia di pietra d'Istria e, dentro, la greca
function tappeto(c, a0, a1, b0, b1, tratto) {
  c.strokeStyle = ISTRIA; c.lineJoin = 'miter'; c.lineCap = 'butt';
  c.fillStyle = 'rgba(255,255,250,.05)'; c.fillRect(a0, b0, a1 - a0, b1 - b0);
  c.lineWidth = tratto; c.strokeRect(a0, b0, a1 - a0, b1 - b0); c.lineWidth = tratto * 0.6; c.strokeRect(a0 + 1.1, b0 + 1.1, a1 - a0 - 2.2, b1 - b0 - 2.2);
  const n = Math.max(2, Math.round((a1 - a0 - 5) / 6.2)), passo = (a1 - a0 - 5) / n, y0 = b0 + 2.5, y1 = b1 - 2.5, ym = (y0 + y1) / 2;
  c.lineWidth = tratto; c.beginPath();
  for (let k = 0; k < n; k++) { const x = a0 + 2.5 + k * passo, su = k % 2 === 0, ya = su ? y0 : y1, yb = su ? y1 : y0;
    if (k === 0) c.moveTo(x, ya); c.lineTo(x, yb); c.lineTo(x + passo, yb); if (k === n - 1) c.lineTo(x + passo, ya); }
  c.stroke();
  // nel cavo di ogni dente una lastra chiara, quadra
  for (let k = 0; k < n; k++) { const x = a0 + 2.5 + (k + 0.5) * passo, y = k % 2 === 0 ? ym - 1.1 : ym + 1.1, q = 0.85; c.lineWidth = tratto * 0.7; c.strokeRect(x - q, y - q, 2 * q, 2 * q); }
}
function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), lista = w => Math.max(w, 1.7 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // ---- la Piazzetta ----
  corsi(c, T_LIBRERIA, PIAZZETTA, -12, 92, -66, 6, fine, giunto, 300);
  c.save(); c.clip(sentiero(PIAZZETTA)); telaio(c, T_LIBRERIA);
  // i due tappeti, ciascuno in asse con una colonna (San Todaro a 8 m dalla Libreria, il leone a 29)
  tappeto(c, 6, 71, -13.3, -2.9, lista(0.5)); tappeto(c, 6, 71, -34.3, -23.9, lista(0.5));
  // la lista di traverso davanti alle colonne, il giro bianco attorno alle due gradinate e la lista lungo la Libreria
  c.strokeStyle = ISTRIA; c.lineWidth = lista(0.5); c.beginPath(); c.moveTo(74.2, -46); c.lineTo(74.2, 0.4); c.moveTo(-2, 0.45); c.lineTo(86, 0.45); c.stroke();
  for (const [a, b] of [[79.6, -8.1], [80.0, -29.1]]) { c.beginPath(); c.arc(a, b, 4.0, 0, 6.2832); c.stroke(); }
  c.restore();
  // ---- il Molo ----
  corsi(c, T_RIVA, MOLO, -12, 156, -70, 8, fine, giunto, 500);
  c.save(); c.clip(sentiero(MOLO));
  // l'orlo di pietra d'Istria lungo la riva (largo un metro, di qua dall'acqua) e una lista più dentro, sulla linea dei lampioni
  c.strokeStyle = ISTRIA; c.lineWidth = 2.2; c.beginPath(); RIVA_MOLO.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke();
  c.strokeStyle = 'rgba(66,63,58,.3)'; c.lineWidth = lista(0.08); c.beginPath(); RIVA_MOLO.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0] - 0.39, p[1] - 1.03)); c.stroke();
  c.save(); telaio(c, T_RIVA); c.strokeStyle = ISTRIA; c.lineWidth = lista(0.4); c.beginPath(); c.moveTo(-10, -5.6); c.lineTo(152, -5.6); c.stroke(); c.restore();
  c.restore();
  // ---- sotto i portici del Palazzo e lungo le sue due facciate: la lista bianca al piede delle colonne e una per campata ----
  c.save(); c.strokeStyle = ISTRIA;
  for (const [F, archi] of [[fS, 17], [fO, 18]]) { const P = (s, d) => F.p(s, d), linea = (s0, d0, s1, d1) => { const a = P(s0, d0), b = P(s1, d1); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); };
    c.fillStyle = 'rgba(255,255,250,.08)'; c.beginPath(); for (const [s, d] of [[0, 0.4], [F.L, 0.4], [F.L, -FONDO_PORTICO], [0, -FONDO_PORTICO]]) { const p = P(s, d); c.lineTo(p[0], p[1]); } c.closePath(); c.fill();
    c.lineWidth = lista(0.55); c.beginPath(); linea(-0.3, 0.42, F.L + 0.3, 0.42); c.stroke();
    c.lineWidth = lista(0.3); c.beginPath(); for (let k = 1; k < archi; k++) linea(k * F.L / archi, 0.4, k * F.L / archi, -FONDO_PORTICO); c.stroke(); }
  c.restore();
  // ---- il cortile: trachite, la cornice bianca tutt'attorno e le liste che lo spartiscono in riquadri ----
  corsi(c, T_CORTILE, CORTILE, -14, 62, -46, 4, fine, giunto, 700);
  c.save(); c.clip(sentiero(CORTILE)); c.strokeStyle = ISTRIA; c.lineWidth = 4.4; c.stroke(sentiero(CORTILE)); c.strokeStyle = TRACHITE; c.lineWidth = 3.4; c.stroke(sentiero(CORTILE));
  telaio(c, T_CORTILE); c.strokeStyle = ISTRIA; c.lineWidth = lista(0.4); c.beginPath();
  for (let b = -7.5; b > -44; b -= 6.2) { c.moveTo(-14, b); c.lineTo(62, b); } for (let a = 2; a < 60; a += 9.3) { c.moveTo(a, 4); c.lineTo(a, -46); } c.stroke();
  c.restore();
  c.restore();
}

export default { x0: 28, x1: 236, z0: -106, z1: 121, dipingi, aperto, muri: { 3: muriDelPalazzo(), 4: muriDellaLibreria(), 20: muriDellePrigioni() } };
