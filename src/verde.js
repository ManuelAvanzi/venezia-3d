// Il verde da vicino. Mette insieme gli alberi veri (alberi3d.js) e il verde minuto, che sta dove i dati dicono che può stare:
// vasi davanti alle botteghe, cassette di fiori sui balconi, cespugli e aiuole nei prati, siepi attorno ai giardini, rampicanti sui muri
// che danno su un giardino, fioriere attorno ai tavolini (li semina l'operaio: operaio.js, funzione verde) e ciuffi d'erba nei prati.
// Tutto a istanze, con un materiale solo e un atlante solo (public/tex/verde.webp); ogni cosa compare attorno a chi guarda e sparisce,
// rimpicciolendo, al bordo del suo raggio. Si spegne con ?verde=no; sul telefono non parte.
import * as THREE from 'three';
import { caricaAtlanteVerde, creaAlberi3D, materialiVerde, Mucchio } from './alberi3d.js';

const casuale = seme => { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const BIANCO = [1, 1, 1];

// ---------- i pezzi: ogni genere è una piccola geometria; le foglie possono cambiare specie da un'istanza all'altra ----------
// Le facce «mute» usano la cella di base del genere: l'istanza la sposta su quella della sua specie (attributo «scarto»).
function pezzi(atl) {
  const c = nome => atl.celle[nome][0].uv, rnd = casuale(4711);
  const cotto = c('cotto'), pietra = c('pietra'), terra = c('terra'), base = c('bosso');
  // un tronco di cono rigido (vaso, colonna): lati facce, raggi r0 in basso e r1 in alto
  const cono = (m, cella, r0, r1, y0, y1, lati = 8, tinta = BIANCO) => { for (let i = 0; i < lati; i++) { const a = i / lati * 6.2832, b = (i + 1) / lati * 6.2832, am = (a + b) / 2, k = Math.cos((b - a) / 2), rm = (r0 + r1) / 2 * k;
    m.cartone([Math.cos(am) * rm, (y0 + y1) / 2, Math.sin(am) * rm], [-Math.sin(am) * Math.max(r0, r1) * Math.sin((b - a) / 2), 0, Math.cos(am) * Math.max(r0, r1) * Math.sin((b - a) / 2)], [Math.cos(am) * (r1 - r0) / 2 * k, (y1 - y0) / 2, Math.sin(am) * (r1 - r0) / 2 * k], cella, tinta, 0, (x, y, z) => { const l = Math.hypot(x, z) || 1; return [x / l, 0.15, z / l]; }, null); } };
  // una scatola rigida senza fondo: centro, mezzi lati
  const scatola = (m, cella, cx, cy, cz, lx, ly, lz, tinta = BIANCO) => { for (const [n, A, B] of [[[0, 0, 1], [lx, 0, 0], [0, ly, 0]], [[0, 0, -1], [-lx, 0, 0], [0, ly, 0]], [[1, 0, 0], [0, 0, -lz], [0, ly, 0]], [[-1, 0, 0], [0, 0, lz], [0, ly, 0]], [[0, 1, 0], [lx, 0, 0], [0, 0, -lz]]])
    m.cartone([cx + n[0] * lx, cy + n[1] * ly, cz + n[2] * lz], A, B, cella, tinta, 0, () => n, null); };
  // un cartone di foglie col centro in C e la normale del cartone verso N (storta di «storto»); la luce la prende dal volume attorno a O
  const foglia = (m, C, N, lato, O, luce, vento, cella = base, muta = 1, alto = 1) => { let nx = N[0] + (rnd() - 0.5) * 0.7, ny = N[1] + (rnd() - 0.5) * 0.7, nz = N[2] + (rnd() - 0.5) * 0.7; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    let ax = nz, az = -nx; const al = Math.hypot(ax, az); if (al < 0.05) { ax = 1; az = 0; } else { ax /= al; az /= al; }
    let bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax; if (by < 0) { bx = -bx; by = -by; bz = -bz; }
    const g = alto === 1 ? rnd() * 6.2832 : 0, cg = Math.cos(g), sg = Math.sin(g), h = lato / 2, A = [(ax * cg + bx * sg) * h, by * sg * h, (az * cg + bz * sg) * h], B = [(-ax * sg + bx * cg) * h * alto, by * cg * h * alto, (-az * sg + bz * cg) * h * alto];
    m.cartone(C, A, B, cella, [luce, luce, luce], rnd(), (x, y, z) => { const a = x - O[0], b = y - O[1], d = z - O[2], q = Math.hypot(a, b, d) || 1; return [a / q, b / q, d / q]; }, C, muta, vento, rnd() < 0.5); };
  // una cupola di foglie: n cartoni sulla pelle di una mezza sfera schiacciata (raggio R, alta H) posata a quota y0
  const cupola = (m, n, R, H, y0, lato, vento, cella = base, muta = 1) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, el = Math.asin(0.12 + 0.88 * u), az = i * 2.39996 + rnd() * 0.5, ce = Math.cos(el), d = [ce * Math.cos(az), Math.sin(el), ce * Math.sin(az)];
    foglia(m, [d[0] * R * 0.86, y0 + d[1] * H * 0.86, d[2] * R * 0.86], d, lato * (0.85 + 0.3 * rnd()), [0, y0 - H * 0.2, 0], 0.72 + 0.34 * u, vento * (0.3 + 0.7 * u), cella, muta); } };

  const P = [];
  // 0 · il vaso davanti alla bottega: cotto, terra, e una pianta a palla
  { const m = new Mucchio(); cono(m, cotto, 0.2, 0.27, 0, 0.44); cono(m, cotto, 0.285, 0.285, 0.44, 0.5);
    m.cartone([0, 0.47, 0], [0.26, 0, 0], [0, 0, -0.26], terra, BIANCO, 0, () => [0, 1, 0], null); cupola(m, 18, 0.4, 0.62, 0.5, 0.46, 1.4);
    P.push({ m, specie: ['bosso', 'lauro', 'oleandro', 'ortensia', 'geranio', 'rose', 'lavanda', 'surfinia', 'bosso', 'lauro'], quante: 260 }); }
  // 1 · la cassetta sul balcone: appesa fuori dalla ringhiera (che sta in z = 0 e guarda verso +z), coi fiori che ricadono
  { const m = new Mucchio(); scatola(m, cotto, 0, 0.74, 0.12, 0.6, 0.09, 0.1);
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.19 + (rnd() - 0.5) * 0.06; foglia(m, [x, 0.9 + rnd() * 0.08, 0.16 + rnd() * 0.06], [0, 0.35, 1], 0.44, [x * 0.5, 0.6, -0.2], 0.85 + 0.2 * rnd(), 1.2); }
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.4 + (rnd() - 0.5) * 0.1; foglia(m, [x, 0.66, 0.24], [0, -0.1, 1], 0.42, [x * 0.5, 0.7, -0.2], 0.8, 1.6); }
    P.push({ m, specie: ['geranio', 'geranio-rosa', 'surfinia', 'geranio', 'surfinia', 'edera', 'geranio-rosa', 'aiuola'], quante: 420 }); }
  // 2 · il cespuglio: una cupola larga, con un cuore scuro perché fra le foglie non si veda il prato
  { const m = new Mucchio(); cono(m, terra, 0.5, 0.2, 0, 0.5, 6, [0.9, 1.5, 0.7]); cupola(m, 36, 1, 0.95, 0, 0.74, 2);
    P.push({ m, specie: ['bosso', 'lauro', 'oleandro', 'ortensia', 'rose', 'lavanda', 'lauro', 'bosso', 'oleandro'], quante: 520 }); }
  // 3 · un tratto di siepe: lungo un metro e sessanta, largo sessanta centimetri, alto un metro (l'istanza lo alza o lo abbassa)
  { const m = new Mucchio(); scatola(m, terra, 0, 0.42, 0, 0.8, 0.42, 0.2, [0.8, 1.3, 0.6]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const y of [0.3, 0.74]) foglia(m, [(i - 1.5) * 0.42 + (rnd() - 0.5) * 0.1, y + (rnd() - 0.5) * 0.08, s * 0.29], [0, 0.15, s], 0.62, [0, 0.3, 0], y < 0.5 ? 0.78 : 0.96, y < 0.5 ? 0.3 : 0.9);
    for (let i = 0; i < 5; i++) foglia(m, [(i - 2) * 0.36 + (rnd() - 0.5) * 0.08, 0.98, (rnd() - 0.5) * 0.2], [0, 1, 0], 0.64, [0, 0.3, 0], 1.08, 1.2);
    P.push({ m, specie: ['bosso', 'lauro', 'bosso', 'lauro', 'bosso'], quante: 700, siepe: true }); }
  // 4 · un riquadro di rampicante: un metro e mezzo per un metro e mezzo, a un palmo dal muro (che sta in z = 0), le foglie verso +z
  { const m = new Mucchio(), ed = c('edera');
    for (let i = 0; i < 5; i++) { const x = (rnd() - 0.5) * 1.0, y = 0.25 + i * 0.27 + rnd() * 0.1; foglia(m, [x, y, 0.05 + rnd() * 0.09], [0, 0.1, 1], 1.0, [x * 0.3, y, -1.2], 1.25 + 0.4 * rnd(), 0.5, ed, 1); }
    P.push({ m, baseCella: 'edera', specie: ['edera', 'edera', 'vite', 'edera', 'gelsomino', 'edera', 'vite'], quante: 1500, tutte: true }); }
  // 5 · la fioriera del dehors: una vasca di pietra con una siepina o dei fiori
  { const m = new Mucchio(); scatola(m, pietra, 0, 0.24, 0, 0.55, 0.24, 0.2); m.cartone([0, 0.46, 0], [0.5, 0, 0], [0, 0, -0.16], terra, BIANCO, 0, () => [0, 1, 0], null);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) foglia(m, [(i - 1) * 0.34 + (rnd() - 0.5) * 0.06, 0.72 + rnd() * 0.06, s * 0.15], [0, 0.25, s], 0.56, [0, 0.4, 0], 0.9, 1);
    for (let i = 0; i < 3; i++) foglia(m, [(i - 1) * 0.33, 0.95, (rnd() - 0.5) * 0.08], [0, 1, 0], 0.52, [0, 0.4, 0], 1.05, 1.4);
    P.push({ m, specie: ['bosso', 'lauro', 'lavanda', 'geranio', 'bosso', 'surfinia', 'oleandro'], quante: 200 }); }
  // 6 · l'aiuola: terra smossa e un tappeto basso di fiori
  { const m = new Mucchio(), fi = c('aiuola'); cono(m, terra, 1.05, 0.9, 0, 0.1, 10); m.cartone([0, 0.1, 0], [0.92, 0, 0], [0, 0, -0.92], terra, BIANCO, 0, () => [0, 1, 0], null);
    for (let i = 0; i < 30; i++) { const r = 0.86 * Math.sqrt((i + 0.5) / 30), a = i * 2.39996; foglia(m, [Math.cos(a) * r, 0.2 + rnd() * 0.1 + 0.1 * (1 - r), Math.sin(a) * r], [Math.cos(a) * r * 0.7, 2.2, Math.sin(a) * r * 0.7], 0.5, [0, -0.6, 0], 0.9 + 0.2 * rnd(), 0.8, fi, 1); }
    P.push({ m, baseCella: 'aiuola', specie: ['aiuola', 'surfinia', 'geranio', 'aiuola', 'rose', 'geranio-rosa'], quante: 90 }); }
  // l'erba: due cartoni in croce, col piede a terra
  const erba = new Mucchio(), eb = c('erba');
  for (const g of [0.3, 1.87]) { const cs = Math.cos(g), sn = Math.sin(g); erba.cartone([0, 0.5, 0], [cs * 0.5, 0, sn * 0.5], [0, 0.5, 0], eb, BIANCO, 0, () => [0, 1, 0], null, 1, 0); }
  for (let k = 0; k < erba.m.length; k += 2) erba.m[k + 1] = erba.p[k / 2 * 3 + 1] > 0.5 ? 3 : 0; // il vento muove le punte, non il piede
  return { P, erba, base, erbaBase: eb };
}

// ---------- il verde minuto e l'erba, a istanze attorno a chi guarda ----------
function creaMinuto({ scene, tessere, atlante, uniformi, quota, ombre, alta }) {
  const RAGGIO = alta ? 95 : 75, RAGGIO_ERBA = alta ? 34 : 27, TETTO_ERBA = alta ? 5200 : 3200, PER_CELLA = 22;
  const centro = { value: new THREE.Vector3() }, uR = { value: RAGGIO }, uRe = { value: RAGGIO_ERBA };
  const mat = materialiVerde({ tex: atlante.tex, uniformi, centro, raggio: uR }), matErba = materialiVerde({ tex: atlante.tex, uniformi, centro, raggio: uRe, soglia: 0.3 });
  const { P, erba, base, erbaBase } = pezzi(atlante);
  const istanze = (geo, m, quante, fa) => { const o = new THREE.InstancedMesh(geo, m.foglie, quante); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = fa; o.receiveShadow = true; o.customDepthMaterial = m.ombraFoglie;
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const sc = new THREE.InstancedBufferAttribute(new Float32Array(quante * 2), 2); sc.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('scarto', sc); o.userData.scarto = sc; scene.add(o); return o; };
  // per ogni genere: quanto spostare la cella di base per avere ogni specie
  const generi = P.map(p => { const b = p.baseCella ? atlante.celle[p.baseCella][0].uv : base, scarti = [];
    for (const nome of p.specie) for (const cl of p.tutte ? atlante.celle[nome] : [atlante.celle[nome][0]]) scarti.push([cl.uv[0] - b[0], cl.uv[1] - b[1]]);
    return { ...p, scarti, rete: istanze(p.m.chiudi(true), mat, p.quante, ombre), n: 0 }; });
  const reteErba = istanze(erba.chiudi(true), matErba, TETTO_ERBA, false), scartiErba = ['erba', 'erba', 'erba-alta', 'erba', 'erba-fiori', 'erba-alta'].flatMap(n => atlante.celle[n].map(cl => [cl.uv[0] - erbaBase[0], cl.uv[1] - erbaBase[1]]));
  const M = new THREE.Matrix4(), Pv = new THREE.Vector3(), Qv = new THREE.Quaternion(), Sv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const caso = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  let attivo = false, xR = 1e9, zR = 1e9, xE = 1e9, zE = 1e9, tR = 0, nErba = 0;
  const spegni = () => { attivo = false; xR = xE = 1e9; for (const g of generi) { g.rete.count = 0; g.rete.visible = false; } reteErba.count = 0; reteErba.visible = false; };
  const perTessere = (x, z, r, fn) => { const L = tessere.lato; for (let j = Math.floor((z - r) / L); j <= Math.floor((z + r) / L); j++) for (let i = Math.floor((x - r) / L); i <= Math.floor((x + r) / L); i++) { const t = tessere.mappa.get(i + '_' + j); if (t?.stato === 'pronta') fn(t, i, j); } };
  const piante = (x, z) => {
    for (const g of generi) g.n = 0; const r2 = (RAGGIO + 2) ** 2;
    perTessere(x, z, RAGGIO + 2, t => { const d = t.verdeDati; if (!d) return;
      for (let o = 0; o < d.length; o += 8) { if ((d[o] - x) ** 2 + (d[o + 2] - z) ** 2 > r2) continue; const g = generi[d[o + 4]]; if (!g || g.n >= g.quante) continue;
        const k = g.n++, mis = d[o + 5], r = d[o + 6], sp = g.scarti[Math.floor(d[o + 7] * g.scarti.length * 0.9999 + (g.tutte ? r * 1.99 : 0)) % g.scarti.length];
        Pv.set(d[o], d[o + 1], d[o + 2]); Qv.setFromAxisAngle(Y, d[o + 3]); if (g.siepe) Sv.set(1, mis, 1 + 0.2 * (mis - 1)); else Sv.setScalar(mis);
        g.rete.setMatrixAt(k, M.compose(Pv, Qv, Sv)); const v = 0.84 + 0.3 * r, c2 = r * 7919 % 1; g.rete.setColorAt(k, col.setRGB(v * (0.96 + 0.08 * c2), v, v * (1.02 - 0.08 * c2)));
        g.rete.userData.scarto.setXY(k, sp[0], sp[1]); } });
    for (const g of generi) { g.rete.count = g.n; g.rete.visible = g.n > 0; g.rete.instanceMatrix.needsUpdate = true; g.rete.instanceColor.needsUpdate = true; g.rete.userData.scarto.needsUpdate = true; }
  };
  // i ciuffi: in ogni cella di prato entro il raggio, sempre negli stessi punti (li decide il numero della cella)
  const ciuffi = (x, z) => {
    let n = 0; const sc = reteErba.userData.scarto, r2 = RAGGIO_ERBA ** 2, tratti = [];
    // i tratti di via qui attorno: l'erba non cresce sul selciato (la griglia dei prati ha celle di quattro metri, le vie sono più fini)
    perTessere(x, z, RAGGIO_ERBA, t => { const s = t.strade; if (!s) return; for (let o = 0; o < s.length;) { const lim = s[o + 1] / 2 + 2.1, np = s[o + 2]; o += 4; /* mezza carreggiata più il marciapiede, che l'operaio dipinge largo 1,8 m */
      for (let k = 0; k + 1 < np; k++) { const ax = s[o + k * 2], az = s[o + k * 2 + 1], bx = s[o + k * 2 + 2], bz = s[o + k * 2 + 3]; if (Math.min(ax, bx) < x + RAGGIO_ERBA && Math.max(ax, bx) > x - RAGGIO_ERBA && Math.min(az, bz) < z + RAGGIO_ERBA && Math.max(az, bz) > z - RAGGIO_ERBA) tratti.push(ax, az, bx - ax, bz - az, lim); }
      o += np * 2; } });
    const suVia = (px, pz) => { for (let k = 0; k < tratti.length; k += 5) { const dx = tratti[k + 2], dz = tratti[k + 3], f = Math.max(0, Math.min(1, ((px - tratti[k]) * dx + (pz - tratti[k + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(px - tratti[k] - dx * f, pz - tratti[k + 1] - dz * f) < tratti[k + 4]) return true; } return false; };
    perTessere(x, z, RAGGIO_ERBA, (t, ti, tj) => { const g = t.pratiDati; if (!g) return; const N = Math.round(Math.sqrt(g.length)), C = tessere.lato / N, ox = ti * tessere.lato, oz = tj * tessere.lato;
      const c0 = Math.max(0, Math.floor((x - RAGGIO_ERBA - ox) / C)), c1 = Math.min(N - 1, Math.floor((x + RAGGIO_ERBA - ox) / C)), r0 = Math.max(0, Math.floor((z - RAGGIO_ERBA - oz) / C)), r1 = Math.min(N - 1, Math.floor((z + RAGGIO_ERBA - oz) / C));
      for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) { if (g[cz * N + cx] !== 1) continue; const gx = ti * N + cx, gz = tj * N + cz;
        for (let k = 0; k < PER_CELLA && n < TETTO_ERBA; k++) { const px = ox + (cx + caso(gx, gz, k)) * C, pz = oz + (cz + caso(gz, gx, k + 31)) * C; if ((px - x) ** 2 + (pz - z) ** 2 > r2 || suVia(px, pz)) continue;
          const r = caso(gx + k, gz, 57), mis = 0.32 + 0.6 * r * r; Pv.set(px, quota(px, pz) - 0.02, pz); Qv.setFromAxisAngle(Y, r * 40); Sv.set(mis * 1.15, mis * (0.6 + 0.5 * caso(gx, gz + k, 77)), mis * 1.15);
          reteErba.setMatrixAt(n, M.compose(Pv, Qv, Sv)); const v = 0.62 + 0.3 * caso(gx, gz, k + 90); reteErba.setColorAt(n, col.setRGB(v * 0.92, v, v * 0.78)); const sp = scartiErba[Math.floor(r * 7919 % 1 * scartiErba.length)]; sc.setXY(n, sp[0], sp[1]); n++; } } });
    nErba = n; reteErba.count = n; reteErba.visible = n > 0; reteErba.instanceMatrix.needsUpdate = true; reteErba.instanceColor.needsUpdate = true; sc.needsUpdate = true;
  };
  return {
    generi, reteErba, stato: { get piante() { return generi.reduce((s, g) => s + g.n, 0); }, get erba() { return nErba; } },
    aggiorna(ora, x, z, acceso) {
      if (!acceso) { if (attivo) spegni(); return; }
      centro.value.set(x, z, 0); attivo = true;
      if ((x - xR) ** 2 + (z - zR) ** 2 > 36 || ora - tR > 1500) { xR = x; zR = z; tR = ora; uR.value = RAGGIO - 6; piante(x, z); }
      if ((x - xE) ** 2 + (z - zE) ** 2 > 9) { xE = x; zE = z; uRe.value = RAGGIO_ERBA - 3; ciuffi(x, z); }
    },
  };
}

// ---------- l'ingresso per main.js ----------
// fotoAlberi: gli alberi fotografici (nullo con ?alberi=no: allora niente alberi veri); quota(x, z): l'altezza del suolo.
// Rende { aggiorna(ora, x, z, acceso) }: (x, z) è il punto attorno a cui far comparire il verde, «acceso» falso lo toglie.
export async function creaVerde({ scene, tessere, fotoAlberi = null, uniformi, qualita = {}, anisotropia = 4, quota = () => 0, ombre = true }) {
  const niente = { alberi: null, minuto: null, aggiorna() {} };
  if (qualita.nome === 'telefono') return niente;
  const atlante = await caricaAtlanteVerde(anisotropia); if (!atlante) { console.warn('verde: manca l\'atlante /tex/verde.webp, resta tutto come prima'); return niente; }
  const alta = qualita.nome === 'alta', alberi = fotoAlberi ? creaAlberi3D({ scene, tessere, foto: fotoAlberi, atlante, uniformi, qualita, ombre }) : null;
  const minuto = creaMinuto({ scene, tessere, atlante, uniformi, quota, ombre, alta });
  return { atlante, alberi, minuto, aggiorna(ora, x, z, acceso) { alberi?.aggiorna(ora, x, z, acceso); minuto.aggiorna(ora, x, z, acceso); } };
}

// ---------- per la pagina di prova (prova-verde.html): un campionario di tutti i generi e un prato ----------
export function provaVerde({ scene, tessere, tessera, atlante, uniformi, ox = 0, oz = 0 }) {
  const d = [], rnd = casuale(99), metti = (x, y, z, giro, genere, misura, specie) => d.push(ox + x, y, oz + z, giro, genere, misura, rnd(), specie);
  for (let k = 0; k < 10; k++) metti(-13.5 + k * 3, 0, 68, rnd() * 6, 0, 1, k / 10 + 0.01);
  for (let k = 0; k < 8; k++) metti(-14 + k * 2, 3.3, 60, 0, 1, 1, k / 8 + 0.01);
  for (let k = 0; k < 9; k++) metti(-13 + k * 3.2, 0, 73, rnd() * 6, 2, 0.7 + 0.6 * rnd(), k / 9 + 0.01);
  for (let k = 0; k < 14; k++) metti(-18, 0, 62 + k * 1.5, Math.PI / 2, 3, 1.2, 0.1); for (let k = 0; k < 14; k++) metti(18, 0, 62 + k * 1.5, Math.PI / 2, 3, 0.8, 0.3);
  for (let c = 0; c < 9; c++) for (let y = 0; y < 2.5 + 4 * Math.sin(c / 8 * Math.PI); y += 1.2) metti(2 + c * 1.25, y, 60.07, 0, 4, 0.9 + 0.3 * rnd(), c < 5 ? 0.05 : 0.4);
  for (let k = 0; k < 7; k++) metti(-13 + k * 2.2, 0, 64.5, 0, 5, 1, k / 7 + 0.01);
  for (let k = 0; k < 6; k++) metti(-12 + k * 4.8, 0, 79, 0, 6, 1.2 + 0.5 * rnd(), k / 6 + 0.01);
  tessera.verdeDati = new Float32Array(d);
  // un prato di venti metri per venti davanti al muro, sulla griglia a celle di quattro metri
  const N = tessere.lato / 4, prati = new Uint8Array(N * N); for (let cz = 16; cz < 21; cz++) for (let cx = 0; cx < 5; cx++) prati[(cz + Math.round(oz / 4)) * N + cx + Math.round(ox / 4)] = 1;
  tessera.pratiDati = prati;
  return creaMinuto({ scene, tessere, atlante, uniformi, quota: () => 0, ombre: true, alta: true });
}
