// Operaio: scarica una tessera di dati e ne costruisce i solidi, il disegno del suolo e ciò che serve a bici, auto e persone.
// Lavora fuori dal filo principale: la pagina resta fluida mentre la città si forma.
import earcut from '/venezia-3d/vendor/three/src/extras/lib/earcut.js';
// ---- inizio: i dettagli della strada (operaio-strada.js) ----
import { segnaletica, dettagliStrada } from './operaio-strada.js';
// 0 spenti, 1 solo la segnaletica a terra, 2 tutto: lo dice la pagina con un messaggio a parte
let STRADA = 0;
// ---- fine: i dettagli della strada ----
import { dipingiPiazze, sgombro, haSgombri, aperto, haAperti, muriIn } from './piazze/suolo.js'; // i pavimenti dei luoghi rifatti dal vero
import { pianoDi, disegnoLaguna, laguna, ormeggi, navi } from './operaio-laguna.js'; // rive, ponti, pontili e il suolo che lascia vedere l'acqua
import { vitaInPiu } from './operaio-vita.js'; // la vita in più: altra gente, approdi dei battelli, gabbiani, panni stesi, banchi, lanterne

let R = null, LATO = 400, CELLA = 4, ORTO = null, ORTO_PX = 0;
const cache = new Map(); // tessere già scaricate, per ridisegnare il suolo a un'altra definizione

function quota(x, z) {
  const fx = Math.min(R.nx - 1.001, Math.max(0, (x - R.x0) / R.passo)), fz = Math.min(R.nz - 1.001, Math.max(0, (z - R.z0) / R.passo));
  const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * R.nx + i, d = R.dati;
  return ((d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + R.nx] * (1 - a) + d[k + R.nx + 1] * a) * b) * 0.1;
}

// ---------- colori (da sRGB a lineare, come li vuole la scheda grafica) ----------
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const col = hex => { const n = parseInt(hex.slice(1), 16); return [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]; };
const daIntero = n => [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)];
const mescola = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const tavola = lista => lista.map(col);
const MURI = [
  tavola(['#c9735a', '#dba07e', '#e6c79c', '#dbab7e', '#ead7b0', '#cf8a6c', '#e8ddc8', '#dbbca8', '#cfa784', '#bd6650', '#e4c898', '#ddd0bb', '#d69a7c', '#ebdcbc', '#c98466', '#d6c8b2']), // centro: gli intonaci di Venezia, dal rosso all'ocra al crema
  tavola(['#e4ddd0', '#d6cfc2', '#cfc5b4', '#e9e3d6', '#c8bfb0', '#d9c9a8', '#cdc6ba', '#dcd2bd', '#d3bfa3']), // moderno
  tavola(['#b9b6ae', '#a9a8a2', '#c4c0b6', '#b0aca2']), // capannone
  tavola(['#b57a5e', '#ab6f55', '#bd8667']), // chiesa: il mattone delle chiese veneziane
  tavola(['#ae7257', '#a3684f', '#b67d61']), // torre: i campanili di mattoni
  tavola(['#e9e4d8', '#efeadf', '#e4dfd2']), // marmo di Botticino
  tavola(['#c9c2b4', '#bdb5a6']), // casetta
  tavola(['#b3a892', '#aa9f8a', '#b9ae98']), // pietra
  tavola(['#a8674a', '#9c5c42', '#b07355']), // cotto
];
const COPPI = tavola(['#b8795a', '#ad6e52', '#bf8562', '#a5684e', '#b27c60', '#a97b63', '#c18b6a', '#b07257', '#9f6a55', '#ba8268']);
const PIANI = tavola(['#8d8a84', '#9a968d', '#a39f95', '#86888a']);
const PIOMBO = col('#8c9a95'), LASTRICO = col('#cfc9bb');
const SENZA_FINESTRE = new Set([2, 3, 4, 5, 6, 7]), DI_PIETRA = new Set([3, 4, 5, 7]);

// ---------- accumulo dei triangoli ----------
// Il canale «muro» (4 numeri per vertice) dice al materiale che cosa sta disegnando:
//   muro:  (lungo il muro, altezza dal suolo, altezza totale o 0 = senza finestre, lunghezza + 1000 × seme; negativa = pietra)
//   tetto: (lungo la gronda, TETTO, lungo la falda, genere: 0 coppi, 1 piano, 2 liscio, 3 liscio visto da sotto: senza la foto aerea)
class Solidi {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.base = []; this.fini = []; this.i = this.base; this.v = 0; this.botteghe = []; this.lastre = []; }
  dettagli(si) { this.i = si ? this.fini : this.base; } // gronde, balconi e comignoli vanno in coda: da lontano non si disegnano
  segno() { return [this.v, this.base.length, this.fini.length]; }
  torna([v, b, f]) { this.v = v; this.p.length = this.n.length = this.c.length = v * 3; this.m.length = v * 4; this.base.length = b; this.fini.length = f; }
  vertice(x, y, z, nx, ny, nz, c, mu, mv, mh, ml) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.m.push(mu, mv, mh, ml); return this.v++; }
  chiudi() { return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), col: new Float32Array(this.c), muro: new Float32Array(this.m), ind: this.v > 65535 ? new Uint32Array(this.base.concat(this.fini)) : new Uint16Array(this.base.concat(this.fini)), quanti: new Uint32Array([this.base.length]) }; }
}
const TETTO = -1000;

function faccia(S, anelli, y, c, genere, su = true) { // faccia orizzontale con buchi
  const piatti = [], buchi = []; let n = 0;
  anelli.forEach((r, k) => { if (k) buchi.push(n); for (const p of r) { piatti.push(p[0], p[1]); n++; } });
  const tri = earcut(piatti, buchi), base = S.v;
  for (let k = 0; k < n; k++) S.vertice(piatti[k * 2], y, piatti[k * 2 + 1], 0, su ? 1 : -1, 0, c, piatti[k * 2], TETTO, piatti[k * 2 + 1], genere);
  for (let k = 0; k < tri.length; k += 3) {
    const p = tri[k] * 2, q = tri[k + 1] * 2, r = tri[k + 2] * 2;
    const inSu = (piatti[q + 1] - piatti[p + 1]) * (piatti[r] - piatti[p]) - (piatti[q] - piatti[p]) * (piatti[r + 1] - piatti[p + 1]) > 0;
    if (inSu === su) S.i.push(base + tri[k], base + tri[k + 1], base + tri[k + 2]); else S.i.push(base + tri[k], base + tri[k + 2], base + tri[k + 1]);
  }
}
function falda(S, a, b, b2, a2, ya, yb, c, genere, v0 = 0) { // quadrilatero inclinato fra gronda (a,b) e colmo (a2,b2)
  const ux = b[0] - a[0], uz = b[1] - a[1], vx = a2[0] - a[0], vy = yb - ya, vz = a2[1] - a[1], L = Math.hypot(ux, uz) || 1;
  let nx = -uz * vy, ny = uz * vx - ux * vz, nz = ux * vy; // (b-a) x (a2-a), poi rivolta in su
  if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const ex = ux / L, ez = uz / L, lungo = p => (p[0] - a[0]) * ex + (p[1] - a[1]) * ez, sale = p => Math.hypot((p[0] - a[0]) * ez - (p[1] - a[1]) * ex, vy);
  const k = S.v;
  S.vertice(a[0], ya, a[1], nx, ny, nz, c, 0, TETTO, v0, genere); S.vertice(b[0], ya, b[1], nx, ny, nz, c, L, TETTO, v0, genere);
  S.vertice(b2[0], yb, b2[1], nx, ny, nz, c, lungo(b2), TETTO, v0 + sale(b2), genere); S.vertice(a2[0], yb, a2[1], nx, ny, nz, c, lungo(a2), TETTO, v0 + sale(a2), genere);
  S.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
}
const area2 = r => { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function nelPoligono(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

function rientra(r, d) { // l'anello spostato di d verso l'interno del solido; null se si rovescia
  const n = r.length, o = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n];
    let x0 = b[0] - a[0], z0 = b[1] - a[1], x1 = c[0] - b[0], z1 = c[1] - b[1];
    const l0 = Math.hypot(x0, z0) || 1, l1 = Math.hypot(x1, z1) || 1; x0 /= l0; z0 /= l0; x1 /= l1; z1 /= l1;
    const n0x = -z0, n0z = x0, n1x = -z1, n1z = x1; // normali verso l'interno
    let k = 1 + n0x * n1x + n0z * n1z; if (k < 0.35) k = 0.35;
    o[i] = [b[0] + (n0x + n1x) / k * d, b[1] + (n0z + n1z) / k * d];
  }
  for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], a2 = o[i], b2 = o[(i + 1) % n]; if ((b2[0] - a2[0]) * (b[0] - a[0]) + (b2[1] - a2[1]) * (b[1] - a[1]) <= 0.02) return null; }
  if (area2(o) * area2(r) <= 0) return null;
  return o;
}
function tettoAFalde(S, anelli, yGronda, c, dMax, genere) { // falde lungo tutto il perimetro, ripetute verso l'interno fino al colmo
  let ora = anelli, y = yGronda, fatte = 0, lungoFalda = 0;
  for (let giro = 0; giro < 5 && y - yGronda < 7.5; giro++) {
    let A = 0, P = 0;
    for (const r of ora) { A += area2(r); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; P += Math.hypot(b[0] - a[0], b[1] - a[1]); } }
    const largo = 2 * A / P; let passo = null;
    for (const f of [0.92, 0.7, 0.5, 0.36, 0.24]) {
      const d = Math.min(dMax, f * largo); if (d < 0.45) break;
      const dentro = ora.map(r => rientra(r, d)); if (dentro.some(r => !r)) continue;
      let resta = 0; for (const r of dentro) resta += area2(r);
      if (resta <= 0.5 || (ora.length > 1 && dentro.slice(1).some(b => !nelPoligono(b[0][0], b[0][1], dentro[0])))) continue;
      passo = { d, dentro }; break;
    }
    if (!passo) break;
    const alza = passo.d * 0.42;
    ora.forEach((r, k) => { for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length; falda(S, r[i], r[j], passo.dentro[k][j], passo.dentro[k][i], y, y + alza, c, genere, lungoFalda); } });
    ora = passo.dentro; y += alza; lungoFalda += Math.hypot(passo.d, alza); fatte++;
  }
  if (!fatte) return false;
  faccia(S, ora, y, c, genere);
  return true;
}

const LEGNO = col('#4f3f33'), FERRO = col('#22231f'), FERRO_BATTUTO = FERRO, SOLETTA = col('#b9b2a2');
function scatolaSu(S, x, z, ux, uz, lu, lv, y0, y1, c, ml) { // un parallelepipedo orientato (comignoli, solette): quattro lati e il coperchio
  const p = [[x - ux * lu + uz * lv, z - uz * lu - ux * lv], [x + ux * lu + uz * lv, z + uz * lu - ux * lv], [x + ux * lu - uz * lv, z + uz * lu + ux * lv], [x - ux * lu - uz * lv, z - uz * lu + ux * lv]];
  if (area2(p) < 0) p.reverse();
  for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, k = S.v;
    S.vertice(a[0], y0, a[1], nx, 0, nz, c, 0, 0, 0, ml); S.vertice(b[0], y0, b[1], nx, 0, nz, c, l, 0, 0, ml); S.vertice(b[0], y1, b[1], nx, 0, nz, c, l, y1 - y0, 0, ml); S.vertice(a[0], y1, a[1], nx, 0, nz, c, 0, y1 - y0, 0, ml); S.i.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  faccia(S, [p], y1, c, 2); return p;
}
function ringhiera(S, a, b, y, FERRO = FERRO_BATTUTO) { // un pannello sottile visto dai due lati: le sbarre le disegna il materiale (di ferro, o del colore dato)
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
  for (const s of [1, -1]) { const k = S.v;
    S.vertice(a[0], y, a[1], nx * s, 0, nz * s, FERRO, 0, 0, -7, 1); S.vertice(b[0], y, b[1], nx * s, 0, nz * s, FERRO, l, 0, -7, 1); S.vertice(b[0], y + 1, b[1], nx * s, 0, nz * s, FERRO, l, 1, -7, 1); S.vertice(a[0], y + 1, a[1], nx * s, 0, nz * s, FERRO, 0, 1, -7, 1);
    if (s > 0) S.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else S.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
}
function distanzaDalBordo(x, z, anelli) { let min = 1e9; for (const r of anelli) for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); min = Math.min(min, Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k)); } return min; }

// ---------- muri con negozi veri e portici ----------
// Un quadrilatero qualsiasi: i triangoli si girano da soli verso la normale voluta. m = (lungo il muro, altezza) per vertice;
// mh può essere un numero solo o quattro (uno per vertice: serve ai tetti).
function quadLibero(S, pt, n, c, m, mh, ml) {
  const k = S.v, H = Array.isArray(mh) ? mh : null; for (let q = 0; q < 4; q++) S.vertice(pt[q][0], pt[q][1], pt[q][2], n[0], n[1], n[2], c, m[q][0], m[q][1], H ? H[q] : mh, ml);
  const A = pt[0], B = pt[1], C = pt[2], ex = B[0] - A[0], ey = B[1] - A[1], ez = B[2] - A[2], fx = C[0] - A[0], fy = C[1] - A[1], fz = C[2] - A[2];
  if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] > 0) S.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else S.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
}
const PIETRA_CHIARA = col('#d6d0c2'), CAMPATA = 2.7, PIANO = 3.3;
const campateDi = l => Math.floor((Math.floor(Math.min(l, 990) * 20) / 20 + 0.025) / CAMPATA); // come le conta il materiale
// Una campata ad arco fra s0 e s1 lungo un asse: due mezzi pilastri, l'arco e il muro fin sotto il solaio, sulle due facce,
// con le spalle dei pilastri e l'intradosso. O è l'origine, (ax, az) l'asse, (ex, ez) il verso «fuori»:
// la faccia davanti sta sul piano dell'asse, quella dietro uno spessore più in dentro.
function arcata(S, O, ax, az, ex, ez, s0, s1, base, g, HP, pil, spess, c, mlq) {
  const yH = g + HP, R = (s1 - s0 - pil) / 2, sale = Math.min(R, HP - 0.5 - 1.9), yS = yH - 0.5 - sale, cu = (s0 + s1) / 2, SEG = 10;
  const Pt = (s, t) => [O[0] + ax * s - ex * t, O[1] + az * s - ez * t];
  const pezzo = (sa, ya, sb, yb, t, n) => { const p = Pt(sa, t), q = Pt(sb, t); quadLibero(S, [[p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]]], n, c, [[sa, ya - g], [sb, ya - g], [sb, yb - g], [sa, yb - g]], 0, mlq); };
  const spalla = (s, n) => { const p = Pt(s, 0), q = Pt(s, spess); quadLibero(S, [[p[0], base, p[1]], [q[0], base, q[1]], [q[0], yS, q[1]], [p[0], yS, p[1]]], n, c, [[0, base - g], [spess, base - g], [spess, yS - g], [0, yS - g]], 0, mlq); };
  const arco = []; for (let j = 0; j <= SEG; j++) { const t = Math.PI - j * Math.PI / SEG; arco.push([cu + R * Math.cos(t), yS + sale * Math.sin(t)]); }
  for (const [t, n, r] of [[0, [ex, 0, ez], -0.045], [spess, [-ex, 0, -ez], spess + 0.045]]) {
    pezzo(s0, base, s0 + pil / 2, yS, t, n); pezzo(s0, yS, s0 + pil / 2, yH, t, n); pezzo(s1 - pil / 2, base, s1, yS, t, n); pezzo(s1 - pil / 2, yS, s1, yH, t, n);
    for (let j = 0; j < SEG; j++) { const p0 = Pt(arco[j][0], t), p1 = Pt(arco[j + 1][0], t); quadLibero(S, [[p0[0], arco[j][1], p0[1]], [p1[0], arco[j + 1][1], p1[1]], [p1[0], yH, p1[1]], [p0[0], yH, p0[1]]], n, c, [[arco[j][0], arco[j][1] - g], [arco[j + 1][0], arco[j + 1][1] - g], [arco[j + 1][0], HP], [arco[j][0], HP]], 0, mlq); }
    // lo zoccolo e l'imposta dell'arco, appena in rilievo
    S.dettagli(true); pezzo(s0, g - 0.3, s0 + pil / 2 + 0.05, g + 0.42, r, n); pezzo(s1 - pil / 2 - 0.05, g - 0.3, s1, g + 0.42, r, n); pezzo(s0, yS - 0.2, s0 + pil / 2 + 0.06, yS, r, n); pezzo(s1 - pil / 2 - 0.06, yS - 0.2, s1, yS, r, n); S.dettagli(false);
  }
  spalla(s0 + pil / 2, [ax, 0, az]); spalla(s1 - pil / 2, [-ax, 0, -az]);
  for (let j = 0; j < SEG; j++) { const tm = Math.PI - (j + 0.5) * Math.PI / SEG, kx = Math.cos(tm) * sale, ky = Math.sin(tm) * R, kl = Math.hypot(kx, ky) || 1, n = [-kx / kl * ax, -ky / kl, -kx / kl * az], p0 = Pt(arco[j][0], 0), p1 = Pt(arco[j + 1][0], 0), q0 = Pt(arco[j][0], spess), q1 = Pt(arco[j + 1][0], spess);
    quadLibero(S, [[p0[0], arco[j][1], p0[1]], [p1[0], arco[j + 1][1], p1[1]], [q1[0], arco[j + 1][1], q1[1]], [q0[0], arco[j][1], q0[1]]], n, c, [[0, 0], [0.4, 0], [0.4, spess], [0, spess]], 0, mlq); }
}
// Il muro si divide in colonne (ai bordi delle campate che contano) e in fasce (piano terra, sopra il portico, il resto):
// ogni riquadro è un quadrilatero a sé, coi vertici che combaciano con quelli dei vicini.
// La cella dell'atlante voluta da un negozio viaggia nel terzo numero del canale «muro»: altezza + 1000 × (cella + 1).
// Il portico può essere scavato nel muro (il piano terra arretra) oppure sporgere davanti, coi piani che gli stanno sopra.
function muroComposto(S, w, forz, port) {
  const { a, b, l, ux, uz, nx, nz, base, g, h, cima, cm, fh, ml, tipo, tc, tg } = w, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  const campate = campateDi(l), uDi = q => (q - campate / 2) * CAMPATA, P = (u, d = 0) => [mx + ux * u - nx * d, mz + uz * u - nz * d];
  const forzata = new Map(); if (forz) for (const f of forz) for (let k = 0; k < f[3]; k++) forzata.set(f[2] + k, f[4]);
  let qa = 0, qb = 0, HP = 0, passoB = 1, fondo = 0, davanti = false;
  if (port) { davanti = port[5] === 1; passoB = h >= 12.5 ? 2 : 1; qa = Math.max(0, Math.round((port[2] / 10 - l / 2) / CAMPATA + campate / 2)); qb = Math.min(campate, Math.round((port[3] / 10 - l / 2) / CAMPATA + campate / 2));
    if (passoB === 2 && (qb - qa) % 2) qb--; if (qb - qa >= 2 && h >= passoB * PIANO + 2.4) { HP = passoB * PIANO; fondo = port[4] / 10; } }
  const tagli = [-l / 2, l / 2], metti = u => { if (u > -l / 2 + 0.02 && u < l / 2 - 0.02 && !tagli.some(t => Math.abs(t - u) < 0.02)) tagli.push(u); };
  for (const q of forzata.keys()) { metti(uDi(q)); metti(uDi(q + 1)); }
  if (HP) for (let q = qa; q <= qb; q++) metti(uDi(q));
  tagli.sort((p, q) => p - q);
  const righe = [base]; if (cima > g + PIANO + 0.25) righe.push(g + PIANO); if (HP > PIANO + 0.1 && cima > g + HP + 0.25) righe.push(g + HP); righe.push(cima);
  const scuro = [cm[0] * 0.74, cm[1] * 0.74, cm[2] * 0.74], N = [nx, 0, nz];
  for (let c = 0; c + 1 < tagli.length; c++) { const uA = tagli[c], uB = tagli[c + 1], qc = Math.floor((uA + uB) / 2 / CAMPATA + campate / 2), sotto = HP > 0 && qc >= qa && qc < qb;
    for (let r = 0; r + 1 < righe.length; r++) { const yA = righe[r], yB = righe[r + 1], k = r === 0 ? forzata.get(qc) : undefined, mh = k !== undefined ? Math.max(fh || h, 3.85) + 1000 * (k + 1) : fh, ombra = sotto && yB <= g + HP + 0.01, d = ombra && !davanti ? fondo : 0;
      const pA = P(uA, d), pB = P(uB, d); quadLibero(S, [[pA[0], yA, pA[1]], [pB[0], yA, pB[1]], [pB[0], yB, pB[1]], [pA[0], yB, pA[1]]], N, ombra ? scuro : cm, [[uA, yA - g], [uB, yA - g], [uB, yB - g], [uA, yB - g]], ombra && k === undefined ? (fh || h) : mh, ml); } }
  if (forz) for (const f of forz) { const sotto = HP > 0 && f[2] >= qa && f[2] < qb, p = P(uDi(f[2] + f[3] / 2), sotto && !davanti ? fondo : 0);
    S.botteghe.push({ x: p[0], z: p[1], y: g, ux, uz, nx, nz, w: f[3] * CAMPATA, genere: f[5], nk: f[6], tenda: sotto ? 0 : f[7], seme: f[8], sotto, alto: h }); }
  if (!HP) return;
  // ---- il portico
  const cP = tipo === 0 ? PIETRA_CHIARA : cm, mlP = tipo === 0 ? -Math.abs(ml) : ml, spess = passoB === 2 ? 0.8 : 0.55, pil = passoB === 2 ? 0.95 : 0.6, yH = g + HP;
  const u0 = uDi(qa), u1 = uDi(qb), d0 = davanti ? -fondo : 0, versoU = [ux, 0, uz], controU = [-ux, 0, -uz]; // d0: il piano della fronte
  const O = P(0, d0); for (let q = qa; q < qb; q += passoB) arcata(S, O, ux, uz, nx, nz, uDi(q), uDi(q + passoB), base, g, HP, pil, spess, cP, mlP);
  { const c0 = P(u0, d0), c1 = P(u1, d0), c2 = P(u1, d0 + fondo), c3 = P(u0, d0 + fondo); // il soffitto
    quadLibero(S, [[c0[0], yH - 0.02, c0[1]], [c1[0], yH - 0.02, c1[1]], [c2[0], yH - 0.02, c2[1]], [c3[0], yH - 0.02, c3[1]]], [0, -1, 0], scuro, [[u0, 2], [u1, 2], [u1, 2 + fondo], [u0, 2 + fondo]], 0, Math.abs(ml));
    const fuori = davanti ? 0.6 : 0.15; S.lastre.push([P(u0 - 0.3, d0 - fuori), P(u1 + 0.3, d0 - fuori), P(u1 + 0.3, d0 + fondo), P(u0 - 0.3, d0 + fondo)]); } // il pavimento sotto il portico: lo stende il disegno del suolo
  const diLato = (u, y0, y1, da, db, n, c, mlq, yTop) => { const p = P(u, da), q = P(u, db); quadLibero(S, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], yTop ?? y1, p[1]]], n, c, [[da, y0 - g], [db, y0 - g], [db, y1 - g], [da, (yTop ?? y1) - g]], 0, mlq); };
  // la fascia marcapiano sopra gli archi
  const sp = 0.08, fascia = (ua, ub, d) => { const p = P(ua, d - sp), q = P(ub, d - sp), r = P(ub, d), t = P(ua, d);
    quadLibero(S, [[p[0], yH - 0.2, p[1]], [q[0], yH - 0.2, q[1]], [q[0], yH + 0.06, q[1]], [p[0], yH + 0.06, p[1]]], N, cP, [[ua, HP - 0.2], [ub, HP - 0.2], [ub, HP + 0.06], [ua, HP + 0.06]], 0, mlP);
    quadLibero(S, [[p[0], yH + 0.06, p[1]], [q[0], yH + 0.06, q[1]], [r[0], yH + 0.06, r[1]], [t[0], yH + 0.06, t[1]]], [0, 1, 0], cP, [[ua, 0], [ub, 0], [ub, sp], [ua, sp]], 0, mlP);
    quadLibero(S, [[p[0], yH - 0.2, p[1]], [q[0], yH - 0.2, q[1]], [r[0], yH - 0.2, r[1]], [t[0], yH - 0.2, t[1]]], [0, -1, 0], cP, [[ua, 0], [ub, 0], [ub, sp], [ua, sp]], 0, mlP); };
  S.dettagli(true); fascia(u0, u1, d0); S.dettagli(false);
  if (!davanti) { diLato(u0, base, yH, 0, fondo, versoU, scuro, ml); diLato(u1, base, yH, 0, fondo, controU, scuro, ml); return; } // scavato: le due testate chiuse
  // ---- sporge davanti: due archi ai fianchi, i piani sopra e il loro tetto
  arcata(S, P(u0, 0), nx, nz, -ux, -uz, 0, fondo, base, g, HP, pil, spess, cP, mlP); arcata(S, P(u1, 0), nx, nz, ux, uz, 0, fondo, base, g, HP, pil, spess, cP, mlP);
  const alza = fondo * 0.11, f0 = P(u0, -fondo), f1 = P(u1, -fondo), w0 = P(u0, 0), w1 = P(u1, 0);
  quadLibero(S, [[f0[0], yH, f0[1]], [f1[0], yH, f1[1]], [f1[0], cima, f1[1]], [f0[0], cima, f0[1]]], N, cm, [[u0, HP], [u1, HP], [u1, h], [u0, h]], fh, ml); // la fronte, con le sue finestre
  diLato(u0, yH, cima, -fondo, 0, controU, cm, ml, cima); diLato(u1, yH, cima, -fondo, 0, versoU, cm, ml, cima);
  for (const [u, n] of [[u0, controU], [u1, versoU]]) { const p = P(u, -fondo), q = P(u, 0); quadLibero(S, [[p[0], cima, p[1]], [q[0], cima, q[1]], [q[0], cima + alza, q[1]], [p[0], cima, p[1]]], n, cm, [[0, h], [fondo, h], [fondo, h + alza], [0, h]], 0, ml); } // i due timpani sotto la falda
  quadLibero(S, [[w0[0], cima, w0[1]], [w1[0], cima, w1[1]], [w1[0], cima + alza, w1[1]], [w0[0], cima + alza, w0[1]]], [-nx, 0, -nz], cm, [[u0, 0], [u1, 0], [u1, alza], [u0, alza]], 0, Math.abs(ml));
  const SP = 0.45, g0 = P(u0 - SP, -fondo - SP), g1 = P(u1 + SP, -fondo - SP), k0 = P(u0 - SP, 0), k1 = P(u1 + SP, 0), yg = cima - SP * 0.11, lf = Math.hypot(fondo + SP, alza + SP * 0.11), nl = Math.hypot(alza + SP * 0.11, fondo + SP);
  quadLibero(S, [[g0[0], yg, g0[1]], [g1[0], yg, g1[1]], [k1[0], cima + alza, k1[1]], [k0[0], cima + alza, k0[1]]], [nx * (alza + SP * 0.11) / nl, (fondo + SP) / nl, nz * (alza + SP * 0.11) / nl], tc, [[0, TETTO], [u1 - u0 + 2 * SP, TETTO], [u1 - u0 + 2 * SP, TETTO], [0, TETTO]], [0, 0, lf, lf], tg);
  S.dettagli(true); quadLibero(S, [[g0[0], yg - 0.06, g0[1]], [g1[0], yg - 0.06, g1[1]], [k1[0], cima + alza - 0.06, k1[1]], [k0[0], cima + alza - 0.06, k0[1]]], [0, -1, 0], LEGNO, [[0, TETTO], [1, TETTO], [1, TETTO], [0, TETTO]], 0, 2); S.dettagli(false);
}

const VETRO = col('#27323c');
function abbaino(S, x, z, ux, uz, nx, nz, cima, cm, cTetto, semeM) { // una finestra sul tetto: la sua casetta, il timpano e due piccole falde
  const y0 = cima + 0.4, y1 = cima + 1.55, yc = cima + 1.98, lu = 0.6, lv = 0.72, Pt = (u, d) => [x + ux * u + nx * d, z + uz * u + nz * d]; // d: verso la strada
  scatolaSu(S, x, z, ux, uz, lu, lv, y0, y1, cm, 1 + semeM);
  const f0 = Pt(-0.36, lv + 0.02), f1 = Pt(0.36, lv + 0.02); quadLibero(S, [[f0[0], y0 + 0.3, f0[1]], [f1[0], y0 + 0.3, f1[1]], [f1[0], y1 - 0.08, f1[1]], [f0[0], y1 - 0.08, f0[1]]], [nx, 0, nz], VETRO, [[0, 0], [0.7, 0], [0.7, 0.8], [0, 0.8]], 0, 1);
  const t0 = Pt(-lu, lv), t1 = Pt(lu, lv), tc = Pt(0, lv); quadLibero(S, [[t0[0], y1, t0[1]], [t1[0], y1, t1[1]], [tc[0], yc, tc[1]], [tc[0], yc, tc[1]]], [nx, 0, nz], cm, [[0, 0], [1.2, 0], [0.6, 0.4], [0.6, 0.4]], 0, 1 + semeM);
  for (const s of [-1, 1]) { const e0 = Pt(s * (lu + 0.14), lv + 0.16), e1 = Pt(s * (lu + 0.14), -lv - 1.85), c0 = Pt(0, lv + 0.16), c1 = Pt(0, -lv - 1.85), nl = Math.hypot(0.43, 0.74);
    quadLibero(S, [[e0[0], y1 - 0.08, e0[1]], [e1[0], y1 - 0.08, e1[1]], [c1[0], yc, c1[1]], [c0[0], yc, c0[1]]], [ux * s * 0.43 / nl, 0.74 / nl, uz * s * 0.43 / nl], cTetto, [[0, TETTO], [2.7, TETTO], [2.7, TETTO], [0, TETTO]], [0, 0, 0.9, 0.9], 0); }
}

// Le chiese che non hanno un modello proprio: zoccolo, lesene e cornicione di pietra chiara; sulla facciata il portale ad arco
// e il rosone, sui fianchi i finestroni. Tutto in rilievo di pochi centimetri sul muro, e fra i dettagli: da lontano non si disegna.
const LEGNO_SCURO = col('#3a2a1f');
function vesteChiesa(S, w, facciata) {
  const { a, l, ux, uz, nx, nz, g, h, cima } = w, mx = a[0] + ux * l / 2, mz = a[1] + uz * l / 2, n = [nx, 0, nz], c = PIETRA_CHIARA, PM = -1.025;
  const P = (u, d) => [mx + ux * u + nx * d, mz + uz * u + nz * d];
  const riquadro = (u0, u1, y0, y1, sp) => { const p = P(u0, sp), q = P(u1, sp), p0 = P(u0, 0), q0 = P(u1, 0); // la fronte, i due fianchi, sopra e sotto
    quadLibero(S, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], n, c, [[u0, y0 - g], [u1, y0 - g], [u1, y1 - g], [u0, y1 - g]], 0, PM);
    quadLibero(S, [[p0[0], y0, p0[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [p0[0], y1, p0[1]]], [-ux, 0, -uz], c, [[0, y0 - g], [sp, y0 - g], [sp, y1 - g], [0, y1 - g]], 0, PM);
    quadLibero(S, [[q[0], y0, q[1]], [q0[0], y0, q0[1]], [q0[0], y1, q0[1]], [q[0], y1, q[1]]], [ux, 0, uz], c, [[0, y0 - g], [sp, y0 - g], [sp, y1 - g], [0, y1 - g]], 0, PM);
    quadLibero(S, [[p0[0], y1, p0[1]], [q0[0], y1, q0[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [0, 1, 0], c, [[u0, 0], [u1, 0], [u1, sp], [u0, sp]], 0, PM);
    quadLibero(S, [[p0[0], y0, p0[1]], [q0[0], y0, q0[1]], [q[0], y0, q[1]], [p[0], y0, p[1]]], [0, -1, 0], c, [[u0, 0], [u1, 0], [u1, sp], [u0, sp]], 0, PM); };
  const spicchi = (u, y, R, B, sp, dentro, da, a2, SEG) => { // un arco (o un cerchio intero) di pietra largo B attorno a un fondo scuro
    const kc = P(u, sp * 0.3);
    for (let j = 0; j < SEG; j++) { const t0 = da + (a2 - da) * j / SEG, t1 = da + (a2 - da) * (j + 1) / SEG, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const i0 = P(u + R * c0, sp), i1 = P(u + R * c1, sp), e0 = P(u + (R + B) * c0, sp), e1 = P(u + (R + B) * c1, sp), k0 = P(u + R * c0, sp * 0.3), k1 = P(u + R * c1, sp * 0.3);
      quadLibero(S, [[i0[0], y + R * s0, i0[1]], [i1[0], y + R * s1, i1[1]], [e1[0], y + (R + B) * s1, e1[1]], [e0[0], y + (R + B) * s0, e0[1]]], n, c, [[0, 0], [0.3, 0], [0.3, B], [0, B]], 0, PM);
      quadLibero(S, [[kc[0], y, kc[1]], [k0[0], y + R * s0, k0[1]], [k1[0], y + R * s1, k1[1]], [kc[0], y, kc[1]]], n, dentro, [[0, 0], [0, R], [0.3, R], [0, 0]], 0, 1); } };
  const arco = (u, y0, larga, alta, sp, dentro) => { const R = larga / 2, yI = y0 + alta - R, B = 0.22, p = P(u - R, sp * 0.3), q = P(u + R, sp * 0.3); // stipiti, fondo e arco a tutto sesto
    riquadro(u - R - B, u - R, y0, yI, sp); riquadro(u + R, u + R + B, y0, yI, sp);
    quadLibero(S, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], yI, q[1]], [p[0], yI, p[1]]], n, dentro, [[0, 0], [larga, 0], [larga, yI - y0], [0, yI - y0]], 0, 1);
    spicchi(u, yI, R, B, sp, dentro, Math.PI, 0, 8); };
  S.dettagli(true);
  riquadro(-l / 2, l / 2, g - 0.4, g + 0.7, 0.1); riquadro(-l / 2 - 0.12, l / 2 + 0.12, cima - 0.75, cima - 0.15, 0.24); // lo zoccolo e il cornicione
  const y0 = g + 0.7, y1 = cima - 0.75;
  if (facciata) {
    const lesene = l >= 10 ? [-(l / 2 - 0.5), -l / 6, l / 6, l / 2 - 0.5] : [-(l / 2 - 0.45), l / 2 - 0.45];
    for (const u of lesene) riquadro(u - 0.38, u + 0.38, y0, y1, 0.13);
    const pw = Math.min(2.6, l * 0.22), ph = Math.min(4.8, h * 0.36); arco(0, g, pw, ph, 0.16, LEGNO_SCURO); // il portale
    riquadro(-pw / 2 - 0.55, pw / 2 + 0.55, g + ph + 0.3, g + ph + 0.52, 0.28);
    if (h >= 12 && l >= 9) riquadro(-l / 2, l / 2, g + h * 0.5, g + h * 0.5 + 0.3, 0.16); // la fascia a mezza altezza
    const R = Math.min(1.6, l * 0.11, h * 0.11), yr = g + Math.max(ph + 1.2 + R, h * (h >= 12 ? 0.72 : 0.7)); if (yr + R + 0.4 < y1) spicchi(0, yr, R, 0.26, 0.13, VETRO, 0, Math.PI * 2, 16); // il rosone
  } else if (l >= 6 && h >= 7) {
    const quante = Math.max(1, Math.round(l / 5.5)), passo = l / quante, alta = Math.min(3.6, h * 0.3), ys = g + h * 0.46;
    for (let q = 0; q < quante; q++) arco((q + 0.5 - quante / 2) * passo, ys, Math.min(1.3, passo * 0.3), alta, 0.1, VETRO);
    if (l >= 8) for (let q = 0; q <= quante; q++) { const u = Math.max(-l / 2 + 0.3, Math.min(l / 2 - 0.3, (q - quante / 2) * passo)); riquadro(u - 0.3, u + 0.3, y0, y1, 0.1); }
  }
  S.dettagli(false);
}

// ---------- i camini veneziani e le altane ----------
const FULIGGINE = col('#2b2622'), LEGNO_ALTANA = col('#75604c'), PILA = col('#a8644a');
// I campanili che non hanno un modello proprio. In vista anche da lontano: la cella campanaria con le aperture ad arco fra due
// cornici di pietra chiara. Fra i dettagli, e solo sui lati liberi: lo zoccolo, le lesene agli spigoli e le feritoie lungo la canna.
const BUIO_CELLA = col('#191b1d');
function vesteTorre(S, w, libero, conCella = true) {
  const { a, l, ux, uz, nx, nz, g, h, cima } = w, mx = a[0] + ux * l / 2, mz = a[1] + uz * l / 2, n = [nx, 0, nz], c = PIETRA_CHIARA, PM = -1.025;
  const P = (u, d) => [mx + ux * u + nx * d, mz + uz * u + nz * d];
  const riquadro = (u0, u1, y0, y1, sp, tinta = c) => { const p = P(u0, sp), q = P(u1, sp), p0 = P(u0, 0), q0 = P(u1, 0);
    quadLibero(S, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], n, tinta, [[u0, y0 - g], [u1, y0 - g], [u1, y1 - g], [u0, y1 - g]], 0, PM);
    quadLibero(S, [[p0[0], y0, p0[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [p0[0], y1, p0[1]]], [-ux, 0, -uz], tinta, [[0, y0 - g], [sp, y0 - g], [sp, y1 - g], [0, y1 - g]], 0, PM);
    quadLibero(S, [[q[0], y0, q[1]], [q0[0], y0, q0[1]], [q0[0], y1, q0[1]], [q[0], y1, q[1]]], [ux, 0, uz], tinta, [[0, y0 - g], [sp, y0 - g], [sp, y1 - g], [0, y1 - g]], 0, PM);
    quadLibero(S, [[p0[0], y1, p0[1]], [q0[0], y1, q0[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [0, 1, 0], tinta, [[u0, 0], [u1, 0], [u1, sp], [u0, sp]], 0, PM);
    quadLibero(S, [[p0[0], y0, p0[1]], [q0[0], y0, q0[1]], [q[0], y0, q[1]], [p[0], y0, p[1]]], [0, -1, 0], tinta, [[u0, 0], [u1, 0], [u1, sp], [u0, sp]], 0, PM); };
  const buio = (u0, u1, y0, y1, sp) => { const p = P(u0, sp), q = P(u1, sp); quadLibero(S, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], n, BUIO_CELLA, [[0, 0], [u1 - u0, 0], [u1 - u0, y1 - y0], [0, y1 - y0]], 0, 1); };
  /* un'apertura ad arco: il fondo buio, i due stipiti e la ghiera di pietra a spicchi */
  const apertura = (u, y0, larga, alta, sp) => { const R = larga / 2, yI = y0 + alta - R, B = Math.min(0.2, larga * 0.22), SEG = 6, kc = P(u, sp * 0.4);
    buio(u - R, u + R, y0, yI, sp * 0.4); riquadro(u - R - B, u - R, y0, yI, sp); riquadro(u + R, u + R + B, y0, yI, sp);
    for (let j = 0; j < SEG; j++) { const t0 = Math.PI * (1 - j / SEG), t1 = Math.PI * (1 - (j + 1) / SEG), c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const i0 = P(u + R * c0, sp), i1 = P(u + R * c1, sp), e0 = P(u + (R + B) * c0, sp), e1 = P(u + (R + B) * c1, sp), k0 = P(u + R * c0, sp * 0.4), k1 = P(u + R * c1, sp * 0.4);
      quadLibero(S, [[i0[0], yI + R * s0, i0[1]], [i1[0], yI + R * s1, i1[1]], [e1[0], yI + (R + B) * s1, e1[1]], [e0[0], yI + (R + B) * s0, e0[1]]], n, c, [[0, 0], [0.3, 0], [0.3, B], [0, B]], 0, PM);
      quadLibero(S, [[kc[0], yI, kc[1]], [k0[0], yI + R * s0, k0[1]], [k1[0], yI + R * s1, k1[1]], [kc[0], yI, kc[1]]], n, BUIO_CELLA, [[0, 0], [0, R], [0.3, R], [0, 0]], 0, 1); } };
  const cella = Math.min(w.alto - 1, Math.max(2.4, Math.min(5.5, h * 0.17))), yc0 = cima - cella - 0.55, sporge = Math.min(0.22, l * 0.05);
  if (conCella) { riquadro(-l / 2 - sporge * 0.7, l / 2 + sporge * 0.7, yc0 - 0.32, yc0, sporge * 0.7); riquadro(-l / 2 - sporge, l / 2 + sporge, cima - 0.5, cima - 0.04, sporge);
  if (l >= 0.8) { const quante = l < 3.4 ? 1 : l < 6.2 ? 2 : 3, passo = (l - Math.min(0.5, l * 0.2)) / quante, larga = Math.min(1.5, passo * 0.56), alta = Math.min(cella - 0.35, larga * 2.7);
    for (let q = 0; q < quante; q++) apertura((q + 0.5 - quante / 2) * passo, yc0 + 0.22, larga, alta, 0.06);
    /* la colonnina di pietra fra un'apertura e l'altra */
    for (let q = 1; q < quante; q++) riquadro((q - quante / 2) * passo - 0.09, (q - quante / 2) * passo + 0.09, yc0 + 0.22, yc0 + 0.22 + alta - larga / 2, 0.08); } }
  if (!libero) return;
  S.dettagli(true);
  riquadro(-l / 2, l / 2, g - 0.4, g + 0.9, 0.1);
  if (l >= 2.4) { const le = Math.min(0.5, l * 0.14), tinta = mescola(w.cm, PIETRA_CHIARA, 0.22);
    riquadro(-l / 2, -l / 2 + le, g + 0.9, yc0 - 0.32, 0.09, tinta); riquadro(l / 2 - le, l / 2, g + 0.9, yc0 - 0.32, 0.09, tinta);
    /* gli archetti pensili sotto la cornice della cella: una fascia chiara a dentelli */
    const na = Math.max(2, Math.round((l - 2 * le) / 0.7)), pa = (l - 2 * le) / na; for (let q = 0; q < na; q++) riquadro(-l / 2 + le + q * pa + pa * 0.18, -l / 2 + le + (q + 1) * pa - pa * 0.18, yc0 - 0.72, yc0 - 0.32, 0.07, tinta);
    for (let y = g + 5.5; y < yc0 - 3.2; y += 5.2) { buio(-0.15, 0.15, y, y + 1.05, 0.03); riquadro(-0.3, 0.3, y - 0.13, y, 0.07); } }
  S.dettagli(false);
}

function tronco(S, x, z, ux, uz, h0, h1, y0, y1, c, ml) { // quattro facce fra un quadrato di mezzo lato h0 (in basso) e uno di mezzo lato h1 (in alto)
  const ang = (h, k) => { const sx = k === 0 || k === 3 ? -1 : 1, sz = k < 2 ? -1 : 1; return [x + ux * h * sx - uz * h * sz, z + uz * h * sx + ux * h * sz]; };
  const pend = Math.atan2(h1 - h0, y1 - y0), cs = Math.cos(pend), sn = Math.sin(pend);
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4, a0 = ang(h0, k), b0 = ang(h0, j), a1 = ang(h1, k), b1 = ang(h1, j), mx = (a0[0] + b0[0]) / 2 - x, mz = (a0[1] + b0[1]) / 2 - z, lm = Math.hypot(mx, mz) || 1;
    quadLibero(S, [[a0[0], y0, a0[1]], [b0[0], y0, b0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]]], [mx / lm * cs, -sn, mz / lm * cs], c, [[0, 0], [h0 * 2, 0], [h1 * 2, y1 - y0], [0, y1 - y0]], 0, ml); }
  const p = [0, 1, 2, 3].map(k => ang(h1, k)); if (area2(p) < 0) p.reverse(); return p;
}
// tipo 0: a campana (il tronco di cono rovesciato che ferma le faville, il camino di Venezia); 1: a dado, col tettuccio di coppi; 2: la canna con la sua lastra
function comignolo(S, x, z, ux, uz, y0, alto, c, ml, tipo, coppo) {
  const m = tipo === 2 ? 0.17 : 0.2, yT = y0 + alto; tronco(S, x, z, ux, uz, m, m, y0, yT, c, ml);
  if (tipo === 0) { tronco(S, x, z, ux, uz, m, 0.47, yT, yT + 0.6, c, ml); const p = tronco(S, x, z, ux, uz, 0.47, 0.47, yT + 0.6, yT + 0.76, c, ml); faccia(S, [p], yT + 0.76, c, 2); faccia(S, [tronco(S, x, z, ux, uz, 0.33, 0.33, yT + 0.75, yT + 0.765, FULIGGINE, ml)], yT + 0.765, FULIGGINE, 2); }
  else if (tipo === 1) { tronco(S, x, z, ux, uz, m, 0.3, yT, yT + 0.1, c, ml); tronco(S, x, z, ux, uz, 0.3, 0.3, yT + 0.1, yT + 0.48, c, ml); const p = tronco(S, x, z, ux, uz, 0.3, 0.37, yT + 0.48, yT + 0.5, coppo, ml);
    for (let k = 0; k < 4; k++) falda(S, p[k], p[(k + 1) % 4], [x, z], [x, z], yT + 0.5, yT + 0.74, coppo, 0); }
  else { faccia(S, [tronco(S, x, z, ux, uz, m, m, yT, yT + 0.001, FULIGGINE, ml)], yT + 0.002, FULIGGINE, 2); for (const [sx, sz] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) tronco(S, x + (ux * sx - uz * sz) * 0.13, z + (uz * sx + ux * sz) * 0.13, ux, uz, 0.035, 0.035, yT, yT + 0.16, c, ml);
    const p = tronco(S, x, z, ux, uz, 0.27, 0.27, yT + 0.16, yT + 0.23, c, ml); faccia(S, [p], yT + 0.23, c, 2); faccia(S, [p], yT + 0.16, c, 3, false); }
}
function altana(S, x, z, ux, uz, cima, yTetto) { // la terrazza di legno sopra i coppi: pilastrini di mattoni, tavolato, parapetto a stecche e i montanti della pergola
  const lu = 1.75, lv = 1.3, yP = yTetto + 1.1, ang = (sx, sz, k = 1) => [x + ux * lu * sx * k - uz * lv * sz * k, z + uz * lu * sx * k + ux * lv * sz * k];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) { const p = ang(sx, sz, 0.9); tronco(S, p[0], p[1], ux, uz, 0.11, 0.11, cima, yP, PILA, 1); }
  const t = scatolaSu(S, x, z, ux, uz, lu, lv, yP, yP + 0.1, LEGNO_ALTANA, 1); faccia(S, [t], yP, LEGNO_ALTANA, 3, false);
  const c4 = [ang(-1, -1), ang(1, -1), ang(1, 1), ang(-1, 1)];
  for (let k = 0; k < 4; k++) { ringhiera(S, c4[k], c4[(k + 1) % 4], yP + 0.1, LEGNO_ALTANA); faccia(S, [tronco(S, c4[k][0], c4[k][1], ux, uz, 0.04, 0.04, yP + 0.1, yP + 2.25, LEGNO_ALTANA, 1)], yP + 2.25, LEGNO_ALTANA, 2); }
  for (const sz of [-1, 0, 1]) { const a = ang(-1.06, sz), b = ang(1.06, sz); scatolaSu(S, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ux, uz, lu * 1.06, 0.03, yP + 2.25, yP + 2.31, LEGNO_ALTANA, 1); } /* i travetti della pergola */
}

function edificio(S, e, ox, oz, urti, pieno, extra, sullAcqua = null, stato = null) { /* stato.poggia: sta sopra un altro volume; stato.sopra: ne ha uno in testa */ /* sullAcqua(x, z): vero dove fuori dal muro c'è acqua (lì niente botteghe a terra) */
  const [hdm, mindm, tipo, tetto, , semeN, tinta, ...piatti] = e;
  const anelli = piatti.map(r => { const o = []; for (let k = 0; k < r.length; k += 2) o.push([ox + r[k] / 10, oz + r[k + 1] / 10]); return o; });
  const fuori = anelli[0]; let cx = 0, cz = 0, gmin = 1e9;
  for (const p of fuori) { cx += p[0]; cz += p[1]; gmin = Math.min(gmin, quota(p[0], p[1])); }
  cx /= fuori.length; cz /= fuori.length;
  const g = quota(cx, cz), h = hdm / 10, cima = g + h, base = mindm ? g + mindm / 10 : gmin - 2.6;
  const tav = MURI[tipo] ?? MURI[0], cm = tav[semeN % tav.length], finestre = SENZA_FINESTRE.has(tipo) && !(tipo === 5 && tetto === 1) ? 0 : h;
  const pietra = DI_PIETRA.has(tipo) ? -1 : 1, semeM = ((semeN % 16) + (tipo === 1 ? 16 : 0)) * 1000; // nel seme viaggia anche lo stile: i condomini moderni hanno altre finestre
  // tetto: il colore letto dall'ortofoto, se c'è, altrimenti la tavolozza
  const visto = tinta ? daIntero(tinta) : null;
  const coppo = visto ? mescola(COPPI[(semeN * 7) % COPPI.length], visto, 0.6) : COPPI[(semeN * 7) % COPPI.length], pianoC = visto ?? PIANI[semeN % PIANI.length];
  const aFalde = tetto === 2 || tetto === 3 || (tetto === 0 && (tipo === 0 || tipo === 1 || tipo === 3 || tipo === 8));
  const piombo = tipo === 5, cCorn = mescola(cm, PIETRA_CHIARA, 0.6);
  let facciata = -1; // di una chiesa: il lato corto che dà sullo spazio più aperto (a parità, quello che guarda a ovest)
  if (tipo === 3 && h >= 6 && !mindm) { let lMax = 0, ax = 1, az = 0, meglio = 0;
    fuori.forEach((a, i) => { const b = fuori[(i + 1) % fuori.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > lMax) { lMax = l; ax = (b[0] - a[0]) / l; az = (b[1] - a[1]) / l; } });
    fuori.forEach((a, i) => { const b = fuori[(i + 1) % fuori.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 5 || l > 45 || Math.abs((dx * ax + dz * az) / l) > 0.45) return;
      const nx = dz / l, nz = -dx / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let aperto = 0; for (const d of [1.5, 4, 8, 14]) { if (pieno(mx + nx * d, mz + nz * d)) break; aperto++; }
      const voto = aperto * 10 + l * 0.3 - nx * 2; if (aperto >= 2 && voto > meglio) { meglio = voto; facciata = i; } });
  }
  for (const r of anelli) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) continue;
    const nx = dz / l, nz = -dx / l, k = S.v, fh = l > 2.6 ? finestre : 0, bagnato = sullAcqua && l > 1.2 && (sullAcqua(a[0] + dx * 0.25 + nx * 1.6, a[1] + dz * 0.25 + nz * 1.6) ? 1 : 0) + (sullAcqua(a[0] + dx * 0.5 + nx * 1.6, a[1] + dz * 0.5 + nz * 1.6) ? 1 : 0) + (sullAcqua(a[0] + dx * 0.75 + nx * 1.6, a[1] + dz * 0.75 + nz * 1.6) ? 1 : 0) >= 2, ml = pietra * (Math.floor(Math.min(l, 990) * 20) / 20 + 0.025 + semeM + (bagnato ? 32000 : 0)); // la lunghezza cade a metà di un gradino di 5 cm: lo shader ne ricava un numero intero stabile per distinguere i muri
    const forz = r === fuori ? extra?.bott.get(i) : null, port = r === fuori ? extra?.port.get(i) : null;
    if (forz || port) muroComposto(S, { a, b, l, ux: dx / l, uz: dz / l, nx, nz, base, g, h, cima, cm, fh, ml, tipo, tc: aFalde ? coppo : pianoC, tg: aFalde ? 0 : 1 }, forz, port);
    else {
      S.vertice(a[0], base, a[1], nx, 0, nz, cm, -l / 2, base - g, fh, ml); S.vertice(b[0], base, b[1], nx, 0, nz, cm, l / 2, base - g, fh, ml);
      S.vertice(b[0], cima, b[1], nx, 0, nz, cm, l / 2, h, fh, ml); S.vertice(a[0], cima, a[1], nx, 0, nz, cm, -l / 2, h, fh, ml);
      S.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    if (!mindm && h > 2.4) urti.push(a[0], a[1], b[0], b[1]);
    if (l < (tipo === 4 ? 0.8 : 1.2) || r !== fuori) continue;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, chiuso = !!mindm || pieno(mx + nx * 1.3, mz + nz * 1.3) || pieno(mx + nx * 0.5, mz + nz * 0.5);
    if (tipo === 4 && h >= 10 && cima - base >= 3) vesteTorre(S, { a, l, ux: dx / l, uz: dz / l, nx, nz, g, h, cima, cm, alto: mindm ? cima - base : h }, !chiuso, !stato?.sopra);
    if (chiuso || l < 1.2) continue; // il resto solo sui muri che danno su strade e cortili
    const ux = dx / l, uz = dz / l;
    if (tipo === 3 && h >= 6 && l >= 4.5) vesteChiesa(S, { a, l, ux, uz, nx, nz, g, h, cima }, i === facciata);
    // il cornicione sotto la gronda e la fascia marcapiano: due liste di pietra appena in rilievo
    if ((tipo === 0 || tipo === 1) && h >= 6) { S.dettagli(true);
      const lista = (ya, yb, sp) => { const A0 = [a[0] - ux * sp, a[1] - uz * sp], B0 = [b[0] + ux * sp, b[1] + uz * sp], A = [A0[0] + nx * sp, A0[1] + nz * sp], B = [B0[0] + nx * sp, B0[1] + nz * sp];
        quadLibero(S, [[A[0], ya, A[1]], [B[0], ya, B[1]], [B[0], yb, B[1]], [A[0], yb, A[1]]], [nx, 0, nz], cCorn, [[0, ya - g], [l, ya - g], [l, yb - g], [0, yb - g]], 0, -1.025);
        quadLibero(S, [[A0[0], ya, A0[1]], [B0[0], ya, B0[1]], [B[0], ya, B[1]], [A[0], ya, A[1]]], [0, -1, 0], cCorn, [[0, 0], [l, 0], [l, sp], [0, sp]], 0, -1.025);
        quadLibero(S, [[A0[0], yb, A0[1]], [B0[0], yb, B0[1]], [B[0], yb, B[1]], [A[0], yb, A[1]]], [0, 1, 0], cCorn, [[0, 0], [l, 0], [l, sp], [0, sp]], 0, -1.025); };
      lista(cima - 0.54, cima - 0.17, 0.17); if (h >= 7 && semeN % 3 !== 2 && !port) lista(g + PIANO - 0.1, g + PIANO + 0.07, 0.06);
      S.dettagli(false); }
    // i balconi, con la stessa regola del materiale: un edificio su quattro li ha quasi a ogni campata (al primo piano e, se è alto, al secondo),
    // un altro su quattro ne ha uno solo, al centro della facciata
    if (fh && pietra > 0 && h >= 7.2 && !port && (semeN % 4 === 1 || semeN % 4 === 3)) {
      const campate = campateDi(l), tanti = semeN % 4 === 1, piani = tanti && h >= 10.8 ? 2 : 1;
      S.dettagli(true);
      for (let q = 0; q < campate; q++) { if (tanti ? (q * 7 + semeN % 16) % 3 === 0 : (campate < 3 || q !== Math.floor(campate / 2))) continue;
        for (let pn = 1; pn <= piani; pn++) { const t = (q + 0.5 - campate / 2) * 2.7, bx = mx + ux * t + nx * 0.36, bz = mz + uz * t + nz * 0.36, y = g + PIANO * pn + 0.3;
          const c4 = scatolaSu(S, bx, bz, ux, uz, 0.78, 0.36, y - 0.14, y, SOLETTA, 1); faccia(S, [c4], y - 0.14, SOLETTA, 3, false);
          const f0 = [bx - ux * 0.76 + nx * 0.34, bz - uz * 0.76 + nz * 0.34], f1 = [bx + ux * 0.76 + nx * 0.34, bz + uz * 0.76 + nz * 0.34];
          ringhiera(S, f0, f1, y); ringhiera(S, [f0[0] - nx * 0.68, f0[1] - nz * 0.68], f0, y); ringhiera(S, f1, [f1[0] - nx * 0.68, f1[1] - nz * 0.68], y);
          (S.balconi ??= []).push(bx + nx * 0.34, y, bz + nz * 0.34, nx, nz, semeN + q * 7 + pn); } }
      S.dettagli(false);
    }
  }
  if (tetto === 5) faccia(S, anelli, cima, piombo ? LASTRICO : cm, 2);
  else if (tetto === 4) { // a piramide: un vertice sopra il centro
    const lato = Math.sqrt(Math.abs(area2(fuori))), alza = tipo === 4 && h >= 10 ? Math.max(2.2, Math.min(9, lato * 0.8)) : Math.min(6, lato * 0.35);
    for (let i = 0; i < fuori.length; i++) falda(S, fuori[i], fuori[(i + 1) % fuori.length], [cx, cz], [cx, cz], cima, cima + alza, piombo ? PIOMBO : coppo, piombo ? 2 : 0);
    if (tipo === 4 && h >= 10 && !stato?.sopra) { const rp = Math.max(0.16, Math.min(0.42, lato * 0.05)); faccia(S, [tronco(S, cx, cz, 1, 0, rp, rp, cima + alza - rp * 1.2, cima + alza + rp * 1.4, PIETRA_CHIARA, -1.025)], cima + alza + rp * 1.4, PIETRA_CHIARA, 2); }
  } else if (aFalde) {
    const c = piombo ? PIOMBO : coppo, gen = piombo ? 2 : 0, A = Math.abs(area2(fuori));
    // la gronda: il tetto sporge di mezzo metro oltre il muro, col suo sottogronda di legno
    const SPORGE = 0.5, larghi = !piombo && !mindm && A > 30 ? anelli.map(r => rientra(r, -SPORGE)) : null, conGronda = larghi && larghi.every(Boolean) && Math.abs(area2(larghi[0])) > A;
    let fatto = false;
    if (conGronda) {
      const yg = cima - 0.16, prima = S.segno(); S.dettagli(true);
      anelli.forEach((r, k) => { const G = larghi[k]; for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, q = S.v, dx = G[j][0] - G[i][0], dz = G[j][1] - G[i][1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        S.vertice(r[i][0], yg, r[i][1], 0, -1, 0, LEGNO, 0, TETTO, 0, 2); S.vertice(r[j][0], yg, r[j][1], 0, -1, 0, LEGNO, 0, TETTO, 0, 2); S.vertice(G[j][0], yg, G[j][1], 0, -1, 0, LEGNO, 0, TETTO, 0, 2); S.vertice(G[i][0], yg, G[i][1], 0, -1, 0, LEGNO, 0, TETTO, 0, 2); S.i.push(q, q + 2, q + 1, q, q + 3, q + 2);
        const w = S.v; S.vertice(G[i][0], yg, G[i][1], nx, 0, nz, LEGNO, 0, TETTO, 0, 2); S.vertice(G[j][0], yg, G[j][1], nx, 0, nz, LEGNO, 0, TETTO, 0, 2); S.vertice(G[j][0], yg + 0.13, G[j][1], nx, 0, nz, LEGNO, 0, TETTO, 0, 2); S.vertice(G[i][0], yg + 0.13, G[i][1], nx, 0, nz, LEGNO, 0, TETTO, 0, 2); S.i.push(w, w + 2, w + 1, w, w + 3, w + 2); } });
      S.dettagli(false); fatto = tettoAFalde(S, larghi, yg + 0.13, c, (tipo === 3 ? 9 : 6.5) + SPORGE, gen); if (!fatto) S.torna(prima);
    }
    if (!fatto && !tettoAFalde(S, anelli, cima, c, tipo === 3 ? 9 : 6.5, gen)) faccia(S, anelli, cima, c, gen);
    // i comignoli: alti e di tre fogge, quasi tutti «a campana»; anche le case piccole ne hanno uno
    if (!piombo && A > 40 && (tipo === 0 || tipo === 1)) { const rnd = casuale(semeN * 9973 + Math.round(cx * 13 + cz * 7)); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of fuori) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      const e0 = fuori[0], e1 = fuori[1], l = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1, ux = (e1[0] - e0[0]) / l, uz = (e1[1] - e0[1]) / l; let conAltana = tipo === 0 && !mindm && A > 110 && semeN % 5 === 2;
      for (let n = 0, messi = 0, vuole = A > 260 ? 4 : A > 140 ? 3 : A > 75 ? 2 : 1; n < 16 && (messi < vuole || conAltana); n++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!nelPoligono(x, z, fuori) || anelli.slice(1).some(b => nelPoligono(x, z, b))) continue;
        const d = distanzaDalBordo(x, z, anelli), y = cima + Math.min(7.5, d * 0.42);
        if (conAltana && d > 2.7) { conAltana = false; S.dettagli(true); altana(S, x, z, ux, uz, cima, y); S.dettagli(false); continue; }
        if (d < 0.9 || d > 5 || messi >= vuole) continue;
        const foggia = tipo === 1 ? 2 : rnd() < 0.6 ? 0 : rnd() < 0.55 ? 1 : 2;
        S.dettagli(true); comignolo(S, x, z, ux, uz, y - 0.5, 2.1 + rnd() * 0.9, cm, 1 + semeM, foggia, coppo); S.dettagli(false); messi++; } }
    // gli abbaini: un edificio su tre ne ha uno o due sulle falde che danno sulla strada
    if (!piombo && !mindm && tipo === 0 && A > 150 && semeN % 3 === 0) { S.dettagli(true);
      for (let i = 0; i < fuori.length; i++) { const a = fuori[i], b = fuori[(i + 1) % fuori.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 7.5) continue;
        const ux = dx / l, uz = dz / l, nx = dz / l, nz = -dx / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (pieno(mx + nx * 1.3, mz + nz * 1.3)) continue;
        for (const t of l > 16 ? [-l * 0.22, l * 0.22] : [0]) { const x = mx + ux * t - nx * 1.75, z = mz + uz * t - nz * 1.75;
          if (!nelPoligono(x, z, fuori) || !nelPoligono(x - nx * 2.6, z - nz * 2.6, fuori) || anelli.slice(1).some(bu => nelPoligono(x, z, bu)) || distanzaDalBordo(x, z, anelli) < 1.7 || distanzaDalBordo(x - nx * 2.6, z - nz * 2.6, anelli) < 4) continue;
          abbaino(S, x, z, ux, uz, nx, nz, cima, cm, c, semeM); } }
      S.dettagli(false); }
  } else faccia(S, anelli, cima, tipo === 6 ? coppo : piombo ? LASTRICO : tipo === 4 || tipo === 7 ? cm : pianoC, tipo === 6 ? 0 : tipo === 4 || tipo === 7 || piombo ? 2 : 1);
  if (mindm) { faccia(S, anelli, base, cm, 3, false); // il soffitto del volto: liscio e senza la fotografia aerea (genere 3)
    // un volume sollevato che non si appoggia alle case vicine (un portico, una loggia) prende i suoi pilastri: agli spigoli liberi e,
    // sui lati lunghi, ogni tre metri e mezzo. Dove lo spigolo tocca un muro vicino, o sta sull'acqua, niente pilastro.
    const regge = (x, z) => { for (let q = 0; q < 8; q++) { const px = x + Math.cos(q * Math.PI / 4) * 0.4, pz = z + Math.sin(q * Math.PI / 4) * 0.4; if (!nelPoligono(px, pz, fuori) && pieno(px, pz)) return true; } return false; };
    const pilastro = (x, z) => { const dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz) || 1, px = x + dx / d * 0.32, pz = z + dz / d * 0.32, y0 = quota(px, pz) - 0.3; if (base - y0 < 1.6) return;
      if (sullAcqua && (sullAcqua(x, z) || sullAcqua(px, pz) || sullAcqua(px + 0.6, pz) || sullAcqua(px - 0.6, pz) || sullAcqua(px, pz + 0.6) || sullAcqua(px, pz - 0.6))) return;
      tronco(S, px, pz, 1, 0, 0.24, 0.24, y0, base - 0.24, PIETRA_CHIARA, -1.025); faccia(S, [tronco(S, px, pz, 1, 0, 0.32, 0.32, base - 0.24, base, PIETRA_CHIARA, -1.025)], base - 0.24, PIETRA_CHIARA, 3, false); };
    if (!stato?.poggia && mindm <= 90 && !fuori.every(p => regge(p[0], p[1]))) for (let i = 0; i < fuori.length; i++) { const a = fuori[i], b = fuori[(i + 1) % fuori.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!regge(a[0], a[1])) pilastro(a[0], a[1]);
      if (l > 5.2) { const mxl = (a[0] + b[0]) / 2, mzl = (a[1] + b[1]) / 2, nxl = (b[1] - a[1]) / l, nzl = -(b[0] - a[0]) / l; if (pieno(mxl + nxl * 0.5, mzl + nzl * 0.5)) continue;
        const q = Math.round(l / 3.5); for (let k = 1; k < q; k++) pilastro(a[0] + (b[0] - a[0]) * k / q, a[1] + (b[1] - a[1]) * k / q); } } }
}

const SASSO = col('#aba08b');
function muraglia(S, m, ox, oz, urti) { // un muro con spessore lungo una linea, posato sul terreno
  const [hdm, sdm, , piatti] = m, alt = hdm / 10, mezzo = sdm / 20, r = [];
  for (let k = 0; k < piatti.length; k += 2) r.push([ox + piatti[k] / 10, oz + piatti[k + 1] / 10]);
  let corso = 0;
  for (let i = 0; i + 1 < r.length; i++) {
    const a = r[i], b = r[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue;
    urti.push(a[0], a[1], b[0], b[1]);
    const pezzi = Math.max(1, Math.round(l / 14)), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = uz * mezzo, nz = -ux * mezzo, lp = l / pezzi;
    for (let q = 0; q < pezzi; q++) {
      const p0 = [a[0] + ux * l * q / pezzi, a[1] + uz * l * q / pezzi], p1 = [a[0] + ux * l * (q + 1) / pezzi, a[1] + uz * l * (q + 1) / pezzi];
      const g0 = quota(p0[0], p0[1]), g1 = quota(p1[0], p1[1]), y0 = Math.min(g0, g1) - 3, t0 = g0 + alt, t1 = g1 + alt;
      const lato = (s) => { const k = S.v, X = nx * s, Z = nz * s;
        S.vertice(p0[0] + X, y0, p0[1] + Z, uz * s, 0, -ux * s, SASSO, corso, y0 - g0, 0, -lp); S.vertice(p1[0] + X, y0, p1[1] + Z, uz * s, 0, -ux * s, SASSO, corso + lp, y0 - g1, 0, -lp);
        S.vertice(p1[0] + X, t1, p1[1] + Z, uz * s, 0, -ux * s, SASSO, corso + lp, alt, 0, -lp); S.vertice(p0[0] + X, t0, p0[1] + Z, uz * s, 0, -ux * s, SASSO, corso, alt, 0, -lp);
        if (s > 0) S.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else S.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      lato(1); lato(-1); corso += lp;
      const k = S.v; // sommità
      S.vertice(p0[0] + nx, t0, p0[1] + nz, 0, 1, 0, SASSO, p0[0], TETTO, p0[1], 2); S.vertice(p1[0] + nx, t1, p1[1] + nz, 0, 1, 0, SASSO, p1[0], TETTO, p1[1], 2);
      S.vertice(p1[0] - nx, t1, p1[1] - nz, 0, 1, 0, SASSO, p1[0], TETTO, p1[1], 2); S.vertice(p0[0] - nx, t0, p0[1] - nz, 0, 1, 0, SASSO, p0[0], TETTO, p0[1], 2);
      S.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
  }
}

// ---------- il suolo: una griglia posata sul rilievo ----------
function suolo(ox, oz) {
  const N = 40, passo = LATO / N, lato = N + 1, pos = [], nor = [], uv = [], ind = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = ox + i * passo, z = oz + j * passo;
    pos.push(x, quota(x, z), z); uv.push(i / N, j / N);
    const gx = quota(x + 5, z) - quota(x - 5, z), gz = quota(x, z + 5) - quota(x, z - 5), l = Math.hypot(gx, 10, gz);
    nor.push(-gx / l, 10 / l, -gz / l);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * lato + i, b = a + 1, c = a + lato, d = c + 1; ind.push(a, c, b, b, c, d); }
  // grembiule ai bordi, per non lasciare fessure verso il terreno lontano
  const bordo = (k0, passoK, nx, nz) => { for (let s = 0; s <= N; s++) { const k = k0 + s * passoK; pos.push(pos[k * 3], pos[k * 3 + 1] - 45, pos[k * 3 + 2]); nor.push(nx, 0, nz); uv.push(uv[k * 2], uv[k * 2 + 1]); } };
  const cuciB = (k0, passoK, g0, gira) => { for (let s = 0; s < N; s++) { const a = k0 + s * passoK, b = a + passoK, c = g0 + s, d = c + 1; if (gira) ind.push(a, c, b, b, c, d); else ind.push(a, b, c, b, d, c); } };
  let g = lato * lato;
  bordo(0, 1, 0, -1); cuciB(0, 1, g, false); g += lato;
  bordo(N * lato, 1, 0, 1); cuciB(N * lato, 1, g, true); g += lato;
  bordo(0, lato, -1, 0); cuciB(0, lato, g, true); g += lato;
  bordo(N, lato, 1, 0); cuciB(N, lato, g, false);
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), ind: new Uint16Array(ind) };
}

// ---------- il disegno del suolo ----------
// I toni dicono anche al materiale che cosa c'è: grigio neutro = asfalto, chiaro caldo = selciato, verde = erba.
const TINTE = ['#a9a69f', '#9db27a', '#a9bb83', '#6f8f5a', '#869c69', '#a3ad72', '#7fa6bd', '#8fb07a', '#b7bfa3', '#9c968c', '#a9a69f', '#c9b88f', '#cbbf9f'];
const ORDINE = [9, 8, 2, 1, 4, 5, 3, 7, 11, 10, 12];
const nelCentro = (x, z) => ((x - 60) / 930) ** 2 + (z / 800) ** 2 < 1;
// La fotografia aerea porta con sé le ombre dell'ora in cui è stata scattata: a terra diventano macchie blu-nere.
// Qui si rialzano e si toglie loro la dominante azzurra; le ombre vere le mette poi il sole della scena.
function senzaOmbre(foto, px) {
  const n = Math.min(foto.width, Math.max(256, px)), tela = new OffscreenCanvas(n, n), c = tela.getContext('2d', { willReadFrequently: true });
  c.drawImage(foto, 0, 0, n, n); const im = c.getImageData(0, 0, n, n), d = im.data, T = 140;
  for (let k = 0; k < d.length; k += 4) {
    const r = d[k], g = d[k + 1], b = d[k + 2], L = 0.299 * r + 0.587 * g + 0.114 * b; if (L >= T) continue;
    const a = (T - L) / T, L2 = L + (T - L) * 0.8 * Math.sqrt(a), f = L2 / Math.max(L, 8), verde = L > 70 && g > r * 1.08 && g > b * 1.22, via = verde ? 0.1 * a : Math.min(0.9, 1.5 * a);
    const cr = verde ? 1 : 1.04, cb = verde ? 1 : 0.9; // l'ombra rialzata prende il tono caldo della pietra: così il materiale ci stende il selciato, non l'erba
    d[k] = L2 * cr + (r * f - L2 * cr) * (1 - via); d[k + 1] = L2 + (g * f - L2) * (1 - via); d[k + 2] = L2 * cb + (b * f - L2 * cb) * (1 - via);
  }
  c.putImageData(im, 0, 0); return tela;
}
function disegno(t, ox, oz, px, foto, lastre) {
  const tela = new OffscreenCanvas(px, px), c = tela.getContext('2d'), s = px / (LATO * 10); // punti per decimetro
  c.fillStyle = '#a6a39b'; c.fillRect(0, 0, px, px); /* masegni di trachite: il grigio di Venezia */
  const sentiero = (anelli) => { const p = new Path2D(); for (const r of anelli) { p.moveTo(r[0] * s, r[1] * s); for (let k = 2; k < r.length; k += 2) p.lineTo(r[k] * s, r[k + 1] * s); p.closePath(); } return p; };
  const linea = r => { c.beginPath(); c.moveTo(r[0] * s, r[1] * s); for (let k = 2; k < r.length; k += 2) c.lineTo(r[k] * s, r[k + 1] * s); };
  if (foto) { // sotto tutto la fotografia aerea: cortili, giardini e campi sono quelli veri; strade e piazze si ridisegnano pulite sopra
    const chiara = senzaOmbre(foto, px), m = ORTO.margine / (LATO + 2 * ORTO.margine) * chiara.width; c.drawImage(chiara, m, m, chiara.width - 2 * m, chiara.height - 2 * m, 0, 0, px, px);
    c.fillStyle = 'rgba(214,206,188,.18)'; c.fillRect(0, 0, px, px);
    if (t.v) { // sotto le chiome la fotografia mostra le foglie viste dall'alto: a terra ci va il prato in ombra
      // ma solo dove attorno c'è erba o la mappa segna un giardino: sotto gli alberi di strada c'è il selciato
      const lato = CELLA * 10 * s, N = LATO / CELLA, g = new Uint8Array(N * N), prato = new Path2D(), lastra = new Path2D(), giardini = new Path2D(); let k = 0;
      for (let q = 0; q < t.v.length; q += 2) { g.fill(t.v[q], k, k + t.v[q + 1]); k += t.v[q + 1]; }
      for (let pos = 0; pos < g.length; pos++) if (g[pos] === 2) {
        const cx = pos % N, cy = Math.floor(pos / N); let erba = false;
        for (let dy = -2; dy <= 2 && !erba; dy++) for (let dx = -2; dx <= 2; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < N && y < N && g[y * N + x] === 1) { erba = true; break; } }
        const dove = erba ? prato : lastra, x = (cx + 0.5) * lato, y = (cy + 0.5) * lato; dove.moveTo(x + lato * 1.05, y); dove.arc(x, y, lato * 1.05, 0, 6.2832);
      }
      for (const a of t.a) if ([1, 2, 3, 4, 5, 8, 11].includes(a[0])) giardini.addPath(sentiero(a.slice(1)));
      c.fillStyle = 'rgba(178,171,156,.94)'; c.fill(lastra);
      c.fillStyle = 'rgba(143,160,112,.8)'; c.fill(prato); c.save(); c.clip(giardini); c.fill(lastra); c.restore();
    }
    for (const tipo of [9, 10]) { c.fillStyle = TINTE[tipo]; c.globalAlpha = 0.55; for (const a of t.a) if (a[0] === tipo) c.fill(sentiero(a.slice(1)), 'evenodd'); c.globalAlpha = 1; }
  } else for (const tipo of ORDINE) { c.fillStyle = TINTE[tipo]; for (const a of t.a) if (a[0] === tipo) c.fill(sentiero(a.slice(1)), 'evenodd'); }
  if (t.v && !foto) { // il verde visto nell'ortofoto: prati chiari, più scuro sotto le chiome; a macchie tonde, perché non si vedano le celle
    const lato = CELLA * 10 * s, N = LATO / CELLA, prato = new Path2D(), chioma = new Path2D(); let k = 0;
    for (let q = 0; q < t.v.length; q += 2) { const v = t.v[q], n = t.v[q + 1];
      if (v) { const dove = v === 2 ? chioma : prato; for (let pos = k; pos < k + n; pos++) { const x = (pos % N + 0.5) * lato, y = (Math.floor(pos / N) + 0.5) * lato; dove.moveTo(x + lato * 0.78, y); dove.arc(x, y, lato * 0.78, 0, 6.2832); } }
      k += n; }
    c.fillStyle = '#a3b780'; c.fill(prato); c.fillStyle = '#7f9a63'; c.fill(chioma);
  }
  for (const tipo of [0, 6]) { c.fillStyle = TINTE[tipo]; for (const a of t.a) if (a[0] === tipo) c.fill(sentiero(a.slice(1)), 'evenodd'); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  const centro = nelCentro(ox + LATO / 2, oz + LATO / 2);
  // marciapiedi, poi carreggiate dalla più piccola alla più grande
  c.strokeStyle = '#d3cdbf';
  for (const v of t.s) if (v[0] <= 2 && v[1] > 40) { linea(v[3]); c.lineWidth = (v[1] + 36) * s; c.stroke(); }
  if (px >= 1024) { // il cordolo: la fila di pietre chiare, e sotto, verso la carreggiata, l'ombra della cunetta
    c.strokeStyle = '#e4dfd4'; for (const v of t.s) if (v[0] <= 2 && v[1] > 40) { linea(v[3]); c.lineWidth = (v[1] + 6.5) * s; c.stroke(); }
    c.strokeStyle = 'rgba(52,48,43,.62)'; for (const v of t.s) if (v[0] <= 2 && v[1] > 40) { linea(v[3]); c.lineWidth = (v[1] + 2.2) * s; c.stroke(); }
  }
  const ASFALTO = centro ? ['#8f8d8b', '#96938f', '#b3aca0', '#a7a59e', '#a3a19a', '#6f6a63'] : ['#8c8a88', '#93908d', '#9c9a97', '#a7a59e', '#a3a19a', '#6f6a63'];
  for (const cl of [4, 3, 2, 1, 0, 5]) {
    c.strokeStyle = ASFALTO[cl];
    for (const v of t.s) if (v[0] === cl) { linea(v[3]); c.lineWidth = Math.max(cl === 5 ? 16 : v[1], 1.2 / s) * s; c.stroke(); }
  }
  if (px >= 1024 && !STRADA) { // mezzeria tratteggiata sulle strade principali (coi dettagli della strada accesi la disegna segnaletica())
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = Math.max(1.2, 1.5 * s); c.setLineDash([30 * s, 45 * s]); c.lineCap = 'butt';
    for (const v of t.s) if (v[0] <= 1 && v[1] >= 80) { linea(v[3]); c.stroke(); }
    c.setLineDash([]); c.lineCap = 'round';
  }
  if (px >= 1024 && !STRADA && t.z) { // le strisce pedonali, di traverso alla via più vicina
    c.fillStyle = 'rgba(244,242,234,.9)';
    for (let k = 0; k < t.z.length; k += 2) { const x = t.z[k], z = t.z[k + 1]; let dMin = 50, ux = 1, uz = 0, larga = 0;
      for (const v of t.s) { if (v[0] > 2) continue; const r = v[3]; for (let q = 0; q + 3 < r.length; q += 2) { const dx = r[q + 2] - r[q], dz = r[q + 3] - r[q + 1], l2 = dx * dx + dz * dz || 1, f = Math.max(0, Math.min(1, ((x - r[q]) * dx + (z - r[q + 1]) * dz) / l2)), d = Math.hypot(x - r[q] - dx * f, z - r[q + 1] - dz * f); if (d < dMin) { const l = Math.sqrt(l2); dMin = d; ux = dx / l; uz = dz / l; larga = v[1]; } } }
      if (larga < 35) continue; const n = Math.max(3, Math.round(larga / 10)), passo = larga / n;
      c.save(); c.translate(x * s, z * s); c.rotate(Math.atan2(uz, ux)); for (let q = 0; q < n; q++) c.fillRect(-15 * s, (-larga / 2 + (q + 0.25) * passo) * s, 30 * s, passo * 0.5 * s); c.restore(); }
  }
  // ---- inizio: i dettagli della strada (operaio-strada.js) ----
  if (STRADA) { segnaletica(c, t, s, px, ox, oz, centro, ASFALTO); c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([]); }
  // ---- fine: i dettagli della strada ----
  // i pavimenti delle piazze rifatte dal vero: si disegnano in metri del mondo
  { const k = px / LATO; c.save(); c.setTransform(k, 0, 0, k, -ox * k, -oz * k); dipingiPiazze(c, { x0: ox, z0: oz, x1: ox + LATO, z1: oz + LATO, pxPerMetro: k, foto: !!foto }); c.restore(); c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([]); c.globalAlpha = 1; }
  // l'ombra di contatto attorno agli edifici
  c.strokeStyle = 'rgba(52,44,34,.16)'; c.lineWidth = 34 * s; c.fillStyle = 'rgba(60,52,42,.5)';
  for (const e of t.e) { const p = sentiero(e.slice(7)); c.stroke(p); c.fill(p, 'evenodd'); }
  if (lastre?.length) { // sotto i portici: lastre di pietra, non il tetto della fotografia aerea
    c.fillStyle = '#aaa79f'; c.beginPath();
    for (const q of lastre) { c.moveTo((q[0][0] - ox) * 10 * s, (q[0][1] - oz) * 10 * s); for (let k = 1; k < q.length; k++) c.lineTo((q[k][0] - ox) * 10 * s, (q[k][1] - oz) * 10 * s); c.closePath(); }
    c.fill(); }
  return tela.transferToImageBitmap();
}

// ---------- alberi ----------
function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// per il drone: la quota del tetto (assoluta, in decimetri; 0 dove non c'è un edificio) in una griglia di un metro.
// Le parti sospese (i volti sopra le vie) restano fuori: sotto ci si passa.
function tettiDi(t, ox, oz) {
  const n = Math.round(LATO), out = new Uint16Array(n * n);
  for (const e of t.e) { const [hdm, mindm, tipo, tetto, , , , ...piatti] = e; if (mindm || hdm < 20 || !piatti.length) continue;
    const anelli = piatti.map(r => { const o = []; for (let k = 0; k < r.length; k += 2) o.push([r[k] / 10, r[k + 1] / 10]); return o; }), fuori = anelli[0]; if (fuori.length < 3) continue;
    let cx = 0, cz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of fuori) { cx += p[0]; cz += p[1]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const aFalde = tetto === 2 || tetto === 3 || tetto === 4 || (tetto === 0 && (tipo === 0 || tipo === 1 || tipo === 3 || tipo === 8));
    const cima = Math.round((quota(ox + cx / fuori.length, oz + cz / fuori.length) + hdm / 10 + (aFalde ? (tipo === 3 ? 4.5 : 3) : 0.6)) * 10);
    for (let j = Math.max(0, Math.floor(z0)); j <= Math.min(n - 1, Math.floor(z1)); j++) for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(n - 1, Math.floor(x1)); i++) {
      const x = i + 0.5, z = j + 0.5; if (cima <= out[j * n + i] || !nelPoligono(x, z, fuori)) continue;
      let buco = false; for (let q = 1; q < anelli.length; q++) if (nelPoligono(x, z, anelli[q])) { buco = true; break; }
      if (!buco) out[j * n + i] = cima; } }
  return out;
}
// le sagome degli edifici della tessera (una per edificio, nello stesso ordine) e, in coda, quelle degli edifici delle tessere accanto che arrivano fin qui (t.q)
function improntaDi(t) { return [...t.e.map(e => e[7]), ...(t.q ?? [])].map(r => { const o = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < r.length; k += 2) { const x = r[k] / 10, z = r[k + 1] / 10; o.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { o, x0, x1, z0, z1 }; }); }
function distanzaDaiMuri(impronte, x, z, fino) { // distanza dal muro più vicino (negativa dentro un edificio), cercando entro «fino» metri
  let min = fino, dentro = false;
  for (const q of impronte) {
    if (x < q.x0 - fino || x > q.x1 + fino || z < q.z0 - fino || z > q.z1 + fino) continue;
    if (nelPoligono(x, z, q.o)) dentro = true;
    for (let i = 0, n = q.o.length; i < n; i++) { const a = q.o[i], b = q.o[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); min = Math.min(min, Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k)); }
  }
  return dentro ? -min : min;
}
function alberi(t, ox, oz, rnd, rado, impronte) {
  const out = [], metti = (x, z, scala) => { const y = quota(x, z), caso = rnd(); if (!sgombro(x, z)) out.push(x, y, z, scala, caso); }; // nelle piazze rifatte dal vero niente alberi generici (i numeri a caso si tirano lo stesso: il resto non cambia)
  for (let k = 0; k < t.t.length; k += 2) { const scala = 0.85 + rnd() * 0.6; if (rado < 1 && rnd() > rado) continue; metti(ox + t.t[k] / 10, oz + t.t[k + 1] / 10, scala); }
  if (t.v) return new Float32Array(out); // il verde vero è già nei dati: niente semina a caso
  const DENS = { 3: 1 / 55, 1: 1 / 260, 4: 1 / 150, 8: 1 / 400 }; // bosco, parco, macchia, cimitero
  for (const a of t.a) {
    const dens = DENS[a[0]]; if (!dens) continue;
    const anelli = a.slice(1).map(r => { const o = []; for (let k = 0; k < r.length; k += 2) o.push([r[k] / 10, r[k + 1] / 10]); return o; });
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of anelli[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    x0 = Math.max(0, x0); z0 = Math.max(0, z0); x1 = Math.min(LATO, x1); z1 = Math.min(LATO, z1); if (x1 <= x0 || z1 <= z0) continue;
    const n = Math.min(2600, Math.round((x1 - x0) * (z1 - z0) * dens * rado));
    for (let q = 0; q < n; q++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (!nelPoligono(x, z, anelli[0]) || anelli.slice(1).some(b => nelPoligono(x, z, b)) || distanzaDaiMuri(impronte, x, z, 2) < 2) continue;
      metti(ox + x, oz + z, a[0] === 4 ? 0.4 + rnd() * 0.3 : 0.8 + rnd() * 0.7);
    }
  }
  return new Float32Array(out);
}

// ---------- le vie per la bici, e la vita lungo le vie ----------
// strade: per ogni via (classe, larghezza, numero di punti, indice del nome) e poi i punti, in metri assoluti.
// corse:  chi si muove lungo una via: (posizione della via in «strade», metri percorsi, velocità, scarto laterale, genere 0 auto / 1 persona, colore).
function vie(t, ox, oz, rnd, impronte, poca, botteghe = []) {
  const strade = [], auto = [], lampioni = [], gente = [], corse = [], ombrelloni = [], arredi = [], seduti = [], piccioni = [], fontane = []; // arredi: (x, y, z, giro, genere: 0 panchina, 1 cestino, 2 fioriera, 3 bici, 4 dissuasore)
  const qui = (x, z) => x >= 0 && x < LATO && z >= 0 && z < LATO;
  // vero se il punto cade nella carreggiata di un'altra via carrabile: agli incroci lampioni e auto in sosta finirebbero in mezzo alla strada
  /* il punto è sull'asse di una via pedonale (entro due metri, o meno se la via è più stretta)? lì un'auto in sosta sbarra il passo a chi cammina */
  const suPedonale = (x, z) => { for (const w of t.s) { if (w[0] !== 3) continue; const r = w[3], lim = Math.min(2, w[1] / 20);
    for (let k = 0; k + 3 < r.length; k += 2) { const ax = r[k] / 10, az = r[k + 1] / 10, dx = r[k + 2] / 10 - ax, dz = r[k + 3] / 10 - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * f, z - az - dz * f) < lim) return true; } } return false; };
  const inStrada = (x, z, questa) => { for (const w of t.s) { if (w === questa || w[0] > 2) continue; const r = w[3], lim = w[1] / 20 + 0.3;
    for (let k = 0; k + 3 < r.length; k += 2) { const ax = r[k] / 10, az = r[k + 1] / 10, dx = r[k + 2] / 10 - ax, dz = r[k + 3] / 10 - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * f, z - az - dz * f) < lim) return true; } } return false; };
  // un ombrellone coi suoi due tavolini: attorno, chi è seduto (la sagoma porta con sé la sedia)
  const liberoDaOmbrelloni = (x, z) => { for (let k = 0; k < ombrelloni.length; k += 5) if (Math.hypot(ombrelloni[k] - ox - x, ombrelloni[k + 2] - oz - z) < 3.4) return false; return true; };
  const ombrellone = (x, z, giro, tinta) => { const y = quota(ox + x, oz + z), c = Math.cos(giro), sn = Math.sin(giro); ombrelloni.push(ox + x, y, oz + z, giro, tinta);
    for (const [lx, lz] of [[0.85, 0.66], [0.85, -0.66], [-0.85, 0.66], [-0.85, -0.66]]) if (rnd() < 0.62) seduti.push(ox + x + lx * c + lz * sn, y, oz + z - lx * sn + lz * c, rnd() * 6.283, Math.floor(rnd() * 96)); };
  const arredo = (x, z, giro, genere, margine = 0.45) => { if (qui(x, z) && distanzaDaiMuri(impronte, x, z, margine) >= margine) arredi.push(ox + x, quota(ox + x, oz + z), oz + z, giro, genere); };
  for (const v of t.s) {
    const [cl, ldm, ponte, r, nomeK] = v, larga = ldm / 10, n = r.length / 2; if (cl === 5 || n < 2) continue;
    const indice = strade.length; strade.push(cl, larga, n, nomeK ?? 0); for (let k = 0; k < r.length; k += 2) strade.push(ox + r[k] / 10, oz + r[k + 1] / 10);
    if (cl === 6) { // un canale: ci passano le barche
      let lungoC = 0; for (let k = 0; k + 3 < r.length; k += 2) lungoC += Math.hypot(r[k + 2] - r[k], r[k + 3] - r[k + 1]) / 10;
      if (qui(r[0] / 10, r[1] / 10) && lungoC > 25) navi(corse, indice, larga, lungoC, rnd, poca);
      continue; }
    if (ponte && cl <= 2) continue;
    let lungo = 0; for (let k = 0; k + 3 < r.length; k += 2) lungo += Math.hypot(r[k + 2] - r[k], r[k + 3] - r[k + 1]) / 10;
    // chi si muove appartiene alla tessera dove la via comincia: così nessuno è doppio
    if (qui(r[0] / 10, r[1] / 10) && lungo > (cl >= 3 ? 8 : 30)) {
      const rado = poca ? 2 : 1;
      // il punto della via a d metri dall'inizio, spostato di lato: serve a non far partire nessuno dentro un muro
      const puntoA = (d, fuori) => { let fatto = 0; for (let k = 0; k + 3 < r.length; k += 2) { const ax = r[k] / 10, az = r[k + 1] / 10, bx = r[k + 2] / 10, bz = r[k + 3] / 10, l = Math.hypot(bx - ax, bz - az); if (d <= fatto + l || k + 5 >= r.length) { const f = l ? Math.min(1, (d - fatto) / l) : 0, ux = l ? (bx - ax) / l : 1, uz = l ? (bz - az) / l : 0; return [ax + (bx - ax) * f - uz * fuori, az + (bz - az) * f + ux * fuori]; } fatto += l; } return [r[0] / 10, r[1] / 10]; };
      /* dentro una piazza rifatta dal vero chi cammina lascia stare dehors, fioriere e fontane: su una via pedonale sta entro un metro e novanta dalla mezzeria (il passo che gli arredi lasciano libero);
         lungo una via con le auto, se il suo marciapiede cadrebbe dentro la piazza, passa sul marciapiede di fronte (o, se anche quello è in piazza, sul ciglio della carreggiata) */
      const pressoPiazza = haSgombri(ox, oz, ox + LATO, oz + LATO), toccaPiazza = fuori => { if (!pressoPiazza) return false; for (let d = 0; d <= lungo; d += 2.5) { const p = puntoA(d, fuori); if (sgombro(ox + p[0], oz + p[1])) return true; } return false; };
      const inPiazza = cl === 3 && toccaPiazza(0), cigli = { 1: null, '-1': null }, sulCiglio = lato => cigli[lato] ??= cl <= 2 && toccaPiazza(lato * (larga / 2 + 0.8));
      // i veicoli: auto, ogni tanto uno scooter, sulle vie maggiori un autobus (genere 0 auto, 2 autobus, 3 scooter, 4 ciclista)
      // la larghezza è quella vera fra i muri (prepara.mjs): sotto i cinque metri ci si passa uno alla volta, in un senso solo; sotto i tre e venti non ci si passa
      const segni = v[5] ?? 0, senso = (segni & 3) === 3 ? -1 : (segni & 1) ? 1 : 0, stretta = larga < 5;
      if (false && cl <= 2 && larga >= 3.2 && !(segni & 512)) { const passoV = (cl <= 1 ? 55 : stretta ? 170 : 120) * rado;
        for (const verso of senso ? [senso] : stretta ? [rnd() < 0.5 ? 1 : -1] : [1, -1]) for (let d = rnd() * passoV; d < lungo; d += passoV * (0.5 + rnd())) { const caso = rnd(), genere = cl <= 1 && larga >= 6 && caso < 0.09 ? 2 : caso < 0.25 ? 3 : 0;
          corse.push(indice, d, verso * (genere === 2 ? 5 + rnd() * 2 : stretta ? 3.5 + rnd() * 2.5 : 5.5 + rnd() * 4.5), larga * 0.22, genere, Math.floor(rnd() * 96)); } }
      if (false && cl <= 3 && larga >= 3) { const passoC = (cl === 3 ? 130 : 240) * rado; for (let d = rnd() * passoC; d < lungo; d += passoC * (0.5 + rnd())) corse.push(indice, d, (rnd() < 0.5 ? 1 : -1) * (3.2 + rnd() * 2), cl === 3 ? larga * 0.12 : larga * 0.36, 4, Math.floor(rnd() * 96)); }
      // chi cammina: da solo, in coppia o in tre
      const passoP = (cl === 3 ? 7 : cl === 4 ? 24 : cl === 2 ? 19 : 17) * rado;
      for (let d = rnd() * passoP; d < lungo; d += passoP * (0.4 + rnd() * 1.2)) {
        const lato = rnd() < 0.5 ? 1 : -1, v = (0.85 + rnd() * 0.6) * (rnd() < 0.5 ? 1 : -1), insieme = rnd(), quanti = insieme < 0.3 ? 2 : insieme < 0.38 ? 3 : 1;
        let fuori = cl === 3 ? (rnd() - 0.5) * larga * 0.75 : cl === 4 ? (rnd() - 0.5) * 0.9 : lato * (larga / 2 + 0.8); if (inPiazza && larga * 0.375 > 1.9) fuori *= 1.9 / (larga * 0.375); else if (cl <= 2 && sulCiglio(lato)) fuori = sulCiglio(-lato) ? lato * Math.max(0.5, larga / 2 - 0.7) : -lato * (larga / 2 + 0.8); let p = puntoA(d, fuori);
        if (distanzaDaiMuri(impronte, p[0], p[1], 0.5) < 0.5) { fuori = cl <= 2 ? Math.sign(fuori) * Math.max(0.5, larga / 2 - 0.7) : fuori * 0.3; p = puntoA(d, fuori); if (distanzaDaiMuri(impronte, p[0], p[1], 0.4) < 0.4) continue; }
        for (let q = 0; q < quanti; q++) corse.push(indice, d + (q === 2 ? 1.25 : 0), v, fuori + (q === 1 ? -Math.sign(fuori || 1) * 0.8 : q === 2 ? -Math.sign(fuori || 1) * 0.4 : 0), 1, Math.floor(rnd() * 96)); } // spalla a spalla a ottanta centimetri, il terzo un passo dietro: i corpi veri non si compenetrano
      // sulle vie pedonali larghe, ogni tanto, uno stormo di piccioni
      if (cl === 3 && larga >= 5 && lungo > 70 && rnd() < 0.4) { const p = puntoA(rnd() * lungo, (rnd() - 0.5) * larga * 0.5), libero = distanzaDaiMuri(impronte, p[0], p[1], 14); if (qui(p[0], p[1]) && libero > 2.5) piccioni.push(ox + p[0], quota(ox + p[0], oz + p[1]), oz + p[1], 5 + Math.floor(rnd() * 7), libero); }
    }
    if (ponte) continue;
    // lungo le vie pedonali: panchine, fioriere, bici appoggiate, cestini, e i dissuasori ai due capi
    if (cl === 3 && larga >= 3.5 && lungo > 18) { let fatto = 0, prossimo = 6 + rnd() * 20;
      for (let k = 0; k + 3 < r.length; k += 2) { const ax = r[k] / 10, az = r[k + 1] / 10, bx = r[k + 2] / 10, bz = r[k + 3] / 10, l = Math.hypot(bx - ax, bz - az); if (l < 0.5) { fatto += l; continue; } const ux = (bx - ax) / l, uz = (bz - az) / l;
        if (k === 0) for (const lato of [1, -1]) arredo(ax + ux * 1.2 - uz * lato * (larga / 2 - 0.35), az + uz * 1.2 + ux * lato * (larga / 2 - 0.35), 0, 4, 0.3);
        if (k + 4 >= r.length) for (const lato of [1, -1]) arredo(bx - ux * 1.2 - uz * lato * (larga / 2 - 0.35), bz - uz * 1.2 + ux * lato * (larga / 2 - 0.35), 0, 4, 0.3);
        while (prossimo < fatto + l) { const d = prossimo - fatto, lato = rnd() < 0.5 ? 1 : -1, caso = rnd(), genere = caso < 0.3 ? 0 : caso < 0.58 ? 2 : caso < 0.84 ? 3 : 1, fuori = larga / 2 - (genere === 3 ? 0.35 : 0.75); prossimo += 22 + rnd() * 30;
          arredo(ax + ux * d - uz * lato * fuori, az + uz * d + ux * lato * fuori, genere === 3 ? Math.atan2(-uz, ux) + (rnd() < 0.5 ? 0.12 : 3.02) : Math.atan2(ux * lato, uz * lato), genere, genere === 3 ? 0.3 : 0.6); }
        fatto += l; } }
    // auto in sosta e lampioni: lungo il tratto che cade in questa tessera
    const sosta = false, luce = cl <= 3 && larga >= 5;
    if (!sosta && !luce) continue;
    let fatto = 0, prossimaAuto = 9 + rnd() * 6, prossimaLuce = 8 + rnd() * 14, lato = rnd() < 0.5 ? 1 : -1; const latoSosta = rnd() < 0.5 ? 1 : -1, piena = poca ? 0.35 : 0.62;
    for (let k = 0; k + 3 < r.length; k += 2) {
      const ax = r[k] / 10, az = r[k + 1] / 10, bx = r[k + 2] / 10, bz = r[k + 3] / 10, l = Math.hypot(bx - ax, bz - az); if (l < 0.5) { fatto += l; continue; }
      const ux = (bx - ax) / l, uz = (bz - az) / l;
      while (sosta && prossimaAuto < fatto + l) { const d = prossimaAuto - fatto; prossimaAuto += rnd() < piena ? 5.3 : 5.3 * (2 + Math.floor(rnd() * 5));
        if (prossimaAuto > lungo - 8) break;
        const x = ax + ux * d - uz * latoSosta * (larga / 2 - 1.05), z = az + uz * d + ux * latoSosta * (larga / 2 - 1.05);
        if (qui(x, z) && distanzaDaiMuri(impronte, x, z, 1.6) >= 1.6 && distanzaDaiMuri(impronte, x + ux * 2.1, z + uz * 2.1, 1.15) >= 1.15 && distanzaDaiMuri(impronte, x - ux * 2.1, z - uz * 2.1, 1.15) >= 1.15 && !inStrada(x, z, v)) { const tinta = Math.floor(rnd() * 12); if (!suPedonale(x, z)) auto.push(ox + x, quota(ox + x, oz + z), oz + z, Math.atan2(-uz, ux) + (latoSosta > 0 ? 0 : Math.PI), tinta); } }
      while (luce && prossimaLuce < fatto + l) { const d = prossimaLuce - fatto; prossimaLuce += cl === 3 ? 24 : 32; lato = -lato;
        const fuori = larga / 2 + (cl === 3 ? -0.5 : 0.8), x = ax + ux * d - uz * lato * fuori, z = az + uz * d + ux * lato * fuori;
        if (qui(x, z) && distanzaDaiMuri(impronte, x, z, 0.5) >= 0.5 && !inStrada(x, z, v)) lampioni.push(ox + x, quota(ox + x, oz + z), oz + z, Math.atan2(ux * lato, uz * lato)); } // il braccio guarda la strada
      fatto += l;
    }
  }
  // nelle piazze: persone ferme e, lungo le facciate, gli ombrelloni dei locali
  for (const a of t.a) { if (a[0] !== 0) continue; const r = a[1], o = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < r.length; k += 2) { const x = r[k] / 10, z = r[k + 1] / 10; o.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    x0 = Math.max(0, x0); z0 = Math.max(0, z0); x1 = Math.min(LATO, x1); z1 = Math.min(LATO, z1); if (x1 <= x0 || z1 <= z0) continue;
    const superficie = (x1 - x0) * (z1 - z0), quanti = Math.min(80, Math.round(superficie / (poca ? 260 : 130)));
    for (let q = 0; q < quanti; q++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!nelPoligono(x, z, o) || distanzaDaiMuri(impronte, x, z, 1.4) < 1.4) continue;
      const caso = rnd(), n = caso < 0.45 ? 1 : caso < 0.75 ? 2 : caso < 0.92 ? 3 : 4, y = quota(ox + x, oz + z), g0 = rnd() * 6.283;
      if (n === 1) gente.push(ox + x, y, oz + z, g0, Math.floor(rnd() * 96)); // da solo; gli altri in cerchio, a parlarsi
      else for (let k = 0; k < n; k++) { const g = g0 + k / n * 6.283 + (rnd() - 0.5) * 0.5, rr = 0.42 + n * 0.09; gente.push(ox + x + Math.cos(g) * rr, y, oz + z + Math.sin(g) * rr, Math.atan2(Math.sin(g), -Math.cos(g)), Math.floor(rnd() * 96)); } }
    for (let q = 0, messi = 0, vuole = Math.min(3, Math.floor(superficie / 700)) + (superficie > 250 ? 1 : 0); q < 30 && messi < vuole; q++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!nelPoligono(x, z, o)) continue; const libero = distanzaDaiMuri(impronte, x, z, 14); if (libero < 3) continue; piccioni.push(ox + x, quota(ox + x, oz + z), oz + z, 7 + Math.floor(rnd() * 10), libero); messi++; }
    const tinta = Math.floor(rnd() * 4);
    for (let q = 0, messi = 0; q < Math.min(260, superficie / 14) && messi < 14; q++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!nelPoligono(x, z, o)) continue; const d = distanzaDaiMuri(impronte, x, z, 6.5); if (d < 2.6 || d >= 6.5) continue;
      if (liberoDaOmbrelloni(x, z)) { ombrellone(x, z, rnd() * 1.57, tinta); messi++; } }
  }
  // davanti ai negozi veri: chi guarda la vetrina e, fuori dai bar e dai ristoranti, i tavolini con l'ombrellone
  for (const b of botteghe) { const x = b.x - ox, z = b.z - oz; if (!qui(x, z)) continue;
    if (rnd() < 0.2) { const k = (rnd() - 0.5) * Math.min(2.4, b.w - 1), px = x + b.nx * 1.15 + b.ux * k, pz = z + b.nz * 1.15 + b.uz * k; if (distanzaDaiMuri(impronte, px, pz, 0.6) >= 0.6) gente.push(ox + px, quota(ox + px, oz + pz), oz + pz, Math.atan2(b.nz, -b.nx), Math.floor(rnd() * 96)); }
    if (b.genere > 2 || b.sotto) continue;
    const tinta = b.seme % 4;
    for (const k of b.w > 5 ? [-1.75, 1.75] : [0]) { const cx = x + b.nx * 2.5 + b.ux * k, cz = z + b.nz * 2.5 + b.uz * k; if (!qui(cx, cz) || inStrada(cx, cz, null)) continue;
      if (distanzaDaiMuri(impronte, cx, cz, 2.2) < 2.2 || distanzaDaiMuri(impronte, cx + b.nx * 2.2, cz + b.nz * 2.2, 0.8) < 0.8 || !liberoDaOmbrelloni(cx, cz)) continue;
      ombrellone(cx, cz, Math.atan2(-b.uz, b.ux), tinta); } }
  // le fontane
  for (let k = 0; k + 2 < (t.f?.length ?? 0); k += 3) { const x = t.f[k] / 10, z = t.f[k + 1] / 10; fontane.push(ox + x, quota(ox + x, oz + z), oz + z, t.f[k + 2] / 10); }
  // nelle zone che una piazza rifatta dal vero dichiara sgombre (piazze/suolo.js) l'arredo generico non c'è: ogni elenco comincia con x, y, z
  const sfoltisce = haSgombri(ox, oz, ox + LATO, oz + LATO), F = (a, passo = 0) => { if (!passo || !sfoltisce) return new Float32Array(a);
    const o = []; for (let k = 0; k < a.length; k += passo) if (!sgombro(a[k], a[k + 2])) for (let q = 0; q < passo; q++) o.push(a[k + q]); return new Float32Array(o); };
  return { strade: F(strade), auto: F(auto, 5), lampioni: F(lampioni, 4), gente: F(gente, 5), corse: F(corse), ombrelloni: F(ombrelloni, 5), arredi: F(arredi, 5), seduti: F(seduti, 5), piccioni: F(piccioni, 5), fontane: F(fontane, 4) };
}

// ---------- le insegne dei negozi veri, le tende e le insegne a bandiera ----------
// Ogni nome è scritto su una striscia di una tela comune (una per tessera); la geometria è un rettangolo sopra la vetrina.
const TENDE = [['#e9e2d0', '#e9e2d0'], ['#7a2a26', '#e9e2d0'], ['#2f4a3a', '#2f4a3a'], ['#27344f', '#e6dfcf'], ['#c9a24d', '#efe7d2'], ['#8c3b2e', '#8c3b2e']].map(p => p.map(col));
const STILI = [ // fondo, scritta, carattere (per una striscia alta 48 punti), tutto maiuscolo
  ['#20342a', '#e3c98a', '600 27px Georgia, serif', true], ['#141618', '#f2efe8', '600 25px "Segoe UI", Arial, sans-serif', true], ['#efe8d6', '#3a2a20', 'italic 600 29px Georgia, serif', false],
  ['#6d1f1f', '#f1e6cf', '600 26px Georgia, serif', true], ['#1f2d4a', '#f4f1ea', '700 26px "Trebuchet MS", Arial, sans-serif', false], ['#f6f4ee', '#b3261e', '800 26px Arial, sans-serif', true],
  ['#3b2f27', '#f0e2c0', '600 27px "Palatino Linotype", Georgia, serif', false], ['#d8d2c4', '#2b2b2b', '500 25px "Segoe UI", Arial, sans-serif', true],
];
const STILE_DI = { 10: ['#f4f6f2', '#1c7a3e', '700 26px Arial, sans-serif', true], 11: ['#17202e', '#f4f1ea', '700 25px Arial, sans-serif', true] }; // farmacie e tabacchi hanno i loro colori
function insegne(lista, nomi, leggero) {
  if (!lista.length) return null;
  const SW = leggero ? 192 : 256, SH = leggero ? 36 : 48, COL = Math.floor(1024 / SW), righe = Math.ceil((lista.length + 2) / COL), alta = righe * SH, k = SH / 48;
  const tela = new OffscreenCanvas(1024, alta), c = tela.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle';
  const posto = n => [(n % COL) * SW, Math.floor(n / COL) * SH];
  const pos = [], nor = [], uv = [], ind = [], tp = [], tn = [], tc = [], ti = [];
  const quadro = (P4, n, x0, y0, x1, y1, dueFacce) => { // P4: alto-sinistra, alto-destra, basso-destra, basso-sinistra (per chi guarda)
    for (const giro of dueFacce ? [1, -1] : [1]) { const o = pos.length / 3; for (const p of P4) { pos.push(p[0], p[1], p[2]); nor.push(n[0] * giro, n[1], n[2] * giro); }
      if (giro > 0) { uv.push(x0, y0, x1, y0, x1, y1, x0, y1); ind.push(o, o + 2, o + 1, o, o + 3, o + 2); } else { uv.push(x1, y0, x0, y0, x0, y1, x1, y1); ind.push(o, o + 1, o + 2, o, o + 2, o + 3); } } };
  // due strisce di servizio: la croce della farmacia e la T dei tabacchi
  const nCroce = lista.length, nT = lista.length + 1;
  { const [x, y] = posto(nCroce); c.fillStyle = '#f4f6f2'; c.fillRect(x, y, SH, SH); c.fillStyle = '#17a04a'; c.fillRect(x + SH * 0.36, y + SH * 0.1, SH * 0.28, SH * 0.8); c.fillRect(x + SH * 0.1, y + SH * 0.36, SH * 0.8, SH * 0.28); }
  { const [x, y] = posto(nT); c.fillStyle = '#10192a'; c.fillRect(x, y, SH, SH); c.fillStyle = '#f4f1ea'; c.fillRect(x + SH * 0.2, y + SH * 0.18, SH * 0.6, SH * 0.16); c.fillRect(x + SH * 0.42, y + SH * 0.18, SH * 0.16, SH * 0.64); }
  lista.forEach((b, n) => {
    const [x, y] = posto(n), st = STILE_DI[b.genere] ?? STILI[b.seme % STILI.length], testo = st[3] ? (nomi[b.nk] ?? '').toUpperCase() : (nomi[b.nk] ?? '');
    c.fillStyle = st[0]; c.fillRect(x, y, SW, SH); c.strokeStyle = st[1]; c.globalAlpha = 0.45; c.lineWidth = Math.max(1, 1.5 * k); c.strokeRect(x + 3 * k, y + 3 * k, SW - 6 * k, SH - 6 * k); c.globalAlpha = 1;
    let corpo = parseFloat(st[2].match(/(\d+)px/)[1]) * k; const carattere = px => st[2].replace(/\d+px/, px.toFixed(1) + 'px');
    c.font = carattere(corpo); const largo = c.measureText(testo).width, spazio = SW - 22 * k; if (largo > spazio) { corpo = Math.max(corpo * 0.62, corpo * spazio / largo); c.font = carattere(corpo); }
    c.fillStyle = st[1]; c.fillText(testo, x + SW / 2, y + SH / 2 + 1, spazio);
    // la geometria: l'insegna sopra la vetrina, a 6 cm dal muro
    const grande = b.w > 3, altaI = grande ? 0.54 : 0.42, mezza = Math.min(b.w / 2 - 0.2, altaI * SW / SH / 2), y0 = b.y + Math.min(2.63, Math.max(1.9, b.alto - altaI - 0.15)), y1 = y0 + altaI, cx = b.x + b.nx * 0.06, cz = b.z + b.nz * 0.06;
    quadro([[cx + b.ux * mezza, y1, cz + b.uz * mezza], [cx - b.ux * mezza, y1, cz - b.uz * mezza], [cx - b.ux * mezza, y0, cz - b.uz * mezza], [cx + b.ux * mezza, y0, cz + b.uz * mezza]], [b.nx, 0, b.nz], (x + 1) / 1024, (y + 1) / alta, (x + SW - 1) / 1024, (y + SH - 1) / alta, false);
    if ((b.genere === 10 || b.genere === 11) && !b.sotto && b.alto > 4) { // l'insegna a bandiera, di traverso al muro
      const [sx, sy] = posto(b.genere === 10 ? nCroce : nT), lato = b.w / 2 - 0.12, px = b.x + b.ux * lato, pz = b.z + b.uz * lato, ya = b.y + 3.45, yb = ya - 0.62;
      quadro([[px + b.nx * 0.14, ya, pz + b.nz * 0.14], [px + b.nx * 0.76, ya, pz + b.nz * 0.76], [px + b.nx * 0.76, yb, pz + b.nz * 0.76], [px + b.nx * 0.14, yb, pz + b.nz * 0.14]], [b.ux, 0, b.uz], (sx + 1) / 1024, (sy + 1) / alta, (sx + SH - 1) / 1024, (sy + SH - 1) / alta, true);
    }
    if (b.tenda && b.alto > 3.2) { // la tenda: un telo inclinato a strisce e la balza davanti
      const [c0, c1] = TENDE[(b.tenda - 1) % TENDE.length], mezzaT = b.w / 2 - 0.14, fuori = 0.95, ya = b.y + 2.6, yb = b.y + 2.24, fasce = Math.max(2, Math.round(mezzaT * 2 / 0.45)), l = Math.hypot(fuori, ya - yb), n = [b.nx * (ya - yb) / l, fuori / l, b.nz * (ya - yb) / l];
      for (let f = 0; f < fasce; f++) { const u0 = -mezzaT + f * mezzaT * 2 / fasce, u1 = u0 + mezzaT * 2 / fasce, cf = f % 2 ? c1 : c0, o = tp.length / 3;
        const A = [b.x + b.ux * u0 + b.nx * 0.05, b.z + b.uz * u0 + b.nz * 0.05], B = [b.x + b.ux * u1 + b.nx * 0.05, b.z + b.uz * u1 + b.nz * 0.05];
        tp.push(A[0], ya, A[1], B[0], ya, B[1], B[0] + b.nx * fuori, yb, B[1] + b.nz * fuori, A[0] + b.nx * fuori, yb, A[1] + b.nz * fuori, A[0] + b.nx * fuori, yb - 0.17, A[1] + b.nz * fuori, B[0] + b.nx * fuori, yb - 0.17, B[1] + b.nz * fuori);
        for (let q = 0; q < 4; q++) { tn.push(n[0], n[1], n[2]); tc.push(cf[0], cf[1], cf[2]); } for (let q = 0; q < 2; q++) { tn.push(b.nx, 0, b.nz); tc.push(c0[0] * 0.92, c0[1] * 0.92, c0[2] * 0.92); }
        ti.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 2, o + 5, o + 3, o + 5, o + 4); }
    }
  });
  const F = a => new Float32Array(a);
  return { tela: tela.transferToImageBitmap(), pos: F(pos), nor: F(nor), uv: F(uv), ind: new Uint16Array(ind), tPos: F(tp), tNor: F(tn), tCol: F(tc), tInd: new Uint16Array(ti) };
}

// ---------- il verde minuto (lo disegna verde.js): vasi, cassette sui balconi, cespugli, siepi, rampicanti, fioriere, aiuole ----------
// piante: per ognuna (x, y, z, giro, genere, misura, caso, specie); genere 0 vaso davanti a una bottega, 1 cassetta di fiori su un balcone,
// 2 cespuglio, 3 tratto di siepe, 4 riquadro di rampicante su un muro, 5 fioriera di un dehors, 6 aiuola fiorita.
// prati: la griglia del verde a celle di CELLA metri (0 niente, 1 prato, 2 chioma), per i ciuffi d'erba.
function verde(t, ox, oz, impronte, S, vieDati) {
  const N = Math.round(LATO / CELLA), prati = new Uint8Array(N * N), out = [], rnd = casuale(Math.round(ox * 13 + oz * 7 + 4242));
  if (t.v) { let k = 0; for (let q = 0; q < t.v.length; q += 2) { prati.fill(t.v[q], k, k + t.v[q + 1]); k += t.v[q + 1]; } }
  const qui = (x, z) => x >= 0 && x < LATO && z >= 0 && z < LATO, cella = (x, z) => qui(x, z) ? prati[Math.floor(z / CELLA) * N + Math.floor(x / CELLA)] : 0;
  const zona = (x, z, k) => { const v = Math.sin(Math.floor((ox + x) / 45) * 127.1 + Math.floor((oz + z) / 45) * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  // vero se il punto cade su una via (carrabile, o anche pedonale se «tutte»), con un margine
  const suVia = (x, z, tutte, margine) => { for (const w of t.s) { if (!tutte && w[0] > 2) continue; const r = w[3], lim = w[1] / 20 + margine;
    for (let k = 0; k + 3 < r.length; k += 2) { const ax = r[k] / 10, az = r[k + 1] / 10, dx = r[k + 2] / 10 - ax, dz = r[k + 3] / 10 - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * f, z - az - dz * f) < lim) return true; } } return false; };
  const metti = (x, y, z, giro, genere, misura, specie) => out.push(ox + x, y, oz + z, giro, genere, misura, rnd(), specie);
  const aTerra = (x, z, giro, genere, misura, specie) => metti(x, quota(ox + x, oz + z), z, giro, genere, misura, specie);
  // le celle di prato finite sotto un edificio non contano
  for (let p = 0; p < prati.length; p++) if (prati[p] === 1 && distanzaDaiMuri(impronte, (p % N + 0.5) * CELLA, (Math.floor(p / N) + 0.5) * CELLA, 1.5) < 0.2) prati[p] = 0;
  // e nemmeno quelle dentro una piazza o un parcheggio della mappa: lì il «verde» letto dall'ortofoto è un abbaglio (tende, ombre, auto)
  for (const ar of t.a) { if (ar[0] !== 0 && ar[0] !== 10) continue; const r = ar[1], n = r.length / 2; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { const x = r[i * 2] / 10, z = r[i * 2 + 1] / 10; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    for (let cz = Math.max(0, Math.floor(z0 / CELLA)); cz <= Math.min(N - 1, Math.floor(z1 / CELLA)); cz++) for (let cx = Math.max(0, Math.floor(x0 / CELLA)); cx <= Math.min(N - 1, Math.floor(x1 / CELLA)); cx++) {
      if (prati[cz * N + cx] !== 1) continue; const x = (cx + 0.5) * CELLA, z = (cz + 0.5) * CELLA; let dentro = false;
      for (let i = 0, j = n - 1; i < n; j = i++) { const ax = r[i * 2] / 10, az = r[i * 2 + 1] / 10, bx = r[j * 2] / 10, bz = r[j * 2 + 1] / 10; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) dentro = !dentro; }
      if (dentro) prati[cz * N + cx] = 0; } }
  // davanti alle botteghe: un vaso o due ai lati della vetrina (quasi sempre ai bar e ai ristoranti)
  for (const b of S.botteghe ?? []) { if (b.sotto || rnd() > (b.genere <= 2 ? 0.85 : 0.4)) continue; const due = b.w > 3.2 && rnd() < 0.7, specie = rnd();
    for (const lato of due ? [-1, 1] : [rnd() < 0.5 ? -1 : 1]) { const k = lato * Math.max(0.5, b.w / 2 - 0.3), x = b.x - ox + b.ux * k + b.nx * 0.42, z = b.z - oz + b.uz * k + b.nz * 0.42;
      if (qui(x, z) && distanzaDaiMuri(impronte, x, z, 0.6) >= 0.25 && !suVia(x, z, false, -0.4)) aTerra(x, z, rnd() * 6.283, 0, 0.85 + 0.4 * rnd(), specie); } }
  // sui balconi: due su tre hanno la cassetta dei fiori appesa alla ringhiera
  const bl = S.balconi ?? [];
  for (let k = 0; k + 5 < bl.length; k += 6) { if ((bl[k + 5] * 7 + 3) % 3 === 0) continue; metti(bl[k] - ox, bl[k + 1], bl[k + 2] - oz, Math.atan2(bl[k + 3], bl[k + 4]), 1, 0.9 + 0.2 * rnd(), ((bl[k + 5] * 37) % 100) / 100); }
  // attorno agli ombrelloni dei locali: una fioriera o due a chiudere il dehors
  const om = vieDati?.ombrelloni ?? [];
  for (let k = 0; k + 4 < om.length; k += 5) { if (rnd() < 0.35) continue; const g = om[k + 3], c = Math.cos(g), s = Math.sin(g), specie = rnd();
    for (const lato of rnd() < 0.6 ? [-1, 1] : [1]) { const x = om[k] - ox + c * 2.15 * lato, z = om[k + 2] - oz + s * 2.15 * lato; let libero = qui(x, z) && distanzaDaiMuri(impronte, x, z, 0.7) >= 0.5 && !suVia(x, z, false, 0.2);
      for (let q = 0; libero && q + 4 < om.length; q += 5) if (q !== k && Math.hypot(om[q] - ox - x, om[q + 2] - oz - z) < 1.9) libero = false;
      if (libero) aTerra(x, z, -g + Math.PI / 2, 5, 0.9 + 0.2 * rnd(), specie); } }
  // nei prati: cespugli (di più lungo i bordi) e, in mezzo ai prati dei parchi, qualche aiuola fiorita
  const tronchi = t.t ?? [], lontanoDaiTronchi = (x, z, d) => { for (let k = 0; k < tronchi.length; k += 2) if (Math.abs(tronchi[k] / 10 - x) < d && Math.abs(tronchi[k + 1] / 10 - z) < d) return false; return true; };
  for (let p = 0; p < prati.length; p++) { if (prati[p] !== 1) continue; const cx = p % N, cz = Math.floor(p / N); let bordo = false, pieno = true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = cella((cx + dx + 0.5) * CELLA, (cz + dz + 0.5) * CELLA); if (v === 0) bordo = true; if (v !== 1) pieno = false; }
    const caso = rnd();
    if (caso < (bordo ? 0.2 : 0.035)) { const x0 = (cx + rnd()) * CELLA, z0 = (cz + rnd()) * CELLA, specie = zona(x0, z0, 3) < 0.7 ? zona(x0, z0, 5) : rnd();
      for (let q = 0, n = 1 + Math.floor(rnd() * 2.6); q < n; q++) { const x = x0 + (q ? (rnd() - 0.5) * 2.6 : 0), z = z0 + (q ? (rnd() - 0.5) * 2.6 : 0);
        if (qui(x, z) && cella(x, z) === 1 && distanzaDaiMuri(impronte, x, z, 1) >= 0.7 && !suVia(x, z, true, 0.7) && lontanoDaiTronchi(x, z, 1.1)) aTerra(x, z, rnd() * 6.283, 2, 0.6 + 0.8 * rnd(), specie); } }
    else if (pieno && caso > 0.975) { const x = (cx + 0.5) * CELLA, z = (cz + 0.5) * CELLA; if (!suVia(x, z, true, 1.8) && lontanoDaiTronchi(x, z, 2)) aTerra(x, z, rnd() * 6.283, 6, 1.1 + 0.7 * rnd(), rnd()); } }
  // attorno ai parchi e ai giardini della mappa: tratti di siepe sul confine, dove dentro c'è davvero del verde, con dei varchi e mai sopra un vialetto
  for (const a of t.a) { if (a[0] !== 1 && a[0] !== 11) continue; const r = a[1], n = r.length / 2, alta = 0.8 + 0.7 * rnd(), specie = rnd(); let fatto = rnd() * 9;
    for (let i = 0; i < n; i++) { const ax = r[i * 2] / 10, az = r[i * 2 + 1] / 10, bx = r[((i + 1) % n) * 2] / 10, bz = r[((i + 1) % n) * 2 + 1] / 10, l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l;
      for (let d = 0.8; d < l - 0.4; d += 1.5) { const x = ax + ux * d, z = az + uz * d, tratto = Math.floor((fatto + d) / 9); if (!qui(x, z) || zona(tratto * 45, i * 45, 9 + a[0]) < 0.4) continue;
        if (!(cella(x + uz * 2.2, z - ux * 2.2) || cella(x - uz * 2.2, z + ux * 2.2)) || distanzaDaiMuri(impronte, x, z, 1) < 0.6 || suVia(x, z, true, 0.9)) continue;
        aTerra(x, z, Math.atan2(-uz, ux), 3, alta, specie); }
      fatto += l; } }
  // sui muri che danno su un giardino: i rampicanti, a riquadri di un metro e mezzo che salgono a colonne di altezza diversa
  t.e.forEach((e, ne) => { if (e[4] || e[0] < 45) return; const o = impronte[ne]?.o; if (!o) return; const alto = (e[0] - e[1]) / 10;
    for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 4.5 || rnd() > 0.34) continue;
      const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let nx = uz, nz = -ux; if (nelPoligono(mx + nx * 0.3, mz + nz * 0.3, o)) { nx = -nx; nz = -nz; }
      if (!cella(mx + nx * 2.5, mz + nz * 2.5) || distanzaDaiMuri(impronte, mx + nx * 0.8, mz + nz * 0.8, 1) < 0.6 || suVia(mx + nx * 1.2, mz + nz * 1.2, false, 0)) continue;
      const largo = Math.min(l - 1, 3 + rnd() * 5), da = 0.5 + rnd() * (l - 1 - largo), cima = Math.min(alto - 0.6, 2.4 + rnd() * 5), specie = rnd(), giro = Math.atan2(nx, nz);
      for (let d = 0.7; d < largo; d += 1.25) { const x = a[0] + ux * (da + d) + nx * 0.07, z = a[1] + uz * (da + d) + nz * 0.07; if (!qui(x, z)) continue; const g = quota(ox + x, oz + z), fin = cima * (0.55 + 0.45 * rnd()) * Math.sin(Math.PI * Math.min(0.5, 0.18 + d / largo, 0.18 + (largo - d) / largo));
        for (let y = 0; y < fin; y += 1.2) metti(x + ux * (rnd() - 0.5) * 0.4, g + y, z + uz * (rnd() - 0.5) * 0.4, giro, 4, 0.85 + 0.35 * rnd(), specie); } } });
  return { piante: new Float32Array(out), prati };
}

// ---------- i varchi nei luoghi rifatti in pagina ----------
// Dove la mappa segna un passaggio pubblico sotto un edificio (un sotoportego, una galleria) e l'edificio è un luogo rifatto in pagina,
// il muro cade per un metro e trenta a lato del punto in cui la via lo attraversa; dentro la sagoma la via ha i suoi due fianchi,
// così chi passa resta nel passaggio e non gira per l'interno del monumento.
const MEZZO_VARCO = 1.3;
// le vie dei varchi le sceglie la preparazione dei dati (t.v): i passaggi pubblici sotto un edificio, le vie coperte e i ponti che finiscono su di loro
function varchiDi(t, ox, oz) { return (t.v ?? []).map(r => { const p = []; for (let k = 0; k < r.length; k += 2) p.push([ox + r[k] / 10, oz + r[k + 1] / 10]); return p; }); }
const incrocio = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) return -1;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1; };
// i pezzi del muro a→b che restano, tolto un varco dove una via di passaggio lo attraversa (non dove gli corre accanto)
function conVarchi(a, b, varchi) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) return []; const tolti = [];
  for (const v of varchi) for (let k = 0; k + 1 < v.length; k++) { const t = incrocio(a, b, v[k], v[k + 1]); if (t < 0) continue;
    const vx = v[k + 1][0] - v[k][0], vz = v[k + 1][1] - v[k][1], seno = Math.abs((b[0] - a[0]) * vz - (b[1] - a[1]) * vx) / (l * (Math.hypot(vx, vz) || 1)); if (seno < 0.35) continue;
    const m = Math.min(2.4, MEZZO_VARCO / seno); tolti.push([t * l - m, t * l + m]); }
  if (!tolti.length) return [[a, b]];
  tolti.sort((p, q) => p[0] - q[0]); const out = [], P = d => [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; let da = 0;
  for (const [t0, t1] of tolti) { if (t0 > da + 0.05) out.push([P(da), P(Math.min(l, t0))]); da = Math.max(da, t1); }
  if (da < l - 0.05) out.push([P(da), b]); return out; }
const distaDa = (x, z, v) => { let m = 1e9; for (let k = 0; k + 1 < v.length; k++) { const dx = v[k + 1][0] - v[k][0], dz = v[k + 1][1] - v[k][1], f = Math.max(0, Math.min(1, ((x - v[k][0]) * dx + (z - v[k][1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - v[k][0] - dx * f, z - v[k][1] - dz * f)); } return m; };
// i due fianchi di ogni passaggio, solo dentro le sagome dei luoghi (dentro(x, z)) e non dove il luogo è già aperto o dove passa un altro passaggio
function fianchiDeiVarchi(urti, varchi, dentro, libero) {
  varchi.forEach((v, vi) => { for (const lato of [-1, 1]) { let prima = null, da = null; // prima: l'ultimo punto del fianco; da: dove comincia il pezzo di muro in corso
    const chiudi = () => { if (da && prima && Math.hypot(prima[0] - da[0], prima[1] - da[1]) > 0.05) urti.push(da[0], da[1], prima[0], prima[1]); da = null; };
    const passo = (p, q) => { const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; // il pezzo p→q del fianco: resta se sta dentro un luogo, al chiuso, e lontano dagli altri passaggi
      const tiene = dentro(mx, mz) && !libero(mx, mz) && !varchi.some((w, wi) => wi !== vi && distaDa(mx, mz, w) < MEZZO_VARCO - 0.05);
      if (tiene) { if (!da) da = p; else if (Math.abs((q[0] - p[0]) * (p[1] - da[1]) - (q[1] - p[1]) * (p[0] - da[0])) > 0.02) { urti.push(da[0], da[1], p[0], p[1]); da = p; } prima = q; } else chiudi(); };
    for (let k = 0; k + 1 < v.length; k++) { const a = v[k], b = v[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
      const nx = -(b[1] - a[1]) / l * lato * MEZZO_VARCO, nz = (b[0] - a[0]) / l * lato * MEZZO_VARCO, n = Math.max(1, Math.ceil(l / 0.6)), P = q => [a[0] + (b[0] - a[0]) * q / n + nx, a[1] + (b[1] - a[1]) * q / n + nz];
      if (prima && Math.hypot(P(0)[0] - prima[0], P(0)[1] - prima[1]) > 0.05) passo(prima, P(0)); // alla piega: il raccordo fra i due tratti
      for (let q = 0; q < n; q++) passo(P(q), P(q + 1)); prima = P(n); }
    chiudi(); } });
}

// il muro dell'impronta di un luogo rifatto in pagina: intero, oppure a tratti dove il luogo dice che sotto si passa (i portici)
function muroDiLuogo(urti, a0, b0, portici, varchi) { if (varchi?.length) { for (const [a, b] of conVarchi(a0, b0, varchi)) muroDiLuogo(urti, a, b, portici); return; }
  const a = a0, b = b0, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) return;
  if (!portici) { urti.push(a[0], a[1], b[0], b[1]); return; }
  const n = Math.max(1, Math.ceil(l / 0.6)), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n; let da = -1;
  for (let k = 0; k <= n; k++) { const chiuso = k < n && !aperto(a[0] + dx * (k + 0.5), a[1] + dz * (k + 0.5));
    if (chiuso && da < 0) da = k;
    if (!chiuso && da >= 0) { urti.push(a[0] + dx * da, a[1] + dz * da, a[0] + dx * k, a[1] + dz * k); da = -1; } }
}

// ---------- messaggi ----------
let SENZA = new Set(); // i monumenti (per numero) che la pagina ricostruisce per intero: qui restano solo l'ingombro e i muri contro cui si urta
onmessage = async ({ data: m }) => {
  if (m.strada !== undefined && m.i === undefined) { STRADA = m.strada; return; }
  if (m.rilievo) { R = m.rilievo; LATO = m.lato; CELLA = m.cella ?? 4; ORTO = m.orto ?? null; ORTO_PX = m.ortoPx ?? 0; SENZA = new Set(m.senza ?? []); return; }
  try {
    const chiave = m.i + '_' + m.j, ox = m.i * LATO, oz = m.j * LATO;
    let t = cache.get(chiave);
    if (!t) { const r = await fetch(`/venezia-3d/data/tessere/${chiave}.json`); if (!r.ok) throw new Error('tessera ' + chiave + ': ' + r.status); t = await r.json(); cache.set(chiave, t); if (cache.size > 60) cache.delete(cache.keys().next().value); }
    if (ORTO && t.foto === undefined) t.foto = await fetch(`/venezia-3d/data/orto/${chiave}.jpg`).then(r => r.ok ? r.blob() : null, () => null);
    const foto = t.foto ? await createImageBitmap(t.foto) : null;
    const out = { id: m.id, i: m.i, j: m.j, px: m.px }, passa = [];
    if (m.cosa === 'tutto') {
      const S = new Solidi(), urti = [], rnd = casuale((m.i + 100) * 7919 + (m.j + 100) * 104729), impronte = improntaDi(t);
      const pieno = (x, z) => { const lx = x - ox, lz = z - oz; return impronte.some(q => lx > q.x0 && lx < q.x1 && lz > q.z0 && lz < q.z1 && nelPoligono(lx, lz, q.o)); };
      const extra = new Map(), diE = k => { let x = extra.get(k); if (!x) extra.set(k, x = { bott: new Map(), port: new Map() }); return x; };
      for (const b of t.b ?? []) { const m = diE(b[0]).bott; let l = m.get(b[1]); if (!l) m.set(b[1], l = []); l.push(b); }
      for (const p of t.p ?? []) diE(p[0]).port.set(p[1], p);
      const portici = SENZA.size > 0 && haAperti(ox, oz, ox + LATO, oz + LATO);
      const varchi = SENZA.size ? varchiDi(t, ox, oz) : [], sagome = [];
      // i muri in più dei luoghi: quelli lunghi (il fondo di un portico, una testata) si aprono dove un passaggio li attraversa; i pilastri no
      if (SENZA.size) for (const w of muriIn(ox, oz, ox + LATO, oz + LATO, SENZA)) { if (!varchi.length || Math.hypot(w[2] - w[0], w[3] - w[1]) < 2) { urti.push(w[0], w[1], w[2], w[3]); continue; }
        for (const [a, b] of conVarchi([w[0], w[1]], [w[2], w[3]], varchi)) urti.push(a[0], a[1], b[0], b[1]); }
      t.piano ??= pianoDi(t, LATO); const latoG = Math.round(LATO), sullAcqua = (x, z) => { const i = Math.floor(x - ox), j = Math.floor(z - oz); return i >= 0 && j >= 0 && i < latoG && j < latoG && t.piano[j * latoG + i] === 0; };
      // i volumi impilati (la cella sopra la canna di un campanile, un attico sopra la casa): chi sta sopra prende genere e colore di chi
      // lo regge e non mette pilastri; chi sta sotto non mette la cella campanaria né la palla
      const stati = new Map(), statoDi = k => stati.get(k) ?? stati.set(k, {}).get(k), centri = t.e.map(e => { const r = e[7]; let x = 0, z = 0; for (let q = 0; q < r.length; q += 2) { x += r[q]; z += r[q + 1]; } return [x / r.length * 0.2, z / r.length * 0.2]; });
      t.e.forEach((e, k) => { if (!e[1]) return; const [x, z] = centri[k]; let sotto = -1;
        t.e.forEach((f, j) => { if (j === k || f[0] > e[1] + 25 || f[0] < e[1] - 25 || f[1] >= e[1]) return; const q = impronte[j]; if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && nelPoligono(x, z, q.o) && (sotto < 0 || t.e[sotto][0] < f[0])) sotto = j; });
        if (sotto < 0) return; statoDi(k).poggia = true; statoDi(sotto).sopra = true;
        if (t.e[sotto][2] === 4 || e[2] === 4) { e[2] = 4; e[5] = t.e[sotto][5]; if (t.e[sotto][2] !== 4 && t.e[sotto][0] >= 100) t.e[sotto][2] = 4; } });
      t.e.forEach((e, k) => {
        if (e[4] && SENZA.has(e[4])) { const r = e[7], pt = []; for (let q = 0; q < r.length; q += 2) pt.push([ox + r[q] / 10, oz + r[q + 1] / 10]);
          for (let q = 0; q < pt.length; q++) muroDiLuogo(urti, pt[q], pt[(q + 1) % pt.length], portici, varchi);
          if (varchi.length) { const buchi = []; for (let h = 8; h < e.length; h++) { const b = []; for (let q = 0; q < e[h].length; q += 2) b.push([ox + e[h][q] / 10, oz + e[h][q + 1] / 10]); buchi.push(b); } sagome.push({ pt, buchi }); }
          S.lastre.push(pt); return; } // sotto il monumento il suolo è di pietra, non il tetto della fotografia aerea
        edificio(S, e, ox, oz, urti, pieno, extra.get(k), sullAcqua, stati.get(k)); });
      if (sagome.length) fianchiDeiVarchi(urti, varchi, (x, z) => sagome.some(s => nelPoligono(x, z, s.pt) && !s.buchi.some(b => nelPoligono(x, z, b))), (x, z) => portici && aperto(x, z));
      for (const w of t.m) muraglia(S, w, ox, oz, urti);
      t.piano ??= pianoDi(t, LATO);
      laguna(S, t, ox, oz, pieno, rnd, LATO, SENZA);
      out.edifici = S.chiudi(); out.terreno = suolo(ox, oz); out.alberi = alberi(t, ox, oz, rnd, m.rado ?? 1, impronte); out.quanti = t.e.length;
      out.urti = new Float32Array(urti); out.vie = vie(t, ox, oz, rnd, impronte, m.poca, S.botteghe); out.nomi = t.n ?? ['']; t.lastre = S.lastre;
      // ---- inizio: i dettagli della strada (operaio-strada.js): semafori, cartelli, lanterne, bandiere; ritocca lampioni e arredi di out.vie ----
      if (STRADA) { const ds = dettagliStrada({ t, ox, oz, vie: out.vie, impronte, quota, distanzaDaiMuri, lato: LATO, livello: STRADA }); if (ds) { out.strada = ds.dati; passa.push(...ds.passa); } }
      // ---- fine: i dettagli della strada ----
      // ---- la vita in più (operaio-vita.js): aggiunge a out.vie gente, stormi, approdi, posatoi e le «cose» già in triangoli; se sbaglia, la tessera resta com'era ----
      try { vitaInPiu({ t, ox, oz, vie: out.vie, impronte, quota, distanzaDaiMuri, sgombro, inLuogo: haSgombri, lato: LATO, piano: t.piano, poca: m.poca }); } catch (e) { console.warn('vita in più, tessera ' + chiave + ':', e); }
      const ins = insegne(S.botteghe, t.nb ?? [], m.poca); if (ins) { out.insegne = ins; passa.push(ins.tela, ins.pos.buffer, ins.nor.buffer, ins.uv.buffer, ins.ind.buffer, ins.tPos.buffer, ins.tNor.buffer, ins.tCol.buffer, ins.tInd.buffer); }
      for (const g of [out.edifici, out.terreno, out.vie]) for (const k in g) passa.push(g[k].buffer);
      passa.push(out.alberi.buffer, out.urti.buffer);
      out.tetti = tettiDi(t, ox, oz); passa.push(out.tetti.buffer); // per il drone
      out.piano = t.piano.slice(); out.ormeggi = ormeggi(t, ox, oz, rnd, t.piano, LATO, m.poca); passa.push(out.piano.buffer, out.ormeggi.buffer); if (t.vano) { out.vano = t.vano.slice(); passa.push(out.vano.buffer); } // dove si cammina e dove si naviga; le barche legate alle rive
      if (!m.poca) { const vd = verde(t, ox, oz, impronte, S, out.vie); out.verde = vd.piante; out.prati = vd.prati; passa.push(vd.piante.buffer, vd.prati.buffer); }
    }
    out.suolo = disegnoLaguna(t, m.px, LATO, t.lastre, ox, oz, dipingiPiazze); passa.push(out.suolo);
    if (foto) { if (m.cosa === 'tutto') { out.foto = ORTO_PX && ORTO_PX < foto.width ? await createImageBitmap(foto, { resizeWidth: ORTO_PX, resizeHeight: ORTO_PX, resizeQuality: 'medium' }) : foto; passa.push(out.foto); if (out.foto !== foto) foto.close(); } else foto.close(); }
    postMessage(out, passa);
  } catch (e) { postMessage({ id: m.id, i: m.i, j: m.j, errore: String(e?.stack ?? e) }); }
};
