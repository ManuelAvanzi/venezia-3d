// Il Palazzo Ducale e ciò che gli sta attorno, rifatti a mano e tutti in codice (nessuna fotografia):
// il Palazzo (3) col portico, la loggia a quadrilobi, la parete a losanghe e la merlatura; la Libreria Marciana (4) con la Zecca;
// le Prigioni Nuove (20); le due colonne della Piazzetta; il Ponte della Paglia (26) e il Ponte dei Sospiri (27); i lampioni del Molo.
// Le piante vengono da tools/riferimenti/san-marco.json. Metri di mondo: x a est, z a sud, y in alto; acqua a 0, calpestio a 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creaBarche, materialeBarche, PALINE } from '../barche.js';
import * as S from './scultura.js';

export const CENTRO = { x: 138, z: 24, raggio: 230 };

const V3 = THREE.Vector3, M4 = THREE.Matrix4, SU = new V3(0, 1, 0), GIU = new V3(0, -1, 0);
const tinta = h => new THREE.Color(h);
const limita = (v, a, b) => Math.min(b, Math.max(a, v));
const liscio = (a, b, v) => { const t = limita((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function casuale(seme) { let s = seme >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
const posa = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(SU, ry), new V3(sx, sy, sz));
const sposta = (x, y, z) => new M4().makeTranslation(x, y, z);

// i colori veri: pietra d'Istria, mattone, coppi, piombo, graniti
const BIANCO = tinta('#ffffff'), ISTRIA = tinta('#f7f3ea'), ISTRIA_OMBRA = tinta('#d8d2c4'), BUGNA = tinta('#e3ded2'), FONDO = tinta('#aaa293'), LEGNO = tinta('#8c745c'), TRAVE = tinta('#6b5644');
const LASTRE = tinta('#b9b5aa'), MATTONE = tinta('#b58571'), COPPO = tinta('#a86e56'), PIOMBO = tinta('#939c9f'), TRACHITE = tinta('#aaa69d'), BAGNATO = tinta('#7e7b69');
const MARMO = tinta('#ddd8cc'), COTTO = tinta('#cfa58c'), BRONZO = tinta('#ffffff'), ALGA = tinta('#6f7458');

// le quote del Palazzo: calpestio, pavimento della loggia, piede della parete a losanghe, cima del muro
// (dal vero, in proporzione: portico 6 m, loggia 7 m, parete quasi 12 m su una facciata lunga 74)
const Y0 = 1, Y1 = 7.0, YL = Y1 + 3.75, Y2 = 14.0, Y3 = 25.8, FONDO_PORTICO = 5.0;

// ---------- attrezzi ----------
// Una facciata: chi cammina da a verso b ha il fuori alla sua destra. p(s, y, d): s lungo il muro, y in alto, d in fuori.
function facciata(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const base = new M4().makeBasis(new V3(ux, 0, uz), SU, new V3(nx, 0, nz));
  return { a, b, L, ux, uz, nx, nz,
    p: (s, y, d = 0) => new V3(a[0] + ux * s + nx * d, y, a[1] + uz * s + nz * d),
    m: (s, y, d = 0, sx = 1, sy = 1, sz = 1) => new M4().copy(base).setPosition(a[0] + ux * s + nx * d, y, a[1] + uz * s + nz * d).scale(new V3(sx, sy, sz)) };
}

// Un mucchio di triangoli per un solo materiale. Le uv o sono date (una cella dell'atlante), o le stende il mucchio in metri («a scatola»).
class Mucchio {
  constructor(passo = 4) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.q = 0; this.passo = passo; this.auto = []; }
  vert(P, N, col, u, v, scala = 1) { this.p.push(P.x, P.y, P.z); this.n.push(N.x, N.y, N.z); this.c.push(col.r, col.g, col.b); if (u === null) { this.u.push(0, 0); this.auto.push(this.q, scala); } else this.u.push(u, v); return this.q++; }
  // quattro punti in senso antiorario visti da fuori (a in basso a sinistra); uv = [u0, v0, u1, v1] oppure la scala della pietra
  quad(a, b, c, d, col = ISTRIA, uv = 1) {
    const N = new V3().subVectors(b, a).cross(new V3().subVectors(d, a)).normalize(), au = Array.isArray(uv), k = this.q;
    this.vert(a, N, col, au ? uv[0] : null, au ? uv[1] : 0, uv); this.vert(b, N, col, au ? uv[2] : null, au ? uv[1] : 0, uv);
    this.vert(c, N, col, au ? uv[2] : null, au ? uv[3] : 0, uv); this.vert(d, N, col, au ? uv[0] : null, au ? uv[3] : 0, uv);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  quadVerso(a, b, c, d, col, uv, verso) { const N = new V3().subVectors(b, a).cross(new V3().subVectors(d, a)); if (N.dot(verso) < 0) this.quad(a, d, c, b, col, uv); else this.quad(a, b, c, d, col, uv); }
  quadSu(a, b, c, d, col, uv) { this.quadVerso(a, b, c, d, col, uv, SU); }
  // una geometria di three messa al suo posto; scala = null tiene le sue uv
  geo(g, m, col = ISTRIA, scala = 1) {
    const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(m), gira = m.determinant() < 0, k = this.q, a = new V3(), b = new V3();
    for (let j = 0; j < P.count; j++) { a.fromBufferAttribute(P, j).applyMatrix4(m); b.fromBufferAttribute(Nn, j).applyMatrix3(nm).normalize(); this.vert(a, b, col, scala === null ? U.getX(j) : null, scala === null ? U.getY(j) : 0, scala ?? 1); }
    const I = g.index ? g.index.array : null, n = I ? I.length : P.count;
    for (let j = 0; j < n; j += 3) { const x = I ? I[j] : j, y = I ? I[j + 1] : j + 1, z = I ? I[j + 2] : j + 2; if (gira) this.i.push(k + x, k + z, k + y); else this.i.push(k + x, k + y, k + z); }
    g.dispose();
  }
  chiudi() {
    for (let j = 0; j < this.auto.length; j += 2) { const q = this.auto[j], s = this.auto[j + 1] / this.passo, x = this.p[q * 3], y = this.p[q * 3 + 1], z = this.p[q * 3 + 2], ax = Math.abs(this.n[q * 3]), ay = Math.abs(this.n[q * 3 + 1]), az = Math.abs(this.n[q * 3 + 2]);
      if (ay > 0.7) { this.u[q * 2] = x * s; this.u[q * 2 + 1] = z * s; } else if (ax > az) { this.u[q * 2] = z * s; this.u[q * 2 + 1] = y * s; } else { this.u[q * 2] = x * s; this.u[q * 2 + 1] = y * s; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}

// i mucchi (uno per materiale), le file di pezzi ripetuti e le celle dell'atlante: li riempie costruisci()
let pietra, rosa, piombo, dip, vetri, ferro, lumi, ist, CEL, sorte, piccolo = false;

function muro(M, F, s0, s1, y0, y1, d, col, uv = 1) { M.quad(F.p(s0, y0, d), F.p(s1, y0, d), F.p(s1, y1, d), F.p(s0, y1, d), col, uv); }
function dipinto(F, s0, s1, y0, y1, d, nome, M = dip) { muro(M, F, s0, s1, y0, y1, d, BIANCO, CEL[nome]); }
// una scatola lungo la facciata; facce: f davanti, d dietro, s sopra, g sotto, a testata a s0, b testata a s1
function scatola(M, F, s0, s1, y0, y1, d0, d1, col = ISTRIA, uv = 1, facce = 'fdsgab') {
  const p = F.p;
  if (facce.includes('f')) M.quad(p(s0, y0, d1), p(s1, y0, d1), p(s1, y1, d1), p(s0, y1, d1), col, uv);
  if (facce.includes('d')) M.quad(p(s1, y0, d0), p(s0, y0, d0), p(s0, y1, d0), p(s1, y1, d0), col, uv);
  if (facce.includes('s')) M.quad(p(s0, y1, d1), p(s1, y1, d1), p(s1, y1, d0), p(s0, y1, d0), col, uv);
  if (facce.includes('g')) M.quad(p(s0, y0, d0), p(s1, y0, d0), p(s1, y0, d1), p(s0, y0, d1), col, uv);
  if (facce.includes('b')) M.quad(p(s1, y0, d1), p(s1, y0, d0), p(s1, y1, d0), p(s1, y1, d1), col, uv);
  if (facce.includes('a')) M.quad(p(s0, y0, d0), p(s0, y0, d1), p(s0, y1, d1), p(s0, y1, d0), col, uv);
}
// tante campate uguali, ciascuna con la stessa cella dell'atlante (v1 < 1 ne taglia la cima)
const ritaglio = (nome, u0, v0, u1, v1) => { const q = CEL[nome]; return [q[0] + (q[2] - q[0]) * u0, q[1] + (q[3] - q[1]) * v0, q[0] + (q[2] - q[0]) * u1, q[1] + (q[3] - q[1]) * v1]; };
function campate(F, s0, s1, y0, y1, d, nome, passo, v1 = 1) {
  const n = Math.max(1, Math.round((s1 - s0) / passo)), w = (s1 - s0) / n, q = CEL[nome], uv = [q[0], q[1], q[2], q[1] + (q[3] - q[1]) * v1];
  for (let k = 0; k < n; k++) muro(dip, F, s0 + k * w, s0 + (k + 1) * w, y0, y1, d, BIANCO, uv);
}
// i muri di una pianta, lato per lato; speciale(F, i) torna vero se a quel lato pensa lui
function prisma(M, pol, y0, y1, col, scala = 1, speciale = null, rientro = 0, rovescio = false) {
  let area = 0; pol.forEach((a, i) => { const b = pol[(i + 1) % pol.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const orario = (area > 0) !== rovescio;
  pol.forEach((a, i) => { const b = pol[(i + 1) % pol.length], F = orario ? facciata(b, a) : facciata(a, b); if (F.L < 0.05 || speciale?.(F, i)) return; muro(M, F, 0, F.L, y0, y1, -rientro, col, scala); });
}
// un coperchio piano su una pianta (coi suoi buchi)
function tetto(M, pol, y, col, scala = 1, buchi = []) {
  const k = M.q, tutti = [pol, ...buchi].flat(), v2 = r => r.map(p => new THREE.Vector2(p[0], p[1]));
  for (const [x, z] of tutti) M.vert(new V3(x, y, z), SU, col, null, 0, scala);
  for (const t of THREE.ShapeUtils.triangulateShape(v2(pol), buchi.map(v2))) { const a = tutti[t[0]], b = tutti[t[1]], c = tutti[t[2]], su = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; if (su) M.i.push(k + t[0], k + t[1], k + t[2]); else M.i.push(k + t[0], k + t[2], k + t[1]); }
}
// un tetto a padiglione su un quadrilatero: q0→q1 e q2→q3 sono i lati lunghi
function padiglione(M, q, y, alto, col, scala = 1) {
  const P = (p, h = 0) => new V3(p[0], y + h, p[1]), mz = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mz(q[3], q[0]), m1 = mz(q[1], q[2]);
  const lar = (Math.hypot(q[0][0] - q[3][0], q[0][1] - q[3][1]) + Math.hypot(q[1][0] - q[2][0], q[1][1] - q[2][1])) / 2, lun = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) || 1, k = Math.min(0.45, lar / 2 / lun);
  const e0 = P([m0[0] + (m1[0] - m0[0]) * k, m0[1] + (m1[1] - m0[1]) * k], alto), e1 = P([m1[0] - (m1[0] - m0[0]) * k, m1[1] - (m1[1] - m0[1]) * k], alto);
  M.quadSu(P(q[0]), P(q[1]), e1, e0, col, scala); M.quadSu(P(q[2]), P(q[3]), e0, e1, col, scala); M.quadSu(P(q[1]), P(q[2]), e1, e1, col, scala); M.quadSu(P(q[3]), P(q[0]), e0, e0, col, scala);
}
// una sagoma piana nel piano xy della matrice m, con la cella dell'atlante stesa sul suo riquadro
function forma(M, m, punti, cel) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of punti) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const N = new V3(0, 0, 1).transformDirection(m), k = M.q;
  for (const [x, y] of punti) M.vert(new V3(x, y, 0).applyMatrix4(m), N, BIANCO, cel[0] + (x - x0) / (x1 - x0) * (cel[2] - cel[0]), cel[1] + (y - y0) / (y1 - y0) * (cel[3] - cel[1]));
  for (const t of THREE.ShapeUtils.triangulateShape(punti.map(p => new THREE.Vector2(p[0], p[1])), [])) { const a = punti[t[0]], b = punti[t[1]], c = punti[t[2]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) M.i.push(k + t[0], k + t[1], k + t[2]); else M.i.push(k + t[0], k + t[2], k + t[1]); }
}
const sfaccetta = g => { const n = g.toNonIndexed(); n.computeVertexNormals(); g.dispose(); return n; };
const uvPer = (g, ku, kv = ku) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * ku, u.getY(i) * kv); return g; };
const estruso = (punti, spesso, buchi = []) => { const s = new THREE.Shape(punti.map(p => new THREE.Vector2(p[0], p[1]))); for (const b of buchi) s.holes.push(new THREE.Path(b.map(p => new THREE.Vector2(p[0], p[1])))); return uvPer(new THREE.ExtrudeGeometry(s, { depth: spesso, bevelEnabled: false, curveSegments: 1 }), 0.25); };
const tornito = (profilo, lati, da = 0, giro = Math.PI * 2) => new THREE.LatheGeometry(profilo.map(p => new THREE.Vector2(p[0], p[1])), lati, da, giro);

// ---------- i pezzi che si ripetono ----------
// più geometrie in una sola (tutte senza indice, con posizione, normale e uv)
const fondi = (...gs) => { const tutte = gs.map(g => g.index ? g.toNonIndexed() : g), f = mergeGeometries(tutte, false); for (const g of gs) g.dispose(); for (const g of tutte) g.dispose(); return f; };
// un'apertura ad arco acuto: larga w, piedritti alti hp, freccia ha; punti in senso antiorario dal piede sinistro
const FINE = globalThis.__veneziaFine ?? 1; /* sui computer archi e colonne hanno il doppio dei lati */
function ogiva(w, hp, ha, n = 6) {
  const c = (ha * ha - w * w / 4) / w, r = w / 2 + c, alfa = Math.atan2(ha, c), p = [[-w / 2, 0], [w / 2, 0]];
  for (let k = 0; k <= n; k++) { const f = alfa * k / n; p.push([-c + r * Math.cos(f), hp + r * Math.sin(f)]); }
  for (let k = n - 1; k >= 0; k--) { const f = alfa * k / n; p.push([c - r * Math.cos(f), hp + r * Math.sin(f)]); }
  return p;
}
// il vano di un finestrone: largo 3,3 e alto 4,7
const OGIVA = ogiva(3.3, 2.5, 2.2, 7 * FINE);
// la campata del portico (larga 4,3, alta 2,72 dall'imposta): il muro con l'arco acuto e, in rilievo, la ghiera modanata
function geoArcoAcuto() {
  const b = 4.3, H = 2.72, w = 3.3, ha = 2.3, c = (ha * ha - w * w / 4) / w, r = w / 2 + c;
  const arco = (R, n) => { const a = Math.acos(c / R), p = []; for (let k = 0; k <= n; k++) { const f = Math.PI - a * k / n; p.push([c + R * Math.cos(f), R * Math.sin(f)]); } for (let k = n - 1; k >= 0; k--) { const f = Math.PI - a * k / n; p.push([-c - R * Math.cos(f), R * Math.sin(f)]); } return p; };
  const corpo = estruso([[-b / 2, 0], ...arco(r, 7 * FINE), [b / 2, 0], [b / 2, H], [-b / 2, H]], 0.9), ghiera = estruso([...arco(r + 0.34, 7 * FINE), ...arco(r, 7 * FINE).reverse()], 0.13); ghiera.translate(0, 0, 0.9);
  return fondi(corpo, ghiera);
}
// il traforo della loggia, centrato su una colonna (largo 2,17, alto 2,9): sopra il capitello il collo, poi il grande tondo col quadrilobo
// traforato; i due fianchi sono i mezzi archi inflessi delle aperture vicine (il lobo basso, la punta, poi l'arco che segue il tondo)
const MEZZO_ARCO = [[0.27, 0], [0.25, 0.2], [0.3, 0.38], [0.42, 0.52], [0.58, 0.6], [0.77, 0.62], [0.72, 0.78], [0.806, 0.909], [0.92, 1.06], [1.006, 1.229], [1.061, 1.409], [1.085, 1.635]];
function quadrilobo(cx, cy, r, scarto, mezzo, n = 6 * FINE) {
  const b = []; for (let l = 0; l < 4; l++) { const t = l * Math.PI / 2, x = cx + scarto * Math.cos(t), y = cy + scarto * Math.sin(t); for (let k = 0; k < n; k++) { const f = t - mezzo + 2 * mezzo * k / n; b.push([x + r * Math.cos(f), y + r * Math.sin(f)]); } }
  return b;
}
function geoPannello(mezzo = false) {
  const H = 2.9, YC = 1.635, lato = [...MEZZO_ARCO, [1.085, 2.02], [0.95, 2.4], [1.085, 2.62], [1.085, H]];
  if (mezzo) return estruso([[0, 0], ...lato, [0, H]], 0.5);
  const p = [...lato, ...lato.slice().reverse().map(([x, y]) => [-x, y])], corpo = estruso(p, 0.5, [quadrilobo(0, YC, 0.3, 0.4, 2.016)]);
  // l'anello del tondo, in rilievo
  const anello = tornito([[1.05, 0], [0.98, 0.07], [0.8, 0.07], [0.74, 0]], 24); anello.rotateX(Math.PI / 2); anello.translate(0, YC, 0.5);
  return fondi(corpo, anello);
}
// un merlo (largo 1 m, alto 2,3): le due gambe con l'archetto, l'occhio, le spalle e la fiamma
function geoMerlo() {
  const dx = [[0.5, 0], [0.5, 0.78], [0.6, 0.86], [0.57, 1.0], [0.45, 1.06], [0.41, 1.3], [0.31, 1.56], [0.17, 1.82], [0.07, 2.06], [0.09, 2.14], [0, 2.3]];
  const p = [[-0.5, 0], [-0.22, 0], [-0.22, 0.42], [-0.13, 0.66], [0, 0.8], [0.13, 0.66], [0.22, 0.42], [0.22, 0], ...dx, ...dx.slice(0, -1).reverse().map(([x, y]) => [-x, y]).slice(0, -1)];
  const occhio = []; for (let k = 0; k < 8; k++) occhio.push([0.12 * Math.cos(k * Math.PI / 4), 1.22 + 0.12 * Math.sin(k * Math.PI / 4)]);
  return estruso(p, 0.22, [occhio]);
}
// la campata ad arco tondo della Libreria e delle Prigioni (larga 4, alta 5), con la chiave in rilievo
function geoArcoTondo() {
  const p = [[-2, 0], [-1.25, 0], [-1.25, 3.3]]; for (let k = 1, n = 10 * FINE; k <= n; k++) { const f = Math.PI - Math.PI * k / n; p.push([1.25 * Math.cos(f), 3.3 + 1.25 * Math.sin(f)]); }
  p.push([1.25, 0], [2, 0], [2, 5], [-2, 5]);
  const chiave = estruso([[-0.2, 4.5], [0.2, 4.5], [0.3, 5.0], [-0.3, 5.0]], 0.22); chiave.translate(0, 0, 0.9);
  let testa;
  if (FINE > 1) { testa = S.testa({ leggera: true }).scale(0.95, 0.95, 0.95).translate(0, 4.5, 1.08); testa.deleteAttribute('color'); }
  else { testa = new THREE.SphereGeometry(0.2, 6, 4); testa.scale(1, 1.2, 0.7); testa.translate(0, 4.72, 1.14); }
  return fondi(estruso(p, 0.9), chiave, testa);
}
// la cornice di pietra di un finestrone ogivale: una fascia di 36 cm attorno al vano
function geoCorniceFinestra() {
  const est = ogiva(4.02, 2.5, 2.573, 7 * FINE), p = est.slice(1); p.push(est[0], [OGIVA[0][0], 0]); for (let k = OGIVA.length - 1; k >= 1; k--) p.push(OGIVA[k]); return estruso(p, 0.3);
}
const geoTimpano = () => estruso([[-2.05, 0], [2.05, 0], [1.2, 1.2], [0.55, 2.6], [0.18, 3.9], [0, 4.6], [-0.18, 3.9], [-0.55, 2.6], [-1.2, 1.2]], 0.45);
// la colonna del portico: tozza, senza base, col capitello a foglie e l'abaco a otto lati (alta 3 m)
function geoColonnaTozza() {
  const lati = 8 * FINE, fusto = uvPer(tornito([[0.53, 0], [0.5, 0.12], [0.47, 2.06]], lati), 0.8, 0.75);
  /* il capitello: il collarino, due giri di foglie sfalsati che si aprono in fuori, la campana che porta l'abaco a otto lati */
  const cesto = S.giro(FINE > 1 ? [[2.06, 0.47], [2.1, 0.54], [2.15, 0.54], [2.19, 0.48], [2.23, 0.5], [2.36, 0.66, 0.53], [2.45, 0.78, 0.56], [2.5, 0.6, 0.58], [2.62, 0.63, 0.78], [2.7, 0.66, 0.9], [2.75, 0.7, 0.74], [2.82, 0.8]]
    : [[2.06, 0.47], [2.12, 0.54], [2.2, 0.48], [2.46, 0.7, 0.55], [2.52, 0.6, 0.6], [2.7, 0.66, 0.82], [2.82, 0.8]], lati, BIANCO);
  const abaco = new THREE.CylinderGeometry(0.86, 0.8, 0.06, 8); abaco.rotateY(Math.PI / 8); abaco.translate(0, 2.85, 0);
  const tavola = new THREE.CylinderGeometry(0.8, 0.84, 0.1, 8); tavola.rotateY(Math.PI / 8); tavola.translate(0, 2.93, 0);
  /* fra una foglia e l'altra le teste e le figurine scolpite: otto risalti tondi sotto l'abaco */
  const pezzi = [fusto, cesto, abaco, tavola];
  for (let k = 0; k < 8; k++) pezzi.push(S.uovo(0.16, 0.2, 0.13, 0, 2.6, 0.64, null, FINE > 1 ? 7 : 5, FINE > 1 ? 5 : 3).rotateY((k + 0.5) * Math.PI / 4));
  return S.fondi(pezzi, 4);
}
// la colonnina della loggia (alta 3,75): il plinto, la base, il fusto sottile, il capitello a foglie con l'abaco quadro
function geoColonnaLoggia() {
  const lati = 8 * FINE, fusto = tornito([[0.26, 0.1], [0.27, 0.15], [0.21, 0.2], [0.24, 0.25], [0.18, 0.31], [0.165, 3.12]], lati);
  const cesto = S.giro(FINE > 1 ? [[3.12, 0.165], [3.15, 0.21], [3.19, 0.21], [3.22, 0.17], [3.36, 0.24, 0.19], [3.44, 0.3, 0.2], [3.47, 0.23, 0.22], [3.58, 0.25, 0.32], [3.63, 0.27, 0.36], [3.66, 0.33]]
    : [[3.12, 0.165], [3.17, 0.21], [3.22, 0.17], [3.44, 0.29, 0.2], [3.48, 0.23, 0.23], [3.62, 0.26, 0.35], [3.66, 0.33]], lati, BIANCO);
  return S.fondi([fusto, cesto, S.cassa(-0.3, 0.3, 0, 0.1, -0.3, 0.3), S.cassa(-0.36, 0.36, 3.66, 3.75, -0.36, 0.36)], 4);
}
const geoMezzaColonna = () => uvPer(tornito([[0.4, 0], [0.4, 0.14], [0.32, 0.22], [0.28, 4.55], [0.31, 4.62], [0.4, 4.84], [0.43, 4.88], [0.43, 5.0]], 5 * FINE, -Math.PI / 2, Math.PI), 0.25, 1.25);
const geoColonnina = () => uvPer(tornito([[0.075, 0], [0.05, 0.09], [0.088, 0.27], [0.045, 0.54], [0.075, 0.66]], 5), 0.1, 0.16);
// Le statue (alte 2 m, guardano in fuori): scolpite in scultura.js. Tre figure diverse da vicino (il profeta col libro, la figura velata,
// quella col braccio levato), le stesse più leggere per quelle in alto, l'arcangelo con le ali e la spada, la Giustizia con la spada levata
const STATUE = { statuaA: {}, statuaB: { velo: true, libro: false }, statuaC: { braccio: 1, barba: false }, angelo: { ali: true, barba: false, braccio: 1, spada: true }, giustizia: { velo: true, libro: false, braccio: 1, spada: true },
  statuaLA: { leggera: true }, statuaLB: { leggera: true, velo: true, libro: false }, statuaLC: { leggera: true, braccio: 1, barba: false } };
const geoStatua = nome => S.figura(STATUE[nome]).scale(1.075, 1.075, 1.075);
let quante = 0;
/* mette una statua: tipo = 'angelo', 'giustizia', 'L' (una delle leggere) oppure niente (una delle tre da vicino, a turno) */
const statua = (m, tipo = '') => { const nome = tipo === 'angelo' || tipo === 'giustizia' ? tipo : 'statua' + tipo + 'ABC'[quante++ % 3]; ist[nome]?.push(m); };

// ---------- le tele ----------
function nuovaTela(n) { const t = document.createElement('canvas'); t.width = t.height = n; return [t, t.getContext('2d')]; }
function tessuto(t, anis, ripete) { const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = anis; if (ripete) x.wrapS = x.wrapT = THREE.RepeatWrapping; return x; }

// La parete del Palazzo: conci di marmo rosa di Verona e di pietra d'Istria posati a losanghe, con la crocetta chiara e il concio grigio
// al centro di ogni losanga. La tela porta 4 × 4 losanghe (24 conci per 48 corsi) e copre 5,8 × 5,2 m: una losanga è larga 1,45 m e alta 1,3.
const LOSANGA_U = 5.8, LOSANGA_V = 5.2;
function telaLosanghe() {
  const [t, c] = nuovaTela(1024), rnd = casuale(3), NB = 24, NR = 48, BW = 1024 / NB, BH = 1024 / NR, m6 = v => ((v % 6) + 6) % 6;
  const ROSA = ['#e2b29f', '#dca792', '#e6baa8', '#d79f8b', '#e0ae9d', '#dbaa9b', '#e8c0af'], BIANCHI = ['#f3ebdf', '#eee4d6', '#f6efe5'];
  for (let r = 0; r < NR; r++) for (let b = 0; b < NB; b++) {
    const a = m6(b - Math.floor(r / 2)), e = m6(b + Math.ceil(r / 2)), croce = (a === 3 && (e === 2 || e === 4)) || (e === 3 && (a === 2 || a === 4));
    const col = a === 0 || e === 0 || croce ? BIANCHI[(rnd() * 3) | 0] : a === 3 && e === 3 ? '#a3a79d' : ROSA[(rnd() * ROSA.length) | 0];
    const x = Math.round((b + (r & 1) * 0.5) * BW), y = Math.round(r * BH), w = Math.round((b + 1 + (r & 1) * 0.5) * BW) - x, h = Math.round((r + 1) * BH) - y;
    for (const o of [0, -1024]) { if (x + o + w <= 0) continue; c.fillStyle = col; c.fillRect(x + o, y, w, h); c.fillStyle = 'rgba(120,92,80,.22)'; c.fillRect(x + o, y, w, 1); c.fillRect(x + o, y, 1, h); c.fillStyle = 'rgba(255,250,244,.2)'; c.fillRect(x + o + 1, y + 1, w - 1, 1); }
  }
  // il tempo: aloni chiari e scuri, che si chiudono sui bordi della tela
  for (let k = 0; k < 60; k++) { const x = rnd() * 1024, y = rnd() * 1024, R = 40 + rnd() * 110, scuro = rnd() < 0.5;
    for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) { if (x + ox + R < 0 || x + ox - R > 1024 || y + oy + R < 0 || y + oy - R > 1024) continue;
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R); g.addColorStop(0, scuro ? 'rgba(120,96,84,.07)' : 'rgba(255,248,240,.09)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + ox - R, y + oy - R, 2 * R, 2 * R); } }
  return t;
}
// La pietra d'Istria a corsi (la tela copre 4 m: corsi di mezzo metro). Chiara e neutra: il colore lo danno i vertici (pietra, mattone, coppi, piombo).
function telaPietra() {
  const [t, c] = nuovaTela(1024), rnd = casuale(5);
  for (let r = 0; r < 8; r++) { const y = r * 128, n = 3 + ((rnd() * 2) | 0), tagli = []; let x = (rnd() * 1024) | 0;
    for (let k = 0; k < n; k++) { tagli.push(x); x += Math.round(1024 / n * (0.8 + rnd() * 0.4)); }
    tagli.forEach((x0, k) => { const w = (k + 1 < n ? tagli[k + 1] : tagli[0] + 1024) - x0, v = 238 + rnd() * 14, col = `rgb(${v | 0},${(v - 1 - rnd() * 3) | 0},${(v - 5 - rnd() * 6) | 0})`;
      for (const o of [0, -1024]) { c.fillStyle = col; c.fillRect(x0 + o, y, w, 128); c.fillStyle = 'rgba(86,78,64,.5)'; c.fillRect(x0 + o, y, 2, 128); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x0 + o + 2, y, 1, 128); } });
    c.fillStyle = 'rgba(86,78,64,.5)'; c.fillRect(0, y, 1024, 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, y + 2, 1024, 1); }
  for (let k = 0; k < 9000; k++) { c.fillStyle = rnd() < 0.5 ? `rgba(80,72,58,${(rnd() * 0.07).toFixed(3)})` : `rgba(255,255,255,${(rnd() * 0.1).toFixed(3)})`; const s = 1 + rnd() * 3; c.fillRect(rnd() * 1024, rnd() * 1024, s * 1.5, s); }
  for (let k = 0; k < 40; k++) { const x = rnd() * 1024, w = 6 + rnd() * 26, y = rnd() * 1024, h = 120 + rnd() * 380; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(90,82,66,.07)'); g.addColorStop(1, 'rgba(90,82,66,0)');
    for (const oy of [0, -1024]) { c.save(); c.translate(0, oy); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); } }
  return t;
}
// L'atlante dei particolari dipinti: campate intere dei lati meno noti, finestre, fregi, balaustre. Ogni cella si dipinge in metri, con y in alto.
function telaAtlante() {
  /* sui computer la tela è al doppio (4096): le celle si dipingono con le stesse misure */
  const N = 2048, [t, c] = nuovaTela(N * FINE), rnd = casuale(23), celle = {}; c.scale(FINE, FINE);
  const cella = (nome, X, Y, W, H, mw, mh, fn) => { c.save(); c.beginPath(); c.rect(X - 3, Y - 3, W + 6, H + 6); c.clip(); c.transform(W / mw, 0, 0, -H / mh, X, Y + H); fn(mw, mh); c.restore(); celle[nome] = [(X + 1.5) / N, 1 - (Y + H - 1.5) / N, (X + W - 1.5) / N, 1 - (Y + 1.5) / N]; };
  const pieno = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const linea = (x0, y0, x1, y1, col, l = 0.03) => { c.strokeStyle = col; c.lineWidth = l; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  const tondo = (x, y, rx, ry, col, orlo = null, l = 0.03) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); if (col) { c.fillStyle = col; c.fill(); } if (orlo) { c.strokeStyle = orlo; c.lineWidth = l; c.stroke(); } };
  const conci = (x, y, w, h, alto, lungo, col = 'rgba(92,84,70,.36)', l = 0.025) => { for (let j = 0, yy = y; yy < y + h - 0.01; yy += alto, j++) { linea(x, yy, x + w, yy, col, l); for (let xx = x + (j % 2 ? lungo / 2 : 0); xx < x + w; xx += lungo) linea(xx, yy, xx, Math.min(yy + alto, y + h), col, l); } };
  const bugne = (x, y, w, h, alto = 0.42, lungo = 1.0) => { for (let j = 0, yy = y; yy < y + h - 0.01; yy += alto, j++) { linea(x, yy, x + w, yy, 'rgba(64,58,46,.6)', 0.05); linea(x, yy - 0.045, x + w, yy - 0.045, 'rgba(255,255,255,.45)', 0.03); for (let xx = x + (j % 2 ? lungo / 2 : 0); xx < x + w; xx += lungo) linea(xx, yy, xx, Math.min(yy + alto, y + h), 'rgba(64,58,46,.45)', 0.045); } };
  const grana = (x, y, w, h, n, a = 0.1) => { for (let k = 0; k < n; k++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '64,56,44' : '255,250,240'},${(a * rnd()).toFixed(3)})`; const s = 0.02 + rnd() * 0.1; c.fillRect(x + rnd() * w, y + rnd() * h, s * 1.6, s); } };
  // il vano di un'apertura: 0 rettangolo, 1 arco tondo, 2 arco acuto (freccia ha)
  const vano = (cx, y0, w, hp, tipo = 0, ha = w * 0.75) => { c.beginPath(); c.moveTo(cx - w / 2, y0); c.lineTo(cx - w / 2, y0 + hp);
    if (tipo === 1) c.arc(cx, y0 + hp, w / 2, Math.PI, 0, true); else if (tipo === 2) { c.quadraticCurveTo(cx - w / 2, y0 + hp + ha * 0.66, cx, y0 + hp + ha); c.quadraticCurveTo(cx + w / 2, y0 + hp + ha * 0.66, cx + w / 2, y0 + hp); } else c.lineTo(cx + w / 2, y0 + hp);
    c.lineTo(cx + w / 2, y0); c.closePath(); };
  const buco = (cx, y0, w, hp, tipo, o = {}) => { const k = o.cornice ?? 0.15;
    if (k) { vano(cx, y0, w + 2 * k, hp + (tipo ? 0 : k), tipo, o.ha === undefined ? (w + 2 * k) * 0.75 : o.ha + k); c.fillStyle = o.pietra ?? '#f1ece1'; c.fill(); c.strokeStyle = 'rgba(70,62,50,.5)'; c.lineWidth = 0.03; c.stroke(); }
    vano(cx, y0, w, hp, tipo, o.ha); c.fillStyle = o.vetro ?? '#23262b'; c.fill();
    if (o.grata) { c.save(); vano(cx, y0, w, hp, tipo, o.ha); c.clip(); for (let x = cx - w / 2 + o.grata / 2; x < cx + w / 2; x += o.grata) linea(x, y0, x, y0 + hp + w, o.ferro ?? '#5d5c57', 0.04); for (let y = y0 + o.grata / 2; y < y0 + hp + w; y += o.grata) linea(cx - w / 2, y, cx + w / 2, y, o.ferro ?? '#5d5c57', 0.04); c.restore(); } };
  const fascia = (y, h, mw, col = '#f3efe5') => { pieno(-1, y, mw + 2, h, col); linea(-1, y, mw + 1, y, 'rgba(60,52,40,.55)', 0.05); linea(-1, y + h, mw + 1, y + h, 'rgba(255,255,255,.6)', 0.03); };
  const balaustra = (x, y, w, h, passo = 0.2, col = '#f0eadd') => { pieno(x, y, w, h * 0.13, col); pieno(x, y + h * 0.85, w, h * 0.15, col); c.fillStyle = col; for (let xx = x + passo / 2; xx < x + w; xx += passo) { c.fillRect(xx - passo * 0.15, y, passo * 0.3, h); c.beginPath(); c.ellipse(xx, y + h * 0.38, passo * 0.34, h * 0.2, 0, 0, 7); c.fill(); } };
  const vetrata = (w, h, nx, ny, chiaro, scuro, telaio = '#2a2927') => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const v = (chiaro + (scuro - chiaro) * rnd()) | 0; pieno(i * w / nx, j * h / ny, w / nx + 0.01, h / ny + 0.01, `rgb(${v},${v + 1},${v + 3})`); }
    for (let i = 0; i <= nx; i++) linea(i * w / nx, 0, i * w / nx, h, telaio, 0.05); for (let j = 0; j <= ny; j++) linea(0, j * h / ny, w, j * h / ny, telaio, 0.05); };

  const ORO = '#c9a545', SCURO = 'rgba(70,62,50,.55)';
  const figura = (x, y, h, col = '#f1ebdf', orlo = SCURO) => { tondo(x, y + h * 0.4, h * 0.17, h * 0.4, col, orlo, 0.025); tondo(x, y + h * 0.88, h * 0.1, h * 0.11, col, orlo, 0.025); };
  const leone = (x, y, k, col = '#f1ebdf') => { tondo(x, y + 0.5 * k, 0.75 * k, 0.34 * k, col, SCURO, 0.025); tondo(x + 0.75 * k, y + 0.82 * k, 0.3 * k, 0.3 * k, col, SCURO, 0.025); c.fillStyle = col; c.beginPath(); c.moveTo(x + 0.2 * k, y + 0.7 * k); c.lineTo(x - 0.75 * k, y + 1.5 * k); c.lineTo(x - 0.45 * k, y + 0.6 * k); c.closePath(); c.fill(); c.strokeStyle = SCURO; c.lineWidth = 0.025; c.stroke(); for (const dx of [-0.5, 0.5]) pieno(x + dx * k - 0.07 * k, y, 0.14 * k, 0.3 * k, col); };
  // il buio sotto un arco di portico: nero in alto, più chiaro verso il pavimento
  const ombraArco = alto => { const g = c.createLinearGradient(0, 0, 0, alto); g.addColorStop(0, '#7b7166'); g.addColorStop(0.45, '#4a4239'); g.addColorStop(1, '#2a2520'); return g; };
  const quadri = (cx, cy, r, col, l) => { for (let q = 0; q < 4; q++) tondo(cx + r * 0.52 * Math.cos(q * Math.PI / 2), cy + r * 0.52 * Math.sin(q * Math.PI / 2), r * 0.42, r * 0.42, null, col, l); };
  // le ali gotiche del cortile (a ponente e a mezzogiorno): a terra il portico di pietra ad archi tondi coi tondi fra un arco e l'altro,
  // la loggia ad archi acuti con la balaustra, sopra il muro di mattoni con le finestrelle; la cella va dal calpestio alla cima del muro
  cella('cortile', 8, 8, 256, 896, 4.3, 24.8, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#a8735d'); for (let y = 0; y < h; y += 0.14) linea(0, y, w, y, 'rgba(70,40,28,.25)', 0.02); grana(0, 0, w, h, 1300, 0.18);
    pieno(-1, -1, w + 2, 6.75, '#e6e0d3'); conci(0, 0, w, 5.7, 0.5, 1.2);
    vano(w / 2, 0, 3.2, 3.0, 1); c.fillStyle = ombraArco(4.6); c.fill(); c.strokeStyle = '#f6f2e8'; c.lineWidth = 0.2; c.stroke();
    for (const x of [0, w]) tondo(x, 5.0, 0.4, 0.4, '#d8d1c2', 'rgba(70,62,50,.5)');
    fascia(5.75, 0.3, w); pieno(-1, 6.05, w + 2, 6.65, '#e9e3d6');
    for (const x of [w / 4, 3 * w / 4]) { buco(x, 6.1, 1.55, 3.6, 2, { ha: 1.5, cornice: 0.16, vetro: '#544b42' }); balaustra(x - 0.78, 6.1, 1.56, 0.95); }
    fascia(12.7, 0.3, w); buco(w / 2, 20.4, 0.9, 1.2, 2, { ha: 0.7, cornice: 0.14 }); fascia(24.3, 0.5, w); });
  // il fianco sul rio: pietra d'Istria, basamento a punte di diamante, quattro ordini di finestre; la cella parte da sotto l'acqua (y = -1,5)
  cella('rio', 272, 8, 256, 896, 5, 25, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#e8e3d7'); conci(0, 7.7, w, h - 7.7, 0.5, 1.25); grana(0, 0, w, h, 1400, 0.1);
    for (let y = 2.5; y < 7.4; y += 0.5) for (let x = 0; x < w; x += 0.5) { const tri = (ax, ay, bx, by, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(x + 0.25, y + 0.25); c.fill(); };
      tri(x, y + 0.5, x + 0.5, y + 0.5, '#f6f2e9'); tri(x, y, x, y + 0.5, '#ebe6da'); tri(x + 0.5, y, x + 0.5, y + 0.5, '#d3cdbf'); tri(x, y, x + 0.5, y, '#c2bbac'); }
    const g = c.createLinearGradient(0, 0, 0, 3.4); g.addColorStop(0, '#4d5340'); g.addColorStop(0.42, '#5d6349'); g.addColorStop(0.5, '#8a8674'); g.addColorStop(1, 'rgba(138,134,116,0)'); pieno(-1, -1, w + 2, 4.4, g);
    buco(w / 2, 4.5, 1.0, 1.5, 0, { grata: 0.2 }); fascia(7.4, 0.32, w); buco(w / 2, 8.9, 1.35, 2.2, 1); fascia(13.0, 0.28, w);
    buco(w / 2, 14.3, 1.35, 2.6, 0); c.fillStyle = '#f1ece1'; c.beginPath(); c.moveTo(w / 2 - 1.05, 17.15); c.lineTo(w / 2 + 1.05, 17.15); c.lineTo(w / 2, 17.75); c.closePath(); c.fill(); c.strokeStyle = 'rgba(70,62,50,.5)'; c.lineWidth = 0.03; c.stroke();
    fascia(18.3, 0.28, w); buco(w / 2, 19.6, 1.2, 1.9, 1); fascia(24.1, 0.9, w); for (let x = 0.1; x < w; x += 0.3) pieno(x, 23.86, 0.16, 0.22, '#f3efe5');
    for (const x of [-0.26, w - 0.26]) { pieno(x, 7.72, 0.52, 16.4, 'rgba(255,255,255,.4)'); linea(x, 7.72, x, 24.1, 'rgba(70,62,50,.35)', 0.03); linea(x + 0.52, 7.72, x + 0.52, 24.1, 'rgba(70,62,50,.35)', 0.03); } });
  // la Zecca: tre piani di bugnato, l'arcata a terra, le finestre fra le semicolonne a fasce
  cella('zecca', 536, 8, 256, 896, 3.07, 14, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#d2ccbe'); grana(0, 0, w, h, 900, 0.12); bugne(0, 0, w, 13.2);
    vano(w / 2, 0, 1.9, 2.8, 1); c.fillStyle = '#26231f'; c.fill();
    for (let a = 0; a <= 8; a++) { const f = Math.PI * a / 8; linea(w / 2 + 0.95 * Math.cos(f), 2.8 + 0.95 * Math.sin(f), w / 2 + 1.5 * Math.cos(f), 2.8 + 1.5 * Math.sin(f), 'rgba(64,58,46,.6)', 0.05); }
    c.save(); vano(w / 2, 0.9, 1.9, 1.9, 1); c.clip(); pieno(0, 0.9, w, 4, '#17191c'); for (let x = w / 2 - 0.95; x < w / 2 + 0.95; x += 0.21) linea(x, 0.9, x, 4, '#55544f', 0.04); for (let y = 1.0; y < 4; y += 0.21) linea(0, y, w, y, '#55544f', 0.04); c.restore(); pieno(w / 2 - 0.95, 0, 1.9, 0.9, '#c4beb0'); bugne(w / 2 - 0.95, 0, 1.9, 0.9);
    fascia(5.0, 0.36, w, '#e3ded2');
    for (const [y0, hh] of [[6.2, 2.3], [10.7, 2.0]]) { buco(w / 2, y0, 1.2, hh, 0, { cornice: 0.16, pietra: '#e6e1d5' }); pieno(w / 2 - 1.0, y0 + hh + 0.16, 2.0, 0.34, '#e6e1d5'); linea(w / 2 - 1.0, y0 + hh + 0.16, w / 2 + 1.0, y0 + hh + 0.16, 'rgba(50,44,34,.6)', 0.05);
      for (let y = y0 - 0.75; y < y0 + hh + 0.6; y += 0.42) { pieno(-0.3, y, 0.6, 0.3, '#e4dfd3'); pieno(w - 0.3, y, 0.6, 0.3, '#e4dfd3'); } }
    fascia(9.5, 0.32, w, '#e3ded2'); fascia(13.2, 0.8, w, '#e6e1d5'); });
  // la Porta della Carta (larga 7,6, alta 15): i due pilastri con le nicchie e le statue, il portale architravato, il doge in ginocchio
  // davanti al leone, il finestrone col traforo, il frontone a fiamma col tondo; pietra d'Istria, campi di marmo rosso, fili d'oro
  cella('portaCarta', 800, 8, 320, 896, 7.57, 15, (w, h) => {
    const OMBRA = 'rgba(70,62,50,.5)', m = w / 2;
    pieno(-1, -1, w + 2, h + 2, '#efe9dd'); pieno(1.2, 0.2, w - 2.4, 12.2, '#e6c4b5'); conci(1.2, 0.2, w - 2.4, 12.2, 0.45, 1.1, 'rgba(120,84,70,.22)'); grana(0, 0, w, h, 1500, 0.09);
    // i pilastri: due ordini di nicchie a baldacchino con le Virtù
    for (const x of [0.6, w - 0.6]) { pieno(x - 0.6, 0, 1.2, h, '#f4f0e6'); linea(x - 0.6, 0, x - 0.6, h, OMBRA, 0.04); linea(x + 0.6, 0, x + 0.6, h, OMBRA, 0.04); pieno(x - 0.6, 0, 1.2, 1.9, '#ece6da'); c.strokeStyle = OMBRA; c.lineWidth = 0.03; c.strokeRect(x - 0.42, 0.3, 0.84, 1.3);
      for (const y0 of [2.3, 7.0]) { vano(x, y0, 0.78, 2.3, 2, 0.6); c.fillStyle = '#8f8a7e'; c.fill(); c.strokeStyle = ORO; c.lineWidth = 0.04; c.stroke(); if (piccolo) figura(x, y0 + 0.08, 2.05);
        c.fillStyle = '#f8f5ec'; c.beginPath(); c.moveTo(x - 0.56, y0 + 2.8); c.lineTo(x, y0 + 4.1); c.lineTo(x + 0.56, y0 + 2.8); c.closePath(); c.fill(); c.strokeStyle = OMBRA; c.lineWidth = 0.03; c.stroke(); for (let q = 1; q < 5; q++) for (const l of [-1, 1]) tondo(x + l * 0.56 * (1 - q / 5), y0 + 2.8 + 1.3 * q / 5, 0.06, 0.06, '#f8f5ec', OMBRA, 0.02);
        pieno(x - 0.6, y0 - 0.3, 1.2, 0.22, '#f8f5ec'); linea(x - 0.6, y0 - 0.3, x + 0.6, y0 - 0.3, OMBRA, 0.04); }
      pieno(x - 0.6, 12.3, 1.2, 0.3, '#f8f5ec'); linea(x - 0.6, 12.3, x + 0.6, 12.3, OMBRA, 0.04); }
    // il portale: stipiti a cordone, i battenti di legno, l'architrave
    pieno(m - 1.75, 0, 3.5, 4.85, '#f4f0e6'); pieno(m - 1.6, 0, 3.2, 4.7, '#d59a88'); pieno(m - 1.42, 0, 2.84, 4.52, '#f4f0e6'); pieno(m - 1.25, 0, 2.5, 4.35, '#3b2b20');
    for (let x = m - 1.25; x < m + 1.25; x += 0.31) linea(x, 0, x, 4.35, 'rgba(0,0,0,.4)', 0.03); linea(m, 0, m, 4.35, '#1c140f', 0.06); for (let y = 0.5; y < 4.3; y += 0.62) for (let x = m - 1.1; x < m + 1.2; x += 0.31) tondo(x, y, 0.03, 0.03, '#8a7a5c');
    c.strokeStyle = OMBRA; c.lineWidth = 0.03; c.strokeRect(m - 1.25, 0, 2.5, 4.35); c.strokeRect(m - 1.6, 0, 3.2, 4.7); pieno(m - 2.0, 4.85, 4.0, 0.36, '#f8f5ec'); linea(m - 2.0, 4.85, m + 2.0, 4.85, OMBRA, 0.05); linea(m - 2.0, 5.21, m + 2.0, 5.21, ORO, 0.04);
    // il rilievo: il doge Foscari in ginocchio davanti al leone di San Marco
    pieno(m - 1.9, 5.3, 3.8, 2.05, '#cfc5b2'); c.strokeStyle = OMBRA; c.lineWidth = 0.04; c.strokeRect(m - 1.9, 5.3, 3.8, 2.05); conci(m - 1.9, 5.3, 3.8, 2.05, 0.41, 0.95, 'rgba(92,84,70,.2)', 0.02);
    pieno(m - 2.0, 7.35, 4.0, 0.28, '#f8f5ec'); linea(m - 2.0, 7.35, m + 2.0, 7.35, OMBRA, 0.05);
    // il finestrone: tre luci, i trilobi, i tondi traforati
    vano(m, 7.65, 3.3, 2.9, 2, 2.2); c.fillStyle = '#f8f5ec'; c.fill(); c.strokeStyle = OMBRA; c.lineWidth = 0.04; c.stroke(); vano(m, 7.65, 3.44, 2.95, 2, 2.3); c.strokeStyle = ORO; c.lineWidth = 0.04; c.stroke();
    vano(m, 7.65, 2.8, 2.9, 2, 1.95); c.fillStyle = '#272c33'; c.fill();
    c.save(); vano(m, 7.65, 2.8, 2.9, 2, 1.95); c.clip(); for (const x of [-0.47, 0.47]) linea(m + x, 7.65, m + x, 10.3, '#f3eee2', 0.13);
    for (let k = 0; k < 3; k++) { const x0 = m - 1.4 + k * 0.933; c.beginPath(); c.moveTo(x0, 10.1); c.quadraticCurveTo(x0, 10.75, x0 + 0.466, 11.0); c.quadraticCurveTo(x0 + 0.933, 10.75, x0 + 0.933, 10.1); c.strokeStyle = '#f3eee2'; c.lineWidth = 0.12; c.stroke(); }
    for (const [x, y, r] of [[0, 11.75, 0.4], [-0.72, 11.3, 0.3], [0.72, 11.3, 0.3]]) { tondo(m + x, y, r, r, null, '#f3eee2', 0.1); quadri(m + x, y, r * 0.8, '#f3eee2', 0.05); } c.restore();
    balaustra(m - 1.4, 7.65, 2.8, 0.85, 0.2);
    // il frontone a fiamma coi fogliami, il tondo col busto di San Marco
    pieno(1.2, 12.4, w - 2.4, 2.7, '#e6c4b5'); conci(1.2, 12.4, w - 2.4, 2.7, 0.3, 0.7, 'rgba(255,250,244,.5)', 0.03);
    c.beginPath(); c.moveTo(m - 2.5, 10.6); c.quadraticCurveTo(m - 1.6, 12.4, m - 0.5, 13.6); c.quadraticCurveTo(m - 0.1, 14.2, m, 15); c.quadraticCurveTo(m + 0.1, 14.2, m + 0.5, 13.6); c.quadraticCurveTo(m + 1.6, 12.4, m + 2.5, 10.6); c.lineTo(m + 1.75, 10.6); c.quadraticCurveTo(m + 1.2, 12.1, m, 12.75); c.quadraticCurveTo(m - 1.2, 12.1, m - 1.75, 10.6); c.closePath(); c.fillStyle = '#f8f5ec'; c.fill(); c.strokeStyle = OMBRA; c.lineWidth = 0.04; c.stroke();
    for (let q = 0; q < 7; q++) for (const l of [-1, 1]) { const f = q / 7, x = m + l * (2.5 - 2.1 * f), y = 10.8 + 3.0 * f; tondo(x + l * 0.16, y + 0.1, 0.17, 0.13, '#f8f5ec', OMBRA, 0.025); }
    tondo(m, 13.0, 0.62, 0.62, '#f8f5ec', OMBRA, 0.04); tondo(m, 13.0, 0.5, 0.5, '#bdb5a3', ORO, 0.04); });
  // il fianco delle Prigioni sul rio: bugnato e finestre con l'inferriata
  cella('prigioniLato', 1128, 8, 256, 640, 4.6, 11.4, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#d9d3c5'); grana(0, 0, w, h, 900, 0.12); bugne(0, 0, w, 10.6, 0.45, 1.1);
    for (const x of [1.15, 3.45]) { buco(x, 1.5, 0.85, 0.85, 0, { cornice: 0.14, grata: 0.17, vetro: '#17181a' }); buco(x, 4.4, 0.85, 0.85, 0, { cornice: 0.14, grata: 0.17, vetro: '#17181a' }); buco(x, 7.3, 1.0, 1.4, 1, { cornice: 0.14, grata: 0.2, vetro: '#17181a' }); }
    fascia(5.9, 0.3, w, '#e9e4d8'); fascia(10.6, 0.8, w, '#ece7dc'); });
  // dentro un arco del piano alto della Libreria: la balaustra, la finestra fra due colonnine
  cella('arcoLibreria', 1392, 432, 224, 400, 2.6, 4.6, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#cbc4b4'); conci(0, 0, w, h, 0.46, 1.1, 'rgba(80,72,58,.22)', 0.02);
    buco(w / 2, 0.9, 1.1, 2.2, 1, { cornice: 0.1, vetro: '#22262b', pietra: '#e6e0d3' });
    for (const x of [0.36, w - 0.53]) { pieno(x, 0.9, 0.17, 2.25, '#f0eadd'); pieno(x - 0.07, 3.15, 0.31, 0.13, '#f0eadd'); linea(x + 0.17, 0.9, x + 0.17, 3.15, 'rgba(60,52,40,.4)', 0.03); }
    pieno(0.2, 3.28, w - 0.4, 0.16, '#e9e3d6'); balaustra(0.05, 0, w - 0.1, 0.9, 0.21);
    const g = c.createLinearGradient(0, 2.6, 0, h); g.addColorStop(0, 'rgba(40,34,26,0)'); g.addColorStop(1, 'rgba(40,34,26,.4)'); pieno(-1, 2.6, w + 2, h, g); });
  // una finestra del piano alto delle Prigioni: cornice, timpano, inferriata
  cella('prigioniFinestra', 1624, 432, 192, 320, 2.5, 4.2, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#dbd5c7'); bugne(0, 0, w, h, 0.45, 1.1);
    buco(w / 2, 0.75, 1.35, 2.45, 0, { cornice: 0.2, grata: 0.225, vetro: '#191b1e' }); pieno(0.3, 0.5, 1.9, 0.22, '#f1ece1'); linea(0.3, 0.5, 2.2, 0.5, 'rgba(60,52,40,.6)', 0.04);
    c.fillStyle = '#f1ece1'; c.beginPath(); c.moveTo(0.28, 3.45); c.lineTo(2.22, 3.45); c.lineTo(1.25, 4.06); c.closePath(); c.fill(); c.strokeStyle = 'rgba(60,52,40,.55)'; c.lineWidth = 0.04; c.stroke(); });
  // il vetro di un finestrone del Palazzo (di sera fa luce)
  cella('finestrone', 1824, 432, 216, 360, 3.3, 5.5, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#55585c'); vetrata(w, h, 8, 12, 50, 92); linea(w / 2, 0, w / 2, h, '#2a2927', 0.11); linea(0, 3.2, w, 3.2, '#2a2927', 0.11); });
  // una balaustra di colonnine (col vuoto fra l'una e l'altra)
  cella('balaustra', 1128, 656, 256, 112, 2.2, 0.95, (w, h) => balaustra(0, 0, w, h, 0.2));
  // il fregio alto della Libreria: festoni, putti, le finestrelle ovali
  cella('fregioLibreria', 8, 912, 512, 176, 4.0, 1.4, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#e8e2d5'); grana(0, 0, w, h, 500, 0.1); linea(0, 0.04, w, 0.04, 'rgba(60,52,40,.5)', 0.04); linea(0, h - 0.05, w, h - 0.05, 'rgba(60,52,40,.4)', 0.04);
    for (const x of [1.0, 3.0]) { c.beginPath(); c.moveTo(x - 0.78, 1.08); c.quadraticCurveTo(x, 0.0, x + 0.78, 1.08); c.strokeStyle = '#c9c1ae'; c.lineWidth = 0.26; c.stroke(); c.beginPath(); c.moveTo(x - 0.78, 1.12); c.quadraticCurveTo(x, 0.06, x + 0.78, 1.12); c.strokeStyle = '#f5f1e8'; c.lineWidth = 0.1; c.stroke(); tondo(x, 1.0, 0.2, 0.14, '#2a2c2f', '#f1ece1', 0.05); }
    for (const x of [0, 2.0, 4.0]) { tondo(x + 0.03, 0.62, 0.17, 0.4, '#c9c1ae'); tondo(x, 0.66, 0.16, 0.4, '#f3efe5'); tondo(x, 1.17, 0.11, 0.11, '#f3efe5', 'rgba(60,52,40,.35)'); } });
  // il fregio dorico: triglifi e metope col tondo
  cella('fregioDorico', 528, 912, 512, 80, 4.0, 0.6, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#e9e3d6'); linea(0, h - 0.03, w, h - 0.03, 'rgba(60,52,40,.45)', 0.04); linea(0, 0.03, w, 0.03, 'rgba(60,52,40,.45)', 0.04);
    for (let x = 0; x <= 4; x++) { pieno(x - 0.17, 0.05, 0.34, 0.5, '#ddd6c7'); for (const o of [-0.1, 0, 0.1]) linea(x + o, 0.08, x + o, 0.52, 'rgba(60,52,40,.6)', 0.04); if (x < 4) tondo(x + 0.5, 0.3, 0.16, 0.16, '#dcd5c6', 'rgba(70,62,50,.55)'); } });
  // finestre qualunque, accesa e spenta, e un portone
  cella('vetroLuce', 1496, 912, 128, 192, 1.0, 1.5, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#6f7275'); vetrata(w, h, 2, 3, 70, 104); });
  cella('vetroBuio', 1632, 912, 128, 192, 1.0, 1.5, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#1c1e21'); vetrata(w, h, 2, 3, 24, 40, '#3a3936'); });
  cella('porta', 1768, 912, 128, 256, 1.5, 3.0, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#e3ddd0'); buco(w / 2, 0, 1.1, 2.1, 1, { cornice: 0.14, vetro: '#2a221b' }); for (const x of [0.45, 0.75, 1.05]) linea(x, 0, x, 2.6, 'rgba(0,0,0,.35)', 0.03); });
  // ---- le celle fatte guardando il vero ----
  // l'ala rinascimentale del cortile (a levante): pietra d'Istria, archi tondi a terra, loggia ad archi acuti, due piani di finestre fra i tondi di marmo
  cella('cortileRin', 8, 1288, 256, 752, 4.3, 24.8, (w, h) => {
    pieno(-1, -1, w + 2, h + 2, '#ebe6da'); conci(0, 0, w, h, 0.5, 1.2, 'rgba(92,84,70,.18)', 0.02); grana(0, 0, w, h, 1200, 0.09);
    vano(w / 2, 0, 3.1, 3.2, 1); c.fillStyle = ombraArco(4.75); c.fill(); c.strokeStyle = '#f8f5ec'; c.lineWidth = 0.2; c.stroke();
    for (const x of [0, w]) { pieno(x - 0.4, 0, 0.8, 5.6, '#f3efe6'); tondo(x, 5.05, 0.36, 0.36, '#9a6a5c', '#f8f5ec', 0.08); }
    fascia(5.7, 0.35, w); pieno(-1, 6.05, w + 2, 6.9, '#e9e4d8');
    for (const x of [w / 4, 3 * w / 4]) { buco(x, 6.1, 1.5, 3.6, 2, { ha: 1.45, cornice: 0.17, vetro: '#544b42' }); balaustra(x - 0.75, 6.1, 1.5, 0.95); }
    for (const x of [0, w / 2, w]) tondo(x, 11.9, 0.3, 0.3, '#6f8a78', '#f8f5ec', 0.07);
    fascia(12.65, 0.4, w);
    for (const x of [w / 4, 3 * w / 4]) { buco(x, 14.3, 1.15, 2.5, 1, { cornice: 0.16, vetro: '#5d646b' }); pieno(x - 0.85, 13.9, 1.7, 0.2, '#f6f2e9'); linea(x - 0.85, 13.9, x + 0.85, 13.9, SCURO, 0.04);
      buco(x, 19.6, 1.05, 2.1, 0, { cornice: 0.15, vetro: '#5d646b' }); c.fillStyle = '#f6f2e9'; c.beginPath(); c.moveTo(x - 0.8, 22.0); c.lineTo(x + 0.8, 22.0); c.lineTo(x, 22.5); c.closePath(); c.fill(); c.strokeStyle = SCURO; c.lineWidth = 0.03; c.stroke(); }
    for (const x of [0, w / 2, w]) { pieno(x - 0.16, 13.2, 0.32, 10.6, 'rgba(255,255,255,.45)'); linea(x - 0.16, 13.2, x - 0.16, 23.8, 'rgba(70,62,50,.3)', 0.03); linea(x + 0.16, 13.2, x + 0.16, 23.8, 'rgba(70,62,50,.3)', 0.03); tondo(x, 18.6, 0.24, 0.24, '#9a6a5c', '#f8f5ec', 0.06); }
    fascia(18.0, 0.3, w); fascia(23.8, 1.0, w); for (let x = 0.1; x < w; x += 0.3) pieno(x, 23.6, 0.16, 0.2, '#f6f2e9'); });
  // una faccia del Ponte dei Sospiri (da 5 a 11 m di quota): l'arco ribassato con le nove teste, sei lesene a fasce, le due finestre
  // quadrate col traforo di pietra, lo stemma, la cornice e il coronamento curvo col rilievo al centro
  cella('sospiri', 272, 1288, 752, 480, 9.4, 6, (w, h) => {
    const yb = s => 1.35 * Math.sin(Math.PI * limita(s / w, 0, 1)) ** 0.7, yt = s => 4.9 + 1.1 * (1 - (2 * s / w - 1) ** 2), curva = (f, dy) => { c.beginPath(); for (let k = 0; k <= 48; k++) { const s = w * k / 48; c[k ? 'lineTo' : 'moveTo'](s, f(s) + dy); } };
    pieno(-1, -1, w + 2, h + 2, '#efebe1'); conci(0, 0, w, h, 0.42, 0.95, 'rgba(92,84,70,.16)', 0.02); grana(0, 0, w, h, 1800, 0.08);
    curva(yb, 0.26); c.strokeStyle = '#f8f5ee'; c.lineWidth = 0.5; c.stroke(); curva(yb, 0.5); c.strokeStyle = SCURO; c.lineWidth = 0.04; c.stroke(); curva(yb, 0.36); c.strokeStyle = 'rgba(70,62,50,.3)'; c.lineWidth = 0.03; c.stroke(); curva(yb, 0.03); c.strokeStyle = SCURO; c.lineWidth = 0.05; c.stroke();
    if (piccolo) for (let k = 0; k < 9; k++) { const s = w * (k + 0.5) / 9; tondo(s, yb(s) + 0.27, 0.16, 0.2, '#e2dccd', 'rgba(60,52,40,.7)', 0.035); tondo(s - 0.06, yb(s) + 0.33, 0.03, 0.025, 'rgba(60,52,40,.7)'); tondo(s + 0.06, yb(s) + 0.33, 0.03, 0.025, 'rgba(60,52,40,.7)'); tondo(s, yb(s) + 0.19, 0.06, 0.03, 'rgba(60,52,40,.6)'); }
    fascia(1.86, 0.2, w, '#f8f5ee');
    for (const s of [0.45, 2.05, 3.85, 5.55, 7.35, 8.95]) { const y0 = Math.max(2.06, yb(s) + 0.6); pieno(s - 0.25, y0, 0.5, 4.25 - y0, '#f6f3ea'); for (let y = y0; y < 4.2; y += 0.31) linea(s - 0.25, y, s + 0.25, y, SCURO, 0.045); linea(s - 0.25, y0, s - 0.25, 4.25, SCURO, 0.03); linea(s + 0.25, y0, s + 0.25, 4.25, SCURO, 0.03); }
    for (const s of [1.25, 8.15]) { pieno(s - 0.48, 2.75, 0.96, 1.25, '#e9e4d7'); c.strokeStyle = SCURO; c.lineWidth = 0.035; c.strokeRect(s - 0.48, 2.75, 0.96, 1.25); for (const [dx, dy] of [[-0.3, 0.2], [0.3, 0.2], [-0.3, 1.05], [0.3, 1.05]]) tondo(s + dx, 2.75 + dy, 0.045, 0.045, '#cfc8b8', SCURO, 0.02); tondo(s, 2.4, 0.2, 0.26, '#e4decf', SCURO, 0.035); }
    for (const s of [2.95, 6.45]) { pieno(s - 0.72, 2.7, 1.44, 1.42, '#f8f5ee'); c.strokeStyle = SCURO; c.lineWidth = 0.04; c.strokeRect(s - 0.72, 2.7, 1.44, 1.42); pieno(s - 0.55, 2.86, 1.1, 1.1, '#1d2025');
      c.save(); c.beginPath(); c.rect(s - 0.55, 2.86, 1.1, 1.1); c.clip(); for (let k = -8; k < 9; k++) { linea(s - 0.55 + k * 0.2, 2.86, s + 0.55 + k * 0.2, 3.96, '#ebe6da', 0.06); linea(s - 0.55 + k * 0.2, 3.96, s + 0.55 + k * 0.2, 2.86, '#ebe6da', 0.06); } for (let y = 2.86; y < 4; y += 0.275) linea(s - 0.55, y, s + 0.55, y, '#ebe6da', 0.045); c.restore(); c.strokeRect(s - 0.55, 2.86, 1.1, 1.1);
      pieno(s - 0.6, 2.12, 1.2, 0.46, '#e9e4d7'); c.strokeRect(s - 0.6, 2.12, 1.2, 0.46); tondo(s, 2.35, 0.17, 0.17, '#dcd5c5', SCURO, 0.03); }
    tondo(4.7, 3.35, 0.42, 0.62, '#e4decf', SCURO, 0.045); tondo(4.7, 3.35, 0.24, 0.4, '#d3cbb9', 'rgba(60,52,40,.5)'); tondo(4.7, 4.02, 0.2, 0.12, '#e4decf', SCURO, 0.03); tondo(4.7, 2.4, 0.2, 0.26, '#e4decf', SCURO, 0.035);
    fascia(4.25, 0.3, w, '#f8f5ee'); linea(0, 4.4, w, 4.4, 'rgba(70,62,50,.3)', 0.03);
    for (const [x0, x1] of [[1.3, 3.9], [5.5, 8.1]]) { c.beginPath(); c.moveTo(x0, 4.72); c.lineTo(x1, 4.72); c.lineTo(x1, yt(x1) - 0.42); for (let k = 8; k >= 0; k--) { const s = x0 + (x1 - x0) * k / 8; c.lineTo(s, yt(s) - 0.42); } c.closePath(); c.fillStyle = '#e8e3d6'; c.fill(); c.strokeStyle = SCURO; c.lineWidth = 0.035; c.stroke(); }
    pieno(4.22, 4.7, 0.96, 1.02, '#f6f3ea'); c.strokeStyle = SCURO; c.lineWidth = 0.035; c.strokeRect(4.22, 4.7, 0.96, 1.02); figura(4.7, 4.78, 0.8); leone(4.42, 4.76, 0.16); pieno(4.3, 4.56, 0.8, 0.14, '#f8f5ee');
    curva(yt, -0.14); c.strokeStyle = '#f8f5ee'; c.lineWidth = 0.26; c.stroke(); curva(yt, -0.28); c.strokeStyle = SCURO; c.lineWidth = 0.045; c.stroke(); });
  // l'occhio della parete: l'anello di pietra e il quadrilobo traforato
  cella('oculo', 1032, 1288, 256, 256, 1.9, 1.9, () => { tondo(0.95, 0.95, 0.92, 0.92, '#f3eee2', SCURO, 0.035); tondo(0.95, 0.95, 0.8, 0.8, null, 'rgba(70,62,50,.35)', 0.03); tondo(0.95, 0.95, 0.67, 0.67, '#23272d', SCURO, 0.035);
    quadri(0.95, 0.95, 0.62, '#f3eee2', 0.1); tondo(0.95, 0.95, 0.1, 0.1, '#f3eee2'); tondo(0.95, 0.95, 0.67, 0.67, null, '#f3eee2', 0.07); });
  // la fascia a rosette sopra i tondi della loggia
  cella('rosette', 1032, 1552, 256, 48, 2.17, 0.36, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#f3eee3'); linea(0, 0.03, w, 0.03, SCURO, 0.03); linea(0, h - 0.04, w, h - 0.04, SCURO, 0.03); linea(0, h - 0.1, w, h - 0.1, 'rgba(255,255,255,.7)', 0.03);
    for (let k = 0; k < 7; k++) { const x = (k + 0.5) * w / 7; tondo(x, 0.16, 0.085, 0.085, '#e2dbcb', SCURO, 0.022); tondo(x, 0.16, 0.03, 0.03, 'rgba(70,62,50,.6)'); } });
  // il parapetto dei balconi: marmo rosso di Verona traforato ad archetti
  cella('balaustraRosa', 1032, 1608, 256, 120, 2.0, 1.1, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#dcaa98'); grana(0, 0, w, h, 300, 0.12); pieno(-1, 0, w + 2, 0.12, '#f1ebdf'); pieno(-1, h - 0.14, w + 2, 0.2, '#f1ebdf');
    for (let k = 0; k < 6; k++) { const x = (k + 0.5) * w / 6; vano(x, 0.2, 0.2, 0.42, 2, 0.2); c.fillStyle = '#4f3a33'; c.fill(); c.strokeStyle = '#f1ebdf'; c.lineWidth = 0.035; c.stroke(); } linea(0, 0.12, w, 0.12, SCURO, 0.025); linea(0, h - 0.14, w, h - 0.14, SCURO, 0.025); });
  // il traforo dei due finestroni più antichi: tre luci ad arco trilobo e due quadrilobi; il resto è vuoto e lascia vedere il vetro
  cella('trifora', 1296, 1288, 288, 416, 3.3, 4.7, (w, h) => { const P = '#f3eee2';
    c.save(); c.translate(w / 2, 0); c.beginPath(); OGIVA.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.clip(); c.translate(-w / 2, 0); pieno(0, 2.45, w, h, P);
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    for (let k = 0; k < 3; k++) { const x0 = k * 1.1 + 0.09, x1 = (k + 1) * 1.1 - 0.09, xm = (x0 + x1) / 2; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, 2.5); c.quadraticCurveTo(x0 + 0.02, 3.0, xm, 3.3); c.quadraticCurveTo(x1 - 0.02, 3.0, x1, 2.5); c.lineTo(x1, 0); c.closePath(); c.fill(); }
    for (const x of [1.1, 2.2]) for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(x + 0.17 * Math.cos(q * Math.PI / 2), 3.72 + 0.17 * Math.sin(q * Math.PI / 2), 0.15, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    for (const x of [1.1, 2.2]) { pieno(x - 0.08, 0, 0.16, 2.5, P); pieno(x - 0.13, 2.36, 0.26, 0.16, P); linea(x - 0.08, 0, x - 0.08, 2.36, SCURO, 0.02); linea(x + 0.08, 0, x + 0.08, 2.36, SCURO, 0.02); tondo(x, 3.72, 0.4, 0.4, null, SCURO, 0.025); }
    c.restore(); });
  // i graniti delle due colonne della Piazzetta: grigio quello del leone, rosso quello di San Todaro
  for (const [nome, X, base, punti] of [['granitoG', 1592, [168, 167, 162], [[90, 90, 88], [210, 208, 200], [120, 118, 114]]], ['granitoR', 1696, [176, 132, 116], [[120, 78, 66], [214, 178, 160], [96, 80, 76]]]]) cella(nome, X, 1288, 96, 256, 1, 1, () => {
    pieno(-1, -1, 3, 3, `rgb(${base})`); for (let k = 0; k < 7000; k++) { const p = punti[(rnd() * 3) | 0]; c.fillStyle = `rgba(${p},${(0.2 + rnd() * 0.4).toFixed(2)})`; c.fillRect(rnd(), rnd(), 0.008 + rnd() * 0.014, 0.003 + rnd() * 0.005); } });
  // il tondo scolpito sopra la porta dei balconi
  cella('tondo', 1592, 1552, 128, 128, 1.6, 1.6, () => { tondo(0.8, 0.8, 0.78, 0.78, '#f3eee2', SCURO, 0.035); tondo(0.8, 0.8, 0.6, 0.6, '#cfc6b4', SCURO, 0.03); });
  // l'edicola in cima ai balconi: la nicchia col leone alato e il doge inginocchiato
  cella('edicola', 1800, 1288, 240, 288, 2.6, 3.15, (w, h) => { pieno(-1, -1, w + 2, h + 2, '#f1ecdf'); grana(0, 0, w, h, 300, 0.08);
    vano(w / 2, 0.25, 2.0, 1.55, 2, 1.0); c.fillStyle = '#b9b3a4'; c.fill(); c.strokeStyle = SCURO; c.lineWidth = 0.05; c.stroke(); vano(w / 2, 0.25, 2.18, 1.6, 2, 1.08); c.strokeStyle = ORO; c.lineWidth = 0.035; c.stroke();
    pieno(-1, 0, w + 2, 0.22, '#f8f5ec'); linea(0, 0.22, w, 0.22, SCURO, 0.03); pieno(-1, h - 0.2, w + 2, 0.3, '#f8f5ec'); linea(0, h - 0.2, w, h - 0.2, SCURO, 0.03);
    for (const x of [0.12, w - 0.12]) { pieno(x - 0.12, 0.22, 0.24, h - 0.42, '#f8f5ec'); linea(x - 0.12, 0.22, x - 0.12, h - 0.2, SCURO, 0.025); linea(x + 0.12, 0.22, x + 0.12, h - 0.2, SCURO, 0.025); } });
  return [t, celle];
}

// ---------- il Palazzo Ducale ----------
function palazzoDucale() {
  const NW = [97.6, -19], SW = [118.4, 55.5], SE = [189.3, 35.4], A2 = [102.9, -20.5], C1 = [115.3, -22.8], C2 = [128.3, 25.3], C3 = [161.9, 15.6], C4 = [152.2, -20.9], C5 = [148.7, -32.6];
  const P1 = [145.8, -42.9], P2 = [144, -50.2], RR = [169.2, -50.2], E4 = [174.6, -26.9], E3 = [180.4, -3.4], E2 = [185.4, 15.2], E1 = [183.7, 15.7];
  const fS = facciata(SW, SE), fO = facciata(NW, SW), fN = facciata(A2, NW), R = FONDO_PORTICO, rotY45 = new M4().makeRotationY(Math.PI / 4), mezzoGiro = new M4().makeRotationY(Math.PI), giro = Math.atan2(-fS.uz, fS.ux);
  const cono = (r, h, m, col = ISTRIA) => pietra.geo(sfaccetta(new THREE.ConeGeometry(r, h, 4, 1)), m, col, 1);

  // un finestrone ogivale: la cornice di pietra coi due capitelli all'imposta, il vetro, il davanzale; i due più antichi stanno più in basso e hanno il traforo
  const finestrone = (F, s, tipo) => { const y = Y2 + (tipo === 1 ? 1.6 : 2.5);
    ist.cornice.push(F.m(s, y, 0)); forma(vetri, F.m(s, y, 0.06), OGIVA, CEL.finestrone); if (tipo === 1) dipinto(F, s - 1.65, s + 1.65, y, y + 4.7, 0.2, 'trifora');
    scatola(pietra, F, s - 2.12, s + 2.12, y - 0.3, y, 0, 0.42, ISTRIA, 1, 'fsgab'); for (const l of [-1, 1]) scatola(pietra, F, s + l * 1.83 - 0.25, s + l * 1.83 + 0.25, y + 2.38, y + 2.62, 0, 0.42, ISTRIA, 1, 'fsgab'); };
  // l'occhio col quadrilobo, in alto fra un finestrone e l'altro, e le finestrelle quadre verso il rio
  const occhio = (F, s) => dipinto(F, s - 0.95, s + 0.95, Y2 + 8.4, Y2 + 10.3, 0.07, 'oculo');
  const finestrella = (F, s) => { scatola(pietra, F, s - 0.62, s + 0.62, Y2 + 8.75, Y2 + 10.05, 0, 0.1, ISTRIA, 1, 'fsgab'); dipinto(F, s - 0.42, s + 0.42, Y2 + 8.95, Y2 + 9.85, 0.12, 'vetroBuio', vetri); };
  // il balcone al centro della facciata: la soletta sulle mensole col parapetto di marmo rosso, la porta ad arco e il tondo, i quattro
  // pilastrini con le statue e i pinnacoli che passano la merlatura, e in cima l'edicola col rilievo, il frontone e la Giustizia
  const balcone = (F, s) => { const yb = Y2 + 0.45, p = (x0, x1, y0, y1, d0, d1, facce = 'fsgab', col = ISTRIA) => scatola(pietra, F, s + x0, s + x1, y0, y1, d0, d1, col, 1, facce);
    p(-2.75, 2.75, yb - 0.32, yb, 0, 1.3); for (const x of [-2.3, -0.8, 0.8, 2.3]) p(x - 0.17, x + 0.17, yb - 1.0, yb - 0.32, 0, 0.95, 'fgab');
    for (let k = 0; k < 3; k++) dipinto(F, s - 2.7 + k * 1.8, s - 2.7 + (k + 1) * 1.8, yb, yb + 1.1, 1.25, 'balaustraRosa');
    for (const l of [-1, 1]) { const x = s + l * 2.7; dip.quad(F.p(x, yb, 0), F.p(x, yb, 1.25), F.p(x, yb + 1.1, 1.25), F.p(x, yb + 1.1, 0), BIANCO, CEL.balaustraRosa); }
    p(-2.8, 2.8, yb + 1.1, yb + 1.22, 1.12, 1.38);
    muro(pietra, F, s - 2.5, s + 2.5, yb, Y3 - 0.3, 0.1, ISTRIA, 1.3); ist.cornice.push(F.m(s, yb, 0.1, 0.94, 1.04, 1)); forma(vetri, F.m(s, yb, 0.16, 0.94, 1.04, 1), OGIVA, CEL.finestrone);
    dipinto(F, s - 0.8, s + 0.8, yb + 5.55, yb + 7.15, 0.16, 'tondo'); pietra.geo(S.testa({ leggera: true }), F.m(s, yb + 5.85, 0.17, 2, 2, 2), ISTRIA, 1); p(-2.6, 2.6, yb + 7.5, yb + 7.8, 0.1, 0.5);
    for (const l of [-1, 1]) { for (const x of [2.42, 3.34]) { p(l * x - 0.17, l * x + 0.17, yb - 0.3, Y3 + 1.9, 0, 0.5, 'fsab'); cono(0.27, 2.2, F.m(s + l * x, Y3 + 3.0, 0.25).multiply(rotY45)); }
      for (const y of [yb - 0.1, yb + 3.3, yb + 6.7, Y3 - 0.35]) p(l * 2.88 - 0.72, l * 2.88 + 0.72, y, y + 0.22, 0, 0.62);
      for (const y of [yb + 0.12, yb + 3.52]) statua(F.m(s + l * 2.88, y, 0.3, 0.95, 0.95, 0.95), 'L'); }
    p(-1.5, 1.5, Y3 - 0.3, Y3 + 3.2, -0.5, 0.75, 'fdsab'); dipinto(F, s - 1.3, s + 1.3, Y3 + 0.05, Y3 + 3.15, 0.77, 'edicola'); p(-1.05, 1.05, Y3 + 0.2, Y3 + 0.34, 0.75, 1.02);
    pietra.geo(S.leone({ leggera: true }), F.m(s + 0.42, Y3 + 0.34, 0.9, 0.42, 0.42, 0.42).multiply(mezzoGiro), ISTRIA, 1); pietra.geo(S.inGinocchio({ leggera: true, corno: true }), F.m(s - 0.66, Y3 + 0.34, 0.9, 0.68, 0.68, 0.68), ISTRIA, 1); p(-1.75, 1.75, Y3 + 3.2, Y3 + 3.5, -0.6, 0.9);
    pietra.geo(geoTimpano(), F.m(s, Y3 + 3.5, -0.1, 0.8, 0.42, 1), ISTRIA, 1); p(-0.4, 0.4, Y3 + 5.3, Y3 + 5.9, -0.15, 0.6); statua(F.m(s, Y3 + 5.9, 0.22, 1.5, 1.5, 1.5), 'giustizia'); };

  // una facciata gotica intera, fra sa e sb, con nA archi a terra e il doppio nella loggia
  const gotica = (F, sa, sb, nA, o = {}) => {
    const L = sb - sa, camp = L / nA, mz = camp / 2, nL = nA * 2, kp = mz / 2.17;
    // il portico: archi acuti con la ghiera su colonne tozze, senza base
    for (let k = 0; k < nA; k++) ist.arcoP.push(F.m(sa + (k + 0.5) * camp, 4.0, -1.0, camp / 4.3, 1, 1));
    for (let k = o.primaColonna === false ? 1 : 0; k <= nA - (o.ultimaColonna === false ? 1 : 0); k++) { const ang = k === 0 || k === nA, g = ang ? 1.2 : 1; ist.colP.push(F.m(sa + limita(k * camp, 0.62, L - 0.62), Y0, -0.55, g, 1, g)); }
    scatola(pietra, F, sa, sb, 6.72, Y1 + 0.04, -1.15, 0.1, ISTRIA, 1, 'fsg'); scatola(pietra, F, sa - 0.06, sb + 0.06, Y1 - 0.1, Y1 + 0.05, -0.2, 0.2, ISTRIA, 1, 'fsgab');
    // la loggia: le colonnine, gli archi inflessi e i grandi tondi coi quadrilobi, la balaustra, la cornice a rosette
    for (let k = 1; k < nL; k++) { ist.pannello.push(F.m(sa + k * mz, YL, -0.6, kp, 1, 1)); if (o.rosate?.includes(k)) ist.tinte.push(ist.colL.length); ist.colL.push(F.m(sa + k * mz, Y1, -0.35)); }
    pietra.geo(geoPannello(true), F.m(sa, YL, -0.6, kp, 1, 1), ISTRIA, 1); pietra.geo(geoPannello(true), F.m(sb, YL, -0.6, -kp, 1, 1), ISTRIA, 1);
    if (o.primaColonna !== false) ist.colL.push(F.m(sa + 0.4, Y1, -0.38, 1.5, 1, 1.5)); if (o.ultimaColonna !== false) ist.colL.push(F.m(sb - 0.4, Y1, -0.38, 1.5, 1, 1.5));
    for (let k = 0; k < nL; k++) { dipinto(F, sa + k * mz + 0.2, sa + (k + 1) * mz - 0.2, Y1 + 0.04, Y1 + 1.04, -0.35, 'balaustra'); dipinto(F, sa + k * mz, sa + (k + 1) * mz, YL + 2.93, Y2 - 0.02, 0.17, 'rosette'); }
    scatola(pietra, F, sa, sb, YL + 2.9, Y2, -0.66, 0.16, ISTRIA, 1, 'fsg'); scatola(pietra, F, sa - 0.1, sb + 0.1, Y2 - 0.03, Y2 + 0.13, -0.1, 0.32, ISTRIA, 1, 'fsgab'); scatola(pietra, F, sa - 0.05, sb + 0.05, YL + 2.83, YL + 2.94, -0.66, 0.25, ISTRIA, 1, 'fgab');
    // la parete a losanghe, la cornice, la merlatura con le guglie di cotto fra un merlo e l'altro
    const [m0, m1] = o.muro ?? [sa, sb], nM = Math.max(1, Math.round((m1 - m0) / 1.56)), pm = (m1 - m0) / nM;
    rosa.quad(F.p(m0, Y2, 0), F.p(m1, Y2, 0), F.p(m1, Y3 - 0.3, 0), F.p(m0, Y3 - 0.3, 0), BIANCO, [0, 0, (m1 - m0) / LOSANGA_U, (Y3 - 0.3 - Y2) / LOSANGA_V]);
    scatola(pietra, F, m0 - 0.15, m1 + 0.15, Y3 - 0.3, Y3, -0.5, 0.22, ISTRIA, 1, 'fsgab'); scatola(pietra, F, m0 - 0.08, m1 + 0.08, Y3 - 0.44, Y3 - 0.3, -0.1, 0.11, ISTRIA, 1, 'fgab');
    for (let k = 0; k < nM; k++) { ist.merlo.push(F.m(m0 + (k + 0.5) * pm, Y3, -0.27)); if (k) cono(0.085, 1.7, F.m(m0 + k * pm, Y3 + 0.85, -0.16), COTTO); }
    (o.finestre ?? []).forEach(([f, tipo]) => tipo === 2 ? balcone(F, sa + f * L) : finestrone(F, sa + f * L, tipo)); (o.occhi ?? []).forEach(f => occhio(F, sa + f * L)); (o.finestrelle ?? []).forEach(f => finestrella(F, sa + f * L));
    if (o.soloFronte) return;
    // dietro: il soffitto del portico, il pavimento e il soffitto della loggia, i due muri di fondo con le loro porte
    const [r0, r1] = o.fondo ?? [sa, sb];
    pietra.quad(F.p(sa, Y1 - 0.3, -R), F.p(sb, Y1 - 0.3, -R), F.p(sb, Y1 - 0.3, -1.0), F.p(sa, Y1 - 0.3, -1.0), LEGNO, 2);
    // le travi del soffitto del portico, di traverso: si vedono camminandoci sotto
    for (let s = sa + 0.7; s < sb - 0.4; s += 1.2) scatola(pietra, F, s - 0.11, s + 0.11, Y1 - 0.56, Y1 - 0.3, -R, -1.0, TRAVE, 2, 'gab');
    pietra.quad(F.p(sa, Y1, -1.1), F.p(sb, Y1, -1.1), F.p(sb, Y1, -R), F.p(sa, Y1, -R), LASTRE, 1);
    pietra.quad(F.p(sa, YL + 2.86, -R), F.p(sb, YL + 2.86, -R), F.p(sb, YL + 2.86, -0.6), F.p(sa, YL + 2.86, -0.6), LEGNO, 2);
    muro(pietra, F, r0, r1, Y0 - 0.2, Y1 - 0.3, -R, FONDO, 1); muro(pietra, F, r0, r1, Y1, YL + 2.86, -R, FONDO, 1);
    for (let k = 0; k < nA; k++) { const s = sa + (k + 0.5) * camp; if (s < r0 + 1 || s > r1 - 1) continue; if (k % 2) dipinto(F, s - 0.95, s + 0.95, Y0, Y0 + 3.8, -R + 0.05, 'porta'); dipinto(F, s - 0.8, s + 0.8, Y1 + 0.02, Y1 + 3.2, -R + 0.05, 'porta'); if (sorte() < 0.7) dipinto(F, s - 0.56, s + 0.56, Y1 + 0.1, Y1 + 2.3, -R + 0.14, 'vetroLuce', vetri); }
  };
  // a sud, sul Molo: diciassette archi; sette aperture (il balcone è la quarta), le due verso il ponte più basse e col traforo; otto occhi
  gotica(fS, 0, fS.L, 17, { finestre: [[0.103, 0], [0.243, 0], [0.389, 0], [0.504, 2], [0.624, 0], [0.767, 1], [0.919, 1]], occhi: [0.064, 0.196, 0.33, 0.43, 0.566, 0.667, 0.84, 0.946], finestrelle: [0.796, 0.899], fondo: [R, fS.L] });
  // a ovest, sulla Piazzetta: diciotto archi; nella loggia la nona e la decima colonna dalla Basilica sono di marmo rosso
  gotica(fO, 0, fO.L, 18, { finestre: [[0.09, 0], [0.235, 0], [0.38, 0], [0.5, 2], [0.62, 0], [0.765, 0], [0.91, 0]], occhi: [0.162, 0.308, 0.44, 0.56, 0.692, 0.838], fondo: [0, fO.L - R], ultimaColonna: false, rosate: [8, 9] });
  // il risvolto a nord, verso la Porta della Carta: un arco solo
  gotica(fN, 0.51, fN.L, 1, { muro: [0, fN.L], soloFronte: true, primaColonna: false, ultimaColonna: false });
  scatola(pietra, fN, 0, 0.62, 0.8, YL + 2.9, -1.15, -0.1, ISTRIA, 1, 'fdb');
  // la testata del portico e della loggia verso il rio, vista da dentro: un muro liscio davanti al rovescio della facciata dipinta
  { const fT = facciata(E1, SE); muro(pietra, fT, fT.L - R, fT.L - 0.1, 0.8, Y1 - 0.3, 0.12, FONDO, 1); muro(pietra, fT, fT.L - R, fT.L - 0.1, Y1, YL + 2.86, 0.12, FONDO, 1); }
  // agli spigoli: la colonnina tortile lungo la parete, l'edicola in cima, l'arcangelo all'altezza della loggia e, sopra il capitello
  // d'angolo del portico, il gruppo scolpito (Adamo ed Eva, l'ebbrezza di Noè, il giudizio di Salomone)
  const spigolo = ([x, z], n1, n2) => { const l = Math.hypot(n1[0] + n2[0], n1[1] + n2[1]), dx = (n1[0] + n2[0]) / l, dz = (n1[1] + n2[1]) / l, verso = Math.atan2(dx, dz), P = (y, k = 0, ry = giro, sx = 1, sy = sx, sz = sx) => posa(x + dx * k, y, z + dz * k, ry, sx, sy, sz);
    pietra.geo(new THREE.CylinderGeometry(0.2, 0.2, Y3 - Y2, 8, 1, true), P((Y3 + Y2) / 2), ISTRIA, 1); for (const f of [0.03, 0.36, 0.68, 0.97]) pietra.geo(new THREE.CylinderGeometry(0.29, 0.29, 0.26, 8), P(Y2 + (Y3 - Y2) * f), ISTRIA, 1);
    pietra.geo(new THREE.BoxGeometry(1.15, 0.5, 1.15), P(Y3 + 0.25), ISTRIA, 1); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pietra.geo(new THREE.BoxGeometry(0.17, 1.5, 0.17), posa(x + (a * fS.ux + b * fS.nx) * 0.44, Y3 + 1.25, z + (a * fS.uz + b * fS.nz) * 0.44, giro), ISTRIA, 1);
    pietra.geo(new THREE.BoxGeometry(1.2, 0.26, 1.2), P(Y3 + 2.13), ISTRIA, 1); cono(0.8, 2.3, P(Y3 + 3.41, 0, giro + Math.PI / 4)); pietra.geo(new THREE.SphereGeometry(0.15, 6, 4), P(Y3 + 4.65), ISTRIA, 1);
    // l'arcangelo con le ali, all'altezza della loggia
    statua(P(YL - 0.1, 0.42, verso, 1.08), 'angelo');
    // il gruppo sopra il capitello: una figura per faccia e, sullo spigolo, il tronco con la chioma
    for (const [n, m] of [[n1, n2], [n2, n1]]) statua(posa(x + n[0] * 0.27 - m[0] * 0.6, 4.0, z + n[1] * 0.27 - m[1] * 0.6, Math.atan2(n[0], n[1]), 1.02));
    pietra.geo(new THREE.CylinderGeometry(0.11, 0.15, 2.3, 6), P(5.15, 0.3), ISTRIA_OMBRA, 1); /* la chioma: ciocche di foglie schiacciate, a più altezze attorno al tronco */
    for (const [k, y, r, l] of [[0.3, 6.15, 0.3, 0], [0.16, 5.92, 0.24, -0.26], [0.44, 5.9, 0.24, 0.26], [0.3, 5.66, 0.22, 0.3], [0.26, 5.62, 0.22, -0.3], [0.44, 5.38, 0.17, 0], [0.2, 5.3, 0.15, 0.2]]) pietra.geo(new THREE.SphereGeometry(r, 7, 4), posa(x + dx * k - dz * l, y, z + dz * k + dx * l, giro + y, 1, 0.55, 1), ISTRIA, 1); };
  spigolo(SW, [fS.nx, fS.nz], [fO.nx, fO.nz]); spigolo(SE, [fS.nx, fS.nz], [-fO.nx, -fO.nz]); spigolo(NW, [fO.nx, fO.nz], [-fS.nx, -fS.nz]);

  // il corpo alto: i lati sul cortile e sul rio sono campate dipinte, gli altri di mattone
  const ALTO = [NW, A2, C1, C2, C3, C4, C5, P1, P2, RR, E4, E3, E2, E1, SE, SW];
  prisma(pietra, ALTO, 0.8, Y3, MATTONE, 6, (F, i) => {
    if (i === 0 || i >= 14) return true;
    if (i >= 2 && i <= 5) { campate(F, 0, F.L, Y0, Y3, 0, i >= 4 ? 'cortileRin' : 'cortile', 4.3); return true; }
    if (i >= 6 && i <= 8) { muro(pietra, F, 0, F.L, 0.8, Y3, 0, BUGNA, 1); return true; }
    if (i === 12) { muro(pietra, F, 0, F.L, -1.5, Y3, 0, ISTRIA, 1); return true; }
    if (i >= 9) { campate(F, 0, F.L, -1.5, Y3, 0, 'rio', 5); scatola(pietra, F, 0, F.L, Y3 - 0.3, Y3, -0.4, 0.3, ISTRIA, 1, 'fsg'); return true; }
    return false; });
  // sul cortile, la merlatura delle due ali gotiche
  for (const [a, b] of [[C2, C1], [C3, C2]]) { const F = facciata(a, b), n = Math.round(F.L / 1.56); for (let k = 0; k < n; k++) { ist.merlo.push(F.m((k + 0.5) * F.L / n, Y3, -0.27)); if (k) cono(0.085, 1.7, F.m(k * F.L / n, Y3 + 0.85, -0.16), COTTO); } }
  // il coperto di piombo: il piano dietro i merli e i tre tetti a padiglione delle ali
  tetto(piombo, ALTO, Y3 - 0.05, PIOMBO, 2);
  const xz = v => [v.x, v.z], ala = (F, d0, d1, alto, s0 = 0.9, s1 = F.L - 0.9) => padiglione(piombo, [xz(F.p(s0, 0, d0)), xz(F.p(s1, 0, d0)), xz(F.p(s1, 0, d1)), xz(F.p(s0, 0, d1))], Y3 - 0.05, alto, PIOMBO, 2);
  ala(fS, -0.9, -25.4, 3.6); ala(fO, -0.9, -17.0, 3.0); ala(facciata(SE, RR), -0.9, -21.5, 3.4);

  // nel cortile: la Scala dei Giganti, che sale alla loggia dell'ala di levante fra Marte e Nettuno, e le due vere da pozzo di bronzo
  { const fG = facciata(C5, C4), sm = fG.L / 2, lar = 2.6, N = 30, d1 = 13.4, su = new V3(fG.ux, 0, fG.uz);
    for (let k = 0; k < N; k++) scatola(pietra, fG, sm - lar, sm + lar, Y0 + k * 0.2, Y0 + (k + 1) * 0.2, d1 - (k + 1) * 0.4, d1 - k * 0.4, MARMO, 1, 'fs');
    scatola(pietra, fG, sm - lar - 0.4, sm + lar + 0.4, Y0, Y1, 0, 1.4, MARMO, 1, 'fsab');
    for (const lato of [-1, 1]) { const s0 = sm + lato * lar, s1 = sm + lato * (lar + 0.4), v = su.clone().multiplyScalar(lato);
      pietra.quadVerso(fG.p(s1, Y0 - 0.1, d1 + 0.5), fG.p(s1, Y0 - 0.1, 1.4), fG.p(s1, Y1 + 1.0, 1.4), fG.p(s1, Y0 + 1.0, d1 + 0.5), MARMO, 1.6, v); pietra.quadVerso(fG.p(s0, Y0 - 0.1, d1 + 0.5), fG.p(s0, Y0 - 0.1, 1.4), fG.p(s0, Y1 + 1.0, 1.4), fG.p(s0, Y0 + 1.0, d1 + 0.5), MARMO, 1.6, v.clone().negate());
      pietra.quadSu(fG.p(s0, Y0 + 1.0, d1 + 0.5), fG.p(s1, Y0 + 1.0, d1 + 0.5), fG.p(s1, Y1 + 1.0, 1.4), fG.p(s0, Y1 + 1.0, 1.4), ISTRIA, 1); scatola(pietra, fG, Math.min(s0, s1), Math.max(s0, s1), Y0 - 0.1, Y0 + 1.0, d1 + 0.45, d1 + 0.5, MARMO, 1, 'f');
      scatola(pietra, fG, Math.min(s0, s1) - 0.15, Math.max(s0, s1) + 0.15, Y1, Y1 + 1.9, 0.5, 1.4, ISTRIA, 1, 'fdsab'); statua(fG.m((s0 + s1) / 2, Y1 + 1.9, 0.95, 1.6, 1.6, 1.6)); }
    for (const [x, z] of [[130.3, -10.4], [135.1, 6.9]]) { pietra.geo(sfaccetta(new THREE.CylinderGeometry(2.3, 2.3, 0.2, 8)), posa(x, 1.1, z, 0.3), ISTRIA, 1); pietra.geo(sfaccetta(new THREE.CylinderGeometry(1.75, 1.75, 0.2, 8)), posa(x, 1.3, z, 0.3), ISTRIA_OMBRA, 1);
      ferro.geo(sfaccetta(tornito([[0.82, 0], [0.9, 0.14], [0.76, 0.3], [0.9, 0.78], [1.02, 1.02], [0.96, 1.12], [0.72, 1.12], [0.7, 0.3]], 8)), posa(x, 1.4, z, 0.3), BRONZO, 1); } }

  // a nord: l'androne della Porta della Carta fino all'Arco Foscari, più basso
  const BANDA = [A2, [100.9, -27.8], [131.4, -36.3], [131.4, -35.5], [133, -29.9], [135, -27.2], [127.3, -25], [127, -26], C1];
  prisma(pietra, BANDA, 0.8, 15, ISTRIA, 1, (F, i) => i === 0 || i === 8, 0.12); tetto(piombo, BANDA, 15, PIOMBO, 2);
  const fC = facciata([100.9, -27.8], A2), mC = fC.L / 2;
  // sopra la Porta la parete a conci bianchi e rosa con la sua merlatura; davanti il frontespizio dipinto, coi pilastri, le statue nelle nicchie, i pinnacoli, la Giustizia in cima
  scatola(pietra, fC, 0, fC.L, 0.8, 18.2, -1.2, -0.06, ISTRIA, 1, 'sab'); rosa.quad(fC.p(0, 12, -0.06), fC.p(fC.L, 12, -0.06), fC.p(fC.L, 18.2, -0.06), fC.p(0, 18.2, -0.06), BIANCO, [0, 0, fC.L / LOSANGA_U, 6.2 / LOSANGA_V]);
  scatola(pietra, fC, -0.1, fC.L + 0.1, 18.2, 18.45, -1.2, 0.1, ISTRIA, 1, 'fsgab'); for (let k = 0; k < 5; k++) { ist.merlo.push(fC.m((k + 0.5) * fC.L / 5, 18.45, -0.3)); if (k) cono(0.085, 1.7, fC.m(k * fC.L / 5, 19.3, -0.2), COTTO); }
  // La Porta della Carta in rilievo. La pittura resta sul fondo, tagliata in pezzi: il vano della porta rientra di mezzo metro coi suoi
  // battenti, stipiti e cornici sporgono con la loro pittura sul davanti, il doge in ginocchio davanti al leone è scolpito sopra
  // l'architrave, il frontone a fiamma con le foglie e il tondo col busto di San Marco sono di pietra vera
  { const L = fC.L, pezzo = (s0, s1, y0, y1, d) => muro(dip, fC, s0, s1, Y0 + y0, Y0 + y1, d, BIANCO, ritaglio('portaCarta', s0 / L, y0 / 15, s1 / L, y1 / 15));
    const aggetto = (s0, s1, y0, y1, d) => { scatola(pietra, fC, s0, s1, Y0 + y0, Y0 + y1, 0, d, ISTRIA, 1, 'sgab'); pezzo(s0, s1, y0, y1, d); };
    pezzo(0, mC - 1.25, 0, 15, 0); pezzo(mC + 1.25, L, 0, 15, 0); pezzo(mC - 1.25, mC + 1.25, 4.35, 15, 0); pezzo(mC - 1.25, mC + 1.25, 0, 4.35, -0.5);
    pietra.quad(fC.p(mC - 1.25, Y0, -0.5), fC.p(mC - 1.25, Y0, 0), fC.p(mC - 1.25, Y0 + 4.35, 0), fC.p(mC - 1.25, Y0 + 4.35, -0.5), ISTRIA_OMBRA, 1); pietra.quad(fC.p(mC + 1.25, Y0, 0), fC.p(mC + 1.25, Y0, -0.5), fC.p(mC + 1.25, Y0 + 4.35, -0.5), fC.p(mC + 1.25, Y0 + 4.35, 0), ISTRIA_OMBRA, 1);
    pietra.quad(fC.p(mC - 1.25, Y0 + 4.35, 0), fC.p(mC + 1.25, Y0 + 4.35, 0), fC.p(mC + 1.25, Y0 + 4.35, -0.5), fC.p(mC - 1.25, Y0 + 4.35, -0.5), ISTRIA_OMBRA, 1);
    /* gli stipiti a due risalti, l'architrave, la cornice sopra il rilievo, il parapetto del finestrone, le cornici in cima ai pilastri */
    for (const l of [-1, 1]) { aggetto(mC + l * 1.5 - 0.1, mC + l * 1.5 + 0.1, 0, 4.7, 0.14); aggetto(mC + l * 1.87 - 0.13, mC + l * 1.87 + 0.13, 0, 4.85, 0.26); }
    aggetto(mC - 2.0, mC + 2.0, 4.85, 5.21, 0.42); aggetto(mC - 2.0, mC + 2.0, 7.35, 7.63, 0.34); aggetto(mC - 1.48, mC + 1.48, 7.65, 8.5, 0.2);
    /* il doge Foscari in ginocchio davanti al leone di San Marco */
    pietra.geo(S.leone(), fC.m(mC + 0.74, Y0 + 5.21, 0.17, 0.7, 0.7, 0.7).multiply(mezzoGiro), ISTRIA, 1); pietra.geo(S.inGinocchio({ corno: true }), fC.m(mC - 1.2, Y0 + 5.21, 0.2, 1.02, 1.02, 1.02), ISTRIA, 1);
    /* il frontone a fiamma, estruso dal suo profilo, con le foglie rampanti lungo l'orlo */
    const bez = (a, c, b, n = 5 * FINE) => { const o = []; for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } return o; };
    const fiamma = [[-2.5, 10.6], ...bez([-2.5, 10.6], [-1.6, 12.4], [-0.5, 13.6]), ...bez([-0.5, 13.6], [-0.1, 14.2], [0, 15]), ...bez([0, 15], [0.1, 14.2], [0.5, 13.6]), ...bez([0.5, 13.6], [1.6, 12.4], [2.5, 10.6]), [1.75, 10.6], ...bez([1.75, 10.6], [1.2, 12.1], [0, 12.75]), ...bez([0, 12.75], [-1.2, 12.1], [-1.75, 10.6])];
    pietra.geo(estruso(fiamma, 0.3), fC.m(mC, Y0, 0.01), ISTRIA, 1);
    for (let q = 0; q < 7; q++) for (const l of [-1, 1]) { const f = (q + 0.3) / 7, x = l * (2.52 - 2.2 * f * (0.55 + 0.45 * f)), y = 10.75 + 3.2 * f; pietra.geo(S.fondi([S.uovo(0.2, 0.15, 0.13, l * 0.12, 0.08, 0, null, 6, 4), S.uovo(0.1, 0.13, 0.1, l * 0.24, 0.2, 0, null, 5, 3)]), fC.m(mC + x, Y0 + y, 0.16), ISTRIA, 1); }
    /* il tondo: l'anello in rilievo e il busto di San Marco */
    { const anello = tornito([[0.7, 0], [0.66, 0.1], [0.54, 0.1], [0.5, 0]], 12 * FINE); anello.rotateX(Math.PI / 2); pietra.geo(anello, fC.m(mC, Y0 + 13.0, 0.3), ISTRIA, 1); pietra.geo(S.testa(), fC.m(mC, Y0 + 12.55, 0.3, 1.75, 1.75, 1.75), ISTRIA, 1); } }
  for (const s of [0.6, fC.L - 0.6]) { scatola(pietra, fC, s - 0.6, s + 0.6, 0.8, 14.6, -0.7, 0.3, ISTRIA, 1, 'sab'); dip.quad(fC.p(s - 0.6, Y0, 0.31), fC.p(s + 0.6, Y0, 0.31), fC.p(s + 0.6, 14.6, 0.31), fC.p(s - 0.6, 14.6, 0.31), BIANCO, ritaglio('portaCarta', (s - 0.6) / fC.L, 0, (s + 0.6) / fC.L, 13.6 / 15));
    /* in cima al pilastro la cornice e la guglia a otto facce, coi quattro pinnacoli agli angoli e il pomo */
    scatola(pietra, fC, s - 0.7, s + 0.7, 13.3, 13.6, -0.7, 0.42, ISTRIA, 1, 'fsgab'); scatola(pietra, fC, s - 0.66, s + 0.66, 14.6, 14.85, -0.76, 0.36, ISTRIA, 1, 'fsgab');
    pietra.geo(sfaccetta(new THREE.ConeGeometry(0.5, 3.0, 8, 1)), fC.m(s, 16.35, -0.2), ISTRIA, 1); pietra.geo(new THREE.SphereGeometry(0.13, 8, 5), fC.m(s, 17.92, -0.2), ISTRIA, 1);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cono(0.13, 1.1, fC.m(s + a * 0.5, 15.4, -0.2 + b * 0.5).multiply(rotY45));
    /* le due nicchie: la mensola sotto la statua e il baldacchino a cuspide sopra */
    for (const y of [3.3, 8.0]) { scatola(pietra, fC, s - 0.46, s + 0.46, y - 0.22, y + 0.08, 0.3, 0.66, ISTRIA, 1, 'fsgab'); scatola(pietra, fC, s - 0.52, s + 0.52, y + 2.62, y + 2.8, 0.3, 0.6, ISTRIA, 1, 'fsgab'); cono(0.5, 1.35, fC.m(s, y + 3.47, 0.34).multiply(rotY45)); pietra.geo(new THREE.SphereGeometry(0.09, 6, 4), fC.m(s, y + 4.2, 0.34), ISTRIA, 1); }
    for (const y of [3.38, 8.08]) statua(fC.m(s, y, 0.44, 0.92, 0.92, 0.92)); }
  statua(fC.m(mC, 16.25, 0.1, 1.15, 1.15, 1.15), 'giustizia'); scatola(pietra, fC, mC - 0.42, mC + 0.42, 15.85, 16.25, -0.3, 0.4, ISTRIA, 1, 'fsab');
  // il muro fra i due cortili, basso
  const MURETTO = [[146.2, -31.9], [145.6, -34.3], [136.6, -31.8], [135.4, -36], [144.4, -38.6], [143.4, -42.2], P1, C5];
  prisma(pietra, MURETTO, 0.8, 9, ISTRIA, 1, (F, i) => i === 6 || i === 7); tetto(pietra, MURETTO, 9, ISTRIA_OMBRA, 1);
  // l'ala lungo il rio fino al Ponte della Canonica e le fabbriche dietro l'abside della Basilica: un poco più basse e più semplici
  const NORD = [P2, [142.3, -56.3], [139.9, -65.1], [154.6, -69.2], [152.2, -77.5], [150.6, -77], [148.1, -85.9], [144.8, -84.8], [142.3, -93.1], [155.2, -97.2], [153.7, -102.8], [156.7, -103], [158.1, -98.1], [162.1, -80.8], [166, -63.9], RR];
  prisma(pietra, NORD, 0.8, 21, ISTRIA, 1, (F, i) => { if (i === 15) return true; if (i >= 11) { campate(F, 0, F.L, -1.5, 21, 0, 'rio', 5, 22.5 / 25); scatola(pietra, F, 0, F.L, 20.7, 21, -0.4, 0.3, ISTRIA, 1, 'fsg'); return true; } return false; }, 0.12);
  tetto(piombo, NORD, 21, PIOMBO, 2);
}

// ---------- la Libreria Marciana e la Zecca ----------
function libreria() {
  const NE = [53.9, 8.4], SEL = [84.4, 86.7], NO = [41.7, 12.9], SOZ = [46.7, 101.8], ZO = [30.3, 51.6], ZN = [53.4, 42.4], ZW = [44.4, 97.3];
  const fE = facciata(SEL, NE), fN = facciata(NE, NO), fS = facciata(SOZ, SEL), sL = fS.L - 13.0, Q = [fS.p(sL, 0).x, fS.p(sL, 0).z];
  // i due ordini di arcate: dorico a terra, ionico sopra; il fregio, la balaustra con le statue e, agli spigoli, gli obelischi
  const ordini = (F, sa, sb, n, o = {}) => {
    const camp = (sb - sa) / n, eA = o.sporgeA ?? 0.5, eB = o.sporgeB ?? 0.5;
    for (let k = 0; k < n; k++) { const s = sa + (k + 0.5) * camp, kx = camp / 4;
      ist.arcoT.push(F.m(s, 1.0, -1.2, kx, 1, 1), F.m(s, 7.5, -1.2, kx, 1, 1));
      dipinto(F, s - 1.3 * kx, s + 1.3 * kx, 7.5, 12.1, -1.12, 'arcoLibreria'); dipinto(F, s - 0.52, s + 0.52, 8.45, 10.6, -1.06, sorte() < 0.6 ? 'vetroLuce' : 'vetroBuio', vetri);
      dipinto(F, s - camp / 2, s + camp / 2, 6.42, 7.02, 0, 'fregioDorico'); dipinto(F, s - camp / 2, s + camp / 2, 12.9, 14.3, 0, 'fregioLibreria');
      dipinto(F, s - camp / 2 + 0.36, s + camp / 2 - 0.36, 14.9, 15.95, 0.3, 'balaustra');
      scatola(pietra, F, s - 0.2, s + 0.2, 5.5, 6.05, -0.3, -0.12, ISTRIA, 1, 'fab'); scatola(pietra, F, s - 0.2, s + 0.2, 12.0, 12.55, -0.3, -0.12, ISTRIA, 1, 'fab'); }
    for (let k = 0; k <= n; k++) { const s = sa + limita(k * camp, 0.36, sb - sa - 0.36), spigolo = k === 0 || k === n;
      ist.mezza.push(F.m(s, 1.0, -0.3), F.m(s, 8.4, -0.3, 0.88, 0.82, 0.88)); scatola(pietra, F, s - 0.42, s + 0.42, 7.5, 8.4, -0.35, 0.04, ISTRIA, 1, 'fsab');
      scatola(pietra, F, s - 0.5, s + 0.5, 12.2, 12.42, -0.3, 0.13, ISTRIA, 1, 'fsgab');
      if ((k === 0 && o.saltaA) || (k === n && o.saltaB)) continue;
      scatola(pietra, F, s - 0.36, s + 0.36, 14.9, 16.0, -0.3, 0.42, ISTRIA, 1, 'fdsab');
      if (spigolo) pietra.geo(sfaccetta(new THREE.ConeGeometry(0.36, 2.7, 4, 1)), F.m(s, 17.35, 0.06).multiply(new M4().makeRotationY(Math.PI / 4)), ISTRIA, 1); else statua(F.m(s, 16.0, 0.06, 1.12, 1.12, 1.12), 'L'); }
    scatola(pietra, F, sa, sb, 6.0, 7.05, -1.2, -0.03, ISTRIA, 1, 'fg'); scatola(pietra, F, sa - eA / 2, sb + eB / 2, 7.05, 7.22, -1.2, 0.25, ISTRIA, 1, 'fsgab'); scatola(pietra, F, sa - eA, sb + eB, 7.22, 7.5, -1.2, 0.5, ISTRIA, 1, 'fsgab');
    scatola(pietra, F, sa, sb, 12.5, 14.3, -1.2, -0.03, ISTRIA, 1, 'fg'); scatola(pietra, F, sa - eA / 2, sb + eB / 2, 14.3, 14.52, -1.2, 0.3, ISTRIA, 1, 'fsgab'); scatola(pietra, F, sa - eA * 1.3, sb + eB * 1.3, 14.52, 14.9, -1.2, 0.65, ISTRIA, 1, 'fsgab');
  };
  ordini(fE, 0, fE.L, 21); ordini(fN, 0, fN.L, 3, { saltaA: true, sporgeB: 0 }); ordini(fS, sL, fS.L, 3, { saltaB: true, sporgeA: 0 });
  // dietro le arcate: il fondo del portico con le botteghe, il suo soffitto, le due testate chiuse
  muro(pietra, fE, 0, fE.L, 0.8, 6.0, -5.0, FONDO, 1); pietra.quad(fE.p(0, 6.0, -5), fE.p(fE.L, 6.0, -5), fE.p(fE.L, 6.0, -1.2), fE.p(0, 6.0, -1.2), ISTRIA_OMBRA, 1);
  for (let k = 0; k < 21; k++) dipinto(fE, (k + 0.5) * fE.L / 21 - 0.95, (k + 0.5) * fE.L / 21 + 0.95, 1.0, 4.8, -4.95, 'porta');
  muro(pietra, fN, 5.0, fN.L, 0.8, 6.0, -1.25, FONDO, 1); muro(pietra, fS, sL, fS.L - 5.0, 0.8, 6.0, -1.25, FONDO, 1);
  for (const s of [fN.L / 2, fN.L * 5 / 6]) dipinto(fN, s - 0.95, s + 0.95, 1.0, 4.8, -1.2, 'porta'); for (const s of [sL + 13 / 6, sL + 6.5]) dipinto(fS, s - 0.95, s + 0.95, 1.0, 4.8, -1.2, 'porta');
  const fDietro = facciata(NO, ZN); muro(pietra, fDietro, 0, fDietro.L, 0.8, 14.9, -0.12, ISTRIA, 1);
  // il tetto di piombo dietro la balaustra
  const STRISCIA = [NO, NE, SEL, Q]; tetto(piombo, STRISCIA, 14.9, PIOMBO, 2);
  padiglione(piombo, [[fE.p(1.6, 0, -1.6).x, fE.p(1.6, 0, -1.6).z], [fE.p(fE.L - 1.6, 0, -1.6).x, fE.p(fE.L - 1.6, 0, -1.6).z], [fE.p(fE.L - 1.6, 0, -11.4).x, fE.p(fE.L - 1.6, 0, -11.4).z], [fE.p(1.6, 0, -11.4).x, fE.p(1.6, 0, -11.4).z]], 14.9, 2.0, PIOMBO, 2);

  // la Zecca: sul Molo e lungo il rio le campate di bugnato dipinte; la cornice in cima, il tetto di piombo
  campate(fS, 0, sL, Y0, 15, 0, 'zecca', 3.07); scatola(pietra, fS, 0, sL, 14.55, 15, -0.5, 0.42, BUGNA, 1, 'fsga');
  for (let k = 0; k < 9; k++) for (const y of [7.4, 11.9]) dipinto(fS, (k + 0.5) * sL / 9 - 0.5, (k + 0.5) * sL / 9 + 0.5, y, y + 1.6, 0.05, sorte() < 0.45 ? 'vetroLuce' : 'vetroBuio', vetri);
  const fR = facciata(ZO, ZW); campate(fR, 0, fR.L, Y0, 15, 0, 'zecca', 3.2); muro(pietra, fR, 0, fR.L, -1.5, Y0, 0, BAGNATO, 1); scatola(pietra, fR, 0, fR.L, 14.55, 15, -0.5, 0.42, BUGNA, 1, 'fsg');
  const fZn = facciata(ZN, ZO); muro(pietra, fZn, 0, fZn.L, 0.8, 15, -0.12, BUGNA, 1);
  tetto(piombo, [ZO, ZN, Q, SOZ, ZW], 15, PIOMBO, 2); const fCoda = facciata(ZW, SOZ); muro(pietra, fCoda, 0, fCoda.L, 6.3, 15, 0, BUGNA, 1); padiglione(piombo, [[33.2, 54.2], [45.2, 95.6], [66.0, 87.6], [52.4, 46.6]], 15, 2.6, PIOMBO, 2);
  const CODA = [SOZ, [47.5, 104.2], [38.2, 107.7], [35.4, 100.5], ZW];
  // Sotto la coda passa il Rio dei Giardinetti: un arco da parte a parte, largo quanto il rio e col fianco a filo del muro della Zecca.
  // RA è il punto in cui l'asse del rio entra da nord, RU il suo verso (a sud), RN la sua destra (a est): gli stessi dei dati, che lì
  // lasciano passare le barche (il volto di `prepara.mjs`, «i rii coperti»). Chi sposta la coda sposti anche questi.
  const RA = [41.66, 98.27], RU = [0.2864, 0.9581], RN = [0.9581, -0.2864], RW = 2.9, YI = 2.3, YC = 3.8, NA = 10;
  const sulLato = (o, a, b) => { const px = RA[0] + RN[0] * o, pz = RA[1] + RN[1] * o, dx = b[0] - a[0], dz = b[1] - a[1], k = ((a[0] - px) * dz - (a[1] - pz) * dx) / (RU[0] * dz - RU[1] * dx); return [px + RU[0] * k, pz + RU[1] * k]; };
  const arcoRio = o => YI + (YC - YI) * Math.sqrt(Math.max(0, 1 - (o / RW) ** 2)), P3 = (p, y) => new V3(p[0], y, p[1]);
  const vesteCoda = (F, s0, s1) => { if (s1 - s0 < 0.05) return; if (s1 - s0 < 1.6) { muro(pietra, F, s0, s1, -1.5, 6.36, 0, BUGNA, 1); return; } campate(F, s0, s1, Y0, 6.36, 0, 'zecca', 3.2, 5.36 / 14); muro(pietra, F, s0, s1, -1.5, Y0, 0, BAGNATO, 1); };
  CODA.forEach((a, i) => { if (i === 4) return; const b = CODA[(i + 1) % CODA.length], F = facciata(b, a), sDi = p => (p[0] - b[0]) * F.ux + (p[1] - b[1]) * F.uz;
    scatola(pietra, F, 0, F.L, 6.0, 6.4, -0.4, 0.3, BUGNA, 1, 'fsg');
    if (i !== 1 && i !== 3) { vesteCoda(F, 0, F.L); return; } /* i due lati che il rio attraversa: le campate ai fianchi, in mezzo l'arco con la sua ghiera */
    const sE = sDi(sulLato(RW, a, b)), sW = sDi(sulLato(-RW, a, b)), sa = Math.max(0, Math.min(sE, sW)), sb = Math.min(F.L, Math.max(sE, sW)), oDi = s => (sE > sW ? 1 : -1) * ((s - sa) / (sb - sa) * 2 - 1) * RW;
    vesteCoda(F, 0, sa); vesteCoda(F, sb, F.L);
    for (let k = 0; k < NA; k++) { const s0 = sa + (sb - sa) * k / NA, s1 = sa + (sb - sa) * (k + 1) / NA, y0 = arcoRio(oDi(s0)), y1 = arcoRio(oDi(s1));
      pietra.quad(F.p(s0, y0, 0.06), F.p(s1, y1, 0.06), F.p(s1, y1 + 0.42, 0.06), F.p(s0, y0 + 0.42, 0.06), ISTRIA, 1);
      pietra.quad(F.p(s0, y0 + 0.42, 0), F.p(s1, y1 + 0.42, 0), F.p(s1, 6.36, 0), F.p(s0, 6.36, 0), BUGNA, 1); } });
  { const N = [CODA[3], CODA[4]], S = [CODA[1], CODA[2]]; /* la volta e i due fianchi bagnati */
    for (let k = 0; k < NA; k++) { const o0 = -RW + 2 * RW * k / NA, o1 = -RW + 2 * RW * (k + 1) / NA;
      pietra.quadVerso(P3(sulLato(o0, ...N), arcoRio(o0)), P3(sulLato(o1, ...N), arcoRio(o1)), P3(sulLato(o1, ...S), arcoRio(o1)), P3(sulLato(o0, ...S), arcoRio(o0)), ISTRIA_OMBRA, 1, GIU); }
    for (const lato of [-1, 1]) { const n = sulLato(lato * RW, ...N), m = sulLato(lato * RW, ...S), verso = new V3(-lato * RN[0], 0, -lato * RN[1]);
      pietra.quadVerso(P3(n, -1.5), P3(m, -1.5), P3(m, Y0), P3(n, Y0), BAGNATO, 1, verso); pietra.quadVerso(P3(n, Y0), P3(m, Y0), P3(m, YI), P3(n, YI), BUGNA, 1, verso); } }
  tetto(pietra, CODA, 6.4, COPPO, 3); padiglione(pietra, [[47.1, 103.7], [38.5, 107.0], [36.1, 100.9], [44.3, 98.0]], 6.4, 1.5, COPPO, 3);
}

// ---------- le Prigioni Nuove ----------
function prigioni() {
  const PR = [[203.7, -28.1], [208.9, -2.9], [214.7, -4.1], [212.2, -18.6], [228.2, -20.5], [231, 9.9], [232.4, 19.9], [233.3, 25], [201.1, 32.1], [196.8, 16.7], [189.5, -5.8], [188.5, -9.8], [184.6, -23.3]];
  const CORTE = [[206.6, 14.2], [220.4, 11.3], [217.2, -2.2], [203.3, 0.5]], YT = 12.4, fP = facciata(PR[8], PR[7]), camp = fP.L / 7;
  prisma(pietra, PR, 0.8, YT, BUGNA, 1, (F, i) => { if (i === 7) return true; if (i >= 8 && i <= 11) { campate(F, 0, F.L, Y0, YT, 0, 'prigioniLato', 4.6); muro(pietra, F, 0, F.L, -1.5, Y0, 0, BAGNATO, 1); scatola(pietra, F, 0, F.L, YT - 0.1, YT + 0.25, -0.4, 0.3, ISTRIA, 1, 'fsg'); return true; } return false; });
  prisma(pietra, CORTE, 0.8, YT, BUGNA, 1, null, 0, true); tetto(piombo, PR, YT, PIOMBO, 2, [CORTE]);
  for (const q of [[PR[8], PR[7], PR[5], PR[9]], [PR[9], PR[12], PR[0], CORTE[0]], [PR[5], PR[4], PR[3], CORTE[1]]]) { const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cz = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4; padiglione(piombo, q.map(p => [cx + (p[0] - cx) * 0.95, cz + (p[1] - cz) * 0.95]), YT, 2.3, PIOMBO, 2); }
  // sulla riva: il portico bugnato di sette archi, le finestre col timpano fra le semicolonne, la trabeazione
  for (let k = 0; k < 7; k++) { const s = (k + 0.5) * camp; ist.arcoT.push(fP.m(s, 1.0, -1.1, camp / 4, 1.04, 1)); dipinto(fP, s - 1.25, s + 1.25, 6.85, 11.05, -0.14, 'prigioniFinestra'); if (k % 2) dipinto(fP, s - 0.95, s + 0.95, 1.0, 4.6, -4.45, 'porta'); }
  for (let k = 0; k <= 7; k++) ist.mezza.push(fP.m(limita(k * camp, 0.34, fP.L - 0.34), 6.5, -0.2, 0.95, 0.9, 0.95));
  muro(pietra, fP, -0.24, fP.L + 0.18, 0.8, 6.2, -4.5, FONDO, 1); pietra.quad(fP.p(-0.24, 6.2, -4.5), fP.p(fP.L + 0.18, 6.2, -4.5), fP.p(fP.L + 0.04, 6.2, -1.1), fP.p(-0.06, 6.2, -1.1), ISTRIA_OMBRA, 1);
  // le due testate del portico viste da dentro: verso il rio e verso levante
  { const fTo = facciata(PR[8], PR[9]), fTe = facciata(PR[6], PR[7]); muro(pietra, fTo, 0.15, 4.56, 0.8, 6.2, 0.1, FONDO, 1); muro(pietra, fTe, fTe.L - 4.56, fTe.L - 0.15, 0.8, 6.2, 0.1, FONDO, 1); }
  muro(pietra, fP, 0, fP.L, 6.2, 12.0, -0.2, BUGNA, 1); scatola(pietra, fP, -0.1, fP.L + 0.1, 6.1, 6.5, -1.1, 0.12, ISTRIA, 1, 'fsgab');
  scatola(pietra, fP, 0, fP.L, 11.0, 12.0, -0.6, 0, ISTRIA, 1, 'fg'); scatola(pietra, fP, -0.4, fP.L + 0.4, 12.0, YT + 0.25, -0.6, 0.5, ISTRIA, 1, 'fsgab');
}

// ---------- il Ponte dei Sospiri ----------
function ponteSospiri() {
  const A = [179.85, -5.42], B = [188.95, -7.78], LG = 1.7, N = 16, q = CEL.sospiri;
  for (const F of [facciata(A, B), facciata(B, A)]) { const L = F.L, yb = s => 5.0 + 1.35 * Math.sin(Math.PI * limita(s / L, 0, 1)) ** 0.7, yt = s => 9.9 + 1.1 * (1 - (2 * s / L - 1) ** 2);
    const uv = (s, y) => [q[0] + s / L * (q[2] - q[0]), q[1] + (y - 5) / 6 * (q[3] - q[1])];
    for (let k = 0; k < N; k++) { const s0 = k * L / N, s1 = (k + 1) * L / N, cima0 = yt(s0), cima1 = yt(s1), piede0 = yb(s0), piede1 = yb(s1), n0 = dip.q, Nn = new V3(F.nx, 0, F.nz);
      // la faccia dipinta, che segue l'arco di sotto e il frontone curvo di sopra
      for (const [s, y] of [[s0, piede0], [s1, piede1], [s1, cima1], [s0, cima0]]) dip.vert(F.p(s, y, LG), Nn, BIANCO, ...uv(s, y)); dip.i.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
      // mezza copertura, la sua gronda e mezzo sotto dell'arco
      pietra.quad(F.p(s0, cima0 + 0.14, LG + 0.24), F.p(s1, cima1 + 0.14, LG + 0.24), F.p(s1, cima1 + 0.14, 0), F.p(s0, cima0 + 0.14, 0), ISTRIA_OMBRA, 1);
      pietra.quad(F.p(s0, cima0 - 0.1, LG + 0.24), F.p(s1, cima1 - 0.1, LG + 0.24), F.p(s1, cima1 + 0.14, LG + 0.24), F.p(s0, cima0 + 0.14, LG + 0.24), ISTRIA, 1);
      pietra.quad(F.p(s0, cima0 - 0.1, LG), F.p(s1, cima1 - 0.1, LG), F.p(s1, cima1 - 0.1, LG + 0.24), F.p(s0, cima0 - 0.1, LG + 0.24), ISTRIA_OMBRA, 1);
      pietra.quad(F.p(s0, piede0, 0), F.p(s1, piede1, 0), F.p(s1, piede1, LG), F.p(s0, piede0, LG), ISTRIA_OMBRA, 1); }
    // in rilievo, con la stessa pittura sul davanti: le sei lesene a fasce, le cornici delle due finestre, la trabeazione, il blocco scolpito al centro
    const rilievo = (s0, s1, y0, y1, d) => { scatola(pietra, F, s0, s1, y0, y1, LG, LG + d, ISTRIA, 1, 'sgab'); const a = uv(s0, y0), b = uv(s1, y1); dip.quad(F.p(s0, y0, LG + d), F.p(s1, y0, LG + d), F.p(s1, y1, LG + d), F.p(s0, y1, LG + d), BIANCO, [a[0], a[1], b[0], b[1]]); };
    for (const s of [0.45, 2.05, 3.85, 5.55, 7.35, 8.95]) rilievo(s - 0.25, s + 0.25, Math.max(7.06, yb(s) + 0.6), 9.25, 0.1);
    for (const s of [2.95, 6.45]) rilievo(s - 0.72, s + 0.72, 7.7, 9.12, 0.06);
    rilievo(0, L, 9.25, 9.55, 0.18); rilievo(4.22, 5.18, 9.7, 10.72, 0.14);
    /* le nove teste scolpite sull'arco */
    if (!piccolo) for (let k = 0; k < 9; k++) { const s = L * (k + 0.5) / 9; pietra.geo(S.testa({ leggera: true, barba: k % 2 === 0 }), F.m(s, yb(s) + 0.06, LG, 0.8, 0.8, 0.8), ISTRIA, 1); }
    // sul coronamento i tre piedistalli con la pigna
    for (const s of [1.2, L / 2, L - 1.2]) { pietra.geo(new THREE.BoxGeometry(0.36, 0.42, 0.36), F.m(s, yt(s) + 0.3, LG - 0.1), ISTRIA, 1); pietra.geo(new THREE.SphereGeometry(0.15, 6, 4), F.m(s, yt(s) + 0.66, LG - 0.1, 1, 1.3, 1), ISTRIA, 1); } }
}

// ---------- il Ponte della Paglia ----------
// Segue il profilo generico dei ponti (la gobba a coseno col colmo sopra il mezzo dell'acqua), a gradini bassi; sotto l'arco il vano resta libero.
function pontePaglia() {
  const A = [211.2, 33.9], B = [178.2, 43.2], H = 3.9, a0 = 0.268, a1 = 0.652, SAG = [[179.3, 47.2], [178.5, 43.4], [177.6, 40.7], [188.8, 37.1], [201.4, 33.1], [210.3, 30.7], [212.1, 37.5], [203.4, 40.3]];
  const dx = B[0] - A[0], dz = B[1] - A[1], luce = Math.hypot(dx, dz), ux = dx / luce, uz = dz / luce, nx = -uz, nz = ux, tc = limita((a0 + a1) / 2, 0.2, 0.8);
  const quota = t => { t = limita(t, 0, 1); const u = t < tc ? 0.5 * t / tc : 0.5 + 0.5 * (t - tc) / (1 - tc); return 1 + H * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)); };
  const sotto = t => { if (t <= a0 || t >= a1) return -1.5; const s = 2 * (t - a0) / (a1 - a0) - 1; return Math.max(-0.4, Math.min((1 + H - 0.45) * Math.sqrt(Math.max(0, 1 - s * s)), quota(t) - 0.4)); };
  // dove la sagoma vera taglia la sezione a t: [bordo verso il bacino, bordo verso il rio]
  const largo = t => { const px = A[0] + dx * t, pz = A[1] + dz * t; let lo = 1e9, hi = -1e9;
    for (let i = 0; i < SAG.length; i++) { const p = SAG[i], q = SAG[(i + 1) % SAG.length], sp = (p[0] - px) * ux + (p[1] - pz) * uz, sq = (q[0] - px) * ux + (q[1] - pz) * uz; if ((sp > 0) === (sq > 0)) continue;
      const f = sp / (sp - sq), d = (p[0] + (q[0] - p[0]) * f - px) * nx + (p[1] + (q[1] - p[1]) * f - pz) * nz; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return [lo, hi]; };
  const P = (t, y, d) => new V3(A[0] + dx * t + nx * d, y, A[1] + dz * t + nz * d), U = new V3(ux, 0, uz), LATO = new V3(nx, 0, nz), ORLO = t => limita(t, 0.006, 0.994), NF = 132, GRADINO = 0.13;
  let prima = null;
  for (let i = 0; i < NF; i++) { const t0 = ORLO(i / NF), t1 = ORLO((i + 1) / NF), tm = (t0 + t1) / 2, [l0, h0] = largo(t0), [l1, h1] = largo(t1), y = 1.02 + Math.round((quota(tm) - 1) / GRADINO) * GRADINO;
    // la pedata e, dove la quota cambia, l'alzata bianca
    pietra.quadSu(P(t0, y, l0), P(t1, y, l1), P(t1, y, h1), P(t0, y, h0), TRACHITE, 1.5);
    if (prima !== null && Math.abs(y - prima) > 0.01) pietra.quadVerso(P(t0, Math.min(y, prima), l0), P(t0, Math.min(y, prima), h0), P(t0, Math.max(y, prima), h0), P(t0, Math.max(y, prima), l0), ISTRIA, 1, y > prima ? U.clone().negate() : U);
    prima = y;
    // i fianchi di pietra bianca fino all'acqua, il sotto dell'arco e la sua ghiera
    const b0 = sotto(t0), b1 = sotto(t1), c0 = quota(t0) + 0.2, c1 = quota(t1) + 0.2, fuori = [[h0, h1, LATO], [l0, l1, LATO.clone().negate()]];
    for (const [e0, e1, v] of fuori) pietra.quadVerso(P(t0, b0, e0), P(t1, b1, e1), P(t1, c1, e1), P(t0, c0, e0), ISTRIA, 1, v);
    if (tm > a0 && tm < a1) { pietra.quadVerso(P(t0, b0, l0), P(t1, b1, l1), P(t1, b1, h1), P(t0, b0, h0), ISTRIA_OMBRA, 1, GIU);
      for (const [e0, e1, v] of fuori) { const g = v === LATO ? 0.06 : -0.06; pietra.quadVerso(P(t0, b0 - 0.03, e0 + g), P(t1, b1 - 0.03, e1 + g), P(t1, Math.min(b1 + 0.42, c1), e1 + g), P(t0, Math.min(b0 + 0.42, c0), e0 + g), BIANCO, 1, v); } } }
  // i parapetti: lo zoccolo, il corrimano, i pilastrini con la pigna
  const NP = 44;
  for (let i = 0; i < NP; i++) { const t0 = ORLO(i / NP), t1 = ORLO((i + 1) / NP), [l0, h0] = largo(t0), [l1, h1] = largo(t1), q0 = quota(t0), q1 = quota(t1);
    for (const [e0, e1, s] of [[h0, h1, -1], [l0, l1, 1]]) { const i0 = e0 + s * 0.32, i1 = e1 + s * 0.32, dentro = LATO.clone().multiplyScalar(s), fuori = dentro.clone().negate(), g0 = e0 - s * 0.03, g1 = e1 - s * 0.03, k0 = e0 + s * 0.35, k1 = e1 + s * 0.35;
      pietra.quadSu(P(t0, q0 + 0.2, e0), P(t1, q1 + 0.2, e1), P(t1, q1 + 0.2, i1), P(t0, q0 + 0.2, i0), ISTRIA, 1);
      pietra.quadVerso(P(t0, q0 - 0.12, i0), P(t1, q1 - 0.12, i1), P(t1, q1 + 0.2, i1), P(t0, q0 + 0.2, i0), ISTRIA, 1, dentro);
      pietra.quadSu(P(t0, q0 + 1.0, g0), P(t1, q1 + 1.0, g1), P(t1, q1 + 1.0, k1), P(t0, q0 + 1.0, k0), ISTRIA, 1);
      pietra.quadVerso(P(t0, q0 + 0.86, g0), P(t1, q1 + 0.86, g1), P(t1, q1 + 0.86, k1), P(t0, q0 + 0.86, k0), ISTRIA_OMBRA, 1, GIU);
      pietra.quadVerso(P(t0, q0 + 0.86, g0), P(t1, q1 + 0.86, g1), P(t1, q1 + 1.0, g1), P(t0, q0 + 1.0, g0), ISTRIA, 1, fuori);
      pietra.quadVerso(P(t0, q0 + 0.86, k0), P(t1, q1 + 0.86, k1), P(t1, q1 + 1.0, k1), P(t0, q0 + 1.0, k0), ISTRIA, 1, dentro);
      if (!ist.colonnina) { const c = CEL.balaustra, m0 = e0 + s * 0.16, m1 = e1 + s * 0.16; dip.quad(P(t0, q0 + 0.2, m0), P(t1, q1 + 0.2, m1), P(t1, q1 + 0.86, m1), P(t0, q0 + 0.86, m0), BIANCO, [c[0], c[1], c[0] + (c[2] - c[0]) * 0.36, c[3]]); } } }
  // le colonnine di pietra bianca, una ogni quaranta centimetri; ogni nove un pilastrino
  const nC = Math.round(luce / 0.42), giro = Math.atan2(-uz, ux);
  for (let j = 1; j < nC; j++) { const t = j / nC, [l, h] = largo(ORLO(t)), q = quota(t), palo = j === 1 || j === nC - 1 || j % 9 === 0;
    for (const [e, s] of [[h, -1], [l, 1]]) { const p = P(t, q + 0.2, e + s * 0.16);
      if (!palo) { ist.colonnina?.push(sposta(p.x, p.y, p.z)); continue; }
      pietra.geo(new THREE.BoxGeometry(0.38, 1.22, 0.38), posa(p.x, q + 0.5, p.z, giro), ISTRIA, 1); pietra.geo(new THREE.SphereGeometry(0.16, 6, 4), posa(p.x, q + 1.3, p.z, 0, 1, 1.35, 1), ISTRIA, 1); } }
}

// ---------- le due colonne della Piazzetta ----------
// Il granito sta nell'atlante: le uv del tornio (giro, altezza) vanno stese sulla cella.
const uvCella = (g, cel) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, cel[0] + u.getX(i) * (cel[2] - cel[0]), cel[1] + u.getY(i) * (cel[3] - cel[1])); return g; };
function colonne() {
  const verso = [0.939, -0.344], giro = Math.atan2(-verso[1], verso[0]);
  const colonna = (x, z, cel, lunga) => {
    // la gradinata tonda, il dado, la base, il fusto di granito con la sua entasi, il capitello e la lastra che porta la statua
    for (let k = 0; k < 4; k++) pietra.geo(new THREE.CylinderGeometry(3.3 - k * 0.45, 3.3 - k * 0.45, 0.24, 20), posa(x, 1.12 + k * 0.24, z), k % 2 ? ISTRIA : ISTRIA_OMBRA, 1);
    pietra.geo(new THREE.BoxGeometry(2.0, 0.9, 2.0), posa(x, 2.41, z, giro), ISTRIA, 1); pietra.geo(tornito([[1.02, 0], [1.02, 0.12], [0.9, 0.2], [0.8, 0.34]], 16), posa(x, 2.86, z), ISTRIA, 1);
    dip.geo(uvCella(tornito([[0.76, 0], [0.75, 3.5], [0.71, 7.5], [0.64, 11.25]], 16), CEL[cel]), posa(x, 3.2, z), BIANCO, null);
    pietra.geo(S.capitello(), posa(x, 14.45, z, giro, 0.66, 0.48, 0.66), ISTRIA, 1); pietra.geo(new THREE.BoxGeometry(lunga, 0.36, 1.8), posa(x, 15.73, z, giro), ISTRIA, 1);
  };
  // la colonna di San Marco, verso il Palazzo, di granito grigio: il leone alato di bronzo guarda a levante
  colonna(110.1, 72.4, 'granitoG', 3.6);
  ferro.geo(S.leone(), posa(110.1, 15.91, 72.4, giro, 1.15), BIANCO, 1);
  // la colonna di San Todaro, verso la Libreria, di granito rosso: il santo di marmo con lo scudo, la lancia e il drago sotto i piedi
  colonna(90.3, 79.65, 'granitoR', 2.3);
  { const W = posa(90.3, 15.91, 79.65, Math.atan2(verso[0], verso[1]), 1.2), pezzo = (g, m = new M4()) => pietra.geo(g, W.clone().multiply(m), MARMO, 1);
    /* il drago disteso sotto i piedi (un coccodrillo): il corpo, il muso, la coda, le quattro zampe */
    pezzo(S.fondi([S.condotto([[0, 0.16, -1.35, 0.03, 0.04], [0, 0.18, -0.7, 0.12, 0.17], [0, 0.22, 0.15, 0.2, 0.27], [0, 0.2, 0.72, 0.14, 0.17], [0, 0.22, 1.1, 0.09, 0.12], [0, 0.18, 1.42, 0.05, 0.08]], 8, null, [1, 0, 0]),
      ...[[-1, -0.3], [1, -0.3], [-1, 0.6], [1, 0.6]].map(([l, z]) => S.condotto([[l * 0.2, 0.18, z, 0.07], [l * 0.38, 0.1, z + 0.08, 0.06], [l * 0.42, 0.04, z + 0.2, 0.05]], 5))]));
    pezzo(S.figura({ barba: false, libro: false, braccio: 1, asta: 2.55 }), new M4().makeScale(1.22, 1.22, 1.22).setPosition(0, 0.4, 0));
    pezzo(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 12).rotateX(Math.PI / 2), sposta(-0.38, 1.75, 0.34)); pezzo(new THREE.SphereGeometry(0.1, 8, 5), sposta(-0.38, 1.75, 0.38).scale(new V3(1, 1, 0.5))); }
}

// ---------- la riva del Molo: i gradini di pietra e le gondole ----------
// I tratti di riva (dal riferimento) e, su ciascuno, i vuoti fra un pontile e l'altro, in metri lungo la riva.
const RIVE = [{ a: [191.7, 62.4], b: [116.1, 91], vuoti: [[5, 16], [20, 31], [35, 40], [44, 57], [71, 78]] }, { a: [116.7, 92.7], b: [56.6, 113.9], vuoti: [[25, 36], [40, 49], [53, 59]] }];
// l'orlo vero della riva, coi suoi denti
const RIVA_MOLO = [[191.7, 62.4], [116.1, 91], [116.7, 92.7], [92.6, 101.5], [92, 99.9], [82.1, 103.8], [82.7, 105.4], [78.3, 107.1], [77.7, 105.6], [68.8, 109.1], [69.4, 110.6], [64.7, 112.4], [64.1, 110.9], [56.6, 113.9], [57, 115], [52.4, 116.9]];
function gradiniMolo() {
  // due gradini bianchi che scendono nell'acqua lungo la riva (non sui denti corti); il più basso è bagnato e verde d'alga
  for (let k = 0; k + 1 < RIVA_MOLO.length; k++) { const F = facciata(RIVA_MOLO[k], RIVA_MOLO[k + 1]); if (F.L < 3) continue;
    scatola(pietra, F, 0, F.L, -1.5, 0.64, -0.42, 0, ISTRIA, 1, 'dsab'); scatola(pietra, F, 0, F.L, -1.5, 0.26, -0.84, -0.42, ALGA, 1, 'dsab'); }
}
// Le gondole stanno di traverso alla riva, con la prua al largo, a file fra i pontili; fra l'una e l'altra i pali di legno nudo.
function postiGondole() {
  const rnd = casuale(77), gondole = [], pali = [];
  for (const { a, b, vuoti } of RIVE) { const F = facciata(a, b), giro = Math.atan2(F.nz, -F.nx);
    for (const [s0, s1] of vuoti) { const n = Math.max(1, Math.floor((s1 - s0) / 2.3)), passo = (s1 - s0) / n;
      for (let k = 0; k < n; k++) { const p = F.p(s0 + (k + 0.5) * passo + (rnd() - 0.5) * 0.3, 0, -(8.0 + rnd() * 0.9)); gondole.push({ x: p.x, z: p.z, giro: giro + (rnd() - 0.5) * 0.09, fase: rnd() * 6.28 }); }
      for (let k = 0; k <= n; k++) for (const d of [4.4, 13.2]) { const p = F.p(s0 + k * passo + (rnd() - 0.5) * 0.25, 0, -(d + rnd() * 0.6)); pali.push(posa(p.x, 0, p.z, rnd() * 6.28, 1, 0.82 + rnd() * 0.3, 1)); } } }
  return [gondole, pali];
}

// ---------- i lampioni del Molo ----------
// Di ghisa, a tre lumi: uno in cima e due sui bracci, coi vetri rosa.
function lampioni() {
  const lume = tornito([[0.07, 0], [0.2, 0.2], [0.22, 0.38], [0.17, 0.52]], 8);
  const uno = (x, z, giro) => { const W = posa(x, 1, z, giro), fe = (g, m) => ferro.geo(g, W.clone().multiply(m), BIANCO, 1);
    fe(new THREE.CylinderGeometry(0.2, 0.27, 0.5, 8), sposta(0, 0.25, 0)); fe(new THREE.CylinderGeometry(0.1, 0.2, 0.4, 8), sposta(0, 0.7, 0)); fe(new THREE.CylinderGeometry(0.05, 0.075, 2.25, 6), sposta(0, 2.0, 0)); fe(new THREE.SphereGeometry(0.11, 6, 4), sposta(0, 2.62, 0));
    for (const lato of [-1, 1]) fe(new THREE.TorusGeometry(0.34, 0.028, 4, 6, Math.PI).rotateZ(Math.PI), sposta(lato * 0.34, 2.62, 0));
    for (const [lx, ly] of [[0, 3.12], [-0.68, 2.66], [0.68, 2.66]]) { fe(new THREE.CylinderGeometry(0.07, 0.04, 0.1, 6), sposta(lx, ly - 0.03, 0)); fe(new THREE.ConeGeometry(0.21, 0.2, 8), sposta(lx, ly + 0.63, 0)); lumi.geo(lume.clone(), W.clone().multiply(sposta(lx, ly, 0)), BIANCO, 1); } };
  const fila = (a, b, dentro, passi) => { const F = facciata(a, b), giro = Math.atan2(-F.uz, F.ux); for (const s of passi) { const p = F.p(s, 0, dentro); uno(p.x, p.z, giro); } };
  fila([191.7, 62.4], [116.1, 91], 3.8, [6, 22, 38, 54, 70]); fila([116.7, 92.7], [56.6, 113.9], 3.8, [8, 24, 40, 56]); fila([233.9, 53.4], [209, 58.8], 3.5, [5, 19]);
  lume.dispose();
}

// ---------- tutto insieme ----------
export async function costruisci(contesto) {
  const anis = Math.min(8, contesto.anisotropia ?? 4), telefono = !!contesto.telefono; piccolo = telefono; const [atlante, celle] = telaAtlante();
  const texPietra = tessuto(telaPietra(), anis, true), texRosa = tessuto(telaLosanghe(), anis, true), texAtlante = tessuto(atlante, anis, false);
  CEL = celle; sorte = casuale(41); pietra = new Mucchio(); rosa = new Mucchio(); piombo = new Mucchio(); dip = new Mucchio(); vetri = new Mucchio(); ferro = new Mucchio(); lumi = new Mucchio();
  ist = { arcoP: [], colP: [], pannello: [], colL: [], merlo: [], cornice: [], arcoT: [], mezza: [], colonnina: telefono ? null : [], tinte: [] }; quante = 0; for (const nome of Object.keys(STATUE)) ist[nome] = telefono ? null : [];

  palazzoDucale(); libreria(); prigioni(); ponteSospiri(); pontePaglia(); colonne(); lampioni(); gradiniMolo();

  const matPietra = new THREE.MeshStandardMaterial({ map: texPietra, vertexColors: true, roughness: 0.86 });
  const matBianco = new THREE.MeshStandardMaterial({ map: texPietra, color: ISTRIA, roughness: 0.86 });
  const matRosa = new THREE.MeshStandardMaterial({ map: texRosa, roughness: 0.8 });
  const matPiombo = new THREE.MeshStandardMaterial({ map: texPietra, vertexColors: true, roughness: 0.5, metalness: 0.35 });
  const matDip = new THREE.MeshStandardMaterial({ map: texAtlante, alphaTest: 0.5, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const matVetri = new THREE.MeshStandardMaterial({ map: texAtlante, emissiveMap: texAtlante, emissive: '#ffc98c', emissiveIntensity: 0, roughness: 0.22, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const matFerro = new THREE.MeshStandardMaterial({ color: '#3d4239', roughness: 0.5, metalness: 0.6 });
  const matLumi = new THREE.MeshStandardMaterial({ color: '#f1b7bd', emissive: '#ff948c', emissiveIntensity: 0, roughness: 0.18 });
  contesto.specchia?.(matVetri, 0.7); contesto.specchia?.(matLumi, 0.6); contesto.specchia?.(matFerro, 0.6); contesto.specchia?.(matPiombo, 0.45);

  const gruppo = new THREE.Group(); gruppo.name = 'Palazzo Ducale, Libreria, Prigioni, ponti e colonne';
  const maglia = (M, mat, nome, ombra = true) => { const m = new THREE.Mesh(M.chiudi(), mat); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; gruppo.add(m); return m; };
  maglia(pietra, matPietra, 'pietra, mattone e coppi'); maglia(rosa, matRosa, 'parete a losanghe'); maglia(piombo, matPiombo, 'tetti di piombo'); maglia(dip, matDip, 'particolari dipinti'); maglia(vetri, matVetri, 'vetri', false);
  maglia(ferro, matFerro, 'leone e ghisa dei lampioni'); maglia(lumi, matLumi, 'lumi rosa', false);
  const minuti = telefono ? null : new THREE.Group(); if (minuti) { minuti.name = 'dettagli minuti'; gruppo.add(minuti); }
  const fila = (nome, geo, dove = gruppo) => { const lista = ist[nome]; if (!dove || !lista?.length) { geo.dispose(); return; } const m = new THREE.InstancedMesh(geo, matBianco, lista.length); lista.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.castShadow = m.receiveShadow = true; m.name = nome; m.computeBoundingSphere(); dove.add(m);
    if (nome === 'colL' && ist.tinte.length) { const chiaro = tinta('#ffffff'), rosso = tinta('#e6b3a6'); lista.forEach((x, i) => m.setColorAt(i, ist.tinte.includes(i) ? rosso : chiaro)); m.instanceColor.needsUpdate = true; } };
  fila('arcoP', geoArcoAcuto()); fila('colP', geoColonnaTozza()); fila('pannello', geoPannello()); fila('colL', geoColonnaLoggia()); fila('merlo', geoMerlo()); fila('cornice', geoCorniceFinestra());
  fila('arcoT', geoArcoTondo()); fila('mezza', geoMezzaColonna()); fila('colonnina', geoColonnina(), minuti); if (minuti) for (const nome of Object.keys(STATUE)) fila(nome, geoStatua(nome), minuti);

  // le gondole ormeggiate al Molo (la barca e il suo materiale sono quelli di barche.js): da vicino la maglia fitta, da lontano quella rada
  const [posti, pali] = postiGondole(), flotta = [], molo = new V3(126, 1, 96), mG = new M4(), qG = new THREE.Quaternion(), eG = new THREE.Euler(0, 0, 0, 'YXZ'), pG = new V3(), UNO = new V3(1, 1, 1);
  try {
    const matBarca = materialeBarche({ riflessi: { usa: (m, forza) => contesto.specchia?.(m, forza) }, uniformi: contesto.uniformi }), barche = await creaBarche({ materiale: matBarca, telefono });
    for (const b of barche) { if (b.v.file === 'barca/gondola-ormeggiata') continue; b.geo.dispose(); b.geoLontano.dispose(); }
    const gondola = barche.find(b => b.v.file === 'barca/gondola-ormeggiata');
    if (gondola) for (const [geo, vicina] of [[gondola.geo, true], [gondola.geoLontano, false]]) { if (vicina && telefono) { geo.dispose(); continue; }
      const m = new THREE.InstancedMesh(geo, matBarca, posti.length); m.name = vicina ? 'gondole del Molo' : 'gondole del Molo, da lontano'; m.castShadow = vicina; m.receiveShadow = true; m.userData.vicina = vicina; m.frustumCulled = false; gruppo.add(m); flotta.push(m); }
    const mp = new THREE.InstancedMesh(PALINE[0], matBarca, pali.length); pali.forEach((x, i) => mp.setMatrixAt(i, x)); mp.instanceMatrix.needsUpdate = true; mp.name = 'pali delle gondole'; mp.castShadow = true; mp.computeBoundingSphere(); gruppo.add(mp);
  } catch (e) { console.warn('gondole del Molo non costruite:', e); }
  // le gondole dondolano appena: un poco di rollio e di beccheggio, ciascuna col suo tempo
  const dondola = (m, t) => { posti.forEach((g, i) => { eG.set(0.035 * Math.sin(t * 0.9 + g.fase), g.giro, 0.012 * Math.sin(t * 0.7 + g.fase * 1.7)); qG.setFromEuler(eG); pG.set(g.x, 0.025 * Math.sin(t * 0.8 + g.fase * 0.6), g.z); m.setMatrixAt(i, mG.compose(pG, qG, UNO)); }); m.instanceMatrix.needsUpdate = true; };
  for (const m of flotta) dondola(m, 0);

  const centro = new V3(CENTRO.x, 10, CENTRO.z); let acceso = -1, tempo = 0;
  return { gruppo, cime: [[3, Y3 + 3], [27, 11.6]], senzaCorpo: [3, 4, 20, 26, 27],
    aggiorna(dt, camera, sera) {
      const s = limita(sera ?? 0, 0, 1); tempo += Math.min(dt ?? 0, 0.1);
      if (Math.abs(s - acceso) > 0.004) { acceso = s; matVetri.emissiveIntensity = 13 * liscio(0.3, 0.85, s); matLumi.emissiveIntensity = 2.6 * liscio(0.15, 0.6, s); }
      if (minuti) minuti.visible = camera.position.distanceToSquared(centro) < 700 * 700;
      const d2 = camera.position.distanceToSquared(molo), vicino = d2 < 170 * 170;
      for (const m of flotta) { m.visible = flotta.length === 1 || m.userData.vicina === vicino; if (m.visible && d2 < 450 * 450) dondola(m, tempo); }
    } };
}
