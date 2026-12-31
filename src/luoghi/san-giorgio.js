// San Giorgio Maggiore (luogo 7), rifatta a mano e tutta in codice: nessuna fotografia.
// Dentro ci sono: la facciata del Palladio di pietra d'Istria (l'ordine gigante di quattro colonne su piedistalli, intrecciato al
// timpano largo e basso delle navate), il corpo di mattoni col transetto absidato, la cupola di piombo sul tamburo con la lanterna,
// il campanile di mattoni con la cella bianca, la cuspide verde e l'angelo, il sagrato con la gradinata sull'acqua e le due
// torrette-faro del porticciolo. La pianta ricalca quella vera di tools/riferimenti/san-giorgio.json.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as CU from './cupola.js';
import { figura as figuraScolpita } from './scultura.js';

export const CENTRO = { x: 380, z: 505, raggio: 260 };

// ---------- il riferimento locale ----------
// x locale corre lungo l'asse della chiesa, dalla facciata (verso il bacino) al coro; z locale va di traverso; y in alto.
const OX = 376.8, OZ = 511, UX = 0.9441, UZ = 0.3297, ASSE = 2.6, TAU = Math.PI * 2;
const versoLocale = (x, z) => { const dx = x - OX, dz = z - OZ; return [dx * UX + dz * UZ, -dx * UZ + dz * UX - ASSE]; };

// le misure della pianta (metri, riferimento locale)
const Y0 = 0.7;
const XF = -42.2, XC = -43.05, XR = -41.2, LN = 17.4, LA = 9.3, NAVE = 8;
const XT0 = -16.95, XT1 = -0.65, XTC = -8.8, ZT = 18.65, RT = 7.25;
const ZE = 0.5, LE = 9.25, XA = 37.05, RA = 7.25;
const KX = 33.9, KZ = -23.5;

// i colori veri
const ISTRIA = '#fbf9f4', FONDO = '#e2ded3', INTONACO = '#ece4d3', PIOMBO = '#9aa1a4', RAME = '#5c9d88', BRONZO = '#57503a', ORO = '#b5913a';
const LEGNO = '#6a4a31', BUIO = '#27231f', FERRO = '#26302b';

// le torrette-faro alle bocche del porticciolo: le piante esagonali vere e il lato della porta (verso il molo)
const FARI = [
  { pianta: [[366.9, 425.2], [369.6, 426.8], [369.7, 429.8], [367.1, 431.3], [364.5, 429.9], [364.4, 426.9]], porta: [0.67, -0.74] },
  { pianta: [[602, 512.7], [605, 513.3], [605.9, 516.2], [603.9, 518.5], [600.9, 517.8], [599.9, 514.9]], porta: [-0.2, -0.98] },
];

// ---------- gli attrezzi ----------
const limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const _c = new THREE.Color(), _q = new THREE.Quaternion(), _su = new THREE.Vector3(0, 1, 0);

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

function daPunti(pos) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }

function cassa(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).toNonIndexed();
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.deleteAttribute('uv'); return g;
}

// un contorno piano (con eventuali buchi) alzato da c0 a c1; «metti» dice dove vanno le tre coordinate
function prisma(contorno, c0, c1, metti, buchi = []) {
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
    for (let i = 0; i < n; i++) { const a = base + i, b = base + (i + 1) % n; pos.push(...v(a, c0), ...v(b, c0), ...v(b, c1), ...v(a, c0), ...v(b, c1), ...v(a, c1)); }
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
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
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
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

// le sagome ad arco, in un piano (larghezza, altezza)
const sagomaArco = (c, y0, mezza, yImposta, n = 10) => { const p = [[c - mezza, y0], [c + mezza, y0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([c + mezza * Math.cos(a), yImposta + mezza * Math.sin(a)]); } return p; };
const mezzoDisco = (c, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => [c + r * Math.cos(Math.PI * i / n), y + r * Math.sin(Math.PI * i / n)]);
const sagomaMostra = (c, y0, mE, mI, yImposta, n = 10) => {
  const p = [[c + mE, y0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([c + mE * Math.cos(a), yImposta + mE * Math.sin(a)]); }
  p.push([c - mE, y0], [c - mI, y0]);
  for (let i = n; i >= 0; i--) { const a = Math.PI * i / n; p.push([c + mI * Math.cos(a), yImposta + mI * Math.sin(a)]); }
  p.push([c + mI, y0]); return p;
};
const zy = (a, b, c) => [c, b, a];
const xy = (a, b, c) => [a, b, c];
const pianta = (a, b, c) => [a, c, b];

// un mucchio di geometrie da fondere in una mesh sola: a ciascuna dà le coordinate di texture e il colore
function raccolta(passo = 3) {
  const lista = [];
  return {
    metti(g, colore = '#ffffff', sfuma) { if (!g.attributes.uv) uvCassa(g, passo); colora(g, colore, sfuma); lista.push(g); return g; },
    fondi() { return lista.length ? mergeGeometries(lista) : null; },
  };
}
const posa = (x, y, z, giroY = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_su, giroY), new THREE.Vector3(sx, sy, sz));
const attorno = (cx, cz, x, z, t) => [cx + x * Math.cos(t) + z * Math.sin(t), cz - x * Math.sin(t) + z * Math.cos(t)];

// ---------- le tre tele ----------
function tela(lato, dipingi, anisotropia) {
  const t = document.createElement('canvas'); t.width = t.height = lato; dipingi(t.getContext('2d'), lato);
  const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = Math.min(8, anisotropia || 1); return x;
}
function macchia(c, L, x, y, r, rgb, alfa) {
  for (const dx of [0, -L, L]) for (const dy of [0, -L, L]) {
    const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, `rgba(${rgb},${alfa})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
  }
}
// il mattone veneziano: 3 m di lato, quaranta corsi
function dipingiMattone(c, L) {
  const rnd = caso(11), file = 40, h = L / file, lung = L / 12;
  c.fillStyle = '#c9b8a4'; c.fillRect(0, 0, L, L);
  for (let r = 0; r < file; r++) {
    const sf = (r % 2 ? lung / 2 : 0) + Math.floor(rnd() * 5) * 4;
    for (let k = 0; k < 12; k++) {
      const t = rnd(), luce = 0.92 + rnd() * 0.16; let R = 204, G = 128, B = 98;
      if (t < 0.1) { R = 176; G = 104; B = 82; } else if (t < 0.22) { R = 218; G = 150; B = 112; } else if (t < 0.28) { R = 212; G = 170; B = 132; } else if (t < 0.33) { R = 158; G = 98; B = 82; }
      c.fillStyle = `rgb(${Math.round(R * luce)},${Math.round(G * luce)},${Math.round(B * luce)})`;
      for (const dx of [0, -L]) c.fillRect(k * lung + sf + dx + 1.5, r * h + 1.5, lung - 3, h - 3);
    }
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(60,30,20,0.10)' : 'rgba(255,232,212,0.08)'; c.fillRect(rnd() * L, rnd() * L, 1 + rnd() * 2, 1 + rnd() * 2); }
  for (let i = 0; i < 14; i++) macchia(c, L, rnd() * L, rnd() * L, 60 + rnd() * 160, rnd() < 0.5 ? '92,62,52' : '236,222,206', 0.1);
}
// la pietra d'Istria a conci: 3,6 m di lato, otto corsi
function dipingiPietra(c, L) {
  const rnd = caso(23), file = 8, h = L / file;
  c.fillStyle = '#d9d5ca'; c.fillRect(0, 0, L, L);
  for (let r = 0; r < file; r++) {
    const x0 = Math.floor(rnd() * 200); let x = x0;
    while (x < x0 + L - 1) {
      const w = Math.min(x0 + L - x, 190 + rnd() * 170), v = 238 + Math.round(rnd() * 8), calda = Math.round(rnd() * 5);
      c.fillStyle = `rgb(${v + 3},${v + 1},${v - calda})`;
      for (const dx of [0, -L]) c.fillRect(x + dx + 1, r * h + 1, w - 2, h - 2);
      x += w;
    }
  }
  for (let i = 0; i < 7000; i++) { c.fillStyle = rnd() < 0.6 ? 'rgba(90,86,76,0.045)' : 'rgba(255,255,255,0.10)'; c.fillRect(rnd() * L, rnd() * L, 1 + rnd() * 2, 1 + rnd() * 2); }
  for (let i = 0; i < 12; i++) { const x = rnd() * L, w = 14 + rnd() * 46; c.fillStyle = 'rgba(96,98,90,0.035)'; for (const dx of [0, -L]) c.fillRect(x + dx, 0, w, L); }
  for (let i = 0; i < 10; i++) macchia(c, L, rnd() * L, rnd() * L, 80 + rnd() * 140, '120,118,106', 0.05);
}
// i coppi: 3 m di lato, sedici file che scendono verso la gronda
function dipingiCoppi(c, L) {
  const rnd = caso(5), file = 16, w = L / file, alt = L / 8;
  for (let k = 0; k < file; k++) {
    const sf = Math.floor(rnd() * alt);
    for (let r = 0; r < 8; r++) {
      const t = rnd(), luce = 0.92 + rnd() * 0.16; let R = 192, G = 116, B = 80;
      if (t < 0.14) { R = 176; G = 102; B = 72; } else if (t < 0.28) { R = 204; G = 132; B = 92; } else if (t < 0.33) { R = 200; G = 150; B = 110; } else if (t < 0.37) { R = 156; G = 100; B = 78; }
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

// ---------- i pezzi che si ripetono ----------
// la colonna gigante della facciata (composita, alta 15,5 m), col piede a quota 0
function geometriaColonna() {
  const r = raccolta(3.6), fusto = [];
  r.metti(cassa(-1.02, 1.02, 0, 0.32, -1.02, 1.02), ISTRIA);
  r.metti(giro([[1.0, 0.32], [1.03, 0.4], [1.0, 0.5], [0.88, 0.54], [0.86, 0.62], [0.93, 0.66], [0.95, 0.73], [0.9, 0.8], [0.8, 0.84]], 20, 0, 0, { liscio: true }), ISTRIA);
  for (let i = 0; i <= 8; i++) { const t = i / 8; fusto.push([0.78 - 0.115 * Math.pow(t, 1.7), 0.84 + t * 12.96]); }
  fusto.push([0.72, 13.82], [0.72, 13.92], [0.665, 13.94]);
  r.metti(giro(fusto, 20, 0, 0, { liscio: true }), ISTRIA);
  r.metti(giro([[0.665, 13.94], [0.68, 14.2], [0.82, 14.45], [0.7, 14.47], [0.74, 14.75], [0.92, 14.98], [0.78, 15.0], [0.9, 15.12], [0.98, 15.26]], 20, 0, 0), ISTRIA);
  r.metti(cassa(-1.02, 1.02, 15.26, 15.5, -1.02, 1.02), ISTRIA);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.metti(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 10).toNonIndexed().rotateZ(Math.PI / 2).rotateY(sx * sz > 0 ? Math.PI / 4 : -Math.PI / 4).translate(sx * 0.8, 15.06, sz * 0.8), ISTRIA);
  return r.fondi();
}
// la colonnina delle edicole, alta 1 (si scala)
function geometriaColonnina() {
  const r = raccolta(3.6);
  r.metti(giro([[0.078, 0], [0.078, 0.03], [0.062, 0.05], [0.055, 0.07], [0.048, 0.9], [0.06, 0.92], [0.05, 0.93], [0.072, 0.97], [0.08, 0.975], [0.08, 1], [0, 1]], 10, 0, 0), ISTRIA);
  return r.fondi();
}
// una figura panneggiata alta 1, che guarda verso +z
function geometriaStatua() {
  const colore = ISTRIA;
  const r = raccolta(3.6);
  r.metti(cassa(-0.17, 0.17, 0, 0.05, -0.2, 0.2), colore);
  r.metti(giro([[0.15, 0.05], [0.165, 0.1], [0.13, 0.32], [0.125, 0.5], [0.15, 0.63], [0.16, 0.72], [0.12, 0.78], [0.055, 0.815], [0.05, 0.85]], 8, 0, 0, { liscio: true }), colore);
  r.metti(giro(sfera(0.07, 0.91, 5), 8, 0, 0, { liscio: true }), colore);
  r.metti(cassa(0.11, 0.175, 0.44, 0.73, -0.055, 0.055), colore); r.metti(cassa(-0.175, -0.11, 0.5, 0.73, -0.055, 0.055), colore); r.metti(cassa(-0.175, -0.11, 0.5, 0.57, 0, 0.22), colore);
  const g = r.fondi(); g.scale(1, 1, 0.75); return g;
}
// il balaustrino, alto 1
function geometriaBalaustrino() { const r = raccolta(3.6); r.metti(giro([[0.18, 0], [0.1, 0.12], [0.2, 0.4], [0.09, 0.82], [0.17, 1]], 5, 0, 0, { liscio: true }), ISTRIA); return r.fondi(); }
// la finestra termale (mezza luna a tre luci) di raggio 1, appoggiata al muro e rivolta a +z: la mostra di pietra e il vetro
function geometrieTermale() {
  const r = raccolta(3.6), n = 14, anello = [];
  for (let i = 0; i <= n; i++) anello.push([1.15 * Math.cos(Math.PI * i / n), 1.15 * Math.sin(Math.PI * i / n)]);
  for (let i = n; i >= 0; i--) anello.push([Math.cos(Math.PI * i / n), Math.sin(Math.PI * i / n)]);
  r.metti(prisma(anello, 0, 0.14, xy), ISTRIA); r.metti(cassa(-1.22, 1.22, -0.14, 0.02, 0, 0.2), ISTRIA);
  for (const x of [-0.36, 0.36]) r.metti(cassa(x - 0.05, x + 0.05, 0, Math.sqrt(1 - x * x), 0, 0.11), ISTRIA);
  return { mostra: r.fondi(), vetro: prisma(mezzoDisco(0, 0.02, 1, n), 0.02, 0.05, xy) };
}
// la finestra centinata, larga 1 e alta 2,6, appoggiata al muro e rivolta a +z
function geometrieCentinata() {
  const r = raccolta(3.6);
  r.metti(prisma(sagomaMostra(0, 0, 0.64, 0.5, 2.1, 8), 0, 0.12, xy), ISTRIA); r.metti(cassa(-0.72, 0.72, -0.12, 0.02, 0, 0.18), ISTRIA);
  r.metti(cassa(-0.03, 0.03, 0, 2.58, 0.03, 0.08), '#3a3d3a'); r.metti(cassa(-0.5, 0.5, 2.07, 2.13, 0.03, 0.08), '#3a3d3a');
  return { mostra: r.fondi(), vetro: prisma(sagomaArco(0, 0.02, 0.5, 2.1, 8), 0.02, 0.05, xy) };
}

export async function costruisci(contesto = {}) {
  const telefono = !!contesto.telefono, an = contesto.anisotropia ?? 4;
  const tMattone = tela(1024, dipingiMattone, an), tPietra = tela(1024, dipingiPietra, an), tCoppi = tela(1024, dipingiCoppi, an);
  const mat = {
    mattone: new THREE.MeshStandardMaterial({ map: tMattone, vertexColors: true, roughness: 0.93 }),
    pietra: new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.8 }),
    facciata: new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.78, emissive: '#ffdfae', emissiveMap: tPietra, emissiveIntensity: 0 }),
    coppi: new THREE.MeshStandardMaterial({ map: tCoppi, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    metalli: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.25 }),
    tinte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
    vetro: new THREE.MeshStandardMaterial({ color: '#1a232c', roughness: 0.22, metalness: 0.25, emissive: '#ffc880', emissiveIntensity: 0 }),
    lume: new THREE.MeshStandardMaterial({ color: '#efd9c6', roughness: 0.35, emissive: '#ffd69a', emissiveIntensity: 0 }),
  };
  contesto.specchia?.(mat.metalli, 0.3); contesto.specchia?.(mat.vetro, 0.9);

  const gruppo = new THREE.Group(); gruppo.name = 'San Giorgio Maggiore';
  const chiesa = new THREE.Group(); chiesa.name = 'chiesa, campanile, sagrato e fari'; chiesa.position.set(OX - ASSE * UZ, 0, OZ + ASSE * UX); chiesa.rotation.y = -Math.atan2(UZ, UX); gruppo.add(chiesa);
  const minuti = new THREE.Group(); minuti.name = 'dettagli minuti';
  if (!telefono) chiesa.add(minuti);

  const R = {}, Rm = {};
  for (const k of ['mattone', 'coppi', 'metalli', 'tinte', 'vetro', 'lume']) R[k] = raccolta(3);
  for (const k of ['pietra', 'facciata']) R[k] = raccolta(3.6);
  for (const k of ['facciata', 'pietra', 'tinte', 'metalli']) Rm[k] = raccolta(3.6);
  const M = (g, c, s) => R.mattone.metti(g, c, s), P = (g, c = ISTRIA, s) => R.pietra.metti(g, c, s), F = (g, c = ISTRIA, s) => R.facciata.metti(g, c, s);
  const T = (g, c, s) => R.tinte.metti(g, c, s), L = (g, c = PIOMBO, s) => R.metalli.metti(g, c, s), K = punti => R.coppi.metti(falda(punti));
  const Fm = (g, c = ISTRIA) => Rm.facciata.metti(g, c), Pm = (g, c = ISTRIA) => Rm.pietra.metti(g, c), Tm = (g, c) => Rm.tinte.metti(g, c), Lm = (g, c) => Rm.metalli.metti(g, c);
  const umido = (x, y) => 0.8 + 0.2 * limita((y - Y0) / 3.5);
  const bande = (x, y) => 0.93 + 0.1 * frazione(Math.sin(Math.floor(y * 1.3) * 12.9898) * 43758.5453);

  // le cose che si ripetono: si raccolgono le pose, le mesh nascono in fondo
  // un pezzo fatto con gli attrezzi delle cupole (cupola.js) o della scultura: si porta sull'asse (cx, cz) e conserva il tono dei suoi vertici
  const dalleCupole = (metti, g, colore, cx = XTC, cz = 0, giroY = 0) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (giroY) q.rotateY(giroY); q.translate(cx, 0, cz); const toni = Float32Array.from(q.attributes.color.array); let i = 0; return metti(q, colore, () => toni[3 * i++]); };
  const F2 = CU.FINE, CORDONE = '#a7aeb1';
  const pose = { colonne: [], colonnine: [], statue: [], termali: [], centinate: [], lesene: [], pilastrini: [], costoloni: [], facceFusto: [], arcate: [], balaustrini: [], dentelli: [], lampioni: [], pali: [], colonnotti: [] };
  const termale = (x, y, z, verso, r) => pose.termali.push(posa(x, y, z, verso, r));
  const centinata = (x, y, z, verso, larga, alta = larga) => pose.centinate.push(posa(x, y, z, verso, larga, alta, larga));

  // ---------- il corpo di mattoni ----------
  M(cassa(XF + 0.9, XT0 + 0.1, Y0, 14.5, -LN, LN), '#ffffff', umido);
  M(cassa(XF + 0.9, XT0 + 0.1, 14, 24.2, -NAVE, NAVE));
  M(cassa(XT0, XT1, Y0, 24.2, -ZT, ZT), '#ffffff', umido);
  M(cassa(XT0, XT1, 24, 28.3, -8.15, 8.15));
  M(cassa(XT1 - 0.1, 17.2, Y0, 24.2, ZE - LE, ZE + LE), '#ffffff', umido);
  M(cassa(XT1 - 0.1, 8.9, Y0, 14.5, -LN, LN), '#ffffff', umido);
  M(cassa(17.1, XA, Y0, 20.6, ZE - LE, ZE + LE), '#ffffff', umido);
  // i timpani di mattoni sotto i colmi
  for (const s of [-1, 1]) M(prisma([[XT0, 24.2], [XT1, 24.2], [XTC, 27.4]], s * (ZT - 0.5), s * ZT, xy));
  M(prisma([[ZE - LE, 24.2], [ZE + LE, 24.2], [ZE, 27.4]], 16.7, 17.2, zy));
  M(prisma([[ZE - LE, 20.6], [ZE + LE, 20.6], [ZE, 23.6]], XA - 0.5, XA, zy));
  for (const s of [-1, 1]) M(prisma([[s * LN, 14.5], [ZE + s * LE, 14.5], [ZE + s * LE, 17.65]], 8.4, 8.9, zy));
  // le absidi del transetto e quella del coro
  for (const s of [-1, 1]) {
    const da = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    M(giro([[RT, Y0], [RT, 23.4]], 20, XTC, s * ZT, { da, arco: Math.PI, passo: 3 }), '#ffffff', umido);
    P(giro([[RT + 0.1, Y0], [RT + 0.1, 1.6], [RT, 1.6]], 20, XTC, s * ZT, { da, arco: Math.PI, passo: 3.6 }), '#e6e2d8');
    P(giro([[RT, 22.9], [RT + 0.3, 23.0], [RT + 0.3, 23.4], [RT, 23.4]], 20, XTC, s * ZT, { da, arco: Math.PI, passo: 3.6 }));
    R.coppi.metti(giro([[RT + 0.4, 23.3], [0.02, 26.5]], 20, XTC, s * ZT, { da, arco: Math.PI, passo: 3 }));
    for (const g of [-52, 0, 52]) { const f = da + Math.PI / 2 + g * Math.PI / 180; centinata(XTC + RT * Math.sin(f), 13.2, s * ZT + RT * Math.cos(f), f, 1.7); }
  }
  M(giro([[RA, Y0], [RA, 19.6]], 20, XA, ZE, { arco: Math.PI, passo: 3 }), '#ffffff', umido);
  P(giro([[RA + 0.1, Y0], [RA + 0.1, 1.6], [RA, 1.6]], 20, XA, ZE, { arco: Math.PI, passo: 3.6 }), '#e6e2d8');
  P(giro([[RA, 19.1], [RA + 0.3, 19.2], [RA + 0.3, 19.6], [RA, 19.6]], 20, XA, ZE, { arco: Math.PI, passo: 3.6 }));
  R.coppi.metti(giro([[RA + 0.4, 19.5], [0.02, 22.5]], 20, XA, ZE, { arco: Math.PI, passo: 3 }));
  for (const g of [40, 90, 140]) { const f = g * Math.PI / 180; centinata(XA + RA * Math.sin(f), 10.4, ZE + RA * Math.cos(f), f, 1.6); }
  // zoccoli e gronde di pietra
  P(cassa(XF + 0.9, XT0 + 0.1, Y0, 1.6, -LN - 0.1, LN + 0.1), '#e6e2d8'); P(cassa(XT0 - 0.1, XT1 + 0.1, Y0, 1.6, -ZT - 0.1, ZT + 0.1), '#e6e2d8');
  P(cassa(XT1, 9.0, Y0, 1.6, -LN - 0.1, LN + 0.1), '#e6e2d8'); P(cassa(XT1, XA + 0.1, Y0, 1.6, ZE - LE - 0.1, ZE + LE + 0.1), '#e6e2d8');
  P(cassa(XF + 0.9, XT0 + 0.1, 14.05, 14.5, -LN - 0.3, LN + 0.3)); P(cassa(XF + 0.9, XT0 + 0.1, 23.7, 24.2, -NAVE - 0.3, NAVE + 0.3));
  P(cassa(XT0 - 0.3, XT1 + 0.3, 23.7, 24.2, -ZT, ZT)); P(cassa(XT0 - 0.3, XT1 + 0.3, 28.3, 28.8, -8.45, 8.45));
  P(cassa(XT1 - 0.1, 17.5, 23.7, 24.2, ZE - LE - 0.3, ZE + LE + 0.3)); P(cassa(XT1, 9.2, 14.05, 14.5, -LN - 0.3, LN + 0.3)); P(cassa(17.1, XA + 0.3, 20.1, 20.6, ZE - LE - 0.3, ZE + LE + 0.3));
  // le lesene di mattoni che scandiscono le campate
  for (const s of [-1, 1]) for (const x of [-33.8, -25.4]) { M(cassa(x - 0.45, x + 0.45, Y0, 14.05, s * LN, s * (LN + 0.22))); M(cassa(x - 0.45, x + 0.45, 17.4, 23.7, s * NAVE, s * (NAVE + 0.22))); }
  // le finestre termali: navata maggiore, navate laterali, testate del transetto, presbiterio, coro
  for (const s of [-1, 1]) {
    const verso = s > 0 ? 0 : Math.PI;
    for (const x of [-38, -29.6, -21.2]) termale(x, 19, s * NAVE, verso, 2.9);
    for (const x of [-38.9, -21.4]) termale(x, 9.6, s * LN, verso, 2.2);
    termale(XT0, 18.7, s * 13.2, -Math.PI / 2, 2.5); termale(XT1, 18.7, s * 13.2, Math.PI / 2, 2.5);
    termale(4.1, 19, ZE + s * LE, verso, 2.7); termale(12.9, 19, ZE + s * LE, verso, 2.4);
    termale(23, 15.5, ZE + s * LE, verso, 1.9); termale(31, 15.5, ZE + s * LE, verso, 1.9);
  }
  // i tetti di coppi
  for (const s of [-1, 1]) {
    K([[XR, 24.1, s * 8.4], [XTC, 24.1, s * 8.4], [XTC, 27.4, 0], [XR, 27.4, 0]]);
    K([[XR, 14.45, s * (LN + 0.35)], [XT0 + 0.1, 14.45, s * (LN + 0.35)], [XT0 + 0.1, 17.7, s * NAVE], [XR, 17.7, s * NAVE]]);
    K([[XTC + s * 8.5, 24.1, -ZT], [XTC + s * 8.5, 24.1, ZT], [XTC, 27.4, ZT], [XTC, 27.4, -ZT]]);
    K([[XTC, 24.1, ZE + s * (LE + 0.35)], [17.5, 24.1, ZE + s * (LE + 0.35)], [17.5, 27.4, ZE], [XTC, 27.4, ZE]]);
    K([[XT1, 14.45, s * (LN + 0.35)], [9.2, 14.45, s * (LN + 0.35)], [9.2, 17.7, ZE + s * LE], [XT1, 17.7, ZE + s * LE]]);
    K([[17.2, 20.5, ZE + s * (LE + 0.35)], [XA + 0.3, 20.5, ZE + s * (LE + 0.35)], [XA + 0.3, 23.6, ZE], [17.2, 23.6, ZE]]);
  }

  // i coppi di colmo
  for (const [x0, x1, y, z0, z1] of [[XR, XT0, 27.4, -0.22, 0.22], [XTC - 0.22, XTC + 0.22, 27.4, -ZT, -8.15], [XTC - 0.22, XTC + 0.22, 27.4, 8.15, ZT], [XT1, 17.5, 27.4, ZE - 0.22, ZE + 0.22], [17.2, XA + 0.3, 23.6, ZE - 0.22, ZE + 0.22], [23.28, 23.72, 14.3, -27.6, -8.75]]) R.coppi.metti(cassa(x0, x1, y - 0.08, y + 0.13, z0, z1), '#e9d6c6');
  // il tetto a padiglione del tiburio, attorno al tamburo
  for (let k = 0; k < 4; k++) { const p = (x, y, z) => { const [a, b] = attorno(XTC, 0, x, z, k * Math.PI / 2); return [a, y, b]; }; K([p(-8.5, 28.82, 8.5), p(8.5, 28.82, 8.5), p(5.4, 30.2, 5.4), p(-5.4, 30.2, 5.4)]); }

  // ---------- gli annessi di mattoni attorno al coro (stanno nella pianta del luogo 7) ----------
  // a nord: la sagrestia e il corpo tra il coro e il campanile
  M(cassa(17.2, 29.85, Y0, 11.5, -31.15, ZE - LE + 0.1), '#f6efe9', umido); M(cassa(29.75, 37.1, Y0, 11.5, -17.9, ZE - LE + 0.1), '#f6efe9', umido); M(cassa(29.75, 38, Y0, 10.2, -19.5, -17.85), '#f6efe9', umido);
  P(cassa(29.7, 38.05, 10.2, 10.45, -19.55, -17.8)); P(cassa(17.0, 30.05, 11.1, 11.5, -31.35, ZE - LE)); P(cassa(29.75, 37.3, 11.1, 11.5, -18.1, ZE - LE));
  M(prisma([[-17.9, 11.5], [ZE - LE, 11.5], [ZE - LE, 13.95]], 36.6, 37.1, zy));
  K([[16.9, 11.45, -8.75], [16.9, 11.45, -31.45], [23.5, 14.3, -27.6], [23.5, 14.3, -8.75]]); K([[30.15, 11.45, -31.45], [30.15, 11.45, -8.75], [23.5, 14.3, -8.75], [23.5, 14.3, -27.6]]);
  K([[16.9, 11.45, -31.45], [30.15, 11.45, -31.45], [23.5, 14.3, -27.6]]); K([[37.4, 11.45, -18.2], [29, 11.45, -18.2], [29, 14, -8.75], [37.4, 14, -8.75]]);
  for (const z of [-26.5, -20, -13.5]) centinata(17.2, 4.6, z, -Math.PI / 2, 1.2, 1.25);
  for (const x of [20.3, 26.7]) centinata(x, 4.6, -31.15, Math.PI, 1.2, 1.25);
  // a sud: i corpi verso il monastero
  const ySud = z => 11.45 + (26.2 - z) * 0.2158;
  M(cassa(8.8, 22.2, Y0, 11.5, ZE + LE - 0.1, 17.7), '#f6efe9', umido); M(cassa(6.1, 22.2, Y0, 11.5, 17.3, 25.85), '#f6efe9', umido); M(cassa(22.1, 32.4, Y0, 11.5, 12.55, 25.85), '#f6efe9', umido);
  M(prisma([[17.6, 11.5], [25.85, 11.5], [17.6, 13.3]], 6.1, 6.6, zy)); M(prisma([[9.75, 11.5], [25.85, 11.5], [9.75, 14.95]], 21.7, 22.2, zy));
  K([[22.5, 11.45, 26.2], [8.9, 11.45, 26.2], [8.9, ySud(9.75), 9.75], [22.5, ySud(9.75), 9.75]]); K([[8.9, 11.45, 26.2], [5.8, 11.45, 26.2], [5.8, ySud(17.4), 17.4], [8.9, ySud(17.4), 17.4]]);
  K([[21.9, 11.45, 12.25], [21.9, 11.45, 26.15], [27.3, 13.9, 22.2], [27.3, 13.9, 16.2]]); K([[32.7, 11.45, 26.15], [32.7, 11.45, 12.25], [27.3, 13.9, 16.2], [27.3, 13.9, 22.2]]);
  K([[21.9, 11.45, 26.15], [32.7, 11.45, 26.15], [27.3, 13.9, 22.2]]); K([[32.7, 11.45, 12.25], [21.9, 11.45, 12.25], [27.3, 13.9, 16.2]]);

  // ---------- la facciata del Palladio ----------
  // le ali: il muro, lo zoccolo, le paraste dell'ordine minore, la trabeazione e il mezzo timpano
  const parasta = (xMuro, zc) => {
    F(cassa(xMuro - 0.3, xMuro, 2, 2.42, zc - 0.63, zc + 0.63)); F(cassa(xMuro - 0.2, xMuro, 2.42, 11.25, zc - 0.52, zc + 0.52));
    F(cassa(xMuro - 0.26, xMuro, 11.25, 11.85, zc - 0.58, zc + 0.58)); F(cassa(xMuro - 0.36, xMuro, 11.85, 12.2, zc - 0.68, zc + 0.68));
  };
  for (const s of [-1, 1]) {
    F(prisma([[s * LA, Y0], [s * LN, Y0], [s * LN, 15], [s * LA, 18.4]], XF, XR, zy), FONDO, umido);
    F(cassa(XF - 0.28, XR, Y0, 2, s * LA, s * (LN + 0.28)), '#ebe7de');
    parasta(XF, s * 10.45); parasta(XF, s * 16.85);
    F(cassa(XF - 0.2, XR, 12.2, 12.9, s * LA, s * (LN + 0.2))); F(cassa(XF - 0.24, XR, 12.9, 13.7, s * LA, s * (LN + 0.24)), '#efece4');
    F(cassa(XF - 0.32, XR, 13.7, 13.95, s * LA, s * (LN + 0.32))); F(cassa(XF - 0.52, XR, 13.95, 14.3, s * LA, s * (LN + 0.52))); F(cassa(XF - 0.75, XR, 14.3, 14.6, s * LA, s * (LN + 0.75)));
    F(prisma([[s * 18.15, 14.6], [s * 18.15, 15.1], [s * LA, 18.77], [s * LA, 18.27]], XF - 0.75, XR, zy));
    F(prisma([[s * 17.7, 14.6], [s * 17.7, 14.85], [s * LA, 18.32], [s * LA, 18.07]], XF - 0.4, XR, zy));
    // l'edicola col sarcofago e il busto
    const zc = s * 13.65;
    F(cassa(XF - 0.45, XF, 2, 3.5, zc - 1.8, zc + 1.8)); F(cassa(XF - 0.05, XF, 3.5, 8, zc - 1.25, zc + 1.25), '#b9b1a4');
    for (const d of [-1.45, 1.45]) pose.colonnine.push(posa(XF - 0.27, 3.5, zc + d, 0, 3.6, 4.5, 3.6));
    F(cassa(XF - 0.5, XF, 8, 8.55, zc - 1.8, zc + 1.8)); F(prisma([[zc - 1.95, 8.55], [zc + 1.95, 8.55], [zc, 9.7]], XF - 0.56, XF, zy));
    T(cassa(XF - 0.5, XF - 0.05, 4.2, 5.2, zc - 0.95, zc + 0.95), '#7c5248'); T(prisma([[zc - 1.02, 5.2], [zc + 1.02, 5.2], [zc + 0.7, 5.6], [zc - 0.7, 5.6]], XF - 0.53, XF - 0.05, zy), '#6c463e');
    F(cassa(XF - 0.48, XF - 0.05, 3.5, 4.2, zc - 0.7, zc - 0.5)); F(cassa(XF - 0.48, XF - 0.05, 3.5, 4.2, zc + 0.5, zc + 0.7));
    Tm(prisma(Array.from({ length: 14 }, (_, i) => [zc + 0.5 * Math.cos(i * TAU / 14), 6.75 + 0.66 * Math.sin(i * TAU / 14)]), XF - 0.08, XF - 0.05, zy), '#4f4841');
    Fm(giro(sfera(0.2, 6.9, 5), 8, XF - 0.24, zc, { liscio: true })); Fm(cassa(XF - 0.36, XF - 0.1, 6.3, 6.68, zc - 0.33, zc + 0.33));
    // le statue alle estremità
    F(cassa(XF - 0.7, XF + 0.5, 14.9, 15.9, s * 16.4, s * 17.6)); pose.statue.push(posa(XF - 0.1, 15.9, s * 17, -Math.PI / 2, 2.6));
  }
  // l'avancorpo: il muro, la trabeazione minore che gli passa dietro alle colonne, i piedistalli, l'ordine gigante
  F(cassa(XC, XR, Y0, 20.9, -LA, LA), FONDO, umido);
  F(cassa(XC - 0.2, XF, 12.2, 12.9, -LA - 0.2, LA + 0.2)); F(cassa(XC - 0.24, XF, 12.9, 13.7, -LA - 0.24, LA + 0.24), '#efece4');
  F(cassa(XC - 0.32, XF, 13.7, 13.95, -LA - 0.32, LA + 0.32)); F(cassa(XC - 0.52, XF, 13.95, 14.3, -LA - 0.52, LA + 0.52)); F(cassa(XC - 0.75, XF, 14.3, 14.6, -LA - 0.75, LA + 0.75));
  for (const zc of [-8.4, -3.3, 3.3, 8.4]) {
    F(cassa(XC - 1.5, XC + 0.4, Y0, 1.6, zc - 1.14, zc + 1.14), '#ebe7de'); F(cassa(XC - 1.42, XC + 0.4, 1.6, 1.8, zc - 1.06, zc + 1.06));
    F(cassa(XC - 1.33, XC + 0.4, 1.8, 4.85, zc - 0.98, zc + 0.98)); F(cassa(XC - 1.42, XC + 0.4, 4.85, 5.1, zc - 1.06, zc + 1.06)); F(cassa(XC - 1.52, XC + 0.4, 5.1, 5.4, zc - 1.16, zc + 1.16));
    Fm(cassa(XC - 1.37, XC - 1.3, 2.25, 4.4, zc - 0.62, zc + 0.62), '#efece4');
    pose.colonne.push(posa(XC - 0.35, 5.4, zc));
  }
  F(cassa(-44.08, XR, 20.9, 21.4, -9.42, 9.42)); F(cassa(-44.14, XR, 21.4, 21.9, -9.48, 9.48)); F(cassa(-44.1, XR, 21.9, 22.85, -9.44, 9.44), '#efece4');
  F(cassa(-44.3, XR, 22.85, 23.1, -9.64, 9.64)); F(cassa(-44.55, XR, 23.1, 23.5, -9.9, 9.9)); F(cassa(-44.9, XR, 23.5, 23.9, -10.25, 10.25));
  F(prisma([[-10, 23.9], [10, 23.9], [0, 28.3]], -44.1, XR, zy), FONDO);
  for (const s of [-1, 1]) {
    F(prisma([[s * 10.25, 23.9], [s * 10.25, 24.42], [0, 28.74], [0, 28.22]], -44.9, XR, zy)); F(prisma([[s * 9.9, 23.9], [s * 9.9, 24.14], [0, 28.3], [0, 28.06]], -44.5, XR, zy));
    F(cassa(-44.5, -43.3, 24.2, 25.2, s * 9, s * 10.2)); pose.statue.push(posa(-43.9, 25.2, s * 9.6, -Math.PI / 2, 2.7));
  }
  F(cassa(-44.5, -43.3, 28.5, 29.3, -0.6, 0.6)); pose.statue.push(posa(-43.9, 29.3, 0, -Math.PI / 2, 3.1));
  // il portale ad arco con la lunetta, la scalinata, la lapide
  F(prisma(sagomaMostra(0, 1, 2.5, 1.9, 7.7, 12), XC - 0.32, XC, zy)); F(cassa(XC - 0.44, XC, 9.45, 10.4, -0.36, 0.36));
  for (const s of [-1, 1]) F(cassa(XC - 0.4, XC, 7.52, 7.86, s * 1.85, s * 2.62));
  T(cassa(XC - 0.09, XC, 1.45, 7.52, -1.9, 1.9), LEGNO); F(cassa(XC - 0.2, XC, 7.5, 7.75, -1.9, 1.9)); R.vetro.metti(prisma(mezzoDisco(0, 7.75, 1.9, 12), XC - 0.07, XC - 0.03, zy));
  for (let k = 0; k < 3; k++) F(cassa(-44.8 + 0.32 * k, XC, 0.9, 1.15 + 0.15 * k, -2.3, 2.3), '#e9e5db');
  F(cassa(XC - 0.14, XC, 15.2, 18.9, -2.4, 2.4)); F(cassa(XC - 0.16, XC, 15.5, 18.6, -2.1, 2.1), '#d8d3c7');
  for (let k = 0; k < 6; k++) Tm(cassa(XC - 0.17, XC - 0.15, 15.85 + k * 0.45, 15.97 + k * 0.45, -1.7 + (k % 2) * 0.2, 1.7 - (k % 3) * 0.15), '#8d877c');
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) Tm(cassa(XC - 0.13, XC - 0.08, 1.75 + j * 1.42, 2.95 + j * 1.42, s * (0.12 + i * 0.9), s * (0.86 + i * 0.9)), '#7a573a');
  for (const g of [-60, -30, 0, 30, 60]) Tm(cassa(-0.02, 0.02, 0, 1.86, -0.035, 0.035).rotateX(g * Math.PI / 180).translate(XC - 0.09, 7.75, 0), '#3a3d3a');
  // le nicchie con le statue tra le colonne, e i riquadri coi festoni sopra la trabeazione minore
  for (const s of [-1, 1]) {
    const zc = s * 5.85;
    F(cassa(XC - 0.5, XC, 5.4, 5.9, zc - 1.3, zc + 1.3)); T(prisma(sagomaArco(zc, 5.9, 0.65, 8.3, 8), XC - 0.05, XC, zy), '#6a635a');
    for (const d of [-0.98, 0.98]) pose.colonnine.push(posa(XC - 0.3, 5.9, zc + d, 0, 3, 3.2, 3));
    F(cassa(XC - 0.52, XC, 9.1, 9.6, zc - 1.3, zc + 1.3)); F(prisma([[zc - 1.45, 9.6], [zc + 1.45, 9.6], [zc, 10.5]], XC - 0.58, XC, zy));
    pose.statue.push(posa(XC - 0.3, 5.92, zc, -Math.PI / 2, 2.45));
    F(cassa(XC - 0.12, XC, 15.4, 18.6, zc - 1.25, zc + 1.25)); F(cassa(XC - 0.14, XC, 15.7, 18.3, zc - 0.95, zc + 0.95), '#dcd7cb');
    Fm(new THREE.TorusGeometry(0.62, 0.11, 5, 10, Math.PI).toNonIndexed().rotateZ(Math.PI).rotateY(Math.PI / 2).translate(XC - 0.2, 17.6, zc));
  }
  // i dentelli sotto le due cornici
  for (let z = -9.5; z <= 9.51; z += 0.38) pose.dentelli.push(posa(-44.22, 22.9, z, 0, 1.3));
  for (let z = -9.4; z <= 9.41; z += 0.4) pose.dentelli.push(posa(XC - 0.3, 13.74, z));
  for (const s of [-1, 1]) for (let z = 9.9; z <= 17.5; z += 0.4) pose.dentelli.push(posa(XF - 0.3, 13.74, s * z));

  // ---------- la cupola ----------
  // RD è il raggio del tamburo; la calotta è una mezza ellisse (AC di raggio, BC di freccia) che si ferma alla lanterna, a quota YL
  const RD = 7.5, AC = 7, BC = 7.6, TC = Math.acos(1.6 / AC), YL = 33.95 + BC * Math.sin(TC), NT = telefono ? 40 : 64, NC = telefono ? 32 : 64, NN = 8 + 8 * F2;
  // il tamburo: lo zoccolo, il muro con otto finestre ad arco rientranti (la mostra e il davanzale di pietra), la cornice a tre fasce
  P(giro([[RD + 0.3, 28.8], [RD + 0.3, 29.5], [RD, 29.5]], NT, XTC, 0, { passo: 3.6 }), INTONACO);
  { const a = CU.anelloArcate({ R: RD, y0: 29.5, y1: 32.7, n: 8, fase: 0.25, w: 0.5, ys: 29.9, yi: 32, fondo: 0.3, lati: NT, archi: 1 + 2 * F2, ghiera: [0.14, 0.07], piedritti: true, davanzale: [0.12, 0.14, 0.2] });
    dalleCupole(P, a.muro, INTONACO); dalleCupole(P, a.imbotte, INTONACO); dalleCupole(R.vetro.metti, a.vetro); dalleCupole(P, a.pietra, ISTRIA); }
  P(giro([[RD, 32.7], [RD + 0.18, 32.7], [RD + 0.18, 33], [RD + 0.4, 33.1], [RD + 0.4, 33.4], [RD + 0.7, 33.5], [RD + 0.7, 33.75], [RD - 0.6, 33.75]], NT, XTC, 0, { passo: 3.6 }), INTONACO);
  for (let k = 0; k < 16; k++) {
    pose.lesene.push(posa(XTC, 0, 0, k * TAU / 16));
    for (let j = 0; j < 5; j++) { const f = (k + (j + 1) / 6) * TAU / 16; pose.balaustrini.push(posa(XTC + (RD + 0.46) * Math.sin(f), 33.75, (RD + 0.46) * Math.cos(f), 0, 0.8)); }
  }
  P(giro([[RD + 0.6, 34.55], [RD + 0.6, 34.7], [RD + 0.32, 34.7], [RD + 0.32, 34.55], [RD + 0.6, 34.55]], NT, XTC, 0));
  // la calotta: l'orlo, poi il guscio a lastre (ogni lastra col suo tono, le giunte sfalsate); i cordoni in rilievo nascono in fondo
  L(giro([[AC + 0.28, 33.75], [AC + 0.28, 34.1], [AC + 0.16, 34.17], [AC - 0.06, 34.19]], NC, XTC, 0), PIOMBO, bande);
  dalleCupole(L, CU.guscio(CU.ellisse(AC, BC, 33.95, 10 * F2, TC), { spicchi: NC, lastre: { passo: 2 * F2, tono: 0.07, ombra: 0.8 } }), PIOMBO);
  for (let k = 0; k < 16; k++) pose.costoloni.push(posa(XTC, 0, 0, k * TAU / 16));
  // la lanterna: l'anello di base, il tamburino con otto finestre ad arco fra i pilastrini, la cornice
  P(giro([[2.1, YL - 0.45], [2.1, YL - 0.02], [1.98, YL + 0.06], [1.98, YL + 0.22], [1.72, YL + 0.32], [1.5, YL + 0.35]], NN, XTC, 0));
  { const a = CU.anelloArcate({ R: 1.5, y0: YL + 0.35, y1: YL + 2.95, n: 8, w: 0.32, ys: YL + 0.68, yi: YL + 2.1, fondo: 0.24, lati: 16, archi: 1 + F2, ghiera: telefono ? null : [0.07, 0.035] });
    dalleCupole(P, a.muro); dalleCupole(P, a.imbotte); dalleCupole(R.vetro.metti, a.vetro); dalleCupole(P, a.pietra); }
  for (let k = 0; k < 8; k++) pose.pilastrini.push(posa(XTC, 0, 0, k * TAU / 8));
  P(giro([[1.5, YL + 2.95], [1.66, YL + 3], [1.66, YL + 3.14], [1.8, YL + 3.2], [1.8, YL + 3.34], [1.98, YL + 3.44], [1.98, YL + 3.6], [2.05, YL + 3.64], [2.05, YL + 3.75], [1.7, YL + 3.8]], NN, XTC, 0));
  // il cupolino di piombo a spicchi coi suoi cordoni, il collo, la palla dorata
  { const cupolino = CU.ellisse(1.88, 1.5, YL + 3.75, 3 * F2, 1.46);
    dalleCupole(L, CU.guscio(cupolino, { spicchi: 8 * F2, lastre: { passo: 99, tono: 0.08 }, seme: 3 }), PIOMBO);
    dalleCupole(L, CU.attorno(CU.cordoni(cupolino, 8, { periodo: [1], w: 0.038, h: 0.055 }), 8), CORDONE); }
  L(giro([[0.24, YL + 5.2], [0.13, YL + 5.42], [0.1, YL + 5.65]], 10, XTC, 0)); dalleCupole(L, CU.palla(0.3).translate(0, YL + 5.9, 0), ORO);
  // san Giorgio con la lancia: la punta arriva dove arrivava il capo della statua di prima (la cima dichiarata non cambia)
  { const k = 0.95; dalleCupole(L, figuraScolpita({ braccio: 0, libro: false, asta: 2, leggera: telefono }).scale(k, k, k).translate(0, YL + 6.2, 0), '#676047', XTC, 0, -Math.PI / 2); }
  // i due campaniletti ai fianchi del presbiterio: il fusto tondo, la cella con sei archi rientranti, la cornice, il cupolino di piombo
  for (const s of [-1, 1]) {
    const tz = ZE + s * (LE - 1.1), tx = 17.2, NK = 12 + 6 * F2, cupolino = CU.ellisse(1.3, 1.3, 29.7, 3 * F2, 1.47);
    P(giro([[1.15, 19], [1.15, 26.6], [1.32, 26.7], [1.32, 27], [1.08, 27]], NK, tx, tz, { passo: 3.6 }), INTONACO);
    { const a = CU.anelloArcate({ R: 1.08, y0: 27, y1: 29.1, n: 6, w: 0.21, ys: 27.35, yi: 28.59, fondo: 0.2, lati: NK, archi: 1 + F2 });
      dalleCupole(P, a.muro, INTONACO, tx, tz); dalleCupole(P, a.imbotte, INTONACO, tx, tz); dalleCupole(T, a.vetro, BUIO, tx, tz); a.pietra.dispose(); }
    P(giro([[1.08, 29.1], [1.22, 29.2], [1.22, 29.4], [1.4, 29.5], [1.4, 29.7], [1, 29.7]], NK, tx, tz, { passo: 3.6 }), INTONACO);
    dalleCupole(L, CU.guscio(cupolino, { spicchi: 8 + 4 * F2, lastre: { passo: 99, tono: 0.08 }, seme: 5 + s }), PIOMBO, tx, tz);
    if (!telefono) dalleCupole(L, CU.attorno(CU.cordoni(cupolino, 8, { periodo: [1], w: 0.03, h: 0.045 }), 8), CORDONE, tx, tz);
    L(giro([[0.14, 30.95], [0.06, 31.2], [0.06, 31.6]], 6, tx, tz)); dalleCupole(L, CU.palla(0.15, null, 8, 6).translate(0, 31.7, 0), ORO, tx, tz);
  }

  // ---------- il campanile ----------
  const YF = 39.6, YB0 = YF + 1.2, YB1 = YB0 + 6.6, YE = YB1 + 1.4, YD = YE + 4.05;
  P(cassa(KX - 4.3, KX + 4.3, Y0, 3, KZ - 4.3, KZ + 4.3), '#e9e5db', umido); P(cassa(KX - 4.2, KX + 4.2, 3, 3.3, KZ - 4.2, KZ + 4.2));
  M(cassa(KX - 3.9, KX + 3.9, 3.3, YF, KZ - 3.9, KZ + 3.9), '#fbf3ee');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(cassa(KX + sx * 3.1, KX + sx * 4.1, 3.3, YF, KZ + sz * 3.1, KZ + sz * 4.1), '#fbf3ee');
  for (let k = 0; k < 4; k++) {
    pose.facceFusto.push(posa(KX, 0, KZ, k * Math.PI / 2)); pose.arcate.push(posa(KX, 0, KZ, k * Math.PI / 2));
    for (const y of [9.5, 16.5, 23.5, 30.5]) T(cassa(-0.2, 0.2, y, y + 1.4, 3.9, 3.94).rotateY(k * Math.PI / 2).translate(KX, 0, KZ), BUIO);
    for (const c of [-1.81, 0, 1.81]) for (const d of [-0.42, -0.14, 0.14, 0.42]) { const [x, z] = attorno(KX, KZ, c + d, 3.65, k * Math.PI / 2); pose.balaustrini.push(posa(x, YB0 + 0.35, z, 0, 0.7, 0.9, 0.7)); }
    for (let j = 0; j < 14; j++) { const [x, z] = attorno(KX, KZ, -3.7 + j * 7.4 / 13, 4.32, k * Math.PI / 2); pose.balaustrini.push(posa(x, YE + 0.12, z, 0, 0.8, 0.88, 0.8)); }
    for (const y of [YE, YE + 1]) P(cassa(-4.1, 4.1, y, y + (y > YE ? 0.15 : 0.12), 4.18, 4.46).rotateY(k * Math.PI / 2).translate(KX, 0, KZ));
    T(cassa(-0.4, 0.4, YE + 1.2, YE + 2.9, 2.98, 3.03).rotateY(k * Math.PI / 2).translate(KX, 0, KZ), BUIO); T(cassa(-0.4, 0.4, YE + 1.2, YE + 2.9, 2.98, 3.03).rotateY(k * Math.PI / 2 + Math.PI / 4).translate(KX, 0, KZ), BUIO);
  }
  P(cassa(KX - 4.25, KX + 4.25, YF, YF + 0.35, KZ - 4.25, KZ + 4.25)); P(cassa(KX - 4.45, KX + 4.45, YF + 0.35, YF + 0.8, KZ - 4.45, KZ + 4.45)); P(cassa(KX - 4.7, KX + 4.7, YF + 0.8, YB0, KZ - 4.7, KZ + 4.7));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P(cassa(KX + sx * 2.65, KX + sx * 3.95, YB0, YB1, KZ + sz * 2.65, KZ + sz * 3.95)); P(cassa(KX + sx * 4.05, KX + sx * 4.55, YE, YE + 1.2, KZ + sz * 4.05, KZ + sz * 4.55)); }
  P(cassa(KX - 4.05, KX + 4.05, YB1, YB1 + 0.7, KZ - 4.05, KZ + 4.05)); P(cassa(KX - 4.3, KX + 4.3, YB1 + 0.7, YB1 + 1, KZ - 4.3, KZ + 4.3)); P(cassa(KX - 4.6, KX + 4.6, YB1 + 1, YE, KZ - 4.6, KZ + 4.6));
  T(cassa(KX - 2.6, KX + 2.6, YB0 + 3.9, YB0 + 4.15, KZ - 0.12, KZ + 0.12), LEGNO);
  for (const [dx, k] of [[0, 1.5], [-1.5, 1], [1.5, 1]]) L(giro([[0.5, 0], [0.46, 0.08], [0.36, 0.3], [0.3, 0.6], [0.24, 0.75], [0.1, 0.82], [0, 0.84]], 10, 0, 0, { liscio: true }).scale(k, k, k).translate(KX + dx, YB0 + 3.9 - 0.84 * k, KZ), BRONZO);
  P(giro([[3.3, YE], [3.3, YE + 0.4], [3, YE + 0.4], [3, YE + 3.4], [3.15, YE + 3.45], [3.15, YE + 3.7], [3.4, YE + 3.8], [3.4, YD], [2.9, YD]], 24, KX, KZ, { passo: 3.6 }));
  L(giro([[3.28, YD], [3.28, YD + 0.18], [3, YD + 0.3], [0.22, YD + 8.2]], 24, KX, KZ), RAME, (x, y, z) => 0.9 + 0.16 * frazione(Math.sin(Math.round(Math.atan2(x - KX, z - KZ) * 12 / Math.PI) * 78.233) * 43758.5453));
  L(giro(sfera(0.4, YD + 8.55, 6), 10, KX, KZ, { liscio: true }), ORO);
  // l'angelo in cima
  {
    const a = raccolta(3), ala = [[0.08, 0.56], [0.46, 0.98], [0.42, 0.52], [0.2, 0.4]];
    a.metti(geometriaStatua()); a.metti(prisma(ala, -0.1, -0.06, xy)); a.metti(prisma(ala.map(p => [-p[0], p[1]]), -0.1, -0.06, xy));
    L(a.fondi().scale(2.2, 2.2, 2.2).rotateY(-Math.PI / 2).translate(KX, YD + 8.9, KZ), ORO);
  }

  // ---------- le due torrette-faro del porticciolo ----------
  for (const faro of FARI) {
    const loc = faro.pianta.map(p => versoLocale(p[0], p[1])), cx = loc.reduce((a, p) => a + p[0], 0) / 6, cz = loc.reduce((a, p) => a + p[1], 0) / 6;
    const scala = k => loc.map(p => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]), porta = [faro.porta[0] * UX + faro.porta[1] * UZ, -faro.porta[0] * UZ + faro.porta[1] * UX];
    const alghe = (x, y) => (y < 0.3 ? [0.5, 0.56, 0.46] : y < 1.7 ? [0.86, 0.87, 0.82] : 1);
    P(prisma(scala(1.2), -1.5, 1.6, pianta), ISTRIA, alghe); P(prisma(scala(1.06), 1.6, 6.9, pianta), '#e4e0d6');
    for (let k = 0; k < 8; k++) P(prisma(scala(1.1), 1.66 + k * 0.655, 2.24 + k * 0.655, pianta));
    P(prisma(scala(1.17), 6.9, 7.3, pianta)); P(prisma(scala(1.07), 7.3, 11.4, pianta)); P(prisma(scala(1.2), 11.4, 11.75, pianta)); P(prisma(scala(1.3), 11.75, 12.15, pianta));
    const alto = scala(1.07), basso = scala(1.1), giroFerro = scala(1.24); let migliore = 0, voto = -9;
    for (let i = 0; i < 6; i++) {
      const a = alto[i], b = alto[(i + 1) % 6], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(mx - cx, mz - cz), nx = (mx - cx) / l, nz = (mz - cz) / l;
      centinata(mx, 8.1, mz, Math.atan2(nx, nz), 0.95);
      if (nx * porta[0] + nz * porta[1] > voto) { voto = nx * porta[0] + nz * porta[1]; migliore = i; }
      // la ringhiera di ferro della terrazza
      const p = giroFerro[i], q = giroFerro[(i + 1) % 6], lung = Math.hypot(q[0] - p[0], q[1] - p[1]), ang = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      for (const y of [12.6, 13.05]) Tm(cassa(-lung / 2, lung / 2, y, y + 0.05, -0.025, 0.025).rotateY(ang).translate((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2), FERRO);
      Tm(cassa(p[0] - 0.04, p[0] + 0.04, 12.15, 13.1, p[1] - 0.04, p[1] + 0.04), FERRO);
      for (const t of [0.25, 0.5, 0.75]) Tm(cassa(p[0] + (q[0] - p[0]) * t - 0.02, p[0] + (q[0] - p[0]) * t + 0.02, 12.15, 13.05, p[1] + (q[1] - p[1]) * t - 0.02, p[1] + (q[1] - p[1]) * t + 0.02), FERRO);
    }
    {
      const a = basso[migliore], b = basso[(migliore + 1) % 6], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(mx - cx, mz - cz), ang = Math.atan2((mx - cx) / l, (mz - cz) / l);
      P(prisma(sagomaMostra(0, 1.6, 0.9, 0.62, 3.6, 8), -0.02, 0.1, xy).rotateY(ang).translate(mx, 0, mz)); T(prisma(sagomaArco(0, 1.6, 0.62, 3.6, 8), -0.02, 0.04, xy).rotateY(ang).translate(mx, 0, mz), LEGNO);
    }
    P(giro([[1.25, 12.15], [1.25, 13.2], [1.4, 13.25], [1.4, 13.45], [0.9, 13.45]], 8, cx, cz)); R.lume.metti(giro([[0.85, 13.45], [0.85, 15]], 8, cx, cz));
    for (let k = 0; k < 8; k++) Tm(cassa(-0.03, 0.03, 13.45, 15, 0.84, 0.9).rotateY((k + 0.5) * TAU / 8).translate(cx, 0, cz), FERRO);
    L(giro([[1.08, 15], [1.08, 15.08], ...ellisse(1, 0.85, 15.08, 5, 1.45)], 8, cx, cz, { liscio: true }), PIOMBO); L(giro([[0.1, 15.9], [0.05, 16.1], [0.05, 16.5]], 6, cx, cz)); L(giro(sfera(0.13, 16.6, 4), 6, cx, cz, { liscio: true }), ORO);
  }

  // ---------- il sagrato sulla riva ----------
  // la gradinata che scende nell'acqua del bacino, tra due guance di pietra
  const alghe = (x, y) => (y < -0.2 ? [0.36, 0.44, 0.34] : y < 0.45 ? [0.6, 0.66, 0.55] : 1);
  for (let k = 1; k <= 5; k++) P(cassa(-70.05 - 0.42 * k, -70.05 - 0.42 * (k - 1), -1.5, 1 - 0.22 * k, -9, 9), '#ece8df', alghe);
  for (const s of [-1, 1]) P(cassa(-72.3, -70.05, -1.5, 1.02, s * 9, s * 9.8), '#ece8df', alghe);
  // le fasce di pietra bianca nel selciato
  const fascia = (x0, x1, z0, z1) => Tm(cassa(x0, x1, 0.9, 1.06, z0, z1), '#e4e0d7');
  fascia(-69.5, -69, -17.4, 17.4); fascia(-45.5, -45, -17.4, 17.4); fascia(-69.5, -45, -17.4, -16.9); fascia(-69.5, -45, 16.9, 17.4);
  for (const z of [-9.3, 9.3]) fascia(-69, -45.5, z - 0.22, z + 0.22);
  for (const x of [-63, -57, -51]) fascia(x - 0.22, x + 0.22, -16.9, 16.9);
  // i lampioni e i pali d'ormeggio
  for (const [x, z] of [[-68.3, -16], [-68.3, -10.8], [-68.3, 10.8], [-68.3, 16], [-46.6, -16.2], [-46.6, 16.2]]) pose.lampioni.push(posa(x, 1, z));
  for (const [x, z, k] of [[-73.4, -11.2, 1], [-74, -10.4, 0.9], [-73.3, 11.1, 1.05], [-74.1, 10.5, 0.92], [-75.6, -4.5, 1.1], [-75.8, 4.2, 1], [-73.2, -14.6, 0.95], [-73.6, 14.8, 1.02]]) pose.pali.push(posa(x, 0, z, 0, 1, k, 1));
  for (const z of [-13.5, -11, 11, 13.5]) pose.colonnotti.push(posa(-69.6, 1, z));

  // ---------- le mesh ----------
  const mesh = (nome, racc, materiale, dove = chiesa, ombra = true) => { const g = racc.fondi(); if (!g) return null; const m = new THREE.Mesh(g, materiale); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  const ripeti = (nome, geometria, materiale, lista, dove = chiesa, ombra = true) => { if (!lista.length) return null; const m = new THREE.InstancedMesh(geometria, materiale, lista.length); lista.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  mesh('muri di mattoni', R.mattone, mat.mattone); mesh('pietra d\'Istria', R.pietra, mat.pietra); mesh('facciata', R.facciata, mat.facciata); mesh('tetti di coppi', R.coppi, mat.coppi);
  mesh('piombo, rame e bronzi', R.metalli, mat.metalli); mesh('legni e ombre', R.tinte, mat.tinte); mesh('vetri', R.vetro, mat.vetro); mesh('lanterne dei fari', R.lume, mat.lume, chiesa, false);
  ripeti('colonne giganti', geometriaColonna(), mat.facciata, pose.colonne); ripeti('colonnine delle edicole', geometriaColonnina(), mat.facciata, pose.colonnine); ripeti('statue', geometriaStatua(), mat.facciata, pose.statue);
  { const t = geometrieTermale(); ripeti('mostre delle termali', t.mostra, mat.pietra, pose.termali); ripeti('vetri delle termali', t.vetro, mat.vetro, pose.termali, chiesa, false); }
  { const t = geometrieCentinata(); ripeti('mostre delle centinate', t.mostra, mat.pietra, pose.centinate); ripeti('vetri delle centinate', t.vetro, mat.vetro, pose.centinate, chiesa, false); }
  // le lesene del tamburo, i pilastrini della lanterna, i costoloni di piombo
  { const r = raccolta(3.6); r.metti(cassa(-0.36, 0.36, 29.5, 32.7, RD - 0.02, RD + 0.13), INTONACO); r.metti(cassa(-0.42, 0.42, 29.5, 29.78, RD - 0.02, RD + 0.18), INTONACO); r.metti(cassa(-0.42, 0.42, 32.42, 32.69, RD - 0.02, RD + 0.12), INTONACO); r.metti(cassa(-0.17, 0.17, 33.75, 34.72, RD + 0.3, RD + 0.62), ISTRIA); ripeti('lesene del tamburo', r.fondi(), mat.pietra, pose.lesene); }
  { const r = raccolta(3.6); r.metti(cassa(-0.17, 0.17, YL + 0.35, YL + 2.95, 1.46, 1.66), ISTRIA); r.metti(cassa(-0.22, 0.22, YL + 0.35, YL + 0.58, 1.46, 1.72), ISTRIA); r.metti(cassa(-0.22, 0.22, YL + 2.74, YL + 2.94, 1.46, 1.64), ISTRIA); ripeti('pilastrini della lanterna', r.fondi(), mat.pietra, pose.pilastrini); }
  // i cordoni delle lastre: un periodo solo, ripetuto sedici volte attorno (sul telefono la metà dei cordoni, più grossi)
  { const g = CU.cordoni(CU.ellisse(AC, BC, 33.95, 10 * F2, TC), telefono ? 32 : 64, { periodo: telefono ? [1, 0.8] : [1, 0.72, 0.88, 0.72], w: telefono ? 0.055 : 0.04, h: telefono ? 0.075 : 0.06, lati: 2 }).toNonIndexed(), r = raccolta(3);
    g.deleteAttribute('uv'); r.metti(g, CORDONE); ripeti('cordoni della cupola', r.fondi(), mat.metalli, pose.costoloni, telefono ? chiesa : minuti, false); }
  // le facce del fusto del campanile (lesene e archetti ciechi) e le trifore della cella
  {
    const r = raccolta(3), sotto = [], arco = (c, m) => { for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); sotto.push([c + m * Math.cos(a), 37.9 + m * Math.sin(a)]); } };
    arco(-2.2875, 0.8125); arco(0, 0.925); arco(2.2875, 0.8125);
    r.metti(prisma([...sotto, [3.1, YF], [-3.1, YF]], 3.9, 4.08, xy), '#fbf3ee'); for (const x of [-1.2, 1.2]) r.metti(cassa(x - 0.275, x + 0.275, 3.3, 37.9, 3.9, 4.08), '#fbf3ee');
    ripeti('facce del fusto', r.fondi(), mat.mattone, pose.facceFusto);
    const c = raccolta(3.6), centri = [-1.81, 0, 1.81];
    c.metti(prisma([[-2.65, YB0], [2.65, YB0], [2.65, YB1], [-2.65, YB1]], 3.4, 3.9, xy, centri.map(x => sagomaArco(x, YB0 + 0.35, 0.68, YB0 + 4.6, 8))), ISTRIA);
    for (const x of centri) c.metti(cassa(x - 0.68, x + 0.68, YB0 + 1.25, YB0 + 1.38, 3.5, 3.8), ISTRIA);
    ripeti('trifore della cella', c.fondi(), mat.pietra, pose.arcate);
  }
  // i dettagli minuti: oltre i 700 m si nascondono, sul telefono non nascono
  if (!telefono) {
    mesh('facciata, dettagli', Rm.facciata, mat.facciata, minuti, false); mesh('pietra, dettagli', Rm.pietra, mat.pietra, minuti, false); mesh('ferri, legni e selciato', Rm.tinte, mat.tinte, minuti, false); mesh('metalli, dettagli', Rm.metalli, mat.metalli, minuti, false);
    ripeti('balaustrini', geometriaBalaustrino(), mat.pietra, pose.balaustrini, minuti, false);
    { const r = raccolta(3.6); r.metti(cassa(-0.12, 0.12, 0, 0.2, -0.09, 0.09), ISTRIA); ripeti('dentelli', r.fondi(), mat.facciata, pose.dentelli, minuti, false); }
    {
      const r = raccolta(3);
      r.metti(giro([[0.2, 0], [0.2, 0.25], [0.09, 0.4], [0.06, 1.2], [0.05, 3.3], [0.1, 3.4], [0.03, 3.5]], 8, 0, 0, { liscio: true }), FERRO); r.metti(giro([[0.27, 4.05], [0.27, 4.1], [0.05, 4.32], [0, 4.45]], 6, 0, 0), FERRO); r.metti(giro([[0.13, 3.48], [0.13, 3.52]], 6, 0, 0), FERRO);
      ripeti('lampioni', r.fondi(), mat.tinte, pose.lampioni, minuti); ripeti('lumi dei lampioni', giro([[0.12, 3.52], [0.24, 4.05]], 6, 0, 0), mat.lume, pose.lampioni, minuti, false);
    }
    { const r = raccolta(3); r.metti(giro([[0.15, -1.5], [0.15, 2.5], [0.11, 2.62], [0, 2.66]], 7, 0, 0), '#5d4835', (x, y) => (y > 2.3 ? 1.5 : y < 0.3 ? 0.6 : 1)); ripeti('pali d\'ormeggio', r.fondi(), mat.tinte, pose.pali, minuti); }
    { const r = raccolta(3.6); r.metti(giro([[0.2, 0], [0.2, 0.55], [0.14, 0.62], [0.19, 0.75], [0.1, 0.9], [0, 0.92]], 8, 0, 0, { liscio: true }), '#e2ded4'); ripeti('colonnotti della riva', r.fondi(), mat.pietra, pose.colonnotti, minuti); }
  }

  // ---------- la sera ----------
  let luce = 0;
  function aggiorna(dt, camera, sera = 0) {
    const meta = THREE.MathUtils.smoothstep(sera, 0.3, 0.85); luce += (meta - luce) * Math.min(1, (dt || 0.016) * 1.4);
    mat.vetro.emissiveIntensity = 0.75 * luce; mat.lume.emissiveIntensity = 2.6 * luce; mat.facciata.emissiveIntensity = 0.13 * luce;
    if (!telefono && camera) minuti.visible = Math.hypot(camera.position.x - CENTRO.x, camera.position.z - CENTRO.z, camera.position.y - 20) < 700;
  }

  return { gruppo, cime: [[7, YL + 8.25], [7, YD + 11.1]], senzaCorpo: [7], aggiorna };
}
