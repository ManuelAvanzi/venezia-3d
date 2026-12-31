// Campo Santi Giovanni e Paolo (luoghi 9 e 28), rifatto a mano e tutto in codice: nessuna fotografia.
// Dentro ci sono: la basilica di San Zanipolo (la facciata incompiuta di cotto col portale a colonne e arco acuto, il rosone e i due
// oculi, le tre edicole in cima, le arche sepolcrali negli archi ciechi e lungo il fianco, le navate coi tetti di coppi, il transetto
// col finestrone, la cupola di piombo sulla crociera, l'abside poligonale coi finestroni a due ordini, le cappelle del fianco e quella
// del Rosario), la Scuola Grande di San Marco (la facciata di marmi col coronamento a lunette, i due portali, i riquadri in prospettiva
// coi leoni, il fianco sul rio dei Mendicanti), il monumento al Colleoni dentro il suo recinto e la vera da pozzo.
// Le sculture (il cavallo e il cavaliere del Colleoni, i leoni e le storie nei finti portici, i santi delle edicole e delle lunette, i
// capitelli) sono scolpite in codice coi pezzi di scultura.js; i rilievi sono veri: vani che rientrano nel muro, ghiere e cornici che
// sporgono di pochi decimetri. Sul telefono le cose minute non nascono e le sculture sono alleggerite.
// La pianta ricalca quella vera di tools/riferimenti/zanipolo.json; il pavimento del campo sta in zanipolo-suolo.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FINE, condotto, uovo, fondi as fondiScultura, figura as statuaInPiedi, inGinocchio, leone as leoneScolpito, capitello } from './scultura.js';

export const CENTRO = { x: 268, z: -596, raggio: 150 };

// ---------- il riferimento locale ----------
// L'origine è al piede della facciata della basilica, sull'asse; x locale corre lungo l'asse verso l'abside (est-sud-est), z locale va di
// traverso verso mezzogiorno (il campo), y in alto. La facciata della Scuola corre lungo x, a tramontana.
const OX = 240.25, OZ = -603.54, UX = 0.9444, UZ = 0.3289, TAU = Math.PI * 2, RAD = Math.PI / 180;

// le misure della basilica (metri, riferimento locale)
const Y0 = 0.7;
const LN = 14.75, NAVE = 7.5, HA = 21, HAT = 26.6, HN = 33, HC = 36;
const XT0 = 62.75, XT1 = 78.35, XTC = 70.55, ZTN = -23.85, ZTS = 23.45;
const XAB = 93.7, RAB = 8.05;
const VA = [-5, -3, -1, 1, 3, 5].map(k => [XAB + RAB * Math.cos(k * Math.PI / 12), RAB * Math.sin(k * Math.PI / 12)]), ZA = VA[5][1];
// le misure della Scuola Grande: la linea di facciata, i due capi, le quote degli ordini
const ZS = -13.9, SX0 = -28.9, SX1 = -1.1, YZ = 1.9, Y1 = 8.3, Y1T = 9.6, Y2 = 15.7, Y2T = 17.3;
const CORPO = [[SX0, ZS], [SX1, ZS], [3.0, -14.6], [3.5, -23.95], [-9.2, -23.95], [-6.9, -53.25], [-5.1, -53.05], [-5.0, -56.15], [-9.2, -56.25], [-8.9, -63.65], [-25.5, -63.85]];
// il monumento al Colleoni (centro del piedistallo e recinto), la vera da pozzo, i lampioni: le stesse misure stanno in zanipolo-suolo.js
const CX = -7.78, CZ = 28.35, RECINTO = [-12.8, -2.75, 24.05, 32.65], POZZO = [15.1, 33.65];
const LAMPIONI = [[-25.6, 9.6], [-17.2, 19.6], [-24.6, 41.2], [6.2, 40.4], [31.5, 41.6], [55.5, 40.8]];

// i colori veri
const ISTRIA = '#f3efe6', MARMO = '#efe9dc', CIPOLLINO = '#b9bba8', PIOMBO = '#a3abac', BRONZO = '#59675a', ORO = '#b5913a';
const LEGNO = '#6a4a31', BUIO = '#27231f', FERRO = '#262b28';

// ---------- gli attrezzi ----------
const limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const _c = new THREE.Color(), _q = new THREE.Quaternion(), _su = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4();

function caso(seme) {
  let a = seme >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const frazione = v => v - Math.floor(v);

// il colore di vertice: una tinta, con una sfumatura facoltativa (numero o terna) che dipende dal punto
function colora(g, colore, sfuma) {
  const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3); _c.set(colore);
  for (let i = 0; i < n; i++) {
    const f = sfuma ? sfuma(p.getX(i), p.getY(i), p.getZ(i)) : 1, tre = typeof f === 'number';
    c[i * 3] = _c.r * (tre ? f : f[0]); c[i * 3 + 1] = _c.g * (tre ? f : f[1]); c[i * 3 + 2] = _c.b * (tre ? f : f[2]);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

// le coordinate di texture in metri: ogni faccia si proietta sul piano che le sta più di fronte
function uvCassa(g, passo) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.copy(b).sub(a).cross(c.clone().sub(a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), q = [a, b, c];
    for (let k = 0; k < 3; k++) {
      let u, v;
      if (ay >= ax && ay >= az) { u = q[k].x; v = q[k].z; } else if (ax >= az) { u = q[k].z; v = q[k].y; } else { u = q[k].x; v = q[k].y; }
      uv[(i + k) * 2] = u / passo; uv[(i + k) * 2 + 1] = v / passo;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

function daPunti(pos, nor, uv) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function cassa(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).toNonIndexed();
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.deleteAttribute('uv'); return g;
}

// un contorno piano (con eventuali buchi) alzato da c0 a c1; «metti» dice dove vanno le tre coordinate
function prisma(contorno, c0, c1, metti, buchi = [], salta = null) {
  const giusto = (r, orario) => (THREE.ShapeUtils.isClockWise(r) === orario ? r : r.slice().reverse());
  const P = giusto(contorno.map(p => new THREE.Vector2(p[0], p[1])), false), B = buchi.map(b => giusto(b.map(p => new THREE.Vector2(p[0], p[1])), true));
  const tutti = P.concat(...B), pos = [], v = (i, c) => metti(tutti[i].x, tutti[i].y, c);
  for (const t of THREE.ShapeUtils.triangulateShape(P, B)) {
    const [a, b, d] = t, area = (tutti[b].x - tutti[a].x) * (tutti[d].y - tutti[a].y) - (tutti[d].x - tutti[a].x) * (tutti[b].y - tutti[a].y);
    const [i, j, k] = area > 0 ? [a, b, d] : [a, d, b];
    pos.push(...v(i, c1), ...v(j, c1), ...v(k, c1), ...v(i, c0), ...v(k, c0), ...v(j, c0));
  }
  let base = 0;
  for (const anello of [P, ...B]) {
    const n = anello.length;
    /* «salta» toglie i muri di certi lati del contorno (lì il muro lo fa qualcun altro) */
    for (let i = 0; i < n; i++) { const a = base + i, b = base + (i + 1) % n; if (salta && anello === P && salta(tutti[a], tutti[b])) continue; pos.push(...v(a, c0), ...v(b, c0), ...v(b, c1), ...v(a, c0), ...v(b, c1), ...v(a, c1)); }
    base += n;
  }
  // se «metti» specchia il riferimento (o c1 sta sotto c0) tutto esce rovesciato: lo dice il volume, e allora si rigira
  let vol = 0;
  for (let i = 0; i < pos.length; i += 9) vol += pos[i] * (pos[i + 4] * pos[i + 8] - pos[i + 5] * pos[i + 7]) - pos[i + 1] * (pos[i + 3] * pos[i + 8] - pos[i + 5] * pos[i + 6]) + pos[i + 2] * (pos[i + 3] * pos[i + 7] - pos[i + 4] * pos[i + 6]);
  if (vol < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; }
  return daPunti(pos);
}

// un profilo [raggio, quota] fatto girare attorno all'asse verticale che passa per (cx, cz).
// Il profilo va dato salendo lungo la faccia esterna: il fuori sta a destra di chi lo percorre. L'angolo 0 guarda verso +z.
function giro(profilo, n, cx, cz, { da = 0, arco = TAU, passo = 0, liscio = false } = {}) {
  const pos = [], nor = [], uv = [], m = profilo.length, nt = []; let rMax = 0, lung = 0;
  for (const p of profilo) rMax = Math.max(rMax, p[0]);
  for (let j = 0; j + 1 < m; j++) { const dr = profilo[j + 1][0] - profilo[j][0], dy = profilo[j + 1][1] - profilo[j][1], l = Math.hypot(dr, dy) || 1; nt.push([dy / l, -dr / l, l]); }
  const nv = profilo.map((p, j) => { const a = nt[Math.max(0, j - 1)], b = nt[Math.min(m - 2, j)], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  for (let j = 0; j + 1 < m; j++) {
    const [r0, y0] = profilo[j], [r1, y1] = profilo[j + 1], n0 = liscio ? nv[j] : nt[j], n1 = liscio ? nv[j + 1] : nt[j], v0 = lung, v1 = lung + nt[j][2]; lung = v1;
    for (let i = 0; i < n; i++) {
      const f0 = da + arco * i / n, f1 = da + arco * (i + 1) / n, s0 = Math.sin(f0), k0 = Math.cos(f0), s1 = Math.sin(f1), k1 = Math.cos(f1);
      const A = [r0 * s0, y0, r0 * k0, n0[0] * s0, n0[1], n0[0] * k0, f0, v0], B = [r0 * s1, y0, r0 * k1, n0[0] * s1, n0[1], n0[0] * k1, f1, v0];
      const C = [r1 * s1, y1, r1 * k1, n1[0] * s1, n1[1], n1[0] * k1, f1, v1], D = [r1 * s0, y1, r1 * k0, n1[0] * s0, n1[1], n1[0] * k0, f0, v1], tri = [];
      if (r0 > 1e-4) tri.push(A, B, D);
      if (r1 > 1e-4) tri.push(B, C, D);
      for (const q of tri) { pos.push(q[0] + cx, q[1], q[2] + cz); nor.push(q[3], q[4], q[5]); uv.push(passo ? (q[6] - da) * rMax / passo : 0.37, passo ? q[7] / passo : q[1] / 3.6); }
    }
  }
  return daPunti(pos, nor, uv);
}
const ellisse = (a, b, y0, n = 8, tMax = 1.5) => Array.from({ length: n + 1 }, (_, i) => { const t = tMax * i / n; return [a * Math.cos(t), y0 + b * Math.sin(t)]; });
const sfera = (r, yc, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * i / n; return [Math.max(0, r * Math.sin(t)), yc - r * Math.cos(t)]; });

// una falda di tetto: tre o quattro punti [x, y, z], il primo lato è la gronda; i coppi scendono lungo la pendenza
function falda(punti, passo = 3) {
  const P = punti.map(p => new THREE.Vector3(p[0], p[1], p[2])), e = P[1].clone().sub(P[0]).normalize(), n = e.clone().cross(P[P.length - 1].clone().sub(P[0])).normalize();
  if (n.y < 0) n.negate();
  const s = n.clone().cross(e); if (s.y < 0) s.negate();
  const pos = [], nor = [], uv = [], t = new THREE.Vector3();
  for (let i = 1; i + 1 < P.length; i++) {
    const su = t.copy(P[i]).sub(P[0]).cross(P[i + 1].clone().sub(P[0])).dot(n) > 0;
    for (const q of su ? [P[0], P[i], P[i + 1]] : [P[0], P[i + 1], P[i]]) { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); t.copy(q).sub(P[0]); uv.push(t.dot(e) / passo, t.dot(s) / passo); }
  }
  return daPunti(pos, nor, uv);
}

// le sagome ad arco, in un piano (larghezza, altezza)
const sagomaArco = (c, y0, mezza, yImposta, n = 10) => { const p = [[c - mezza, y0], [c + mezza, y0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([c + mezza * Math.cos(a), yImposta + mezza * Math.sin(a)]); } return p; };
const mezzoDisco = (c, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => [c + r * Math.cos(Math.PI * i / n), y + r * Math.sin(Math.PI * i / n)]);
const mezzaCorona = (c, y, rE, rI, n = 12) => [...mezzoDisco(c, y, rE, n), ...mezzoDisco(c, y, rI, n).reverse()];
const sagomaMostra = (c, y0, mE, mI, yImposta, n = 10) => {
  const p = [[c + mE, y0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([c + mE * Math.cos(a), yImposta + mE * Math.sin(a)]); }
  p.push([c - mE, y0], [c - mI, y0]);
  for (let i = n; i >= 0; i--) { const a = Math.PI * i / n; p.push([c + mI * Math.cos(a), yImposta + mI * Math.sin(a)]); }
  p.push([c + mI, y0]); return p;
};
const cerchio = (c, y, r, n = 16) => Array.from({ length: n }, (_, i) => [c + r * Math.cos(TAU * i / n), y + r * Math.sin(TAU * i / n)]);
// il segmento di cerchio (il frontone curvo): dalla corda larga 2 × mezza, con la freccia data
const segmento = (c, y, mezza, freccia, n = 8) => { const R = (mezza * mezza + freccia * freccia) / (2 * freccia), a0 = Math.asin(mezza / R); return Array.from({ length: n + 1 }, (_, i) => { const a = -a0 + 2 * a0 * i / n; return [c - R * Math.sin(a), y + freccia - R + R * Math.cos(a)]; }); };
// l'arco acuto: due archi di cerchio coi centri spostati di cc oltre l'asse; va dall'imposta di destra al colmo e all'imposta di sinistra
function arcoAcuto(c, yi, mezza, cc, n = 6, piu = 0) {
  const r = mezza + cc + piu, aMax = Math.acos(cc / r), p = [];
  for (let i = 0; i <= n; i++) { const a = aMax * i / n; p.push([c - cc + r * Math.cos(a), yi + r * Math.sin(a)]); }
  for (let i = n - 1; i >= 0; i--) { const a = aMax * i / n; p.push([c + cc - r * Math.cos(a), yi + r * Math.sin(a)]); }
  return p;
}
const cuspide = (mezza, cc) => Math.sqrt((mezza + cc) * (mezza + cc) - cc * cc);
const senzaDoppi = p => p.filter((q, i) => { const o = p[(i + p.length - 1) % p.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-4; });
const sagomaAcuta = (c, y0, mezza, yi, cc, n = 6) => senzaDoppi([[c - mezza, y0], [c + mezza, y0], ...arcoAcuto(c, yi, mezza, cc, n)]);
const mostraAcuta = (c, y0, mezza, yi, larga, cc, n = 6) => senzaDoppi([[c + mezza + larga, y0], ...arcoAcuto(c, yi, mezza, cc, n, larga), [c - mezza - larga, y0], [c - mezza, y0], ...arcoAcuto(c, yi, mezza, cc, n).reverse(), [c + mezza, y0]]);
const zy = (a, b, c) => [c, b, a];
const xy = (a, b, c) => [a, b, c];
const pianta = (a, b, c) => [a, c, b];

// i lati di un poligono in pianta: per ciascuno i due capi, il punto di mezzo, l'angolo della normale in fuori e la lunghezza
function lati(P, fn) {
  let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = s * dz / l, nz = -s * dx / l; fn(a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.atan2(nx, nz), l, [nx, nz]); }
}

// un mucchio di geometrie da fondere in una mesh sola: a ciascuna dà le coordinate di texture e il colore
function raccolta(passo = 3) {
  const lista = [];
  return {
    metti(g, colore = '#ffffff', sfuma) { if (!g.attributes.uv) uvCassa(g, passo); colora(g, colore, sfuma); lista.push(g); return g; },
    // una geometria che ha già i suoi colori
    aggiungi(g) { if (!g.attributes.uv) uvCassa(g, passo); if (!g.attributes.color) colora(g, '#ffffff'); lista.push(g); return g; },
    fondi() { return lista.length ? mergeGeometries(lista) : null; },
  };
}
const posa = (x, y, z, giroY = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_su, giroY), new THREE.Vector3(sx, sy, sz));
// una scultura di scultura.js (che ha l'indice) resa come le altre geometrie di qui (senza indice), scalata, girata e messa al suo posto:
// sx, sy, sz la scalano (un rilievo si schiaccia in sz), giroY la gira, poi va in (x, y, z)
// le coordinate di texture prese da una cella dell'atlante secondo la posizione (x, y) dentro un riquadro: per le lastre di marmo dei muri
function daCella(g, cella, x0, x1, y0, y1) { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const q = uvCella(cella, limita((p.getX(i) - x0) / (x1 - x0)), limita((p.getY(i) - y0) / (y1 - y0))); a[i * 2] = q[0]; a[i * 2 + 1] = q[1]; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; }
// il contorno di un vano ad arco a tutto sesto, in senso antiorario da in basso a sinistra: il piede diviso in nb tratti, i fianchi in nl, l'arco in n
function contornoArco(c, y0, mezza, yi, n, nb = 1, nl = 1) {
  const p = [];
  for (let i = 0; i < nb; i++) p.push([c - mezza + 2 * mezza * i / nb, y0]);
  for (let i = 0; i < nl; i++) p.push([c + mezza, y0 + (yi - y0) * i / nl]);
  for (let i = 0; i < n; i++) { const a = Math.PI * i / n; p.push([c + mezza * Math.cos(a), yi + mezza * Math.sin(a)]); }
  for (let i = 0; i < nl; i++) p.push([c - mezza, yi - (yi - y0) * i / nl]);
  return p;
}
// un imbuto: la superficie fra due contorni con lo stesso numero di punti (quello davanti a quota zF, quello in fondo a zB), divisa in «passi»
// lungo la profondità; guarda verso l'interno del vano. tinta(i, j) dà il colore del tratto i del contorno al passo j (stringa o terna)
function imbuto(F, B, zF, zB, passi, tinta) {
  const m = F.length, pos = [], col = []; let area = 0;
  for (let i = 0; i < m; i++) { const a = F[i], b = F[(i + 1) % m]; area += a[0] * b[1] - b[0] * a[1]; }
  const pt = (i, j) => { const t = j / passi, a = F[i % m], b = B[i % m]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, zF + (zB - zF) * t]; };
  for (let i = 0; i < m; i++) for (let j = 0; j < passi; j++) {
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); let k = tinta(i, j); if (typeof k === 'string') { _c.set(k); k = [_c.r, _c.g, _c.b]; }
    for (const q of area > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { pos.push(q[0], q[1], q[2]); col.push(k[0], k[1], k[2]); }
  }
  const g = daPunti(pos); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
// il catino a conchiglia di una lunetta: le coste a ventaglio dal cardine (in basso al centro) all'orlo di raggio r, che sta a quota z0;
// il fondo rientra di «fonda»; guarda verso +z
function conchiglia(xc, yb, r, z0, fonda, coste, chiaro, scuro) {
  const na = coste * 2, ns = 2 + 2 * FINE, pos = [], col = [], c1 = new THREE.Color(chiaro), c2 = new THREE.Color(scuro);
  const pt = (i, j) => { const a = Math.PI * i / na, s = j / ns; return [xc + r * s * Math.cos(a), yb + r * s * Math.sin(a), z0 - fonda * Math.sqrt(Math.max(0, 1 - s * s)) + (i % 2 ? 0 : 0.085 * r * Math.sin(Math.PI * s))]; };
  for (let i = 0; i < na; i++) for (let j = 0; j < ns; j++) {
    const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j + 1), D = pt(i + 1, j), k = Math.floor((i + 1) / 2) % 2 ? c1 : c2, f = 0.8 + 0.2 * (j + 0.5) / ns;
    for (const q of j ? [A, B, C, A, C, D] : [A, B, C]) { pos.push(q[0], q[1], q[2]); col.push(k.r * f, k.g * f, k.b * f); }
  }
  const g = daPunti(pos); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
// le coordinate di texture tutte in un punto di una cella dell'atlante (per i pezzi lisci che usano un materiale con l'atlante)
function inCella(g, cella, u = 0.5, v = 0.5) { const n = g.attributes.position.count, a = new Float32Array(n * 2), [s, t] = uvCella(cella, u, v); for (let i = 0; i < n; i++) { a[i * 2] = s; a[i * 2 + 1] = t; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; }
function scolpita(g, x = 0, y = 0, z = 0, giroY = 0, sx = 1, sy = sx, sz = sx) { const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose(); n.applyMatrix4(posa(x, y, z, giroY, sx, sy, sz)); if (sx * sy * sz < 0) rovescia(n); return n; }
// se la scala specchia, i triangoli vanno rigirati
function rovescia(g) { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], n = a.itemSize, v = a.array; for (let i = 0; i + 3 * n <= v.length; i += 3 * n) for (let j = 0; j < n; j++) { const t = v[i + n + j]; v[i + n + j] = v[i + 2 * n + j]; v[i + 2 * n + j] = t; } } return g; }
// una modanatura: il profilo [sporto, quota] (dal basso in alto lungo la faccia) tirato da a0 ad a1; «metti» dice dove vanno sporto, quota e lunghezza
const modanatura = (profilo, a0, a1, metti, dietro = 0) => prisma([[dietro, profilo[0][1]], ...profilo, [dietro, profilo[profilo.length - 1][1]]], a0, a1, metti);
// una calotta a costoloni: la sezione è un'ellisse (a in pianta, b in alto) percorsa da t = 0 a tMax; «coste» cordoni di piombo in rilievo vero,
// larghi 2 × mezza e alti «alto» al piede, che si assottigliano salendo. Le coordinate di texture ripetono una cella dell'atlante a ogni lastra
// (da cordone a cordone, e ogni «perLastra» passi lungo l'arco); le normali sono morbide
function calottaCostoloni(cx, cz, a, b, y0, tMax, coste, nArco, { mezza = 0.1, alto = 0.08, cella = 'piombo', perLastra = FINE, tonda = FINE > 1, tinta = PIOMBO, varia = 0.16 } = {}) {
  const S = TAU / coste, tappe = tonda ? [[0, 1], [0.5, 0.6], [1, 0], [-1, 0], [-0.5, 0.6]] : [[0, 1], [1, 0], [-1, 0]], nt = tappe.length, nA = coste * nt, V = [], N = [];
  for (let j = 0; j <= nArco; j++) {
    const t = tMax * j / nArco, r = a * Math.cos(t), y = y0 + b * Math.sin(t), w = Math.min(mezza / Math.max(r, 0.2), S * 0.3), h = alto * (0.4 + 0.6 * r / a);
    for (let i = 0; i <= nA; i++) { const k = Math.floor(i / nt), [d, e] = tappe[i % nt], f = (d < 0 ? k + 1 : k) * S + d * w, rr = r + h * e; V.push([cx + rr * Math.sin(f), y + h * e * 0.3 * Math.sin(t), cz + rr * Math.cos(f), d < 0 ? 1 + d * w / S : d * w / S]); N.push([0, 0, 0]); }
  }
  const quadri = [], L1 = nA + 1, piu = (n, p, q, r) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; n[0] += uy * vz - uz * vy; n[1] += uz * vx - ux * vz; n[2] += ux * vy - uy * vx; };
  for (let j = 0; j < nArco; j++) for (let i = 0; i < nA; i++) { const A = j * L1 + i, B = A + 1, D = A + L1, C = D + 1; quadri.push([A, B, C, D, i, j]); for (const [p, q, r] of [[A, B, D], [B, C, D]]) for (const k of [p, q, r]) piu(N[k], V[p], V[q], V[r]); }
  for (let j = 0; j <= nArco; j++) { const p = N[j * L1], q = N[j * L1 + nA]; for (let k = 0; k < 3; k++) p[k] = q[k] = p[k] + q[k]; }
  for (const n of N) { const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
  const pos = [], nor = [], uv = [], col = []; _c.set(tinta);
  for (const [A, B, C, D, i, j] of quadri) {
    const tono = 1 - varia + varia * frazione(Math.sin((Math.floor(i / nt) * 7.13 + Math.floor(j / perLastra) * 3.71) * 78.233) * 43758.5453);
    const u0 = V[A][3], u1 = i % nt === nt - 1 ? 1 : V[B][3], v0 = (j % perLastra) / perLastra, v1 = v0 + 1 / perLastra, q = { [A]: [u0, v0], [B]: [u1, v0], [C]: [u1, v1], [D]: [u0, v1] };
    for (const k of [A, B, D, B, C, D]) { pos.push(V[k][0], V[k][1], V[k][2]); nor.push(...N[k]); uv.push(...uvCella(cella, q[k][0], q[k][1])); col.push(_c.r * tono, _c.g * tono, _c.b * tono); }
  }
  const g = daPunti(pos, nor, uv); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// ---------- le tre tele ----------
// la tela è dipinta in punti «logici»: sui computer (FINE = 2) ha il doppio dei punti veri e i tratti escono più fini
function tela(lato, dipingi, anisotropia) {
  const t = document.createElement('canvas'); t.width = t.height = lato * FINE; const c = t.getContext('2d'); c.scale(FINE, FINE); dipingi(c, lato);
  const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = Math.min(8, anisotropia || 1); return x;
}
function macchia(c, L, x, y, r, rgb, alfa) {
  for (const dx of [0, -L, L]) for (const dy of [0, -L, L]) {
    const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, `rgba(${rgb},${alfa})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
  }
}
// il cotto di San Zanipolo: 3 m di lato, quaranta corsi coi giunti di malta sfalsati, più bruno e più consumato di un muro nuovo. I mattoni
// non sono uguali: le cotture vanno dal giallo al violaceo, qualche corso è di teste, la faccia ha la sua luce e la sua ombra
function dipingiMattone(c, L) {
  const rnd = caso(17), file = 40, h = L / file, lung = L / 12, giunto = FINE > 1 ? 1.7 : 2.6;
  c.fillStyle = '#b7a794'; c.fillRect(0, 0, L, L);
  for (let i = 0; i < 6000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(96,74,60,0.16)' : 'rgba(246,236,218,0.16)'; c.fillRect(rnd() * L, rnd() * L, 0.6 + rnd() * 1.6, 0.6 + rnd() * 1.2); }
  for (let r = 0; r < file; r++) {
    const teste = rnd() < 0.15, n = teste ? 24 : 12, lu = L / n, sf = (r % 2 ? lung / 2 : 0) + Math.floor(rnd() * 5) * 3.5, y = r * h + giunto / 2, a = h - giunto;
    for (let k = 0; k < n; k++) {
      const t = rnd(), luce = 0.88 + rnd() * 0.2; let R = 190, G = 112, B = 84;
      if (t < 0.12) { R = 160; G = 90; B = 72; } else if (t < 0.26) { R = 208; G = 136; B = 100; } else if (t < 0.32) { R = 206; G = 162; B = 126; } else if (t < 0.4) { R = 142; G = 86; B = 76; } else if (t < 0.44) { R = 118; G = 80; B = 82; }
      const w = lu - giunto - rnd() * 1.2, x0 = k * lu + sf + giunto / 2, fx = rnd() * w * 0.6, fw = w * (0.2 + rnd() * 0.4), fa = rnd() < 0.5 ? 'rgba(70,34,24,0.16)' : 'rgba(255,214,170,0.13)', sbeccato = rnd() < 0.12, sx = rnd() * w, sy = rnd() * a;
      for (const dx of [0, -L]) {
        const x = x0 + dx; c.fillStyle = `rgb(${Math.round(R * luce)},${Math.round(G * luce)},${Math.round(B * luce)})`; c.fillRect(x, y, w, a);
        c.fillStyle = fa; c.fillRect(x + fx, y, fw, a);
        c.fillStyle = 'rgba(255,238,216,0.17)'; c.fillRect(x, y, w, a * 0.16); c.fillStyle = 'rgba(40,18,10,0.24)'; c.fillRect(x, y + a * 0.84, w, a * 0.16);
        c.fillStyle = 'rgba(40,18,10,0.14)'; c.fillRect(x + w - 1, y, 1, a);
        if (sbeccato) { c.fillStyle = 'rgba(206,190,170,0.5)'; c.fillRect(x + sx, y + sy, 3 + sx % 4, 2); }
      }
    }
  }
  for (let i = 0; i < 12000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(60,30,20,0.10)' : 'rgba(255,232,212,0.08)'; c.fillRect(rnd() * L, rnd() * L, 0.7 + rnd() * 2, 0.7 + rnd() * 2); }
  for (let i = 0; i < 20; i++) macchia(c, L, rnd() * L, rnd() * L, 60 + rnd() * 160, rnd() < 0.55 ? '84,56,48' : '232,214,196', 0.1);
  // qualche colatura chiara di sali
  for (let i = 0; i < 7; i++) { const x = rnd() * L, y = rnd() * L, w = 8 + rnd() * 22, lunga = 90 + rnd() * 200; for (const dy of [0, -L]) { const g = c.createLinearGradient(0, y + dy, 0, y + dy + lunga); g.addColorStop(0, 'rgba(236,226,210,0.16)'); g.addColorStop(1, 'rgba(236,226,210,0)'); c.fillStyle = g; c.fillRect(x, y + dy, w, lunga); } }
}
// i coppi: 3 m di lato, sedici file che scendono verso la gronda
function dipingiCoppi(c, L) {
  const rnd = caso(5), file = 16, w = L / file, alt = L / 8;
  for (let k = 0; k < file; k++) {
    const sf = Math.floor(rnd() * alt);
    for (let r = 0; r < 8; r++) {
      const t = rnd(), luce = 0.92 + rnd() * 0.16; let R = 190, G = 114, B = 80;
      if (t < 0.14) { R = 174; G = 100; B = 72; } else if (t < 0.28) { R = 202; G = 130; B = 92; } else if (t < 0.33) { R = 198; G = 148; B = 110; } else if (t < 0.38) { R = 152; G = 98; B = 78; }
      for (const dy of [0, -L]) {
        const y = r * alt + sf + dy;
        c.fillStyle = `rgb(${Math.round(R * luce)},${Math.round(G * luce)},${Math.round(B * luce)})`; c.fillRect(k * w, y, w, alt);
        c.fillStyle = 'rgba(40,20,12,0.45)'; c.fillRect(k * w, y + alt - 6, w, 6);
        c.fillStyle = 'rgba(255,236,212,0.12)'; c.fillRect(k * w, y + alt - 20, w, 12);
      }
    }
    const g = c.createLinearGradient(k * w, 0, (k + 1) * w, 0);
    g.addColorStop(0, 'rgba(30,14,8,0.55)'); g.addColorStop(0.18, 'rgba(30,14,8,0.12)'); g.addColorStop(0.5, 'rgba(255,240,220,0.14)'); g.addColorStop(0.82, 'rgba(30,14,8,0.12)'); g.addColorStop(1, 'rgba(30,14,8,0.55)');
    c.fillStyle = g; c.fillRect(k * w, 0, w, L);
  }
  for (let i = 0; i < 6000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(50,30,20,0.10)' : 'rgba(255,230,200,0.07)'; c.fillRect(rnd() * L, rnd() * L, 1 + rnd() * 2, 1 + rnd() * 3); }
  for (let i = 0; i < 16; i++) macchia(c, L, rnd() * L, rnd() * L, 50 + rnd() * 120, rnd() < 0.6 ? '70,66,52' : '226,206,176', 0.1);
}

// la terza tela è un atlante: i marmi e i rilievi della Scuola, le vetrate, gli archetti pensili, la transenna dell'abside, le porte
const LA = 2048;
const CELLE = {
  parete: [4, 4, 776, 600], marmo: [788, 4, 432, 576], vetrata: [1228, 4, 512, 1280], porta: [1748, 4, 256, 384], liscio: [1748, 396, 256, 256],
  pozzo: [4, 876, 512, 96], transenna: [4, 1296, 512, 160], archetti: [0, 1470, 2048, 114], piombo: [16, 1604, 320, 320],
};
// dal riquadro di una cella (u, v da 0 a 1, v in alto) alle coordinate di texture; un pixel e mezzo di margine contro le sbavature
const uvCella = (nome, u, v) => { const [x, y, w, h] = CELLE[nome], m = nome === 'archetti' ? 0 : 1.5; return [(x + m + u * (w - 2 * m)) / LA, 1 - (y + h - 1.5 - v * (h - 3)) / LA]; };

// un marmo venato: il fondo, qualche nuvola pallida, e le vene morbide (ognuna è una curva passata tre volte: larga e tenue, poi sottile);
// «deriva» le fa correre di sbieco
function venature(c, rnd, x, y, w, h, fondo, vena, n = 10, deriva = 0) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = fondo; c.fillRect(x, y, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < n * 0.5; i++) { const r = (0.15 + rnd() * 0.3) * Math.min(w, h), px = x + rnd() * w, py = y + rnd() * h, g = c.createRadialGradient(px, py, 0, px, py, r), k = rnd() < 0.5 ? '255,253,246' : '128,124,128'; g.addColorStop(0, `rgba(${k},0.1)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2); }
  for (let i = 0; i < n; i++) {
    const Q = [], d = deriva + (rnd() - 0.5) * 10, a = 0.1 + rnd() * 0.2, l = 0.5 + rnd() * 1.5; let px = x + rnd() * (w + Math.abs(deriva) * 6) - (deriva > 0 ? deriva * 6 : 0), py = y - 14;
    while (py < y + h + 14) { Q.push([px, py]); px += (rnd() - 0.5) * 20 + d; py += 9 + rnd() * 18; }
    Q.push([px, py]); c.strokeStyle = vena;
    for (const [k, f] of [[5, 0.15], [2.2, 0.4], [1, 1]]) {
      c.globalAlpha = a * f; c.lineWidth = l * k; c.beginPath(); c.moveTo(Q[0][0], Q[0][1]);
      for (let j = 1; j + 1 < Q.length; j++) c.quadraticCurveTo(Q[j][0], Q[j][1], (Q[j][0] + Q[j + 1][0]) / 2, (Q[j][1] + Q[j + 1][1]) / 2);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < w * h / 90; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(90,84,70,0.05)'; c.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  c.restore();
}
// un disco di marmo colorato con l'anello bianco
function tondo(c, x, y, r, tinta) { c.fillStyle = '#f4efe2'; c.beginPath(); c.arc(x, y, r * 1.16, 0, TAU); c.fill(); c.fillStyle = tinta; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0.12)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
const PORFIDO = '#8e3a3d', SERPENTINO = '#4a7a60';
function dipingiAtlante(c, L) {
  const rnd = caso(41); c.fillStyle = '#e9e3d6'; c.fillRect(0, 0, L, L);
  // il paramento della Scuola: lastre di marmo greco a corsi coi giunti sfalsati; ogni lastra ha il suo tono e le sue vene morbide, che
  // corrono di sbieco ora da una parte ora dall'altra (la cella copre 5,36 m per 9,05: dieci corsi, quattro lastre per corso)
  {
    const [x, y, w, h] = CELLE.parete, corsi = 10, hc = h / corsi, lc = w / 4;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    for (let j = 0; j < corsi; j++) for (let i = -1; i < 4; i++) {
      const px = x + (i + (j % 2 ? 0.5 : 0)) * lc, py = y + j * hc, t = Math.round((rnd() - 0.5) * 12);
      venature(c, rnd, px, py, lc, hc, `rgb(${238 + t},${233 + t},${222 + t})`, '#7b7f8c', 4, (i + j) % 2 ? 7 : -7);
      c.fillStyle = 'rgba(88,82,70,0.4)'; c.fillRect(px, py, 0.9, hc); c.fillRect(px, py, lc, 0.5); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(px + 0.9, py, 0.7, hc); c.fillRect(px, py + 0.5, lc, 0.4);
    }
    c.restore();
  }
  // la specchiatura di marmo: pavonazzetto venato, la cornice a fasce, il tondo di porfido nel quadro coi pennacchi verdi
  {
    const [x, y, w, h] = CELLE.marmo; venature(c, rnd, x, y, w, h, '#ebe4d6', '#7f7a86', 26);
    c.strokeStyle = '#a9605a'; c.lineWidth = 7; c.strokeRect(x + 22, y + 22, w - 44, h - 44); c.strokeStyle = '#f6f1e6'; c.lineWidth = 3; c.strokeRect(x + 31, y + 31, w - 62, h - 62);
    const cx = x + w / 2, cy = y + h / 2, q = w * 0.3;
    c.fillStyle = SERPENTINO; c.fillRect(cx - q, cy - q, q * 2, q * 2); c.fillStyle = '#f1ebdd'; c.beginPath(); c.arc(cx, cy, q * 0.98, 0, TAU); c.fill(); tondo(c, cx, cy, q * 0.74, PORFIDO);
    tondo(c, cx, y + h * 0.13, w * 0.07, SERPENTINO); tondo(c, cx, y + h * 0.87, w * 0.07, SERPENTINO);
  }
  { const [x, y, w, h] = CELLE.liscio; venature(c, rnd, x, y, w, h, '#ece6d9', '#8b8690', 14); c.strokeStyle = 'rgba(120,112,98,0.3)'; c.lineWidth = 1.5; c.strokeRect(x + 2, y + 2, w - 4, h - 4); }

  // le vetrate: rulli piombati con le fasce e i tondi colorati. Sono dipinte chiare, come la luce che di sera ne esce: di giorno le scurisce
  // il colore del materiale
  {
    const [x, y, w, h] = CELLE.vetrata, passo = 16; c.fillStyle = '#34424e'; c.fillRect(x, y, w, h);
    for (let j = 0; j * passo < h; j++) for (let i = 0; i * passo < w + passo; i++) {
      const t = rnd(), px = x + i * passo + (j % 2 ? passo / 2 : 0), py = y + j * passo + passo / 2;
      c.fillStyle = t < 0.1 ? 'rgb(206,84,66)' : t < 0.2 ? 'rgb(72,116,204)' : t < 0.27 ? 'rgb(226,184,84)' : `rgb(${Math.round(150 + rnd() * 50)},${Math.round(170 + rnd() * 44)},${Math.round(170 + rnd() * 40)})`;
      c.beginPath(); c.arc(px, py, passo * 0.43, 0, TAU); c.fill();
    }
    for (let k = 0; k < 6; k++) { const py = y + 110 + k * 200; c.fillStyle = k % 2 ? 'rgb(62,104,196)' : 'rgb(198,72,58)'; c.fillRect(x, py, w, 22); c.fillStyle = 'rgb(224,184,90)'; c.fillRect(x, py + 26, w, 5); }
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.strokeStyle = 'rgba(16,18,20,0.8)'; c.lineWidth = 2.5; for (let i = 0; i <= w; i += 64) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i, y + h); c.stroke(); } for (let j = 0; j <= h; j += 80) { c.beginPath(); c.moveTo(x, y + j); c.lineTo(x + w, y + j); c.stroke(); } c.restore();
  }
  // il portone di legno: tavole, specchiature e borchie
  {
    const [x, y, w, h] = CELLE.porta; c.fillStyle = '#573a26'; c.fillRect(x, y, w, h);
    for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(${i % 2 ? '30,18,10' : '120,86,58'},0.18)`; c.fillRect(x + i * w / 8, y, w / 8 - 1, h); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { const px = x + 14 + i * w / 2, py = y + 14 + j * h / 4, pw = w / 2 - 28, ph = h / 4 - 26; c.fillStyle = 'rgba(28,16,8,0.4)'; c.fillRect(px, py, pw, ph); c.fillStyle = '#684630'; c.fillRect(px + 5, py + 5, pw - 10, ph - 10); c.fillStyle = '#2a211a'; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { c.beginPath(); c.arc(px + 5 + u * (pw - 10), py + 5 + v * (ph - 10), 3, 0, TAU); c.fill(); } }
    c.fillStyle = 'rgba(20,12,6,0.65)'; c.fillRect(x + w / 2 - 2, y, 4, h);
  }

  // il giro di festoni della vera da pozzo
  {
    const [x, y, w, h] = CELLE.pozzo; venature(c, rnd, x, y, w, h, '#e6dfcf', '#8d8778', 8); c.strokeStyle = 'rgba(92,84,68,0.7)'; c.lineWidth = 4;
    for (let i = 0; i < 4; i++) { const x0 = x + i * w / 4; c.beginPath(); c.moveTo(x0 + 8, y + h * 0.26); c.quadraticCurveTo(x0 + w / 8, y + h * 1.0, x0 + w / 4 - 8, y + h * 0.26); c.stroke(); c.fillStyle = '#d2c9b4'; c.beginPath(); c.arc(x0 + w / 8, y + h * 0.3, h * 0.15, 0, TAU); c.fill(); c.stroke(); }
  }
  // la transenna dell'abside: lastra bianca coi quadrilobi traforati
  {
    const [x, y, w, h] = CELLE.transenna; c.fillStyle = '#f2eee4'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(120,112,96,0.5)'; c.fillRect(x, y, w, 7); c.fillRect(x, y + h - 9, w, 9);
    for (let i = 0; i < 8; i++) { const cx = x + (i + 0.5) * w / 8, cy = y + h / 2, r = h * 0.11; c.fillStyle = '#8d8676'; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.arc(cx + dx * r * 0.9, cy + dy * r * 0.9, r, 0, TAU); c.fill(); } c.fillStyle = 'rgba(120,112,96,0.55)'; c.fillRect(x + (i + 1) * w / 8 - 3, y + 7, 6, h - 16); }
  }

  // gli archetti pensili sotto le gronde: pietra chiara, il cotto in ombra dentro gli archetti acuti
  {
    const [x, y, w, h] = CELLE.archetti, n = 26, p = w / n; c.fillStyle = '#efe9dc'; c.fillRect(x, y, w, h);
    for (let i = 0; i < n; i++) {
      const x0 = x + i * p, g = c.createLinearGradient(0, y + h * 0.3, 0, y + h); g.addColorStop(0, '#6e3f31'); g.addColorStop(1, '#a8644c'); c.fillStyle = g;
      c.beginPath(); c.moveTo(x0 + p * 0.14, y + h); c.lineTo(x0 + p * 0.14, y + h * 0.62); c.quadraticCurveTo(x0 + p * 0.16, y + h * 0.4, x0 + p * 0.5, y + h * 0.3); c.quadraticCurveTo(x0 + p * 0.84, y + h * 0.4, x0 + p * 0.86, y + h * 0.62); c.lineTo(x0 + p * 0.86, y + h); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(100,92,78,0.45)'; c.fillRect(x, y + h * 0.2, w, 3); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x, y, w, 4);
  }
  // una lastra di piombo: chiara (la scurisce il colore del metallo), macchiata dall'ossido e rigata dall'acqua; in basso l'orlo
  // ribattuto sulla lastra di sotto, ai lati l'ombra dei cordoni
  {
    const [x, y, w, h] = CELLE.piombo; c.fillStyle = '#d6dad9'; c.fillRect(x - 10, y - 10, w + 20, h + 20); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    for (let i = 0; i < 30; i++) macchia(c, L, x + rnd() * w, y + rnd() * h, 30 + rnd() * 90, rnd() < 0.5 ? '250,252,252' : '120,128,132', 0.05 + rnd() * 0.05);
    for (let i = 0; i < 70; i++) { const px = x + rnd() * w, py = y + rnd() * h * 0.7, lunga = 30 + rnd() * 120, g = c.createLinearGradient(0, py, 0, py + lunga); g.addColorStop(0, 'rgba(244,248,248,0)'); g.addColorStop(0.3, rnd() < 0.6 ? 'rgba(244,248,248,0.2)' : 'rgba(90,98,104,0.16)'); g.addColorStop(1, 'rgba(244,248,248,0)'); c.fillStyle = g; c.fillRect(px, py, 0.8 + rnd() * 2.4, lunga); }
    for (let i = 0; i < 900; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(70,78,84,0.1)'; c.fillRect(x + rnd() * w, y + rnd() * h, 0.8 + rnd() * 2, 0.8 + rnd() * 2); }
    for (const [x0, x1] of [[x, x + w * 0.09], [x + w, x + w * 0.91]]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(60,68,74,0.42)'); g.addColorStop(1, 'rgba(60,68,74,0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), h); }
    { const g = c.createLinearGradient(0, y + h - 26, 0, y + h); g.addColorStop(0, 'rgba(60,68,74,0)'); g.addColorStop(0.72, 'rgba(60,68,74,0.34)'); g.addColorStop(0.8, 'rgba(250,252,252,0.4)'); g.addColorStop(1, 'rgba(70,78,84,0.5)'); c.fillStyle = g; c.fillRect(x, y + h - 26, w, 26); }
    c.restore();
  }
}

// una lastra piana: un contorno nel piano (a, b) alla quota q della terza coordinata, con le coordinate di texture prese da una cella
// dell'atlante; «verso» dice da che parte guarda, «riquadro» [a0, a1, b0, b1] che cosa della cella copre (se manca: tutto il contorno)
function lastra(contorno, q, metti, cella, verso, riquadro) {
  const P = contorno.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(P)) P.reverse();
  const [a0, a1, b0, b1] = riquadro ?? [Math.min(...P.map(p => p.x)), Math.max(...P.map(p => p.x)), Math.min(...P.map(p => p.y)), Math.max(...P.map(p => p.y))];
  const pos = [], nor = [], uv = [], l = Math.hypot(...verso) || 1, N = verso.map(v => v / l);
  for (const t of THREE.ShapeUtils.triangulateShape(P, [])) {
    const v = t.map(i => metti(P[i].x, P[i].y, q)), e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
    const d = (e1[1] * e2[2] - e1[2] * e2[1]) * N[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * N[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * N[2];
    for (const k of d >= 0 ? [0, 1, 2] : [0, 2, 1]) { const i = t[k]; pos.push(...v[k]); nor.push(...N); uv.push(...uvCella(cella, (P[i].x - a0) / (a1 - a0), (P[i].y - b0) / (b1 - b0))); }
  }
  return daPunti(pos, nor, uv);
}
// una striscia dell'atlante che si ripete: da P a Q lungo il piede, alta H; «lunga» è quanti metri vale la cella
function striscia(P, Q, H, cella, lunga, verso) {
  const d = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], L = Math.hypot(...d), n = Math.max(1, Math.ceil(L / lunga - 1e-6)), pos = [], nor = [], uv = [], l = Math.hypot(...verso) || 1, N = verso.map(v => v / l);
  const dritto = (d[1] * H[2] - d[2] * H[1]) * N[0] + (d[2] * H[0] - d[0] * H[2]) * N[1] + (d[0] * H[1] - d[1] * H[0]) * N[2] >= 0;
  for (let i = 0; i < n; i++) {
    const t0 = i * lunga / L, t1 = Math.min(1, (i + 1) * lunga / L), u1 = (t1 - t0) * L / lunga;
    const A = [P[0] + d[0] * t0, P[1] + d[1] * t0, P[2] + d[2] * t0], B = [P[0] + d[0] * t1, P[1] + d[1] * t1, P[2] + d[2] * t1], C = [B[0] + H[0], B[1] + H[1], B[2] + H[2]], D = [A[0] + H[0], A[1] + H[1], A[2] + H[2]], q = [[A, 0, 0], [B, u1, 0], [C, u1, 1], [D, 0, 1]];
    for (const k of dritto ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(...q[k][0]); nor.push(...N); uv.push(...uvCella(cella, q[k][1], q[k][2])); }
  }
  return daPunti(pos, nor, uv);
}

// ---------- i pezzi che si ripetono ----------
// la colonna di marmo (portale della basilica, portale della Scuola, piedistallo del Colleoni): alta 4,6 col piede a quota 0, si scala.
// Il plinto, la base attica, il fusto di cipollino con l'entasi e le vene, il collarino, il capitello a foglie scolpito, l'abaco
function geometriaColonna() {
  const r = raccolta(3.6), n = 8 * FINE, fusto = [], vene = (x, y, z) => 0.93 + 0.07 * Math.sin(y * 4.3 + Math.atan2(x, z) * 3 + Math.sin(y * 1.7) * 2);
  r.metti(cassa(-0.37, 0.37, 0, 0.14, -0.37, 0.37), ISTRIA);
  r.metti(giro([[0.36, 0.14], [0.375, 0.18], [0.36, 0.23], [0.315, 0.25], [0.3, 0.29], [0.33, 0.32], [0.335, 0.36], [0.3, 0.4], [0.282, 0.42]], n, 0, 0, { liscio: true }), ISTRIA);
  for (let i = 0; i <= 8; i++) { const t = i / 8; fusto.push([0.28 - 0.035 * t * t, 0.42 + t * 3.44]); }
  r.metti(giro(fusto, n, 0, 0, { liscio: true }), CIPOLLINO, vene);
  r.metti(giro([[0.245, 3.86], [0.275, 3.885], [0.275, 3.915], [0.245, 3.94]], n, 0, 0, { liscio: true }), ISTRIA);
  r.aggiungi(scolpita(capitello({ tinta: ISTRIA }), 0, 3.94, 0, 0, 0.245));
  r.metti(cassa(-0.4, 0.4, 4.5, 4.6, -0.4, 0.4), ISTRIA);
  return r.fondi();
}
// una colonnina con base e capitello: raggio 1 e altezza 1 (si scala), il piede nell'origine e l'asse lungo y
function geometriaColonnina(lati = 4 + 2 * FINE) { const r = raccolta(3.6); r.metti(giro([[1.5, 0], [1.5, 0.04], [1.1, 0.07], [1, 0.09], [1, 0.9], [1.25, 0.915], [1.05, 0.93], [1.6, 0.98], [1.6, 1], [0, 1]], lati, 0, 0, { liscio: true }), ISTRIA); return r.fondi(); }

// l'edicola a tabernacolo in cima alla facciata: il basamento a gradini, quattro colonnine, gli archi acuti e i timpani sui quattro lati,
// i pinnacoli agli angoli, la cuspide a otto facce col fiore, e dentro il santo scolpito (le opzioni sono quelle di figura); guarda verso +z
function geometriaEdicola(santo) {
  const r = raccolta(3.6), col = geometriaColonnina();
  r.metti(cassa(-0.9, 0.9, 0, 0.28, -0.9, 0.9), ISTRIA); r.metti(cassa(-0.78, 0.78, 0.28, 0.42, -0.78, 0.78), '#e9e4d8'); r.metti(cassa(-0.72, 0.72, 0.42, 0.6, -0.72, 0.72), ISTRIA);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    r.aggiungi(col.clone().applyMatrix4(posa(sx * 0.56, 0.6, sz * 0.56, 0, 0.085, 1.85, 0.085)));
    r.metti(giro([[0.11, 2.45], [0.11, 3.3], [0.15, 3.33], [0.15, 3.42], [0.02, 4.25]], 4, sx * 0.6, sz * 0.6, { da: Math.PI / 4 }), ISTRIA);
  }
  for (let k = 0; k < 4; k++) {
    r.metti(prisma(senzaDoppi([[-0.7, 2.45], [-0.7, 2.98], [0, 4.0], [0.7, 2.98], [0.7, 2.45], ...arcoAcuto(0, 2.45, 0.46, 0.2, 2 + FINE)]), 0.5, 0.64, xy).rotateY(k * Math.PI / 2), ISTRIA);
    r.metti(prisma([[-0.8, 2.94], [0, 4.12], [0.8, 2.94], [0.7, 2.94], [0, 3.98], [-0.7, 2.94]], 0.46, 0.7, xy).rotateY(k * Math.PI / 2), '#e9e4d8');
  }
  r.metti(giro([[0.56, 3.3], [0.07, 5.72]], 8, 0, 0, { da: Math.PI / 8 }), ISTRIA);
  r.metti(giro([[0.07, 5.66], [0.17, 5.72], [0.07, 5.78]], 8, 0, 0), ISTRIA); r.metti(giro(sfera(0.14, 5.9, 4), 8, 0, 0, { liscio: true }), ISTRIA);
  r.aggiungi(scolpita(statuaInPiedi({ leggera: true, tinta: '#e9e4d8', ...santo }), 0, 0.6, 0.04, 0, 0.98));
  return r.fondi();
}
// un'arca sepolcrale: le due mensole, il cassone con lo zoccolo e la cornice a fasce, il fronte scolpito (la croce nel tondo e due figure
// in capo), il coperchio a spioventi con gli acroteri; larga 2, guarda verso +z
function geometriaArca() {
  const r = raccolta(3.6), P = (g, c = '#e8e2d4') => r.metti(g, c);
  for (const s of [-1, 1]) { P(cassa(s * 0.52, s * 0.82, -0.14, 0, -0.42, 0.26), '#ddd6c6'); P(cassa(s * 0.56, s * 0.78, -0.42, -0.14, -0.42, 0.06), '#d9d2c2'); r.aggiungi(scolpita(uovo(0.11, 0.13, 0.13, 0, 0, 0, '#ddd6c6', 6, 4), s * 0.67, -0.22, 0.1)); }
  P(cassa(-1.04, 1.04, 0, 0.07, -0.42, 0.35)); P(cassa(-1.0, 1.0, 0.07, 0.13, -0.42, 0.31), '#ddd6c6'); P(cassa(-0.96, 0.96, 0.13, 0.7, -0.42, 0.27));
  for (const [a, b, c, d] of [[-0.9, 0.9, 0.16, 0.2], [-0.9, 0.9, 0.63, 0.67], [-0.9, -0.86, 0.2, 0.63], [0.86, 0.9, 0.2, 0.63]]) P(cassa(a, b, c, d, 0.26, 0.3));
  P(prisma(cerchio(0, 0.415, 0.2, 12), 0.26, 0.31, xy, [cerchio(0, 0.415, 0.15, 12)])); P(cassa(-0.025, 0.025, 0.29, 0.54, 0.26, 0.31)); P(cassa(-0.11, 0.11, 0.43, 0.48, 0.26, 0.31));
  for (const s of [-1, 1]) r.aggiungi(scolpita(statuaInPiedi({ leggera: true, semplice: true, tinta: '#efe9dc', barba: false, velo: s > 0, libro: s < 0 }), s * 0.62, 0.2, 0.27, 0, 0.225, 0.225, 0.13));
  P(cassa(-1.02, 1.02, 0.7, 0.76, -0.42, 0.32), '#ddd6c6'); P(cassa(-1.07, 1.07, 0.76, 0.83, -0.42, 0.37));
  P(prisma([[-0.44, 0.83], [0.37, 0.83], [-0.035, 1.15]], -1.04, 1.04, zy), '#ddd6c6');
  for (const s of [-1, 1]) { P(cassa(s * 0.9, s * 1.07, 0.83, 1.0, 0.2, 0.37)); r.aggiungi(scolpita(uovo(0.075, 0.085, 0.075, 0, 0, 0, '#e8e2d4', 5, 3), s * 0.985, 1.05, 0.285)); }
  return r.fondi();
}
// un archetto pensile: il peduccio (a metà coi vicini), l'arco acuto e la fascia sopra; largo 0,55 e alto 0,8, rivolto a +z, in rilievo sul muro
function geometriaArchetto() {
  const p = 0.275, c = 0.065, sag = [[p, 0], [p - c, 0], [p - c, 0.2], [0.14, 0.42], [0, 0.55], [-0.14, 0.42], [-p + c, 0.2], [-p + c, 0], [-p, 0], [-p, 0.8], [p, 0.8]], z0 = -0.09, z1 = 0.1, pos = [];
  const Q = sag.map(q => new THREE.Vector2(q[0], q[1]));
  for (const t of THREE.ShapeUtils.triangulateShape(Q, [])) { const [i, j, k] = t, area = (Q[j].x - Q[i].x) * (Q[k].y - Q[i].y) - (Q[k].x - Q[i].x) * (Q[j].y - Q[i].y); for (const n of area > 0 ? [i, j, k] : [i, k, j]) pos.push(Q[n].x, Q[n].y, z1); }
  for (let i = 0; i < 8; i++) { const a = sag[i], b = sag[i + 1]; pos.push(a[0], a[1], z1, b[0], b[1], z1, b[0], b[1], z0, a[0], a[1], z1, b[0], b[1], z0, a[0], a[1], z0); }
  const r = raccolta(3.6); r.metti(daPunti(pos), '#ece6da', (x, y) => y < 0.56 ? 0.9 + 0.1 * y / 0.56 : 1); return r.fondi();
}
// il vasetto che chiude i pilastrini del coronamento della Scuola, alto 1
function geometriaVasetto() { const r = raccolta(3.6); r.metti(cassa(-0.2, 0.2, -0.16, 0, -0.2, 0.2), ISTRIA); r.metti(giro([[0.16, 0], [0.16, 0.14], [0.07, 0.2], [0.16, 0.42], [0.2, 0.56], [0.1, 0.72], [0.05, 0.84], [0.09, 0.9], [0, 1]], 4 + 2 * FINE, 0, 0, { liscio: true }), ISTRIA); return r.fondi(); }
// un tondo di marmo (n lati; con 4 è una losanga): raggio 1, spesso 1, rivolto a +z, appena bombato; il colore lo dà l'istanza
function geometriaTondo(n) {
  const pos = [];
  for (let i = 0; i < n; i++) { const a = TAU * i / n, b = TAU * (i + 1) / n, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); pos.push(0, 0, 1, 0.86 * ca, 0.86 * sa, 0.86, 0.86 * cb, 0.86 * sb, 0.86, 0.86 * ca, 0.86 * sa, 0.86, ca, sa, 0, cb, sb, 0, 0.86 * ca, 0.86 * sa, 0.86, cb, sb, 0, 0.86 * cb, 0.86 * sb, 0.86); }
  const r = raccolta(3.6); r.metti(daPunti(pos), '#ffffff'); return r.fondi();
}
// una finestra ad arco acuto appoggiata al muro e rivolta a +z, col piede a quota 0: la mostra di pietra (col traforo, se bifora) e il vetro.
// «ricca» (sui computer): la mostra ha due fasce, lo strombo scende inclinato al vetro che così sta in fondo, e nel capo c'è il traforo
// (due archetti e l'occhio)
function finestraAcuta(mezza, dritto, cc, { larga = 0.16, montante = false, bifora = false, ricca = false } = {}) {
  const r = raccolta(3.6), n = 6, mv = mezza - (ricca ? 0.11 : 0), zv = ricca ? 0.04 : 0.07;
  r.metti(prisma(mostraAcuta(0, 0, mezza, dritto, larga, cc, n), 0, 0.2, xy), ISTRIA);
  r.metti(cassa(-mezza - larga - 0.08, mezza + larga + 0.08, -0.16, 0, 0, 0.28), ISTRIA);
  if (ricca) {
    r.metti(cassa(-mezza - larga - 0.12, mezza + larga + 0.12, -0.26, -0.16, 0, 0.22), '#e6e0d3');
    const fuori = sagomaAcuta(0, 0, mezza, dritto, cc, n), dentro = sagomaAcuta(0, 0.07, mv, dritto, cc, n), pos = [], m = fuori.length;
    if (dentro.length === m) {
      for (let i = 0; i < m; i++) { const a = fuori[i], b = fuori[(i + 1) % m], c = dentro[(i + 1) % m], d = dentro[i]; pos.push(a[0], a[1], 0.2, b[0], b[1], 0.2, c[0], c[1], zv, a[0], a[1], 0.2, c[0], c[1], zv, d[0], d[1], zv); }
      // lo strombo guarda in avanti: se è uscito rovescio si rigira
      const g = daPunti(pos); if (g.attributes.normal.getZ(6) < 0) { rovescia(g); g.computeVertexNormals(); } r.metti(g, '#dbd3c5');
    }
  }
  if (ricca && !bifora) {
    const h = mv / 2, yt = dritto - 0.1;
    r.metti(cassa(-0.045, 0.045, 0.07, yt + 0.25, zv, 0.13), ISTRIA);
    for (const s of [-1, 1]) r.metti(prisma(mostraAcuta(s * h, Math.max(0.07, yt - 0.9), h - 0.07, yt - 0.25, 0.07, 0.14, 2), zv, 0.13, xy), ISTRIA);
    r.metti(prisma(cerchio(0, yt + 0.42, h, 8), zv, 0.13, xy, [cerchio(0, yt + 0.42, h - 0.07, 8)]), ISTRIA);
  } else if (montante || bifora) r.metti(cassa(-0.06, 0.06, 0, dritto + (bifora ? 0.12 : cuspide(mezza, cc) - 0.05), zv, 0.16), ISTRIA);
  if (bifora) {
    const m = mv / 2, [fuori, dentro] = [cerchio(0, dritto + 0.55, 0.43, 12), cerchio(0, dritto + 0.55, 0.3, 12)];
    for (const s of [-1, 1]) r.metti(prisma(mostraAcuta(s * m, dritto - 1.3, m - 0.1, dritto - 0.55, 0.1, 0.2, 4), zv, 0.16, xy), ISTRIA);
    r.metti(prisma(fuori, zv, 0.16, xy, [dentro]), ISTRIA);
    if (ricca) for (const [x, y] of [[0, 0.24], [0.2, -0.1], [-0.2, -0.1]]) r.metti(prisma(cerchio(x, dritto + 0.55 + y, 0.1, 6), zv, 0.14, xy, [cerchio(x, dritto + 0.55 + y, 0.055, 6)]), ISTRIA);
  }
  const vetro = colora(lastra(sagomaAcuta(0, 0, mv, dritto, cc, n), zv, xy, 'vetrata', [0, 0, 1], [-3.2, 3.2, 0, 16]), '#ffffff');
  return { mostra: r.fondi(), vetro };
}
// la finestra centinata (fianco della Scuola, cappella del Rosario): larga 1,4 e alta 3, rivolta a +z
function finestraCentinata() {
  const r = raccolta(3.6);
  r.metti(prisma(sagomaMostra(0, 0, 0.88, 0.7, 2.3, 8), 0, 0.2, xy), ISTRIA); r.metti(cassa(-1.0, 1.0, -0.16, 0, 0, 0.28), ISTRIA); r.metti(cassa(-0.05, 0.05, 0, 2.95, 0.07, 0.15), ISTRIA); r.metti(cassa(-0.7, 0.7, 2.26, 2.34, 0.07, 0.15), ISTRIA);
  return { mostra: r.fondi(), vetro: colora(lastra(sagomaArco(0, 0, 0.7, 2.3, 8), 0.07, xy, 'vetrata', [0, 0, 1], [-3.2, 3.2, 0, 16]), '#ffffff') };
}
// il lampione del campo: il fusto di ferro e la lanterna
function geometrieLampione() {
  const r = raccolta(3);
  r.metti(giro([[0.2, 0], [0.2, 0.25], [0.09, 0.4], [0.06, 1.2], [0.05, 3.3], [0.1, 3.4], [0.03, 3.5]], 8, 0, 0, { liscio: true }), FERRO); r.metti(giro([[0.27, 4.05], [0.27, 4.1], [0.05, 4.32], [0, 4.45]], 6, 0, 0), FERRO); r.metti(giro([[0.13, 3.48], [0.13, 3.52]], 6, 0, 0), FERRO);
  return { ferro: r.fondi(), lume: colora(giro([[0.12, 3.52], [0.24, 4.05]], 6, 0, 0), '#ffffff') };
}
// il Colleoni: cavallo e cavaliere di bronzo, scolpiti coi condotti di scultura.js. Il cavallo guarda verso +x, gli zoccoli stanno a quota 0,
// l'elmo arriva a 3,95. È un cavallo da guerra: tronco e groppa pieni, petto largo, collo grosso e inarcato, testa raccolta, zampe robuste
// coi garretti, i nodelli e gli zoccoli; l'anteriore sinistra è alzata nel passo. Il condottiero sta ritto sulle staffe con le gambe tese,
// la corazza, gli spallacci, l'elmo in capo e il bastone del comando nella destra
function geometriaColleoni() {
  const g = [], B = '#59644f', L = 6 + 3 * FINE, Z = 4 + 2 * FINE, k = 1.05, GA = 6 + 4 * FINE, GB = 4 + 3 * FINE;
  const C = (spina, lati = Z, su) => g.push(condotto(spina, lati, B, su)), U = (rx, ry, rz, x, y, z, a, b) => g.push(uovo(rx, ry, rz, x, y, z, B, a, b));
  // il tronco: la groppa tonda, il ventre, il costato, il garrese; poi le masse del petto, delle cosce e delle spalle
  C([[-1.36, 1.9, 0, 0.16, 0.2], [-1.2, 1.87, 0, 0.4, 0.42], [-0.86, 1.81, 0, 0.5, 0.52], [-0.4, 1.73, 0, 0.47, 0.5], [0.1, 1.7, 0, 0.47, 0.5], [0.55, 1.74, 0, 0.5, 0.52], [0.9, 1.83, 0, 0.5, 0.5], [1.14, 1.93, 0, 0.42, 0.42], [1.3, 2.0, 0, 0.22, 0.26]], L + 2);
  U(0.34, 0.42, 0.4, 1.1, 1.74, 0, GA, GB);
  for (const s of [-1, 1]) { U(0.46, 0.46, 0.27, -0.9, 1.76, s * 0.27, GA, GB); U(0.28, 0.42, 0.2, 0.9, 1.68, s * 0.34, GA, GB); }
  // il collo: grosso alla base, inarcato, più sottile alla nuca; sopra la cresta della criniera, e le ciocche che ricadono a destra
  const collo = [[0.8, 1.98, 0, 0.48, 0.38], [0.98, 2.36, 0, 0.41, 0.31], [1.2, 2.72, 0, 0.31, 0.25], [1.43, 2.98, 0, 0.235, 0.2], [1.63, 3.11, 0, 0.185, 0.17], [1.76, 3.12, 0, 0.16, 0.15]];
  C(collo, L);
  const cresta = collo.map((p, i) => { const a = collo[Math.max(0, i - 1)], b = collo[Math.min(collo.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * p[3] * 0.97, p[1] + (b[0] - a[0]) / l * p[3] * 0.97]; });
  C(cresta.map(([x, y], i) => [x, y, 0.02, 0.075, 0.07 - 0.006 * i]), Z);
  C(cresta.map(([x, y], i) => [x + 0.08, y - 0.16, collo[i][4] * 0.84, 0.16 - 0.014 * i, 0.04]), Z);
  U(0.07, 0.1, 0.08, 1.8, 3.14, 0, 5, 3);
  // la testa raccolta: la fronte, la ganascia fonda, il muso, le narici, gli occhi, le orecchie ritte
  C([[1.62, 3.19, 0, 0.15, 0.145], [1.8, 3.1, 0, 0.185, 0.16], [1.93, 2.9, 0, 0.17, 0.14], [2.02, 2.72, 0, 0.125, 0.11], [2.08, 2.6, 0, 0.108, 0.1], [2.11, 2.54, 0, 0.065, 0.08]], L);
  U(0.14, 0.18, 0.125, 1.8, 2.96, 0);
  for (const s of [-1, 1]) { C([[1.65, 3.23, s * 0.095, 0.048, 0.034], [1.67, 3.44, s * 0.11, 0.012, 0.01]], 5); U(0.032, 0.028, 0.026, 2.1, 2.6, s * 0.07, 4, 3); U(0.028, 0.03, 0.02, 1.89, 3.02, s * 0.135, 4, 3); }
  // la coda lunga, che scende folta
  C([[-1.3, 2.02, 0, 0.09, 0.1], [-1.46, 2.06, 0, 0.12, 0.125], [-1.62, 1.98, 0, 0.145, 0.15], [-1.74, 1.78, 0, 0.16, 0.165], [-1.8, 1.5, 0, 0.165, 0.165], [-1.8, 1.2, 0, 0.15, 0.15], [-1.76, 0.92, 0, 0.12, 0.12], [-1.7, 0.7, 0, 0.08, 0.08], [-1.66, 0.56, 0, 0.03, 0.03]], Z + 2);
  // le zampe: coscia, garretto (o ginocchio), stinco, nodello, pastoia e zoccolo. Dietro: la destra a terra, la sinistra che avanza;
  // davanti: la destra a piombo, la sinistra alzata e piegata
  const zampa = (spina, z, zoccolo) => { C(spina.map(p => [p[0], p[1], z, p[2], p[3]]), Z + 1); const u = spina[spina.length - 1]; C([[u[0], u[1], z, 0.095, 0.095], [u[0] + zoccolo[0] * 0.6, u[1] + zoccolo[1] * 0.6, z, 0.115, 0.11], [u[0] + zoccolo[0], u[1] + zoccolo[1], z, 0.13, 0.12]], Z + 1); };
  zampa([[-0.98, 1.66, 0.3, 0.2], [-0.84, 1.28, 0.2, 0.15], [-1.02, 0.9, 0.12, 0.1], [-1.07, 0.82, 0.105, 0.095], [-1.03, 0.38, 0.075, 0.075], [-1.01, 0.25, 0.092, 0.085], [-0.96, 0.13, 0.085, 0.085]], 0.27, [0.05, -0.13]);
  zampa([[-0.9, 1.66, 0.3, 0.2], [-0.62, 1.3, 0.2, 0.15], [-0.7, 0.92, 0.12, 0.1], [-0.73, 0.84, 0.105, 0.095], [-0.57, 0.39, 0.075, 0.075], [-0.54, 0.26, 0.092, 0.085], [-0.48, 0.13, 0.085, 0.085]], -0.27, [0.06, -0.13]);
  zampa([[0.98, 1.62, 0.25, 0.17], [1.02, 1.25, 0.155, 0.13], [1.04, 0.87, 0.1, 0.095], [1.04, 0.78, 0.108, 0.1], [1.04, 0.37, 0.07, 0.072], [1.05, 0.25, 0.09, 0.085], [1.1, 0.13, 0.085, 0.085]], 0.25, [0.06, -0.13]);
  zampa([[1.02, 1.6, 0.25, 0.17], [1.28, 1.37, 0.155, 0.13], [1.56, 1.25, 0.1, 0.095], [1.63, 1.2, 0.105, 0.098], [1.57, 0.84, 0.07, 0.072], [1.54, 0.72, 0.09, 0.085], [1.47, 0.62, 0.085, 0.085]], -0.25, [-0.08, -0.1]);
  // i finimenti: la gualdrappa e il sottopancia, l'arcione e la paletta della sella, il pettorale, la groppiera, le redini
  C([[-0.42, 1.735, 0, 0.495, 0.53], [0.46, 1.74, 0, 0.515, 0.545]], L + 2); C([[0.16, 1.71, 0, 0.5, 0.535], [0.3, 1.71, 0, 0.505, 0.54]], L + 2);
  U(0.07, 0.12, 0.2, 0.38, 2.24, 0); U(0.08, 0.14, 0.26, -0.3, 2.26, 0);
  { const giro = (m, e) => [...m, ...m.slice(0, -1).reverse().map(p => [p[0], p[1], -p[2]])].map(p => [p[0], p[1], p[2], 0.018, e]);
    C(giro([[0.45, 1.92, 0.515], [0.7, 1.92, 0.52], [0.9, 1.92, 0.53], [1.08, 1.91, 0.49], [1.22, 1.9, 0.42], [1.34, 1.89, 0.3], [1.42, 1.88, 0.16], [1.455, 1.88, 0]], 0.05), 4, [0, 1, 0]);
    C(giro([[-0.3, 1.95, 0.5], [-0.6, 1.95, 0.52], [-0.88, 1.95, 0.535], [-1.1, 1.93, 0.48], [-1.26, 1.9, 0.38], [-1.36, 1.88, 0.2], [-1.4, 1.86, 0]], 0.045), 4, [0, 1, 0]); }
  for (const s of [-1, 1]) C([[2.05, 2.64, s * 0.105, 0.013, 0.013], [1.45, 2.52, s * 0.28 - 0.04, 0.013, 0.013], [0.72, 2.52, -0.26 + s * 0.03, 0.013, 0.013]], 4);
  // il condottiero. Il busto nella corazza (largo di spalle, stretto in vita), la falda, il collo; il capo con l'elmo e la gronda sulla nuca
  C([[0.05, 2.14, 0, 0.21, 0.29], [0.06, 2.3, 0, 0.2, 0.27], [0.08, 2.52, 0, 0.185, 0.24], [0.1, 2.8, 0, 0.23, 0.31], [0.12, 3.02, 0, 0.25, 0.35], [0.13, 3.15, 0, 0.17, 0.22], [0.14, 3.26, 0, 0.09, 0.1]], L);
  C([[0.06, 2.42, 0, 0.215, 0.275], [0.05, 2.2, 0, 0.27, 0.34]], L);
  U(0.105, 0.14, 0.1, 0.21, 3.4, 0); U(0.15, 0.13, 0.145, 0.15, 3.5, 0, GA, GB); U(0.1, 0.1, 0.135, 0.08, 3.42, 0, 6, 4); U(0.035, 0.045, 0.03, 0.315, 3.4, 0, 4, 3); U(0.05, 0.035, 0.07, 0.27, 3.3, 0, 4, 3);
  C([[0.03, 3.58, 0, 0.02, 0.012], [0.16, 3.645, 0, 0.03, 0.012], [0.29, 3.58, 0, 0.02, 0.012]], 4); C([[0.27, 3.5, -0.13, 0.014, 0.03], [0.31, 3.49, 0, 0.014, 0.03], [0.27, 3.5, 0.13, 0.014, 0.03]], 4, [0, 1, 0]);
  for (const s of [-1, 1]) {
    /* lo spallaccio, la gamba tesa nella staffa (coscia, ginocchiello, schiniere, piede), lo staffile */
    U(0.17, 0.15, 0.16, 0.12, 3.07, s * 0.38);
    C([[0.04, 2.22, s * 0.28, 0.15, 0.14], [0.26, 1.9, s * 0.48, 0.135, 0.125], [0.44, 1.56, s * 0.56, 0.11, 0.1], [0.55, 1.22, s * 0.58, 0.09, 0.085], [0.6, 1.02, s * 0.58, 0.075, 0.07]], Z + 1);
    U(0.1, 0.1, 0.085, 0.47, 1.57, s * 0.58, 5, 3); C([[0.54, 0.98, s * 0.58, 0.07, 0.062], [0.82, 0.95, s * 0.58, 0.055, 0.055], [0.94, 0.94, s * 0.58, 0.02, 0.03]], Z);
    C([[0.2, 1.8, s * 0.56, 0.014, 0.014], [0.66, 0.9, s * 0.6, 0.014, 0.014]], 4); C([[0.56, 0.9, s * 0.6, 0.018, 0.05], [0.84, 0.9, s * 0.6, 0.018, 0.05]], 4, [0, 0, 1]);
  }
  // il braccio destro col bastone del comando, il sinistro che regge le redini
  C([[0.12, 3.04, 0.43, 0.105, 0.105], [0.05, 2.72, 0.5, 0.09, 0.09], [0.36, 2.57, 0.48, 0.072, 0.072], [0.47, 2.54, 0.47, 0.078, 0.078]], Z + 1); U(0.07, 0.07, 0.06, 0.5, 2.54, 0.47, 5, 3);
  C([[0.44, 2.4, 0.46, 0.034, 0.034], [0.5, 2.54, 0.47, 0.034, 0.034], [0.68, 3.04, 0.52, 0.034, 0.034]], 5); U(0.05, 0.05, 0.05, 0.69, 3.07, 0.52, 4, 3);
  C([[0.14, 3.04, -0.43, 0.105, 0.105], [0.3, 2.72, -0.47, 0.09, 0.09], [0.6, 2.56, -0.33, 0.072, 0.072], [0.7, 2.52, -0.27, 0.078, 0.078]], Z + 1); U(0.07, 0.07, 0.06, 0.72, 2.52, -0.26, 5, 3);
  // la patina: il bronzo è più chiaro e verde dove lo lava la pioggia (le facce che guardano in su), più scuro sotto
  const f = scolpita(fondiScultura(g), 0, 0, 0, 0, k), n = f.attributes.normal, c = f.attributes.color;
  for (let i = 0; i < c.count; i++) { const su = n.getY(i), v = 0.82 + 0.34 * Math.max(0, su) - 0.2 * Math.max(0, -su), w = Math.max(0, su); c.setXYZ(i, c.getX(i) * v * (1 - 0.14 * w), c.getY(i) * v * (1 + 0.06 * w), c.getZ(i) * v); }
  return f;
}
export async function costruisci(contesto = {}) {
  const telefono = !!contesto.telefono, an = contesto.anisotropia ?? 4;
  const tMattone = tela(1024, dipingiMattone, an), tCoppi = tela(1024, dipingiCoppi, an), tAtlante = tela(LA, dipingiAtlante, an);
  const mat = {
    mattone: new THREE.MeshStandardMaterial({ map: tMattone, vertexColors: true, roughness: 0.94 }),
    coppi: new THREE.MeshStandardMaterial({ map: tCoppi, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    pietra: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    marmi: new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.66 }),
    vetrate: new THREE.MeshStandardMaterial({ map: tAtlante, color: '#666b71', vertexColors: true, roughness: 0.24, metalness: 0.2, emissive: '#ffe2b4', emissiveMap: tAtlante, emissiveIntensity: 0 }),
    metalli: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.25 }),
    piombo: new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.6, metalness: 0.3 }),
    bronzo: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.6, side: THREE.DoubleSide }),
    tinte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
    lume: new THREE.MeshStandardMaterial({ color: '#efd9c6', roughness: 0.35, emissive: '#ffd69a', emissiveIntensity: 0 }),
  };
  contesto.specchia?.(mat.metalli, 0.3); contesto.specchia?.(mat.piombo, 0.25); contesto.specchia?.(mat.vetrate, 0.8); contesto.specchia?.(mat.bronzo, 0.7);

  const gruppo = new THREE.Group(); gruppo.name = 'Campo Santi Giovanni e Paolo';
  const campo = new THREE.Group(); campo.name = 'basilica, Scuola Grande, monumento e pozzo'; campo.position.set(OX, 0, OZ); campo.rotation.y = -Math.atan2(UZ, UX); gruppo.add(campo);
  const minuti = new THREE.Group(); minuti.name = 'dettagli minuti';
  if (!telefono) campo.add(minuti);

  const R = {}, Rm = {};
  for (const k of ['mattone', 'coppi', 'metalli', 'bronzo', 'tinte']) R[k] = raccolta(3);
  for (const k of ['pietra', 'marmi', 'vetrate', 'piombo']) R[k] = raccolta(3.6);
  for (const k of ['pietra', 'tinte', 'marmi']) Rm[k] = raccolta(3.6);
  const M = (g, c = '#ffffff', s) => R.mattone.metti(g, c, s), P = (g, c = ISTRIA, s) => R.pietra.metti(g, c, s), T = (g, c, s) => R.tinte.metti(g, c, s), L = (g, c = PIOMBO, s) => R.metalli.metti(g, c, s);
  const K = punti => R.coppi.metti(falda(punti)), A = (g, c = '#ffffff') => R.marmi.metti(g, c), V = (g, c = '#ffffff') => R.vetrate.metti(g, c);
  const Pm = (g, c = ISTRIA, s) => Rm.pietra.metti(g, c, s), Tm = (g, c, s) => Rm.tinte.metti(g, c, s), Am = (g, c = '#ffffff') => Rm.marmi.metti(g, c);
  const umido = (x, y) => 0.8 + 0.2 * limita((y - Y0) / 3.5);
  const bande = (x, y, z) => 0.9 + 0.14 * frazione(Math.sin(Math.round(Math.atan2(x - XTC, z) * 14 / Math.PI) * 78.233) * 43758.5453);
  // le cose che si ripetono: si raccolgono le pose, le mesh nascono in fondo
  const pose = { colonne: [], losanghe: [], colonnine: [], archetti: [], capitelli: [], tondi: [], dentelli: [], arche: [], lancette: [], cleristorio: [], finestroni: [], centinate: [], sbarre: [], lampioni: [] };
  const tinteTondi = [[], []];
  // gli archetti pensili sotto una gronda, da P a Q (al piede). Sul telefono sono una striscia dipinta; sui computer sono di pietra vera, uno
  // per uno, in rilievo sul muro (una InstancedMesh): lungo gli spioventi si inclinano con la gronda
  const archetti = (p, q, verso, alto = 0.8) => {
    if (telefono) return A(striscia(p, q, [0, alto, 0], 'archetti', 14.3, verso));
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], lunga = Math.hypot(dx, dz), n = Math.max(1, Math.round(lunga / 0.55)), passo = lunga / n, f = Math.atan2(verso[0], verso[2]);
    // il verso di x locale lungo il muro: girando di f attorno a y, x locale va in (cos f, 0, -sin f)
    const segno = (dx * Math.cos(f) - dz * Math.sin(f)) >= 0 ? 1 : -1, pend = segno * dy / lunga;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, m = posa(p[0] + dx * t, p[1] + dy * t, p[2] + dz * t, f);
      if (Math.abs(pend) > 1e-4) m.multiply(_m.set(1, 0, 0, 0, pend, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
      m.multiply(_m.makeScale(passo / 0.55, alto / 0.8, 1));
      pose.archetti.push(m);
    }
    return null;
  };
  // una cornice di gronda a tre fasce (gola, fascia, listello) lungo un muro dritto, da P a Q in pianta alla quota y; «verso» è la normale in fuori
  const gronda = (p, q, y, verso, sporto = 0.34) => {
    const lunga = Math.hypot(q[0] - p[0], q[1] - p[1]), f = Math.atan2(verso[0], verso[1]), da = (q[0] - p[0]) * Math.cos(f) - (q[1] - p[1]) * Math.sin(f) >= 0 ? p : q;
    return P(modanatura([[0.17, y - 0.16], [0.21, y - 0.13], [0.21, y - 0.07], [sporto - 0.07, y - 0.03], [sporto - 0.07, y + 0.02], [sporto, y + 0.05], [sporto, y + 0.1]], 0, lunga, zy, -0.05).rotateY(f).translate(da[0], 0, da[1]));
  };
  const lancetta = (x, y, z, f, k = 1) => pose.lancette.push(posa(x, y, z, f, k));

  // =====================================================================================================================
  // LA BASILICA
  // =====================================================================================================================
  // ---------- il corpo di mattoni: navate, transetto, presbiterio e abside ----------
  M(cassa(0.6, XT0 + 0.1, Y0, HA, -LN, LN), '#ffffff', umido);
  M(cassa(0.6, XT0 + 0.1, HA - 0.5, HN, -NAVE, NAVE));
  M(cassa(XT0, XT1, Y0, HN, ZTN, ZTS), '#ffffff', umido);
  M(prisma([[XT1 - 0.1, -ZA], ...VA, [XT1 - 0.1, ZA]], Y0, HN, pianta), '#ffffff', umido);
  // i timpani del transetto, un poco più alti del tetto
  for (const [z0, z1] of [[ZTN, ZTN + 0.8], [ZTS - 0.8, ZTS]]) M(prisma([[XT0, HN - 0.2], [XT1, HN - 0.2], [XT1, HN + 0.5], [XTC, HC + 0.7], [XT0, HN + 0.5]], z0, z1, xy));
  // i tetti di coppi: la navata, le navatelle, il transetto, il presbiterio e gli spicchi dell'abside
  for (const s of [-1, 1]) {
    K([[0.6, HN - 0.05, s * (NAVE + 0.45)], [XT0 + 0.3, HN - 0.05, s * (NAVE + 0.45)], [XT0 + 0.3, HC, 0], [0.6, HC, 0]]);
    K([[0.6, HA - 0.05, s * (LN + 0.45)], [XT0, HA - 0.05, s * (LN + 0.45)], [XT0, HAT, s * NAVE], [0.6, HAT, s * NAVE]]);
    K([[XTC + s * 8.25, HN - 0.05, ZTN + 0.4], [XTC + s * 8.25, HN - 0.05, ZTS - 0.4], [XTC, HC, ZTS - 0.4], [XTC, HC, ZTN + 0.4]]);
    K([[XT1 - 0.3, HN - 0.05, s * (ZA + 0.45)], [VA[5][0] + 0.12, HN - 0.05, s * (ZA + 0.45)], [XAB, HC, 0], [XT1 - 0.3, HC, 0]]);
  }
  { const fuori = VA.map(p => [XAB + (p[0] - XAB) * 1.055, p[1] * 1.055]); for (let i = 0; i + 1 < fuori.length; i++) K([[fuori[i][0], HN - 0.05, fuori[i][1]], [fuori[i + 1][0], HN - 0.05, fuori[i + 1][1]], [XAB, HC, 0]]); }
  for (const [x0, x1, z0, z1] of [[0.9, XT0, -0.2, 0.2], [XT1, XAB, -0.2, 0.2], [XTC - 0.2, XTC + 0.2, ZTN + 0.8, -8], [XTC - 0.2, XTC + 0.2, 8, ZTS - 0.8]]) R.coppi.metti(cassa(x0, x1, HC - 0.08, HC + 0.13, z0, z1), '#e9d6c6');
  // le gronde: archetti pensili e cornice di pietra lungo navata, navatelle, transetto e presbiterio
  for (const s of [-1, 1]) {
    archetti([0.6, HN - 0.85, s * (NAVE + 0.07)], [XT0, HN - 0.85, s * (NAVE + 0.07)], [0, 0, s]); gronda([0.6, s * NAVE], [XT0, s * NAVE], HN, [0, s]);
    archetti([0.6, HA - 0.85, s * (LN + 0.07)], [XT0, HA - 0.85, s * (LN + 0.07)], [0, 0, s]); gronda([0.6, s * LN], [XT0, s * LN], HA, [0, s]);
    archetti([XT1, HN - 0.85, s * (ZA + 0.07)], [VA[5][0], HN - 0.85, s * (ZA + 0.07)], [0, 0, s]); gronda([XT1, s * ZA], [VA[5][0], s * ZA], HN, [0, s]);
    for (const [x, v] of [[XT0, -1], [XT1, 1]]) for (const [z0, z1] of [[ZTN, -8], [8, ZTS]]) { archetti([x + v * 0.07, HN - 0.85, z0], [x + v * 0.07, HN - 0.85, z1], [v, 0, 0]); gronda([x, z0], [x, z1], HN, [v, 0]); }
    // le lesene del cleristorio e le finestre alte, una per campata
    for (let k = 1; k <= 4; k++) M(cassa(k * 12.4 - 0.45, k * 12.4 + 0.45, HAT - 0.5, HN - 0.85, s * NAVE, s * (NAVE + 0.25)));
    for (let k = 0; k < 5; k++) pose.cleristorio.push(posa(6.2 + k * 12.4, 28, s * NAVE, s > 0 ? 0 : Math.PI));
    pose.cleristorio.push(posa(XT0, 28.2, s * 19, -Math.PI / 2), posa(XT1, 28.2, s * 17.5, Math.PI / 2), posa(85.5, 28, s * ZA, s > 0 ? 0 : Math.PI));
  }
  // i contrafforti e le lancette delle navatelle (a tramontana quelle libere dall'ospedale; a mezzogiorno quelle sopra le cappelle basse)
  for (const k of [0, 1, 2, 3, 4, 5, 7]) M(cassa(6.55 + k * 6.2, 8.05 + k * 6.2, Y0, HA - 0.9, -LN - 0.8, -LN), '#ffffff', umido);
  M(cassa(6.5, 8.2, Y0, HA - 0.9, LN, LN + 0.75), '#ffffff', umido); M(cassa(50.1, 51.8, Y0, HA - 0.9, LN, LN + 1.2), '#ffffff', umido);
  for (let k = 0; k < 7; k++) lancetta(4.2 + k * 6.2, 10.6, -LN, Math.PI);
  for (const x of [4.2, 10.4, 16.6, 22.8, 41.4, 47.6]) lancetta(x, 10.6, LN, 0);
  P(cassa(0.6, XT0, Y0, 1.5, -LN - 0.1, LN + 0.1), '#e3ded2', umido);

  // ---------- l'abside maggiore: i finestroni a due ordini, la transenna, le lesene agli spigoli ----------
  {
    const allarga = k => [[XT1, -ZA * k], ...VA.map(p => [XAB + (p[0] - XAB) * k, p[1] * k]), [XT1, ZA * k]];
    P(prisma(allarga(1.03), 16.3, 16.5, pianta)); P(prisma(allarga(1.03), 17.9, 18.1, pianta)); P(prisma(allarga(1.012), Y0, 1.6, pianta), '#e3ded2', umido); P(prisma(allarga(1.04), HN - 0.07, HN + 0.1, pianta));
    for (let i = 0; i + 1 < VA.length; i++) {
      const a = VA[i], b = VA[i + 1], g = (-60 + i * 30) * RAD, nx = Math.cos(g), nz = Math.sin(g), f = Math.atan2(nx, nz), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, o = 0.09;
      for (const y of [5.2, 18.3]) pose.finestroni.push(posa(mx, y, mz, f));
      A(striscia([a[0] + nx * o, 16.5, a[1] + nz * o], [b[0] + nx * o, 16.5, b[1] + nz * o], [0, 1.4, 0], 'transenna', 4.17, [nx, 0, nz]));
      archetti([a[0] + nx * o, HN - 0.85, a[1] + nz * o], [b[0] + nx * o, HN - 0.85, b[1] + nz * o], [nx, 0, nz]);
    }
    for (const p of VA) { const g = Math.atan2(p[1], p[0] - XAB); M(cassa(-0.4, 0.4, Y0, HN - 0.85, RAB - 0.3, RAB + 0.28).rotateY(Math.PI / 2 - g).translate(XAB, 0, 0), '#ffffff', umido); }
  }

  // ---------- le quattro cappelle absidate ai lati del presbiterio ----------
  for (const s of [-1, 1]) {
    const zf = s > 0 ? 23.3 : 23.95, apice = zc => [88.4, 21.5, s * zc];
    M(prisma([[XT1 - 0.1, Y0], [88.4, Y0], [88.4, 21.5], [XT1 - 0.1, 26]], s * (ZA - 0.1), s * zf, xy), '#ffffff', umido);
    K([[88.6, 21.4, s * (ZA - 0.1)], [88.6, 21.4, s * (zf + 0.4)], [XT1, 26, s * (zf + 0.4)], [XT1, 26, s * (ZA - 0.1)]]);
    const dentro = s > 0 ? [[88.4, 8.05], [91.9, 8.05], [92.0, 12.3], [90.6, 14.3], [90.55, 14.6], [88.4, 14.6]] : [[88.4, 8.05], [91.8, 8.05], [91.85, 12.4], [90.35, 14.6], [88.4, 14.6]];
    const fuori = s > 0 ? [[88.4, 14.6], [90.55, 14.6], [90.6, 14.88], [91.9, 17.0], [91.9, 19.7], [90.1, 22.2], [88.4, 23.3]] : [[88.4, 14.6], [90.3, 14.6], [90.3, 15.5], [91.45, 17.2], [91.5, 19.9], [89.7, 22.5], [88.5, 23.2], [87.1, 23.95]];
    for (const [pol, zc] of [[dentro, 11.2], [fuori, 18.6]]) {
      const Q = pol.map(p => [p[0], s * p[1]]); M(prisma(Q, Y0, 20.3, pianta), '#ffffff', umido);
      lati(Q, (a, b, m, f, l, n) => {
        if (a[0] < 88.45 && b[0] < 88.45) return;
        K([[a[0] + n[0] * 0.3, 20.25, a[1] + n[1] * 0.3], [b[0] + n[0] * 0.3, 20.25, b[1] + n[1] * 0.3], apice(zc)]);
        if (n[0] > 0.3 && l > 1.9) { lancetta(m[0], 7.4, m[1], f); P(cassa(-l / 2, l / 2, 20.05, 20.3, 0, 0.22).rotateY(f).translate(m[0], 0, m[1])); }
      });
    }
  }

  // ---------- il tiburio e la cupola di piombo sulla crociera ----------
  const YL = 46.05;
  {
    const NS = 32 * FINE, RT = 7.3, sulGiro = (g, a) => g.rotateY(a).translate(XTC, 0, 0), Lp = (g, c = PIOMBO) => R.piombo.metti(inCella(g, 'piombo', 0.5, 0.55), c);
    // il dado di cotto, la sua cornice a tre fasce, gli archetti, il tettuccio di coppi che sale al tamburo
    M(cassa(XTC - 7.9, XTC + 7.9, HN - 0.5, 36.9, -7.9, 7.9));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), gira = (x, z) => [XTC + x * c + z * s, -x * s + z * c], [ax, az] = gira(-7.9, 7.97), [bx, bz] = gira(7.9, 7.97);
      archetti([ax, 36.05, az], [bx, 36.05, bz], [s, 0, c]);
      P(sulGiro(modanatura([[7.9, 36.74], [8.02, 36.78], [8.02, 36.86], [8.1, 36.9], [8.1, 36.97], [8.2, 37.02], [8.2, 37.1]], -8.2, 8.2, zy, 7.7), a));
    }
    R.coppi.metti(giro([[11.6, 37.08], [6.3, 37.75]], 4, XTC, 0, { da: Math.PI / 4, passo: 3 }));
    // il tamburo di cotto: lo zoccolo e la cornice di pietra a tre fasce, otto finestre che rientrano nel muro con la loro mostra
    const NF = 8, mf = 0.45, aF = Math.asin(mf / RT), yd0 = 37.25, yd1 = 38.9, ys = 37.62, yh = 38.55, pieno = TAU / NF - 2 * aF;
    for (let k = 0; k < NF; k++) {
      const a = (k + 0.5) * TAU / NF;
      M(giro([[RT, yd0], [RT, yd1]], 3 * FINE, XTC, 0, { da: a + aF, arco: pieno, passo: 3 }));
      M(giro([[RT, yd0], [RT, ys]], 1, XTC, 0, { da: a - aF, arco: 2 * aF, passo: 3 })); M(giro([[RT, yh], [RT, yd1]], 1, XTC, 0, { da: a - aF, arco: 2 * aF, passo: 3 }));
      for (const s of [-1, 1]) M(sulGiro(cassa(s * mf, s * (mf + 0.04), ys, yh, RT - 0.36, RT - 0.02), a), '#dcc8bc');
      M(sulGiro(cassa(-mf, mf, ys - 0.04, ys, RT - 0.36, RT - 0.02), a), '#dcc8bc'); M(sulGiro(cassa(-mf, mf, yh, yh + 0.04, RT - 0.36, RT - 0.02), a), '#c6b2a6');
      V(sulGiro(lastra([[-mf, ys], [mf, ys], [mf, yh], [-mf, yh]], RT - 0.34, xy, 'vetrata', [0, 0, 1], [-3.2, 3.2, ys, ys + 16]), a));
      for (const s of [-1, 1]) P(sulGiro(cassa(s * mf, s * (mf + 0.13), ys - 0.02, yh + 0.02, RT - 0.1, RT + 0.07), a));
      P(sulGiro(cassa(-mf - 0.2, mf + 0.2, ys - 0.13, ys - 0.02, RT - 0.1, RT + 0.13), a)); P(sulGiro(cassa(-mf - 0.16, mf + 0.16, ys - 0.2, ys - 0.13, RT - 0.1, RT + 0.07), a));
      P(sulGiro(cassa(-mf - 0.17, mf + 0.17, yh + 0.02, yh + 0.13, RT - 0.1, RT + 0.09), a)); P(sulGiro(cassa(-mf - 0.22, mf + 0.22, yh + 0.13, yh + 0.19, RT - 0.1, RT + 0.15), a));
      P(sulGiro(cassa(-0.03, 0.03, ys, yh, RT - 0.34, RT - 0.27), a)); P(sulGiro(cassa(-mf, mf, 38.1, 38.15, RT - 0.34, RT - 0.28), a));
    }
    P(giro([[RT + 0.05, yd0 - 0.05], [RT + 0.14, yd0], [RT + 0.14, yd0 + 0.16], [RT + 0.06, yd0 + 0.22], [RT, yd0 + 0.24]], NS, XTC, 0));
    P(giro([[RT, yd1 - 0.16], [RT + 0.1, yd1 - 0.14], [RT + 0.1, yd1 - 0.04], [RT + 0.2, yd1 + 0.02], [RT + 0.2, yd1 + 0.12], [RT + 0.34, yd1 + 0.2], [RT + 0.34, yd1 + 0.32], [RT + 0.28, yd1 + 0.4], [RT - 0.1, yd1 + 0.4]], NS, XTC, 0));
    // la calotta di piombo: la gronda, le lastre ribattute, i cordoni in rilievo che salgono alla lanterna
    Lp(giro([[RT - 0.05, yd1 + 0.4], [RT + 0.08, yd1 + 0.42], [RT + 0.08, yd1 + 0.52], [RT - 0.02, yd1 + 0.57], [7.2, yd1 + 0.57]], NS, XTC, 0));
    R.piombo.aggiungi(calottaCostoloni(XTC, 0, 7.2, 6.95, 39.42, Math.acos(1.5 / 7.2), 32, 10 * FINE));
    // la lanterna: l'anello di base, otto pilastrini con base e capitello, gli archi fra l'uno e l'altro, la trabeazione, il cupolino a spicchi
    P(giro([[1.8, YL - 0.4], [1.8, YL - 0.12], [1.68, YL - 0.06], [1.68, YL + 0.08], [1.52, YL + 0.14], [1.52, YL + 0.3], [1.4, YL + 0.4], [0.9, YL + 0.4]], 16, XTC, 0));
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8, b = (k + 0.5) * TAU / 8;
      P(sulGiro(cassa(-0.2, 0.2, YL + 0.4, YL + 0.56, 0.98, 1.4), a)); P(sulGiro(cassa(-0.15, 0.15, YL + 0.56, YL + 2.18, 1.02, 1.34), a), '#ebe6da'); P(sulGiro(cassa(-0.19, 0.19, YL + 2.18, YL + 2.3, 0.99, 1.38), a)); P(sulGiro(cassa(-0.22, 0.22, YL + 2.3, YL + 2.4, 0.97, 1.41), a));
      P(sulGiro(prisma([[-0.47, YL + 1.75], [-0.47, YL + 2.4], [0.47, YL + 2.4], [0.47, YL + 1.75], ...mezzoDisco(0, YL + 1.75, 0.31, 3 * FINE)], 1.0, 1.2, xy), b));
      V(sulGiro(lastra(sagomaArco(0, YL + 0.4, 0.4, YL + 1.75, 3 * FINE), 0.92, xy, 'vetrata', [0, 0, 1], [-3.2, 3.2, YL + 0.4, YL + 16.4]), b));
    }
    P(giro([[1.2, YL + 2.4], [1.46, YL + 2.4], [1.46, YL + 2.52], [1.52, YL + 2.56], [1.52, YL + 2.7], [1.64, YL + 2.78], [1.64, YL + 2.88], [1.58, YL + 2.96], [1.3, YL + 3.0]], 16, XTC, 0));
    R.piombo.aggiungi(calottaCostoloni(XTC, 0, 1.42, 1.3, YL + 2.98, 1.47, 8, 4 * FINE, { mezza: 0.05, alto: 0.045, perLastra: 2 * FINE }));
    // il pomo, la palla d'oro e la croce
    Lp(giro([[0.2, YL + 4.2], [0.2, YL + 4.3], [0.09, YL + 4.42], [0.07, YL + 4.7], [0.13, YL + 4.74], [0.05, YL + 4.8]], 8, XTC, 0));
    L(giro(sfera(0.26, YL + 5.02, 3 * FINE), 6 * FINE, XTC, 0, { liscio: true }), ORO);
    L(cassa(XTC - 0.045, XTC + 0.045, YL + 5.2, YL + 6.25, -0.045, 0.045), ORO); L(cassa(XTC - 0.045, XTC + 0.045, YL + 5.72, YL + 5.81, -0.36, 0.36), ORO);
  }

  // ---------- la cappella del Rosario e la sagrestia, a tramontana ----------
  M(cassa(68.3, 96.45, Y0, 12, -34.95, -23.9), '#f6ece6', umido);
  for (const x of [68.3, 95.95]) M(prisma([[-34.95, 12], [-23.9, 12], [-29.42, 14.4]], x, x + 0.5, zy), '#f6ece6');
  K([[68.0, 11.95, -35.35], [96.75, 11.95, -35.35], [96.75, 14.45, -29.42], [68.0, 14.45, -29.42]]); K([[68.0, 11.95, -23.5], [96.75, 11.95, -23.5], [96.75, 14.45, -29.42], [68.0, 14.45, -29.42]]);
  P(cassa(68.2, 96.55, 11.7, 12, -35.15, -34.95)); P(cassa(68.2, 96.55, Y0, 1.5, -35.05, -34.95), '#e3ded2', umido);
  for (let k = 0; k < 7; k++) { M(cassa(68.6 + k * 4.55, 69.4 + k * 4.55, 1.5, 11.7, -35.25, -34.95), '#f6ece6'); if (k < 6) pose.centinate.push(posa(71.3 + k * 4.55, 6.6, -34.95, Math.PI)); }
  pose.centinate.push(posa(96.45, 6.6, -29.42, Math.PI / 2, 1.2));
  M(prisma([[-24.4, Y0], [-LN + 0.1, Y0], [-LN + 0.1, 15.5], [-24.4, 13]], 57, 64.3, zy), '#f6ece6', umido); K([[56.7, 12.95, -24.75], [64.55, 12.95, -24.75], [64.55, 15.6, -LN], [56.7, 15.6, -LN]]);

  // ---------- il fianco a mezzogiorno: il corpo basso, la cappella poligonale, quella piccola, quella tonda ----------
  M(prisma([[LN - 0.1, Y0], [23.7, Y0], [23.7, 4.2], [LN - 0.1, 6.2]], 12.5, 26.5, zy), '#f3e6de', umido); K([[12.2, 4.15, 24.05], [26.5, 4.15, 24.05], [26.5, 6.3, LN], [12.2, 6.3, LN]]);
  P(cassa(12.4, 26.4, Y0, 1.3, 23.7, 23.8), '#e3ded2', umido);
  {
    const cx = 32.3, cz = 23.8, PA = [[27.05, cz - 0.2], [27.05, 25.6], [28.5, 27.85], [30.85, 29.0], [33.75, 29.0], [36.05, 27.75], [37.55, 25.75], [37.55, cz - 0.2]];
    M(cassa(26.4, 38.5, Y0, 15, LN - 0.1, cz), '#ffffff', umido); M(prisma(PA, Y0, 15, pianta), '#ffffff', umido);
    for (const s of [-1, 1]) K([[32.45 + s * 6.35, 14.95, LN], [32.45 + s * 6.35, 14.95, cz + 0.3], [32.45, 17, cz + 0.3], [32.45, 17, LN]]);
    lati(PA, (a, b, m, f, l, n) => { if (l > 10) return; K([[a[0] + n[0] * 0.3, 14.95, a[1] + n[1] * 0.3], [b[0] + n[0] * 0.3, 14.95, b[1] + n[1] * 0.3], [cx, 17, cz]]); if (l > 2.3) { lancetta(m[0], 4.4, m[1], f); P(cassa(-l / 2 - 0.1, l / 2 + 0.1, 14.7, 14.95, 0, 0.22).rotateY(f).translate(m[0], 0, m[1])); } M(cassa(-0.3, 0.3, Y0, 14.7, -0.1, 0.3).rotateY(f).translate(a[0] + (b[0] - a[0]) * 0.02, 0, a[1] + (b[1] - a[1]) * 0.02), '#ffffff', umido); });
    P(prisma(PA.map(p => [cx + (p[0] - cx) * 1.02, cz + (p[1] - cz) * 1.02]), Y0, 1.3, pianta), '#e3ded2', umido);
  }
  M(cassa(38.5, 39.8, Y0, 5.5, LN - 0.1, 21.2), '#f3e6de', umido); K([[38.4, 5.45, 21.4], [39.8, 5.45, 21.4], [39.8, 6.3, LN], [38.4, 6.3, LN]]);
  M(prisma([[LN - 0.1, Y0], [20.9, Y0], [20.9, 7.6], [LN - 0.1, 8.8]], 39.7, 46, zy), '#f6ece6', umido); K([[39.5, 7.55, 21.1], [46.2, 7.55, 21.1], [46.2, 8.85, LN], [39.5, 8.85, LN]]);
  M(giro([[3.0, Y0], [3.0, 7.6]], 12, 42.85, 20.9, { da: -Math.PI / 2, arco: Math.PI, passo: 3 }), '#f6ece6', umido); R.coppi.metti(giro([[3.3, 7.55], [0.02, 8.7]], 12, 42.85, 20.9, { da: -Math.PI / 2, arco: Math.PI, passo: 3 }));
  lancetta(42.85, 2.6, 23.9, 0, 0.55);
  {
    const cx = 57.7, cz = 24.5, Rb = 5.75;
    M(cassa(51.8, 63.6, Y0, 15, LN - 0.1, cz), '#ffffff', umido); M(giro([[Rb, Y0], [Rb, 15]], 16, cx, cz, { da: -Math.PI / 2, arco: Math.PI, passo: 3 }), '#ffffff', umido);
    for (const s of [-1, 1]) K([[cx + s * 6.3, 14.95, LN], [cx + s * 6.3, 14.95, cz], [cx, 17, cz], [cx, 17, LN]]);
    R.coppi.metti(giro([[Rb + 0.4, 14.95], [0.02, 17]], 16, cx, cz, { da: -Math.PI / 2, arco: Math.PI, passo: 3 }));
    P(giro([[Rb, 14.65], [Rb + 0.22, 14.7], [Rb + 0.22, 14.95], [Rb, 14.95]], 16, cx, cz, { da: -Math.PI / 2, arco: Math.PI })); P(giro([[Rb + 0.1, Y0], [Rb + 0.1, 1.3], [Rb, 1.3]], 16, cx, cz, { da: -Math.PI / 2, arco: Math.PI }), '#e3ded2', umido);
    for (const g of [-60, -30, 0, 30, 60]) lancetta(cx + Rb * Math.sin(g * RAD), 4.4, cz + Rb * Math.cos(g * RAD), g * RAD);
  }

  // ---------- la testata del transetto sul campo: il finestrone a quattro luci, l'oculo, il campaniletto ----------
  {
    const zf = ZTS, cc = 1.12, m = 3.2, y0 = 11, yi = 22.5;
    P(prisma(mostraAcuta(XTC, y0, m, yi, 0.3, cc, 8), zf, zf + 0.24, xy)); P(cassa(XTC - m - 0.5, XTC + m + 0.5, y0 - 0.4, y0, zf, zf + 0.4));
    V(lastra(sagomaAcuta(XTC, y0, m, yi, cc, 8), zf + 0.08, xy, 'vetrata', [0, 0, 1], [XTC - 3.2, XTC + 3.2, y0, y0 + 16]));
    for (const [dx, alto] of [[-1.6, 23.0], [0, 24.1], [1.6, 23.0]]) P(cassa(XTC + dx - 0.07, XTC + dx + 0.07, y0, alto, zf + 0.08, zf + 0.19));
    for (const dx of [-2.4, -0.8, 0.8, 2.4]) P(prisma(mostraAcuta(XTC + dx, 20.6, 0.66, 21.5, 0.1, 0.24, 4), zf + 0.08, zf + 0.19, xy));
    for (const [dx, y, r] of [[-1.6, 23.75, 0.72], [1.6, 23.75, 0.72], [0, 25.2, 0.9]]) P(prisma(cerchio(XTC + dx, y, r, 14), zf + 0.08, zf + 0.19, xy, [cerchio(XTC + dx, y, r - 0.13, 14)]));
    P(prisma(cerchio(XTC, 30.4, 1.2, 16), zf, zf + 0.2, xy, [cerchio(XTC, 30.4, 0.9, 16)])); V(lastra(cerchio(XTC, 30.4, 0.9, 16), zf + 0.08, xy, 'vetrata', [0, 0, 1], [XTC - 3.2, XTC + 3.2, 28, 44]));
    for (const s of [-1, 1]) { archetti([XTC + s * 7.8, HN - 0.45, zf + 0.07], [XTC, HC - 0.25, zf + 0.07], [0, 0, 1]); P(prisma([[XTC + s * 7.8, HN + 0.5], [XTC, HC + 0.7], [XTC, HC + 0.95], [XTC + s * 7.8, HN + 0.75]], zf - 0.9, zf + 0.25, xy)); }
    M(cassa(76.1, XT1 + 0.05, Y0, HN - 0.5, zf, zf + 0.8), '#ffffff', umido); M(cassa(63.75, 65.2, Y0, HN - 0.5, zf, zf + 0.8), '#ffffff', umido); P(cassa(XT0, XT1, Y0, 1.5, zf, zf + 0.1), '#e3ded2', umido);
    // l'oculo della testata a tramontana, sopra la cappella del Rosario
    P(prisma(cerchio(XTC, 26.5, 1.9, 18), ZTN - 0.2, ZTN, xy, [cerchio(XTC, 26.5, 1.5, 18)])); V(lastra(cerchio(XTC, 26.5, 1.5, 18), ZTN - 0.08, xy, 'vetrata', [0, 0, -1], [XTC - 3.2, XTC + 3.2, 25, 41]));
    // il campaniletto sullo spigolo, verso la cappella tonda
    const kx = 64.35, kz = 22.1;
    M(cassa(62.9, 65.8, HN - 0.5, 38.4, 20.75, zf)); P(cassa(62.75, 65.95, 38.4, 38.7, 20.6, zf + 0.15));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(cassa(kx + sx * 0.85, kx + sx * 1.45, 38.7, 40.7, kz + sz * 0.75, kz + sz * 1.35));
    T(cassa(kx - 0.85, kx + 0.85, 38.7, 40.7, kz - 0.75, kz + 0.75), BUIO); M(cassa(kx - 1.45, kx + 1.45, 40.7, 41.2, kz - 1.35, kz + 1.35)); P(cassa(kx - 1.62, kx + 1.62, 41.2, 41.45, kz - 1.52, kz + 1.52));
    R.coppi.metti(giro([[2.2, 41.45], [0.05, 43.4]], 4, kx, kz, { da: Math.PI / 4, passo: 3 })); L(cassa(kx - 0.03, kx + 0.03, 43.3, 44.3, kz - 0.03, kz + 0.03), ORO); L(cassa(kx - 0.25, kx + 0.25, 43.85, 43.91, kz - 0.03, kz + 0.03), ORO);
    L(giro([[0.42, 39.0], [0.38, 39.08], [0.3, 39.3], [0.24, 39.6], [0.1, 39.75], [0, 39.78]], 8, kx, kz + 0.9, { liscio: true }), '#6d6a4c');
  }

  // ---------- la facciata incompiuta di cotto ----------
  {
    const FAC = [[-14.2, Y0], [LN, Y0], [LN, 22], [7.9, 28.3], [7.9, 34.2], [0, 37.7], [-7.9, 34.2], [-7.9, 28.3], [-14.2, 22]], ccP = 1.3, yiP = 8.35, NA = 4 * FINE + 2, NC = 14 * FINE;
    const archi = [-12.65, -9.15, 9.15, 12.65], buchi = [...archi.map(zc => sagomaAcuta(zc, 1.7, 1.2, 7.4, 0.42, NA)), sagomaAcuta(0, 1.0, 2.6, yiP, ccP, 8), cerchio(0, 24.2, 3.0, NC), cerchio(-11.2, 17.2, 1.4, NC), cerchio(11.2, 17.2, 1.4, NC)];
    const diFronte = (a, b, c) => [-a, b, c];
    M(prisma(FAC, 0, 0.55, zy, buchi), '#ffffff', umido); M(prisma(FAC, 0.55, 1.0, zy), '#e6d2c6', umido);
    // le lesene: le due maggiori ai lati della navata, i pilastri fra gli archi ciechi, gli spigoli; la fascia di pietra a tre gole
    for (const s of [-1, 1]) {
      M(cassa(-0.7, 0.3, Y0, 34.45, s * 6.05, s * 7.95), '#ffffff', umido); M(cassa(-0.55, 0.3, Y0, 10.0, s * 10.35, s * 11.45), '#ffffff', umido);
      P(modanatura([[0.02, 9.96], [0.16, 10.0], [0.16, 10.1], [0.5, 10.2], [0.5, 10.3], [0.66, 10.34], [0.66, 10.42]], s * 7.95, s * 14.2, diFronte, -0.1));
      P(cassa(-0.05, 0.1, Y0, 1.7, s * 7.95, s * 14.2), '#e3ded2', umido); P(cassa(-0.78, 0.3, Y0, 1.7, s * 5.98, s * 8.02), '#e3ded2', umido); P(cassa(-0.84, 0.3, 1.7, 1.86, s * 5.94, s * 8.06));
    }
    M(cassa(-0.2, 1.9, Y0, 22.2, 13.55, 15.95), '#ffffff', umido); M(cassa(-0.8, 0.3, Y0, 22.2, -14.2, -13.4), '#ffffff', umido); M(cassa(-0.55, 0.3, Y0, 22.2, 13.85, LN), '#ffffff', umido);
    // gli archi ciechi: la ghiera di pietra in fuori, una seconda che rientra, il davanzale; dentro, le arche sepolcrali
    for (const zc of archi) {
      P(prisma(mostraAcuta(zc, 1.7, 1.2, 7.4, 0.22, 0.42, NA), -0.13, 0.05, zy)); P(prisma(mostraAcuta(zc, 1.7, 1.34, 7.4, 0.08, 0.42, NA), -0.19, -0.13, zy), '#e6e0d3');
      P(prisma(mostraAcuta(zc, 1.7, 1.08, 7.4, 0.12, 0.42, NA), 0.05, 0.3, zy), '#e2dbcd'); P(cassa(-0.16, 0.5, 1.5, 1.7, zc - 1.5, zc + 1.5), '#e6e0d3');
      pose.arche.push(posa(0.5, 3.5, zc, -Math.PI / 2));
    }
    // il coronamento: archetti e copertina a due fasce lungo gli spioventi
    for (const [a, b] of [[[-14.2, 22], [-7.9, 28.3]], [[-7.9, 34.2], [0, 37.7]], [[0, 37.7], [7.9, 34.2]], [[7.9, 28.3], [LN, 22]]]) {
      archetti([-0.07, a[1] - 1.0, a[0]], [-0.07, b[1] - 1.0, b[0]], [-1, 0, 0]);
      P(prisma([a, b, [b[0], b[1] + 0.16], [a[0], a[1] + 0.16]], -0.2, 1.1, zy), '#e6e0d3'); P(prisma([[a[0], a[1] + 0.16], [b[0], b[1] + 0.16], [b[0], b[1] + 0.32], [a[0], a[1] + 0.32]], -0.32, 1.15, zy));
    }
    // il rosone e i due oculi: la mostra a tre fasce che rientra, la raggiera traforata (i petali a goccia attorno all'occhio), le colonnine
    // sui raggi, il vetro in fondo
    for (const [zc, yc, r, raggi] of [[0, 24.2, 3.0, 12], [-11.2, 17.2, 1.4, 6], [11.2, 17.2, 1.4, 6]]) {
      const k = r / 3, d = Math.PI / raggi, w = 0.075 * Math.sqrt(k), r0 = 0.3 * r, r1 = (0.93 * r + w) / (1 + d), c1 = r1 * d - w, c0 = r0 * d - w, petali = [];
      P(prisma(cerchio(zc, yc, r + 0.52, NC), -0.2, 0.02, zy, [cerchio(zc, yc, r + 0.3, NC)])); P(prisma(cerchio(zc, yc, r + 0.32, NC), -0.3, 0.02, zy, [cerchio(zc, yc, r + 0.12, NC)]), '#e6e0d3');
      P(prisma(cerchio(zc, yc, r + 0.14, NC), -0.12, 0.2, zy, [cerchio(zc, yc, r, NC)]));
      V(lastra(cerchio(zc, yc, r, NC), 0.36, zy, 'vetrata', [-1, 0, 0], [zc - 3.2, zc + 3.2, yc - 3.2, yc + 12.8]));
      for (let i = 0; i < raggi; i++) {
        const f = (i + 0.5) * 2 * d, er = [Math.cos(f), Math.sin(f)], et = [-Math.sin(f), Math.cos(f)], pt = (ro, t) => [zc + er[0] * ro + et[0] * t, yc + er[1] * ro + et[1] * t], p = [pt(r0, -c0), pt(r0, c0)], np = 3 * FINE;
        for (let j = 0; j <= np; j++) { const a = Math.PI * j / np; p.push(pt(r1 + c1 * Math.sin(a), c1 * Math.cos(a))); }
        petali.push(p);
        // la colonnina sul raggio fra due petali: il piede sull'occhio, il capitello verso il giro
        const g = i * 2 * d; pose.colonnine.push(new THREE.Matrix4().compose(new THREE.Vector3(0.1, yc + r0 * 0.92 * Math.sin(g), zc + r0 * 0.92 * Math.cos(g)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - g), new THREE.Vector3(w * 0.9, r1 - r0 * 0.92 + c1 * 0.25, w * 0.9)));
      }
      P(prisma(cerchio(zc, yc, r + 0.02, NC), 0.16, 0.3, zy, [...petali, cerchio(zc, yc, r0 * 0.5, 6 * FINE)]));
      P(prisma(cerchio(zc, yc, r0 * 0.74, 6 * FINE), 0.08, 0.3, zy, [cerchio(zc, yc, r0 * 0.5, 6 * FINE)]), '#e6e0d3');
    }
    // il portale di Bartolomeo Bon, strombato: tre colonne per parte, ognuna nel suo risalto e sotto la sua ghiera; lo zoccolo e l'imposta
    // girano a gradini con loro; l'arco acuto a quattro ghiere rientra fino alla lunetta. Ogni ordine: [fuori, dentro, da x, a x]
    const ORD = [[5.3, 4.5, -1.5, -1.0], [4.5, 3.8, -1.0, -0.55], [3.8, 3.15, -0.55, -0.15], [3.15, 2.6, -0.15, 0.3]], COLX = [-1.13, -0.7, -0.33], FONDO = [-0.8, -0.37, -0.02];
    for (const s of [-1, 1]) {
      // il pilastro che chiude il portale di fianco, con la sua cimasa
      P(cassa(-1.6, 0, Y0, 7.22, s * 5.3, s * 5.72), '#ece7dc', umido); P(cassa(-1.66, 0, Y0, 1.05, s * 5.27, s * 5.78), '#e3ded2', umido);
      P(cassa(-1.64, 0, 7.22, 7.5, s * 5.3, s * 5.76)); P(cassa(-1.6, 0, 7.5, 7.86, s * 5.3, s * 5.72), '#e6e0d3'); P(cassa(-1.74, 0, 7.86, 8.1, s * 5.3, s * 5.86)); P(cassa(-1.8, 0, 8.1, yiP, s * 5.3, s * 5.92));
      for (let i = 0; i < 3; i++) {
        const [fuori, dentro] = ORD[i], x = COLX[i], zc = (fuori + dentro) / 2;
        // lo zoccolo col suo piede e la sua cimasa a due fasce, la colonna, il fondo di marmo dietro, l'imposta a tre fasce
        P(cassa(x - 0.4, 0, Y0, 2.4, s * dentro, s * fuori), '#ece7dc', umido); P(cassa(x - 0.46, 0, Y0, 1.05, s * (dentro - 0.02), s * fuori), '#e3ded2', umido);
        P(cassa(x - 0.46, 0, 2.4, 2.5, s * (dentro - 0.04), s * fuori)); P(cassa(x - 0.42, 0, 2.5, 2.62, s * (dentro - 0.02), s * fuori), '#e6e0d3');
        pose.colonne.push(posa(x, 2.62, s * zc, 0, 0.88, 1, 0.88));
        P(cassa(FONDO[i], 0.06, 2.62, 7.22, s * dentro, s * fuori), '#e4ddd0');
        P(cassa(x - 0.42, 0, 7.22, 7.5, s * (dentro - 0.03), s * fuori)); P(cassa(x - 0.38, 0, 7.5, 7.86, s * dentro, s * fuori), '#e6e0d3'); P(cassa(x - 0.5, 0, 7.86, 8.1, s * (dentro - 0.1), s * fuori)); P(cassa(x - 0.56, 0, 8.1, yiP, s * (dentro - 0.14), s * fuori));
      }
      // lo stipite della porta: una lesena di marmo con la sua imposta
      P(cassa(-0.15, 0.55, Y0, 7.86, s * 2.3, s * 3.15), '#ece7dc', umido); P(cassa(-0.26, 0.55, 7.86, 8.1, s * 2.24, s * 3.15)); P(cassa(-0.3, 0.55, 8.1, yiP, s * 2.2, s * 3.15));
    }
    // le quattro ghiere: ognuna ha la sua faccia, un bastone in fuori sullo spigolo esterno e un listello scuro in quello interno
    ORD.forEach(([fuori, dentro, xa, xb], i) => {
      P(prisma(mostraAcuta(0, yiP, dentro, yiP, fuori - dentro, ccP, NA + 3), xa, xb, zy), i % 2 ? '#e6e0d3' : ISTRIA);
      P(prisma(mostraAcuta(0, yiP, fuori - 0.16, yiP, 0.16, ccP, NA + 3), xa - 0.08, xa, zy), ISTRIA); P(prisma(mostraAcuta(0, yiP, dentro, yiP, 0.1, ccP, NA + 3), xa - 0.035, xa, zy), '#d8d0c1');
    });
    P(prisma(mostraAcuta(0, yiP, 5.3, yiP, 0.2, ccP, NA + 3), -1.62, -1.2, zy), '#e6e0d3');
    // la lunetta col suo riquadro, l'architrave a due fasce, i battenti, la soglia
    P(prisma(sagomaAcuta(0, 7.5, 2.6, yiP, ccP, NA + 3), 0.3, 0.5, zy), '#e4ddcf'); P(prisma(mostraAcuta(0, 7.62, 1.95, yiP, 0.14, ccP * 0.75, NA + 3), 0.22, 0.3, zy), '#d8d0c1'); P(cassa(0.22, 0.3, 7.62, 7.76, -2.09, 2.09), '#d8d0c1');
    P(cassa(-0.2, 0.55, 7.0, 7.26, -2.6, 2.6)); P(cassa(-0.26, 0.55, 7.26, 7.5, -2.6, 2.6), '#e6e0d3');
    A(lastra([[-2.3, 1.15], [2.3, 1.15], [2.3, 7.0], [-2.3, 7.0]], 0.42, zy, 'porta', [-1, 0, 0]));
    P(cassa(-1.9, 0.6, 0.85, 1.0, -3.15, 3.15), '#e6e1d6'); P(cassa(-1.7, 0.6, 1.0, 1.15, -3.15, 3.15), '#e6e1d6');
    // le tre edicole in cima, ognuna col suo santo domenicano
    [[0, 37.95, 1, { libro: true, barba: true }], [-7.0, 34.45, 0.82, { libro: true, barba: false }], [7.0, 34.45, 0.82, { libro: false, barba: true, asta: 1.9 }]].forEach(([z, y, k, santo]) => R.pietra.aggiungi(geometriaEdicola(santo).scale(k, k, k).rotateY(-Math.PI / 2).translate(0.45, y, z)));
  }
  // le arche sepolcrali lungo il fianco: sulla navatella accanto alla facciata e sul muro del corpo basso
  for (const x of [3.6, 10.6]) pose.arche.push(posa(x, 3.2, LN + 0.5, 0));
  for (const x of [16.0, 19.5, 23.0]) pose.arche.push(posa(x, 1.9, 23.7 + 0.5, 0));

  // =====================================================================================================================
  // LA SCUOLA GRANDE DI SAN MARCO
  // =====================================================================================================================
  const SX = t => SX0 + t, FZ = n => ZS + n, TS = [0.35, 5.35, 10.7, 16.05, 19.97, 23.88, 27.45], vasetto = geometriaVasetto(), NAR = 4 + 3 * FINE, BIANCO = '#f1ece0';
  const sulFronte = (a, b, c) => [c, b, ZS + a], tono = (c, f) => { _c.set(c); return [_c.r * f, _c.g * f, _c.b * f]; }, Sc = g => R.pietra.aggiungi(g);
  // un tondo di marmo colorato (o una losanga, larga 2r e alta 2 × alto) sulla facciata, a sporto n: il disco in rilievo sull'anello bianco
  const disco = (x, y, r, tinta, n = 0.12, lista = pose.tondi, alto = r) => { lista.push(posa(x, y, FZ(n), 0, r * 1.2, alto * 1.2, 0.035), posa(x, y, FZ(n + 0.02), 0, r, alto, 0.055)); tinteTondi[lista === pose.tondi ? 0 : 1].push('#f4efe2', tinta); };
  // il corpo di mattoni, senza il muro di facciata: lì stanno le lastre di marmo coi loro vani veri
  M(prisma(CORPO, Y0, Y2T, pianta, [], (p, q) => Math.abs(p.y - ZS) < 1e-6 && Math.abs(q.y - ZS) < 1e-6), '#f3e2d6', umido);

  // ---------- la facciata di marmi: una lastra per campata e per ordine, bucata dove un vano rientra davvero ----------
  const LEO = [[2.85, 1], [13.2, -1]].map(([t, v]) => ({ t, v, F: contornoArco(SX(t), 2.5, 1.5, 5.95, NAR, 4, 2) }));
  const STO = [[18.01, 1], [25.67, -1]].map(([t, v]) => ({ t, v, F: contornoArco(SX(t), 2.6, 1.08, 6.25, NAR, 4, 2) }));
  const FIN = [[2.85, true], [13.2, true], [18.01, false], [25.67, false]].map(([t, curvo]) => ({ t, curvo, F: contornoArco(SX(t), 11.0, 0.7, 13.3, NAR, 1, 1) }));
  const xP = SX(8.025), xA = SX(21.93), PORTA_M = [[xP - 1.25, 1.0], [xP + 1.25, 1.0], [xP + 1.25, 5.9], [xP - 1.25, 5.9]], PORTA_A = [[xA - 0.8, 1.0], [xA + 0.8, 1.0], [xA + 0.8, 4.4], [xA - 0.8, 4.4]];
  const baia = (t0, t1, y0, y1, buchi = [], sfuma) => { const x0 = SX(t0), x1 = SX(t1); R.marmi.metti(daCella(prisma([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ZS, FZ(0.1), xy, buchi), 'parete', x0, x0 + 5.36, y0, y0 + 9.05), '#ffffff', sfuma); };
  baia(0, 5.35, Y0, Y1, [LEO[0].F], umido); baia(5.35, 10.7, Y0, Y1, [PORTA_M], umido); baia(10.7, 16.05, Y0, Y1, [LEO[1].F], umido); baia(16.05, 19.97, Y0, Y1, [STO[0].F], umido); baia(19.97, 23.88, Y0, Y1, [PORTA_A], umido); baia(23.88, 27.8, Y0, Y1, [STO[1].F], umido);
  baia(0, 5.35, Y1, Y2T, [FIN[0].F]); baia(5.35, 10.7, Y1, Y2T); baia(10.7, 16.05, Y1, Y2T, [FIN[1].F]); baia(16.05, 19.97, Y1, Y2T, [FIN[2].F]); baia(19.97, 23.88, Y1, Y2T); baia(23.88, 27.8, Y1, Y2T, [FIN[3].F]);
  // lo zoccolo con la sua cimasa, la fascia sotto il piano nobile
  for (const [t0, t1] of [[-0.05, 6.75], [9.3, 21.1], [22.76, 27.8]]) { P(cassa(SX(t0), SX(t1), Y0, YZ - 0.2, ZS, FZ(0.3)), '#e6e0d2', umido); P(modanatura([[0.3, YZ - 0.2], [0.38, YZ - 0.16], [0.38, YZ - 0.06], [0.3, YZ - 0.03], [0.3, YZ]], SX(t0), SX(t1), sulFronte, 0.05)); }
  P(cassa(SX0, SX1, Y1T, Y1T + 0.4, FZ(0.05), FZ(0.2)), '#ebe5d8'); P(cassa(SX0, SX1, Y1T + 0.4, Y1T + 0.5, FZ(0.05), FZ(0.25)));
  // le lesene: la base a due fasce, il fusto con la sua specchiatura, il capitello a foglie scolpito
  const lesena = (t, y0, y1) => {
    const x = SX(t);
    P(cassa(x - 0.39, x + 0.39, y0, y0 + 0.12, FZ(0.1), FZ(0.4))); P(cassa(x - 0.35, x + 0.35, y0 + 0.12, y0 + 0.3, FZ(0.1), FZ(0.35)), '#e9e3d6');
    P(cassa(x - 0.31, x + 0.31, y0 + 0.3, y1 - 0.69, FZ(0.1), FZ(0.3)), '#f1ecdf'); P(cassa(x - 0.2, x + 0.2, y0 + 0.56, y1 - 0.95, FZ(0.3), FZ(0.325)), '#e4ddce');
    pose.capitelli.push(posa(x, y1 - 0.69, FZ(0.13), 0, 0.3, 0.3, 0.16));
  };
  for (const t of TS.slice(1)) { lesena(t, YZ, Y1); lesena(t, Y1T + 0.5, Y2); }
  // le trabeazioni: l'architrave a due fasce, il fregio coi tondi di porfido e le losanghe di serpentino, i dentelli, la cornice che sporge
  const profiloTrabeazione = (y0, y1, k, piu = 0) => { const h = y1 - y0, q = (s, f) => [s + piu, y0 + h * f]; return [q(0.24, 0), q(0.24, 0.13), q(0.28, 0.15), q(0.28, 0.28), q(0.33, 0.3), q(0.22, 0.32), q(0.22, 0.63), q(0.3, 0.66), q(0.3, 0.71), q(0.37, 0.73), q(0.37, 0.8), q(0.3 + 0.3 * k, 0.85), q(0.3 + 0.3 * k, 0.92), q(0.3 + 0.42 * k, 0.95), q(0.3 + 0.42 * k, 1)]; };
  const trabeazione = (y0, y1, k) => {
    const h = y1 - y0, n = Math.round((SX1 - SX0) / 1.03), passo = (SX1 - SX0) / n, yf = y0 + h * 0.475, rf = h * 0.115;
    P(modanatura(profiloTrabeazione(y0, y1, k), SX0 - 0.3, SX1, sulFronte, 0.05));
    for (let i = 0; i < n; i++) { const x = SX0 + (i + 0.5) * passo; if (i % 2) disco(x, yf, rf, PORFIDO, 0.215); else disco(x, yf, rf * 1.6, SERPENTINO, 0.215, pose.losanghe, rf); }
    if (!telefono) { const nd = Math.round((SX1 - SX0) / 0.26), pd = (SX1 - SX0) / nd; for (let i = 0; i < nd; i++) pose.dentelli.push(posa(SX0 + (i + 0.5) * pd, y0 + h * 0.73, FZ(0.36), 0, pd * 0.52, h * 0.07, 0.08)); }
  };
  trabeazione(Y1, Y1T, 1); trabeazione(Y2, Y2T, 1.5);

  // ---------- i riquadri in prospettiva: un vano vero che rientra, e dentro un finto portico in scorcio ----------
  // Davanti c'è un tratto dritto dove posa la scultura; poi pareti, volta e pavimento a scacchi stringono verso un fondo più piccolo
  // (la fuga tira verso la porta vicina), scanditi da tre arconi sempre più piccoli
  const portico = ({ t, v, F }, y0, mezza, yi, largo, cosa) => {
    const xc = SX(t), cima = yi + mezza, fuga = [xc + v * mezza * 0.42, y0 + (cima - y0) * 0.36], k = 0.5, B = F.map(p => [fuga[0] + (p[0] - fuga[0]) * k, fuga[1] + (p[1] - fuga[1]) * k]), z1 = FZ(-0.3), z2 = FZ(-1.05), nb = 4, nl = 2;
    Sc(imbuto(F, F, FZ(0.02), z1, 1, i => i < nb ? '#d6cdbb' : '#e6dfd0'));
    Sc(imbuto(F, B, z1, z2, 3, (i, j) => { const o = 0.95 - 0.15 * j; return i < nb ? tono((i + j) % 2 ? '#b4877a' : '#efe7d6', o) : i >= nb + nl && i < nb + nl + NAR ? tono((i + j) % 2 ? '#ddd4c2' : '#c3b8a3', o) : tono(j % 2 ? '#e2dac9' : '#d6cdbb', o); }));
    T(prisma(B, z2 - 0.04, z2, xy), '#93a3a8');
    [1, 2, 3].forEach(j => {
      const q = j / 3, f = 1 - q * (1 - k), S = F.map(p => [fuga[0] + (p[0] - fuga[0]) * f, fuga[1] + (p[1] - fuga[1]) * f]), cx = fuga[0] + (xc - fuga[0]) * f, yb = S[0][1], z = z1 + (z2 - z1) * q, dentro = S.map(p => [cx + (p[0] - cx) * 0.84, yb + (p[1] - yb) * 0.93]);
      const xs = S.map(p => p[0]), xl = Math.min(...xs) - 0.05, xr = Math.max(...xs) + 0.05, yt = Math.max(...S.map(p => p[1])) + 0.05;
      P(prisma([[xl, yb], [xl, yt], [xr, yt], [xr, yb], ...dentro.slice(nb), dentro[0]], z - 0.03 * f, z + 0.05 * f, xy), ['#ece6d9', '#ddd6c6', '#cbc3b2'][j - 1]);
    });
    if (cosa === 'leone') Sc(scolpita(leoneScolpito({ ali: false, libro: false, tinta: BIANCO, leggera: telefono }), xc + v * 0.06, y0, FZ(-0.1), v > 0 ? 0 : Math.PI, 0.93, 0.93, 0.58));
    else {
      const s = 0.8, f = { leggera: telefono, tinta: BIANCO };
      Sc(scolpita(statuaInPiedi({ ...f, braccio: 1 }), xc - v * 0.62, y0, FZ(-0.1), v * 0.3, s, s, s * 0.7));
      Sc(scolpita(inGinocchio(f), xc + v * 0.08, y0, FZ(-0.06), v > 0 ? Math.PI : 0, 0.72, 0.72, 0.5));
      Sc(scolpita(statuaInPiedi({ ...f, barba: false, libro: false, velo: cosa === 'battesimo' }), xc + v * 0.68, y0, FZ(-0.14), -v * 0.3, s * 0.95, s * 0.95, s * 0.66));
    }
    // l'archivolto a due fasce coi piedritti, le imposte, la chiave; la cornice del riquadro, il davanzale; i tondi nei pennacchi
    P(prisma(sagomaMostra(xc, y0, mezza + 0.2, mezza, yi, NAR), FZ(0.1), FZ(0.22), xy)); P(prisma(sagomaMostra(xc, y0, mezza + 0.26, mezza + 0.17, yi, NAR), FZ(0.1), FZ(0.27), xy), '#e9e3d6');
    for (const s of [-1, 1]) P(cassa(xc + s * (mezza - 0.02), xc + s * (mezza + 0.32), yi - 0.14, yi + 0.06, FZ(0.1), FZ(0.31)));
    P(cassa(xc - 0.14, xc + 0.14, cima - 0.08, cima + 0.34, FZ(0.1), FZ(0.34)));
    const xa = xc - mezza - largo, xb = xc + mezza + largo, ya = y0 - 0.12, yb = cima + 0.42;
    for (const [a, b, c, d] of [[xa - 0.14, xb + 0.14, yb, yb + 0.14], [xa - 0.14, xa, ya, yb], [xb, xb + 0.14, ya, yb]]) P(cassa(a, b, c, d, FZ(0.1), FZ(0.25)));
    P(cassa(xa - 0.2, xb + 0.2, ya - 0.3, ya - 0.14, FZ(0.1), FZ(0.3)), '#e9e3d6'); P(cassa(xa - 0.26, xb + 0.26, ya - 0.14, ya, FZ(0.1), FZ(0.36)));
    for (const s of [-1, 1]) disco(xc + s * (mezza + 0.02), cima + 0.02, 0.19, s * v > 0 ? PORFIDO : SERPENTINO);
  };
  // al piano terra: i due leoni ai lati del portale, le due storie di san Marco (la guarigione e il battesimo di Aniano) ai lati della porta dell'albergo
  portico(LEO[0], 2.5, 1.5, 5.95, 0.42, 'leone'); portico(LEO[1], 2.5, 1.5, 5.95, 0.42, 'leone'); portico(STO[0], 2.6, 1.08, 6.25, 0.38, 'guarigione'); portico(STO[1], 2.6, 1.08, 6.25, 0.38, 'battesimo');

  // ---------- il portale maggiore: le colonne sui piedistalli, la trabeazione che gira, il frontone ad arco con la lunetta scolpita ----------
  {
    for (const t of [5.35, 10.7]) {
      const x = SX(t);
      P(cassa(x - 0.56, x + 0.56, Y0, 1.25, FZ(0.1), FZ(1.02)), '#e6e0d2', umido); P(cassa(x - 0.52, x + 0.52, 1.25, 1.37, FZ(0.1), FZ(0.98)));
      P(cassa(x - 0.47, x + 0.47, 1.37, 3.14, FZ(0.1), FZ(0.93)), '#ece6d9');
      for (const [a, b, c, d] of [[-0.36, 0.36, 1.55, 1.61], [-0.36, 0.36, 2.9, 2.96], [-0.36, -0.3, 1.61, 2.9], [0.3, 0.36, 1.61, 2.9]]) P(cassa(x + a, x + b, c, d, FZ(0.93), FZ(0.96)));
      disco(x, 2.25, 0.2, PORFIDO, 0.93);
      P(cassa(x - 0.52, x + 0.52, 3.14, 3.3, FZ(0.1), FZ(0.98))); P(cassa(x - 0.58, x + 0.58, 3.3, 3.42, FZ(0.1), FZ(1.04))); P(cassa(x - 0.5, x + 0.5, 3.42, 3.5, FZ(0.1), FZ(0.96)), '#e6e0d2');
      pose.colonne.push(posa(x, 3.5, FZ(0.52), 0, 0.86, 4.8 / 4.6, 0.86));
      P(modanatura(profiloTrabeazione(Y1, Y1T, 1, 0.64), x - 0.52, x + 0.52, sulFronte, 0.05));
    }
    // il frontone ad arco: la ghiera a tre fasce, il fondo della lunetta, San Marco coi confratelli in ginocchio, e in cima la Carità
    const RL = 2.45, yl = Y1T + 0.08, fig = { leggera: telefono, tinta: BIANCO };
    P(cassa(xP - 3.2, xP + 3.2, Y1T - 0.1, yl, FZ(0.1), FZ(1.06)));
    P(prisma(mezzaCorona(xP, yl, 3.0, 2.8, NAR * 2), FZ(0.1), FZ(0.98), xy)); P(prisma(mezzaCorona(xP, yl, 2.8, 2.6, NAR * 2), FZ(0.1), FZ(0.86), xy), '#e9e3d6'); P(prisma(mezzaCorona(xP, yl, 2.6, RL, NAR * 2), FZ(0.1), FZ(0.92), xy));
    T(prisma(mezzoDisco(xP, yl, RL + 0.05, NAR * 2), FZ(0.1), FZ(0.3), xy), '#77848d');
    Sc(scolpita(statuaInPiedi({ ...fig, braccio: 1 }), xP, yl, FZ(0.52), 0, 1.0, 1.0, 0.7));
    for (const [dx, s] of [[-0.95, 0.74], [-1.72, 0.62], [0.95, 0.74], [1.72, 0.62]]) Sc(scolpita(inGinocchio(fig), xP + dx, yl, FZ(0.54), dx < 0 ? 0 : Math.PI, s, s, s * 0.7));
    P(cassa(xP - 0.34, xP + 0.34, yl + 2.96, yl + 3.2, FZ(0.2), FZ(0.88))); Sc(scolpita(statuaInPiedi({ ...fig, velo: true, libro: false }), xP, yl + 3.2, FZ(0.54), 0, 0.92));
    // la porta nel suo vano, gli stipiti e l'architrave a fasce, la cornice, il fregio coi tondi, la soglia
    Sc(imbuto(PORTA_M, PORTA_M, FZ(0.02), FZ(-0.32), 1, i => i === 0 ? '#cfc7b6' : '#e2dbcc')); A(lastra(PORTA_M, FZ(-0.32), xy, 'porta', [0, 0, 1]));
    for (const s of [-1, 1]) { P(cassa(xP + s * 1.25, xP + s * 1.5, 1.0, 5.9, FZ(0.1), FZ(0.34))); P(cassa(xP + s * 1.5, xP + s * 1.64, 1.0, 5.9, FZ(0.1), FZ(0.26)), '#e9e3d6'); }
    P(cassa(xP - 1.64, xP + 1.64, 5.9, 6.15, FZ(0.1), FZ(0.34))); P(cassa(xP - 1.7, xP + 1.7, 6.15, 6.3, FZ(0.1), FZ(0.3)), '#e9e3d6');
    P(modanatura([[0.3, 6.3], [0.4, 6.34], [0.4, 6.42], [0.52, 6.48], [0.52, 6.58]], xP - 1.84, xP + 1.84, sulFronte, 0.05));
    for (const [a, b, c, d] of [[-1.95, 1.95, 6.82, 6.9], [-1.95, 1.95, 7.94, 8.02], [-1.95, -1.87, 6.9, 7.94], [1.87, 1.95, 6.9, 7.94]]) P(cassa(xP + a, xP + b, c, d, FZ(0.1), FZ(0.2)));
    for (const dx of [-1.3, 0, 1.3]) disco(xP + dx, 7.42, 0.36, PORFIDO); for (const dx of [-0.65, 0.65]) disco(xP + dx, 7.42, 0.2, SERPENTINO, 0.12, pose.losanghe, 0.4);
    for (const dx of [-1.55, 1.55]) disco(xP + dx, 14.3, 0.62, PORFIDO);
    P(cassa(xP - 1.9, xP + 1.9, 0.85, 1.12, FZ(0.1), FZ(1.25)), '#e6e1d6');
  }
  // ---------- la porta dell'albergo, nel suo vano, col timpano e il tondo sopra ----------
  {
    Sc(imbuto(PORTA_A, PORTA_A, FZ(0.02), FZ(-0.28), 1, i => i === 0 ? '#cfc7b6' : '#e2dbcc')); A(lastra(PORTA_A, FZ(-0.28), xy, 'porta', [0, 0, 1]));
    for (const s of [-1, 1]) { P(cassa(xA + s * 0.8, xA + s * 1.02, 1.0, 4.4, FZ(0.1), FZ(0.32))); P(cassa(xA + s * 1.02, xA + s * 1.12, 1.0, 4.4, FZ(0.1), FZ(0.25)), '#e9e3d6'); }
    P(cassa(xA - 1.12, xA + 1.12, 4.4, 4.62, FZ(0.1), FZ(0.32))); P(cassa(xA - 1.16, xA + 1.16, 4.62, 4.84, FZ(0.1), FZ(0.27)), '#e9e3d6');
    P(modanatura([[0.3, 4.84], [0.38, 4.87], [0.38, 4.93], [0.48, 4.97], [0.48, 5.04]], xA - 1.3, xA + 1.3, sulFronte, 0.05));
    P(prisma([[xA - 1.22, 5.04], [xA + 1.22, 5.04], [xA, 5.7]], FZ(0.1), FZ(0.3), xy), '#ebe5d8'); P(prisma([[xA - 1.36, 5.04], [xA, 5.86], [xA + 1.36, 5.04], [xA + 1.16, 5.04], [xA, 5.7], [xA - 1.16, 5.04]], FZ(0.1), FZ(0.46), xy));
    disco(xA, 6.95, 0.6, PORFIDO); disco(xA, 5.3, 0.12, SERPENTINO, 0.3);
    P(cassa(xA - 1.2, xA + 1.2, 0.85, 1.1, FZ(0.1), FZ(0.9)), '#e6e1d6');
  }
  // ---------- al piano nobile: le finestre a edicola (frontone curvo a sinistra, a timpano a destra) e la specchiatura di marmo nel mezzo ----------
  for (const { t, curvo, F } of FIN) {
    const x = SX(t), yb = 11.0, yi = 13.3, m = 0.7;
    Sc(imbuto(F, F, FZ(0.02), FZ(-0.22), 1, i => i === 0 ? '#cfc7b6' : '#ddd6c8')); V(lastra(F, FZ(-0.22), xy, 'vetrata', [0, 0, 1], [x - 3.2, x + 3.2, yb, yb + 16]));
    P(cassa(x - 0.04, x + 0.04, yb, yi + 0.68, FZ(-0.22), FZ(-0.14))); P(cassa(x - m, x + m, yi - 0.04, yi + 0.04, FZ(-0.22), FZ(-0.14)));
    P(prisma(sagomaMostra(x, yb, m + 0.2, m, yi, NAR), FZ(0.1), FZ(0.24), xy)); P(prisma(sagomaMostra(x, yb, m + 0.26, m + 0.17, yi, NAR), FZ(0.1), FZ(0.29), xy), '#e9e3d6');
    for (const s of [-1, 1]) {
      P(cassa(x + s * 1.0, x + s * 1.26, yb - 0.1, 14.18, FZ(0.1), FZ(0.32)), '#f1ecdf'); P(cassa(x + s * 0.97, x + s * 1.29, yb - 0.1, yb + 0.1, FZ(0.1), FZ(0.36))); P(cassa(x + s * 0.96, x + s * 1.3, 14.18, 14.35, FZ(0.1), FZ(0.37)));
      P(cassa(x + s * 1.0, x + s * 1.26, yb - 0.66, yb - 0.4, FZ(0.1), FZ(0.36)), '#e9e3d6');
    }
    P(modanatura([[0.3, yb - 0.4], [0.5, yb - 0.34], [0.5, yb - 0.2], [0.42, yb - 0.16], [0.42, yb - 0.1]], x - 1.42, x + 1.42, sulFronte, 0.05));
    P(modanatura([[0.36, 14.35], [0.36, 14.5], [0.32, 14.52], [0.32, 14.68], [0.42, 14.72], [0.42, 14.78], [0.52, 14.82], [0.52, 14.88]], x - 1.44, x + 1.44, sulFronte, 0.05));
    if (curvo) { P(prisma(segmento(x, 14.88, 1.4, 0.6, 3 * FINE), FZ(0.1), FZ(0.34), xy), '#ebe5d8'); P(prisma([...segmento(x, 14.88, 1.54, 0.74, 3 * FINE), ...segmento(x, 14.88, 1.36, 0.58, 3 * FINE).reverse()], FZ(0.1), FZ(0.5), xy)); }
    else { P(prisma([[x - 1.4, 14.88], [x + 1.4, 14.88], [x, 15.5]], FZ(0.1), FZ(0.34), xy), '#ebe5d8'); P(prisma([[x - 1.54, 14.88], [x, 15.64], [x + 1.54, 14.88], [x + 1.34, 14.88], [x, 15.48], [x - 1.34, 14.88]], FZ(0.1), FZ(0.5), xy)); }
    disco(x, 15.12, 0.13, PORFIDO, 0.34);
  }
  {
    const x0 = SX(20.53), x1 = SX(23.33), xm = (x0 + x1) / 2;
    A(lastra([[x0, 10.6], [x1, 10.6], [x1, 15.2], [x0, 15.2]], FZ(0.11), xy, 'marmo', [0, 0, 1]));
    for (const [a, b, c, d] of [[x0 - 0.16, x1 + 0.16, 10.44, 10.6], [x0 - 0.16, x1 + 0.16, 15.2, 15.36], [x0 - 0.16, x0, 10.6, 15.2], [x1, x1 + 0.16, 10.6, 15.2]]) { P(cassa(a, b, c, d, FZ(0.1), FZ(0.26))); }
    disco(xm, 12.9, 0.62, PORFIDO); disco(xm, 11.2, 0.2, SERPENTINO); disco(xm, 14.6, 0.2, SERPENTINO);
  }
  // ---------- il coronamento a lunette: a sinistra la grande col leone alato sull'attico e le due minori, a destra le tre piccole ----------
  // Ogni lunetta ha la ghiera a tre fasce che sporge e il catino a conchiglia che rientra (la grande: il leone di san Marco in altorilievo
  // sul fondo azzurro); in cima a ognuna una statua sul suo dado
  const lunetta = (t, yb, r, grande, santo, scala) => {
    const x = SX(t), n = NAR * 2, yc = yb + 0.08;
    P(prisma(mezzaCorona(x, yc, r + 0.36, r + 0.2, n), FZ(-0.5), FZ(0.34), xy)); P(prisma(mezzaCorona(x, yc, r + 0.2, r + 0.08, n), FZ(-0.5), FZ(0.44), xy), '#e9e3d6'); P(prisma(mezzaCorona(x, yc, r + 0.08, r, n), FZ(-0.5), FZ(0.3), xy));
    P(prisma(mezzoDisco(x, yc, r + 0.02, n), FZ(-0.5), FZ(-0.44), xy), MARMO);
    P(modanatura([[0.3, yb - 0.14], [0.42, yb - 0.1], [0.42, yb - 0.02], [0.5, yb + 0.02], [0.5, yc]], x - r - 0.46, x + r + 0.46, sulFronte, -0.5));
    if (grande) {
      T(prisma(mezzoDisco(x, yc, r + 0.02, n), FZ(-0.44), FZ(0.04), xy), '#2f4e5c'); L(prisma(mezzaCorona(x, yc, r, r - 0.08, n), FZ(0.04), FZ(0.08), xy), ORO);
      Sc(scolpita(leoneScolpito({ tinta: BIANCO, leggera: telefono }), x - 0.1, yc, FZ(0.34), 0, 0.84, 0.84, 0.5));
    } else {
      const fonda = Math.min(0.7, r * 0.36);
      Sc(conchiglia(x, yc, r, FZ(0.28), fonda, 6, '#f4eee0', '#ddd4c2')); P(prisma(mezzoDisco(x, yc, r * 0.17, NAR), FZ(-0.5), FZ(0.3 - fonda * 0.62), xy), '#e9e3d6');
    }
    P(cassa(x - 0.3, x + 0.3, yc + r + 0.3, yc + r + 0.5, FZ(-0.42), FZ(0.2)));
    Sc(scolpita(statuaInPiedi({ leggera: true, tinta: BIANCO, ...santo }), x, yc + r + 0.5, FZ(-0.1), 0, scala));
  };
  P(cassa(SX(5.04), SX(11.01), Y2T, 19.3, FZ(-0.5), FZ(0.1)), MARMO); P(modanatura([[0.1, 19.3], [0.22, 19.34], [0.22, 19.42], [0.36, 19.5], [0.36, 19.6]], SX(4.9), SX(11.15), sulFronte, -0.55));
  for (const t of [5.35, 10.7]) { const x = SX(t); P(cassa(x - 0.31, x + 0.31, Y2T, 19.3, FZ(0.1), FZ(0.3)), '#f1ecdf'); }
  for (let i = 0; i < 5; i++) { const x = SX(6.3 + i * 0.86); if (i % 2) disco(x, 18.3, 0.22, SERPENTINO, 0.12, pose.losanghe, 0.42); else disco(x, 18.3, 0.36, PORFIDO); }
  lunetta(8.025, 19.6, 2.55, true, { libro: true, barba: true, braccio: 1 }, 1.06); lunetta(2.85, Y2T, 2.3, false, { velo: true, libro: false }, 0.86); lunetta(13.2, Y2T, 2.3, false, { velo: true, asta: 1.7 }, 0.86);
  lunetta(18.01, Y2T, 1.72, false, { velo: true, braccio: 1, spada: true }, 0.8); lunetta(21.93, Y2T, 1.72, false, { barba: true, libro: true }, 0.82); lunetta(25.67, Y2T, 1.72, false, { velo: true, libro: true }, 0.8);
  for (const [t, y] of [[0.35, Y2T], [5.35, 19.6], [10.7, 19.6], [16.05, Y2T], [19.97, Y2T], [23.88, Y2T], [27.45, Y2T]]) R.pietra.aggiungi(vasetto.clone().scale(1.3, 1.3, 1.3).translate(SX(t), y + 0.2, FZ(-0.1)));
  // lo spigolo sul rio
  P(cassa(-29.2, -27.85, Y0, Y2T, -14.95, -13.55), MARMO, umido); for (const y of [YZ, Y1, Y2]) P(cassa(-29.32, -27.73, y - 0.36, y, -15.07, -13.43));
  // ---------- il fianco sul rio dei Mendicanti: lesene di pietra a due ordini, finestre centinate sopra e inferriate sotto ----------
  {
    const FA = [-25.5, -63.85], FB = [-28.87, -13.9], FL = Math.hypot(FB[0] - FA[0], FB[1] - FA[1]), dx = (FB[0] - FA[0]) / FL, dz = (FB[1] - FA[1]) / FL, ang = Math.atan2(-dz, dx);
    const sul = g => g.rotateY(ang).translate(FA[0], 0, FA[1]), punto = (t, n) => [FA[0] + dx * t - dz * n, FA[1] + dz * t + dx * n];
    const SP = [4.5, 8.6, 13.0, 17.2, 21.45, 25.6, 29.7, 34.0, 38.3, 42.25, 49.3];
    P(sul(cassa(0, FL - 1.0, Y0, YZ, 0, 0.2)), '#e6e0d2', umido); P(sul(cassa(0, FL - 1.0, Y1, Y1T, 0, 0.24))); P(sul(cassa(0, FL - 1.0, Y1T - 0.3, Y1T, 0, 0.5))); P(sul(cassa(0, FL - 1.0, Y2, Y2T, 0, 0.26))); P(sul(cassa(0, FL - 1.0, Y2T - 0.4, Y2T, 0, 0.75)));
    P(sul(cassa(0, FL - 1.0, Y1T - 0.42, Y1T - 0.3, 0, 0.36)), '#e9e3d6'); P(sul(cassa(0, FL - 1.0, Y2T - 0.56, Y2T - 0.4, 0, 0.5)), '#e9e3d6');
    for (const s of SP) {
      const t = FL - s; P(sul(cassa(t - 0.4, t + 0.4, YZ, Y1, 0, 0.2)), '#f1ecdf'); P(sul(cassa(t - 0.4, t + 0.4, Y1T, Y2, 0, 0.2)), '#f1ecdf');
      /* la base a due fasce e il capitello (collarino, echino, abaco) di ogni lesena, ai due ordini */
      for (const [y0, y1] of [[YZ, Y1], [Y1T, Y2]]) {
        P(sul(cassa(t - 0.47, t + 0.47, y0, y0 + 0.16, 0, 0.29))); P(sul(cassa(t - 0.43, t + 0.43, y0 + 0.16, y0 + 0.28, 0, 0.24)), '#e9e3d6');
        P(sul(cassa(t - 0.43, t + 0.43, y1 - 0.48, y1 - 0.41, 0, 0.24))); P(sul(cassa(t - 0.45, t + 0.45, y1 - 0.3, y1 - 0.12, 0, 0.27)), '#e9e3d6'); P(sul(cassa(t - 0.5, t + 0.5, y1 - 0.12, y1, 0, 0.32)));
      }
    }
    const capi = [0.45, ...SP];
    for (let i = 0; i + 1 < capi.length; i++) {
      const t = FL - (capi[i] + capi[i + 1]) / 2, [x, z] = punto(t, 0); pose.centinate.push(posa(x, 10.9, z, ang));
      // la finestra bassa con l'inferriata
      Pm(sul(cassa(t - 0.82, t + 0.82, 4.0, 4.18, 0, 0.26))); Pm(sul(cassa(t - 0.82, t + 0.82, 6.3, 6.48, 0, 0.26))); for (const s of [-1, 1]) Pm(sul(cassa(t + s * 0.66, t + s * 0.82, 4.18, 6.3, 0, 0.22)));
      Tm(sul(cassa(t - 0.66, t + 0.66, 4.18, 6.3, 0, 0.07)), '#20242a'); for (let k = -2; k <= 2; k++) Tm(sul(cassa(t + k * 0.22 - 0.015, t + k * 0.22 + 0.015, 4.18, 6.3, 0.12, 0.15)), FERRO);
    }
  }
  // ---------- i tetti di coppi della Scuola ----------
  {
    const g = Y2T - 0.05, rs = [-19.0, 21.1, -23.4], rn = [-17.6, 21.1, -54.3];
    K([[-25.9, g, -64.0], [-29.3, g, -13.9], rs, rn]); K([[-8.5, g, -63.8], [-9.6, g, -13.9], rs, rn]); K([[-25.9, g, -64.25], [-8.5, g, -64.05], rn]); K([[-29.3, g, -13.95], [-9.6, g, -13.95], rs]);
    K([[-10, g, -13.95], [3.4, g, -13.95], [-1.5, 19.3, -18.9], [-10, 19.3, -18.9]]); K([[3.9, g, -24.35], [-9.6, g, -24.35], [-10, 19.3, -18.9], [-1.5, 19.3, -18.9]]); K([[3.9, g, -14.3], [3.9, g, -24.35], [-1.5, 19.3, -18.9]]);
    K([[-4.7, g, -56.5], [-4.7, g, -52.8], [-9, 18.6, -52.8], [-9, 18.6, -56.5]]);
  }

  // =====================================================================================================================
  // IL MONUMENTO AL COLLEONI, LA VERA DA POZZO, I LAMPIONI
  // =====================================================================================================================
  {
    // i gradini, lo zoccolo con la base modanata, il dado con le specchiature e la cimasa; sopra, le sei colonne attorno al nucleo,
    // l'architrave a due fasce, il fregio di bronzo coi rosoni, la cornice coi dentelli e il plinto del cavallo
    const anello = (mx, mz, y0, y1, c) => P(cassa(CX - mx, CX + mx, y0, y1, CZ - mz, CZ + mz), c);
    for (const [mx, mz, y0, y1] of [[3.3, 1.9, 1.0, 1.22], [3.0, 1.6, 1.22, 1.44], [2.7, 1.3, 1.44, 1.66]]) anello(mx, mz, y0, y1, '#e6e1d6');
    anello(2.42, 1.07, 1.66, 1.78); anello(2.36, 1.01, 1.78, 1.87, '#e9e4d8'); anello(2.29, 0.94, 1.87, 1.95);
    anello(2.22, 0.88, 1.95, 3.35, MARMO);
    anello(2.27, 0.93, 3.35, 3.42); anello(2.35, 1.01, 3.42, 3.5, '#e9e4d8'); anello(2.44, 1.09, 3.5, 3.6);
    for (const s of [-1, 1]) {
      Am(lastra([[CX - 1.9, 2.15], [CX + 1.9, 2.15], [CX + 1.9, 3.15], [CX - 1.9, 3.15]], CZ + s * 0.9, xy, 'liscio', [0, 0, s], [CX - 1.9, CX + 1.9, 2.15, 5.95]));
      for (const [a, b, c, d] of [[-2.0, 2.0, 2.05, 2.15], [-2.0, 2.0, 3.15, 3.25], [-2.0, -1.9, 2.15, 3.15], [1.9, 2.0, 2.15, 3.15]]) Pm(cassa(CX + a, CX + b, c, d, CZ + s * 0.86, CZ + s * 0.94));
      for (const [a, b, c, d] of [[-0.6, 0.6, 2.2, 2.28], [-0.6, 0.6, 3.02, 3.1], [-0.6, -0.52, 2.28, 3.02], [0.52, 0.6, 2.28, 3.02]]) Pm(cassa(CX + s * 2.18, CX + s * 2.26, c, d, CZ + a, CZ + b));
    }
    anello(1.78, 0.5, 3.6, 6.75, '#dcd6ca'); anello(1.86, 0.58, 3.6, 3.86, '#e6e1d6'); anello(1.84, 0.56, 6.5, 6.75, '#e6e1d6');
    for (const dx of [-1.62, 0, 1.62]) for (const s of [-1, 1]) pose.colonne.push(posa(CX + dx, 3.6, CZ + s * 0.78, 0, 0.6, 3.15 / 4.6, 0.6));
    anello(2.2, 0.98, 6.75, 6.86); anello(2.24, 1.02, 6.86, 6.96, '#e9e4d8'); anello(2.3, 1.07, 6.96, 7.0);
    L(cassa(CX - 2.2, CX + 2.2, 7.0, 7.4, CZ - 0.98, CZ + 0.98), BRONZO);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = CX - 1.84 + i * 0.46; L(prisma(i % 2 ? [[x, 7.06], [x + 0.12, 7.2], [x, 7.34], [x - 0.12, 7.2]] : cerchio(x, 7.2, 0.13, 8), CZ + s * 0.98, CZ + s * 1.02, xy), '#77836a'); }
    anello(2.26, 1.04, 7.4, 7.46); anello(2.3, 1.07, 7.46, 7.53, '#e9e4d8'); anello(2.44, 1.21, 7.53, 7.57); anello(2.5, 1.27, 7.57, 7.62); anello(2.1, 0.82, 7.62, 7.8);
    if (!telefono) {
      for (let i = 0; i < 28; i++) { const x = CX - 2.24 + (i + 0.5) * 0.16; pose.dentelli.push(posa(x, 7.46, CZ + 1.07, 0, 0.085, 0.07, 0.07), posa(x, 7.46, CZ - 1.07, Math.PI, 0.085, 0.07, 0.07)); }
      for (let i = 0; i < 12; i++) { const z = CZ - 0.96 + (i + 0.5) * 0.16; pose.dentelli.push(posa(CX + 2.3, 7.46, z, Math.PI / 2, 0.085, 0.07, 0.07), posa(CX - 2.3, 7.46, z, -Math.PI / 2, 0.085, 0.07, 0.07)); }
    }
    // il cavallo guarda a ponente, verso il rio
    R.bronzo.aggiungi(geometriaColleoni().rotateY(Math.PI).translate(CX + 0.2, 7.8, CZ));
    // il recinto: il cordolo di pietra e la cancellata di ferro
    const [x0, x1, z0, z1] = RECINTO;
    for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.3], [x0, x1, z1 - 0.3, z1], [x0, x0 + 0.3, z0, z1], [x1 - 0.3, x1, z0, z1]]) Pm(cassa(a, b, 0.95, 1.28, c, d), '#dedad0');
    for (const [a, b, c, d] of [[x0, x1, z0 + 0.13, z0 + 0.17], [x0, x1, z1 - 0.17, z1 - 0.13], [x0 + 0.13, x0 + 0.17, z0, z1], [x1 - 0.17, x1 - 0.13, z0, z1]]) for (const y of [1.45, 2.3]) Tm(cassa(a, b, y, y + 0.04, c, d), FERRO);
    for (let x = x0 + 0.15; x <= x1 - 0.1; x += 0.335) pose.sbarre.push(posa(x, 1.28, z0 + 0.15), posa(x, 1.28, z1 - 0.15));
    for (let z = z0 + 0.48; z <= z1 - 0.4; z += 0.335) pose.sbarre.push(posa(x0 + 0.15, 1.28, z), posa(x1 - 0.15, 1.28, z));
  }
  {
    // la vera da pozzo sui suoi gradini a otto lati, col coperchio di bronzo
    const [x, z] = POZZO;
    P(giro([[2.2, 0.95], [2.2, 1.2], [1.75, 1.2], [1.75, 1.4], [1.2, 1.4]], 8, x, z), '#e2ddd2');
    P(giro([[1.0, 1.4], [1.02, 1.5], [0.88, 1.56], [0.84, 1.66], [0.84, 2.14], [0.96, 2.3], [1.03, 2.36], [1.03, 2.46], [0.8, 2.46]], 16, x, z, { liscio: true }), '#ebe5d8');
    const pos = [], nor = [], uv = [];
    for (let i = 0; i < 16; i++) { const f0 = TAU * i / 16, f1 = TAU * (i + 1) / 16, q = [[f0, 0, i / 4 % 1], [f1, 0, i / 4 % 1 + 0.25], [f1, 1, i / 4 % 1 + 0.25], [f0, 1, i / 4 % 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { const [f, v, u] = q[k]; pos.push(x + 0.9 * Math.sin(f), 1.68 + v * 0.44, z + 0.9 * Math.cos(f)); nor.push(Math.sin(f), 0, Math.cos(f)); uv.push(...uvCella('pozzo', u, v)); } }
    Am(daPunti(pos, nor, uv)); L(giro([[0.8, 2.44], [0.62, 2.56], [0.1, 2.62], [0, 2.7]], 12, x, z), '#3f4a42');
  }
  for (const [x, z] of LAMPIONI) pose.lampioni.push(posa(x, 1, z));

  // =====================================================================================================================
  // LE MESH
  // =====================================================================================================================
  const mesh = (nome, racc, materiale, dove = campo, ombra = true) => { const g = racc.fondi(); if (!g) return null; const m = new THREE.Mesh(g, materiale); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  const ripeti = (nome, geometria, materiale, lista, dove = campo, ombra = true, tinte = null) => { if (!lista.length) return null; const m = new THREE.InstancedMesh(geometria, materiale, lista.length); lista.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; if (tinte) { tinte.forEach((t, i) => m.setColorAt(i, _c.set(t))); m.instanceColor.needsUpdate = true; } m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  mesh('muri di mattoni', R.mattone, mat.mattone); mesh('tetti di coppi', R.coppi, mat.coppi); mesh('pietra d\'Istria e marmi', R.pietra, mat.pietra); mesh('marmi dipinti, archetti e porte', R.marmi, mat.marmi);
  mesh('vetrate', R.vetrate, mat.vetrate, campo, false); mesh('ori e bronzi minori', R.metalli, mat.metalli); mesh('piombo della cupola', R.piombo, mat.piombo); { const m = mesh('bronzo del Colleoni', R.bronzo, mat.bronzo); if (m) m.receiveShadow = false; } mesh('legni e ombre', R.tinte, mat.tinte);
  ripeti('colonne di marmo', geometriaColonna(), mat.pietra, pose.colonne); ripeti('colonnine dei rosoni', geometriaColonnina(), mat.pietra, pose.colonnine); ripeti('capitelli delle lesene', scolpita(capitello({ tinta: ISTRIA })), mat.pietra, pose.capitelli);
  ripeti('tondi di marmo', geometriaTondo(8 * FINE), mat.pietra, pose.tondi, campo, false, tinteTondi[0]); ripeti('losanghe di marmo', geometriaTondo(4), mat.pietra, pose.losanghe, campo, false, tinteTondi[1]);
  { const f = finestraAcuta(0.65, 7.6, 0.23, { ricca: !telefono }); ripeti('mostre delle lancette', f.mostra, mat.pietra, pose.lancette); ripeti('vetri delle lancette', f.vetro, mat.vetrate, pose.lancette, campo, false); }
  { const f = finestraAcuta(0.8, 2.4, 0.28, { montante: true, ricca: !telefono }); ripeti('mostre del cleristorio', f.mostra, mat.pietra, pose.cleristorio); ripeti('vetri del cleristorio', f.vetro, mat.vetrate, pose.cleristorio, campo, false); }
  { const f = finestraAcuta(1.15, 9.6, 0.4, { larga: 0.2, bifora: true, ricca: !telefono }); ripeti('trafori dei finestroni dell\'abside', f.mostra, mat.pietra, pose.finestroni); ripeti('vetri dei finestroni dell\'abside', f.vetro, mat.vetrate, pose.finestroni, campo, false); }
  { const f = finestraCentinata(); ripeti('mostre delle centinate', f.mostra, mat.pietra, pose.centinate); ripeti('vetri delle centinate', f.vetro, mat.vetrate, pose.centinate, campo, false); }
  // i dettagli minuti: oltre i 700 m si nascondono, sul telefono non nascono
  if (!telefono) {
    ripeti('archetti pensili', geometriaArchetto(), mat.pietra, pose.archetti, minuti, false);
    ripeti('arche sepolcrali', geometriaArca(), mat.pietra, pose.arche, minuti);
    { const r = raccolta(3.6); r.metti(cassa(-0.5, 0.5, 0, 1, 0, 1), ISTRIA); ripeti('dentelli delle cornici', r.fondi(), mat.pietra, pose.dentelli, minuti, false); }
    mesh('arche, cordoli e cornici minute', Rm.pietra, mat.pietra, minuti); mesh('inferriate e ferri', Rm.tinte, mat.tinte, minuti, false); mesh('rilievi minuti', Rm.marmi, mat.marmi, minuti, false);
    { const r = raccolta(3); r.metti(cassa(-0.016, 0.016, 0, 1.12, -0.016, 0.016), FERRO); r.metti(giro([[0.035, 1.12], [0, 1.26]], 4, 0, 0), FERRO); ripeti('sbarre della cancellata', r.fondi(), mat.tinte, pose.sbarre, minuti, false); }
    { const l = geometrieLampione(); ripeti('lampioni', l.ferro, mat.tinte, pose.lampioni, minuti); ripeti('lumi dei lampioni', l.lume, mat.lume, pose.lampioni, minuti, false); }
  }

  // ---------- la sera ----------
  let luce = 0;
  function aggiorna(dt, camera, sera = 0) {
    const meta = THREE.MathUtils.smoothstep(sera, 0.3, 0.85); luce += (meta - luce) * Math.min(1, (dt || 0.016) * 1.4);
    mat.vetrate.emissiveIntensity = 1.7 * luce; mat.lume.emissiveIntensity = 2.6 * luce;
    if (!telefono && camera) minuti.visible = Math.hypot(camera.position.x - CENTRO.x, camera.position.z - CENTRO.z, camera.position.y - 20) < 700;
  }

  return { gruppo, cime: [[9, YL + 6.6], [28, 24.6]], senzaCorpo: [9, 28], aggiorna };
}
