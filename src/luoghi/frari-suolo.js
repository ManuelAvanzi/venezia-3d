// Il pavimento attorno ai Frari: il Campo dei Frari davanti alla facciata e lungo il fianco, la corte a tramontana della facciata, la
// salizada che gira dietro il campanile e Campo San Rocco, fra le absidi, la chiesa di San Rocco e la Scuola Grande.
// Masegni di trachite grigia a corsi, con le liste di pietra d'Istria: quella che segue la facciata e quella lungo il fianco, il tappeto
// davanti al portale, il riquadro della vera da pozzo, l'orlo della riva sul rio, il tappeto ai piedi delle colonne della Scuola.
// Le misure ripetono quelle di frari.js: chi cambia là cambi qui. Gira dentro gli operai: niente three, niente DOM.

const TRACHITE = '#a3a19b', ISTRIA = '#e9e6dc', PRATO = '#a3b780';

// i due telai, gli stessi di frari.js. Chiesa: origine al piede della facciata sull'asse, x verso le absidi, y di traverso (negativo verso
// il campo, positivo verso il convento). Scuola: origine allo spigolo di levante della facciata, x lungo la facciata, y in fuori sul campo
const CHIESA = { o: [-906.5, -353.2], a: [-0.7521, 0.6591] };
const SCUOLA = { o: [-1008.8, -293.5], a: [-0.8618, -0.5073] };
const locale = (t, x, z) => { const dx = x - t.o[0], dz = z - t.o[1]; return [dx * t.a[0] + dz * t.a[1], -dx * t.a[1] + dz * t.a[0]]; };
const mondo = (t, x, y) => [t.o[0] + x * t.a[0] - y * t.a[1], t.o[1] + x * t.a[1] + y * t.a[0]];

// tutto il selciato, in metri di mondo: gira sotto le case che lo chiudono (lo coprono loro) e in mezzo al rio (l'acqua lo ritaglia da
// sé); dove una calle se ne va, il bordo la taglia di netto alla bocca
const CAMPI = [[-936.4, -372.3], [-907.5, -383.8], [-905.4, -376.9], [-893.5, -375.8], [-891.2, -375], [-890, -367.3], [-881.5, -356], [-869.5, -341.5],
  [-871.2, -335.8], [-891.3, -306.9], [-895, -304.6], [-901.8, -302.5], [-913.3, -310], [-922.9, -294.9], [-929.2, -283.8], [-936.2, -274.5],
  [-938.2, -270], [-943.6, -264.5], [-947.1, -265], [-1005.9, -289.1], [-1008.2, -292.4], [-1035.9, -307.1], [-1039.5, -312.1], [-1028.2, -312.7],
  [-1016.4, -324.5], [-1007, -317.7], [-1001.8, -323.2], [-997.7, -327.3], [-991.8, -328.2], [-978.2, -317.7], [-958.2, -321.2], [-923.8, -357.2]];
// la riva del rio dei Frari, col rientro della gradinata d'acqua accanto al ponte: lungo questa linea corre l'orlo di pietra chiara
const RIVA = [[-894.2, -374.3], [-893.6, -372.5], [-896.7, -371.3], [-893.2, -362.9], [-890.3, -364.1], [-887.8, -358.9], [-885.6, -355.3], [-879.6, -348.7], [-872.8, -340.7], [-872.4, -339.9]];
// la lista davanti alla chiesa di San Rocco, a due passi e mezzo dalla sua facciata
const SAN_ROCCO = [[-1025.7, -308.1], [-1013.7, -321.2]];

// nel telaio della chiesa: dove finiscono i corsi del Campo dei Frari e cominciano quelli di Campo San Rocco, la vera da pozzo, il
// giardinetto chiuso fra l'abside maggiore e quella della sagrestia
const CAMBIO = 72, POZZO = [13.5, -30], GIARDINO = [[88.5, 8], [96, 8], [96, 26], [88.5, 26]];
// di là dal cambio, in metri di mondo: la parte di selciato che prende i corsi della Scuola
const DI_LA = [mondo(CHIESA, CAMBIO, -90), mondo(CHIESA, CAMBIO + 90, -90), mondo(CHIESA, CAMBIO + 90, 90), mondo(CHIESA, CAMBIO, 90)];
// i lampioni di frari.js, in metri di mondo
const LAMPIONI = [[-894.6, -354.2], [-904.1, -365.1], [-883, -344.6], [-897.6, -336.2], [-911.2, -324.4], [-926.3, -299.9], [-937.7, -288.6], [-991.9, -294.3], [-997.7, -302.5], [-1008.6, -310.8], [-1005.95, -297.15], [-1021.85, -306.5]];
// i piedi delle colonne della Scuola, lungo la facciata
const COLONNE = [-0.6, 5.35, 12, 17.85, 23.6, 29.4];

function sentiero(P) { const p = new Path2D(); p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// mette la tela nel telaio di una zona: x lungo l'asse, y di traverso
function telaio(c, t) { c.transform(t.a[0], t.a[1], -t.a[1], t.a[0], t.o[0], t.o[1]); }
function linea(c, P) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.stroke(); }

// i corsi dei masegni dentro un rettangolo del telaio: file larghe 1,25 m di traverso all'asse, lastre un po' diverse l'una dall'altra
function corsi(c, a0, a1, b0, b1, giunto, seme) {
  c.save(); c.beginPath(); c.rect(a0, b0, a1 - a0, b1 - b0); c.clip();
  for (let i = Math.floor(a0 / 1.25); i < a1 / 1.25; i++) for (let j = Math.floor(b0 / 3.5) - 1; j < b1 / 3.5; j++) { const q = caso(i + seme, j + 77); c.fillStyle = q < 0.5 ? `rgba(60,58,54,${(0.5 - q) * 0.16})` : `rgba(255,255,250,${(q - 0.5) * 0.12})`; c.fillRect(i * 1.25, j * 3.5 + caso(i, seme) * 3.5, 1.25, 3.5); }
  c.strokeStyle = 'rgba(66,63,58,.2)'; c.lineWidth = giunto; c.beginPath(); for (let a = Math.ceil(a0 / 1.25) * 1.25; a < a1; a += 1.25) { c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke();
  c.restore();
}

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.45, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // il fondo di trachite; da qui in poi niente esce dal selciato
  const tutto = sentiero(CAMPI); c.fillStyle = TRACHITE; c.fill(tutto); c.clip(tutto);

  // ---- il Campo dei Frari, la corte e la salizada fin dietro il campanile, nel telaio della chiesa
  c.save(); telaio(c, CHIESA);
  if (fine) corsi(c, -45, CAMBIO, -62, 44, giunto, 300);
  // il tappeto davanti al portale, un filo più chiaro
  c.fillStyle = 'rgba(255,255,250,.07)'; c.fillRect(-9.6, -7.15, 6.4, 14.5);
  c.strokeStyle = ISTRIA; c.lineWidth = tratto;
  // la lista che segue la facciata e quella lungo il fianco, fino alla cappella accanto al campanile
  linea(c, [[-3.2, 17], [-3.2, -41.4]]); linea(c, [[-3.2, -18.6], [40.5, -18.6]]);
  // il tappeto del portale: le due liste in asse con le lesene e quella che lo chiude verso il rio
  linea(c, [[-3.2, -7.15], [-9.6, -7.15], [-9.6, 7.35], [-3.2, 7.35]]);
  // il campo lungo il fianco: le liste di traverso e quella di fondo, che fanno il riquadro della vera da pozzo
  for (const x of [4.5, 22.5, 40.5]) linea(c, [[x, -18.6], [x, -62]]);
  linea(c, [[-3.2, -41.4], [40.5, -41.4]]);
  // la vera da pozzo: il riquadro, le quattro liste che lo legano al campo, la pedana
  c.strokeRect(POZZO[0] - 3.2, POZZO[1] - 3.2, 6.4, 6.4);
  linea(c, [[4.5, POZZO[1]], [POZZO[0] - 3.2, POZZO[1]]]); linea(c, [[POZZO[0] + 3.2, POZZO[1]], [22.5, POZZO[1]]]);
  linea(c, [[POZZO[0], -18.6], [POZZO[0], POZZO[1] - 3.2]]); linea(c, [[POZZO[0], POZZO[1] + 3.2], [POZZO[0], -41.4]]);
  c.fillStyle = ISTRIA; c.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; c.lineTo(POZZO[0] + Math.cos(a) * 2.1, POZZO[1] + Math.sin(a) * 2.1); } c.fill();
  // la lista di traverso alla salizada, dove i corsi cambiano verso
  linea(c, [[CAMBIO, -22.9], [CAMBIO, -62]]);
  c.restore();

  // l'orlo di pietra d'Istria lungo il rio (la metà che cade in acqua la ritaglia l'acqua)
  c.strokeStyle = ISTRIA; c.lineWidth = Math.max(1.5, tratto * 2); linea(c, RIVA);

  // ---- Campo San Rocco e la salizada lungo le case, nel telaio della Scuola
  c.save(); c.clip(sentiero(DI_LA)); telaio(c, SCUOLA);
  if (fine) corsi(c, -72, 44, -12, 50, giunto, 600);
  // il tappeto ai piedi delle colonne: una lista per colonna e quella che le raccoglie
  c.fillStyle = 'rgba(255,255,250,.07)'; c.fillRect(COLONNE[0], 0, COLONNE[5] - COLONNE[0], 4.6);
  c.strokeStyle = ISTRIA; c.lineWidth = tratto;
  for (const x of COLONNE) linea(c, [[x, 0], [x, 4.6]]);
  linea(c, [[-6, 4.6], [36, 4.6]]);
  // il campo: il riquadro davanti alla sala, dalle due colonne d'angolo
  linea(c, [[COLONNE[0], 4.6], [COLONNE[0], 15], [COLONNE[3], 15], [COLONNE[3], 4.6]]);
  c.restore();
  // la lista davanti alla chiesa di San Rocco
  c.strokeStyle = ISTRIA; c.lineWidth = tratto; linea(c, SAN_ROCCO);

  // ---- il giardinetto fra le absidi: il prato, più scuro verso i muri, e il cordolo di pietra sul campo
  c.save(); telaio(c, CHIESA);
  const orto = sentiero(GIARDINO); c.fillStyle = PRATO; c.fill(orto);
  if (fine) { c.save(); c.clip(orto); for (let k = 0; k < 26; k++) { c.fillStyle = caso(k, 5) < 0.5 ? 'rgba(98,126,78,.3)' : 'rgba(186,200,140,.22)'; c.beginPath(); c.arc(88.5 + caso(k, 1) * 8, 8 + caso(k, 2) * 18, 0.9 + caso(k, 3) * 1.4, 0, 6.2832); c.fill(); } c.restore(); }
  c.strokeStyle = ISTRIA; c.lineWidth = Math.max(0.35, tratto * 0.8); linea(c, [GIARDINO[1], GIARDINO[2]]);
  c.restore();

  // i dadi di pietra dei lampioni
  c.fillStyle = ISTRIA; for (const [x, z] of LAMPIONI) { c.beginPath(); c.arc(x, z, 0.42, 0, 6.2832); c.fill(); }
  c.restore();
}

// niente alberi, arredi o passanti generici sui gradini dei portali, ai piedi delle colonne della Scuola, sulla pedana del pozzo e
// attorno ai lampioni
function sgombro(x, z) {
  if (x < -1041 || x > -868 || z < -386 || z > -262) return false;
  const [fx, fy] = locale(CHIESA, x, z);
  // il portale maggiore e il suo tappeto, la porta del fianco, la porta della testata accanto al campanile
  if (fx > -9.6 && fx < 0.6 && Math.abs(fy - 0.1) < 4.6) return true;
  if (fx > 25.6 && fx < 31.8 && fy > -18 && fy < -14.4) return true;
  if (fx > 69.6 && fx < 74 && fy > -25.4 && fy < -22.5) return true;
  // la facciata della Scuola: i piedistalli, i gradini dei due portali
  const [sx, sy] = locale(SCUOLA, x, z);
  if (sx > -2.4 && sx < 31.6 && sy > -0.4 && sy < 3) return true;
  // la vera da pozzo sulla sua pedana, i lampioni
  if (Math.hypot(fx - POZZO[0], fy - POZZO[1]) < 2.5) return true;
  for (const [lx, lz] of LAMPIONI) if (Math.abs(x - lx) < 1.3 && Math.abs(z - lz) < 1.3) return true;
  return false;
}

// ---------- il portico di dietro della Scuola, per chi cammina ----------
// Le stesse misure di frari.js (PZ, PILASTRI, P_MEZZO): vanno cambiate insieme. Il Sotoportego de la Scuola corre sotto il corpo, lungo il rio:
// aperto alle due teste e fra i pilastri (di là c'è l'acqua, e il ponte nella prima campata), chiuso verso la sala dal muro di fondo
const PZ = -41.7, PILASTRI = [-0.85, 5.283, 11.417, 17.55], P_MEZZO = 0.45;
function aperto(x, z) {
  if (x < -1052 || x > -1024 || z < -270 || z > -250) return false;
  const [sx, sy] = locale(SCUOLA, x, z); return sx > -2.1 && sx < 18.8 && sy > -46.3 && sy < PZ;
}
const MURI_SCUOLA = [];
{ const muro = (a0, b0, a1, b1) => { const p = mondo(SCUOLA, a0, b0), q = mondo(SCUOLA, a1, b1); MURI_SCUOLA.push([+p[0].toFixed(2), +p[1].toFixed(2), +q[0].toFixed(2), +q[1].toFixed(2)]); };
  muro(-1.3, PZ, 8.35, PZ); muro(8.35, PZ, 18, PZ);
  for (const c of PILASTRI) { muro(c - P_MEZZO, -45.66, c + P_MEZZO, -45.66); muro(c + P_MEZZO, -45.66, c + P_MEZZO, -44.6); muro(c + P_MEZZO, -44.6, c - P_MEZZO, -44.6); muro(c - P_MEZZO, -44.6, c - P_MEZZO, -45.66); } }

export default { x0: -1052, x1: -868, z0: -386, z1: -250, dipingi, sgombro, aperto, muri: { 30: MURI_SCUOLA } };
