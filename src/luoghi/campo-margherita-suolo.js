// Il pavimento di Campo Santa Margherita e la pianta dei suoi arredi (dove stanno pozzi, banchi, panchine, lampioni, tavolini).
// Trachite grigia a corsi, il tappeto di liste di pietra d'Istria coi due pozzi al centro dei riquadri, le soglie delle calli.
// La pianta (PIANTA) è scritta qui perché serve due volte: a campo-margherita.js per costruire gli oggetti e, qui sotto, per dire
// dove l'arredo generico deve farsi da parte. Gira dentro gli operai: niente three, niente DOM.
// In testa ci sono gli attrezzi comuni ai tre campi: li usano anche campo-polo-suolo.js e campo-stefano-suolo.js.

export const TRACHITE = '#a2a09b', ISTRIA = '#e8e5db';

// ---------- attrezzi comuni ----------
export function dentro(x, z, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export function sentiero(...zone) { const p = new Path2D(); for (const P of zone) { p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); } return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// un telaio è { o: [x, z], a: [ax, az] }: l'origine e il versore dell'asse x locale; l'asse y locale è (-az, ax)
export function telaio(c, t) { c.transform(t.a[0], t.a[1], -t.a[1], t.a[0], t.o[0], t.o[1]); }
export const mondo = (t, x, y) => [t.o[0] + t.a[0] * x - t.a[1] * y, t.o[1] + t.a[1] * x + t.a[0] * y];
// l'angolo da dare a un oggetto perché il suo davanti (+z locale) guardi verso (fx, fz)
export const verso = (fx, fz) => Math.atan2(fx, fz);
// i corsi della trachite: file larghe 1,25 m di traverso all'asse del telaio, lastre un po' diverse l'una dall'altra; zone: i poligoni che la ritagliano
export function corsi(c, t, zone, a0, a1, b0, b1, fine, giunto, seme) {
  if (!fine) return;
  c.save(); for (const z of zone) c.clip(sentiero(z)); telaio(c, t);
  for (let i = Math.floor(a0 / 1.25); i < a1 / 1.25; i++) for (let j = Math.floor(b0 / 3.5) - 1; j < b1 / 3.5; j++) { const q = caso(i + seme, j + 77); c.fillStyle = q < 0.5 ? `rgba(60,58,54,${(0.5 - q) * 0.16})` : `rgba(255,255,250,${(q - 0.5) * 0.12})`; c.fillRect(i * 1.25, j * 3.5 + caso(i, seme) * 3.5, 1.25, 3.5); }
  c.strokeStyle = 'rgba(66,63,58,.2)'; c.lineWidth = giunto; c.beginPath(); for (let a = Math.ceil(a0 / 1.25) * 1.25; a < a1; a += 1.25) { c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke();
  c.restore();
}
export function linea(c, P) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.stroke(); }
// il riquadro di pietra d'Istria attorno a un pozzo, con le pilelle (le pietre forate che raccoglievano la pioggia) ai quattro angoli
export function riquadroPozzo(c, x, z, giro, lato, tratto, fine) {
  const m = lato / 2; c.save(); c.translate(x, z); c.rotate(giro);
  c.fillStyle = 'rgba(255,255,250,.06)'; c.fillRect(-m, -m, lato, lato); c.strokeStyle = ISTRIA; c.lineWidth = tratto; c.strokeRect(-m, -m, lato, lato);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.fillStyle = ISTRIA; c.fillRect(sx * m - 0.55, sz * m - 0.55, 1.1, 1.1); if (fine) { c.fillStyle = 'rgba(40,38,34,.75)'; c.beginPath(); c.arc(sx * m, sz * m, 0.16, 0, 6.2832); c.fill(); } }
  c.restore();
}
// la terra attorno al piede di un albero, col suo cordolo
export function aiuola(c, x, z, tratto) { c.fillStyle = '#8a7a62'; c.beginPath(); c.arc(x, z, 0.95, 0, 6.2832); c.fill(); c.strokeStyle = ISTRIA; c.lineWidth = Math.min(0.4, tratto * 0.7); c.beginPath(); c.arc(x, z, 1.05, 0, 6.2832); c.stroke(); }
// un tombino di ghisa nel suo telaio di pietra (si vede solo da vicino)
export function tombino(c, x, z, giro) { c.save(); c.translate(x, z); c.rotate(giro); c.fillStyle = '#d6d2c6'; c.fillRect(-0.5, -0.5, 1, 1); c.fillStyle = '#56544f'; c.fillRect(-0.34, -0.34, 0.68, 0.68); c.restore(); }
// il dado di pietra chiara sotto una fontanella, un pennone, un chiosco
export function dado(c, x, z, giro, lx, lz = lx) { c.save(); c.translate(x, z); c.rotate(giro); c.fillStyle = ISTRIA; c.fillRect(-lx / 2, -lz / 2, lx, lz); c.restore(); }
// la soglia di una calle: una lista chiara di traverso, a cavallo del bordo del campo
export function soglie(c, lista, tratto) { c.strokeStyle = ISTRIA; c.lineWidth = Math.max(1, tratto * 1.6); for (const s of lista) linea(c, s); }

// il telaio di una terrazza di tavolini: l'origine sul muro in a, s corre lungo il muro verso b, d viene verso il campo
export function muro(a, b) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; return { a, L, ux, uz, p: (s, d) => [a[0] + ux * s - uz * d, a[1] + uz * s + ux * d] }; }
// dove l'arredo generico (passanti fermi, ombrelloni, alberi) si fa da parte: solo attorno agli oggetti della pianta, il resto del campo resta suo
export function sgombroDi(P) {
  const cerchi = [], rett = [];
  for (const p of P.pozzi ?? []) cerchi.push([p.x, p.z, 2.1 * (p.k ?? 1) + 1.3]);
  for (const p of P.panchine ?? []) cerchi.push([p[0], p[1], 1.5]);
  for (const p of P.steli ?? []) cerchi.push([p[0], p[1], 0.8]);
  for (const p of P.cestini ?? []) cerchi.push([p[0], p[1], 0.7]);
  for (const p of P.fontanelle ?? []) cerchi.push([p[0], p[1], 1.4]);
  for (const p of P.pennoni ?? []) cerchi.push([p[0], p[1], 1.4]);
  for (const p of P.banchi ?? []) cerchi.push([p.x, p.z, 3.2]);
  for (const k of P.chioschi ?? []) { let x = 0, z = 0, r = 0; for (const q of k.pianta) { x += q[0]; z += q[1]; } x /= k.pianta.length; z /= k.pianta.length; for (const q of k.pianta) r = Math.max(r, Math.hypot(q[0] - x, q[1] - z)); cerchi.push([x, z, r + 1.7]); }
  for (const c of P.sgombri ?? []) cerchi.push(c);
  for (const t of P.terrazze ?? []) { const m = muro(t.a, t.b); rett.push([t.a[0], t.a[1], m.ux, m.uz, t.s0 - 0.9, t.s1 + 0.9, 0.3, Math.max(...t.file) + 1.3]); }
  return (x, z) => {
    for (const c of cerchi) { const dx = x - c[0], dz = z - c[1]; if (dx * dx + dz * dz < c[2] * c[2]) return true; }
    for (const r of rett) { const dx = x - r[0], dz = z - r[1], s = dx * r[2] + dz * r[3], d = dz * r[2] - dx * r[3]; if (s > r[4] && s < r[5] && d > r[6] && d < r[7]) return true; }
    return false;
  };
}

// ---------- Campo Santa Margherita ----------
// il campo, come sta nei dati aperti: dal campanile mozzo a nord fin verso il rio a sud-ovest
const CAMPO = [[-1145.1, 2.3], [-1148.8, 17.7], [-1153.9, 18.9], [-1167.7, 23.1], [-1178.8, 25.7], [-1179.9, 26.8], [-1200, 31.2], [-1213.1, 35.7], [-1233.2, 44.2], [-1238.5, 38.1], [-1242.4, 36.3], [-1231.7, 29.6], [-1209.7, 10.2],
  [-1210.6, 9.1], [-1190.4, -11.8], [-1179.2, -26.8], [-1167.5, -53.5], [-1160.6, -67.9], [-1159.4, -70.4], [-1151.8, -86.7], [-1143.4, -103.8], [-1140.6, -112.1], [-1131.7, -109.6], [-1109.2, -102.5], [-1122.9, -64.5], [-1123.3, -62.1]];
// la parte lunga a nord (il resto, verso sud-ovest, piega)
const ZONA_N = [[-1179.2, -26.8], [-1145.1, 2.3], [-1090, 2.3], [-1090, -125], [-1179.2, -125]];
// il telaio della parte nord: l'origine sul pozzo verso il campanile, l'asse x passa per i due pozzi (verso sud), y va a ponente
const NORD = { o: [-1135, -81.2], a: [-0.3988, 0.917] };
// il telaio della parte di sud-ovest: l'origine allo spigolo del muro di nord-ovest, x lungo quel muro, il campo sta dalla parte delle y negative
const SUD = { o: [-1190.4, -11.8], a: [-0.695, 0.719] };
// la Scuola dei Varoteri, isolata in mezzo al campo (nelle tessere è già un edificio: qui le si gira attorno una lista)
const SCUOLA = { o: [-1165.8, 1.55], a: [0.99, -0.14] };
const N = (x, y) => mondo(NORD, x, y), OVEST = verso(-0.917, -0.3988), EST = verso(0.917, 0.3988);
const ALBERI = [[-1157.2, -30.3], [-1146, -66.9], [-1150, -59], [-1146.1, -21.6], [-1153.7, -33], [-1179.8, 13.1], [-1187.1, 0.9]];

export const PIANTA = {
  campo: CAMPO, alberi: ALBERI,
  // i due pozzi stanno dove le tessere mettono le vere generiche: queste le avvolgono
  pozzi: [{ x: -1135, z: -81.2, giro: OVEST }, { x: -1150.7, z: -45.1, giro: OVEST, quadra: true }],
  // i banchi del mercato, a levante del pozzo di nord: due del pesce e uno della verdura, col davanti verso il passaggio
  banchi: [{ x: N(9.2, -5.5)[0], z: N(9.2, -5.5)[1], giro: OVEST, genere: 'pesce', tenda: ['#f2efe6', '#2f5d8a'] }, { x: N(4, -5.5)[0], z: N(4, -5.5)[1], giro: OVEST, genere: 'pesce', tenda: ['#f2efe6', '#2f5d8a'] },
    { x: N(-2.9, -6.6)[0], z: N(-2.9, -6.6)[1], giro: OVEST, genere: 'verdura', tenda: ['#f2efe6', '#3f7a45'] }],
  // l'edicola, a levante del pozzo di sud
  chioschi: [{ pianta: [N(43.8, -11.8), N(47.2, -11.8), N(47.2, -9.2), N(43.8, -9.2)], fronti: [2], genere: 'edicola', gronda: 3.05, libero: true }],
  // [x, z, giro]
  panchine: [[...N(30, -3), OVEST], [...N(32.5, -3), OVEST], [...N(36.4, -5.6), OVEST], [...N(42.3, -5.6), OVEST], [...N(53.5, -7.5), OVEST], [...N(53.5, 6.5), EST], [...N(-19, -5), OVEST], [...N(-21.5, -5), OVEST],
    [-1185, 11.5, verso(0, -1)], [-1175.1, 1, verso(-0.99, 0.136)], [-1174.65, 4.2, verso(-0.99, 0.136)]],
  steli: [N(-20, 2.5), N(12.5, 1.5), N(27, -10), N(47.5, 6), [-1196.5, 16.5], [-1153.5, 8.5]],
  // i lampioni a braccio, sui muri veri delle case: [x, z, nx, nz] con la normale verso il campo
  bracci: [[-1155.09, 19.27, -0.3, -0.96], [-1173.74, 24.5, -0.23, -0.97], [-1191.91, 29.43, -0.21, -0.98], [-1214.24, 36.18, -0.39, -0.92], [-1232.06, 43.72, -0.39, -0.92], [-1230.38, 28.47, 0.65, 0.76], [-1215.82, 15.66, 0.67, 0.75],
    [-1203.81, 2.07, 0.72, 0.69], [-1189.64, -12.81, 0.8, 0.6], [-1178.11, -29.34, 0.92, 0.4], [-1170.43, -46.83, 0.92, 0.4], [-1158.87, -71.53, 0.91, 0.42], [-1150.63, -89.2, 0.9, 0.44], [-1142.39, -106.8, 0.95, 0.32],
    [-1126.67, -108.01, -0.3, 0.95], [-1109.62, -101.33, -0.94, -0.34], [-1116.22, -83.03, -0.94, -0.34], [-1123.86, -60.44, -0.95, -0.32], [-1130.11, -41.97, -0.95, -0.32], [-1136.36, -23.51, -0.95, -0.32], [-1142.62, -5.04, -0.95, -0.32]],
  cestini: [N(28.3, -3), N(34.4, -5.6), N(-17.7, -5), N(12, -8.3), N(48.3, -10.5), [-1187, 11.6]],
  // la fontanella di ghisa (nei dati sta proprio sulla linea dove si cammina: è spostata di due metri e mezzo) e il pennone
  fontanelle: [[-1160.6, -16, verso(-0.567, -0.823)]],
  pennoni: [[-1190.2, 13, verso(0.7, 0.7), 'venezia']],
  // i tavolini dei locali lungo i lati lunghi: a e b sono i capi del muro (il campo sta a sinistra di chi va da a a b), s0 e s1 il tratto, file le distanze dal muro
  terrazze: [
    { a: [-1179.2, -26.8], b: [-1160.6, -67.9], s0: 1.5, s1: 9.5, file: [1.9, 4.1], seme: 3, tovaglia: '#f6f1e4', sedia: '#3a3f3a', ombrello: '#efe7d2' },
    { a: [-1179.2, -26.8], b: [-1160.6, -67.9], s0: 11.5, s1: 19.5, file: [1.9, 4.1], seme: 5, tovaglia: '#ffffff', sedia: '#b9482f', ombrello: '#f3efe4' },
    { a: [-1179.2, -26.8], b: [-1160.6, -67.9], s0: 21.5, s1: 29.5, file: [1.9, 4.1], seme: 7, tovaglia: '#efe6cf', sedia: '#6a5a44', ombrello: '#7a2a26' },
    { a: [-1190.4, -11.8], b: [-1179.2, -26.8], s0: 9.5, s1: 17.3, file: [1.9, 4.1], seme: 11, tovaglia: '#ffffff', sedia: '#2f4a3a', ombrello: '#2f4a3a' },
    { a: [-1210.6, 9.1], b: [-1190.4, -11.8], s0: 20.5, s1: 28.3, file: [1.9, 4.1], seme: 13, tovaglia: '#f6f1e4', sedia: '#d9d4c7', ombrello: '#efe7d2' },
    { a: [-1210.6, 9.1], b: [-1190.4, -11.8], s0: 6, s1: 13.8, file: [1.9, 4.1], seme: 17, tovaglia: '#ffffff', sedia: '#3a3f3a', ombrello: '#f3efe4' },
    { a: [-1231.7, 29.6], b: [-1209.7, 10.2], s0: 19.5, s1: 27.3, file: [1.9, 4.1], seme: 19, tovaglia: '#efe6cf', sedia: '#8a5a36', ombrello: '#c9a24d' },
    { a: [-1123.3, -62.1], b: [-1145.1, 2.3], s0: 18, s1: 28.4, file: [1.9, 4.1, 6.3], seme: 23, tovaglia: '#ffffff', sedia: '#b9482f', ombrello: '#f3efe4' },
    { a: [-1123.3, -62.1], b: [-1145.1, 2.3], s0: 46.5, s1: 56.9, file: [1.9, 4.1], seme: 29, tovaglia: '#f6f1e4', sedia: '#27344f', ombrello: '#27344f' },
  ],
  // il mercato tutto intero (fra un banco e l'altro non devono spuntare ombrelloni)
  sgombri: [[N(3.4, -5.8)[0], N(3.4, -5.8)[1], 8.6]],
};

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.5, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // il fondo di trachite: i corsi seguono il muro di nord-ovest nella parte che piega, l'asse dei pozzi nella parte lunga
  const campo = sentiero(CAMPO); c.fillStyle = TRACHITE; c.fill(campo);
  corsi(c, SUD, [CAMPO], -30, 78, -50, 6, fine, giunto, 900);
  c.save(); c.clip(campo); c.fillStyle = TRACHITE; c.fill(sentiero(ZONA_N)); c.restore();
  corsi(c, NORD, [CAMPO, ZONA_N], -34, 86, -30, 24, fine, giunto, 1100);
  c.save(); c.clip(campo);
  // la parte lunga: il tappeto di liste chiare, due riquadri di quaranta metri ciascuno col suo pozzo in mezzo
  c.save(); telaio(c, NORD);
  c.fillStyle = 'rgba(48,56,62,.1)'; c.fillRect(0.8, -8.6, 11.6, 5.6);
  c.strokeStyle = ISTRIA; c.lineWidth = tratto; c.strokeRect(-19.7, -9, 78.8, 18); linea(c, [[19.7, -9], [19.7, 9]]);
  c.restore();
  riquadroPozzo(c, -1135, -81.2, Math.atan2(0.917, -0.3988), 9, tratto, fine); riquadroPozzo(c, -1150.7, -45.1, Math.atan2(0.917, -0.3988), 9, tratto, fine);
  // la parte di sud-ovest: una lista lungo l'asse e tre di traverso
  c.save(); telaio(c, SUD); c.strokeStyle = ISTRIA; c.lineWidth = tratto; c.beginPath(); c.moveTo(3, -12); c.lineTo(58, -12); for (const x of [14, 28, 42]) { c.moveTo(x, -0.5); c.lineTo(x, -40); } c.stroke(); c.restore();
  // la lista attorno alla Scuola dei Varoteri
  c.save(); telaio(c, SCUOLA); c.strokeStyle = ISTRIA; c.lineWidth = tratto; c.strokeRect(-9.75, -5.6, 19.5, 11.2); c.restore();
  // le soglie delle calli che entrano nel campo
  soglie(c, [[[-1145.1, 2.3], [-1148.8, 17.7]], [[-1233.2, 44.2], [-1238.5, 38.1], [-1242.4, 36.3]], [[-1160.6, -67.9], [-1159.4, -70.4]], [[-1140.6, -112.1], [-1137, -111.1]], [[-1122.9, -64.5], [-1123.3, -62.1]], [[-1168.9, 23.4], [-1166.3, 22.7]]], tratto);
  // gli alberi, la fontanella, il pennone, l'edicola, i tombini
  for (const a of ALBERI) aiuola(c, a[0], a[1], tratto);
  dado(c, -1160.6, -16, -0.6, 1.5); dado(c, -1190.2, 13, 0.78, 1.7);
  if (fine) { c.fillStyle = 'rgba(40,38,34,.7)'; c.fillRect(-1160.95, -16.75, 0.5, 0.5); for (const p of [N(-19.7, -12.5), N(19.7, 12.5), N(64, -4), N(74, 8), mondo(SUD, 28, -16), mondo(SUD, 50, -9)]) tombino(c, p[0], p[1], 0.41); }
  c.restore();
  c.restore();
}

export default { x0: -1243, x1: -1108, z0: -113, z1: 45, dipingi, sgombro: sgombroDi(PIANTA) };
