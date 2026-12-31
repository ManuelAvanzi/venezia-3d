// Gli alberi veri da vicino. Attorno a chi guarda, ogni albero fotografico (alberi.js) lascia il posto a un solido della stessa
// specie, misura e tinta: tronco e rami a tubi con la corteccia, chioma di fronde (cartoni con un ciuffo di foglie ritagliato,
// due facce, soglia sull'alfa, mossi dal vento). La sagoma della chioma è quella della fotografia: si legge dall'atlante riga
// per riga e la si fa girare attorno al tronco; dalla fotografia vengono anche lo spessore e il colore del tronco e la tinta
// delle foglie. Una geometria per specie, a istanze: oltre una quarantina di metri restano due fronde su cinque, più grandi.
// L'atlante delle fronde (public/tex/verde.webp, con verde.json) e le cortecce sono immagini generate in locale: tools/verde-flux.
import * as THREE from 'three';
import { sfuma, BANDA } from './alberi.js';

const casuale = seme => { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- l'atlante del verde: fronde, fiori, erba; lo usano anche cespugli e vasi (verde.js) ----------
export async function caricaAtlanteVerde(anisotropia = 4) {
  const dati = await fetch('/venezia-3d/tex/verde.json').then(r => r.ok ? r.json() : null, () => null); if (!dati?.celle) return null;
  const carica = new THREE.TextureLoader(), tex = await carica.loadAsync('/venezia-3d/tex/verde.webp').catch(() => null); if (!tex) return null;
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, anisotropia);
  const C = dati.colonne, R = dati.righe, bordo = 0.5 / dati.cella;
  // la cella numero k come [u0, v0, du, dv], mezzo punto dentro il bordo
  const uvDi = k => [(k % C + bordo) / C, 1 - (Math.floor(k / C) + 1 - bordo) / R, (1 - 2 * bordo) / C, (1 - 2 * bordo) / R];
  const celle = {}; for (const [nome, l] of Object.entries(dati.celle)) celle[nome] = l.map(c => ({ uv: uvDi(c.cella), media: c.media, copertura: c.copertura }));
  const cortecce = {};
  await Promise.all(Object.entries(dati.cortecce ?? {}).map(async ([nome, c]) => { const t = await carica.loadAsync('/venezia-3d/tex/' + c.file).catch(() => null); if (!t) return;
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = Math.min(4, anisotropia); cortecce[nome] = { tex: t, media: c.media }; }));
  return { tex, celle, cortecce, dati };
}

// ---------- accumulo di cartoni e tubi in una geometria sola ----------
// Per vertice: posto, normale, uv, tinta, «fronda» (il perno attorno a cui il vento muove il cartone, e un numero a caso)
// e «muta» (x: 1 se la cella dell'atlante cambia da un'istanza all'altra; y: quanto il vento lo sposta). Li usa anche verde.js.
export class Mucchio {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.f = []; this.m = []; this.i = []; }
  get v() { return this.p.length / 3; }
  vertice(x, y, z, nx, ny, nz, u, v, t, fx, fy, fz, caso, muta = 0, vento = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(t[0], t[1], t[2]); this.f.push(fx, fy, fz, caso); this.m.push(muta, vento); return this.v - 1; }
  // un cartone: centro C, mezzi lati A e B (due vettori nel suo piano), cella [u0, v0, du, dv], tinta, numero a caso;
  // nor(x, y, z) dà la normale di ogni vertice (quella del volume a cui il cartone appartiene, non la sua); P è il perno
  cartone(C, A, B, cella, tinta, caso, nor, P = C, muta = 0, vento = 0, specchio = false) {
    const k = this.v;
    for (let q = 0; q < 4; q++) { const s = q === 0 || q === 3 ? -1 : 1, t = q < 2 ? -1 : 1, x = C[0] + A[0] * s + B[0] * t, y = C[1] + A[1] * s + B[1] * t, z = C[2] + A[2] * s + B[2] * t, n = nor(x, y, z);
      this.vertice(x, y, z, n[0], n[1], n[2], cella[0] + cella[2] * ((specchio ? -s : s) * 0.5 + 0.5), cella[1] + cella[3] * (t * 0.5 + 0.5), tinta, P ? P[0] : x, P ? P[1] : y, P ? P[2] : z, caso, muta, vento); } // senza perno (P nullo) il cartone è rigido: un vaso, una cassetta
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // un tubo lungo una linea di punti [x, y, z, raggio]: la corteccia gli gira attorno due volte (a specchio: non si vede la giunta)
  tubo(pt, lati, tinta, vento = 0) {
    const n = pt.length, k0 = this.v; let N = null, v = 0;
    for (let i = 0; i < n; i++) {
      const a = pt[Math.max(0, i - 1)], b = pt[Math.min(n - 1, i + 1)], p = pt[i]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      if (!N) N = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const d = N[0] * tx + N[1] * ty + N[2] * tz; let nx = N[0] - tx * d, ny = N[1] - ty * d, nz = N[2] - tz * d; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; N = [nx, ny, nz];
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, r = p[3], c = tinta(p[1]);
      if (i) { const q = pt[i - 1]; v += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / (Math.PI * Math.max(0.04, (r + q[3]) / 2)); }
      for (let j = 0; j <= lati; j++) { const an = j / lati * 6.2832, cs = Math.cos(an), sn = Math.sin(an), ox = nx * cs + bx * sn, oy = ny * cs + by * sn, oz = nz * cs + bz * sn, x = p[0] + ox * r, y = p[1] + oy * r, z = p[2] + oz * r;
        this.vertice(x, y, z, ox, oy, oz, j / lati * 2, v, c, x, y, z, 0, 0, vento); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < lati; j++) { const a = k0 + i * (lati + 1) + j, b = a + 1, c = a + lati + 1; this.i.push(a, b, c, b, c + 1, c); }
  }
  scala(k) { for (let i = 0; i < this.p.length; i++) this.p[i] *= k; for (let i = 0; i < this.f.length; i += 4) { this.f[i] *= k; this.f[i + 1] *= k; this.f[i + 2] *= k; } return this; }
  chiudi(conMuta = false) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('fronda', F(this.f, 4));
    if (conMuta) g.setAttribute('muta', F(this.m, 2));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
}

// ---------- i materiali delle foglie e del legno ----------
// albero: vero per le chiome (fronde che si diradano da lontano, passaggio a retino con la fotografia), falso per il verde minuto
// (che rimpicciolisce fino a sparire al bordo del suo raggio: «centro» è (x, z) di chi guarda, «raggio» fin dove arriva).
export function materialiVerde({ tex, uniformi, albero = false, centro = null, raggio = null, soglia = 0.36, copertura = true, vento = 1 }) {
  const U = { uTempo: uniformi.uTempo ?? { value: 0 }, uGiorno: uniformi.uGiorno ?? { value: 1 }, uVentoV: { value: vento } };
  if (!albero) { U.uCentroV = centro; U.uRaggioV = raggio; }
  const vertici = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 fronda; uniform float uTempo, uVentoV;\n${albero ? 'uniform vec3 uVicinoAlberi;' : 'attribute vec2 muta, scarto; uniform vec3 uCentroV; uniform float uRaggioV;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec2 pI = instanceMatrix[3].xz; float fase = pI.x * 0.37 + pI.y * 0.23;
        ${albero ? `float lontano = smoothstep(28.0, 40.0, distance(pI, uVicinoAlberi.xy)); // da lontano restano due fronde su cinque, ingrandite
        transformed = fronda.xyz + (transformed - fronda.xyz) * (fronda.w < 0.6 ? 1.0 - lontano : 1.0 + 0.5 * lontano);
        float su = transformed.y * transformed.y;` : `transformed *= 1.0 - smoothstep(uRaggioV * 0.84, uRaggioV, distance(pI, uCentroV.xy));
        float su = muta.y;`}
        transformed.x += su * uVentoV * (sin(uTempo * 1.1 + fase) * 0.022 + sin(uTempo * 2.7 + fase * 1.7) * 0.008);
        transformed.z += su * uVentoV * (cos(uTempo * 0.9 + fase * 1.3) * 0.018 + sin(uTempo * 3.1 + fase) * 0.006);
        vec3 rel = position - fronda.xyz; float f2 = fase * 3.1 + fronda.w * 50.0 + fronda.x * 7.0; // il fremito di ogni fronda attorno al suo perno
        transformed += vec3(-rel.z, (rel.x + rel.z) * 0.8, rel.x) * (sin(uTempo * 2.3 + f2) * 0.07 + sin(uTempo * 5.1 + f2 * 1.3) * 0.03);
      }
      #endif`);
    if (!albero) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv += scarto * muta.x;\n#endif');
    if (albero) sfuma(sh, uniformi.uVicinoAlberi, false);
  };
  const foglie = new THREE.MeshStandardMaterial({ map: tex, color: '#c9c9c9', alphaTest: soglia, side: THREE.DoubleSide, roughness: 1, metalness: 0, vertexColors: true, alphaToCoverage: copertura });
  foglie.onBeforeCompile = sh => {
    vertici(sh);
    // la luce: la normale è quella del volume della chioma, uguale sulle due facce; le foglie lasciano passare il sole
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGiorno;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * (0.03 + 0.24 * uGiorno);
      #if NUM_DIR_LIGHTS > 0
      { float contro = max(dot(directionalLights[0].direction, -normalize(vViewPosition)), 0.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 1.05, 0.7) * directionalLights[0].color * contro * contro * 0.1; } // controluce: il sole attraverso le foglie
      #endif`);
  };
  foglie.customProgramCacheKey = () => 'verdeFoglie' + (albero ? 'A' : 'M');
  const ombraFoglie = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: soglia, side: THREE.DoubleSide });
  ombraFoglie.onBeforeCompile = vertici; ombraFoglie.customProgramCacheKey = () => 'verdeOmbra' + (albero ? 'A' : 'M');
  // il legno: stessa oscillazione delle fronde, niente fremito
  const legno = mappa => { const m = new THREE.MeshStandardMaterial({ map: mappa, bumpMap: mappa, bumpScale: 2.2, color: '#c9c9c9', roughness: 0.96, metalness: 0, vertexColors: true });
    m.onBeforeCompile = sh => { vertici(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGiorno;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.04 + 0.26 * uGiorno);'); };
    m.customProgramCacheKey = () => 'verdeLegno' + (albero ? 'A' : 'M'); return m; };
  const ombraLegno = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); ombraLegno.onBeforeCompile = vertici; ombraLegno.customProgramCacheKey = () => 'verdeOmbraLegno' + (albero ? 'A' : 'M');
  return { foglie, ombraFoglie, legno, ombraLegno };
}

// ---------- la sagoma di ogni specie, letta dalla fotografia ----------
// Per ogni cella dell'atlante degli alberi: la mezza larghezza riga per riga (in frazioni della cella), fin dove arriva la cima,
// lo spessore del tronco nudo, il colore medio della chioma e quello del tronco (lineari).
function leggiSagome(foto, N = 128) {
  const C = foto.colonne, R = foto.righe, tela = document.createElement('canvas'); tela.width = C * N; tela.height = R * N;
  const c = tela.getContext('2d', { willReadFrequently: true }); c.drawImage(foto.tex.image, 0, 0, C * N, R * N);
  const d = c.getImageData(0, 0, C * N, R * N).data, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return foto.specie.map(q => {
    const x0 = (q.indice % C) * N, y0 = Math.floor(q.indice / C) * N, mezza = new Float32Array(N), chioma = [0, 0, 0, 0], tronco = [0, 0, 0, 0]; let cima = 0;
    const yNudo = Math.min(0.8, q.tronco * (q.alta ?? 0.97)), larghiTronco = [];
    for (let j = 0; j < N; j++) { const riga = y0 + N - 1 - j, y = (j + 0.5) / N; let sx = -1, dx = -1;
      for (let i = 0; i < N; i++) { const k = (riga * C * N + x0 + i) * 4; if (d[k + 3] < 110) continue; if (sx < 0) sx = i; dx = i;
        const a = y > yNudo + 0.04 ? chioma : y > 0.03 && y < yNudo * 0.85 ? tronco : null; if (a && d[k + 3] > 200) { a[0] += lin(d[k]); a[1] += lin(d[k + 1]); a[2] += lin(d[k + 2]); a[3]++; } }
      if (sx >= 0) { mezza[j] = (dx - sx + 1) / (2 * N); cima = y + 0.5 / N; if (y > 0.04 && y < yNudo * 0.8) larghiTronco.push(mezza[j]); } }
    larghiTronco.sort((a, b) => a - b);
    const media = a => a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : null;
    // la sagoma lisciata: su ogni riga il massimo delle vicine, poi la media
    const gonfia = mezza.map((_, j) => Math.max(mezza[Math.max(0, j - 2)], mezza[Math.max(0, j - 1)], mezza[j], mezza[Math.min(N - 1, j + 1)], mezza[Math.min(N - 1, j + 2)]));
    const liscia = gonfia.map((_, j) => (gonfia[Math.max(0, j - 2)] + gonfia[Math.max(0, j - 1)] + gonfia[j] + gonfia[Math.min(N - 1, j + 1)] + gonfia[Math.min(N - 1, j + 2)]) / 5);
    const raggio = y => { const f = Math.min(N - 1.001, Math.max(0, y * N - 0.5)), j = Math.floor(f); return liscia[j] + (liscia[j + 1] - liscia[j]) * (f - j); };
    return { raggio, cima, nudo: yNudo, tronco: larghiTronco.length ? larghiTronco[larghiTronco.length >> 1] : 0.012, coloreChioma: media(chioma) ?? [0.1, 0.2, 0.06], coloreTronco: media(tronco) ?? [0.12, 0.1, 0.08] };
  });
}

// ---------- come è fatta ogni specie (per nome, come nell'atlante degli alberi) ----------
// fronda: il ciuffo di foglie nell'atlante del verde; rami: «aperti» (il tronco si divide in branche), «ombrello» (si divide in alto),
// «guida» (un fusto fino in cima coi rami attorno), «colonna» (solo il fusto: la chioma lo nasconde);
// posa: come stanno i cartoni («guscio» attorno alla chioma, «ritti», «pendenti», «piani» a palchi); lato: misura dei cartoni; fitto: quanti.
const STILI = [
  ['platano', { fronda: 'platano', corteccia: 'corteccia-platano', rami: 'aperti', branche: 5, lato: 1.05 }],
  ['tiglio', { fronda: 'tiglio', rami: 'aperti', branche: 5 }],
  ['ippocastano', { fronda: 'ippocastano', rami: 'aperti', branche: 5, lato: 1.1 }],
  ['alberello', { fronda: 'alberello', rami: 'aperti', branche: 4, fitto: 1.15 }],
  ['cipresso', { fronda: 'cipresso', rami: 'colonna', posa: 'ritti', fitto: 1.25 }],
  ['pino', { fronda: 'pino', corteccia: 'corteccia-pino', rami: 'ombrello', branche: 6, fitto: 1.1 }],
  ['bagolaro', { fronda: 'bagolaro', rami: 'aperti', branche: 6 }],
  ['magnolia', { fronda: 'magnolia', rami: 'guida', sale: 0.35, fitto: 1.1 }],
  ['cedro', { fronda: 'cedro', rami: 'guida', sale: -0.06, posa: 'piani', fitto: 1.2 }],
  ['carpino', { fronda: 'carpino', rami: 'guida', sale: 0.9, fitto: 1.15 }],
  ['betulla', { fronda: 'betulla', corteccia: 'corteccia-betulla', rami: 'guida', sale: 0.55, posa: 'pendenti', fitto: 0.75 }],
  ['lagerstroemia', { fronda: 'lagerstroemia', rami: 'aperti', branche: 4, fitto: 1.1 }],
];
const stileDi = nome => (STILI.find(([n]) => nome.startsWith(n)) ?? STILI[1])[1];
const LUCE = 1.42; // quanto sono chiare in media le fronde rispetto al colore della chioma fotografata

// Un albero: le fronde e il legno in due mucchi, in misure della fotografia (alto 1, col piede nell'origine).
function costruisci(q, st, sg, atl, seme) {
  const rnd = casuale(seme), H = q.altezza * (q.altezza > 8 ? 0.7 : 1) * 0.95; // l'altezza media in città, in metri: serve a dare la misura giusta a fronde e corteccia
  const yT = sg.cima * H, yC = Math.min(sg.nudo, sg.cima * 0.8) * H, Hc = yT - yC, Rm = y => sg.raggio(y / H) * H;
  let Rmax = 0; for (let k = 0; k <= 20; k++) Rmax = Math.max(Rmax, Rm(yC + Hc * k / 20));
  const celle = atl.celle[st.fronda] ?? atl.celle.tiglio, mediaF = [0, 1, 2].map(k => celle.reduce((s, c) => s + c.media[k], 0) / celle.length);
  const tF = sg.coloreChioma.map((v, k) => Math.min(2.4, Math.max(0.35, v / Math.max(0.01, mediaF[k])))); // la tinta che porta il ciuffo al colore della fotografia
  const corteccia = atl.cortecce[st.corteccia ?? 'corteccia'] ?? Object.values(atl.cortecce)[0], tL = sg.coloreTronco.map((v, k) => Math.min(3, Math.max(0.85, 2.1 * v / Math.max(0.01, corteccia?.media[k] ?? 0.2)))); // un po' più chiaro della fotografia: il tronco vero sta all'ombra della sua chioma
  const F = new Mucchio(), L = new Mucchio(), yM = yC + Hc * 0.45;
  const nor = (x, y, z) => { const a = x / Rmax, b = (y - yM) / (Hc * 0.55) + 0.3, c = z / Rmax, l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }; // la chioma prende luce come un volume tondo

  // --- le fronde: sul guscio della sagoma fatta girare, sotto la chioma, e qualcuna dentro
  const lato = (st.lato ?? 1) * Math.min(1.9, Math.max(0.6, Rmax * 0.38)), sotto = Rm(yC + Hc * 0.03), linea = [[sotto * 0.15, yC + Hc * 0.11], [sotto * 0.62, yC + Hc * 0.05], [sotto, yC]], K = 22;
  for (let k = 1; k <= K; k++) { const y = yC + Hc * k / K; linea.push([k === K ? 0 : Rm(y), y]); }
  const cumulo = [0]; for (let k = 0; k + 1 < linea.length; k++) cumulo.push(cumulo[k] + Math.PI * (linea[k][0] + linea[k + 1][0]) * Math.hypot(linea[k + 1][0] - linea[k][0], linea[k + 1][1] - linea[k][1]));
  const area = cumulo[cumulo.length - 1], coperto = celle.reduce((s, c) => s + c.copertura, 0) / celle.length;
  const quante = Math.round(Math.min(950, Math.max(36, area * 1.9 * (st.fitto ?? 1) / (lato * lato * Math.max(0.35, coperto)))));
  const lista = [], posa = st.posa ?? 'guscio', masse = [];
  // nelle latifoglie la chioma è fatta di masse (i palchi di foglie in cima ai rami): sfere appoggiate da dentro alla sagoma, con le fronde
  // sulla pelle. Così il contorno è mosso e fra una massa e l'altra resta dell'ombra, come nella fotografia
  if (posa === 'guscio') { const nM = Math.round(Math.min(26, Math.max(7, area / (lato * lato * 3))));
    for (let i = 0; i < nM; i++) { const b = cumulo[2] + (i + 0.2 + 0.6 * rnd()) / nM * (area - cumulo[2]); let k = 2; while (k + 2 < cumulo.length && cumulo[k + 1] < b) k++;
      const t = (b - cumulo[k]) / Math.max(1e-6, cumulo[k + 1] - cumulo[k]), ro = linea[k][0] + (linea[k + 1][0] - linea[k][0]) * t, y = linea[k][1] + (linea[k + 1][1] - linea[k][1]) * t;
      const r = Math.max(lato * 0.7, Math.min(Rmax * 0.52, Hc * 0.42, (0.34 + 0.2 * rnd()) * Math.max(ro, Rmax * 0.5))), rc = Math.max(0, ro - r * 0.9), th = i * 2.39996 + rnd() * 0.8;
      masse.push([rc * Math.cos(th), Math.max(yC + r * 0.5, Math.min(y, yT - r * 0.72)), rc * Math.sin(th), r]); } }
  for (let i = 0; i < quante * 1.28; i++) {
    const dentro = i >= quante, bersaglio = (dentro ? rnd() : (i + rnd()) / quante) * area; let k = 0; while (k + 2 < cumulo.length && cumulo[k + 1] < bersaglio) k++;
    const t = (bersaglio - cumulo[k]) / Math.max(1e-6, cumulo[k + 1] - cumulo[k]), a = linea[k], b = linea[k + 1], sottoChioma = k < 2;
    if (dentro && sottoChioma) continue;
    let ro = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, pieno = Math.max(0.05, ro), th = i * 2.39996 + rnd() * 0.6, cs = Math.cos(th), sn = Math.sin(th), nx, nyy, nz, verso = null, esposta = 1;
    if (masse.length && !sottoChioma) { // sulla pelle di una massa (o dentro, a riempire), guardando quasi sempre fuori dalla chioma
      const M = masse[i % masse.length]; let dx, dy, dz, q; do { dx = rnd() * 2 - 1; dy = rnd() * 2 - 1; dz = rnd() * 2 - 1; q = dx * dx + dy * dy + dz * dz; } while (q > 1 || q < 0.04);
      q = Math.sqrt(q); dx /= q; dy /= q; dz /= q; const mr = Math.hypot(M[0], M[2]);
      if (mr > 0.2 && (dx * M[0] + dz * M[2]) / mr < -0.3 && rnd() < 0.85) { dx = -dx; dz = -dz; }
      if (dy < -0.5 && rnd() < 0.6) dy = -dy;
      const kk = dentro ? 0.2 + 0.45 * rnd() : 0.8 + 0.22 * rnd(); let x = M[0] + dx * M[3] * kk, z = M[2] + dz * M[3] * kk; y = Math.min(yT - 0.02 * Hc, Math.max(yC, M[1] + dy * M[3] * 0.82 * kk));
      pieno = Math.max(0.05, Rm(y)); ro = Math.hypot(x, z); if (ro > pieno * 1.04) { x *= pieno * 1.04 / ro; z *= pieno * 1.04 / ro; ro = pieno * 1.04; }
      th = Math.atan2(z, x); cs = Math.cos(th); sn = Math.sin(th); verso = [dx, dy, dz]; esposta = mr > 0.2 ? 0.82 + 0.18 * Math.max(0, (dx * M[0] + dz * M[2]) / mr + 0.4 * dy) : 1;
      nx = dx + (rnd() - 0.5) * 0.9; nyy = dy + (rnd() - 0.5) * 0.9; nz = dz + (rnd() - 0.5) * 0.9;
    } else {
      ro *= dentro ? 0.28 + 0.42 * rnd() : sottoChioma ? 1 : 0.83 + 0.13 * rnd();
      // la normale del guscio in quel punto, e quella del cartone: di piatto contro il guscio, un po' storta
      let nr = b[1] - a[1], ny = -(b[0] - a[0]); const nl = Math.hypot(nr, ny) || 1; nr /= nl; ny /= nl;
      const storto = dentro ? 1.6 : 0.62; nx = nr * cs + (rnd() - 0.5) * storto; nyy = ny + (rnd() - 0.5) * storto; nz = nr * sn + (rnd() - 0.5) * storto;
      if (posa === 'piani' && !sottoChioma) { nx = nx * 0.4; nz = nz * 0.4; nyy = 1; } else if (posa === 'ritti' || posa === 'pendenti') { nx = cs + (rnd() - 0.5) * 0.9; nz = sn + (rnd() - 0.5) * 0.9; nyy = (rnd() - 0.5) * 0.25; }
    }
    const l = Math.hypot(nx, nyy, nz) || 1; nx /= l; nyy /= l; nz /= l;
    // due assi nel piano del cartone; nei cartoni ritti e pendenti il ciuffo resta in piedi, negli altri gira a caso
    let ax = nz, ay = 0, az = -nx; const al = Math.hypot(ax, az); if (al < 0.05) { ax = 1; az = 0; } else { ax /= al; az /= al; }
    let bx = nyy * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - nyy * ax; if (by < 0) { bx = -bx; by = -by; bz = -bz; }
    if (posa === 'guscio' || posa === 'piani' || sottoChioma) { const g = rnd() * 6.2832, cg = Math.cos(g), sg2 = Math.sin(g), a2 = [ax * cg + bx * sg2, ay * cg + by * sg2, az * cg + bz * sg2]; bx = -ax * sg2 + bx * cg; by = -ay * sg2 + by * cg; bz = -az * sg2 + bz * cg; ax = a2[0]; ay = a2[1]; az = a2[2]; }
    const m = lato * 0.5 * (0.8 + 0.5 * rnd()) * (dentro ? 1.1 : 1), mb = posa === 'pendenti' ? m * 1.35 : m, fondo = 1 - ro / pieno, hRel = (y - yC) / Hc;
    // più buio dentro la chioma e in basso, e ogni fronda appena diversa dalle altre
    const luce = (1 - 0.45 * liscio(0.06, 0.75, fondo)) * (0.82 + 0.24 * liscio(0, 0.7, hRel)) * (sottoChioma ? 0.8 : 1) * esposta * (0.88 + 0.24 * rnd()), caldo = 0.94 + 0.14 * rnd();
    lista.push({ C: [ro * cs, y - (posa === 'pendenti' ? mb * 0.5 : 0), ro * sn], A: [ax * m, ay * m, az * m], B: [bx * mb, by * mb, bz * mb], cella: celle[Math.floor(rnd() * celle.length)].uv,
      luce, caldo, verso, dentro, caso: dentro ? rnd() * 0.59 : rnd(), specchio: rnd() < 0.5 });
  }
  lista.sort((a, b) => b.caso - a.caso); // prima quelle che restano anche da lontano
  // la tinta: in media le fronde di fuori hanno il colore della fotografia, un poco più chiaro perché il solido si fa ombra da sé
  let somma = 0, fuori = 0; for (const f of lista) if (!f.dentro) { somma += f.luce; fuori++; }
  const norma = LUCE / (somma / Math.max(1, fuori)); let lontane = 0;
  for (const f of lista) { if (f.caso >= 0.6) lontane++; const k = f.luce * norma, v = f.verso;
    F.cartone(f.C, f.A, f.B, f.cella, [tF[0] * k * f.caldo, tF[1] * k, tF[2] * k * (2 - f.caldo)], f.caso, v ? (x, y, z) => { const n = nor(x, y, z), a = n[0] + v[0] * 0.8, b = n[1] + v[1] * 0.8, c = n[2] + v[2] * 0.8, q = Math.hypot(a, b, c) || 1; return [a / q, b / q, c / q]; } : nor, f.C, 0, 0, f.specchio); }

  // --- il legno: tronco, branche e rami
  const r0 = Math.max(0.045, sg.tronco * H), ombra = y => { const k = 1 - 0.38 * liscio(yC - Hc * 0.05, yC + Hc * 0.45, y); return [tL[0] * k, tL[1] * k, tL[2] * k]; };
  const curva = (da, a, piega, ra, rb, passi) => { const pt = []; for (let k = 0; k <= passi; k++) { const t = k / passi, u = 1 - t; pt.push([u * u * da[0] + 2 * u * t * piega[0] + t * t * a[0], u * u * da[1] + 2 * u * t * piega[1] + t * t * a[1], u * u * da[2] + 2 * u * t * piega[2] + t * t * a[2], ra + (rb - ra) * t ** 0.8]); } return pt; };
  const sbanda = k => (rnd() - 0.5) * k; let legnoLontano = 0;
  if (st.rami === 'aperti' || st.rami === 'ombrello') {
    const yF = st.rami === 'ombrello' ? yC - Hc * 0.04 : yC + Hc * 0.05, forca = [sbanda(0.02 * H), yF, sbanda(0.02 * H)], branche = [];
    L.tubo([[0, -0.3, 0, r0 * 1.55], [0, 0.3, 0, r0 * 1.14], [forca[0] * 0.5 + sbanda(r0), yF * 0.55, forca[2] * 0.5 + sbanda(r0), r0], [forca[0], forca[1], forca[2], r0 * 0.88]], 8, ombra);
    for (let i = 0; i < (st.branche ?? 5); i++) { const th = (i + rnd() * 0.6) / (st.branche ?? 5) * 6.2832, yt = st.rami === 'ombrello' ? yC + Hc * (0.28 + 0.3 * rnd()) : yC + Hc * (0.42 + 0.36 * rnd()), rt = (st.rami === 'ombrello' ? 0.72 : 0.6) * Rm(yt), cs = Math.cos(th), sn = Math.sin(th);
      const pt = curva([forca[0], yF - rnd() * 0.05 * Hc, forca[2]], [rt * cs, yt, rt * sn], [rt * 0.52 * cs, yF + (yt - yF) * 0.26, rt * 0.52 * sn], r0 * 0.52, r0 * 0.1, 4); L.tubo(pt, 6, ombra); branche.push([pt, th]); }
    L.tubo(curva(forca, [sbanda(0.1 * Rmax), yC + Hc * (st.rami === 'ombrello' ? 0.55 : 0.86), sbanda(0.1 * Rmax)], [sbanda(0.2 * Rmax), yF + Hc * 0.4, sbanda(0.2 * Rmax)], r0 * 0.6, 0.02, 4), 6, ombra);
    legnoLontano = L.i.length;
    for (const [pt, th] of branche) for (const k of [2, 3, 4]) { const da = pt[k], th2 = th + sbanda(1.7), y2 = Math.min(yT - Hc * 0.06, da[1] + Hc * (0.08 + 0.24 * rnd())), r2 = 0.86 * Rm(y2), a = [r2 * Math.cos(th2), y2, r2 * Math.sin(th2)];
      L.tubo(curva(da, a, [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2 + Hc * 0.05, (da[2] + a[2]) / 2], da[3] * 0.62, 0.012, 2), 4, ombra); }
  } else {
    const cimaFusto = yT * (st.rami === 'colonna' ? 0.85 : 0.965), fusto = [[0, -0.3, 0, r0 * 1.5], [0, 0.3, 0, r0 * 1.12]], rFusto = y => 0.02 + (r0 - 0.02) * Math.max(0, 1 - y / cimaFusto) ** 0.85;
    for (let k = 1; k <= 5; k++) { const y = 0.3 + (cimaFusto - 0.3) * k / 5; fusto.push([sbanda(r0 * 1.2), y, sbanda(r0 * 1.2), rFusto(y)]); }
    L.tubo(fusto, 8, ombra);
    if (st.rami === 'guida') { const quanti = Math.round(Math.min(16, Math.max(6, Hc / 0.85)));
      for (let i = 0; i < quanti; i++) { const y = yC + Hc * (0.03 + 0.84 * i / quanti), th = i * 2.39996 + rnd(), lungo = 0.84 * Rm(Math.min(yT, y + Hc * 0.04)), y2 = Math.min(yT - Hc * 0.03, y + (st.sale ?? 0.3) * lungo), cs = Math.cos(th), sn = Math.sin(th), lu = Math.max(0.2, (st.sale ?? 0) > 0.5 ? lungo * 0.8 : lungo);
        L.tubo(curva([0, y, 0], [lu * cs, y2, lu * sn], [lu * 0.5 * cs, (y + y2) / 2 + lu * 0.08, lu * 0.5 * sn], Math.max(0.02, rFusto(y) * 0.45), 0.012, 2), 4, ombra); } }
    legnoLontano = L.i.length;
  }
  return { fronde: F.scala(1 / H).chiudi(), legno: L.scala(1 / H).chiudi(), lontane: lontane * 6, legnoLontano, corteccia, quante: lista.length };
}

// ---------- gli alberi veri attorno a chi guarda ----------
// tessere: da lì si leggono gli alberi (t.alberiDati); foto: gli alberi fotografici (alberi.js), di cui si copiano specie, misure e tinte.
export function creaAlberi3D({ scene, tessere, foto, atlante, uniformi, qualita = {}, ombre = true }) {
  const alta = qualita.nome === 'alta', RAGGIO = alta ? 125 : 105, TETTO = alta ? 340 : 240, VICINO = 46, U = uniformi.uVicinoAlberi;
  const mat = materialiVerde({ tex: atlante.tex, uniformi, albero: true }), legni = new Map(), sagome = leggiSagome(foto);
  const legnoDi = c => { if (!legni.has(c)) legni.set(c, mat.legno(c?.tex ?? null)); return legni.get(c); };
  const istanze = (geo, m, ombra, quante) => { const o = new THREE.InstancedMesh(geo, m, quante); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = ombre; o.receiveShadow = true; o.customDepthMaterial = ombra;
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; };
  const insieme = (a, b) => { b.instanceMatrix = a.instanceMatrix; b.instanceColor = a.instanceColor; }; // fronde e legno di una specie hanno le stesse istanze
  const stessa = (geo, quanti) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setDrawRange(0, quanti); g.boundingSphere = geo.boundingSphere; return g; }; // la stessa geometria, disegnata solo in parte
  const specie = foto.specie.map((q, s) => {
    const a = costruisci(q, stileDi(q.specie), sagome[s], atlante, 7001 + s * 131), ml = legnoDi(a.corteccia);
    const fv = istanze(a.fronde, mat.foglie, mat.ombraFoglie, TETTO), lv = istanze(a.legno, ml, mat.ombraLegno, TETTO), fl = istanze(stessa(a.fronde, a.lontane), mat.foglie, mat.ombraFoglie, TETTO), ll = istanze(stessa(a.legno, a.legnoLontano), ml, mat.ombraLegno, TETTO);
    insieme(fv, lv); insieme(fl, ll);
    return { vicino: [fv, lv], lontano: [fl, ll], nV: 0, nL: 0, triangoli: [(a.fronde.index.count + a.legno.index.count) / 3, (a.lontane + a.legnoLontano) / 3], fronde: a.quante };
  });
  const M = new THREE.Matrix4(), c = new THREE.Color(), conta = new Uint16Array(RAGGIO + 1); let attivo = false, xR = 1e9, zR = 1e9, tR = 0, tU = 0, meta = 0;
  const spegni = () => { attivo = false; U.value.z = 0; xR = 1e9; for (const s of specie) for (const m of [...s.vicino, ...s.lontano]) { m.count = 0; m.visible = false; } };
  const perTessere = (x, z, fn) => { const L = tessere.lato; for (let j = Math.floor((z - RAGGIO) / L); j <= Math.floor((z + RAGGIO) / L); j++) for (let i = Math.floor((x - RAGGIO) / L); i <= Math.floor((x + RAGGIO) / L); i++) { const t = tessere.mappa.get(i + '_' + j); if (t?.stato === 'pronta' && t.alberiDati) fn(t); } };
  return {
    specie, sagome, raggio: RAGGIO, stato: { alberi: 0, raggio: 0 },
    // attorno al punto (x, z): i più vicini diventano alberi veri; «acceso» falso li toglie tutti (in volo alto non servono)
    aggiorna(ora, x, z, acceso) {
      if (!acceso) { if (attivo) spegni(); return; }
      // il centro segue chi guarda a ogni fotogramma; il raggio cresce piano verso quello che le istanze coprono
      U.value.x = x; U.value.y = z; U.value.z = Math.min(meta, U.value.z + Math.max(0, ora - tU) * 0.03); tU = ora;
      if (attivo && ora - tR < 500 && (x - xR) ** 2 + (z - zR) ** 2 < 9) return;
      attivo = true; tR = ora; xR = x; zR = z;
      // quanti alberi ci sono a ogni distanza: se sono troppi il raggio si accorcia
      conta.fill(0);
      perTessere(x, z, t => { const d = t.alberiDati; for (let o = 0; o < d.length; o += 5) { const q = (d[o] - x) ** 2 + (d[o + 2] - z) ** 2; if (q < RAGGIO * RAGGIO) conta[Math.floor(Math.sqrt(q))]++; } });
      let r = 0, n = 0; while (r < RAGGIO && n + conta[r] <= TETTO) n += conta[r++];
      for (const s of specie) s.nV = s.nL = 0;
      perTessere(x, z, t => { const d = t.alberiDati, forzate = t.specieForzate;
        for (let o = 0; o < d.length; o += 5) { const q = (d[o] - x) ** 2 + (d[o + 2] - z) ** 2; if (q >= r * r) continue;
          const s = specie[foto.posa(d, o, M, c, forzate ? forzate[o / 5] : -1)], da = q < VICINO * VICINO ? s.vicino[0] : s.lontano[0], k = q < VICINO * VICINO ? s.nV++ : s.nL++; da.setMatrixAt(k, M); da.setColorAt(k, c); } });
      for (const s of specie) { for (const m of s.vicino) { m.count = s.nV; m.visible = s.nV > 0; } for (const m of s.lontano) { m.count = s.nL; m.visible = s.nL > 0; }
        for (const m of [s.vicino[0], s.lontano[0]]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
      // dentro «meta» c'è solo il solido; da lì, per BANDA metri, il cambio a retino con la fotografia. Quattro metri di scorta per chi si muove fra un giro e l'altro
      meta = Math.max(0, r - BANDA - 4); if (U.value.z > meta) U.value.z = meta;
      this.stato.alberi = n; this.stato.raggio = r;
    },
  };
}
