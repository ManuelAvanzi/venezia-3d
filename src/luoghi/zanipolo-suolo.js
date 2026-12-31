// Il pavimento di Campo Santi Giovanni e Paolo: il braccio davanti alla facciata della basilica e alla Scuola Grande, e quello lungo il
// fianco della chiesa fino alla canonica. Masegni di trachite grigia a corsi paralleli all'asse della chiesa, con le fasce di pietra
// d'Istria: il bordo che gira attorno al campo, il tappeto davanti al portale, la scala di liste lungo il lato a mezzogiorno, il
// riquadro del monumento al Colleoni e l'anello della vera da pozzo. Le misure ripetono quelle di zanipolo.js: chi cambia là cambi qui.
// Gira dentro gli operai: niente three, niente DOM.

const TRACHITE = '#a3a19b', ISTRIA = '#e9e6dc';

// il telaio del campo, lo stesso di zanipolo.js: origine al piede della facciata della basilica, sull'asse; x corre lungo l'asse verso
// l'abside, y di traverso verso mezzogiorno
const T = { o: [240.25, -603.54], a: [0.9444, 0.3289] };
const locale = (x, z) => { const dx = x - T.o[0], dz = z - T.o[1]; return [dx * T.a[0] + dz * T.a[1], -dx * T.a[1] + dz * T.a[0]]; };

// il campo nel suo telaio: dal rio dei Mendicanti (l'acqua lo ritaglia da sé) alla canonica, dalla Scuola alle case di mezzogiorno;
// sotto la basilica arriva fino all'asse, così lungo i muri non resta una fessura
const CAMPO = [[-34, -14.4], [0.5, -14.4], [0.5, 0], [76, 0], [76, 46.4], [-34, 46.4]];
// la riva del rio, in metri di mondo: lungo questa linea corre l'orlo di pietra chiara
const RIVA = [[198.2, -580.1], [200.6, -579.3], [211.4, -603.9], [209, -605.1], [212.6, -612.9], [210.8, -618.1], [214.4, -627]];

// il recinto del monumento al Colleoni, la vera da pozzo, i lampioni (nel telaio del campo)
const RECINTO = [-12.8, -2.75, 24.05, 32.65], POZZO = [15.1, 33.65];
const LAMPIONI = [[-25.6, 9.6], [-17.2, 19.6], [-24.6, 41.2], [6.2, 40.4], [31.5, 41.6], [55.5, 40.8]];

function sentiero(P) { const p = new Path2D(); p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function linea(c, P) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.stroke(); }

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.45, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // la tela passa nel telaio del campo: da qui in poi le misure sono quelle di zanipolo.js
  c.transform(T.a[0], T.a[1], -T.a[1], T.a[0], T.o[0], T.o[1]);
  const zona = sentiero(CAMPO); c.fillStyle = TRACHITE; c.fill(zona); c.clip(zona);
  // i corsi dei masegni: file larghe 1,25 m lungo l'asse della chiesa, lastre un po' diverse l'una dall'altra
  if (fine) {
    for (let j = Math.floor(-15 / 1.25); j < 47 / 1.25; j++) for (let i = Math.floor(-34 / 3.5) - 1; i < 76 / 3.5; i++) { const k = caso(i + 410, j + 77); c.fillStyle = k < 0.5 ? `rgba(60,58,54,${(0.5 - k) * 0.16})` : `rgba(255,255,250,${(k - 0.5) * 0.12})`; c.fillRect(i * 3.5 + caso(j, 9) * 3.5, j * 1.25, 3.5, 1.25); }
    c.strokeStyle = 'rgba(66,63,58,.2)'; c.lineWidth = giunto; c.beginPath(); for (let b = Math.ceil(-15 / 1.25) * 1.25; b < 47; b += 1.25) { c.moveTo(-34, b); c.lineTo(76, b); } c.stroke();
  }
  c.strokeStyle = ISTRIA; c.lineWidth = tratto;
  // il bordo: lungo la Scuola, lungo la facciata della basilica fino al recinto del monumento, lungo il rio e lungo le case
  linea(c, [[-25.5, 44.2], [-25.5, -11.4], [-3, -11.4], [-3, 22.6]]);
  linea(c, [[-25.5, 44.2], [74, 44.2]]); linea(c, [[-25.5, 37], [74, 37]]);
  // il tappeto davanti al portale: due liste dalle lesene della facciata verso il rio
  linea(c, [[-25.5, -7], [-3, -7]]); linea(c, [[-25.5, 7], [-3, 7]]);
  // la scala di liste lungo il lato a mezzogiorno, al passo delle campate della chiesa
  c.beginPath(); for (let k = 0; k <= 6; k++) { const x = Math.min(74, k * 12.4); c.moveTo(x, 37); c.lineTo(x, 44.2); } c.stroke();
  // il riquadro attorno al recinto del monumento e l'anello della vera da pozzo
  c.strokeRect(RECINTO[0] - 1.4, RECINTO[2] - 1.45, RECINTO[1] - RECINTO[0] + 2.8, RECINTO[3] - RECINTO[2] + 2.9);
  c.fillStyle = 'rgba(255,255,250,.08)'; c.beginPath(); c.arc(POZZO[0], POZZO[1], 3.1, 0, 6.2832); c.fill(); c.beginPath(); c.arc(POZZO[0], POZZO[1], 3.1, 0, 6.2832); c.stroke();
  // l'orlo di pietra d'Istria lungo la riva del rio (la metà che cade in acqua la ritaglia l'acqua): la linea è in metri di mondo
  c.lineWidth = Math.max(1.4, tratto * 2); linea(c, RIVA.map(p => locale(p[0], p[1])));
  c.restore();
}

// niente alberi, arredi o passanti generici dentro il recinto del monumento, attorno al pozzo, davanti ai portali e ai piedi dei lampioni
function sgombro(x, z) {
  const [lx, lz] = locale(x, z);
  if (lx > RECINTO[0] - 1.5 && lx < RECINTO[1] + 1.5 && lz > RECINTO[2] - 1.5 && lz < RECINTO[3] + 1.5) return true;
  if (Math.hypot(lx - POZZO[0], lz - POZZO[1]) < 3.3) return true;
  // il portale della basilica coi suoi piedritti, il portale e la porta dell'albergo della Scuola
  if (lx > -3.2 && lx < 0.6 && Math.abs(lz) < 6.4) return true;
  if (lz < -11.6 && lz > -14.2 && ((lx > -25 && lx < -16.8) || (lx > -8.4 && lx < -5.6))) return true;
  for (const l of LAMPIONI) if (Math.hypot(lx - l[0], lz - l[1]) < 0.9) return true;
  return false;
}

export default { x0: 192, x1: 313, z0: -630, z1: -534, dipingi, sgombro };
