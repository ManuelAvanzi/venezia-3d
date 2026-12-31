// Il pavimento della stazione di Santa Lucia: il piazzale sul Canal Grande (trachite grigia a corsi paralleli alla facciata, liste di
// pietra d'Istria in asse coi pilastri, l'orlo chiaro lungo la riva, le due aiuole), il podio con la scalinata e le rampe, e dietro
// il pavimento della galleria di testa e i marciapiedi fra i binari veri (i binari li disegna già il suolo comune: qui non si toccano).
// In fondo: dove non vanno arredi né passanti generici (sgombro) e i muri contro cui urta chi cammina (il piede delle scale, le rampe).
// Gira dentro gli operai: niente three, niente DOM.

// il riferimento della stazione, lo stesso di stazione.js: origine al mezzo del fronte, «a» verso il canale, «b» lungo il fronte verso sud-ovest
const OX = -1359.55, OZ = -766.3, AX = 0.7840957, AZ = 0.62064, BX = -0.62064, BZ = 0.7840957;
const mondo = (a, b) => [OX + AX * a + BX * b, OZ + AZ * a + BZ * b];
const aDi = (x, z) => (x - OX) * AX + (z - OZ) * AZ, bDi = (x, z) => (x - OX) * BX + (z - OZ) * BZ;

const TRACHITE = '#9d9a94', ISTRIA = '#e8e5db', PODIO = '#d3cfc4', GALLERIA = '#c6c2b7', MARCIAPIEDE = '#bcb8ad', GIALLO = '#cfae3a', VERDE = '#6f8a55', LISTA = '#cfcbc0';

// il piazzale, dalla facciata alla riva (l'acqua lo ritaglia da sé, gli edifici lo coprono)
const PIAZZALE = { a0: -6, a1: 50, b0: -74.5, b1: 61.4 };
// la riva del Canal Grande, lungo cui corre l'orlo di pietra chiara
const RIVA = [[48, -76.9], [43.1, -61.8], [43.6, -30.8], [46.1, -30.8], [46.1, -28.6], [43.5, -28.6], [43.4, -16.5], [46.1, -16.5], [46.2, -5.5], [43.5, -5.5], [43.7, 5.5], [46, 5.5], [45.9, 7.8], [43.5, 7.9], [44.8, 24.4], [47.8, 24.3], [48.3, 46.9], [48.7, 57], [45.5, 56.9], [47.5, 67.5]];
// le due aiuole (stanno nei dati come giardini: qui si ridipingono sopra il lastricato)
const AIUOLE = [[[10.7, -47.8], [10.6, -61.7], [28.3, -65.1], [30.6, -63], [13.6, -46.6]], [[17.1, 38.9], [14.5, 39], [14.6, 30.5], [22.8, 30.3], [22.7, 33.9]]];
// il podio a quota dell'atrio: [a0, a1, b0, b1]
const PODIO_PEZZI = [[-5.2, 9.5, -61.7, -45.9], [-5.1, 5.1, -45.9, 14.5], [-1.6, 6.6, 14.5, 16], [-1.6, 3.5, 16, 45.5], [-23.5, -1.6, 40.7, 45.5], [-23.5, -12.3, 45.5, 55.5]];
// la scalinata sul piazzale, quella del cortile di fianco, le due rampe col pianerottolo
const SCALA = [5.1, 13.6, -45.9, 13.9], SCALA_FIANCO = [-12.3, -7.5, 45.65, 55.4], RAMPE = [[3.5, 6.6, 16, 41.6], [3.5, 10, 41.6, 45.7], [6.6, 10, 32.9, 41.6]];
// l'interasse dei pilastri della vetrata: le liste del piazzale stanno su questi assi
const CAMPATA = (18.6 + 39.5) / 11;

// i binari veri (le mezzerie nei dati): b dove a = -60 e quanto b cambia per metro di a
const BINARI = [[-63.8, 0.00895], [-60.1, 0.00789], [-49.5, 0.01053], [-46.0, 0.01], [-35.7, 0.00737], [-32.0, 0.00842], [-28.5, 0.00842], [-17.7, 0.00895], [-14.3, 0.00737], [-10.8, 0.00789], [0, 0.0121], [3.0, 0.0063], [6.0, 0.0047], [17.6, 0.0079], [20.9, 0.0068], [31.5, 0.0084], [35.0, 0.0068]];
const binario = (k, a) => BINARI[k][0] + BINARI[k][1] * (a + 60);
const muroNE = a => -73.0 + 0.00913 * (a + 49.8), muroSO = a => 44.6 + 0.00863 * (a + 50.7);
const tra = (k, d) => a => binario(k, a) + d;
// i marciapiedi: il bordo di sinistra e quello di destra (funzioni di a), dove finiscono, e da che parte hanno un binario (lì corre la riga gialla)
const MARCIAPIEDI = [
  { s: a => a > -225.1 ? muroNE(a) : -76.6, d: tra(0, -1.62), fine: -337, righe: [0, 1] },
  { s: tra(1, 1.62), d: tra(2, -1.62), fine: -367, righe: [1, 1] }, { s: tra(3, 1.62), d: tra(4, -1.62), fine: -367, righe: [1, 1] },
  { s: tra(6, 1.62), d: tra(7, -1.62), fine: -367, righe: [1, 1] }, { s: tra(9, 1.62), d: tra(10, -1.62), fine: -366, righe: [1, 1] },
  { s: tra(12, 1.62), d: tra(13, -1.62), fine: -325, righe: [1, 1] }, { s: tra(14, 1.62), d: tra(15, -1.62), fine: -292, righe: [1, 1] },
  { s: tra(16, 1.62), d: a => a > -247.8 ? muroSO(a) : 42.9 + (a + 247.8) * 0.0435, fine: -293, righe: [1, 0] }];
const TESTA = -58.6;

function sentiero(P) { const p = new Path2D(); p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// il contorno di un marciapiede: giù lungo il bordo di sinistra, su lungo quello di destra
function contorno(m) { const as = [TESTA, -150, -225, -225.2, -247.7, -247.9, -300, m.fine].filter(a => a >= m.fine).sort((x, y) => y - x); return [...as.map(a => [a, m.s(a)]), ...as.reverse().map(a => [a, m.d(a)])]; }

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, tratto = Math.max(0.45, 2 / q.pxPerMetro), giunto = Math.max(0.07, 0.8 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // da qui in poi si disegna nel riferimento della stazione: x = a, y = b
  c.transform(AX, AZ, BX, BZ, OX, OZ);

  // ----- il piazzale: la trachite, i suoi corsi, le liste di pietra d'Istria -----
  const Z = PIAZZALE; c.fillStyle = TRACHITE; c.fillRect(Z.a0, Z.b0, Z.a1 - Z.a0, Z.b1 - Z.b0);
  if (fine) {
    for (let i = Math.floor(Z.a0 / 0.9); i < Z.a1 / 0.9; i++) for (let j = Math.floor(Z.b0 / 3.2) - 1; j < Z.b1 / 3.2; j++) { const v = caso(i + 40, j + 9), b = Math.max(Z.b0, j * 3.2 + caso(i, 5) * 3.2); if (b >= Z.b1) continue; c.fillStyle = v < 0.5 ? `rgba(58,56,52,${(0.5 - v) * 0.16})` : `rgba(255,255,250,${(v - 0.5) * 0.12})`; c.fillRect(Math.max(Z.a0, i * 0.9), b, 0.9, Math.min(3.2, Z.b1 - b)); }
    c.strokeStyle = 'rgba(62,60,55,.2)'; c.lineWidth = giunto; c.beginPath(); for (let a = Math.ceil(Z.a0 / 0.9) * 0.9; a < Z.a1; a += 0.9) { c.moveTo(a, Z.b0); c.lineTo(a, Z.b1); } c.stroke();
  }
  c.fillStyle = LISTA;
  for (let k = -3; k <= 8; k += 2) c.fillRect(14.4, 18.6 - k * CAMPATA - tratto / 2, 28.3, tratto);
  c.fillRect(14.4, 18.6 - 8 * CAMPATA - tratto / 2, tratto, 11 * CAMPATA + tratto); c.fillRect(42.7 - tratto, 18.6 - 8 * CAMPATA - tratto / 2, tratto, 11 * CAMPATA + tratto);
  // le testate del lastricato e l'orlo lungo la riva (la metà che cade in acqua la ritaglia l'acqua)
  c.fillRect(34.5, Z.b1 - tratto, Z.a1 - 34.5, tratto);
  c.fillStyle = ISTRIA; c.strokeStyle = ISTRIA; c.lineWidth = Math.max(1.4, tratto * 2); c.beginPath(); c.moveTo(RIVA[0][0], RIVA[0][1]); for (let k = 1; k < RIVA.length; k++) c.lineTo(RIVA[k][0], RIVA[k][1]); c.stroke();
  // le aiuole col loro cordolo
  for (const A of AIUOLE) { const p = sentiero(A); c.fillStyle = VERDE; c.fill(p); if (fine) { c.save(); c.clip(p); for (let k = 0; k < 90; k++) { const a = A[0][0] + (caso(k, 3) - 0.3) * 22, b = A[0][1] + (caso(k, 8) - 0.75) * 22; c.fillStyle = caso(k, 1) < 0.5 ? 'rgba(48,74,38,.22)' : 'rgba(150,176,96,.2)'; c.fillRect(a, b, 1.2 + caso(k, 2) * 1.6, 0.9 + caso(k, 4) * 1.4); } c.restore(); } c.strokeStyle = '#d8d3c6'; c.lineWidth = Math.max(0.35, tratto * 0.7); c.stroke(p); }

  // ----- il podio, la scalinata, le rampe (sotto il modello: servono quando lo si guarda da lontano) -----
  c.fillStyle = PODIO; for (const [a0, a1, b0, b1] of PODIO_PEZZI) c.fillRect(a0, b0, a1 - a0, b1 - b0);
  for (const [a0, a1, b0, b1] of RAMPE) c.fillRect(a0, b0, a1 - a0, b1 - b0);
  for (const [a0, a1, b0, b1] of [SCALA, SCALA_FIANCO]) { c.fillStyle = '#dad6cb'; c.fillRect(a0, b0, a1 - a0, b1 - b0); if (fine) { c.strokeStyle = 'rgba(70,66,58,.45)'; c.lineWidth = giunto * 1.6; c.beginPath(); for (let k = 0; k < 12; k++) { const a = a0 + (a1 - a0) * k / 11; c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke(); } }

  // ----- dietro: la galleria di testa e i marciapiedi fra i binari -----
  c.fillStyle = GALLERIA; c.fillRect(TESTA, -73.6, -37.8 - TESTA, 118.6); c.fillRect(-50.7, 45, 12.4, 11); c.fillRect(-53, -79.6, 3.6, 6.2);
  if (fine) { c.strokeStyle = 'rgba(70,66,58,.16)'; c.lineWidth = giunto; c.beginPath(); for (let a = TESTA; a < -37.8; a += 2.6) { c.moveTo(a, -73.6); c.lineTo(a, 45); } for (let b = -73.6; b < 45; b += 2.6) { c.moveTo(TESTA, b); c.lineTo(-37.8, b); } c.stroke(); }
  for (const m of MARCIAPIEDI) {
    const p = sentiero(contorno(m)); c.fillStyle = MARCIAPIEDE; c.fill(p);
    if (fine) { c.strokeStyle = 'rgba(70,66,58,.14)'; c.lineWidth = giunto; c.beginPath(); for (let a = TESTA - 2.5; a > m.fine; a -= 2.5) { c.moveTo(a, m.s(a)); c.lineTo(a, m.d(a)); } c.stroke(); }
    // l'orlo chiaro verso il binario e, più dentro, la riga gialla
    for (const [f, verso, conRiga] of [[m.s, 1, m.righe[0]], [m.d, -1, m.righe[1]]]) { if (!conRiga) continue;
      c.strokeStyle = ISTRIA; c.lineWidth = Math.max(0.3, tratto * 0.6); c.beginPath(); c.moveTo(TESTA, f(TESTA) + verso * 0.15); c.lineTo(m.fine, f(m.fine) + verso * 0.15); c.stroke();
      c.strokeStyle = GIALLO; c.lineWidth = Math.max(0.22, tratto * 0.45); c.beginPath(); c.moveTo(TESTA, f(TESTA) + verso * 0.75); c.lineTo(m.fine, f(m.fine) + verso * 0.75); c.stroke(); }
  }
  c.restore();
}

// dove non devono comparire arredi, alberi e passanti generici: sul podio, sulle scale, sulle rampe, nel cortile di fianco (stanno più in alto della terra)
function sgombro(x, z) {
  const a = aDi(x, z), b = bDi(x, z);
  if (a > -5.4 && a < 14.2 && b > -62 && b < 14.7) return true;
  if (a > -1.8 && a < 10.4 && b >= 14.7 && b < 46.1) return true;
  return a > -23.7 && a < -7.2 && b > 40.5 && b < 55.9;
}

// i muri in più per chi cammina, che sta sempre a quota di terra: il piede della scalinata e le sue guance, il podio del padiglione,
// il giro delle rampe, la scala e i muri del cortile di fianco. Spezzati dove passano da una tessera all'altra (ognuno vale nella tessera del suo mezzo)
const LATO = 400;
const MURI_LOCALI = [[13.9, -46.5, 13.9, 14.5], [13.9, -46.5, 9.6, -46.5], [9.6, -46.5, 9.6, -61.9], [9.6, -61.9, -5.2, -61.9], [13.9, 14.5, 6.8, 14.5], [6.8, 14.5, 6.8, 32.8], [6.8, 32.8, 10.2, 32.8], [10.2, 32.8, 10.2, 45.9],
  [10.2, 45.9, -7.4, 45.7], [-7.4, 45.7, -7.4, 55.7], [-7.4, 55.7, -6.1, 55.7], [-6.1, 55.7, -6.1, 60.5], [-6.1, 60.5, 10.7, 61.4]];
function spezza(m) {
  const ts = [0, 1];
  for (const [k, d] of [[0, m[2] - m[0]], [1, m[3] - m[1]]]) { if (!d) continue; const v0 = m[k], v1 = m[k] + d; for (let g = Math.ceil(Math.min(v0, v1) / LATO) * LATO; g < Math.max(v0, v1); g += LATO) { const t = (g - v0) / d; if (t > 1e-6 && t < 1 - 1e-6) ts.push(t); } }
  ts.sort((x, y) => x - y); const out = [];
  for (let k = 0; k + 1 < ts.length; k++) out.push([m[0] + (m[2] - m[0]) * ts[k], m[1] + (m[3] - m[1]) * ts[k], m[0] + (m[2] - m[0]) * ts[k + 1], m[1] + (m[3] - m[1]) * ts[k + 1]].map(v => Math.round(v * 100) / 100));
  return out;
}
const MURI = MURI_LOCALI.flatMap(m => spezza([...mondo(m[0], m[1]), ...mondo(m[2], m[3])]));

// il riquadro di tutto ciò che qui si dipinge, in metri di mondo
const ORLO = (() => { const P = [mondo(-6, -74.5), mondo(50, -74.5), mondo(50, 67.5), mondo(-6, 61.4), mondo(-37, -80), mondo(-368, -80), mondo(-368, 57), mondo(-37, 57)]; return { x0: Math.min(...P.map(p => p[0])) - 1, x1: Math.max(...P.map(p => p[0])) + 1, z0: Math.min(...P.map(p => p[1])) - 1, z1: Math.max(...P.map(p => p[1])) + 1 }; })();

export default { ...ORLO, dipingi, sgombro, muri: { 14: MURI } };
