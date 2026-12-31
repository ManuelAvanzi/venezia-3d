// Luogo «basilica»: la Basilica di San Marco, il Campanile con la Loggetta del Sansovino, la Torre dell'Orologio e i tre pennoni.
// Tutto in codice: geometria three.js e quattro tele dipinte (l'atlante dei mosaici, dei portali e dei rilievi, i mattoni, il marmo a
// lastre, la vena dei fusti delle colonne). Le proporzioni della facciata sono state riguardate sul vero (vedi tools/riferimenti/san-marco.json).
// Le piante vengono da tools/riferimenti/san-marco.json (edifici con monumento 1, 2, 18, 19); le misure in alzato sono quelle vere,
// arrotondate. Ogni edificio si costruisce nel proprio riferimento (x lungo la facciata, y in alto, z verso chi guarda) e poi si
// porta nel mondo: così le stesse funzioni servono per tutte le facciate.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as CU from './cupola.js';

export const CENTRO = { x: 82, z: -48, raggio: 170 };

// ---------- attrezzi ----------
const PI = Math.PI, GRADI = PI / 180, UV0 = [0, 0, 0, 0];
const C = s => new THREE.Color(s), BIANCO = C('#ffffff');
function casuale(seme) { let s = Math.imul(seme | 0, 2654435761) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
// un riferimento: l'origine in (x, y, z) e un giro attorno alla verticale. L'asse x locale va verso (cos, -sen), l'asse z verso (sen, cos)
function telaio(x, y, z, giro) { return new THREE.Matrix4().makeRotationY(giro).setPosition(x, y, z); }
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
function M4(x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); }


// le tinte: pietra d'Istria, marmi, mattone, piombo, rame, oro
const T = {
  istria: C('#ebe7dc'), istriaOmbra: C('#d3cdbf'), marmo: C('#f1ede4'), marmoGrigio: C('#c9cbc8'), marmoRosa: C('#e3c2b2'), marmoVerde: C('#a9bcab'),
  pavimento: C('#b9b3a6'), rossoVerona: C('#cf8b74'), porfido: C('#6d2f3b'), ombraMattone: C('#cfc6bd'), fondoMattone: C('#b9afa6'),
  tamburo: C('#f0d6c6'), oro: C('#f0c050'), oroTinta: C('#d9a93a'), bronzo: C('#5a4a34'), bronzoVerde: C('#56634f'), bronzoDorato: C('#a98a45'), bronzoCavalli: C('#8f7440'),
  vano: C('#2b2420'), rame: C('#8dbba6'), rameScuro: C('#6f9f8c'), rameChiaro: C('#c4dccf'), legnoRosso: C('#8a2f25'), legno: C('#4a3a2a'), piomboChiaro: C('#d3d9dc'),
  cuspide: C('#c9aa78'), piomboScuro: C('#7c7a70'), fregio: C('#f6efdd'), piomboCordone: C('#c6cdd1'),
};
const MARMI = ['#7d3f44', '#506b58', '#c2bcb0', '#ddd6c8', '#b59a8d', '#7c8a90', '#93604f', '#e6e0d3', '#5f7a66', '#a9a39a', '#d8c9b4', '#6a4a52'].map(C);
// i marmi delle colonne della facciata, come si vedono dal vero: in gran parte bianchi e grigi venati (proconnesio, greco), poi cipollino,
// verde antico, porfido, brecce rosate e gialle. La venatura la dà la tela «venato»: qui c'è solo la tinta di fondo
const BIANCHI = ['#f4f1ea', '#ebe8e0', '#e0ddd5', '#f0eadc', '#dcdbd6', '#e8e1d2', '#d2d6d4'].map(C), COLORATI = ['#5a7462', '#6b2c36', '#cdbb9c', '#d9b5a6', '#a9b5a2', '#7e8c92', '#4f6858'].map(C);
const PORFIDO = C('#6b2a35'), VERDE_ANTICO = C('#4d6a58');

function colora(g, tinta) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = tinta.r; a[i * 3 + 1] = tinta.g; a[i * 3 + 2] = tinta.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// ogni geometria esce con gli stessi quattro attributi e con l'indice: così si possono fondere tutte
function pronta(g) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.color) colora(g, BIANCO);
  if (!g.index) { const idx = new Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(idx); }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k);
  return g;
}
// le coordinate della texture in metri: sui muri la x corre lungo il muro e la y in alto, sui piani si guarda dall'alto
function uvMetri(g, passo) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.abs(ny) > 0.75) { uv[i * 2] = x / passo; uv[i * 2 + 1] = z / passo; } else { const l = Math.hypot(nx, nz) || 1; uv[i * 2] = (x * nz - z * nx) / l / passo; uv[i * 2 + 1] = y / passo; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// tutte le coordinate della texture in un punto solo dell'atlante: per ciò che di sera resta spento o ha una luce uniforme
function uvPunto(g, q) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, q[0], q[1]); return g; }
// segna una geometria di vetri o di vani che porta già le coordinate delle sue luci
function luci(g) { g.userData.luci = true; return g; }
function uvScala(g, su, sv, ou = 0, ov = 0) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ou + uv.getX(i) * su, ov + uv.getY(i) * sv); return g; }
function cassa(x0, x1, y0, y1, z0, z1, tinta) { return colora(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), tinta); }
function cilindro(rAlto, rBasso, h, lati, tinta, aperto = false) { return colora(new THREE.CylinderGeometry(rAlto, rBasso, h, lati, 1, aperto).translate(0, h / 2, 0), tinta); }
function sfera(r, tinta, a = 8, b = 6) { return colora(new THREE.SphereGeometry(r, a, b), tinta); }
// un solido di rotazione: il profilo va dal basso in alto, [raggio, quota]
function tornio(profilo, lati, tinta) { return colora(new THREE.LatheGeometry(profilo.map(p => new THREE.Vector2(p[0], p[1])), lati), tinta); }

// una maglia fatta a mano: facce piane a quattro punti (in senso antiorario per chi le guarda) e triangoli
class Maglia {
  constructor(mappa = null) { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; this.mappa = mappa; }
  grezzo(q, nrm, u, v, tinta) { this.p.push(q[0], q[1], q[2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.t.push(u, v); this.c.push(tinta.r, tinta.g, tinta.b); return this.p.length / 3 - 1; }
  punto(q, nrm, u, v, tinta) { return this.grezzo(this.mappa ? this.mappa(q) : q, nrm, u, v, tinta); }
  normale(P) { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; }
  faccia(a, b, c, d, tinta, uv = UV0) {
    if (this.mappa) { a = this.mappa(a); b = this.mappa(b); c = this.mappa(c); d = this.mappa(d); }
    const N = this.normale([a, b, c, d]), i0 = this.grezzo(a, N, uv[0], uv[1], tinta), i1 = this.grezzo(b, N, uv[2], uv[1], tinta), i2 = this.grezzo(c, N, uv[2], uv[3], tinta), i3 = this.grezzo(d, N, uv[0], uv[3], tinta);
    this.i.push(i0, i1, i2, i0, i2, i3);
  }
  tri(a, b, c, tinta, ua = [0, 0], ub = ua, uc = ua) {
    if (this.mappa) { a = this.mappa(a); b = this.mappa(b); c = this.mappa(c); }
    const N = this.normale([a, b, c]); this.i.push(this.grezzo(a, N, ua[0], ua[1], tinta), this.grezzo(b, N, ub[0], ub[1], tinta), this.grezzo(c, N, uc[0], uc[1], tinta));
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}

// un muro piano (guarda verso +z) fra x0 e x1 e da y0 a y1, con le aperture ad arco: archi = [[x del centro, raggio, quota dell'imposta]]
function muroArchi(mg, x0, x1, y0, y1, z, archi, tinta, n = 16) {
  let x = x0;
  for (const [cx, r, ys] of [...archi].sort((a, b) => a[0] - b[0])) {
    if (cx - r > x + 1e-4) mg.faccia([x, y0, z], [cx - r, y0, z], [cx - r, y1, z], [x, y1, z], tinta);
    for (let k = 0; k < n; k++) { const a = PI - k * PI / n, b = PI - (k + 1) * PI / n, xa = cx + r * Math.cos(a), ya = ys + r * Math.sin(a), xb = cx + r * Math.cos(b), yb = ys + r * Math.sin(b);
      mg.faccia([xa, ya, z], [xb, yb, z], [xb, Math.max(y1, yb), z], [xa, Math.max(y1, ya), z], tinta); }
    x = cx + r;
  }
  if (x1 > x + 1e-4) mg.faccia([x, y0, z], [x1, y0, z], [x1, y1, z], [x, y1, z], tinta);
}
// l'intradosso di un arco e le sue due spalle, profondi «prof» dietro il piano z
function imbotte(mg, cx, r, ys, y0, z, prof, tinta, n = 16) {
  for (let k = 0; k < n; k++) { const a = PI - k * PI / n, b = PI - (k + 1) * PI / n, xa = cx + r * Math.cos(a), ya = ys + r * Math.sin(a), xb = cx + r * Math.cos(b), yb = ys + r * Math.sin(b);
    mg.faccia([xa, ya, z], [xa, ya, z - prof], [xb, yb, z - prof], [xb, yb, z], tinta); }
  if (ys > y0) { mg.faccia([cx - r, y0, z], [cx - r, y0, z - prof], [cx - r, ys, z - prof], [cx - r, ys, z], tinta); mg.faccia([cx + r, y0, z - prof], [cx + r, y0, z], [cx + r, ys, z], [cx + r, ys, z - prof], tinta); }
}
// un mezzo disco (guarda verso +z) con l'immagine dell'atlante: uv = [u0, v0, u1, v1] del rettangolo che lo contiene
function lunetta(mg, cx, ys, r, z, uv, tinta, n = 16) {
  const N = [0, 0, 1], u = x => uv[0] + (uv[2] - uv[0]) * (x - cx + r) / (2 * r), v = y => uv[1] + (uv[3] - uv[1]) * (y - ys) / r;
  const c0 = mg.punto([cx, ys, z], N, u(cx), v(ys), tinta); let prima = -1;
  for (let k = 0; k <= n; k++) { const a = k * PI / n, x = cx + r * Math.cos(a), y = ys + r * Math.sin(a), i = mg.punto([x, y, z], N, u(x), v(y), tinta); if (k) mg.i.push(c0, prima, i); prima = i; }
}
// una ghiera: la fascia di un arco (da r0 a r1) con il suo spessore
function archivolto(mg, cx, cy, r0, r1, z, spess, tinta, n = 20, a0 = 0, a1 = PI) {
  for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * k / n, b = a0 + (a1 - a0) * (k + 1) / n, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const ia = [cx + r0 * ca, cy + r0 * sa], oa = [cx + r1 * ca, cy + r1 * sa], ib = [cx + r0 * cb, cy + r0 * sb], ob = [cx + r1 * cb, cy + r1 * sb];
    mg.faccia([...ia, z], [...oa, z], [...ob, z], [...ib, z], tinta);
    mg.faccia([...oa, z], [...oa, z - spess], [...ob, z - spess], [...ob, z], tinta);
    mg.faccia([...ia, z], [...ib, z], [...ib, z - spess], [...ia, z - spess], tinta); }
}
// la nicchia di un portale: sotto un mezzo cilindro (con l'immagine della porta), sopra la conca (con il mosaico); le immagini
// si proiettano di fronte. La bocca sta sul piano z = 0, il fondo a z = -prof.
function nicchia(basso, alto, cx, r, prof, y0, ys, uvP, uvM, n = 16, m = 7) {
  const riga = (mg, y, e, uv, vv) => { const ids = [], ce = Math.cos(e);
    for (let k = 0; k <= n; k++) { const a = PI - k * PI / n, x = cx + r * ce * Math.cos(a), z = -prof * ce * Math.sin(a);
      let nx = -(x - cx) / (r * r), ny = e ? -(y - ys) / (r * r) : 0, nz = -z / (prof * prof); const l = Math.hypot(nx, ny, nz) || 1;
      ids.push(mg.punto([x, y, z], [nx / l, ny / l, nz / l], uv[0] + (uv[2] - uv[0]) * (x - cx + r) / (2 * r), vv, BIANCO)); }
    return ids; };
  const cuci = (mg, a, b) => { for (let k = 0; k < n; k++) mg.i.push(a[k], a[k + 1], b[k + 1], a[k], b[k + 1], b[k]); };
  cuci(basso, riga(basso, y0, 0, uvP, uvP[1]), riga(basso, ys, 0, uvP, uvP[3]));
  let sotto = riga(alto, ys, 0, uvM, uvM[1]);
  for (let j = 1; j <= m; j++) { const e = j * PI / 2 / m, sopra = riga(alto, ys + r * Math.sin(e), e, uvM, uvM[1] + (uvM[3] - uvM[1]) * Math.sin(e)); cuci(alto, sotto, sopra); sotto = sopra; }
}
// un quadrilatero con le coordinate della texture date punto per punto
Maglia.prototype.quad = function (a, b, c, d, tinta, ua, ub, uc, ud) {
  if (this.mappa) { a = this.mappa(a); b = this.mappa(b); c = this.mappa(c); d = this.mappa(d); }
  const N = this.normale([a, b, c, d]), i0 = this.grezzo(a, N, ua[0], ua[1], tinta), i1 = this.grezzo(b, N, ub[0], ub[1], tinta), i2 = this.grezzo(c, N, uc[0], uc[1], tinta), i3 = this.grezzo(d, N, ud[0], ud[1], tinta);
  this.i.push(i0, i1, i2, i0, i2, i3);
};
// una ghiera scolpita: la fascia di un arco (da r0 a r1) vestita con una striscia dell'atlante che corre lungo il giro (la striscia è
// larga quanto tutta la tela e si ripete: uv = [0, v0, 1, v1]); «giri» dice quante volte
function ghieraFregio(mg, cx, cy, r0, r1, z, uv, tinta, n = 24, giri = 0) {
  const g = giri || Math.max(0.2, PI * (r0 + r1) / 2 / ((r1 - r0) * 25.6));
  for (let k = 0; k < n; k++) { const a = PI * k / n, b = PI * (k + 1) / n, ua = g * k / n, ub = g * (k + 1) / n;
    mg.quad([cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), z], [cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), z], [cx + r1 * Math.cos(b), cy + r1 * Math.sin(b), z], [cx + r0 * Math.cos(b), cy + r0 * Math.sin(b), z], tinta, [ua, uv[1]], [ua, uv[3]], [ub, uv[3]], [ub, uv[1]]); }
}
// una mensola che segue il giro di una nicchia (mezza ellisse con la bocca a z = 0) fra gli angoli a0 e a1 (0 = lo spigolo destro della bocca,
// PI = il sinistro): larga «larg», da y0 a y1; su questa stanno le colonne
function mensolaCurva(mg, cx, r, prof, y0, y1, larg, tinta, a0 = 0, a1 = PI, n = 8) {
  const P = k => { const a = a1 - k * (a1 - a0) / n, ca = Math.cos(a), sa = Math.sin(a); return [[cx + r * ca, -prof * sa], [cx + (r - larg) * ca, -(prof - larg) * sa]]; };
  for (let k = 0; k < n; k++) { const [ea, ia] = P(k), [eb, ib] = P(k + 1);
    mg.faccia([ia[0], y0, ia[1]], [ib[0], y0, ib[1]], [ib[0], y1, ib[1]], [ia[0], y1, ia[1]], tinta);
    mg.faccia([ia[0], y1, ia[1]], [ib[0], y1, ib[1]], [eb[0], y1, eb[1]], [ea[0], y1, ea[1]], tinta);
    if (y0 > 0.01) mg.faccia([ib[0], y0, ib[1]], [ia[0], y0, ia[1]], [ea[0], y0, ea[1]], [eb[0], y0, eb[1]], tinta); }
  for (const [k, verso] of [[0, 1], [n, -1]]) { const [e, i] = P(k), A = [e[0], y0, e[1]], B = [i[0], y0, i[1]], C2 = [i[0], y1, i[1]], D = [e[0], y1, e[1]]; if (verso > 0) mg.faccia(A, B, C2, D, tinta); else mg.faccia(B, A, D, C2, tinta); }
}
// un'asta fra due punti (una lancia, un braccio di lampione, lo spigolo di una cuspide)
function asta(a, b, r0, r1, lati, tinta) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, lati).translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return colora(g.translate(a[0], a[1], a[2]), tinta);
}
// il profilo a fiamma del coronamento gotico: mezzo profilo, da (W, 0) alla punta (0, H), con t da 0 a 1. Sale dritto, piega in dentro
// e risale in punta: in alto resta largo quanto basta al leone del timpano
function fiammaProfilo(t, W, H) { const s = 1 - t; return [W * (s * s * s + 3 * s * s * t) + 0.3 * W * 3 * s * t * t, 0.7 * H * 3 * s * s * t + 0.6 * H * 3 * s * t * t + H * t * t * t]; }
// il frontone a fiamma sopra un arco: la lastra fra il tondo (raggio R) e il profilo. La faccia va nella maglia «fronte» (se porta
// un'immagine dell'atlante, «uv» è il suo riquadro e «vista» = [x0, y0, x1, y1] la finestra della facciata che l'immagine copre), bordi e retro in «mg»
function frontone(fronte, mg, cx, ys, R, W, H, z, spess, tinta, n = 14, uv = null, vista = null) {
  const P = [], lim = v => Math.min(1, Math.max(0, v)), U = p => uv ? [uv[0] + (uv[2] - uv[0]) * lim((p[0] - vista[0]) / (vista[2] - vista[0])), uv[1] + (uv[3] - uv[1]) * lim((p[1] - vista[1]) / (vista[3] - vista[1]))] : [0, 0];
  for (let k = 0; k <= 2 * n; k++) { const destra = k <= n, [ox, oy] = fiammaProfilo(destra ? k / n : (2 * n - k) / n, W, H), a = k * PI / (2 * n); P.push({ i: [cx + R * Math.cos(a), ys + R * Math.sin(a)], o: [cx + (destra ? ox : -ox), ys + oy] }); }
  for (let k = 0; k < 2 * n; k++) { const A = P[k], B = P[k + 1], zr = z - spess;
    fronte.quad([...A.i, z], [...A.o, z], [...B.o, z], [...B.i, z], uv ? BIANCO : tinta, U(A.i), U(A.o), U(B.o), U(B.i));
    mg.faccia([...A.o, z], [...A.o, zr], [...B.o, zr], [...B.o, z], tinta);
    mg.faccia([...A.i, z], [...B.i, z], [...B.i, zr], [...A.i, zr], tinta);
    mg.faccia([...B.i, zr], [...B.o, zr], [...A.o, zr], [...A.i, zr], tinta); }
}
// un solido a pianta qualunque: i muri (solo quelli che passano il filtro) e, se si vuole, il coperchio
function prisma(mg, pol, y0, y1, tinta, filtro = null, coperchio = null) {
  const n = pol.length; let A = 0; for (let i = 0; i < n; i++) { const p = pol[i], q = pol[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  for (let i = 0; i < n; i++) { let p = pol[i], q = pol[(i + 1) % n]; if (filtro && !filtro(p, q)) continue; if (A > 0) [p, q] = [q, p]; mg.faccia([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], tinta); }
  if (coperchio) for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pol.map(p => new THREE.Vector2(p[0], p[1])), [])) { const P = [a, b, c].map(k => [pol[k][0], y1, pol[k][1]]), s = (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]); if (s > 0) mg.tri(P[0], P[2], P[1], coperchio); else mg.tri(P[0], P[1], P[2], coperchio); }
}
// un tetto a due falde coperto di piombo (le lastre corrono dal colmo alla gronda) con i due timpani
function tettoCapanna(mg, x0, x1, z0, z1, y0, y1, lungoX, uvP) {
  const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, PASSO = 12.8, t = T.piomboChiaro, um = [0, (uvP[1] + uvP[3]) / 2];
  if (lungoX) { const uv = [0, uvP[1], (x1 - x0) / PASSO, uvP[3]];
    mg.faccia([x0, y0, z1], [x1, y0, z1], [x1, y1, zm], [x0, y1, zm], t, uv); mg.faccia([x1, y0, z0], [x0, y0, z0], [x0, y1, zm], [x1, y1, zm], t, uv);
    mg.tri([x0, y0, z0], [x0, y0, z1], [x0, y1, zm], t, um); mg.tri([x1, y0, z1], [x1, y0, z0], [x1, y1, zm], t, um);
  } else { const uv = [0, uvP[1], (z1 - z0) / PASSO, uvP[3]];
    mg.faccia([x1, y0, z1], [x1, y0, z0], [xm, y1, z0], [xm, y1, z1], t, uv); mg.faccia([x0, y0, z0], [x0, y0, z1], [xm, y1, z1], [xm, y1, z0], t, uv);
    mg.tri([x1, y0, z0], [x0, y0, z0], [xm, y1, z0], t, um); mg.tri([x0, y0, z1], [x1, y0, z1], [xm, y1, z1], t, um); }
}

// ---------- gli stampi: ciò che si ripete e va in InstancedMesh ----------
const PROFILO_STATUA = [[0.3, 0], [0.24, 0.92], [0.31, 1.3], [0.11, 1.56], [0.17, 1.72], [0.12, 1.9], [0, 1.97]];
// una figura in piedi, alta 1,85: la veste che scende a campana, le spalle, la testa, le braccia (braccio = 1: la destra alzata). Guarda verso +z
// ---------- scolpire ----------
const FINE = globalThis.__veneziaFine ?? 1; /* sui computer le sculture hanno il doppio dei lati; sui telefoni restano leggere */
// un condotto: sezioni ellittiche lungo una spina [[x, y, z, ra, rb], ...], con le normali morbide. rb sta lungo «su» (reso perpendicolare
// alla spina), ra lungo l'altro asse. Serve per braccia, zampe, colli, code, steli: tutto ciò che è tondo e piega
function condotto(spina, lati, tinta, su = [0, 0, 1]) {
  const n = spina.length, pos = [], idx = [], S = new THREE.Vector3(su[0], su[1], su[2]), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const p = spina[i], q0 = spina[Math.max(0, i - 1)], q1 = spina[Math.min(n - 1, i + 1)];
    t.set(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]).normalize(); b.copy(S).addScaledVector(t, -S.dot(t)); if (b.lengthSq() < 1e-6) b.set(t.y, -t.x, 0); b.normalize(); a.crossVectors(b, t);
    const ra = p[3], rb = p[4] ?? ra;
    for (let k = 0; k < lati; k++) { const f = k / lati * 2 * PI, ca = Math.cos(f) * ra, sb = Math.sin(f) * rb; pos.push(p[0] + a.x * ca + b.x * sb, p[1] + a.y * ca + b.y * sb, p[2] + a.z * ca + b.z * sb); } }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < lati; k++) { const k1 = (k + 1) % lati, A = i * lati + k, B = i * lati + k1, D = (i + 1) * lati + k, E = (i + 1) * lati + k1; idx.push(A, B, E, A, E, D); }
  const c0 = n * lati, c1 = c0 + 1, p0 = spina[0], p1 = spina[n - 1]; pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
  for (let k = 0; k < lati; k++) { const k1 = (k + 1) % lati; idx.push(c0, k1, k, c1, (n - 1) * lati + k, (n - 1) * lati + k1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colora(g, tinta);
}
// una veste: una superficie chiusa attorno all'asse y. righe = [quota, mezza larghezza, quanto è fonda (rispetto alla larghezza), quanto
// piega il panneggio, scarto in x, scarto in z]: le pieghe sono strette e fonde verso l'orlo e si spengono salendo
function veste(righe, lati, tinta, pieghe = 6, fase = 0.4) {
  const pos = [], idx = [], n = righe.length;
  for (const [y, X, fondo, pg = 0, cx = 0, cz = 0] of righe) for (let k = 0; k < lati; k++) { const f = k / lati * 2 * PI, on = Math.cos(pieghe * f + fase + y * 1.3), r = 1 + pg * (on > 0 ? on * on : -0.45 * on * on); pos.push(cx + Math.cos(f) * X * r, y, cz + Math.sin(f) * X * fondo * r); }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < lati; k++) { const k1 = (k + 1) % lati, A = i * lati + k, B = i * lati + k1, D = (i + 1) * lati + k, E = (i + 1) * lati + k1; idx.push(A, E, B, A, D, E); }
  const c0 = n * lati, c1 = c0 + 1, r0 = righe[0], r1 = righe[n - 1]; pos.push(r0[4] ?? 0, r0[0], r0[5] ?? 0, r1[4] ?? 0, r1[0], r1[5] ?? 0);
  for (let k = 0; k < lati; k++) { const k1 = (k + 1) % lati; idx.push(c0, k, k1, c1, (n - 1) * lati + k1, (n - 1) * lati + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colora(g, tinta);
}
const uovo = (rx, ry, rz, x, y, z, tinta, a = 5 * FINE, b = 4 * FINE) => colora(new THREE.SphereGeometry(1, a, b).scale(rx, ry, rz).translate(x, y, z), tinta);
// Una statua in piedi, alta 1,85 (si scala), che guarda verso +z: la veste lunga col panneggio, il fianco che sporge e un ginocchio avanti,
// le spalle, il collo, il capo coi capelli e la barba, un braccio piegato col libro al petto, l'altro lungo il fianco (o levato, se braccio = 1),
// il mantello di sbieco sul petto e il lembo che pende dal braccio
function figuraGeo(tinta, braccio = 0, lati = 7) {
  const L = (lati >= 7 ? 10 : 8) * FINE, pg = FINE > 1 ? 1 : 0.35, T2 = 4 + 2 * FINE, g = [];
  g.push(veste([[0, 0.275, 0.72, 0.17 * pg], [0.07, 0.262, 0.72, 0.17 * pg], [0.3, 0.238, 0.7, 0.14 * pg, 0.01, 0.01], [0.55, 0.222, 0.7, 0.11 * pg, 0.02, 0.035], [0.8, 0.216, 0.68, 0.075 * pg, 0.03, 0.012], [1, 0.19, 0.66, 0.04 * pg, 0.02, 0],
    [1.2, 0.215, 0.66, 0.02 * pg, 0.01, 0], [1.34, 0.27, 0.56, 0, 0, 0], [1.43, 0.2, 0.52, 0, 0, 0], [1.5, 0.085, 0.9, 0, 0, 0.012], [1.58, 0.07, 0.95, 0, 0, 0.012]], L, tinta, 6));
  g.push(uovo(0.113, 0.145, 0.124, 0, 1.69, 0.02, tinta), uovo(0.127, 0.128, 0.13, 0, 1.718, -0.014, tinta), uovo(0.07, 0.085, 0.055, 0, 1.59, 0.1, tinta)); /* il viso, i capelli, la barba */
  g.push(condotto([[-0.25, 1.36, 0, 0.088], [-0.315, 1.1, 0.03, 0.072], [-0.2, 1.12, 0.17, 0.056], [-0.09, 1.2, 0.21, 0.045]], T2, tinta), uovo(0.05, 0.055, 0.04, -0.05, 1.225, 0.225, tinta, 6, 4), cassa(-0.11, 0.07, 1.06, 1.27, 0.2, 0.26, tinta));
  if (braccio) g.push(condotto([[0.25, 1.36, 0, 0.088], [0.37, 1.52, 0.04, 0.066], [0.41, 1.8, 0.085, 0.05]], T2, tinta), uovo(0.045, 0.062, 0.04, 0.415, 1.875, 0.09, tinta, 6, 4));
  else g.push(condotto([[0.25, 1.36, 0, 0.088], [0.325, 1.08, 0.02, 0.072], [0.3, 0.86, 0.1, 0.055]], T2, tinta), uovo(0.045, 0.06, 0.04, 0.3, 0.8, 0.115, tinta, 6, 4));
  g.push(condotto([[0.27, 1.38, -0.02, 0.08, 0.035], [0.14, 1.3, 0.135, 0.088, 0.03], [-0.06, 1.12, 0.168, 0.09, 0.03], [-0.2, 0.92, 0.125, 0.09, 0.03], [-0.245, 0.7, 0.02, 0.07, 0.03]], T2, tinta)); /* il mantello di sbieco */
  if (!braccio) g.push(condotto([[0.31, 1.04, 0, 0.055, 0.09], [0.335, 0.7, 0.02, 0.045, 0.1], [0.33, 0.42, 0.03, 0.02, 0.07]], T2, tinta));
  return mergeGeometries(g.map(pronta));
}
// un'ala levata (la radice nell'origine, la punta in alto e in fuori verso +x·lato, appena piegata all'indietro): l'omero tondo e le penne
// a scaglie lungo l'orlo, viste dai due lati
function alaGeo(lato, tinta) {
  const m = new Maglia(), orlo = [[0, -0.2], [0.02, 0.2], [0.12, 0.5], [0.3, 0.82], [0.5, 0.97], [0.6, 0.9], [0.63, 0.6], [0.56, 0.3], [0.6, 0.12], [0.47, 0.14], [0.5, -0.1], [0.37, -0.05], [0.37, -0.3], [0.25, -0.2], [0.22, -0.44], [0.12, -0.3], [0.06, -0.48]];
  const P = ([x, y], dz = 0) => [lato * x, y, -0.3 * x - 0.5 * x * x + dz], centro = [0.26, 0.3];
  for (let k = 0; k < orlo.length; k++) { const a = orlo[k], b = orlo[(k + 1) % orlo.length]; m.tri(P(centro, 0.035), P(a), P(b), tinta); m.tri(P(centro, 0.035), P(b), P(a), tinta); }
  const spina = [[0, 0.1], [0.06, 0.42], [0.2, 0.72], [0.38, 0.9], [0.55, 0.93]].map((q, i) => [...P(q, 0.03), 0.06 - i * 0.008]);
  return mergeGeometries([m.geo(), condotto(spina, 3 + 2 * FINE, tinta)].map(pronta));
}
// la foglia rampante del coronamento gotico: lo stelo carnoso che sale e si arriccia in fuori (verso +x), con due lobi ai lati
function fogliaGeo() {
  return mergeGeometries([condotto([[0, 0, 0, 0.2, 0.14], [0, 0.22, 0, 0.15, 0.11], [0.06, 0.45, 0, 0.13, 0.1], [0.2, 0.62, 0, 0.14, 0.11], [0.34, 0.6, 0, 0.12, 0.1], [0.385, 0.48, 0, 0.07, 0.06], [0.32, 0.41, 0, 0.02, 0.02]], 3 + 2 * FINE, BIANCO),
    uovo(0.1, 0.14, 0.07, 0.1, 0.4, 0.12, BIANCO, 5, 3), uovo(0.1, 0.14, 0.07, 0.1, 0.4, -0.12, BIANCO, 5, 3)].map(pronta));
}
// Il tabernacolo gotico fra un arco e l'altro: il dado con le sue modanature, quattro colonnine col capitello, quattro archetti a punta,
// la cornice, i quattro frontoncini con le foglie e il fiore in cima, i pinnacoli d'angolo, la guglia a otto facce con le foglie sugli
// spigoli e il pomo d'oro. La statua sta dentro, fra le colonnine (la mette chi posa l'edicola)
function geoEdicola() {
  const B = BIANCO, G = T.marmoGrigio, g = [cassa(-0.8, 0.8, 0, 0.7, -0.8, 0.8, B), cassa(-0.87, 0.87, 0.7, 0.8, -0.87, 0.87, B), cassa(-0.92, 0.92, 0.8, 0.95, -0.92, 0.92, B), cassa(-0.9, 0.9, 3.5, 3.62, -0.9, 0.9, B), cassa(-0.96, 0.96, 3.62, 3.72, -0.96, 0.96, B), cassa(-0.72, 0.72, 3.72, 3.86, -0.72, 0.72, T.piomboScuro)];
  const fusto = [[0.13, 0], [0.13, 0.05], [0.092, 0.1], [0.08, 1.78], [0.1, 1.84], [0.085, 1.9], [0.14, 2.04], [0.155, 2.1]];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.push(tornio(fusto, 4 * FINE + 2, sz > 0 ? B : G).translate(sx * 0.7, 0.95, sz * 0.7), cassa(-0.17, 0.17, 3.05, 3.5, -0.17, 0.17, B).translate(sx * 0.72, 0, sz * 0.72));
    g.push(cassa(-0.1, 0.1, 3.72, 4.35, -0.1, 0.1, B).translate(sx * 0.82, 0, sz * 0.82), cilindro(0, 0.15, 0.95, 4, B).rotateY(PI / 4).translate(sx * 0.82, 4.35, sz * 0.82), sfera(0.06, T.oro, 5, 3).translate(sx * 0.82, 5.33, sz * 0.82)); }
  const m = new Maglia(), N = 4 * FINE;
  for (let f = 0; f < 4; f++) { const a = f * PI / 2, cs = Math.cos(a), sn = Math.sin(a), q = p => [p[0] * cs + p[2] * sn, p[1], -p[0] * sn + p[2] * cs], arco = t => [0.56 * t, 3.05 - 0.02 + 0.47 * (1 - Math.pow(Math.abs(t), 1.7))];
    // l'archetto a punta fra le due colonnine: la lastra fra l'arco e l'architrave, davanti e dietro
    for (let k = 0; k < 2 * N; k++) { const t0 = -1 + k / N, t1 = -1 + (k + 1) / N, A = arco(t0), Bq = arco(t1); A[1] -= 0.45; Bq[1] -= 0.45;
      m.faccia(q([A[0], A[1], 0.8]), q([Bq[0], Bq[1], 0.8]), q([Bq[0], 3.5, 0.8]), q([A[0], 3.5, 0.8]), B); m.faccia(q([Bq[0], Bq[1], 0.72]), q([A[0], A[1], 0.72]), q([A[0], 3.5, 0.72]), q([Bq[0], 3.5, 0.72]), G); m.faccia(q([A[0], A[1], 0.72]), q([Bq[0], Bq[1], 0.72]), q([Bq[0], Bq[1], 0.8]), q([A[0], A[1], 0.8]), G); }
    // il frontoncino: il triangolo, il suo spessore, il fiore in cima
    m.tri(q([-0.7, 3.72, 0.9]), q([0.7, 3.72, 0.9]), q([0, 4.78, 0.9]), B); m.tri(q([0.7, 3.72, 0.8]), q([-0.7, 3.72, 0.8]), q([0, 4.78, 0.8]), G);
    m.faccia(q([0.7, 3.72, 0.9]), q([0.7, 3.72, 0.8]), q([0, 4.78, 0.8]), q([0, 4.78, 0.9]), B); m.faccia(q([-0.7, 3.72, 0.8]), q([-0.7, 3.72, 0.9]), q([0, 4.78, 0.9]), q([0, 4.78, 0.8]), B);
    m.tri(q([-0.38, 3.86, 0.91]), q([0.38, 3.86, 0.91]), q([0, 4.42, 0.91]), G); /* lo specchio incassato */
    for (const [fx, fy] of [[0.47, 4.07], [0.24, 4.42], [-0.47, 4.07], [-0.24, 4.42]]) { const p = q([fx, fy, 0.85]); g.push(sfera(0.075, B, 5, 3).translate(p[0], p[1] + 0.04, p[2])); }
    { const p = q([0, 4.86, 0.85]); g.push(sfera(0.1, B, 5, 4).scale(1, 1.3, 1).translate(p[0], p[1], p[2])); }
    // le foglie sugli spigoli della guglia
    for (const h of [0.2, 0.4, 0.6, 0.8]) { const rr = 0.74 * (1 - h) + 0.03, p = q([rr * 0.707, 3.86 + 4.45 * h, rr * 0.707]); g.push(sfera(0.075 * (1.15 - h * 0.5), T.cuspide, 5, 3).scale(1, 1.35, 1).translate(p[0], p[1] * 1, p[2])); } }
  g.push(m.geo(), cilindro(0, 0.74, 4.45, 8, T.cuspide).rotateY(PI / 8).translate(0, 3.86, 0), sfera(0.16, T.oro, 4 * FINE, 3 * FINE).translate(0, 8.4, 0), cilindro(0.02, 0.02, 0.5, 4, T.oro).translate(0, 8.5, 0), cassa(-0.14, 0.14, 8.82, 8.86, -0.02, 0.02, T.oro));
  return mergeGeometries(g.map(pronta));
}
// un solido di rotazione a spicchi alterni: righe = [quota, raggio dei lati pari, raggio dei lati dispari]. Dove i due raggi sono diversi la
// superficie fa le foglie (un giro di foglie sui lati pari, quello sopra sui dispari). La texture gira «uU» volte e sale «uV» volte
function giro(righe, lati, tinta, uU = 2, uV = 3) {
  const pos = [], uv = [], idx = [], n = righe.length, L1 = lati + 1;
  for (const [y, ra, rb = ra] of righe) for (let k = 0; k <= lati; k++) { const f = k / lati * 2 * PI, r = (k % lati) % 2 ? rb : ra; pos.push(Math.cos(f) * r, y, -Math.sin(f) * r); uv.push(k / lati * uU, y * uV); }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < lati; k++) { const A = i * L1 + k, B = A + 1, D = A + L1, E = D + 1; idx.push(A, B, E, A, E, D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  /* la cucitura: il primo e l'ultimo punto di ogni giro sono lo stesso punto, e devono avere la stessa normale */
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * L1, b = a + lati, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return colora(g, tinta);
}
// Una colonna di raggio 1 e altezza 1 (si scala) in due pezzi, perché il fusto prende il colore del suo marmo e base e capitello restano
// bianchi. Il fusto: appena rigonfio, con la vena che gira due volte e sale tre
function geoColonna() { return pronta(giro([[0.08, 1], [0.4, 0.985], [0.845, 0.87]], FINE > 1 ? 12 : 8, BIANCO)); }
// La base attica (plinto, toro, scozia, toro) e il capitello a cesto: il collarino, due giri di foglie sfalsati con la punta che si
// arriccia in fuori, le volute agli angoli e l'abaco quadrato
function geoCapitello() {
  const ricco = FINE > 1, lati = ricco ? 12 : 8, B = BIANCO;
  const base = ricco ? [[0.018, 1.3], [0.026, 1.42], [0.034, 1.42], [0.042, 1.3], [0.047, 1.14], [0.054, 1.12], [0.058, 1.2], [0.065, 1.26], [0.072, 1.2], [0.078, 1.03], [0.083, 1]] : [[0.018, 1.4], [0.036, 1.4], [0.05, 1.13], [0.066, 1.24], [0.083, 1]];
  const cesto = ricco ? [[0.842, 0.87], [0.847, 0.97], [0.855, 0.97], [0.86, 0.88], [0.866, 0.9], [0.893, 1.05, 0.93], [0.905, 1.2, 0.94], [0.911, 1.02, 0.96], [0.934, 1.02, 1.17], [0.946, 1.05, 1.34], [0.952, 1.1, 1.15], [0.962, 1.2]]
    : [[0.842, 0.87], [0.851, 0.96], [0.862, 0.89], [0.905, 1.16, 0.94], [0.913, 1, 0.97], [0.946, 1.04, 1.3], [0.962, 1.2]];
  const g = [giro(base, lati, B, 1, 1), giro(cesto, lati, B, 1, 1), cassa(-1.46, 1.46, 0, 0.018, -1.46, 1.46, B), cassa(-1.4, 1.4, 0.962, 1, -1.4, 1.4, B)];
  if (ricco) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.push(uovo(0.2, 0.014, 0.2, sx * 1.2, 0.946, sz * 1.2, B, 5, 3));
  return mergeGeometries(g.map(pronta));
}
const STAMPI = {
  capitello: geoCapitello,
  colonna: geoColonna,
  balaustro: () => pronta(tornio([[0.07, 0], [0.125, 0.3], [0.055, 0.64], [0.085, 1]], 4 * FINE, BIANCO)),
  statua: () => figuraGeo(BIANCO),
  // la foglia rampante del coronamento: uno stelo che si arriccia in fuori
  foglia: fogliaGeo,
  // il modiglione sotto la cornice della terrazza
  mensola: () => pronta(cassa(-0.11, 0.11, -0.3, 0, 0, 0.42, BIANCO)),
  edicola: geoEdicola,
  // i cordoni di piombo di una cupola: un periodo di quattro (uno arriva in cima, gli altri muoiono prima, dove gli spicchi si stringono)
  // sul profilo unitario; ogni cupola lo porta alla sua misura e lo ripete sedici volte attorno
  cordoni: uv => CU.cordoni(profiloCupola(10 * FINE), 64, { periodo: [1, 0.78, 0.9, 0.78], w: 0.034 / 6.6, h: 0.05 / 7.6, affondo: 0.012 / 7.6, lati: 2, v: [uv.piombo[1], uv.piombo[3]], banda: Math.round(2.5 * FINE), u: 0, du: 5 / 2048 }),
  // la colonnina delle lanterne, alta 1
  colonnina: (uv, telefono) => CU.colonnina(1, 0.054, telefono ? 5 : 6, null, telefono),
};
// il materiale di ogni stampo (se non è la pietra)
const MATERIALE_STAMPO = { colonna: 'venato', cordoni: 'piombo' };

// ---------- il cantiere: raccoglie le geometrie per materiale e le istanze per stampo, già portate nel mondo ----------
class Cantiere {
  constructor(telefono, uv) { this.telefono = telefono; this.uv = uv; this.M = new THREE.Matrix4(); this.pila = []; this.secchi = new Map(); this.stampi = new Map(); this.rnd = casuale(1204); }
  entra(m) { this.pila.push(this.M.clone()); this.M.multiply(m); return this; }
  esci() { this.M.copy(this.pila.pop()); return this; }
  // minuto = true: va nel gruppo dei dettagli (nascosto da lontano, non costruito sul telefono). I vetri e i vani bui prendono la luce
  // della sera dall'atlante: chi non porta le proprie coordinate (vedi «luci») resta spento
  posa(nome, g, minuto = false) {
    if (!g || !g.attributes.position || !g.attributes.position.count || (minuto && this.telefono)) return this;
    pronta(g); if ((nome === 'vetro' || nome === 'buio') && !g.userData.luci) uvPunto(g, this.uv.spenta);
    g.applyMatrix4(this.M); const k = minuto ? nome + '|m' : nome; if (!this.secchi.has(k)) this.secchi.set(k, []); this.secchi.get(k).push(g); return this;
  }
  istanza(nome, m, tinta = BIANCO, minuto = false) {
    if (minuto && this.telefono) return this;
    const k = minuto ? nome + '|m' : nome; if (!this.stampi.has(k)) this.stampi.set(k, []); this.stampi.get(k).push({ m: this.M.clone().multiply(m), tinta }); return this;
  }
  // un marmo a caso: sei colonne su dieci sono bianche o grigie, le altre colorate
  marmo() { return this.rnd() < 0.7 ? BIANCHI[(this.rnd() * BIANCHI.length) | 0] : COLORATI[(this.rnd() * COLORATI.length) | 0]; }
  // una colonna: girata di un quarto di giro a caso, così la vena non è la stessa in tutte
  colonna(x, y, z, h, r, minuto = false, tinta = null) { const m = M4(x, y, z, r, h, r, ((this.rnd() * 4) | 0) * PI / 2); this.istanza('colonna', m, tinta ?? this.marmo(), minuto);
    return this.istanza('capitello', m, BIANCHI[Math.abs(Math.round(x * 13 + z * 7 + y)) % 4], minuto); }
  monta(gruppo, dettagli, mat) {
    for (const [k, lista] of this.secchi) { const [nome, m] = k.split('|'), geo = mergeGeometries(lista, false); if (!geo) { console.warn('basilica: geometrie non fuse:', k); continue; }
      const mesh = new THREE.Mesh(geo, mat[nome]); mesh.name = k; mesh.castShadow = nome !== 'vetro' && nome !== 'buio'; mesh.receiveShadow = true; (m ? dettagli : gruppo).add(mesh); for (const g of lista) g.dispose(); }
    for (const [k, lista] of this.stampi) { const [nome, m] = k.split('|'), mesh = new THREE.InstancedMesh(STAMPI[nome](this.uv, this.telefono), mat[MATERIALE_STAMPO[nome] ?? 'pietra'], lista.length);
      lista.forEach((q, i) => { mesh.setMatrixAt(i, q.m); mesh.setColorAt(i, q.tinta); }); mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      mesh.name = k; mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); (m ? dettagli : gruppo).add(mesh); }
  }
}

// una balaustrata lungo un tratto, nel riferimento corrente: zoccolo, corrimano, pilastrini e colonnine
function balaustrata(c, x0, z0, x1, z1, y, h = 1.05, tinta = T.istria) {
  const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) return;
  c.entra(telaio(x0, y, z0, Math.atan2(-(z1 - z0), x1 - x0)));
  c.posa('pietra', cassa(0, L, 0, 0.14, -0.15, 0.15, tinta)); c.posa('pietra', cassa(0, L, h - 0.13, h, -0.17, 0.17, tinta));
  const campi = Math.max(1, Math.round(L / 2.8)), lc = L / campi;
  for (let i = 0; i <= campi; i++) c.posa('pietra', cassa(i * lc - 0.14, i * lc + 0.14, 0, h + 0.05, -0.18, 0.18, tinta));
  if (c.telefono) c.posa('pietra', cassa(0, L, 0.14, h - 0.13, -0.04, 0.04, T.istriaOmbra));
  else for (let i = 0; i < campi; i++) { const n = Math.max(1, Math.round((lc - 0.28) / 0.42)); for (let k = 0; k < n; k++) c.istanza('balaustro', M4(i * lc + 0.14 + (k + 0.5) * (lc - 0.28) / n, 0.14, 0, 1, h - 0.27, 1), tinta, true); }
  c.esci();
}
// una finestra: il vetro (di sera accesa o spenta, a caso), il davanzale, la cimasa, gli stipiti e, se si vuole, gli scuri aperti ai lati
function finestra(c, x, y, w, h, z, arco = false, scuri = null) {
  const q = c.rnd() < 0.6 ? c.uv.luce : c.uv.spenta, um = (q[0] + q[2]) / 2, v = new Maglia();
  v.faccia([x - w / 2, y, z + 0.03], [x + w / 2, y, z + 0.03], [x + w / 2, y + h, z + 0.03], [x - w / 2, y + h, z + 0.03], BIANCO, q); if (arco) lunetta(v, x, y + h, w / 2, z + 0.03, [um, q[3], um, q[3]], BIANCO, 8);
  c.posa('vetro', luci(v.geo()));
  c.posa('pietra', cassa(x - w / 2 - 0.14, x + w / 2 + 0.14, y - 0.14, y, z, z + 0.18, T.istria));
  if (arco) { const p = new Maglia(); archivolto(p, x, y + h, w / 2, w / 2 + 0.14, z + 0.1, 0.1, T.istria, 8); c.posa('pietra', p.geo()); } else c.posa('pietra', cassa(x - w / 2 - 0.16, x + w / 2 + 0.16, y + h, y + h + 0.2, z, z + 0.22, T.istria));
  c.posa('pietra', cassa(x - w / 2 - 0.11, x - w / 2, y, y + h, z, z + 0.09, T.istria), true); c.posa('pietra', cassa(x + w / 2, x + w / 2 + 0.11, y, y + h, z, z + 0.09, T.istria), true);
  if (scuri) for (const s of [-1, 1]) c.posa('pietra', cassa(x + s * (w / 2 + 0.13), x + s * (w / 2 + 0.13 + w * 0.46), y + 0.02, y + h - 0.02, z + 0.02, z + 0.07, scuri));
}

// ---------- i pezzi che tornano: fronti alti con le lunette, archi ciechi, cupole, cavalli ----------
// L'ordine superiore di una facciata della basilica, nel riferimento della facciata: il muro con gli archi (sul piano zs), le lunette
// rientrate, la ghiera scolpita, il coronamento a fiamma con le foglie rampanti e la statua in cima, i tabernacoli fra un arco e l'altro.
// Ogni campata: x, r, ys (l'imposta, se diversa da quella comune), tipo ('mosaico', 'vetro' o niente), H (l'altezza della punta sull'imposta)
function fronteAlto(c, uv, campate, o) {
  const { x0, x1, yb, yt, zs, rientro = 0.9, edicole = [], yEdicola = yt - 1.8 } = o, zl = zs - rientro;
  const muro = new Maglia(), pietra = new Maglia(), lastra = new Maglia(), mos = new Maglia(), vetro = new Maglia(), atl = new Maglia(), oro = new Maglia();
  muroArchi(muro, x0, x1, yb, yt, zs, campate.map(k => [k.x, k.r, k.ys ?? o.ys]), T.marmo, 18);
  let xa = x0;
  for (const k of [...campate].sort((a, b) => a.x - b.x)) if ((k.ys ?? o.ys) + k.r > yt) { muro.faccia([xa, yt, zs], [k.x - k.r, yt, zs], [k.x - k.r, yt, zl - 0.1], [xa, yt, zl - 0.1], T.pavimento); xa = k.x + k.r; }
  muro.faccia([xa, yt, zs], [x1, yt, zs], [x1, yt, zl - 0.1], [xa, yt, zl - 0.1], T.pavimento);
  for (const k of campate) {
    const { x, r } = k, ys = k.ys ?? o.ys, A = r + (k.ghiera ?? 0.45), W = A + 0.12, H = k.H ?? r + 2.1;
    imbotte(pietra, x, r, ys, yb, zs, rientro, T.istriaOmbra, 18);
    ghieraFregio(atl, x, ys, r, A, zs + 0.27, uv.fregio, BIANCO, 20); archivolto(pietra, x, ys, r, A, zs + 0.26, 0.26, T.istria, 16);
    // il coronamento: sull'arco di mezzo porta il cielo stellato col leone
    const yv = ys + A - 0.15, lv = (ys + H - yv) * 5 / 6;
    frontone(k.timpano ? atl : pietra, pietra, x, ys, A, W, H, zs + 0.2, 0.45, T.istria, 12, k.timpano ? uv.timpano : null, [x - lv, yv, x + lv, ys + H]);
    if (k.tipo === 'mosaico') {
      lunetta(mos, x, ys, r, zl, uv[k.uv], BIANCO, 18);
      // sotto la lunetta: la fascia dell'iscrizione, le lastre di marmo venato, la finestrella con la grata
      for (let i = 0; i < 3; i++) lastra.faccia([x - r + i * 2 * r / 3, yb, zl], [x - r + (i + 1) * 2 * r / 3, yb, zl], [x - r + (i + 1) * 2 * r / 3, ys, zl], [x - r + i * 2 * r / 3, ys, zl], i === 1 ? T.marmo : T.marmoRosa);
      atl.faccia([x - 0.55, yb + 0.55, zl + 0.03], [x + 0.55, yb + 0.55, zl + 0.03], [x + 0.55, yb + 2.3, zl + 0.03], [x - 0.55, yb + 2.3, zl + 0.03], BIANCO, uv.grata);
      c.posa('pietra', cassa(x - r, x + r, ys - 0.3, ys, zl, zl + 0.14, T.fregio)); c.posa('pietra', cassa(x - r, x + r, ys - 0.36, ys - 0.3, zl, zl + 0.2, T.istriaOmbra), true);
      for (const s of [-1, 1]) c.colonna(x + s * (r + 0.3), yb, zs + 0.22, ys - yb, 0.15, true);
    } else if (k.tipo === 'vetro') {
      // il finestrone: la vetrata piombata e, sotto, la loggia dietro i cavalli con le sue quattro colonne
      lunetta(atl, x, ys, r, zl, uv.vetrata, BIANCO, 18); atl.faccia([x - r, yb, zl], [x + r, yb, zl], [x + r, ys, zl], [x - r, ys, zl], BIANCO, uv.loggia);
      c.posa('pietra', cassa(x - r, x + r, ys - 0.16, ys + 0.16, zl, zl + 0.3, T.istria));
      for (const f of [-0.64, -0.22, 0.22, 0.64]) c.colonna(x + f * r, yb, zl + 0.3, ys - yb - 0.16, 0.2, false, f * f > 0.2 ? BIANCHI[0] : VERDE_ANTICO);
    } else {
      lunetta(lastra, x, ys, r, zl, UV0, k.tinta ?? T.marmoRosa, 18); lastra.faccia([x - r, yb, zl], [x + r, yb, zl], [x + r, ys, zl], [x - r, ys, zl], T.marmoGrigio);
      lunetta(vetro, x, ys + 0.12, r * 0.56, zl + 0.03, uv.fioca, BIANCO, 10); archivolto(pietra, x, ys + 0.12, r * 0.56, r * 0.56 + 0.16, zl + 0.12, 0.12, T.istria, 10); c.posa('pietra', cassa(x - r, x + r, ys - 0.2, ys, zl, zl + 0.16, T.istria));
    }
    // in punta: il dado e la statua (sull'arco di mezzo San Marco, più grande)
    c.posa('pietra', cassa(x - 0.3, x + 0.3, ys + H - 0.3, ys + H + 0.4, zs - 0.3, zs + 0.3, T.istria));
    c.istanza('statua', M4(x, ys + H + 0.4, zs, k.grande ? 1.3 : 1.05), T.istria);
    // le foglie rampanti lungo le due spalle
    for (const lato of [-1, 1]) for (const t of k.grande ? [0.12, 0.22, 0.32, 0.9] : [0.16, 0.32, 0.48, 0.64, 0.8]) { const [ox, oy] = fiammaProfilo(t, W, H), [qx, qy] = fiammaProfilo(t + 0.02, W, H), l = Math.hypot(qx - ox, qy - oy), nx = (qy - oy) / l, ny = -(qx - ox) / l, s = k.grande ? 1.25 : 0.85;
      c.istanza('foglia', M4(x + lato * ox, ys + oy, zs + (lato < 0 ? 0.02 : -0.02), s, s, s, lato < 0 ? PI : 0, 0, Math.atan2(-nx, ny)), T.istria, true); }
    // gli angeli che salgono verso San Marco, tre per parte, con le ali d'oro
    if (k.grande) for (const lato of [-1, 1]) for (const t of [0.44, 0.58, 0.72]) { const [ox, oy] = fiammaProfilo(t, W, H), ax = x + lato * (ox + 0.1), ay = ys + oy + 0.05;
      c.istanza('statua', M4(ax, ay, zs, 0.85, 0.85, 0.85, -lato * 0.5), T.istria);
      for (const s of [-1, 1]) c.posa('oro', alaGeo(s, T.oro).applyMatrix4(M4(ax + s * 0.1, ay + 1.08, zs - 0.14, 0.95))); }
  }
  for (const xe of edicole) { c.posa('pietra', cassa(xe - 0.62, xe + 0.62, yb, yEdicola, zs - 0.2, zs + 0.5, T.istria)); c.posa('pietra', cassa(xe - 0.74, xe + 0.74, yEdicola - 0.25, yEdicola, zs - 0.25, zs + 0.62, T.istria)); c.istanza('edicola', M4(xe, yEdicola, zs + 0.15), T.istria); c.istanza('statua', M4(xe, yEdicola + 0.95, zs + 0.15, 0.95), T.istria); }
  c.posa('marmo', uvMetri(muro.geo(), 5)); c.posa('pietra', pietra.geo()); c.posa('marmo', uvMetri(lastra.geo(), 5)); c.posa('mosaico', mos.geo()); c.posa('vetro', luci(vetro.geo())); c.posa('atlante', atl.geo()); c.posa('oro', oro.geo());
}
// un arco cieco dell'ordine basso sui fianchi: ghiera, lunetta e specchio di marmo colorato, due colonne
function arcoCieco(c, x, hw, ys, tintaLunetta, tintaSpecchio, porta = false) {
  const p = new Maglia(), m = new Maglia();
  archivolto(p, x, ys, hw, hw + 0.42, 0.12, 0.32, T.istria, 16); lunetta(m, x, ys, hw, 0.04, UV0, tintaLunetta, 16);
  m.faccia([x - hw + 0.5, 0.5, 0.04], [x + hw - 0.5, 0.5, 0.04], [x + hw - 0.5, ys - 0.25, 0.04], [x - hw + 0.5, ys - 0.25, 0.04], tintaSpecchio);
  c.posa('pietra', p.geo()); c.posa('marmo', uvMetri(m.geo(), 5)); c.posa('pietra', cassa(x - hw - 0.1, x + hw + 0.1, ys - 0.25, ys, 0, 0.22, T.istria));
  if (porta) { c.posa('pietra', cassa(x - 1.3, x + 1.3, 0, 3.9, 0, 0.14, T.istria)); c.posa('bronzo', cassa(x - 1.05, x + 1.05, 0, 3.6, 0.1, 0.2, T.bronzoVerde)); }
  c.colonna(x - hw + 0.24, 0.45, 0.3, ys - 0.7, 0.2); c.colonna(x + hw - 0.24, 0.45, 0.3, ys - 0.7, 0.2);
  c.posa('pietra', cassa(x - hw, x - hw + 0.5, 0, 0.45, 0, 0.56, T.istria)); c.posa('pietra', cassa(x + hw - 0.5, x + hw, 0, 0.45, 0, 0.56, T.istria));
}
// un pilastro vestito di colonne su due ordini, come fra i portali: fra xa e xb, davanti al piano z, fino all'imposta ys. Lo zoccolo,
// le colonne grandi, la lastra a metà altezza, le colonne più corte, il dado d'imposta
function pilastroColonne(c, xa, xb, z, ys) {
  const n = Math.max(1, Math.round((xb - xa) / 0.75)), ym = ys * 0.593;
  c.posa('pietra', cassa(xa - 0.05, xb + 0.05, 0, 0.37, z, z + 0.64, T.istria)); c.posa('pietra', cassa(xa - 0.1, xb + 0.1, 0.37, 0.45, z, z + 0.7, T.istria));
  c.posa('pietra', cassa(xa - 0.05, xb + 0.05, ym, ym + 0.2, z, z + 0.62, T.istriaOmbra)); c.posa('pietra', cassa(xa - 0.13, xb + 0.13, ym + 0.2, ym + 0.3, z, z + 0.73, T.istria));
  c.posa('pietra', cassa(xa - 0.05, xb + 0.05, ys - 0.25, ys - 0.1, z, z + 0.6, T.istriaOmbra)); c.posa('pietra', cassa(xa - 0.13, xb + 0.13, ys - 0.1, ys, z, z + 0.71, T.istria));
  for (let k = 0; k < n; k++) { const x = xa + (k + 0.5) * (xb - xa) / n; c.colonna(x, 0.45, z + 0.33, ym - 0.45, 0.2); c.colonna(x, ym + 0.3, z + 0.33, ys - 0.55 - ym, 0.17); }
}
// una croce dorata con le sfere in punta ai bracci, alta h, col braccio lungo z
function croce(h, tinta) {
  const g = [sfera(h * 0.1, tinta, 8, 6).translate(0, h * 0.1, 0), cassa(-h * 0.017, h * 0.017, h * 0.18, h * 0.96, -h * 0.017, h * 0.017, tinta), cassa(-h * 0.017, h * 0.017, h * 0.66, h * 0.7, -h * 0.26, h * 0.26, tinta)];
  for (const [y, z] of [[1, 0], [0.68, -0.28], [0.68, 0.28]]) g.push(sfera(h * 0.045, tinta, 6, 4).translate(0, h * y - (z ? 0 : h * 0.03), h * z));
  for (const [y, z] of [[0.82, -0.13], [0.82, 0.13], [0.55, -0.13], [0.55, 0.13]]) g.push(sfera(h * 0.03, tinta, 5, 3).translate(0, h * y, h * z));
  return mergeGeometries(g.map(pronta));
}
// Il profilo unitario del guscio di una cupola (raggio in raggi del tamburo, quota in «hs»): gonfio poco sopra l'imposta, poi
// si chiude alto verso la lanterna. Guscio e cordoni lo campionano allo stesso modo, così combaciano
function profiloCupola(n) { return CU.liscia([[1.03, 0.015], [1.08, 0.1], [1.1, 0.28], [1.07, 0.5], [0.97, 0.75], [0.8, 0.98], [0.58, 1.18], [0.35, 1.33], [0.17, 1.42], [0.15, 1.45]], n); }
// Una cupola: il basso tamburo di mattoni con le finestrelle ad arco rientranti e la cornice di pietra a tre fasce, il guscio di piombo
// alto e gonfio (molto più alto della cupola che copre) coi cordoni delle lastre in rilievo, la lanterna a edicola con le colonnine e
// gli archetti, la cipolla a spicchi, il globo e la croce coi pomi. yb = la cima del tamburo, yCima = la punta della croce
function cupola(c, uv, u, v, R, y0, yb, k, yCima) {
  c.entra(telaio(u, 0, v, 0));
  const tel = c.telefono, NS = tel ? 48 : 64, NP = 10 * FINE, vP = [uv.piombo[1], uv.piombo[3]];
  const piombo = g => c.posa('piombo', uvScala(CU.tingi(g, T.piomboChiaro), 1 / 12.8, (vP[1] - vP[0]) / 3.4, 0, vP[0]));
  // il tamburo: sedici finestrelle fonde una spanna, con la ghiera e il davanzale di pietra
  { const a = CU.anelloArcate({ R, y0, y1: yb - 0.56, n: 16, w: 0.36, ys: yb - 2.05, yi: yb - 1.27, fondo: 0.28, archi: tel ? 3 : 4, lati: NS, ghiera: tel ? null : [0.13, 0.05], davanzale: tel ? null : [0.1, 0.12, 0.13] });
    c.posa('mattoni', uvScala(CU.tingi(a.muro, T.tamburo), 0.25, 0.25)); c.posa('mattoni', uvScala(CU.tingi(a.imbotte, T.tamburo), 0.25, 0.25)); c.posa('vetro', luci(uvPunto(a.vetro, uv.fioca))); c.posa('pietra', CU.tingi(a.pietra, T.istria), true); }
  // la cornice d'imposta, a tre fasce, e l'orlo di piombo che la copre
  c.posa('pietra', CU.tingi(CU.modanatura([[R + 0.02, yb - 0.56], [R + 0.09, yb - 0.5], [R + 0.09, yb - 0.38], [R + 0.19, yb - 0.3], [R + 0.19, yb - 0.17], [R + 0.33, yb - 0.08], [R + 0.33, yb + 0.03], [R - 0.2, yb + 0.07]], NS), T.istria));
  piombo(CU.modanatura([[R - 0.1, yb + 0.05], [1.03 * R + 0.05, yb + 0.05], [1.03 * R + 0.05, yb + 0.13], [1.03 * R - 0.02, yb + 0.17]], NS));
  // il guscio: la tela delle lastre si ripete a fasce lungo l'arco; i cordoni veri stanno sopra quelli dipinti
  const yl = yCima - 8.1 * k, hs = (yl - yb) / 1.45;
  c.posa('piombo', CU.tingi(CU.guscio(profiloCupola(NP).map(p => [p[0] * R, yb + p[1] * hs]), { spicchi: NS, giri: 4, v: vP, banda: Math.round(2.5 * FINE) }), T.piomboChiaro));
  for (let q = 0; q < 16; q++) c.istanza('cordoni', M4(0, yb, 0, R, hs, R, q * PI / 8), q % 3 ? T.piomboChiaro : T.piomboCordone, true);
  // la lanterna: il collare di piombo, lo zoccolo, otto colonnine, il giro d'archetti, la cornice
  const NL = 8 + 8 * FINE, Y = q => yl + q * k, giroL = p => p.map(q => [q[0] * k, Y(q[1])]);
  piombo(CU.modanatura(giroL([[1.0, -0.1], [1.48, -0.1], [1.48, 0.05], [1.36, 0.18], [1.28, 0.18], [1.28, 0.3], [1.2, 0.36]]), NL));
  c.posa('pietra', CU.tingi(CU.modanatura(giroL([[1.2, 0.36], [1.2, 0.5], [1.1, 0.5], [0.6, 0.5]]), NL), T.istria));
  c.posa('buio', luci(uvPunto(cilindro(0.64 * k, 0.64 * k, 1.95 * k, 12, BIANCO, true).translate(0, Y(0.5), 0), uv.fioca)));
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; c.istanza('colonnina', M4(Math.sin(a) * 0.95 * k, Y(0.5), Math.cos(a) * 0.95 * k, 1.42 * k), i % 2 ? T.marmo : T.marmoGrigio); }
  { const a = CU.anelloArcate({ R: 1.05 * k, y0: Y(1.92), y1: Y(2.42), yi: Y(1.92), n: 8, w: 0.3 * k, fondo: 0.2 * k, soloSopra: true, vetro: false, archi: tel ? 2 : 4, lati: 8 });
    c.posa('pietra', CU.tingi(a.muro, T.istria)); c.posa('pietra', CU.tingi(a.imbotte, T.istriaOmbra)); }
  c.posa('pietra', CU.tingi(CU.modanatura(giroL([[0.85, 2.42], [1.05, 2.42], [1.13, 2.46], [1.13, 2.54], [1.24, 2.6], [1.24, 2.68], [1.0, 2.72]]), NL), T.istria));
  // la cipolla: dodici spicchi gonfi di piombo, la punta, poi il globo e la croce d'oro
  const cip = CU.liscia(giroL([[1.0, 2.7], [1.4, 3.12], [1.36, 3.65], [0.92, 4.2], [0.36, 4.68], [0.1, 4.9]]), 6 * FINE);
  c.posa('piombo', CU.tingi(CU.guscio(cip, { spicchi: 12, sub: 1 + FINE, gonfio: 0.1, giri: 0.75, v: vP }), T.piomboChiaro));
  c.posa('oro', CU.croce(yCima - Y(4.85), { raggi: true, tinta: T.oro }).translate(0, Y(4.85), 0));
  c.esci();
}
// Un cavallo di bronzo, lungo x (il muso verso +x), gli zoccoli a y = 0; alza una zampa davanti. Tronco, collo arcuato e testa sono
// condotti (sezioni ovali lungo una curva); le zampe hanno spalla, ginocchio, nodello e zoccolo; la criniera è tagliata a spazzola
function cavallo(tinta, zampa, volta = 0) {
  const L = 4 + 3 * FINE, Z = 3 + 2 * FINE, g = [], capo = [];
  g.push(condotto([[-1.2, 1.56, 0, 0.1, 0.1], [-1.08, 1.6, 0, 0.37, 0.33], [-0.72, 1.6, 0, 0.5, 0.43], [-0.15, 1.5, 0, 0.45, 0.41], [0.45, 1.55, 0, 0.5, 0.44], [0.8, 1.62, 0, 0.46, 0.4], [1.02, 1.66, 0, 0.22, 0.24]], L + 2, tinta));
  // il collo grosso e arcuato, la testa raccolta col muso verso il petto, la criniera a spazzola, le orecchie: girano insieme verso il compagno
  capo.push(condotto([[0.56, 1.7, 0, 0.44, 0.34], [0.84, 2.02, 0, 0.37, 0.28], [1.06, 2.32, 0, 0.3, 0.23], [1.22, 2.54, 0, 0.24, 0.19], [1.37, 2.62, 0, 0.2, 0.17], [1.5, 2.5, 0, 0.185, 0.155], [1.59, 2.27, 0, 0.15, 0.13], [1.63, 2.06, 0, 0.115, 0.11], [1.64, 1.96, 0, 0.08, 0.085]], L + 1, tinta));
  capo.push(condotto([[0.48, 2.0, 0, 0.1, 0.05], [0.72, 2.34, 0, 0.11, 0.055], [0.94, 2.62, 0, 0.11, 0.055], [1.14, 2.8, 0, 0.09, 0.05], [1.3, 2.83, 0, 0.04, 0.035]], Z, tinta));
  capo.push(condotto([[1.3, 2.78, 0, 0.07, 0.05], [1.46, 2.72, 0, 0.05, 0.04]], Z, tinta)); /* il ciuffo sulla fronte */
  for (const s of [-1, 1]) capo.push(colora(new THREE.ConeGeometry(0.05, 0.2, 4).translate(1.33, 2.88, s * 0.1), tinta), uovo(0.03, 0.035, 0.02, 1.5, 2.48, s * 0.15, tinta, 4, 3));
  const giro = new THREE.Matrix4().makeTranslation(0.7, 0, 0).multiply(new THREE.Matrix4().makeRotationY(volta)).multiply(new THREE.Matrix4().makeTranslation(-0.7, 0, 0));
  for (const q of capo) g.push(q.applyMatrix4(giro));
  g.push(condotto([[-1.1, 1.78, 0, 0.09], [-1.38, 1.82, 0, 0.12], [-1.6, 1.52, 0, 0.12], [-1.66, 1.05, 0, 0.09], [-1.62, 0.7, 0, 0.03]], Z, tinta)); /* la coda */
  for (const s of [-1, 1]) { const z = s * 0.22;
    g.push(condotto([[-0.7, 1.45, z, 0.25, 0.19], [-0.58, 1.02, z, 0.18, 0.135], [-0.86, 0.64, z, 0.1], [-0.8, 0.2, z, 0.075], [-0.77, 0.1, z, 0.11], [-0.76, 0, z, 0.118]], Z, tinta));
    if (s === zampa) g.push(condotto([[0.74, 1.4, z, 0.21, 0.165], [1.14, 1.05, z, 0.115], [1.07, 0.64, z, 0.075], [1.04, 0.53, z, 0.1], [1.01, 0.44, z, 0.105]], Z, tinta));
    else g.push(condotto([[0.72, 1.4, z, 0.21, 0.165], [0.76, 0.7, z, 0.1], [0.75, 0.2, z, 0.075], [0.77, 0.1, z, 0.11], [0.78, 0, z, 0.118]], Z, tinta)); }
  return mergeGeometries(g.map(pronta));
}
// un leone accovacciato di marmo rosso (i «leoncini»), lungo x col muso verso +x, su uno zoccolo
function leoncino(tinta) {
  const L = 4 + 2 * FINE, g = [cassa(-1.1, 1.1, 0, 0.35, -0.5, 0.5, T.istria)];
  g.push(condotto([[-0.95, 0.78, 0, 0.2, 0.22], [-0.7, 0.86, 0, 0.42, 0.4], [-0.1, 0.84, 0, 0.36, 0.34], [0.4, 0.95, 0, 0.4, 0.36], [0.62, 1.1, 0, 0.3, 0.3]], L + 2, tinta));
  g.push(uovo(0.4, 0.44, 0.42, 0.56, 1.22, 0, tinta), uovo(0.26, 0.27, 0.25, 0.82, 1.4, 0, tinta), uovo(0.17, 0.13, 0.15, 1.04, 1.33, 0, tinta), condotto([[-0.95, 0.7, 0, 0.07], [-1.05, 0.5, 0.25, 0.06], [-0.7, 0.45, 0.48, 0.05], [-0.4, 0.5, 0.5, 0.07]], L, tinta));
  for (const s of [-1, 1]) g.push(condotto([[0.4, 0.75, s * 0.27, 0.14], [0.55, 0.47, s * 0.27, 0.11], [1.0, 0.44, s * 0.27, 0.1], [1.08, 0.42, s * 0.27, 0.06]], L, tinta), uovo(0.34, 0.3, 0.2, -0.55, 0.68, s * 0.3, tinta), condotto([[-0.6, 0.48, s * 0.36, 0.11], [-0.15, 0.45, s * 0.38, 0.09], [-0.05, 0.43, s * 0.38, 0.05]], L, tinta), uovo(0.06, 0.08, 0.04, 0.78, 1.66, s * 0.17, tinta, 4, 3));
  return mergeGeometries(g.map(pronta));
}

// ---------- le tele ----------
function tela(lato, alto = lato) { const t = document.createElement('canvas'); t.width = lato; t.height = alto; return t; }
function macchie(c, L, quante, seme) {
  const r = casuale(seme);
  for (let i = 0; i < quante; i++) { const x = r() * L, y = r() * L, R = 40 + r() * 170, scuro = r() < 0.6;
    for (const dx of [-L, 0, L]) for (const dy of [-L, 0, L]) { if (x + dx + R < 0 || x + dx - R > L || y + dy + R < 0 || y + dy - R > L) continue;
      const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); g.addColorStop(0, scuro ? 'rgba(60,40,30,0.10)' : 'rgba(255,240,220,0.09)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + dx - R, y + dy - R, 2 * R, 2 * R); } }
}
// mattoni veneziani: quattro metri di muro per lato, si ripete in tutti e due i versi
function dipingiMattoni() {
  const L = 1024, t = tela(L), c = t.getContext('2d'), CORSI = 48, PER_CORSO = 14, h = L / CORSI, w = L / PER_CORSO;
  c.fillStyle = '#c6b29e'; c.fillRect(0, 0, L, L);
  for (let j = 0; j < CORSI; j++) for (let i = -1; i < PER_CORSO; i++) { const r = casuale(j * 131 + ((i + PER_CORSO) % PER_CORSO) * 17 + 5), k = r(), q = r(), x = (i + (j % 2) * 0.5) * w;
    c.fillStyle = `rgb(${(170 + k * 34 - q * 20) | 0},${(94 + k * 24 - q * 14) | 0},${(68 + k * 16 - q * 8) | 0})`; c.fillRect(x + 1.3, j * h + 1.3, w - 2.6, h - 2.6); }
  macchie(c, L, 60, 11); return t;
}
// marmo a lastre aperte «a macchia», quasi bianco: la tinta la dà il colore dei vertici. Cinque metri per lato
function dipingiMarmo() {
  const K = FINE, L = 1024, t = tela(L * K), c = t.getContext('2d'), r = casuale(23), COL = 4, RIG = 2, w = L / COL, h = L / RIG; c.scale(K, K);
  for (let j = 0; j < RIG; j++) for (let i = 0; i < COL; i++) { const x = i * w, y = j * h, base = 224 + r() * 18;
    c.fillStyle = `rgb(${base | 0},${(base - 4) | 0},${(base - 11 - r() * 7) | 0})`; c.fillRect(x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); if (i % 2) { c.translate(2 * x + w, 0); c.scale(-1, 1); }
    const rv = casuale(31 + (i >> 1) + j * 2), inc = 0.5 + rv() * 0.8;
    // le nuvole della pasta, le vene larghe e sfumate, le vene sottili che le seguono, le crepe fini
    for (let v = 0; v < 14; v++) { const cx = x + rv() * w, cy = y + rv() * h, q = 30 + rv() * 90, g = c.createRadialGradient(cx, cy, 0, cx, cy, q); g.addColorStop(0, rv() < 0.5 ? 'rgba(255,252,244,0.2)' : 'rgba(120,124,136,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(cx - q, cy - q, 2 * q, 2 * q); }
    for (let v = 0; v < 5; v++) { const y0 = y + rv() * h; c.strokeStyle = `rgba(170,128,100,${0.05 + rv() * 0.08})`; c.lineWidth = 6 + rv() * 16; c.beginPath(); c.moveTo(x - 10, y0); c.lineTo(x + w + 10, y0 - inc * w * 0.9); c.stroke(); }
    for (let v = 0; v < 30; v++) { const y0 = y + rv() * h * 1.6 - h * 0.3, g = 108 + rv() * 60, a = 0.07 + rv() * 0.2, lw = 0.8 + rv() * 4, k1 = (rv() - 0.5) * 50, k2 = (rv() - 0.5) * 50;
      const via = d => { c.beginPath(); c.moveTo(x - 10, y0 + d); c.bezierCurveTo(x + w * 0.3, y0 + d - inc * w * 0.3 + k1, x + w * 0.6, y0 + d - inc * w * 0.6 + k2, x + w + 10, y0 + d - inc * w); };
      c.strokeStyle = `rgba(${g | 0},${(g + 4) | 0},${(g + 12) | 0},${a * 0.35})`; c.lineWidth = lw * 3; via(0); c.stroke(); c.strokeStyle = `rgba(${g | 0},${(g + 4) | 0},${(g + 12) | 0},${a})`; c.lineWidth = lw; via(0); c.stroke();
      if (rv() < 0.6) { c.strokeStyle = `rgba(${(g - 30) | 0},${(g - 26) | 0},${(g - 16) | 0},${a * 1.3})`; c.lineWidth = 0.5; via(lw * 0.5 + 1 + rv() * 4); c.stroke(); } }
    for (let v = 0; v < 16; v++) { let px = x + rv() * w, py = y + rv() * h; c.strokeStyle = `rgba(84,82,92,${0.14 + rv() * 0.2})`; c.lineWidth = 0.45; c.beginPath(); c.moveTo(px, py); for (let q = 0; q < 7; q++) { px += 8 + rv() * 18; py += -inc * 12 + (rv() - 0.5) * 16; c.lineTo(px, py); } c.stroke(); }
    c.restore();
    // la giunta fra le lastre: il filo scuro e, accanto, lo spigolo in luce
    c.strokeStyle = 'rgba(86,80,72,0.6)'; c.lineWidth = 1.6; c.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); c.strokeStyle = 'rgba(255,252,244,0.5)'; c.lineWidth = 0.9; c.strokeRect(x + 2.4, y + 2.4, w - 4.8, h - 4.8); }
  return t;
}
// la vena dei fusti di marmo: bianca con le venature grigie che scendono ondeggiando; si ripete in tutti e due i versi. La tinta la dà il colore di ogni colonna
function dipingiVenato() {
  const L = 512, t = tela(L * FINE), c = t.getContext('2d'), r = casuale(57); c.scale(FINE, FINE);
  c.fillStyle = '#f7f4ee'; c.fillRect(0, 0, L, L);
  const vena = (larga, alfa, tono) => { const x0 = r() * L, amp = 10 + r() * 46, fase = r() * 6.2832, onde = 2 + ((r() * 3) | 0);
    c.strokeStyle = `rgba(${tono},${alfa})`; c.lineWidth = larga;
    for (const dx of [-L, 0, L]) { c.beginPath(); for (let y = -6; y <= L + 6; y += 6) { const a = y / L * 6.2832, x = x0 + dx + Math.sin(fase + a) * amp + Math.sin(fase * 1.7 + a * onde) * amp * 0.3; if (y < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); } };
  for (let i = 0; i < 22; i++) vena(10 + r() * 30, 0.05 + r() * 0.09, '92,98,108');
  /* le vene sottili sono poche e sfumate: fitte e nette, da vicino, sembravano crepe */
  for (let i = 0; i < 9; i++) vena(26 + r() * 40, 0.035 + r() * 0.05, '110,116,128');
  for (let i = 0; i < 14; i++) { const l = 1 + r() * 2.4, a = 0.1 + r() * 0.16; vena(l * 4, a * 0.3, '84,90,102'); vena(l, a, '70,76,88'); }
  for (let i = 0; i < 7; i++) vena(3 + r() * 7, 0.07 + r() * 0.1, '150,118,88');
  for (let i = 0; i < 2500; i++) { c.fillStyle = r() < 0.6 ? 'rgba(70,74,84,0.05)' : 'rgba(255,255,255,0.1)'; c.fillRect(r() * L, r() * L, 1 + r() * 2, 1 + r() * 2); }
  return t;
}

const VESTI = ['#2f4f8f', '#8f2f2a', '#3f6f4a', '#e9e2cf', '#6a3f7a', '#b5651d', '#274a6a', '#9a3b3b', '#d7d0c0', '#3a5a9a', '#c9a13e', '#5a7a8a'];
const PELLE = '#e3b892', CAPELLI = ['#4a2e1a', '#2e2018', '#8a8580', '#6a4a2a', '#d8d2c6'];
function disco(c, x, y, r, tinta) { c.fillStyle = tinta; c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); }
function stella(c, x, y, r, tinta) { c.fillStyle = tinta; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * PI / 4, q = k % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
// il fondo d'oro di una lunetta: i filari delle tessere seguono il giro dell'arco
function fondoOro(c, w, h, r) {
  const g = c.createRadialGradient(w / 2, h, h * 0.1, w / 2, h, h * 1.05); g.addColorStop(0, '#e6bd52'); g.addColorStop(0.6, '#d7a83c'); g.addColorStop(1, '#b98a2a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.lineWidth = 0.8; for (let q = h * 0.06; q < h * 1.15; q += 3.3) { c.strokeStyle = r() < 0.5 ? 'rgba(255,238,165,0.24)' : 'rgba(104,66,10,0.2)'; c.beginPath(); c.arc(w / 2, h, q, PI, 2 * PI); c.stroke(); }
}
// le tessere: piccoli quadretti un po' più chiari o più scuri e le fughe fra l'uno e l'altro, sopra ciò che è già dipinto
function tessere(c, w, h, r, passo = 3) {
  for (let y = 0; y < h; y += passo) for (let x = ((y / passo) % 2) * passo / 2; x < w; x += passo) { const k = r(); if (k < 0.28) { c.fillStyle = `rgba(255,246,205,${0.05 + r() * 0.13})`; c.fillRect(x, y, passo, passo); } else if (k < 0.54) { c.fillStyle = `rgba(42,26,6,${0.04 + r() * 0.11})`; c.fillRect(x, y, passo, passo); } }
  c.fillStyle = 'rgba(30,20,8,0.11)'; for (let y = 0; y < h; y += passo) c.fillRect(0, y, w, 0.6); for (let x = 0; x < w; x += passo) c.fillRect(x, 0, 0.6, h);
}
// Una figura alla maniera dei mosaici: tunica e mantello con le pieghe, le mani, il volto con i capelli, l'aureola. (x, y) i piedi, h l'altezza.
// o: tunica, manto (colori), verso (1 guarda a destra, -1 a sinistra), braccio (0 raccolto, 1 alzato, 2 teso), aureola, barba, capo (colore
// dei capelli), china (inclinazione in radianti), ali, copricapo ('mitra', 'corno', 'turbante', 'elmo'), mono ([chiaro, scuro]: a rilievo di pietra)
function santo(c, x, y, h, o = {}) {
  const u = h / 100, tun = o.mono ? o.mono[0] : o.tunica ?? '#e8e0cf', man = o.mono ? o.mono[0] : o.manto ?? '#2f4f8f', pelle = o.mono ? o.mono[0] : PELLE, capo = o.mono ? o.mono[1] : o.capo ?? CAPELLI[0], scuro = o.mono ? o.mono[1] : 'rgba(40,22,12,0.6)';
  c.save(); c.translate(x, y); c.rotate(o.china ?? 0); c.scale(u * (o.verso ?? 1), u); c.lineCap = 'round'; c.lineJoin = 'round';
  if (o.ali) for (const s of [-1, 1]) { c.fillStyle = o.ali; c.beginPath(); c.moveTo(s * 4, -74); c.bezierCurveTo(s * 20, -104, s * 34, -92, s * 30, -60); c.bezierCurveTo(s * 26, -46, s * 20, -34, s * 12, -30); c.closePath(); c.fill(); c.strokeStyle = scuro; c.lineWidth = 0.9; c.stroke();
    c.beginPath(); c.moveTo(s * 10, -74); c.quadraticCurveTo(s * 24, -70, s * 24, -48); c.moveTo(s * 9, -64); c.quadraticCurveTo(s * 19, -60, s * 18, -40); c.stroke(); }
  if (o.aureola !== false && !o.mono) { c.fillStyle = '#edc956'; c.beginPath(); c.arc(0, -88, 11.5, 0, 2 * PI); c.fill(); c.strokeStyle = '#8a4a1c'; c.lineWidth = 1.3; c.stroke(); }
  c.fillStyle = o.mono ? o.mono[1] : '#3a2618'; c.fillRect(-8, -3, 6.5, 3); c.fillRect(2, -3, 6.5, 3);
  // la tunica, dalle spalle ai piedi
  c.fillStyle = tun; c.beginPath(); c.moveTo(-10, -77); c.quadraticCurveTo(-15, -40, -13.5, -2); c.lineTo(13.5, -2); c.quadraticCurveTo(15, -40, 10, -77); c.closePath(); c.fill();
  // il mantello: copre le spalle e scende di sbieco su un fianco
  c.fillStyle = man; c.beginPath(); c.moveTo(-11, -78); c.lineTo(11, -78); c.quadraticCurveTo(18, -54, 10, -40); c.quadraticCurveTo(-1, -30, -5, -12); c.lineTo(-14.5, -14); c.quadraticCurveTo(-17, -48, -11, -78); c.closePath(); c.fill();
  // le pieghe: scure e, accanto, un filo di luce
  c.strokeStyle = scuro; c.lineWidth = 1; c.beginPath();
  for (const [a, b, d, e] of [[-8, -70, -11, -20], [-3, -72, -7, -16], [3, -70, 4, -42], [6, -36, 5, -4], [0, -30, -1, -4], [-6, -10, -6, -3], [10, -30, 10, -4]]) { c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2 + 2, (b + e) / 2, d, e); }
  c.stroke(); c.strokeStyle = 'rgba(255,250,235,0.5)'; c.beginPath(); for (const [a, b, d, e] of [[-6, -68, -9, -24], [1, -68, 1, -44], [8, -34, 8, -6], [-3, -26, -3.5, -5]]) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke();
  // il braccio in vista e la mano
  c.strokeStyle = man; c.lineWidth = 5.5; c.beginPath();
  if (o.braccio === 1) { c.moveTo(9, -72); c.lineTo(18, -88); } else if (o.braccio === 2) { c.moveTo(9, -70); c.lineTo(23, -62); } else { c.moveTo(9, -70); c.quadraticCurveTo(14, -58, 6, -52); }
  c.stroke(); const mano = o.braccio === 1 ? [19, -91] : o.braccio === 2 ? [25, -61] : [5, -51]; disco(c, mano[0], mano[1], 2.7, pelle);
  // il collo, il volto, i capelli, la barba
  c.fillStyle = pelle; c.fillRect(-2.6, -81, 5.2, 6); c.beginPath(); c.ellipse(0, -87.5, 5.3, 6.6, 0, 0, 2 * PI); c.fill();
  c.fillStyle = capo; c.beginPath(); c.arc(0, -89.5, 5.8, PI * 0.92, PI * 2.08); c.fill(); if (o.barba) { c.beginPath(); c.ellipse(0.6, -83, 3.7, 3.6, 0, 0, PI); c.fill(); }
  if (!o.mono) { c.fillStyle = '#2a1a10'; c.fillRect(-2.7, -88.4, 1.4, 1.2); c.fillRect(1.6, -88.4, 1.4, 1.2); }
  if (o.copricapo === 'mitra') { c.fillStyle = '#f3eee0'; c.beginPath(); c.moveTo(-5.5, -92); c.lineTo(0, -104); c.lineTo(5.5, -92); c.closePath(); c.fill(); c.strokeStyle = '#c9a13e'; c.lineWidth = 1; c.stroke(); }
  else if (o.copricapo === 'corno') { c.fillStyle = '#d9a93a'; c.beginPath(); c.moveTo(-6, -91); c.quadraticCurveTo(-2, -99, 6, -101); c.quadraticCurveTo(7, -95, 6, -91); c.closePath(); c.fill(); c.fillStyle = '#f3eee0'; c.fillRect(-6, -92.5, 12, 2); }
  else if (o.copricapo === 'turbante') { c.fillStyle = '#f1ece0'; c.beginPath(); c.ellipse(0, -93.5, 7.5, 5, 0, 0, 2 * PI); c.fill(); c.strokeStyle = scuro; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6, -94); c.quadraticCurveTo(0, -90, 6, -95); c.stroke(); }
  else if (o.copricapo === 'elmo') { c.fillStyle = '#8f979d'; c.beginPath(); c.arc(0, -90, 6.4, PI, 2 * PI); c.fill(); c.fillRect(-6.4, -90, 12.8, 1.6); }
  // il contorno
  c.strokeStyle = scuro; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-10, -77); c.quadraticCurveTo(-15, -40, -13.5, -2); c.moveTo(10, -77); c.quadraticCurveTo(15, -40, 13.5, -2); c.stroke();
  c.restore();
}
// una nuvola, a sbuffi
function nuvola(c, x, y, l, a, r, tinta = '#f1ece6') { for (let i = 0; i < 9; i++) { const q = i / 8, px = x - l / 2 + q * l, py = y + (r() - 0.5) * a * 0.5; c.fillStyle = 'rgba(120,110,120,0.35)'; c.beginPath(); c.ellipse(px, py + a * 0.16, l * 0.11, a * 0.5, 0, 0, 2 * PI); c.fill(); c.fillStyle = tinta; c.beginPath(); c.ellipse(px, py, l * 0.11, a * 0.5, 0, 0, 2 * PI); c.fill(); } }
// un mosaico a fondo oro dentro una lunetta: il mezzo disco ha il centro a metà del lato basso
function mosaico(c, w, h, seme, tema, perle = true) {
  const r = casuale(seme), X = w / 2, B = h * 0.95, veste = () => VESTI[(r() * VESTI.length) | 0], pelo = () => CAPELLI[(r() * CAPELLI.length) | 0];
  fondoOro(c, w, h, r);
  // una fila di figure fra x0 e x1: guardano verso il centro della scena
  const fila = (x0, x1, n, alt, o = {}) => { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n + (r() - 0.5) * 4; santo(c, x, (o.y ?? B) + (r() - 0.5) * 3, alt * (0.93 + r() * 0.12), { tunica: veste(), manto: veste(), verso: x < (o.verso ?? X) ? 1 : -1, barba: r() < 0.5, capo: pelo(), braccio: r() < 0.25 ? 2 : 0, ...o }); } };
  const suolo = (tinta, alto = 0.07) => { c.fillStyle = tinta; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * (1 - alto)); c.quadraticCurveTo(X, h * (1 - alto * 1.5), w, h * (1 - alto)); c.lineTo(w, h); c.fill(); };
  // un corpo disteso su un cataletto: il drappo, il santo con l'aureola
  const cataletto = (x, y, l, drappo) => { c.fillStyle = '#6a4424'; c.fillRect(x - l / 2, y - 2, l, 4); c.fillStyle = drappo; c.beginPath(); c.moveTo(x - l / 2, y - 2); c.lineTo(x + l / 2, y - 2); c.lineTo(x + l * 0.44, y + h * 0.1); c.lineTo(x - l * 0.44, y + h * 0.1); c.fill();
    c.strokeStyle = 'rgba(120,90,30,0.6)'; c.lineWidth = 1; for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(x - l / 2 + k * l / 6, y); c.lineTo(x - l * 0.44 + k * l * 0.88 / 6, y + h * 0.1); c.stroke(); }
    c.fillStyle = '#e9e2cf'; c.beginPath(); c.ellipse(x, y - h * 0.035, l * 0.4, h * 0.035, 0, 0, 2 * PI); c.fill(); c.fillStyle = '#31508f'; c.beginPath(); c.ellipse(x + l * 0.06, y - h * 0.04, l * 0.26, h * 0.028, 0, 0, 2 * PI); c.fill();
    disco(c, x - l * 0.36, y - h * 0.05, h * 0.05, '#edc956'); disco(c, x - l * 0.36, y - h * 0.05, h * 0.03, PELLE); };
  // il vessillo della Resurrezione: l'asta e il drappo bianco con la croce rossa
  const vessillo = (x, y, a) => { c.strokeStyle = '#f3eee0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - a); c.stroke(); c.fillStyle = '#f6f2e6'; c.fillRect(x, y - a, a * 0.36, a * 0.26); c.fillStyle = '#b3262a'; c.fillRect(x, y - a + a * 0.11, a * 0.36, a * 0.04); c.fillRect(x + a * 0.15, y - a, a * 0.05, a * 0.26); };
  const alone = (x, y, q) => { const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,250,215,0.95)'); g.addColorStop(0.6, 'rgba(255,236,170,0.5)'); g.addColorStop(1, 'rgba(255,230,150,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); };
  if (tema === 'traslazione') {
    // la basilica stessa, come nel mosaico più antico della facciata: cinque archi, cinque cupole; davanti il corteo che porta il corpo del santo
    suolo('#5f7a45'); const bw = w * 0.5, bh = h * 0.4, bx = X - bw / 2, by = B - bh;
    for (let i = 0; i < 5; i++) { const x = bx + bw * (i + 0.5) / 5, q = bw * (i === 2 ? 0.115 : 0.088); c.fillStyle = '#8f9daa'; c.beginPath(); c.ellipse(x, by - h * 0.01, q, q * 1.25, 0, PI, 2 * PI); c.fill(); c.strokeStyle = 'rgba(40,50,60,0.6)'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#c9a13e'; c.fillRect(x - 0.8, by - q * 1.25 - h * 0.05, 1.6, h * 0.045); c.fillRect(x - 3, by - q * 1.25 - h * 0.035, 6, 1.4); }
    c.fillStyle = '#ece6d8'; c.fillRect(bx, by, bw, bh); c.strokeStyle = 'rgba(60,40,30,0.6)'; c.lineWidth = 1.2; c.strokeRect(bx, by, bw, bh);
    for (let i = 0; i < 5; i++) { const x = bx + bw * (i + 0.5) / 5, q = bw * (i === 2 ? 0.092 : 0.076);
      for (const [yy, alto] of [[by + bh * 0.3, 0], [by + bh * 0.72, bh * 0.28]]) { c.fillStyle = '#d5a63a'; c.beginPath(); c.arc(x, yy, q, PI, 2 * PI); c.fill(); c.strokeStyle = '#8f2f2a'; c.lineWidth = 1.6; c.stroke(); if (alto) { c.fillStyle = '#3a2f2a'; c.fillRect(x - q * 0.55, yy, q * 1.1, alto); c.fillStyle = '#b9b1a2'; c.fillRect(x - q, yy, q * 0.4, alto); c.fillRect(x + q * 0.6, yy, q * 0.4, alto); } } }
    c.fillStyle = '#6a5a34'; for (const k of [-1.5, -0.5, 0.5, 1.5]) c.fillRect(X + k * bw * 0.035 - 2, by + bh * 0.2, 4, bh * 0.1);
    fila(w * 0.05, bx + bw * 0.12, 6, h * 0.36); fila(bx + bw * 0.88, w * 0.95, 6, h * 0.36);
    santo(c, X - w * 0.085, B, h * 0.35, { tunica: '#f3eee0', manto: '#f3eee0', copricapo: 'mitra', barba: true, capo: CAPELLI[2] }); santo(c, X + w * 0.085, B, h * 0.35, { tunica: '#a3262a', manto: '#d9a93a', copricapo: 'corno', verso: -1, barba: true });
    cataletto(X, B - h * 0.17, w * 0.13, '#b3262a');
  } else if (tema === 'venerazione') {
    // il doge e la Signoria davanti al corpo del santo: toghe rosse, l'ermellino, il vescovo; dietro, un portico
    suolo('#8c7b62', 0.06); c.fillStyle = '#cfc4b0'; for (const x of [0.2, 0.36, 0.64, 0.8]) c.fillRect(w * x - 5, h * 0.3, 10, B - h * 0.3);
    c.strokeStyle = '#cfc4b0'; c.lineWidth = 7; for (const x of [0.28, 0.5, 0.72]) { c.beginPath(); c.arc(w * x, h * 0.34, w * (x === 0.5 ? 0.14 : 0.08), PI, 2 * PI); c.stroke(); }
    cataletto(X + w * 0.17, B - h * 0.2, w * 0.2, '#e3d6a8');
    fila(w * 0.1, w * 0.34, 5, h * 0.42, { tunica: '#a3262a', manto: '#8f1f24', verso: w }); santo(c, X - w * 0.07, B, h * 0.46, { tunica: '#d9a93a', manto: '#f1ece0', copricapo: 'corno', barba: true, capo: CAPELLI[2], braccio: 2 });
    santo(c, X + w * 0.03, B, h * 0.44, { tunica: '#f3eee0', manto: '#c9a13e', copricapo: 'mitra', barba: true, capo: CAPELLI[2] }); fila(w * 0.66, w * 0.9, 4, h * 0.42, { verso: 0 });
  } else if (tema === 'giudizio') {
    // il Giudizio: Cristo nella gloria sulle nubi, la Vergine e il Battista, la croce portata dagli angeli; in basso i risorti
    alone(X, h * 0.4, h * 0.42); nuvola(c, X, h * 0.62, w * 0.5, h * 0.11, r); nuvola(c, X - w * 0.2, h * 0.74, w * 0.3, h * 0.08, r, '#e6ddd6'); nuvola(c, X + w * 0.2, h * 0.74, w * 0.3, h * 0.08, r, '#e6ddd6');
    c.fillStyle = '#6a4424'; c.fillRect(X + w * 0.075, h * 0.12, 5, h * 0.48); c.fillRect(X + w * 0.045, h * 0.2, w * 0.065, 5);
    santo(c, X + w * 0.125, h * 0.6, h * 0.3, { tunica: '#e8ddc8', manto: '#c58a8a', ali: '#f3eadb', verso: -1, braccio: 1, aureola: false }); santo(c, X - w * 0.2, h * 0.36, h * 0.24, { tunica: '#e8ddc8', manto: '#8aa6c9', ali: '#f3eadb', aureola: false, braccio: 2 });
    santo(c, X + w * 0.22, h * 0.38, h * 0.24, { tunica: '#e8ddc8', manto: '#d9b56a', ali: '#f3eadb', aureola: false, verso: -1 });
    santo(c, X, h * 0.6, h * 0.46, { tunica: '#f6f2e8', manto: '#f0e6d2', braccio: 1, barba: true }); santo(c, X - w * 0.1, h * 0.66, h * 0.33, { tunica: '#9a3b3b', manto: '#2f4f9f', braccio: 2, capo: '#2f4f9f' }); santo(c, X + w * 0.045, h * 0.67, h * 0.32, { tunica: '#7a5a3a', manto: '#a3262a', verso: -1, barba: true, braccio: 2 });
    suolo('#6f6a58', 0.05); fila(w * 0.1, w * 0.36, 7, h * 0.25, { aureola: false, tunica: '#e9dcc8', manto: '#d9c3a8', braccio: 1 }); fila(w * 0.64, w * 0.9, 7, h * 0.25, { aureola: false, braccio: 1 });
  } else if (tema === 'arrivo') {
    // l'arrivo a Venezia: la nave all'approdo, il corpo portato a terra, il clero e i magistrati che lo accolgono
    c.fillStyle = '#2f5f8f'; c.fillRect(w * 0.5, B - h * 0.12, w * 0.5, h); c.strokeStyle = 'rgba(220,235,245,0.5)'; c.lineWidth = 1; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(w * 0.52, B - h * 0.1 + k * 4); c.quadraticCurveTo(w * 0.7, B - h * 0.13 + k * 4, w * 0.95, B - h * 0.1 + k * 4); c.stroke(); }
    c.fillStyle = '#7a4a2a'; c.beginPath(); c.moveTo(w * 0.55, B - h * 0.3); c.quadraticCurveTo(w * 0.72, B - h * 0.02, w * 0.9, B - h * 0.34); c.lineTo(w * 0.86, B - h * 0.14); c.lineTo(w * 0.6, B - h * 0.12); c.fill(); c.strokeStyle = '#3a2414'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#5a3a22'; c.fillRect(w * 0.725, h * 0.2, 4, h * 0.56); c.fillStyle = '#efe6d0'; c.beginPath(); c.moveTo(w * 0.735, h * 0.22); c.quadraticCurveTo(w * 0.86, h * 0.4, w * 0.735, h * 0.6); c.fill(); c.strokeStyle = 'rgba(90,70,40,0.5)'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#b3262a'; c.fillRect(w * 0.725, h * 0.15, w * 0.045, h * 0.05);
    fila(w * 0.64, w * 0.84, 3, h * 0.28, { y: B - h * 0.2, verso: 0 }); suolo('#8c7b62', 0.05);
    fila(w * 0.08, w * 0.34, 6, h * 0.42, { verso: w }); santo(c, X - w * 0.12, B, h * 0.45, { tunica: '#f3eee0', manto: '#c9a13e', copricapo: 'mitra', barba: true }); cataletto(X - w * 0.01, B - h * 0.24, w * 0.15, '#a3262a'); santo(c, X + w * 0.06, B, h * 0.4, { verso: -1, braccio: 1 });
  } else if (tema === 'trafugamento') {
    // il corpo portato via da Alessandria nascosto in una cesta: i due mercanti col bilanciere, le guardie col turbante che si ritraggono
    suolo('#9a8660', 0.06); c.fillStyle = '#e6dcc6'; c.fillRect(w * 0.1, h * 0.36, w * 0.16, B - h * 0.36); c.strokeStyle = 'rgba(60,40,30,0.5)'; c.lineWidth = 1.2; c.strokeRect(w * 0.1, h * 0.36, w * 0.16, B - h * 0.36);
    c.fillStyle = '#7fa0a8'; c.beginPath(); c.ellipse(w * 0.18, h * 0.36, w * 0.06, h * 0.13, 0, PI, 2 * PI); c.fill(); c.fillStyle = '#3a2f2a'; c.beginPath(); c.arc(w * 0.18, h * 0.66, w * 0.035, PI, 2 * PI); c.fill(); c.fillRect(w * 0.145, h * 0.66, w * 0.07, B - h * 0.66);
    santo(c, X - w * 0.1, B, h * 0.44, { tunica: '#3f6f4a', manto: '#b5651d', barba: true, aureola: false }); santo(c, X + w * 0.05, B, h * 0.44, { tunica: '#8f2f2a', manto: '#274a6a', aureola: false, verso: -1 });
    c.strokeStyle = '#5a3a22'; c.lineWidth = 3; c.beginPath(); c.moveTo(X - w * 0.13, B - h * 0.34); c.lineTo(X + w * 0.08, B - h * 0.34); c.stroke(); c.fillStyle = '#8a6a3a'; c.beginPath(); c.moveTo(X - w * 0.06, B - h * 0.3); c.lineTo(X + w * 0.01, B - h * 0.3); c.lineTo(X - w * 0.005, B - h * 0.16); c.lineTo(X - w * 0.045, B - h * 0.16); c.fill();
    c.strokeStyle = '#3a2414'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(X - w * 0.058, B - h * (0.28 - k * 0.03)); c.lineTo(X + w * 0.008, B - h * (0.28 - k * 0.03)); c.stroke(); } c.fillStyle = '#5f7a45'; c.beginPath(); c.ellipse(X - w * 0.025, B - h * 0.31, w * 0.035, h * 0.03, 0, 0, 2 * PI); c.fill();
    fila(w * 0.64, w * 0.9, 4, h * 0.43, { copricapo: 'turbante', aureola: false, braccio: 1, verso: w, china: 0.1 });
  } else if (tema === 'deposizione') {
    suolo('#7a6a4c', 0.1); c.fillStyle = '#6a4424'; c.fillRect(X - 4, h * 0.14, 8, h * 0.8); c.fillRect(X - h * 0.3, h * 0.24, h * 0.6, 8);
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + w * 0.1, B); c.lineTo(X + w * 0.02, h * 0.26); c.moveTo(X + w * 0.13, B); c.lineTo(X + w * 0.05, h * 0.26); for (let k = 1; k < 7; k++) { c.moveTo(X + w * 0.1 - k * w * 0.0115, B - k * h * 0.095); c.lineTo(X + w * 0.13 - k * w * 0.0115, B - k * h * 0.095); } c.stroke();
    santo(c, X + w * 0.06, h * 0.6, h * 0.34, { tunica: '#8f2f2a', manto: '#c9a13e', verso: -1, barba: true, braccio: 2 }); santo(c, X - w * 0.05, h * 0.78, h * 0.46, { tunica: '#ead9c2', manto: '#f3eee0', china: 0.55, barba: true, braccio: 0 });
    santo(c, X - w * 0.2, B, h * 0.44, { tunica: '#9a3b3b', manto: '#2f4f9f', capo: '#2f4f9f', braccio: 2 }); fila(w * 0.12, w * 0.24, 2, h * 0.4); santo(c, X + w * 0.2, B, h * 0.44, { tunica: '#3f6f4a', manto: '#a3262a', verso: -1, braccio: 1 }); fila(w * 0.74, w * 0.88, 2, h * 0.4);
  } else if (tema === 'limbo') {
    suolo('#5a4a3a', 0.08); c.fillStyle = '#1d2238'; c.beginPath(); c.ellipse(X - w * 0.12, B, w * 0.2, h * 0.5, 0, PI, 2 * PI); c.fill();
    c.strokeStyle = '#7a5a2a'; c.lineWidth = 5; c.beginPath(); c.moveTo(X - w * 0.1, B - 2); c.lineTo(X + w * 0.06, B - h * 0.07); c.moveTo(X - w * 0.08, B - h * 0.08); c.lineTo(X + w * 0.05, B - 2); c.stroke();
    alone(X, h * 0.5, h * 0.36); santo(c, X, B - h * 0.05, h * 0.56, { tunica: '#f6f2e8', manto: '#e9cf7a', verso: -1, braccio: 2, barba: true }); vessillo(X + w * 0.045, B - h * 0.05, h * 0.62);
    santo(c, X - w * 0.13, B, h * 0.3, { tunica: '#b9a184', manto: '#8a7a6a', barba: true, capo: CAPELLI[4], braccio: 1, china: 0.25, aureola: false }); santo(c, X - w * 0.2, B, h * 0.32, { tunica: '#c58a8a', manto: '#9a6a5a', braccio: 1, aureola: false });
    fila(w * 0.62, w * 0.9, 5, h * 0.42, { verso: 0, barba: true });
  } else if (tema === 'resurrezione') {
    suolo('#6f6a4c', 0.07); alone(X, h * 0.42, h * 0.44); c.fillStyle = '#e3cbbf'; c.fillRect(X - w * 0.14, B - h * 0.17, w * 0.28, h * 0.17); c.fillStyle = '#b89a8c'; c.fillRect(X - w * 0.15, B - h * 0.2, w * 0.3, h * 0.04); c.strokeStyle = 'rgba(90,60,50,0.5)'; c.lineWidth = 1; c.strokeRect(X - w * 0.12, B - h * 0.14, w * 0.24, h * 0.11);
    santo(c, X, B - h * 0.2, h * 0.52, { tunica: '#f6f2e8', manto: '#f3e2a8', braccio: 1, barba: true }); vessillo(X - w * 0.05, B - h * 0.24, h * 0.56);
    santo(c, X - w * 0.24, B, h * 0.4, { tunica: '#f3eee0', manto: '#f3eee0', ali: '#f6efe2', braccio: 2 });
    for (const s of [-1, 1]) santo(c, X + s * w * 0.16, B - h * 0.03, h * 0.34, { tunica: '#7f8790', manto: s < 0 ? '#8f2f2a' : '#3f6f4a', copricapo: 'elmo', aureola: false, china: s * 1.25, verso: s });
    fila(w * 0.72, w * 0.88, 2, h * 0.4, { verso: 0 });
  } else {
    // l'Ascensione: Cristo fra due angeli sulle nubi; sotto la Vergine e gli apostoli che guardano in alto
    suolo('#5f7a45', 0.07); alone(X, h * 0.3, h * 0.3); nuvola(c, X, h * 0.44, w * 0.3, h * 0.09, r); santo(c, X, h * 0.44, h * 0.38, { tunica: '#f6f2e8', manto: '#3a5a9a', braccio: 1, barba: true });
    for (const s of [-1, 1]) { santo(c, X + s * w * 0.14, h * 0.4, h * 0.24, { tunica: '#f3eee0', manto: '#d9b56a', ali: '#f6efe2', verso: -s, braccio: 2, aureola: false }); c.fillStyle = '#5a3a22'; c.fillRect(X + s * w * 0.43 - 2, B - h * 0.26, 4, h * 0.26); disco(c, X + s * w * 0.43, B - h * 0.32, h * 0.09, '#3f6f3a'); disco(c, X + s * w * 0.41, B - h * 0.27, h * 0.06, '#4f7f4a'); }
    fila(w * 0.14, w * 0.44, 6, h * 0.38, { braccio: 1 }); fila(w * 0.56, w * 0.86, 6, h * 0.38, { braccio: 1 }); santo(c, X, B, h * 0.4, { tunica: '#9a3b3b', manto: '#2f4f9f', capo: '#2f4f9f', braccio: 1 });
  }
  tessere(c, w, h, r);
  // la cornice: la fascia rossa con le perle, il filo d'oro
  if (!perle) return; /* nelle conche la cornice, vista di scorcio, verrebbe a denti: lì il mosaico arriva fino alla ghiera */
  c.strokeStyle = '#7a2e22'; c.lineWidth = h * 0.045; c.beginPath(); c.arc(X, h, h * 0.977, PI, 2 * PI); c.stroke(); c.strokeStyle = '#f0e2b0'; c.lineWidth = 1.6; c.beginPath(); c.arc(X, h, h * 0.952, PI, 2 * PI); c.stroke();
  for (let k = 1; k < 40; k++) { const a = PI + k * PI / 40; disco(c, X + Math.cos(a) * h * 0.977, h + Math.sin(a) * h * 0.977, h * 0.011, k % 2 ? '#f3ecd6' : '#3f6f8a'); }
}
// le lastre di marmo di un fondo: a strisce verticali venate, ognuna con la sua tinta
function lastre(c, w, h, r, n, TINTE) {
  for (let i = 0; i < n; i++) { const x = i * w / n; c.fillStyle = TINTE[(i * 2 + ((r() * 2) | 0)) % TINTE.length]; c.fillRect(x, 0, w / n + 1, h);
    c.save(); c.beginPath(); c.rect(x, 0, w / n, h); c.clip(); for (let v = 0; v < 9; v++) { const y0 = r() * h * 1.3, g = 96 + r() * 50; c.strokeStyle = `rgba(${g | 0},${(g + 4) | 0},${(g + 12) | 0},${0.1 + r() * 0.22})`; c.lineWidth = 0.8 + r() * 2.6; c.beginPath(); c.moveTo(x - 4, y0); c.bezierCurveTo(x + w / n * 0.3, y0 - 20 - r() * 30, x + w / n * 0.7, y0 - 30 - r() * 40, x + w / n + 4, y0 - 60 - r() * 30); c.stroke(); }
    c.restore(); c.strokeStyle = 'rgba(86,80,74,0.55)'; c.lineWidth = 1.4; c.strokeRect(x, 0, w / n, h); }
}
// una fascia scolpita lungo un arco: tralci a volute, in chiaro sul fondo in ombra
function arcoScolpito(c, X, Y, r0, r1, tinta, ombra) {
  c.strokeStyle = tinta; c.lineWidth = r1 - r0; c.beginPath(); c.arc(X, Y, (r0 + r1) / 2, PI, 2 * PI); c.stroke();
  const n = Math.max(6, Math.round(PI * (r0 + r1) / 2 / (r1 - r0) / 1.1)), q = (r1 - r0) * 0.3;
  for (let k = 0; k < n; k++) { const a = PI + (k + 0.5) * PI / n, x = X + Math.cos(a) * (r0 + r1) / 2, y = Y + Math.sin(a) * (r0 + r1) / 2; c.strokeStyle = ombra; c.lineWidth = Math.max(1, q * 0.45); c.beginPath(); c.arc(x, y, q, a, a + 4.6); c.stroke(); disco(c, x + Math.cos(a + 0.8) * q * 0.2, y + Math.sin(a + 0.8) * q * 0.2, q * 0.3, ombra); }
  c.strokeStyle = ombra; c.lineWidth = 1; for (const q2 of [r0, r1]) { c.beginPath(); c.arc(X, Y, q2, PI, 2 * PI); c.stroke(); }
}
// i battenti di bronzo di una porta: la griglia fitta a squame, le borchie, i due battenti, la patina verde
function battenti(c, x, y, w, h, r) {
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#3f4f43'); g.addColorStop(0.5, '#33423a'); g.addColorStop(1, '#2a3630'); c.fillStyle = g; c.fillRect(x, y, w, h);
  const n = Math.max(6, Math.round(w / 7)), m = Math.round(h / (w / n)), l = w / n, a = h / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const px = x + i * l, py = y + j * a; c.fillStyle = `rgba(${r() < 0.5 ? '120,150,120' : '20,26,22'},${0.1 + r() * 0.16})`; c.fillRect(px + 1, py + 1, l - 2, a - 2);
    c.strokeStyle = 'rgba(16,22,18,0.75)'; c.lineWidth = 1; c.beginPath(); c.arc(px + l / 2, py + a, l / 2 - 0.5, PI, 2 * PI); c.stroke(); c.fillStyle = 'rgba(190,170,110,0.55)'; c.fillRect(px + l / 2 - 0.7, py + a * 0.45, 1.4, 1.4); }
  c.strokeStyle = '#8a7a4c'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2); c.fillStyle = '#141a16'; c.fillRect(x + w / 2 - 1.2, y, 2.4, h); c.fillStyle = 'rgba(160,140,90,0.8)'; c.fillRect(x + w / 2 - 3.5, y, 1, h); c.fillRect(x + w / 2 + 2.5, y, 1, h);
  for (let k = 1; k < 4; k++) { c.fillStyle = 'rgba(160,140,90,0.7)'; c.fillRect(x + 2, y + k * h / 4 - 1, w - 4, 2); }
}
// La parte bassa di un portale, proiettata sul fondo della nicchia: le lastre di marmo, la porta di bronzo nella sua cornice, e sopra la porta
// il sopraluce. tipo 'A': l'arco inflesso col mosaico d'oro e le finestrelle a grata (primo e quinto portale); 'B': la finestra gotica traforata
// (secondo e quarto); 'C': il portale maggiore, con le tre ghiere scolpite attorno alla lunetta. La tela vale tutta la larghezza della nicchia per YS metri
function porta(c, w, h, tipo, largo) {
  const r = casuale(tipo === 'C' ? 41 : tipo === 'A' ? 43 : 47), m = w / largo, X = w / 2, MARM = ['#dcd5c9', '#cbb9ae', '#b9c4b6', '#e6e0d5', '#c3b7aa', '#d0c2c6', '#e2d9c6'];
  lastre(c, w, h, r, tipo === 'C' ? 13 : 9, MARM);
  // la fascia all'altezza della mensola delle colonne
  const yMens = h - 3.5 * m; c.fillStyle = '#efe9dc'; c.fillRect(0, yMens, w, 0.3 * m); c.fillStyle = 'rgba(70,60,50,0.4)'; c.fillRect(0, yMens + 0.3 * m, w, 2);
  if (tipo === 'C') {
    const pw = 2.6 * m, ph = 3.25 * m, y0 = h - ph, R = [1.32, 1.62, 1.8, 2.15, 2.3, 2.62].map(q => q * m);
    c.fillStyle = '#efe9dc'; c.beginPath(); c.arc(X, y0, R[5] + 3, PI, 2 * PI); c.fill(); c.fillRect(X - R[5] - 3, y0, 2 * R[5] + 6, ph);
    arcoScolpito(c, X, y0, R[4], R[5], '#d9c79a', 'rgba(96,70,30,0.6)'); c.strokeStyle = '#f3eee2'; c.lineWidth = R[4] - R[3]; c.beginPath(); c.arc(X, y0, (R[3] + R[4]) / 2, PI, 2 * PI); c.stroke();
    arcoScolpito(c, X, y0, R[2], R[3], '#cdb98a', 'rgba(96,70,30,0.6)'); c.strokeStyle = '#f3eee2'; c.lineWidth = R[2] - R[1]; c.beginPath(); c.arc(X, y0, (R[1] + R[2]) / 2, PI, 2 * PI); c.stroke();
    arcoScolpito(c, X, y0, R[0], R[1], '#d5bf8c', 'rgba(96,70,30,0.6)');
    // gli stipiti di marmo sotto le ghiere e la lunetta sopra la porta, con le formelle
    for (const s of [-1, 1]) { c.fillStyle = '#d9cdb6'; c.fillRect(X + s * (R[5] + R[0]) / 2 - (R[5] - R[0]) / 2, y0, R[5] - R[0], ph); c.strokeStyle = 'rgba(86,80,74,0.5)'; c.lineWidth = 1; for (const q of [R[0], R[2], R[3], R[5]]) { c.beginPath(); c.moveTo(X + s * q, y0); c.lineTo(X + s * q, h); c.stroke(); } }
    c.fillStyle = '#c9b27a'; c.beginPath(); c.arc(X, y0, R[0], PI, 2 * PI); c.fill(); for (const [dx, lw] of [[-0.62, 0.34], [0, 0.5], [0.62, 0.34]]) { c.fillStyle = '#efe6cf'; c.fillRect(X + (dx - lw / 2) * m, y0 - 0.86 * m, lw * m, 0.66 * m); c.strokeStyle = 'rgba(96,70,30,0.6)'; c.lineWidth = 1; c.strokeRect(X + (dx - lw / 2) * m, y0 - 0.86 * m, lw * m, 0.66 * m); }
    santo(c, X, y0 - 0.22 * m, 0.6 * m, { mono: ['#f6f0de', 'rgba(96,70,30,0.7)'] }); for (const s of [-1, 1]) { c.fillStyle = 'rgba(60,44,20,0.7)'; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) c.fillRect(X + s * 0.62 * m - 0.12 * m + i * 0.09 * m, y0 - 0.78 * m + j * 0.13 * m, 0.05 * m, 0.08 * m); }
    c.fillStyle = '#efe9dc'; c.fillRect(X - pw / 2 - 0.14 * m, y0 - 0.1 * m, pw + 0.28 * m, 0.2 * m); c.fillStyle = 'rgba(70,60,50,0.45)'; c.fillRect(X - pw / 2 - 0.14 * m, y0 + 0.1 * m, pw + 0.28 * m, 1.5);
    battenti(c, X - pw / 2, y0 + 0.1 * m, pw, ph - 0.1 * m, r);
  } else {
    const pw = 1.9 * m, ph = 3.0 * m, y0 = h - ph, yb = yMens - 0.12 * m, yt = h - 5.72 * m;
    // la cornice della porta e l'architrave
    c.fillStyle = '#efe9dc'; c.fillRect(X - pw / 2 - 0.3 * m, y0 - 0.34 * m, pw + 0.6 * m, ph + 0.34 * m); c.strokeStyle = 'rgba(86,80,74,0.6)'; c.lineWidth = 1.2; c.strokeRect(X - pw / 2 - 0.3 * m, y0 - 0.34 * m, pw + 0.6 * m, ph + 0.34 * m);
    c.fillStyle = '#d6c9ae'; c.fillRect(X - pw / 2 - 0.1 * m, y0 - 0.12 * m, pw + 0.2 * m, 0.12 * m); battenti(c, X - pw / 2, y0, pw, ph, r);
    if (tipo === 'A') {
      // il campo d'oro sotto l'arco inflesso, le cinque finestrelle a grata e i tondi
      const hw = 1.72 * m, punta = yt, spalla = yb - 1.25 * m, campo = new Path2D(); campo.moveTo(X - hw, yb); campo.lineTo(X - hw, spalla); campo.bezierCurveTo(X - hw, spalla - 0.55 * m, X - 0.5 * m, spalla - 0.5 * m, X, punta); campo.bezierCurveTo(X + 0.5 * m, spalla - 0.5 * m, X + hw, spalla - 0.55 * m, X + hw, spalla); campo.lineTo(X + hw, yb); campo.closePath();
      c.fillStyle = '#d5a63a'; c.fill(campo); c.save(); c.clip(campo); for (let k = 0; k < 500; k++) { c.fillStyle = r() < 0.5 ? 'rgba(255,238,165,0.3)' : 'rgba(104,66,10,0.25)'; c.fillRect(X - hw + r() * 2 * hw, yt + r() * (yb - yt), 2.5, 2.5); }
      for (let i = 0; i < 5; i++) { const x = X + (i - 2) * 0.62 * m, lw = 0.4 * m, la = (i === 2 ? 0.95 : 0.8) * m; c.fillStyle = '#efe6cf'; c.fillRect(x - lw / 2 - 2, yb - la - 2 - lw / 2, lw + 4, la + lw / 2 + 2); c.fillStyle = '#2a2622'; c.beginPath(); c.arc(x, yb - la, lw / 2, PI, 2 * PI); c.fill(); c.fillRect(x - lw / 2, yb - la, lw, la);
        c.strokeStyle = 'rgba(214,190,130,0.75)'; c.lineWidth = 0.9; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x - lw / 2 + k * lw / 4, yb - la - lw / 2); c.lineTo(x - lw / 2 + k * lw / 4, yb); c.stroke(); } for (let k = 1; k < 7; k++) { c.beginPath(); c.moveTo(x - lw / 2, yb - k * la / 7); c.lineTo(x + lw / 2, yb - k * la / 7); c.stroke(); } }
      for (const [dx, dy, tn] of [[-0.62, 1.42, '#3f6f8a'], [0.62, 1.42, '#3f6f8a'], [0, 1.62, '#8f2f2a'], [-1.2, 1.2, '#8f2f2a'], [1.2, 1.2, '#8f2f2a']]) { disco(c, X + dx * m, yb - dy * m, 0.17 * m, '#f3ecd6'); disco(c, X + dx * m, yb - dy * m, 0.12 * m, tn); }
      c.restore(); c.strokeStyle = '#f1ebdc'; c.lineWidth = 0.14 * m; c.stroke(campo); c.strokeStyle = 'rgba(90,70,40,0.6)'; c.lineWidth = 1; c.stroke(campo);
    } else {
      // il riquadro d'oro e la finestra gotica: due luci a sesto acuto, i tondi quadrilobati, il traforo color cotto
      const hw = 1.5 * m; c.fillStyle = '#cfa540'; c.fillRect(X - hw, yt, 2 * hw, yb - yt); for (let k = 0; k < 400; k++) { c.fillStyle = r() < 0.5 ? 'rgba(255,238,165,0.3)' : 'rgba(104,66,10,0.25)'; c.fillRect(X - hw + r() * 2 * hw, yt + r() * (yb - yt), 2.5, 2.5); }
      c.strokeStyle = '#efe6cf'; c.lineWidth = 0.1 * m; c.strokeRect(X - hw, yt, 2 * hw, yb - yt);
      const fw = 1.05 * m, fy = yb - 1.1 * m, fin = new Path2D(); fin.moveTo(X - fw, yb - 0.08 * m); fin.lineTo(X - fw, fy); fin.quadraticCurveTo(X - fw, fy - 0.85 * m, X, fy - 1.05 * m); fin.quadraticCurveTo(X + fw, fy - 0.85 * m, X + fw, fy); fin.lineTo(X + fw, yb - 0.08 * m); fin.closePath();
      c.fillStyle = '#231f1c'; c.fill(fin); c.save(); c.clip(fin); c.strokeStyle = 'rgba(190,170,120,0.5)'; c.lineWidth = 0.8; for (let k = -12; k < 12; k++) { c.beginPath(); c.moveTo(X + k * 0.2 * m, yt); c.lineTo(X + k * 0.2 * m, yb); c.stroke(); } for (let k = 0; k < 14; k++) { c.beginPath(); c.moveTo(X - fw, yb - k * 0.2 * m); c.lineTo(X + fw, yb - k * 0.2 * m); c.stroke(); }
      const COTTO = '#c9764a'; c.strokeStyle = COTTO; c.lineWidth = 0.09 * m; c.beginPath(); c.moveTo(X, yb); c.lineTo(X, fy - 0.1 * m); for (const s of [-1, 1]) { c.moveTo(X + s * fw, fy); c.quadraticCurveTo(X + s * fw * 0.5, fy - 0.62 * m, X, fy + 0.05 * m); } c.stroke();
      for (const [dx, dy, q] of [[-0.5, 0.42, 0.25], [0.5, 0.42, 0.25], [0, 0.78, 0.2]]) { c.beginPath(); c.arc(X + dx * m, fy - dy * m, q * m, 0, 2 * PI); c.stroke(); c.lineWidth = 0.05 * m; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(X + dx * m + Math.cos(k * PI / 2) * q * m * 0.45, fy - dy * m + Math.sin(k * PI / 2) * q * m * 0.45, q * m * 0.4, 0, 2 * PI); c.stroke(); } c.lineWidth = 0.09 * m; }
      c.restore(); c.strokeStyle = COTTO; c.lineWidth = 0.12 * m; c.stroke(fin); c.strokeStyle = '#f1ebdc'; c.lineWidth = 0.05 * m; c.stroke(fin);
    }
  }
  // l'ombra della nicchia: più buio verso l'alto e ai lati
  const om = c.createLinearGradient(0, 0, 0, h); om.addColorStop(0, 'rgba(30,22,16,0.34)'); om.addColorStop(0.5, 'rgba(30,22,16,0.1)'); om.addColorStop(1, 'rgba(30,22,16,0)'); c.fillStyle = om; c.fillRect(0, 0, w, h);
}
function romano(n) { return 'X'.repeat((n / 10) | 0) + ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'VIIII'][n % 10]; }
// il quadrante della Torre dell'Orologio: le ventiquattro ore sul marmo, lo zodiaco d'oro sull'azzurro, il cielo stellato con la terra e la luna,
// la lancetta col sole; agli angoli i quattro occhi tondi
function quadrante(c, s) {
  const X = s / 2, r = casuale(77), ORO = '#cfa13a', R = s * 0.485;
  c.fillStyle = '#e4ded2'; c.fillRect(0, 0, s, s); c.strokeStyle = 'rgba(120,112,104,0.5)'; c.lineWidth = 3; c.strokeRect(4, 4, s - 8, s - 8);
  for (const [a, b] of [[0.085, 0.085], [0.915, 0.085], [0.085, 0.915], [0.915, 0.915]]) { disco(c, a * s, b * s, s * 0.066, '#f3efe6'); disco(c, a * s, b * s, s * 0.06, '#a9a08c'); disco(c, a * s, b * s, s * 0.048, '#16285e'); for (let k = 0; k < 5; k++) stella(c, a * s + (r() - 0.5) * s * 0.06, b * s + (r() - 0.5) * s * 0.06, 2, '#f0cf6a'); }
  disco(c, X, X, R + 4, '#b9b1a2'); disco(c, X, X, R, ORO); disco(c, X, X, R * 0.972, '#f3efe6');
  c.fillStyle = '#2a2420'; c.font = `bold ${Math.round(s * 0.036)}px Georgia, 'Times New Roman', serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 1; i <= 24; i++) { const a = i / 24 * 2 * PI; c.save(); c.translate(X + Math.cos(a) * R * 0.88, X + Math.sin(a) * R * 0.88); c.rotate(a + PI / 2); c.fillText(romano(i), 0, 0); c.restore();
    c.strokeStyle = 'rgba(60,52,44,0.6)'; c.lineWidth = 1.2; const b = (i + 0.5) / 24 * 2 * PI; c.beginPath(); c.moveTo(X + Math.cos(b) * R * 0.8, X + Math.sin(b) * R * 0.8); c.lineTo(X + Math.cos(b) * R * 0.965, X + Math.sin(b) * R * 0.965); c.stroke(); }
  disco(c, X, X, R * 0.8, ORO); disco(c, X, X, R * 0.775, '#1c3477');
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * PI, x = X + Math.cos(a) * R * 0.645, y = X + Math.sin(a) * R * 0.645, q = s * 0.032;
    c.strokeStyle = ORO; c.lineWidth = 2; c.beginPath(); c.moveTo(X + Math.cos(a - PI / 12) * R * 0.53, X + Math.sin(a - PI / 12) * R * 0.53); c.lineTo(X + Math.cos(a - PI / 12) * R * 0.775, X + Math.sin(a - PI / 12) * R * 0.775); c.stroke();
    // una figura dello zodiaco: il corpo, il capo, le zampe o le pinne, in oro
    c.save(); c.translate(x, y); c.rotate(a + PI / 2); c.fillStyle = '#e9c45c'; c.beginPath(); c.ellipse(0, 0, q * (0.85 + (i % 3) * 0.2), q * 0.55, (i % 2 ? 0.3 : -0.25), 0, 2 * PI); c.fill(); disco(c, -q * 0.95, -q * 0.4, q * 0.36, '#e9c45c');
    c.strokeStyle = '#e9c45c'; c.lineWidth = q * 0.2; c.beginPath(); for (const k of [-0.5, 0, 0.5]) { c.moveTo(k * q, q * 0.3); c.lineTo(k * q - q * 0.15, q * (i % 4 === 1 ? 0.5 : 0.95)); } c.moveTo(q * 0.8, -q * 0.1); c.quadraticCurveTo(q * 1.5, -q * 0.7, q * 1.2, -q * 0.95); c.stroke(); c.restore();
    for (let k = 0; k < 4; k++) stella(c, x + (r() - 0.5) * q * 3.6, y + (r() - 0.5) * q * 3.6, 2.4, '#f3df9a'); }
  disco(c, X, X, R * 0.53, ORO); disco(c, X, X, R * 0.51, '#16285e');
  for (let i = 0; i < 60; i++) { const a = r() * 2 * PI, d = Math.sqrt(r()) * R * 0.48; stella(c, X + Math.cos(a) * d, X + Math.sin(a) * d, 2 + r() * 2.6, '#f0cf6a'); }
  disco(c, X, X, R * 0.11, ORO); disco(c, X, X, R * 0.085, '#3f6f8a'); disco(c, X - R * 0.02, X - R * 0.02, R * 0.04, '#5f8f5a'); disco(c, X + R * 0.25, X - R * 0.13, R * 0.075, '#e9e2c8'); c.fillStyle = '#1b1d2a'; c.beginPath(); c.arc(X + R * 0.25, X - R * 0.13, R * 0.075, -PI / 2, PI / 2); c.fill();
  const al = -0.82 * PI; c.strokeStyle = '#e2b343'; c.lineWidth = s * 0.012; c.beginPath(); c.moveTo(X - Math.cos(al) * R * 0.2, X - Math.sin(al) * R * 0.2); c.lineTo(X + Math.cos(al) * R * 0.92, X + Math.sin(al) * R * 0.92); c.stroke();
  for (let k = 0; k < 12; k++) { const a = k * PI / 6; c.strokeStyle = '#f1c64e'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + Math.cos(al) * R * 0.66, X + Math.sin(al) * R * 0.66); c.lineTo(X + Math.cos(al) * R * 0.66 + Math.cos(a) * s * 0.052, X + Math.sin(al) * R * 0.66 + Math.sin(a) * s * 0.052); c.stroke(); }
  disco(c, X + Math.cos(al) * R * 0.66, X + Math.sin(al) * R * 0.66, s * 0.03, '#f7dc7a');
}
// Il leone alato di San Marco che cammina verso sinistra, col libro aperto sotto la zampa e l'aureola: (x, y) il mezzo del corpo, s la lunghezza
function leoneMarciano(c, x, y, s, corpo, ombra, luce) {
  c.save(); c.translate(x, y); c.scale(s / 1.5, s / 1.5); c.lineCap = 'round'; c.lineJoin = 'round';
  const sagoma = corpo === ombra, px = Math.abs(c.getTransform().a); /* la sagoma sola serve da ombra portata ai rilievi di pietra */
  const rilievo = si => { c.shadowColor = si && !sagoma ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0)'; c.shadowBlur = si ? 0.03 * px : 0; c.shadowOffsetX = si ? 0.012 * px : 0; c.shadowOffsetY = si ? 0.02 * px : 0; };
  // un arto: una spezzata grossa col suo contorno
  const arto = (P, l, tinta = corpo) => { const via = () => { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]); };
    rilievo(true); c.strokeStyle = ombra; c.lineWidth = l + 0.03; via(); c.stroke(); rilievo(false); c.strokeStyle = tinta; c.lineWidth = l; via(); c.stroke();
    if (!sagoma) { c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = l * 0.3; c.beginPath(); c.moveTo(P[0][0] - l * 0.2, P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0] - l * 0.2, P[i][1]); c.stroke(); } };
  const zampone = (px0, py0, verso = -1) => { rilievo(false); c.fillStyle = corpo; c.strokeStyle = ombra; c.lineWidth = 0.014; c.beginPath(); c.ellipse(px0 + verso * 0.035, py0, 0.085, 0.05, 0, 0, 2 * PI); c.fill(); c.stroke();
    if (!sagoma) for (const d of [0.02, 0.06]) { c.beginPath(); c.moveTo(px0 + verso * d, py0 - 0.02); c.lineTo(px0 + verso * (d + 0.015), py0 + 0.045); c.stroke(); } };
  // una penna: dalla radice alla punta, larga in mezzo
  const penna = (ax, ay, bx, by, l) => { const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d * l, ny = dx / d * l;
    c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(ax + dx * 0.5 + nx, ay + dy * 0.5 + ny, bx, by); c.quadraticCurveTo(ax + dx * 0.55 - nx, ay + dy * 0.55 - ny, ax, ay); c.closePath(); c.fill(); c.stroke();
    if (!sagoma) { c.save(); c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 0.008; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + dx * 0.9, ay + dy * 0.9); c.stroke(); c.restore(); } };
  // l'ala: l'osso che sale e piega all'indietro, le remiganti a ventaglio, due file di copritrici a scaglie
  const ala = (ox, oy, k, tinta) => { const osso = t => [ox + (0.1 * t + 0.5 * t * t) * k, oy - (0.56 * t + 0.08 * t * t) * k];
    c.fillStyle = tinta; c.strokeStyle = ombra; c.lineWidth = 0.012; rilievo(true);
    for (let i = 7; i >= 0; i--) { const t = 0.16 + i * 0.12, [ax, ay] = osso(t), a = 1.25 - t * 1.0, lung = (0.3 + t * 0.26) * k; penna(ax, ay, ax + Math.cos(a) * lung, ay + Math.sin(a) * lung, 0.085 * k); }
    rilievo(false);
    for (const [fila, lung, n] of [[0.6, 0.2, 9], [0.3, 0.13, 10]]) for (let i = n - 1; i >= 0; i--) { const t = 0.08 + i * 0.86 / n, [ax, ay] = osso(t), a = 1.3 - t * 0.95; penna(ax, ay, ax + Math.cos(a) * lung * k * (0.7 + t * 0.5) * (fila + 0.5), ay + Math.sin(a) * lung * k * (0.7 + t * 0.5) * (fila + 0.5), 0.06 * k); }
    c.strokeStyle = ombra; c.lineWidth = 0.075 * k; c.beginPath(); for (let i = 0; i <= 10; i++) { const [ax, ay] = osso(i / 10); i ? c.lineTo(ax, ay) : c.moveTo(ax, ay); } c.stroke();
    c.strokeStyle = tinta; c.lineWidth = 0.05 * k; c.stroke(); };
  // l'aureola, dietro a tutto
  if (luce) { c.fillStyle = 'rgba(255,236,150,0.22)'; c.beginPath(); c.arc(-0.5, -0.24, 0.3, 0, 2 * PI); c.fill(); c.strokeStyle = luce; c.lineWidth = 0.03; c.stroke(); c.strokeStyle = ombra; c.lineWidth = 0.008; c.beginPath(); c.arc(-0.5, -0.24, 0.27, 0, 2 * PI); c.stroke(); }
  // l'ala lontana, più in ombra; la coda levata sopra la groppa col fiocco
  c.save(); c.globalAlpha = sagoma ? 1 : 0.8; ala(0.02, -0.16, 0.82, sagoma ? corpo : ombra); c.restore();
  arto([[0.56, -0.1], [0.78, -0.16], [0.9, -0.36], [0.82, -0.56], [0.66, -0.52]], 0.05);
  c.fillStyle = corpo; c.strokeStyle = ombra; c.lineWidth = 0.012; penna(0.68, -0.5, 0.52, -0.62, 0.05); penna(0.68, -0.5, 0.56, -0.44, 0.04);
  // le zampe lontane, il tronco, le zampe vicine
  arto([[0.36, 0.05], [0.3, 0.3], [0.36, 0.5]], 0.1, sagoma ? corpo : ombra); zampone(0.34, 0.5); arto([[-0.3, 0.08], [-0.52, 0.16], [-0.66, 0.14]], 0.095, sagoma ? corpo : ombra);
  const tronco = () => { c.beginPath(); c.moveTo(-0.46, -0.12); c.bezierCurveTo(-0.2, -0.27, 0.25, -0.24, 0.5, -0.22); c.bezierCurveTo(0.7, -0.2, 0.72, 0.08, 0.58, 0.2); c.bezierCurveTo(0.4, 0.1, 0.1, 0.13, -0.12, 0.21); c.bezierCurveTo(-0.3, 0.27, -0.48, 0.2, -0.52, 0.04); c.closePath(); };
  rilievo(true); c.fillStyle = corpo; tronco(); c.fill(); rilievo(false); c.strokeStyle = ombra; c.lineWidth = 0.016; c.stroke();
  if (!sagoma) { c.save(); tronco(); c.clip(); const g = c.createLinearGradient(0, -0.26, 0, 0.26); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.34)'); c.fillStyle = g; c.fillRect(-0.6, -0.3, 1.4, 0.6);
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 0.012; for (const k of [0, 1, 2]) { c.beginPath(); c.arc(0.02 + k * 0.1, 0.02, 0.26, -0.5, 0.5); c.stroke(); } c.beginPath(); c.arc(0.3, 0.0, 0.26, 0.9, 2.4, true); c.stroke(); c.restore(); }
  arto([[0.5, -0.02], [0.64, 0.26], [0.52, 0.5]], 0.125); zampone(0.5, 0.5); arto([[-0.3, 0.06], [-0.34, 0.3], [-0.3, 0.5]], 0.11); zampone(-0.3, 0.5);
  // l'ala vicina
  ala(-0.2, -0.16, 1, corpo);
  // la criniera a ciocche, in tre giri
  rilievo(true); c.fillStyle = sagoma ? corpo : ombra; c.beginPath(); c.ellipse(-0.36, -0.12, 0.27, 0.3, -0.2, 0, 2 * PI); c.fill(); rilievo(false);
  if (!sagoma) for (const [rg, n] of [[0.25, 13], [0.17, 10], [0.09, 6]]) for (let k = 0; k < n; k++) { const a = k / n * 2 * PI + rg * 9, cx = -0.36 + Math.cos(a) * rg * 0.95, cy = -0.12 + Math.sin(a) * rg * 1.08;
    c.fillStyle = corpo; c.strokeStyle = ombra; c.lineWidth = 0.01; c.beginPath(); c.arc(cx, cy, 0.062, a - 1.9, a + 1.3); c.quadraticCurveTo(cx + Math.cos(a + 0.6) * 0.11, cy + Math.sin(a + 0.6) * 0.11, cx + Math.cos(a - 1.9) * 0.062, cy + Math.sin(a - 1.9) * 0.062); c.fill(); c.stroke(); }
  // la testa di tre quarti: le orecchie, il volto, il muso, gli occhi, il naso, la bocca
  c.fillStyle = corpo; c.strokeStyle = ombra; c.lineWidth = 0.014; for (const ex of [-0.62, -0.4]) { c.beginPath(); c.ellipse(ex, -0.39, 0.05, 0.06, 0, 0, 2 * PI); c.fill(); c.stroke(); }
  rilievo(true); c.beginPath(); c.ellipse(-0.5, -0.24, 0.165, 0.175, 0, 0, 2 * PI); c.fill(); rilievo(false); c.stroke();
  c.beginPath(); c.ellipse(-0.56, -0.14, 0.1, 0.085, 0, 0, 2 * PI); c.fill(); c.stroke();
  if (!sagoma) { const g = c.createRadialGradient(-0.54, -0.3, 0.02, -0.5, -0.24, 0.2); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0.12)'); c.fillStyle = g; c.beginPath(); c.ellipse(-0.5, -0.24, 0.16, 0.17, 0, 0, 2 * PI); c.fill();
    c.fillStyle = '#2a2018'; for (const ex of [-0.585, -0.47]) { c.beginPath(); c.ellipse(ex, -0.27, 0.022, 0.016, 0, 0, 2 * PI); c.fill(); } c.strokeStyle = ombra; c.lineWidth = 0.012; for (const ex of [-0.585, -0.47]) { c.beginPath(); c.arc(ex, -0.275, 0.04, PI * 1.15, PI * 1.85); c.stroke(); }
    c.fillStyle = '#3a2a1c'; c.beginPath(); c.moveTo(-0.61, -0.17); c.lineTo(-0.54, -0.17); c.lineTo(-0.575, -0.13); c.closePath(); c.fill();
    c.strokeStyle = '#3a2a1c'; c.lineWidth = 0.011; c.beginPath(); c.moveTo(-0.575, -0.13); c.lineTo(-0.575, -0.1); c.moveTo(-0.63, -0.085); c.quadraticCurveTo(-0.6, -0.075, -0.575, -0.1); c.quadraticCurveTo(-0.55, -0.075, -0.51, -0.085); c.stroke(); }
  // il libro aperto sotto la zampa: le due pagine, la piega, le righe
  rilievo(true); c.fillStyle = sagoma ? corpo : '#fbf6e6'; c.beginPath(); c.moveTo(-0.9, 0.2); c.quadraticCurveTo(-0.8, 0.16, -0.71, 0.22); c.quadraticCurveTo(-0.62, 0.16, -0.52, 0.2); c.lineTo(-0.52, 0.47); c.quadraticCurveTo(-0.62, 0.43, -0.71, 0.49); c.quadraticCurveTo(-0.8, 0.43, -0.9, 0.47); c.closePath(); c.fill(); rilievo(false); c.strokeStyle = ombra; c.lineWidth = 0.014; c.stroke();
  if (!sagoma) { c.beginPath(); c.moveTo(-0.71, 0.22); c.lineTo(-0.71, 0.49); c.stroke(); c.strokeStyle = 'rgba(60,44,28,0.75)'; c.lineWidth = 0.011; c.beginPath(); for (let k = 0; k < 5; k++) { c.moveTo(-0.87, 0.255 + k * 0.04); c.lineTo(-0.74, 0.27 + k * 0.04); c.moveTo(-0.68, 0.27 + k * 0.04); c.lineTo(-0.55, 0.255 + k * 0.04); } c.stroke(); }
  arto([[-0.4, 0.04], [-0.6, 0.16], [-0.7, 0.17]], 0.1); zampone(-0.7, 0.18);
  c.restore();
}
// il timpano del coronamento: il campo azzurro a tessere seminato di stelle d'oro in file sfalsate e, in mezzo, il leone d'oro in rilievo
function timpano(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a66cc'); g.addColorStop(1, '#27489f'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = casuale(5); for (let k = 0; k < 5200; k++) { c.fillStyle = r() < 0.5 ? 'rgba(104,146,226,0.2)' : 'rgba(8,18,60,0.2)'; c.fillRect(r() * w, r() * h, 2, 2); }
  c.fillStyle = 'rgba(8,16,50,0.16)'; for (let q = 0; q < h; q += 2.5) c.fillRect(0, q, w, 0.5); for (let q = 0; q < w; q += 2.5) c.fillRect(q, 0, 0.5, h);
  const passo = w / 15; for (let j = 0; j * passo * 0.8 < h + passo; j++) for (let i = -1; i < 16; i++) { const sx = (i + (j % 2) * 0.5) * passo + passo * 0.25, sy = j * passo * 0.8 + passo * 0.3;
    if (Math.hypot((sx - w * 0.5) / 1.35, sy - h * 0.58) < w * 0.15) continue;
    stella(c, sx + 0.6, sy + 0.8, passo * 0.2, 'rgba(6,14,48,0.5)'); stella(c, sx, sy, passo * 0.2, '#e9c45c'); stella(c, sx - 0.3, sy - 0.3, passo * 0.1, '#fbe9a2'); }
  leoneMarciano(c, w * 0.515, h * 0.6, w * 0.33, '#e8c356', '#8a6418', '#f8e492');
  // la mensola su cui cammina
  c.fillStyle = '#8a6418'; c.fillRect(w * 0.3, h * 0.6 + w * 0.115, w * 0.4, 4.5); c.fillStyle = '#f3d77c'; c.fillRect(w * 0.3, h * 0.6 + w * 0.115, w * 0.4, 1.6);
  // il bordo resta azzurro pieno: fuori dalla finestra dell'immagine la facciata ripete l'ultimo filo di colore
  c.fillStyle = '#2c55b6'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h);
}
// il leone della Torre dell'Orologio: di pietra bianca, sul cielo azzurro con le stelle d'oro
function leoneTorre(c, w, h) {
  c.fillStyle = '#1f3d88'; c.fillRect(0, 0, w, h); const r = casuale(9); for (let k = 0; k < 1800; k++) { c.fillStyle = r() < 0.5 ? 'rgba(90,130,210,0.22)' : 'rgba(10,20,60,0.22)'; c.fillRect(r() * w, r() * h, 3, 3); }
  const passo = w / 16; for (let j = 0; j * passo < h + passo; j++) for (let i = -1; i < 17; i++) stella(c, (i + (j % 2) * 0.5) * passo + passo * 0.3, j * passo + passo * 0.4, passo * 0.2, '#f0cf6a');
  leoneMarciano(c, w * 0.52, h * 0.56, h * 0.98, '#f1ede2', '#a9a292', null); c.fillStyle = '#e6e0d2'; c.fillRect(w * 0.12, h * 0.56 + h * 0.3, w * 0.76, h * 0.14); c.fillStyle = 'rgba(70,60,50,0.4)'; c.fillRect(w * 0.12, h * 0.56 + h * 0.3, w * 0.76, 2);
}
// un rilievo di pietra in cornice: il leone del dado del campanile, oppure figure in piedi
function rilievo(c, w, h, cosa, seme = 3) {
  c.fillStyle = '#d6d0c2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#aaa294'; c.lineWidth = Math.max(3, w * 0.03); c.strokeRect(3, 3, w - 6, h - 6); c.strokeStyle = '#f3efe5'; c.lineWidth = 1.5; c.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
  const r = casuale(seme), CH = '#f3efe5', SC = 'rgba(120,110,96,0.75)';
  if (cosa === 'leone') { leoneMarciano(c, w * 0.53 + 2, h * 0.56 + 3, w * 0.62, 'rgba(120,110,96,0.6)', 'rgba(120,110,96,0.6)', null); leoneMarciano(c, w * 0.53, h * 0.56, w * 0.62, CH, '#aca595', null); }
  else for (let i = 0; i < cosa; i++) { const x = w * (i + 0.5) / cosa; santo(c, x + 2, h * 0.9 + 2, h * 0.74, { mono: [SC, SC], braccio: (r() * 3) | 0 }); santo(c, x, h * 0.9, h * 0.74, { mono: [CH, '#aca595'], braccio: (r() * 3) | 0, verso: r() < 0.5 ? 1 : -1 }); }
}
// la Giustizia (Venezia) in trono con la spada e la bilancia, a rilievo di pietra
function giustizia(c, w, h) {
  c.fillStyle = '#d6d0c2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#aaa294'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10);
  const X = w / 2, B = h * 0.88, corpo = '#f3efe5', ombra = '#aca595';
  c.fillStyle = ombra; c.fillRect(X - w * 0.17, B - h * 0.5, w * 0.34, h * 0.5); c.fillStyle = corpo; c.beginPath(); c.moveTo(X - w * 0.16, B); c.lineTo(X + w * 0.16, B); c.lineTo(X + w * 0.07, B - h * 0.56); c.lineTo(X - w * 0.07, B - h * 0.56); c.fill(); disco(c, X, B - h * 0.63, h * 0.075, corpo);
  c.strokeStyle = corpo; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(X + w * 0.07, B - h * 0.45); c.lineTo(X + w * 0.2, B - h * 0.5); c.moveTo(X + w * 0.2, B - h * 0.26); c.lineTo(X + w * 0.2, B - h * 0.8); c.moveTo(X - w * 0.07, B - h * 0.45); c.lineTo(X - w * 0.2, B - h * 0.52); c.moveTo(X - w * 0.29, B - h * 0.52); c.lineTo(X - w * 0.11, B - h * 0.52); c.stroke();
  for (const s of [-0.29, -0.11]) { c.lineWidth = 2; c.beginPath(); c.moveTo(X + s * w, B - h * 0.52); c.lineTo(X + s * w, B - h * 0.38); c.stroke(); c.beginPath(); c.arc(X + s * w, B - h * 0.38, w * 0.04, 0, PI); c.fillStyle = corpo; c.fill(); }
  for (const s of [-1, 1]) { c.fillStyle = corpo; c.beginPath(); c.ellipse(X + s * w * 0.3, B - h * 0.08, w * 0.1, h * 0.07, 0, 0, 2 * PI); c.fill(); disco(c, X + s * w * 0.37, B - h * 0.14, h * 0.05, corpo); }
}
// il piano della Madonna sulla Torre: il fondo azzurro a stelle d'oro, la nicchia a tempietto con la Vergine dorata, le due porticine con l'ora e i minuti
function madonna(c, w, h) {
  c.fillStyle = '#203f8a'; c.fillRect(0, 0, w, h); const X = w / 2, B = h * 0.92, passo = w / 22;
  for (let j = 0; j * passo < h; j++) for (let i = 0; i < 23; i++) { stella(c, (i + (j % 2) * 0.5) * passo, j * passo + passo * 0.4, passo * 0.2, '#e9c45c'); }
  // il tempietto: due colonnine, il timpano curvo, la nicchia a conchiglia
  c.fillStyle = '#efeadd'; c.fillRect(X - w * 0.155, h * 0.2, w * 0.31, B - h * 0.2); c.beginPath(); c.ellipse(X, h * 0.2, w * 0.17, h * 0.12, 0, PI, 2 * PI); c.fill(); c.strokeStyle = 'rgba(90,84,74,0.6)'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#3a3430'; c.beginPath(); c.arc(X, h * 0.44, w * 0.1, PI, 2 * PI); c.fill(); c.fillRect(X - w * 0.1, h * 0.44, w * 0.2, B - h * 0.44); c.strokeStyle = '#cfa13a'; c.lineWidth = 3; c.beginPath(); c.arc(X, h * 0.44, w * 0.104, PI, 2 * PI); c.stroke();
  for (const s of [-1, 1]) { c.fillStyle = '#f6f2e8'; c.fillRect(X + s * w * 0.13 - 5, h * 0.24, 10, B - h * 0.24); c.fillStyle = 'rgba(90,84,74,0.35)'; c.fillRect(X + s * w * 0.13 + 3, h * 0.24, 2, B - h * 0.24); }
  // la Vergine in trono col Bambino, dorata
  c.fillStyle = '#e4b94c'; c.beginPath(); c.moveTo(X - w * 0.075, B); c.lineTo(X + w * 0.075, B); c.lineTo(X + w * 0.04, h * 0.4); c.lineTo(X - w * 0.04, h * 0.4); c.fill(); disco(c, X, h * 0.34, h * 0.075, '#e4b94c'); disco(c, X + w * 0.028, h * 0.55, h * 0.05, '#f0cc66'); disco(c, X, h * 0.24, h * 0.03, '#f0cc66');
  c.strokeStyle = 'rgba(120,84,20,0.7)'; c.lineWidth = 1.2; c.beginPath(); for (const k of [-0.03, 0, 0.03]) { c.moveTo(X + k * w, h * 0.5); c.lineTo(X + k * w * 1.8, B); } c.stroke();
  c.fillStyle = '#d9d3c5'; c.fillRect(X - w * 0.2, B, w * 0.4, h * 0.08);
  c.font = `bold ${Math.round(h * 0.19)}px Georgia, 'Times New Roman', serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [x, scritta] of [[0.2, 'XI'], [0.8, '45']]) { c.fillStyle = '#efeadd'; c.fillRect(x * w - w * 0.1, h * 0.22, w * 0.2, h * 0.6); c.fillStyle = '#cfa13a'; c.fillRect(x * w - w * 0.088, h * 0.25, w * 0.176, h * 0.54); c.fillStyle = '#13214d'; c.fillRect(x * w - w * 0.078, h * 0.275, w * 0.156, h * 0.49); c.fillStyle = '#f3efe2'; c.fillText(scritta, x * w, h * 0.53); }
}
// l'attico della Loggetta: tre grandi rilievi sopra gli archi e i riquadri piccoli sopra le colonne, nel rosso di Verona
function attico(c, w, h) {
  const r = casuale(61); c.fillStyle = '#b97c66'; c.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { c.fillStyle = r() < 0.5 ? 'rgba(240,200,180,0.12)' : 'rgba(90,40,30,0.12)'; c.fillRect(r() * w, r() * h, 4 + r() * 10, 2 + r() * 3); }
  const riquadro = (x, larga, figure) => { c.fillStyle = '#f1ecdf'; c.fillRect(x - larga / 2 - 4, 6, larga + 8, h - 12); c.fillStyle = '#ded6c6'; c.fillRect(x - larga / 2, 10, larga, h - 20);
    for (let i = 0; i < figure; i++) { const passo = larga / figure, fx = x - larga / 2 + passo * (i + 0.5), fy = h * (0.6 + r() * 0.08), verso = r() < 0.5 ? -1 : 1, piega = (r() - 0.5) * 0.5;
      for (const [dx, dy, tinta] of [[2, 3, 'rgba(120,108,92,0.55)'], [0, 0, '#efeadf']]) { c.fillStyle = tinta; c.beginPath(); c.ellipse(fx + dx, fy + dy, passo * 0.2, h * 0.24, piega, 0, 2 * PI); c.fill();
        c.beginPath(); c.ellipse(fx + dx + verso * passo * 0.22, fy + dy + h * 0.13, passo * 0.26, h * 0.08, verso * 0.35, 0, 2 * PI); c.fill(); c.beginPath(); c.arc(fx + dx - verso * passo * 0.05, fy + dy - h * 0.3, h * 0.07, 0, 2 * PI); c.fill(); } } };
  for (const x of [0.182, 0.5, 0.818]) riquadro(x * w, w * 0.2, 4); for (const x of [0.341, 0.659]) riquadro(x * w, w * 0.07, 1); for (const x of [0.03, 0.97]) riquadro(x * w, w * 0.04, 1);
}
// il portone di bronzo di un arco della Loggetta: due battenti a specchiature e la rosta a raggiera nel sopraluce
function portone(c, w, h) {
  c.fillStyle = '#23261f'; c.fillRect(0, 0, w, h); const yl = h * 0.36;
  c.strokeStyle = '#8a866c'; c.lineWidth = 2.4; for (let k = 0; k <= 10; k++) { const a = PI + k * PI / 10; c.beginPath(); c.moveTo(w / 2, yl); c.lineTo(w / 2 + Math.cos(a) * w * 0.52, yl + Math.sin(a) * w * 0.52); c.stroke(); } for (const q of [0.18, 0.34, 0.5]) { c.beginPath(); c.arc(w / 2, yl, w * q, PI, 2 * PI); c.stroke(); }
  c.fillStyle = '#4a5246'; c.fillRect(0, yl, w, h - yl); c.fillStyle = '#9a9478'; c.fillRect(0, yl - 2, w, 5);
  for (const s of [0, 1]) for (let j = 0; j < 3; j++) { const x = s * w / 2 + w * 0.05, y = yl + (h - yl) * (j / 3) + 8, lw = w * 0.4, la = (h - yl) / 3 - 14; c.fillStyle = '#586152'; c.fillRect(x, y, lw, la); c.strokeStyle = '#9a9478'; c.lineWidth = 3; c.strokeRect(x, y, lw, la); c.strokeStyle = '#262a22'; c.lineWidth = 1.5; c.strokeRect(x + 4, y + 4, lw - 8, la - 8); c.strokeStyle = '#8a866c'; c.beginPath(); c.arc(x + lw / 2, y + la, lw * 0.36, PI, 2 * PI); c.stroke(); }
  c.fillStyle = '#0c0c0a'; c.fillRect(w / 2 - 1.5, yl, 3, h - yl);
}
// il cancello di bronzo della terrazza della Loggetta: è traforato, il vuoto resta trasparente
function cancello(c, w, h) {
  c.clearRect(0, 0, w, h); c.strokeStyle = '#2f3a33'; c.lineCap = 'round'; c.lineWidth = 5; c.strokeRect(3, h * 0.3, w - 6, h * 0.7 - 3); c.beginPath(); c.moveTo(w / 2, h * 0.3); c.lineTo(w / 2, h); c.stroke();
  c.lineWidth = 2.5; for (const s of [0, 1]) for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const x = s * w / 2 + (i + 0.5) * w / 6, y = h * (0.47 + j * 0.34), q = w / 14; c.beginPath(); c.arc(x, y, q, 0, 2 * PI); c.stroke(); c.beginPath(); c.moveTo(x - q, y - q * 1.4); c.quadraticCurveTo(x, y, x - q, y + q * 1.4); c.moveTo(x + q, y - q * 1.4); c.quadraticCurveTo(x, y, x + q, y + q * 1.4); c.stroke(); }
  // in cima, le figure sdraiate ai lati dello stemma
  c.fillStyle = '#34423a'; c.beginPath(); c.ellipse(w / 2, h * 0.17, w * 0.07, h * 0.15, 0, 0, 2 * PI); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * w * 0.2, h * 0.22, w * 0.13, h * 0.06, -s * 0.25, 0, 2 * PI); c.fill(); disco(c, w / 2 + s * w * 0.12, h * 0.12, h * 0.05, '#34423a'); c.beginPath(); c.ellipse(w / 2 + s * w * 0.38, h * 0.26, w * 0.08, h * 0.04, 0, 0, 2 * PI); c.fill(); }
}
// una finestrella ad arco con l'inferriata, nella sua mostra di marmo
function grata(c, w, h) {
  c.fillStyle = '#e9e2d4'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6f2e8'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.46, PI, 2 * PI); c.fill(); c.fillRect(w * 0.04, w / 2, w * 0.92, h);
  c.fillStyle = '#1c2026'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.36, PI, 2 * PI); c.fill(); c.fillRect(w * 0.14, w / 2, w * 0.72, h - w / 2 - 5);
  c.strokeStyle = 'rgba(120,128,134,0.75)'; c.lineWidth = 1.3; for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(w * 0.14 + k * w * 0.12, w * 0.14); c.lineTo(w * 0.14 + k * w * 0.12, h - 5); c.stroke(); } for (let k = 1; k < 9; k++) { c.beginPath(); c.moveTo(w * 0.14, k * h / 9); c.lineTo(w * 0.86, k * h / 9); c.stroke(); }
  c.fillStyle = '#d2cabb'; c.fillRect(0, h - 6, w, 6);
}
// il finestrone dell'arco di mezzo: la vetrata a piccoli vetri piombati dentro la griglia di ferro
function vetrata(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2c3a46'); g.addColorStop(0.5, '#1f2a34'); g.addColorStop(1, '#27323c'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = casuale(19), p = w / 18;
  for (let y = 0; y < h; y += p / 4) for (let x = 0; x < w; x += p / 4) { const k = r(); c.fillStyle = k < 0.12 ? 'rgba(150,180,200,0.32)' : k < 0.5 ? 'rgba(90,120,140,0.14)' : 'rgba(8,12,18,0.2)'; c.beginPath(); c.arc(x + p / 8, y + p / 8, p / 9, 0, 2 * PI); c.fill(); }
  c.strokeStyle = '#6a4a3a'; c.lineWidth = 2.2; for (let x = p / 2; x < w; x += p) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = h; y > 0; y -= p) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
}
// la parte bassa del finestrone, dietro i cavalli: la vetrata fra le colonne e, in mezzo, la porta di legno che dà sulla terrazza
function loggia(c, w, h) {
  vetrata(c, w, h); c.fillStyle = '#ded6c6'; c.fillRect(0, 0, w, h * 0.09); c.fillStyle = 'rgba(40,34,28,0.5)'; c.fillRect(0, h * 0.09, w, 3);
  for (const [x0, x1] of [[0.07, 0.3], [0.37, 0.63], [0.7, 0.93]]) { c.fillStyle = '#5a2f22'; c.fillRect(w * x0, h * 0.2, w * (x1 - x0), h * 0.8); c.strokeStyle = '#2a1610'; c.lineWidth = 2; const n = x1 - x0 > 0.25 ? 4 : 3; for (let k = 0; k <= n; k++) { c.beginPath(); c.moveTo(w * (x0 + (x1 - x0) * k / n), h * 0.2); c.lineTo(w * (x0 + (x1 - x0) * k / n), h); c.stroke(); }
    for (let k = 0; k < n; k++) { c.fillStyle = '#1f2a34'; c.fillRect(w * (x0 + (x1 - x0) * (k + 0.16) / n), h * 0.28, w * (x1 - x0) * 0.68 / n, h * 0.4); } }
  c.fillStyle = '#17120e'; c.fillRect(w * 0.44, h * 0.3, w * 0.12, h * 0.7);
}
// la fascia scolpita delle ghiere: girali d'acanto con le rosette, in chiaro sul fondo in ombra; si ripete in orizzontale
function fregio(c, w, h) {
  c.fillStyle = '#d6cdb8'; c.fillRect(0, 0, w, h); const n = 32, l = w / n, r = casuale(71);
  for (let k = 0; k < 2600; k++) { c.fillStyle = r() < 0.5 ? 'rgba(96,84,60,0.14)' : 'rgba(255,250,235,0.16)'; c.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 2); }
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * l, y = h / 2, su = i % 2 ? 1 : -1, q = h * 0.3;
    for (const [dx, dy, tinta, lw] of [[2, 2.5, 'rgba(84,70,46,0.55)', q * 0.42], [0, 0, '#f6f1e2', q * 0.38]]) { c.strokeStyle = tinta; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.arc(x + dx, y + dy, q, su > 0 ? PI * 0.1 : PI * 1.1, su > 0 ? PI * 1.75 : PI * 2.75); c.stroke();
      c.beginPath(); c.moveTo(x + dx - l / 2, y + dy + su * q * 0.9); c.quadraticCurveTo(x + dx - l * 0.2, y + dy + su * q * 1.3, x + dx + q * 0.2, y + dy + su * q); c.stroke(); c.fillStyle = tinta; c.beginPath(); c.arc(x + dx, y + dy, q * 0.34, 0, 2 * PI); c.fill();
      for (let k = 0; k < 3; k++) { const a = su * (0.9 + k * 1.3); c.beginPath(); c.ellipse(x + dx + Math.cos(a) * q * 1.35, y + dy + Math.sin(a) * q * 1.2, q * 0.3, q * 0.16, a, 0, 2 * PI); c.fill(); } }
    disco(c, x, y, q * 0.13, 'rgba(84,70,46,0.6)'); }
  c.fillStyle = '#f6f1e2'; c.fillRect(0, 0, w, h * 0.09); c.fillRect(0, h * 0.91, w, h * 0.09); c.fillStyle = 'rgba(70,58,40,0.55)'; c.fillRect(0, h * 0.09, w, 2); c.fillRect(0, h * 0.91 - 2, w, 2);
}
// Le lastre di piombo dei tetti e delle cupole: sedici file di lastre per giro di tela, si ripete in orizzontale. In verticale il disegno
// ha un periodo di 96 punti (la fascia di mezzo della cella): ciò che ha una quota si disegna tre volte, così le cupole lo ripetono
// a fasce lungo l'arco senza cucitura e senza che entri il colore delle celle vicine
function piombo(c, w, h) {
  const r = casuale(88), N = 16, l = w / N, PER = 96, M0 = (h - PER) / 2, tre = f => { for (const dy of [-PER, 0, PER]) f(M0 + dy); };
  c.fillStyle = '#a9b1b5'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < N; i++) { const x = i * l, gi = (i % 2 ? [0.1, 0.6] : [0.35, 0.85]).map(g => (g + r() * 0.12) * PER);
    // le lastre della fila, due per periodo e sfalsate rispetto alla fila accanto: ognuna col suo tono
    gi.forEach((ya, q) => { const yz = q ? gi[0] + PER : gi[1], chiara = r() < 0.5, a = 0.02 + r() * 0.065; tre(o => { c.fillStyle = `rgba(${chiara ? '236,241,243' : '84,94,102'},${a})`; c.fillRect(x, o + ya, l, yz - ya); }); });
    // la lastra è appena gonfia fra un cordone e l'altro
    { const g = c.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, 'rgba(40,48,56,0.16)'); g.addColorStop(0.25, 'rgba(255,255,255,0.07)'); g.addColorStop(0.75, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(40,48,56,0.16)'); c.fillStyle = g; c.fillRect(x, 0, l, h); }
    // le colature lunghe: bianche di ossido e scure d'acqua, e qualcuna color terra
    for (let q = 0; q < 12; q++) { c.fillStyle = `rgba(${r() < 0.55 ? '240,244,246' : '66,76,86'},${0.03 + r() * 0.08})`; c.fillRect(x + r() * l, 0, 0.8 + r() * 5, h); }
    for (let q = 0; q < 2; q++) { c.fillStyle = `rgba(150,126,92,${0.04 + r() * 0.07})`; c.fillRect(x + r() * l, 0, 5 + r() * 14, h); }
    // le giunte fra una lastra e l'altra: il risvolto in luce, la riga d'ombra, l'ombra sotto e le colature che ne scendono
    for (const y of gi) { const col = []; for (let q = 0; q < 5; q++) col.push([x + 6 + r() * (l - 14), 1 + r() * 3.5, 14 + r() * 28, r() < 0.6 ? '242,246,247' : '58,68,78', 0.1 + r() * 0.14]);
      tre(o => { const yy = o + y; c.fillStyle = 'rgba(244,247,248,0.2)'; c.fillRect(x, yy - 1.5, l, 1.5); c.fillStyle = 'rgba(34,42,52,0.3)'; c.fillRect(x, yy, l, 1.2);
        const g = c.createLinearGradient(0, yy + 1.5, 0, yy + 10); g.addColorStop(0, 'rgba(30,38,48,0.11)'); g.addColorStop(1, 'rgba(30,38,48,0)'); c.fillStyle = g; c.fillRect(x, yy + 1.5, l, 8.5);
        for (const [sx, sw, sl, rgb, a] of col) { const q = c.createLinearGradient(0, yy + 1.5, 0, yy + 1.5 + sl); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.fillRect(sx, yy + 1.5, sw, sl); } }); } }
  // le macchie
  for (let k = 0; k < 200; k++) { const x = r() * w, y = r() * PER, q = 4 + r() * 20, rgb = r() < 0.6 ? '244,247,248' : '60,70,80';
    tre(o => { for (const dx of [0, -w, w]) { const g = c.createRadialGradient(x + dx, o + y, 0, x + dx, o + y, q); g.addColorStop(0, `rgba(${rgb},0.12)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x + dx - q, o + y - q, 2 * q, 2 * q); } }); }
  // i cordoni, a cavallo fra una fila e l'altra: la lastra ribattuta su un listello tondo, con l'ombra ai due lati
  for (let i = 0; i <= N; i++) { const x = i * l;
    { const g = c.createLinearGradient(x - 16, 0, x + 16, 0); g.addColorStop(0, 'rgba(30,38,48,0)'); g.addColorStop(0.34, 'rgba(30,38,48,0.3)'); g.addColorStop(0.66, 'rgba(30,38,48,0.3)'); g.addColorStop(1, 'rgba(30,38,48,0)'); c.fillStyle = g; c.fillRect(x - 16, 0, 32, h); }
    { const g = c.createLinearGradient(x - 5.5, 0, x + 5.5, 0); g.addColorStop(0, 'rgba(40,48,56,0.9)'); g.addColorStop(0.28, 'rgba(160,170,176,1)'); g.addColorStop(0.46, 'rgba(246,248,249,1)'); g.addColorStop(0.72, 'rgba(132,142,150,1)'); g.addColorStop(1, 'rgba(40,48,56,0.85)'); c.fillStyle = g; c.fillRect(x - 5.5, 0, 11, h); } }
}
// una finestra accesa: la luce calda, le tende ai lati, la croce del telaio
function finestraAccesa(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffdca6'); g.addColorStop(1, '#eeb062'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(150,84,30,0.35)'; c.fillRect(0, 0, w * 0.27, h); c.fillRect(w * 0.73, 0, w * 0.27, h);
  c.fillStyle = 'rgba(70,40,16,0.8)'; c.fillRect(w / 2 - 1.5, 0, 3, h); c.fillRect(0, h * 0.36, w, 3);
}
// un vano con la lampada appesa: chiaro in alto, buio verso terra
function vanoIlluminato(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c98a48'); g.addColorStop(0.55, '#6e4420'); g.addColorStop(1, '#2a180a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = c.createRadialGradient(w / 2, h * 0.22, 0, w / 2, h * 0.22, w * 0.45); r.addColorStop(0, 'rgba(255,226,170,0.95)'); r.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
}
// l'atlante: tutte le immagini in una tela sola; posti[nome] = [u0, v0, u1, v1]
function dipingiAtlante() {
  /* sui computer la tela è grande il doppio (4096): i disegni sono fatti di tratti, non di punti, e vengono più fini da soli */
  const L = 2048, t = tela(L * FINE), c = t.getContext('2d'), posti = {}; let px = 0, py = 0, riga = 0; c.scale(FINE, FINE);
  c.fillStyle = '#9a958a'; c.fillRect(0, 0, L, L);
  const pezzo = (nome, w, h, dip, margine = 1.5) => {
    if (px + w > L) { px = 0; py += riga + 6; riga = 0; }
    if (py + h > L) console.warn('basilica: l\'atlante non basta per', nome);
    c.save(); c.translate(px, py); c.beginPath(); c.rect(0, 0, w, h); c.clip(); dip(c, w, h); c.restore();
    posti[nome] = [(px + margine) / L, 1 - (py + h - margine) / L, (px + w - margine) / L, 1 - (py + margine) / L]; px += w + 6; riga = Math.max(riga, h);
  };
  pezzo('quadrante', 512, 512, (c, w) => quadrante(c, w));
  pezzo('portaC', 448, 322, (c, w, h) => porta(c, w, h, 'C', 8.2));
  pezzo('m3', 640, 320, (c, w, h) => mosaico(c, w, h, 3, 'giudizio', false));
  pezzo('timpano', 400, 240, timpano);
  [['m1', 'traslazione'], ['m2', 'venerazione'], ['m4', 'arrivo'], ['m5', 'trafugamento']].forEach(([n, tema], i) => pezzo(n, 400, 200, (c, w, h) => mosaico(c, w, h, 11 + i, tema, false)));
  pezzo('leoneTorre', 400, 200, leoneTorre);
  [['a1', 'deposizione'], ['a2', 'limbo'], ['a4', 'resurrezione'], ['a5', 'ascensione']].forEach(([n, tema], i) => pezzo(n, 400, 200, (c, w, h) => mosaico(c, w, h, 21 + i, tema)));
  pezzo('madonna', 400, 200, madonna);
  pezzo('portaA', 300, 346, (c, w, h) => porta(c, w, h, 'A', 5.1)); pezzo('portaB', 300, 346, (c, w, h) => porta(c, w, h, 'B', 5.1));
  pezzo('vetrata', 560, 280, vetrata); pezzo('loggia', 560, 218, loggia); pezzo('dadoLeone', 240, 190, (c, w, h) => rilievo(c, w, h, 'leone'));
  pezzo('attico', 1024, 128, attico);
  { const n = 6, w1 = 96; pezzo('rilievi', n * w1, 128, (c, w, h) => { for (let i = 0; i < n; i++) { c.save(); c.translate(i * w1, 0); c.beginPath(); c.rect(0, 0, w1, h); c.clip(); rilievo(c, w1, h, i % 2 ? 2 : 1, 30 + i); c.restore(); } }); }
  pezzo('giustizia', 240, 190, giustizia); pezzo('portone', 150, 190, portone);
  pezzo('grata', 80, 128, grata); pezzo('cancello', 192, 128, cancello, 0.5);
  px = L; pezzo('fregio', 2048, 80, fregio, 0); posti.fregio = [0, posti.fregio[1] + 3 / L, 1, posti.fregio[3] - 3 / L];
  pezzo('piombo', 2048, 160, piombo, 0);
  posti.piombo = [0, posti.piombo[1] + 32 / L, 1, posti.piombo[3] - 32 / L];
  // le luci della sera, su fondo nero: la finestra accesa, il vano con la lampada, il chiarore fioco, lo spento
  c.fillStyle = '#000000'; c.fillRect(0, py + riga + 3, L, L);
  pezzo('luce', 96, 128, finestraAccesa, 14); pezzo('lampada', 64, 160, vanoIlluminato, 10);
  pezzo('fioca', 48, 48, (c, w, h) => { c.fillStyle = '#7a5628'; c.fillRect(0, 0, w, h); }, 0); pezzo('spenta', 48, 48, (c, w, h) => { c.fillStyle = '#000000'; c.fillRect(0, 0, w, h); }, 0);
  for (const n of ['fioca', 'spenta']) { const q = posti[n], u = (q[0] + q[2]) / 2, v = (q[1] + q[3]) / 2; posti[n] = [u, v, u, v]; }
  return { tela: t, posti };
}

// ---------- la Basilica ----------
const PIANTA_BASSA = [[-41.2, -23.5], [-42.3, -23.5], [-42.3, -25.5], [-40.8, -25.5], [-40.7, -24.3], [-34.7, -24.3], [-34.7, -25.6], [-33, -25.6], [-33, -24.3], [-28, -24.2], [-28, -25.7], [-26.5, -25.7], [-26.5, -24.2], [-21.8, -24.1], [-21.9, -25.8], [-20.2, -25.8], [-20.3, -24.2], [-13.4, -24.1], [-13.4, -26], [-11.4, -26], [-11.2, -30.8], [-5.8, -30.8], [-5.9, -33.2], [-3.6, -33.3], [-3.7, -31.5], [-3, -31.4], [-3, -30.9], [5.4, -30.7], [5.4, -31.4], [6, -31.4], [6.1, -33], [9, -33.1], [8.8, -30.7], [14.8, -30.6], [17, -30.4], [17.1, -23.9], [14.3, -23.9], [14.3, -13.9], [26, -13.9], [36.3, -13.8], [36.9, -13.3], [36.9, -11.5], [41.4, -11.4], [41.3, -9.5], [44.8, -9.6], [44.6, -0.3], [33.3, 0], [33.3, 3.4], [32.5, 5.7], [30.9, 8], [30.7, 17.1], [14.6, 16.8], [14.5, 22.2], [15.4, 23.1], [14.5, 23.7], [14.4, 25.2], [15.6, 25.9], [15.5, 27.6], [14.4, 28], [14.4, 29.5], [15.4, 30.1], [15.5, 33.1], [-17.2, 32.4], [-17.2, 33.1], [-23.2, 33], [-23.1, 24.9], [-24.7, 24.8], [-24.7, 25.2], [-27, 25.2], [-27, 24.8], [-31.7, 24.6], [-31.7, 24.9], [-42.1, 24.7], [-42.1, 24.4], [-41.2, 24.4]];
const PIANTA_ALTA = [[-40.1, -21.8], [-9.8, -21.8], [-9.8, -28.1], [15.2, -28.1], [15.2, -12], [31.5, -12], [31.5, 13.5], [15.2, 13.5], [15.2, 31], [-9.8, 31], [-9.8, 22.2], [-40.1, 22.2]];
function basilica(c, uv) {
  // riferimento della basilica: x verso l'abside (est), z verso il Palazzo Ducale (sud), origine nel centro della pianta, a terra.
  // Le quote, guardate dal vero: la terrazza dei cavalli a poco più di dieci metri, l'imposta delle lunette alte a tredici e mezzo,
  // la cima del muro dietro il coronamento a sedici e mezzo; la croce della cupola di mezzo a quarantatré
  c.entra(telaio(108, 1, -63.8, Math.atan2(0.289, 0.9573)));
  const YT = 10.2, YA = 13.5, YM = 16.6;
  // il corpo basso (fino alle terrazze) ricalca la pianta vera; quello alto è la croce delle navate
  { const marmo = new Maglia(), cotto = new Maglia(), est = (p, q) => Math.min(p[0], q[0]) > 14.2;
    prisma(marmo, PIANTA_BASSA, 0, YT, T.marmo, (p, q) => !est(p, q), T.pavimento); prisma(cotto, PIANTA_BASSA, 0, YT, BIANCO, est); prisma(cotto, PIANTA_ALTA, YT, YM, BIANCO);
    c.posa('marmo', uvMetri(marmo.geo(), 5)); c.posa('mattoni', uvMetri(cotto.geo(), 4)); }
  { const tetti = new Maglia(); tettoCapanna(tetti, -40.1, -9.8, -21.8, 22.2, YM, YM + 2.4, true, uv.piombo); tettoCapanna(tetti, -9.8, 15.2, -28.1, 31, YM, YM + 2.5, false, uv.piombo); tettoCapanna(tetti, 15.2, 31.5, -12, 13.5, YM, YM + 2, true, uv.piombo); c.posa('piombo', tetti.geo()); }
  cupola(c, uv, 2.7, 0.6, 7.3, YM, 21, 1, 43); cupola(c, uv, -15.6, 0.6, 7, YM, 20.6, 0.95, 41.2); cupola(c, uv, 20.6, 0.6, 5.9, YM, 20, 0.85, 38.6); cupola(c, uv, 2.7, -16.6, 6, YM, 20, 0.85, 38.6); cupola(c, uv, 2.7, 17.8, 6, YM, 20, 0.85, 38.6);

  // ----- la facciata sulla piazza (ovest): x corre verso sud, z verso la piazza -----
  c.entra(telaio(-44.5, 0, 0.6, -PI / 2));
  { const XN = -25.6, XS = 24.1, YS = 5.9, PROF = 3.2, RL = 2.55, RC = 4.1, YMZ = 3.5;
    // i cinque portali: [x, raggio, mosaico della conca, immagine del fondo, angoli delle colonne nello strombo]
    const PORT = [[-17.7, RL, 'm1', 'portaA', [12, 31, 50]], [-10.4, RL, 'm2', 'portaB', [12, 31, 50]], [0, RC, 'm3', 'portaC', [8, 20, 32, 44]], [10.4, RL, 'm4', 'portaB', [12, 31, 50]], [17.7, RL, 'm5', 'portaA', [12, 31, 50]]];
    // alle due estremità, un arco stretto e poco profondo
    const ESTREMI = [[-23.3, 1.25, T.marmoVerde], [22.2, 1.0, T.marmoRosa]];
    const muro = new Maglia(), pietra = new Maglia(), basso = new Maglia(), conche = new Maglia(), atl = new Maglia(), lastra = new Maglia();
    muroArchi(muro, XN, XS, 0, YT, 0, [...PORT, ...ESTREMI].map(p => [p[0], p[1], YS]), T.marmo, 20);
    muro.faccia([XS, 0, 0], [XS, 0, -3.3], [XS, YT, -3.3], [XS, YT, 0], T.marmo); muro.faccia([XN, 0, -3.3], [XN, 0, 0], [XN, YT, 0], [XN, YT, -3.3], T.marmo);
    muro.faccia([XN, YT, 0.25], [XS, YT, 0.25], [XS, YT, -3.3], [XN, YT, -3.3], T.pavimento);
    for (const [x, r, m, p, ANG] of PORT) { nicchia(basso, conche, x, r, PROF, 0, YS, uv[p], uv[m], 16, 10);
      const grande = !x, amax = (ANG[ANG.length - 1] + 8) * GRADI;
      if (grande) {
        // il portale maggiore: tre ghiere, due scolpite e dorate dal tempo e una liscia in mezzo
        ghieraFregio(atl, 0, YS, r, r + 0.4, 0.36, uv.fregio, C('#f3e2b4'), 26); archivolto(pietra, 0, YS, r, r + 0.4, 0.35, 0.4, T.istria, 20);
        archivolto(pietra, 0, YS, r + 0.4, r + 0.6, 0.27, 0.3, T.istria, 20);
        ghieraFregio(atl, 0, YS, r + 0.6, r + 1.0, 0.2, uv.fregio, BIANCO, 26); archivolto(pietra, 0, YS, r + 0.6, r + 1.0, 0.19, 0.3, T.istria, 20);
        // Il portale maggiore in rilievo: le tre ghiere scolpite rientrano a gradini verso la porta, ognuna sui suoi stipiti; in fondo la
        // lunetta con le formelle e i battenti di bronzo. I disegni sono gli stessi del fondo della nicchia, presi dall'atlante
        { const q = uv.portaC, U = (px, py) => [q[0] + (q[2] - q[0]) * (px + r) / (2 * r), q[1] + (q[3] - q[1]) * py / YS], Y0 = 3.25, ZP = -2.95;
          const rett = (x0, x1, y0, y1, z) => atl.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], BIANCO, U(x0, y0), U(x1, y0), U(x1, y1), U(x0, y1));
          for (const [r0, r1, z] of [[2.3, 2.62, -2.3], [2.15, 2.3, -2.38], [1.8, 2.15, -2.52], [1.62, 1.8, -2.6], [1.32, 1.62, -2.74]]) {
            for (let k = 0; k < 22; k++) { const a = PI * k / 22, b = PI * (k + 1) / 22, P = (rr, t) => [rr * Math.cos(t), Y0 + rr * Math.sin(t)], A = P(r0, a), B = P(r1, a), C2 = P(r1, b), D = P(r0, b);
              atl.quad([...A, z], [...B, z], [...C2, z], [...D, z], BIANCO, U(...A), U(...B), U(...C2), U(...D)); }
            archivolto(pietra, 0, Y0, r0, r1, z - 0.01, 0.34, T.istria, 22);
            for (const s of [-1, 1]) { const xa = Math.min(s * r0, s * r1), xb = Math.max(s * r0, s * r1); rett(xa, xb, 0, Y0, z); c.posa('pietra', cassa(xa, xb, 0, Y0, z - 0.34, z - 0.01, T.istria)); } }
          lunetta(atl, 0, Y0, 1.32, ZP, [...U(-1.32, Y0), ...U(1.32, Y0 + 1.32)], BIANCO, 18); rett(-1.32, 1.32, 0, Y0, ZP);
          imbotte(pietra, 0, 1.32, Y0, 0, -2.75, 0.2, T.istriaOmbra, 18);
          c.posa('pietra', cassa(-1.44, 1.44, Y0 - 0.1, Y0 + 0.1, ZP, ZP + 0.12, T.istria)); }
      } else { ghieraFregio(atl, x, YS, r, r + 0.5, 0.2, uv.fregio, BIANCO, 20); archivolto(pietra, x, YS, r, r + 0.5, 0.19, 0.4, T.istria, 16);
        // la porta nella sua mostra di marmo, in rilievo: i due stipiti e l'architrave sporgono dal fondo curvo, i battenti stanno un po' dentro
        { const q = uv[p], U = (px, py) => [q[0] + (q[2] - q[0]) * (px - x + r) / (2 * r), q[1] + (q[3] - q[1]) * py / YS], ZF = -2.76, ZD = -2.93;
          const rett = (x0, x1, y0, y1, z) => atl.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], BIANCO, U(x0, y0), U(x1, y0), U(x1, y1), U(x0, y1));
          for (const [x0, x1, y0, y1] of [[x - 1.25, x - 0.95, 0, 3.34], [x + 0.95, x + 1.25, 0, 3.34], [x - 0.95, x + 0.95, 3, 3.34]]) { rett(x0, x1, y0, y1, ZF); c.posa('pietra', cassa(x0, x1, y0, y1, -PROF, ZF - 0.01, T.istria)); }
          rett(x - 0.95, x + 0.95, 0, 3, ZD); }
      }
      // nello strombo: lo zoccolo, la lastra a metà altezza e il dado d'imposta seguono il giro; sopra, le colonne su due ordini
      for (const [a0, a1] of [[0, amax], [PI - amax, PI]]) { mensolaCurva(pietra, x, r, PROF, 0, 0.37, 0.64, T.istria, a0, a1); mensolaCurva(pietra, x, r, PROF, 0.37, 0.45, 0.7, T.istria, a0, a1);
        mensolaCurva(pietra, x, r, PROF, YMZ, YMZ + 0.2, 0.62, T.istriaOmbra, a0, a1); mensolaCurva(pietra, x, r, PROF, YMZ + 0.2, YMZ + 0.3, 0.73, T.istria, a0, a1);
        mensolaCurva(pietra, x, r, PROF, YS - 0.25, YS - 0.1, 0.6, T.istriaOmbra, a0, a1); mensolaCurva(pietra, x, r, PROF, YS - 0.1, YS, 0.71, T.istria, a0, a1); }
      for (const lato of [-1, 1]) ANG.forEach((g, i) => { const px = x + lato * (r - 0.33) * Math.cos(g * GRADI), pz = -(PROF - 0.33) * Math.sin(g * GRADI), fisso = grande ? (i % 2 ? VERDE_ANTICO : PORFIDO) : (Math.abs(x) > 15 && i === 0 ? PORFIDO : null);
        c.colonna(px, 0.45, pz, YMZ - 0.45, 0.2, false, fisso); c.colonna(px, YMZ + 0.3, pz, YS - 0.55 - YMZ, 0.17, i > 1, grande && i % 2 === 0 ? PORFIDO : null); });
    }
    for (const [x, r, tinta] of ESTREMI) { imbotte(pietra, x, r, YS, 0, 0, 0.6, T.istriaOmbra, 12); archivolto(pietra, x, YS, r, r + 0.3, 0.14, 0.3, T.istria, 12);
      lastra.faccia([x - r, 0, -0.6], [x + r, 0, -0.6], [x + r, YS, -0.6], [x - r, YS, -0.6], tinta); lunetta(lastra, x, YS, r, -0.6, UV0, T.marmoGrigio, 12);
      for (const s of [-1, 1]) { c.colonna(x + s * (r - 0.22), 0.45, -0.25, YMZ - 0.45, 0.18); c.colonna(x + s * (r - 0.22), YMZ + 0.3, -0.25, YS - 0.55 - YMZ, 0.15, true); c.posa('pietra', cassa(x + s * (r - 0.22) - 0.26, x + s * (r - 0.22) + 0.26, YMZ, YMZ + 0.3, -0.52, 0, T.istria), true); c.posa('pietra', cassa(x + s * (r - 0.22) - 0.26, x + s * (r - 0.22) + 0.26, 0, 0.45, -0.52, 0, T.istria)); } }
    // i pilastri fra un portale e l'altro, vestiti di colonne su due ordini
    const bordi = [XN, ...[...PORT, ...ESTREMI].sort((a, b) => a[0] - b[0]).flatMap(p => [p[0] - p[1], p[0] + p[1]]), XS];
    for (let i = 0; i < bordi.length; i += 2) pilastroColonne(c, bordi[i], bordi[i + 1], 0, YS);
    // nei pennacchi fra un arco e l'altro, le sei lastre a rilievo
    [[-21.5, 7.6], [-14.05, 7], [-5.97, 7], [5.97, 7], [14.05, 7], [21.5, 7.4]].forEach(([x, y], i) => { const q = uv.rilievi, u0 = q[0] + (q[2] - q[0]) * i / 6, u1 = q[0] + (q[2] - q[0]) * (i + 1) / 6;
      atl.faccia([x - 0.52, y, 0.06], [x + 0.52, y, 0.06], [x + 0.52, y + 1.4, 0.06], [x - 0.52, y + 1.4, 0.06], BIANCO, [u0, q[1], u1, q[3]]); c.posa('pietra', cassa(x - 0.58, x + 0.58, y - 0.06, y + 1.46, 0, 0.05, T.istriaOmbra), true); });
    // la cornice della terrazza sui modiglioni (interrotta dall'arco di mezzo), il palco dei cavalli
    for (const [xa, xb] of [[XN - 0.15, -5.25], [5.25, XS + 0.15]]) { c.posa('pietra', cassa(xa, xb, YT - 0.28, YT + 0.02, -0.1, 0.52, T.istria)); c.posa('pietra', cassa(xa, xb, YT - 0.5, YT - 0.28, -0.1, 0.2, T.istriaOmbra));
      for (let x = xa + 0.3; x < xb - 0.1; x += 0.62) c.istanza('mensola', M4(x, YT - 0.28, 0.06), T.istria, true); }
    c.posa('pietra', cassa(-5.4, 5.4, YT, YT + 1, -3.4, 0.12, T.istria)); c.posa('pietra', cassa(-5.6, 5.6, YT + 1, YT + 1.2, -2.4, 0.5, T.istria));
    [-3.3, -1.1, 1.1, 3.3].forEach((x, i) => { c.posa('pietra', cilindro(0.34, 0.3, 0.5, 8, T.istria).translate(x, YT + 1.2, 0.02)); c.posa('pietra', cilindro(0.34, 0.3, 0.5, 8, T.istria).translate(x, YT + 1.2, -1.5));
      c.posa('pietra', cassa(x - 0.36, x + 0.36, YT + 1.7, YT + 1.82, -1.9, 0.4, T.istria));
      c.entra(M4(x, YT + 1.82, -0.72, 1.02, 1.02, 1.02, -PI / 2 + (i % 2 ? -0.1 : 0.1))); c.posa('bronzo', cavallo(T.bronzoCavalli, i % 2 ? 1 : -1, i % 2 ? -0.32 : 0.32)); c.esci(); });
    balaustrata(c, XN, 0.3, -5.6, 0.3, YT); balaustrata(c, 5.6, 0.3, XS, 0.3, YT);
    c.posa('marmo', uvMetri(muro.geo(), 5)); c.posa('pietra', pietra.geo()); c.posa('atlante', basso.geo()); c.posa('mosaico', conche.geo()); c.posa('atlante', atl.geo()); c.posa('marmo', uvMetri(lastra.geo(), 5));
    // l'ordine superiore: quattro lunette a mosaico, il finestrone, il coronamento gotico col leone d'oro sul cielo stellato
    fronteAlto(c, uv, [{ x: -17.7, r: 2.4, tipo: 'mosaico', uv: 'a1' }, { x: -10.4, r: 2.4, tipo: 'mosaico', uv: 'a2' }, { x: 0, r: 4.8, ys: 14.4, tipo: 'vetro', H: 10.6, grande: true, timpano: true, ghiera: 0.6 }, { x: 10.4, r: 2.4, tipo: 'mosaico', uv: 'a4' }, { x: 17.7, r: 2.4, tipo: 'mosaico', uv: 'a5' }],
      { x0: -23.2, x1: 22.8, yb: YT, ys: YA, yt: YM, zs: -3.4, edicole: [-22, -14.05, -6.6, 6.6, 14.05, 21.7], yEdicola: 14.8 });
  }
  c.esci();

  // ----- il fianco nord, sulla Piazzetta dei Leoncini -----
  const ROSA = T.marmoRosa, VERDE = T.marmoVerde, GRIGIO = T.marmoGrigio, YF = 5.7;
  c.entra(telaio(-26, 0, -24.3, PI));
  for (const [x, hw, a, b, p] of [[11.75, 2.55, VERDE, ROSA], [4.5, 2, ROSA, GRIGIO], [-1.8, 1.8, GRIGIO, VERDE], [-9.2, 2.9, ROSA, GRIGIO, true]]) arcoCieco(c, x, hw, YF, a, b, p);
  fronteAlto(c, uv, [{ x: 11.75, r: 2.7 }, { x: 4.5, r: 2.4 }, { x: -1.8, r: 2.3 }, { x: -9.2, r: 2.8 }], { x0: -15.4, x1: 15.1, yb: YT, ys: YA, yt: YM, zs: -1.5, edicole: [8.1, 1.3, -5.2, -13.6] });
  c.esci();
  c.entra(telaio(-11.3, 0, -27.5, -PI / 2));
  arcoCieco(c, -0.9, 1.6, YF, VERDE, GRIGIO);
  fronteAlto(c, uv, [{ x: 1.55, r: 2.3 }], { x0: -1.6, x1: 4.7, yb: YT, ys: YA, yt: YM, zs: -0.7, rientro: 0.7 });
  c.esci();
  c.entra(telaio(2.8, 0, -30.8, PI));
  for (const [x, hw, a, b] of [[11.45, 2.2, ROSA, GRIGIO], [1.6, 3.3, GRIGIO, ROSA], [-10.2, 3, VERDE, GRIGIO]]) arcoCieco(c, x, hw, YF, a, b);
  fronteAlto(c, uv, [{ x: 9.4, r: 2.5 }, { x: 1.6, r: 3.4, H: 6.6 }, { x: -7.8, r: 2.8 }], { x0: -12.5, x1: 13.4, yb: YT, ys: YA, yt: YM, zs: -1.7, edicole: [12.7, 5.6, -3.2, -11.8] });
  c.esci();
  // nella piazzetta, i due leoncini di marmo rosso sul loro gradino
  for (const v of [-33, -38.6]) { c.entra(telaio(-38.5, 0, v, PI)); c.posa('pietra', leoncino(T.rossoVerona)); c.esci(); }

  // ----- il fianco sud, verso la Piazzetta e il Palazzo Ducale -----
  c.entra(telaio(-26, 0, 24.88, 0)); arcoCieco(c, -11, 3, YF, GRIGIO, VERDE); c.esci();
  c.entra(telaio(-26, 0, 24.8, 0)); arcoCieco(c, -3.35, 2.2, YF, ROSA, GRIGIO); c.esci();
  c.entra(telaio(-26, 0, 24.9, 0)); pilastroColonne(c, -16, -14.15, 0, YF); pilastroColonne(c, -7.85, -5.7, 0, YF); pilastroColonne(c, -0.95, 1.25, 0.3, YF);
  c.posa('pietra', cassa(-16.1, 2.9, YT - 0.28, YT + 0.02, -0.3, 0.52, T.istria)); c.posa('pietra', cassa(-16.1, 2.9, YT - 0.5, YT - 0.28, -0.3, 0.2, T.istriaOmbra)); c.esci();
  c.entra(telaio(-26, 0, 24.7, 0));
  fronteAlto(c, uv, [{ x: -11.75, r: 2.7 }, { x: -4.5, r: 2.4 }, { x: 1.8, r: 2.3 }, { x: 9.2, r: 2.8 }], { x0: -15.1, x1: 15.4, yb: YT, ys: YA, yt: YM, zs: -1.5, edicole: [-8.1, -1.3, 5.2, 13.6] });
  c.esci();
  c.entra(telaio(-10.6, 0, 27.1, -PI / 2));
  fronteAlto(c, uv, [{ x: 0, r: 2.6 }], { x0: -3.9, x1: 3.9, yb: YT, ys: YA, yt: YM, zs: 0, rientro: 0.7 });
  c.esci();
  // il Tesoro: specchi di marmo e, sullo spigolo, i Tetrarchi di porfido che si abbracciano a due a due
  c.entra(telaio(-23.2, 0, 29, -PI / 2));
  { const m = new Maglia(); for (const [xa, xb, t] of [[-3.6, -1.3, ROSA], [-0.9, 1.4, VERDE]]) m.faccia([xa, 1.2, 0.04], [xb, 1.2, 0.04], [xb, 8.5, 0.04], [xa, 8.5, 0.04], t); c.posa('marmo', uvMetri(m.geo(), 5));
    c.posa('pietra', cassa(2.3, 3.7, 0, 1.5, 0, 0.4, T.istria)); c.posa('pietra', cassa(2.45, 3.55, 1.5, 2.9, 0, 0.3, T.porfido));
    for (const x of [2.68, 2.9, 3.12, 3.34]) c.posa('pietra', figuraGeo(T.porfido, 0, 5).scale(0.7, 0.7, 0.7).translate(x, 1.5, 0.36)); }
  c.esci();

  // davanti al fianco sud i due Pilastri Acritani; sullo spigolo verso la piazza la Pietra del Bando, di porfido
  for (const u of [-36.4, -32.2]) { c.posa('marmo', uvMetri(cassa(u - 0.32, u + 0.32, 0.3, 3.7, 28, 28.64, T.marmo), 5)); c.posa('pietra', cassa(u - 0.42, u + 0.42, 3.7, 4.05, 27.9, 28.74, T.istria)); c.posa('pietra', cassa(u - 0.42, u + 0.42, 0, 0.3, 27.9, 28.74, T.istria)); }
  c.posa('pietra', cilindro(0.5, 0.56, 1, 10, T.porfido).translate(-46.4, 0, 26.7));
  // le balaustrate delle terrazze sui fianchi
  for (const [xa, za, xb, zb] of [[-42.2, -24.1, -11.5, -24.1], [-11.1, -24.3, -11.1, -30.6], [-11.1, -30.6, 16.8, -30.6], [-23.4, 24.5, -44.3, 24.5], [-23, 32.8, -23, 24.9]]) balaustrata(c, xa, za, xb, zb, YT);
  c.esci();
}

// ---------- il Campanile e la Loggetta ----------
const CAMPANILE = telaio(42.5, 1, -4.02, 19.72 * GRADI);
function campanile(c, uv) {
  // riferimento del campanile: x verso la loggetta (est), z verso il molo (sud), l'asse della canna nell'origine
  c.entra(CAMPANILE);
  const A0 = 6.2, A1 = 5.82, YB = 49.2, meta = y => A0 + (A1 - A0) * Math.min(1, y / YB), PAN = [-4.02, -1.34, 1.34, 4.02], RP = 1.03, YP0 = 3.4, YPA = 46;
  c.posa('pietra', cassa(-A0 - 0.12, A0 + 0.12, 0, 1.5, -A0 - 0.12, A0 + 0.12, T.istria)); c.posa('pietra', cassa(-A0 - 0.2, A0 + 0.2, 1.5, 1.72, -A0 - 0.2, A0 + 0.2, T.istria));
  const BC = 5.8, YC = 50.2, ARC = [-3.77, -1.257, 1.257, 3.77], RA = 0.98, YSA = 55.4, YCT = 58.2;
  for (let f = 0; f < 4; f++) { c.entra(telaio(0, 0, 0, f * PI / 2));
    // la canna di mattoni: su ogni faccia quattro specchi rientrati fra le lesene, chiusi in alto da un archetto col ricorso di pietra
    const mappa = p => { const a = meta(p[1]); return [p[0] * a / A0, p[1], p[2] + a]; }, mg = new Maglia(mappa), bu = new Maglia(mappa), pi = new Maglia(mappa);
    mg.faccia([-A0, 1.5, 0], [A0, 1.5, 0], [A0, YP0, 0], [-A0, YP0, 0], BIANCO); muroArchi(mg, -A0, A0, YP0, YB, 0, PAN.map(x => [x, RP, YPA]), BIANCO, 8);
    for (const x of PAN) { imbotte(mg, x, RP, YPA, YP0, 0, 0.32, T.ombraMattone, 8); mg.faccia([x - RP, YP0, -0.32], [x + RP, YP0, -0.32], [x + RP, YPA, -0.32], [x - RP, YPA, -0.32], T.fondoMattone); lunetta(mg, x, YPA, RP, -0.32, UV0, T.fondoMattone, 8); mg.faccia([x - RP, YP0, 0], [x + RP, YP0, 0], [x + RP, YP0, -0.32], [x - RP, YP0, -0.32], T.ombraMattone);
      archivolto(pi, x, YPA, RP, RP + 0.14, 0.03, 0.05, T.istria, 8); }
    const xf = PAN[(f + 1) % 4]; for (let k = 0; k < 6; k++) { const y = 7 + k * 6.6 + f * 1.4; bu.faccia([xf - 0.2, y, -0.29], [xf + 0.2, y, -0.29], [xf + 0.2, y + 1.15, -0.29], [xf - 0.2, y + 1.15, -0.29], BIANCO); pi.faccia([xf - 0.3, y - 0.12, -0.3], [xf + 0.3, y - 0.12, -0.3], [xf + 0.3, y + 1.27, -0.3], [xf - 0.3, y + 1.27, -0.3], T.istria); }
    c.posa('mattoni', uvMetri(mg.geo(), 4)); c.posa('buio', bu.geo()); c.posa('pietra', pi.geo());
    // la cella campanaria: quattro archi per faccia, pietra d'Istria; si vede attraverso
    c.entra(telaio(0, 0, BC, 0));
    { const fuori = new Maglia(), dentro = new Maglia(p => [-p[0], p[1], -0.9 - p[2]]);
      muroArchi(fuori, -BC, BC, YC, YCT, 0, ARC.map(x => [x, RA, YSA]), T.istria, 10); muroArchi(dentro, -BC + 0.9, BC - 0.9, YC, YCT, 0, ARC.map(x => [x, RA, YSA]), T.istriaOmbra, 10);
      for (const x of ARC) { imbotte(fuori, x, RA, YSA, YC, 0, 0.9, T.istriaOmbra, 10); archivolto(fuori, x, YSA, RA, RA + 0.16, 0.06, 0.06, T.istria, 10); c.posa('pietra', cassa(x - RA, x + RA, YC + 0.95, YC + 1.08, -0.36, -0.08, T.istria));
        for (let k = 0; k < 4; k++) c.istanza('balaustro', M4(x + (k - 1.5) * 0.44, YC, -0.22, 1, 0.95, 1), T.istria, true); }
      for (const x of [-BC + 0.52, -2.513, 0, 2.513, BC - 0.52]) { c.posa('pietra', cassa(x - 0.34, x + 0.34, YSA - 0.3, YSA, -0.05, 0.08, T.istria)); c.colonna(x, YC, 0.09, YSA - YC - 0.3, 0.13, true, VERDE_ANTICO); }
      c.posa('pietra', fuori.geo()); c.posa('pietra', dentro.geo()); }
    c.esci();
    // il dado: mattoni fra cantonali di pietra, col rilievo al centro (il leone e la Giustizia, a facce alterne)
    c.posa('pietra', cassa(-2.15, 2.15, 61.4, 65.3, 4.9, 5.09, T.istria));
    { const q = new Maglia(); q.faccia([-1.95, 61.6, 5.1], [1.95, 61.6, 5.1], [1.95, 65.1, 5.1], [-1.95, 65.1, 5.1], BIANCO, f % 2 ? uv.giustizia : uv.dadoLeone); c.posa('atlante', q.geo()); }
    // la cuspide di rame, verde di ossido, con gli spigoli più chiari
    { const cusp = new Maglia(); cusp.tri([-4.8, 68, 4.8], [4.8, 68, 4.8], [0, 93.3, 0], f % 2 ? T.rame : T.rameScuro); c.posa('rame', cusp.geo()); c.posa('rame', asta([4.8, 68, 4.8], [0, 93.3, 0], 0.17, 0.06, 4, T.rameChiaro)); }
    c.esci(); }
  c.posa('pietra', cassa(-A1 - 0.25, A1 + 0.25, YB, YB + 0.45, -A1 - 0.25, A1 + 0.25, T.istria)); c.posa('pietra', cassa(-A1 - 0.5, A1 + 0.5, YB + 0.45, YC, -A1 - 0.5, A1 + 0.5, T.istria));
  c.posa('buio', cassa(-BC + 0.3, BC - 0.3, YC - 0.05, YC + 0.03, -BC + 0.3, BC - 0.3, BIANCO)); c.posa('buio', cassa(-BC + 0.3, BC - 0.3, YCT - 0.06, YCT + 0.02, -BC + 0.3, BC - 0.3, BIANCO));
  c.posa('pietra', cassa(-BC - 0.05, BC + 0.05, YCT, 59.3, -BC - 0.05, BC + 0.05, T.istria)); c.posa('pietra', cassa(-BC - 0.55, BC + 0.55, 59.3, 59.9, -BC - 0.55, BC + 0.55, T.istria));
  // le campane e il loro castello
  const campana = [[1, 0], [0.92, 0.1], [0.7, 0.5], [0.58, 1], [0.5, 1.4], [0.36, 1.62], [0.1, 1.72]];
  c.posa('bronzo', tornio(campana, 12, T.bronzo).translate(0, 55.3, 0)); for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]]) c.posa('bronzo', tornio(campana, 8, T.bronzo).scale(0.6, 0.6, 0.6).translate(x, 56, z), true);
  c.posa('pietra', cassa(-BC + 0.9, BC - 0.9, 57.05, 57.35, -0.18, 0.18, T.legno)); c.posa('pietra', cassa(-0.18, 0.18, 57.05, 57.35, -BC + 0.9, BC - 0.9, T.legno));
  const D = 4.95; c.posa('mattoni', uvMetri(cassa(-D, D, 59.9, 66.9, -D, D, BIANCO), 4));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.posa('pietra', cassa(sx * (D - 0.36) - 0.44, sx * (D - 0.36) + 0.44, 59.9, 66.9, sz * (D - 0.36) - 0.44, sz * (D - 0.36) + 0.44, T.istria));
  c.posa('pietra', cassa(-D - 0.07, D + 0.07, 59.9, 60.5, -D - 0.07, D + 0.07, T.istria)); c.posa('pietra', cassa(-D - 0.07, D + 0.07, 66.2, 66.9, -D - 0.07, D + 0.07, T.istria));
  c.posa('pietra', cassa(-D - 0.5, D + 0.5, 66.9, 67.6, -D - 0.5, D + 0.5, T.istria)); c.posa('pietra', cassa(-D - 0.15, D + 0.15, 67.6, 68.02, -D - 0.15, D + 0.15, T.istria));
  // in cima: la sfera e l'arcangelo Gabriele d'oro, con le ali aperte e il braccio levato
  c.posa('rame', cilindro(0.22, 0.5, 0.7, 8, T.rameScuro).translate(0, 92.9, 0)); c.posa('oro', sfera(0.42, T.oro).translate(0, 93.95, 0)); c.posa('oro', figuraGeo(T.oro, 1, 8).scale(1.9, 1.9, 1.9).translate(0, 94.3, 0));
  { const ali = new Maglia(); for (const s of [-1, 1]) { const A = [s * 0.2, 97.1, -0.3], B = [s * 0.5, 95.6, -0.75], Cq = [s * 1.7, 98.9, -1.2], D2 = [s * 1.1, 96.3, -1.0]; ali.tri(A, B, Cq, T.oro); ali.tri(A, Cq, B, T.oro); ali.tri(B, D2, Cq, T.oro); ali.tri(B, Cq, D2, T.oro); } c.posa('oro', ali.geo()); }
  c.esci();
}
function loggetta(c, uv) {
  // nel riferimento del campanile la loggetta sta sul lato est; qui x corre lungo il fronte (verso nord), z verso la basilica.
  // Tre archi coi portoni di bronzo, le colonne binate su alti piedistalli con le nicchie dei bronzi in mezzo, l'attico a rilievi nel rosso
  // di Verona, la balaustrata; davanti la terrazza col cancello di bronzo
  c.entra(CAMPANILE).entra(telaio(11.4, 0, 0, PI / 2));
  const LW = 7.56, ROSSO = T.rossoVerona, YP = 0.9, ARCHI = [-4.385, 0, 4.385], RA = 1.215, YSA = 3.9, PIL = [-6.58, -2.19, 2.19, 6.58];
  c.posa('marmo', uvMetri(cassa(-LW, LW, 0, 8.5, -5.2, -1.3, ROSSO), 5));
  const mg = new Maglia(), bi = new Maglia(), bu = new Maglia(), at = new Maglia(), tr = new Maglia();
  muroArchi(mg, -LW, LW, YP, 5.5, -0.5, ARCHI.map(x => [x, RA, YSA]), T.marmo, 14);
  mg.faccia([LW, 0, -0.5], [LW, 0, -1.3], [LW, 5.5, -1.3], [LW, 5.5, -0.5], T.marmo); mg.faccia([-LW, 0, -1.3], [-LW, 0, -0.5], [-LW, 5.5, -0.5], [-LW, 5.5, -1.3], T.marmo);
  for (const x of ARCHI) { imbotte(bi, x, RA, YSA, YP, -0.5, 0.8, T.istria, 14); archivolto(bi, x, YSA, RA, RA + 0.22, -0.42, 0.1, T.istria, 14); at.faccia([x - RA, YP, -1.28], [x + RA, YP, -1.28], [x + RA, YSA + RA, -1.28], [x - RA, YSA + RA, -1.28], BIANCO, uv.portone);
    c.posa('pietra', cassa(x - 0.2, x + 0.2, YSA + RA + 0.05, YSA + RA + 0.4, -0.5, -0.3, T.istria), true); }
  PIL.forEach((x, i) => { c.posa('marmo', uvMetri(cassa(x - 0.95, x + 0.95, YP, 2.1, -0.5, 0.06, ROSSO), 5)); c.posa('pietra', cassa(x - 1.0, x + 1.0, 2.0, 2.14, -0.5, 0.1, T.istria)); c.posa('pietra', cassa(x - 1.0, x + 1.0, YP, YP + 0.14, -0.5, 0.1, T.istria));
    c.colonna(x - 0.64, 2.14, -0.2, 3.36, 0.2, false, BIANCHI[i % 3]); c.colonna(x + 0.64, 2.14, -0.2, 3.36, 0.2, false, BIANCHI[(i + 1) % 3 + 3]);
    // la trabeazione sporge sopra ogni coppia di colonne
    c.posa('pietra', cassa(x - 0.98, x + 0.98, 5.5, 6.4, -0.5, 0.14, T.istria)); c.posa('pietra', cassa(x - 1.06, x + 1.06, 6.22, 6.4, -0.5, 0.24, T.istria));
    bu.faccia([x - 0.34, 2.45, -0.47], [x + 0.34, 2.45, -0.47], [x + 0.34, 4.25, -0.47], [x - 0.34, 4.25, -0.47], BIANCO); lunetta(bu, x, 4.25, 0.34, -0.47, UV0, BIANCO, 8); archivolto(bi, x, 4.25, 0.34, 0.44, -0.44, 0.05, T.istria, 8);
    c.posa('pietra', cassa(x - 0.4, x + 0.4, 2.3, 2.45, -0.5, -0.2, T.istria)); c.posa('bronzo', figuraGeo(T.bronzoVerde, i % 2, 6).scale(0.86, 0.86, 0.86).translate(x, 2.45, -0.34)); });
  c.posa('marmo', uvMetri(mg.geo(), 5)); c.posa('pietra', bi.geo()); c.posa('buio', bu.geo());
  c.posa('pietra', cassa(-LW - 0.05, LW + 0.05, 5.5, 6.4, -1.3, 0.02, T.istria)); c.posa('pietra', cassa(-LW - 0.12, LW + 0.12, 6.22, 6.4, -1.3, 0.12, T.istria));
  c.posa('marmo', uvMetri(cassa(-LW, LW, 6.4, 8.5, -1.3, -0.3, ROSSO), 5));
  at.faccia([-6.9, 6.58, -0.28], [6.9, 6.58, -0.28], [6.9, 8.32, -0.28], [-6.9, 8.32, -0.28], BIANCO, uv.attico);
  c.posa('pietra', cassa(-LW - 0.15, LW + 0.15, 8.5, 8.8, -5.3, -0.05, T.istria));
  balaustrata(c, -LW, -0.25, LW, -0.25, 8.8, 0.85); balaustrata(c, LW, -0.25, LW, -5.1, 8.8, 0.85); balaustrata(c, -LW, -5.1, -LW, -0.25, 8.8, 0.85);
  // la terrazza davanti: lo zoccolo di rosso di Verona col sedile, la balaustrata bianca, i gradini e il cancello traforato
  c.posa('marmo', uvMetri(cassa(-LW, LW, 0, YP, -1.3, 4.9, ROSSO), 5)); c.posa('pietra', cassa(-LW - 0.02, LW + 0.02, YP - 0.1, YP + 0.02, -1.3, 4.95, T.istria)); c.posa('pietra', cassa(-LW - 0.3, -1.4, 0, 0.42, 4.9, 5.3, T.istria)); c.posa('pietra', cassa(1.4, LW + 0.3, 0, 0.42, 4.9, 5.3, T.istria));
  balaustrata(c, -LW + 0.17, 0, -LW + 0.17, 4.73, YP, 0.95); balaustrata(c, -LW + 0.17, 4.73, -1.3, 4.73, YP, 0.95); balaustrata(c, 1.3, 4.73, LW - 0.17, 4.73, YP, 0.95); balaustrata(c, LW - 0.17, 4.73, LW - 0.17, 0, YP, 0.95);
  for (let i = 0; i < 4; i++) c.posa('marmo', uvMetri(cassa(-1.3, 1.3, 0, YP - (i + 1) * 0.18, 4.9 + i * 0.275, 4.9 + (i + 1) * 0.275, ROSSO), 5));
  tr.faccia([-1.16, YP, 4.73], [1.16, YP, 4.73], [1.16, YP + 1.55, 4.73], [-1.16, YP + 1.55, 4.73], BIANCO, uv.cancello);
  c.posa('atlante', at.geo()); c.posa('traforo', tr.geo());
  c.esci().esci();
}

// ---------- la Torre dell'Orologio ----------
function torre(c, uv) {
  // x corre lungo il fronte (verso est), z verso la piazza; l'origine a metà del fronte, a terra
  c.entra(telaio(36.15, 1, -78.5, Math.atan2(0.511, 0.859)));
  const X0 = -2.75, X1 = 3.65, XC = 0.45, ZR = -8.35, RF = 2.25, YF = 5.6, SCURI = C('#6e2a22');
  c.posa('marmo', uvMetri(cassa(X0, X1, 8.6, 22.9, ZR, 0.15, T.marmo), 5));
  c.posa('marmo', uvMetri(cassa(X0, XC - RF, 0, 8.6, ZR, 0.15, T.marmo), 5)); c.posa('marmo', uvMetri(cassa(XC + RF, X1, 0, 8.6, ZR, 0.15, T.marmo), 5));
  // il fornice verso le Mercerie, davanti e dietro: si passa da parte a parte (le misure per chi cammina stanno in basilica-suolo.js: vanno cambiate insieme).
  // La volta a botte corre per tutta la profondità, metà da ogni fronte; i fianchi sono le facce dei due piedritti, il pavimento è di trachite
  const fornice = () => { const mg = new Maglia(), bi = new Maglia();
    muroArchi(mg, XC - RF, XC + RF, YF, 8.6, 0.15, [[XC, RF, YF]], T.marmo, 14); imbotte(bi, XC, RF, YF, YF, 0.15, (0.15 - ZR) / 2, T.istriaOmbra, 14); archivolto(bi, XC, YF, RF, RF + 0.32, 0.24, 0.12, T.istria, 14);
    bi.faccia([XC - RF, 0.02, 0.15], [XC + RF, 0.02, 0.15], [XC + RF, 0.02, (0.15 + ZR) / 2], [XC - RF, 0.02, (0.15 + ZR) / 2], T.pavimento);
    c.posa('marmo', uvMetri(mg.geo(), 5)); c.posa('pietra', bi.geo());
    c.posa('pietra', cassa(X0 - 0.1, X0 + 0.85, 0, 8, 0.15, 0.32, T.istria)); c.posa('pietra', cassa(X1 - 0.85, X1 + 0.1, 0, 8, 0.15, 0.32, T.istria)); c.posa('pietra', cassa(X0 - 0.16, X0 + 0.91, 7.6, 8, 0.15, 0.4, T.istria)); c.posa('pietra', cassa(X1 - 0.91, X1 + 0.16, 7.6, 8, 0.15, 0.4, T.istria)); };
  fornice(); c.entra(telaio(2 * XC, 0, ZR + 0.15, PI)); fornice();
  { const q = new Maglia(); q.faccia([XC - 2.2, 9.6, 0.17], [XC + 2.2, 9.6, 0.17], [XC + 2.2, 14, 0.17], [XC - 2.2, 14, 0.17], BIANCO, uv.quadrante); c.posa('atlante', q.geo()); }
  c.esci();
  // le cornici dei piani, le lesene coi capitelli, i tre quadri: l'orologio, la Madonna, il leone
  for (const [y0, y1, s] of [[8, 8.6, 0.3], [15.2, 15.6, 0.25], [19, 19.4, 0.25], [22.9, 23.5, 0.5]]) c.posa('pietra', cassa(X0 - s, X1 + s, y0, y1, ZR - s, 0.15 + s, T.istria));
  for (const [ya, yb] of [[8.6, 15.2], [15.6, 19], [19.4, 22.9]]) for (const x of [X0 + 0.2, X1 - 0.2]) { c.posa('pietra', cassa(x - 0.2, x + 0.2, ya, yb, 0.1, 0.28, T.istria)); c.posa('pietra', cassa(x - 0.27, x + 0.27, yb - 0.42, yb, 0.1, 0.36, T.fregio), true); c.posa('pietra', cassa(x - 0.25, x + 0.25, ya, ya + 0.3, 0.1, 0.33, T.istria), true); }
  { const q = new Maglia(), z = 0.17; q.faccia([XC - 2.72, 9.16, z], [XC + 2.72, 9.16, z], [XC + 2.72, 14.6, z], [XC - 2.72, 14.6, z], BIANCO, uv.quadrante);
    q.faccia([XC - 2.72, 15.75, z], [XC + 2.72, 15.75, z], [XC + 2.72, 18.85, z], [XC - 2.72, 18.85, z], BIANCO, uv.madonna); q.faccia([XC - 2.72, 19.55, z], [XC + 2.72, 19.55, z], [XC + 2.72, 22.72, z], [XC - 2.72, 22.72, z], BIANCO, uv.leoneTorre); c.posa('atlante', q.geo()); }
  // il cerchio di pietra attorno al quadrante e il balconcino tondo della Madonna, con la sua ringhiera dorata
  c.posa('pietra', new THREE.TorusGeometry(2.66, 0.09, 5, 40).translate(XC, 11.88, 0.2), true);
  c.posa('pietra', new THREE.CylinderGeometry(1.15, 0.95, 0.3, 12, 1, false, -PI / 2, PI).translate(XC, 15.75, 0.15)); c.posa('oro', colora(new THREE.CylinderGeometry(1.12, 1.12, 0.07, 12, 1, true, -PI / 2, PI).translate(XC, 16.6, 0.15), T.oro), true);
  for (let k = 0; k <= 6; k++) { const a = -PI / 2 + k * PI / 6; c.posa('oro', cassa(-0.02, 0.02, 16.05, 16.6, -0.02, 0.02, T.oro).translate(XC + Math.sin(a) * 1.12, 0, 0.15 + Math.cos(a) * 1.12), true); }
  // la terrazza con la campana e i due Mori di bronzo che la battono col martello
  for (const [xa, za, xb, zb] of [[X0, 0, X1, 0], [X1, 0, X1, ZR + 0.15], [X1, ZR + 0.15, X0, ZR + 0.15], [X0, ZR + 0.15, X0, 0]]) balaustrata(c, xa, za, xb, zb, 23.5, 0.9);
  c.posa('pietra', cilindro(0.5, 0.6, 0.9, 10, T.istria).translate(XC, 23.5, -1.7)); c.posa('bronzo', tornio([[0.95, 0], [0.88, 0.1], [0.67, 0.5], [0.56, 1], [0.5, 1.35], [0.36, 1.58], [0.1, 1.7]], 14, T.bronzo).translate(XC, 24.4, -1.7));
  c.posa('oro', croce(1.45, T.oro).rotateY(PI / 2).translate(XC, 26.05, -1.7));
  for (const s of [-1, 1]) { const x = XC + s * 1.75; c.posa('pietra', cilindro(0.5, 0.5, 0.3, 10, T.istria).translate(x, 23.5, -1.7)); c.posa('bronzo', figuraGeo(T.bronzo, 0, 8).scale(1.38, 1.38, 1.38).rotateY(-s * PI / 2).translate(x, 23.8, -1.7));
    c.posa('bronzo', cassa(Math.min(x - s * 0.15, x - s * 0.95), Math.max(x - s * 0.15, x - s * 0.95), 25.55, 25.63, -1.74, -1.66, T.bronzo)); c.posa('bronzo', cassa(x - s * 0.95 - 0.12, x - s * 0.95 + 0.12, 25.44, 25.74, -1.82, -1.58, T.bronzo)); }
  // le due ali: portico a terra, due piani con gli scuri color vinaccia, la terrazza, poi i due piani aggiunti più indietro
  for (const [xa, xb, fuori] of [[-11.35, X0, 0], [X1, 11.35, 1]]) { const L = xb - xa, xs = [1, 2, 3].map(i => xa + L * (i - 0.5) / 3);
    c.posa('marmo', uvMetri(cassa(xa, xb, 5.1, 12.6, ZR, 0, T.marmo), 5)); c.posa('marmo', uvMetri(cassa(xa, xb, 0, 5.1, ZR, -1.5, T.marmo), 5)); c.posa('marmo', uvMetri(cassa(xa, xb, 12.6, 19, ZR, -1, T.marmo), 5));
    { const bu = new Maglia(); for (let i = 0; i < 3; i++) bu.faccia([xa + L * i / 3, 0, -1.48], [xa + L * (i + 1) / 3, 0, -1.48], [xa + L * (i + 1) / 3, 4.4, -1.48], [xa + L * i / 3, 4.4, -1.48], BIANCO, uv.lampada); c.posa('buio', luci(bu.geo())); }
    c.posa('pietra', cassa(xa, xa + 0.55, 0, 4.4, -1.5, 0, T.istria)); c.posa('pietra', cassa(xb - 0.55, xb, 0, 4.4, -1.5, 0, T.istria)); c.posa('pietra', cassa(xa, xb, 4.4, 5.1, -0.5, 0.06, T.istria)); c.posa('pietra', cassa(xa, xb, 5.1, 5.4, -0.2, 0.28, T.istria));
    c.colonna(xa + L / 3, 0, -0.24, 4.4, 0.24, false, BIANCHI[1]); c.colonna(xa + 2 * L / 3, 0, -0.24, 4.4, 0.24, false, BIANCHI[2]);
    c.posa('pietra', cassa(xa, xb, 8.85, 9.05, -0.1, 0.16, T.istria)); c.posa('pietra', cassa(xa, xb, 12.25, 12.6, -0.1, 0.3, T.istria)); c.posa('pietra', cassa(xa, xb, 18.65, 19, ZR, -0.72, T.istria));
    for (const x of xs) { finestra(c, x, 6.2, 1.1, 1.75, 0, true); finestra(c, x, 9.75, 1.1, 1.95, 0, false, SCURI); finestra(c, x, 13.5, 1.05, 1.9, -1, false, SCURI); finestra(c, x, 16.3, 1.05, 1.7, -1, false, SCURI);
      // il balconcino di ferro sotto la finestra ad arco
      c.posa('pietra', cassa(x - 0.8, x + 0.8, 6.0, 6.08, 0, 0.42, T.istria), true); c.posa('bronzo', cassa(x - 0.8, x + 0.8, 6.85, 6.9, 0.38, 0.42, T.bronzo), true); for (let k = 0; k <= 8; k++) c.posa('bronzo', cassa(x - 0.8 + k * 0.2 - 0.012, x - 0.8 + k * 0.2 + 0.012, 6.08, 6.85, 0.39, 0.41, T.bronzo), true); }
    balaustrata(c, xa, -0.15, xb, -0.15, 12.6, 0.9); balaustrata(c, xa, -1.15, xb, -1.15, 19, 0.9);
    if (fuori) { c.entra(telaio(xb, 0, ZR / 2, PI / 2)); for (const x of [-2.1, 0.6]) { finestra(c, x, 6.2, 1.1, 1.75, 0, true); finestra(c, x, 9.75, 1.1, 1.95, 0, false, SCURI); finestra(c, x + 0.4, 13.5, 1.05, 1.9, 0, false, SCURI); finestra(c, x + 0.4, 16.3, 1.05, 1.7, 0, false, SCURI); } c.esci(); balaustrata(c, xb - 0.15, -1.15, xb - 0.15, ZR + 0.15, 19, 0.9); } }
  c.esci();
}

// ---------- i tre pennoni davanti alla basilica ----------
function pennoni(c) {
  // il basamento di bronzo, verde di patina, è un candelabro a tre ordini con le teste di leone e i festoni; l'antenna è rossa, in cima la sfera dorata
  for (const [x, z] of [[41.6, -41.9], [48, -28.9], [35.2, -54.9]]) { c.entra(telaio(x, 1, z, 26.5 * GRADI));
    c.posa('pietra', cassa(-1.35, 1.35, 0, 0.28, -1.35, 1.35, T.istriaOmbra)); c.posa('pietra', cassa(-1.08, 1.08, 0.28, 0.56, -1.08, 1.08, T.istria)); c.posa('pietra', cilindro(0.82, 0.9, 0.5, 14, T.istria).translate(0, 0.56, 0));
    c.posa('bronzo', tornio([[0.8, 1.06], [0.84, 1.16], [0.84, 1.24], [0.68, 1.36], [0.6, 1.9], [0.7, 1.98], [0.7, 2.06], [0.56, 2.14], [0.5, 2.7], [0.58, 2.8], [0.58, 2.88], [0.4, 3], [0.34, 3.5], [0.41, 3.6], [0.41, 3.68], [0.26, 3.8], [0.22, 4.3], [0.27, 4.36], [0.2, 4.44]], 14, T.bronzoVerde));
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; c.posa('bronzo', sfera(0.19, T.bronzoVerde, 6, 4).scale(1, 1.1, 0.8).translate(Math.cos(a) * 0.63, 1.62, Math.sin(a) * 0.63), true); c.posa('bronzo', sfera(0.15, T.bronzoVerde, 6, 4).translate(Math.cos(a + 1.05) * 0.52, 2.42, Math.sin(a + 1.05) * 0.52), true);
      c.posa('bronzo', colora(new THREE.TorusGeometry(0.3, 0.035, 4, 8, PI).rotateZ(PI).rotateY(-a - 1.05 + PI / 2).translate(Math.cos(a + 1.05) * 0.6, 1.9, Math.sin(a + 1.05) * 0.6), T.bronzoVerde), true); }
    c.posa('pietra', cilindro(0.09, 0.2, 19.6, 8, T.legnoRosso).translate(0, 4.4, 0)); c.posa('oro', sfera(0.26, T.oro).translate(0, 24.2, 0)); c.posa('oro', cassa(-0.3, 0.3, 24.45, 24.85, -0.08, 0.08, T.oro), true);
    c.esci(); }
}

// ---------- il patto ----------
export async function costruisci(contesto) {
  const telefono = !!contesto?.telefono, anis = contesto?.anisotropia ?? 4, specchia = contesto?.specchia ?? (() => {});
  const tex = (t, ripeti) => { const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = anis; x.wrapS = THREE.RepeatWrapping; if (ripeti) x.wrapT = THREE.RepeatWrapping; return x; };
  const atl = dipingiAtlante(), tAtl = tex(atl.tela, false), tMat = tex(dipingiMattoni(), true), tMar = tex(dipingiMarmo(), true), tVen = tex(dipingiVenato(), true), uv = atl.posti;
  const S = p => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  const mat = {
    pietra: S({ roughness: 0.85 }), marmo: S({ map: tMar, roughness: 0.62 }), venato: S({ map: tVen, roughness: 0.45 }), mattoni: S({ map: tMat, roughness: 0.93 }),
    atlante: S({ map: tAtl, roughness: 0.75, emissiveMap: tAtl, emissive: '#ffe7c2', emissiveIntensity: 0 }),
    mosaico: S({ map: tAtl, roughness: 0.42, metalness: 0.35, emissiveMap: tAtl, emissive: '#ffe7c2', emissiveIntensity: 0 }),
    traforo: S({ map: tAtl, roughness: 0.5, metalness: 0.5, alphaTest: 0.5, side: THREE.DoubleSide }),
    piombo: S({ map: tAtl, roughness: 0.58, metalness: 0.12 }), oro: S({ roughness: 0.3, metalness: 1 }), bronzo: S({ roughness: 0.48, metalness: 0.8 }), rame: S({ roughness: 0.65, metalness: 0.3 }),
    vetro: S({ color: '#1b2530', roughness: 0.12, metalness: 0.2, emissiveMap: tAtl, emissive: '#ffffff', emissiveIntensity: 0 }), buio: S({ color: '#191411', roughness: 1, emissiveMap: tAtl, emissive: '#ffffff', emissiveIntensity: 0 }),
  };
  mat.venato.userData.senzaGrana = true; /* i fusti sono marmo lucidato */
  specchia(mat.oro, 1); specchia(mat.bronzo, 0.7); specchia(mat.rame, 0.45); specchia(mat.vetro, 1); specchia(mat.mosaico, 0.55); specchia(mat.piombo, 0.3); specchia(mat.venato, 0.25);

  const c = new Cantiere(telefono, uv);
  basilica(c, uv); campanile(c, uv); loggetta(c, uv); torre(c, uv); pennoni(c);
  const gruppo = new THREE.Group(), dettagli = new THREE.Group(); gruppo.name = 'basilica di San Marco, campanile, loggetta, torre dell\'orologio'; dettagli.name = 'dettagli minuti';
  c.monta(gruppo, dettagli, mat); gruppo.add(dettagli);

  const centro = new THREE.Vector3(CENTRO.x, 20, CENTRO.z);
  return {
    gruppo, cime: [[1, 43], [2, 98.9], [18, 27.5]], senzaCorpo: [1, 2, 18, 19],
    aggiorna(dt, camera, sera) {
      const s = Math.min(1, Math.max(0, sera || 0)), acc = s * s * (3 - 2 * s);
      mat.vetro.emissiveIntensity = acc; mat.buio.emissiveIntensity = acc * 0.9; mat.atlante.emissiveIntensity = acc * 0.16; mat.mosaico.emissiveIntensity = acc * 0.3;
      dettagli.visible = camera.position.distanceToSquared(centro) < 700 * 700;
    },
  };
}
