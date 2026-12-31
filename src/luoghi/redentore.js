// Il Redentore (luogo 10), rifatto a mano e tutto in codice: nessuna fotografia.
// Dentro ci sono: la facciata del Palladio di pietra d'Istria (l'ordine gigante di due semicolonne e due paraste col timpano, i mezzi
// timpani dell'ordine minore sulle ali, l'attico, il portale col timpanetto, le due nicchie con le statue), la scalinata che scende
// alla fondamenta, il corpo di mattoni con le cappelle, i contrafforti e le finestre termali, le absidi del transetto, la cupola di
// piombo sul tamburo con la lanterna e la statua, i due campanili cilindrici a cuspide, il coro e gli annessi.
// La pianta ricalca quella vera di tools/riferimenti/redentore.json.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as CU from './cupola.js';
import { figura as figuraScolpita } from './scultura.js';

export const CENTRO = { x: -478.8, z: 1007.4, raggio: 230 };

// ---------- il riferimento locale ----------
// x locale corre lungo l'asse della chiesa, dalla facciata (a nord, sul canale della Giudecca) al coro; z locale va di traverso,
// verso ponente; y in alto. L'origine è il mezzo della linea di facciata.
const OX = -471.35, OZ = 969.7, UX = -0.15351, UZ = 0.98815, TAU = Math.PI * 2;

// le misure della pianta (metri, riferimento locale)
const Y0 = 0.7, YP = 3.4;
const LF = 10.4, LC = 6.6, XB = 5.15, SP = 0.9;
const LB = 14.5, XN = 42.1;
const ZT = 9.6, XT1 = 56.5;
const XD = 49.2, RD = 6.9;
const XA = 49.1, ZA = 8.8, RA = 6.3;
const KX = 56.1, KZ = 10.15, RK = 1.5;
const LCO = 6, XC1 = 74.4, XCA = 68.38, RCA = 8.5, MCA = 0.784;
const XS0 = 57.4, XS1 = 66.4, LS = 14.15;
const XW0 = 41.1, XW1 = 55.3, LW = 18.05;
// le quote: gronda delle cappelle e loro attacco alla navata, gronda e colmo della navata, tiburio, absidi, coro
const YCAP = 11.8, YCAPT = 14.8, YN = 22.3, YCOLMO = 25.2, YTIB = 23.2, YAB = 18, YCO = 17.2, YAT = 22.7;
// il profilo delle colonne è disegnato per un'altezza HP: gli ordini lo prendono in scala
// l'ordine gigante: piede a YP, alto 11,4 m; sopra la trabeazione e il timpano
const HP = 12.4, HG = 11.4, KG = HG / HP, YG = YP + HG, YGT = YG + 2.3;
// l'ordine minore: alto 6,5 m
const KM = 6.5 / HP, YM = YP + 6.5, YMT = YM + 1.4;

// i colori veri
const ISTRIA = '#fbf9f4', FONDO = '#e5e1d5', ZOCCOLO = '#e6e2d8', INTONACO = '#ebe4d4', PIOMBO = '#9aa1a4', BRONZO = '#4f4b3e', ORO = '#b5913a';
const LEGNO = '#6b5238', BUIO = '#27231f', FERRO = '#26302b', NICCHIA = '#b3ad9f', SPECCHIO = '#d8d3c6', OMBRA = '#c4bfb2';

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

// un mucchio di geometrie da fondere in una mesh sola: a ciascuna dà le coordinate di texture e il colore
function raccolta(passo = 3) {
  const lista = [];
  return {
    metti(g, colore = '#ffffff', sfuma) { if (!g.attributes.uv) uvCassa(g, passo); colora(g, colore, sfuma); lista.push(g); return g; },
    fondi() { return lista.length ? mergeGeometries(lista) : null; },
  };
}
const posa = (x, y, z, giroY = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_su, giroY), new THREE.Vector3(sx, sy, sz));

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
  const rnd = caso(31), file = 40, h = L / file, lung = L / 12;
  c.fillStyle = '#c9b8a4'; c.fillRect(0, 0, L, L);
  for (let r = 0; r < file; r++) {
    const sf = (r % 2 ? lung / 2 : 0) + Math.floor(rnd() * 5) * 4;
    for (let k = 0; k < 12; k++) {
      const t = rnd(), luce = 0.92 + rnd() * 0.16; let R = 200, G = 124, B = 94;
      if (t < 0.1) { R = 174; G = 102; B = 80; } else if (t < 0.22) { R = 214; G = 146; B = 108; } else if (t < 0.28) { R = 210; G = 166; B = 128; } else if (t < 0.33) { R = 156; G = 96; B = 80; }
      c.fillStyle = `rgb(${Math.round(R * luce)},${Math.round(G * luce)},${Math.round(B * luce)})`;
      for (const dx of [0, -L]) c.fillRect(k * lung + sf + dx + 1.5, r * h + 1.5, lung - 3, h - 3);
    }
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(60,30,20,0.10)' : 'rgba(255,232,212,0.08)'; c.fillRect(rnd() * L, rnd() * L, 1 + rnd() * 2, 1 + rnd() * 2); }
  for (let i = 0; i < 14; i++) macchia(c, L, rnd() * L, rnd() * L, 60 + rnd() * 160, rnd() < 0.5 ? '92,62,52' : '236,222,206', 0.1);
}
// la pietra d'Istria a conci: 3,6 m di lato, otto corsi
function dipingiPietra(c, L) {
  const rnd = caso(47), file = 8, h = L / file;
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
  const rnd = caso(9), file = 16, w = L / file, alt = L / 8;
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
// la semicolonna dell'ordine (alta HP con k = 1), addossata al muro di facciata che guarda verso -x: l'asse sta sul filo del muro
function semicolonna(metti, z, k, lati = 14) {
  const q = (p, liscio) => metti(giro(p.map(v => [v[0] * k, YP + v[1] * k]), lati, 0, z, { da: Math.PI - 0.2, arco: Math.PI + 0.4, liscio }), ISTRIA), fusto = [];
  metti(cassa(-0.92 * k, 0, YP, YP + 0.26 * k, z - 0.92 * k, z + 0.92 * k), ISTRIA);
  q([[0.86, 0.26], [0.9, 0.33], [0.86, 0.42], [0.76, 0.45], [0.745, 0.52], [0.8, 0.56], [0.82, 0.62], [0.78, 0.68], [0.69, 0.72]], true);
  for (let i = 0; i <= 8; i++) { const t = i / 8; fusto.push([0.66 - 0.1 * Math.pow(t, 1.7), 0.72 + t * 10.2]); }
  fusto.push([0.6, 10.94], [0.6, 11.02], [0.555, 11.04]);
  q(fusto, true);
  q([[0.555, 11.04], [0.57, 11.26], [0.71, 11.5], [0.6, 11.52], [0.63, 11.78], [0.81, 12.02], [0.68, 12.04], [0.78, 12.14], [0.86, 12.22]], false);
  metti(cassa(-0.92 * k, 0, YP + 12.22 * k, YP + HP * k, z - 0.92 * k, z + 0.92 * k), ISTRIA);
  for (const s of [-1, 1]) metti(new THREE.CylinderGeometry(0.21 * k, 0.21 * k, 0.26 * k, 8).toNonIndexed().rotateZ(Math.PI / 2).rotateY(s * Math.PI / 4).translate(-0.72 * k, YP + 12.05 * k, z + s * 0.72 * k), ISTRIA);
}
// la parasta dell'ordine (alta HP con k = 1), larga 2·m e sporgente «fuori» dal muro
function parasta(metti, z, k, m, fuori) {
  const y = v => YP + v * k, p = (f, y0, y1, d) => metti(cassa(-f, 0, y(y0), y(y1), z - m - d, z + m + d), ISTRIA);
  p(fuori + 0.15 * k, 0, 0.26, 0.12 * k); p(fuori + 0.09 * k, 0.26, 0.72, 0.08 * k); p(fuori, 0.72, 11.04, 0);
  p(fuori + 0.05 * k, 11.04, 11.5, 0.04 * k); p(fuori + 0.13 * k, 11.5, 12.02, 0.12 * k); p(fuori + 0.23 * k, 12.02, 12.22, 0.22 * k); p(fuori + 0.27 * k, 12.22, HP, 0.26 * k);
}
// una figura panneggiata alta 1, che guarda verso +z
function geometriaStatua(ali = false) {
  const r = raccolta(3.6);
  r.metti(cassa(-0.17, 0.17, 0, 0.05, -0.2, 0.2));
  r.metti(giro([[0.15, 0.05], [0.165, 0.1], [0.13, 0.32], [0.125, 0.5], [0.15, 0.63], [0.16, 0.72], [0.12, 0.78], [0.055, 0.815], [0.05, 0.85]], 8, 0, 0, { liscio: true }));
  r.metti(giro(sfera(0.07, 0.91, 5), 8, 0, 0, { liscio: true }));
  r.metti(cassa(0.11, 0.175, 0.44, 0.73, -0.055, 0.055)); r.metti(cassa(-0.175, -0.11, 0.5, 0.73, -0.055, 0.055)); r.metti(cassa(-0.175, -0.11, 0.5, 0.57, 0, 0.22));
  if (ali) { const ala = [[0.08, 0.56], [0.46, 0.98], [0.42, 0.52], [0.2, 0.4]]; r.metti(prisma(ala, -0.13, -0.09, xy)); r.metti(prisma(ala.map(p => [-p[0], p[1]]), -0.13, -0.09, xy)); }
  const g = r.fondi(); g.scale(1, 1, 0.75); g.deleteAttribute('color'); return g;
}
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
    facciata: new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.78, emissive: '#ffc27a', emissiveMap: tPietra, emissiveIntensity: 0 }),
    coppi: new THREE.MeshStandardMaterial({ map: tCoppi, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    metalli: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.25 }),
    tinte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
    vetro: new THREE.MeshStandardMaterial({ color: '#1a232c', roughness: 0.22, metalness: 0.25, emissive: '#ffc880', emissiveIntensity: 0 }),
  };
  contesto.specchia?.(mat.metalli, 0.3); contesto.specchia?.(mat.vetro, 0.9);
  // la facciata guarda a nord e non vede mai il sole: prende la luce del cielo e dell'acqua che ha davanti
  contesto.specchia?.(mat.facciata, 0.4);
  // la luce calda della sera sale dal basso: più forte al piede della facciata e sulle facce che guardano il canale o in giù,
  // niente sui piani che guardano in su
  mat.facciata.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLuceBassa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuceBassa = vec3(position.y, normal.x, normal.y);\n#ifdef USE_INSTANCING\nvLuceBassa.x = (instanceMatrix * vec4(position, 1.0)).y;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLuceBassa;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= clamp(0.3 - 0.95 * vLuceBassa.y - 0.55 * vLuceBassa.z, 0.0, 1.3) * mix(1.0, 0.24, smoothstep(2.0, 24.0, vLuceBassa.x));');
  };
  mat.facciata.customProgramCacheKey = () => 'redentore-facciata';

  const gruppo = new THREE.Group(); gruppo.name = 'Il Redentore';
  const chiesa = new THREE.Group(); chiesa.name = 'chiesa, cupola, campanili e scalinata'; chiesa.position.set(OX, 0, OZ); chiesa.rotation.y = -Math.atan2(UZ, UX); gruppo.add(chiesa);
  const minuti = new THREE.Group(); minuti.name = 'dettagli minuti';
  if (!telefono) chiesa.add(minuti);

  const R = {}, Rm = {};
  for (const k of ['mattone', 'coppi', 'metalli', 'tinte', 'vetro']) R[k] = raccolta(3);
  for (const k of ['pietra', 'facciata']) R[k] = raccolta(3.6);
  for (const k of ['facciata', 'tinte']) Rm[k] = raccolta(3.6);
  const M = (g, c, s) => R.mattone.metti(g, c, s), P = (g, c = ISTRIA, s) => R.pietra.metti(g, c, s), F = (g, c = ISTRIA, s) => R.facciata.metti(g, c, s);
  const T = (g, c, s) => R.tinte.metti(g, c, s), L = (g, c = PIOMBO, s) => R.metalli.metti(g, c, s), K = punti => R.coppi.metti(falda(punti));
  const Fm = (g, c = ISTRIA) => Rm.facciata.metti(g, c), Tm = (g, c) => Rm.tinte.metti(g, c);
  const umido = (x, y) => 0.8 + 0.2 * limita((y - Y0) / 3.5);
  const bande = (x, y) => 0.93 + 0.1 * frazione(Math.sin(Math.floor(y * 1.3) * 12.9898) * 43758.5453);
  const statua = geometriaStatua(), angelo = geometriaStatua(true);
  // una statua alta «alta» col piede a (x, y, z), che guarda verso il canale
  const figura = (metti, x, y, z, alta, colore, g = statua) => metti(g.clone().scale(alta, alta, alta).rotateY(-Math.PI / 2).translate(x, y, z), colore);

  // un pezzo fatto con gli attrezzi delle cupole (cupola.js) o della scultura: si porta sull'asse (cx, cz) e conserva il tono dei suoi vertici
  const dalleCupole = (metti, g, colore, cx = XD, cz = 0, giroY = 0) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (giroY) q.rotateY(giroY); q.translate(cx, 0, cz); const toni = Float32Array.from(q.attributes.color.array); let i = 0; return metti(q, colore, () => toni[3 * i++]); };
  const F2 = CU.FINE, CORDONE = '#a7aeb1';
  // le cose che si ripetono: si raccolgono le pose, le mesh nascono in fondo
  const pose = { termali: [], centinate: [], lesene: [], costoloni: [], dentelli: [], mensole: [] };
  const termale = (x, y, z, verso, r) => pose.termali.push(posa(x, y, z, verso, r));
  const centinata = (x, y, z, verso, larga, alta = larga) => pose.centinate.push(posa(x, y, z, verso, larga, alta, larga));

  // ---------- il corpo di mattoni: la navata, le cappelle, i contrafforti ----------
  M(cassa(XB - 0.1, XN + 0.4, 11.4, YN, -LC, LC));
  P(cassa(XB, XN, YN - 0.45, YN, -LC - 0.3, LC + 0.3));
  M(prisma([[-LC, YN], [LC, YN], [0, YCOLMO - 0.12]], XN - 0.2, XN + 0.4, zy));
  for (const s of [-1, 1]) {
    const verso = s > 0 ? 0 : Math.PI;
    M(cassa(XB, XN, Y0, YCAP, s * LC, s * LB), '#ffffff', umido);
    P(cassa(XB, XN, Y0, 1.6, s * (LB - 0.2), s * (LB + 0.1)), ZOCCOLO); P(cassa(XB - 0.1, XB + 0.2, Y0, 1.6, s * LF, s * (LB + 0.1)), ZOCCOLO);
    P(cassa(XB - 0.3, XN, YCAP - 0.4, YCAP, s * (LB - 0.3), s * (LB + 0.3))); P(cassa(XB - 0.3, XB + 0.3, YCAP - 0.4, YCAP, s * LF, s * (LB + 0.3)));
    // le testate delle cappelle sopra la gronda: davanti si vedono sopra i mezzi timpani
    for (const [x0, x1] of [[XB, XB + 0.5], [XN - 0.5, XN]]) M(prisma([[s * LC, 11.3], [s * LB, 11.3], [s * LB, YCAP], [s * LC, YCAPT - 0.12]], x0, x1, zy));
    P(prisma([[s * (LB + 0.3), YCAP], [s * (LB + 0.3), YCAP + 0.22], [s * LC, YCAPT + 0.12], [s * LC, YCAPT - 0.1]], XB - 0.12, XB + 0.5, zy));
    // i contrafforti: due per pilastro, uno alle testate; salgono dal muro delle cappelle al fianco della navata
    for (const xc of [6.5, 16.25, 18.65, 28.55, 30.95, 40.7]) {
      M(prisma([[s * LC, YCAPT - 0.8], [s * LB, YCAP - 0.3], [s * LB, YCAP + 1.8], [s * LC, YN - 1.7]], xc - 0.38, xc + 0.38, zy));
      P(prisma([[s * (LB + 0.14), YCAP + 1.7], [s * (LB + 0.14), YCAP + 1.98], [s * LC, YN - 1.5], [s * LC, YN - 1.78]], xc - 0.47, xc + 0.47, zy));
      M(cassa(xc - 0.38, xc + 0.38, Y0, YCAP - 0.4, s * LB, s * (LB + 0.22)), '#ffffff', umido);
    }
    // le finestre termali delle cappelle e, sopra, quelle della navata
    for (const x of [11.3, 23.6, 35.9]) { termale(x, 6.6, s * LB, verso, 2.4); termale(x, 16.2, s * LC, verso, 2.5); }
    // i tetti di coppi delle cappelle
    K([[XB - 0.3, YCAP - 0.05, s * (LB + 0.35)], [XN, YCAP - 0.05, s * (LB + 0.35)], [XN, YCAPT, s * LC], [XB - 0.3, YCAPT, s * LC]]);
    // il tetto della navata: a padiglione verso la facciata, dietro l'attico
    K([[0, YN - 0.05, s * (LC + 0.4)], [XN + 0.4, YN - 0.05, s * (LC + 0.4)], [XN + 0.4, YCOLMO, 0], [LC + 0.4, YCOLMO, 0]]);
  }
  K([[0, YN - 0.05, LC + 0.4], [0, YN - 0.05, -LC - 0.4], [LC + 0.4, YCOLMO, 0]]);
  R.coppi.metti(cassa(LC + 0.4, XN + 0.4, YCOLMO - 0.08, YCOLMO + 0.13, -0.22, 0.22), '#e9d6c6');

  // ---------- il tiburio e le absidi del transetto ----------
  M(cassa(XN, XT1, Y0, YTIB, -ZT, ZT), '#ffffff', umido);
  P(cassa(XN - 0.25, XT1 + 0.25, YTIB - 0.45, YTIB, -ZT - 0.25, ZT + 0.25));
  for (const s of [-1, 1]) {
    K([[XN - 0.3, YTIB - 0.05, s * (ZT + 0.3)], [XT1 + 0.3, YTIB - 0.05, s * (ZT + 0.3)], [XD + 5.2, YTIB + 1.2, s * 5.2], [XD - 5.2, YTIB + 1.2, s * 5.2]]);
    const xe = s > 0 ? XT1 + 0.3 : XN - 0.3;
    K([[xe, YTIB - 0.05, -ZT - 0.3], [xe, YTIB - 0.05, ZT + 0.3], [XD + s * 5.2, YTIB + 1.2, 5.2], [XD + s * 5.2, YTIB + 1.2, -5.2]]);
    // l'abside: il mezzo cilindro di mattoni, lo zoccolo e la gronda di pietra, la mezza calotta di piombo
    const da = s > 0 ? -Math.PI / 2 : Math.PI / 2, fuori = s > 0 ? 0 : Math.PI, mezzo = { da, arco: Math.PI };
    M(giro([[RA, Y0], [RA, YAB]], 24, XA, s * ZA, { ...mezzo, passo: 3 }), '#ffffff', umido);
    P(giro([[RA + 0.1, Y0], [RA + 0.1, 1.6], [RA, 1.6]], 24, XA, s * ZA, { ...mezzo, passo: 3.6 }), ZOCCOLO);
    P(giro([[RA, YAB - 0.5], [RA + 0.3, YAB - 0.4], [RA + 0.3, YAB], [RA, YAB]], 24, XA, s * ZA, { ...mezzo, passo: 3.6 }));
    L(giro([[RA + 0.4, YAB - 0.05], [RA + 0.4, YAB + 0.1], ...ellisse(RA + 0.3, 3.3, YAB + 0.1, 7, 1.52)], 24, XA, s * ZA, { ...mezzo, liscio: true }), PIOMBO, bande);
    for (const g of [-52, 0, 52]) { const f = fuori + g * Math.PI / 180; centinata(XA + RA * Math.sin(f), 8.8, s * ZA + RA * Math.cos(f), f, 1.5); }
    for (const g of [-78, -26, 26, 78]) { const f = fuori + g * Math.PI / 180; M(cassa(-0.4, 0.4, 1.6, YAB - 0.5, RA - 0.1, RA + 0.2).rotateY(f).translate(XA, 0, s * ZA)); }
  }

  // ---------- il coro e gli annessi ----------
  const mezzoCoro = { da: Math.PI / 2 - MCA, arco: MCA * 2 };
  M(cassa(XT1 - 0.1, XC1, Y0, YCO, -LCO, LCO), '#ffffff', umido);
  M(giro([[RCA, Y0], [RCA, YCO]], 14, XCA, 0, { ...mezzoCoro, passo: 3 }), '#ffffff', umido);
  P(giro([[RCA + 0.1, Y0], [RCA + 0.1, 1.6], [RCA, 1.6]], 14, XCA, 0, { ...mezzoCoro, passo: 3.6 }), ZOCCOLO);
  P(giro([[RCA, YCO - 0.5], [RCA + 0.28, YCO - 0.4], [RCA + 0.28, YCO], [RCA, YCO]], 14, XCA, 0, { ...mezzoCoro, passo: 3.6 }));
  // il tetto dell'abside del coro: un ventaglio di falde dal colmo alla gronda curva
  {
    const pos = [], uv = [], n = 14, re = RCA + 0.4, colmo = [XC1 - 0.6, YCO + 2.9, 0];
    for (let i = 0; i < n; i++) {
      const f0 = mezzoCoro.da + mezzoCoro.arco * i / n, f1 = mezzoCoro.da + mezzoCoro.arco * (i + 1) / n;
      pos.push(XCA + re * Math.sin(f0), YCO - 0.05, re * Math.cos(f0), XCA + re * Math.sin(f1), YCO - 0.05, re * Math.cos(f1), ...colmo);
      uv.push(f0 * re / 3, 0, f1 * re / 3, 0, (f0 + f1) * re / 6, 2.2);
    }
    const g = daPunti(pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); R.coppi.metti(g);
  }
  for (const g of [-28, 0, 28]) { const f = Math.PI / 2 + g * Math.PI / 180; centinata(XCA + RCA * Math.sin(f), 8.2, RCA * Math.cos(f), f, 1.4); }
  for (const s of [-1, 1]) {
    const verso = s > 0 ? 0 : Math.PI;
    P(cassa(XT1, XC1, YCO - 0.45, YCO, s * (LCO - 0.2), s * (LCO + 0.25)));
    K([[XT1, YCO - 0.05, s * (LCO + 0.38)], [XC1 + 0.1, YCO - 0.05, s * (LCO + 0.38)], [XC1 - 0.6, YCO + 2.9, 0], [XT1, YCO + 2.9, 0]]);
    termale(61.9, 13.9, s * LCO, verso, 1.7); termale(70.4, 12.8, s * LCO, verso, 1.7);
    // i corpi bassi ai fianchi del coro, col tetto a una falda
    M(cassa(XS0, XS1, Y0, 10.8, s * LCO, s * LS), '#f6efe9', umido); M(cassa(XT1 - 0.1, XS0 + 0.1, Y0, 10.8, s * LCO, s * 10.4), '#f6efe9', umido);
    P(cassa(XS0 - 0.12, XS1 + 0.2, 10.45, 10.8, s * LCO, s * (LS + 0.2)));
    for (const [x0, x1] of [[XS0, XS0 + 0.45], [XS1 - 0.45, XS1]]) M(prisma([[s * LS, 10.8], [s * LCO, 10.8], [s * LCO, 13.5]], x0, x1, zy), '#f6efe9');
    K([[XS0 - 0.3, 10.75, s * (LS + 0.35)], [XS1 + 0.3, 10.75, s * (LS + 0.35)], [XS1 + 0.3, 13.62, s * LCO], [XS0 - 0.3, 13.62, s * LCO]]);
    for (const x of [60.2, 63.8]) centinata(x, 4.6, s * LS, verso, 1.1, 1.15);
    centinata(XS1, 4.6, s * 10.1, Math.PI / 2, 1.1, 1.15);
  }
  R.coppi.metti(cassa(XT1, XC1 - 0.6, YCO + 2.82, YCO + 3.03, -0.22, 0.22), '#e9d6c6');
  // a ponente: l'annesso basso attorno all'abside, verso il convento
  M(cassa(XW0, XW1, Y0, 8.6, LB - 0.1, LW), '#f6efe9', umido); M(cassa(XN, XW1, Y0, 10, ZT, LB + 0.05), '#f6efe9', umido);
  P(cassa(XW0 - 0.15, XW1 + 0.15, 8.25, 8.6, LB, LW + 0.2));
  K([[XW0 - 0.3, 8.55, LW + 0.35], [XW1 + 0.3, 8.55, LW + 0.35], [XW1 + 0.3, 10.05, LB], [XW0 - 0.3, 10.05, LB]]);
  K([[XN, 10.02, LB + 0.1], [XW1 + 0.2, 10.02, LB + 0.1], [XW1 + 0.2, 10.7, ZT], [XN, 10.7, ZT]]);
  for (const x of [44.6, 51.8]) centinata(x, 3.9, LW, 0, 1.1, 1.15);

  // ---------- i due campanili cilindrici ----------
  // il fusto tondo, la cella con otto archi rientranti, la cornice, la cuspide di piombo a lastre coi cordoni, la palla e la croce
  for (const s of [-1, 1]) {
    const cz = s * KZ, YK = 26.9, NK = 12 + 6 * F2, cono = Array.from({ length: 4 * F2 + 1 }, (_, j) => { const t = j / (4 * F2); return [RK + 0.04 + (0.09 - RK - 0.04) * t, YK + 3.5 + 4.7 * t]; });
    P(giro([[RK, Y0], [RK, 19.6], [RK + 0.14, 19.7], [RK + 0.14, 19.95], [RK - 0.14, 20.05], [RK - 0.16, YK], [RK + 0.06, YK + 0.08], [RK + 0.06, YK + 0.32], [RK - 0.22, YK + 0.4]], NK, KX, cz, { passo: 3.6 }), INTONACO);
    { const a = CU.anelloArcate({ R: RK - 0.22, y0: YK + 0.4, y1: YK + 2.6, n: 8, w: 0.24, ys: YK + 0.62, yi: YK + 1.95, fondo: 0.22, lati: NK, archi: 1 + F2 });
      dalleCupole(P, a.muro, INTONACO, KX, cz); dalleCupole(P, a.imbotte, INTONACO, KX, cz); dalleCupole(T, a.vetro, BUIO, KX, cz); a.pietra.dispose(); }
    P(giro([[RK - 0.22, YK + 2.6], [RK - 0.04, YK + 2.7], [RK - 0.04, YK + 2.9], [RK + 0.2, YK + 3], [RK + 0.2, YK + 3.25], [RK - 0.3, YK + 3.25]], NK, KX, cz, { passo: 3.6 }), INTONACO);
    L(giro([[RK + 0.24, YK + 3.25], [RK + 0.24, YK + 3.38], [RK + 0.04, YK + 3.5]], NK, KX, cz), PIOMBO, bande);
    dalleCupole(L, CU.guscio(cono, { spicchi: 8 + 4 * F2, lastre: { passo: 2, tono: 0.07, ombra: 0.82 }, seme: 11 + s }), PIOMBO, KX, cz);
    if (!telefono) dalleCupole(L, CU.attorno(CU.cordoni(cono, 8, { periodo: [1], w: 0.03, h: 0.045 }), 8), CORDONE, KX, cz);
    dalleCupole(L, CU.palla(0.17, null, 10, 8).translate(0, YK + 8.32, 0), ORO, KX, cz);
    dalleCupole(L, CU.croce(0.93, { palla: false, pomi: false, spesso: 0.032 }).translate(0, YK + 8.42, 0), FERRO, KX, cz);
  }

  // ---------- la cupola ----------
  // il tamburo intonacato, la calotta di piombo (mezza ellisse: AC di raggio, BC di freccia) che si ferma alla lanterna, a quota YL
  const YS = 28.7, YTA = YTIB - 0.2, AC = 6.75, BC = 7, RL = 1.45, TC = Math.acos(RL / AC), YL = YS + BC * Math.sin(TC), NT = telefono ? 40 : 64, NC = telefono ? 32 : 64, NN = 8 + 8 * F2;
  // lo zoccolo, il muro con le otto finestre ad arco rientranti (la mostra e il davanzale di pietra), la cornice a tre fasce
  P(giro([[RD + 0.25, YTA], [RD + 0.25, YTA + 0.8], [RD, YTA + 0.8]], NT, XD, 0, { passo: 3.6 }), INTONACO);
  { const a = CU.anelloArcate({ R: RD, y0: YTA + 0.8, y1: YS - 1, n: 8, fase: 0.25, w: 0.475, ys: YTA + 1.5, yi: YTA + 3.5, fondo: 0.3, lati: NT, archi: 1 + 2 * F2, ghiera: [0.14, 0.07], piedritti: true, davanzale: [0.12, 0.14, 0.2] });
    dalleCupole(P, a.muro, INTONACO); dalleCupole(P, a.imbotte, INTONACO); dalleCupole(R.vetro.metti, a.vetro); dalleCupole(P, a.pietra, ISTRIA); }
  P(giro([[RD, YS - 1], [RD + 0.17, YS - 1], [RD + 0.17, YS - 0.75], [RD + 0.35, YS - 0.65], [RD + 0.35, YS - 0.4], [RD + 0.6, YS - 0.3], [RD + 0.6, YS - 0.05], [RD - 0.5, YS]], NT, XD, 0, { passo: 3.6 }), INTONACO);
  for (let k = 0; k < 16; k++) { pose.lesene.push(posa(XD, 0, 0, k * TAU / 16)); pose.costoloni.push(posa(XD, 0, 0, k * TAU / 16)); }
  // la calotta: l'orlo, poi il guscio a lastre (ogni lastra col suo tono, le giunte sfalsate); i cordoni in rilievo nascono in fondo
  L(giro([[AC + 0.3, YS - 0.05], [AC + 0.3, YS + 0.16], [AC + 0.18, YS + 0.22], [AC - 0.06, YS + 0.24]], NC, XD, 0), PIOMBO, bande);
  dalleCupole(L, CU.guscio(CU.ellisse(AC, BC, YS, 10 * F2, TC), { spicchi: NC, lastre: { passo: 2 * F2, tono: 0.07, ombra: 0.8 } }), PIOMBO);
  // la lanterna: l'anello di base, il tamburino con otto finestre ad arco fra i pilastrini, la cornice
  P(giro([[RL + 0.6, YL - 0.45], [RL + 0.6, YL + 0.02], [RL + 0.48, YL + 0.1], [RL + 0.48, YL + 0.3], [RL + 0.2, YL + 0.42], [RL + 0.05, YL + 0.45]], NN, XD, 0));
  { const a = CU.anelloArcate({ R: RL + 0.05, y0: YL + 0.45, y1: YL + 2.95, n: 8, w: 0.3, ys: YL + 0.75, yi: YL + 2.15, fondo: 0.22, lati: 16, archi: 1 + F2, ghiera: telefono ? null : [0.07, 0.035] });
    dalleCupole(P, a.muro); dalleCupole(P, a.imbotte); dalleCupole(R.vetro.metti, a.vetro); dalleCupole(P, a.pietra); }
  dalleCupole(P, CU.attorno(CU.unisci([new THREE.BoxGeometry(0.3, 2.5, 0.16).translate(0, YL + 1.7, RL + 0.1), new THREE.BoxGeometry(0.38, 0.2, 0.22).translate(0, YL + 0.55, RL + 0.11), new THREE.BoxGeometry(0.38, 0.18, 0.22).translate(0, YL + 2.86, RL + 0.11)]), 8));
  P(giro([[RL + 0.05, YL + 2.95], [RL + 0.2, YL + 3], [RL + 0.2, YL + 3.13], [RL + 0.34, YL + 3.2], [RL + 0.34, YL + 3.32], [RL + 0.5, YL + 3.42], [RL + 0.5, YL + 3.56], [RL + 0.2, YL + 3.62]], NN, XD, 0));
  // il cupolino di piombo a spicchi coi suoi cordoni, il collo, la palla dorata
  { const cupolino = CU.ellisse(RL + 0.3, 1.45, YL + 3.6, 3 * F2, 1.46);
    dalleCupole(L, CU.guscio(cupolino, { spicchi: 8 * F2, lastre: { passo: 99, tono: 0.08 }, seme: 3 }), PIOMBO);
    dalleCupole(L, CU.attorno(CU.cordoni(cupolino, 8, { periodo: [1], w: 0.035, h: 0.05 }), 8), CORDONE); }
  L(giro([[0.24, YL + 5], [0.13, YL + 5.22], [0.1, YL + 5.45]], 10, XD, 0)); dalleCupole(L, CU.palla(0.32).translate(0, YL + 5.72, 0), ORO);
  // il Redentore di bronzo che benedice, col vessillo nella destra
  { const k = 2.5 / 1.85; dalleCupole(L, figuraScolpita({ braccio: 1, libro: false, asta: 2.15, leggera: telefono }).scale(k, k, k).translate(0, YL + 6, 0), '#5e594a', XD, 0, -Math.PI / 2);
    L(cassa(XD - 0.135 - 0.025, XD - 0.135 + 0.025, YL + 8.55, YL + 8.61, 0.56 - 0.3, 0.56 + 0.3), BRONZO); }

  // ---------- la facciata del Palladio ----------
  // la lastra di pietra davanti, e dietro il blocco di mattoni delle ali e dell'attico
  const yAla = z => YMT + 0.44 * (LF + 0.65 - Math.abs(z));
  const YPO = 7.9, ZNI = 4.56, vanoNicchia = zc => sagomaArco(zc, 5, 0.47, 7.25, 8), vanoPorta = sagomaArco(0, YP, 1.3, YPO, 12);
  F(prisma([[-LC, Y0], [LC, Y0], [LC, YAT], [-LC, YAT]], 0, SP, zy, [vanoNicchia(-ZNI), vanoNicchia(ZNI), vanoPorta]), FONDO);
  M(cassa(SP, XB, Y0, YAT - 0.05, -LC + 0.06, LC - 0.06));
  for (const s of [-1, 1]) {
    F(prisma([[s * LC, Y0], [s * LF, Y0], [s * LF, yAla(LF) - 0.25], [s * LC, yAla(LC) - 0.25]], 0, SP, zy), FONDO);
    M(prisma([[s * LC, Y0], [s * (LF - 0.06), Y0], [s * (LF - 0.06), yAla(LF) - 0.3], [s * LC, yAla(LC) - 0.3]], SP, XB, zy));
    K([[0.2, yAla(LF + 0.3) - 0.22, s * (LF + 0.3)], [XB, yAla(LF + 0.3) - 0.22, s * (LF + 0.3)], [XB, yAla(LC) - 0.22, s * LC], [0.2, yAla(LC) - 0.22, s * LC]]);
    // il basamento, alto quanto la scalinata
    F(cassa(-0.3, SP, Y0, YP, s * LC, s * (LF + 0.2)), ZOCCOLO); F(cassa(-0.42, SP, YP - 0.22, YP, s * LC, s * (LF + 0.3)));
    F(cassa(-0.4, SP, Y0, 1.45, s * LC, s * (LF + 0.28)), ZOCCOLO);
    // l'ordine minore dell'ala: la parasta d'angolo, la mezza parasta contro l'ordine gigante, la trabeazione, il mezzo timpano
    parasta(F, s * 9.78, KM, 0.46, 0.2); parasta(F, s * 6.95, KM, 0.28, 0.2);
    F(cassa(-0.24, SP, YM, YM + 0.45, s * LC, s * (LF + 0.14))); F(cassa(-0.22, SP, YM + 0.45, YM + 0.9, s * LC, s * (LF + 0.12)), '#f4f1ea');
    F(cassa(-0.4, SP, YM + 0.9, YM + 1.1, s * LC, s * (LF + 0.4))); F(cassa(-0.65, SP, YM + 1.1, YMT, s * LC, s * (LF + 0.65)));
    F(prisma([[s * (LF + 0.4), yAla(LF + 0.4) - 0.25], [s * (LF + 0.4), yAla(LF + 0.4)], [s * LC, yAla(LC)], [s * LC, yAla(LC) - 0.25]], -0.4, SP, zy));
    F(prisma([[s * (LF + 0.65), yAla(LF + 0.65)], [s * (LF + 0.65), yAla(LF + 0.65) + 0.3], [s * LC, yAla(LC) + 0.3], [s * LC, yAla(LC)]], -0.65, SP, zy));
    // il santo sul piedistallo, all'estremità dell'ala
    F(cassa(-0.35, 0.75, YMT + 0.1, YMT + 1.35, s * 9.2, s * 10.3)); F(cassa(-0.42, 0.82, YMT + 1.35, YMT + 1.5, s * 9.13, s * 10.37)); figura(F, 0.2, YMT + 1.5, s * 9.75, 2.3);
    // l'ordine gigante: la parasta d'angolo e la semicolonna
    parasta(F, s * 5.98, KG, 0.62, 0.35); semicolonna(F, s * 3.1, KG, 14);
    // la nicchia con la statua, fra la semicolonna e la parasta
    const zc = s * ZNI;
    F(cassa(-0.42, 0, 4.55, 5, zc - 0.74, zc + 0.74)); F(cassa(-0.34, 0, 4.2, 4.55, zc - 0.66, zc + 0.66));
    T(prisma(vanoNicchia(zc), 0.5, 0.56, zy), NICCHIA); F(prisma(sagomaMostra(zc, 5, 0.62, 0.47, 7.25, 8), -0.16, 0, zy));
    F(cassa(-0.3, 0, 7.98, 8.22, zc - 0.76, zc + 0.76)); F(prisma([[zc - 0.82, 8.22], [zc + 0.82, 8.22], [zc, 8.8]], -0.34, 0, zy));
    figura(F, 0.16, 5, zc, 2.15);
    // gli angeli sugli spigoli dell'attico
    F(cassa(-0.35, 0.65, YAT, YAT + 0.55, s * 5.45, s * 6.45)); figura(F, 0.15, YAT + 0.55, s * 5.95, 2.1, ISTRIA, angelo);
  }
  // la trabeazione minore che passa dietro l'ordine gigante
  F(cassa(-0.1, 0, YM, YMT, -LC, LC), '#f4f1ea'); F(cassa(-0.16, 0, YMT - 0.3, YMT, -LC, LC));
  // la trabeazione dell'ordine gigante e il timpano
  F(cassa(-0.5, SP, YG, YG + 0.72, -LC - 0.05, LC + 0.05)); F(cassa(-0.46, SP, YG + 0.72, YG + 1.5, -LC - 0.02, LC + 0.02), '#f4f1ea');
  F(cassa(-0.68, SP, YG + 1.5, YG + 1.72, -LC - 0.24, LC + 0.24)); F(cassa(-0.93, SP, YG + 1.72, YG + 2, -LC - 0.5, LC + 0.5)); F(cassa(-1.2, SP, YG + 2, YGT, -LC - 0.8, LC + 0.8));
  F(prisma([[-LC - 0.3, YGT], [LC + 0.3, YGT], [0, YGT + 3.03]], -0.3, 0, zy), FONDO);
  for (const s of [-1, 1]) {
    F(prisma([[s * (LC + 0.5), YGT - 0.33], [s * (LC + 0.5), YGT - 0.03], [0, YGT + 3.1], [0, YGT + 2.8]], -0.93, SP, zy));
    F(prisma([[s * (LC + 0.8), YGT - 0.15], [s * (LC + 0.8), YGT + 0.22], [0, YGT + 3.47], [0, YGT + 3.1]], -1.2, SP, zy));
  }
  // l'attico: la cornice, e in mezzo la Fede
  F(cassa(-0.3, XB + 0.3, YAT - 0.55, YAT - 0.3, -LC - 0.44, LC + 0.44)); F(cassa(-0.5, XB + 0.5, YAT - 0.3, YAT, -LC - 0.6, LC + 0.6));
  F(cassa(-0.4, 0.8, YAT, YAT + 0.9, -0.6, 0.6)); F(cassa(-0.47, 0.87, YAT + 0.9, YAT + 1.05, -0.67, 0.67)); figura(F, 0.2, YAT + 1.05, 0, 2.6);
  // il portale: le due semicolonne dell'ordine minore, la trabeazione, il timpanetto, la porta centinata
  for (const s of [-1, 1]) semicolonna(F, s * 2, KM, 10);
  F(cassa(-0.42, 0, YM, YM + 0.45, -2.42, 2.42)); F(cassa(-0.4, 0, YM + 0.45, YM + 0.88, -2.4, 2.4), '#f4f1ea');
  F(cassa(-0.58, 0, YM + 0.88, YM + 1.06, -2.58, 2.58)); F(cassa(-0.82, 0, YM + 1.06, YM + 1.3, -2.83, 2.83));
  F(prisma([[-2.5, YM + 1.3], [2.5, YM + 1.3], [0, YM + 2.4]], -0.4, 0, zy), FONDO);
  for (const s of [-1, 1]) F(prisma([[s * 2.83, YM + 1.28], [s * 2.83, YM + 1.56], [0, YM + 2.8], [0, YM + 2.52]], -0.82, 0, zy));
  F(prisma(sagomaMostra(0, YP, 1.62, 1.3, YPO, 12), -0.24, 0, zy)); F(cassa(-0.3, 0.45, YPO - 0.12, YPO + 0.1, -1.3, 1.3));
  F(cassa(-0.32, 0, YPO + 1.2, YPO + 1.72, -0.2, 0.2));
  T(cassa(0.34, 0.42, YP, YPO - 0.1, -1.3, 1.3), LEGNO); R.vetro.metti(prisma(mezzoDisco(0, YPO + 0.1, 1.3, 12), 0.36, 0.4, zy));

  // ---------- la scalinata ----------
  // quindici alzate fra due guance di pietra, larga quanto l'avancorpo; in cima il ripiano davanti al portale
  F(cassa(-1.5, 0, 0.9, YP, -LC, LC), ZOCCOLO);
  for (let k = 1; k <= 14; k++) F(cassa(-1.5 - 0.4 * (15 - k), -1.5 - 0.4 * (14 - k), 0.9, 1 + 0.16 * k, -LC, LC), '#ece8df');
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? LC : -LC - 0.75;
    F(prisma([[-7.9, 0.9], [-0.4, 0.9], [-0.4, 3.9], [-1.7, 3.9], [-7.2, 1.62], [-7.9, 1.62]], z0, z0 + 0.75, xy), ZOCCOLO);
    F(cassa(-8.45, -7.55, 0.9, 2.15, z0 - 0.1, z0 + 0.85)); F(cassa(-8.52, -7.48, 2.15, 2.3, z0 - 0.17, z0 + 0.92));
    F(cassa(-1.76, -0.34, 3.9, 4.03, z0 - 0.06, z0 + 0.81));
  }

  // ---------- i dettagli minuti ----------
  // i dentelli sotto le cornici: ordine gigante, ali, portale, attico
  for (let z = -LC; z <= LC + 0.01; z += 0.4) { pose.dentelli.push(posa(-0.76, YG + 1.51, z, 0, 1.2)); pose.dentelli.push(posa(-0.38, YAT - 0.54, z)); }
  for (const s of [-1, 1]) for (let z = LC + 0.3; z <= LF + 0.1; z += 0.34) pose.dentelli.push(posa(-0.5, YM + 0.91, s * z, 0, 0.85));
  for (let z = -2.4; z <= 2.41; z += 0.3) pose.dentelli.push(posa(-0.68, YM + 0.89, z, 0, 0.8));
  // i riquadri dei battenti e i raggi della lunetta
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) Tm(cassa(0.3, 0.35, YP + 0.3 + j * 1.05, YP + 1.17 + j * 1.05, s * (0.1 + i * 0.6), s * (0.6 + i * 0.6)), '#80654a');
  for (const g of [-60, -30, 0, 30, 60]) Tm(cassa(-0.02, 0.02, 0, 1.28, -0.03, 0.03).rotateX(g * Math.PI / 180).translate(0.34, YPO + 0.1, 0), '#3a3d3a');
  // gli specchi incassati: sopra le nicchie, sulle ali, sull'attico
  for (const s of [-1, 1]) {
    Fm(cassa(-0.05, 0, YMT + 0.5, YG - 0.7, s * ZNI - 0.55, s * ZNI + 0.55), SPECCHIO);
    Fm(cassa(-0.05, 0, 4.4, YM - 0.8, s * 8.3 - 0.7, s * 8.3 + 0.7), SPECCHIO);
    Fm(cassa(-0.05, 0, YGT + 3.75, YAT - 0.8, s * 3.6 - 2.3, s * 3.6 + 2.3), SPECCHIO);
  }
  Fm(cassa(-0.05, 0, YM + 3.05, YG - 0.7, -1.9, 1.9), SPECCHIO);
  // le ombre sotto le cornici: la facciata non vede il sole, e senza queste righe scure gli aggetti non si leggerebbero
  Fm(cassa(-0.475, -0.46, YG + 1.3, YG + 1.5, -LC, LC), OMBRA); Fm(cassa(-0.015, 0, YAT - 0.78, YAT - 0.55, -LC, LC), OMBRA); Fm(cassa(-0.415, -0.4, YM + 0.74, YM + 0.88, -2.4, 2.4), OMBRA);
  for (const s of [-1, 1]) {
    Fm(cassa(-0.235, -0.22, YM + 0.74, YM + 0.9, s * (LC + 0.3), s * (LF + 0.1)), OMBRA);
    Fm(prisma([[s * (LC + 0.2), YGT], [s * (LC - 0.3), YGT], [0, YGT + 2.8], [0, YGT + 3.02]], -0.315, -0.3, zy), OMBRA);
    Fm(prisma([[s * 2.4, YM + 1.3], [s * 2.05, YM + 1.3], [0, YM + 2.22], [0, YM + 2.38]], -0.412, -0.4, zy), OMBRA);
    Fm(prisma([[s * LF, yAla(LF) - 0.25], [s * LF, yAla(LF) - 0.45], [s * (LC + 0.3), yAla(LC + 0.3) - 0.45], [s * (LC + 0.3), yAla(LC + 0.3) - 0.25]], -0.015, 0, zy), OMBRA);
  }
  // la gronda a dentelli di mattoni sotto le cornici della navata e delle cappelle
  for (const s of [-1, 1]) for (let x = XB + 0.5; x < XN - 0.2; x += 0.5) { pose.mensole.push(posa(x, YN - 0.7, s * (LC + 0.1))); pose.mensole.push(posa(x, YCAP - 0.65, s * (LB + 0.1))); }

  // ---------- le mesh ----------
  const mesh = (nome, racc, materiale, dove = chiesa, ombra = true) => { const g = racc.fondi(); if (!g) return null; const m = new THREE.Mesh(g, materiale); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  const ripeti = (nome, geometria, materiale, lista, dove = chiesa, ombra = true) => { if (!lista.length) return null; const m = new THREE.InstancedMesh(geometria, materiale, lista.length); lista.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  mesh('muri di mattoni', R.mattone, mat.mattone); mesh('pietra d\'Istria', R.pietra, mat.pietra); mesh('facciata e scalinata', R.facciata, mat.facciata); mesh('tetti di coppi', R.coppi, mat.coppi);
  mesh('piombo, bronzo e oro', R.metalli, mat.metalli); mesh('legni e ombre', R.tinte, mat.tinte); mesh('vetri', R.vetro, mat.vetro, chiesa, false);
  { const t = geometrieTermale(); ripeti('mostre delle termali', t.mostra, mat.pietra, pose.termali); ripeti('vetri delle termali', t.vetro, mat.vetro, pose.termali, chiesa, false); }
  { const t = geometrieCentinata(); ripeti('mostre delle centinate', t.mostra, mat.pietra, pose.centinate); ripeti('vetri delle centinate', t.vetro, mat.vetro, pose.centinate, chiesa, false); }
  // le lesene del tamburo e i costoloni di piombo della calotta
  { const r = raccolta(3.6); r.metti(cassa(-0.34, 0.34, YTA + 0.8, YS - 1, RD - 0.02, RD + 0.13), INTONACO); r.metti(cassa(-0.4, 0.4, YTA + 0.8, YTA + 1.06, RD - 0.02, RD + 0.18), INTONACO); r.metti(cassa(-0.4, 0.4, YS - 1.26, YS - 1.01, RD - 0.02, RD + 0.11), INTONACO); ripeti('lesene del tamburo', r.fondi(), mat.pietra, pose.lesene); }
  // i cordoni delle lastre: un periodo solo, ripetuto sedici volte attorno (sul telefono la metà dei cordoni, più grossi)
  { const g = CU.cordoni(CU.ellisse(AC, BC, YS, 10 * F2, TC), telefono ? 32 : 64, { periodo: telefono ? [1, 0.8] : [1, 0.72, 0.88, 0.72], w: telefono ? 0.055 : 0.04, h: telefono ? 0.075 : 0.06, lati: 2 }).toNonIndexed(), r = raccolta(3);
    g.deleteAttribute('uv'); r.metti(g, CORDONE); ripeti('cordoni della cupola', r.fondi(), mat.metalli, pose.costoloni, telefono ? chiesa : minuti, false); }
  // i dettagli minuti: oltre i 700 m si nascondono, sul telefono non nascono
  if (!telefono) {
    mesh('facciata, dettagli', Rm.facciata, mat.facciata, minuti, false); mesh('battenti e ferri', Rm.tinte, mat.tinte, minuti, false);
    { const r = raccolta(3.6); r.metti(cassa(-0.12, 0.12, 0, 0.2, -0.09, 0.09), ISTRIA); ripeti('dentelli', r.fondi(), mat.facciata, pose.dentelli, minuti, false); }
    { const r = raccolta(3); r.metti(cassa(-0.12, 0.12, 0, 0.25, -0.12, 0.12), '#f3e6dc'); ripeti('dentelli di mattoni', r.fondi(), mat.mattone, pose.mensole, minuti, false); }
  }

  // ---------- la sera ----------
  let luce = 0;
  function aggiorna(dt, camera, sera = 0) {
    const meta = THREE.MathUtils.smoothstep(sera, 0.3, 0.85); luce += (meta - luce) * Math.min(1, (dt || 0.016) * 1.4);
    mat.vetro.emissiveIntensity = 0.7 * luce; mat.facciata.emissiveIntensity = 0.55 * luce;
    if (!telefono && camera) minuti.visible = Math.hypot(camera.position.x - CENTRO.x, camera.position.z - CENTRO.z, camera.position.y - 20) < 700;
  }

  return { gruppo, cime: [[10, YL + 9.2]], senzaCorpo: [10], aggiorna };
}
