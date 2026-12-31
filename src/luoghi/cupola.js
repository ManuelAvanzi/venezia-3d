// Le cupole in codice: gli attrezzi che i luoghi con una cupola hanno in comune (San Marco, San Simeon Piccolo, il Redentore,
// San Giorgio Maggiore). Nessuna fotografia e nessun modello scaricato: tutto è geometria fatta qui.
//   liscia        un profilo dato per pochi punti diventa una curva morbida a passi uguali
//   guscio        la calotta: una superficie di rotazione a spicchi, liscia lungo l'arco; può essere «a lastre» (ogni lastra col suo tono,
//                 le giunte orizzontali sfalsate) oppure vestita con una tela che si ripete a fasce; «gonfio» fa gli spicchi della cipolla
//   cordoni       le giunte ribattute delle lastre e i costoloni, in rilievo vero: un periodo solo, da ripetere attorno con InstancedMesh
//   anelloArcate  un muro tondo con le aperture rientranti (ad arco, a occhio, quadre): muro, imbotte, vetro, ghiera e davanzale
//   muroArcate    lo stesso su un muro piano (le celle dei campaniletti)
//   modanatura    una cornice tornita a spigoli vivi (le fasce), liscia attorno
//   colonnina, croce, palla, attorno, tingi
// Tutte le geometrie escono con posizione, normale, uv, colore (un grigio che fa da tono: si moltiplica con «tingi») e indice;
// l'asse è la verticale per l'origine, l'angolo 0 guarda verso +z e cresce verso +x. Le uv dei muri sono in metri.
// Sui computer (FINE = 2) il doppio dei lati; sul telefono (FINE = 1) restano leggere.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FINE, pronta } from './scultura.js';

export { FINE };
const PI = Math.PI, TAU = 2 * PI;
function caso(seme) { let s = Math.imul(seme | 0, 2654435761) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
const colore = t => t == null ? null : t.isColor ? t : Array.isArray(t) ? new THREE.Color(t[0], t[1], t[2]) : new THREE.Color(t);

// un mucchio di facce: i punti sono [x, y, z, nx, ny, nz, u, v, tono]
class Facce {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
  v(q) { this.p.push(q[0], q[1], q[2]); this.n.push(q[3], q[4], q[5]); this.t.push(q[6], q[7]); const k = q[8] ?? 1; this.c.push(k, k, k); return this.p.length / 3 - 1; }
  // quattro indici già in senso antiorario per chi guarda
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // quattro punti: la faccia si gira da sé perché guardi dalla parte delle sue normali
  quad(a, b, c, d) {
    const P = [a, b, c, d]; let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) { const p = P[k], r = P[(k + 1) % 4]; nx += (p[1] - r[1]) * (p[2] + r[2]); ny += (p[2] - r[2]) * (p[0] + r[0]); nz += (p[0] - r[0]) * (p[1] + r[1]); }
    const s = nx * (a[3] + b[3] + c[3] + d[3]) + ny * (a[4] + b[4] + c[4] + d[4]) + nz * (a[5] + b[5] + c[5] + d[5]), k = this.v(a); this.v(b); this.v(c); this.v(d);
    if (s >= 0) this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  // una faccia piana a quattro punti [x, y, z] che guarda verso «verso»; le uv a scatola, in metri
  piana(a, b, c, d, verso, tono = 1) {
    const P = [a, b, c, d]; let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) { const p = P[k], r = P[(k + 1) % 4]; nx += (p[1] - r[1]) * (p[2] + r[2]); ny += (p[2] - r[2]) * (p[0] + r[0]); nz += (p[0] - r[0]) * (p[1] + r[1]); }
    let l = Math.hypot(nx, ny, nz) || 1; if (nx * verso[0] + ny * verso[1] + nz * verso[2] < 0) l = -l; nx /= l; ny /= l; nz /= l;
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), uv = p => ay > ax && ay > az ? [p[0], p[2]] : ax > az ? [p[2], p[1]] : [p[0], p[1]];
    this.quad(...P.map(p => [p[0], p[1], p[2], nx, ny, nz, ...uv(p), tono]));
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}

// ---------- gli attrezzi piccoli ----------
// più pezzi in una geometria sola
export function unisci(pezzi) { const buoni = pezzi.filter(g => g && g.attributes.position.count).map(pronta); if (!buoni.length) return null; const g = buoni.length > 1 ? mergeGeometries(buoni) : buoni[0]; if (buoni.length > 1) for (const p of buoni) p.dispose(); return g; }
// moltiplica il colore di una geometria per una tinta: il tono delle lastre e l'ombra degli sguanci restano
export function tingi(g, tinta) { const t = colore(tinta); if (!g || !t) return g; pronta(g); const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b); return g; }
// lo stesso pezzo n volte attorno all'asse, fuso in uno
export function attorno(g, n, fase = 0) { const pezzi = []; for (let i = 0; i < n; i++) pezzi.push(g.clone().rotateY((i + fase) * TAU / n)); g.dispose(); return unisci(pezzi); }
// un profilo dato per pochi punti [raggio, quota] diventa una curva morbida di n passi lunghi uguali
export function liscia(punti, n) { return new THREE.CatmullRomCurve3(punti.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getSpacedPoints(n).map(p => [Math.max(0, p.x), p.y]); }
// un arco d'ellisse come profilo: raggio a, freccia b, dall'imposta y0 fino all'angolo tMax, in n passi
export function ellisse(a, b, y0, n, tMax = PI / 2) { return Array.from({ length: n + 1 }, (_, i) => { const t = tMax * i / n; return [Math.max(0, a * Math.cos(t)), y0 + b * Math.sin(t)]; }); }
export function palla(r, tinta, a = 8 * FINE, b = 6 * FINE) { return tingi(pronta(new THREE.SphereGeometry(r, a, b)), tinta); }
// la quota v della tela lungo l'arco: tutta la striscia da cima a fondo, oppure a fasce di «banda» righe che si ripetono
const quotaV = (j, n, v, banda, inizio) => { if (!banda) return v[0] + (v[1] - v[0]) * j / n; const f = (j % banda) / banda; return v[0] + (v[1] - v[0]) * (f === 0 && !inizio && j > 0 ? 1 : f); };

// ---------- la calotta ----------
// Una superficie di rotazione a spicchi. profilo = [[raggio, quota], ...] dal basso in alto (di solito uscito da «liscia» o «ellisse»).
//   o.spicchi   quanti spicchi in pianta (24·FINE); o.sub = in quanti lati si divide ogni spicchio (1)
//   o.gonfio    quanto ogni spicchio si gonfia fra una costa e l'altra, in frazione del raggio (0): gli spicchi della cipolla
//   o.giri, o.v, o.banda   la tela: quante volte gira attorno, la striscia [v in basso, v in alto], ogni quante righe si ripete (0 = mai)
//   o.lastre    { passo, tono, ombra }: le lastre di metallo senza tela. Ogni spicchio è una fila di lastre lunghe «passo» righe, sfalsate
//               da uno spicchio all'altro; ogni lastra ha il suo tono (± tono) e sotto il risvolto di quella sopra è più scura (ombra)
//   o.fase      di quanto gira il primo spicchio, in spicchi
export function guscio(profilo, o = {}) {
  const N = o.spicchi ?? 24 * FINE, sub = o.sub ?? 1, giri = o.giri ?? 1, v = o.v ?? [0, 1], banda = o.banda ?? 0, gonfio = o.gonfio ?? 0, fase = o.fase ?? 0, L = o.lastre ?? null;
  const n = profilo.length - 1, F = new Facce(), rnd = caso(o.seme ?? 7);
  const tg = profilo.map((p, j) => { const a = profilo[Math.max(0, j - 1)], b = profilo[Math.min(n, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dr / l, dy / l]; });
  const punto = (i, j, k, tono, vv) => {
    const t = k / sub, th = (fase + i + t) / N * TAU, s = Math.sin(th), c = Math.cos(th), [r, y] = profilo[j], g = 1 - gonfio * (1 - Math.sin(PI * t)), ro = r * g, dro = r * gonfio * PI * Math.cos(PI * t) * N / TAU;
    /* le due tangenti, lungo il giro e lungo il profilo: la normale è il loro prodotto */
    const ax = ro * c + dro * s, az = -ro * s + dro * c, bx = tg[j][0] * g * s, by = tg[j][1], bz = tg[j][0] * g * c;
    let nx = -az * by, ny = az * bx - ax * bz, nz = ax * by, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { nx = tg[j][1] * s; ny = -tg[j][0]; nz = tg[j][1] * c; l = Math.hypot(nx, ny, nz) || 1; }
    return F.v([ro * s, y, ro * c, nx / l, ny / l, nz / l, giri * (i + t) / N, vv, tono]);
  };
  for (let i = 0; i < N; i++) {
    /* le righe di questo spicchio: [riga del profilo, tono, v, comincia un pezzo nuovo] */
    const righe = [];
    if (L) { const passo = L.passo ?? 4, sf = (i % 2 ? Math.floor(passo / 2) : 0) + Math.floor(rnd() * 2), am = L.tono ?? 0.07; let tono = 1 + am * (rnd() * 2 - 1);
      for (let j = 0; j <= n; j++) { const giunta = j > 0 && j < n && (j + sf) % passo === 0; righe.push([j, tono * (giunta ? L.ombra ?? 0.84 : 1), 0, false]); if (giunta) { tono = 1 + am * (rnd() * 2 - 1); righe.push([j, tono, 0, true]); } } }
    else for (let j = 0; j <= n; j++) { const capo = banda && j > 0 && j < n && j % banda === 0; righe.push([j, 1, quotaV(j, n, v, banda, false), false]); if (capo) righe.push([j, 1, quotaV(j, n, v, banda, true), true]); }
    let prima = null;
    for (const [j, tono, vv, nuovo] of righe) { const fila = []; for (let k = 0; k <= sub; k++) fila.push(punto(i, j, k, tono, vv)); if (prima && !nuovo) for (let k = 0; k < sub; k++) F.q(prima[k], prima[k + 1], fila[k + 1], fila[k]); prima = fila; }
  }
  return F.geo();
}

// ---------- i cordoni ----------
// un cordone lungo il profilo, all'angolo 0: una costa tonda larga 2·w e alta h, dalla riga «da» alla riga «a»; se finisce prima della
// cima, muore nel guscio. lati = le facce della sezione (2 = a schiena d'asino, di più = tonda)
function cordone(F, profilo, o) {
  const n = profilo.length - 1, da = o.da ?? 0, a = Math.min(n, o.a ?? n), w = o.w ?? 0.035, h = o.h ?? 0.05, lati = o.lati ?? 2, v = o.v ?? [0, 1], banda = o.banda ?? 0, u = o.u ?? 0, du = o.du ?? 0, tono = o.tono ?? 1, affondo = o.affondo ?? 0.012, AP = 80 * PI / 180;
  let prima = null;
  const fila = (j, inizio) => { const q0 = profilo[Math.max(0, j - 1)], q1 = profilo[Math.min(n, j + 1)], dr = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l, [r, y] = profilo[j], hh = h * (j === a && a < n ? 0.08 : 1), f = [];
    for (let m = 0; m <= lati; m++) { const al = (2 * m / lati - 1) * AP, sa = Math.sin(al), ca = Math.cos(al), t = w * sa / Math.sin(AP), e = hh * (ca - Math.cos(AP)) / (1 - Math.cos(AP)) - (m === 0 || m === lati ? affondo : 0);
      f.push(F.v([t, y + ny * e, r + nr * e, sa, ca * ny, ca * nr, u + du * t / w, quotaV(j, n, v, banda, inizio), tono])); }
    return f; };
  for (let j = da; j <= a; j++) { const f = fila(j, false); if (prima) for (let m = 0; m < lati; m++) F.q(prima[m], prima[m + 1], f[m + 1], f[m]); prima = banda && j > da && j < a && j % banda === 0 ? fila(j, true) : f; }
}
// Un periodo di cordoni attorno a una calotta di N spicchi: o.periodo elenca i cordoni di fila, uno per spicchio; ognuno è la frazione
// d'arco a cui arriva (1 = fino in cima) oppure { fin, w, h, lati, tono }. Verso la cima gli spicchi si stringono: per questo un cordone
// su due si ferma prima. Il periodo si ripete N / periodo.length volte attorno all'asse (una InstancedMesh, girando di TAU·lunghezza / N).
//   o.w, o.h, o.lati   mezza larghezza, altezza e facce della sezione;  o.v, o.banda, o.u, o.du   la tela, come nel guscio
//   o.affondo          di quanto i due orli affondano nel guscio (1,2 cm): va dato in scala, se il profilo è unitario
export function cordoni(profilo, N, o = {}) {
  const per = o.periodo ?? [1, 0.5, 0.78, 0.5], n = profilo.length - 1, F = new Facce(), pezzi = [];
  per.forEach((q, m) => { const e = typeof q === 'number' ? { fin: q } : q, G = new Facce(); cordone(G, profilo, { ...o, ...e, a: Math.max(1, Math.round(n * (e.fin ?? 1))) }); pezzi.push(G.geo().rotateY(m * TAU / N)); });
  return unisci(pezzi) ?? F.geo();
}

// ---------- le cornici ----------
// Una cornice tornita: il profilo [raggio, quota] si percorre salendo lungo la faccia esterna (il fuori sta a destra). Ogni tratto del
// profilo è una fascia a spigolo vivo; attorno è liscia. o.liscio = true: tonda anche lungo il profilo (pomi, basi, vasi);
// o.piatto = true: a facce piane anche attorno (le cornici e le cuspidi dei campanili quadri, con lati = 4)
export function modanatura(profilo, lati = 24 * FINE, o = {}) {
  const F = new Facce(), m = profilo.length; let lung = 0, rMax = 0; for (const p of profilo) rMax = Math.max(rMax, p[0]);
  const nt = []; for (let j = 0; j + 1 < m; j++) { const dr = profilo[j + 1][0] - profilo[j][0], dy = profilo[j + 1][1] - profilo[j][1], l = Math.hypot(dr, dy) || 1e-9; nt.push([dy / l, -dr / l, l]); }
  const nv = profilo.map((p, j) => { const a = nt[Math.max(0, j - 1)], b = nt[Math.min(m - 2, j)], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  for (let j = 0; j + 1 < m; j++) { const [r0, y0] = profilo[j], [r1, y1] = profilo[j + 1], l = nt[j][2]; if (l < 1e-6) continue; const n0 = o.liscio ? nv[j] : nt[j], n1 = o.liscio ? nv[j + 1] : nt[j]; let pa = null;
    if (o.piatto) for (let i = 0; i < lati; i++) { const ta = i / lati * TAU, tb = (i + 1) / lati * TAU, tm = (ta + tb) / 2, k = Math.cos(PI / lati), nx = n0[0] * Math.sin(tm) * k, nz = n0[0] * Math.cos(tm) * k, nl = Math.hypot(nx, n0[1], nz) || 1, N = [nx / nl, n0[1] / nl, nz / nl];
      const p = (r, y, th, vv) => F.v([r * Math.sin(th), y, r * Math.cos(th), N[0], N[1], N[2], th * rMax, vv, 1]); F.q(p(r0, y0, ta, lung), p(r0, y0, tb, lung), p(r1, y1, tb, lung + l), p(r1, y1, ta, lung + l)); }
    else for (let i = 0; i <= lati; i++) { const th = i / lati * TAU, s = Math.sin(th), c = Math.cos(th), a = F.v([r0 * s, y0, r0 * c, n0[0] * s, n0[1], n0[0] * c, th * rMax, lung, 1]), b = F.v([r1 * s, y1, r1 * c, n1[0] * s, n1[1], n1[0] * c, th * rMax, lung + l, 1]); if (pa) F.q(pa[0], a, b, pa[1]); pa = [a, b]; }
    lung += l; }
  return F.geo();
}
// Una colonnina col piede a y = 0, alta h, di raggio r al piede del fusto: plinto e toro, fusto rastremato, collarino, campana e abaco.
// semplice = true: poche fasce (per il telefono e per quelle lontane)
export function colonnina(h, r, lati = 4 + 2 * FINE, tinta = null, semplice = false) {
  const yf = 1.2 * r, yc = h - 2.5 * r;
  if (semplice) return tingi(unisci([modanatura([[1.5 * r, 0], [1.5 * r, 0.5 * r], [r, yf]], lati), modanatura([[r, yf], [0.86 * r, yc]], lati, { liscio: true }), modanatura([[0.86 * r, yc], [1.0 * r, yc + 0.3 * r], [1.5 * r, yc + 1.95 * r], [1.6 * r, h], [0, h]], lati)]), tinta);
  const base = modanatura([[1.55 * r, 0], [1.55 * r, 0.45 * r], [1.28 * r, 0.47 * r], [1.42 * r, 0.75 * r], [1.26 * r, 1.02 * r], [1.02 * r, 1.08 * r], [r, yf]], lati);
  const fusto = modanatura([[r, yf], [0.97 * r, yf + (yc - yf) * 0.4], [0.86 * r, yc]], lati, { liscio: true });
  const capo = modanatura([[0.86 * r, yc], [1.02 * r, yc + 0.08 * r], [1.02 * r, yc + 0.24 * r], [0.9 * r, yc + 0.3 * r], [0.98 * r, yc + 1.0 * r], [1.42 * r, yc + 1.95 * r], [1.6 * r, yc + 2.0 * r], [1.6 * r, h], [0, h]], lati);
  return tingi(unisci([base, fusto, capo]), tinta);
}

// ---------- le aperture ----------
// Il lavoro comune ad anelloArcate e muroArcate. posto(s, y, d) dice dove va il punto a «s» metri lungo il muro, alla quota y,
// «d» metri dentro il muro, e dà le due direzioni: T lungo il muro e N verso fuori
function aperture(o, baie, posto, passoMax) {
  const { y0, y1, w, fondo = 0.25, forma = 'arco', soloSopra = false, ombra = 0.7 } = o, m = 2 * (o.archi ?? 3 * FINE), ys = o.ys ?? y0, yi = o.yi ?? y1, yc = o.yc ?? (y0 + y1) / 2, b = o.b ?? w;
  const muro = new Facce(), imb = new Facce(), vet = new Facce(), pie = new Facce();
  const X = [], LO = [], HI = [], NH = [], NL = [];
  for (let k = 0; k <= m; k++) { const x = -w * Math.cos(PI * k / m), q = Math.sqrt(Math.max(0, 1 - x * x / (w * w))); X.push(x);
    if (forma === 'occhio') { LO.push(yc - b * q); HI.push(yc + b * q); const l = Math.hypot(x / (w * w), q / b) || 1; NH.push([-x / (w * w) / l, -q / b / l]); NL.push([-x / (w * w) / l, q / b / l]); }
    else if (forma === 'rett') { LO.push(ys); HI.push(yi); NH.push([0, -1]); NL.push([0, 1]); }
    else { LO.push(ys); HI.push(yi + w * q); NH.push([-x / w, -q]); NL.push([0, 1]); } }
  const P = (s, y, d, n2, tono = 1, uu = null, vv = null) => { const q = posto(s, y, d), N = n2 ? [n2[0] * q.T[0], n2[1], n2[0] * q.T[2]] : q.N; return [q.p[0], q.p[1], q.p[2], N[0], N[1], N[2], uu ?? s + d, vv ?? y, tono]; };
  for (const { sc, mezza } of baie) {
    /* il muro: i due maschi ai lati, sopra l'apertura e sotto */
    const yb = soloSopra ? yi : y0, np = Math.max(1, Math.ceil((mezza - w) / passoMax));
    for (const lato of [-1, 1]) for (let k = 0; k < np; k++) { const sa = sc + lato * (w + (mezza - w) * k / np), sb = sc + lato * (w + (mezza - w) * (k + 1) / np); muro.quad(P(sa, yb, 0), P(sb, yb, 0), P(sb, y1, 0), P(sa, y1, 0)); }
    for (let k = 0; k < m; k++) { const sa = sc + X[k], sb = sc + X[k + 1];
      if (HI[k] < y1 - 1e-4 || HI[k + 1] < y1 - 1e-4) muro.quad(P(sa, HI[k], 0), P(sb, HI[k + 1], 0), P(sb, y1, 0), P(sa, y1, 0));
      if (!soloSopra && (LO[k] > y0 + 1e-4 || LO[k + 1] > y0 + 1e-4)) muro.quad(P(sa, y0, 0), P(sb, y0, 0), P(sb, LO[k + 1], 0), P(sa, LO[k], 0));
      /* l'imbotte: la volta dell'apertura e, se è tonda, anche il fondo */
      imb.quad(P(sa, HI[k], 0, NH[k]), P(sb, HI[k + 1], 0, NH[k + 1]), P(sb, HI[k + 1], fondo, NH[k + 1], ombra), P(sa, HI[k], fondo, NH[k], ombra));
      if (forma === 'occhio' || !soloSopra) imb.quad(P(sa, LO[k], 0, NL[k]), P(sb, LO[k + 1], 0, NL[k + 1]), P(sb, LO[k + 1], fondo, NL[k + 1], ombra), P(sa, LO[k], fondo, NL[k], ombra));
      if (o.vetro !== false) vet.quad(P(sa, LO[k], fondo, null, 1, k / m, 0), P(sb, LO[k + 1], fondo, null, 1, (k + 1) / m, 0), P(sb, HI[k + 1], fondo, null, 1, (k + 1) / m, 1), P(sa, HI[k], fondo, null, 1, k / m, 1)); }
    /* le spalle */
    if (forma !== 'occhio' && !soloSopra) for (const lato of [-1, 1]) { const s = sc + lato * w, nn = [-lato, 0], ya = forma === 'rett' ? HI[0] : yi; imb.quad(P(s, ys, 0, nn), P(s, ya, 0, nn), P(s, ya, fondo, nn, ombra), P(s, ys, fondo, nn, ombra)); }
    /* la ghiera: la fascia di pietra che gira attorno all'arco (o all'occhio), larga g e sporgente sp; coi piedritti, se si vogliono */
    if (o.ghiera) { const [g, sp] = o.ghiera, tondo = forma === 'occhio', a0 = 0, a1 = tondo ? TAU : PI, ng = tondo ? 2 * m : m, cy = tondo ? yc : yi, bb = tondo ? b : w;
      const Q = (s, y, d) => posto(s, y, d).p, verso = (s, nx, ny) => { const q = posto(s, cy, 0); return [nx * q.T[0], ny, nx * q.T[2]]; }, fronte = s => posto(s, cy, 0).N;
      for (let k = 0; k < ng; k++) { const fa = a0 + (a1 - a0) * k / ng, fb = a0 + (a1 - a0) * (k + 1) / ng, ca = Math.cos(fa), sa = Math.sin(fa), cb = Math.cos(fb), sb = Math.sin(fb), sm = sc + w * (ca + cb) / 2;
        const ia = [sc + w * ca, cy + bb * sa], ib = [sc + w * cb, cy + bb * sb], ea = [sc + (w + g) * ca, cy + (bb + g) * sa], eb = [sc + (w + g) * cb, cy + (bb + g) * sb];
        pie.piana(Q(ia[0], ia[1], -sp), Q(ea[0], ea[1], -sp), Q(eb[0], eb[1], -sp), Q(ib[0], ib[1], -sp), fronte(sm));
        pie.piana(Q(ea[0], ea[1], -sp), Q(ea[0], ea[1], 0), Q(eb[0], eb[1], 0), Q(eb[0], eb[1], -sp), verso(sm, (ca + cb) / 2, (sa + sb) / 2), 0.92);
        pie.piana(Q(ia[0], ia[1], -sp), Q(ia[0], ia[1], 0), Q(ib[0], ib[1], 0), Q(ib[0], ib[1], -sp), verso(sm, -(ca + cb) / 2, -(sa + sb) / 2), 0.85); }
      if (!o.piedritti && !tondo) for (const lato of [-1, 1]) pie.piana(Q(sc + lato * w, yi, -sp), Q(sc + lato * (w + g), yi, -sp), Q(sc + lato * (w + g), yi, 0), Q(sc + lato * w, yi, 0), [0, -1, 0], 0.8);
      if (o.piedritti && !tondo) for (const lato of [-1, 1]) { const si = sc + lato * w, se = sc + lato * (w + g);
        pie.piana(Q(si, ys, -sp), Q(se, ys, -sp), Q(se, yi, -sp), Q(si, yi, -sp), fronte(si)); pie.piana(Q(se, ys, -sp), Q(se, ys, 0), Q(se, yi, 0), Q(se, yi, -sp), verso(se, lato, 0), 0.92); pie.piana(Q(si, ys, -sp), Q(si, ys, 0), Q(si, yi, 0), Q(si, yi, -sp), verso(si, -lato, 0), 0.85); } }
    /* il davanzale: [sporgenza, altezza, quanto passa oltre l'apertura] */
    if (o.davanzale && forma !== 'occhio') { const [sp, alto, oltre = 0.1] = o.davanzale, sa = sc - w - oltre, sb = sc + w + oltre, Q = (s, y, d) => posto(s, y, d).p, N = posto(sc, ys, 0).N, T = posto(sc, ys, 0).T;
      pie.piana(Q(sa, ys - alto, -sp), Q(sb, ys - alto, -sp), Q(sb, ys, -sp), Q(sa, ys, -sp), N); pie.piana(Q(sa, ys, -sp), Q(sb, ys, -sp), Q(sb, ys, Math.min(fondo, 0.06)), Q(sa, ys, Math.min(fondo, 0.06)), [0, 1, 0]);
      pie.piana(Q(sa, ys - alto, -sp), Q(sb, ys - alto, -sp), Q(sb, ys - alto, 0), Q(sa, ys - alto, 0), [0, -1, 0], 0.8);
      for (const [s, lato] of [[sa, -1], [sb, 1]]) pie.piana(Q(s, ys - alto, -sp), Q(s, ys - alto, 0), Q(s, ys, 0), Q(s, ys, -sp), [lato * T[0], 0, lato * T[2]], 0.9); }
  }
  return { muro: muro.geo(), imbotte: imb.geo(), vetro: vet.geo(), pietra: pie.geo() };
}
// Un muro tondo di raggio R, da y0 a y1, con n aperture rientranti di «fondo» metri, larghe 2·w. Torna { muro, imbotte, vetro, pietra }.
//   forma 'arco'    il davanzale a ys, l'imposta a yi, sopra il mezzo tondo di raggio w
//   forma 'occhio'  un ovale col centro a yc, largo 2·w e alto 2·b
//   forma 'rett'    da ys a yi
//   o.fase       dove cade la prima apertura, in campate (0.5 = a metà della prima campata)
//   o.soloSopra  solo il muro dall'imposta in su (un giro d'archetti portato da colonnine)
//   o.ghiera = [larghezza, sporgenza], o.piedritti, o.davanzale = [sporgenza, altezza, oltre]: la mostra di pietra
//   o.archi      in quanti tratti si divide mezzo arco (3·FINE); o.lati = i lati del giro intero (32·FINE); o.vetro = false: senza fondo
export function anelloArcate(o) {
  const { R, n } = o, fase = o.fase ?? 0.5, baie = [], passo = TAU * R / n;
  for (let i = 0; i < n; i++) baie.push({ sc: (i + fase) * passo, mezza: passo / 2 });
  const posto = (s, y, d) => { const th = s / R, sn = Math.sin(th), cs = Math.cos(th); return { p: [(R - d) * sn, y, (R - d) * cs], T: [cs, 0, -sn], N: [sn, 0, cs] }; };
  return aperture(o, baie, posto, TAU * R / (o.lati ?? 32 * FINE));
}
// Lo stesso su un muro piano largo «larga», centrato sull'origine e rivolto a +z
export function muroArcate(o) {
  const { larga, n = 1 } = o, baie = [], passo = larga / n;
  for (let i = 0; i < n; i++) baie.push({ sc: -larga / 2 + (i + 0.5) * passo, mezza: passo / 2 });
  return aperture(o, baie, (s, y, d) => ({ p: [s, y, -d], T: [1, 0, 0], N: [0, 0, 1] }), 1e9);
}

// ---------- la croce ----------
// Una croce di metallo alta h col piede a y = 0, i bracci lungo z (o.lungoX: lungo x): l'asta e i bracci tondi, grossi abbastanza da
// non sparire da lontano.  o.palla = false: senza il globo al piede;  o.pomi = false: senza i pomi in punta ai bracci;
// o.raggi: i quattro raggi di sbieco coi loro pomi piccoli (le croci di San Marco);  o.spesso: il raggio dell'asta, in frazione di h
export function croce(h, o = {}) {
  const t = (o.spesso ?? 0.022) * h, L = 4 + 2 * FINE, g = [], yb = o.palla === false ? 0 : 0.17 * h, yc = yb + (h - yb) * 0.62, br = (h - yb) * 0.3;
  const canna = (a, b, r0, r1 = r0) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), q = new THREE.CylinderGeometry(r1, r0, l, L).translate(0, l / 2, 0); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return q.translate(a[0], a[1], a[2]); };
  const sfera = (r, x, y, z, a = 4 + 2 * FINE, b = 3 + FINE) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);
  if (o.palla !== false) g.push(sfera(0.1 * h, 0, 0.1 * h, 0, 6 + 4 * FINE, 4 + 3 * FINE), canna([0, 0.18 * h, 0], [0, 0.24 * h, 0], 0.05 * h, 0.03 * h));
  g.push(canna([0, yb * 0.9, 0], [0, h - (o.pomi === false ? 0 : 0.04 * h), 0], t * 1.1, t * 0.9), canna([0, yc, -br], [0, yc, br], t * 0.9));
  if (o.pomi !== false) { g.push(sfera(1.9 * t, 0, h - 1.9 * t, 0), sfera(1.9 * t, 0, yc, -br), sfera(1.9 * t, 0, yc, br));
    for (const [y, z] of [[yc, -br * 0.5], [yc, br * 0.5], [yc + (h - yc) * 0.5, 0], [yc - br * 0.55, 0]]) g.push(sfera(1.35 * t, 0, y, z)); }
  if (o.raggi) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const e = br * 0.42; g.push(canna([0, yc, 0], [0, yc + sy * e, sz * e], t * 0.6, t * 0.45), sfera(1.15 * t, 0, yc + sy * e, sz * e)); }
  const tutto = unisci(g); if (o.lungoX) tutto.rotateY(PI / 2);
  return tingi(tutto, o.tinta);
}
