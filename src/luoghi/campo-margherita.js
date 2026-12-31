// Campo Santa Margherita rifinito a mano, tutto in codice: le due vere da pozzo, i banchi del pesce e della verdura con le tende a strisce,
// l'edicola, le panchine rosse, i lampioni a stelo e a braccio, i cestini, la fontanella di ghisa, il pennone, i tavolini dei locali
// lungo i lati lunghi. Le case attorno, gli alberi e la Scuola dei Varoteri restano quelli generici delle tessere.
// Il pavimento e la pianta degli arredi stanno in campo-margherita-suolo.js.
// Qui in testa c'è anche la cassetta degli arredi dei campi (Mucchio, Cantiere, i pezzi): la usano campo-polo.js e campo-stefano.js.
import * as THREE from 'three';
import { PIANTA, muro } from './campo-margherita-suolo.js';

export const CENTRO = { x: -1176, z: -34, raggio: 130 };

// ---------- i colori ----------
export const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const BIANCO = [1, 1, 1], ISTRIA = C('#ece7db'), ISTRIA2 = C('#d6cfbf'), ISTRIA3 = C('#b9b1a0'), GHISA = C('#232d29'), FERRO = C('#2a2c2e'), ROSSO = C('#a03226'), VERDE = C('#31553f'), VERDE2 = C('#42684f');
export const CREMA = C('#ece3cc'), AVORIO = C('#f4f1e8'), ORO = C('#c9a23f'), BRONZO = C('#4b4638'), VETRO = C('#f6e7cc'), ZINCO = C('#7f8782'), SCURO = C('#1b1a18'), LEGNO = C('#8a6a45'), GRIGIA = C('#cdc7b9');

// ---------- l'atlante: una sola tela da 1024, la stessa per i tre campi ----------
// Le riviste dell'edicola, il ghiaccio col pesce, le cassette della verdura, l'insegna, la lapide. Il resto è bianco: lì puntano i vertici senza disegno.
const AT = 1024, ZONE = { riviste: [0, 0, 1024, 256], pesce: [0, 256, 512, 512], verdura: [512, 256, 1024, 512], insegna: [0, 512, 512, 608], lapide: [0, 640, 384, 896] }, UB = 0.94, VB = 0.06;
// le uv di una zona (o di una sua fetta, da f0 a f1 in larghezza): [u0, v in basso, u1, v in alto]
export const uvDi = (nome, f0 = 0, f1 = 1) => { const [x0, y0, x1, y1] = ZONE[nome], a = x0 + 2, l = x1 - x0 - 4; return [(a + l * f0) / AT, 1 - (y1 - 2) / AT, (a + l * f1) / AT, 1 - (y0 + 2) / AT]; };
export function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let TELA = null;
function atlante(contesto) {
  if (TELA) return TELA;
  const t = document.createElement('canvas'); t.width = t.height = AT; const c = t.getContext('2d'), r = casuale(77), scegli = L => L[Math.floor(r() * L.length)];
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, AT, AT);
  // le riviste: quattro mensole di copertine, senza testate vere
  const TINTE = ['#c8452f', '#e0b23a', '#2f6aa0', '#3f8a55', '#d9d4c7', '#8a3f7a', '#e07b2f', '#1f2a44', '#f2efe6', '#b02a48', '#4aa3b8'];
  c.fillStyle = '#2a2824'; c.fillRect(0, 0, 1024, 256);
  for (let riga = 0; riga < 4; riga++) { const y = 4 + riga * 63; let x = 4;
    while (x < 1000) { const w = 30 + Math.floor(r() * 16), h = 48 + Math.floor(r() * 8), y0 = y + 56 - h; c.fillStyle = scegli(TINTE); c.fillRect(x, y0, w, h); c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.8)' : 'rgba(20,20,20,.75)'; c.fillRect(x + 3, y0 + 4, w - 6, 7);
      c.globalAlpha = 0.8; c.fillStyle = scegli(TINTE); c.fillRect(x + 4, y0 + 15, w - 8, h - 22); c.globalAlpha = 1; x += w + 3; }
    c.fillStyle = '#4a4338'; c.fillRect(0, y + 56, 1024, 4); }
  // il pesce sul ghiaccio, visto da sopra
  c.save(); c.beginPath(); c.rect(0, 256, 512, 256); c.clip(); c.fillStyle = '#dde8ee'; c.fillRect(0, 256, 512, 256);
  for (let k = 0; k < 2600; k++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.7)' : 'rgba(150,175,190,.35)'; c.fillRect(r() * 512, 256 + r() * 256, 2 + r() * 3, 2 + r() * 3); }
  const PESCI = [['#9fb0b8', '#e6ecef'], ['#8a9aa6', '#dfe6ea'], ['#e59880', '#f6cdbd'], ['#c7ccd0', '#f4f6f6'], ['#d98a4a', '#f0c9a0'], ['#6d7f8c', '#c9d3d9']];
  for (let k = 0; k < 44; k++) { const x = 14 + r() * 484, y = 270 + r() * 228, l = 22 + r() * 30, a = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.9, [scuro, chiaro] = scegli(PESCI);
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = scuro; c.beginPath(); c.ellipse(0, 0, l, l * 0.27, 0, 0, 6.2832); c.fill(); c.beginPath(); c.moveTo(-l * 0.85, 0); c.lineTo(-l * 1.35, -l * 0.3); c.lineTo(-l * 1.35, l * 0.3); c.closePath(); c.fill();
    c.fillStyle = chiaro; c.beginPath(); c.ellipse(l * 0.05, l * 0.07, l * 0.85, l * 0.14, 0, 0, 6.2832); c.fill(); c.fillStyle = '#1c1c1c'; c.beginPath(); c.arc(l * 0.72, -l * 0.04, 1.8, 0, 6.2832); c.fill(); c.restore(); }
  for (let k = 0; k < 70; k++) { c.fillStyle = r() < 0.6 ? '#2b2f3a' : '#3c3f4c'; c.beginPath(); c.ellipse(400 + r() * 96, 268 + r() * 70, 6, 3.6, r() * 3, 0, 6.2832); c.fill(); }
  for (let k = 0; k < 7; k++) { c.fillStyle = '#ecd03c'; c.beginPath(); c.arc(20 + r() * 470, 270 + r() * 230, 7, 0, 6.2832); c.fill(); }
  c.fillStyle = 'rgba(70,90,105,.5)'; for (const x of [170, 341]) c.fillRect(x, 256, 3, 256);
  c.restore();
  // la verdura e la frutta nelle cassette, viste da sopra
  const ORTO = ['#c8321f', '#e8862a', '#ecd03c', '#6fae3f', '#4b2a5a', '#b7c33a', '#d8a21c', '#7c9a52'];
  for (let k = 0; k < 8; k++) { const x0 = 512 + (k % 4) * 128, y0 = 256 + Math.floor(k / 4) * 128, tinta = new THREE.Color(ORTO[k]), raggio = k === 3 || k === 7 ? 17 : 10 + (k % 3) * 2;
    c.fillStyle = '#a5804f'; c.fillRect(x0, y0, 128, 128); c.fillStyle = '#3a2f22'; c.fillRect(x0 + 7, y0 + 7, 114, 114); c.save(); c.beginPath(); c.rect(x0 + 7, y0 + 7, 114, 114); c.clip();
    for (let q = 0; q < 70; q++) { const x = x0 + 10 + r() * 108, y = y0 + 10 + r() * 108, f = 0.8 + r() * 0.4; c.fillStyle = `rgb(${Math.min(255, tinta.r * 255 * f) | 0},${Math.min(255, tinta.g * 255 * f) | 0},${Math.min(255, tinta.b * 255 * f) | 0})`; c.beginPath(); c.arc(x, y, raggio, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(x - raggio * 0.3, y - raggio * 0.3, raggio * 0.3, 0, 6.2832); c.fill(); }
    c.restore(); }
  // l'insegna dell'edicola: parole comuni, nessun marchio
  c.fillStyle = '#243a2e'; c.fillRect(0, 512, 512, 96); c.strokeStyle = '#d9cfae'; c.lineWidth = 3; c.strokeRect(8, 520, 496, 80);
  c.fillStyle = '#efe6cc'; c.font = 'bold 40px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GIORNALI · RIVISTE', 256, 562);
  // la lapide del monumento
  c.fillStyle = '#e9e4d8'; c.fillRect(0, 640, 384, 256); for (let k = 0; k < 40; k++) { c.strokeStyle = `rgba(120,112,98,${0.05 + r() * 0.08})`; c.lineWidth = 1 + r() * 2; c.beginPath(); const x = r() * 384, y = 640 + r() * 256; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 60); c.stroke(); }
  c.fillStyle = '#6a6257'; c.font = 'bold 30px Georgia, "Times New Roman", serif'; c.fillText('A', 192, 690); c.font = 'bold 44px Georgia, "Times New Roman", serif'; c.fillText('NICCOLÒ', 192, 745); c.fillText('TOMMASEO', 192, 800); c.fillRect(122, 842, 140, 3);
  TELA = new THREE.CanvasTexture(t); TELA.colorSpace = THREE.SRGBColorSpace; TELA.anisotropy = contesto.anisotropia ?? 4; return TELA;
}

// ---------- un mucchio di triangoli: posizioni, normali, uv e colori, da fondere in una sola geometria ----------
export class Mucchio {
  constructor() { this.p = []; this.nn = []; this.u = []; this.c = []; this.i = []; this.n = 0; this.T = null; }
  // un vertice; senza uv punta al bianco dell'atlante
  v(x, y, z, nx, ny, nz, col, u = UB, w = VB) {
    if (this.T) { const e = this.T.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const NX = e[0] * nx + e[4] * ny + e[8] * nz, NY = e[1] * nx + e[5] * ny + e[9] * nz, NZ = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(NX, NY, NZ) || 1; x = X; y = Y; z = Z; nx = NX / l; ny = NY / l; nz = NZ / l; }
    this.p.push(x, y, z); this.nn.push(nx, ny, nz); this.u.push(u, w); this.c.push(col[0], col[1], col[2]); return this.n++;
  }
  // un quadrilatero: i vertici in senso antiorario per chi lo guarda di fronte; uv = [u0, v0, u1, v1]; col può essere uno per vertice
  quad(a, b, c, d, col, uv) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cc = typeof col[0] === 'number' ? [col, col, col, col] : col, P = [a, b, c, d], k = [];
    for (let q = 0; q < 4; q++) k.push(uv ? this.v(P[q][0], P[q][1], P[q][2], nx, ny, nz, cc[q], q === 0 || q === 3 ? uv[0] : uv[2], q < 2 ? uv[1] : uv[3]) : this.v(P[q][0], P[q][1], P[q][2], nx, ny, nz, cc[q]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  // lo stesso quadrilatero, girato da sé perché guardi dalla parte di n
  faccia(a, b, c, d, col, n, uv) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2];
    if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] >= 0) this.quad(a, b, c, d, col, uv); else this.quad(b, a, d, c, col, uv && [uv[2], uv[1], uv[0], uv[3]]);
  }
  // un triangolo che guarda dalla parte di n
  tri(a, b, c, col, n) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const gira = n && nx * n[0] + ny * n[1] + nz * n[2] < 0, s = gira ? -1 : 1, k = [a, b, c].map(q => this.v(q[0], q[1], q[2], nx * s, ny * s, nz * s, col)); if (gira) this.i.push(k[0], k[2], k[1]); else this.i.push(k[0], k[1], k[2]);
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
  tornio(cx, cz, prof, lati, col) {
    for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1]; let nr = y1 - y0, ny = r0 - r1; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      for (let q = 0; q <= lati; q++) { const a = q / lati * 6.2832, cs = Math.cos(a), sn = Math.sin(a);
        const k0 = this.v(cx + cs * r0, y0, cz + sn * r0, cs * nr, ny, sn * nr, col), k1 = this.v(cx + cs * r1, y1, cz + sn * r1, cs * nr, ny, sn * nr, col);
        if (q) this.i.push(k0, k0 - 2, k1 - 2, k0, k1 - 2, k1); } }
  }
  disco(cx, y, cz, r, lati, col) { const k0 = this.v(cx, y, cz, 0, 1, 0, col); for (let q = 0; q <= lati; q++) { const a = q / lati * 6.2832; this.v(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, 0, 1, 0, col); if (q) this.i.push(k0, k0 + q + 1, k0 + q); } }
  get triangoli() { return this.i.length / 3; }
  geometria() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), SU = new THREE.Vector3(0, 1, 0);
// la matrice di un pezzo messo a (x, y, z) nel mondo, girato attorno alla verticale: il suo davanti (+z) guarda verso (sen giro, cos giro)
export function mat(x, y, z, giro = 0, k = 1) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromAxisAngle(SU, giro), _s.set(k, k, k)); }
// un'asta piegata nel piano verticale (z in fuori, y in alto), spessa 2t: P = [[z, y], ...]
function asta(M, P, t, col) {
  for (let k = 0; k + 1 < P.length; k++) { const [z0, y0] = P[k], [z1, y1] = P[k + 1], l = Math.hypot(z1 - z0, y1 - y0) || 1, pz = -(y1 - y0) / l * t, py = (z1 - z0) / l * t;
    for (const v of [1, -1]) { M.faccia([-t, y0 + py * v, z0 + pz * v], [t, y0 + py * v, z0 + pz * v], [t, y1 + py * v, z1 + pz * v], [-t, y1 + py * v, z1 + pz * v], col, [0, py * v, pz * v]);
      M.faccia([t * v, y0 - py, z0 - pz], [t * v, y0 + py, z0 + pz], [t * v, y1 + py, z1 + pz], [t * v, y1 - py, z1 - pz], col, [v, 0, 0]); } }
}

// ---------- i pezzi che si ripetono (uno stampo, tante copie) ----------
// il fanale: il piattello e il cappello di ghisa; il vetro è a parte, perché di sera si accende
function fanale(M, x, y, z) { M.tornio(x, z, [[0.03, y], [0.12, y + 0.06]], 6, GHISA); M.tornio(x, z, [[0.24, y + 0.46], [0.1, y + 0.6], [0.035, y + 0.63], [0.02, y + 0.76]], 6, GHISA); }
function vetro() { const M = new Mucchio(); M.tornio(0, 0, [[0.12, 0.06], [0.21, 0.46]], 6, VETRO); return M; }
// il lampione a stelo, di ghisa sul suo dado di pietra: il fanale sta a ALTO_STELO
const ALTO_STELO = 3.36, ALTO_BRACCIO = 4.05, SPORTO = 0.8;
function stelo() {
  const M = new Mucchio(); M.scatola(-0.24, 0.24, 0, 0.1, -0.24, 0.24, ISTRIA2, 'b');
  M.tornio(0, 0, [[0.17, 0.1], [0.19, 0.38], [0.1, 0.8], [0.13, 0.9], [0.07, 1.15], [0.05, 3.15], [0.085, 3.22], [0.04, ALTO_STELO]], 6, GHISA);
  M.scatola(-0.3, 0.3, 2.98, 3.02, -0.02, 0.02, GHISA); fanale(M, 0, ALTO_STELO, 0); return M;
}
// il lampione a braccio: la piastra sul muro, il braccio a collo d'oca con la sua voluta, il fanale in punta (il muro sta a z = 0, il campo verso +z)
function braccio() {
  const M = new Mucchio(); M.scatola(-0.07, 0.07, 3.45, 4.3, -0.03, 0.05, GHISA, 'r');
  asta(M, [[0.04, 3.86], [0.35, 3.78], [0.62, 3.86], [SPORTO, ALTO_BRACCIO]], 0.022, GHISA); asta(M, [[0.04, 3.5], [0.3, 3.6], [0.5, 3.82]], 0.018, GHISA);
  fanale(M, 0, ALTO_BRACCIO, SPORTO); return M;
}
// il tavolino col tovagliato, la sedia (il davanti è verso +z), l'ombrellone quadrato
function tavolino() { const M = new Mucchio(); M.disco(0, 0.02, 0, 0.2, 6, FERRO); M.tornio(0, 0, [[0.025, 0.02], [0.025, 0.6]], 3, FERRO); M.tornio(0, 0, [[0.39, 0.52], [0.35, 0.74]], 8, AVORIO); M.disco(0, 0.74, 0, 0.35, 8, BIANCO); return M; }
function sedia() {
  const M = new Mucchio(); M.scatola(-0.2, 0.2, 0.43, 0.47, -0.2, 0.2, BIANCO, 'b');
  M.quad([-0.2, 0.5, -0.2], [0.2, 0.5, -0.2], [0.2, 0.92, -0.27], [-0.2, 0.92, -0.27], BIANCO); M.quad([0.2, 0.5, -0.21], [-0.2, 0.5, -0.21], [-0.2, 0.92, -0.28], [0.2, 0.92, -0.28], AVORIO);
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) M.tornio(x, z, [[0.018, 0], [0.018, z < 0 ? 0.52 : 0.43]], 3, GRIGIA);
  return M;
}
function ombrellone() {
  const M = new Mucchio(), a = 1.55, y0 = 2.28, y1 = 2.82, ombra = [0.86, 0.84, 0.8];
  M.scatola(-0.24, 0.24, 0, 0.07, -0.24, 0.24, [0.42, 0.42, 0.42], 'b'); M.tornio(0, 0, [[0.028, 0.07], [0.028, y1]], 4, [0.5, 0.46, 0.4]);
  const S = [[-a, a], [a, a], [a, -a], [-a, -a]];
  for (let k = 0; k < 4; k++) { const p = S[k], q = S[(k + 1) % 4], n = [(p[0] + q[0]) / 2, 0.5, (p[1] + q[1]) / 2]; M.tri([p[0], y0, p[1]], [q[0], y0, q[1]], [0, y1, 0], BIANCO, n); M.faccia([p[0], y0 - 0.2, p[1]], [q[0], y0 - 0.2, q[1]], [q[0], y0, q[1]], [p[0], y0, p[1]], ombra, n); }
  return M;
}

// ---------- i pezzi unici, fusi nella geometria del campo ----------
// la vera da pozzo sui suoi gradini di pietra d'Istria, col coperchio di ferro. Avvolge la vera generica delle tessere (gradini di raggio 1,75 e
// 1,35, anello di 0,74 alto 1,24, coperchio a 1,30): finché quella non si toglie, questa deve restarle tutta attorno. k allarga, gradini: 2 o 3.
export function pozzo(M, p) {
  const k = p.k ?? 1, tre = (p.gradini ?? 2) > 2, h = tre ? 0.17 : 0.18, raggi = tre ? [2.75, 2.3, 1.85] : [1.86, 1.46], y0 = raggi.length * h, prof = [];
  M.T = mat(p.x, 1, p.z, p.giro ?? 0);
  raggi.forEach((r, j) => prof.push([r, j * h], [r, (j + 1) * h])); prof.push([0.92 * k, y0]); M.tornio(0, 0, prof, 16, ISTRIA2);
  const V = [[0.92, 0], [0.92, 0.1], [0.84, 0.16], [0.8, 0.44], [0.84, 0.7]]; if (p.quadra) V.push([0.9, 0.8]); else V.push([0.98, 0.82], [1, 0.86], [1, 0.94], [0.7, 0.94]);
  M.tornio(0, 0, V.map(q => [q[0] * k, y0 + q[1]]), 12, ISTRIA);
  // la vera a capitello: l'abaco quadrato in cima
  if (p.quadra) { const a = 0.98 * k; M.scatola(-a, a, y0 + 0.8, y0 + 0.94, -a, a, ISTRIA); }
  M.tornio(0, 0, [[0.7 * k, y0 + 0.94], [0.7 * k, y0 + 0.975], [0.1, y0 + 1.04]], 12, FERRO); M.disco(0, y0 + 1.04, 0, 0.1, 6, FERRO); M.scatola(-0.13, 0.13, y0 + 1.04, y0 + 1.1, -0.02, 0.02, FERRO, 'b');
  M.T = null;
}
// la panchina rossa coi fianchi di ghisa (il davanti verso +z)
export function panchina(M, x, z, giro) {
  M.T = mat(x, 1, z, giro);
  for (const s of [-0.78, 0.78]) { M.scatola(s - 0.03, s + 0.03, 0, 0.42, -0.2, 0.22, GHISA, 'tb'); M.scatola(s - 0.03, s + 0.03, 0.42, 0.86, -0.3, -0.22, GHISA, 'b'); M.scatola(s - 0.04, s + 0.04, 0.6, 0.64, -0.24, 0.2, GHISA, 'r'); }
  for (const [z0, z1] of [[-0.2, -0.01], [0.03, 0.24]]) M.scatola(-0.95, 0.95, 0.42, 0.46, z0, z1, ROSSO, 'b');
  for (const [y0, y1] of [[0.52, 0.66], [0.7, 0.86]]) { M.quad([-0.95, y0, -0.2], [0.95, y0, -0.2], [0.95, y1, -0.24], [-0.95, y1, -0.24], ROSSO); M.quad([0.95, y0, -0.23], [-0.95, y0, -0.23], [-0.95, y1, -0.27], [0.95, y1, -0.27], ROSSO); }
  M.T = null;
}
export function cestino(M, x, z) { M.T = mat(x, 1, z); M.tornio(0, 0, [[0.05, 0], [0.05, 0.12], [0.2, 0.14], [0.235, 0.78], [0.255, 0.8], [0.2, 0.86]], 8, VERDE); M.disco(0, 0.86, 0, 0.2, 8, SCURO); M.T = null; }
// la fontanella di ghisa sulla sua lastra, col beccuccio d'ottone verso +z e la griglia ai piedi
export function fontanella(M, x, z, giro) {
  M.T = mat(x, 1, z, giro); M.scatola(-0.5, 0.5, 0, 0.07, -0.45, 0.7, ISTRIA2, 'b');
  M.tornio(0, 0, [[0.2, 0.07], [0.2, 0.2], [0.14, 0.26], [0.13, 0.92], [0.18, 0.97], [0.18, 1.05], [0.1, 1.16], [0.035, 1.2], [0.03, 1.3]], 8, VERDE);
  M.scatola(-0.025, 0.025, 0.72, 0.77, 0.12, 0.3, ORO); M.scatola(-0.2, 0.2, 0.07, 0.09, 0.22, 0.62, SCURO, 'b'); M.T = null;
}
// il pennone sul suo dado di pietra, con la bandiera che pende appena mossa (verso +x): 'venezia' rossa e oro con le code, 'italia' il tricolore
export function pennone(K, x, z, giro, bandiera) {
  const M = K.grande, T = K.tela; M.T = T.T = mat(x, 1, z, giro);
  M.scatola(-0.5, 0.5, 0, 0.3, -0.5, 0.5, ISTRIA2, 'b'); M.scatola(-0.34, 0.34, 0.3, 0.85, -0.34, 0.34, ISTRIA, 'b');
  M.tornio(0, 0, [[0.17, 0.85], [0.13, 1.6], [0.1, 1.66]], 6, BRONZO); M.tornio(0, 0, [[0.085, 1.66], [0.075, 6], [0.045, 11.4]], 6, AVORIO); M.tornio(0, 0, [[0.03, 11.4], [0.11, 11.5], [0.03, 11.62]], 6, ORO);
  const onda = x => 0.1 * Math.sin(x * 2.3) * Math.min(1, x), colonne = 6, lunga = 2.7, alta = 1.8, yt = 11.2, rosso = C('#8f1f26'), righe = bandiera === 'italia' ? [[0, 1]] : [[0, 0.07], [0.07, 0.3], [0.3, 0.7], [0.7, 0.93], [0.93, 1]];
  for (let k = 0; k < colonne; k++) { const x0 = 0.06 + lunga * k / colonne, x1 = 0.06 + lunga * (k + 1) / colonne;
    righe.forEach(([a, b], j) => { const col = bandiera === 'italia' ? [C('#1f8a4c'), AVORIO, C('#c8322b')][Math.floor(k / 2)] : j === 0 || j === 4 || (j === 2 && k === 1) ? ORO : rosso;
      T.quad([x0, yt - alta * b, onda(x0)], [x1, yt - alta * b, onda(x1)], [x1, yt - alta * a, onda(x1)], [x0, yt - alta * a, onda(x0)], col); }); }
  if (bandiera !== 'italia') for (let k = 0; k < 3; k++) { const ya = yt - alta * (0.07 + 0.287 * k), yb = ya - alta * 0.287, xf = 0.06 + lunga; T.tri([xf, ya, onda(xf)], [xf, yb, onda(xf)], [xf + 0.55, (ya + yb) / 2, onda(xf) + 0.05], rosso); }
  M.T = T.T = null; K.ingombri.push([x, z, 0.5, 'pennone']);
}
// un banco del mercato: il tavolo con la merce (pesce sul ghiaccio o verdura), i quattro pali, la tenda a strisce a due falde, le cassette accanto.
// Il davanti, dove sta chi compra, è verso +z.
export function banco(K, b) {
  const M = K.grande, T = K.tela, [ca, cb] = b.tenda.map(C), pesce = b.genere === 'pesce', gonna = pesce ? C('#dfe4e6') : C('#3f6a48');
  M.T = T.T = mat(b.x, 1, b.z, b.giro);
  M.scatola(-1.7, 1.7, 0.12, 0.86, -0.62, 0.62, gonna, 'tb'); M.quad([-1.7, 0.86, 0.62], [1.7, 0.86, 0.62], [1.7, 1, -0.62], [-1.7, 1, -0.62], BIANCO, uvDi(b.genere)); M.quad([1.7, 0.86, -0.62], [-1.7, 0.86, -0.62], [-1.7, 1, -0.62], [1.7, 1, -0.62], gonna);
  for (const [px, pz] of [[-1.85, -1.05], [1.85, -1.05], [-1.85, 1.05], [1.85, 1.05]]) M.tornio(px, pz, [[0.028, 0], [0.028, 2.34]], 4, ZINCO);
  const n = 10, w = 4.1 / n;
  for (let k = 0; k < n; k++) { const x0 = -2.05 + k * w, x1 = x0 + w, col = k % 2 ? cb : ca;
    T.quad([x0, 2.3, 1.4], [x1, 2.3, 1.4], [x1, 2.85, 0], [x0, 2.85, 0], col); T.quad([x1, 2.3, -1.4], [x0, 2.3, -1.4], [x0, 2.85, 0], [x1, 2.85, 0], col);
    T.quad([x0, 2.06, 1.4], [x1, 2.06, 1.4], [x1, 2.3, 1.4], [x0, 2.3, 1.4], col); T.quad([x1, 2.06, -1.4], [x0, 2.06, -1.4], [x0, 2.3, -1.4], [x1, 2.3, -1.4], col); }
  for (const v of [-1, 1]) T.tri([2.05 * v, 2.3, 1.4], [2.05 * v, 2.3, -1.4], [2.05 * v, 2.85, 0], ca, [v, 0, 0]);
  if (pesce) {
    // le cassette di polistirolo impilate dietro e la bilancia sul banco
    M.scatola(-1.5, -0.8, 0, 0.3, -1.25, -0.8, AVORIO, 'b'); M.scatola(-1.45, -0.85, 0.3, 0.58, -1.22, -0.83, BIANCO, 'b'); M.scatola(0.6, 1.3, 0, 0.3, -1.25, -0.8, AVORIO, 'b');
    M.scatola(1.15, 1.5, 1, 1.12, -0.5, -0.15, ZINCO, 'b'); M.scatola(1.3, 1.36, 1.12, 1.42, -0.36, -0.3, ZINCO, 'b');
  } else {
    // le cassette inclinate davanti al banco, e due vuote di legno dietro
    for (let k = 0; k < 4; k++) { const x0 = -1.62 + k * 0.82, x1 = x0 + 0.74; M.scatola(x0, x1, 0, 0.3, 0.72, 1.2, LEGNO, 'tb'); M.quad([x0, 0.3, 1.2], [x1, 0.3, 1.2], [x1, 0.46, 0.72], [x0, 0.46, 0.72], BIANCO, uvDi('verdura', k * 0.25 + 0.01, k * 0.25 + 0.24)); }
    M.scatola(-1.3, -0.6, 0, 0.28, -1.25, -0.8, LEGNO, 'b'); M.scatola(0.5, 1.2, 0, 0.5, -1.25, -0.8, LEGNO, 'b');
  }
  M.T = T.T = null; K.ingombri.push([b.x, b.z, 2.3, 'banco']);
}
// un chiosco o un'edicola di legno verde sulla pianta che gli si dà (quattro o otto lati), col tetto a padiglione che sporge.
// fronti: i lati aperti con le riviste (edicola) o con la serranda (chiosco). Se sotto c'è il casotto generico delle tessere (libero: false)
// i muri gli stanno un palmo attorno e la gronda sta sopra il suo tetto piano.
export function chiosco(K, o) {
  const M = K.grande, T = K.tela, n = o.pianta.length, y0 = 1, g = o.gronda, edicola = o.genere === 'edicola'; let cx = 0, cz = 0; for (const p of o.pianta) { cx += p[0]; cz += p[1]; } cx /= n; cz /= n;
  const allarga = d => o.pianta.map(p => { const l = Math.hypot(p[0] - cx, p[1] - cz); return [cx + (p[0] - cx) * (l + d) / l, cz + (p[1] - cz) * (l + d) / l]; });
  const P = allarga(o.libero ? 0 : 0.16), E = allarga(o.libero ? 0.55 : 0.75), alto = n > 4 ? 1.05 : 0.8; let raggio = 0; for (const p of E) raggio = Math.max(raggio, Math.hypot(p[0] - cx, p[1] - cz));
  M.T = T.T = null;
  // un lato visto da fuori: a sta a sinistra, b a destra, nn è la normale
  const lato = (Q, k) => { let a = Q[k], b = Q[(k + 1) % n]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; } if ((b[0] - a[0]) * nz - (b[1] - a[1]) * nx < 0) [a, b] = [b, a]; return { a, b, L, nx, nz }; };
  const parete = (l, ya, yb, col, uv, f0 = 0, f1 = 1) => { const p = f => [l.a[0] + (l.b[0] - l.a[0]) * f, l.a[1] + (l.b[1] - l.a[1]) * f], a = p(f0), b = p(f1); M.faccia([a[0], y0 + ya, a[1]], [b[0], y0 + ya, b[1]], [b[0], y0 + yb, b[1]], [a[0], y0 + yb, a[1]], col, [l.nx, 0, l.nz], uv); };
  for (let k = 0; k < n; k++) { const l = lato(P, k), e = lato(E, k), fronte = o.fronti.includes(k);
    if (fronte && edicola) { const f = r01(k * 7.3) * 0.5; parete(l, 0, 0.9, VERDE); parete(l, 0.9, 2.25, BIANCO, uvDi('riviste', f, f + Math.min(0.5, l.L / 5.4)));
      if (l.L > 2.2) { parete(l, 2.25, 2.75, BIANCO, uvDi('insegna')); if (g > 2.76) parete(l, 2.75, g, VERDE2); } else parete(l, 2.25, g, VERDE2);
      // le due ante aperte, piene di riviste anche loro
      if (o.fronti.length === 1) for (const v of [-1, 1]) { const c0 = v < 0 ? l.a : l.b, tx = (l.b[0] - l.a[0]) / l.L, tz = (l.b[1] - l.a[1]) / l.L, dx = l.nx * 0.72 + tx * v * 0.28, dz = l.nz * 0.72 + tz * v * 0.28, c1 = [c0[0] + dx, c0[1] + dz], f2 = r01(k * 3.1 + v) * 0.8;
        const A = [c0[0], y0 + 0.9, c0[1]], B = [c1[0], y0 + 0.9, c1[1]], Cc = [c1[0], y0 + 2.25, c1[1]], D = [c0[0], y0 + 2.25, c0[1]], nn = [-tx * v, 0, -tz * v]; M.faccia(A, B, Cc, D, BIANCO, nn, uvDi('riviste', f2, f2 + 0.14)); M.faccia(A, B, Cc, D, VERDE, [tx * v, 0, tz * v]); }
      // la mantovana a strisce sotto la gronda
      const m = Math.max(2, Math.round(e.L / 0.32)); for (let q = 0; q < m; q++) { const p = f => [e.a[0] + (e.b[0] - e.a[0]) * f, e.a[1] + (e.b[1] - e.a[1]) * f], a = p(q / m), b = p((q + 1) / m); T.quad([a[0], y0 + g - 0.3, a[1]], [b[0], y0 + g - 0.3, b[1]], [b[0], y0 + g - 0.02, b[1]], [a[0], y0 + g - 0.02, a[1]], q % 2 ? CREMA : VERDE2); }
    } else if (fronte) { parete(l, 0, 1, VERDE); parete(l, 1, 2.2, VERDE, null, 0, 0.14); parete(l, 1, 2.2, ZINCO, null, 0.14, 0.86); parete(l, 1, 2.2, VERDE, null, 0.86, 1); parete(l, 2.2, g, CREMA);
      // la mensola sotto la serranda
      const a = [l.a[0] + (l.b[0] - l.a[0]) * 0.1, l.a[1] + (l.b[1] - l.a[1]) * 0.1], b = [l.a[0] + (l.b[0] - l.a[0]) * 0.9, l.a[1] + (l.b[1] - l.a[1]) * 0.9], s = 0.28;
      M.faccia([a[0] + l.nx * s, y0 + 1.02, a[1] + l.nz * s], [b[0] + l.nx * s, y0 + 1.02, b[1] + l.nz * s], [b[0], y0 + 1.02, b[1]], [a[0], y0 + 1.02, a[1]], CREMA, [0, 1, 0]); M.faccia([a[0] + l.nx * s, y0 + 0.96, a[1] + l.nz * s], [b[0] + l.nx * s, y0 + 0.96, b[1] + l.nz * s], [b[0] + l.nx * s, y0 + 1.02, b[1] + l.nz * s], [a[0] + l.nx * s, y0 + 1.02, a[1] + l.nz * s], CREMA, [l.nx, 0, l.nz]);
    } else { parete(l, 0, 0.3, SCURO); parete(l, 0.3, 2.2, VERDE); parete(l, 2.2, g, edicola ? VERDE2 : CREMA); }
    // la gronda, il tetto, il sotto del tetto
    M.faccia([e.a[0], y0 + g - 0.02, e.a[1]], [e.b[0], y0 + g - 0.02, e.b[1]], [e.b[0], y0 + g + 0.12, e.b[1]], [e.a[0], y0 + g + 0.12, e.a[1]], VERDE, [e.nx, 0, e.nz]);
    M.tri([e.a[0], y0 + g + 0.12, e.a[1]], [e.b[0], y0 + g + 0.12, e.b[1]], [cx, y0 + g + 0.12 + alto, cz], ZINCO, [e.nx, 1, e.nz]); M.tri([e.a[0], y0 + g - 0.02, e.a[1]], [e.b[0], y0 + g - 0.02, e.b[1]], [cx, y0 + g - 0.02, cz], ISTRIA3, [0, -1, 0]); }
  M.T = mat(cx, y0 + g + 0.12 + alto, cz); M.tornio(0, 0, [[0.05, -0.06], [0.11, 0.06], [0.03, 0.2]], 6, ORO); M.T = null;
  K.ingombri.push([cx, cz, raggio, o.genere]);
  return { x: cx, z: cz, raggio };
}
// un numero fra 0 e 1 che dipende solo da v
function r01(v) { const s = Math.sin(v * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// ---------- il cantiere di un campo: raccoglie i pezzi, poi fa materiali e mesh ----------
export class Cantiere {
  constructor(contesto, nome, centro) {
    this.contesto = contesto; this.nome = nome; this.centro = centro; this.fine = !contesto.telefono;
    // grande: ciò che si vede da lontano; piccolo: i dettagli minuti; tela: le stoffe (tende, bandiere), a due facce; aloni: la luce della sera a terra
    this.grande = new Mucchio(); this.piccolo = new Mucchio(); this.tela = new Mucchio(); this.aloni = new Mucchio();
    this.steli = []; this.bracci = []; this.lumi = []; this.tavoli = []; this.sedie = []; this.ombrelloni = [];
    // [x, z, raggio, che cos'è] di tutto ciò che è stato posato: finisce in gruppo.userData.ingombri
    this.ingombri = [];
  }
  // un alone di luce a terra (si somma alla scena: il nero non si vede)
  alone(x, z, r, forza) {
    if (!this.fine) return; const M = this.aloni, c = [forza, 0.62 * forza, 0.3 * forza], m = [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], k0 = M.v(x, 1.05, z, 0, 1, 0, c);
    for (let q = 0; q <= 10; q++) { const a = q / 10 * 6.2832, cs = Math.cos(a), sn = Math.sin(a), b = k0 + 1 + q * 2; M.v(x + cs * r * 0.42, 1.05, z + sn * r * 0.42, 0, 1, 0, m); M.v(x + cs * r, 1.05, z + sn * r, 0, 1, 0, [0, 0, 0]); if (q) M.i.push(k0, b, b - 2, b - 2, b, b + 1, b - 2, b + 1, b - 1); }
  }
  stelo(x, z) { this.steli.push(mat(x, 1, z)); this.lumi.push(mat(x, 1 + ALTO_STELO, z)); this.alone(x, z, 9, 0.5); this.ingombri.push([x, z, 0.3, 'lampione']); }
  braccio(x, z, nx, nz) { const g = Math.atan2(nx, nz); this.bracci.push(mat(x, 1, z, g)); this.lumi.push(mat(x + nx * SPORTO, 1 + ALTO_BRACCIO, z + nz * SPORTO, g)); this.alone(x + nx * 1.7, z + nz * 1.7, 7.5, 0.42); }
  // i tavolini di un locale davanti al suo muro: file parallele al muro, sedie attorno, un ombrellone ogni due tavoli
  terrazza(t) {
    if (!this.fine) return; const m = muro(t.a, t.b), r = casuale(t.seme), tov = new THREE.Color(t.tovaglia), sed = new THREE.Color(t.sedia), n = Math.max(1, Math.round((t.s1 - t.s0) / 2.6)), passo = (t.s1 - t.s0) / n;
    for (const d of t.file) for (let k = 0; k < n; k++) { const [x, z] = m.p(t.s0 + passo * (k + 0.5) + (r() - 0.5) * 0.3, d + (r() - 0.5) * 0.3), caso = r(), posti = caso < 0.3 ? 2 : caso < 0.8 ? 3 : 4, a0 = r() * 6.28;
      this.tavoli.push([mat(x, 1, z, r() * 6.28), tov]); this.ingombri.push([x, z, 1, 'tavolino']);
      for (let q = 0; q < posti; q++) { const a = a0 + q * 6.2832 / posti + (r() - 0.5) * 0.5, e = 0.64 + r() * 0.1; this.sedie.push([mat(x + Math.cos(a) * e, 1, z + Math.sin(a) * e, Math.atan2(-Math.cos(a), -Math.sin(a)) + (r() - 0.5) * 0.4), sed]); } }
    if (!t.ombrello) return; const col = new THREE.Color(t.ombrello), g = Math.atan2(-m.uz, m.ux);
    for (let f = 0; f < t.file.length; f += 2) { const d = f + 1 < t.file.length ? (t.file[f] + t.file[f + 1]) / 2 : t.file[f];
      for (let k = 0; k < n; k += 2) { const [x, z] = m.p(t.s0 + passo * (k + (k + 1 < n ? 1 : 0.5)), d); this.ombrelloni.push([mat(x, 1, z, g + (r() - 0.5) * 0.12), col]); } }
  }
  // posa tutto ciò che una pianta elenca (campo-<nome>-suolo.js)
  arreda(P) {
    for (const p of P.pozzi ?? []) { pozzo(this.grande, p); this.ingombri.push([p.x, p.z, 1.9 * (p.k ?? 1), 'pozzo']); }
    for (const b of P.banchi ?? []) { banco(this, b); this.alone(b.x, b.z, 5, 0.26); }
    for (const k of P.chioschi ?? []) { const c = chiosco(this, k); this.alone(c.x, c.z, c.raggio + 3.5, 0.3); }
    for (const p of P.pennoni ?? []) pennone(this, p[0], p[1], p[2], p[3]);
    for (const p of P.steli ?? []) this.stelo(p[0], p[1]);
    for (const p of P.bracci ?? []) this.braccio(p[0], p[1], p[2], p[3]);
    if (!this.fine) return;
    for (const p of P.panchine ?? []) { panchina(this.piccolo, p[0], p[1], p[2]); this.ingombri.push([p[0], p[1], 1, 'panchina']); }
    for (const p of P.cestini ?? []) { cestino(this.piccolo, p[0], p[1]); this.ingombri.push([p[0], p[1], 0.3, 'cestino']); }
    for (const p of P.fontanelle ?? []) { fontanella(this.piccolo, p[0], p[1], p[2]); this.ingombri.push([p[0], p[1], 0.5, 'fontanella']); }
    for (const t of P.terrazze ?? []) this.terrazza(t);
  }
  // i materiali, le mesh, l'accensione della sera
  chiudi() {
    const c = this.contesto, gruppo = new THREE.Group(), minuti = new THREE.Group(); gruppo.name = this.nome; minuti.name = this.nome + ' (dettagli minuti)';
    const mArredo = new THREE.MeshStandardMaterial({ map: atlante(c), vertexColors: true, roughness: 0.8, metalness: 0.04 });
    const mTela = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color('#ffb070'), emissiveIntensity: 0 });
    const mLume = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, emissive: new THREE.Color('#ffc68c'), emissiveIntensity: 0.04 }); c.specchia?.(mLume, 0.5);
    const mAloni = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const fissa = (M, m, nome, dove = gruppo, ombra = true) => { if (!M.n) return null; const x = new THREE.Mesh(M.geometria(), m); x.name = nome; x.castShadow = ombra; x.receiveShadow = ombra; dove.add(x); return x; };
    const ripeti = (M, m, lista, nome, dove = gruppo, ombra = true) => { if (!lista.length) return null; const x = new THREE.InstancedMesh(M.geometria(), m, lista.length);
      lista.forEach((q, k) => { if (q.isMatrix4) x.setMatrixAt(k, q); else { x.setMatrixAt(k, q[0]); x.setColorAt(k, q[1]); } }); x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true;
      x.name = nome; x.castShadow = ombra; x.receiveShadow = ombra; x.computeBoundingSphere(); dove.add(x); return x; };
    fissa(this.grande, mArredo, 'pozzi, banchi, chioschi, monumenti'); fissa(this.tela, mTela, 'tende e bandiere');
    ripeti(stelo(), mArredo, this.steli, 'lampioni a stelo'); ripeti(braccio(), mArredo, this.bracci, 'lampioni a braccio'); ripeti(vetro(), mLume, this.lumi, 'fanali', gruppo, false);
    let aloni = null;
    if (this.fine) {
      fissa(this.piccolo, mArredo, 'panchine, cestini, fontanelle', minuti); ripeti(tavolino(), mArredo, this.tavoli, 'tavolini', minuti); ripeti(sedia(), mArredo, this.sedie, 'sedie', minuti); ripeti(ombrellone(), mTela, this.ombrelloni, 'ombrelloni', minuti);
      aloni = fissa(this.aloni, mAloni, 'luce della sera a terra', minuti, false); if (aloni) { aloni.visible = false; aloni.renderOrder = 2; }
      gruppo.add(minuti);
    }
    gruppo.userData.ingombri = this.ingombri;
    // di sera i lampioni si accendono piano: la luce insegue l'ora senza scatti
    const centro = new THREE.Vector3(this.centro.x, 5, this.centro.z); let luce = 0, prima = -1;
    function aggiorna(dt, camera, sera) {
      minuti.visible = camera.position.distanceTo(centro) < 700;
      const k = Math.min(1, Math.max(0, (sera - 0.2) / 0.5)), a = k * k * (3 - 2 * k); luce += (a - luce) * Math.min(1, (dt || 0.016) * 1.4); if (Math.abs(luce - a) < 0.002) luce = a;
      if (Math.abs(luce - prima) < 0.002) return; prima = luce;
      mLume.emissiveIntensity = 0.04 + 2.4 * luce; mTela.emissiveIntensity = 0.2 * luce; mAloni.opacity = 0.85 * luce; if (aloni) aloni.visible = luce > 0.01;
    }
    return { gruppo, cime: [], senzaCorpo: [], aggiorna };
  }
}

export async function costruisci(contesto) {
  const K = new Cantiere(contesto, 'campo Santa Margherita', CENTRO);
  K.arreda(PIANTA);
  return K.chiudi();
}
