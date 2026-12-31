// Rialto, rifatto a mano e tutto in codice: il ponte di pietra sul Canal Grande (luogo 5), il Fondaco dei Tedeschi (21)
// e il Palazzo dei Camerlenghi (22). Nessuna fotografia: la geometria è three.js, le tre tele sono dipinte qui sotto.
//
// Il ponte: un arco ribassato di pietra d'Istria, le tre rampe a gradini, le due file di botteghe ad arcate coperte di piombo,
// i due archi grandi in cima, le balaustre a colonnine, il cornicione a mensole, i rilievi nei pennacchi.
// Tutto ciò che sta sul ponte prende la quota dal profilo generico (operaio-laguna.js) lungo l'asse scritto nei dati:
// chi cammina sta così coi piedi sui gradini. Se nei dati l'asse cambia, bastano le cinque costanti qui sotto.
// L'asse è quello dritto lungo le due file di botteghe (scritto a mano in tools/monumenti.mjs).
import * as THREE from 'three';
import { FINE, figura, leone, testa, capitello, ala, condotto, veste, uovo, giro, tornio, cassa, fondi as scolpisci } from './scultura.js';

export const CENTRO = { x: -190, z: -465, raggio: 150 };

// ---------- il ponte nei dati (tools/riferimenti/rialto.json) ----------
const ASSE_A = [-175, -429.7], ASSE_B = [-226.2, -472.3], FRECCIA = 6.2, ACQUA_DA = 0.236, ACQUA_A = 0.741;
// la sagoma intera, con le scale ai piedi (il primo dei sette pezzi)
const SAGOMA = [[-231.9, -455.8], [-223.1, -466], [-229.8, -472.8], [-225.7, -477.5], [-222.8, -475], [-220.8, -477.7], [-215.9, -474.5], [-214.4, -476.6], [-211, -474.9], [-175.3, -445.4], [-172.7, -448.4], [-169.8, -446.3], [-177.9, -436.3], [-173.6, -432.4], [-177.4, -427.5], [-182.1, -431.4], [-188.1, -423.6], [-188.8, -421.6], [-192.3, -422.9], [-190.2, -426.7], [-226, -457.1], [-229.2, -453.4]];
// i lati della sagoma che danno su uno spazio aperto (gli altri toccano le case vicine): lì, dove c'è un salto, va la balaustra
const LATI_LIBERI = [3, 4, 5, 6, 7, 9, 10, 16, 17, 18, 20, 21];
// le due rive sotto il ponte, lungo il ponte stesso (metri dal centro): fra l'una e l'altra si apre l'arco
const RIVA_1 = -16.85, RIVA_2 = 15.3;
const FONDACO = [[-158.4, -502.3], [-112, -493.1], [-124.5, -445.5], [-170.7, -457]];
const CAMERLENGHI = [[-210, -516.2], [-202.4, -511.8], [-199.4, -495.2], [-197.6, -493.8], [-202.3, -484.6], [-207.6, -474.8], [-215.8, -479.7], [-226, -485]];

// ---------- numeri e colori ----------
const TAU = Math.PI * 2, T = 3.2;
const limita = (v, a, b) => Math.min(b, Math.max(a, v)), misto = (a, b, k) => a + (b - a) * k;
const liscio = (a, b, v) => { const k = limita((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const tinta = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mescola = (a, b, k) => [misto(a[0], b[0], k), misto(a[1], b[1], k), misto(a[2], b[2], k)];
function casuale(seme) { return () => { seme = seme + 0x6D2B79F5 | 0; let t = Math.imul(seme ^ seme >>> 15, 1 | seme); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function nelPoligono(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const BIANCO = [1, 1, 1], ISTRIA = tinta('#f7f4ec'), CHIARA = [1.05, 1.04, 1.01], OMBRA = tinta('#b9b3a5'), BAGNATA = tinta('#7d7a66'), VOLTA = tinta('#aaa497'), ALGA = tinta('#46523a');
const TRACHITE = tinta('#8f8b85'), ALZATA = tinta('#d5d0c3'), FERRO = tinta('#2b2a28'), BUIO = tinta('#5d574d'), LEGNO = tinta('#5b4634'), PIOMBO = [1.04, 1.05, 1.06], TENDA = tinta('#efe6d0');

// ---------- il profilo del ponte: la stessa formula della griglia su cui si cammina ----------
const LUCE = Math.hypot(ASSE_B[0] - ASSE_A[0], ASSE_B[1] - ASSE_A[1]), UX = (ASSE_B[0] - ASSE_A[0]) / LUCE, UZ = (ASSE_B[1] - ASSE_A[1]) / LUCE;
const TC = limita((ACQUA_DA + ACQUA_A) / 2, 0.2, 0.8);
const lungoAsse = (x, z) => ((x - ASSE_A[0]) * UX + (z - ASSE_A[1]) * UZ) / LUCE;
function impalcato(t) { t = limita(t, 0, 1); const u = t < TC ? 0.5 * t / TC : 0.5 + 0.5 * (t - TC) / (1 - TC); return 1 + FRECCIA * (0.5 - 0.5 * Math.cos(TAU * u)); }
const quota = (x, z) => impalcato(lungoAsse(x, z));

// ---------- il ponte in pianta: s corre lungo il ponte (da San Bartolomeo verso il mercato), w di traverso (verso il Fondaco) ----------
const P8 = SAGOMA[8], P9 = SAGOMA[9], P19 = SAGOMA[19], P20 = SAGOMA[20];
const OX = (P8[0] + P9[0] + P19[0] + P20[0]) / 4, OZ = (P8[1] + P9[1] + P19[1] + P20[1]) / 4;
const [LX, LZ] = (() => { const x = P8[0] - P9[0] + P20[0] - P19[0], z = P8[1] - P9[1] + P20[1] - P19[1], l = Math.hypot(x, z); return [x / l, z / l]; })();
const WX = -LZ, WZ = LX;
const sDi = (x, z) => (x - OX) * LX + (z - OZ) * LZ, wDi = (x, z) => (x - OX) * WX + (z - OZ) * WZ;
const P3 = (s, w, y) => [OX + LX * s + WX * w, y, OZ + LZ * s + WZ * w];
const h = (s, w) => quota(OX + LX * s + WX * w, OZ + LZ * s + WZ * w);

// ---------- l'accumulo dei triangoli, un mucchio per materiale ----------
class Mucchio {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  punto(p, n, uv, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[0], uv[1]); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // il triangolo si gira da sé verso la normale voluta
  tri(a, b, c, n) {
    const P = this.p, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ex = P[b * 3] - ax, ey = P[b * 3 + 1] - ay, ez = P[b * 3 + 2] - az, fx = P[c * 3] - ax, fy = P[c * 3 + 1] - ay, fz = P[c * 3 + 2] - az;
    if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  // un poligono piano dato per punti [x, y, z] (fino a quattro punti: convesso; di più: anche concavo e coi buchi).
  // n = la normale voluta; uv = una coppia, una per punto o una funzione del punto; col = un colore o una funzione; nv = normali per punto
  poli(pts, n, uv, col, buchi = null, nv = null) {
    const tutti = buchi ? pts.concat(...buchi) : pts, k = [];
    for (let q = 0; q < tutti.length; q++) { const p = tutti[q]; k.push(this.punto(p, nv ? nv[q] : n, typeof uv === 'function' ? uv(p, q) : Array.isArray(uv[0]) ? uv[q] : uv, typeof col === 'function' ? col(p) : col)); }
    if (!buchi && pts.length <= 4) { for (let q = 1; q + 1 < pts.length; q++) this.tri(k[0], k[q], k[q + 1], n); return; }
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    const piatto = ay >= ax && ay >= az ? p => new THREE.Vector2(p[0], p[2]) : ax >= az ? p => new THREE.Vector2(p[2], p[1]) : p => new THREE.Vector2(p[0], p[1]);
    for (const f of THREE.ShapeUtils.triangulateShape(pts.map(piatto), (buchi ?? []).map(b => b.map(piatto)))) this.tri(k[f[0]], k[f[1]], k[f[2]], n);
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const uvPiano = p => [p[0] / T, p[2] / T];
const uvLungo = a => p => [(p[0] * a[0] + p[2] * a[1]) / T, p[1] / T];
const uvSuolo = p => [wDi(p[0], p[2]) / 2.2, sDi(p[0], p[2]) / 2.2];
const uvPonte = p => [sDi(p[0], p[2]) / T, p[1] / T];
const uvSguancio = p => [(p[0] * 0.6 + p[2] * 0.8) / T, (p[1] + (p[0] * 0.8 - p[2] * 0.6) * 0.5) / T];
// la normale del piano per tre punti, girata dalla parte di «verso»
function normale(a, b, c, verso) { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let n = [ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / l); return n[0] * verso[0] + n[1] * verso[1] + n[2] * verso[2] < 0 ? n.map(v => -v) : n; }

// una trave dritta da p0 a p1 (punti [x, y, z] sulla mezzeria), larga 2·mv di traverso (f = [nx, nz]), alta da b0 a b1 sopra la mezzeria
function trave(M, p0, p1, f, mv, b0, b1, col, testate = false, sotto = false) {
  const dx = p1[0] - p0[0], dz = p1[2] - p0[2], l = Math.hypot(dx, dz) || 1, a = [dx / l, dz / l], uvA = uvLungo(a), uvF = uvLungo(f);
  const q = (p, lato, b) => [p[0] + f[0] * mv * lato, p[1] + b, p[2] + f[1] * mv * lato];
  M.poli([q(p0, 1, b0), q(p1, 1, b0), q(p1, 1, b1), q(p0, 1, b1)], [f[0], 0, f[1]], uvA, col);
  M.poli([q(p0, -1, b0), q(p1, -1, b0), q(p1, -1, b1), q(p0, -1, b1)], [-f[0], 0, -f[1]], uvA, col);
  M.poli([q(p0, -1, b1), q(p1, -1, b1), q(p1, 1, b1), q(p0, 1, b1)], [0, 1, 0], uvPiano, col);
  if (sotto) M.poli([q(p0, -1, b0), q(p1, -1, b0), q(p1, 1, b0), q(p0, 1, b0)], [0, -1, 0], uvPiano, col);
  if (testate) { M.poli([q(p0, -1, b0), q(p0, 1, b0), q(p0, 1, b1), q(p0, -1, b1)], [-a[0], 0, -a[1]], uvF, col); M.poli([q(p1, -1, b0), q(p1, 1, b0), q(p1, 1, b1), q(p1, -1, b1)], [a[0], 0, a[1]], uvF, col); }
}
// una scatola dritta: centro (x, z), asse a = [ax, az], mezze misure lungo l'asse e di traverso, da y0 a y1
function scatola(M, x, z, a, mu, mv, y0, y1, col, sotto = false) { trave(M, [x - a[0] * mu, 0, z - a[1] * mu], [x + a[0] * mu, 0, z + a[1] * mu], [a[1], -a[0]], mv, y0, y1, col, true, sotto); }

// i punti di un foro nel muro, in coordinate (d lungo il muro, y): un rettangolo, o un arco a tutto sesto sopra due ritti.
// «piu» allarga il contorno: serve alla cornice di pietra che gira attorno al foro
function foro(d, ys, w, alt, arco, seg = 8, piu = 0) {
  const r = w / 2 + piu, o = [[d - r, ys], [d + r, ys]];
  if (!arco) { o.push([d + r, ys + alt + piu], [d - r, ys + alt + piu]); return o; }
  const yc = ys + alt - w / 2; o.push([d + r, yc]); for (let k = 1; k < seg; k++) { const a = Math.PI * k / seg; o.push([d + Math.cos(a) * r, yc + Math.sin(a) * r]); } o.push([d - r, yc]); return o;
}
// lo sguancio di un foro: le facce che dal filo del muro entrano di «prof»; pt(d, y, fuori) dà il punto nel mondo, a3 è il verso di d
function sguancio(M, fo, pt, a3, prof, col, fuori = 0) {
  let cx = 0, cy = 0; for (const q of fo) { cx += q[0] / fo.length; cy += q[1] / fo.length; }
  for (let j = 0; j < fo.length; j++) { const a = fo[j], b = fo[(j + 1) % fo.length]; let px = -(b[1] - a[1]), py = b[0] - a[0]; const l = Math.hypot(px, py) || 1; px /= l; py /= l; if (px * (cx - a[0]) + py * (cy - a[1]) < 0) { px = -px; py = -py; }
    const n = [a3[0] * px, py, a3[2] * px]; M.poli([pt(a[0], a[1], fuori), pt(b[0], b[1], fuori), pt(b[0], b[1], -prof), pt(a[0], a[1], -prof)], n, uvSguancio, col); }
}

// ---------- il rilievo vero: blocchi, modanature, ghiere, sculture posate contro i muri ----------
// un punto liscio della tela della pietra: i pezzi piccoli e le sculture prendono lì il colore, senza giunti
const PIATTO = [0.33, 0.09];
// i due versi di un muro dato da pt(d, y, fuori): lungo il muro e verso fuori
function versi(pt) { const o = pt(0, 0, 0), a = pt(1, 0, 0), n = pt(0, 0, 1), la = Math.hypot(a[0] - o[0], a[2] - o[2]) || 1, ln = Math.hypot(n[0] - o[0], n[2] - o[2]) || 1; return { a: [(a[0] - o[0]) / la, 0, (a[2] - o[2]) / la], n: [(n[0] - o[0]) / ln, 0, (n[2] - o[2]) / ln] }; }
// un blocco contro un muro, nelle coordinate del muro (d lungo il muro, y, fuori): cinque facce, il dietro sta nel muro
function blocco(M, pt, d0, d1, y0, y1, f0, f1, col, uv = PIATTO, colSotto = null) {
  const { a, n } = versi(pt), q = (d, y, f) => pt(d, y, f);
  M.poli([q(d0, y0, f1), q(d1, y0, f1), q(d1, y1, f1), q(d0, y1, f1)], n, uv, col);
  M.poli([q(d0, y1, f0), q(d1, y1, f0), q(d1, y1, f1), q(d0, y1, f1)], [0, 1, 0], uv, col);
  M.poli([q(d0, y0, f0), q(d1, y0, f0), q(d1, y0, f1), q(d0, y0, f1)], [0, -1, 0], uv, colSotto ?? mescola(col, OMBRA, 0.45));
  const s = d1 > d0 ? 1 : -1;
  M.poli([q(d0, y0, f0), q(d0, y0, f1), q(d0, y1, f1), q(d0, y1, f0)], [-a[0] * s, 0, -a[2] * s], uv, col);
  M.poli([q(d1, y0, f0), q(d1, y0, f1), q(d1, y1, f1), q(d1, y1, f0)], [a[0] * s, 0, a[2] * s], uv, col);
}
// un cuneo (la chiave di un arco): come il blocco, ma più largo in cima (mezze larghezze m0 in basso e m1 in alto)
function cuneo(M, pt, dc, y0, y1, m0, m1, f0, f1, col, uv = PIATTO) {
  const { a, n } = versi(pt), k = (y1 - y0) / Math.hypot(y1 - y0, m1 - m0), t = (m1 - m0) / Math.hypot(y1 - y0, m1 - m0);
  M.poli([pt(dc - m0, y0, f1), pt(dc + m0, y0, f1), pt(dc + m1, y1, f1), pt(dc - m1, y1, f1)], n, uv, col);
  M.poli([pt(dc - m1, y1, f0), pt(dc + m1, y1, f0), pt(dc + m1, y1, f1), pt(dc - m1, y1, f1)], [0, 1, 0], uv, col);
  M.poli([pt(dc - m0, y0, f0), pt(dc + m0, y0, f0), pt(dc + m0, y0, f1), pt(dc - m0, y0, f1)], [0, -1, 0], uv, mescola(col, OMBRA, 0.5));
  for (const v of [-1, 1]) M.poli([pt(dc + v * m0, y0, f0), pt(dc + v * m0, y0, f1), pt(dc + v * m1, y1, f1), pt(dc + v * m1, y1, f0)], [a[0] * v * k, -t, a[2] * v * k], uv, mescola(col, OMBRA, 0.18));
}
// Una modanatura: il profilo [[sporto, quota], ...] (dal basso in alto: lo sporto dal filo del muro, la quota sopra il punto) tirato
// lungo i punti [x, y, z]. Agli angoli le fasce si incontrano a ugnatura; ai capi liberi il profilo è chiuso da un tappo.
//   o.fuori = [nx, nz] da che parte sporge (per una corsa dritta) oppure o.pianta = il poligono attorno a cui gira; o.chiusa; o.tappi = false
function modanatura(M, pts, profilo, col, o = {}) {
  const n = pts.length, chiusa = !!o.chiusa, nl = chiusa ? n : n - 1, nor = [], colDi = typeof col === 'function' ? col : () => col;
  for (let i = 0; i < nl; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; let f = [dz / l, -dx / l];
    if (o.fuori ? f[0] * o.fuori[0] + f[1] * o.fuori[1] < 0 : o.pianta ? nelPoligono((a[0] + b[0]) / 2 + f[0] * 0.2, (a[2] + b[2]) / 2 + f[1] * 0.2, o.pianta) : false) f = [-f[0], -f[1]];
    nor.push(f); }
  const ugna = pts.map((p, i) => { if (!chiusa && i === 0) return nor[0]; if (!chiusa && i === n - 1) return nor[nl - 1]; const f0 = nor[(i - 1 + nl) % nl], f1 = nor[i % nl], k = Math.max(0.3, 1 + f0[0] * f1[0] + f0[1] * f1[1]); return [(f0[0] + f1[0]) / k, (f0[1] + f1[1]) / k]; });
  const P = (i, j) => { const p = pts[i % n], u = ugna[i % n], q = profilo[j]; return [p[0] + u[0] * q[0], p[1] + q[1], p[2] + u[1] * q[0]]; };
  let tot = 0; const cum = [0]; for (let j = 0; j + 1 < profilo.length; j++) { tot += Math.hypot(profilo[j + 1][0] - profilo[j][0], profilo[j + 1][1] - profilo[j][1]); cum.push(tot); }
  const vDi = j => 0.348 + (tot > 0.37 ? 0.116 * cum[j] / tot : cum[j] / T); let corsa = 0;
  for (let i = 0; i < nl; i++) { const f = nor[i], a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[2] - a[2]), u0 = corsa / T, u1 = (corsa + l) / T; corsa += l;
    for (let j = 0; j + 1 < profilo.length; j++) { const q0 = profilo[j], q1 = profilo[j + 1], ds = q1[0] - q0[0], dy = q1[1] - q0[1], lp = Math.hypot(ds, dy); if (lp < 1e-6) continue;
      const verso = [f[0] * dy / lp, -ds / lp, f[1] * dy / lp], pp = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], base = colDi(pp[0]);
      M.poli(pp, normale(pp[0], pp[1], pp[2], verso), [[u0, vDi(j)], [u1, vDi(j)], [u1, vDi(j + 1)], [u0, vDi(j + 1)]], verso[1] < -0.5 ? mescola(base, OMBRA, 0.5) : verso[1] > 0.5 ? base : mescola(base, OMBRA, 0.06 * (j % 2))); } }
  if (!chiusa && o.tappi !== false) for (const [i, v] of [[0, -1], [n - 1, 1]]) { if (Array.isArray(o.tappi) && !o.tappi[i ? 1 : 0]) continue; const f = nor[i ? nl - 1 : 0], dir = [-f[1] * v, 0, f[0] * v], a = pts[i ? n - 2 : 0], b = pts[i ? n - 1 : 1], lungo = [(b[0] - a[0]) * v, 0, (b[2] - a[2]) * v];
    const verso = dir[0] * lungo[0] + dir[2] * lungo[2] >= 0 ? dir : [-dir[0], 0, -dir[2]], orlo = profilo.map((q, j) => P(i, j)), p = pts[i], u = profilo[profilo.length - 1], w = profilo[0];
    if (Math.abs(u[0]) > 1e-4) orlo.push([p[0], p[1] + u[1], p[2]]); if (Math.abs(w[0]) > 1e-4) orlo.push([p[0], p[1] + w[1], p[2]]);
    if (orlo.length > 2) M.poli(orlo, verso, PIATTO, colDi(orlo[0])); }
}
// Una ghiera a gradini attorno a un arco: il profilo [[oltre il raggio, fuori dal muro], ...] girato da a0 ad a1 (in radianti, 0 = verso +d)
// attorno al centro (dc, yc) di un muro dato da pt(d, y, fuori). Le normali sono morbide lungo l'arco
function ghiera(M, pt, dc, yc, r, profilo, seg, col, a0 = 0, a1 = Math.PI) {
  const { a, n } = versi(pt); let tot = 0; const cum = [0]; for (let j = 0; j + 1 < profilo.length; j++) { tot += Math.hypot(profilo[j + 1][0] - profilo[j][0], profilo[j + 1][1] - profilo[j][1]); cum.push(tot); }
  const colDi = typeof col === 'function' ? col : () => col;
  for (let j = 0; j + 1 < profilo.length; j++) { const q0 = profilo[j], q1 = profilo[j + 1], dr = q1[0] - q0[0], df = q1[1] - q0[1], l = Math.hypot(dr, df); if (l < 1e-6) continue;
    const nr = -df / l, nf = dr / l, v0 = 0.348 + 0.116 * cum[j] / tot, v1 = 0.348 + 0.116 * cum[j + 1] / tot, nn = b => [a[0] * Math.cos(b) * nr + n[0] * nf, Math.sin(b) * nr, a[2] * Math.cos(b) * nr + n[2] * nf];
    const P = (b, q) => pt(dc + Math.cos(b) * (r + q[0]), yc + Math.sin(b) * (r + q[0]), q[1]);
    for (let k = 0; k < seg; k++) { const b0 = a0 + (a1 - a0) * k / seg, b1 = a0 + (a1 - a0) * (k + 1) / seg, u0 = r * b0 / 1.3, u1 = r * b1 / 1.3, pp = [P(b0, q0), P(b1, q0), P(b1, q1), P(b0, q1)];
      M.poli(pp, nn((b0 + b1) / 2), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], colDi(pp[0]), null, [nn(b0), nn(b1), nn(b1), nn(b0)]); } }
}
// la matrice che posa una scultura contro un muro: l'origine in o = [x, y, z], x lungo il muro (alla destra di chi guarda), z verso fuori
// (f = [nx, nz]); k = la scala, zs = quanto è schiacciata contro il muro (l'altorilievo), ry = quanto si gira, specchio = a specchio
function contro(o, f, k = 1, zs = 1, ry = 0, specchio = false, rz = 0) {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(f[1], 0, -f[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f[0], 0, f[1])).setPosition(o[0], o[1], o[2]);
  m.multiply(new THREE.Matrix4().makeScale(specchio ? -k : k, k, k * zs)); if (rz) m.multiply(new THREE.Matrix4().makeRotationZ(rz)); if (ry) m.multiply(new THREE.Matrix4().makeRotationY(ry)); return m;
}
// posa una scultura (una geometria di scultura.js) in un mucchio: m = la matrice, col = il colore, oppure una funzione di (x, y, z) della
// scultura prima di posarla (serve a scurire ciò che sta in fondo al rilievo, contro il muro)
function posa(M, g, m, col = CHIARA, uv = PIATTO) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index.array, base = M.p.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), gira = m.determinant() < 0;
  for (let i = 0; i < P.count; i++) { const c = typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i)) : col, k = C ? [C.getX(i), C.getY(i), C.getZ(i)] : BIANCO;
    v.fromBufferAttribute(P, i).applyMatrix4(m); M.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); M.n.push(v.x, v.y, v.z); M.u.push(uv[0], uv[1]); M.c.push(c[0] * k[0], c[1] * k[1], c[2] * k[2]); }
  for (let i = 0; i < I.length; i += 3) { if (gira) M.i.push(base + I[i], base + I[i + 2], base + I[i + 1]); else M.i.push(base + I[i], base + I[i + 1], base + I[i + 2]); }
}
// il chiaroscuro di un rilievo: scuro in fondo (z0), chiaro dove sporge (z1)
const rilevato = (z0, z1, fondo = 0.66) => (x, y, z) => { const k = misto(fondo, 1.04, liscio(z0, z1, z)); return [k * 1.01, k, k * 0.97]; };
const MAT = (x, y, z, s = 1, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(s[0], s[1], s[2]) : new THREE.Vector3(s, s, s));

// ---------- le sculture del ponte, fatte con gli attrezzi di scultura.js (guardano verso +z, i piedi a y = 0) ----------
// l'arcangelo Gabriele: la destra levata verso la Vergine (che sta dalla parte di +x), le ali aperte dietro le spalle
// il nimbo: un disco dietro il capo
const nimbo = (y = 1.7) => tornio([[0, 0], [0.2, 0], [0.215, 0.015], [0.2, 0.03], [0, 0.03]], 8 * FINE).rotateX(Math.PI / 2).translate(0, y, -0.15);
function gabriele() {
  const g = [figura({ braccio: 1, libro: false, barba: false }), nimbo()];
  for (const s of [-1, 1]) g.push(ala(s).applyMatrix4(MAT(s * 0.2, 1.16, -0.12, 0.92, 0, 0, -s * 0.42)));
  return scolpisci(g);
}
// la Vergine annunciata: il capo velato, le mani al petto, il leggio col libro aperto dalla parte da cui arriva l'angelo (+x)
function annunciata() {
  const g = [figura({ velo: true, libro: false, barba: false }), nimbo(1.71)];
  g.push(tornio([[0.12, 0], [0.12, 0.06], [0.05, 0.12], [0.045, 0.74], [0.1, 0.82]], 4 + 2 * FINE).translate(0.6, 0, 0.1), cassa(-0.17, 0.17, -0.02, 0.02, -0.13, 0.13).applyMatrix4(MAT(0.6, 0.88, 0.1, 1, 0, 0, 0.5)), cassa(-0.15, 0.15, 0.02, 0.045, -0.11, 0.11).applyMatrix4(MAT(0.6, 0.88, 0.1, 1, 0, 0, 0.5)));
  return scolpisci(g);
}
// san Marco: la barba, il Vangelo nella sinistra
function sanMarco() { return scolpisci([figura({}), nimbo()]); }
// san Teodoro: giovane, armato, l'asta nella destra, lo scudo a terra alla sinistra e il drago sotto i piedi
function sanTeodoro() {
  const g = [figura({ barba: false, libro: false, asta: 1.66 }).translate(0, 0.12, 0), nimbo(1.82)];
  g.push(uovo(0.2, 0.33, 0.07, -0.4, 0.5, 0.12), uovo(0.06, 0.06, 0.05, -0.4, 0.5, 0.18, null, 5, 3));
  g.push(condotto([[-0.62, 0.05, 0.08, 0.025], [-0.42, 0.1, 0.13, 0.06], [-0.1, 0.12, 0.16, 0.085, 0.11], [0.25, 0.11, 0.15, 0.075, 0.1], [0.46, 0.13, 0.14, 0.05]], 3 + 2 * FINE), uovo(0.11, 0.06, 0.07, 0.56, 0.14, 0.14, null, 5, 3), uovo(0.05, 0.03, 0.05, 0.67, 0.13, 0.14, null, 4, 3));
  return scolpisci(g);
}
// la colomba dello Spirito Santo nella raggiera: le ali aperte, il capo in alto, la coda a ventaglio. Larga quasi un metro, il centro nell'origine
function colomba() {
  const g = [giro([[0, 0.5, 0.33], [0.03, 0.48, 0.31], [0.05, 0.27, 0.27], [0.06, 0, 0]], 12 * FINE).rotateX(Math.PI / 2)];
  g.push(uovo(0.085, 0.14, 0.075, 0, -0.01, 0.13), uovo(0.052, 0.055, 0.055, 0, 0.15, 0.17, null, 6, 4), condotto([[0, 0.14, 0.22, 0.016], [0, 0.115, 0.27, 0.004]], 4), uovo(0.1, 0.13, 0.03, 0, -0.24, 0.1, null, 6, 3));
  for (const s of [-1, 1]) g.push(ala(s).applyMatrix4(MAT(s * 0.05, 0.02, 0.15, [0.42, 0.42, 0.2], 0, 0, -s * 0.95)));
  return scolpisci(g);
}
// uno stemma senza insegne: lo scudo bombato con la banda, i cartocci ai lati, il cimiero. Alto 0,85, largo 0,8, il piede nell'origine
function stemma() {
  const L = 3 + FINE, g = [veste([[0, 0.02, 0.3, 0, 0, 0.03], [0.08, 0.14, 0.3, 0, 0, 0.03], [0.22, 0.24, 0.3, 0, 0, 0.03], [0.42, 0.29, 0.28, 0, 0, 0.03], [0.6, 0.29, 0.28, 0, 0, 0.03], [0.68, 0.25, 0.28, 0, 0, 0.03]], 6 * FINE, null, 0)];
  g.push(condotto([[-0.2, 0.58, 0.095, 0.05, 0.02], [0.2, 0.22, 0.095, 0.05, 0.02]], 4));
  for (const s of [-1, 1]) g.push(condotto([[s * 0.16, 0.74, 0.03, 0.035, 0.03], [s * 0.33, 0.68, 0.04, 0.045, 0.035], [s * 0.385, 0.45, 0.05, 0.04, 0.035], [s * 0.33, 0.2, 0.04, 0.04, 0.03], [s * 0.16, 0.02, 0.03, 0.03, 0.03]], L), uovo(0.065, 0.065, 0.045, s * 0.2, 0.76, 0.03, null, 5, 3), uovo(0.05, 0.05, 0.04, s * 0.2, 0.0, 0.03, null, 5, 3));
  g.push(uovo(0.1, 0.065, 0.06, 0, 0.76, 0.05, null, 6, 3), uovo(0.05, 0.05, 0.045, 0, 0.84, 0.05, null, 5, 3));
  return scolpisci(g);
}

// ---------- le tre tele ----------
function nuovaTela(lato) { const t = document.createElement('canvas'); t.width = t.height = lato; return t; }

// la pietra d'Istria a conci: sei corsi su 3,2 metri, si ripete in tutti e due i versi. È quasi bianca: la tinta la danno i vertici
function telaPietra() {
  const N = 1024, t = nuovaTela(N), c = t.getContext('2d', { willReadFrequently: true }), rnd = casuale(7), corsi = 6, hc = N / corsi, giunti = [];
  c.fillStyle = '#f2eee6'; c.fillRect(0, 0, N, N);
  for (let k = 0; k < corsi; k++) { const inizio = rnd() * 300, xs = []; for (let x = inizio; x < inizio + N - 170; x += 220 + rnd() * 240) xs.push(x);
    xs.forEach((x0, q) => { const x1 = q + 1 < xs.length ? xs[q + 1] : inizio + N, g = 233 + rnd() * 17, caldo = rnd() * 8; c.fillStyle = `rgb(${g | 0},${g - 2 - caldo * 0.3 | 0},${g - 9 - caldo | 0})`;
      for (const dx of [0, -N]) c.fillRect(x0 + dx, k * hc, x1 - x0 + 1, hc + 1); giunti.push([x0 % N, k * hc]); }); }
  const im = c.getImageData(0, 0, N, N), d = im.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, m = Math.sin(x * TAU / N * 3 + Math.sin(y * TAU / N * 2) * 2) * Math.sin(y * TAU / N * 5 + x * TAU / N) * 5, r = (rnd() - 0.5) * 13 + m; d[i] += r; d[i + 1] += r; d[i + 2] += r * 0.9; }
  c.putImageData(im, 0, 0);
  for (let q = 0; q < 40; q++) { const x = rnd() * N, y = rnd() * (N - 320), l = 60 + rnd() * 240, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, 'rgba(96,88,70,.15)'); g.addColorStop(1, 'rgba(96,88,70,0)'); c.fillStyle = g; c.fillRect(x, y, 3 + rnd() * 9, l); }
  for (let q = 0; q < 500; q++) { c.fillStyle = `rgba(80,74,60,${0.05 + rnd() * 0.1})`; c.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  // le venature sottili della pietra d'Istria, i segni corti della martellina, lo sporco che si ferma sopra i giunti
  c.lineWidth = 1; for (let q = 0; q < 26; q++) { let x = rnd() * N, y = rnd() * N; c.strokeStyle = `rgba(${rnd() < 0.5 ? '128,118,98' : '255,253,246'},${0.1 + rnd() * 0.12})`; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += 14 + rnd() * 40; y += (rnd() - 0.5) * 26; c.lineTo(x, y); } c.stroke(); }
  for (let q = 0; q < 1500; q++) { const x = rnd() * N, y = rnd() * N, l = 3 + rnd() * 5; c.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '84,78,64'},${0.05 + rnd() * 0.06})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l); c.stroke(); }
  for (let k = 0; k < corsi; k++) { const g = c.createLinearGradient(0, (k + 1) * hc - 16, 0, (k + 1) * hc); g.addColorStop(0, 'rgba(84,76,60,0)'); g.addColorStop(1, 'rgba(84,76,60,.14)'); c.fillStyle = g; c.fillRect(0, (k + 1) * hc - 16, N, 16); }
  for (let k = 0; k <= corsi; k++) { c.fillStyle = 'rgba(66,60,48,.55)'; c.fillRect(0, k * hc - 1.5, N, 3); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, k * hc + 1.5, N, 1.5); }
  for (const [x, y] of giunti) { c.fillStyle = 'rgba(66,60,48,.5)'; c.fillRect(x - 1, y, 2.5, hc); c.fillStyle = 'rgba(255,255,255,.32)'; c.fillRect(x + 1.5, y, 1.5, hc); }
  return t;
}

// i riquadri dell'atlante, in punti su 2048: [x, y, larghezza, altezza] del primo; le varianti gli stanno a fianco
const R = {
  botteghe: [0, 0, 256, 320], lapide: [1024, 0, 768, 256],
  piombo: [0, 1792, 2048, 256], coppi: [0, 448, 2048, 128], fregio: [0, 576, 2048, 64], intonaco: [0, 640, 2048, 256],
  fArco: [0, 896, 96, 240], fPiccola: [768, 896, 96, 120], fGrata: [768, 1016, 96, 120], cArco: [1536, 896, 96, 250],
  portone: [0, 1152, 256, 256], lucernario: [256, 1152, 256, 256], porta: [512, 1152, 128, 256],
  retro: [0, 1408, 256, 320], palina: [1024, 1408, 128, 256], legno: [1152, 1408, 512, 128], triglifi: [0, 1728, 2048, 64], tovaglia: [1152, 1536, 128, 128],
};
// da (a, b) nel riquadro (a da sinistra, b dal basso, fra 0 e 1) alle coordinate della tela
const uvR = (nome, k = 0) => { const [x, y, w, alt] = R[nome], x0 = x + k * w; return (a, b) => [(x0 + 1.5 + a * (w - 3)) / 2048, 1 - (y + 1.5 + (1 - b) * (alt - 3)) / 2048]; };
// le fasce che si ripetono per il lungo: u libero, b da 0 (in basso) a 1
const uvFascia = nome => { const [, y, , alt] = R[nome]; return (u, b) => [u, 1 - (y + 2.5 + (1 - b) * (alt - 5)) / 2048]; };
const Y_INTONACO_0 = -1.5, Y_INTONACO_1 = 20.7;

function bottega(c, x, y, k, luce) {
  const r = casuale(40 + k), w = 256, alt = 320, legno = ['#3b2a1e', '#2d4034', '#4a2d22', '#2b3644'][k % 4];
  c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, alt); c.clip();
  c.fillStyle = luce ? '#000' : '#1d1712'; c.fillRect(0, 0, w, alt);
  // la lunetta: persiane scure a stecche dietro l'inferriata
  if (!luce) { c.fillStyle = '#20282a'; c.fillRect(0, 0, w, 124); for (let yy = 4; yy < 122; yy += 10) { c.fillStyle = '#151b1d'; c.fillRect(0, yy, w, 5); c.fillStyle = 'rgba(126,140,142,.3)'; c.fillRect(0, yy + 5, w, 1.6); }
    c.fillStyle = '#1a2022'; c.fillRect(123, 0, 10, 124); c.strokeStyle = 'rgba(8,8,8,.8)'; c.lineWidth = 2; c.beginPath(); for (let q = 14; q < w; q += 20) { c.moveTo(q, 70); c.lineTo(q, 124); } c.moveTo(0, 72); c.lineTo(w, 72); c.moveTo(0, 98); c.lineTo(w, 98); c.stroke(); }
  // la fascia dell'insegna, di legno, col nome generico della bottega
  c.fillStyle = luce ? '#000' : ['#4a3323', '#2b3a31', '#5a2c24', '#2c3440'][k % 4]; c.fillRect(0, 120, w, 26);
  if (!luce) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 143, w, 3); c.fillStyle = '#d9c489'; c.font = '600 17px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['V E T R I', 'M A S C H E R E', 'O R E F I C E R I A', 'P E L L E T T E R I A'][k % 4], 128, 133); }
  // la vetrina con la merce sui ripiani, e la porta
  const portaSx = k % 2 === 0, px = portaSx ? 10 : 166, vx = portaSx ? 98 : 10, vw = 148;
  { const g = c.createLinearGradient(0, 146, 0, 280); g.addColorStop(0, luce ? '#ffdc9a' : '#3d4d58'); g.addColorStop(1, luce ? '#e9a556' : '#1e262c'); c.fillStyle = g; c.fillRect(vx, 146, vw, 134); }
  for (let rip = 0; rip < 3; rip++) { const yy = 186 + rip * 34; c.fillStyle = luce ? 'rgba(70,40,12,.85)' : '#6a5440'; c.fillRect(vx, yy, vw, 3);
    for (let q = 0; q < 7; q++) { const a1 = r(), a2 = r(), a3 = r(), a4 = r(), a5 = r(), cx = vx + 13 + q * 20 + a1 * 5, ha = 10 + a2 * 14; c.fillStyle = luce ? `hsla(${a3 * 45 + 8},75%,${38 + a5 * 22}%,.9)` : `hsl(${a3 * 360},${45 + a4 * 35}%,${34 + a5 * 26}%)`; c.beginPath(); c.ellipse(cx, yy - ha / 2, 4.5 + a4 * 3, ha / 2, 0, 0, TAU); c.fill(); } }
  c.strokeStyle = luce ? '#000' : legno; c.lineWidth = 7; c.strokeRect(vx, 146, vw, 134);
  c.fillStyle = luce ? '#000' : legno; c.fillRect(px, 146, 80, 152);
  c.fillStyle = luce ? '#b5743a' : '#28323a'; c.fillRect(px + 12, 158, 56, 64);
  if (!luce) { c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 3; c.strokeRect(px + 12, 234, 56, 52); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.strokeRect(px + 3, 149, 74, 146); c.fillStyle = '#b79a52'; c.fillRect(px + (portaSx ? 66 : 8), 226, 6, 6); }
  if (k === 3) { c.fillStyle = luce ? '#000' : '#8f9496'; c.fillRect(6, 146, w - 12, 152); if (!luce) { for (let yy = 148; yy < 298; yy += 6) { c.fillStyle = 'rgba(40,44,46,.45)'; c.fillRect(6, yy, w - 12, 1.6); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(6, yy + 1.6, w - 12, 1.4); } c.fillStyle = '#5d6264'; c.fillRect(6, 290, w - 12, 8); } }
  c.fillStyle = luce ? '#000' : '#aaa393'; c.fillRect(0, 298, w, 22);
  c.restore();
}
// il retro delle botteghe, verso le rampe di fuori e il canale: la lunetta a persiana, il traverso di pietra, le ante di tavole grigio scuro
function retro(c, x, y, k, luce) {
  const r = casuale(70 + k), w = 256, alt = 320;
  c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, alt); c.clip();
  c.fillStyle = luce ? '#000' : '#262d30'; c.fillRect(0, 0, w, alt);
  if (luce) { if (k === 1) { c.fillStyle = '#e9a85a'; c.fillRect(150, 176, 50, 44); } c.restore(); return; }
  for (let yy = 5; yy < 126; yy += 11) { c.fillStyle = '#171d1f'; c.fillRect(0, yy, w, 6); c.fillStyle = 'rgba(132,146,150,.34)'; c.fillRect(0, yy + 6, w, 1.8); }
  c.fillStyle = '#1d2426'; c.fillRect(122, 0, 12, 128);
  c.fillStyle = '#ece8dd'; c.fillRect(0, 126, w, 20); c.fillStyle = 'rgba(52,46,38,.55)'; c.fillRect(0, 146, w, 4); c.fillStyle = 'rgba(120,112,96,.35)'; c.fillRect(0, 126, w, 2);
  for (let q = 0; q < 16; q++) { const g = 40 + r() * 15; c.fillStyle = `rgb(${g - 5 | 0},${g + 3 | 0},${g + 7 | 0})`; c.fillRect(q * 16, 150, 15, 150); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(q * 16 + 15, 150, 1, 150); }
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(126, 150, 4, 150); c.fillRect(0, 226, w, 3); c.fillStyle = 'rgba(150,160,162,.18)'; c.fillRect(0, 229, w, 1.5);
  if (k === 1) { c.fillStyle = '#11161a'; c.fillRect(148, 174, 54, 48); c.fillStyle = '#39505c'; c.fillRect(153, 179, 44, 38); c.strokeStyle = '#1b2022'; c.lineWidth = 3; c.beginPath(); c.moveTo(175, 179); c.lineTo(175, 217); c.stroke(); }
  if (k === 2) { c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(20, 160, 90, 136); c.strokeStyle = 'rgba(160,170,172,.25)'; c.lineWidth = 2; c.strokeRect(20, 160, 90, 136); }
  if (k === 3) { c.strokeStyle = 'rgba(10,10,10,.85)'; c.lineWidth = 2.4; c.beginPath(); for (let q = 150; q < 226; q += 13) { c.moveTo(140, q); c.lineTo(240, q); } for (let q = 140; q <= 240; q += 14) { c.moveTo(q, 150); c.lineTo(q, 226); } c.stroke(); }
  for (let q = 0; q < 26; q++) { const sx = r() * w, sy = 150 + r() * 120, l = 20 + r() * 60, g = c.createLinearGradient(0, sy, 0, sy + l); g.addColorStop(0, 'rgba(170,178,176,.16)'); g.addColorStop(1, 'rgba(170,178,176,0)'); c.fillStyle = g; c.fillRect(sx, sy, 3 + r() * 5, l); }
  c.fillStyle = '#b9b4a6'; c.fillRect(0, 300, w, 20); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 298, w, 3);
  c.restore();
}
// la palina da gondola: le fasce bianche e rosse che salgono a spirale (il riquadro si ripete girando attorno al palo)
function telaPalina(c, x, y) {
  c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, 128, 256); c.clip(); c.fillStyle = '#f1ede4'; c.fillRect(0, 0, 128, 256);
  c.fillStyle = '#b3261f'; for (let q = -2; q < 9; q++) { c.beginPath(); c.moveTo(0, q * 32 + 32); c.lineTo(128, q * 32); c.lineTo(128, q * 32 + 16); c.lineTo(0, q * 32 + 48); c.closePath(); c.fill(); }
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0.5, 'rgba(50,60,42,0)'); g.addColorStop(0.72, 'rgba(50,60,42,.5)'); g.addColorStop(1, 'rgba(34,44,30,.9)'); c.fillStyle = g; c.fillRect(0, 0, 128, 256);
  c.restore();
}
// le tavole di legno dei pontili e dei pali: grigio bruno, con le fughe
function telaLegno(c, x, y) {
  const r = casuale(31); c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, 512, 128); c.clip();
  for (let q = 0; q < 16; q++) { const g = 96 + r() * 34; c.fillStyle = `rgb(${g | 0},${g * 0.86 | 0},${g * 0.7 | 0})`; c.fillRect(q * 32, 0, 32, 128); c.fillStyle = 'rgba(30,22,14,.6)'; c.fillRect(q * 32, 0, 2, 128); }
  for (let q = 0; q < 240; q++) { c.fillStyle = `rgba(${r() < 0.5 ? '40,30,20' : '190,176,150'},${0.05 + r() * 0.1})`; c.fillRect(r() * 512, r() * 128, 1.5 + r() * 2, 10 + r() * 50); }
  c.restore();
}
// il fregio dorico degli archi in cima: triglifi e metope lisce
function telaTriglifi(c) {
  const [x, y, w, alt] = R.triglifi; c.fillStyle = '#ebe7dc'; c.fillRect(x, y, w, alt);
  for (let q = 0; q < 32; q++) { const cx = x + q * 64; c.fillStyle = '#f3f0e7'; c.fillRect(cx + 6, y + 6, 26, alt - 12); c.fillStyle = 'rgba(70,62,50,.6)'; for (const dx of [11, 18, 25]) c.fillRect(cx + dx, y + 9, 2.6, alt - 20); c.fillStyle = 'rgba(70,62,50,.35)'; c.fillRect(cx + 32, y + 6, 2, alt - 12); }
  c.fillStyle = 'rgba(70,62,50,.5)'; c.fillRect(x, y, w, 3); c.fillRect(x, y + alt - 4, w, 4); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x, y + 3, w, 2);
}

// l'iscrizione della lapide (la cornice, le orecchie e la cimasa sono di pietra vera): lettere incise, con l'ombra e il filo di luce
function lapide(c, x, y) {
  const [, , w, alt] = R.lapide, r = casuale(3); c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, alt); c.clip(); c.fillStyle = '#dbd6c8'; c.fillRect(0, 0, w, alt);
  for (let q = 0; q < 90; q++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,252,244' : '112,102,84'},${0.04 + r() * 0.07})`; c.fillRect(r() * w, r() * alt, 20 + r() * 110, 2 + r() * 9); }
  for (let q = 0; q < 26; q++) { const sx = r() * w, sy = r() * alt * 0.6, l = 40 + r() * 150, g = c.createLinearGradient(0, sy, 0, sy + l); g.addColorStop(0, 'rgba(92,84,66,.2)'); g.addColorStop(1, 'rgba(92,84,66,0)'); c.fillStyle = g; c.fillRect(sx, sy, 2 + r() * 7, l); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  ['PONS · RIVOALTI', 'ANNO · DOMINI', 'M · D · X · C · I'].forEach((t, k) => { c.font = `${k ? 50 : 58}px Georgia, 'Times New Roman', serif`; const ty = 56 + k * 72; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(t, w / 2 + 1.6, ty + 1.8); c.fillStyle = 'rgba(58,50,40,.85)'; c.fillText(t, w / 2, ty); });
  c.restore();
}
// il piombo dei tetti: la patina a chiazze, le colature chiare dell'ossido che scendono verso la gronda (in basso), le giunte sfalsate
// dei fogli e, ogni sessanta centimetri, il rotolo dipinto (sui computer gli sta sopra quello vero)
function fasciaPiombo(c) {
  const [x, y, w, alt] = R.piombo, r = casuale(5), g = c.createLinearGradient(0, y, 0, y + alt); g.addColorStop(0, '#adb0ae'); g.addColorStop(1, '#989c9b'); c.fillStyle = g; c.fillRect(x, y, w, alt);
  c.save(); c.beginPath(); c.rect(x, y, w, alt); c.clip();
  for (let q = 0; q < 1700; q++) { c.fillStyle = `rgba(${r() < 0.55 ? '236,238,236' : '66,70,74'},${0.025 + r() * 0.06})`; c.fillRect(x + r() * w, y + r() * alt, 8 + r() * 60, 3 + r() * 18); }
  for (let q = 0; q < 520; q++) { const sx = x + r() * w, sy = y + r() * alt * 0.85, l = 30 + r() * 130, gg = c.createLinearGradient(0, sy, 0, sy + l), tono = r() < 0.72 ? '242,244,242' : '58,62,68'; gg.addColorStop(0, `rgba(${tono},.2)`); gg.addColorStop(1, `rgba(${tono},0)`); c.fillStyle = gg; c.fillRect(sx, sy, 1.5 + r() * 5, l); }
  for (let q = 0; q < 16; q++) { const sx = x + q * 128 + 64;
    for (const f of q % 2 ? [0.24, 0.62] : [0.42, 0.8]) { const ys = y + f * alt; c.fillStyle = 'rgba(38,42,46,.45)'; c.fillRect(sx - 64, ys, 128, 2); c.fillStyle = 'rgba(240,244,244,.42)'; c.fillRect(sx - 64, ys + 2, 128, 1.6); c.fillStyle = 'rgba(38,42,46,.1)'; c.fillRect(sx - 64, ys + 3.6, 128, 7); }
    c.fillStyle = 'rgba(238,242,244,.6)'; c.fillRect(sx - 5, y, 5, alt); c.fillStyle = '#9a9fa1'; c.fillRect(sx, y, 4, alt); c.fillStyle = 'rgba(38,42,46,.5)'; c.fillRect(sx + 4, y, 4, alt); }
  c.restore();
}
function fasciaCoppi(c) {
  const [x, y, w, alt] = R.coppi, r = casuale(9), hr = alt / 6;
  for (let col = 0; col < 64; col++) for (let rig = 0; rig < 6; rig++) { c.fillStyle = `hsl(${13 + r() * 15},${36 + r() * 22}%,${39 + r() * 17}%)`; c.fillRect(x + col * 32, y + rig * hr, 32, hr + 1); }
  for (let col = 0; col < 64; col++) { const g = c.createLinearGradient(x + col * 32, 0, x + col * 32 + 32, 0); g.addColorStop(0, 'rgba(30,14,8,.6)'); g.addColorStop(0.2, 'rgba(30,14,8,.15)'); g.addColorStop(0.55, 'rgba(255,235,210,.2)'); g.addColorStop(0.9, 'rgba(30,14,8,.3)'); g.addColorStop(1, 'rgba(30,14,8,.6)'); c.fillStyle = g; c.fillRect(x + col * 32, y, 32, alt); }
  for (let rig = 0; rig <= 6; rig++) { c.fillStyle = 'rgba(40,20,10,.5)'; c.fillRect(x, y + rig * hr - 1.5, w, 3); c.fillStyle = 'rgba(255,235,210,.18)'; c.fillRect(x, y + rig * hr + 1.5, w, 2); }
  for (let q = 0; q < 260; q++) { c.fillStyle = `rgba(${r() < 0.5 ? '70,74,56' : '214,206,180'},${0.1 + r() * 0.18})`; c.beginPath(); c.arc(x + r() * w, y + r() * alt, 2 + r() * 6, 0, TAU); c.fill(); }
}
function fasciaFregio(c) {
  const [x, y, w, alt] = R.fregio; c.fillStyle = '#e6e1d4'; c.fillRect(x, y, w, alt);
  c.fillStyle = 'rgba(80,72,58,.5)'; c.fillRect(x, y + 5, w, 2.5); c.fillRect(x, y + alt - 8, w, 2.5); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x, y + 7.5, w, 2); c.fillRect(x, y + alt - 5.5, w, 2);
  for (let q = 0; q < 8; q++) { const cx = x + q * 256;
    c.fillStyle = 'rgba(70,62,50,.5)'; c.beginPath(); c.arc(cx + 66, y + 34, 18, 0, TAU); c.fill(); c.fillStyle = q % 2 ? '#476650' : '#7d2f3b'; c.beginPath(); c.arc(cx + 64, y + 32, 17, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(cx + 59, y + 27, 8, 0, TAU); c.fill();
    c.fillStyle = 'rgba(70,62,50,.5)'; c.fillRect(cx + 150, y + 20, 86, 28); c.fillStyle = q % 2 ? '#7d2f3b' : '#476650'; c.fillRect(cx + 148, y + 18, 86, 28); c.strokeStyle = '#efeadd'; c.lineWidth = 2; c.strokeRect(cx + 152, y + 22, 78, 20); }
}
// l'intonaco chiaro del Fondaco, da sotto il pelo dell'acqua (in basso) alla cima dei merli: la base di pietra bagnata, le colature
function fasciaIntonaco(c) {
  const [x, y, w, alt] = R.intonaco, r = casuale(21), py = Y => y + alt - (Y - Y_INTONACO_0) / (Y_INTONACO_1 - Y_INTONACO_0) * alt;
  c.fillStyle = '#ebe0cc'; c.fillRect(x, y, w, alt);
  for (let q = 0; q < 420; q++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,248,232' : '150,128,100'},${0.025 + r() * 0.05})`; c.fillRect(x + r() * w, y + r() * alt, 30 + r() * 150, 14 + r() * 60); }
  for (let q = 0; q < 150; q++) { const sx = x + r() * w, sy = y + r() * alt * 0.8, l = 20 + r() * 80, g = c.createLinearGradient(0, sy, 0, sy + l); g.addColorStop(0, 'rgba(120,102,80,.1)'); g.addColorStop(1, 'rgba(120,102,80,0)'); c.fillStyle = g; c.fillRect(sx, sy, 2 + r() * 6, l); }
  { const g = c.createLinearGradient(0, py(4), 0, py(1.9)); g.addColorStop(0, 'rgba(120,100,78,0)'); g.addColorStop(1, 'rgba(120,100,78,.3)'); c.fillStyle = g; c.fillRect(x, py(4), w, py(1.9) - py(4)); }
  c.fillStyle = '#e4e0d5'; c.fillRect(x, py(1.9), w, py(0.9) - py(1.9));
  { const g = c.createLinearGradient(0, py(0.9), 0, y + alt); g.addColorStop(0, '#c8c3b3'); g.addColorStop(0.3, '#7c7960'); g.addColorStop(1, '#3d4434'); c.fillStyle = g; c.fillRect(x, py(0.9), w, y + alt - py(0.9)); }
  c.fillStyle = 'rgba(70,62,50,.45)'; c.fillRect(x, py(1.9) - 1, w, 2); for (let q = 0; q < 34; q++) c.fillRect(x + q * 60.2 + (q % 2) * 20, py(1.9), 2, py(0.9) - py(1.9));
}
// i vetri di una finestra: di giorno scuri col riflesso del cielo, di sera (tela delle luci) accesi o spenti
function vetrata(c, x, y, w, alt, o, luce) {
  c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, alt); c.clip();
  if (luce) { c.fillStyle = '#000'; c.fillRect(0, 0, w, alt); if (o.accesa) { const g = c.createLinearGradient(0, 0, 0, alt); g.addColorStop(0, '#ffd68c'); g.addColorStop(1, '#e2924a'); c.fillStyle = g; c.fillRect(0, 0, w, alt); if (o.tenda) { c.fillStyle = 'rgba(255,238,205,.4)'; c.fillRect(0, alt * 0.3, w, alt * 0.7); } } }
  else { const g = c.createLinearGradient(0, 0, 0, alt); g.addColorStop(0, '#5f788d'); g.addColorStop(0.45, '#2d3a45'); g.addColorStop(1, '#1b232a'); c.fillStyle = g; c.fillRect(0, 0, w, alt);
    if (o.tenda) { c.fillStyle = 'rgba(228,216,192,.55)'; c.fillRect(0, alt * 0.3, w, alt * 0.7); c.strokeStyle = 'rgba(120,104,80,.35)'; c.lineWidth = 1.5; for (let q = 1; q < 8; q++) { c.beginPath(); c.moveTo(q * w / 8, alt * 0.3); c.lineTo(q * w / 8 + 2, alt); c.stroke(); } }
    c.fillStyle = 'rgba(255,255,255,.09)'; c.beginPath(); c.moveTo(0, alt * 0.5); c.lineTo(w, alt * 0.14); c.lineTo(w, alt * 0.3); c.lineTo(0, alt * 0.66); c.fill(); }
  c.strokeStyle = luce ? '#000' : (o.telaio ?? '#e7e2d5'); c.lineWidth = 6; c.strokeRect(1, 1, w - 2, alt - 2); c.lineWidth = 4; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, alt); for (const f of o.traversi ?? []) { c.moveTo(0, alt * f); c.lineTo(w, alt * f); } c.stroke();
  if (o.grata) { c.strokeStyle = luce ? 'rgba(0,0,0,.85)' : '#1f2326'; c.lineWidth = 2.6; c.beginPath(); for (let q = 12; q < w; q += 14) { c.moveTo(q, 0); c.lineTo(q, alt); } for (let q = 12; q < alt; q += 18) { c.moveTo(0, q); c.lineTo(w, q); } c.stroke(); }
  c.restore();
}
function portone(c, x, y, luce) {
  c.save(); c.translate(x, y); c.fillStyle = luce ? '#000' : '#6f6658'; c.fillRect(0, 0, 256, 256);
  if (!luce) { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(20,16,12,.55)'); g.addColorStop(1, 'rgba(20,16,12,.15)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
  c.fillStyle = luce ? '#000' : '#d8d3c6'; c.beginPath(); c.moveTo(62, 256); c.lineTo(62, 110); c.arc(128, 110, 66, Math.PI, 0); c.lineTo(194, 256); c.closePath(); c.fill();
  c.fillStyle = luce ? '#000' : '#3a2a1f'; c.beginPath(); c.moveTo(74, 256); c.lineTo(74, 110); c.arc(128, 110, 54, Math.PI, 0); c.lineTo(182, 256); c.closePath(); c.fill();
  c.fillStyle = luce ? '#f0b467' : '#27313a'; c.beginPath(); c.arc(128, 108, 46, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = luce ? '#000' : '#241a13'; c.lineWidth = 4; c.beginPath(); c.moveTo(128, 62); c.lineTo(128, 256); c.moveTo(74, 110); c.lineTo(182, 110); c.stroke();
  if (!luce) { c.fillStyle = '#8e7a4a'; for (let q = 0; q < 4; q++) for (const sx of [92, 110, 146, 164]) c.fillRect(sx, 132 + q * 30, 4, 4); }
  c.restore();
}
function lucernario(c, x, y, luce) {
  c.save(); c.translate(x, y); const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, luce ? '#6a5334' : '#a9c3d6'); g.addColorStop(1, luce ? '#3e311f' : '#6f8ea6'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = luce ? '#000' : '#eef1f2'; c.lineWidth = 5; c.beginPath(); for (let q = 0; q <= 8; q++) { c.moveTo(q * 32, 0); c.lineTo(q * 32, 256); c.moveTo(0, q * 32); c.lineTo(256, q * 32); } c.stroke();
  c.restore();
}
function porta(c, x, y, luce) {
  c.save(); c.translate(x, y); c.fillStyle = luce ? '#000' : '#3d2c20'; c.fillRect(0, 0, 128, 256);
  c.fillStyle = luce ? '#e5a55b' : '#26303a'; c.beginPath(); c.arc(64, 66, 56, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = luce ? '#000' : '#20160f'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, 0); c.lineTo(64, 256); c.moveTo(0, 68); c.lineTo(128, 68); for (let q = 1; q < 4; q++) { const a = Math.PI * q / 4; c.moveTo(64, 66); c.lineTo(64 - Math.cos(a) * 58, 66 - Math.sin(a) * 58); } c.stroke();
  if (!luce) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; for (const sx of [10, 72]) for (const sy of [84, 168]) c.strokeRect(sx, sy, 46, 70); c.fillStyle = '#9a8450'; c.fillRect(54, 160, 5, 12); c.fillRect(69, 160, 5, 12); }
  c.restore();
}
// l'atlante (2048 punti di disegno: sui computer la tela è il doppio, 4096) e, con luce = true, la tela delle luci (1024, stesso disegno:
// nero dove non si accende niente)
function telaAtlante(luce) {
  const lato = luce ? 1024 : 2048 * FINE, t = nuovaTela(lato), c = t.getContext('2d'); c.scale(lato / 2048, lato / 2048);
  c.fillStyle = luce ? '#000' : '#8c877c'; c.fillRect(0, 0, 2048, 2048);
  for (let k = 0; k < 4; k++) { bottega(c, k * 256, 0, k, luce); retro(c, R.retro[0] + k * 256, R.retro[1], k, luce); }
  if (!luce) { telaPalina(c, R.palina[0], R.palina[1]); telaLegno(c, R.legno[0], R.legno[1]); telaTriglifi(c); c.fillStyle = '#f4f1ea'; c.fillRect(...R.tovaglia); }
  if (!luce) { lapide(c, R.lapide[0], R.lapide[1]); fasciaPiombo(c); fasciaCoppi(c); fasciaFregio(c); fasciaIntonaco(c); }
  for (let k = 0; k < 8; k++) vetrata(c, R.fArco[0] + k * 96, R.fArco[1], 96, 240, { accesa: [1, 0, 1, 1, 0, 1, 0, 1][k], tenda: k % 3 === 1, traversi: [0.3, 0.66] }, luce);
  for (let k = 0; k < 8; k++) vetrata(c, R.fPiccola[0] + k * 96, R.fPiccola[1], 96, 120, { accesa: [0, 1, 0, 0, 1, 0, 1, 0][k], traversi: [0.5] }, luce);
  for (let k = 0; k < 8; k++) vetrata(c, R.fGrata[0] + k * 96, R.fGrata[1], 96, 120, { accesa: k % 4 === 2, grata: true }, luce);
  for (let k = 0; k < 5; k++) vetrata(c, R.cArco[0] + k * 96, R.cArco[1], 96, 250, { accesa: [1, 0, 1, 0, 0][k], tenda: k === 1, grata: k === 4, traversi: [0.28, 0.52, 0.76] }, luce);
  portone(c, R.portone[0], R.portone[1], luce); lucernario(c, R.lucernario[0], R.lucernario[1], luce); porta(c, R.porta[0], R.porta[1], luce);
  return t;
}

// ---------- i pezzi che si ripetono ----------
// la parte di un poligono dove t (lungo l'asse del ponte) sta fra t0 e t1: ogni punto [x, z, t] porta con sé la sua t
function fetta(pt, t0, t1) {
  const taglia = (lista, soglia, sopra) => { const o = [];
    for (let i = 0; i < lista.length; i++) { const a = lista[i], b = lista[(i + 1) % lista.length], da = sopra ? a[2] >= soglia : a[2] <= soglia, db = sopra ? b[2] >= soglia : b[2] <= soglia;
      if (da) o.push(a); if (da !== db) { const f = (soglia - a[2]) / (b[2] - a[2]); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, soglia]); } }
    return o; };
  const o = taglia(pt, t0, true); return o.length < 3 ? o : taglia(o, t1, false);
}
// una balaustra lungo i punti [x, y, z] del bordo (y = il piano di calpestio): zoccolo, pilastrini, colonnine e corrimano; f = [nx, nz] verso fuori
function balaustra(B, pts, f) {
  const M = B.pietra, c = pts.map(p => [p[0] + f[0] * 0.16, p[1], p[2] + f[1] * 0.16]), d = [0];
  for (let i = 1; i < c.length; i++) d.push(d[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][2] - c[i - 1][2]));
  const tot = d[d.length - 1]; if (tot < 0.8) return;
  const a = q => { let i = 1; while (i < d.length - 1 && d[i] < q) i++; const k = (q - d[i - 1]) / ((d[i] - d[i - 1]) || 1); return [misto(c[i - 1][0], c[i][0], k), misto(c[i - 1][1], c[i][1], k), misto(c[i - 1][2], c[i][2], k)]; };
  const ul = c[c.length - 1], dir = [(ul[0] - c[0][0]) / tot, (ul[2] - c[0][2]) / tot];
  for (let i = 1; i < c.length; i++) { trave(M, c[i - 1], c[i], f, 0.15, -0.16, 0.18, ISTRIA); if (B.ricco) { trave(M, c[i - 1], c[i], f, 0.12, 0.88, 0.94, ISTRIA, false, true); trave(M, c[i - 1], c[i], f, 0.17, 0.94, 1.04, CHIARA, false, true); trave(M, c[i - 1], c[i], f, 0.13, 1.04, 1.08, CHIARA); } else trave(M, c[i - 1], c[i], f, 0.16, 0.94, 1.08, CHIARA, false, true);
    if (!B.colonnine) trave(M, c[i - 1], c[i], f, 0.05, 0.18, 0.94, OMBRA); }
  const np = Math.max(1, Math.round(tot / 2.5));
  for (let k = 0; k <= np; k++) { const q = a(tot * k / np); scatola(M, q[0], q[2], dir, 0.18, 0.18, q[1] - 0.16, q[1] + 1.13, ISTRIA); scatola(M, q[0], q[2], dir, 0.22, 0.22, q[1] + 1.13, q[1] + 1.2, CHIARA); }
  if (B.colonnine) for (let k = 0; k < np; k++) { const q0 = tot * k / np + 0.26, q1 = tot * (k + 1) / np - 0.26, n = Math.max(1, Math.round((q1 - q0) / 0.3)); for (let j = 0; j < n; j++) { const q = a(q0 + (q1 - q0) * (j + 0.5) / n); B.colonnine.push([q[0], q[1] + 0.18, q[2]]); } }
}
// una lanterna: il vetro che di sera si accende (più largo in cima), il cappello a piramide col pomo e il fondo di ferro, e (se appesa) la catena
function lanterna(B, x, y, z, catena = 0) {
  if (!B.luce) return; const a = [1, 0], r0 = 0.085, r1 = 0.13, y0 = y - 0.36, q = (dx, dz, yy) => [x + dx, yy, z + dz];
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tx = -nz, tz = nx;
    B.luce.poli([q(nx * r0 - tx * r0, nz * r0 - tz * r0, y0), q(nx * r0 + tx * r0, nz * r0 + tz * r0, y0), q(nx * r1 + tx * r1, nz * r1 + tz * r1, y), q(nx * r1 - tx * r1, nz * r1 - tz * r1, y)], [nx, 0.1, nz], PIATTO, BIANCO);
    B.ferro.poli([q(nx * 0.17 - tx * 0.17, nz * 0.17 - tz * 0.17, y + 0.03), q(nx * 0.17 + tx * 0.17, nz * 0.17 + tz * 0.17, y + 0.03), q(0, 0, y + 0.19)], [nx, 0.9, nz], PIATTO, FERRO);
    const e = [x + (nx + tx) * r0, 0, z + (nz + tz) * r0], g = [x + (nx + tx) * r1, 0, z + (nz + tz) * r1]; trave(B.ferro, [e[0], y0, e[2]], [g[0], y, g[2]], [tz, -tx], 0.012, -0.012, 0.012, FERRO, false, true); }
  scatola(B.ferro, x, z, a, 0.17, 0.17, y, y + 0.03, FERRO, true); scatola(B.ferro, x, z, a, 0.03, 0.03, y + 0.17, y + 0.23, FERRO); scatola(B.ferro, x, z, a, 0.1, 0.1, y0 - 0.04, y0, FERRO, true); scatola(B.ferro, x, z, a, 0.035, 0.035, y0 - 0.1, y0 - 0.04, FERRO, true);
  if (catena) scatola(B.ferro, x, z, a, 0.015, 0.015, y + 0.23, y + 0.05 + catena, FERRO);
}
// una falda di tetto dalla gronda (e0, e1) al colmo (c0, c1), a strisce di 2,4 m per ripetere la fascia dei coppi (o del piombo)
function falda(M, e0, e1, c0, c1, fascia, passoU, colore = BIANCO, lungaStriscia = 2.4, u0 = 0) {
  const mx = (c0[0] + c1[0] - e0[0] - e1[0]) / 2, my = (c0[1] + c1[1] - e0[1] - e1[1]) / 2, mz = (c0[2] + c1[2] - e0[2] - e1[2]) / 2, ns = Math.max(1, Math.ceil(Math.hypot(mx, my, mz) / lungaStriscia));
  const dx = e1[0] - e0[0], dz = e1[2] - e0[2], l = Math.hypot(dx, dz) || 1, u = p => u0 + ((p[0] - e0[0]) * dx + (p[2] - e0[2]) * dz) / l / passoU;
  const ex = e1[0] - e0[0], ey = e1[1] - e0[1], ez = e1[2] - e0[2]; let n = [ey * mz - ez * my, ez * mx - ex * mz, ex * my - ey * mx]; const ln = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / ln); if (n[1] < 0) n = n.map(v => -v);
  const tra = (a, b, k) => [misto(a[0], b[0], k), misto(a[1], b[1], k), misto(a[2], b[2], k)];
  for (let k = 0; k < ns; k++) { const a = tra(e0, c0, k / ns), b = tra(e1, c1, k / ns), c = tra(e1, c1, (k + 1) / ns), dd = tra(e0, c0, (k + 1) / ns); M.poli([a, b, c, dd], n, [fascia(u(a), 0), fascia(u(b), 0), fascia(u(c), 1), fascia(u(dd), 1)], colore); }
}

// ---------- il ponte ----------
function ponte(B, cime) {
  const M = B.pietra, nL = [LX, 0, LZ];
  // le sculture che tornano più volte: lo stemma, la voluta delle orecchie delle lapidi
  const geoStemma = stemma(), geoVoluta = scolpisci([uovo(0.085, 0.085, 0.045, 0, 0, 0.015, null, 4 * FINE, 2 * FINE), uovo(0.04, 0.04, 0.035, 0, 0, 0.05, null, 5, 3)]);
  // i due fianchi sul canale: da capo a capo della sagoma, con la normale verso fuori
  const fianchi = [[P9, P8], [P19, P20]].map(([pa, pb]) => { const sa = sDi(pa[0], pa[1]), sb = sDi(pb[0], pb[1]), dx = pb[0] - pa[0], dz = pb[1] - pa[1], l = Math.hypot(dx, dz); let f = [dz / l, -dx / l]; if (f[0] * ((pa[0] + pb[0]) / 2 - OX) + f[1] * ((pa[1] + pb[1]) / 2 - OZ) < 0) f = [-f[0], -f[1]];
    const p = s => { const k = (s - sa) / (sb - sa); return [pa[0] + dx * k, pa[1] + dz * k]; };
    return { pa, pb, sa, sb, f, p, alto: s => { const q = p(s); return quota(q[0], q[1]); }, p3: (s, y, fuori = 0) => { const q = p(s); return [q[0] + f[0] * fuori, y, q[1] + f[1] * fuori]; } }; });
  const sulFianco = (x, z) => fianchi.some(F => { const dx = F.pb[0] - F.pa[0], dz = F.pb[1] - F.pa[1], l2 = dx * dx + dz * dz, k = ((x - F.pa[0]) * dx + (z - F.pa[1]) * dz) / l2; return k > -0.001 && k < 1.001 && Math.abs((x - F.pa[0]) * dz - (z - F.pa[1]) * dx) / Math.sqrt(l2) < 0.06; });

  // l'arco: un segmento di cerchio da riva a riva; la chiave più alta che lascia posto a ghiera e cornicione sotto tutti e due i fianchi
  const SC = (RIVA_1 + RIVA_2) / 2, MEZZA = (RIVA_2 - RIVA_1) / 2, Y0 = 0.45, GROSSO = 0.86; let YC = 3, RAGGIO = 0;
  for (let yc = FRECCIA + 0.05; yc > 3; yc -= 0.05) { const fr = yc - Y0, rg = (MEZZA * MEZZA + fr * fr) / (2 * fr); let va = true;
    for (let s = RIVA_1; s <= RIVA_2 && va; s += 0.5) { const ya = yc - rg + Math.sqrt(rg * rg - (s - SC) ** 2); for (const F of fianchi) if (ya + GROSSO * 1.12 + 0.32 > F.alto(s)) va = false; }
    if (va) { YC = yc; break; } }
  { const fr = YC - Y0; RAGGIO = (MEZZA * MEZZA + fr * fr) / (2 * fr); }
  const CY = YC - RAGGIO, FI0 = Math.asin(MEZZA / RAGGIO), NS = 40;
  const arco = (s, r = RAGGIO) => Math.abs(s - SC) < r ? Math.max(Y0, CY + Math.sqrt(r * r - (s - SC) ** 2)) : Y0;

  // 1. il piano di calpestio: gradini bassi lungo le linee di ugual quota, col bordo bianco e le lastre grigie
  {
    const D = B.impalcato, pts = SAGOMA.map(q => [q[0], q[1], lungoAsse(q[0], q[1])]), N = 40, dy = FRECCIA / N, naso = 0.16 / LUCE, uvT = uvLungo([-UZ, UX]);
    const uK = k => Math.acos(1 - 2 * k / N) / TAU, sale = k => 2 * uK(k) * TC, scende = k => TC + (1 - TC) * (1 - 2 * uK(k)), gradini = [];
    for (let k = 0; k < N - 1; k++) gradini.push({ t0: k ? sale(k) : -9, t1: sale(k + 1), y: 1 + (k + 0.5) * dy, fronti: k ? [0] : [] });
    gradini.push({ t0: sale(N - 1), t1: scende(N - 1), y: 1 + (N - 0.5) * dy, fronti: [0, 1] });
    for (let k = N - 2; k >= 0; k--) gradini.push({ t0: scende(k + 1), t1: k ? scende(k) : 9, y: 1 + (k + 0.5) * dy, fronti: k ? [1] : [] });
    for (const g of gradini) {
      const f = fetta(pts, g.t0, g.t1); if (f.length < 3) continue;
      const n0 = g.fronti.includes(0) ? Math.min(naso, (g.t1 - g.t0) * 0.4) : 0, n1 = g.fronti.includes(1) ? Math.min(naso, (g.t1 - g.t0) * 0.4) : 0;
      const pezzi = [[g.t0 + n0, g.t1 - n1, TRACHITE]]; if (n0) pezzi.push([g.t0, g.t0 + n0, CHIARA]); if (n1) pezzi.push([g.t1 - n1, g.t1, CHIARA]);
      for (const [ta, tb, col] of pezzi) { const q = fetta(pts, ta, tb); if (q.length >= 3) D.poli(q.map(v => [v[0], g.y, v[1]]), [0, 1, 0], uvSuolo, col); }
      for (let q = 0; q < f.length; q++) { const a = f[q], b = f[(q + 1) % f.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) continue;
        const su0 = Math.abs(a[2] - g.t0) < 1e-7 && Math.abs(b[2] - g.t0) < 1e-7, su1 = Math.abs(a[2] - g.t1) < 1e-7 && Math.abs(b[2] - g.t1) < 1e-7, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (su0 || su1) {
          // un taglio fra due gradini: se è il fronte di questo, l'alzata (solo dove il taglio sta davvero dentro la sagoma)
          if (!g.fronti.includes(su0 ? 0 : 1)) continue; const verso = su0 ? -1 : 1; if (!nelPoligono(mx - UX * verso * 0.02, mz - UZ * verso * 0.02, SAGOMA)) continue;
          D.poli([[a[0], g.y - dy, a[1]], [b[0], g.y - dy, b[1]], [b[0], g.y, b[1]], [a[0], g.y, a[1]]], [UX * verso, 0, UZ * verso], uvT, ALZATA);
        } else if (!sulFianco(mx, mz)) {
          // un lato vero della sagoma: il muretto che scende a terra
          let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (nelPoligono(mx + nx * 0.05, mz + nz * 0.05, SAGOMA)) { nx = -nx; nz = -nz; }
          D.poli([[a[0], 0.9, a[1]], [b[0], 0.9, b[1]], [b[0], g.y, b[1]], [a[0], g.y, a[1]]], [nx, 0, nz], uvLungo([nz, -nx]), ISTRIA);
        } }
    }
  }

  // 2. i fianchi: il muro di conci posati di sbieco sopra l'arco, l'archivolto a fasce, la cornice a mensole, la balaustra, i rilievi
  fianchi.forEach((F, nf) => {
    const n3 = [F.f[0], 0, F.f[1]], colF = p => p[1] < 0.6 ? mescola(ALGA, BAGNATA, liscio(-0.4, 0.6, p[1])) : mescola(BAGNATA, ISTRIA, liscio(0.6, 2.3, p[1]));
    // i conci dei pennacchi salgono di sbieco allontanandosi dalla chiave, a specchio dalle due parti
    const CS = Math.cos(0.6), SN = Math.sin(0.6), uvSbieco = p => { const a = Math.abs(sDi(p[0], p[2]) - SC), y = p[1]; return [(a * CS + y * SN) / T, (y * CS - a * SN) / T]; };
    const ss = []; for (let s = F.sa; s < F.sb - 0.3; s += 0.55) ss.push(s); ss.push(F.sb, SC, RIVA_1 - 1.5, RIVA_1 - 0.002, RIVA_1 + 0.002, RIVA_2 - 0.002, RIVA_2 + 0.002, RIVA_2 + 1.5); ss.sort((a, b) => a - b);
    const basso = s => s > RIVA_1 && s < RIVA_2 ? arco(s) : s > RIVA_1 - 1.501 && s < RIVA_2 + 1.501 ? -1.5 : 0.9;
    for (let i = 0; i + 1 < ss.length; i++) { const s0 = ss[i], s1 = ss[i + 1]; if (s1 - s0 < 1e-6) continue; const b0 = basso(s0), b1 = basso(s1), t0 = F.alto(s0) - 0.3, t1 = F.alto(s1) - 0.3, quote = [-9, 0.6, 2.3, 99];
      for (let k = 0; k < 3; k++) { const a0 = Math.min(t0, Math.max(b0, quote[k])), a1 = Math.min(t1, Math.max(b1, quote[k])), c0 = Math.min(t0, Math.max(b0, quote[k + 1])), c1 = Math.min(t1, Math.max(b1, quote[k + 1])), pp = [F.p3(s0, a0), F.p3(s1, a1)];
        if (c1 - a1 > 1e-4) pp.push(F.p3(s1, c1)); if (c0 - a0 > 1e-4) pp.push(F.p3(s0, c0)); if (pp.length > 2) M.poli(pp, n3, uvSbieco, colF); } }
    // l'archivolto: tre fasce modanate in aggetto, a conci messi a raggiera
    const ptF = (d, y, fuori = 0) => F.p3(d, y, fuori), colA = p => p[1] < 0.6 ? mescola(ALGA, BAGNATA, liscio(-0.4, 0.6, p[1])) : mescola(BAGNATA, CHIARA, liscio(0.6, 2, p[1]));
    ghiera(M, ptF, SC, CY, RAGGIO, [[0, 0], [0, 0.08], [0.3, 0.08], [0.3, 0.14], [0.6, 0.14], [0.68, 0.22], [GROSSO, 0.22], [GROSSO, 0]], NS, colA, Math.PI / 2 - FI0, Math.PI / 2 + FI0);
    // la chiave: un cuneo a due risalti che regge la cornice; verso la Riva del Vin porta la colomba nella raggiera, verso il Fondaco uno stemma
    cuneo(M, ptF, SC, YC - 0.16, YC + GROSSO + 0.14, 0.3, 0.42, 0, 0.3, CHIARA); cuneo(M, ptF, SC, YC - 0.08, YC + GROSSO + 0.14, 0.2, 0.3, 0.3, 0.35, CHIARA);
    if (nf) posa(M, colomba(), contro(F.p3(SC, YC + 0.42, 0.35), F.f, 0.95), rilevato(0, 0.14, 0.74)); else posa(M, geoStemma, contro(F.p3(SC, YC + 0.02, 0.35), F.f, 1), rilevato(0, 0.11, 0.74));
    // la cornice sotto la balaustra: il listello, il fregio liscio, la corona retta dalle mensole, la cimasa in aggetto
    const cs = []; for (let s = F.sa; s < F.sb - 0.45; s += 0.9) cs.push(s); cs.push(F.sb);
    modanatura(M, cs.map(s => F.p3(s, F.alto(s))), [[0, -0.8], [0.08, -0.8], [0.08, -0.72], [0.05, -0.7], [0.05, -0.3], [0.44, -0.3], [0.44, -0.17], [0.5, -0.15], [0.5, -0.06], [0.4, 0], [-0.06, 0]], CHIARA, { fuori: F.f });
    if (B.mensole) for (let s = F.sa + 0.35; s < F.sb - 0.25; s += 0.56) { const q = F.p3(s, F.alto(s) - 0.3, 0.05); B.mensole.push([q[0], q[1], q[2], Math.atan2(F.f[0], F.f[1])]); }
    balaustra(B, cs.map(s => F.p3(s, F.alto(s))), F.f);
    // I rilievi dei pennacchi, scolpiti ad altorilievo e in piedi su uno zoccolo accanto all'imposta. Verso il Fondaco (a monte) san Marco
    // e san Teodoro; dall'altra parte l'Annunciazione: l'arcangelo Gabriele e la Vergine (la colomba sta sulla chiave). Accanto a ogni
    // figura, verso il capo del ponte, la lapide con le orecchie e sopra lo stemma
    for (const lato of [-1, 1]) { let meglio = null;
      for (const dd of [MEZZA - 2.2, MEZZA - 1.4, MEZZA - 0.5, MEZZA + 0.6, MEZZA + 1.3]) { const sp = SC + lato * dd, dentro = Math.abs(sp - lato * 0.8 - SC); const yb = (dentro < RAGGIO + GROSSO ? Math.max(arco(sp - lato * 0.8, RAGGIO + GROSSO), 1.15) : 1.15) + 0.05, yt = F.alto(sp) - 0.78, posto = yt - yb; if (sp > F.sa + 1.2 && sp < F.sb - 1.2 && (!meglio || posto > meglio.posto + 0.05)) meglio = { sp, yb, yt, posto }; }
      if (!meglio || meglio.posto < 1.15) continue; const alt = Math.min(2.5, meglio.posto), ya = meglio.yb, sp = meglio.sp;
      // ogni figura è fatta col centro del ponte alla sua destra (+x): dove il centro sta a sinistra la si posa a specchio
      const [fatta, alta, x0, x1] = nf ? (lato > 0 ? [gabriele, 2.0, -0.46, 0.46] : [annunciata, 1.88, -0.4, 0.78]) : (lato > 0 ? [sanMarco, 1.88, -0.42, 0.42] : [sanTeodoro, 1.98, -0.7, 0.76]);
      const k = Math.min(1, (alt - 0.05) / alta), specchio = (nf ? 1 : -1) * lato < 0, sDa = x => sp - lato * x * k;
      const scolpita = (y0, kk, z0, z1, fondo = 0.62) => { const r = rilevato(z0, z1, fondo); return (x, y, z) => { const c = r(x, y, z), u = mescola(colF([0, y0 + y * kk, 0]), CHIARA, 0.45); return [c[0] * u[0], c[1] * u[1], c[2] * u[2]]; }; }, diPietra = y => mescola(colF([0, y, 0]), CHIARA, 0.5);
      const mensolone = (s0, s1, y, sp2) => modanatura(M, [F.p3(s0, y), F.p3(s1, y)], [[0, -0.95 * sp2], [0.22 * sp2, -0.86 * sp2], [0.6 * sp2, -0.46 * sp2], [0.86 * sp2, -0.32 * sp2], [0.86 * sp2, -0.15 * sp2], [sp2, -0.12 * sp2], [sp2, 0], [0, 0]], diPietra(y), { fuori: F.f });
      posa(M, fatta(), contro(F.p3(sp, ya, 0.19), F.f, k, 0.62, 0.3, specchio), scolpita(ya, k, -0.24, 0.1));
      mensolone(Math.min(sDa(x0), sDa(x1)) - 0.06, Math.max(sDa(x0), sDa(x1)) + 0.06, ya, 0.4);
      // il leone di san Marco, piccolo, su una mensola dalla parte dell'arco
      if (fatta === sanMarco && B.ricco) { const sc = sDa(1.02), yl = Math.max(ya, arco(sc - lato * 0.5, RAGGIO + GROSSO) + 0.2);
        posa(M, leone({}), contro(F.p3(sc, yl, 0.2), F.f, 0.31, 0.8, -0.3, specchio), scolpita(yl, 0.31, -0.45, 0.2)); mensolone(sc - 0.52, sc + 0.52, yl, 0.36); }
      // la lapide: la lastra con l'iscrizione, la cornice a due risalti, le orecchie a voluta, la cimasa e il piede; sopra, lo stemma
      const sl = sp + lato * 1.5, yT = Math.min(F.alto(sl - 0.7), F.alto(sl + 0.7)) - 0.84, disp = yT - 1.2; if (disp < 0.85 || sl < F.sa + 0.9 || sl > F.sb - 0.9) continue;
      const mw = 0.62, y0 = 1.3, y1 = y0 + disp * 0.44, ym = (y0 + y1) / 2, tl = uvR('lapide'), pl = diPietra(ym);
      blocco(M, ptF, sl - mw, sl + mw, y0, y1, 0, 0.05, pl);
      for (const [g0, g1, f0, f1] of B.ricco ? [[0, 0.07, 0.05, 0.11], [0.07, 0.1, 0.05, 0.08]] : [[0, 0.07, 0.05, 0.11]]) { blocco(M, ptF, sl - mw + g0, sl + mw - g0, y1 - g1, y1 - g0, f0, f1, pl); blocco(M, ptF, sl - mw + g0, sl + mw - g0, y0 + g0, y0 + g1, f0, f1, pl);
        for (const v of [-1, 1]) blocco(M, ptF, sl + v * (mw - g0), sl + v * (mw - g1), y0 + g1, y1 - g1, f0, f1, pl); }
      for (const v of [-1, 1]) { blocco(M, ptF, sl + v * mw, sl + v * (mw + 0.12), ym - (y1 - y0) * 0.3, ym + (y1 - y0) * 0.3, 0, 0.07, pl); if (B.ricco) for (const u of [-1, 1]) posa(M, geoVoluta, contro(F.p3(sl + v * (mw + 0.1), ym + u * (y1 - y0) * 0.33, 0.04), F.f, 1), scolpita(ym, 0, 0, 0.07, 0.78)); }
      modanatura(M, [F.p3(sl - mw - 0.05, y1), F.p3(sl + mw + 0.05, y1)], [[0, 0], [0.12, 0], [0.12, 0.035], [0.16, 0.055], [0.16, 0.09], [0, 0.09]], pl, { fuori: F.f });
      modanatura(M, [F.p3(sl - mw - 0.03, y0), F.p3(sl + mw + 0.03, y0)], [[0, -0.08], [0.1, -0.08], [0.1, -0.04], [0.13, -0.03], [0.13, 0], [0, 0]], pl, { fuori: F.f });
      B.atl.poli([F.p3(sl - mw + 0.1, y0 + 0.1, 0.053), F.p3(sl + mw - 0.1, y0 + 0.1, 0.053), F.p3(sl + mw - 0.1, y1 - 0.1, 0.053), F.p3(sl - mw + 0.1, y1 - 0.1, 0.053)], n3, nf ? [tl(1, 0), tl(0, 0), tl(0, 1), tl(1, 1)] : [tl(0, 0), tl(1, 0), tl(1, 1), tl(0, 1)], BIANCO);
      { const ks = Math.min(0.8, (yT - y1 - 0.12) / 0.89); if (ks > 0.3) posa(M, geoStemma, contro(F.p3(sl, y1 + 0.1, 0.02), F.f, ks), scolpita(y1 + 0.1, ks, 0, 0.11, 0.74)); } }
  });

  // 3. la volta sotto l'arco e le due spalle che scendono in acqua
  {
    const [FA, FB] = fianchi, colV = p => mescola(BAGNATA, VOLTA, liscio(0.2, 3, p[1])), larga = Math.hypot(FA.pa[0] - FB.pa[0], FA.pa[1] - FB.pa[1]) / T;
    for (let i = 0; i < NS; i++) { const f0 = -FI0 + 2 * FI0 * i / NS, f1 = -FI0 + 2 * FI0 * (i + 1) / NS, s0 = SC + RAGGIO * Math.sin(f0), s1 = SC + RAGGIO * Math.sin(f1), y0 = CY + RAGGIO * Math.cos(f0), y1 = CY + RAGGIO * Math.cos(f1), fm = (f0 + f1) / 2;
      const n0 = [-LX * Math.sin(f0), -Math.cos(f0), -LZ * Math.sin(f0)], n1 = [-LX * Math.sin(f1), -Math.cos(f1), -LZ * Math.sin(f1)], v0 = RAGGIO * f0 / T, v1 = RAGGIO * f1 / T;
      M.poli([FA.p3(s0, y0), FA.p3(s1, y1), FB.p3(s1, y1), FB.p3(s0, y0)], [-LX * Math.sin(fm), -Math.cos(fm), -LZ * Math.sin(fm)], [[0, v0], [0, v1], [larga, v1], [larga, v0]], colV, null, [n0, n1, n1, n0]); }
    for (const [s, v] of [[RIVA_1, 1], [RIVA_2, -1]]) M.poli([FA.p3(s, -1.5), FB.p3(s, -1.5), FB.p3(s, Y0 + 0.02), FA.p3(s, Y0 + 0.02)], [LX * v, 0, LZ * v], uvLungo([WX, WZ]), BAGNATA);
  }

  // 4. le balaustre sugli altri lati aperti, dove dal piano a terra c'è un salto
  for (const i of LATI_LIBERI) { const a = SAGOMA[i], b = SAGOMA[(i + 1) % SAGOMA.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = Math.ceil(l / 0.3); let f = [dir[1], -dir[0]], corsa = null;
    if (nelPoligono((a[0] + b[0]) / 2 + f[0] * 0.1, (a[1] + b[1]) / 2 + f[1] * 0.1, SAGOMA)) f = [-f[0], -f[1]];
    for (let k = 0; k <= n + 1; k++) { const d = Math.min(l, k * l / n), x = a[0] + dir[0] * d, z = a[1] + dir[1] * d, y = quota(x, z), alto = k <= n && y - 1 > 0.55;
      if (alto) (corsa ??= []).push([x, y, z]);
      if (!alto && corsa) { if (corsa.length > 4) balaustra(B, corsa.filter((p, q) => q % 3 === 0 || q === corsa.length - 1), f); corsa = null; } } }

  // 5. le due file di botteghe: sei arcate per parte e per rampa fra lesene col loro capitello, la ghiera a due fasce con la chiave a cuneo,
  // le imposte, il traverso (di pietra verso le rampe di fuori, il cassonetto dell'insegna verso la strada di mezzo), la cornice a dentelli
  // inclinata come la rampa; sopra, il tetto di piombo a schiena curva coi rotoli sulle giunte e il colmo
  const QF = 3.2, QR = 8.2, QM = 5.7, PASSO = 3.3, S_ARCO = 3.8, RB = 1.25, RITTI = 1.75, PROF = 0.42, piombo = uvFascia('piombo'), PIATTO_T = [0.33, 0.09];
  // il profilo del tetto dalla gronda al colmo: [quanto si è avanzati verso il colmo, quanto si è saliti]
  const TETTO = [[0, 0], [0.2, 0.3], [0.42, 0.56], [0.64, 0.8], [0.84, 0.96], [1, 1.05]], NT = TETTO.length - 1;
  const CORNICE = B.ricco ? [[0, -0.5], [0.04, -0.5], [0.04, -0.34], [0.07, -0.34], [0.07, -0.3], [0.05, -0.3], [0.05, -0.17], [0.2, -0.17], [0.2, -0.07], [0.25, -0.05], [0.25, 0], [0, 0]] : [[0, -0.5], [0.04, -0.5], [0.04, -0.3], [0.05, -0.3], [0.05, -0.17], [0.2, -0.17], [0.2, -0.05], [0.25, -0.05], [0.25, 0], [0, 0]];
  for (const lato of [1, -1]) {
    const gronda = s => h(s, lato * QM) + 4.0;
    for (const dir of [1, -1]) {
      const sr = []; for (let i = 0; i <= 6; i++) sr.push(dir * (S_ARCO + PASSO * i));
      for (const fronte of [true, false]) {
        const wf = lato * (fronte ? QF : QR), vs = fronte ? -lato : lato, f2 = [WX * vs, WZ * vs], n3 = [f2[0], 0, f2[1]], pt = (s, y, fuori = 0) => P3(s, wf + vs * fuori, y), gira = Math.atan2(f2[0], f2[1]);
        for (let i = 0; i < 6; i++) { const s0 = Math.min(sr[i], sr[i + 1]), s1 = Math.max(sr[i], sr[i + 1]), sm = (s0 + s1) / 2, yb = Math.min(h(s0, wf), h(s1, wf)) - 0.4, ys = h(sm, wf) + 0.1, yi = ys + RITTI, yk = yi + RB;
          const fo = foro(sm, ys, RB * 2, RITTI + RB, true, 10);
          M.poli([pt(s0, yb), pt(s1, yb), pt(s1, gronda(s1)), pt(s0, gronda(s0))], n3, uvPonte, ISTRIA, [fo.map(q => pt(q[0], q[1]))]);
          sguancio(M, fo, pt, nL, PROF, OMBRA);
          const variante = (i + (dir > 0 ? 0 : 1) + (lato > 0 ? 0 : 2)) % 4, tq = uvR(fronte ? 'botteghe' : 'retro', variante), ua = a => vs > 0 ? a : 1 - a;
          B.atl.poli(fo.map(q => pt(q[0], q[1], -PROF)), n3, fo.map(q => tq(ua((q[0] - (sm - RB)) / (2 * RB)), (q[1] - ys) / (RITTI + RB))), BIANCO);
          // la ghiera dell'arco a due fasce, le imposte a due risalti, la chiave a cuneo
          ghiera(M, pt, sm, yi, RB, B.ricco ? [[0, 0], [0, 0.05], [0.15, 0.05], [0.15, 0.09], [0.26, 0.09], [0.26, 0]] : [[0, 0.06], [0.26, 0.06], [0.26, 0]], 10, CHIARA);
          for (const v of [-1, 1]) { blocco(M, pt, sm + v * (RB - 0.02), sm + v * (RB + 0.2), yi - 0.17, yi - 0.05, 0, 0.11, CHIARA); if (B.ricco) blocco(M, pt, sm + v * (RB - 0.04), sm + v * (RB + 0.2), yi - 0.05, yi + 0.02, 0, 0.14, CHIARA); }
          cuneo(M, pt, sm, yk - 0.06, yk + 0.42, 0.12, 0.19, 0, 0.16, CHIARA); if (B.ricco) cuneo(M, pt, sm, yk + 0.01, yk + 0.42, 0.06, 0.12, 0.16, 0.2, CHIARA);
          if (!fronte) blocco(M, pt, sm - RB, sm + RB, ys + 1.6, ys + 1.86, -PROF, -PROF + 0.2, mescola(ISTRIA, CHIARA, 0.5));
          else { const q = (a, y, f) => pt(sm - RB + a * 2 * RB, y, f), b0 = 0.542, b1 = 0.626, y0 = ys + (RITTI + RB) * b0, y1 = ys + (RITTI + RB) * b1, fl = -PROF + 0.15, legno = tq(ua(0.02), 0.6);
            B.atl.poli([q(0, y0, fl), q(1, y0, fl), q(1, y1, fl), q(0, y1, fl)], n3, [tq(ua(0), b0), tq(ua(1), b0), tq(ua(1), b1), tq(ua(0), b1)], BIANCO);
            B.atl.poli([q(0, y1, -PROF), q(1, y1, -PROF), q(1, y1, fl), q(0, y1, fl)], [0, 1, 0], legno, [0.85, 0.85, 0.85]); B.atl.poli([q(0, y0, -PROF), q(1, y0, -PROF), q(1, y0, fl), q(0, y0, fl)], [0, -1, 0], legno, [0.45, 0.45, 0.45]); }
          // i dentelli sotto la corona della cornice
          if (B.dentelli) for (let j = 0; j < 13; j++) { const sd = sr[i] + (sr[i + 1] - sr[i]) * (j + 0.5) / 13, qd = pt(sd, gronda(sd) - 0.295, 0.05); B.dentelli.push([qd[0], qd[1], qd[2], gira]); }
          // verso la strada di mezzo, la tenda di tela sopra la vetrina (non su tutte)
          if (fronte && variante !== 3 && (i + (lato > 0 ? 0 : 1)) % 3 !== 2) { const yt2 = yi + 0.02, a = pt(sm - 1.18, yt2, 0.04), b = pt(sm + 1.18, yt2, 0.04), c2 = pt(sm + 1.18, yt2 - 0.42, 1.0), d = pt(sm - 1.18, yt2 - 0.42, 1.0), col = variante === 1 ? tinta('#7c2f2b') : TENDA;
            M.poli([a, b, c2, d], normale(a, b, c2, [0, 1, 0]), PIATTO_T, col); M.poli([a, b, c2, d], normale(a, b, c2, [0, -1, 0]), PIATTO_T, mescola(col, BUIO, 0.35));
            const e = [c2[0], c2[1] - 0.16, c2[2]], g = [d[0], d[1] - 0.16, d[2]]; M.poli([d, c2, e, g], n3, PIATTO_T, col);
            if (B.ricco) for (const v of [-1, 1]) { const p0 = pt(sm + v * 1.18, yt2, 0.04), p1 = pt(sm + v * 1.18, yt2 - 0.42, 1.0), p2 = pt(sm + v * 1.18, yt2 - 0.58, 1.0); M.poli([p0, p1, p2], [LX * v, 0, LZ * v], PIATTO_T, mescola(col, BUIO, 0.15)); M.poli([p0, p1, p2], [-LX * v, 0, -LZ * v], PIATTO_T, mescola(col, BUIO, 0.4)); } } }
        // le lesene fra un'arcata e l'altra: la base, il fusto, il collarino e l'abaco
        for (let i = 0; i <= 6; i++) { const sl = sr[i], yb = h(sl, wf) - 0.4, yt = gronda(sl) - 0.5;
          blocco(M, pt, sl - 0.21, sl + 0.21, yb, yt - 0.07, 0, 0.08, CHIARA, uvPonte); blocco(M, pt, sl - 0.27, sl + 0.27, yt - 0.07, yt + 0.01, 0, 0.13, CHIARA);
          if (B.ricco) { blocco(M, pt, sl - 0.24, sl + 0.24, yt - 0.2, yt - 0.16, 0, 0.105, CHIARA); blocco(M, pt, sl - 0.26, sl + 0.26, yb, yb + 0.66, 0, 0.12, CHIARA, uvPonte); } }
        // la cornice sotto la gronda: la fascia, il listello, il letto dei dentelli, la corona e la cimasa
        modanatura(M, sr.map(sq => pt(sq, gronda(sq))), CORNICE, CHIARA, { fuori: f2 });
        // la falda di piombo da questa parte: la schiena curva (le normali sono morbide), il bordo della gronda, i rotoli sulle giunte
        const we = fronte ? QF - 0.3 : QR + 0.3, tp = (s, k, su = 0) => P3(s, lato * (we + (QM - we) * TETTO[k][0]), gronda(s) - 0.02 + TETTO[k][1] + su), largo = Math.abs(QM - we);
        const nk = k => { const a = TETTO[Math.max(0, k - 1)], b = TETTO[Math.min(NT, k + 1)], dx = (b[0] - a[0]) * largo, dy = b[1] - a[1], l = Math.hypot(dx, dy); return [f2[0] * dy / l, dx / l, f2[1] * dy / l]; };
        for (let i = 0; i < 6; i++) { const sa = sr[i], sb = i === 5 ? sr[6] + dir * 0.25 : sr[i + 1], ua = Math.abs(sa) / 9.6, ub = Math.abs(sb) / 9.6;
          for (let k = 0; k < NT; k++) { const a = tp(sa, k), b = tp(sb, k), c2 = tp(sb, k + 1), d = tp(sa, k + 1); B.piombo.poli([a, b, c2, d], nk(k), [piombo(ua, TETTO[k][0]), piombo(ub, TETTO[k][0]), piombo(ub, TETTO[k + 1][0]), piombo(ua, TETTO[k + 1][0])], PIOMBO, null, [nk(k), nk(k), nk(k + 1), nk(k + 1)]); }
          const e0 = tp(sa, 0), e1 = tp(sb, 0); B.piombo.poli([e0, e1, [e1[0], e1[1] - 0.1, e1[2]], [e0[0], e0[1] - 0.1, e0[2]]], n3, [piombo(ua, 0), piombo(ub, 0), piombo(ub, 0.04), piombo(ua, 0.04)], PIOMBO);
          // il rotolo del colmo, una volta sola per le due falde
          if (fronte) for (const v of [-1, 1]) { const y0 = gronda(sa) + 1.02, y1 = gronda(sb) + 1.02, a = P3(sa, lato * QM + v * 0.11, y0), b = P3(sb, lato * QM + v * 0.11, y1), c2 = P3(sb, lato * QM, y1 + 0.1), d = P3(sa, lato * QM, y0 + 0.1); B.piombo.poli([a, b, c2, d], normale(a, b, c2, [WX * v, 1, WZ * v]), piombo(0.004, 0.5), v * lato > 0 ? [1.14, 1.15, 1.16] : [0.95, 0.96, 0.98]); } }
        if (B.costoloni) for (let q = 0; q < 60; q++) { const sa = 0.3 + 0.6 * q; if (sa < S_ARCO + 0.05 || sa > S_ARCO + PASSO * 6 + 0.2) continue; const sj = dir * sa, uq = piombo(0.004, 0.5);
          for (let k = 0; k < NT; k++) for (const v of [-1, 1]) { const a = tp(sj + v * 0.07, k, 0.005), b = tp(sj, k, 0.08), c2 = tp(sj, k + 1, 0.08), d = tp(sj + v * 0.07, k + 1, 0.005); B.piombo.poli([a, b, c2, d], normale(a, b, c2, [LX * v, 0.6, LZ * v]), uq, v * dir > 0 ? [1.16, 1.17, 1.18] : [0.9, 0.91, 0.93]); } }
      }
      // la testata verso il capo del ponte, sagomata come il tetto: un'arcata come le altre, chiusa dalle ante, fra due lesene
      const se = sr[6], yt = Math.min(h(se, lato * QF), h(se, lato * QR)) - 0.4, g = gronda(se) - 0.04, profilo = [P3(se, lato * QF, yt), P3(se, lato * QR, yt), P3(se, lato * QR, g)];
      for (let k = 1; k <= NT; k++) profilo.push(P3(se, lato * (QR + (QM - QR) * TETTO[k][0]), g + TETTO[k][1]));
      for (let k = NT - 1; k >= 1; k--) profilo.push(P3(se, lato * (QF + (QM - QF) * TETTO[k][0]), g + TETTO[k][1]));
      profilo.push(P3(se, lato * QF, g));
      const ptT = (d, y, fuori = 0) => P3(se + dir * fuori, lato * d, y), yd = h(se, lato * QM) + 0.1, yi = yd + RITTI, foT = foro(QM, yd, RB * 2, RITTI + RB, true, 10), tqT = uvR('retro', lato > 0 ? 0 : 2), uvT = uvLungo([WX, WZ]);
      M.poli(profilo, [LX * dir, 0, LZ * dir], uvT, ISTRIA, [foT.map(q => ptT(q[0], q[1]))]); sguancio(M, foT, ptT, [WX * lato, 0, WZ * lato], PROF, OMBRA);
      B.atl.poli(foT.map(q => ptT(q[0], q[1], -PROF)), [LX * dir, 0, LZ * dir], foT.map(q => tqT((q[0] - (QM - RB)) / (2 * RB), (q[1] - yd) / (RITTI + RB))), BIANCO);
      ghiera(M, ptT, QM, yi, RB, B.ricco ? [[0, 0], [0, 0.05], [0.15, 0.05], [0.15, 0.09], [0.26, 0.09], [0.26, 0]] : [[0, 0.06], [0.26, 0.06], [0.26, 0]], 10, CHIARA);
      for (const v of [-1, 1]) { blocco(M, ptT, QM + v * (RB - 0.02), QM + v * (RB + 0.36), yi - 0.17, yi - 0.05, 0, 0.11, CHIARA); blocco(M, ptT, QM + v * (RB - 0.04), QM + v * (RB + 0.39), yi - 0.05, yi + 0.02, 0, 0.14, CHIARA); }
      cuneo(M, ptT, QM, yi + RB - 0.06, yi + RB + 0.42, 0.12, 0.19, 0, 0.16, CHIARA); blocco(M, ptT, QM - RB, QM + RB, yd + 1.6, yd + 1.86, -PROF, -PROF + 0.2, mescola(ISTRIA, CHIARA, 0.5));
      for (const d of [QF + 0.26, QR - 0.26]) { blocco(M, ptT, d - 0.21, d + 0.21, yt, g - 0.54, 0, 0.08, CHIARA, uvT); blocco(M, ptT, d - 0.27, d + 0.27, g - 0.54, g - 0.46, 0, 0.13, CHIARA); blocco(M, ptT, d - 0.26, d + 0.26, yt, yd + 0.5, 0, 0.12, CHIARA, uvT); }
      modanatura(M, [P3(se, lato * (QF - 0.05), g), P3(se, lato * (QR + 0.05), g)], [[0, -0.46], [0.05, -0.46], [0.05, -0.2], [0.09, -0.2], [0.09, -0.12], [0.16, -0.12], [0.16, 0], [0, 0]], CHIARA, { fuori: [LX * dir, LZ * dir] });
      { const q = P3(se - dir * 0.5, lato * (QF - 0.42), h(se, lato * QF) + 3.1); lanterna(B, q[0], q[1], q[2]); }
    }
  }

  // 6. i due archi grandi in cima: i pilastri con le lesene doriche, la ghiera a gradini con la testa scolpita in chiave, la trabeazione
  // a triglifi che gira tutt'attorno, il frontone con le cornici a tre fasce e lo stemma nel timpano, la volta del passaggio, il tetto di piombo
  const TRAB = [[0, 0], [0.12, 0], [0.12, 0.2], [0.16, 0.2], [0.16, 0.26], [0.1, 0.26], [0.1, 0.6], [0.14, 0.6], [0.14, 0.67], [0.34, 0.67], [0.34, 0.8], [0.4, 0.82], [0.4, 0.9], [0, 0.9]], geoTesta = testa({});
  for (const lato of [1, -1]) {
    const w0 = lato * 2.5, w1 = lato * 8.85, yp = h(0, lato * QM), ya = yp - 1.3, MS = 3.8, RA = 2.3, ysp = yp + 3.7, TR0 = yp + 6.45, TR1 = yp + 7.35, CIMA = yp + 9;
    const arcoG = []; for (let k = 0; k <= 16; k++) { const a = Math.PI * (1 - k / 16); arcoG.push([Math.cos(a) * RA, ysp + Math.sin(a) * RA]); }
    const yq = s => TR1 + 0.02 + (CIMA - TR1 - 0.04) * (1 - Math.abs(s) / (MS + 0.34));
    for (const [wf, vs] of [[w0, -lato], [w1, lato]]) { const f2 = [WX * vs, WZ * vs], n3 = [f2[0], 0, f2[1]], pt = (s, y, fuori = 0) => P3(s, wf + vs * fuori, y), gira = Math.atan2(f2[0], f2[1]);
      const contorno = [[-MS, ya], [-RA, ya], ...arcoG, [RA, ya], [MS, ya], [MS, TR1], [0, CIMA - 0.25], [-MS, TR1]];
      M.poli(contorno.map(q => pt(q[0], q[1])), n3, uvPonte, ISTRIA);
      // la ghiera dell'arco grande, a tre fasce, e la chiave con la testa scolpita
      ghiera(M, pt, 0, ysp, RA, [[0, 0], [0, 0.05], [0.15, 0.05], [0.15, 0.09], [0.26, 0.09], [0.3, 0.14], [0.36, 0.14], [0.36, 0]], 16, CHIARA);
      cuneo(M, pt, 0, ysp + RA - 0.06, TR0, 0.2, 0.3, 0, 0.2, CHIARA); posa(M, geoTesta, contro(pt(0, ysp + RA - 0.02, 0.2), f2, 0.9), rilevato(0, 0.2, 0.7));
      for (const v of [-1, 1]) {
        // l'imposta dell'arco e lo zoccolo del pilastro
        blocco(M, pt, v * RA, v * (RA + 0.6), ysp - 0.2, ysp - 0.06, 0, 0.09, CHIARA); blocco(M, pt, v * RA, v * (RA + 0.6), ysp - 0.06, ysp, 0, 0.13, CHIARA);
        blocco(M, pt, v * RA, v * MS, ya, yp + 0.3, 0, 0.06, CHIARA, uvPonte);
        // la lesena dorica: il plinto, la base, il fusto, il collarino, l'echino e l'abaco
        const sc = v * 3.26, mz = 0.4;
        blocco(M, pt, sc - mz - 0.1, sc + mz + 0.1, ya, yp + 0.44, 0, 0.21, CHIARA, uvPonte); blocco(M, pt, sc - mz - 0.06, sc + mz + 0.06, yp + 0.44, yp + 0.55, 0, 0.17, CHIARA);
        blocco(M, pt, sc - mz, sc + mz, yp + 0.55, TR0 - 0.2, 0, 0.12, CHIARA, uvPonte);
        blocco(M, pt, sc - mz - 0.03, sc + mz + 0.03, TR0 - 0.4, TR0 - 0.35, 0, 0.15, CHIARA); blocco(M, pt, sc - mz - 0.05, sc + mz + 0.05, TR0 - 0.2, TR0 - 0.12, 0, 0.17, CHIARA); blocco(M, pt, sc - mz - 0.1, sc + mz + 0.1, TR0 - 0.12, TR0, 0, 0.22, CHIARA); }
      // il fregio: i triglifi in rilievo (dove i dettagli minuti non si costruiscono restano dipinti)
      if (B.triglifi) for (let k = 0; k < 13; k++) { const q = pt(-MS + 0.2 + k * (2 * MS - 0.4) / 12, TR0 + 0.26, 0.1); B.triglifi.push([q[0], q[1], q[2], gira]); }
      else { const tg = uvFascia('triglifi'), ua = -MS / 17.6, ub = MS / 17.6; B.atl.poli([pt(-MS, TR0 + 0.27, 0.103), pt(MS, TR0 + 0.27, 0.103), pt(MS, TR0 + 0.59, 0.103), pt(-MS, TR0 + 0.59, 0.103)], n3, [tg(ua, 0), tg(ub, 0), tg(ub, 1), tg(ua, 1)], BIANCO); }
      // il frontone: le due cornici inclinate a tre fasce, lo stemma nel timpano
      for (const v of [-1, 1]) modanatura(M, [pt(v * (MS + 0.34), yq(MS + 0.34)), pt(0, yq(0))], [[0, -0.36], [0.09, -0.36], [0.09, -0.29], [0.27, -0.29], [0.27, -0.14], [0.33, -0.12], [0.33, -0.02], [0, -0.02]], CHIARA, { fuori: f2, tappi: [true, false] });
      posa(M, geoStemma, contro(pt(0, TR1 + 0.1, 0.02), f2, 1.12), rilevato(0, 0.11, 0.72)); }
    // la trabeazione gira attorno al padiglione: architrave a due fasce con la tenia, fregio, cornice con la corona e la cimasa in aggetto
    { const giro4 = [P3(-MS, w0, TR0), P3(MS, w0, TR0), P3(MS, w1, TR0), P3(-MS, w1, TR0)]; modanatura(M, giro4, TRAB, CHIARA, { chiusa: true, pianta: giro4.map(q => [q[0], q[2]]) }); }
    // il passaggio: i due stipiti con l'imposta e la volta a botte
    const wa = Math.min(w0, w1), wb = Math.max(w0, w1), uvW = uvLungo([WX, WZ]);
    for (const v of [-1, 1]) { M.poli([P3(v * RA, wa, ya), P3(v * RA, wb, ya), P3(v * RA, wb, ysp), P3(v * RA, wa, ysp)], [-LX * v, 0, -LZ * v], uvW, mescola(ISTRIA, OMBRA, 0.4));
      trave(M, P3(v * (RA - 0.04), wa, 0), P3(v * (RA - 0.04), wb, 0), [LX, LZ], 0.04, ysp - 0.2, ysp - 0.06, mescola(CHIARA, OMBRA, 0.3), false, true); trave(M, P3(v * (RA - 0.06), wa, 0), P3(v * (RA - 0.06), wb, 0), [LX, LZ], 0.06, ysp - 0.06, ysp, mescola(CHIARA, OMBRA, 0.3), false, true); }
    for (let k = 0; k < 16; k++) { const a = arcoG[k], b = arcoG[k + 1], a0 = Math.PI * (1 - k / 16), a1 = Math.PI * (1 - (k + 1) / 16), am = (a0 + a1) / 2, nv = q => [-LX * Math.cos(q), -Math.sin(q), -LZ * Math.cos(q)];
      M.poli([P3(a[0], wa, a[1]), P3(b[0], wa, b[1]), P3(b[0], wb, b[1]), P3(a[0], wb, a[1])], nv(am), uvW, mescola(ISTRIA, OMBRA, 0.55), null, [nv(a0), nv(a1), nv(a1), nv(a0)]); }
    // i fianchi sopra i tetti delle botteghe, coi triglifi anche lì, e il tetto
    for (const v of [-1, 1]) { M.poli([P3(v * MS, wa, ya), P3(v * MS, wb, ya), P3(v * MS, wb, TR1), P3(v * MS, wa, TR1)], [LX * v, 0, LZ * v], uvW, ISTRIA);
      if (B.triglifi) for (let k = 0; k < 11; k++) { const q = P3(v * (MS + 0.1), wa + 0.2 + k * (wb - wa - 0.4) / 10, TR0 + 0.26); B.triglifi.push([q[0], q[1], q[2], Math.atan2(LX * v, LZ * v)]); }
      const e0 = P3(v * (MS + 0.44), wa - 0.46, TR1 + 0.02), e1 = P3(v * (MS + 0.44), wb + 0.46, TR1 + 0.02), c0 = P3(0, wa - 0.46, CIMA + 0.02), c1 = P3(0, wb + 0.46, CIMA + 0.02);
      falda(B.piombo, e0, e1, c0, c1, piombo, 9.6, BIANCO, 99); }
    { const q = P3(0, lato * QM, ysp + RA - 1.1); lanterna(B, q[0], q[1], q[2], 1.1); }
    cime.push(CIMA);
  }
}

// ---------- una facciata a piani: strisce di muro coi fori, e per ogni finestra sguancio, vetro, cornice e davanzale ----------
// muro = { p0, a, n, lunga }: capo, verso lungo il muro, normale verso fuori. fin = [{ d, ys, w, alt, arco, vetro: [nome, variante], prof, cornice, seg }]
function facciata(B, muro, y0, y1, fin, Mmuro, uvMuro, colMuro) {
  const { p0, a, n } = muro, n3 = [n[0], 0, n[1]], a3 = [a[0], 0, a[1]], pt = (d, y, fuori = 0) => [p0[0] + a[0] * d + n[0] * fuori, y, p0[1] + a[1] * d + n[1] * fuori];
  const fori = fin.map(f => foro(f.d, f.ys, f.w, f.alt, f.arco, f.seg ?? 8));
  Mmuro.poli([pt(0, y0), pt(muro.lunga, y0), pt(muro.lunga, y1), pt(0, y1)], n3, uvMuro, colMuro, fori.length ? fori.map(fo => fo.map(q => pt(q[0], q[1]))) : null);
  fin.forEach((f, k) => { const fo = fori[k], prof = f.prof ?? 0.22, cor = f.cornice ?? 0;
    sguancio(B.pietra, fo, pt, a3, prof, f.colSguancio ?? OMBRA, cor ? 0.05 : 0);
    if (f.vetro) { const tq = uvR(f.vetro[0], f.vetro[1]); (f.opaco ? B.atl : B.vetro).poli(fo.map(q => pt(q[0], q[1], -prof)), n3, fo.map(q => tq((q[0] - (f.d - f.w / 2)) / f.w, (q[1] - f.ys) / f.alt)), f.colVetro ?? BIANCO); }
    if (cor) { const fe = foro(f.d, f.ys, f.w, f.alt, f.arco, f.seg ?? 8, cor); for (let j = 1; j < fo.length; j++) { const j1 = (j + 1) % fo.length; B.pietra.poli([pt(fo[j][0], fo[j][1], 0.05), pt(fo[j1][0], fo[j1][1], 0.05), pt(fe[j1][0], fe[j1][1], 0.05), pt(fe[j][0], fe[j][1], 0.05)], n3, uvLungo(a), CHIARA); } }
    if (f.davanzale) trave(B.pietra, pt(f.d - f.w / 2 - 0.16, 0, 0.07), pt(f.d + f.w / 2 + 0.16, 0, 0.07), n, 0.07, f.ys - 0.14, f.ys, CHIARA, true, true); });
  return pt;
}
// i lati di una pianta, ciascuno col suo verso e la normale verso fuori
function lati(pianta) {
  let cx = 0, cz = 0; for (const p of pianta) { cx += p[0] / pianta.length; cz += p[1] / pianta.length; }
  return pianta.map((p0, i) => { const p1 = pianta[(i + 1) % pianta.length], lunga = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), a = [(p1[0] - p0[0]) / lunga, (p1[1] - p0[1]) / lunga]; let n = [a[1], -a[0]];
    if (nelPoligono((p0[0] + p1[0]) / 2 + n[0] * 0.2, (p0[1] + p1[1]) / 2 + n[1] * 0.2, pianta)) n = [-n[0], -n[1]]; return { p0, p1, a, n, lunga, cx, cz }; });
}
// una fascia sporgente lungo tutto un muro (marcapiano, cornice): da y0 a y1, sporge di «sporto»
function fasciaMuro(M, m, y0, y1, sporto, col = CHIARA) { const q = (d, f) => [m.p0[0] + m.a[0] * d + m.n[0] * f, 0, m.p0[1] + m.a[1] * d + m.n[1] * f]; trave(M, q(-sporto, sporto / 2), q(m.lunga + sporto, sporto / 2), m.n, sporto / 2, y0, y1, col, true, true); }
const anello = (pianta, k, cx, cz, y) => pianta.map(p => [cx + (p[0] - cx) * k, y, cz + (p[1] - cz) * k]);

// ---------- il Fondaco dei Tedeschi ----------
function fondaco(B) {
  const geoFusto = tornio([[0.3, 0], [0.3, 0.1], [0.27, 0.16], [0.24, 0.2], [0.215, 2.22]], 6 * FINE), geoCapitello = capitello({});
  const L = lati(FONDACO), TIPI = ['rio', 'terra', 'porta', 'canale'], CIMA = 18.4, coppi = uvFascia('coppi'), vInt = uvFascia('intonaco');
  L.forEach((m, i) => {
    const tipo = TIPI[i], uvM = p => vInt(((p[0] - m.p0[0]) * m.a[0] + (p[2] - m.p0[1]) * m.a[1]) / 17 + i * 0.31, (p[1] - Y_INTONACO_0) / (Y_INTONACO_1 - Y_INTONACO_0)), col = tipo === 'canale' ? BIANCO : tinta('#f1ece2');
    // le campate: sul canale cinque al centro (il portico) e tre per ala; sugli altri lati tutte uguali
    const centri = [], portico = [];
    if (tipo === 'canale') { const ala = (m.lunga - 19.5) / 2, passo = ala / 3; for (let k = 0; k < 3; k++) centri.push((k + 0.5) * passo); for (let k = 0; k < 5; k++) { centri.push(m.lunga / 2 + (k - 2) * 3.9); portico.push(m.lunga / 2 + (k - 2) * 3.9); } for (let k = 0; k < 3; k++) centri.push(m.lunga - (k + 0.5) * passo); }
    else { const nb = Math.round(m.lunga / 4.3); for (let k = 0; k < nb; k++) centri.push((k + 0.5) * m.lunga / nb); }
    const medio = centri[Math.floor(centri.length / 2)];
    facciata(B, m, -1.5, 1, [], B.atl, uvM, col);
    // il piano terra: il portico sull'acqua, il portone verso terra, le finestre con la grata
    const terra = centri.map((d, k) => portico.includes(d) ? { d, ys: 1.05, w: 3, alt: 4.5, arco: true, seg: 12, prof: 0.9, cornice: 0.22, colSguancio: mescola(ISTRIA, OMBRA, 0.5) }
      : tipo === 'porta' && d === medio ? { d, ys: 1.04, w: 2.6, alt: 4.3, arco: true, seg: 12, prof: 0.5, cornice: 0.24, vetro: ['portone', 0], opaco: true }
        : { d, ys: 3.2, w: 1, alt: 1.45, arco: false, prof: 0.2, cornice: 0.12, davanzale: true, vetro: ['fGrata', (k + i) % 8] });
    const pt = facciata(B, m, 1, 6.6, terra, B.atl, uvM, col);
    if (portico.length) { const d0 = portico[0] - 1.95, d1 = portico[4] + 1.95, scuro = mescola(ISTRIA, BUIO, 0.55), n3 = [m.n[0], 0, m.n[1]], a3 = [m.a[0], 0, m.a[1]];
      B.pietra.poli([pt(d0, 1.05, -0.9), pt(d1, 1.05, -0.9), pt(d1, 1.05, -3.4), pt(d0, 1.05, -3.4)], [0, 1, 0], uvPiano, mescola(TRACHITE, BUIO, 0.3));
      B.pietra.poli([pt(d0, 5.9, -0.9), pt(d1, 5.9, -0.9), pt(d1, 5.9, -3.4), pt(d0, 5.9, -3.4)], [0, -1, 0], uvPiano, scuro);
      B.pietra.poli([pt(d0, 1.05, -0.9), pt(d0, 1.05, -3.4), pt(d0, 5.9, -3.4), pt(d0, 5.9, -0.9)], a3, uvLungo(m.n), scuro); B.pietra.poli([pt(d1, 1.05, -0.9), pt(d1, 1.05, -3.4), pt(d1, 5.9, -3.4), pt(d1, 5.9, -0.9)], [-a3[0], 0, -a3[2]], uvLungo(m.n), scuro);
      // fra un arco e l'altro del portico d'acqua le mezze colonne col capitello a foglie, sul loro zoccolo che scende in acqua, e sopra la parasta
      for (let j = 0; j < 6; j++) { const d = m.lunga / 2 + (j - 2.5) * 3.9, o = pt(d, 1.3, 0.16);
        blocco(B.pietra, pt, d - 0.36, d + 0.36, -1.5, 1.3, 0, 0.5, p => mescola(BAGNATA, ISTRIA, liscio(0, 1.2, p[1])), uvLungo(m.a), BAGNATA);
        posa(B.pietra, geoFusto, new THREE.Matrix4().makeTranslation(o[0], o[1], o[2]), CHIARA); posa(B.pietra, geoCapitello, MAT(o[0], 3.52, o[2], 0.215, Math.atan2(m.n[0], m.n[1])), CHIARA);
        blocco(B.pietra, pt, d - 0.4, d + 0.4, 4.02, 4.14, 0, 0.52, CHIARA); blocco(B.pietra, pt, d - 0.24, d + 0.24, 4.14, 6.46, 0, 0.09, CHIARA, uvLungo(m.a)); }
      const tq = uvR('portone'); for (const d of portico) { B.atl.poli([pt(d - 1.95, 1.05, -3.4), pt(d + 1.95, 1.05, -3.4), pt(d + 1.95, 5.9, -3.4), pt(d - 1.95, 5.9, -3.4)], n3, [tq(0, 0), tq(1, 0), tq(1, 1), tq(0, 1)], tinta('#b9b3a6')); const q = pt(d, 4.55, -0.45); lanterna(B, q[0], q[1], q[2], 0.5); } }
    // i due piani di finestre ad arco, a coppie, e l'ultimo di finestre piccole
    for (const [np, ya, yb, ys, alt] of [[0, 6.6, 11.2, 7.65, 2.5], [1, 11.2, 15.4, 12.15, 2.3]]) facciata(B, m, ya, yb, centri.flatMap((d, k) => [-0.82, 0.82].map((dd, q) => ({ d: d + dd, ys, w: 1, alt, arco: true, prof: 0.24, cornice: 0.13, davanzale: true, vetro: ['fArco', (k * 2 + q + np * 3 + i * 5) % 8] }))), B.atl, uvM, col);
    facciata(B, m, 15.4, CIMA, centri.flatMap((d, k) => [-0.82, 0.82].map((dd, q) => ({ d: d + dd, ys: 16.35, w: 0.9, alt: 1.1, arco: false, prof: 0.2, cornice: 0.1, vetro: ['fPiccola', (k * 2 + q + i * 3) % 8] }))), B.atl, uvM, col);
    // la merlatura bianca (verso terra, sul retro, un parapetto liscio)
    const q = (d, f) => [m.p0[0] + m.a[0] * d + m.n[0] * f, 0, m.p0[1] + m.a[1] * d + m.n[1] * f];
    trave(B.pietra, q(0, -0.14), q(m.lunga, -0.14), m.n, 0.16, CIMA + 0.4, CIMA + (tipo === 'terra' ? 1.05 : 0.62), CHIARA, true);
    if (tipo !== 'terra') { const nm = Math.round(m.lunga / 0.96); for (let k = 0; k < nm; k++) { const p = q((k + 0.5) * m.lunga / nm, -0.14); B.merli.push([p[0], CIMA + 0.62, p[2], Math.atan2(m.n[0], m.n[1])]); } }
  });
  // i marcapiani a due fasce e il cornicione girano tutt'attorno, con gli angoli a ugnatura
  for (const y of [6.6, 11.2, 15.4]) modanatura(B.pietra, FONDACO.map(q => [q[0], y, q[1]]), [[0, -0.16], [0.05, -0.16], [0.05, -0.03], [0.1, -0.01], [0.1, 0.08], [0, 0.11]], CHIARA, { chiusa: true, pianta: FONDACO });
  modanatura(B.pietra, FONDACO.map(q => [q[0], CIMA, q[1]]), [[0, -0.34], [0.06, -0.34], [0.06, -0.14], [0.1, -0.14], [0.1, -0.02], [0.24, -0.02], [0.24, 0.16], [0.32, 0.2], [0.32, 0.4], [0, 0.4]], CHIARA, { chiusa: true, pianta: FONDACO });
  // il tetto: le falde di coppi tutt'attorno e, sopra la corte, il lucernario di ferro e vetro
  const { cx, cz } = L[0], g0 = anello(FONDACO, 0.985, cx, cz, CIMA + 0.42), g1 = anello(FONDACO, 0.8, cx, cz, CIMA + 2), g2 = anello(FONDACO, 0.56, cx, cz, CIMA + 0.9), g3 = anello(FONDACO, 0.52, cx, cz, CIMA + 1.25), g4 = anello(FONDACO, 0.1, cx, cz, CIMA + 3.1), tq = uvR('lucernario');
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; falda(B.atl, g0[i], g0[j], g1[i], g1[j], coppi, 12.8); falda(B.atl, g2[i], g2[j], g1[i], g1[j], coppi, 12.8);
    B.pietra.poli([g2[i], g2[j], g3[j], g3[i]], normale(g2[i], g2[j], g3[j], [0, 1, 0]), uvPiano, CHIARA);
    B.vetro.poli([g3[i], g3[j], g4[j], g4[i]], normale(g3[i], g3[j], g4[j], [0, 1, 0]), [tq(0, 0), tq(1, 0), tq(0.6, 1), tq(0.4, 1)], BIANCO); }
  B.vetro.poli(g4, [0, 1, 0], [tq(0.4, 0.4), tq(0.6, 0.4), tq(0.6, 0.6), tq(0.4, 0.6)], BIANCO);
  return CIMA + 3.1;
}

// ---------- il Palazzo dei Camerlenghi ----------
function camerlenghi(B) {
  const L = lati(CAMERLENGHI), CIMA = 17.9, fregio = uvFascia('fregio'), coppi = uvFascia('coppi'), col = tinta('#f6f3eb');
  L.forEach((m, i) => {
    const uvM = uvLungo(m.a), nb = m.lunga < 4 ? 0 : Math.round(m.lunga / 2.6), passo = nb ? m.lunga / nb : 0, centri = []; for (let k = 0; k < nb; k++) centri.push((k + 0.5) * passo);
    const porta = i === 5 ? Math.floor(nb / 2) : -1;
    // tre piani di grandi finestre ad arco: a terra con la grata (e la porta verso il ponte)
    facciata(B, m, -1.5, 6.5, centri.map((d, k) => k === porta ? { d, ys: 1.04, w: 1.5, alt: 4.1, arco: true, seg: 10, prof: 0.4, cornice: 0.2, vetro: ['porta', 0], opaco: true } : { d, ys: 2.5, w: 1.25, alt: 3, arco: true, prof: 0.3, cornice: 0.16, davanzale: true, vetro: ['cArco', 4] }), B.pietra, uvM, p => mescola(BAGNATA, col, liscio(0, 1.5, p[1])));
    facciata(B, m, 6.5, 12.6, centri.map((d, k) => ({ d, ys: 7.75, w: 1.3, alt: 3.6, arco: true, prof: 0.3, cornice: 0.17, davanzale: true, vetro: ['cArco', (k + i * 2) % 4] })), B.pietra, uvM, col);
    facciata(B, m, 12.6, CIMA, centri.map((d, k) => ({ d, ys: 13.65, w: 1.25, alt: 3, arco: true, prof: 0.3, cornice: 0.16, davanzale: true, vetro: ['cArco', (k * 3 + i) % 4] })), B.pietra, uvM, col);
    // le lesene fra una finestra e l'altra, piano per piano, col loro capitello
    const q = (d, f, y = 0) => [m.p0[0] + m.a[0] * d + m.n[0] * f, y, m.p0[1] + m.a[1] * d + m.n[1] * f];
    for (let k = 0; k <= nb; k++) for (const [ya, yb] of [[1.75, 6.1], [6.9, 12.2], [13, 17.2]]) { const d = k * passo; trave(B.pietra, q(d - 0.21, 0.045), q(d + 0.21, 0.045), m.n, 0.045, ya, yb - 0.24, CHIARA, true); trave(B.pietra, q(d - 0.27, 0.065), q(d + 0.27, 0.065), m.n, 0.065, yb - 0.24, yb - 0.08, CHIARA, true, true); trave(B.pietra, q(d - 0.31, 0.085), q(d + 0.31, 0.085), m.n, 0.085, yb - 0.08, yb, CHIARA, true, true);
      if (B.ricco) { trave(B.pietra, q(d - 0.24, 0.06), q(d + 0.24, 0.06), m.n, 0.06, yb - 0.42, yb - 0.37, CHIARA, true, true); trave(B.pietra, q(d - 0.27, 0.07), q(d + 0.27, 0.07), m.n, 0.07, ya, ya + 0.3, CHIARA, true); } }
    // lo zoccolo, le due trabeazioni col fregio di marmi colorati, il cornicione
    fasciaMuro(B.pietra, m, 0.9, 1.75, 0.1, col);
    for (const y of [6.1, 12.2]) { B.atl.poli([q(0, 0.165, y + 0.16), q(m.lunga, 0.165, y + 0.16), q(m.lunga, 0.165, y + 0.62), q(0, 0.165, y + 0.62)], [m.n[0], 0, m.n[1]], [fregio(0, 0), fregio(m.lunga / 10.4, 0), fregio(m.lunga / 10.4, 1), fregio(0, 1)], BIANCO); }
    if (B.dentelli) for (let d = 0.16; d < m.lunga - 0.1; d += 0.3) { const p = q(d, 0.17, 17.455); B.dentelli.push([p[0], p[1], p[2], Math.atan2(m.n[0], m.n[1])]); }
    if (i === 5) { const p = q(m.lunga / 2 + 1.6, 0.35); lanterna(B, p[0], 4.6, p[2]); }
  });
  // le due trabeazioni (architrave con la tenia, fregio di marmi colorati, cornice) e il cornicione coi dentelli girano tutt'attorno
  for (const y of [6.1, 12.2]) modanatura(B.pietra, CAMERLENGHI.map(p => [p[0], y, p[1]]), [[0, 0], [0.13, 0], [0.13, 0.1], [0.19, 0.12], [0.19, 0.16], [0.16, 0.16], [0.16, 0.62], [0.2, 0.62], [0.2, 0.68], [0.3, 0.7], [0.3, 0.8], [0, 0.8]], CHIARA, { chiusa: true, pianta: CAMERLENGHI });
  modanatura(B.pietra, CAMERLENGHI.map(p => [p[0], 17.2, p[1]]), [[0, 0], [0.14, 0], [0.14, 0.12], [0.2, 0.14], [0.2, 0.24], [0.17, 0.24], [0.17, 0.38], [0.44, 0.38], [0.44, 0.54], [0.52, 0.58], [0.52, 0.7], [0, 0.7]], CHIARA, { chiusa: true, pianta: CAMERLENGHI });
  // il tetto a padiglione, di coppi
  const { cx, cz } = L[0], g0 = anello(CAMERLENGHI, 1.03, cx, cz, CIMA + 0.02), g1 = anello(CAMERLENGHI, 0.38, cx, cz, CIMA + 2.3);
  for (let i = 0; i < g0.length; i++) { const j = (i + 1) % g0.length; falda(B.atl, g0[i], g0[j], g1[i], g1[j], coppi, 12.8); }
  B.atl.poli(g1, [0, 1, 0], p => coppi(p[0] / 12.8, 0.5), BIANCO);
  return CIMA + 2.3;
}

// ---------- le rive ai piedi del ponte: Riva del Vin (verso San Polo) e Riva del Ferro (verso San Marco) ----------
// il bordo dell'acqua, dai dati, partendo dal ponte e andando verso la volta del canale; il terzo è il pezzetto di riva fra il ponte e il Fondaco
const RIVA_VIN = [[-231, -450.3], [-238.6, -441.2], [-249.5, -429], [-266, -413.8]], RIVA_FERRO = [[-194.3, -424.5], [-211.6, -406.3], [-223.2, -389.1]], RIVA_FONDACO = [[-179.1, -450.4], [-172.2, -451.5]];
// il punto a «lungo» metri dal capo della riva e a «dentro» metri dal bordo (verso terra se positivo, in acqua se negativo); terra = [x, z] da che parte sta la terra
function suRiva(bordo, terra, lungo, dentro) {
  let fatto = 0;
  for (let i = 0; i + 1 < bordo.length; i++) { const p = bordo[i], q = bordo[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (lungo > fatto + l && i + 2 < bordo.length) { fatto += l; continue; }
    const ax = (q[0] - p[0]) / l, az = (q[1] - p[1]) / l, v = (az * terra[0] - ax * terra[1]) >= 0 ? 1 : -1, nx = az * v, nz = -ax * v, d = lungo - fatto; return { x: p[0] + ax * d + nx * dentro, z: p[1] + az * d + nz * dentro, ax, az, nx, nz }; }
  return null;
}
function rive(B) {
  const M = B.pietra, VIN = [LX, LZ], FER = [-LX, -LZ], rnd = casuale(1591);
  // i gradini di pietra che scendono in acqua accanto alle spalle del ponte, verdi d'alga in basso
  for (const [bordo, terra, da, a] of [[RIVA_VIN, VIN, 0.4, 6.4], [RIVA_FERRO, FER, 0.4, 6.4], [RIVA_FONDACO, FER, 0.5, 6.2]]) for (let k = 0; k < 4; k++) {
    const p0 = suRiva(bordo, terra, da, -0.17 - 0.34 * k), p1 = suRiva(bordo, terra, a, -0.17 - 0.34 * k), y = 0.82 - 0.22 * k, col = mescola(ALGA, ISTRIA, liscio(0.05, 0.75, y));
    trave(M, [p0.x, 0, p0.z], [p1.x, 0, p1.z], [-p0.nx, -p0.nz], 0.17, -1.4, y, col, true); }
  // un fanale di ghisa: la base, il fusto, il braccio e la lanterna
  const fanale = (x, z) => { const a = [1, 0]; scatola(B.ferro, x, z, a, 0.13, 0.13, 1, 1.16, FERRO); scatola(B.ferro, x, z, a, 0.085, 0.085, 1.16, 1.7, FERRO); scatola(B.ferro, x, z, a, 0.045, 0.045, 1.7, 3.5, FERRO); scatola(B.ferro, x, z, a, 0.2, 0.03, 3.42, 3.48, FERRO); lanterna(B, x, 4.0, z); scatola(B.ferro, x, z, a, 0.07, 0.07, 3.5, 3.62, FERRO); };
  if (B.tavoli) {
    // i tavolini dei ristoranti in fila sul bordo della Riva del Vin: tovaglia bianca, due sedie, un ombrellone ogni due tavoli
    const file = [[RIVA_VIN, VIN, 6.9, 10.4, [0.62, 0.2, 0.19]], [RIVA_VIN, VIN, 15.2, 27.2, TENDA], [RIVA_FONDACO, FER, 1.6, 4.4, TENDA]];
    for (const [bordo, terra, da, a, colore] of file) { const n = Math.max(1, Math.round((a - da) / 2.15)), passo = (a - da) / n;
      for (let k = 0; k <= n; k++) { const p = suRiva(bordo, terra, da + passo * k, bordo === RIVA_FONDACO ? 2.3 : 1.45), rot = Math.atan2(-p.az, p.ax);
        B.tavoli.push([p.x, 1, p.z, rot + (rnd() - 0.5) * 0.12]);
        if (k % 2 === 0 && (k < n || n % 2 === 0)) { const q = suRiva(bordo, terra, da + passo * Math.min(n, k + 0.5), bordo === RIVA_FONDACO ? 2.3 : 1.55); B.ombrelloni.push([q.x, 1, q.z, rot, 1, colore]);
          if (B.luce) scatola(B.luce, q.x, q.z, [p.ax, p.az], 0.6, 0.025, 2.62, 2.67, BIANCO, true); } } }
    for (const lungo of [5.2, 13, 28.4]) { const p = suRiva(RIVA_VIN, VIN, lungo, 0.45); fanale(p.x, p.z); }
    for (const lungo of [7, 21]) { const p = suRiva(RIVA_FERRO, FER, lungo, 0.45); fanale(p.x, p.z); }
  }
  if (B.paline) {
    const palo = (lista, bordo, terra, lungo, fuori) => { const p = suRiva(bordo, terra, lungo, -fuori); lista.push([p.x + (rnd() - 0.5) * 0.3, -1.3, p.z + (rnd() - 0.5) * 0.3, rnd() * TAU, 0.86 + rnd() * 0.2]); };
    // le paline di legno dove si legano le barche lungo la Riva del Vin, quelle a fasce bianche e rosse delle gondole alla Riva del Ferro e davanti ai Camerlenghi
    for (const lungo of [8, 10.4, 22, 26.5, 31, 35.5, 40, 44.5]) palo(B.paline, RIVA_VIN, VIN, lungo, 2.6 + (lungo % 3) * 0.5);
    for (const lungo of [11.6, 13.6]) palo(B.paline, RIVA_VIN, VIN, lungo, 6.4);
    for (const [lungo, fuori] of [[5.5, 2.8], [7.2, 6.2]]) palo(B.palineRighe, RIVA_FERRO, FER, lungo, fuori);
    // le gondole in fila, di poppa alla riva e con la prua al canale, ognuna fra due paline
    const ormeggia = (bordo, terra, lista, righe) => { lista.forEach((lungo, k) => { const p = suRiva(bordo, terra, lungo, -6.3 - (k % 2) * 0.5); B.gondole.push([p.x, Math.sin(k * 2.1) * 0.03, p.z, Math.atan2(p.nz, -p.nx) + (rnd() - 0.5) * 0.1]);
      for (const d of k === 0 ? [-0.85, 0.85] : [0.85]) for (const fuori of [2.4, 10.4]) palo(righe ? B.palineRighe : B.paline, bordo, terra, lungo + d, fuori); }); };
    ormeggia(RIVA_VIN, VIN, [15.8, 17.5], false);
    // alla Riva del Ferro le gondole stanno di fianco al pontile lungo (quello dei dati, messo di sbieco), parallele a lui, fra le paline a fasce
    const PJ = [-207.46, -418.32], JD = [-0.294, -0.956], JP = [0.956, -0.294];
    [1.9, 3.6, -1.9, -3.6, -5.3].forEach((o, k) => { const d = (k % 2) * 0.5; B.gondole.push([PJ[0] + JP[0] * o + JD[0] * d, Math.sin(k * 2.1) * 0.03, PJ[1] + JP[1] * o + JD[1] * d, Math.atan2(-JD[1], JD[0]) + (rnd() - 0.5) * 0.07]); });
    for (const o of [2.75, 4.5, -2.75, -4.45, -6.15]) for (const d of [4.4, -2.4]) B.palineRighe.push([PJ[0] + JP[0] * o + JD[0] * d + (rnd() - 0.5) * 0.2, -1.3, PJ[1] + JP[1] * o + JD[1] * d + (rnd() - 0.5) * 0.2, rnd() * TAU, 0.86 + rnd() * 0.2]);
    for (const [x, z] of [[-200.4, -479.6], [-197.6, -485.6], [-194.6, -491.4], [-193.3, -498]]) B.palineRighe.push([x, -1.3, z, rnd() * TAU, 0.9 + rnd() * 0.16]);
  }
}

// ---------- le geometrie che si ripetono a istanze ----------
function tingi(g, col) { const n = g.attributes.position.count, c = new Float32Array(n * 3), uv = g.attributes.uv; for (let i = 0; i < n; i++) { c.set(col, i * 3); uv.setXY(i, 0.31 + uv.getX(i) * 0.04, 0.07 + uv.getY(i) * 0.04); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
// la colonnina a pera: il piede, la pancia bassa, il collo sottile, l'anello e il capitellino
function geoColonnina() { return tingi(new THREE.LatheGeometry([[0.078, 0], [0.078, 0.055], [0.06, 0.08], [0.096, 0.23], [0.082, 0.35], [0.044, 0.55], [0.07, 0.63], [0.07, 0.7]].map(p => new THREE.Vector2(p[0], p[1])), 8), ISTRIA); }
// la mensola: una voluta a S vista di fianco, larga venti centimetri; il dorso sta a z = 0, la cima a y = 0
function geoMensola() {
  const M = new Mucchio(), pr = [[0, 0], [0.36, 0], [0.36, -0.06], [0.33, -0.085], [0.25, -0.1], [0.17, -0.13], [0.12, -0.19], [0.09, -0.26], [0.04, -0.3], [0, -0.3]], uv = [0.33, 0.09];
  for (const x of [-0.1, 0.1]) M.poli(pr.map(q => [x, q[1], q[0]]), [Math.sign(x), 0, 0], uv, mescola(ISTRIA, OMBRA, 0.12));
  for (let k = 1; k < pr.length - 1; k++) { const a = pr[k], b = pr[k + 1], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy); let n = [0, -dz / l, dy / l]; if (n[1] * ((a[1] + b[1]) / 2 + 0.1) + n[2] * ((a[0] + b[0]) / 2 - 0.08) < 0) n = [0, -n[1], -n[2]];
    M.poli([[-0.1, a[1], a[0]], [0.1, a[1], a[0]], [0.1, b[1], b[0]], [-0.1, b[1], b[0]]], n, uv, k === 1 ? CHIARA : mescola(ISTRIA, OMBRA, 0.2 + 0.04 * k)); }
  return M.geometria();
}
// il triglifo del fregio dorico: i tre femori, il capitello, e sotto la tenia la regula con le gocce. L'origine sta al piede del fregio
function geoTriglifo() {
  const M = new Mucchio(), pt = (d, y, f) => [d, y, f];
  for (const x of [-0.085, 0, 0.085]) blocco(M, pt, x - 0.03, x + 0.03, 0, 0.3, 0, 0.035, CHIARA);
  blocco(M, pt, -0.13, 0.13, 0.3, 0.34, 0, 0.045, CHIARA); blocco(M, pt, -0.13, 0.13, -0.105, -0.065, 0.02, 0.05, CHIARA);
  for (let k = 0; k < 4; k++) blocco(M, pt, -0.117 + k * 0.066, -0.081 + k * 0.066, -0.145, -0.105, 0.022, 0.05, CHIARA);
  return M.geometria();
}
// il dentello della cornice delle botteghe: un dado (la cima sta sotto la corona e non si vede)
function geoDentello() {
  const M = new Mucchio(), a = 0.07, y1 = 0.115, f = 0.068;
  M.poli([[-a, 0, f], [a, 0, f], [a, y1, f], [-a, y1, f]], [0, 0, 1], PIATTO, CHIARA); M.poli([[-a, 0, 0], [a, 0, 0], [a, 0, f], [-a, 0, f]], [0, -1, 0], PIATTO, mescola(CHIARA, OMBRA, 0.5));
  for (const v of [-1, 1]) M.poli([[v * a, 0, 0], [v * a, 0, f], [v * a, y1, f], [v * a, y1, 0]], [v, 0, 0], PIATTO, mescola(CHIARA, OMBRA, 0.2));
  return M.geometria();
}
// il merlo del Fondaco: un piede, un collo stretto e la cima a punta
function geoMerlo() {
  const M = new Mucchio(), pr = [[-0.3, 0], [0.3, 0], [0.3, 0.6], [0.17, 0.78], [0.24, 1.05], [0, 1.42], [-0.24, 1.05], [-0.17, 0.78], [-0.3, 0.6]], uv = [0.33, 0.09];
  for (const z of [-0.15, 0.15]) M.poli(pr.map(q => [q[0], q[1], z]), [0, 0, Math.sign(z)], uv, CHIARA);
  for (let k = 1; k < pr.length; k++) { const a = pr[k], b = pr[(k + 1) % pr.length]; M.poli([[a[0], a[1], -0.15], [b[0], b[1], -0.15], [b[0], b[1], 0.15], [a[0], a[1], 0.15]], [b[1] - a[1], -(b[0] - a[0]), 0], uv, ISTRIA); }
  return M.geometria();
}
function istanze(geo, mat, lista, nome) {
  const m = new THREE.InstancedMesh(geo, mat, lista.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  const scala = new THREE.Vector3(), colore = new THREE.Color();
  lista.forEach((e, i) => { p.set(e[0], e[1], e[2]); q.setFromAxisAngle(su, e[3] ?? 0); M4.compose(p, q, e[4] ? scala.set(1, e[4], 1) : uno); m.setMatrixAt(i, M4); if (e[5]) m.setColorAt(i, colore.setRGB(e[5][0], e[5][1], e[5][2])); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = m.receiveShadow = true; m.name = nome; return m;
}
// le cose delle rive: tutte tinte ai vertici, con la tela ridotta a un punto liscio della pietra
function liscia(M) { const g = M.geometria(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.33, 0.09); return g; }
// il tavolino apparecchiato con le sue due sedie di vimini, una per parte
function geoTavolo() {
  const M = new Mucchio(), a = [1, 0], vimini = tinta('#6b5238'); scatola(M, 0, 0, a, 0.42, 0.42, 0.44, 0.76, [1.02, 1.01, 0.98]); scatola(M, 0, 0, a, 0.04, 0.04, 0, 0.44, FERRO);
  for (const v of [-1, 1]) { const x = v * 0.68; scatola(M, x, 0, a, 0.21, 0.21, 0.42, 0.47, vimini, true); scatola(M, x + v * 0.2, 0, a, 0.02, 0.21, 0.47, 0.88, vimini); for (const z of [-0.19, 0.19]) scatola(M, x, z, a, 0.2, 0.018, 0, 0.42, mescola(vimini, FERRO, 0.5)); }
  return liscia(M);
}
// la gondola: lo scafo nero lungo e stretto con le punte che si alzano, il ferro a prua, il sedile; la prua guarda verso +x
function geoGondola() {
  const M = new Mucchio(), N = 12, LUNGA = 5.4, nero = [0.022, 0.022, 0.028], dentro = [0.11, 0.08, 0.055], uv = [0, 0], sez = [];
  for (let i = 0; i <= N; i++) { const t = -1 + 2 * i / N, a = Math.abs(t); sez.push({ x: t * LUNGA, w: 0.7 * Math.pow(Math.max(0, 1 - Math.pow(a, 2.4)), 0.75) + 0.02, yb: 0.44 + 0.85 * Math.pow(a, 3.2), yc: -0.15 + 0.75 * Math.pow(a, 4.5), k: 0.25 * (1 - a * a) }); }
  for (let i = 0; i < N; i++) { const p = sez[i], q = sez[i + 1], coperta = Math.abs((p.x + q.x) / 2) > LUNGA * 0.5;
    for (const v of [-1, 1]) { const f = [[p.x, p.yc, v * p.k], [q.x, q.yc, v * q.k], [q.x, q.yb, v * q.w], [p.x, p.yb, v * p.w]]; M.poli(f, normale(f[0], f[1], f[2], [0, 0.2, v]), uv, nero); }
    const yp = coperta ? null : 0.1, c = coperta ? [[p.x, p.yb - 0.03, -p.w], [q.x, q.yb - 0.03, -q.w], [q.x, q.yb - 0.03, q.w], [p.x, p.yb - 0.03, p.w]] : [[p.x, yp, -p.w * 0.8], [q.x, yp, -q.w * 0.8], [q.x, yp, q.w * 0.8], [p.x, yp, p.w * 0.8]];
    M.poli(c, [0, 1, 0], uv, coperta ? [0.035, 0.035, 0.042] : dentro);
    if (!coperta) for (const v of [-1, 1]) { const f = [[p.x, yp, v * p.w * 0.8], [q.x, yp, v * q.w * 0.8], [q.x, q.yb, v * q.w], [p.x, p.yb, v * p.w]]; M.poli(f, normale(f[0], f[1], f[2], [0, 0.3, -v]), uv, [0.05, 0.045, 0.04]); } }
  // il ferro di prua col pettine, il ricciolo di poppa, il sedile rosso con lo schienale
  const argento = [0.82, 0.84, 0.88], a = [1, 0]; scatola(M, LUNGA - 0.02, 0, a, 0.05, 0.02, 1.0, 1.72, argento); scatola(M, LUNGA + 0.1, 0, a, 0.13, 0.02, 1.5, 1.74, argento); for (let k = 0; k < 4; k++) scatola(M, LUNGA + 0.08, 0, a, 0.1, 0.02, 1.08 + k * 0.1, 1.13 + k * 0.1, argento);
  scatola(M, -LUNGA + 0.02, 0, a, 0.04, 0.02, 1.1, 1.5, argento);
  scatola(M, -0.7, 0, a, 0.28, 0.4, 0.1, 0.42, [0.55, 0.1, 0.12]); scatola(M, -1.02, 0, a, 0.05, 0.42, 0.42, 0.8, [0.55, 0.1, 0.12]); scatola(M, 0.6, 0, a, 0.12, 0.3, 0.1, 0.36, [0.5, 0.36, 0.14]);
  return liscia(M);
}
// l'ombrellone quadrato dei ristoranti: quattro spicchi, la balza, il palo; il colore della tela lo dà l'istanza
function geoOmbrellone() {
  const M = new Mucchio(), r = 1.6, y0 = 2.35, y1 = 3.05, sp = [[-r, -r], [r, -r], [r, r], [-r, r]], uv = [0, 0], tela = [1, 1, 1], sotto = [0.62, 0.62, 0.62];
  for (let k = 0; k < 4; k++) { const a = sp[k], b = sp[(k + 1) % 4], p = [[a[0], y0, a[1]], [b[0], y0, b[1]], [0, y1, 0]], n = normale(p[0], p[1], p[2], [0, 1, 0]);
    M.poli(p, n, uv, tela); M.poli(p, [-n[0], -n[1], -n[2]], uv, sotto);
    const fuori = [(a[0] + b[0]) / 2 / r, 0, (a[1] + b[1]) / 2 / r], q = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 - 0.2, b[1]], [a[0], y0 - 0.2, a[1]]]; M.poli(q, fuori, uv, tela); M.poli(q, [-fuori[0], 0, -fuori[2]], uv, sotto); }
  scatola(M, 0, 0, [1, 0], 0.035, 0.035, 0, y1 + 0.08, [0.3, 0.27, 0.24]); scatola(M, 0, 0, [1, 0], 0.3, 0.3, 0, 0.09, [0.3, 0.3, 0.3]);
  return liscia(M);
}
// la palina: un palo appena rastremato, alto cinque metri (un metro e trenta sta sott'acqua); a fasce col cappello dorato, o di legno nudo
function geoPalina(righe) {
  const g = new THREE.CylinderGeometry(righe ? 0.11 : 0.13, righe ? 0.13 : 0.16, 5, 8, 1, false); g.translate(0, 2.5, 0);
  const uv = g.attributes.uv, n = uv.count, col = new Float32Array(n * 3), pos = g.attributes.position, tq = uvR(righe ? 'palina' : 'legno');
  for (let i = 0; i < n; i++) { const su = pos.getY(i) > 4.9, v = pos.getY(i) / 5, scuro = righe ? 1 : misto(0.34, 0.74, liscio(1.2, 2.4, pos.getY(i))); const q = tq(righe ? uv.getX(i) : uv.getX(i) * 0.25, righe ? v : 0.2 + v * 0.6); uv.setXY(i, q[0], q[1]); col.set(su && righe ? [0.95, 0.9, 0.8] : [scuro, scuro * 0.97, scuro * 0.92], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!righe) return g;
  const c = new THREE.ConeGeometry(0.17, 0.34, 8); c.translate(0, 5.15, 0); const tb = uvR('tovaglia')(0.5, 0.5), nc = c.attributes.position.count, cc = new Float32Array(nc * 3); for (let i = 0; i < nc; i++) { c.attributes.uv.setXY(i, tb[0], tb[1]); cc.set([0.93, 0.74, 0.3], i * 3); } c.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  return fondi([g, c]);
}
// fonde due geometrie a indici con gli stessi attributi (posizione, normale, uv, colore)
function fondi(lista) {
  const o = new THREE.BufferGeometry(), ind = []; let base = 0;
  for (const nome of ['position', 'normal', 'uv', 'color']) { const passo = lista[0].attributes[nome].itemSize, tot = lista.reduce((t, g) => t + g.attributes[nome].count, 0), a = new Float32Array(tot * passo); let k = 0; for (const g of lista) { a.set(g.attributes[nome].array, k); k += g.attributes[nome].array.length; } o.setAttribute(nome, new THREE.BufferAttribute(a, passo)); }
  for (const g of lista) { for (const i of g.index.array) ind.push(i + base); base += g.attributes.position.count; }
  o.setIndex(ind); o.computeBoundingSphere(); return o;
}

// ---------- il luogo ----------
export async function costruisci(contesto) {
  const telefono = !!contesto.telefono, an = contesto.anisotropia ?? 4, cime = [];
  const B = { ricco: !telefono, pietra: new Mucchio(), impalcato: new Mucchio(), atl: new Mucchio(), vetro: new Mucchio(), piombo: new Mucchio(), luce: telefono ? null : new Mucchio(), ferro: new Mucchio(), colonnine: telefono ? null : [], mensole: telefono ? null : [], triglifi: telefono ? null : [], dentelli: telefono ? null : [], merli: [], costoloni: !telefono, tavoli: telefono ? null : [], ombrelloni: [], paline: telefono ? null : [], palineRighe: [], gondole: [] };
  ponte(B, cime); const cimaFondaco = fondaco(B), cimaCamerlenghi = camerlenghi(B); rive(B);

  const tela = (t, ripeti) => { const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; if (ripeti) x.wrapT = THREE.RepeatWrapping; x.anisotropy = an; return x; };
  const tPietra = tela(telaPietra(), true), tAtlante = tela(telaAtlante(false), false), tLuci = tela(telaAtlante(true), false);
  const mPietra = new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.86, metalness: 0 });
  const mAtlante = new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.85, metalness: 0, emissive: '#ffffff', emissiveMap: tLuci, emissiveIntensity: 0, alphaTest: 0.5 });
  const mVetro = new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.14, metalness: 0, emissive: '#ffffff', emissiveMap: tLuci, emissiveIntensity: 0 });
  const mPiombo = new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.5, metalness: 0.35 });
  const mLuce = new THREE.MeshStandardMaterial({ color: '#e9e0c6', roughness: 0.4, emissive: '#ffb45e', emissiveIntensity: 0 });
  /* lo scafo verniciato delle gondole: la stessa tela della pietra, ma lucido */
  const mScafo = new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.32, metalness: 0.1 });
  contesto.specchia?.(mVetro, 0.9); contesto.specchia?.(mPiombo, 0.4); contesto.specchia?.(mScafo, 0.22);

  const gruppo = new THREE.Group(); gruppo.name = 'Rialto: il ponte, il Fondaco dei Tedeschi, i Camerlenghi';
  const minuti = telefono ? null : new THREE.Group(); if (minuti) { minuti.name = 'Rialto: i dettagli minuti'; gruppo.add(minuti); }
  const mesh = (mucchio, mat, nome, dove = gruppo, ombra = true) => { if (!mucchio || !mucchio.i.length) return null; const m = new THREE.Mesh(mucchio.geometria(), mat); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  mesh(B.pietra, mPietra, 'Rialto: la pietra'); mesh(B.impalcato, mPietra, 'Rialto: il piano di calpestio del ponte'); mesh(B.atl, mAtlante, 'Rialto: botteghe, intonaci, tetti di coppi'); mesh(B.vetro, mVetro, 'Rialto: i vetri'); mesh(B.piombo, mPiombo, 'Rialto: i tetti di piombo');
  if (B.merli.length) gruppo.add(istanze(geoMerlo(), mPietra, B.merli, 'Rialto: i merli del Fondaco'));
  if (minuti) { mesh(B.luce, mLuce, 'Rialto: le lanterne', minuti, false); mesh(B.ferro, mPietra, 'Rialto: i ferri delle lanterne', minuti, false);
    if (B.colonnine.length) minuti.add(istanze(geoColonnina(), mPietra, B.colonnine, 'Rialto: le colonnine delle balaustre')); if (B.mensole.length) minuti.add(istanze(geoMensola(), mPietra, B.mensole, 'Rialto: le mensole del cornicione')); if (B.dentelli.length) minuti.add(istanze(geoDentello(), mPietra, B.dentelli, 'Rialto: i dentelli delle botteghe')); if (B.triglifi.length) minuti.add(istanze(geoTriglifo(), mPietra, B.triglifi, 'Rialto: i triglifi degli archi in cima'));
    if (B.tavoli?.length) { minuti.add(istanze(geoTavolo(), mPietra, B.tavoli, 'Rialto: i tavolini delle rive')); minuti.add(istanze(geoOmbrellone(), mPietra, B.ombrelloni, 'Rialto: gli ombrelloni')); }
    if (B.paline?.length) { minuti.add(istanze(geoPalina(false), mAtlante, B.paline, 'Rialto: le paline di legno')); minuti.add(istanze(geoPalina(true), mAtlante, B.palineRighe, 'Rialto: le paline a fasce')); minuti.add(istanze(geoGondola(), mScafo, B.gondole, 'Rialto: le gondole ormeggiate')); } }

  let seraPrima = -1;
  function aggiorna(dt, camera, sera) {
    if (minuti && camera) minuti.visible = Math.hypot(camera.position.x - CENTRO.x, camera.position.y, camera.position.z - CENTRO.z) < 700;
    if (!Number.isFinite(sera)) sera = 0;
    if (Math.abs(sera - seraPrima) < 0.004) return; seraPrima = sera; const k = liscio(0.3, 0.85, sera);
    mVetro.emissiveIntensity = 1.5 * k; mAtlante.emissiveIntensity = 1.3 * k; mLuce.emissiveIntensity = 2.8 * k;
  }
  // le cime sopra la terra (quota 1), dove vanno le etichette: il frontone degli archi in cima al ponte, il lucernario del Fondaco, il colmo dei Camerlenghi
  return { gruppo, cime: [[5, Math.max(...cime) - 1], [21, cimaFondaco - 1], [22, cimaCamerlenghi - 1]], senzaCorpo: [5, 21, 22], aggiorna };
}
