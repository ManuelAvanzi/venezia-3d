// Il pavimento del Campo de l'Arsenal, davanti alla Porta Magna: trachite a corsi paralleli al rio della porta, l'orlo di pietra d'Istria
// lungo le rive, le lastre chiare al piede dei gradini e sotto i leoni. In fondo, per chi cammina: la terrazza si vede ma non si sale
// (la chiude la cancellata), e ai dadi dei leoni si gira attorno. Gira dentro gli operai: niente three, niente DOM.

const TRACHITE = '#a2a09b', ISTRIA = '#e8e5db';

// il campo: dal rio della porta alle case di mezzogiorno, dal Rio dell'Arsenale alle case di ponente. Passa un metro e mezzo sotto i muri
// (gli edifici lo coprono) e sopra l'acqua (che lo ritaglia da sé)
const CAMPO = [[870, -91.5], [907, -90], [907, -36], [886.5, -36], [871.4, -38.6], [871.7, -41.2], [874.7, -56.4], [877.8, -69.5], [870, -69.5]];
// le rive: lungo queste linee corre l'orlo di pietra chiara
const RIVA_PORTA = [[869, -90.4], [879, -89.9], [879, -89], [880.9, -88.9], [881, -89.8], [905.6, -88.3]];
const RIVA_RIO = [[905.6, -88.3], [905.5, -84.1], [904.5, -84.1], [904.3, -80.3], [905.3, -80.3], [904.9, -73.7], [904, -73.6], [903.8, -69.9], [900.7, -43.8], [899.6, -43.9], [899.3, -41], [900.2, -40.9], [899.3, -34.7]];

// il telaio della porta: origine a metà della facciata, x lungo il muro verso levante, y in fuori verso il campo
const PORTA = { o: [891.15, -92.55], a: [0.99827, 0.05872] };
// lo stesso girato di un quarto, per i corsi: x in fuori dalla porta, y lungo il muro
const CORSI = { o: [891.15, -92.55], a: [-0.05872, 0.99827] };
const mondo = (t, n) => [PORTA.o[0] + t * PORTA.a[0] - n * PORTA.a[1], PORTA.o[1] + t * PORTA.a[1] + n * PORTA.a[0]];

// i dadi dei quattro leoni, nel telaio della porta: [t0, t1, n0, n1]
const DADI = [[-7.19, -5.31, 3.93, 6.57], [5.55, 7.35, 3.78, 7.52], [8.35, 9.55, 4.15, 6.55], [10.52, 11.68, 4.61, 6.19]];
// il contorno della terrazza e dei gradini, dalla riva a ponente alla riva a levante
const TERRAZZA = [[-4.4, 3.3], [-4.4, 6], [-2.9, 6], [-2.9, 7.85], [2.9, 7.85], [2.9, 6], [4.4, 6], [4.4, 3.3]];

function sentiero(...zone) { const p = new Path2D(); for (const P of zone) { p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); } return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// mette la tela nel telaio di una zona
function telaio(c, t) { c.transform(t.a[0], t.a[1], -t.a[1], t.a[0], t.o[0], t.o[1]); }

// i corsi della trachite: file larghe 1,25 m parallele al rio, lastre un po' diverse l'una dall'altra, i giunti tra una fila e l'altra
function corsi(c, t, zona, a0, a1, b0, b1, fine, giunto, seme) {
  if (!fine) return;
  c.save(); c.clip(sentiero(zona)); telaio(c, t);
  for (let i = Math.floor(a0 / 1.25); i < a1 / 1.25; i++) for (let j = Math.floor(b0 / 3.5) - 1; j < b1 / 3.5; j++) { const q = caso(i + seme, j + 77); c.fillStyle = q < 0.5 ? `rgba(60,58,54,${(0.5 - q) * 0.16})` : `rgba(255,255,250,${(q - 0.5) * 0.12})`; c.fillRect(i * 1.25, j * 3.5 + caso(i, seme) * 3.5, 1.25, 3.5); }
  c.strokeStyle = 'rgba(66,63,58,.2)'; c.lineWidth = giunto; c.beginPath(); for (let a = Math.ceil(a0 / 1.25) * 1.25; a < a1; a += 1.25) { c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke();
  c.restore();
}

function linea(c, P) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.stroke(); }

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.5, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // il fondo di trachite e i suoi corsi
  const campo = sentiero(CAMPO); c.fillStyle = TRACHITE; c.fill(campo, 'nonzero');
  corsi(c, CORSI, CAMPO, 0, 60, -20, 24, fine, giunto, 900);
  c.save(); c.clip(campo, 'nonzero');
  // l'orlo di pietra d'Istria lungo le due rive (la metà che cade in acqua la ritaglia l'acqua) e la lista dove il campo finisce
  c.strokeStyle = ISTRIA; c.lineWidth = Math.max(1.5, tratto * 2); linea(c, RIVA_PORTA); linea(c, RIVA_RIO);
  c.lineWidth = tratto; linea(c, [[886.5, -36.4], [907, -36.4]]);
  // davanti alla porta: la soglia di pietra al piede dei gradini, le lastre sotto i leoni
  c.save(); telaio(c, PORTA);
  c.fillStyle = ISTRIA; c.fillRect(-3.5, 7.6, 7, 1.2);
  c.fillStyle = 'rgba(232,229,219,.55)'; c.fillRect(-7.7, 3.3, 2.9, 3.8); c.fillRect(5, 3.3, 7.3, 4.7);
  c.restore();
  c.restore();
  c.restore();
}

// niente alberi, arredi o passanti generici sulla terrazza e sui gradini, attorno ai leoni e ai due lampioni
function sgombro(x, z) {
  const dx = x - 891.15, dz = z + 92.55, t = dx * 0.99827 + dz * 0.05872, n = dz * 0.99827 - dx * 0.05872;
  if (Math.abs(t) < 4.9 && n > -1 && n < 8.9) return true;
  if (n > 3 && n < 8 && ((t > -7.8 && t < -4.9) || (t > 4.9 && t < 12.6))) return true;
  return n > 7.6 && n < 9 && Math.abs(Math.abs(t) - 6.1) < 0.7;
}

// i muri contro cui si urta: il giro della terrazza coi gradini e i quattro dadi dei leoni
const muri = [];
for (let k = 0; k + 1 < TERRAZZA.length; k++) { const a = mondo(TERRAZZA[k][0], TERRAZZA[k][1]), b = mondo(TERRAZZA[k + 1][0], TERRAZZA[k + 1][1]); muri.push([a[0], a[1], b[0], b[1]]); }
for (const [t0, t1, n0, n1] of DADI) { const p = [mondo(t0, n0), mondo(t1, n0), mondo(t1, n1), mondo(t0, n1)]; for (let k = 0; k < 4; k++) muri.push([p[k][0], p[k][1], p[(k + 1) % 4][0], p[(k + 1) % 4][1]]); }

export default { x0: 868, x1: 908, z0: -93, z1: -34, dipingi, sgombro, muri: { 29: muri } };
