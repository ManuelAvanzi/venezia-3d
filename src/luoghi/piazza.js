// Piazza San Marco rifatta a mano, tutta in codice: le Procuratie Vecchie (15), le Procuratie Nuove (16) e l'Ala Napoleonica (17),
// i tavolini dei caffè sotto i portici e davanti, le due pedane delle orchestrine, i lampioni a tre bracci.
// Il pavimento (trachite e pietra d'Istria) sta in piazza-suolo.js. Basilica, Campanile, Torre, Loggetta, Palazzo e Libreria sono di altri moduli.
import * as THREE from 'three';
import { SOTOPORTEGHI } from './piazza-suolo.js';

export const CENTRO = { x: -25, z: -5, raggio: 235 };
// i lampioni della Piazzetta: si spengono qui se li mette un altro modulo
const LAMPIONI_IN_PIAZZETTA = true;

// ---------- i telai delle tre facciate ----------
// Origine a terra sulla linea di facciata; x corre lungo la facciata (verso destra per chi guarda dalla piazza), y è la quota, z viene verso la piazza.
function telaio(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-uz, 0, ux)).setPosition(a[0], 0, a[1]);
  return { L, M, mondo: (s, d) => [a[0] + ux * s - uz * d, a[1] + uz * s + ux * d], locale: (x, z) => [(x - a[0]) * ux + (z - a[1]) * uz, (z - a[1]) * ux - (x - a[0]) * uz] };
}
const VECCHIE = telaio([-105.5, 8.6], [26.4, -72.7]);
const NUOVE = telaio([41.7, 12.9], [-85.3, 62.9]);
const ALA = telaio([-85.5, 62.6], [-105.1, 9.2]);
const BV = VECCHIE.L / 50, BN = NUOVE.L / 36, SP_V = 0.85, SP_C = 1.05;
// il sottoportego dell'Ala: il varco nella campata di mezzo (da dove a dove lungo la facciata) e fin dove arriva la galleria, cioè al muro di ponente.
// Le misure dei portici (linee di facciata, profondità, passo, pilastri, questo varco) sono ripetute in piazza-suolo.js per chi cammina: vanno cambiate insieme.
const VARCO_ALA = [27, 29.88, -17.55];
// Gli altri sotoporteghi (dei Dai, del Cavalletto, de l'Arco Celeste, del Cappello Nero, di Corte Riva, verso l'Ascension) hanno la pianta in piazza-suolo.js, una per tutti e due.
// Le bocche di una fabbrica nel fondo del suo portico [da dove, a dove lungo la facciata], in ordine
function bocchePortico(n) {
  const o = []; for (const g of SOTOPORTEGHI) if (g.n === n) for (const k in g.bocche) if (g.bocche[k] === 'p') { const a = g.pianta[+k], b = g.pianta[(+k + 1) % g.pianta.length]; o.push([Math.min(a[0], b[0]), Math.max(a[0], b[0])]); }
  return o.sort((a, b) => a[0] - b[0]);
}
// i vani che i sotoporteghi di una fabbrica aprono nei muri esterni: i due capi e fin dove sale il vuoto. Con due telai, portati dal primo al secondo
// (il muro di una fabbrica vicina, addossato a quello in cui si apre la bocca)
function vaniNeiMuri(n, da = null, verso = null) {
  const o = [], porta = q => { if (!da) return q; const w = da.mondo(q[0], q[1]); return verso.locale(w[0], w[1]); };
  for (const g of SOTOPORTEGHI) if (g.n === n) for (const k in g.bocche) if (g.bocche[k] === 'u' || g.bocche[k] === 't') o.push({ a: porta(g.pianta[+k]), b: porta(g.pianta[(+k + 1) % g.pianta.length]), yv: g.alto + 0.15 });
  return o;
}
// la testata del portico delle Procuratie Nuove, dove si apre il passaggio verso l'Ascension, nel telaio della bocca (x dal fianco di ponente della galleria):
// da dove a dove arriva il muro di testata, fin dove sale, e di quanto sta davanti al muro dell'Ala
const TESTATA_NUOVE = [-1.05, 4.56, 6.7, 0.12];

// ---------- i colori (la tela della pietra è quasi bianca: la tinta la danno i vertici) ----------
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const BIANCO = [1, 1, 1], BIANCA = C('#fffdf6'), ISTRIA = C('#f5f1e7'), ISTRIA2 = C('#e8e3d6'), GRIGIA = C('#cdc7b9'), OMBRA = C('#9a9384'), ZOCCOLO = C('#8e8778');
const FERRO = C('#26282a'), GHISA = C('#2c3531'), LEGNO = C('#5a4430'), NERO = C('#131315'), OTTONE = C('#a8873a'), CREMA = C('#ece3cc'), TELA = C('#f3eee0'), AVORIO = C('#f4f1e8');
// sotto i portici la luce arriva di rimbalzo dal selciato: le facce interne si schiariscono di questi fattori
const RIMBALZO = 2.4, LUCE_BOTTEGHE = [1.9, 1.9, 1.9], LUCE_SOFFITTO = [4, 4, 4];
// nei sotoporteghi, più in ombra dei portici: il guadagno delle facce interne, la luce dei travicelli, la trachite del pavimento, l'intonaco dei fianchi
const LUCE_GALLERIA = 1.25, LUCE_TRAVI = [2.4, 2.4, 2.4], TRACHITE = C('#a8a59d'), INTONACO_G = C('#e2d5bd'), GROSSO = 0.45;
const VETRO_ROSA = C('#f0c4c0'), OPALE = C('#f3eee2'), INTONACO_V = C('#e6d6bb'), INTONACO_N = C('#e2d9c6'), PIETRA_A = C('#efeade');

// ---------- un mucchio di triangoli: posizioni, normali, uv e colori, da fondere in una sola geometria ----------
class Mucchio {
  constructor(passo = 4, guadagno = 1) { this.p = []; this.nn = []; this.u = []; this.c = []; this.i = []; this.n = 0; this.T = null; this.k = 1 / passo; this.g = guadagno; }
  // un vertice; se mancano le uv si stendono in metri secondo la faccia (la pietra si ripete ogni quattro metri)
  v(x, y, z, nx, ny, nz, col, u, w) {
    if (u === undefined) { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); if (ay >= ax && ay >= az) { u = x * this.k; w = z * this.k; } else if (ax > az) { u = z * this.k; w = y * this.k; } else { u = x * this.k; w = y * this.k; } }
    if (this.T) { const e = this.T.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const NX = e[0] * nx + e[4] * ny + e[8] * nz, NY = e[1] * nx + e[5] * ny + e[9] * nz, NZ = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(NX, NY, NZ) || 1; x = X; y = Y; z = Z; nx = NX / l; ny = NY / l; nz = NZ / l; }
    this.p.push(x, y, z); this.nn.push(nx, ny, nz); this.u.push(u, w); this.c.push(col[0] * this.g, col[1] * this.g, col[2] * this.g); return this.n++;
  }
  // un quadrilatero: i vertici in senso antiorario per chi lo guarda di fronte; uv = [u0, v0, u1, v1]; col può essere uno per vertice
  quad(a, b, c, d, col, uv) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cc = typeof col[0] === 'number' ? [col, col, col, col] : col, P = [a, b, c, d], k = [];
    for (let q = 0; q < 4; q++) k.push(uv ? this.v(P[q][0], P[q][1], P[q][2], nx, ny, nz, cc[q], q === 0 || q === 3 ? uv[0] : uv[2], q < 2 ? uv[1] : uv[3]) : this.v(P[q][0], P[q][1], P[q][2], nx, ny, nz, cc[q]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  tri(a, b, c, col, uv) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const P = [a, b, c], k = P.map((q, j) => uv ? this.v(q[0], q[1], q[2], nx, ny, nz, col, uv[j][0], uv[j][1]) : this.v(q[0], q[1], q[2], nx, ny, nz, col)); this.i.push(k[0], k[1], k[2]);
  }
  // una scatola; senza: le facce da non fare (t sopra, b sotto, f davanti +z, r dietro -z, l sinistra -x, d destra +x)
  scatola(x0, x1, y0, y1, z0, z1, col, senza = '') {
    if (!senza.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    if (!senza.includes('r')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    if (!senza.includes('d')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    if (!senza.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    if (!senza.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
    if (!senza.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  }
  // un solido di rivoluzione attorno alla verticale per (cx, cz): prof = [[raggio, quota], ...] dal basso; liscio in giro, a spigoli lungo il profilo
  tornio(cx, cz, prof, lati, col, a0 = 0, a1 = Math.PI * 2) {
    for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1]; let nr = y1 - y0, ny = r0 - r1; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      for (let q = 0; q <= lati; q++) { const a = a0 + (a1 - a0) * q / lati, cs = Math.cos(a), sn = Math.sin(a), u = a * (r0 + r1) * 0.5 * this.k;
        const k0 = this.v(cx + cs * r0, y0, cz + sn * r0, cs * nr, ny, sn * nr, col, u, y0 * this.k), k1 = this.v(cx + cs * r1, y1, cz + sn * r1, cs * nr, ny, sn * nr, col, u, y1 * this.k);
        if (q) this.i.push(k0, k0 - 2, k1 - 2, k0, k1 - 2, k1); } }
  }
  disco(cx, y, cz, r, lati, col) { const k0 = this.v(cx, y, cz, 0, 1, 0, col); for (let q = 0; q <= lati; q++) { const a = q / lati * 6.2832; this.v(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, 0, 1, 0, col); if (q) this.i.push(k0, k0 + q + 1, k0 + q); } }
  // un profilo [[z, y], ...] tirato lungo x: si elenca dal basso camminando sulla faccia che si vede (in fuori il sotto, in su il fronte, in dentro il sopra)
  nastro(prof, x0, x1, col) { for (let j = 0; j + 1 < prof.length; j++) { const [z0, y0] = prof[j], [z1, y1] = prof[j + 1]; this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], col); } }
  // un poligono piano nel piano z (di fronte, o di spalle), con i suoi buchi
  poligono(cont, buchi, z, col, dietro = false) {
    const P = cont.map(q => new THREE.Vector2(q[0], q[1])), H = (buchi ?? []).map(h => h.map(q => new THREE.Vector2(q[0], q[1]))), tutti = P.concat(...H);
    const f = THREE.ShapeUtils.triangulateShape(P, H), base = tutti.map(q => this.v(q.x, q.y, z, 0, 0, dietro ? -1 : 1, col));
    for (const t of f) { const a = tutti[t[0]], b = tutti[t[1]], c = tutti[t[2]], anti = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0; if (anti !== dietro) this.i.push(base[t[0]], base[t[1]], base[t[2]]); else this.i.push(base[t[0]], base[t[2]], base[t[1]]); }
  }
  // un poligono orizzontale a quota y, visto da sopra: punti [x, z]
  piano(cont, y, col, uv) {
    const P = cont.map(q => new THREE.Vector2(q[0], q[1])), f = THREE.ShapeUtils.triangulateShape(P, []), base = P.map(q => this.v(q.x, y, q.y, 0, 1, 0, col, uv[0], uv[1]));
    for (const t of f) { const a = P[t[0]], b = P[t[1]], c = P[t[2]], anti = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0; if (anti) this.i.push(base[t[0]], base[t[2]], base[t[1]]); else this.i.push(base[t[0]], base[t[1]], base[t[2]]); }
  }
  // l'imbotte di un vano: la linea [[x, y], ...] corre in senso orario attorno al vuoto (su per lo stipite sinistro, sopra l'arco, giù per il destro)
  imbotte(L, z0, z1, col) {
    const n = L.length, N = [], media = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    for (let j = 0; j + 1 < n; j++) { const dx = L[j + 1][0] - L[j][0], dy = L[j + 1][1] - L[j][1], l = Math.hypot(dx, dy) || 1; N.push([dy / l, -dx / l]); }
    for (let j = 0; j + 1 < n; j++) { const na = j > 0 && N[j - 1][0] * N[j][0] + N[j - 1][1] * N[j][1] > 0.8 ? media(N[j - 1], N[j]) : N[j], nb = j + 2 < n && N[j + 1][0] * N[j][0] + N[j + 1][1] * N[j][1] > 0.8 ? media(N[j], N[j + 1]) : N[j];
      const A = this.v(L[j][0], L[j][1], z0, na[0], na[1], 0, col), B = this.v(L[j + 1][0], L[j + 1][1], z0, nb[0], nb[1], 0, col), Cc = this.v(L[j + 1][0], L[j + 1][1], z1, nb[0], nb[1], 0, col), D = this.v(L[j][0], L[j][1], z1, na[0], na[1], 0, col);
      this.i.push(B, A, D, B, D, Cc); }
  }
  get triangoli() { return this.i.length / 3; }
  geometria() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), SU = new THREE.Vector3(0, 1, 0);
// la matrice di un pezzo messo nel telaio T a (s, y, d), girato attorno alla verticale e scalato
function mat(T, s, y, d, giro = 0, kx = 1, ky = 1, kz = 1) { const m = new THREE.Matrix4().compose(_p.set(s, y, d), _q.setFromAxisAngle(SU, giro), _s.set(kx, ky, kz)); return T ? m.premultiply(T.M) : m; }
function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- le tele: la pietra d'Istria e l'atlante a strisce (ogni striscia si ripete in orizzontale) ----------
const AT = 2048, STR = {};
{ let y = 6; for (const [nome, h] of [['botteghe', 372], ['finestre', 244], ['dorico', 84], ['ionico', 84], ['oculi', 116], ['attico', 212], ['retro', 372], ['coppi', 180], ['pavimento', 116], ['soffitto', 84], ['tinte', 40]]) { STR[nome] = { y, h, v1: 1 - (y + 1) / AT, v0: 1 - (y + h - 1) / AT }; y += h + 12; } }
const uvs = (nome, u0, u1) => [u0, STR[nome].v0, u1, STR[nome].v1];
// una tinta piatta dell'atlante: 0 cotto dei tetti, 1 intonaco, 2 scuro, 3 pietra
const tinta = k => { const u = (k + 0.5) / 4, v = (STR.tinte.v0 + STR.tinte.v1) / 2; return [u, v, u, v]; };
function tela(w, h = w) { const t = document.createElement('canvas'); t.width = w; t.height = h; return t; }
const macchia = (c, x, y, rx, ry, rgb, a) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.save(); c.translate(x, y); c.scale(rx, ry); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
const ov = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.2832); c.fill(); };

function telaPietra() {
  const n = 1024, t = tela(n), c = t.getContext('2d'), r = casuale(7);
  c.fillStyle = '#faf8f2'; c.fillRect(0, 0, n, n);
  // macchie larghe e morbide, ripetute oltre i bordi perché la tela si affianchi a se stessa
  for (let k = 0; k < 220; k++) { const x = r() * n, y = r() * n, q = 30 + r() * 120, sch = 0.35 + r() * 0.6, a = 0.03 + r() * 0.05, scura = r() < 0.55;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx < -q || x + dx > n + q || y + dy < -q || y + dy > n + q) continue; const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); g.addColorStop(0, scura ? `rgba(120,110,94,${a * 0.8})` : `rgba(255,255,255,${a * 1.5})`); g.addColorStop(1, 'rgba(128,128,128,0)');
      c.fillStyle = g; c.save(); c.translate(x + dx, y + dy); c.scale(1, sch); c.translate(-x - dx, -y - dy); c.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); c.restore(); } }
  for (let k = 0; k < 14000; k++) { c.fillStyle = r() < 0.5 ? 'rgba(90,82,70,.06)' : 'rgba(255,255,255,.08)'; c.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); }
  // i corsi dei blocchi: mezzo metro d'altezza, i giunti verticali sfalsati
  for (let j = 0; j < 8; j++) { const y = j * 128; c.fillStyle = 'rgba(86,78,66,.2)'; c.fillRect(0, y, n, 2); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(0, y + 2, n, 1.5);
    for (let q = 0; q < 3; q++) { const x = ((q + (j % 2) * 0.5) * n / 3) % n; c.fillStyle = 'rgba(86,78,66,.15)'; c.fillRect(x, y, 2, 128); } }
  // le colature della pioggia
  for (let k = 0; k < 26; k++) { const x = r() * n, y = r() * n, a = 60 + r() * 220; const g = c.createLinearGradient(0, y, 0, y + a); g.addColorStop(0, 'rgba(96,90,80,.10)'); g.addColorStop(1, 'rgba(96,90,80,0)'); c.fillStyle = g; c.fillRect(x, y, 3 + r() * 9, a); }
  return t;
}

const PITTORI = {
  // il muro di fondo del portico: quattro campate di botteghe con la lunetta sopra
  botteghe(c, W, h, luce) {
    const telai = ['#22302b', '#3a2417', '#1d1d20', '#4a3826'];
    for (let b = 0; b < 4; b++) { c.save(); c.translate(b * 512, 0); c.beginPath(); c.rect(0, 0, 512, h); c.clip();
      const T = telai[b], x0 = 60, x1 = 452, yT = 122, yB = h - 16, q = casuale(40 + b);
      if (luce) { c.fillStyle = '#33210e'; c.fillRect(0, 0, 512, h); }
      else { c.fillStyle = '#d8d2c4'; c.fillRect(0, 0, 512, h); const g = casuale(90 + b); for (let k = 0; k < 900; k++) { c.fillStyle = g() < 0.5 ? 'rgba(90,82,70,.07)' : 'rgba(255,255,255,.09)'; c.fillRect(g() * 512, g() * h, 2 + g() * 3, 1 + g() * 2); }
        for (const x of [0, 474]) { c.fillStyle = '#e7e2d5'; c.fillRect(x, 0, 38, h); c.fillStyle = 'rgba(70,62,50,.28)'; c.fillRect(x ? x - 2 : 38, 0, 2, h); c.fillStyle = '#f0ecdf'; c.fillRect(x - 4, 28, 46, 12); c.fillStyle = 'rgba(70,62,50,.3)'; c.fillRect(x - 4, 40, 46, 2); }
        c.fillStyle = '#cbc4b4'; c.fillRect(0, 0, 512, 14); c.fillStyle = 'rgba(60,52,42,.35)'; c.fillRect(0, 14, 512, 3); c.fillStyle = '#b7b0a0'; c.fillRect(0, h - 16, 512, 16); }
      // la lunetta con la grata a raggiera
      const lun = new Path2D(); lun.ellipse(256, 106, 150, 62, 0, Math.PI, Math.PI * 2); lun.closePath();
      if (luce) { c.fillStyle = b % 2 ? '#1a1208' : '#8a5c26'; c.fill(lun); }
      else { c.fillStyle = '#27303a'; c.fill(lun); c.strokeStyle = '#4a4338'; c.lineWidth = 3; c.beginPath(); for (let k = 1; k < 6; k++) { const a = Math.PI + k * Math.PI / 6; c.moveTo(256, 106); c.lineTo(256 + Math.cos(a) * 150, 106 + Math.sin(a) * 62); } c.stroke(); c.beginPath(); c.ellipse(256, 106, 76, 31, 0, Math.PI, Math.PI * 2); c.stroke(); c.strokeStyle = '#f1ede1'; c.lineWidth = 9; c.stroke(lun); }
      // il telaio di legno e i vetri: [x, y, larghezza, altezza]
      c.fillStyle = luce ? '#0c0804' : T; c.fillRect(x0, yT, x1 - x0, yB - yT);
      if (!luce) { c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(x0, yT, x1 - x0, 3); c.fillStyle = '#b3954f'; c.fillRect(x0 + 10, yT + 12, x1 - x0 - 20, 2); c.fillRect(x0 + 10, yT + 20, x1 - x0 - 20, 1); }
      const vetri = b === 1 ? [[72, 152, 122, 150], [206, 152, 100, 190], [318, 152, 122, 150]] : b === 2 ? [[72, 150, 116, 164], [198, 150, 116, 164], [324, 150, 116, 164]] : b === 3 ? [] : [[74, 152, 364, 156]];
      for (const [x, y, w, a] of vetri) {
        const g = c.createLinearGradient(0, y, 0, y + a); if (luce) { g.addColorStop(0, '#ffd893'); g.addColorStop(1, '#dc9a48'); } else { g.addColorStop(0, '#3b444c'); g.addColorStop(0.5, '#59503f'); g.addColorStop(1, '#6a563a'); }
        c.fillStyle = g; c.fillRect(x, y, w, a);
        if (b === 2) { c.fillStyle = luce ? 'rgba(255,244,214,.5)' : '#cfc6ae'; c.fillRect(x, y, w, a * 0.16); c.fillRect(x, y, w * 0.17, a * 0.9); c.fillRect(x + w * 0.83, y, w * 0.17, a * 0.9); c.fillStyle = luce ? 'rgba(120,70,30,.3)' : 'rgba(80,72,58,.25)'; for (let k = 1; k < 4; k++) { c.fillRect(x + w * 0.17 * k / 4, y + a * 0.16, 1.5, a * 0.74); c.fillRect(x + w - w * 0.17 * k / 4, y + a * 0.16, 1.5, a * 0.74); } }
        else for (let m = 0; m < 2; m++) { const ym = y + a * (0.55 + m * 0.4); c.fillStyle = luce ? 'rgba(70,40,15,.75)' : '#2a241c'; c.fillRect(x + 4, ym, w - 8, 4);
          for (let k = 0, n = Math.round(w / 26); k < n; k++) { const xo = x + 12 + (w - 24) * (k + 0.5) / n + (q() - 0.5) * 6, ao = 14 + q() * 26, lo = 6 + q() * 8, col = ['#b8473a', '#3f6f9a', '#c9a046', '#ddd6c4', '#5d8a6a', '#8a4f7a'][Math.floor(q() * 6)]; c.fillStyle = luce ? 'rgba(130,74,30,.6)' : col; ov(c, xo, ym - ao / 2, lo, ao / 2); } }
        if (!luce) { c.fillStyle = 'rgba(190,210,225,.10)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.5, y); c.lineTo(x + w * 0.2, y + a); c.lineTo(x, y + a); c.closePath(); c.fill(); } }
      // la bottega chiusa: gli scuri di tavole
      if (b === 3 && !luce) { c.fillStyle = 'rgba(0,0,0,.3)'; for (let x = x0 + 28; x < x1; x += 28) c.fillRect(x, yT + 28, 2, yB - yT - 28); c.fillStyle = '#2c2218'; c.fillRect(x0 + 6, yT + 110, x1 - x0 - 12, 7); c.fillRect(x0 + 6, yT + 190, x1 - x0 - 12, 7); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(254, yT + 28, 4, yB - yT - 28); }
      c.restore(); }
  },
  // i vetri delle finestre: otto riquadri, tre accesi di sera
  finestre(c, W, h, luce) {
    for (let k = 0; k < 8; k++) { const x = k * 256, accesa = k === 1 || k === 4 || k === 6, tende = k === 2 || k === 4, scuri = k === 3, velo = k === 7;
      const g = c.createLinearGradient(0, 0, 0, h); if (luce) { g.addColorStop(0, accesa ? '#ffe2a8' : '#000'); g.addColorStop(1, accesa ? '#f0b060' : '#000'); } else { g.addColorStop(0, '#50616d'); g.addColorStop(0.4, '#2b353d'); g.addColorStop(1, '#1b2126'); }
      c.fillStyle = g; c.fillRect(x, 0, 256, h);
      if (scuri && !luce) { c.fillStyle = '#3d3a30'; c.fillRect(x, 0, 256, h); c.fillStyle = 'rgba(0,0,0,.25)'; for (let q = 0; q < 256; q += 22) c.fillRect(x + q, 0, 2, h); }
      if (!luce && !scuri) { const r = c.createLinearGradient(x, 0, x + 256, h); r.addColorStop(0, 'rgba(170,196,214,.30)'); r.addColorStop(0.45, 'rgba(170,196,214,0)'); c.fillStyle = r; c.fillRect(x, 0, 256, h); }
      if (velo) { c.fillStyle = luce ? '#000' : 'rgba(226,220,204,.55)'; c.fillRect(x, 0, 256, h * 0.3); }
      if (tende) for (const sx of [0, 1]) { const xa = x + (sx ? 256 - 62 : 0), g2 = c.createLinearGradient(xa, 0, xa + 62, 0); const pieno = luce ? 'rgba(120,70,30,.55)' : 'rgba(214,206,188,.62)', nullo = luce ? 'rgba(120,70,30,0)' : 'rgba(214,206,188,0)'; g2.addColorStop(sx ? 1 : 0, pieno); g2.addColorStop(sx ? 0.35 : 0.65, pieno); g2.addColorStop(sx ? 0 : 1, nullo); c.fillStyle = g2; c.fillRect(xa, 0, 62, h); if (!luce) { c.fillStyle = 'rgba(90,84,70,.18)'; for (let q = 8; q < 44; q += 12) c.fillRect(sx ? xa + 62 - q : xa + q, 0, 2, h); } }
      c.fillStyle = luce ? (accesa ? 'rgba(60,35,15,.85)' : '#000') : '#d9d3c4'; c.fillRect(x + 122, 0, 12, h); c.fillRect(x, h * 0.34, 256, 7); c.fillRect(x, h * 0.68, 256, 7); }
  },
  // il fregio dorico: triglifi e metope con la patera
  dorico(c, W, h, luce) {
    if (luce) return; c.fillStyle = '#e6e1d5'; c.fillRect(0, 0, W, h); const m = W / 24;
    for (let k = 0; k < 24; k++) { const x = k * m; c.fillStyle = '#f6f2e8'; c.fillRect(x, 6, m * 0.36, h - 12); c.fillStyle = 'rgba(70,62,50,.55)'; for (let q = 0; q < 2; q++) c.fillRect(x + m * 0.12 * (q + 1) - 2, 12, 4, h - 22); c.fillStyle = 'rgba(70,62,50,.32)'; c.fillRect(x + m * 0.36, 6, 3, h - 12);
      const xm = x + m * 0.68; c.fillStyle = 'rgba(80,70,56,.4)'; ov(c, xm + 2, h / 2 + 2, m * 0.17, h * 0.3); c.fillStyle = '#f6f2e8'; ov(c, xm, h / 2, m * 0.17, h * 0.3); c.fillStyle = 'rgba(80,70,56,.35)'; ov(c, xm, h / 2, m * 0.06, h * 0.1); }
    c.fillStyle = 'rgba(60,52,42,.3)'; c.fillRect(0, 0, W, 5); c.fillStyle = '#f0ecdf'; c.fillRect(0, h - 6, W, 6);
  },
  // il fregio ionico: festoni appesi a piccole teste
  ionico(c, W, h, luce) {
    if (luce) return; c.fillStyle = '#e6e1d5'; c.fillRect(0, 0, W, h); const m = W / 16;
    for (let k = 0; k < 16; k++) { const x = k * m; c.strokeStyle = 'rgba(80,70,56,.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 10, 26); c.quadraticCurveTo(x + m / 2, h * 1.2 + 8, x + m - 10, 26); c.stroke(); c.strokeStyle = '#fbf8f0'; c.lineWidth = 9; c.beginPath(); c.moveTo(x + 10, 20); c.quadraticCurveTo(x + m / 2, h * 1.2, x + m - 10, 20); c.stroke();
      for (const xo of [x, x + m]) { c.fillStyle = '#efeadd'; ov(c, xo, 22, 13, 15); c.fillStyle = 'rgba(80,70,56,.4)'; ov(c, xo, 25, 5, 6); } }
    c.fillStyle = 'rgba(60,52,42,.28)'; c.fillRect(0, 0, W, 5);
  },
  // il fregio delle Procuratie Vecchie: un occhio tondo per finestra
  oculi(c, W, h, luce) {
    if (luce) return; c.fillStyle = '#eeeadf'; c.fillRect(0, 0, W, h);
    for (let k = 0; k < 8; k++) { const x = k * 256 + 128, y = h / 2; c.fillStyle = '#f3efe4'; ov(c, x, y, 62, 37); c.fillStyle = 'rgba(70,62,50,.5)'; ov(c, x, y + 2, 52, 31); c.fillStyle = '#20262b'; ov(c, x, y, 46, 27); c.fillStyle = 'rgba(130,150,160,.35)'; ov(c, x - 10, y - 8, 20, 9);
      c.strokeStyle = 'rgba(80,70,56,.35)'; c.lineWidth = 2; c.strokeRect(k * 256 - 32, 24, 64, h - 48); c.strokeRect(k * 256 + 224, 24, 64, h - 48); }
    c.fillStyle = 'rgba(60,52,42,.25)'; c.fillRect(0, 0, W, 4);
  },
  // l'attico dell'Ala Napoleonica: specchi a bassorilievo, un festone e una corona, alternati
  attico(c, W, h, luce) {
    if (luce) return; c.fillStyle = '#efebe0'; c.fillRect(0, 0, W, h);
    for (let k = 0; k < 8; k++) { const x = k * 256; c.fillStyle = '#e1dccf'; c.fillRect(x + 22, 20, 212, h - 40); c.strokeStyle = '#fbf8f0'; c.lineWidth = 5; c.strokeRect(x + 22, 20, 212, h - 40); c.strokeStyle = 'rgba(70,62,50,.4)'; c.lineWidth = 2; c.strokeRect(x + 28, 26, 200, h - 52);
      if (k % 2 === 0) { const xm = x + 128, yt = 72; for (const [dx, col, lw] of [[3, 'rgba(70,62,50,.45)', 17], [0, '#f6f2e8', 15]]) { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = lw; c.beginPath(); c.moveTo(xm + dx - 72, yt + dx); c.quadraticCurveTo(xm + dx, yt + 118 + dx, xm + dx + 72, yt + dx); c.stroke(); c.fillStyle = col; ov(c, xm + dx - 74, yt + dx - 4, 13, 13); ov(c, xm + dx + 74, yt + dx - 4, 13, 13); c.lineWidth = lw * 0.4; c.beginPath(); c.moveTo(xm + dx - 76, yt + dx); c.lineTo(xm + dx - 84, yt + 68 + dx); c.moveTo(xm + dx + 76, yt + dx); c.lineTo(xm + dx + 84, yt + 68 + dx); c.stroke(); c.lineCap = 'butt'; } }
      else { const xm = x + 128, ym = h / 2; for (const [dx, col, lw] of [[3, 'rgba(70,62,50,.45)', 15], [0, '#f0ebe0', 13]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.ellipse(xm + dx, ym + dx, 46, 44, 0, 0, 6.2832); c.stroke(); c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(xm + dx - 50, ym + 30); c.quadraticCurveTo(xm + dx - 86, ym + 62, xm + dx - 72, ym + 20); c.moveTo(xm + dx + 50, ym + 30); c.quadraticCurveTo(xm + dx + 86, ym + 62, xm + dx + 72, ym + 20); c.stroke(); } } }
  },
  // i fianchi e i retri: intonaco chiaro (la tinta la danno i vertici), quattro assi di finestre per quattro piani
  retro(c, W, h, luce) {
    const q = casuale(5);
    if (!luce) { c.fillStyle = '#ece6da'; c.fillRect(0, 0, W, h); const g = casuale(6); for (let k = 0; k < 90; k++) macchia(c, g() * W, g() * h, 80 + g() * 260, 14 + g() * 50, '110,100,84', 0.05 + g() * 0.07);
      c.fillStyle = 'rgba(80,72,60,.22)'; c.fillRect(0, h - 24, W, 24); c.fillStyle = '#d2cbbb'; c.fillRect(0, 0, W, 9); c.fillStyle = 'rgba(60,52,42,.4)'; c.fillRect(0, 9, W, 3); c.fillStyle = '#d9d3c5'; c.fillRect(0, h * 0.745, W, 4); }
    for (let a = 0; a < 4; a++) for (let p = 0; p < 4; p++) { const x = a * 512 + 256, y = 30 + p * 86, lw = 132, la = 58, accesa = q() < 0.3, chiusa = q() < 0.38, verde = (a + p) % 2;
      if (luce) { if (accesa && p < 3 && !chiusa) { c.fillStyle = '#ffd595'; c.fillRect(x - lw / 2, y, lw, la); c.fillStyle = 'rgba(90,50,20,.7)'; c.fillRect(x - 4, y, 8, la); } continue; }
      c.fillStyle = '#f5f1e7'; c.fillRect(x - lw / 2 - 14, y - 6, lw + 28, la + 13); c.fillStyle = '#262d33'; c.fillRect(x - lw / 2, y, lw, la);
      if (p === 3) { if (a % 2 === 0) { c.fillStyle = '#4a3a2a'; c.fillRect(x - lw / 2, y, lw, h - y); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 2, y, 4, h - y); } else { c.strokeStyle = '#15181a'; c.lineWidth = 3; c.beginPath(); for (let k = 1; k < 6; k++) { c.moveTo(x - lw / 2 + k * lw / 6, y); c.lineTo(x - lw / 2 + k * lw / 6, y + la); } c.moveTo(x - lw / 2, y + la / 2); c.lineTo(x + lw / 2, y + la / 2); c.stroke(); } }
      else if (chiusa) { c.fillStyle = verde ? '#4f6652' : '#6b5540'; c.fillRect(x - lw / 2, y, lw, la); c.fillStyle = 'rgba(0,0,0,.22)'; for (let k = 1; k < 9; k++) c.fillRect(x - lw / 2, y + k * la / 9, lw, 1.5); c.fillRect(x - 2, y, 4, la); }
      else { c.fillStyle = '#d9d3c4'; c.fillRect(x - 4, y, 8, la); c.fillRect(x - lw / 2, y + la * 0.4, lw, 3); c.fillStyle = verde ? '#4f6652' : '#6b5540'; c.fillRect(x - lw / 2 - 62, y, 56, la); c.fillRect(x + lw / 2 + 6, y, 56, la); }
      c.fillStyle = 'rgba(60,52,42,.3)'; c.fillRect(x - lw / 2 - 14, y + la + 7, lw + 28, 3); }
  },
  // i coppi
  coppi(c, W, h, luce) {
    if (luce) return; const q = casuale(11); c.fillStyle = '#a8604a'; c.fillRect(0, 0, W, h);
    for (let x = 0; x < W; x += 32) { const base = 150 + q() * 36; for (let y = 0; y < h; y += 12) { const t = q(); c.fillStyle = `rgb(${base + t * 40 | 0},${88 + t * 34 | 0},${64 + t * 24 | 0})`; c.fillRect(x, y, 32, 12); }
      const g = c.createLinearGradient(x, 0, x + 32, 0); g.addColorStop(0, 'rgba(40,20,12,.5)'); g.addColorStop(0.25, 'rgba(40,20,12,0)'); g.addColorStop(0.6, 'rgba(255,230,200,.16)'); g.addColorStop(1, 'rgba(40,20,12,.45)'); c.fillStyle = g; c.fillRect(x, 0, 32, h); }
    c.fillStyle = 'rgba(30,16,10,.22)'; for (let y = 0; y < h; y += 12) c.fillRect(0, y, W, 2);
    for (let k = 0; k < 70; k++) macchia(c, q() * W, q() * h, 30 + q() * 90, 8 + q() * 22, '70,74,50', 0.12 + q() * 0.14);
  },
  // il pavimento dei portici: losanghe di pietra bianca e di rosso di Verona (la striscia vale 16 metri per 5)
  pavimento(c, W, h, luce) {
    c.save(); c.scale(W / 16, h / 5); c.fillStyle = luce ? '#4a3418' : '#d6d0c2'; c.fillRect(0, 0, 16, 5); c.fillStyle = luce ? '#33200e' : '#b08a7e';
    for (let j = 0; j < 5; j++) for (let i = 0; i < 16; i++) { const x = i + 0.5, y = j + 0.5; c.beginPath(); c.moveTo(x, y - 0.5); c.lineTo(x + 0.5, y); c.lineTo(x, y + 0.5); c.lineTo(x - 0.5, y); c.closePath(); c.fill(); }
    c.restore(); if (!luce) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(60,50,40,.22)'); g.addColorStop(0.35, 'rgba(60,50,40,0)'); g.addColorStop(1, 'rgba(60,50,40,.12)'); c.fillStyle = g; c.fillRect(0, 0, W, h); }
  },
  // il soffitto di legno del portico delle Procuratie Vecchie: travicelli e tavole
  soffitto(c, W, h, luce) {
    const q = casuale(3); c.fillStyle = luce ? '#3a2610' : '#8a6c4c'; c.fillRect(0, 0, W, h); const m = W / 18;
    for (let k = 0; k < 18; k++) { const x = k * m, t = q(); c.fillStyle = luce ? '#241606' : `rgb(${98 + t * 22 | 0},${72 + t * 16 | 0},${48 + t * 10 | 0})`; c.fillRect(x, 0, m * 0.34, h); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + m * 0.34, 0, 5, h); c.fillStyle = 'rgba(255,220,170,.07)'; c.fillRect(x, 0, 3, h); }
  },
  tinte(c, W, h, luce) { if (luce) return; ['#a9624b', '#e6dfd0', '#17191c', '#d5cfc1'].forEach((t, k) => { c.fillStyle = t; c.fillRect(k * W / 4, 0, W / 4, h); }); },
};
function teleAtlante() {
  const col = tela(AT), luc = tela(AT / 2); luc.getContext('2d').fillRect(0, 0, AT / 2, AT / 2);
  for (const nome in STR) { const s = STR[nome]; for (const [dest, luce, k] of [[col, false, 1], [luc, true, 0.5]]) { const t = tela(AT, s.h), c = t.getContext('2d'); if (luce) c.fillRect(0, 0, AT, s.h); PITTORI[nome](c, AT, s.h, luce);
    const d = dest.getContext('2d'); d.drawImage(t, 0, s.y * k, AT * k, s.h * k); d.drawImage(t, 0, 0, AT, 1, 0, (s.y - 6) * k, AT * k, 6 * k); d.drawImage(t, 0, s.h - 1, AT, 1, 0, (s.y + s.h) * k, AT * k, 6 * k); } }
  return [col, luc];
}

// ---------- i pezzi che si ripetono ----------
const FINE = globalThis.__veneziaFine ?? 1; /* sui computer gli archi hanno il doppio dei conci */
const arco = (cx, r, ys, n) => { n *= FINE; const o = []; for (let k = 0; k <= n; k++) { const a = Math.PI * (1 - k / n); o.push([cx + r * Math.cos(a), ys + r * Math.sin(a)]); } return o; };
// la ghiera di un arco: una fascia piana appena staccata dal muro
function ghiera(M, cx, ys, r0, r1, n, z, col) { const I = arco(cx, r0, ys, n), E = arco(cx, r1, ys, n); n *= FINE; for (let k = 0; k < n; k++) M.quad([I[k][0], I[k][1], z], [I[k + 1][0], I[k + 1][1], z], [E[k + 1][0], E[k + 1][1], z], [E[k][0], E[k][1], z], col); }
// una cornice modanata lungo x, sporgente di agg dal piano z0
function cornice(M, x0, x1, y0, y1, agg, z0 = 0, col = BIANCA) { const h = y1 - y0; M.nastro([[z0, y0], [z0 + agg * 0.3, y0], [z0 + agg * 0.3, y0 + h * 0.3], [z0 + agg * 0.75, y0 + h * 0.55], [z0 + agg, y0 + h * 0.62], [z0 + agg, y1], [z0, y1]], x0, x1, col); }
// una mezza colonna addossata al muro, col piedistallo: yp piede, y0 inizio del fusto, y1 capitello, y2 cima dell'abaco
function semicolonna(M, x, yp, y0, y1, y2, r, ordine) {
  M.scatola(x - r - 0.1, x + r + 0.1, yp, y0 - 0.1, 0, r + 0.12, ISTRIA2, 'rb');
  M.tornio(x, 0.06, [[r + 0.07, y0 - 0.1], [r, y0 + 0.06], [r * 0.87, y1]], 6, BIANCA, 0, Math.PI);
  if (ordine === 'dorica') { M.tornio(x, 0.06, [[r * 0.87, y1], [r + 0.1, y2 - 0.15]], 6, BIANCA, 0, Math.PI); M.scatola(x - r - 0.14, x + r + 0.14, y2 - 0.15, y2, 0, r + 0.2, BIANCA, 'rt'); }
  else if (ordine === 'ionica') { M.scatola(x - r - 0.03, x + r + 0.03, y1, y2, 0, r + 0.12, BIANCA, 'rt'); for (const v of [-1, 1]) M.scatola(x + v * (r + 0.09) - 0.11, x + v * (r + 0.09) + 0.11, y1 - 0.08, y2 - 0.06, 0.05, r + 0.17, ISTRIA2, 'r'); }
  else { M.tornio(x, 0.06, [[r * 0.9, y1], [r * 0.98, y1 + (y2 - y1) * 0.45], [r + 0.14, y2 - 0.08]], 6, ISTRIA2, 0, Math.PI); M.scatola(x - r - 0.16, x + r + 0.16, y2 - 0.08, y2, 0, r + 0.22, BIANCA, 'rt'); }
}

// un'arcata del portico delle Procuratie Vecchie: pilastro a metà sui due lati, arco a tutto sesto; "dentro" è la faccia verso il portico
function arcataVecchie() {
  const F = new Mucchio(), D = new Mucchio(4, RIMBALZO), B = BV, c = B / 2, r = c - 0.42, y0 = 1.16, ys = 4.95, yt = 6.95, sp = SP_V, n = 12;
  const vano = [[c - r, y0], ...arco(c, r, ys, n), [c + r, y0]], cont = [[0, y0], ...vano, [B, y0], [B, yt], [0, yt]];
  F.poligono(cont, null, 0, ISTRIA); D.poligono(cont, null, -sp, ISTRIA2, true);
  // l'imbotte sta con le facce interne: di sera prende la luce del portico
  D.g = 1; D.imbotte(vano, 0, -sp, GRIGIA); D.g = RIMBALZO;
  ghiera(F, c, ys, r, r + 0.2, n, 0.03, BIANCA);
  for (const [xa, xb, senza] of [[0, 0.47, 'lb'], [B - 0.47, B, 'db']]) { F.scatola(xa, xb, 1.0, 1.6, -sp - 0.04, 0.06, ISTRIA2, senza); F.scatola(xa, xb, ys - 0.24, ys, -sp - 0.05, 0.07, BIANCA, senza); }
  F.scatola(c - 0.16, c + 0.16, ys + r - 0.1, yt, 0, 0.13, BIANCA, 'rb');
  F.scatola(c - 0.02, c + 0.02, 5.42, ys + r, -sp / 2 - 0.02, -sp / 2 + 0.02, FERRO, 'tb');
  return { fuori: F, dentro: D };
}
// una finestra dei piani alti delle Procuratie Vecchie: l'arco sulla colonnina (a cavallo del confine), alta 3,5 m dal davanzale
function finestraVecchie() {
  const F = new Mucchio(), w = BV / 2, c = w / 2, r = c - 0.15, ys = 2.3, yt = 3.5, n = 8, fondo = 0.36, giro = arco(c, r, ys, n);
  F.poligono([[0, ys], ...giro, [w, ys], [w, yt], [0, yt]], null, 0, ISTRIA); F.imbotte(giro, 0, -fondo, GRIGIA); ghiera(F, c, ys, r, r + 0.12, n, 0.03, BIANCA);
  F.scatola(-0.17, 0.17, 0, 0.16, -fondo, 0.04, ISTRIA2, 'br');
  F.tornio(0, -fondo / 2, [[0.13, 0.16], [0.11, 1.95]], 6, BIANCA); F.tornio(0, -fondo / 2, [[0.11, 1.95], [0.2, 2.2]], 6, ISTRIA2);
  F.scatola(-0.2, 0.2, 2.2, ys, -fondo, 0.05, BIANCA, 'rt');
  return F;
}
// un merlo della cresta delle Procuratie Vecchie
function merlo() {
  const M = new Mucchio(), P = [[-0.3, 0], [0.3, 0], [0.3, 0.26], [0.14, 0.4], [0.23, 0.74], [0, 1.1], [-0.23, 0.74], [-0.14, 0.4], [-0.3, 0.26]];
  M.poligono(P, null, 0.1, BIANCA); M.poligono(P, null, -0.1, ISTRIA2, true);
  for (let k = 1; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; M.quad([a[0], a[1], 0.1], [a[0], a[1], -0.1], [b[0], b[1], -0.1], [b[0], b[1], 0.1], ISTRIA); }
  return M;
}
// una campata delle fabbriche classiche (Procuratie Nuove e Ala): ordine dorico con l'arco, ordine ionico con la finestra ad arco e la balaustra
function campataClassica() {
  const F = new Mucchio(), D = new Mucchio(4, RIMBALZO), B = BN, c = B / 2, sp = SP_C;
  { const r = 1.2, y0 = 1.3, ys = 4.45, yt = 6.45, n = 12, vano = [[c - r, y0], ...arco(c, r, ys, n), [c + r, y0]], cont = [[0, y0], ...vano, [B, y0], [B, yt], [0, yt]];
    F.poligono(cont, null, 0, ISTRIA); D.poligono(cont, null, -sp, ISTRIA2, true); D.g = 1; D.imbotte(vano, 0, -sp, GRIGIA); D.g = RIMBALZO; ghiera(F, c, ys, r, r + 0.22, n, 0.04, BIANCA);
    F.scatola(0.3, c - r + 0.06, ys - 0.2, ys, -sp - 0.05, 0.08, BIANCA, 'b'); F.scatola(c + r - 0.06, B - 0.3, ys - 0.2, ys, -sp - 0.05, 0.08, BIANCA, 'b');
    F.scatola(c - 0.17, c + 0.17, ys + r - 0.15, yt, 0, 0.2, BIANCA, 'rb'); F.scatola(c - 0.12, c + 0.12, ys + r + 0.08, ys + r + 0.44, 0.2, 0.31, ISTRIA2, 'r');
    F.scatola(c - 0.02, c + 0.02, 5.05, ys + r, -sp / 2 - 0.02, -sp / 2 + 0.02, FERRO, 'tb');
    semicolonna(F, 0, 1.0, 1.85, 6.0, 6.45, 0.37, 'dorica'); }
  { const r = 0.72, y0 = 9.5, ys = 11.75, yb = 8.4, yt = 13.55, n = 8, vano = [[c - r, y0], ...arco(c, r, ys, n), [c + r, y0]];
    F.poligono([[0, yb], [B, yb], [B, yt], [0, yt]], [vano], 0, ISTRIA); F.imbotte(vano, 0, -0.42, GRIGIA); F.quad([c - r, y0, 0], [c + r, y0, 0], [c + r, y0, -0.42], [c - r, y0, -0.42], GRIGIA);
    ghiera(F, c, ys, r, r + 0.16, n, 0.04, BIANCA); F.scatola(c - 0.11, c + 0.11, ys + r - 0.08, ys + r + 0.42, 0, 0.16, BIANCA, 'rb');
    for (const v of [-1, 1]) { const x = c + v * (r + 0.2); F.tornio(x, 0.15, [[0.115, y0], [0.1, ys - 0.2]], 6, BIANCA); F.scatola(x - 0.17, x + 0.17, ys - 0.2, ys, 0, 0.32, ISTRIA2, 'r'); }
    // la balaustra fra i piedistalli
    F.scatola(0.5, B - 0.5, yb, yb + 0.14, 0, 0.36, ISTRIA2, 'rb'); F.scatola(0.5, B - 0.5, 9.3, 9.46, 0.04, 0.34, BIANCA, 'r');
    F.quad([0.5, yb + 0.14, 0.02], [B - 0.5, yb + 0.14, 0.02], [B - 0.5, 9.3, 0.02], [0.5, 9.3, 0.02], OMBRA);
    for (let k = 0; k < 7; k++) { const x = 0.5 + (B - 1) * (k + 0.5) / 7; F.tornio(x, 0.19, [[0.05, yb + 0.14], [0.11, yb + 0.42], [0.05, 9.3]], 4, BIANCA, Math.PI / 4, Math.PI * 2.25); }
    semicolonna(F, 0, yb, 9.6, 13.2, 13.55, 0.31, 'ionica'); }
  return { fuori: F, dentro: D };
}
// il terzo ordine delle Procuratie Nuove: corinzio, con la finestra a timpano (triangolare o curvo, alternati)
function campataTerzo(curvo) {
  const F = new Mucchio(), B = BN, c = B / 2, yb = 15.4, yt = 20.05, x0 = c - 0.6, x1 = c + 0.6, y0 = 16.7, y1 = 19.1, luce = [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
  F.poligono([[0, yb], [B, yb], [B, yt], [0, yt]], [luce], 0, ISTRIA); F.imbotte([...luce, luce[0]], 0, -0.32, GRIGIA);
  F.poligono([[x0 - 0.2, y0 - 0.1], [x1 + 0.2, y0 - 0.1], [x1 + 0.2, y1 + 0.2], [x0 - 0.2, y1 + 0.2]], [luce], 0.05, BIANCA);
  F.scatola(x0 - 0.3, x1 + 0.3, y0 - 0.16, y0, 0, 0.2, BIANCA, 'r'); F.scatola(x0 - 0.32, x1 + 0.32, y1 + 0.2, y1 + 0.32, 0, 0.24, BIANCA, 'r');
  const yp = y1 + 0.32, hw = 0.92, zt = 0.2;
  if (!curvo) { F.tri([c - hw, yp, zt], [c + hw, yp, zt], [c, yp + 0.5, zt], ISTRIA2); F.quad([c - hw, yp, zt], [c, yp + 0.5, zt], [c, yp + 0.5, 0], [c - hw, yp, 0], BIANCA); F.quad([c, yp + 0.5, zt], [c + hw, yp, zt], [c + hw, yp, 0], [c, yp + 0.5, 0], BIANCA); }
  else { const n = 5, P = []; for (let k = 0; k <= n; k++) { const a = Math.PI * (1 - k / n); P.push([c + hw * Math.cos(a), yp + 0.42 * Math.sin(a)]); }
    for (let k = 0; k < n; k++) { F.tri([c, yp, zt], [P[k + 1][0], P[k + 1][1], zt], [P[k][0], P[k][1], zt], ISTRIA2); F.quad([P[k][0], P[k][1], zt], [P[k + 1][0], P[k + 1][1], zt], [P[k + 1][0], P[k + 1][1], 0], [P[k][0], P[k][1], 0], BIANCA); } }
  F.quad([x0 - 0.2, yb + 0.25, 0.03], [x1 + 0.2, yb + 0.25, 0.03], [x1 + 0.2, y0 - 0.3, 0.03], [x0 - 0.2, y0 - 0.3, 0.03], ISTRIA2);
  semicolonna(F, 0, yb, 16.45, 19.55, 20.05, 0.27, 'corinzia');
  return F;
}
// una statua dell'attico: una figura togata sul suo plinto
function statua() {
  const M = new Mucchio(); M.scatola(-0.42, 0.42, 0, 0.35, -0.32, 0.32, ISTRIA2, 'b');
  M.T = new THREE.Matrix4().makeScale(1, 1, 0.72);
  // la veste fino alle spalle, il collo e la testa
  M.tornio(0, 0, [[0.33, 0.35], [0.27, 1.1], [0.3, 1.7], [0.37, 2.2], [0.34, 2.36], [0.12, 2.47]], 8, BIANCA);
  M.tornio(0, 0, [[0.1, 2.47], [0.17, 2.6], [0.18, 2.74], [0.12, 2.88], [0.03, 2.93]], 8, BIANCA);
  // un braccio piegato sul petto, l'altro lungo il fianco col lembo del mantello
  M.T = null; M.scatola(-0.42, 0.1, 1.72, 1.9, 0.1, 0.3, BIANCA); M.scatola(0.3, 0.46, 1.2, 2.2, -0.12, 0.12, BIANCA); M.scatola(-0.47, -0.31, 1.75, 2.25, -0.1, 0.12, BIANCA);
  return M;
}
// il tavolino col tovagliato, la sedia (il davanti è verso +z)
function tavolino() { const M = new Mucchio(); M.disco(0, 0.03, 0, 0.21, 8, FERRO); M.tornio(0, 0, [[0.03, 0.03], [0.03, 0.56]], 4, FERRO); M.tornio(0, 0, [[0.4, 0.5], [0.36, 0.74]], 10, AVORIO); M.disco(0, 0.74, 0, 0.36, 10, BIANCO); return M; }
function sedia() {
  const M = new Mucchio(); M.scatola(-0.2, 0.2, 0.43, 0.47, -0.2, 0.2, BIANCO, 'b');
  M.quad([-0.2, 0.5, -0.2], [0.2, 0.5, -0.2], [0.2, 0.92, -0.27], [-0.2, 0.92, -0.27], BIANCO); M.quad([0.2, 0.5, -0.21], [-0.2, 0.5, -0.21], [-0.2, 0.92, -0.28], [0.2, 0.92, -0.28], AVORIO);
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) M.tornio(x, z, [[0.018, 0], [0.018, z < 0 ? 0.52 : 0.43]], 3, GRIGIA);
  return M;
}
// il lampione a tre bracci: la ghisa e, a parte, i vetri rosati dei tre fanali
function lampione() {
  const M = new Mucchio(), G = new Mucchio(), t = 0.028;
  const fanale = (x, y) => { M.tornio(x, 0, [[0.03, y], [0.1, y + 0.07]], 6, GHISA); G.tornio(x, 0, [[0.1, y + 0.07], [0.19, y + 0.5]], 6, VETRO_ROSA); M.tornio(x, 0, [[0.21, y + 0.5], [0.07, y + 0.64], [0.02, y + 0.78]], 6, GHISA); };
  M.scatola(-0.3, 0.3, 0, 0.22, -0.3, 0.3, GRIGIA, 'b');
  M.tornio(0, 0, [[0.2, 0.22], [0.22, 0.5], [0.12, 0.95], [0.15, 1.05], [0.075, 1.3], [0.055, 3.5], [0.09, 3.56], [0.045, 3.7], [0.04, 4.3]], 6, GHISA);
  for (const v of [-1, 1]) { const P = [[0.05, 3.5], [0.36, 3.4], [0.66, 3.52], [0.78, 3.8]];
    for (let k = 0; k + 1 < P.length; k++) { const x0 = v * P[k][0], y0 = P[k][1], x1 = v * P[k + 1][0], y1 = P[k + 1][1], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), px = -dy / l * t, py = dx / l * t;
      M.quad([x0 + px, y0 + py, t], [x1 + px, y1 + py, t], [x1 + px, y1 + py, -t], [x0 + px, y0 + py, -t], GHISA); M.quad([x0 - px, y0 - py, -t], [x1 - px, y1 - py, -t], [x1 - px, y1 - py, t], [x0 - px, y0 - py, t], GHISA);
      M.quad([x0 - px, y0 - py, t], [x1 - px, y1 - py, t], [x1 + px, y1 + py, t], [x0 + px, y0 + py, t], GHISA); M.quad([x1 - px, y1 - py, -t], [x0 - px, y0 - py, -t], [x0 + px, y0 + py, -t], [x1 + px, y1 + py, -t], GHISA); }
    fanale(v * 0.78, 3.8); }
  fanale(0, 4.3);
  return { ghisa: M, lume: G };
}
// il globo che pende in ogni arcata
function globo() { const M = new Mucchio(); M.tornio(0, 0, [[0.03, -0.2], [0.19, -0.06], [0.19, 0.06], [0.03, 0.2]], 6, OPALE); return M; }

// un camino alla veneziana, a campana
function camino() { const M = new Mucchio(); M.scatola(-0.28, 0.28, 0, 1.9, -0.28, 0.28, C('#d9ccb4'), 'bt'); M.tornio(0, 0, [[0.3, 1.9], [0.62, 2.6], [0.62, 2.8]], 8, C('#cdbfa6')); M.disco(0, 2.8, 0, 0.62, 8, C('#3a332b')); return M; }
// la tenda bianca di un'arcata, aperta e legata ai due pilastri (raggio 1, imposta a quota 0: si scala sull'arco)
function tenda() {
  const M = new Mucchio(), P = [], ombra = C('#cfc8b6');
  for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; P.push([Math.cos(a), Math.sin(a)]); }
  P.push([-1, -1.6], [-0.8, -0.98], [-0.62, -0.5], [-0.42, -0.06], [-0.2, 0.29], [0, 0.45], [0.2, 0.29], [0.42, -0.06], [0.62, -0.5], [0.8, -0.98], [1, -1.6]);
  M.poligono(P, null, 0, TELA); M.poligono(P, null, -0.02, ombra, true);
  return M;
}

// ---------- pezzi fatti una volta sola ----------
// le due falde (o il padiglione, se p > 0) sopra un rettangolo A B C D: A-B è la gronda davanti, C-D quella dietro, il colmo corre a metà
function falde(M, A, B, Cc, D, yg, alt, p = 0) {
  const lung = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / lung, uz = (B[1] - A[1]) / lung, larg = Math.hypot(D[0] - A[0], D[1] - A[1]);
  const a = [A[0], yg, A[1]], b = [B[0], yg, B[1]], c = [Cc[0], yg, Cc[1]], d = [D[0], yg, D[1]], r0 = [(A[0] + D[0]) / 2 + ux * p, yg + alt, (A[1] + D[1]) / 2 + uz * p], r1 = [(B[0] + Cc[0]) / 2 - ux * p, yg + alt, (B[1] + Cc[1]) / 2 - uz * p];
  const s = STR.coppi, k = 1 / 12; M.quad(a, b, r1, r0, BIANCO, [0, s.v0, lung * k, s.v1]); M.quad(c, d, r0, r1, BIANCO, [0, s.v0, lung * k, s.v1]);
  if (p > 0) { M.tri(d, a, r0, BIANCO, [[0, s.v0], [larg * k, s.v0], [larg * k / 2, s.v1]]); M.tri(b, c, r1, BIANCO, [[0, s.v0], [larg * k, s.v0], [larg * k / 2, s.v1]]); }
  else { const u = tinta(1); M.tri(d, a, r0, BIANCO, [[u[0], u[1]], [u[0], u[1]], [u[0], u[1]]]); M.tri(b, c, r1, BIANCO, [[u[0], u[1]], [u[0], u[1]], [u[0], u[1]]]); }
}
// i muri del corpo lungo una spezzata [[s, d], ...] che gira col dentro a sinistra: intonaco con le finestre da terra a y1, e sotto il muro che scende in acqua
// vani: le uscite dei sotoporteghi { a, b, yv }; dove i due capi cadono su un tratto il muro resta vuoto da terra a yv e riprende sopra
function muri(S, P, y1, col, y0 = 1, vani = null) {
  const A = S.atlante, R = STR.retro; let corso = 0;
  for (let k = 0; k + 1 < P.length; k++) { const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = (b[0] - a[0]) / l, ed = (b[1] - a[1]) / l, p = t => [a[0] + ex * t, a[1] + ed * t], qui = [];
    for (const v of vani ?? []) { const ta = (v.a[0] - a[0]) * ex + (v.a[1] - a[1]) * ed, tb = (v.b[0] - a[0]) * ex + (v.b[1] - a[1]) * ed, t0 = Math.min(ta, tb), t1 = Math.max(ta, tb);
      if (Math.abs((v.a[0] - a[0]) * ed - (v.a[1] - a[1]) * ex) < 0.15 && Math.abs((v.b[0] - a[0]) * ed - (v.b[1] - a[1]) * ex) < 0.15 && t0 > -0.01 && t1 < l + 0.01) qui.push([t0, t1, v.yv]); }
    qui.sort((m, n) => m[0] - n[0]); qui.push([l, l, 0]); let da = 0;
    for (const [t0, t1, yv] of qui) {
      if (t0 > da + 0.001) { const m = p(da), n = p(t0); A.quad([n[0], y0, n[1]], [m[0], y0, m[1]], [m[0], y1, m[1]], [n[0], y1, n[1]], col, y0 > 1 ? tinta(1) : uvs('retro', (corso + l - t0) / 16, (corso + l - da) / 16)); }
      if (t1 > t0) { const m = p(t0), n = p(t1); A.quad([n[0], yv, n[1]], [m[0], yv, m[1]], [m[0], y1, m[1]], [n[0], y1, n[1]], col, [(corso + l - t1) / 16, R.v0 + (R.v1 - R.v0) * (yv - 1) / (y1 - 1), (corso + l - t0) / 16, R.v1]); }
      da = t1; }
    if (y0 <= 1) A.quad([b[0], -1.5, b[1]], [a[0], -1.5, a[1]], [a[0], y0, a[1]], [b[0], y0, b[1]], ZOCCOLO, tinta(3)); corso += l; }
}
// i vetri di una fila di finestre larghe "passo", a gruppi di quattro presi a caso dall'atlante
function vetrata(S, x0, n, passo, y0, y1, z) { for (let k = 0; k < n; k += 4) { const m = Math.min(4, n - k), j = Math.floor(S.caso() * 8); S.atlante.quad([x0 + k * passo, y0, z], [x0 + (k + m) * passo, y0, z], [x0 + (k + m) * passo, y1, z], [x0 + k * passo, y1, z], BIANCO, uvs('finestre', j / 8, (j + m) / 8)); } }

// ---------- i sotoporteghi ----------
// un poligono orizzontale [[s, d], ...] a quota y, che si vede da sopra (un pavimento) o da sotto (un soffitto); uv: per ogni punto, se serve
function solaio(M, cont, y, col, sotto, uv = null) {
  const P = cont.map(q => new THREE.Vector2(q[0], q[1])), f = THREE.ShapeUtils.triangulateShape(P, []), ny = sotto ? -1 : 1;
  const base = P.map(q => { if (!uv) return M.v(q.x, y, q.y, 0, ny, 0, col); const u = uv(q); return M.v(q.x, y, q.y, 0, ny, 0, col, u[0], u[1]); });
  for (const t of f) { const a = P[t[0]], b = P[t[1]], c = P[t[2]], anti = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0; if (anti !== sotto) M.i.push(base[t[0]], base[t[2]], base[t[1]]); else M.i.push(base[t[0]], base[t[1]], base[t[2]]); }
}
// La bocca di un sotoportego sul lato k della sua pianta: un muro grosso quarantacinque centimetri con l'arco largo quanto il lato.
// Nel telaio della bocca x corre lungo il lato e z esce dalla galleria. Tipo 'p': nel fondo del portico, pietra fino al soffitto del portico (yt),
// e il pavimento del portico (yp) scende in galleria; 'u': nel muro del corpo, che lì è rimasto vuoto fino a yv, con la cornice di pietra;
// 't': nella testata di un portico vicino, che si rifà qui con l'arco [da dove, a dove, fin dove in alto, quanto davanti al muro]
function bocca(S, T, g, k, yp, yt, testata) {
  const P = S.pietra, D = S.dentro, pt = g.pianta, a = pt[k], b = pt[(k + 1) % pt.length], tipo = g.bocche[k], l = Math.hypot(a[0] - b[0], a[1] - b[1]), ex = (a[0] - b[0]) / l, ez = (a[1] - b[1]) / l;
  const r = l / 2, ys = g.alto - 0.2 - r, giro = arco(r, r, ys, 10), zf = tipo === 't' ? testata[3] : 0;
  P.T = D.T = new THREE.Matrix4().multiplyMatrices(T.M, new THREE.Matrix4().makeBasis(new THREE.Vector3(ex, 0, ez), SU, new THREE.Vector3(-ez, 0, ex)).setPosition(b[0], 0, b[1]));
  D.g = RIMBALZO;
  if (tipo === 'p') { D.poligono([...giro, [l, yt], [0, yt]], null, 0, ISTRIA); ghiera(D, r, ys, r, r + 0.2, 10, 0.03, BIANCA); }
  else if (tipo === 'u') { P.poligono([...giro, [l, g.alto + 0.15], [0, g.alto + 0.15]], null, 0, ISTRIA2); ghiera(P, r, ys, r, r + 0.2, 10, 0.03, BIANCA); }
  else { D.poligono([[testata[0], yp], [0, yp], ...giro, [l, yp], [testata[1], yp], [testata[1], testata[2]], [testata[0], testata[2]]], null, zf, ISTRIA2); ghiera(D, r, ys, r, r + 0.2, 10, zf + 0.03, BIANCA); }
  // l'imbotte, il rovescio del muro verso la galleria (largo più del vano: dove la galleria arriva di sbieco chiude lo spigolo) e la soglia in discesa
  D.g = tipo === 'u' ? 1 : LUCE_GALLERIA; D.imbotte([[0, 1], ...giro, [l, 1]], zf, -GROSSO, ISTRIA2);
  D.g = LUCE_GALLERIA; D.poligono([[-0.35, 1], [0, 1], ...giro, [l, 1], [l + 0.35, 1], [l + 0.35, g.alto], [-0.35, g.alto]], null, -GROSSO, INTONACO_G, true);
  if (tipo !== 'u') D.quad([0, yp, zf], [l, yp, zf], [l, 1.02, zf - 1.6], [0, 1.02, zf - 1.6], TRACHITE);
}
// I sotoporteghi di una fabbrica: il pavimento di trachite, i fianchi intonacati, il soffitto di travicelli come quello del portico, e le bocche.
// Stanno chiusi dentro il corpo: le facce guardano tutte in dentro, così il sole non entra che dalle bocche.
function sotoporteghi(S, T, n, yp, yt, testata = null) {
  const D = S.dentro, A = S.atlante, vs = (STR.soffitto.v0 + STR.soffitto.v1) / 2;
  for (const g of SOTOPORTEGHI) { if (g.n !== n) continue; const pt = g.pianta, m = pt.length;
    // i travicelli corrono di traverso al fianco più lungo
    let lungo = 0, tx = 1, td = 0; for (let k = 0; k < m; k++) { const a = pt[k], b = pt[(k + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!g.bocche[k] && l > lungo) { lungo = l; tx = (b[0] - a[0]) / l; td = (b[1] - a[1]) / l; } }
    S.pietra.T = D.T = A.T = T.M; D.g = LUCE_GALLERIA;
    solaio(D, pt, 1.02, TRACHITE, false); solaio(A, pt, g.alto, LUCE_TRAVI, true, q => [(q.x * tx + q.y * td) / 8, vs]);
    for (let k = 0; k < m; k++) { const a = pt[k], b = pt[(k + 1) % m];
      if (!g.bocche[k]) { D.T = T.M; D.g = LUCE_GALLERIA; D.quad([a[0], 1, a[1]], [b[0], 1, b[1]], [b[0], g.alto, b[1]], [a[0], g.alto, a[1]], INTONACO_G); }
      else if (g.bocche[k] !== 'i') bocca(S, T, g, k, yp, yt, testata); } }
  S.pietra.T = D.T = A.T = T.M; D.g = RIMBALZO;
}

function vecchie(S) {
  const T = VECCHIE, L = T.L, B = BV, w = B / 2, pr = 4.7, sp = SP_V, P = S.pietra, D = S.dentro, A = S.atlante; P.T = D.T = A.T = T.M;
  for (let k = 0; k < 50; k++) { S.arcateV.push(mat(T, k * B, 0, 0)); S.globi.push(mat(T, (k + 0.5) * B, 5.22, -sp / 2)); if (S.caso() < 0.6) S.tende.push(mat(T, (k + 0.5) * B, 4.95, -sp + 0.14, 0, B / 2 - 0.42, B / 2 - 0.42, 1)); }
  for (let s = 6; s < 160; s += 12.5) S.camini.push(mat(T, s + S.caso() * 4, 17.5, -20.5 - 0.02 * s, S.caso() * 0.5));
  for (let k = 0; k < 100; k++) { S.finestreV.push(mat(T, k * w, 8.25, 0), mat(T, k * w, 13.15, 0, 0, 1, 3.25 / 3.5)); S.merli.push(mat(T, (k + 0.5) * w, 18.4, 0.14)); }
  // il gradino, il pavimento, le botteghe, il soffitto di legno con le sue travi
  P.nastro([[0.34, 1.0], [0.34, 1.16], [0, 1.16]], 0, L, ISTRIA2);
  A.quad([0, 1.162, 0], [L, 1.162, 0], [L, 1.162, -pr], [0, 1.162, -pr], BIANCO, uvs('pavimento', 0, L / 16));
  // le botteghe si interrompono dove si apre un sotoportego: lì la bottega lascia il posto all'arco di pietra, fra le sue due lesene
  { let da = 0; for (const [va, vb] of [...bocchePortico(15), [L, L]]) { A.quad([da, 1.16, -pr], [va, 1.16, -pr], [va, 6.5, -pr], [da, 6.5, -pr], LUCE_BOTTEGHE, uvs('botteghe', da / L * 12.5, va / L * 12.5)); da = vb; } }
  A.quad([0, 6.5, -pr], [L, 6.5, -pr], [L, 6.5, -sp], [0, 6.5, -sp], LUCE_SOFFITTO, uvs('soffitto', 0, L / 8));
  for (let k = 0; k <= 50; k++) D.scatola(k * B - 0.15, k * B + 0.15, 6.2, 6.5, -pr, -sp, LEGNO, 'tfr');
  D.quad([0, 1.16, 0], [0, 1.16, -pr], [0, 6.5, -pr], [0, 6.5, 0], ISTRIA2); D.quad([L, 1.16, -pr], [L, 1.16, 0], [L, 6.5, 0], [L, 6.5, -pr], ISTRIA2);
  // sopra le arcate: marcapiani, parapetti, il fregio degli occhi e il cornicione
  cornice(P, 0, L, 6.95, 7.35, 0.32); P.quad([0, 7.35, 0], [L, 7.35, 0], [L, 8.13, 0], [0, 8.13, 0], ISTRIA2); cornice(P, 0, L, 8.13, 8.25, 0.14);
  cornice(P, 0, L, 11.75, 12.35, 0.4); P.quad([0, 12.35, 0], [L, 12.35, 0], [L, 13.03, 0], [0, 13.03, 0], ISTRIA2); cornice(P, 0, L, 13.03, 13.15, 0.14);
  cornice(P, 0, L, 16.4, 16.7, 0.12); A.quad([0, 16.7, 0.03], [L, 16.7, 0.03], [L, 17.9, 0.03], [0, 17.9, 0.03], BIANCO, uvs('oculi', 0, 12.5)); cornice(P, 0, L, 17.9, 18.4, 0.62);
  vetrata(S, 0, 100, w, 8.25, 11.75, -0.4); vetrata(S, 0, 100, w, 13.15, 16.4, -0.4);
  // il corpo: i muri di fianco e di dietro (sul rio scendono in acqua) e i tetti di coppi
  const pianta = [[0, 0], [0, -4.9], [-14.4, -8.2], [-10.6, -21.8], [16.9, -24.1], [34.5, -25.3], [48, -25.8], [60.2, -25.3], [85.8, -24.7], [108.4, -26.7], [120.4, -27.5], [150.1, -27.9], [150, -25.6], [164.3, -25.6], [164.7, -8.3], [154.9, -8.4], [154.9, 0]];
  muri(S, pianta, 17.4, INTONACO_V, 1, vaniNeiMuri(15)); A.piano(pianta, 17.4, BIANCO, tinta(0));
  // i sotoporteghi verso il Bacino Orseolo, i ponti del rio di dietro e la Merceria; sopra, un solaio chiuso nel corpo e mai in vista,
  // che fa ombra alle gallerie anche quando il sole è alto (come quello dell'Ala)
  sotoporteghi(S, T, 15, 1.162, 6.5); { const u = tinta(3); solaio(A, pianta, 6.6, BIANCO, true, () => u); }
  muri(S, [[0, -13], [L, -13]], 18.4, INTONACO_V, 17.4); A.quad([0, 18.4, 0], [L, 18.4, 0], [L, 18.4, -0.4], [0, 18.4, -0.4], BIANCO, tinta(3));
  falde(A, [0, -0.4], [L, -0.4], [L, -13], [0, -13], 18.4, 2.1); falde(A, [-10, -13], [163.5, -13], [163.5, -26], [-10, -21.8], 17.4, 1.9, 5);
}

// il portico e le trabeazioni di una fabbrica classica: n campate larghe B a partire da s0; pr la profondità del portico; e0-e1 i capi della facciata
// testata: falso se in fondo (a e1) il portico non è chiuso da un muro suo, perché lì si apre la bocca di un sotoportego che lo rifà con l'arco
function classica(S, T, s0, B, n, pr, terzo, e0, e1, varco = null, testata = true) {
  const P = S.pietra, D = S.dentro, A = S.atlante, sp = SP_C, s1 = s0 + n * B, kx = B / BN; P.T = D.T = A.T = T.M;
  const volta = giu => { const o = []; for (let j = 0; j <= 5; j++) { const t = j / 5; o.push([-pr + (pr - sp) * t, 5.75 + 0.85 * Math.sin(Math.PI * t) - giu]); } return o; };
  for (let k = 0; k < n; k++) { const s = s0 + k * B, c = s + B / 2, j = Math.floor(S.caso() * 8), j2 = Math.floor(S.caso() * 8);
    S.classiche.push(mat(T, s, 0, 0, 0, kx)); if (terzo) (k % 2 ? S.terziB : S.terziA).push(mat(T, s, 0, 0, 0, kx)); S.globi.push(mat(T, c, 4.88, -sp / 2));
    if (terzo && S.caso() < 0.6) S.tende.push(mat(T, c, 4.45, -sp + 0.14, 0, 1.2 * kx, 1.2, 1));
    A.quad([c - 0.8, 9.5, -0.42], [c + 0.8, 9.5, -0.42], [c + 0.8, 12.6, -0.42], [c - 0.8, 12.6, -0.42], BIANCO, uvs('finestre', j / 8 + 0.012, (j + 1) / 8 - 0.012));
    if (terzo) A.quad([c - 0.66, 16.7, -0.32], [c + 0.66, 16.7, -0.32], [c + 0.66, 19.1, -0.32], [c - 0.66, 19.1, -0.32], BIANCO, uvs('finestre', j2 / 8 + 0.02, (j2 + 1) / 8 - 0.02)); }
  // i due gradini, il pavimento, le botteghe, la volta ribassata con un arcone a ogni pilastro
  P.nastro([[0.5, 1.0], [0.5, 1.15], [0.25, 1.15], [0.25, 1.3], [0, 1.3]], e0, e1, ISTRIA2);
  A.quad([e0, 1.302, 0], [e1, 1.302, 0], [e1, 1.302, -pr], [e0, 1.302, -pr], BIANCO, uvs('pavimento', 0, (e1 - e0) / 16));
  if (varco) {
    // il sottoportego: un arco nel fondo del portico e la galleria che passa il corpo da parte a parte, in leggera discesa fino alla calle di dietro
    const [va, vb, zf] = varco, c = (va + vb) / 2, r = (vb - va) / 2, ys = 3.9, giro = arco(c, r, ys, 10), u = s => (s - s0) / (4 * B);
    A.quad([s0, 1.3, -pr], [va, 1.3, -pr], [va, 5.75, -pr], [s0, 5.75, -pr], LUCE_BOTTEGHE, uvs('botteghe', 0, u(va)));
    A.quad([vb, 1.3, -pr], [s1, 1.3, -pr], [s1, 5.75, -pr], [vb, 5.75, -pr], LUCE_BOTTEGHE, uvs('botteghe', u(vb), n / 4));
    D.poligono([...giro, [vb, 5.75], [va, 5.75]], null, -pr, ISTRIA); ghiera(D, c, ys, r, r + 0.2, 10, -pr + 0.03, BIANCA);
    D.imbotte([[va, 1], ...giro, [vb, 1]], -pr, zf, ISTRIA2);
    A.quad([va, 1.302, -pr], [vb, 1.302, -pr], [vb, 1.02, zf], [va, 1.02, zf], LUCE_BOTTEGHE, tinta(3));
    P.poligono([...giro, [vb, 5.5], [va, 5.5]], null, zf, ISTRIA2, true);
  } else A.quad([s0, 1.3, -pr], [s1, 1.3, -pr], [s1, 5.75, -pr], [s0, 5.75, -pr], LUCE_BOTTEGHE, uvs('botteghe', 0, n / 4));
  D.nastro(volta(0), e0, e1, ISTRIA);
  for (let k = 0; k <= n; k++) { const x = s0 + k * B, V = volta(0), U = volta(0.18); D.nastro(U, x - 0.3, x + 0.3, ISTRIA2);
    for (let j = 0; j < 5; j++) { D.quad([x + 0.3, U[j + 1][1], U[j + 1][0]], [x + 0.3, U[j][1], U[j][0]], [x + 0.3, V[j][1], V[j][0]], [x + 0.3, V[j + 1][1], V[j + 1][0]], GRIGIA); D.quad([x - 0.3, U[j][1], U[j][0]], [x - 0.3, U[j + 1][1], U[j + 1][0]], [x - 0.3, V[j + 1][1], V[j + 1][0]], [x - 0.3, V[j][1], V[j][0]], GRIGIA); } }
  D.quad([e0, 1.3, 0], [e0, 1.3, -pr], [e0, 6.7, -pr], [e0, 6.7, 0], ISTRIA2); if (testata) D.quad([e1, 1.3, -pr], [e1, 1.3, 0], [e1, 6.7, 0], [e1, 6.7, -pr], ISTRIA2);
  trabeazione(S, e0, e1, 6.45, 7.0, 7.75, 8.4, 0.44, 0.62, 'dorico', (e1 - e0) / B); trabeazione(S, e0, e1, 13.55, 14.0, 14.75, 15.4, 0.38, 0.58, 'ionico', (e1 - e0) / B);
  if (terzo) trabeazione(S, e0, e1, 20.05, 20.45, 20.9, 21.4, 0.34, 0.78, null, n);
}
// architrave, fregio (una striscia dell'atlante, o pietra liscia) e cornice
function trabeazione(S, x0, x1, ya, yf0, yf1, yc, zf, agg, fregio, campate) {
  const P = S.pietra; P.nastro([[0, ya], [zf, ya], [zf, yf0 - 0.08], [zf + 0.05, yf0 - 0.08], [zf + 0.05, yf0], [zf - 0.02, yf0]], x0, x1, BIANCA);
  if (fregio) S.atlante.quad([x0, yf0, zf - 0.02], [x1, yf0, zf - 0.02], [x1, yf1, zf - 0.02], [x0, yf1, zf - 0.02], BIANCO, uvs(fregio, 0, campate / 4)); else P.quad([x0, yf0, zf - 0.02], [x1, yf0, zf - 0.02], [x1, yf1, zf - 0.02], [x0, yf1, zf - 0.02], ISTRIA);
  P.nastro([[zf - 0.02, yf1], [zf + 0.12, yf1], [zf + 0.12, yf1 + 0.1], [zf + agg * 0.55, yf1 + 0.2], [zf + agg, yf1 + 0.28], [zf + agg, yc - 0.06], [zf + agg - 0.07, yc], [0, yc]], x0, x1, BIANCA);
}

function nuove(S) {
  // in fondo al portico, verso l'Ala, non c'è testata: lì si apre il passaggio verso l'Ascension, che l'Ala costruisce con la sua bocca
  const T = NUOVE, A = S.atlante; classica(S, T, 0, BN, 36, 5.6, true, 0, T.L, null, false);
  // il corpo: l'ala sulla piazza, i sette cortili, le ali di traverso e quella sul rio dei Giardini
  const cortili = [[128.5, 142.2], [109.8, 120], [90.8, 101.3], [72, 82.8], [53.3, 63.9], [26.7, 44.7], [0, 14.9]];
  muri(S, [[0, 0], [0, -16.6]], 21.4, INTONACO_N);
  muri(S, [[0, -27.3], [0, -31.8], [29.8, -31.9], [29.9, -42], [133.5, -35.5], [155, -34.1], [154.1, -8.7], [153.9, -5.6], [136.6, -5.9], [136.5, 0]], 19.8, INTONACO_N, 1, vaniNeiMuri(17, ALA, NUOVE));
  for (const [a, b] of cortili) muri(S, a > 0 ? [[a, -26.9], [a, -16.6], [b, -16.6], [b, -26.9], [a, -26.9]] : [[a, -16.6], [b, -16.6], [b, -26.9], [a, -26.9]], 19.8, INTONACO_N);
  muri(S, [[0, -16.6], [142.2, -16.6]], 21.4, INTONACO_N, 19.8);
  falde(A, [0, 0], [142.2, 0], [142.2, -16.6], [0, -16.6], 21.4, 2.5, 8.3);
  falde(A, [155, -5.6], [155, -34.1], [142.2, -34.1], [142.2, -5.6], 19.8, 1.9);
  falde(A, [29.9, -26.9], [142.2, -26.9], [142.2, -35], [29.9, -42], 19.8, 1.5, 4); falde(A, [0, -26.9], [29.9, -26.9], [29.9, -31.9], [0, -31.8], 19.8, 0.9);
  for (const [a, b] of [[120, 128.5], [101.3, 109.8], [82.8, 90.8], [63.9, 72], [44.7, 53.3], [14.9, 26.7]]) falde(A, [b, -16.6], [b, -26.9], [a, -26.9], [a, -16.6], 19.8, 1.3);
  A.piano([[0, -26.9], [0, -31.8], [29.8, -31.9], [29.9, -42], [133.5, -35.5], [155, -34.1], [155, -26.9]], 19.8, BIANCO, tinta(0));
  for (let s = 9; s < 136; s += 14) S.camini.push(mat(T, s + S.caso() * 4, 22.2, -13 + S.caso(), 0));
}

function ala(S) {
  const T = ALA, L = T.L, n = 15, B = (L - 0.78) / n, P = S.pietra, A = S.atlante; classica(S, T, 0.39, B, n, 7.5, false, 0, L, VARCO_ALA);
  // i cantonali e la mezza colonna che chiude la fila a destra
  for (const [xa, xb] of [[0, 0.39], [L - 0.39, L]]) P.quad([xa, 1.3, 0], [xb, 1.3, 0], [xb, 15.4, 0], [xa, 15.4, 0], ISTRIA);
  semicolonna(P, L - 0.39, 1.0, 1.85, 6.0, 6.45, 0.37, 'dorica'); semicolonna(P, L - 0.39, 8.4, 9.6, 13.2, 13.55, 0.31, 'ionica');
  // l'attico: lo zoccolo, le lesene, gli specchi a bassorilievo, la cornice; davanti alle lesene le statue
  P.nastro([[0, 15.4], [0.1, 15.4], [0.1, 15.95], [0, 15.95]], 0, L, ISTRIA2); P.quad([0, 15.95, 0], [L, 15.95, 0], [L, 19.9, 0], [0, 19.9, 0], ISTRIA); cornice(P, 0, L, 19.9, 20.6, 0.55);
  for (let k = 0; k <= n; k++) { const x = 0.39 + k * B; P.scatola(x - 0.36, x + 0.36, 15.95, 19.9, 0, 0.14, BIANCA, 'rtb'); if (k > 0 && k < n) S.statue.push(mat(T, x, 15.4, 0.56, (S.caso() - 0.5) * 0.5, 1.15, 1.12 + S.caso() * 0.06, 1.15));
    if (k < n) A.quad([x + 0.46, 16.1, 0.02], [x + B - 0.46, 16.1, 0.02], [x + B - 0.46, 19.75, 0.02], [x + 0.46, 19.75, 0.02], BIANCO, uvs('attico', (k % 8) / 8 + 0.004, (k % 8 + 1) / 8 - 0.004)); }
  // il corpo e il tetto a padiglione; nel muro di ponente si apre il sottoportego, col suo pezzo di muro sopra l'arco
  const zr = s => -17.3 - 0.4 * (s + 6.3) / 56, [va, vb] = VARCO_ALA, R = STR.retro, vl = R.v0 + (R.v1 - R.v0) * (5.5 - 1) / 19.6;
  // nella testa di mezzogiorno passa il sotoportego che va dal portico delle Procuratie Nuove a Calle Larga de l'Ascension
  muri(S, [[0, 0], [-6.3, 0.1], [-6.3, -17.3], [va, zr(va)]], 20.6, PIETRA_A, 1, vaniNeiMuri(17)); sotoporteghi(S, T, 17, 1.302, 6.7, TESTATA_NUOVE); muri(S, [[vb, zr(vb)], [49.7, -17.7], [49.7, -16.6], [62.7, -16], [62.4, -1.2], [L, 0]], 20.6, PIETRA_A);
  A.quad([vb, 5.5, zr(vb)], [va, 5.5, zr(va)], [va, 20.6, zr(va)], [vb, 20.6, zr(vb)], PIETRA_A, [0.035, vl, 0.215, R.v1]);
  // il solaio sopra il sottoportego e il portico, chiuso nel corpo e mai in vista: senza, il sole entrerebbe dal tetto e farebbe luce nella galleria lungo i suoi muri
  A.quad([-6.3, 6.7, -17.3], [49.7, 6.7, -17.7], [49.7, 6.7, 0], [-6.3, 6.7, 0], BIANCO, tinta(3));
  falde(A, [-6.3, 0], [62.5, 0], [62.5, -17.5], [-6.3, -17.5], 20.6, 2.3, 8.75);
  for (const s of [9, 24, 38, 52]) S.camini.push(mat(T, s, 21.7, -13, 0));
}

// ---------- l'arredo ----------
// un caffè: i tavolini davanti al portico (a file) e sotto, e la pedana dell'orchestrina se c'è
function caffe(S, T, sc, o) {
  const r = casuale(o.seme), tovaglia = new THREE.Color(o.tovaglia), colSedia = new THREE.Color(o.sedia);
  const tavolo = (s, d, y, n) => { S.tavoli.push([mat(T, s, y, d, r() * 6.28), tovaglia]); const a0 = r() * 6.28;
    for (let k = 0; k < n; k++) { const a = a0 + k * 6.2832 / n + (r() - 0.5) * 0.5, q = 0.66 + r() * 0.1; S.sedie.push([mat(T, s + Math.cos(a) * q, y, d + Math.sin(a) * q, Math.atan2(-Math.cos(a), -Math.sin(a)) + (r() - 0.5) * 0.4), colSedia]); } };
  for (const d of o.file) for (let s = sc - o.mezza; s <= sc + o.mezza + 0.01; s += 2.45) { if (o.pedana && Math.abs(s - sc) < 4.7 && d < 6.4) continue; tavolo(s + (r() - 0.5) * 0.3, d + (r() - 0.5) * 0.3, 1, r() < 0.3 ? 2 : 3); }
  for (let s = sc - o.sotto; s <= sc + o.sotto + 0.01; s += 2.6) { if (o.varchi?.some(v => s > v[0] - 0.9 && s < v[1] + 0.9)) continue; tavolo(s, -o.fondo + 1.05, o.piano, 2); }
  if (o.pedana) pedana(S, T, sc, 3.35, colSedia);
}
// la pedana dell'orchestrina: il palco con la gonna chiara, la ringhiera d'ottone, il baldacchino di tela, il pianoforte, il contrabbasso, i leggii
function pedana(S, T, sc, dc, colSedia) {
  const M = S.arredo, tetto = [[-3.5, 3.3, 2], [3.5, 3.3, 2], [3.5, 3.3, -2], [-3.5, 3.3, -2]], c0 = [-1.6, 3.95, 0], c1 = [1.6, 3.95, 0], sotto = C('#d8cfb6');
  M.T = new THREE.Matrix4().multiplyMatrices(T.M, new THREE.Matrix4().makeTranslation(sc, 1, dc));
  M.scatola(-3.2, 3.2, 0, 0.5, -1.7, 1.7, CREMA, 'bt'); M.quad([-3.2, 0.5, 1.7], [3.2, 0.5, 1.7], [3.2, 0.5, -1.7], [-3.2, 0.5, -1.7], LEGNO); M.scatola(-3.24, 3.24, 0.42, 0.5, -1.74, 1.74, TELA, 'bt');
  for (const [x, z] of [[-3.1, 1.6], [-3.1, -1.6], [0, -1.6], [3.1, -1.6], [3.1, 1.6]]) M.scatola(x - 0.03, x + 0.03, 0.5, 1.25, z - 0.03, z + 0.03, OTTONE, 'bt');
  M.scatola(-3.1, 3.1, 1.2, 1.26, -1.63, -1.57, OTTONE, 'ld'); M.scatola(-3.13, -3.07, 1.2, 1.26, -1.6, 1.6, OTTONE, 'fr'); M.scatola(3.07, 3.13, 1.2, 1.26, -1.6, 1.6, OTTONE, 'fr');
  for (const [x, z] of [[-3.2, 1.7], [-3.2, -1.7], [3.2, -1.7], [3.2, 1.7]]) M.scatola(x - 0.04, x + 0.04, 0.5, 3.3, z - 0.04, z + 0.04, TELA, 'bt');
  M.quad(tetto[0], tetto[1], c1, c0, TELA); M.quad(tetto[2], tetto[3], c0, c1, TELA); M.tri(tetto[3], tetto[0], c0, TELA); M.tri(tetto[1], tetto[2], c1, TELA);
  M.quad(tetto[1], tetto[0], c0, c1, sotto); M.quad(tetto[3], tetto[2], c1, c0, sotto); M.tri(tetto[0], tetto[3], c0, sotto); M.tri(tetto[2], tetto[1], c1, sotto);
  for (let k = 0; k < 4; k++) { const a = tetto[k], b = tetto[(k + 1) % 4], a1 = [a[0], 3.0, a[2]], b1 = [b[0], 3.0, b[2]]; M.quad(a1, b1, b, a, CREMA); M.quad(b1, a1, a, b, sotto); }
  // il pianoforte a coda, con il coperchio alzato e lo sgabello
  M.scatola(-2.75, -1.3, 1.22, 1.5, -1.3, 0.55, NERO); M.scatola(-2.75, -1.3, 1.2, 1.26, 0.55, 0.8, AVORIO, 'r');
  M.quad([-2.75, 1.5, -1.3], [-2.75, 1.5, 0.55], [-1.75, 2.2, 0.55], [-1.75, 2.2, -1.3], NERO); M.quad([-2.75, 1.5, 0.55], [-2.75, 1.5, -1.3], [-1.75, 2.2, -1.3], [-1.75, 2.2, 0.55], NERO);
  for (const [x, z] of [[-2.6, 0.4], [-1.45, 0.4], [-2.0, -1.15]]) M.scatola(x - 0.04, x + 0.04, 0.5, 1.22, z - 0.04, z + 0.04, NERO, 'bt');
  M.scatola(-2.3, -1.75, 0.5, 0.95, 0.95, 1.3, NERO, 'b');
  // il contrabbasso appoggiato e i leggii
  M.scatola(0.9, 1.4, 0.5, 1.7, -1.45, -1.2, C('#7a4a22'), 'b'); M.scatola(1.11, 1.19, 1.7, 2.35, -1.38, -1.3, C('#3a2414'), 'b');
  for (const x of [-0.6, 0.7, 2.0]) { M.scatola(x - 0.015, x + 0.015, 0.5, 1.5, 0.585, 0.615, NERO, 'bt'); M.quad([x - 0.25, 1.35, 0.66], [x + 0.25, 1.35, 0.66], [x + 0.25, 1.72, 0.54], [x - 0.25, 1.72, 0.54], NERO); M.quad([x + 0.25, 1.35, 0.65], [x - 0.25, 1.35, 0.65], [x - 0.25, 1.72, 0.53], [x + 0.25, 1.72, 0.53], AVORIO); }
  M.T = null;
  for (const x of [-0.6, 0.7, 2.0]) S.sedie.push([mat(T, sc + x, 1.5, dc - 0.1, 0), colSedia]);
}
// un alone di luce a terra (si somma alla scena: il nero non si vede)
function alone(S, x, z, r, forza) {
  const M = S.aloni, c = [forza, 0.62 * forza, 0.3 * forza], m = [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], k0 = M.v(x, 1.05, z, 0, 1, 0, c);
  for (let q = 0; q <= 14; q++) { const a = q / 14 * 6.2832, cs = Math.cos(a), sn = Math.sin(a), b = k0 + 1 + q * 2; M.v(x + cs * r * 0.42, 1.05, z + sn * r * 0.42, 0, 1, 0, m); M.v(x + cs * r, 1.05, z + sn * r, 0, 1, 0, [0, 0, 0]); if (q) M.i.push(k0, b, b - 2, b - 2, b, b + 1, b - 2, b + 1, b - 1); }
}

export async function costruisci(contesto) {
  const gruppo = new THREE.Group(); gruppo.name = 'piazza San Marco';
  const minuti = new THREE.Group(); minuti.name = 'arredo della piazza (dettagli minuti)';
  const fine = !contesto.telefono;
  const S = { pietra: new Mucchio(), dentro: new Mucchio(4, RIMBALZO), atlante: new Mucchio(), arredo: new Mucchio(), aloni: new Mucchio(), caso: casuale(1723),
    arcateV: [], finestreV: [], merli: [], classiche: [], terziA: [], terziB: [], statue: [], globi: [], tavoli: [], sedie: [], lampioni: [], camini: [], tende: [] };
  vecchie(S); nuove(S); ala(S);
  S.pietra.T = S.dentro.T = S.atlante.T = null;

  // i lampioni a tre bracci: due file lungo la piazza, e due nella Piazzetta
  for (const s of [14, 36, 58, 80, 102, 124]) S.lampioni.push(mat(NUOVE, s, 1, 15.5));
  for (const s of [12, 34, 56, 78, 100, 122, 144]) S.lampioni.push(mat(VECCHIE, s, 1, 15.5));
  if (LAMPIONI_IN_PIAZZETTA) { for (const t of [14, 34, 54]) S.lampioni.push(mat(null, 53.9 + 0.363 * t + 0.932 * 5, 1, 8.4 + 0.932 * t - 0.363 * 5, -0.37)); for (const t of [12, 32, 52]) S.lampioni.push(mat(null, 97.6 + 0.264 * t - 0.9645 * 5, 1, -19 + 0.9645 * t + 0.264 * 5, -0.27)); }
  if (fine) {
    caffe(S, NUOVE, 49, { seme: 11, file: [2.7, 4.9, 7.3, 9.5, 11.7], mezza: 13.5, sotto: 11, fondo: 5.6, piano: 1.3, pedana: true, tovaglia: '#ffffff', sedia: '#e9cf7a' });
    caffe(S, VECCHIE, 70, { seme: 23, file: [2.6, 4.8, 7.2, 9.4], mezza: 12.3, sotto: 9, fondo: 4.7, piano: 1.16, pedana: true, tovaglia: '#fbf6ea', sedia: '#efe9da', varchi: bocchePortico(15) });
    caffe(S, VECCHIE, 127, { seme: 37, file: [2.6, 4.8, 7.0], mezza: 8.6, sotto: 6, fondo: 4.7, piano: 1.16, pedana: false, tovaglia: '#ffffff', sedia: '#9fb3a0' });
    // la luce della sera a terra: sotto ogni lampione e davanti ai portici
    for (const m of S.lampioni) alone(S, m.elements[12], m.elements[14], 10, 0.4);
    for (const [T, a, b] of [[VECCHIE, 0, VECCHIE.L], [NUOVE, 0, NUOVE.L], [ALA, 0, ALA.L]]) { S.aloni.T = T.M; const c = [0.36, 0.215, 0.1], z = [0, 0, 0]; S.aloni.quad([a, 1.05, 7], [b, 1.05, 7], [b, 1.05, 0.5], [a, 1.05, 0.5], [z, z, c, c]); S.aloni.T = null; }
  }

  // ---- le tele e i materiali ----
  const tex = (t, ripeti) => { const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; x.wrapT = ripeti ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; x.anisotropy = contesto.anisotropia ?? 4; return x; };
  const [tAtl, tLuc] = teleAtlante(), tPietra = tex(telaPietra(), true), tAtlante = tex(tAtl, false), tLuci = tex(tLuc, false);
  const mPietra = new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.84, metalness: 0 });
  const mDentro = new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.9, metalness: 0, emissive: new THREE.Color('#ffae6c'), emissiveMap: tPietra, emissiveIntensity: 0 });
  const mAtlante = new THREE.MeshStandardMaterial({ map: tAtlante, emissiveMap: tLuci, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, vertexColors: true, roughness: 0.82, metalness: 0 });
  const mArredo = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const mTela = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, emissive: new THREE.Color('#ffb070'), emissiveIntensity: 0 });
  const mLume = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, emissive: new THREE.Color('#ffc68c'), emissiveIntensity: 0.04 }); contesto.specchia?.(mLume, 0.5);
  const mAloni = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });

  // ---- le mesh ----
  const fissa = (M, m, nome, dove = gruppo, ombra = true) => { if (!M.n) return null; const x = new THREE.Mesh(M.geometria(), m); x.name = nome; x.castShadow = ombra; x.receiveShadow = ombra; dove.add(x); return x; };
  const ripeti = (M, m, lista, nome, dove = gruppo, ombra = true) => { if (!lista.length) return null; const x = new THREE.InstancedMesh(M.geometria(), m, lista.length);
    lista.forEach((q, k) => { if (q.isMatrix4) x.setMatrixAt(k, q); else { x.setMatrixAt(k, q[0]); x.setColorAt(k, q[1]); } }); x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true;
    x.name = nome; x.castShadow = ombra; x.receiveShadow = true; x.computeBoundingSphere(); dove.add(x); return x; };
  fissa(S.pietra, mPietra, 'cornici, attico e gradini'); fissa(S.dentro, mDentro, 'volte e travi dei portici'); fissa(S.atlante, mAtlante, 'botteghe, vetri, fregi, muri e tetti');
  const av = arcataVecchie(), cc = campataClassica(), lp = lampione();
  ripeti(av.fuori, mPietra, S.arcateV, 'arcate delle Procuratie Vecchie'); ripeti(av.dentro, mDentro, S.arcateV, 'arcate delle Procuratie Vecchie, verso il portico');
  ripeti(finestraVecchie(), mPietra, S.finestreV, 'finestre delle Procuratie Vecchie'); ripeti(merlo(), mPietra, S.merli, 'merli delle Procuratie Vecchie');
  ripeti(cc.fuori, mPietra, S.classiche, 'campate delle Procuratie Nuove e dell\'Ala'); ripeti(cc.dentro, mDentro, S.classiche, 'campate classiche, verso il portico');
  ripeti(campataTerzo(false), mPietra, S.terziA, 'terzo ordine, timpani triangolari'); ripeti(campataTerzo(true), mPietra, S.terziB, 'terzo ordine, timpani curvi');
  ripeti(statua(), mPietra, S.statue, 'statue dell\'attico'); ripeti(camino(), mPietra, S.camini, 'camini');
  ripeti(lp.ghisa, mArredo, S.lampioni, 'lampioni a tre bracci'); ripeti(lp.lume, mLume, S.lampioni, 'fanali dei lampioni', gruppo, false);
  let aloni = null;
  if (fine) {
    ripeti(globo(), mLume, S.globi, 'globi dei portici', minuti, false); ripeti(tenda(), mTela, S.tende, 'tende delle arcate', minuti, false); ripeti(tavolino(), mArredo, S.tavoli, 'tavolini dei caffè', minuti); ripeti(sedia(), mArredo, S.sedie, 'sedie dei caffè', minuti);
    fissa(S.arredo, mArredo, 'pedane delle orchestrine', minuti); aloni = fissa(S.aloni, mAloni, 'luce della sera a terra', minuti, false); if (aloni) { aloni.visible = false; aloni.renderOrder = 2; }
    gruppo.add(minuti);
  }

  const centro = new THREE.Vector3(CENTRO.x, 10, CENTRO.z); let prima = -1;
  function aggiorna(dt, camera, sera) {
    minuti.visible = camera.position.distanceTo(centro) < 700;
    if (Math.abs(sera - prima) < 0.003) return; prima = sera;
    const k = Math.min(1, Math.max(0, (sera - 0.2) / 0.5)), a = k * k * (3 - 2 * k);
    mAtlante.emissiveIntensity = 1.2 * a; mDentro.emissiveIntensity = 0.36 * a; mTela.emissiveIntensity = 0.3 * a; mLume.emissiveIntensity = 0.04 + 2.4 * a; mAloni.opacity = 0.85 * a; if (aloni) aloni.visible = a > 0.01;
  }
  return { gruppo, cime: [[15, 20.8], [16, 25.2], [17, 24.6]], senzaCorpo: [15, 16, 17], aggiorna };
}
