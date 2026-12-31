// Operaio, parte della strada. Due lavori, tutti e due dentro il Web Worker:
//  1. segnaletica(): ciò che è dipinto o incastonato nel suolo (mezzeria, strisce pedonali, linee d'arresto, stalli di sosta, ciclabili,
//     fermate, tombini, caditoie, rappezzi, guide di pietra nelle vie del centro), disegnato sulla tela del suolo della tessera;
//  2. dettagliStrada(): ciò che sta in piedi lungo le vie (semafori, cartelli, targhe coi nomi, lanterne a muro, bandiere, edicole,
//     paletti con catena, fermate, fontanelle), consegnato in triangoli già pronti, più le chiazze di luce sotto lampioni e lanterne.
// I dati vengono dalla tessera: le vie coi loro segni (sesto numero di ogni via) e la voce «x» (tools/strada.mjs).
import { sgombro } from './piazze/suolo.js'; // dove una piazza rifatta dal vero ha i suoi oggetti, quelli generici non compaiono

// ---------- piccoli attrezzi ----------
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const col = hex => { const n = parseInt(hex.slice(1), 16); return [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]; };
const stretto = (v, a, b) => Math.min(b, Math.max(a, v));
const sparso = seme => { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const caso2 = (a, b) => { let h = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const ricordi = new Map(); // per tessera: le auto in sosta (servono a disegnare gli stalli anche quando il suolo si ridisegna da solo)
// Gli operai sono più d'uno, e il suolo di una tessera può ridisegnarlo un operaio diverso da quello che l'ha costruita: le auto in sosta se le passano
// per un canale. Il nome lo dà la pagina (strada.js, nello stesso messaggio che accende i dettagli), così due schede aperte non si mescolano.
let canale = null;
if (typeof self !== 'undefined' && self.addEventListener && typeof BroadcastChannel !== 'undefined') self.addEventListener('message', ({ data: m }) => {
  if (!m?.canale || canale) return; canale = new BroadcastChannel(m.canale);
  canale.onmessage = ({ data: d }) => { if (d?.chiave && d.auto) ricordi.set(d.chiave, { auto: d.auto }); }; });

// ---------- le vie della tessera, lette una volta ----------
// segni: 1 senso unico · 2 contrario ai punti · 4 traffico limitato · 8 ciclabile · 16 corsia ciclabile · 32 lastricata · 64 mezzi pubblici
//        128 rotatoria · 256 di servizio · 512 privata · 1024 asfalto dichiarato · dal bit 12 le corsie
function vieDi(t) {
  if (t._vie) return t._vie;
  return t._vie = t.s.map(v => { const r = v[3], n = r.length / 2, cum = new Float32Array(n); let l = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let p = 0; p < n; p++) { if (p) { l += Math.hypot(r[p * 2] - r[p * 2 - 2], r[p * 2 + 1] - r[p * 2 - 1]) / 10; cum[p] = l; } x0 = Math.min(x0, r[p * 2]); x1 = Math.max(x1, r[p * 2]); z0 = Math.min(z0, r[p * 2 + 1]); z1 = Math.max(z1, r[p * 2 + 1]); }
    return { cl: v[0], larga: v[1] / 10, ponte: v[2], r, n, cum, lungo: l, nome: v[4] ?? 0, segni: v[5] ?? 0, corsie: (v[5] ?? 0) >> 12, x0: x0 / 10, x1: x1 / 10, z0: z0 / 10, z1: z1 / 10 }; });
}
const carrabile = v => v.cl <= 2 && !(v.segni & 256);
const versi = v => (v.segni & 1) ? ((v.segni & 2) ? [-1] : [1]) : [1, -1]; // in che verso si può andare, rispetto all'ordine dei punti
// il punto a d metri dall'inizio di una via: [x, z, ux, uz] in metri della tessera
function puntoSu(v, d) {
  let p = 1; while (p < v.n - 1 && v.cum[p] < d) p++;
  const r = v.r, ax = r[p * 2 - 2] / 10, az = r[p * 2 - 1] / 10, bx = r[p * 2] / 10, bz = r[p * 2 + 1] / 10, l = v.cum[p] - v.cum[p - 1] || 1, f = stretto((d - v.cum[p - 1]) / l, 0, 1);
  return [ax + (bx - ax) * f, az + (bz - az) * f, (bx - ax) / l, (bz - az) / l];
}
// il tratto fra d0 e d1, spostato di «off» metri a destra (negativo: a sinistra): una fila di punti
function tratto(v, d0, d1, off = 0) {
  const o = [], r = v.r; d0 = Math.max(0, d0); d1 = Math.min(v.lungo, d1); if (d1 - d0 < 0.05) return o;
  const a = puntoSu(v, d0); o.push([a[0] - a[3] * off, a[1] + a[2] * off]);
  for (let p = 1; p < v.n - 1; p++) if (v.cum[p] > d0 + 0.05 && v.cum[p] < d1 - 0.05) {
    const x = r[p * 2] / 10, z = r[p * 2 + 1] / 10; let ax = x - r[p * 2 - 2] / 10, az = z - r[p * 2 - 1] / 10, bx = r[p * 2 + 2] / 10 - x, bz = r[p * 2 + 3] / 10 - z;
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
    let mx = ax + bx, mz = az + bz; const lm = Math.hypot(mx, mz) || 1; mx /= lm; mz /= lm; const k = off / Math.max(0.5, mx * ax + mz * az);
    o.push([x - mz * k, z + mx * k]); }
  const b = puntoSu(v, d1); o.push([b[0] - b[3] * off, b[1] + b[2] * off]); return o;
}
// gli incroci: per ogni punto delle vie percorribili, i bracci che ne partono
function nodiDi(t, V) {
  if (t._nodi) return t._nodi; const N = new Map();
  for (const v of V) { if (v.cl > 3 || v.n < 2) continue; const r = v.r;
    for (let p = 0; p < v.n; p++) { const k = r[p * 2] + ',' + r[p * 2 + 1]; let nd = N.get(k); if (!nd) N.set(k, nd = { x: r[p * 2], z: r[p * 2 + 1], bracci: [] });
      for (const dir of [-1, 1]) { const q = p + dir; if (q < 0 || q >= v.n) continue; const dx = r[q * 2] - r[p * 2], dz = r[q * 2 + 1] - r[p * 2 + 1], d = Math.hypot(dx, dz); if (d < 0.5) continue;
        nd.bracci.push({ v, p, dir, ux: dx / d, uz: dz / d, resta: dir > 0 ? v.lungo - v.cum[p] : v.cum[p] }); } } }
  return t._nodi = N;
}
// la via più vicina a un punto (metri della tessera): { v, d (lungo la via), x, z, ux, uz, dist, lato (+1 a destra dell'ordine dei punti) }
function viaPiuVicina(V, x, z, fino, quali = carrabile) {
  let meglio = null;
  for (const v of V) { if (!quali(v) || x < v.x0 - fino || x > v.x1 + fino || z < v.z0 - fino || z > v.z1 + fino) continue; const r = v.r;
    for (let p = 1; p < v.n; p++) { const ax = r[p * 2 - 2] / 10, az = r[p * 2 - 1] / 10, dx = r[p * 2] / 10 - ax, dz = r[p * 2 + 1] / 10 - az, l2 = dx * dx + dz * dz; if (l2 < 0.01) continue;
      const f = stretto(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), px = ax + dx * f, pz = az + dz * f, dist = Math.hypot(x - px, z - pz);
      if (dist < fino && (!meglio || dist < meglio.dist)) { const l = Math.sqrt(l2); meglio = { v, p, d: v.cum[p - 1] + l * f, x: px, z: pz, ux: dx / l, uz: dz / l, dist, lato: (x - px) * -dz + (z - pz) * dx >= 0 ? 1 : -1 }; } } }
  return meglio;
}
// vero se il punto cade nella carreggiata di una via carrabile (salvo quella data)
function inCarreggiata(V, x, z, salvo = null, margine = 0.2) {
  for (const w of V) { if (w === salvo || w.cl > 2 || (w.segni & 256)) continue; const lim = w.larga / 2 + margine; if (x < w.x0 - lim || x > w.x1 + lim || z < w.z0 - lim || z > w.z1 + lim) continue; const r = w.r;
    for (let p = 1; p < w.n; p++) { const ax = r[p * 2 - 2] / 10, az = r[p * 2 - 1] / 10, dx = r[p * 2] / 10 - ax, dz = r[p * 2 + 1] / 10 - az, f = stretto(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - ax - dx * f, z - az - dz * f) < lim) return true; } }
  return false;
}

// ---------- dove ci si ferma: semafori, stop e precedenze, con il verso da cui si arriva ----------
// Ogni arresto: { x, z (metri della tessera), mx, mz (verso di marcia di chi arriva), larga, unico, tipo: 0 semaforo, 1 stop, 2 precedenza, fase, v }
function arrestiDi(t, V, N, ox, oz) {
  if (t._arresti) return t._arresti; const out = [], X = t.x ?? {}, S = X.s ?? [];
  // i semafori di uno stesso incrocio (entro 45 metri l'uno dall'altro) battono lo stesso tempo: chi viaggia da nord a sud ha il verde quando chi viaggia da est a ovest ha il rosso
  const gruppo = []; for (let k = 0; k * 3 < S.length; k++) { gruppo[k] = k; for (let q = 0; q < k; q++) if (Math.hypot(S[k * 3] - S[q * 3], S[k * 3 + 1] - S[q * 3 + 1]) < 450) { gruppo[k] = gruppo[q]; break; } }
  const fase = (sx, sz, mx, mz) => (caso2(Math.round(ox + sx), Math.round(oz + sz)) + (Math.abs(mz) > Math.abs(mx) ? 0.5 : 0)) % 1;
  const faseDi = (k, mx, mz) => fase(S[gruppo[k] * 3] / 10, S[gruppo[k] * 3 + 1] / 10, mx, mz);
  const aggancia = (xd, zd) => { const nd = N.get(xd + ',' + zd), ca = nd?.bracci.filter(b => carrabile(b.v)) ?? []; if (ca.length) return { bracci: ca, v: ca[0].v, p: ca[0].p };
    const q = viaPiuVicina(V, xd / 10, zd / 10, 4); return q ? { bracci: [], v: q.v, p: -1, q } : null; };
  const avanti = a => { if (a.q) return [a.q.ux, a.q.uz]; const v = a.v, p = Math.min(v.n - 1, Math.max(1, a.p)), dx = v.r[p * 2] - v.r[p * 2 - 2], dz = v.r[p * 2 + 1] - v.r[p * 2 - 1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  const incrocio = nd => nd && nd.bracci.filter(b => carrabile(b.v)).length >= 3;
  for (let k = 0; k * 3 + 2 < S.length; k++) { const xd = S[k * 3], zd = S[k * 3 + 1], dir = S[k * 3 + 2], a = aggancia(xd, zd); if (!a) continue; const x = xd / 10, z = zd / 10;
    if (a.bracci.length >= 3) { // il semaforo sta in mezzo all'incrocio: un arresto per ogni braccio da cui si arriva, prima della via che attraversa
      for (const b of a.bracci) { if (!versi(b.v).includes(-b.dir) || b.resta < 6) continue;
        let mezza = 0; for (const c of a.bracci) if (c !== b && Math.abs(c.ux * b.ux + c.uz * b.uz) < 0.8) mezza = Math.max(mezza, c.v.larga / 2);
        const rit = stretto((mezza || b.v.larga / 2) + 1.6, 3, Math.min(12, b.resta - 1));
        out.push({ x: x + b.ux * rit, z: z + b.uz * rit, mx: -b.ux, mz: -b.uz, larga: b.v.larga, unico: !!(b.v.segni & 1), tipo: 0, fase: faseDi(k, b.ux, b.uz), v: b.v }); } }
    else { const [fx, fz] = avanti(a); for (const s of dir === 1 ? [1] : dir === 2 ? [-1] : versi(a.v)) out.push({ x, z, mx: fx * s, mz: fz * s, larga: a.v.larga, unico: !!(a.v.segni & 1), tipo: 0, fase: faseDi(k, fx, fz), v: a.v }); } }
  const P = X.p ?? [];
  for (let k = 0; k + 2 < P.length; k += 3) { const xd = P[k], zd = P[k + 1], tipo = P[k + 2] & 3, dir = P[k + 2] >> 2, a = aggancia(xd, zd); if (!a) continue;
    const [fx, fz] = avanti(a), v = a.v; let s = dir === 1 ? 1 : dir === 2 ? -1 : 0;
    if (!s && a.p >= 0) { // senza verso dichiarato: si guarda verso l'incrocio più vicino lungo la via
      let dopo = 1e9, prima = 1e9; for (let q = a.p + 1; q < v.n; q++) if (incrocio(N.get(v.r[q * 2] + ',' + v.r[q * 2 + 1]))) { dopo = v.cum[q] - v.cum[a.p]; break; }
      for (let q = a.p - 1; q >= 0; q--) if (incrocio(N.get(v.r[q * 2] + ',' + v.r[q * 2 + 1]))) { prima = v.cum[a.p] - v.cum[q]; break; }
      if (Math.min(dopo, prima) < 40) s = dopo <= prima ? 1 : -1; else if (a.p >= v.n - 2) s = 1; else if (a.p <= 1) s = -1; }
    if (!s) s = versi(v)[0]; if (!versi(v).includes(s)) continue;
    out.push({ x: xd / 10, z: zd / 10, mx: fx * s, mz: fz * s, larga: v.larga, unico: !!(v.segni & 1), tipo: 1 + tipo, fase: 0, v }); }
  // le strisce col semaforo pedonale, dove la mappa non segna già un semaforo lì accanto
  for (const z of strisceDi(t, V)) { if (z.tipo !== 1 || out.some(a => a.tipo === 0 && Math.hypot(a.x - z.x, a.z - z.z) < 16)) continue;
    for (const s of versi(z.v)) out.push({ x: z.x - z.ux * s * 3.4, z: z.z - z.uz * s * 3.4, mx: z.ux * s, mz: z.uz * s, larga: z.larga, unico: !!(z.v.segni & 1), tipo: 0, fase: fase(z.x, z.z, z.ux, z.uz), v: z.v }); }
  return t._arresti = out;
}
// le strisce pedonali, posate sull'asse della via che attraversano
function strisceDi(t, V) {
  if (t._strisce) return t._strisce; const out = [], X = t.x?.z, passo = X ? 3 : 2, lista = X ?? t.z ?? [];
  for (let k = 0; k + 1 < lista.length; k += passo) { const q = viaPiuVicina(V, lista[k] / 10, lista[k + 1] / 10, 7); if (!q || q.v.larga < 3.5 || q.v.ponte) continue;
    if (out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 3.2)) continue;
    out.push({ x: q.x, z: q.z, ux: q.ux, uz: q.uz, larga: q.v.larga, tipo: X ? lista[k + 2] : 0, v: q.v }); }
  return t._strisce = out;
}
// i tratti di una via fra un incrocio e l'altro, accorciati quanto basta a non attraversare la via che incrocia
function fraGliIncroci(v, N) {
  const tagli = [];
  for (let p = 0; p < v.n; p++) { const nd = N.get(v.r[p * 2] + ',' + v.r[p * 2 + 1]); if (!nd) continue; const altri = nd.bracci.filter(b => b.v !== v && carrabile(b.v));
    if (!altri.length || (altri.length < 2 && (p === 0 || p === v.n - 1))) continue; // una via che cambia nome non è un incrocio
    tagli.push([v.cum[p], Math.max(2.5, Math.max(...altri.map(b => b.v.larga / 2)) + 1)]); }
  const out = []; let da = 0;
  for (const [d, r] of tagli) { if (d - r > da + 2) out.push([da, d - r]); da = Math.max(da, d + r); }
  if (v.lungo > da + 2) out.push([da, v.lungo]); return out;
}
// gli stalli di sosta: un rettangolo attorno a ogni auto ferma, e quelli vuoti fra un'auto e l'altra della stessa fila. Ne escono segmenti (x1, z1, x2, z2).
function stalliDi(chiave, V, ox, oz) {
  const m = ricordi.get(chiave); if (!m) return null; if (m.stalli) return m.stalli;
  const A = m.auto, S = [], PASSO = 5.3;
  for (let o = 0; o < A.length; o += 5) { const x = A[o] - ox, z = A[o + 2] - oz, a = A[o + 3], hx = Math.cos(a), hz = -Math.sin(a), rx = -hz, rz = hx; // (hx, hz): il muso; (rx, rz): verso il marciapiede
    let passi = 1, verso = 1; const n = o + 5; // quanti stalli fino alla prossima auto della stessa fila (vuoti compresi)
    if (n < A.length && Math.abs(A[n + 3] - a) < 0.02) { const dx = A[n] - A[o], dz = A[n + 2] - A[o + 2], lungo = dx * hx + dz * hz, fuori = Math.abs(dx * rx + dz * rz), q = Math.round(Math.abs(lungo) / PASSO); if (fuori < 0.4 && q >= 1 && q <= 7 && Math.abs(Math.abs(lungo) - q * PASSO) < 0.5) { passi = q; verso = lungo > 0 ? 1 : -1; } }
    let propria = null, scarto = 0.7; for (const v of V) { if (!carrabile(v)) continue; const q = viaPiuVicina([v], x, z, v.larga / 2 + 1, () => true); if (!q || Math.abs(q.ux * hx + q.uz * hz) < 0.9) continue; const e = Math.abs(q.dist - (v.larga / 2 - 1.05)); if (e < scarto) { scarto = e; propria = v; } }
    for (let q = 0; q < passi; q++) { const cx = x + hx * q * PASSO * verso, cz = z + hz * q * PASSO * verso; if (q && inCarreggiata(V, cx, cz, propria, 0.3)) continue;
      S.push(cx - hx * 2.65 - rx * 1.05, cz - hz * 2.65 - rz * 1.05, cx + hx * 2.65 - rx * 1.05, cz + hz * 2.65 - rz * 1.05); // la riga verso la carreggiata
      for (const e of [-2.65, 2.65]) S.push(cx + hx * e - rx * 1.05, cz + hz * e - rz * 1.05, cx + hx * e + rx * 0.95, cz + hz * e + rz * 0.95); } }
  return m.stalli = new Float32Array(S);
}

// ======================================================================================================================
// 1. LA SEGNALETICA SUL SUOLO
// c: la tela (in punti), s: punti per decimetro. Sotto i 1024 punti per tessera non si disegna nulla: i segni sparirebbero.
// ======================================================================================================================
export function segnaletica(c, t, s, px, ox, oz, centro, ASFALTO) {
  if (px < 1024) return;
  c.save();
  try {
    const fine = px >= 2048, k = s * 10, minimo = 1.12 / k, largo = m => Math.max(m, minimo), LATO = px / k; // k: punti per metro
    const V = vieDi(t), N = nodiDi(t, V);
    c.scale(k, k); c.lineCap = 'butt'; c.lineJoin = 'round';
    const BIANCO = 'rgba(238,236,228,.86)', CONSUMATO = 'rgba(232,230,222,.62)', GIALLO = 'rgba(226,182,58,.86)', BLU = 'rgba(84,122,184,.6)';
    const traccia = pts => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let q = 1; q < pts.length; q++) c.lineTo(pts[q][0], pts[q][1]); };
    const riga = (v, d0, d1, off, spessore, colore, tratteggio) => { const pts = tratto(v, d0, d1, off); if (pts.length < 2) return; traccia(pts); c.lineWidth = spessore; c.strokeStyle = colore; c.setLineDash(tratteggio ?? []); c.stroke(); };
    const semeDi = v => (Math.imul(ox * 10 + v.r[0], 73856093) ^ Math.imul(oz * 10 + v.r[1], 19349663) ^ Math.imul(v.n, 83492791)) >>> 0;
    const tocca = v => v.x1 > -8 && v.x0 < LATO + 8 && v.z1 > -8 && v.z0 < LATO + 8;
    const asfaltata = v => carrabile(v) && !(v.segni & 32) && (v.cl <= 1 || !centro || !!(v.segni & 1024));
    const scritta = (testo, x, z, mx, mz, alta, colore) => { c.save(); c.translate(x, z); c.rotate(Math.atan2(mx, -mz)); c.scale(1, 1.7); c.font = `700 ${alta.toFixed(2)}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = colore; c.fillText(testo, 0, 0); c.restore(); };
    const bici = (x, z, ux, uz) => { c.save(); c.translate(x, z); c.rotate(Math.atan2(uz, ux)); c.strokeStyle = BIANCO; c.lineWidth = largo(0.1) * 0.9; c.setLineDash([]);
      c.beginPath(); c.arc(-0.52, 0, 0.3, 0, 6.2832); c.moveTo(0.82, 0); c.arc(0.52, 0, 0.3, 0, 6.2832); c.moveTo(-0.52, 0); c.lineTo(0.05, 0); c.lineTo(0.52, 0); c.moveTo(0.05, 0); c.lineTo(0.3, -0.42); c.stroke(); c.restore(); };

    // ---- le ciclabili: un nastro d'asfalto fino, i margini bianchi e, ogni tanto, il simbolo della bicicletta
    for (const v of V) { if (!(v.segni & 8) || v.cl !== 4 || !tocca(v) || v.lungo < 6) continue;
      riga(v, 0, v.lungo, 0, Math.max(v.larga, 1.8), '#908e8b'); riga(v, 0, v.lungo, v.larga / 2 - 0.12, largo(0.12), CONSUMATO); riga(v, 0, v.lungo, -v.larga / 2 + 0.12, largo(0.12), CONSUMATO);
      if (fine && v.larga >= 2.1) riga(v, 0, v.lungo, 0, largo(0.1), CONSUMATO, [1.5, 2.5]); }

    // ---- rappezzi e chiazze: l'asfalto non è mai tutto dello stesso grigio
    for (const v of V) { if (!asfaltata(v) || !tocca(v)) continue; const rnd = sparso(semeDi(v));
      for (let d = rnd() * 30; d < v.lungo; ) { const lungo = 2 + rnd() * 8, larghezza = 0.7 + rnd() * 1.5, off = (rnd() - 0.5) * Math.max(0, v.larga - larghezza - 0.5), scuro = rnd() < 0.62, forza = 0.07 + rnd() * 0.1, trincea = rnd() < 0.18;
        if (fine || lungo * larghezza > 9) { if (trincea) riga(v, d, d + 12 + lungo * 3, off, 0.75, `rgba(46,45,46,${(forza + 0.03).toFixed(2)})`); else riga(v, d, d + lungo, off, larghezza, scuro ? `rgba(44,43,45,${forza.toFixed(2)})` : `rgba(196,193,188,${(forza * 0.8).toFixed(2)})`); }
        d += lungo + 10 + rnd() * 46; } }

    // ---- le vie di pietra del centro: le due guide di lastre per le ruote dei carri, i corsi di traverso, la cunetta lungo i muri
    for (const v of V) { const pedonale = v.cl === 3 && v.larga >= 3, carraia = v.cl === 2 && !(v.segni & 1280) && v.larga >= 3.2;
      if ((!pedonale && !carraia) || !centro || !tocca(v) || v.lungo < 5) continue;
      const passo = pedonale ? Math.min(1.5, v.larga * 0.2) : 0.82;
      for (const lato of [1, -1]) { riga(v, 0, v.lungo, lato * passo, 0.62, 'rgba(208,206,202,.78)'); if (fine) riga(v, 0, v.lungo, lato * passo, 0.62, 'rgba(84,80,74,.4)', [0.2, 1.5]); }
      if (fine) { for (const lato of [1, -1]) riga(v, 0, v.lungo, lato * (v.larga / 2 - 0.2), 0.22, 'rgba(104,96,86,.2)');
        if (pedonale) for (let d = 3; d < v.lungo; d += 7.5) { const p = puntoSu(v, d), m = v.larga / 2 - 0.1; c.beginPath(); c.moveTo(p[0] + p[3] * m, p[1] - p[2] * m); c.lineTo(p[0] - p[3] * m, p[1] + p[2] * m); c.lineWidth = 0.3; c.strokeStyle = 'rgba(208,206,202,.6)'; c.setLineDash([]); c.stroke(); } } }

    // ---- mezzeria, corsie e margini sulle vie asfaltate
    for (const v of V) { if (!asfaltata(v) || !tocca(v) || v.larga < 5.6) continue;
      const unico = !!(v.segni & 1), corsie = v.corsie || (unico ? (v.larga >= 7.5 ? 2 : 1) : (v.larga >= 12.5 ? 4 : 2)), principale = v.cl <= 1 || v.larga >= 7.5;
      if (!principale && v.larga < 6.6) continue;
      for (const [d0, d1] of fraGliIncroci(v, N)) {
        if (!unico) { if (corsie >= 4) { riga(v, d0, d1, 0.16, largo(0.12), BIANCO); riga(v, d0, d1, -0.16, largo(0.12), BIANCO); for (const lato of [1, -1]) riga(v, d0, d1, lato * v.larga / 4, largo(0.12), CONSUMATO, [3, 4.5]); }
          else if (principale && d1 - d0 < 26) riga(v, d0, d1, 0, largo(0.13), BIANCO); else riga(v, d0, d1, 0, largo(0.13), principale ? BIANCO : CONSUMATO, [3, 3]); }
        else for (let q = 1; q < corsie; q++) riga(v, d0, d1, -v.larga / 2 + q * v.larga / corsie, largo(0.12), CONSUMATO, [3, 4.5]);
        if (fine && principale) for (const lato of [1, -1]) riga(v, d0, d1, lato * (v.larga / 2 - 0.28), largo(0.12), CONSUMATO);
        if (v.segni & 16) for (const lato of unico ? [1] : [1, -1]) { riga(v, d0, d1, lato * (v.larga / 2 - 1.55), largo(0.3), GIALLO); riga(v, d0, d1, lato * (v.larga / 2 - 1.78), largo(0.12), BIANCO); } } }

    // ---- gli stalli di sosta, dove stanno le auto ferme: blu in centro, bianchi fuori
    const stalli = fine ? stalliDi(ox + '_' + oz, V, ox, oz) : null;
    if (stalli?.length) { c.strokeStyle = centro ? BLU : BIANCO; c.lineWidth = largo(0.13); c.setLineDash([]); c.beginPath();
      for (let o = 0; o < stalli.length; o += 4) { c.moveTo(stalli[o], stalli[o + 1]); c.lineTo(stalli[o + 2], stalli[o + 3]); }
      c.stroke(); }

    // ---- le fermate dell'autobus: il riquadro giallo lungo il marciapiede
    const O = t.x?.o ?? [];
    for (let q = 0; q + 3 < O.length; q += 4) { if (O[q + 2] !== 4) continue; const f = viaPiuVicina(V, O[q] / 10, O[q + 1] / 10, 13, v => carrabile(v) && v.larga >= 5.5); if (!f || !asfaltata(f.v)) continue;
      const lato = f.lato, e = f.v.larga / 2 - 0.2, i = f.v.larga / 2 - 2.7, d0 = f.d - 7, d1 = f.d + 7; if (i < -0.4) continue;
      const fuori = tratto(f.v, d0, d1, lato * e), dentro = tratto(f.v, d0, d1, lato * i).reverse(); if (fuori.length < 2 || dentro.length < 2) continue;
      traccia([...fuori, ...dentro, fuori[0]]); c.lineWidth = largo(0.14); c.strokeStyle = GIALLO; c.setLineDash(fine ? [1, 0.5] : []); c.stroke();
      if (fine) { const p = puntoSu(f.v, f.d); scritta('BUS', p[0] - p[3] * lato * (e + i) / 2, p[1] + p[2] * lato * (e + i) / 2, p[2] * lato, p[3] * lato, 1.5, GIALLO); } }

    // ---- le strisce pedonali: prima un rettangolo del colore della via, che cancella la mezzeria, poi le strisce
    for (const z of strisceDi(t, V)) { if (z.x < -6 || z.z < -6 || z.x > LATO + 6 || z.z > LATO + 6) continue;
      const passo = fine ? 1 : 1.6, n = Math.max(2, Math.round(z.larga / passo)), p = z.larga / n;
      c.save(); c.translate(z.x, z.z); c.rotate(Math.atan2(z.uz, z.ux));
      if (asfaltata(z.v)) { c.fillStyle = ASFALTO[z.v.cl]; c.fillRect(-1.9, -z.larga / 2, 3.8, z.larga); }
      c.fillStyle = 'rgba(242,240,232,.9)'; for (let q = 0; q < n; q++) c.fillRect(-1.5, -z.larga / 2 + (q + 0.25) * p, 3, p * 0.5);
      c.restore(); }

    // ---- le linee d'arresto: piene al semaforo e allo stop (con la scritta), a tratti alla precedenza
    for (const a of arrestiDi(t, V, N, ox, oz)) { if (!asfaltata(a.v) && a.tipo) continue;
      const rx = -a.mz, rz = a.mx, da = a.unico ? -a.larga / 2 + 0.25 : 0.1, al = a.larga / 2 - 0.25, ix = a.x - a.mx * (a.tipo ? 0.4 : 0.2), iz = a.z - a.mz * (a.tipo ? 0.4 : 0.2);
      c.beginPath(); c.moveTo(ix + rx * da, iz + rz * da); c.lineTo(ix + rx * al, iz + rz * al); c.lineWidth = largo(0.5); c.strokeStyle = BIANCO; c.setLineDash(a.tipo === 2 ? [0.5, 0.35] : []); c.stroke();
      if (fine && a.tipo === 1) scritta('STOP', a.x - a.mx * 3.2 + rx * (da + al) / 2, a.z - a.mz * 3.2 + rz * (da + al) / 2, a.mx, a.mz, 1.25, BIANCO); }
    c.setLineDash([]);

    // ---- tombini e caditoie: un chiusino ogni tanto in mezzo alla corsia, le griglie lungo il cordolo
    if (fine) for (const v of V) { if (!carrabile(v) || !tocca(v) || v.larga < 3.2) continue; const rnd = sparso(semeDi(v) ^ 0x5bd1e995);
      c.fillStyle = 'rgba(48,46,44,.72)';
      for (let d = 4 + rnd() * 30; d < v.lungo; d += 26 + rnd() * 34) { const p = puntoSu(v, d), off = (rnd() < 0.5 ? 1 : -1) * v.larga * (0.12 + rnd() * 0.14), x = p[0] - p[3] * off, z = p[1] + p[2] * off;
        if (rnd() < 0.7) { c.beginPath(); c.arc(x, z, 0.34, 0, 6.2832); c.fill(); } else c.fillRect(x - 0.3, z - 0.3, 0.6, 0.6); }
      if (v.larga >= 4.5) for (let d = 3 + rnd() * 20; d < v.lungo; d += 21 + rnd() * 12) { const p = puntoSu(v, d), lato = rnd() < 0.5 ? 1 : -1, off = lato * (v.larga / 2 - 0.3), x = p[0] - p[3] * off, z = p[1] + p[2] * off;
        c.save(); c.translate(x, z); c.rotate(Math.atan2(p[3], p[2])); c.fillStyle = 'rgba(38,36,35,.72)'; c.fillRect(-0.28, -0.2, 0.56, 0.4); c.fillStyle = 'rgba(40,38,36,.12)'; c.fillRect(-1.6, -0.3, 3.2, 0.55); c.restore(); } }

    // ---- i simboli delle ciclabili (per ultimi: stanno sopra tutto)
    if (fine) for (const v of V) { const pista = (v.segni & 8) && v.cl === 4, corsia = (v.segni & 16) && asfaltata(v); if ((!pista && !corsia) || !tocca(v) || v.lungo < 14) continue;
      for (let d = 7; d < v.lungo - 4; d += pista ? 38 : 55) { const p = puntoSu(v, d), off = pista ? 0 : v.larga / 2 - 0.8; bici(p[0] - p[3] * off, p[1] + p[2] * off, p[2], p[3]); } }
  } catch (e) { console.warn('segnaletica:', e); }
  c.restore();
}

// ======================================================================================================================
// 2. CIÒ CHE STA IN PIEDI LUNGO LE VIE
// ======================================================================================================================
// L'atlante dei segnali (lo disegna strada.js): 8 colonne per 4 righe. Qui solo i numeri delle celle; l'ultima è tutta bianca, per i solidi.
export const CELLE = { accesso: 0, unico: 1, precedenza: 2, stop: 3, ztl: 4, pedonale: 5, sosta: 6, parcheggio: 7, strisce: 8, fermata: 9, trenta: 10, ciclabile: 11, tricolore: 16, europa: 17, citta: 18, bianco: 31 };
const uvCella = k => { const cx = k % 8, cy = Math.floor(k / 8); return [(cx + 0.012) / 8, (cy + 0.012) / 4, (cx + 0.988) / 8, (cy + 0.988) / 4]; };
const UB = (CELLE.bianco % 8 + 0.5) / 8, VB = (Math.floor(CELLE.bianco / 8) + 0.5) / 4;
export const TARGHE = { colonne: 4, larga: 256, alta: 72, EDICOLA: 65535 }; // la tela delle targhe, una per tessera: la disegna strada.js quando la tessera è vicina

// I pezzi: triangoli colorati per vertice, con un'immagine dove serve (segnali e bandiere). Il canale «extra» dice al materiale che cosa fare:
//   x luce: 1 il vetro di una lanterna · 2, 3, 4 rosso, giallo e verde del semaforo · 5, 6 rosso e verde dei pedoni · 8 un pannello illuminato
//   y fase del semaforo (da 0 a 1) · z 1 = il dorso grigio di un segnale · w quanto sventola (le bandiere)
const UNO = [1, 1, 1];
class Pezzi {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.e = []; this.i = []; this.v = 0; }
  vert(x, y, z, nx, ny, nz, c, luce = 0, fase = 0, u = UB, v = VB, retro = 0, onda = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.uv.push(u, v); this.e.push(luce, fase, retro, onda); return this.v++; }
  quad(A, B, C, D, c, luce = 0, fase = 0) { // quattro punti in senso antiorario per chi guarda da fuori
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = this.v; for (const P of [A, B, C, D]) this.vert(P[0], P[1], P[2], nx, ny, nz, c, luce, fase); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  // una scatola nel riquadro F = { x, y, z, ux, uz }: «a» lungo (ux, uz), «h» in alto, «b» lungo (-uz, ux)
  scatola(F, a0, a1, h0, h1, b0, b1, c, luce = 0, fase = 0) {
    const P = (a, h, b) => [F.x + a * F.ux - b * F.uz, F.y + h, F.z + a * F.uz + b * F.ux];
    this.quad(P(a1, h0, b1), P(a1, h0, b0), P(a1, h1, b0), P(a1, h1, b1), c, luce, fase); this.quad(P(a0, h0, b0), P(a0, h0, b1), P(a0, h1, b1), P(a0, h1, b0), c, luce, fase);
    this.quad(P(a0, h0, b1), P(a1, h0, b1), P(a1, h1, b1), P(a0, h1, b1), c, luce, fase); this.quad(P(a1, h0, b0), P(a0, h0, b0), P(a0, h1, b0), P(a1, h1, b0), c, luce, fase);
    this.quad(P(a0, h1, b1), P(a1, h1, b1), P(a1, h1, b0), P(a0, h1, b0), c, luce, fase); this.quad(P(a0, h0, b0), P(a1, h0, b0), P(a1, h0, b1), P(a0, h0, b1), c, luce, fase); }
  // un tubo (o un tronco di cono) fra due punti, a n lati; U orienta il primo spigolo
  tubo(P0, P1, r0, r1, n, c, luce = 0, fase = 0, tappo = false, U = null) {
    let wx = P1[0] - P0[0], wy = P1[1] - P0[1], wz = P1[2] - P0[2]; const L = Math.hypot(wx, wy, wz) || 1; wx /= L; wy /= L; wz /= L;
    let ux, uy, uz; if (U) [ux, uy, uz] = U; else if (Math.abs(wy) > 0.9) { ux = 1; uy = 0; uz = 0; } else { ux = -wz; uy = 0; uz = wx; }
    const d = ux * wx + uy * wy + uz * wz; ux -= d * wx; uy -= d * wy; uz -= d * wz; const lu = Math.hypot(ux, uy, uz) || 1; ux /= lu; uy /= lu; uz /= lu;
    const vx = wy * uz - wz * uy, vy = wz * ux - wx * uz, vz = wx * uy - wy * ux, k = this.v, pend = (r0 - r1) / L;
    for (let j = 0; j <= n; j++) { const t = j / n * 6.2832, cs = Math.cos(t), sn = Math.sin(t), rx = cs * ux + sn * vx, ry = cs * uy + sn * vy, rz = cs * uz + sn * vz;
      let nx = rx + wx * pend, ny = ry + wy * pend, nz = rz + wz * pend; const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
      this.vert(P0[0] + rx * r0, P0[1] + ry * r0, P0[2] + rz * r0, nx, ny, nz, c, luce, fase); this.vert(P1[0] + rx * r1, P1[1] + ry * r1, P1[2] + rz * r1, nx, ny, nz, c, luce, fase); }
    for (let j = 0; j < n; j++) { const a = k + j * 2, b = a + 2; this.i.push(a, b, b + 1, a, b + 1, a + 1); }
    if (tappo) { const q = this.vert(P1[0], P1[1], P1[2], wx, wy, wz, c, luce, fase);
      for (let j = 0; j <= n; j++) { const t = j / n * 6.2832, cs = Math.cos(t), sn = Math.sin(t); this.vert(P1[0] + (cs * ux + sn * vx) * r1, P1[1] + (cs * uy + sn * vy) * r1, P1[2] + (cs * uz + sn * vz) * r1, wx, wy, wz, c, luce, fase); }
      for (let j = 0; j < n; j++) this.i.push(q, q + 1 + j, q + 2 + j); } }
  disco(C, N, U, r, n, c, luce = 0, fase = 0) { // un disco pieno che guarda verso N
    const vx = N[1] * U[2] - N[2] * U[1], vy = N[2] * U[0] - N[0] * U[2], vz = N[0] * U[1] - N[1] * U[0], q = this.vert(C[0], C[1], C[2], N[0], N[1], N[2], c, luce, fase);
    for (let j = 0; j <= n; j++) { const t = j / n * 6.2832, cs = Math.cos(t), sn = Math.sin(t); this.vert(C[0] + (cs * U[0] + sn * vx) * r, C[1] + (cs * U[1] + sn * vy) * r, C[2] + (cs * U[2] + sn * vz) * r, N[0], N[1], N[2], c, luce, fase); }
    for (let j = 0; j < n; j++) this.i.push(q, q + 1 + j, q + 2 + j); }
  // un cartoncino con un'immagine dell'atlante. P4: alto a sinistra, alto a destra, basso a destra, basso a sinistra, per chi guarda
  carta(P4, N, u0, v0, u1, v1, retro = 0) { const o = this.v, uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    P4.forEach((P, q) => this.vert(P[0], P[1], P[2], N[0], N[1], N[2], UNO, 0, 0, uv[q][0], uv[q][1], retro, 0)); this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  // una bandiera: O l'angolo in alto dalla parte dell'asta, A il lato lungo l'asta, B il lato che sventola; due facce
  bandiera(O, A, B, cella) { const [u0, v0, u1, v1] = uvCella(cella), SEG = 7; let nx = A[1] * B[2] - A[2] * B[1], ny = A[2] * B[0] - A[0] * B[2], nz = A[0] * B[1] - A[1] * B[0]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const giro of [1, -1]) { const o = this.v;
      for (let j = 0; j <= SEG; j++) { const f = j / SEG; for (const q of [0, 1]) this.vert(O[0] + A[0] * q + B[0] * f, O[1] + A[1] * q + B[1] * f, O[2] + A[2] * q + B[2] * f, nx * giro, ny * giro, nz * giro, UNO, 0, 0, u0 + (u1 - u0) * f, v0 + (v1 - v0) * q, 0, f * giro); }
      for (let j = 0; j < SEG; j++) { const a = o + j * 2, b = a + 2; if (giro > 0) this.i.push(a, a + 1, b + 1, a, b + 1, b); else this.i.push(a, b + 1, a + 1, a, b, b + 1); } } }
  chiudi() { return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), col: new Float32Array(this.c), uv: new Float32Array(this.uv), extra: new Float32Array(this.e), ind: this.v > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) }; }
}

const ZINCO = col('#8f9498'), GHISA = col('#2b2e2d'), FERRO = col('#232524'), PALO = col('#3d4844'), NERO = col('#141514'), MARMO = col('#e6e2d6'), VETRO_L = col('#ffe9b8'), VETRO = col('#9fb0b6');
const ROSSO = col('#ff3a2f'), AMBRA = col('#ffb81f'), VERDE = col('#2fe27c'), VERDONE = col('#2c4a3b'), VERDE_SCURO = col('#22382d'), CREMA = col('#e9e2cf'), GRIGIO = col('#6a7074'), LEGNO = col('#7a5a3c'), BIANCO_F = col('#e8e8e4'), OTTONE = col('#b08d3c'), PIETRA = col('#8d8a82'), BUIO = col('#151a18');
// dove la facciata fotografata ha già le sue bandiere: (x, z) del piede a metà facciata, altezza del terrazzo, passo fra le aste. Palazzo della Loggia, fronte sulla piazza.
const ASTE_DRITTE = [[-38.98, -4.57, 10.2, 4.2]];
const RIVISTE = ['#c8402f', '#e0b83a', '#2f6fb0', '#e8e4d8', '#3a8a5c', '#d06a9a', '#30333a', '#e88a2a'].map(col), CAMPANE = ['#2f7d4c', '#2c63a6', '#d7ad2f'].map(col);

// vie: ciò che ha già messo vie() (auto, lampioni, arredi): qui i lampioni resi inutili da una lanterna si tolgono, e agli arredi si aggiungono bici, panchine e cestini censiti.
// livello: 1 solo la segnaletica a terra (telefono) · 2 tutto
export function dettagliStrada({ t, ox, oz, vie, impronte, quota, distanzaDaiMuri, lato = 400, livello = 2 }) {
  const ferme = Float32Array.from(vie.auto); ricordi.set(ox + '_' + oz, { auto: ferme }); canale?.postMessage({ chiave: ox + '_' + oz, auto: ferme });
  if (livello < 2) return null;
  try {
    const V = vieDi(t), N = nodiDi(t, V), X = t.x ?? {}, F = new Pezzi(), luci = { p: [], uv: [], i: [], v: 0 }, targhe = [], arredi = Array.from(vie.arredi);
    const conti = { semafori: 0, cartelli: 0, targhe: 0, lanterne: 0, lampioniTolti: 0, luci: 0, bandiere: 0, paletti: 0, edicole: 0, fermate: 0, pensiline: 0, fontanelle: 0, campane: 0, bici: 0, panchine: 0, cestini: 0, segnali: {} };
    const qui = (x, z) => x >= 0 && x < lato && z >= 0 && z < lato, Q = (x, z) => quota(ox + x, oz + z), libero = (x, z, m) => distanzaDaiMuri(impronte, x, z, m) >= m;
    const inCentro = (x, z) => ((ox + x - 60) / 1020) ** 2 + ((oz + z) / 880) ** 2 < 1;
    const inVia = (x, z, salvo = null) => inCarreggiata(V, x, z, salvo);

    // ---- i muri della tessera, per appendere lanterne e targhe: una griglia per trovarli in fretta
    const M = [], G = new Map(), PASSO = 25;
    impronte.forEach((q, k) => { const e = t.e[k]; if (!e) return; const h = e[0] / 10; if (e[1] || h < 2.6) return; const o = q.o; /* in coda alle sagome ci sono quelle degli edifici delle tessere accanto: non sono di questa tessera */
      for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.4) continue;
        const id = M.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], ux: dx / l, uz: dz / l, l, h, mon: !!e[4] }) - 1;
        for (let gx = Math.floor(Math.min(a[0], b[0]) / PASSO); gx <= Math.floor(Math.max(a[0], b[0]) / PASSO); gx++) for (let gz = Math.floor(Math.min(a[1], b[1]) / PASSO); gz <= Math.floor(Math.max(a[1], b[1]) / PASSO); gz++) { const key = gx + ',' + gz; let l2 = G.get(key); if (!l2) G.set(key, l2 = []); l2.push(id); } } });
    // il primo muro che un raggio incontra: { d, m, s (dove lungo il muro, da 0 a 1), nx, nz (la normale verso chi guarda) }
    const colpo = (x, z, dx, dz, max) => { let meglio = null; const x1 = x + dx * max, z1 = z + dz * max;
      for (let gx = Math.floor(Math.min(x, x1) / PASSO); gx <= Math.floor(Math.max(x, x1) / PASSO); gx++) for (let gz = Math.floor(Math.min(z, z1) / PASSO); gz <= Math.floor(Math.max(z, z1) / PASSO); gz++) for (const id of G.get(gx + ',' + gz) ?? []) { const m = M[id];
        const ex = m.bx - m.ax, ez = m.bz - m.az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
        const d = ((m.ax - x) * ez - (m.az - z) * ex) / den, s = ((m.ax - x) * dz - (m.az - z) * dx) / den;
        if (d > 0 && d <= max && s >= 0 && s <= 1 && (!meglio || d < meglio.d)) meglio = { d, m, s }; }
      if (!meglio) return null; const m = meglio.m; let nx = m.uz, nz = -m.ux; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; }
      if (nx * dx + nz * dz > -0.45) return null; meglio.nx = nx; meglio.nz = nz; return meglio; };
    // quanto muro c'è davvero a lato di un punto della facciata (per non stendere la luce oltre lo spigolo)
    const muroFinoA = (x, z, nx, nz, verso) => { for (const m of [1.9, 1.3, 0.8]) if (distanzaDaiMuri(impronte, x - nz * verso * m - nx * 0.3, z + nx * verso * m - nz * 0.3, 0.6) < 0 && distanzaDaiMuri(impronte, x - nz * verso * m + nx * 0.35, z + nx * verso * m + nz * 0.35, 0.3) > 0) return m; return 0.45; };

    // ---- le chiazze di luce: a terra sotto ogni lampada, e sul muro sotto ogni lanterna
    const chiazza = (x, z, r) => { const o = luci.v; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + a * r, pz = z + b * r; luci.p.push(ox + px, Q(px, pz) + 0.06, oz + pz); luci.uv.push(0.25 + a * 0.24, 0.5 + b * 0.48); }
      luci.i.push(o, o + 2, o + 1, o, o + 3, o + 2); luci.v += 4; conti.luci++; };
    const bagliore = (x, z, nx, nz, y0, y1) => { const o = luci.v, tx = -nz, tz = nx, px = ox + x + nx * 0.06, pz = oz + z + nz * 0.06, sin = muroFinoA(x, z, nx, nz, -1), des = muroFinoA(x, z, nx, nz, 1); // sul muro: in alto (y1) la lampada, in basso (y0) il piede
      for (const [a, y, v] of [[-sin, y1, 0.02], [des, y1, 0.02], [des, y0, 0.98], [-sin, y0, 0.98]]) { luci.p.push(px + tx * a, y, pz + tz * a); luci.uv.push(0.75 + a / 1.9 * 0.24, v); }
      luci.i.push(o, o + 1, o + 2, o, o + 2, o + 3); luci.v += 4; };

    // ---- un cartello sul suo palo: (x, z) il piede, (dx, dz) il verso in cui guarda la faccia
    const pali = [], vicinoAUnPalo = (x, z, r) => pali.some(p => Math.hypot(p[0] - x, p[1] - z) < r);
    const cartello = (x, z, dx, dz, cella, alto = 2.5, largo = 0.62, palo = 0.03) => {
      const wx = ox + x, wz = oz + z, y = Q(x, z), m = largo / 2, yc = y + alto, [u0, v0, u1, v1] = uvCella(cella), rx = dz, rz = -dx;
      if (palo) { F.tubo([wx, y - 0.15, wz], [wx, yc + m + 0.05, wz], palo, palo, 6, ZINCO, 0, 0, true); pali.push([x, z]); }
      const cx = wx + dx * (palo + 0.018), cz = wz + dz * (palo + 0.018), bx = wx + dx * (palo + 0.008), bz = wz + dz * (palo + 0.008);
      F.carta([[cx - rx * m, yc + m, cz - rz * m], [cx + rx * m, yc + m, cz + rz * m], [cx + rx * m, yc - m, cz + rz * m], [cx - rx * m, yc - m, cz - rz * m]], [dx, 0, dz], u0, v0, u1, v1, 0);
      F.carta([[bx + rx * m, yc + m, bz + rz * m], [bx - rx * m, yc + m, bz - rz * m], [bx - rx * m, yc - m, bz - rz * m], [bx + rx * m, yc - m, bz + rz * m]], [-dx, 0, -dz], u1, v0, u0, v1, 1);
      conti.cartelli++; conti.segnali[cella] = (conti.segnali[cella] ?? 0) + 1; };
    // dove piantare un palo per chi viaggia nel verso (mx, mz) passando per (x, z): a destra sul marciapiede, o contro il muro se la via è stretta; se no a sinistra
    const postoPalo = (x, z, mx, mz, v, margine = 0.45) => { for (const lato of [1, -1]) { const rx = -mz * lato, rz = mx * lato, c = colpo(x, z, rx, rz, 9);
      for (const fuori of [v.larga / 2 + margine, c ? c.d - 0.28 : 0, v.larga / 2 - 0.3]) { if (fuori < 0.9 || (c && fuori > c.d - 0.2)) continue; const px = x + rx * fuori, pz = z + rz * fuori;
        if (libero(px, pz, 0.22) && !inVia(px, pz, v) && !vicinoAUnPalo(px, pz, 1.2)) return [px, pz, lato]; } } return null; };
    const cartelloPer = (x, z, mx, mz, v, cella, alto, largo) => { const p = postoPalo(x, z, mx, mz, v); if (!p || !qui(p[0], p[1])) return false; cartello(p[0], p[1], -mx, -mz, cella, alto, largo); return true; };

    // ---- la lanterna a mensola: la piastra sul muro, il braccio col puntello, la lanterna appesa
    const lanterna = (x, z, nx, nz, y, yTerra) => { const R = { x: ox + x, y, z: oz + z, ux: nx, uz: nz }, P = (a, h, b = 0) => [R.x + a * nx - b * nz, y + h, R.z + a * nz + b * nx], d = Math.SQRT1_2, U = [(nx - nz) * d, 0, (nz + nx) * d];
      F.scatola(R, 0, 0.03, -0.3, 0.26, -0.055, 0.055, FERRO); F.tubo(P(0.02, 0.18), P(0.8, 0.3), 0.022, 0.018, 5, FERRO); F.tubo(P(0.02, -0.24), P(0.5, 0.25), 0.016, 0.014, 4, FERRO); F.tubo(P(0.8, 0.3), P(0.8, 0.1), 0.012, 0.012, 4, FERRO);
      F.tubo(P(0.8, 0.02), P(0.8, 0.17), 0.21, 0.03, 4, FERRO, 0, 0, false, U); F.tubo(P(0.8, -0.36), P(0.8, 0.02), 0.085, 0.15, 4, VETRO_L, 1, 0, false, U); F.tubo(P(0.8, -0.4), P(0.8, -0.36), 0.05, 0.095, 4, FERRO, 0, 0, false, U);
      chiazza(x + nx * 0.8, z + nz * 0.8, 4.6); bagliore(x, z, nx, nz, yTerra + 0.1, y + 0.2); conti.lanterne++; };

    // ---- il semaforo: palo, lanterna a tre luci verso chi arriva, lanterna dei pedoni verso la strada; sulle vie larghe anche lo sbraccio
    const lampade = (R, a, h, b, fase) => { const P = (p, q, r) => [R.x + p * R.ux - r * R.uz, R.y + q, R.z + p * R.uz + r * R.ux], Nn = [R.ux, 0, R.uz], Uu = [-R.uz, 0, R.ux];
      F.scatola(R, a, a + 0.24, h, h + 0.98, b - 0.17, b + 0.17, NERO);
      for (const [c, g, dh] of [[ROSSO, 2, 0.8], [AMBRA, 3, 0.49], [VERDE, 4, 0.18]]) { F.disco(P(a + 0.245, h + dh, b), Nn, Uu, 0.105, 8, c, g, fase); F.scatola(R, a + 0.24, a + 0.37, h + dh + 0.11, h + dh + 0.13, b - 0.13, b + 0.13, NERO); } };
    const semaforo = a => { const rx = -a.mz, rz = a.mx; let fuori = a.larga / 2 + 0.55, x = a.x + rx * fuori, z = a.z + rz * fuori;
      if (!libero(x, z, 0.3) || inVia(x, z, a.v)) { const c = colpo(a.x, a.z, rx, rz, 9); fuori = c ? c.d - 0.35 : a.larga / 2 - 0.3; if (fuori < 1.2) return; x = a.x + rx * fuori; z = a.z + rz * fuori; if (!libero(x, z, 0.2)) return; }
      if (!qui(x, z) || vicinoAUnPalo(x, z, 0.8)) return;
      const R = { x: ox + x, y: Q(x, z), z: oz + z, ux: -a.mx, uz: -a.mz }, P = (p, q, r) => [R.x + p * R.ux - r * R.uz, R.y + q, R.z + p * R.uz + r * R.ux], alto = a.larga >= 9;
      F.tubo(P(0, -0.15, 0), P(0, 0.6, 0), 0.085, 0.07, 6, PALO); F.tubo(P(0, 0.6, 0), P(0, alto ? 5.9 : 3.5, 0), 0.058, 0.05, 6, PALO, 0, 0, true);
      lampade(R, 0.05, 2.5, 0, a.fase);
      F.scatola(R, -0.13, 0.13, 1.95, 2.45, 0.05, 0.25, NERO); // i pedoni: rosso sopra, verde sotto, verso la strada
      F.disco(P(0, 2.33, 0.255), [-R.uz, 0, R.ux], [R.ux, 0, R.uz], 0.085, 8, ROSSO, 5, a.fase); F.disco(P(0, 2.08, 0.255), [-R.uz, 0, R.ux], [R.ux, 0, R.uz], 0.085, 8, VERDE, 6, a.fase);
      if (alto) { const sb = Math.min(6.5, a.unico ? fuori : fuori - a.larga / 4); F.tubo(P(0, 5.75, 0), P(0, 5.82, sb), 0.05, 0.04, 5, PALO); F.tubo(P(0, 4.6, 0), P(0, 5.75, 1.3), 0.03, 0.03, 4, PALO); lampade(R, 0.02, 4.75, sb, a.fase); }
      pali.push([x, z]); conti.semafori++; };

    // ---- paletti e catene
    const paletto = (x, z) => { const wx = ox + x, wz = oz + z, y = Q(x, z); F.tubo([wx, y - 0.1, wz], [wx, y + 0.9, wz], 0.055, 0.045, 6, GHISA); F.tubo([wx, y + 0.9, wz], [wx, y + 1.02, wz], 0.07, 0.02, 6, GHISA, 0, 0, true); conti.paletti++; return [wx, y + 0.8, wz]; };
    const catena = (A, B) => { const SEG = 4; let prima = A; for (let j = 1; j <= SEG; j++) { const f = j / SEG, p = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f - 0.2 * Math.sin(Math.PI * f), A[2] + (B[2] - A[2]) * f]; F.tubo(prima, p, 0.016, 0.016, 3, GHISA); prima = p; } };

    const arresti = arrestiDi(t, V, N, ox, oz), strisce = strisceDi(t, V);
    for (const a of arresti) if (a.tipo === 0) semaforo(a);
    for (const a of arresti) if (a.tipo) cartelloPer(a.x - a.mx * 0.3, a.z - a.mz * 0.3, a.mx, a.mz, a.v, a.tipo === 1 ? CELLE.stop : CELLE.precedenza, 2.45, a.tipo === 1 ? 0.7 : 0.8);

    // ---- agli incroci: ingressi della zona a traffico limitato e delle aree pedonali, sensi unici, precedenze, targhe coi nomi
    const targheMesse = [], L10 = lato * 10;
    for (const nd of N.values()) { if (nd.x < 0 || nd.x >= L10 || nd.z < 0 || nd.z >= L10 || nd.bracci.length < 2) continue;
      const B = nd.bracci, ca = B.filter(b => carrabile(b.v)), x = nd.x / 10, z = nd.z / 10, aperti = ca.filter(b => !(b.v.segni & 4) && !(b.v.segni & 512)), nomi = new Set(B.map(b => b.v.nome).filter(Boolean));
      const maggiori = ca.filter(b => b.v.cl <= 1), conSegnale = arresti.some(a => Math.hypot(a.x - x, a.z - z) < 22);
      for (const b of B) { const v = b.v, limitata = v.cl <= 2 && (v.segni & 4) && !(v.segni & 256), pedonale = v.cl === 3;
        if ((limitata || pedonale) && b.resta > 8 && aperti.some(c => c.v !== v && c.v.cl <= 2)) cartelloPer(x + b.ux * 4.5, z + b.uz * 4.5, b.ux, b.uz, v, pedonale ? CELLE.pedonale : CELLE.ztl, 2.75, 1.05);
        else if (carrabile(v) && (v.segni & 1) && !(v.segni & 128) && ca.length >= 3 && b.resta > 8) { const siEntra = versi(v).includes(b.dir);
          if (!siEntra) cartelloPer(x + b.ux * 3.6, z + b.uz * 3.6, b.ux, b.uz, v, CELLE.accesso); else if (caso2(nd.x + ox * 10, nd.z + oz * 10 + b.dir) < 0.55) cartelloPer(x + b.ux * 6.5, z + b.uz * 6.5, b.ux, b.uz, v, CELLE.unico); }
        // la via minore che sbocca su una maggiore, dove la mappa non segna né stop né semaforo
        if (carrabile(v) && v.cl === 2 && maggiori.length >= 2 && !conSegnale && b.resta > 10 && versi(v).includes(-b.dir)) { const rit = Math.max(...maggiori.map(c => c.v.larga / 2)) + 2.2; cartelloPer(x + b.ux * rit, z + b.uz * rit, -b.ux, -b.uz, v, CELLE.precedenza, 2.45, 0.8); }
        // la targa col nome della via, sul muro d'angolo
        if (v.nome && v.cl <= 3 && (B.length >= 3 || nomi.size >= 2) && !targheMesse.some(q => q[2] === v.nome && Math.hypot(q[0] - x, q[1] - z) < 26)) {
          cerca: for (const d of [5, 7.5, 3.4, 10, 13]) { if (d > b.resta - 1) continue; const px = x + b.ux * d, pz = z + b.uz * d;
            for (const lato of [1, -1]) { const c = colpo(px, pz, -b.uz * lato, b.ux * lato, 8.5); if (!c || c.m.mon || c.d < 1 || c.m.h < 4.6 || c.s * c.m.l < 0.8 || (1 - c.s) * c.m.l < 0.8) continue;
              const hx = px - b.uz * lato * c.d, hz = pz + b.ux * lato * c.d; if (!qui(hx, hz)) continue;
              targhe.push({ x: hx, z: hz, nx: c.nx, nz: c.nz, y: Q(hx, hz) + Math.min(3.7, c.m.h - 0.7), nome: v.nome }); targheMesse.push([x, z, v.nome]); break cerca; } } } } }

    // ---- alle strisce: il segnale blu sulle vie maggiori, e ogni tanto paletti con la catena lungo il cordolo
    for (const s of strisce) { if (!qui(s.x, s.z)) continue;
      if (s.v.cl <= 1 && s.tipo !== 1) for (const verso of versi(s.v)) cartelloPer(s.x - s.ux * verso * 2.3, s.z - s.uz * verso * 2.3, s.ux * verso, s.uz * verso, s.v, CELLE.strisce, 2.5, 0.62);
      if (s.larga >= 5.5 && caso2(Math.round((ox + s.x) * 3), Math.round((oz + s.z) * 3)) < 0.3) for (const lato of [1, -1]) for (const verso of [1, -1]) { const pt = [];
        for (let q = 0; q < 3; q++) { const u = verso * (2.5 + q * 1.7), w = lato * (s.larga / 2 + 0.38), px = s.x + s.ux * u - s.uz * w, pz = s.z + s.uz * u + s.ux * w; if (!libero(px, pz, 0.3) || inVia(px, pz, s.v) || vicinoAUnPalo(px, pz, 0.5)) break; pt.push([px, pz]); }
        if (pt.length === 3) { const cime = pt.map(p => paletto(p[0], p[1])); catena(cime[0], cime[1]); catena(cime[1], cime[2]); } } }

    // ---- il segnale di parcheggio accanto a qualche fila di auto in sosta
    for (let o = 0; o < vie.auto.length; o += 5) { const x = vie.auto[o] - ox, z = vie.auto[o + 2] - oz, a = vie.auto[o + 3]; if (caso2(Math.round(vie.auto[o] * 2), Math.round(vie.auto[o + 2] * 2)) > 0.11) continue;
      const hx = Math.cos(a), hz = -Math.sin(a), px = x - hz * 1.5 + hx * 2.65, pz = z + hx * 1.5 + hz * 2.65; if (qui(px, pz) && libero(px, pz, 0.3) && !inVia(px, pz) && !vicinoAUnPalo(px, pz, 6)) cartello(px, pz, -hx, -hz, CELLE.parcheggio, 2.5, 0.6); }

    // ---- le lanterne a muro nelle vie strette del centro, al posto dei pali
    const lanterne = [];
    for (const v of V) { if (v.cl > 3 || v.ponte || (v.segni & 512) || v.lungo < 12 || ((v.segni & 256) && !v.nome)) continue;
      const seme = caso2(ox * 10 + v.r[0], oz * 10 + v.r[1]);
      for (let d = 4 + seme * 12, q = seme < 0.5 ? 0 : 1; d < v.lungo - 2; d += 21, q++) { const p = puntoSu(v, d); if (!qui(p[0], p[1]) || !inCentro(p[0], p[1])) continue;
        for (const lato of q % 2 ? [1, -1] : [-1, 1]) { const c = colpo(p[0], p[1], -p[3] * lato, p[2] * lato, 5.4); if (!c || c.m.mon || c.d < 1.2 || c.m.h < 4.4 || c.s * c.m.l < 0.5 || (1 - c.s) * c.m.l < 0.5) continue;
          const x = p[0] - p[3] * lato * c.d, z = p[1] + p[2] * lato * c.d; if (lanterne.some(l => Math.hypot(l[0] - x, l[1] - z) < 11)) continue;
          const yT = Q(x, z); lanterna(x, z, c.nx, c.nz, yT + Math.min(4.3, c.m.h - 0.8), yT); lanterne.push([x, z]); break; } } }
    // i pali che una lanterna rende inutili si tolgono; sotto quelli che restano, la chiazza di luce
    const pl = vie.lampioni, tenuti = [];
    for (let o = 0; o < pl.length; o += 4) { const x = pl[o] - ox, z = pl[o + 2] - oz; if (lanterne.some(l => Math.hypot(l[0] - x, l[1] - z) < 12)) { conti.lampioniTolti++; continue; }
      tenuti.push(pl[o], pl[o + 1], pl[o + 2], pl[o + 3]); chiazza(x + Math.cos(pl[o + 3]) * 0.66, z - Math.sin(pl[o + 3]) * 0.66, 5.6); }
    vie.lampioni = new Float32Array(tenuti);

    // ---- le bandiere dei palazzi pubblici: tre aste sulla facciata (europea, tricolore, città, da sinistra a destra per chi guarda), il telo preso un poco dal vento.
    // Di solito inclinate a metà facciata; dove la fotografia della facciata mostra già le sue (ASTE_DRITTE), aste dritte nello stesso punto, a coprirle.
    const B3 = X.b ?? [];
    for (let k = 0; k + 2 < B3.length; k += 3) { const x = B3[k] / 10, z = B3[k + 1] / 10; if (!qui(x, z)) continue; let meglio = null;
      for (const m of M) { const f = stretto(((x - m.ax) * m.ux + (z - m.az) * m.uz) / m.l, 0, 1), px = m.ax + m.ux * m.l * f, pz = m.az + m.uz * m.l * f, d = Math.hypot(x - px, z - pz); if (d < 14 && (!meglio || d < meglio.d)) meglio = { d, m, px, pz }; }
      if (!meglio) continue; const m = meglio.m; let nx = m.uz, nz = -m.ux; if (distanzaDaiMuri(impronte, meglio.px + nx * 0.6, meglio.pz + nz * 0.6, 1) < 0) { nx = -nx; nz = -nz; }
      const sx = -nz, sz = nx, dritta = ASTE_DRITTE.find(a => Math.hypot(ox + meglio.px - a[0], oz + meglio.pz - a[1]) < 4), yT = Q(meglio.px, meglio.pz), passo = dritta ? dritta[3] : 1.9; // (sx, sz): la sinistra di chi guarda la facciata
      [CELLE.europa, CELLE.tricolore, CELLE.citta].forEach((cella, q) => { const u = (1 - q) * passo; conti.bandiere++;
        if (dritta) { const bx = ox + meglio.px + sx * u - nx * 0.4, bz = oz + meglio.pz + sz * u - nz * 0.4, y = yT + dritta[2];
          F.tubo([bx, y, bz], [bx, y + 5.5, bz], 0.04, 0.026, 6, BIANCO_F, 0, 0, true); F.bandiera([bx, y + 5.4, bz], [0, -1.4, 0], [-sx * 1.55 + nx * 0.45, -1.05, -sz * 1.55 + nz * 0.45], cella); return; }
        const y = yT + stretto(m.h * 0.5, 5.2, 9.5), bx = ox + meglio.px + sx * u, bz = oz + meglio.pz + sz * u, ax = nx * 0.82, ay = 0.57, az = nz * 0.82, L = 2.7;
        F.tubo([bx, y, bz], [bx + ax * L, y + ay * L, bz + az * L], 0.03, 0.022, 5, BIANCO_F, 0, 0, true); F.scatola({ x: bx, y, z: bz, ux: nx, uz: nz }, 0, 0.06, -0.12, 0.12, -0.08, 0.08, FERRO);
        F.bandiera([bx + ax * 2.6, y + ay * 2.6, bz + az * 2.6], [-ax * 1.25, -ay * 1.25, -az * 1.25], [-sx * 0.95 + nx * 0.1, -1.55, -sz * 0.95 + nz * 0.1], cella); }); }

    // ---- gli oggetti censiti uno per uno: panchine, cestini, rastrelliere, fermate, paletti, fontanelle, aste, campane
    const O = X.o ?? [], versoVia = (x, z) => { const q = viaPiuVicina(V, x, z, 16, v => v.cl <= 4); if (!q) return null; const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz); return d > 0.3 ? { q, fx: dx / d, fz: dz / d, d } : { q, fx: -q.uz, fz: q.ux, d }; };
    const archetto = (x, z, ux, uz) => { const wx = ox + x, wz = oz + z, y = Q(x, z), A = [wx - ux * 0.38, y - 0.05, wz - uz * 0.38], B = [wx + ux * 0.38, y - 0.05, wz + uz * 0.38]; F.tubo(A, [A[0], y + 0.82, A[2]], 0.022, 0.022, 4, ZINCO); F.tubo(B, [B[0], y + 0.82, B[2]], 0.022, 0.022, 4, ZINCO); F.tubo([A[0], y + 0.82, A[2]], [B[0], y + 0.82, B[2]], 0.022, 0.022, 4, ZINCO); };
    for (let k = 0; k + 3 < O.length; k += 4) { let x = O[k] / 10, z = O[k + 1] / 10; const genere = O[k + 2], extra = O[k + 3]; if (!qui(x, z)) continue; if (genere !== 4 && genere !== 7 && sgombro(ox + x, oz + z)) continue; const f = versoVia(x, z); // fermate e aste delle bandiere restano
      if (genere === 0) { if (!libero(x, z, 0.5) || inVia(x, z)) continue; const fx = f?.fx ?? 1, fz = f?.fz ?? 0; arredi.push(ox + x, Q(x, z), oz + z, Math.atan2(-fz, fx), 0); conti.panchine++; }
      else if (genere === 1) { if (!libero(x, z, 0.4) || inVia(x, z)) continue; arredi.push(ox + x, Q(x, z), oz + z, 0, 1); conti.cestini++; }
      else if (genere === 2 || genere === 3) { if (!libero(x, z, 0.7) || inVia(x, z)) continue; const ux = f ? f.q.ux : 1, uz = f ? f.q.uz : 0, quante = genere === 3 ? stretto(Math.round(extra / 2), 3, 6) : stretto(Math.round(extra / 3), 1, 4), rnd = sparso(Math.round((ox + x) * 10) * 7919 + Math.round((oz + z) * 10));
        for (let q = 0; q < quante; q++) { const u = (q - (quante - 1) / 2) * 0.72, px = x + ux * u, pz = z + uz * u; if (!libero(px, pz, 0.45)) continue;
          archetto(px + ux * 0.2, pz + uz * 0.2, -uz, ux);
          if (rnd() < (genere === 3 ? 0.75 : 0.65)) { arredi.push(ox + px, Q(px, pz), oz + pz, Math.atan2(ux, uz) + (rnd() - 0.5) * 0.16, 3); conti.bici++; } }
        if (genere === 3) { const px = x - ux * (quante / 2 + 0.6) * 0.72, pz = z - uz * (quante / 2 + 0.6) * 0.72; if (libero(px, pz, 0.4)) F.scatola({ x: ox + px, y: Q(px, pz), z: oz + pz, ux, uz }, -0.09, 0.09, 0, 1.9, -0.26, 0.26, GRIGIO); } }
      else if (genere === 4) { // la fermata: la palina e, dove c'è, la pensilina
        if (!f || f.q.v.cl > 2) continue; const v = f.q.v, lato = f.q.lato, mx = f.q.ux * lato, mz = f.q.uz * lato, ex = -f.q.uz * lato, ez = f.q.ux * lato, fuori = Math.max(f.q.dist, v.larga / 2 + 0.7); x = f.q.x + ex * fuori; z = f.q.z + ez * fuori; // (ex, ez): dalla via verso il marciapiede
        if (!qui(x, z) || !libero(x, z, 0.3) || inVia(x, z, v) || vicinoAUnPalo(x, z, 1.5)) continue; cartello(x, z, -mx, -mz, CELLE.fermata, 2.45, 0.56); conti.fermate++;
        const cx = x + mx * 3.4 + ex * 1.0, cz = z + mz * 3.4 + ez * 1.0;
        if ((extra & 1) && libero(cx, cz, 1.3) && libero(cx + mx * 1.6, cz + mz * 1.6, 0.8) && libero(cx - mx * 1.6, cz - mz * 1.6, 0.8) && !inVia(cx, cz)) { const R = { x: ox + cx, y: Q(cx, cz), z: oz + cz, ux: -ex, uz: -ez }; // «a» verso la strada
          F.scatola(R, -0.75, 0.85, 2.35, 2.45, -1.9, 1.9, GRIGIO); F.scatola(R, -0.72, -0.68, 0.1, 2.35, -1.85, 1.85, VETRO);
          for (const b of [-1.85, 1.85]) { F.scatola(R, -0.74, -0.66, 0, 2.35, b - 0.04, b + 0.04, GRIGIO); F.scatola(R, 0.7, 0.78, 0, 2.35, b - 0.04, b + 0.04, GRIGIO); }
          F.scatola(R, -0.6, -0.2, 0.42, 0.48, -1.2, 1.2, LEGNO); F.scatola(R, -0.66, 0.6, 0.35, 2.1, 1.8, 1.86, CREMA, 8, 0); conti.pensiline++; } }
      else if (genere === 5) { if (libero(x, z, 0.2)) paletto(x, z); }
      else if (genere === 6) { if (!libero(x, z, 0.35) || inVia(x, z)) continue; const wx = ox + x, wz = oz + z, y = Q(x, z), fx = f?.fx ?? 1, fz = f?.fz ?? 0; // la fontanella di ghisa
        F.tubo([wx, y - 0.1, wz], [wx, y + 0.18, wz], 0.2, 0.17, 8, VERDE_SCURO); F.tubo([wx, y + 0.18, wz], [wx, y + 1.02, wz], 0.13, 0.1, 8, VERDONE); F.tubo([wx, y + 1.02, wz], [wx, y + 1.2, wz], 0.14, 0.03, 8, VERDE_SCURO, 0, 0, true);
        F.tubo([wx, y + 0.78, wz], [wx + fx * 0.24, y + 0.72, wz + fz * 0.24], 0.02, 0.018, 4, OTTONE); F.tubo([wx + fx * 0.3, y - 0.05, wz + fz * 0.3], [wx + fx * 0.3, y + 0.1, wz + fz * 0.3], 0.26, 0.3, 8, PIETRA, 0, 0, true); conti.fontanelle++; }
      else if (genere === 7) { if (!libero(x, z, 0.3)) continue; const wx = ox + x, wz = oz + z, y = Q(x, z); // l'asta con la bandiera
        F.tubo([wx, y - 0.2, wz], [wx, y + 8.2, wz], 0.075, 0.04, 6, BIANCO_F, 0, 0, true); F.bandiera([wx, y + 8.1, wz], [0, -1.15, 0], [1.6, -0.12, 0.62], extra === 2 ? CELLE.citta : extra === 1 ? CELLE.europa : CELLE.tricolore); conti.bandiere++; }
      else if (genere === 8) { const ux = f ? f.q.ux : 1, uz = f ? f.q.uz : 0; // le campane della raccolta
        for (let q = 0; q < 3; q++) { const px = x + ux * (q - 1) * 1.75, pz = z + uz * (q - 1) * 1.75; if (!libero(px, pz, 0.85) || inVia(px, pz)) continue; const wx = ox + px, wz = oz + pz, y = Q(px, pz), c = CAMPANE[(q + extra) % 3];
          F.tubo([wx, y, wz], [wx, y + 0.95, wz], 0.72, 0.78, 9, c); F.tubo([wx, y + 0.95, wz], [wx, y + 1.5, wz], 0.78, 0.5, 9, c); F.tubo([wx, y + 1.5, wz], [wx, y + 1.72, wz], 0.5, 0.12, 9, c, 0, 0, true); conti.campane++; } } }

    // ---- le edicole: il chiosco verde con la tettoia, la merce in mostra e l'insegna
    const E = X.e ?? [];
    for (let k = 0; k + 6 < E.length; k += 7) { let x = E[k] / 10, z = E[k + 1] / 10, lu = E[k + 4] / 10, lv = E[k + 5] / 10, alto = 2.75; const ux = E[k + 2] / 100, uz = E[k + 3] / 100; if (!qui(x, z)) continue; if (!E[k + 6] && sgombro(ox + x, oz + z)) continue;
      if (E[k + 6]) { // il rilievo ha già qui un piccolo volume: il chiosco gli si veste attorno
        const kq = impronte.findIndex(q => x > q.x0 - 1.5 && x < q.x1 + 1.5 && z > q.z0 - 1.5 && z < q.z1 + 1.5 && distanzaDaiMuri([q], x, z, 1.5) < 1.5); if (kq < 0 || !t.e[kq]) continue; const q = impronte[kq], e = t.e[kq];
        let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of q.o) { const u = p[0] * ux + p[1] * uz, w = -p[0] * uz + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, w); v1 = Math.max(v1, w); }
        if ((u1 - u0) * (v1 - v0) > 48 || e[0] > 45 || e[4]) continue; lu = (u1 - u0) / 2 + 0.07; lv = (v1 - v0) / 2 + 0.07; const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; x = cu * ux - cv * uz; z = cu * uz + cv * ux; alto = e[0] / 10 + 0.06; }
      else if (!libero(x, z, Math.max(lu, lv) * 0.8) || inVia(x, z)) continue;
      const f = versoVia(x, z); let fronte = [1, 0]; // quale dei quattro lati guarda la via
      if (f) { const a = f.fx * ux + f.fz * uz, b = -f.fx * uz + f.fz * ux; fronte = Math.abs(b) >= Math.abs(a) ? [0, Math.sign(b) || 1] : [Math.sign(a) || 1, 0]; }
      // il riquadro del chiosco: «a» verso la fronte
      const fx = fronte[0] * ux - fronte[1] * uz, fz = fronte[0] * uz + fronte[1] * ux, fondo = fronte[0] ? lu : lv, mezza = fronte[0] ? lv : lu, R = { x: ox + x, y: Q(x, z) - 0.05, z: oz + z, ux: fx, uz: fz }, rnd = sparso(Math.round((ox + x) * 10) * 31 + Math.round((oz + z) * 10));
      F.scatola(R, -fondo, fondo, 0, alto, -mezza, mezza, VERDONE); F.scatola(R, -fondo - 0.35, fondo + 0.75, alto, alto + 0.12, -mezza - 0.35, mezza + 0.35, VERDE_SCURO); F.scatola(R, -fondo * 0.7, fondo * 0.7, alto + 0.12, alto + 0.34, -mezza * 0.7, mezza * 0.7, VERDONE);
      F.scatola(R, fondo, fondo + 0.02, 1.0, 2.05, -mezza * 0.55, mezza * 0.55, BUIO); F.scatola(R, fondo, fondo + 0.28, 0.9, 1.0, -mezza * 0.6, mezza * 0.6, LEGNO); // la finestra del giornalaio e il banco
      const largh = mezza * 0.36 / 3 - 0.02;
      if (largh >= 0.08) for (let riga = 0; riga < 4; riga++) for (const lato of [-1, 1]) for (let q = 0; q < 3; q++) { const b0 = lato * (mezza * 0.6 + 0.04 + q * (largh + 0.03)), b1 = b0 + lato * largh, h0 = 0.55 + riga * 0.4; F.scatola(R, fondo + 0.02, fondo + 0.06, h0, h0 + 0.33, Math.min(b0, b1), Math.max(b0, b1), RIVISTE[Math.floor(rnd() * RIVISTE.length)], 8, 0); }
      F.scatola(R, fondo + 0.28, fondo + 0.64, 0, 0.48, -mezza, mezza, VERDE_SCURO); // la cassa davanti, con le riviste stese sopra
      for (let q = 0; q < Math.floor(mezza * 2 / 0.32); q++) { const b0 = -mezza + 0.05 + q * 0.32; F.scatola(R, fondo + 0.3, fondo + 0.62, 0.48, 0.5 + (q % 2) * 0.02, b0, b0 + 0.27, RIVISTE[Math.floor(rnd() * RIVISTE.length)]); }
      const tx = -fz, tz = fx, yT = R.y + alto - 0.24, m = Math.min(mezza - 0.1, 1.05), cx = R.x + fx * (fondo + 0.03), cz = R.z + fz * (fondo + 0.03); // per chi guarda il chiosco di fronte, la sinistra è +t
      targhe.push({ quadro: [[cx + tx * m, yT + 0.17, cz + tz * m], [cx - tx * m, yT + 0.17, cz - tz * m], [cx - tx * m, yT - 0.17, cz - tz * m], [cx + tx * m, yT - 0.17, cz + tz * m]], n: [fx, 0, fz], nome: TARGHE.EDICOLA });
      conti.edicole++; }

    // ---- qualche bicicletta appoggiata ai muri nelle vie del centro
    for (const v of V) { if (v.cl > 3 || v.ponte || (v.segni & 768) || v.lungo < 30) continue; const rnd = sparso((Math.imul(ox * 10 + v.r[0], 2654435761) ^ Math.imul(oz * 10 + v.r[1], 40503)) >>> 0);
      for (let d = 10 + rnd() * 70; d < v.lungo - 5; d += 55 + rnd() * 90) { const p = puntoSu(v, d), lato = rnd() < 0.5 ? 1 : -1, giro = rnd() < 0.5 ? 0.1 : 3.04, c = qui(p[0], p[1]) && inCentro(p[0], p[1]) ? colpo(p[0], p[1], -p[3] * lato, p[2] * lato, 6) : null; if (!c || c.m.mon || c.d < 1.6) continue;
        const x = p[0] - p[3] * lato * (c.d - 0.34), z = p[1] + p[2] * lato * (c.d - 0.34); if (!libero(x, z, 0.25) || inVia(x, z) || vicinoAUnPalo(x, z, 1) || sgombro(ox + x, oz + z)) continue; arredi.push(ox + x, Q(x, z), oz + z, Math.atan2(-c.m.uz, c.m.ux) + giro, 3); conti.bici++; } }
    vie.arredi = new Float32Array(arredi);

    // ---- le targhe: una striscia della tela per ogni nome; il marmo dietro va fra i pezzi
    const nomiUsati = [...new Set(targhe.map(q => q.nome))], righe = Math.max(1, Math.ceil(nomiUsati.length / TARGHE.colonne)), T = { p: [], n: [], uv: [], i: [], v: 0 };
    const cartaT = (P4, Nn, u0, v0, u1, v1) => { const o = T.v; for (const P of P4) { T.p.push(P[0], P[1], P[2]); T.n.push(Nn[0], Nn[1], Nn[2]); } T.uv.push(u0, v0, u1, v0, u1, v1, u0, v1); T.i.push(o, o + 2, o + 1, o, o + 3, o + 2); T.v += 4; };
    for (const q of targhe) { const posto = nomiUsati.indexOf(q.nome), cx = posto % TARGHE.colonne, cy = Math.floor(posto / TARGHE.colonne), u0 = (cx + 0.004) / TARGHE.colonne, u1 = (cx + 0.996) / TARGHE.colonne, v0 = (cy + 0.01) / righe, v1 = (cy + 0.99) / righe;
      if (q.quadro) { cartaT(q.quadro, q.n, u0, v0, u1, v1); continue; }
      const wx = ox + q.x, wz = oz + q.z, rx = q.nz, rz = -q.nx, m = 0.6, h = 0.17, cx2 = wx + q.nx * 0.034, cz2 = wz + q.nz * 0.034;
      F.scatola({ x: wx, y: q.y, z: wz, ux: q.nx, uz: q.nz }, 0, 0.028, -h - 0.025, h + 0.025, -m - 0.025, m + 0.025, MARMO);
      cartaT([[cx2 - rx * m, q.y + h, cz2 - rz * m], [cx2 + rx * m, q.y + h, cz2 + rz * m], [cx2 + rx * m, q.y - h, cz2 + rz * m], [cx2 - rx * m, q.y - h, cz2 - rz * m]], [q.nx, 0, q.nz], u0, v0, u1, v1); conti.targhe++; }

    const dati = { pezzi: F.chiudi(), targhe: { pos: new Float32Array(T.p), nor: new Float32Array(T.n), uv: new Float32Array(T.uv), ind: new Uint16Array(T.i), nomi: new Uint16Array(nomiUsati), righe }, luci: { pos: new Float32Array(luci.p), uv: new Float32Array(luci.uv), ind: luci.v > 65535 ? new Uint32Array(luci.i) : new Uint16Array(luci.i) }, conti };
    const passa = []; for (const g of [dati.pezzi, dati.targhe, dati.luci]) for (const k in g) if (g[k]?.buffer) passa.push(g[k].buffer);
    return { dati, passa };
  } catch (e) { console.warn('dettagli della strada:', e); return null; }
}
