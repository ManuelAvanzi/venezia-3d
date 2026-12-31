// Il pavimento del Campo della Salute e delle fondamenta della Punta della Dogana.
// Trachite grigia a corsi paralleli alle rive; lungo l'acqua la riva a gradoni di pietra d'Istria (la lastra dell'orlo, il giunto, la
// seconda lastra); davanti alla basilica il disegno dei listoni bianchi: le due fasce che seguono il piede della scalinata, i raggi
// dai suoi spigoli, il tappeto che scende alla gradinata d'acqua col tondo in asse; sul resto del campo i grandi riquadri di listoni;
// lungo i muri della Dogana la lista al piede e quella di mezzo. Gira dentro gli operai: niente three, niente DOM.

const TRACHITE = '#a09e99', ISTRIA = '#ebe8de', LISTA = 'rgba(236,233,223,.92)';

// il campo: dal rio a ponente fino al muro della Dogana, dalla riva del Canal Grande fino al Seminario (l'acqua lo ritaglia da sé, gli
// edifici lo coprono)
const CAMPO = [[-337, 322], [-216, 322], [-216, 358.2], [-257.6, 358.7], [-255.6, 397], [-268.8, 399.6], [-281.3, 402.4], [-300, 402.6], [-320.6, 398],
  [-319.4, 395.2], [-321.2, 388], [-323, 387.4], [-324.6, 380.4], [-328.7, 358.5], [-335.1, 328]];
// le fondamenta della Dogana: a nord dell'asse del magazzino quella sul Canal Grande, a sud quella sul canale della Giudecca
const DOGANA_N = [[-216, 322], [-104, 333.5], [-104, 341.2], [-216, 364.9]];
const DOGANA_S = [[-104, 341.2], [-104, 343.6], [-216, 416], [-216, 364.9]];
// le rive: lungo queste linee corre l'orlo di pietra chiara
const RIVA_CANAL_GRANDE = [[-334.1, 328], [-321.5, 327.2], [-310.3, 327.1], [-310.1, 330.1], [-282.4, 328.9], [-282.5, 325.8], [-258.9, 325.3], [-258.8, 328.6], [-238.8, 328], [-238.9, 324.6],
  [-226.1, 324.3], [-221.2, 324.7], [-147.4, 332], [-110.2, 336.7], [-108.1, 337.9], [-108, 339.2], [-108.2, 340.2], [-108.9, 341.4], [-214.1, 410.6]];
const RIVA_RIO = [[-334.1, 328], [-327.7, 358.5], [-323.6, 380.2], [-322.1, 386.9], [-320.3, 387.5], [-318.6, 395.1], [-319.8, 396.6]];

// il telaio della basilica: origine al centro dell'ottagono; qui x corre verso sud lungo l'asse della chiesa, y verso ponente lungo la facciata
const CHIESA = { o: [-295.05, 369.6], a: [0.04711, 0.99889] };
// i telai delle due fondamenta: x di traverso al muro, y lungo il muro
const FOND_N = { o: [-226.3, 328.1], a: [-0.098, 0.9952] };
const FOND_S = { o: [-132.6, 352.1], a: [0.5457, 0.838] };
// i fanali a tre lanterne sul campo e quello della punta
const FANALI = [[-263, 336], [-231, 331], [-111.6, 338.9]];

function sentiero(...zone) { const p = new Path2D(); for (const P of zone) { p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); } return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// mette la tela nel telaio di una zona: x lungo l'asse, y di traverso
function telaio(c, t) { c.transform(t.a[0], t.a[1], -t.a[1], t.a[0], t.o[0], t.o[1]); }

// i corsi della trachite: file larghe 1,25 m parallele alla riva, lastre un po' diverse l'una dall'altra, i giunti tra una fila e l'altra
function corsi(c, t, zona, a0, a1, b0, b1, fine, giunto, seme) {
  if (!fine) return;
  c.save(); c.clip(sentiero(zona)); telaio(c, t);
  for (let i = Math.floor(a0 / 1.25); i < a1 / 1.25; i++) for (let j = Math.floor(b0 / 3.5) - 1; j < b1 / 3.5; j++) { const q = caso(i + seme, j + 77); c.fillStyle = q < 0.5 ? `rgba(60,58,54,${(0.5 - q) * 0.2})` : `rgba(255,255,250,${(q - 0.5) * 0.14})`; c.fillRect(i * 1.25, j * 3.5 + caso(i, seme) * 3.5, 1.25, 3.5); }
  c.strokeStyle = 'rgba(66,63,58,.22)'; c.lineWidth = giunto; c.beginPath(); for (let a = Math.ceil(a0 / 1.25) * 1.25; a < a1; a += 1.25) { c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke();
  c.restore();
}

function linea(c, P) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.stroke(); }

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.5, 2 / q.pxPerMetro), lista = Math.max(0.42, 1.5 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // il fondo di trachite
  const tutto = sentiero(CAMPO, DOGANA_N, DOGANA_S); c.fillStyle = TRACHITE; c.fill(tutto, 'nonzero');
  corsi(c, CHIESA, CAMPO, -50, 36, -82, 44, fine, giunto, 300);
  corsi(c, FOND_N, DOGANA_N, -9, 40, -126, 12, fine, giunto, 500);
  corsi(c, FOND_S, DOGANA_S, -42, 14, -34, 112, fine, giunto, 700);
  c.save(); c.clip(tutto, 'nonzero');

  // la riva a gradoni: due lastre di pietra d'Istria lungo l'acqua, col giunto in mezzo (la metà che cade in acqua la ritaglia l'acqua)
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(226,223,213,.9)'; c.lineWidth = Math.max(3.4, tratto * 3); linea(c, RIVA_CANAL_GRANDE); linea(c, RIVA_RIO);
  if (fine) { c.strokeStyle = 'rgba(80,76,70,.35)'; c.lineWidth = Math.max(1.9, tratto * 2) + giunto * 2; linea(c, RIVA_CANAL_GRANDE); linea(c, RIVA_RIO); }
  c.strokeStyle = ISTRIA; c.lineWidth = Math.max(1.9, tratto * 2); linea(c, RIVA_CANAL_GRANDE); linea(c, RIVA_RIO);
  c.lineJoin = 'miter';

  // i grandi riquadri di listoni sul campo: fasce parallele alla facciata e fasce parallele all'asse, fuori dal giro della scalinata
  c.save(); telaio(c, CHIESA);
  const giro = new Path2D(); giro.rect(-60, -90, 110, 140); giro.arc(0, 0, 37.2, 0, 6.2832); c.clip(giro, 'evenodd');
  c.strokeStyle = LISTA; c.lineWidth = lista; c.beginPath();
  for (const x of [-37.2, -24, -10.8]) { c.moveTo(x, -80); c.lineTo(x, 44); }
  for (let y = -78; y <= 42; y += 8) { c.moveTo(-44, y); c.lineTo(-10.8, y); }
  c.stroke();
  c.restore();

  // il sagrato: le due fasce attorno al piede della scalinata, i raggi dagli spigoli, il tappeto verso l'acqua col tondo in asse
  c.save(); telaio(c, CHIESA);
  c.fillStyle = 'rgba(255,255,250,.08)'; c.fillRect(-40.2, -14.57, 10, 27.77);
  const piede = [[-8.2, -19.4], [-15.8, -26.9], [-30.2, -12.5], [-30.2, 12.5], [-15.8, 26.9], [-8.2, 19.4]], K = 1.115;
  c.strokeStyle = ISTRIA; c.lineWidth = tratto; linea(c, piede);
  c.strokeStyle = LISTA; c.lineWidth = lista; linea(c, piede.map(p => [p[0] * K, p[1] * K]));
  c.beginPath(); for (const p of piede.slice(1, 5)) { c.moveTo(p[0], p[1]); c.lineTo(p[0] * K, p[1] * K); } c.stroke();
  c.strokeStyle = ISTRIA; c.lineWidth = tratto;
  c.beginPath(); for (let k = 0; k <= 4; k++) { if (k === 2) continue; const y = 13.2 - k * 6.9425; c.moveTo(-30.2, Math.max(-12.5, Math.min(12.5, y))); c.lineTo(-40.2, y); } c.stroke();
  c.lineWidth = tratto * 1.3; linea(c, [[-39.9, 13.2], [-39.9, -14.57]]);
  // il tondo: un anello di pietra chiara, dentro un disco più scuro e un bottone bianco
  c.fillStyle = ISTRIA; c.beginPath(); c.arc(-35.2, -0.68, 3.1, 0, 6.2832); c.fill();
  c.fillStyle = '#8f8d88'; c.beginPath(); c.arc(-35.2, -0.68, 2.55, 0, 6.2832); c.fill();
  if (fine) { c.strokeStyle = LISTA; c.lineWidth = Math.max(0.16, lista * 0.4); c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * 0.7854; c.moveTo(-35.2 + 0.7 * Math.cos(a), -0.68 + 0.7 * Math.sin(a)); c.lineTo(-35.2 + 2.55 * Math.cos(a), -0.68 + 2.55 * Math.sin(a)); } c.stroke(); }
  c.fillStyle = ISTRIA; c.beginPath(); c.arc(-35.2, -0.68, 0.7, 0, 6.2832); c.fill();
  c.restore();

  // le fondamenta della Dogana: la lista al piede del muro e quella di mezzo
  c.save(); telaio(c, FOND_N); c.strokeStyle = LISTA; c.lineWidth = lista; linea(c, [[-0.5, 2], [-0.5, -92]]); linea(c, [[-3.4, 2], [-3.4, -92]]); c.restore();
  c.save(); telaio(c, FOND_S); c.strokeStyle = LISTA; c.lineWidth = lista; linea(c, [[0.5, -2], [0.5, 92.7]]); linea(c, [[3.4, -2], [3.4, 92.7]]); c.restore();
  // la punta: una lista di traverso dove finisce il portico, e i dadi dei fanali
  c.strokeStyle = ISTRIA; c.lineWidth = tratto; linea(c, [[-121.9, 334.6], [-119.7, 349.2]]);
  c.fillStyle = ISTRIA; for (const f of FANALI) { c.beginPath(); c.arc(f[0], f[1], 1.05, 0, 6.2832); c.fill(); }
  c.restore();
  c.restore();
}

// niente alberi, arredi o passanti generici sulla scalinata della basilica, sulla gradinata d'acqua, sotto il portico della torretta e
// attorno ai fanali
function sgombro(x, z) {
  const dx = x + 295.05, dz = z - 369.6, lx = dx * 0.99889 - dz * 0.04711, lz = dx * 0.04711 + dz * 0.99889;
  if (lz < -8.8 && lz > -30.4 && Math.abs(lx) < 26.2 && Math.abs(lx) - lz < 43 && Math.abs(lx) + lz < 9.4) return true;
  if (lx > -13.7 && lx < 15.1 && lz > -44.2 && lz < -39.4) return true;
  const ex = x + 133.75, ez = z - 344.6, n = ex * 0.9884 - ez * 0.1516, t = -ex * 0.1516 - ez * 0.9884;
  if (n > -0.2 && n < 12.5 && Math.abs(t) < (n > 7.2 ? 4.7 : 8.1)) return true;
  for (const f of FANALI) if (Math.hypot(x - f[0], z - f[1]) < 1.4) return true;
  return false;
}

export default { x0: -338, x1: -103, z0: 321, z1: 417, dipingi, sgombro };
