// Il sagrato del Redentore sulla Fondamenta San Giacomo: davanti alla scalinata il tappeto di trachite con le liste di pietra d'Istria
// che scendono verso la riva, e attorno alla scalinata i muri contro cui si urta (la scalinata si vede, ma non si sale).
// Le misure ripetono quelle di redentore.js: l'origine è il mezzo della linea di facciata. Chi cambia là cambi anche qui.
// Gira dentro gli operai: niente three, niente DOM.

const ISTRIA = '#e8e5db';

// il telaio della chiesa: x corre lungo l'asse (negativo verso il canale della Giudecca), y di traverso (positivo a ponente)
const OX = -471.35, OZ = 969.7, UX = -0.15351, UZ = 0.98815;
const locale = (x, z) => { const dx = x - OX, dz = z - OZ; return [dx * UX + dz * UZ, -dx * UZ + dz * UX]; };
const mondo = (a, b) => [Math.round((OX + a * UX - b * UZ) * 100) / 100, Math.round((OZ + a * UZ + b * UX) * 100) / 100];

// la scalinata con le guance e i dadi al piede; il tappeto fino a un passo dalla riva
const SCALA_X = -8.55, SCALA_Z = 7.5, TAPPETO_X = -18.4, TAPPETO_Z = 10.4;

function linea(c, P) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.stroke(); }

function dipingi(c, q) {
  const tratto = Math.max(0.4, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  c.transform(UX, UZ, -UZ, UX, OX, OZ);
  // il tappeto: un velo più chiaro sul selciato, il riquadro e le liste che dal piede della scalinata vanno verso l'acqua
  c.fillStyle = 'rgba(255,255,250,.08)'; c.fillRect(TAPPETO_X, -TAPPETO_Z, -0.3 - TAPPETO_X, TAPPETO_Z * 2);
  c.strokeStyle = ISTRIA; c.lineWidth = tratto;
  linea(c, [[-0.3, -TAPPETO_Z], [TAPPETO_X, -TAPPETO_Z], [TAPPETO_X, TAPPETO_Z], [-0.3, TAPPETO_Z]]);
  linea(c, [[SCALA_X - 0.3, -TAPPETO_Z], [SCALA_X - 0.3, TAPPETO_Z]]);
  c.beginPath(); for (let k = -2; k <= 2; k++) { c.moveTo(SCALA_X - 0.3, k * 3.45); c.lineTo(TAPPETO_X, k * 3.45); } c.stroke();
  // l'ombra della scalinata al suo piede: una soglia più scura
  c.fillStyle = 'rgba(60,58,54,.10)'; c.fillRect(SCALA_X, -SCALA_Z, -SCALA_X, SCALA_Z * 2);
  c.restore();
}

// niente alberi, arredi o passanti generici sulla scalinata
function sgombro(x, z) { const [a, b] = locale(x, z); return a > SCALA_X - 0.6 && a < 0.6 && Math.abs(b) < SCALA_Z + 0.6; }

// i tre lati della scalinata, in metri di mondo
const muri = [[mondo(0, -SCALA_Z), mondo(SCALA_X, -SCALA_Z)], [mondo(SCALA_X, -SCALA_Z), mondo(SCALA_X, SCALA_Z)], [mondo(SCALA_X, SCALA_Z), mondo(0, SCALA_Z)]].map(([a, b]) => [a[0], a[1], b[0], b[1]]);

export default { x0: -483, x1: -457, z0: 948.5, z1: 972.5, dipingi, sgombro, muri: { 10: muri } };
