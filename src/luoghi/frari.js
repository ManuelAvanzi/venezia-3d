// La Basilica dei Frari (luogo 8) e la Scuola Grande di San Rocco (luogo 30), rifatte a mano e tutte in codice: nessuna fotografia.
// Dentro ci sono: la grande chiesa gotica di mattoni (la facciata a capanna spartita dalle lesene, col coronamento inflesso, le tre
// edicole di pietra, l'oculo grande e i due minori, il portale di pietra d'Istria con le statue; il fianco sul campo coi contrafforti
// e le finestre archiacute; il transetto; il coro poligonale e le sei cappelle con due ordini di finestroni; la cappella Corner, la
// cappella di San Pietro, la sagrestia con la sua abside), il campanile di mattoni con la cella a trifore e il tamburo ottagonale,
// e la Scuola Grande: la facciata di pietra d'Istria a due ordini di colonne corinzie su piedistalli, le bifore, i timpani, i tondi
// di porfido e di serpentino, i fianchi più semplici e la facciata di dietro sul rio, col portico dove arriva il ponte. Nei campi: la vera da pozzo
// sulla pedana, la cancellata del giardinetto fra le absidi, i lampioni. Le piante ricalcano quelle vere di tools/riferimenti/frari.json;
// il pavimento dei due campi sta in frari-suolo.js, che ripete le stesse misure.
//
// Ogni edificio si costruisce in un riferimento suo e poi si porta in metri di mondo, così le mesh sono una sola per materiale:
//   la chiesa   x corre lungo l'asse, dalla facciata (0) al coro (100); z va di traverso: il campo sta a z negativo, il convento a z positivo
//   la Scuola   x corre lungo la facciata, da levante a ponente; z esce dalla facciata verso il campo (il corpo sta a z negativo)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CENTRO = { x: -975, z: -305, raggio: 190 };

const TAU = Math.PI * 2;
// i due riferimenti: l'origine e il verso dell'asse x, in metri di mondo
const FO = [-906.5, -353.2], FU = [-0.7521, 0.6591];
const SO = [-1008.8, -293.5], SU = [-0.8618, -0.5073];

// ---------- le misure della chiesa (metri, riferimento della chiesa) ----------
const Y0 = 0.7, XF = 0.1, ZF = 0.1, LF = 15.6, ZL = 7.25;
const ZS = -14.8, ZN = 15.2, ZC = 0.2, NS = -6.9, NN = 7.3;
const XT0 = 65.5, XT1 = 78.5, XTC = 72, ZTS = -22.9, ZTN = 23.6, ZA = 1;
const YA = 18.5, YA2 = 21.5, YN = 27.5, YR = 32, YC = 16.5;
// il coro: i due spigoli dei muri dritti e i cinque del poligono
const ABSIDE = [[94.6, -6.9], [97.6, -5.6], [99.5, -3.1], [100.8, 0.8], [99.9, 4.6], [97.3, 7.6], [94.3, 8.9]];
// le cappelle ai lati del coro: gola, punta, gola, punta... lungo il muro di ponente del transetto
const CAPPELLE_S = [[89.2, -22], [90.2, -19.4], [89.4, -16.85], [90.4, -14.2], [89.4, -11.55], [90.2, -9.1], [89.4, -6.9]];
const CAPPELLE_N = [[89.2, 8.9], [89.7, 10.4], [88.8, 12.8], [89.6, 15.6], [88.7, 18.1], [89.5, 20.7], [88.6, 23.2]];
const CORNER = [[75.5, -22.8], [75.5, -30.3], [85.5, -30.3], [87.8, -28.1], [88, -25.3], [86.4, -23.2], [86.4, -21.5]];
const SAGRESTIA = [[89.3, 25.4], [96, 25.7], [98, 27.8], [98, 30.2], [96.3, 31.8], [89.3, 31.9]];
// il campanile: il centro, il mezzo lato, le quote
const KX = 63.5, KZ = -18.85, HK = 4.65, YK0 = 3.4, YK1 = 46, YB0 = 47.2, YB1 = 55.6, YD0 = 56.8, YD1 = 63.6;
// il profilo del coronamento della facciata: le ali scendono dritte, il mezzo sale inflesso fino all'edicola
const yLato = d => 21.3 + 5.2 * (LF - d) / (LF - ZL);
const yCentro = d => 28.4 + 4.8 * Math.pow(Math.max(0, 1 - d / ZL), 1.5);

// ---------- le misure della Scuola (metri, riferimento della Scuola) ----------
const S_ARCH = 9.75, S_C1 = 11.4, S_P2 = 13, S_A2 = 18.6, S_C2 = 21.4, S_TOP = 22.2, S_COLMO = 26.1;
// le colonne della facciata: dove stanno e di quanto sporge il piedistallo
const COLONNE = [[-0.6, 1.15], [5.35, 1.15], [12, 1.15], [17.85, 1.15], [23.6, 0.55], [29.4, 0.55]];
const CAMPATE = [2.4, 8.7, 14.9, 20.7, 26.5];
// il portico di dietro, sul rio de la Frescada (il Sotoportego de la Scuola, dove arriva il ponte): quanto è profondo (PZ è il muro di fondo),
// l'imposta e il soffitto, i pilastri lungo l'acqua. frari-suolo.js ripete le stesse misure per chi cammina
const PZ = -41.7, P_IMPOSTA = 6.3, P_SOFFITTO = 9.3, PILASTRI = [-0.85, 5.283, 11.417, 17.55], P_MEZZO = 0.45;
// la vera da pozzo del Campo dei Frari (nel riferimento della chiesa) e quelle dei due chiostri del convento (in metri di mondo)
const POZZO = [13.5, -30], POZZI_DEI_CHIOSTRI = [[-962.4, -352.6], [-999.4, -391.8]];
// i lampioni, in metri di mondo: nel Campo dei Frari (davanti alla facciata, verso il rio, lungo il fianco e ai piedi del campanile) e in
// Campo San Rocco (verso le absidi e davanti alla Scuola)
const LAMPIONI = [[-894.6, -354.2], [-904.1, -365.1], [-883, -344.6], [-897.6, -336.2], [-911.2, -324.4], [-926.3, -299.9], [-937.7, -288.6], [-991.9, -294.3], [-997.7, -302.5], [-1008.6, -310.8], [-1005.95, -297.15], [-1021.85, -306.5]];

// i colori veri
const ISTRIA = '#fbf9f4', FONDO = '#e9e4d9', ZOCCOLO = '#e2ddd1', INTONACO = '#e8dcc6', LEGNO = '#5a3d28', BUIO = '#221e1b', FERRO = '#26302b';
const PORFIDO = '#9c444b', SERPENTINO = '#52866d', BRONZO = '#5b5138';

// ---------- gli attrezzi ----------
const limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const _c = new THREE.Color(), _q = new THREE.Quaternion(), _su = new THREE.Vector3(0, 1, 0);

function caso(seme) {
  let a = seme >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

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

// un contorno piano (con eventuali buchi) alzato da c0 a c1; «metti» dice dove vanno le tre coordinate.
// Si può rinunciare alla faccia di fondo (quella a c0) e ai fianchi, per ciò che sta appoggiato a un muro.
function prisma(contorno, c0, c1, metti, buchi = [], { sotto = true, fianchi = true } = {}) {
  const giusto = (r, orario) => (THREE.ShapeUtils.isClockWise(r) === orario ? r : r.slice().reverse());
  const P = giusto(contorno.map(p => new THREE.Vector2(p[0], p[1])), false), B = buchi.map(b => giusto(b.map(p => new THREE.Vector2(p[0], p[1])), true));
  const tutti = P.concat(...B), su = [], giu = [], lati = [], v = (i, c) => metti(tutti[i].x, tutti[i].y, c);
  for (const t of THREE.ShapeUtils.triangulateShape(P, B)) {
    const [a, b, d] = t, area = (tutti[b].x - tutti[a].x) * (tutti[d].y - tutti[a].y) - (tutti[d].x - tutti[a].x) * (tutti[b].y - tutti[a].y);
    const [i, j, k] = area > 0 ? [a, b, d] : [a, d, b];
    su.push(...v(i, c1), ...v(j, c1), ...v(k, c1)); giu.push(...v(i, c0), ...v(k, c0), ...v(j, c0));
  }
  let base = 0;
  for (const anello of [P, ...B]) {
    const n = anello.length;
    for (let i = 0; i < n; i++) { const a = base + i, b = base + (i + 1) % n; lati.push(...v(a, c0), ...v(b, c0), ...v(b, c1), ...v(a, c0), ...v(b, c1), ...v(a, c1)); }
    base += n;
  }
  // se «metti» specchia il riferimento (o c1 sta sotto c0) tutto esce rovesciato: lo dice il volume del solido intero, e allora si rigira
  const intero = su.concat(giu, lati), pos = su.concat(sotto ? giu : [], fianchi ? lati : []); let vol = 0;
  for (let i = 0; i < intero.length; i += 9) vol += intero[i] * (intero[i + 4] * intero[i + 8] - intero[i + 5] * intero[i + 7]) - intero[i + 1] * (intero[i + 3] * intero[i + 8] - intero[i + 5] * intero[i + 6]) + intero[i + 2] * (intero[i + 3] * intero[i + 7] - intero[i + 4] * intero[i + 6]);
  if (vol < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; }
  return daPunti(pos);
}
// una faccia piana sola, alla quota c, che guarda verso le c crescenti (verso = 1) o calanti (verso = -1)
const faccia = (contorno, c, metti, verso = 1, buchi = []) => prisma(contorno, c - 0.02 * verso, c, metti, buchi, { sotto: false, fianchi: false });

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
const sfera = (r, yc, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * i / n; return [Math.max(0, r * Math.sin(t)), yc - r * Math.cos(t)]; });

// una falda di tetto: tre o più punti [x, y, z] in giro, il primo lato corre come la gronda; i coppi scendono lungo la pendenza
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

// le sagome, in un piano (larghezza, altezza)
// l'arco a sesto acuto di mezza luce m, dall'imposta di destra alla cima e giù all'imposta di sinistra: k = 1 è l'arco equilatero, più piccolo è più basso
function archiAcuti(c, m, yI, n = 5, k = 0.8) {
  const R = 2 * m * k, tMax = Math.acos((R - m) / R), p = [];
  for (let i = 0; i <= n; i++) { const t = tMax * i / n; p.push([c + m - R + R * Math.cos(t), yI + R * Math.sin(t)]); }
  for (let i = n - 1; i >= 0; i--) { const t = tMax * i / n; p.push([c - m + R - R * Math.cos(t), yI + R * Math.sin(t)]); }
  return p;
}
const freccia = (m, k = 0.8) => m * Math.sqrt(4 * k - 1);
const ogiva = (c, y0, m, yI, n = 5, k = 0.8) => [[c - m, y0], [c + m, y0], ...archiAcuti(c, m, yI, n, k)];
const mostraOgiva = (c, y0, mE, mI, yI, n = 5, k = 0.8) => [[c + mE, y0], ...archiAcuti(c, mE, yI, n, k), [c - mE, y0], [c - mI, y0], ...archiAcuti(c, mI, yI, n, k).reverse(), [c + mI, y0]];
const sagomaArco = (c, y0, mezza, yImposta, n = 10) => { const p = [[c - mezza, y0], [c + mezza, y0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([c + mezza * Math.cos(a), yImposta + mezza * Math.sin(a)]); } return p; };
const mezzoDisco = (c, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => [c + r * Math.cos(Math.PI * i / n), y + r * Math.sin(Math.PI * i / n)]);
const sagomaMostra = (c, y0, mE, mI, yImposta, n = 10) => {
  const p = [[c + mE, y0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([c + mE * Math.cos(a), yImposta + mE * Math.sin(a)]); }
  p.push([c - mE, y0], [c - mI, y0]);
  for (let i = n; i >= 0; i--) { const a = Math.PI * i / n; p.push([c + mI * Math.cos(a), yImposta + mI * Math.sin(a)]); }
  p.push([c + mI, y0]); return p;
};
const cerchio = (c, y, r, n = 12) => Array.from({ length: n }, (_, i) => [c + r * Math.cos(i * TAU / n), y + r * Math.sin(i * TAU / n)]);
const zy = (a, b, c) => [c, b, a];
const xy = (a, b, c) => [a, b, c];
const pianta = (a, b, c) => [a, c, b];

// il riferimento in cui si sta costruendo: ogni geometria raccolta e ogni posa passano di qui e finiscono in metri di mondo
let TELAIO = null;
const telaioDi = (o, u) => new THREE.Matrix4().makeRotationY(-Math.atan2(u[1], u[0])).setPosition(o[0], 0, o[1]);
const posto = m => (TELAIO ? TELAIO.clone().multiply(m) : m);
// un mucchio di geometrie da fondere in una mesh sola: a ciascuna dà le coordinate di texture e il colore, poi la porta nel mondo
function raccolta(passo = 3) {
  const lista = [];
  return {
    metti(g, colore = '#ffffff', sfuma) { if (!g.attributes.uv) uvCassa(g, passo); colora(g, colore, sfuma); if (TELAIO) g.applyMatrix4(TELAIO); lista.push(g); return g; },
    fondi() { return lista.length ? mergeGeometries(lista) : null; },
  };
}
const posa = (x, y, z, giroY = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_su, giroY), new THREE.Vector3(sx, sy, sz));
const attorno = (cx, cz, x, z, t) => [cx + x * Math.cos(t) + z * Math.sin(t), cz - x * Math.sin(t) + z * Math.cos(t)];
// un tratto di muro da A a B, in pianta: il mezzo, la lunghezza e il verso (l'angolo attorno a y di ciò che guarda in fuori)
function tratto(A, B, dentro) {
  const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; let nx = dz / l, nz = -dx / l;
  if (nx * (dentro[0] - mx) + nz * (dentro[1] - mz) > 0) { nx = -nx; nz = -nz; }
  return { mx, mz, l, nx, nz, verso: Math.atan2(nx, nz) };
}
// porta sul tratto un pezzo fatto con x lungo il muro (0 al mezzo) e z in fuori
const sulMuro = (g, t, lungo = 0) => g.rotateY(t.verso).translate(t.mx + lungo * Math.cos(t.verso), 0, t.mz - lungo * Math.sin(t.verso));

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
// il mattone dei Frari, rosso e bruno con qualche cotto più chiaro: 3 m di lato, quaranta corsi
function dipingiMattone(c, L) {
  const rnd = caso(808), file = 40, h = L / file, lung = L / 12;
  c.fillStyle = '#c4b19c'; c.fillRect(0, 0, L, L);
  for (let r = 0; r < file; r++) {
    const sf = (r % 2 ? lung / 2 : 0) + Math.floor(rnd() * 5) * 4;
    for (let k = 0; k < 12; k++) {
      const t = rnd(), luce = 0.9 + rnd() * 0.18; let R = 196, G = 118, B = 90;
      if (t < 0.12) { R = 168; G = 96; B = 76; } else if (t < 0.24) { R = 210; G = 140; B = 104; } else if (t < 0.3) { R = 206; G = 162; B = 124; } else if (t < 0.36) { R = 150; G = 90; B = 76; }
      c.fillStyle = `rgb(${Math.round(R * luce)},${Math.round(G * luce)},${Math.round(B * luce)})`;
      for (const dx of [0, -L]) c.fillRect(k * lung + sf + dx + 1.5, r * h + 1.5, lung - 3, h - 3);
    }
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(60,30,20,0.10)' : 'rgba(255,232,212,0.08)'; c.fillRect(rnd() * L, rnd() * L, 1 + rnd() * 2, 1 + rnd() * 2); }
  for (let i = 0; i < 16; i++) macchia(c, L, rnd() * L, rnd() * L, 60 + rnd() * 160, rnd() < 0.55 ? '88,58,48' : '234,218,200', 0.1);
}
// la pietra d'Istria a conci: 3,6 m di lato, otto corsi
function dipingiPietra(c, L) {
  const rnd = caso(431), file = 8, h = L / file;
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
  const rnd = caso(77), file = 16, w = L / file, alt = L / 8;
  for (let k = 0; k < file; k++) {
    const sf = Math.floor(rnd() * alt);
    for (let r = 0; r < 8; r++) {
      const t = rnd(), luce = 0.92 + rnd() * 0.16; let R = 190, G = 114, B = 80;
      if (t < 0.14) { R = 174; G = 100; B = 72; } else if (t < 0.28) { R = 202; G = 130; B = 92; } else if (t < 0.33) { R = 198; G = 148; B = 110; } else if (t < 0.37) { R = 154; G = 98; B = 78; }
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

// ---------- i pezzi che si ripetono (nascono nel loro riferimento, senza telaio) ----------
// la finestra archiacuta di luce 1, col piede a quota 0, appoggiata al muro e rivolta a +z: la mostra di pietra con la colonnina,
// la traversa e il tondo del traforo, e il vetro. yI è la quota dell'imposta: la finestra è alta yI + freccia(0.5).
function geometrieOgiva(yI) {
  const r = raccolta(3.6), n = 4;
  r.metti(prisma(mostraOgiva(0, 0, 0.64, 0.5, yI, n), 0, 0.13, xy, [], { sotto: false }), ISTRIA);
  r.metti(cassa(-0.72, 0.72, -0.16, 0, 0, 0.19), ISTRIA);
  r.metti(cassa(-0.045, 0.045, 0, yI + 0.04, 0.04, 0.1), ISTRIA); r.metti(cassa(-0.5, 0.5, yI - 0.04, yI + 0.04, 0.04, 0.1), ISTRIA);
  r.metti(prisma(cerchio(0, yI + 0.24, 0.21, 8), 0.07, 0.1, xy, [cerchio(0, yI + 0.24, 0.13, 8)], { sotto: false, fianchi: false }), ISTRIA);
  return { mostra: r.fondi(), vetro: faccia(ogiva(0, 0.01, 0.5, yI, n), 0.06, xy) };
}
// la finestra centinata della Scuola, larga 1 e alta 2,6, appoggiata al muro e rivolta a +z
function geometrieCentinata() {
  const r = raccolta(3.6);
  r.metti(prisma(sagomaMostra(0, 0, 0.64, 0.5, 2.1, 6), 0, 0.12, xy, [], { sotto: false }), ISTRIA); r.metti(cassa(-0.72, 0.72, -0.12, 0.02, 0, 0.18), ISTRIA);
  r.metti(cassa(-0.03, 0.03, 0, 2.58, 0.04, 0.08), '#3a3d3a'); r.metti(cassa(-0.5, 0.5, 2.07, 2.13, 0.04, 0.08), '#3a3d3a');
  return { mostra: r.fondi(), vetro: faccia(sagomaArco(0, 0.02, 0.5, 2.1, 6), 0.05, xy) };
}
// la colonna corinzia della Scuola, alta 6, col piede a quota 0: il plinto, la base, il fusto con la fascia ornata a un terzo, il capitello
function geometriaColonna() {
  const r = raccolta(3.6), n = 9;
  r.metti(cassa(-0.5, 0.5, 0, 0.18, -0.5, 0.5), ISTRIA);
  r.metti(giro([[0.47, 0.18], [0.49, 0.27], [0.41, 0.33], [0.44, 0.41], [0.37, 0.47], [0.37, 1.95], [0.41, 2], [0.41, 2.26], [0.365, 2.31], [0.35, 3.6], [0.31, 5.2], [0.335, 5.25], [0.31, 5.3]], n, 0, 0, { liscio: true }), ISTRIA);
  r.metti(giro([[0.31, 5.3], [0.34, 5.5], [0.45, 5.68], [0.36, 5.7], [0.41, 5.82], [0.5, 5.9]], n, 0, 0), '#f4f0e6');
  r.metti(cassa(-0.52, 0.52, 5.9, 6, -0.52, 0.52), ISTRIA);
  return r.fondi();
}
// la colonnina delle bifore e della cella campanaria, alta 1 (si scala)
function geometriaColonnina() { const r = raccolta(3.6); r.metti(giro([[0.08, 0], [0.08, 0.04], [0.055, 0.07], [0.048, 0.9], [0.075, 0.96], [0.085, 1], [0, 1]], 6, 0, 0), ISTRIA); return r.fondi(); }
// una figura panneggiata alta 1, che guarda verso +z
function geometriaStatua() {
  const r = raccolta(3.6);
  r.metti(cassa(-0.17, 0.17, 0, 0.05, -0.2, 0.2), ISTRIA);
  r.metti(giro([[0.15, 0.05], [0.165, 0.1], [0.13, 0.32], [0.125, 0.5], [0.15, 0.63], [0.16, 0.72], [0.12, 0.78], [0.055, 0.815], [0.05, 0.85]], 6, 0, 0, { liscio: true }), ISTRIA);
  r.metti(giro(sfera(0.07, 0.91, 4), 6, 0, 0, { liscio: true }), ISTRIA);
  r.metti(cassa(0.11, 0.175, 0.44, 0.73, -0.055, 0.055), ISTRIA); r.metti(cassa(-0.175, -0.11, 0.5, 0.73, -0.055, 0.055), ISTRIA);
  const g = r.fondi(); g.scale(1, 1, 0.75); return g;
}
// il peduccio delle cornici ad archetti e il dentello dei cornicioni: un dado di lato 1 che esce dal muro verso +z, senza la faccia di fondo
function geometriaDado() { const r = raccolta(3.6); r.metti(prisma([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], 0, 1, xy, [], { sotto: false }), ISTRIA); return r.fondi(); }
// il lampione di ferro col fanale: il fusto e, a parte, il vetro
function geometrieLampione() {
  const r = raccolta(3);
  r.metti(giro([[0.2, 0], [0.2, 0.25], [0.09, 0.4], [0.06, 1.2], [0.05, 3.3], [0.1, 3.4], [0.03, 3.5]], 7, 0, 0, { liscio: true }), FERRO); r.metti(giro([[0.27, 4.05], [0.27, 4.1], [0.05, 4.32], [0, 4.45]], 6, 0, 0), FERRO); r.metti(giro([[0.13, 3.48], [0.13, 3.52]], 6, 0, 0), FERRO);
  return { fusto: r.fondi(), lume: giro([[0.12, 3.52], [0.24, 4.05]], 6, 0, 0) };
}

export async function costruisci(contesto = {}) {
  const telefono = !!contesto.telefono, an = contesto.anisotropia ?? 4;
  const tMattone = tela(1024, dipingiMattone, an), tPietra = tela(1024, dipingiPietra, an), tCoppi = tela(1024, dipingiCoppi, an);
  const mat = {
    mattone: new THREE.MeshStandardMaterial({ map: tMattone, vertexColors: true, roughness: 0.93 }),
    pietra: new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.8, emissive: '#ffdfae', emissiveMap: tPietra, emissiveIntensity: 0 }),
    coppi: new THREE.MeshStandardMaterial({ map: tCoppi, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    tinte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
    vetro: new THREE.MeshStandardMaterial({ color: '#1a232c', roughness: 0.22, metalness: 0.25, emissive: '#ffc880', emissiveIntensity: 0 }),
    lume: new THREE.MeshStandardMaterial({ color: '#efd9c6', roughness: 0.35, emissive: '#ffd69a', emissiveIntensity: 0 }),
  };
  contesto.specchia?.(mat.vetro, 0.9);

  const gruppo = new THREE.Group(); gruppo.name = 'Frari e Scuola Grande di San Rocco';
  const minuti = new THREE.Group(); minuti.name = 'dettagli minuti';
  if (!telefono) gruppo.add(minuti);

  TELAIO = null;
  const unita = { alta: geometrieOgiva(5), bassa: geometrieOgiva(2.4), centinata: geometrieCentinata(), colonna: geometriaColonna(), colonnina: geometriaColonnina(), statua: geometriaStatua(), dado: geometriaDado(), lampione: geometrieLampione() };
  const ALTA = { alta: 5 + freccia(0.5), bassa: 2.4 + freccia(0.5) };

  const R = { mattone: raccolta(3), pietra: raccolta(3.6), coppi: raccolta(3), tinte: raccolta(3), vetro: raccolta(3) }, Rm = { pietra: raccolta(3.6), tinte: raccolta(3) };
  const M = (g, c, s) => R.mattone.metti(g, c, s), P = (g, c = ISTRIA, s) => R.pietra.metti(g, c, s), T = (g, c, s) => R.tinte.metti(g, c, s), V = g => R.vetro.metti(g), K = punti => R.coppi.metti(falda(punti));
  const Pm = (g, c = ISTRIA) => Rm.pietra.metti(g, c), Tm = (g, c) => Rm.tinte.metti(g, c);
  const umido = (x, y) => 0.8 + 0.2 * limita((y - Y0) / 3.5);

  // le cose che si ripetono: si raccolgono le pose (già in metri di mondo), le mesh nascono in fondo
  const pose = { alta: [], bassa: [], centinata: [], colonna: [], colonnina: [], statua: [], dado: [], lampione: [] };
  const finestra = (tipo, x, y, z, verso, larga, alta) => pose[tipo].push(posto(posa(x, y, z, verso, larga, alta / ALTA[tipo], larga)));
  const centinata = (x, y, z, verso, larga, alta = larga) => pose.centinata.push(posto(posa(x, y, z, verso, larga, alta, larga)));
  const statua = (x, y, z, verso, alta) => pose.statua.push(posto(posa(x, y, z, verso, alta)));
  const dado = (x, y, z, verso, sx, sy, sz) => pose.dado.push(posto(posa(x, y, z, verso, sx, sy, sz)));
  // una fila di peducci sotto una cornice, da A a B, sul muro che guarda in fuori
  const fila = (A, B, dentro, y, passo = 0.8, sx = 0.38, sy = 0.5, sz = 0.2) => {
    const t = tratto(A, B, dentro), n = Math.max(1, Math.floor(t.l / passo));
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; dado(A[0] + (B[0] - A[0]) * f, y, A[1] + (B[1] - A[1]) * f, t.verso, sx, sy, sz); }
  };
  // la finestra a metà di un tratto di muro, una fascia e un contrafforte allo spigolo
  const finestraSul = (tipo, t, y, larga, alta, lungo = 0) => finestra(tipo, t.mx + lungo * Math.cos(t.verso), y, t.mz - lungo * Math.sin(t.verso), t.verso, larga, alta);
  const fasciaSul = (t, y0, y1, sporto, colore = ISTRIA, r = P) => r(sulMuro(cassa(-t.l / 2 - 0.05, t.l / 2 + 0.05, y0, y1, -0.1, sporto), t), colore);
  const sperone = (V0, prima, dopo, dentro, y0, y1, larga = 0.7, sporto = 0.55) => {
    const a = tratto(prima, V0, dentro), b = tratto(V0, dopo, dentro), verso = Math.atan2(a.nx + b.nx, a.nz + b.nz);
    M(cassa(-larga / 2, larga / 2, y0, y1, -0.3, sporto).rotateY(verso).translate(V0[0], 0, V0[1]));
    P(prisma([[-0.3, y1], [sporto, y1], [-0.3, y1 + 0.8]], -larga / 2 - 0.04, larga / 2 + 0.04, zy).rotateY(verso).translate(V0[0], 0, V0[1]), ZOCCOLO);
  };

  // ======================================================================================================================
  // LA BASILICA DEI FRARI
  // ======================================================================================================================
  TELAIO = telaioDi(FO, FU);

  // ---------- il corpo di mattoni ----------
  M(cassa(XF + 0.5, XT0 + 0.1, Y0, YA, ZS, ZN), '#ffffff', umido);
  M(cassa(XF + 0.5, XT0 + 0.1, YA - 0.6, YN, NS, NN));
  M(cassa(XT0, XT1, Y0, YN, ZTS, ZTN), '#ffffff', umido);
  for (const z of [ZTS, ZTN - 0.5]) M(prisma([[XT0, YN], [XT1, YN], [XTC, YR]], z, z + 0.5, xy));
  M(prisma([[XT1 - 0.1, ABSIDE[0][1]], ...ABSIDE, [XT1 - 0.1, ABSIDE[6][1]]], Y0, YN, pianta), '#ffffff', umido);
  M(prisma([[XT1 - 0.1, -22], ...CAPPELLE_S, [XT1 - 0.1, -6.9]], Y0, YC, pianta), '#fbf4ee', umido);
  M(prisma([[XT1 - 0.1, 8.9], ...CAPPELLE_N, [XT1 - 0.1, 23.2]], Y0, YC, pianta), '#fbf4ee', umido);
  // la cappella Corner in testa al transetto, la cappella di San Pietro accanto al campanile, la sagrestia con la sua abside e l'annesso
  M(prisma(CORNER, Y0, 14.5, pianta), '#f8efe8', umido);
  M(prisma([[-30.3, 14.5], [-22.9, 14.5], [-26.6, 18]], 75.5, 76, zy));
  M(cassa(41.7, 58.9, Y0, 12.5, -22.9, ZS + 0.1), '#f8efe8', umido);
  M(prisma([[-22.9, 12.5], [ZS, 12.5], [ZS, 15.5]], 41.7, 42.2, zy));
  M(prisma([[-20.3, 12.5], [-17.7, 12.5], [-17.7, 15], [-19, 16], [-20.3, 15]], 41.7, 42.3, zy, [sagomaArco(-19, 13.1, 0.5, 14.3, 6)]));
  M(cassa(65, 89.4, Y0, 13, ZTN - 0.1, 33.5), '#f8efe8', umido);
  for (const x of [65, 88.9]) M(prisma([[ZTN, 13], [33.5, 13], [ZTN, 16.2]], x, x + 0.5, zy));
  M(prisma(SAGRESTIA, Y0, 12.5, pianta), '#f8efe8', umido);
  M(cassa(82.1, 88.2, Y0, 7.5, 33.4, 37.7), '#f4e9e0', umido);

  // ---------- i tetti di coppi ----------
  // la navata e le navatelle
  K([[XF + 0.9, YN, NS - 0.3], [XT0, YN, NS - 0.3], [XTC, YR, ZC], [XF + 0.9, YR, ZC]]); K([[XT0, YN, NN + 0.3], [XF + 0.9, YN, NN + 0.3], [XF + 0.9, YR, ZC], [XTC, YR, ZC]]);
  K([[XF + 0.9, YA, ZS - 0.3], [XT0, YA, ZS - 0.3], [XT0, YA2, NS], [XF + 0.9, YA2, NS]]); K([[XT0, YA, ZN + 0.3], [XF + 0.9, YA, ZN + 0.3], [XF + 0.9, YA2, NN], [XT0, YA2, NN]]);
  // il transetto, con le converse verso la navata e verso il coro
  K([[XT0, YN, ZTS], [XT0, YN, NS - 0.3], [XTC, YR, ZC], [XTC, YR, ZTS]]); K([[XT0, YN, NN + 0.3], [XT0, YN, ZTN], [XTC, YR, ZTN], [XTC, YR, ZC]]);
  K([[XT1, YN, -7.2], [XT1, YN, ZTS], [XTC, YR, ZTS], [XTC, YR, ZA]]); K([[XT1, YN, ZTN], [XT1, YN, 9.2], [XTC, YR, ZA], [XTC, YR, ZTN]]);
  // il coro e il suo ventaglio
  K([[XT1, YN, -7.2], [94.6, YN, -7.2], [94.5, YR, ZA], [XTC, YR, ZA]]); K([[94.3, YN, 9.2], [XT1, YN, 9.2], [XTC, YR, ZA], [94.5, YR, ZA]]);
  { const fuori = ABSIDE.map(p => [94.5 + (p[0] - 94.5) * 1.045, ZA + (p[1] - ZA) * 1.04]); for (let i = 0; i < 6; i++) K([[fuori[i][0], YN, fuori[i][1]], [fuori[i + 1][0], YN, fuori[i + 1][1]], [94.5, YR, ZA]]); }
  // le cappelle: una falda sola che sale al muro del transetto, con la gronda che segue le punte
  const yCapp = x => YC + 0.1 + (90.7 - x) * 0.285;
  for (const Z of [CAPPELLE_S, CAPPELLE_N]) for (let i = 0; i < 3; i++) { const a = Z[i * 2], t = Z[i * 2 + 1], b = Z[i * 2 + 2]; K([[XT1, yCapp(XT1), a[1]], [XT1, yCapp(XT1), b[1]], [b[0] + 0.25, yCapp(b[0] + 0.25), b[1]], [t[0] + 0.25, yCapp(t[0] + 0.25), t[1]], [a[0] + 0.25, yCapp(a[0] + 0.25), a[1]]]); }
  // la cappella Corner: due falde e il ventaglio dell'abside
  K([[75.3, 14.5, -30.6], [85.6, 14.5, -30.6], [85.5, 18, -26.6], [75.3, 18, -26.6]]); K([[85.6, 14.5, -22.6], [75.3, 14.5, -22.6], [75.3, 18, -26.6], [85.5, 18, -26.6]]);
  { const orlo = [[85.6, -30.6], [88, -28.1], [88.2, -25.3], [86.6, -23.2], [86.65, -22.4], [85.6, -22.6]]; for (let i = 0; i < 5; i++) K([[orlo[i][0], 14.5, orlo[i][1]], [orlo[i + 1][0], 14.5, orlo[i + 1][1]], [85.5, 18, -26.6]]); }
  // la cappella di San Pietro, la sagrestia, la sua abside, l'annesso
  K([[41.5, 12.5, -23.2], [59, 12.5, -23.2], [59, 15.5, ZS], [41.5, 15.5, ZS]]);
  K([[89.6, 13, 33.8], [64.8, 13, 33.8], [64.8, 16.2, ZTN], [89.6, 16.2, ZTN]]);
  K([[89.3, 12.5, 25.2], [96.1, 12.5, 25.5], [95.4, 14.9, 28.6], [89.3, 14.9, 28.6]]); K([[96.4, 12.5, 32], [89.3, 12.5, 32.1], [89.3, 14.9, 28.6], [95.4, 14.9, 28.6]]);
  for (let i = 1; i < 4; i++) K([[SAGRESTIA[i][0] + 0.2, 12.5, SAGRESTIA[i][1]], [SAGRESTIA[i + 1][0] + 0.2, 12.5, SAGRESTIA[i + 1][1]], [95.4, 14.9, 28.6]]);
  K([[88.4, 7.5, 38], [81.9, 7.5, 38], [81.9, 9, 33.5], [88.4, 9, 33.5]]);
  // i coppi di colmo
  for (const [x0, x1, y, z0, z1] of [[XF + 0.9, XTC, YR, ZC - 0.22, ZC + 0.22], [XTC - 0.22, XTC + 0.22, YR, ZTS, ZTN], [XTC, 94.5, YR, ZA - 0.22, ZA + 0.22], [75.3, 85.5, 18, -26.82, -26.38]]) R.coppi.metti(cassa(x0, x1, y - 0.08, y + 0.13, z0, z1), '#e9d6c6');

  // ---------- le cornici di pietra e gli archetti ----------
  P(cassa(XF + 0.5, XT0, YN - 0.45, YN + 0.02, NS - 0.28, NN + 0.28), ISTRIA); P(cassa(XF + 0.5, XT0, YA - 0.4, YA + 0.02, ZS - 0.28, ZN + 0.28), ISTRIA);
  P(cassa(XT0 - 0.28, XT1 + 0.28, YN - 0.45, YN + 0.02, ZTS, ZTN), ISTRIA);
  for (const z of [ZTS - 0.15, ZTN - 0.2]) for (const s of [-1, 1]) P(prisma([[XTC + s * 6.9, YN - 0.1], [XTC, YR - 0.1], [XTC, YR + 0.4], [XTC + s * 6.9, YN + 0.4]], z, z + 0.35, xy));
  fila([XF + 1.2, NS], [XT0, NS], [30, 0], YN - 0.95); fila([XF + 1.2, NN], [XT0, NN], [30, 0], YN - 0.95); fila([XF + 1.2, ZS], [58.6, ZS], [30, 0], YA - 0.9);
  fila([XT0 + 0.3, ZTS], [XT1 - 0.3, ZTS], [72, 0], YN - 0.95); fila([XT0 + 0.3, ZTN], [XT1 - 0.3, ZTN], [72, 0], YN - 0.95);

  // ---------- la facciata ----------
  const profilo = Array.from({ length: 17 }, (_, i) => { const d = -ZL + 2 * ZL * i / 16; return [ZF + d, yCentro(Math.abs(d))]; });
  M(prisma([[ZF - LF, Y0], [ZF + LF, Y0], [ZF + LF, yLato(LF)], [ZF + ZL, yLato(ZL)], ...profilo.slice().reverse(), [ZF - ZL, yLato(ZL)], [ZF - LF, yLato(LF)]], XF, XF + 0.9, zy), '#ffffff', umido);
  P(cassa(XF - 0.1, XF, Y0, 1.9, ZF - 13.5, ZF + 13.5), ZOCCOLO, umido);
  // le quattro lesene: le due di spigolo con la cuspide, le due di mezzo con l'edicola
  const edicola = (zc, y, k) => {
    const xc = XF - 0.05, q = (x0, x1, y0, y1, z0, z1, c = ISTRIA, r = P) => r(cassa(xc + x0 * k, xc + x1 * k, y + y0 * k, y + y1 * k, zc + z0 * k, zc + z1 * k), c);
    q(-1, 1, 0, 0.35, -1, 1); q(-0.62, 0.62, 0.35, 2.5, -0.62, 0.62, BUIO, T); q(-0.95, 0.95, 2.5, 2.85, -0.95, 0.95);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) q(sx * 0.55, sx * 0.85, 0.35, 2.5, sz * 0.55, sz * 0.85);
    P(giro([[1.3 * k, y + 2.85 * k], [0.12 * k, y + 4.7 * k], [0, y + 4.7 * k]], 4, xc, zc, { da: Math.PI / 4 }));
    P(giro(sfera(0.2 * k, y + 4.85 * k, 4), 6, xc, zc, { liscio: true }));
    statua(xc - 0.74 * k, y + 0.35 * k, zc, -Math.PI / 2, 1.9 * k);
  };
  for (const s of [-1, 1]) {
    M(cassa(XF - 1, XF + 0.9, Y0, 22.4, ZF + s * 13.5, ZF + s * LF), '#fbf4ee', umido); M(cassa(XF - 1, XF + 0.9, Y0, 29.6, ZF + s * 6.35, ZF + s * 8.15), '#fbf4ee', umido);
    for (const [a, b] of [[13.4, LF + 0.1], [6.25, 8.25]]) P(cassa(XF - 1.1, XF, Y0, 1.9, ZF + s * a, ZF + s * b), ZOCCOLO, umido);
    P(cassa(XF - 1.1, XF + 1, 22.4, 22.75, ZF + s * 13.4, ZF + s * (LF + 0.1))); P(giro([[1.45, 22.75], [0.1, 25.3], [0, 25.3]], 4, XF - 0.05, ZF + s * 14.55, { da: Math.PI / 4 }));
    edicola(ZF + s * ZL, 29.6, 0.92);
    P(prisma([[ZF + s * LF, yLato(LF)], [ZF + s * ZL, yLato(ZL)], [ZF + s * ZL, yLato(ZL) + 0.5], [ZF + s * LF, yLato(LF) + 0.5]], XF - 0.3, XF + 1.1, zy));
  }
  P(prisma([...profilo, ...profilo.slice().reverse().map(p => [p[0], p[1] + 0.5])], XF - 0.3, XF + 1.1, zy));
  edicola(ZF, yCentro(0) + 0.4, 1.15);
  for (let z = -LF + 0.3; z < LF; z += 0.62) { const d = Math.abs(z); if ((d > 6.2 && d < 8.3) || d > 13.4) continue; dado(XF, (d < ZL ? yCentro(d) : yLato(d)) - 0.62, ZF + z, -Math.PI / 2, 0.36, 0.56, 0.2); }
  // l'oculo grande e i due minori
  const oculo = (zc, yc, r) => { P(prisma(cerchio(zc, yc, r + 0.42, 24), XF, XF - 0.2, zy, [cerchio(zc, yc, r, 24)])); V(faccia(cerchio(zc, yc, r, 24), XF - 0.03, zy, -1)); };
  oculo(ZF, 21.2, 2.2); for (const s of [-1, 1]) oculo(ZF + s * 10.85, 16.4, 1.15);
  Pm(prisma(cerchio(ZF, 21.2, 0.78, 12), XF - 0.03, XF - 0.12, zy, [cerchio(ZF, 21.2, 0.56, 12)], { sotto: false }));
  for (let k = 0; k < 8; k++) Pm(cassa(XF - 0.11, XF - 0.04, 0.75, 2.22, -0.05, 0.05).rotateX(k * TAU / 8).translate(0, 21.2, ZF));
  // il portale gotico di pietra d'Istria: due ordini di strombo, la lunetta, i pilastrini con le statue e il Cristo in cima
  {
    const kP = 0.72, arco = archiAcuti(ZF, 3, 6.3, 6, kP);
    P(prisma(mostraOgiva(ZF, Y0, 3, 2.15, 6.3, 6, kP), XF, XF - 0.5, zy)); P(prisma(mostraOgiva(ZF, Y0, 2.15, 1.7, 6.3, 6, kP), XF, XF - 0.27, zy), '#efeadf');
    T(cassa(XF - 0.1, XF + 0.02, Y0, 6.2, ZF - 1.72, ZF + 1.72), LEGNO); P(cassa(XF - 0.22, XF, 6.1, 6.5, ZF - 1.75, ZF + 1.75)); P(faccia(ogiva(ZF, 6.2, 1.72, 6.3, 6, kP), XF - 0.1, zy, -1), '#d6cebd');
    P(prisma([[ZF + 3.3, 6.3], [ZF + 3.3, 9.6], [ZF, 12.4], [ZF - 3.3, 9.6], [ZF - 3.3, 6.3], ...arco.slice().reverse()], XF, XF - 0.14, zy), '#f1ede3');
    P(prisma([[ZF + 3.3, 9.6], [ZF, 12.4], [ZF - 3.3, 9.6], [ZF - 3.3, 10], [ZF, 12.9], [ZF + 3.3, 10]], XF, XF - 0.42, zy));
    for (const s of [-1, 1]) { P(cassa(XF - 0.6, XF, Y0, 10.2, ZF + s * 3.3, ZF + s * 4.05)); P(cassa(XF - 0.7, XF, 10.2, 10.45, ZF + s * 3.2, ZF + s * 4.15)); statua(XF - 0.32, 10.45, ZF + s * 3.68, -Math.PI / 2, 1.75); }
    P(cassa(XF - 0.5, XF, 12.6, 13.1, ZF - 0.4, ZF + 0.4)); statua(XF - 0.25, 13.1, ZF, -Math.PI / 2, 2.1);
    for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) Tm(cassa(XF - 0.14, XF - 0.09, 1.5 + j * 1.15, 2.45 + j * 1.15, ZF + s * (0.1 + k * 0.82), ZF + s * (0.78 + k * 0.82)), '#6d4a30');
    Pm(cassa(XF - 1.9, XF, 0.9, 1.13, ZF - 3.2, ZF + 3.2), '#dedad0'); Pm(cassa(XF - 1.3, XF, 0.9, 1.26, ZF - 2.5, ZF + 2.5), '#e4e0d6');
  }

  // ---------- il fianco sul campo ----------
  for (const x of [12, 23.05, 34.35]) { M(cassa(x - 0.75, x + 0.75, Y0, 16.6, ZS - 0.7, ZS), '#fbf4ee', umido); P(prisma([[ZS - 0.75, 16.6], [ZS, 16.6], [ZS, 17.8]], x - 0.8, x + 0.8, zy), ZOCCOLO); }
  for (const x of [12, 23.05, 34.35, 45.6, 56.9]) for (const [z0, z1] of [[NS - 0.22, NS], [NN, NN + 0.22]]) M(cassa(x - 0.4, x + 0.4, YA2 - 0.2, YN - 0.45, z0, z1), '#fbf4ee');
  for (const x of [4.6, 8, 15.8, 19.2, 36.3, 39.3]) finestra('alta', x, 7.4, ZS, Math.PI, 1.25, 9.3);
  for (const x of [6.3, 17.5, 28.7, 40, 51.2, 61.2]) { finestra('bassa', x, 22.4, NS, Math.PI, 1.5, 4); finestra('bassa', x, 22.4, NN, 0, 1.5, 4); }
  // la porta del fianco, con la lunetta scolpita, e il tondo sopra
  {
    const xp = 28.7, kP = 0.75;
    P(prisma(mostraOgiva(xp, Y0, 2.2, 1.45, 4.6, 5, kP), ZS, ZS - 0.3, xy)); T(cassa(xp - 1.45, xp + 1.45, Y0, 4.5, ZS - 0.06, ZS + 0.05), LEGNO);
    P(cassa(xp - 1.5, xp + 1.5, 4.4, 4.75, ZS - 0.16, ZS)); P(faccia(ogiva(xp, 4.5, 1.45, 4.6, 5, kP), ZS - 0.07, xy, -1), '#d6cebd');
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) Tm(cassa(xp - 1.33 + k * 0.69, xp - 0.74 + k * 0.69, 1.35 + j * 1.02, 2.2 + j * 1.02, ZS - 0.1, ZS - 0.055), '#6d4a30');
    for (const s of [-1, 1]) { P(cassa(xp + s * 2.3, xp + s * 2.75, Y0, 8.2, ZS - 0.3, ZS)); P(giro([[0.36, 8.2], [0.04, 9.4], [0, 9.4]], 4, xp + s * 2.52, ZS - 0.15, { da: Math.PI / 4 })); }
    P(prisma(cerchio(xp, 12.9, 1.4, 20), ZS, ZS - 0.18, xy, [cerchio(xp, 12.9, 1, 20)])); V(faccia(cerchio(xp, 12.9, 1, 20), ZS - 0.03, xy, -1));
  }
  // la cappella di San Pietro: i due contrafforti e le finestre
  for (const [x0, x1, z] of [[41, 42.3, -23.7], [51.1, 52.4, -23.8]]) { M(cassa(x0, x1, Y0, 11.2, z, -22.9), '#f8efe8', umido); P(prisma([[z - 0.05, 11.2], [-22.9, 11.2], [-22.9, 12.2]], x0 - 0.04, x1 + 0.04, zy), ZOCCOLO); }
  for (const x of [44.9, 48.5, 55.6]) finestra('alta', x, 4.4, -22.9, Math.PI, 1.1, 6.9);
  finestra('alta', 41.7, 4.4, -19, -Math.PI / 2, 1.1, 6.9);
  P(cassa(41.6, 59, 12.15, 12.55, -23.15, ZS), ISTRIA); fila([42.4, -22.9], [58.7, -22.9], [50, 0], 11.7);

  // ---------- il transetto ----------
  // la testata sul campo, fra il campanile e la cappella Corner: la porta e il finestrone
  P(prisma(mostraOgiva(71.8, Y0, 1.7, 1.15, 3.7, 5, 0.75), ZTS, ZTS - 0.28, xy)); T(cassa(70.65, 72.95, Y0, 5.2, ZTS - 0.06, ZTS + 0.05), LEGNO);
  for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) Tm(cassa(70.78 + k * 1.07, 71.75 + k * 1.07, 1.3 + j * 0.8, 1.95 + j * 0.8, ZTS - 0.1, ZTS - 0.055), '#6d4a30');
  finestra('alta', 71.8, 9.6, ZTS, Math.PI, 2.2, 13); finestra('alta', 72, 17.6, ZTN, 0, 2.2, 8.6);
  for (const [z, verso] of [[ZTS, Math.PI], [ZTN, 0]]) { const s = verso ? -1 : 1; P(prisma(cerchio(XTC, 29.1, 1.05, 16), z, z + s * 0.16, xy, [cerchio(XTC, 29.1, 0.7, 16)])); V(faccia(cerchio(XTC, 29.1, 0.7, 16), z + s * 0.03, xy, s)); }
  finestra('bassa', XT0, 19.6, 19.4, -Math.PI / 2, 1.4, 5.4);
  for (const z of [-17.2, -11.4, 13.2, 18.8]) finestra('bassa', XT1, 21.4, z, Math.PI / 2, 1.2, 4.3);
  for (const [x, z] of [[XT0, ZTS], [XT1, ZTS], [XT0, ZTN], [XT1, ZTN]]) M(cassa(x - 0.55, x + 0.55, 18, YN - 0.45, z - 0.3 * Math.sign(z), z + 0.55 * Math.sign(z)), '#fbf4ee');

  // ---------- il coro e le cappelle ----------
  {
    const dentro = [93, ZA];
    M(cassa(91.4, 94.6, Y0, 21.5, -8.3, -6.9), '#fbf4ee', umido); M(cassa(91.1, 94.3, Y0, 21.5, 8.9, 10.2), '#fbf4ee', umido);
    P(prisma([[-8.35, 21.5], [-6.9, 21.5], [-6.9, 23.2]], 91.35, 94.65, zy), ZOCCOLO); P(prisma([[10.25, 21.5], [8.9, 21.5], [8.9, 23.2]], 91.05, 94.35, zy), ZOCCOLO);
    for (let i = 0; i < 6; i++) {
      const t = tratto(ABSIDE[i], ABSIDE[i + 1], dentro);
      finestraSul('alta', t, 5, 1.45, 9.4); finestraSul('alta', t, 15.9, 1.45, 8.3);
      fasciaSul(t, 14.75, 15.25, 0.14); fasciaSul(t, YN - 0.45, YN + 0.02, 0.28); fasciaSul(t, Y0, 2.1, 0.12, ZOCCOLO);
      fila(ABSIDE[i], ABSIDE[i + 1], dentro, YN - 0.95, 0.75);
      if (i > 0) sperone(ABSIDE[i], ABSIDE[i - 1], ABSIDE[i + 1], dentro, Y0, 24.6);
    }
    for (const z of [-6.9, 8.9]) { const s = Math.sign(z); P(cassa(XT1, 94.5, YN - 0.45, YN + 0.02, z, z + s * 0.28)); fila([89.5, z], [94.4, z], dentro, YN - 0.95, 0.75); }
  }
  for (const [Z, dentro] of [[CAPPELLE_S, [84, -14]], [CAPPELLE_N, [84, 16]]]) for (let i = 0; i < 6; i++) {
    const t = tratto(Z[i], Z[i + 1], dentro), larga = Math.min(0.95, t.l - 0.75);
    finestraSul('alta', t, 4.6, larga, 4.7); finestraSul('alta', t, 10.3, larga, 4.7);
    fasciaSul(t, 9.55, 9.9, 0.12); fasciaSul(t, YC - 0.4, YC + 0.3, 0.26); fasciaSul(t, Y0, 2.1, 0.1, ZOCCOLO);
    if (i > 0) sperone(Z[i], Z[i - 1], Z[i + 1], dentro, Y0, 14.6, 0.55, 0.5);
  }
  M(cassa(86.8, 88.1, Y0, 14.6, -23.3, -21.9), '#fbf4ee', umido);
  // la cappella Corner
  {
    const dentro = [82, -26.6];
    for (const [x0, x1, z0, z1] of [[74.9, 76.4, -30.9, -30.2], [81.5, 82.9, -30.85, -30.2], [84.9, 85.9, -30.75, -30.1]]) { M(cassa(x0, x1, Y0, 13, z0, z1), '#f8efe8', umido); P(prisma([[z0 - 0.04, 13], [z1, 13], [z1, 14]], x0 - 0.04, x1 + 0.04, zy), ZOCCOLO); }
    for (const x of [79, 84]) finestra('alta', x, 4.4, -30.3, Math.PI, 1.05, 8.4);
    finestra('alta', 75.5, 4.4, -26.6, -Math.PI / 2, 1.05, 8.4);
    for (let i = 2; i < 4; i++) { const t = tratto(CORNER[i], CORNER[i + 1], dentro); finestraSul('alta', t, 4.4, 1, 8.4); sperone(CORNER[i + 1], CORNER[i], CORNER[i + 2], dentro, Y0, 13, 0.55, 0.5); }
    for (let i = 1; i < 5; i++) fasciaSul(tratto(CORNER[i], CORNER[i + 1], dentro), 14.1, 14.55, 0.26);
    P(cassa(75.22, 75.5, 14.1, 14.55, -30.5, -22.9));
  }
  // la sagrestia e la sua abside
  {
    const dentro = [92, 28.6];
    for (const x of [69, 74.5, 79.5]) finestra('alta', x, 4.8, 33.5, 0, 1.1, 6.6);
    for (let i = 1; i < 4; i++) { const t = tratto(SAGRESTIA[i], SAGRESTIA[i + 1], dentro); finestraSul('alta', t, 4.4, 0.95, 6.8); sperone(SAGRESTIA[i], SAGRESTIA[i - 1], SAGRESTIA[i + 1], dentro, Y0, 11.2, 0.55, 0.5); }
    sperone(SAGRESTIA[4], SAGRESTIA[3], SAGRESTIA[5], dentro, Y0, 11.2, 0.55, 0.5);
    for (let i = 0; i < 5; i++) fasciaSul(tratto(SAGRESTIA[i], SAGRESTIA[i + 1], dentro), 12.1, 12.55, 0.26);
    P(cassa(64.8, 89.4, 12.6, 13.05, 33.5, 33.78));
  }

  // ---------- il campanile ----------
  {
    const alghe = (x, y) => 0.84 + 0.16 * limita((y - Y0) / 2.5);
    P(cassa(KX - HK - 0.15, KX + HK + 0.15, Y0, 3, KZ - HK - 0.15, KZ + HK + 0.15), '#e6e1d6', alghe); P(cassa(KX - HK - 0.05, KX + HK + 0.05, 3, YK0, KZ - HK - 0.05, KZ + HK + 0.05));
    M(cassa(KX - HK + 0.25, KX + HK - 0.25, YK0, YK1, KZ - HK + 0.25, KZ + HK - 0.25), '#fdf5ef');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(cassa(KX + sx * (HK - 1.3), KX + sx * HK, YK0, YK1, KZ + sz * (HK - 1.3), KZ + sz * HK), '#fdf5ef');
    // le facce del fusto: la lesena di mezzo e i due archi ciechi in cima; le feritoie; la cella con la trifora
    const yb = YK1 - 3.3, mA = 1.45, sotto = [...archiAcuti(-1.9, mA, yb, 4).reverse(), ...archiAcuti(1.9, mA, yb, 4).reverse()];
    for (let k = 0; k < 4; k++) {
      const gira = g => g.rotateY(k * Math.PI / 2).translate(KX, 0, KZ);
      M(gira(prisma([...sotto, [3.35, YK1], [-3.35, YK1]], HK - 0.25, HK, xy)), '#fdf5ef'); M(gira(cassa(-0.45, 0.45, YK0, yb + 0.1, HK - 0.25, HK)), '#fdf5ef');
      for (const [x, y] of [[-1.9, 12], [1.9, 20], [-1.9, 28], [1.9, 36]]) Tm(gira(cassa(x - 0.2, x + 0.2, y, y + 1.7, HK - 0.27, HK - 0.2)), BUIO);
      M(gira(prisma([[-3.25, YB0], [3.25, YB0], [3.25, YB1], [-3.25, YB1]], HK - 0.75, HK - 0.2, xy, [-2.05, 0, 2.05].map(x => ogiva(x, YB0 + 1.3, 0.8, YB0 + 5, 4, 0.75)))), '#fdf5ef');
      for (const x of [-2.05, 0, 2.05]) P(gira(prisma(mostraOgiva(x, YB0 + 1.3, 0.97, 0.8, YB0 + 5, 4, 0.75), HK - 0.2, HK - 0.1, xy, [], { sotto: false })));
      P(gira(cassa(-2.95, 2.95, YB0, YB0 + 1.3, HK - 0.8, HK - 0.13)), ZOCCOLO);
      for (const x of [-1.025, 1.025]) { const [a, b] = attorno(KX, KZ, x, HK - 0.14, k * Math.PI / 2); pose.colonnina.push(posto(posa(a, YB0 + 1.3, b, 0, 2.3, 3.7, 2.3))); }
      for (const y of [YK1, YB1]) for (let j = 0; j < 9; j++) { const [a, b] = attorno(KX, KZ, (j - 4) * (HK - 0.4) / 4, HK, k * Math.PI / 2); dado(a, y - 0.52, b, k * Math.PI / 2, 0.42, 0.52, 0.24); }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      M(cassa(KX + sx * (HK - 1.5), KX + sx * (HK - 0.1), YB0, YB1, KZ + sz * (HK - 1.5), KZ + sz * (HK - 0.1)), '#fdf5ef');
      P(cassa(KX + sx * (HK - 0.95), KX + sx * (HK + 0.15), YD0, YD0 + 1.1, KZ + sz * (HK - 0.95), KZ + sz * (HK + 0.15))); P(giro([[0.7, YD0 + 1.1], [0.06, YD0 + 3], [0, YD0 + 3]], 4, KX + sx * (HK - 0.4), KZ + sz * (HK - 0.4), { da: Math.PI / 4 }));
    }
    // le cornici di pietra, il solaio della cella, le campane
    for (const [y0, y1, m] of [[YK1, YK1 + 0.5, HK + 0.22], [YK1 + 0.5, YB0, HK + 0.4], [YB1, YB1 + 0.55, HK + 0.25], [YB1 + 0.55, YD0, HK + 0.48]]) P(cassa(KX - m, KX + m, y0, y1, KZ - m, KZ + m));
    T(cassa(KX - 3.2, KX + 3.2, YB0 + 5.4, YB0 + 5.65, KZ - 0.14, KZ + 0.14), LEGNO);
    for (const [dx, k] of [[0, 1.9], [-2, 1.25], [2, 1.25]]) T(giro([[0.5, 0], [0.46, 0.08], [0.36, 0.3], [0.3, 0.6], [0.24, 0.75], [0.1, 0.82], [0, 0.84]], 8, 0, 0, { liscio: true }).scale(k, k, k).translate(KX + dx, YB0 + 5.4 - 0.84 * k, KZ), BRONZO);
    // il tamburo ottagonale con le sue otto finestre cieche, la cornice, il tetto basso e la croce
    const RD = 3.7 / Math.cos(Math.PI / 8);
    M(giro([[RD, YD0], [RD, YD1]], 8, KX, KZ, { da: Math.PI / 8, passo: 3 }), '#fdf5ef');
    P(giro([[RD + 0.12, YD0], [RD + 0.12, YD0 + 0.5], [RD, YD0 + 0.5]], 8, KX, KZ, { da: Math.PI / 8, passo: 3.6 }), ZOCCOLO);
    P(giro([[RD, YD1 - 0.2], [RD + 0.25, YD1], [RD + 0.25, YD1 + 0.35], [RD + 0.5, YD1 + 0.45], [RD + 0.5, YD1 + 0.75], [RD - 0.4, YD1 + 0.75]], 8, KX, KZ, { da: Math.PI / 8, passo: 3.6 }));
    for (let k = 0; k < 8; k++) { const f = k * Math.PI / 4; finestra('bassa', KX + 3.7 * Math.sin(f), YD0 + 1.3, KZ + 3.7 * Math.cos(f), f, 1.3, 4.3); }
    R.coppi.metti(giro([[RD + 0.55, YD1 + 0.7], [0.25, YD1 + 4]], 8, KX, KZ, { da: Math.PI / 8, passo: 3 }));
    P(giro([[0.3, YD1 + 3.9], [0.3, YD1 + 4.2], [0.12, YD1 + 4.4]], 6, KX, KZ)); P(giro(sfera(0.32, YD1 + 4.7, 5), 8, KX, KZ, { liscio: true }));
    T(cassa(KX - 0.05, KX + 0.05, YD1 + 5, YD1 + 6.5, KZ - 0.05, KZ + 0.05), FERRO); T(cassa(KX - 0.45, KX + 0.45, YD1 + 5.85, YD1 + 5.95, KZ - 0.05, KZ + 0.05), FERRO);
  }

  // ---------- le vere da pozzo: quella del campo sulla sua pedana a otto lati, e le due dei chiostri del convento ----------
  {
    const qui = (x, z) => [(x - FO[0]) * FU[0] + (z - FO[1]) * FU[1], -(x - FO[0]) * FU[1] + (z - FO[1]) * FU[0]];
    const vera = (x, z, pedana) => {
      P(giro([[pedana, Y0], [pedana, 1.16], [pedana - 0.36, 1.16], [pedana - 0.36, 1.32], [pedana - 0.72, 1.32], [pedana - 0.72, 1.48], [0, 1.48]], 8, x, z, { da: Math.PI / 8 }), '#e2ded3');
      P(giro([[0.68, 1.48], [0.72, 1.6], [0.61, 1.74], [0.57, 2.18], [0.68, 2.42], [0.82, 2.5], [0.82, 2.62], [0.6, 2.62]], 12, x, z, { liscio: true })); T(giro([[0.6, 2.6], [0, 2.68]], 12, x, z), FERRO);
    };
    vera(POZZO[0], POZZO[1], 2.1); for (const [x, z] of POZZI_DEI_CHIOSTRI) vera(...qui(x, z), 1.8);
  }

  // ---------- il giardinetto fra l'abside maggiore e quella della sagrestia: il cordolo di pietra e la cancellata sul campo ----------
  Pm(cassa(95.84, 96.16, Y0, 1.32, 8.3, 25.6), ZOCCOLO);
  for (const y of [1.56, 2.5]) Tm(cassa(95.975, 96.025, y, y + 0.05, 8.3, 25.6), FERRO);
  for (let z = 8.56; z < 25.6; z += 0.52) Tm(cassa(95.984, 96.016, 1.32, 2.72, z - 0.016, z + 0.016), FERRO);

  // ======================================================================================================================
  // LA SCUOLA GRANDE DI SAN ROCCO
  // ======================================================================================================================
  TELAIO = telaioDi(SO, SU);
  {
    const YG = S_TOP + 0.3, YH = S_COLMO;
    // il corpo: la sala lunga, l'ala della scala sulla facciata, il corpo di dietro
    P(cassa(-1.3, 18, -1.5, S_TOP, PZ, -0.3), INTONACO, umido); P(cassa(-1.3, 18, P_SOFFITTO, S_TOP, -45.5, PZ), INTONACO); P(prisma([[18, -0.3], [30.5, -0.3], [29.1, -15], [18, -15]], Y0, S_TOP, pianta), INTONACO, umido);
    P(cassa(18, 33.3, Y0, 17, -34.3, -20.3), INTONACO, umido);
    // i tetti a padiglione
    K([[18.3, YG, 0.1], [18.3, YG, -45.8], [8.35, YH, -35.85], [8.35, YH, -9.85]]); K([[-1.6, YG, -45.8], [-1.6, YG, 0.1], [8.35, YH, -9.85], [8.35, YH, -35.85]]);
    K([[-1.6, YG, 0.1], [18.3, YG, 0.1], [8.35, YH, -9.85]]); K([[18.3, YG, -45.8], [-1.6, YG, -45.8], [8.35, YH, -35.85]]);
    K([[18.3, YG, 0.1], [30.8, YG, 0.1], [24.3, 25, -7.6], [12, 25, -7.6]]); K([[29.4, YG, -15.3], [18.3, YG, -15.3], [12, 25, -7.6], [24.3, 25, -7.6]]); K([[30.8, YG, 0.1], [29.4, YG, -15.3], [24.3, 25, -7.6]]);
    K([[33.6, 17, -20], [18, 17, -20], [18, 19.6, -27.3], [27, 19.6, -27.3]]); K([[18, 17, -34.6], [33.6, 17, -34.6], [27, 19.6, -27.3], [18, 19.6, -27.3]]); K([[33.6, 17, -34.6], [33.6, 17, -20], [27, 19.6, -27.3]]);
    // i fianchi più semplici: lo zoccolo, il marcapiano, il cornicione, due file di finestre centinate
    P(cassa(-1.42, 18.12, -1.5, 2.4, PZ + 0.02, -0.3), ZOCCOLO, (x, y) => (y < 0.3 ? [0.5, 0.56, 0.46] : y < 1.2 ? [0.84, 0.86, 0.8] : 1)); P(cassa(-1.45, 18.15, S_C1 - 0.4, S_C1, -45.65, -0.3)); P(cassa(-1.6, 18.3, S_C2 - 0.3, S_TOP + 0.32, -45.8, -0.3));
    P(prisma([[18, -0.3], [30.62, -0.3], [29.22, -15.12], [18, -15.12]], S_C2 - 0.3, S_TOP + 0.32, pianta)); P(cassa(17.9, 33.5, 16.6, 17.05, -34.5, -20.1));
    for (const y of [4.6, 13.6]) {
      for (const z of [-5, -11.6, -18.2, -24.8, -31.4, -38, -43.2]) if (y > P_SOFFITTO || z > PZ + 1) centinata(-1.3, y, z, -Math.PI / 2, 1.5, 1.45); /* non nell'arco di testa del portico */
      centinata(18, y, -40, Math.PI / 2, 1.4, 1.4); for (const x of [21, 26]) centinata(x, y, -15, Math.PI, 1.4, 1.4);
    }
    for (const y of [4.4, 10.6]) { for (const z of [-24, -30.6]) centinata(33.3, y, z, Math.PI / 2, 1.3, 1.3); for (const x of [22, 28.5]) centinata(x, y, -20.3, 0, 1.3, 1.3); }
    fila([-1.3, -44.8], [-1.3, -1], [8, -20], S_C2 - 0.85, 0.7, 0.3, 0.5, 0.22); fila([-1.3, -45.5], [18, -45.5], [8, -20], S_C2 - 0.85, 0.7, 0.3, 0.5, 0.22);

    // ---------- il portico sul rio ----------
    // Dal vero: pilastri alti di pietra d'Istria lungo l'acqua, archi a tutto sesto fra l'uno e l'altro e alle due teste, il muro di fondo
    // d'intonaco rosso sopra uno zoccolo di mattoni, con le finestre a grata. Il ponte de la Scuola arriva nella prima campata.
    // Sopra, dal soffitto in su, continua la facciata di dietro (più sotto)
    {
      const r = (PILASTRI[1] - PILASTRI[0]) / 2 - P_MEZZO, colmo = P_IMPOSTA + r, arco = (c, rr, yi, n = 14) => Array.from({ length: n + 1 }, (_, i) => [c - rr * Math.cos(Math.PI * i / n), yi + rr * Math.sin(Math.PI * i / n)]);
      // la riva su cui posa, il pavimento di masegni, il fondo: mattoni sotto, intonaco rosso sopra, una fascia di pietra fra i due
      P(cassa(-1.42, 18.12, -1.5, 1, -45.62, PZ + 0.02), ZOCCOLO, (x, y) => (y < 0.3 ? [0.5, 0.56, 0.46] : y < 0.9 ? [0.84, 0.86, 0.8] : 1));
      T(cassa(-1.3, 18, 1, 1.03, -45.5, PZ), '#a3a19b');
      M(cassa(-1.3, 18, 1, 2.5, PZ - 0.07, PZ + 0.02), '#f2e6dc', umido); T(cassa(-1.3, 18, 2.5, P_SOFFITTO, PZ - 0.04, PZ + 0.02), '#c97a5e', (x, y) => 0.86 + 0.14 * limita((y - 2.5) / 3));
      P(cassa(-1.3, 18, 2.44, 2.56, PZ - 0.1, PZ));
      // i pilastri: il dado, il fusto, la cornice dell'imposta
      for (const c of PILASTRI) { P(cassa(c - P_MEZZO - 0.1, c + P_MEZZO + 0.1, 1, 1.7, -45.76, -44.5), ZOCCOLO); P(cassa(c - P_MEZZO, c + P_MEZZO, 1.7, P_IMPOSTA, -45.66, -44.6)); P(cassa(c - P_MEZZO - 0.09, c + P_MEZZO + 0.09, P_IMPOSTA - 0.34, P_IMPOSTA, -45.75, -44.51)); }
      // gli archi sul rio: un muro solo, dall'imposta al soffitto, coi tre archi ritagliati
      { const giro = [[-1.3, P_SOFFITTO], [-1.3, P_IMPOSTA]]; for (let k = 0; k + 1 < PILASTRI.length; k++) giro.push(...arco((PILASTRI[k] + PILASTRI[k + 1]) / 2, r, P_IMPOSTA)); giro.push([18, P_IMPOSTA], [18, P_SOFFITTO]);
        P(prisma(giro, -45.66, -44.7, xy)); }
      // le due teste: l'arco verso la calle di fianco e quello verso la corte di ponente, fra il pilastro d'angolo e la lesena del muro di fondo
      for (const [x0, x1] of [[-1.3, -0.4], [17.1, 18]]) {
        P(cassa(x0, x1, 1, colmo - 1.3, PZ - 0.3, PZ + 0.02)); P(cassa(x0 - 0.04, x1 + 0.04, colmo - 1.6, colmo - 1.3, PZ - 0.38, PZ)); P(cassa(x0, x1, P_IMPOSTA, colmo - 1.3, -45.5, -44.6)); P(cassa(x0 - 0.04, x1 + 0.04, colmo - 1.6, colmo - 1.3, -45.5, -44.52));
        P(prisma([[-45.5, P_SOFFITTO], [-45.5, colmo - 1.3], ...arco(-43.3, 1.3, colmo - 1.3, 10), [PZ, colmo - 1.3], [PZ, P_SOFFITTO]], x0, x1, zy));
      }
      // le finestre a grata del fondo, due per campata, e i peducci sotto il soffitto
      for (let k = 0; k + 1 < PILASTRI.length; k++) for (const d of [-1.5, 1.5]) { const c = (PILASTRI[k] + PILASTRI[k + 1]) / 2 + d; centinata(c, 3.2, PZ - 0.04, Math.PI, 1.7, 1.2); T(cassa(c - 0.8, c + 0.8, 3.25, 6.3, PZ - 0.16, PZ - 0.12), FERRO, (x, y) => ((Math.round(x * 5) + Math.round(y * 5)) % 2 ? 1 : 0.7)); }
      for (const c of PILASTRI) dado(c, colmo, PZ - 0.04, Math.PI, 0.5, 0.7, 0.45);
    }

    // ---------- la facciata di pietra d'Istria ----------
    P(cassa(-1.3, 30.5, Y0, S_TOP, -0.5, 0), FONDO, umido); P(cassa(-1.4, 30.6, Y0, 1.6, 0, 0.3), ZOCCOLO, umido);
    // le due trabeazioni che corrono sul muro, e il coronamento
    P(cassa(-1.3, 30.5, S_ARCH, 10.4, 0, 0.22)); P(cassa(-1.3, 30.5, 10.4, 10.95, 0, 0.16), '#f1ede3'); P(cassa(-1.35, 30.55, 10.95, S_C1, 0, 0.5));
    P(cassa(-1.3, 30.5, S_A2, 19.3, 0, 0.22)); P(cassa(-1.3, 30.5, 19.3, 20.3, 0, 0.16), '#f1ede3'); P(cassa(-1.35, 30.55, 20.3, 20.7, 0, 0.3)); P(cassa(-1.4, 30.6, 20.7, 21, 0, 0.55)); P(cassa(-1.5, 30.7, 21, S_C2, 0, 0.8));
    P(cassa(-1.5, 30.7, S_C2, S_TOP + 0.32, -0.6, 0.15), '#f1ede3');
    // il parapetto dell'ordine di sopra, fra i piedistalli
    P(cassa(-1.3, 30.5, S_C1, 12.75, 0, 0.14), '#f1ede3'); P(cassa(-1.3, 30.5, 12.75, S_P2, 0, 0.26));
    for (let x = -1.1; x < 30.4; x += 0.5) { dado(x, 20.44, 0.3, 0, 0.22, 0.24, 0.2); dado(x, 10.74, 0.16, 0, 0.22, 0.2, 0.3); }
    // le sei colonne dei due ordini: piedistalli, colonne, risalti della trabeazione
    COLONNE.forEach(([x, sp], i) => {
      const pannello = i % 2 ? SERPENTINO : PORFIDO;
      P(cassa(x - 0.72, x + 0.72, 1, 1.4, 0, sp + 0.07)); P(cassa(x - 0.62, x + 0.62, 1.4, 3.4, 0, sp - 0.03), '#f4f0e6'); P(cassa(x - 0.72, x + 0.72, 3.4, 3.7, 0, sp + 0.07));
      Tm(cassa(x - 0.36, x + 0.36, 1.75, 3.05, sp - 0.04, sp - 0.01), pannello);
      pose.colonna.push(posto(posa(x, 3.7, sp - 0.55, 0, 1, 6.05 / 6, 1)));
      P(cassa(x - 0.55, x + 0.55, S_ARCH, 10.4, 0, sp - 0.05)); P(cassa(x - 0.52, x + 0.52, 10.4, 10.95, 0, sp - 0.1), '#f1ede3'); P(cassa(x - 0.8, x + 0.8, 10.95, S_C1, 0, sp + 0.25));
      P(cassa(x - 0.6, x + 0.6, S_C1, 12.75, 0, sp - 0.05), '#f4f0e6'); P(cassa(x - 0.68, x + 0.68, 12.75, S_P2, 0, sp + 0.03));
      Tm(cassa(x - 0.34, x + 0.34, 11.65, 12.5, sp - 0.06, sp - 0.03), i % 2 ? PORFIDO : SERPENTINO);
      pose.colonna.push(posto(posa(x, S_P2, sp - 0.55, 0, 0.92, 5.6 / 6, 0.92)));
      P(cassa(x - 0.52, x + 0.52, S_A2, 19.3, 0, sp - 0.07)); P(cassa(x - 0.5, x + 0.5, 19.3, 20.3, 0, sp - 0.12), '#f1ede3');
      P(cassa(x - 0.6, x + 0.6, 20.3, 20.7, 0, sp + 0.03)); P(cassa(x - 0.72, x + 0.72, 20.7, 21, 0, sp + 0.25)); P(cassa(x - 0.88, x + 0.88, 21, S_C2, 0, sp + 0.5));
    });
    // un tondo di marmo sul muro
    const tondo = (x, y, r, colore) => { Tm(prisma(cerchio(x, y, r, 12), 0, 0.04, xy, [], { sotto: false }), colore); Pm(prisma(cerchio(x, y, r + 0.09, 12), 0, 0.03, xy, [cerchio(x, y, r, 12)], { sotto: false })); };
    // la bifora del piano terreno: l'arco grande, i due archi minori con la colonnina e l'occhio nel timpano
    const biforaGrande = c => {
      const y0 = 4.3, yI = 7.2;
      P(prisma(sagomaMostra(c, y0, 1.78, 1.42, yI, 10), 0, 0.24, xy, [], { sotto: false })); P(cassa(c - 1.98, c + 1.98, y0 - 0.32, y0, 0, 0.36)); V(faccia(sagomaArco(c, y0, 1.42, yI, 10), 0.04, xy));
      for (const s of [-1, 1]) { P(prisma(sagomaMostra(c + s * 0.71, y0, 0.71, 0.55, 6.55, 6), 0.04, 0.15, xy, [], { sotto: false })); pose.colonnina.push(posto(posa(c + s * 1.6, y0, 0.3, 0, 2.3, yI - y0, 2.3))); tondo(c + s * 1.98, 9.05, 0.27, s > 0 ? PORFIDO : SERPENTINO); }
      P(prisma(cerchio(c, 7.82, 0.5, 12), 0.04, 0.15, xy, [cerchio(c, 7.82, 0.32, 12)], { sotto: false })); pose.colonnina.push(posto(posa(c, y0, 0.14, 0, 2, 6.55 - y0, 2)));
      P(cassa(c - 0.3, c + 0.3, 8.98, 9.72, 0, 0.3));
    };
    // il portale: l'arco, le due colonne sui piedistalli, la trabeazione e il timpano
    const portale = (c, m, alto, d) => {
      const yE = alto + m + 0.55;
      P(prisma(sagomaMostra(c, 1, m + 0.38, m, alto, 10), 0, 0.3, xy, [], { sotto: false })); T(cassa(c - m, c + m, 1, alto, 0.02, 0.07), LEGNO); V(faccia(mezzoDisco(c, alto, m, 10), 0.05, xy)); P(cassa(c - m, c + m, alto - 0.1, alto + 0.12, 0.02, 0.16));
      for (const s of [-1, 1]) { P(cassa(c + s * d - 0.3, c + s * d + 0.3, 1, 2.3, 0, 0.62)); pose.colonnina.push(posto(posa(c + s * d, 2.3, 0.34, 0, 2.9, yE - 2.3, 2.9))); for (let j = 0; j < 3; j++) Tm(cassa(c + s * (m * 0.5) - m * 0.36, c + s * (m * 0.5) + m * 0.36, 1.5 + j * (alto - 1.6) / 3, 1.2 + (j + 1) * (alto - 1.6) / 3, 0.07, 0.1), '#6d4a30'); }
      P(cassa(c - d - 0.42, c + d + 0.42, yE, yE + 0.55, 0, 0.72)); P(prisma([[c - d - 0.6, yE + 0.55], [c + d + 0.6, yE + 0.55], [c, yE + 1.7]], 0, 0.78, xy));
      Pm(cassa(c - d - 0.7, c + d + 0.7, 0.9, 1.15, 0, 1.5), '#dedad0'); Pm(cassa(c - d - 0.3, c + d + 0.3, 0.9, 1.3, 0, 1), '#e4e0d6');
    };
    // la bifora del piano nobile col suo timpano
    const biforaTimpano = (c, k) => {
      const y0 = 13.45, yI = 15.75;
      P(prisma([[c - 1.5, y0], [c + 1.5, y0], [c + 1.5, 16.7], [c - 1.5, 16.7]], 0, 0.17, xy, [-0.68, 0.68].map(d => sagomaArco(c + d, y0 + 0.25, 0.5, yI, 8)), { sotto: false })); V(cassa(c - 1.3, c + 1.3, y0 + 0.2, 16.4, 0.02, 0.05));
      P(cassa(c - 1.85, c + 1.85, y0 - 0.3, y0, 0, 0.42));
      for (const d of [-1.64, 0, 1.64]) pose.colonnina.push(posto(posa(c + d, y0, d ? 0.3 : 0.26, 0, d ? 2.3 : 1.9, 16.7 - y0, d ? 2.3 : 1.9)));
      P(cassa(c - 1.9, c + 1.9, 16.7, 17.15, 0, 0.5)); P(prisma([[c - 2.05, 17.15], [c + 2.05, 17.15], [c, 18.2]], 0, 0.56, xy)); Tm(prisma([[c - 1.25, 17.3], [c + 1.25, 17.3], [c, 17.92]], 0.56, 0.58, xy, [], { sotto: false }), k % 2 ? PORFIDO : SERPENTINO);
      for (const s of [-1, 1]) tondo(c + s * 2.2, 15.1, 0.22, (k + (s > 0 ? 1 : 0)) % 2 ? SERPENTINO : PORFIDO);
    };
    CAMPATE.forEach((c, k) => {
      if (k === 1) portale(c, 1.25, 5.2, 2.2); else if (k === 3) portale(c, 1, 4.9, 1.8); else biforaGrande(c);
      biforaTimpano(c, k);
      Tm(cassa(c - 1.7, c + 1.7, 10.45, 10.69, 0.16, 0.18), k % 2 ? SERPENTINO : PORFIDO); Tm(cassa(c - 1.7, c + 1.7, 19.5, 20.1, 0.16, 0.18), k % 2 ? PORFIDO : SERPENTINO);
    });

    // ---------- la facciata di dietro, sul rio: sopra il portico la pietra d'Istria e tre bifore al piano nobile ----------
    // (qui x corre lungo il muro da ponente a levante e z esce verso l'acqua)
    TELAIO = telaioDi(SO, SU).multiply(new THREE.Matrix4().makeTranslation(18, 0, -45.66)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    P(cassa(-0.12, 19.42, P_SOFFITTO, S_C2 - 0.3, -0.16, 0), FONDO); P(cassa(-0.16, 19.46, -1.5, 1, -0.1, 0), ZOCCOLO, (x, y) => (y < 0.3 ? [0.5, 0.56, 0.46] : y < 0.9 ? [0.84, 0.86, 0.8] : 1));
    P(cassa(-0.12, 19.42, S_ARCH, 10.4, 0, 0.2)); P(cassa(-0.12, 19.42, 10.4, 10.95, 0, 0.14), '#f1ede3'); P(cassa(-0.16, 19.46, 10.95, S_C1, 0, 0.42));
    P(cassa(-0.12, 19.42, S_C1, 12.75, 0, 0.12), '#f1ede3'); P(cassa(-0.12, 19.42, 12.75, S_P2, 0, 0.22));
    P(cassa(-0.12, 19.42, S_A2, 19.3, 0, 0.2)); P(cassa(-0.12, 19.42, 19.3, 20.3, 0, 0.14), '#f1ede3');
    for (const x of [0.4, 6.78, 12.52, 18.9]) { P(cassa(x - 0.36, x + 0.36, P_SOFFITTO, S_ARCH, 0, 0.16), '#f4f0e6'); P(cassa(x - 0.34, x + 0.34, S_P2, S_A2, 0, 0.14), '#f4f0e6'); }
    [3.9, 9.65, 15.4].forEach((c, k) => {
      biforaTimpano(c, k); Tm(cassa(c - 1.7, c + 1.7, 10.45, 10.69, 0.14, 0.16), k % 2 ? SERPENTINO : PORFIDO);
    });
  }

  // ---------- i lampioni dei due campi (metri di mondo) ----------
  TELAIO = null;
  for (const [x, z] of LAMPIONI) pose.lampione.push(posa(x, 1, z));

  // ---------- le mesh ----------
  const mesh = (nome, racc, materiale, dove = gruppo, ombra = true) => { const g = racc.fondi(); if (!g) return null; const m = new THREE.Mesh(g, materiale); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  const ripeti = (nome, geometria, materiale, lista, dove = gruppo, ombra = true) => { if (!lista.length) return null; const m = new THREE.InstancedMesh(geometria, materiale, lista.length); lista.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.name = nome; m.castShadow = ombra; m.receiveShadow = true; dove.add(m); return m; };
  mesh('muri di mattoni', R.mattone, mat.mattone); mesh('pietra d\'Istria', R.pietra, mat.pietra); mesh('tetti di coppi', R.coppi, mat.coppi); mesh('legni, ombre e bronzi', R.tinte, mat.tinte); mesh('vetri', R.vetro, mat.vetro, gruppo, false);
  for (const k of ['alta', 'bassa', 'centinata']) { ripeti(`finestre (${k}), mostre`, unita[k].mostra, mat.pietra, pose[k]); ripeti(`finestre (${k}), vetri`, unita[k].vetro, mat.vetro, pose[k], gruppo, false); }
  ripeti('colonne della Scuola', unita.colonna, mat.pietra, pose.colonna); ripeti('colonnine', unita.colonnina, mat.pietra, pose.colonnina); ripeti('statue', unita.statua, mat.pietra, pose.statua);
  // i dettagli minuti: oltre i 700 m si nascondono, sul telefono non nascono
  if (!telefono) {
    mesh('pietra, dettagli', Rm.pietra, mat.pietra, minuti, false); mesh('marmi, legni e ferri', Rm.tinte, mat.tinte, minuti, false);
    ripeti('peducci e dentelli', unita.dado, mat.pietra, pose.dado, minuti, false);
    ripeti('lampioni', unita.lampione.fusto, mat.tinte, pose.lampione, minuti); ripeti('lumi dei lampioni', unita.lampione.lume, mat.lume, pose.lampione, minuti, false);
  }

  // ---------- la sera ----------
  let luce = 0;
  function aggiorna(dt, camera, sera = 0) {
    const meta = THREE.MathUtils.smoothstep(sera, 0.3, 0.85); luce += (meta - luce) * Math.min(1, (dt || 0.016) * 1.4);
    mat.vetro.emissiveIntensity = 0.8 * luce; mat.lume.emissiveIntensity = 2.6 * luce; mat.pietra.emissiveIntensity = 0.09 * luce;
    if (!telefono && camera) minuti.visible = Math.hypot(camera.position.x - CENTRO.x, camera.position.z - CENTRO.z, camera.position.y - 20) < 700;
  }

  return { gruppo, cime: [[8, YR + 9], [30, S_COLMO + 1]] /* l'etichetta dei Frari sta sopra il colmo della navata, non a 71 m in aria (la croce del campanile è a YD1 + 7.5) */, senzaCorpo: [8, 30], aggiorna };
}
