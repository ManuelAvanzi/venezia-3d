// La laguna, per l'operaio: ciò che a Venezia sta fra la terra e l'acqua.
//  - pianoDi: una griglia di un metro che dice dove si cammina e a che quota, e dove passa una barca;
//  - disegnoLaguna: il suolo della tessera, trasparente dove c'è acqua (sotto si vede la superficie della laguna);
//  - laguna: i solidi di rive, ponti ad arco, pontili, vere da pozzo e pali;
//  - ormeggi: le barche legate lungo le rive.
// L'acqua sta a quota zero, il piano di calpestio a un metro.
import earcut from '/venezia-3d/vendor/three/src/extras/lib/earcut.js';

export const TERRA = 1.0;
const TETTO = -1000, FONDO = -1.6;
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const col = hex => { const n = parseInt(hex.slice(1), 16); return [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]; };
const scala = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const ISTRIA = col('#dcd7c9'), ISTRIA_SCURA = col('#b9b3a3'), MATTONE = col('#a7644c'), MATTONE_BAGNATO = col('#6f4a3a'), ALGA = col('#3f4a36'), LEGNO = col('#8d7a60'), LEGNO_SCURO = col('#4f4234'), LASTRA = col('#b7b5ae'), BRONZO = col('#5a5046');
const TINTE_PALI = ['#7a2a26', '#27456b', '#2f5a45', '#b08a2e', '#1e1e20'].map(col);

function nelPoligono(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const anello = (r, ox = 0, oz = 0) => { const o = []; for (let k = 0; k < r.length; k += 2) o.push([ox + r[k] / 10, oz + r[k + 1] / 10]); return o; };

// ---------- i ponti ----------
// Un ponte, dai dati della tessera: [freccia in dm, ax, az, bx, bz, segni (1 carraio, 2 lo costruisce questa tessera), inizio e fine dell'acqua lungo l'asse in millesimi, contorno,
// numero del luogo, rete]. La rete c'è solo nei ponti non dritti (a L, a T, con le rampe lungo la riva): nodi [x, z in dm, quota sopra terra in cm, posto sotto l'arco in centesimi o 255 su terra].
function ponteDi(p, ox = 0, oz = 0) {
  const [hdm, ax, az, bx, bz, segni, a0, a1, r] = p, A = [ox + ax / 10, oz + az / 10], B = [ox + bx / 10, oz + bz / 10], dx = B[0] - A[0], dz = B[1] - A[1], luce = Math.hypot(dx, dz) || 1;
  const P = { H: hdm / 10, A, ux: dx / luce, uz: dz / luce, luce, a0: a0 / 1000, a1: a1 / 1000, tc: Math.min(0.8, Math.max(0.2, (a0 + a1) / 2000)), carraio: !!(segni & 1), mio: !!(segni & 2), r: anello(r, ox, oz), rete: 0 };
  const R = p[10]; if (R?.length >= 8) { const n = R.length >> 2; P.rete = n; P.rx = new Float32Array(n); P.rz = new Float32Array(n); P.rh = new Float32Array(n); P.rs = new Float32Array(n);
    for (let k = 0; k < n; k++) { P.rx[k] = ox + R[k * 4] / 10; P.rz[k] = oz + R[k * 4 + 1] / 10; P.rh[k] = R[k * 4 + 2] / 100; P.rs[k] = R[k * 4 + 3] === 255 ? -1 : R[k * 4 + 3] / 100; } }
  return P;
}
const lungoPonte = (P, x, z) => ((x - P.A[0]) * P.ux + (z - P.A[1]) * P.uz) / P.luce;
// la quota di chi cammina sul ponte: una gobba morbida, col colmo sopra il mezzo dell'acqua
function impalcato(P, t) { t = Math.min(1, Math.max(0, t)); const u = t < P.tc ? 0.5 * t / P.tc : 0.5 + 0.5 * (t - P.tc) / (1 - P.tc); return TERRA + P.H * (0.5 - 0.5 * Math.cos(6.2832 * u)); }
// il sotto dell'arco: mezza ellisse dall'acqua al colmo; fuori dall'arco il ponte è pieno fino al fondo
function intradosso(P, t) { if (t <= P.a0 || t >= P.a1) return FONDO; const s = 2 * (t - P.a0) / (P.a1 - P.a0) - 1; return Math.max(-0.4, Math.min((TERRA + P.H - 0.45) * Math.sqrt(Math.max(0, 1 - s * s)), impalcato(P, t) - 0.4)); }

// Un ponte non dritto: la quota sopra terra e il posto sotto l'arco di un punto vengono dai nodi della rete più vicini (pesati, perché il piano resti liscio).
const _rete = [0, -1];
function suRete(P, x, z) {
  const n = P.rete, rx = P.rx, rz = P.rz; let d2 = 1e18; for (let k = 0; k < n; k++) { const ex = x - rx[k], ez = z - rz[k], d = ex * ex + ez * ez; if (d < d2) d2 = d; }
  const dmin = Math.sqrt(d2), lim = dmin + 1.2; let sw = 0, sh = 0, wa = 0, sa = 0;
  for (let k = 0; k < n; k++) { const ex = x - rx[k], ez = z - rz[k], q = ex * ex + ez * ez; if (q >= lim * lim) continue; const w = (1 - (Math.sqrt(q) - dmin) / 1.2) ** 2; sw += w; sh += w * P.rh[k]; if (P.rs[k] >= 0) { wa += w; sa += w * P.rs[k]; } }
  _rete[0] = sh / sw; _rete[1] = wa > sw * 0.5 ? sa / wa : -1; return _rete;
}
// la quota del piano e del sotto di un ponte in un punto: lungo l'asse per i ponti dritti, dalla rete per gli altri
function quotaIn(P, x, z) { return P.rete ? TERRA + suRete(P, x, z)[0] : impalcato(P, lungoPonte(P, x, z)); }
function sottoIn(P, x, z) { if (!P.rete) return intradosso(P, lungoPonte(P, x, z)); const q = suRete(P, x, z), h = q[0], s = q[1]; return s < 0 ? FONDO : Math.max(-0.4, Math.min((TERRA + P.H - 0.45) * Math.sqrt(Math.max(0, 1 - s * s)), TERRA + h - 0.4)); }

// ---------- la griglia del suolo ----------
// Un numero per metro quadro: 0 acqua; da 1 a 127 la quota di calpestio in decimetri (10 la terra, 9 i pontili, di più sui ponti);
// più 128 se sotto c'è acqua dove una barca passa (l'arco di un ponte).
export function pianoDi(t, LATO) {
  const n = Math.round(LATO), tela = new OffscreenCanvas(n, n), c = tela.getContext('2d', { willReadFrequently: true });
  const via = r => { c.moveTo(r[0] / 10, r[1] / 10); for (let k = 2; k < r.length; k += 2) c.lineTo(r[k] / 10, r[k + 1] / 10); c.closePath(); };
  const riempi = tipo => { for (const a of t.a) if (a[0] === tipo) { c.beginPath(); for (let q = 1; q < a.length; q++) via(a[q]); c.fill('evenodd'); } };
  c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
  c.fillStyle = '#f00'; riempi(13); c.fillStyle = '#000'; riempi(6);
  c.globalCompositeOperation = 'lighter'; c.fillStyle = c.strokeStyle = '#0f0'; riempi(14); c.lineCap = 'butt'; c.lineJoin = 'round';
  for (const o of t.o ?? []) { const r = o[2]; c.beginPath(); c.moveTo(r[0] / 10, r[1] / 10); for (let k = 2; k < r.length; k += 2) c.lineTo(r[k] / 10, r[k + 1] / 10); c.lineWidth = Math.max(2, o[0] / 10); c.stroke(); }
  const d = c.getImageData(0, 0, n, n).data, g = new Uint8Array(n * n), vano = new Uint8Array(n * n); /* vano: sotto l'arco di un ponte, a che quota sta la pietra (decimetri); 0 dove non c'è un arco da passare */
  for (let k = 0; k < g.length; k++) g[k] = d[k * 4] > 127 ? 10 : d[k * 4 + 1] > 127 ? 9 : 0;
  // Una seconda mano, solo per ciò che sta sull'acqua e lascia passare le barche:
  //  - rosso: i ponticelli senza sagoma (pontili di genere 3);
  //  - blu: le vie pedonali pubbliche. Una fondamenta di un metro e mezzo, fra il muro e l'acqua, in una griglia di un metro può restare
  //    larga zero: la cella d'acqua lungo la via che tocca la terra diventa calpestabile (e resta navigabile: la barca le passa accanto).
  c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  const riga = r => { c.beginPath(); c.moveTo(r[0] / 10, r[1] / 10); for (let k = 2; k < r.length; k += 2) c.lineTo(r[k] / 10, r[k + 1] / 10); c.stroke(); };
  c.strokeStyle = '#f00'; for (const o of t.o ?? []) if (o[1] === 3) { c.lineWidth = Math.max(2, o[0] / 10); riga(o[2]); }
  c.strokeStyle = '#00f'; c.lineWidth = 2; for (const s of t.s ?? []) if ((s[0] === 3 || s[0] === 4) && s[2] !== 1 && !(s[5] & 512)) riga(s[3]);
  const d2 = c.getImageData(0, 0, n, n).data, terraQui = k => (g[k] & 127) === 10 && !(g[k] & 128);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (g[k] && !(g[k] === 9 && d2[k * 4] > 127)) continue;
    if (d2[k * 4] > 127) g[k] = 9 | 128;
    else if (d2[k * 4 + 2] > 127 && ((i > 0 && terraQui(k - 1)) || (i < n - 1 && terraQui(k + 1)) || (j > 0 && terraQui(k - n)) || (j < n - 1 && terraQui(k + n)))) g[k] = 10 | 128; }
  for (const p of t.k ?? []) { const P = ponteDi(p); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of P.r) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    // un ponte stretto e messo di sbieco, in una griglia di un metro, resta una fila di celle a scala con dei buchi: gli si dà mezzo metro in più per parte
    let area = 0, giro = 0; for (let a = 0, b = P.r.length - 1; a < P.r.length; b = a++) { area += P.r[b][0] * P.r[a][1] - P.r[a][0] * P.r[b][1]; giro += Math.hypot(P.r[a][0] - P.r[b][0], P.r[a][1] - P.r[b][1]); }
    const stretto = Math.abs(area) / (giro || 1) < 1.3, orlo = (x, z) => { for (let a = 0, b = P.r.length - 1; a < P.r.length; b = a++) { const dx = P.r[a][0] - P.r[b][0], dz = P.r[a][1] - P.r[b][1], f = Math.max(0, Math.min(1, ((x - P.r[b][0]) * dx + (z - P.r[b][1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - P.r[b][0] - dx * f, z - P.r[b][1] - dz * f) < 0.5) return true; } return false; };
    if (stretto) { x0 -= 1; z0 -= 1; x1 += 1; z1 += 1; }
    for (let j = Math.max(0, Math.floor(z0)); j <= Math.min(n - 1, Math.floor(z1)); j++) for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(n - 1, Math.floor(x1)); i++) {
      const x = i + 0.5, z = j + 0.5; if (!nelPoligono(x, z, P.r) && !(stretto && orlo(x, z))) continue;
      const k = j * n + i, prima = g[k], acqua = prima === 0 || (prima & 128) !== 0;
      const sotto = sottoIn(P, x, z), passa = acqua && sotto >= 1.3;
      g[k] = Math.max(prima & 127, Math.min(127, Math.round(quotaIn(P, x, z) * 10))) | (passa ? 128 : 0);
      vano[k] = passa ? Math.min(vano[k] || 255, Math.min(255, Math.floor(sotto * 10))) : 0; } }
  t.vano = vano;
  return g;
}

// ---------- il disegno del suolo ----------
// Grigio neutro e chiaro: il materiale ci stende la grana della pietra in lastre (i masegni). Verde = giardini.
const TINTE = { 0: '#c4c2bb', 1: '#9db27a', 2: '#a9bb83', 3: '#6f8f5a', 4: '#869c69', 5: '#a3ad72', 7: '#8fb07a', 8: '#b7bfa3', 9: '#8f8a80', 10: '#807e7b', 11: '#c9b88f', 12: '#cbbf9f', 15: '#8f9a6c' };
const ORDINE = [15, 9, 8, 2, 1, 4, 5, 3, 7, 11, 10, 12, 0];
export function disegnoLaguna(t, px, LATO, lastre, ox, oz, dipingiPiazze) {
  const tela = new OffscreenCanvas(px, px), c = tela.getContext('2d'), s = px / (LATO * 10); // punti per decimetro
  const sentiero = anelli => { const p = new Path2D(); for (const r of anelli) { if (r.length < 6) continue; p.moveTo(r[0] * s, r[1] * s); for (let k = 2; k < r.length; k += 2) p.lineTo(r[k] * s, r[k + 1] * s); p.closePath(); } return p; };
  const linea = r => { c.beginPath(); c.moveTo(r[0] * s, r[1] * s); for (let k = 2; k < r.length; k += 2) c.lineTo(r[k] * s, r[k + 1] * s); };
  const isole = new Path2D(); let terra = false;
  for (const a of t.a) if (a[0] === 13) { isole.addPath(sentiero([a[1]])); terra = true; }
  if (!terra) return tela.transferToImageBitmap(); // tutta acqua: il suolo resta trasparente
  c.save(); c.clip(isole, 'nonzero');
  c.fillStyle = '#b9b8b3'; c.fillRect(0, 0, px, px);
  for (const tipo of ORDINE) { c.fillStyle = TINTE[tipo]; for (const a of t.a) if (a[0] === tipo) c.fill(sentiero(a.slice(1)), 'evenodd'); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  // le poche strade con le auto (Piazzale Roma, il Tronchetto), poi calli e fondamenta: sul selciato quasi non si vedono, nei giardini sì
  const TONI = ['#7b7977', '#7f7c79', '#858380', '#bdbcb7', '#bbbab5', '#6f6a63'];
  for (const cl of [4, 3, 2, 1, 0, 5]) { c.strokeStyle = TONI[cl];
    for (const v of t.s) if (v[0] === cl && v[2] !== 1) { linea(v[3]); c.lineWidth = Math.max(cl === 5 ? 16 : v[1], 1.2 / s) * s; c.stroke(); } }
  if (dipingiPiazze) { const k = px / LATO; c.save(); c.setTransform(k, 0, 0, k, -ox * k, -oz * k); dipingiPiazze(c, { x0: ox, z0: oz, x1: ox + LATO, z1: oz + LATO, pxPerMetro: k, foto: false }); c.restore(); c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([]); c.globalAlpha = 1; }
  // l'ombra di contatto attorno agli edifici
  c.strokeStyle = 'rgba(58,56,52,.07)'; c.lineWidth = 24 * s; c.fillStyle = 'rgba(60,56,50,.45)';
  for (const e of t.e) { const p = sentiero(e.slice(7)); c.stroke(p); c.fill(p, 'evenodd'); }
  if (lastre?.length) { c.fillStyle = '#c6c4bd'; c.beginPath();
    for (const q of lastre) { c.moveTo((q[0][0] - ox) * 10 * s, (q[0][1] - oz) * 10 * s); for (let k = 1; k < q.length; k++) c.lineTo((q[k][0] - ox) * 10 * s, (q[k][1] - oz) * 10 * s); c.closePath(); }
    c.fill(); }
  c.restore();
  // dove c'è acqua il suolo si toglie, e l'orlo arretra di un palmo: lo copre la pietra della riva
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.strokeStyle = '#000'; c.lineJoin = 'round'; c.lineWidth = Math.max(5 * s, 0.9);
  for (const a of t.a) if (a[0] === 6) { const p = sentiero(a.slice(1)); c.fill(p, 'evenodd'); c.stroke(p); }
  for (const a of t.a) if (a[0] === 13) { if (a.length > 2) c.fill(sentiero(a.slice(2)), 'nonzero'); c.stroke(sentiero(a.slice(1))); }
  return tela.transferToImageBitmap();
}

// ---------- i solidi ----------
// S è l'accumulo dei triangoli dell'operaio (operaio.js): vertice(x, y, z, nx, ny, nz, colore, mu, mv, mh, ml).
function muro(S, a, b, yaAlto, ybAlto, yaBasso, ybBasso, cAlto, cBasso, corso, verso = 1) { // un quadrilatero verticale da a a b; la normale (dz, -dx) per verso
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * verso, nz = -(b[0] - a[0]) / l * verso, k = S.v;
  S.vertice(a[0], yaBasso, a[1], nx, 0, nz, cBasso, corso, yaBasso - TERRA, 0, -l); S.vertice(b[0], ybBasso, b[1], nx, 0, nz, cBasso, corso + l, ybBasso - TERRA, 0, -l);
  S.vertice(b[0], ybAlto, b[1], nx, 0, nz, cAlto, corso + l, ybAlto - TERRA, 0, -l); S.vertice(a[0], yaAlto, a[1], nx, 0, nz, cAlto, corso, yaAlto - TERRA, 0, -l);
  if (verso > 0) S.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else S.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function piano(S, pt, c, su = true, lungo = null, genere = 2) { // un poligono convesso quasi orizzontale: pt = [[x, y, z], ...]; lungo: per ogni punto [metri lungo l'orlo, metri di traverso] (la copertina delle rive, genere 4)
  const k = S.v, A = pt[0], B = pt[1], C = pt[2], ex = B[0] - A[0], ey = B[1] - A[1], ez = B[2] - A[2], fx = C[0] - A[0], fy = C[1] - A[1], fz = C[2] - A[2];
  let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1, gira = (ny < 0) === su; if (gira) { nx = -nx; ny = -ny; nz = -nz; }
  pt.forEach((p, q) => S.vertice(p[0], p[1], p[2], nx / l, ny / l, nz / l, c, lungo ? lungo[q][0] : p[0], TETTO, lungo ? lungo[q][1] : p[2], genere));
  for (let q = 1; q + 1 < pt.length; q++) { if (gira) S.i.push(k, k + q + 1, k + q); else S.i.push(k, k + q, k + q + 1); }
}
function prisma(S, x, z, r, y0, y1, lati, c, cCima = c, giro = 0, r1 = r) { // un prisma (o un tronco) a base regolare, col coperchio
  if (r < 0.3 && lati < 8) lati = 8;
  const p0 = [], p1 = []; for (let q = 0; q < lati; q++) { const a = giro + q / lati * 6.2832; p0.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); p1.push([x + Math.cos(a) * r1, z + Math.sin(a) * r1]); }
  for (let q = 0; q < lati; q++) { const a = p0[q], b = p0[(q + 1) % lati], a1 = p1[q], b1 = p1[(q + 1) % lati], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, k = S.v;
    const tondo = r < 0.3, na = giro + q / lati * 6.2832, nb = giro + (q + 1) / lati * 6.2832, ax = tondo ? Math.cos(na) : nx, az = tondo ? Math.sin(na) : nz, bx = tondo ? Math.cos(nb) : nx, bz = tondo ? Math.sin(nb) : nz; /* i pali sono tondi: la luce gira attorno senza spigoli; le vere da pozzo restano a otto facce */
    S.vertice(a[0], y0, a[1], ax, 0, az, c, q * l, y0 - TERRA, 0, -l); S.vertice(b[0], y0, b[1], bx, 0, bz, c, q * l + l, y0 - TERRA, 0, -l); S.vertice(b1[0], y1, b1[1], bx, 0, bz, c, q * l + l, y1 - TERRA, 0, -l); S.vertice(a1[0], y1, a1[1], ax, 0, az, c, q * l, y1 - TERRA, 0, -l);
    S.i.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  const k = S.v; for (const p of p1) S.vertice(p[0], y1, p[1], 0, 1, 0, cCima, p[0], TETTO, p[1], 2); for (let q = 1; q + 1 < lati; q++) S.i.push(k, k + q + 1, k + q);
}
// la parte di un poligono dove t (lungo l'asse del ponte) sta fra t0 e t1: ogni punto porta con sé la sua t
function fetta(pt, t0, t1) {
  const taglia = (lista, soglia, tieniSopra) => { const o = [];
    for (let i = 0; i < lista.length; i++) { const a = lista[i], b = lista[(i + 1) % lista.length], da = tieniSopra ? a[2] >= soglia : a[2] <= soglia, db = tieniSopra ? b[2] >= soglia : b[2] <= soglia;
      if (da) o.push(a); if (da !== db) { const f = (soglia - a[2]) / (b[2] - a[2]); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, soglia]); } }
    return o; };
  const o = taglia(pt, t0, true); return o.length < 3 ? o : taglia(o, t1, false);
}

// Il taglio di un poligono lungo una coordinata (3: lungo l'asse, 4: di traverso). Ogni punto è [x, z, lato vero, t, w]:
// «lato vero» dice se il lato che parte da quel punto è un lato del ponte (e non un taglio fra due celle).
function taglio(pts, quale, soglia, sopra) {
  const o = [], n = pts.length;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], ca = a[quale], cb = b[quale], da = sopra ? ca >= soglia : ca <= soglia, db = sopra ? cb >= soglia : cb <= soglia;
    if (da && db) { o.push(a); continue; } if (!da && !db) continue;
    const f = (soglia - ca) / (cb - ca), X = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, da ? false : a[2], a[3] + (b[3] - a[3]) * f, a[4] + (b[4] - a[4]) * f];
    if (da) o.push(a, X); else o.push(X); }
  return o;
}
// Un ponte non dritto: la sagoma tagliata a celle di ottanta centimetri, ognuna alla quota che le dà la rete. Sull'acqua l'arco è aperto, su terra il ponte è pieno.
function ponteRete(S, P, seme, pieno) {
  const pietra = seme % 4 === 0, cFianco = pietra ? ISTRIA_SCURA : MATTONE, cSotto = scala(cFianco, 0.6), GROSSO = 0.22, ALTO = 0.95, CELLA = 0.8;
  const pt = P.r.map(q => [q[0], q[1], true, (q[0] - P.A[0]) * P.ux + (q[1] - P.A[1]) * P.uz, -(q[0] - P.A[0]) * P.uz + (q[1] - P.A[1]) * P.ux]);
  let t0 = 1e9, t1 = -1e9, w0 = 1e9, w1 = -1e9; for (const q of pt) { t0 = Math.min(t0, q[3]); t1 = Math.max(t1, q[3]); w0 = Math.min(w0, q[4]); w1 = Math.max(w1, q[4]); }
  for (let i = Math.floor(t0 / CELLA); i * CELLA < t1; i++) { const striscia = taglio(taglio(pt, 3, i * CELLA, true), 3, (i + 1) * CELLA, false); if (striscia.length < 3) continue;
    for (let j = Math.floor(w0 / CELLA); j * CELLA < w1; j++) { const f = taglio(taglio(striscia, 4, j * CELLA, true), 4, (j + 1) * CELLA, false); if (f.length < 3) continue;
      let cx = 0, cz = 0, area = 0; for (let q = 0; q < f.length; q++) { const a = f[q], b = f[(q + 1) % f.length]; cx += a[0]; cz += a[1]; area += a[0] * b[1] - b[0] * a[1]; } if (Math.abs(area) < 0.002) continue; cx /= f.length; cz /= f.length;
      const centro = suRete(P, cx, cz), hc = centro[0], acqua = centro[1] >= 0, verso = area > 0 ? 1 : -1;
      // il piano di calpestio: la normale di ogni punto viene dalla pendenza lì, così le celle non si vedono
      const piatto = [], ys = []; for (const q of f) { piatto.push(q[0], q[1]); ys.push(quotaIn(P, q[0], q[1])); }
      const tri = earcut(piatto), k = S.v;
      for (let q = 0; q < f.length; q++) { const x = f[q][0], z = f[q][1], gx = (quotaIn(P, x + 0.4, z) - quotaIn(P, x - 0.4, z)) / 0.8, gz = (quotaIn(P, x, z + 0.4) - quotaIn(P, x, z - 0.4)) / 0.8, ln = Math.hypot(gx, 1, gz);
        S.vertice(x, ys[q], z, -gx / ln, 1 / ln, -gz / ln, LASTRA, x, TETTO, z, 2); }
      for (let q = 0; q + 2 < tri.length; q += 3) { const a = f[tri[q]], b = f[tri[q + 1]], c = f[tri[q + 2]], su = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; if (su) S.i.push(k + tri[q], k + tri[q + 1], k + tri[q + 2]); else S.i.push(k + tri[q], k + tri[q + 2], k + tri[q + 1]); }
      const sotto = acqua ? f.map(q => sottoIn(P, q[0], q[1])) : null;
      if (acqua) { const k2 = S.v; for (let q = 0; q < f.length; q++) S.vertice(f[q][0], Math.min(sotto[q], ys[q] - 0.05), f[q][1], 0, -1, 0, cSotto, f[q][3], 0, 0, -P.luce);
        for (let q = 0; q + 2 < tri.length; q += 3) { const a = f[tri[q]], b = f[tri[q + 1]], c = f[tri[q + 2]], su = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; if (su) S.i.push(k2 + tri[q], k2 + tri[q + 2], k2 + tri[q + 1]); else S.i.push(k2 + tri[q], k2 + tri[q + 1], k2 + tri[q + 2]); } }
      // i fianchi e il parapetto, solo lungo i lati veri del ponte
      for (let q = 0; q < f.length; q++) { const a = f[q], b = f[(q + 1) % f.length]; if (!a[2]) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue;
        const ya = ys[q], yb = ys[(q + 1) % f.length]; if (ya < TERRA + 0.06 && yb < TERRA + 0.06) continue; // a filo di terra: lì il ponte comincia
        const nx = (b[1] - a[1]) / l * verso, nz = -(b[0] - a[0]) / l * verso; if (pieno?.((a[0] + b[0]) / 2 + nx * 0.3, (a[1] + b[1]) / 2 + nz * 0.3)) continue; // contro un muro: né fianco né parapetto
        muro(S, a, b, ya, yb, acqua ? Math.min(sotto[q], ya - 0.05) : FONDO, acqua ? Math.min(sotto[(q + 1) % f.length], yb - 0.05) : FONDO, cFianco, scala(cFianco, 0.72), a[3], verso);
        if (Math.max(ya, yb) - TERRA < 0.25) continue;
        const a2 = [a[0] - nx * GROSSO, a[1] - nz * GROSSO], b2 = [b[0] - nx * GROSSO, b[1] - nz * GROSSO];
        muro(S, a, b, ya + ALTO, yb + ALTO, ya, yb, ISTRIA, ISTRIA, a[3], verso); muro(S, a2, b2, ya + ALTO, yb + ALTO, ya, yb, ISTRIA, ISTRIA_SCURA, a[3], -verso);
        piano(S, [[a[0], ya + ALTO, a[1]], [b[0], yb + ALTO, b[1]], [b2[0], yb + ALTO, b2[1]], [a2[0], ya + ALTO, a2[1]]], ISTRIA); }
    } }
}

function ponte(S, P, seme, pieno) {
  if (P.rete) return ponteRete(S, P, seme, pieno);
  const pietra = seme % 4 === 0 || P.carraio, cFianco = pietra ? ISTRIA_SCURA : MATTONE, cSotto = scala(cFianco, 0.6), pt = P.r.map(q => [q[0], q[1], lungoPonte(P, q[0], q[1])]);
  const N = Math.max(10, Math.min(90, Math.ceil(P.luce / 0.7))), GROSSO = 0.22, ALTO = P.carraio ? 0.9 : 0.95;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, f = fetta(pt, t0 - 1e-9, t1 + 1e-9); if (f.length < 3) continue;
    // il piano di calpestio: ogni fetta è un gradino appena più chiaro o più scuro del vicino
    const cPiano = scala(LASTRA, i % 2 ? 1.0 : 0.9), piatto = []; for (const q of f) piatto.push(q[0], q[1]);
    const tri = earcut(piatto), k = S.v, dy = (impalcato(P, t1) - impalcato(P, t0)) / (P.luce / N), ln = Math.hypot(dy, 1);
    for (const q of f) S.vertice(q[0], impalcato(P, q[2]), q[1], -dy * P.ux / ln, 1 / ln, -dy * P.uz / ln, cPiano, q[0], TETTO, q[1], 2);
    // earcut gira in un verso che dipende dall'anello: si guarda il primo triangolo
    for (let q = 0; q + 2 < tri.length; q += 3) { const a = f[tri[q]], b = f[tri[q + 1]], c = f[tri[q + 2]], su = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; if (su) S.i.push(k + tri[q], k + tri[q + 1], k + tri[q + 2]); else S.i.push(k + tri[q], k + tri[q + 2], k + tri[q + 1]); }
    const tm = (t0 + t1) / 2;
    if (tm > P.a0 && tm < P.a1) { const k2 = S.v; // il sotto dell'arco
      for (const q of f) S.vertice(q[0], intradosso(P, q[2]), q[1], 0, -1, 0, cSotto, q[2] * P.luce, 0, 0, -P.luce);
      for (let q = 0; q + 2 < tri.length; q += 3) { const a = f[tri[q]], b = f[tri[q + 1]], c = f[tri[q + 2]], su = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; if (su) S.i.push(k2 + tri[q], k2 + tri[q + 2], k2 + tri[q + 1]); else S.i.push(k2 + tri[q], k2 + tri[q + 1], k2 + tri[q + 2]); } }
    // i fianchi e il parapetto, lungo i lati veri del ponte (non lungo i tagli fra una fetta e l'altra)
    let area = 0; for (let q = 0; q < f.length; q++) { const a = f[q], b = f[(q + 1) % f.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const verso = area > 0 ? 1 : -1;
    for (let q = 0; q < f.length; q++) {
      const a = f[q], b = f[(q + 1) % f.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue;
      const taglio0 = Math.abs(a[2] - t0) < 1e-6 && Math.abs(b[2] - t0) < 1e-6, taglio1 = Math.abs(a[2] - t1) < 1e-6 && Math.abs(b[2] - t1) < 1e-6; if ((taglio0 && i > 0) || (taglio1 && i < N - 1)) continue;
      if ((a[2] < 0.004 && b[2] < 0.004) || (a[2] > 0.996 && b[2] > 0.996)) continue; // le due testate: lì il ponte tocca terra
      const ya = impalcato(P, a[2]), yb = impalcato(P, b[2]), corso = a[2] * P.luce;
      muro(S, a, b, ya, yb, intradosso(P, a[2]), intradosso(P, b[2]), cFianco, scala(cFianco, 0.72), corso, verso);
      const lungoAsse = Math.abs(b[2] - a[2]) * P.luce > 0.5 * l; if (!lungoAsse || Math.max(ya, yb) - TERRA < 0.25) continue;
      const nx = (b[1] - a[1]) / l * verso, nz = -(b[0] - a[0]) / l * verso, a2 = [a[0] - nx * GROSSO, a[1] - nz * GROSSO], b2 = [b[0] - nx * GROSSO, b[1] - nz * GROSSO];
      if (pieno?.((a[0] + b[0]) / 2 + nx * 0.3, (a[1] + b[1]) / 2 + nz * 0.3)) continue; // il lato sta contro un muro: niente parapetto che esce dalla facciata
      muro(S, a, b, ya + ALTO, yb + ALTO, ya, yb, ISTRIA, ISTRIA, corso, verso); muro(S, a2, b2, ya + ALTO, yb + ALTO, ya, yb, ISTRIA, ISTRIA_SCURA, corso, -verso);
      piano(S, [[a[0], ya + ALTO, a[1]], [b[0], yb + ALTO, b[1]], [b2[0], yb + ALTO, b2[1]], [a2[0], ya + ALTO, a2[1]]], ISTRIA);
    }
  }
}

// rive, ponti, pontili, pozzi e pali della tessera. pieno(x, z): vero dove c'è un edificio (in metri del mondo).
export function laguna(S, t, ox, oz, pieno, rnd, LATO, senza = null) { // senza: i numeri dei luoghi rifatti a mano, di cui non si costruisce il ponte generico
  // le rive: il muro di pietra e mattoni che scende in acqua, col corso bianco in cima
  for (const r of t.r ?? []) { const pt = anello(r, ox, oz); let corso = 0;
    for (let i = 0; i + 1 < pt.length; i++) { const a = pt[i], b = pt[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
      const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; corso += l;
      if (pieno(mx - nx * 0.5, mz - nz * 0.5)) continue; // un palazzo sta proprio sulla riva: il suo muro scende in acqua da sé
      muro(S, a, b, TERRA + 0.04, TERRA + 0.04, 0.5, 0.5, ISTRIA, ISTRIA_SCURA, corso - l); muro(S, a, b, 0.5, 0.5, FONDO, FONDO, MATTONE_BAGNATO, ALGA, corso - l);
      const y = TERRA + 0.04, fuori = 0.06, entro = 0.55;
      piano(S, [[a[0] + nx * fuori, y, a[1] + nz * fuori], [b[0] + nx * fuori, y, b[1] + nz * fuori], [b[0] - nx * entro, y, b[1] - nz * entro], [a[0] - nx * entro, y, a[1] - nz * entro]], ISTRIA, true, [[corso - l, 0], [corso, 0], [corso, fuori + entro], [corso - l, fuori + entro]], 4); } } /* la copertina: conci di pietra d'Istria, coi giunti disegnati dal materiale */
  // i ponti
  (t.k ?? []).forEach((p, n) => { if ((p[5] & 2) && !(p[9] && senza?.has(p[9]))) ponte(S, ponteDi(p, ox, oz), p[1] + p[2] + n, pieno); });
  // i pontili: tavole su pali
  const tavolato = (pts, y, c, spesso) => { const piatto = []; for (const q of pts) piatto.push(q[0], q[1]); const tri = earcut(piatto), k = S.v;
    for (const q of pts) S.vertice(q[0], y, q[1], 0, 1, 0, c, q[0], TETTO, q[1], 2);
    for (let q = 0; q + 2 < tri.length; q += 3) { const a = pts[tri[q]], b = pts[tri[q + 1]], cc = pts[tri[q + 2]], su = (b[1] - a[1]) * (cc[0] - a[0]) - (b[0] - a[0]) * (cc[1] - a[1]) > 0; if (su) S.i.push(k + tri[q], k + tri[q + 1], k + tri[q + 2]); else S.i.push(k + tri[q], k + tri[q + 2], k + tri[q + 1]); }
    let area = 0; for (let q = 0; q < pts.length; q++) { const a = pts[q], b = pts[(q + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    for (let q = 0; q < pts.length; q++) muro(S, pts[q], pts[(q + 1) % pts.length], y, y, y - spesso, y - spesso, scala(c, 0.8), scala(c, 0.6), 0, area > 0 ? 1 : -1); };
  const palo = (x, z, cima) => prisma(S, x, z, 0.1, FONDO, cima, 6, LEGNO_SCURO, LEGNO);
  for (const a of t.a) { if (a[0] !== 14) continue; const pts = anello(a[1], ox, oz); if (pts.length < 3) continue; tavolato(pts, 0.86, LEGNO, 0.16);
    for (let q = 0; q < pts.length; q++) { const p = pts[q]; if (p[0] >= ox && p[0] < ox + LATO && p[1] >= oz && p[1] < oz + LATO && !pieno(p[0], p[1]) && rnd() < 0.7) palo(p[0], p[1], 1.5 + rnd() * 0.5); } }
  for (const o of t.o ?? []) { const [ldm, genere, r] = o, pts = anello(r, ox, oz), mezzo = ldm / 20, sasso = genere === 1, y = sasso ? 0.7 : 0.86, c = sasso ? ISTRIA_SCURA : LEGNO; let fatto = 0, prossimo = 1.5;
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.2) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = uz * mezzo, nz = -ux * mezzo;
      tavolato([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y, c, sasso ? 2.3 : 0.16);
      for (; !sasso && prossimo < fatto + l; prossimo += 3.2) { const d = prossimo - fatto, x = a[0] + ux * d, z = a[1] + uz * d; if (x < ox || x >= ox + LATO || z < oz || z >= oz + LATO) continue; for (const lato of [1, -1]) palo(x + nx * lato * 0.92, z + nz * lato * 0.92, 1.35 + rnd() * 0.5); }
      fatto += l; } }
  // le vere da pozzo: due gradini a otto lati e l'anello di pietra col coperchio di bronzo
  for (let k = 0; k + 1 < (t.w?.length ?? 0); k += 2) { const x = ox + t.w[k] / 10, z = oz + t.w[k + 1] / 10, g = rnd() * 0.8;
    prisma(S, x, z, 1.75, TERRA - 0.05, TERRA + 0.16, 8, ISTRIA_SCURA, ISTRIA, g); prisma(S, x, z, 1.35, TERRA + 0.16, TERRA + 0.32, 8, ISTRIA_SCURA, ISTRIA, g);
    prisma(S, x, z, 0.62, TERRA + 0.32, TERRA + 0.5, 8, ISTRIA, ISTRIA, g, 0.7); prisma(S, x, z, 0.7, TERRA + 0.5, TERRA + 1.12, 8, ISTRIA, ISTRIA, g, 0.66); prisma(S, x, z, 0.74, TERRA + 1.12, TERRA + 1.24, 8, ISTRIA, ISTRIA_SCURA, g); prisma(S, x, z, 0.56, TERRA + 1.24, TERRA + 1.3, 8, BRONZO, BRONZO, g); }
  // i pali: le paline dove si lega la barca (ogni tanto dipinte a fasce) e, in laguna aperta, le bricole a tre pali
  for (let k = 0; k + 2 < (t.d?.length ?? 0); k += 3) { const x = ox + t.d[k] / 10, z = oz + t.d[k + 1] / 10, caso = rnd();
    if (t.d[k + 2] === 1) { const g = rnd() * 6.28; for (let q = 0; q < 3; q++) { const a = g + q * 2.094; prisma(S, x + Math.cos(a) * 0.24, z + Math.sin(a) * 0.24, 0.17, FONDO, 3.0 + (q === 0 ? 0.5 : 0) + rnd() * 0.2, 6, LEGNO_SCURO, LEGNO, g, 0.14); } prisma(S, x, z, 0.36, 2.3, 2.5, 6, BRONZO, BRONZO, g); continue; }
    const cima = 2.3 + rnd() * 1.1;
    if (caso < 0.22) { const tinta = TINTE_PALI[Math.floor(rnd() * TINTE_PALI.length)]; let y = 0.2; prisma(S, x, z, 0.11, FONDO, y, 6, LEGNO_SCURO, LEGNO_SCURO);
      for (let q = 0; y < cima - 0.25; q++, y += 0.42) prisma(S, x, z, 0.115, y, Math.min(cima - 0.25, y + 0.42), 6, q % 2 ? ISTRIA : tinta, ISTRIA); prisma(S, x, z, 0.15, cima - 0.25, cima, 6, tinta, col('#c9a24d')); }
    else prisma(S, x, z, 0.11, FONDO, cima, 6, LEGNO_SCURO, LEGNO, 0, 0.09); }
}

// ---------- le barche ormeggiate ----------
// Lungo le rive, dove il canale è abbastanza largo da lasciar passare le altre. Ogni barca: x, z, giro, genere, tinta.
// Generi (gli stessi di chi naviga, in vita.js): 10 gondola, 11 battello, 12 motoscafo, 13 barca da trasporto, 14 barchino.
export function ormeggi(t, ox, oz, rnd, g, LATO, rada) {
  const out = [], n = Math.round(LATO), acqua = (x, z) => { const i = Math.floor(x), j = Math.floor(z); return i >= 0 && j >= 0 && i < n && j < n && g[j * n + i] === 0; };
  for (const r of t.r ?? []) { const pt = anello(r); let prossima = 4 + rnd() * 14, fatto = 0;
    for (let i = 0; i + 1 < pt.length; i++) { const a = pt[i], b = pt[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = uz, nz = -ux;
      for (; prossima < fatto + l; prossima += (9 + rnd() * 16) * (rada ? 2 : 1)) { const d = prossima - fatto, x = a[0] + ux * d, z = a[1] + uz * d, caso = rnd(), genere = caso < 0.5 ? 14 : caso < 0.68 ? 13 : caso < 0.8 ? 12 : 10;
        const lunga = genere === 10 ? 5.6 : genere === 13 ? 4.6 : genere === 12 ? 4.6 : 2.7, fuori = genere === 10 ? 1.05 : genere === 14 ? 1.15 : 1.5, cx = x + nx * fuori, cz = z + nz * fuori; let libero = cx >= 0 && cx < n && cz >= 0 && cz < n;
        for (const k of [-1, 0, 1]) for (const f of [0, 1.1, 3.4, 5.2]) if (libero && !acqua(cx + ux * lunga * k + nx * f, cz + uz * lunga * k + nz * f)) libero = false; // acqua sotto tutta la barca e di fianco, per chi passa
        if (libero && rnd() < 0.62) out.push(ox + cx, oz + cz, Math.atan2(-uz, ux) + (rnd() < 0.5 ? 0 : Math.PI), genere, Math.floor(rnd() * 96)); }
      fatto += l; } }
  return new Float32Array(out);
}

// ---------- chi naviga ----------
// Una corsa per barca, come per i passanti: (indice della via, metri dall'inizio, velocità, scarto di lato, genere, tinta).
// nei rii stretti (meno di otto metri) si va in fila in mezzo al canale, tutti nello stesso verso: ai lati stanno le barche ormeggiate
export function navi(corse, indice, larga, lungo, rnd, rada) {
  const grande = larga >= 25, medio = larga >= 7, passo = (grande ? 85 : medio ? 110 : 150) * (rada ? 2 : 1);
  for (const verso of larga < 8 ? [indice % 2 ? 1 : -1] : [1, -1]) for (let d = rnd() * passo; d < lungo; d += passo * (0.5 + rnd())) {
    const caso = rnd(); let genere, v;
    if (grande) { genere = caso < 0.26 ? 11 : caso < 0.5 ? 12 : caso < 0.7 ? 13 : caso < 0.86 && larga < 90 ? 10 : 14; }
    else if (medio) { genere = caso < 0.45 ? 10 : caso < 0.65 ? 14 : caso < 0.85 ? 13 : 12; }
    else genere = caso < 0.62 ? 10 : caso < 0.9 ? 14 : 13;
    if (genere === 13 && larga < 4.6) genere = 14; if (genere === 12 && larga < 4.6) genere = 10;
    v = genere === 10 ? 1.0 + rnd() * 0.5 : genere === 11 ? 3.2 + rnd() * 1.2 : genere === 12 ? 3 + rnd() * 2.2 : genere === 13 ? 2 + rnd() * 1.2 : 1.8 + rnd() * 1.6;
    if (!medio) v = Math.min(v, 2.2);
    corse.push(indice, d, verso * v, larga < 8 ? 0 : Math.min(grande ? 9 : 5, larga * 0.23), genere, Math.floor(rnd() * 96)); }
}
