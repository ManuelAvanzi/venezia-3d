// Scolpire in codice: gli attrezzi e le sculture che i luoghi rifatti a mano hanno in comune (statue, ali, leoni, teste, capitelli).
// Nessuna fotografia e nessun modello scaricato: tutto è geometria fatta qui. Ogni scultura esce con posizione, normale, uv, colore
// e indice: si può fondere con le altre (mergeGeometries) o mettere in una InstancedMesh. Le uv sono in metri, «a scatola».
// Tutte le sculture accettano o.leggera = true: restano coi lati del telefono anche sui computer (per quelle alte o lontane).
// Il colore si può dare come THREE.Color, come terna [r, g, b] o come stringa ('#f7f3ea'); se manca è bianco.
// Sui computer (FINE = 2) le sculture hanno il doppio dei lati; sui telefoni (FINE = 1) restano leggere.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, BIANCO = new THREE.Color('#ffffff');
export const FINE = globalThis.__veneziaFine ?? 1;
let fine = FINE; /* la finezza della scultura che si sta facendo: FINE, oppure 1 se è chiesta «leggera» (statue alte o lontane) */
const col = t => t == null ? BIANCO : t.isColor ? t : Array.isArray(t) ? new THREE.Color(t[0], t[1], t[2]) : new THREE.Color(t);
const M4 = (x, y, z, s = 1, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

// ---------- gli attrezzi ----------
export function colora(g, tinta) { const t = col(tinta), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = t.r; a[i * 3 + 1] = t.g; a[i * 3 + 2] = t.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// ogni geometria esce con gli stessi quattro attributi e con l'indice: così si possono fondere tutte
export function pronta(g) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.color) colora(g, BIANCO);
  if (!g.index) { const idx = new Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(idx); }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k);
  return g;
}
// le uv «a scatola», in metri: ogni punto prende le due coordinate del piano che guarda (passo = quanti metri copre la texture)
export function uvScatola(g, passo = 1) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i) / passo, y = p.getY(i) / passo, z = p.getZ(i) / passo;
    if (ay > ax && ay > az) { uv[i * 2] = x; uv[i * 2 + 1] = z; } else if (ax > az) { uv[i * 2] = z; uv[i * 2 + 1] = y; } else { uv[i * 2] = x; uv[i * 2 + 1] = y; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// più pezzi in una scultura sola
export function fondi(pezzi, passo = 1) { const g = mergeGeometries(pezzi.map(pronta)); for (const p of pezzi) p.dispose(); return uvScatola(g, passo); }
export function cassa(x0, x1, y0, y1, z0, z1, tinta) { return colora(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), tinta); }
// un solido di rotazione: il profilo va dal basso in alto, [raggio, quota]
export function tornio(profilo, lati, tinta) { return colora(new THREE.LatheGeometry(profilo.map(p => new THREE.Vector2(p[0], p[1])), lati), tinta); }
// un uovo: una sfera schiacciata sui tre assi e messa al suo posto
export const uovo = (rx, ry, rz, x, y, z, tinta, a = 5 * fine, b = 4 * fine) => colora(new THREE.SphereGeometry(1, a, b).scale(rx, ry, rz).translate(x, y, z), tinta);
// triangoli sciolti, a facce piane: lista = [[a, b, c], ...] con a, b, c = [x, y, z]
export function triangoli(lista, tinta) { const pos = []; for (const t of lista) for (const p of t) pos.push(p[0], p[1], p[2]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return colora(g, tinta); }
// Un condotto: sezioni ellittiche lungo una spina [[x, y, z, ra, rb], ...], con le normali morbide. rb sta lungo «su» (reso perpendicolare
// alla spina), ra lungo l'altro asse: con su = [0, 0, 1] e la spina nel piano xy, ra è lo spessore nel piano e rb la mezza larghezza in z.
// Serve per braccia, zampe, colli, code, steli, pieghe: tutto ciò che è tondo e piega
export function condotto(spina, lati, tinta, su = [0, 0, 1]) {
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
// Una veste: una superficie chiusa attorno all'asse y. righe = [quota, mezza larghezza, quanto è fonda (rispetto alla larghezza), quanto
// piega il panneggio, scarto in x, scarto in z]: le pieghe sono strette e fonde verso l'orlo e si spengono salendo
export function veste(righe, lati, tinta, pieghe = 6, fase = 0.4) {
  const pos = [], idx = [], n = righe.length;
  for (const [y, X, fondo, pg = 0, cx = 0, cz = 0] of righe) for (let k = 0; k < lati; k++) { const f = k / lati * 2 * PI, on = Math.cos(pieghe * f + fase + y * 1.3), r = 1 + pg * (on > 0 ? on * on : -0.45 * on * on); pos.push(cx + Math.cos(f) * X * r, y, cz + Math.sin(f) * X * fondo * r); }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < lati; k++) { const k1 = (k + 1) % lati, A = i * lati + k, B = i * lati + k1, D = (i + 1) * lati + k, E = (i + 1) * lati + k1; idx.push(A, E, B, A, D, E); }
  const c0 = n * lati, c1 = c0 + 1, r0 = righe[0], r1 = righe[n - 1]; pos.push(r0[4] ?? 0, r0[0], r0[5] ?? 0, r1[4] ?? 0, r1[0], r1[5] ?? 0);
  for (let k = 0; k < lati; k++) { const k1 = (k + 1) % lati; idx.push(c0, k, k1, c1, (n - 1) * lati + k1, (n - 1) * lati + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colora(g, tinta);
}
// Un solido di rotazione a spicchi alterni: righe = [quota, raggio dei lati pari, raggio dei lati dispari]. Dove i due raggi sono diversi
// la superficie fa le foglie (un giro di foglie sui lati pari, quello sopra sui dispari). «lati» dev'essere pari
export function giro(righe, lati, tinta) {
  const pos = [], idx = [], n = righe.length, L1 = lati + 1;
  for (const [y, ra, rb = ra] of righe) for (let k = 0; k <= lati; k++) { const f = k / lati * 2 * PI, r = (k % lati) % 2 ? rb : ra; pos.push(Math.cos(f) * r, y, -Math.sin(f) * r); }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < lati; k++) { const A = i * L1 + k, B = A + 1, D = A + L1, E = D + 1; idx.push(A, B, E, A, E, D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  /* la cucitura: il primo e l'ultimo punto di ogni giro sono lo stesso punto, e devono avere la stessa normale */
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * L1, b = a + lati, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return colora(g, tinta);
}

// ---------- le sculture ----------
// Un'ala levata (la radice nell'origine, la punta in alto e in fuori verso +x·lato, appena piegata all'indietro, verso -z): l'omero
// tondo e le penne a scaglie lungo l'orlo, viste dai due lati. Alta quasi 1,5
export function ala(lato = 1, tinta) {
  const orlo = [[0, -0.2], [0.02, 0.2], [0.12, 0.5], [0.3, 0.82], [0.5, 0.97], [0.6, 0.9], [0.63, 0.6], [0.56, 0.3], [0.6, 0.12], [0.47, 0.14], [0.5, -0.1], [0.37, -0.05], [0.37, -0.3], [0.25, -0.2], [0.22, -0.44], [0.12, -0.3], [0.06, -0.48]];
  const P = ([x, y], dz = 0) => [lato * x, y, -0.3 * x - 0.5 * x * x + dz], centro = [0.26, 0.3], tri = [];
  for (let k = 0; k < orlo.length; k++) { const a = orlo[k], b = orlo[(k + 1) % orlo.length]; tri.push([P(centro, 0.035), P(a), P(b)], [P(centro, 0.035), P(b), P(a)]); }
  const spina = [[0, 0.1], [0.06, 0.42], [0.2, 0.72], [0.38, 0.9], [0.55, 0.93]].map((q, i) => [...P(q, 0.03), 0.06 - i * 0.008]);
  return fondi([triangoli(tri, tinta), condotto(spina, 3 + 2 * fine, tinta)]);
}
// Una statua in piedi, alta 1,85 (si scala), coi piedi a y = 0, che guarda verso +z: la veste lunga col panneggio, il fianco che sporge
// e un ginocchio avanti, le spalle, il collo, il capo coi capelli, il mantello di sbieco sul petto.
//   o.tinta      il colore (bianco)
//   o.braccio    1 = la destra levata; 0 = lungo il fianco col lembo del mantello che pende
//   o.libro      false = la sinistra senza libro, piegata sul petto (di solito tiene il libro)
//   o.barba      false = senza barba
//   o.velo       true = il capo coperto dal velo che scende sulle spalle (figure femminili, la Vergine, le Virtù)
//   o.ali        true = le due ali levate dietro le spalle (angeli, arcangeli)
//   o.asta       un numero = un'asta alta tanto (da terra) nella destra: lancia, pastorale, bastone; con braccio = 1 la impugna in alto
//   o.spada      true = la spada levata nella destra (vuole braccio = 1): la Giustizia
//   o.semplice   true = meno lati (per le statue piccole o lontane)
export function figura(o = {}) {
  fine = o.leggera ? 1 : FINE;
  const tinta = col(o.tinta), braccio = o.braccio ? 1 : 0, L = (o.semplice ? 8 : 10) * fine, pg = fine > 1 ? 1 : 0.35, T2 = 4 + 2 * fine, g = [];
  g.push(veste([[0, 0.275, 0.72, 0.17 * pg], [0.07, 0.262, 0.72, 0.17 * pg], [0.3, 0.238, 0.7, 0.14 * pg, 0.01, 0.01], [0.55, 0.222, 0.7, 0.11 * pg, 0.02, 0.035], [0.8, 0.216, 0.68, 0.075 * pg, 0.03, 0.012], [1, 0.19, 0.66, 0.04 * pg, 0.02, 0],
    [1.2, 0.215, 0.66, 0.02 * pg, 0.01, 0], [1.34, 0.27, 0.56, 0, 0, 0], [1.43, 0.2, 0.52, 0, 0, 0], [1.5, 0.085, 0.9, 0, 0, 0.012], [1.58, 0.07, 0.95, 0, 0, 0.012]], L, tinta, 6));
  g.push(uovo(0.113, 0.145, 0.124, 0, 1.69, 0.02, tinta)); /* il viso */
  if (o.velo) g.push(uovo(0.14, 0.15, 0.145, 0, 1.715, -0.02, tinta), condotto([[-0.2, 1.4, -0.05, 0.05, 0.07], [-0.13, 1.62, -0.06, 0.05, 0.08], [0, 1.8, -0.05, 0.05, 0.1], [0.13, 1.62, -0.06, 0.05, 0.08], [0.2, 1.4, -0.05, 0.05, 0.07]], T2, tinta));
  else g.push(uovo(0.127, 0.128, 0.13, 0, 1.718, -0.014, tinta)); /* i capelli */
  if (o.barba !== false && !o.velo) g.push(uovo(0.07, 0.085, 0.055, 0, 1.59, 0.1, tinta));
  /* la sinistra piegata sul petto, col libro */
  g.push(condotto([[-0.25, 1.36, 0, 0.088], [-0.315, 1.1, 0.03, 0.072], [-0.2, 1.12, 0.17, 0.056], [-0.09, 1.2, 0.21, 0.045]], T2, tinta), uovo(0.05, 0.055, 0.04, -0.05, 1.225, 0.225, tinta, 6, 4));
  if (o.libro !== false) g.push(cassa(-0.11, 0.07, 1.06, 1.27, 0.2, 0.26, tinta));
  /* la destra: levata oppure lungo il fianco */
  if (braccio) g.push(condotto([[0.25, 1.36, 0, 0.088], [0.37, 1.52, 0.04, 0.066], [0.41, 1.8, 0.085, 0.05]], T2, tinta), uovo(0.045, 0.062, 0.04, 0.415, 1.875, 0.09, tinta, 6, 4));
  else g.push(condotto([[0.25, 1.36, 0, 0.088], [0.325, 1.08, 0.02, 0.072], [0.3, 0.86, 0.1, 0.055]], T2, tinta), uovo(0.045, 0.06, 0.04, 0.3, 0.8, 0.115, tinta, 6, 4));
  g.push(condotto([[0.27, 1.38, -0.02, 0.08, 0.035], [0.14, 1.3, 0.135, 0.088, 0.03], [-0.06, 1.12, 0.168, 0.09, 0.03], [-0.2, 0.92, 0.125, 0.09, 0.03], [-0.245, 0.7, 0.02, 0.07, 0.03]], T2, tinta)); /* il mantello di sbieco */
  if (!braccio) g.push(condotto([[0.31, 1.04, 0, 0.055, 0.09], [0.335, 0.7, 0.02, 0.045, 0.1], [0.33, 0.42, 0.03, 0.02, 0.07]], T2, tinta));
  if (o.asta) { const [ax, az] = braccio ? [0.415, 0.1] : [0.31, 0.14]; g.push(condotto([[ax, 0, az, 0.022], [ax, o.asta, az, 0.018]], 5, tinta), uovo(0.035, 0.09, 0.035, ax, o.asta + 0.07, az, tinta, 4, 3)); }
  if (o.spada && braccio) g.push(cassa(0.395, 0.435, 1.9, 2.55, 0.082, 0.098, tinta), cassa(0.33, 0.5, 1.9, 1.94, 0.075, 0.105, tinta));
  if (o.ali) for (const s of [-1, 1]) g.push(ala(s, tinta).applyMatrix4(M4(s * 0.1, 1.08, -0.14, 0.95)));
  fine = FINE; return fondi(g);
}
// Una figura in ginocchio, di profilo verso +x (il doge davanti al leone, un devoto, un angelo annunciante se le si danno le ali):
// le mani giunte davanti al petto, la veste che si allarga a terra. Alta 1,5.  o.corno = il corno ducale in capo; o.ali; o.tinta
export function inGinocchio(o = {}) {
  fine = o.leggera ? 1 : FINE;
  const tinta = col(o.tinta), T2 = 4 + 2 * fine, g = [];
  g.push(uovo(0.58, 0.27, 0.34, -0.22, 0.25, 0, tinta), condotto([[-0.12, 0.5, 0, 0.2, 0.25], [0, 0.88, 0, 0.2, 0.25], [0.07, 1.14, 0, 0.17, 0.24], [0.11, 1.27, 0, 0.08, 0.09]], 4 + 3 * fine, tinta));
  g.push(condotto([[-0.02, 0.5, 0, 0.19, 0.23], [0.36, 0.33, 0, 0.16, 0.21], [0.44, 0.1, 0, 0.12, 0.19]], T2, tinta), condotto([[0.4, 0.13, 0, 0.11, 0.17], [-0.2, 0.12, 0, 0.1, 0.16], [-0.72, 0.1, 0, 0.07, 0.12]], T2, tinta));
  g.push(uovo(0.118, 0.14, 0.115, 0.17, 1.41, 0, tinta));
  if (o.corno) g.push(uovo(0.125, 0.07, 0.125, 0.15, 1.5, 0, tinta), uovo(0.075, 0.1, 0.085, 0.07, 1.585, 0, tinta)); else g.push(uovo(0.125, 0.12, 0.125, 0.14, 1.445, 0, tinta));
  for (const s of [-1, 1]) g.push(condotto([[0.05, 1.16, s * 0.22, 0.075], [0.26, 0.98, s * 0.16, 0.06], [0.47, 1.1, s * 0.03, 0.045]], T2, tinta));
  g.push(uovo(0.05, 0.07, 0.05, 0.5, 1.15, 0, tinta), condotto([[-0.02, 1.2, 0, 0.1, 0.27], [-0.2, 0.8, 0, 0.09, 0.3], [-0.45, 0.4, 0, 0.08, 0.33], [-0.78, 0.12, 0, 0.05, 0.3]], T2, tinta)); /* le mani, il manto sulla schiena */
  if (o.ali) for (const s of [-1, 1]) g.push(ala(s, tinta).applyMatrix4(M4(-0.12, 0.92, s * 0.1, 0.9, s > 0 ? -PI / 2 - 0.5 : PI / 2 + 0.5)));
  fine = FINE; return fondi(g);
}
// Il leone di San Marco «andante», a tutto tondo: lungo x col muso verso +x, le zampe a y = 0, lungo 2,7 e alto 1,9 al capo (con le ali
// 2,6). La criniera folta, la coda levata a S, una zampa davanti avanzata sul libro aperto.  o.ali (di solito sì), o.libro, o.tinta
export function leone(o = {}) {
  fine = o.leggera ? 1 : FINE;
  const tinta = col(o.tinta), L = 4 + 3 * fine, Z = 3 + 2 * fine, g = [];
  g.push(condotto([[-1.12, 1.0, 0, 0.16, 0.16], [-0.9, 1.03, 0, 0.33, 0.3], [-0.3, 0.98, 0, 0.3, 0.29], [0.3, 1.04, 0, 0.37, 0.34], [0.68, 1.16, 0, 0.36, 0.32], [0.86, 1.3, 0, 0.24, 0.22]], L + 2, tinta)); /* il tronco */
  /* la criniera: grandi ciocche attorno al collo e sul petto */
  g.push(uovo(0.42, 0.46, 0.42, 0.72, 1.4, 0, tinta), uovo(0.3, 0.36, 0.36, 0.86, 1.08, 0, tinta), uovo(0.3, 0.3, 0.4, 0.5, 1.5, 0, tinta));
  for (const s of [-1, 1]) g.push(uovo(0.2, 0.28, 0.16, 0.78, 1.36, s * 0.34, tinta, 5, 3), uovo(0.17, 0.22, 0.14, 0.95, 1.2, s * 0.27, tinta, 5, 3));
  /* il capo: il cranio, il muso squadrato, la mascella, le orecchie tonde */
  g.push(uovo(0.27, 0.27, 0.25, 1.04, 1.62, 0, tinta), uovo(0.19, 0.14, 0.17, 1.27, 1.56, 0, tinta), uovo(0.13, 0.08, 0.13, 1.24, 1.44, 0, tinta), uovo(0.06, 0.05, 0.1, 1.44, 1.58, 0, tinta, 5, 3));
  for (const s of [-1, 1]) g.push(uovo(0.06, 0.08, 0.045, 0.95, 1.87, s * 0.19, tinta, 4, 3), uovo(0.045, 0.035, 0.03, 1.2, 1.68, s * 0.13, tinta, 4, 3));
  /* la coda: scende, risale a S e finisce col fiocco */
  g.push(condotto([[-1.1, 1.08, 0, 0.075], [-1.38, 0.92, 0, 0.065], [-1.6, 1.06, 0, 0.055], [-1.63, 1.42, 0, 0.05], [-1.45, 1.72, 0, 0.05], [-1.25, 1.78, 0, 0.06]], Z, tinta), uovo(0.14, 0.09, 0.09, -1.16, 1.78, 0, tinta, 5, 3));
  for (const s of [-1, 1]) { const z = s * 0.2;
    /* dietro: la coscia grossa, il garretto all'indietro, la zampa */
    g.push(condotto([[-0.82, 1.0, z, 0.27, 0.15], [-0.7, 0.62, z, 0.17, 0.13], [-0.93, 0.36, z, 0.11], [-0.86, 0.12, z, 0.1]], Z, tinta), uovo(0.17, 0.085, 0.125, -0.78, 0.075, z, tinta, 5, 3));
    /* davanti: una zampa a piombo, l'altra avanzata sul libro */
    if (s > 0) g.push(condotto([[0.62, 1.0, z, 0.2, 0.14], [0.66, 0.55, z, 0.13], [0.64, 0.13, z, 0.11]], Z, tinta), uovo(0.17, 0.085, 0.125, 0.72, 0.075, z, tinta, 5, 3));
    else g.push(condotto([[0.62, 1.0, z, 0.2, 0.14], [0.94, 0.66, z, 0.135], [1.02, 0.28, z, 0.11]], Z, tinta), uovo(0.17, 0.085, 0.125, 1.1, o.libro === false ? 0.075 : 0.2, z, tinta, 5, 3)); }
  if (o.libro !== false) g.push(cassa(0.9, 1.36, 0, 0.11, -0.52, 0.08, tinta), cassa(0.93, 1.33, 0.11, 0.13, -0.49, 0.05, tinta));
  if (o.ali !== false) for (const s of [-1, 1]) g.push(ala(s, tinta).applyMatrix4(M4(0.34, 1.42, s * 0.2, 1.1, s > 0 ? PI + 0.62 : -0.62, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(s > 0 ? -0.25 : 0.25))));
  fine = FINE; return fondi(g);
}
// Una testa scolpita (le chiavi degli archi, i mascheroni): alta 0,5, guarda verso +z, col dietro piatto contro il muro a z = 0.
//   o.barba (di solito sì), o.tinta
export function testa(o = {}) {
  fine = o.leggera ? 1 : FINE;
  const tinta = col(o.tinta), g = [uovo(0.15, 0.2, 0.13, 0, 0.27, 0.12, tinta), uovo(0.19, 0.17, 0.12, 0, 0.36, 0.07, tinta)];
  g.push(condotto([[0, 0.33, 0.235, 0.018, 0.022], [0, 0.27, 0.262, 0.024, 0.03], [0, 0.245, 0.255, 0.018, 0.036]], 3 + 2 * fine, tinta)); /* il naso */
  for (const s of [-1, 1]) g.push(uovo(0.06, 0.022, 0.03, s * 0.07, 0.345, 0.215, tinta, 4, 3), uovo(0.05, 0.13, 0.06, s * 0.15, 0.24, 0.05, tinta, 4, 3)); /* le arcate, le ciocche ai lati */
  if (o.barba !== false) g.push(uovo(0.11, 0.13, 0.08, 0, 0.12, 0.14, tinta), uovo(0.06, 0.07, 0.05, 0, 0.03, 0.12, tinta)); else g.push(uovo(0.09, 0.06, 0.07, 0, 0.13, 0.15, tinta));
  fine = FINE; return fondi(g);
}
// Un capitello a foglie, di tipo corinzio: il collarino a y = 0 ha raggio 1, il capitello è alto 2,3 e l'abaco è largo 3,2. Due giri di
// foglie sfalsati con la punta che si arriccia in fuori, le volute agli angoli, l'abaco quadrato col fiore al centro di ogni lato.
// Si scala col raggio della colonna in cima al fusto
export function capitello(o = {}) {
  fine = o.leggera ? 1 : FINE;
  const tinta = col(o.tinta), ricco = fine > 1 && !o.semplice, lati = ricco ? 16 : 8, g = [];
  g.push(giro(ricco ? [[0, 1], [0.05, 1.12], [0.1, 1.12], [0.15, 1.0], [0.2, 1.02], [0.62, 1.2, 1.06], [0.82, 1.42, 1.1], [0.92, 1.16, 1.12], [1.32, 1.18, 1.36], [1.56, 1.22, 1.62], [1.66, 1.26, 1.34], [1.95, 1.55]]
    : [[0, 1], [0.1, 1.12], [0.2, 1.02], [0.8, 1.4, 1.08], [0.92, 1.14, 1.12], [1.56, 1.2, 1.6], [1.95, 1.55]], lati, tinta));
  g.push(cassa(-1.6, 1.6, 1.95, 2.12, -1.6, 1.6, tinta), cassa(-1.5, 1.5, 2.12, 2.3, -1.5, 1.5, tinta));
  if (ricco) for (let k = 0; k < 4; k++) { const a = k * PI / 2, c = Math.cos(a), s = Math.sin(a), d = Math.cos(a + PI / 4) * Math.SQRT2, e = Math.sin(a + PI / 4) * Math.SQRT2;
    g.push(uovo(0.3, 0.3, 0.3, d * 1.45, 1.78, e * 1.45, tinta, 6, 4), uovo(0.17, 0.2, 0.17, c * 1.56, 2.04, s * 1.56, tinta, 5, 3)); }
  fine = FINE; return fondi(g);
}
