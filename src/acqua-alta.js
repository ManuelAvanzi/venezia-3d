// L'acqua alta in Piazza San Marco: un velo d'acqua di una dozzina di centimetri sopra il selciato della Piazza, della Piazzetta, dei
// Leoncini e del Molo, che specchia la Basilica e le Procuratie, e le passerelle di legno su cavalletti lungo i percorsi principali.
//
// Il terreno della città è piatto a y = 1: l'acqua alta è quindi un secondo specchio d'acqua, più in alto della laguna, ritagliato sulla
// pianta vera della piazza (i contorni qui sotto vengono da tools/riferimenti/san-marco.json, gli stessi di luoghi/piazza-suolo.js).
// L'acqua non compare tutta insieme: sale piano e allaga prima le parti basse (davanti alla Basilica, la Piazzetta, il Molo), poi si
// allarga verso l'Ala Napoleonica, per pozze che si uniscono. Dove è bassa si vede il selciato; di sbieco fa da specchio.
// Tutto in codice: la pianta delle pozze è dipinta qui, le passerelle sono scatole.
//
//   import { creaAcquaAlta } from './acqua-alta.js';
//   const acquaAlta = creaAcquaAlta({ renderer, scene, acqua, cielo, uniformi: materiali.uniformi, leggera: telefono });
//   acquaAlta.imposta(true);                       sale (false: si ritira); imposta(true, true): subito
//   acquaAlta.aggiorna(dt);                        ogni fotogramma
//   if (!acquaAlta.rifletti(renderer, scene, camera)) acqua.rifletti(renderer, scene, camera);
//
//   acqua       l'oggetto di creaAcqua: se ne usano il tessuto delle onde, la qualità dei riflessi e l'elenco «nascosti»
//   cielo       l'oggetto di creaCielo (il cielo che il velo specchia); uniformi: quelle di materiali.js (uGiorno, uSera)
//   leggera     true sul telefono: il velo specchia solo il cielo e le passerelle sono semplificate
// rifletti disegna il riflesso della città nel velo, a definizione ridotta, e torna true se l'ha fatto. Lo fa un fotogramma sì e uno no,
// e solo se la piazza è in vista e vicina: in quei fotogrammi la pagina salta il riflesso della laguna, così il costo di un fotogramma
// non cresce (i due specchi si aggiornano a turno).
// Limiti: le passerelle si vedono ma non ci si sale (chi è in bici resta a terra, nell'acqua); l'acqua non entra negli edifici.
import * as THREE from 'three';
import { creaSpecchio, CIELO_GLSL, uniformiCielo } from './acqua.js';

// ---------- la pianta (metri di mondo: x est, z sud) ----------
// la Piazza coi Leoncini e la Piazzetta, prese larghe fin sotto i portici; il Molo dalla Zecca al Ponte della Paglia
const PIAZZA = [[43, 13.4], [-85.6, 64], [-106.6, 8.6], [26.4, -73.7], [45.9, -85.3], [46.3, -88.2], [58, -95.8], [69.4, -102.1], [80.9, -107.7], [79.9, -109.6], [85.6, -113.7], [91.4, -116.5], [90.6, -118.5], [96.8, -120.9],
  [106.2, -97.8], [89.6, -86], [57, -76], [71, -36], [73, -29], [54, -20], [45.8, -13.2], [34.5, -7.9], [38.8, 4], [50.5, -0.1], [53.9, 8.4]];
const PIAZZETTA = [[53, 8.8], [50.5, -0.1], [45.8, -13.2], [54, -20], [73, -29], [96, -27], [99, -19.5], [116.5, 44.4], [119.5, 54.6], [83.6, 87]];
const MOLO = [[84.4, 86.7], [118.4, 55.5], [189.6, 34.6], [194.5, 58.5], [192.5, 64], [116.5, 93.5], [52.5, 119], [45.5, 102.6]];
// la riva del Molo: una linea dritta da ponente a levante, lunga centocinquanta metri; l'acqua alta si ferma qualche metro prima
const RIVA = { o: [52.4, 116.9], a: [0.931, -0.364], lunga: 148, margine: 4.5 };
// l'asse della piazza, dal centro dell'Ala Napoleonica al portale maggiore della Basilica: lungo l'asse il selciato scende
const ASSE = { o: [-95.3, 35.9], a: [0.8817, -0.4718] };
const X0 = -122, X1 = 202, Z0 = -128, Z1 = 124;
// quanto è alta l'acqua sul selciato quando è tutta salita, e quanto è «alto» il selciato nei punti più alti (metri)
const LIVELLO = 0.115, DOSSO = 0.085;

// le passerelle: dall'Ala alla Basilica lungo l'asse della piazza; dalla Torre dell'Orologio, davanti alla Basilica e giù per la
// Piazzetta fino al Molo; lungo il Molo davanti al Palazzo Ducale, verso il Ponte della Paglia
const lungoAsse = (s, b) => [ASSE.o[0] + ASSE.a[0] * s - ASSE.a[1] * b, ASSE.o[1] + ASSE.a[1] * s + ASSE.a[0] * b];
const PASSERELLE = [
  [lungoAsse(15, 3.2), lungoAsse(179, 3.2)],
  [[33.9, -78.7], [110.3, 64]],
  [[110.3, 64], [179.6, 44.3]],
];

// un numero a caso, sempre lo stesso per la stessa casella
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function rumore(x, z) { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (caso(i, j) * (1 - u) + caso(i + 1, j) * u) * (1 - v) + (caso(i, j + 1) * (1 - u) + caso(i + 1, j + 1) * u) * v; }

// La pianta dipinta: nel rosso dove può stare l'acqua (1 nella piazza, sfumata a 0 dove finisce: le calli che escono, la riva);
// nel verde l'altezza del selciato (0 basso, 1 alto: un dosso di otto centimetri), da cui dipende dove l'acqua arriva prima.
function dipingiPianta(ppm) {
  const W = Math.round((X1 - X0) * ppm), H = Math.round((Z1 - Z0) * ppm), tela = document.createElement('canvas'); tela.width = W; tela.height = H;
  const c = tela.getContext('2d', { willReadFrequently: true }), mondo = () => c.setTransform(ppm, 0, 0, ppm, -X0 * ppm, -Z0 * ppm);
  const traccia = P => { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0], P[k][1]); c.closePath(); };
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); mondo(); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = 'round';
  // la Piazza e la Piazzetta, allargate di quattro metri: contro i muri l'orlo sfumato finisce dentro gli edifici, dove non si vede
  c.lineWidth = 8; for (const P of [PIAZZA, PIAZZETTA]) { traccia(P); c.fill(); c.stroke(); }
  // il Molo: solo la striscia dietro la riva
  c.save(); c.transform(RIVA.a[0], RIVA.a[1], -RIVA.a[1], RIVA.a[0], RIVA.o[0], RIVA.o[1]); c.beginPath(); c.rect(1, -70, RIVA.lunga - 2, 70 - RIVA.margine); c.clip(); mondo(); traccia(MOLO); c.fill(); c.restore();
  const px = c.getImageData(0, 0, W, H).data, n = W * H; let a = new Float32Array(n), b = new Float32Array(n);
  for (let k = 0; k < n; k++) a[k] = px[k * 4] / 255;
  // l'orlo si sfuma: tre passate di media su nove punti per verso (in tutto, una campana larga un paio di metri)
  const r = Math.max(1, Math.round(2 * ppm)), lato = 2 * r + 1;
  for (let giro = 0; giro < 3; giro++) {
    for (let j = 0; j < H; j++) { let s = 0; const o = j * W; for (let i = -r; i <= r; i++) s += a[o + Math.min(W - 1, Math.max(0, i))]; for (let i = 0; i < W; i++) { b[o + i] = s / lato; s += a[o + Math.min(W - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } }
    for (let i = 0; i < W; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[Math.min(H - 1, Math.max(0, j)) * W + i]; for (let j = 0; j < H; j++) { a[j * W + i] = s / lato; s += b[Math.min(H - 1, j + r + 1) * W + i] - b[Math.max(0, j - r) * W + i]; } }
  }
  const dati = new Uint8Array(n * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = X0 + (i + 0.5) / ppm, z = Z0 + (j + 0.5) / ppm, s = (x - ASSE.o[0]) * ASSE.a[0] + (z - ASSE.o[1]) * ASSE.a[1];
    // il selciato: alto verso l'Ala Napoleonica, basso davanti alla Basilica e in Piazzetta, con dossi e avvallamenti larghi qualche metro
    const rampa = Math.max(0, Math.min(1, (172 - s) / 172)), dossi = 0.62 * rumore(x / 17 + 31.4, z / 17 + 7.7) + 0.38 * rumore(x / 6.3 + 3.1, z / 6.3 + 55.2);
    dati[k * 4] = Math.round(a[k] * 255); dati[k * 4 + 1] = Math.round(255 * Math.max(0, Math.min(1, 0.58 * rampa + 0.42 * dossi))); dati[k * 4 + 3] = 255;
  }
  const mappa = new THREE.DataTexture(dati, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  mappa.magFilter = mappa.minFilter = THREE.LinearFilter; mappa.generateMipmaps = false; mappa.wrapS = mappa.wrapT = THREE.ClampToEdgeWrapping; mappa.colorSpace = THREE.NoColorSpace; mappa.needsUpdate = true;
  return { mappa, copre: a, W, H };
}

// il velo: una griglia di riquadri solo dove la pianta dice che l'acqua può arrivare (così non copre la laguna né i quartieri attorno)
function geometriaVelo(pianta, ppm, passo = 6) {
  const { copre, W, H } = pianta, pos = [], ind = [], nx = Math.ceil((X1 - X0) / passo), nz = Math.ceil((Z1 - Z0) / passo), vertici = new Map();
  const vertice = (i, j) => { const k = j * (nx + 1) + i; let v = vertici.get(k); if (v === undefined) { v = pos.length / 3; pos.push(X0 + i * passo, 0, Z0 + j * passo); vertici.set(k, v); } return v; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let c = 0; const a0 = Math.max(0, Math.floor((i - 0.5) * passo * ppm)), a1 = Math.min(W - 1, Math.ceil((i + 1.5) * passo * ppm)), b0 = Math.max(0, Math.floor((j - 0.5) * passo * ppm)), b1 = Math.min(H - 1, Math.ceil((j + 1.5) * passo * ppm));
    for (let b = b0; b <= b1 && c < 0.2; b += 2) for (let a = a0; a <= a1; a += 2) if (copre[b * W + a] > c) c = copre[b * W + a];
    if (c < 0.2) continue;
    const p = vertice(i, j), q = vertice(i + 1, j), r = vertice(i, j + 1), s = vertice(i + 1, j + 1); ind.push(p, r, q, q, r, s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// ---------- le passerelle: tavolati di legno su cavalletti di ferro, a moduli di quattro metri ----------
function geometriaPasserelle(leggera) {
  const pos = [], nor = [], col = [], LEGNI = ['#8f8573', '#857a68', '#9a907e', '#7c7262', '#93876f', '#a1978a'].map(h => new THREE.Color(h)), FERRO = new THREE.Color('#3f4345');
  const MODULO = 4, LARGA = 1.26, PIANO = 0.62, SPESSO = 0.045;
  // una scatola messa lungo la passerella: centro (lungo, in alto, di traverso) e mezze misure, nel telaio u (lungo) e n (di traverso)
  const scatola = (o, u, n, cl, cy, ct, ml, my, mt, tinta) => {
    const P = (a, b, c) => [o[0] + u[0] * (cl + a * ml) + n[0] * (ct + c * mt), cy + b * my, o[1] + u[1] * (cl + a * ml) + n[1] * (ct + c * mt)];
    const facce = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], [u[0], 0, u[1]]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1], [-u[0], 0, -u[1]]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [0, 1, 0]],
      [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [0, -1, 0]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [n[0], 0, n[1]]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [-n[0], 0, -n[1]]]];
    for (const f of facce) for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P(...f[k])); nor.push(...f[4]); col.push(tinta.r, tinta.g, tinta.b); }
  };
  PASSERELLE.forEach((linea, quale) => {
    const [a, b] = linea, lunga = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / lunga, (b[1] - a[1]) / lunga], n = [-u[1], u[0]], moduli = Math.max(1, Math.round(lunga / MODULO)), passo = lunga / moduli;
    for (let m = 0; m < moduli; m++) {
      const c0 = (m + 0.5) * passo;
      // il tavolato: tre tavole per modulo, ognuna del suo colore (sul telefono una sola)
      if (leggera) scatola(a, u, n, c0, PIANO - SPESSO / 2, 0, passo / 2 - 0.01, SPESSO / 2, LARGA / 2, LEGNI[(m * 5 + quale) % LEGNI.length]);
      else for (let t = 0; t < 3; t++) scatola(a, u, n, c0, PIANO - SPESSO / 2, (t - 1) * LARGA / 3, passo / 2 - 0.012, SPESSO / 2, LARGA / 6 - 0.006, LEGNI[Math.floor(caso(m * 3 + t, quale + 9) * LEGNI.length)]);
    }
    // i cavalletti: due gambe, la traversa che regge le tavole e, più in basso, il tirante
    for (let m = 0; m <= moduli; m++) {
      const c0 = Math.min(lunga - 0.12, Math.max(0.12, m * passo)), alto = PIANO - SPESSO;
      for (const lato of [-1, 1]) scatola(a, u, n, c0, alto / 2, lato * (LARGA / 2 - 0.1), 0.024, alto / 2, 0.024, FERRO);
      scatola(a, u, n, c0, alto - 0.03, 0, 0.03, 0.03, LARGA / 2, FERRO);
      if (!leggera) scatola(a, u, n, c0, 0.2, 0, 0.016, 0.016, LARGA / 2 - 0.1, FERRO);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

const VERTICI = `
varying vec2 vMondo;
#include <fog_pars_vertex>
void main() {
  vec4 mondo = modelMatrix * vec4(position, 1.0); vMondo = mondo.xz;
  vec4 mvPosition = viewMatrix * mondo; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PUNTINI = `
uniform sampler2D tPianta, tOnde; uniform vec4 uRiquadro, uDerivaA; uniform float uLivello, uMosso, uGiorno, uSera, uQuota; uniform vec3 uCorpo;
${CIELO_GLSL}
#ifdef CON_RIFLESSO
uniform sampler2D tRiflesso; uniform mat4 uMatriceR; uniform float uRiflesso;
#endif
varying vec2 vMondo;
#include <fog_pars_fragment>
void main() {
  // quanta acqua c'è qui sopra il selciato: il livello meno l'altezza del selciato; dove la pianta finisce il fondo «sale» e l'acqua si ritira
  vec4 pianta = texture2D(tPianta, (vMondo - uRiquadro.xy) * uRiquadro.zw);
  float prof = uLivello - pianta.g * ${DOSSO.toFixed(3)} - (1.0 - pianta.r) * 0.2, bagnato = smoothstep(0.0, 0.012, prof);
  if (bagnato < 0.004) discard;
  vec3 P = vec3(vMondo.x, uQuota, vMondo.y), verso = cameraPosition - P;
  float dist = max(length(verso), 0.001); vec3 V = verso / dist;
  // un velo d'acqua quasi fermo: increspature minute, ancora più piccole dove l'acqua è bassa
  const mat2 GIRO = mat2(0.8, 0.6, -0.6, 0.8);
  vec4 o1 = texture2D(tOnde, vMondo * 0.41 + uDerivaA.xy), o2 = texture2D(tOnde, GIRO * vMondo * 0.23 + uDerivaA.zw);
  vec2 pend = ((o1.rg - 0.5) + (o2.rg - 0.5) * GIRO) * (uMosso * (1.0 - smoothstep(10.0, 220.0, dist)) * clamp(prof / 0.05, 0.25, 1.0));
  vec3 N = normalize(vec3(-pend.x, 1.0, -pend.y));
  // poco specchio guardando in giù (si vede il selciato), molto di sbieco
  float cosNV = max(dot(N, V), 0.0), fres = 0.035 + 0.965 * pow(1.0 - min(1.0, cosNV + 0.015), 4.4);
  vec3 R = reflect(-V, N), specchio = acquaCielo(normalize(vec3(R.x, abs(R.y) + 0.012, R.z)));
  #ifdef CON_RIFLESSO
  vec4 q = uMatriceR * vec4(P + vec3(R.x, max(R.y, 0.0), R.z) * (3.0 + dist * 0.1), 1.0), q0 = uMatriceR * vec4(P, 1.0);
  vec4 citta = texture2D(tRiflesso, clamp(q.xy / max(q.w, 0.0001), 0.002, 0.998)), ferma = texture2D(tRiflesso, clamp(q0.xy / max(q0.w, 0.0001), 0.002, 0.998));
  citta = (citta + ferma * (1.0 - citta.a)) * uRiflesso;
  specchio = specchio * (1.0 - citta.a) + citta.rgb;
  #endif
  specchio *= mix(vec3(1.0), vec3(0.86, 0.76, 0.66), uSera);
  // l'acqua bassa è trasparente e scurisce appena la pietra; dove è più alta prende un poco del suo verde
  float velo = 0.1 + 0.2 * clamp(prof / 0.1, 0.0, 1.0), alfa = fres + velo * (1.0 - fres);
  vec3 colore = specchio * fres + uCorpo * (0.08 + 0.5 * uGiorno) * velo * (1.0 - fres);
  gl_FragColor = vec4(colore / max(alfa, 0.001), alfa * bagnato);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <premultiplied_alpha_fragment>
}`;

export function creaAcquaAlta({ renderer, scene, acqua = null, cielo = null, uniformi = {}, leggera = false } = {}) {
  const ppm = leggera ? 1 : 2, pianta = dipingiPianta(ppm), cieloU = cielo?.uniformi ?? null, QUOTA = 1.005;
  const U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]);
  Object.assign(U, {
    tPianta: { value: pianta.mappa }, uRiquadro: { value: new THREE.Vector4(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0)) }, uLivello: { value: 0 }, uQuota: { value: QUOTA }, uMosso: { value: 0.1 },
    tOnde: acqua?.uniformi.tOnde ?? { value: null }, uDerivaA: acqua?.uniformi.uDerivaA ?? { value: new THREE.Vector4() },
    uGiorno: uniformi.uGiorno ?? { value: 1 }, uSera: uniformi.uSera ?? { value: 0 }, uCorpo: { value: new THREE.Color('#4f7067') },
    tRiflesso: { value: null }, uMatriceR: { value: new THREE.Matrix4() }, uRiflesso: { value: 0 },
  }, uniformiCielo(cieloU, uniformi));
  const materiale = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERTICI, fragmentShader: PUNTINI, fog: true, transparent: true, premultipliedAlpha: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  materiale.name = 'acqua alta'; if (cieloU) materiale.defines.CON_CIELO = '';
  const velo = new THREE.Mesh(geometriaVelo(pianta, ppm), materiale); velo.name = 'acqua alta'; velo.position.y = QUOTA; velo.visible = false;
  // prima di ogni altra cosa trasparente: gli aloni dei lampioni e i vetri si sommano sopra l'acqua, non sotto
  velo.renderOrder = -1;
  const passerelle = new THREE.Mesh(geometriaPasserelle(leggera), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }));
  passerelle.name = 'passerelle dell\'acqua alta'; passerelle.position.y = 1; passerelle.castShadow = passerelle.receiveShadow = true; passerelle.visible = false;
  scene.add(velo, passerelle);

  // ---------- il riflesso della città nel velo ----------
  const conCitta = !leggera && !!acqua && acqua.riflessi > 0;
  const specchio = conCitta ? creaSpecchio({ renderer, quota: QUOTA, sotto: 0.02, nome: 'acqua-alta.riflesso' }) : null;
  if (specchio) { U.tRiflesso.value = specchio.trama; materiale.defines.CON_RIFLESSO = ''; }
  // nel riflesso della laguna il velo non si disegna; nel riflesso del velo non si disegnano la laguna e la cupola del cielo
  acqua?.nascosti.push(velo);
  const nascosti = [velo]; if (acqua) nascosti.push(acqua.mesh); if (cielo?.cupola) nascosti.push(cielo.cupola);
  const occhio = new THREE.Vector3(), CENTRO = new THREE.Vector3((X0 + X1) / 2, 1, (Z0 + Z1) / 2), scatola = new THREE.Box3(new THREE.Vector3(X0, 0.9, Z0), new THREE.Vector3(X1, 1.3, Z1)), tronco = new THREE.Frustum(), vista = new THREE.Matrix4();
  let vuole = 0, livello = 0, disegnato = false, turno = false;

  function posa() {
    // l'acqua sale e scende piano, senza scatti; le passerelle si alzano da terra quando comincia ad arrivare
    const k = livello * livello * (3 - 2 * livello), su = THREE.MathUtils.smoothstep(livello, 0.04, 0.3);
    U.uLivello.value = LIVELLO * k; velo.position.y = U.uQuota.value = QUOTA + LIVELLO * k; if (specchio) specchio.quota = velo.position.y;
    velo.visible = livello > 0.001; passerelle.visible = su > 0.001; passerelle.scale.y = Math.max(0.001, su);
  }
  function imposta(si, subito = false) { vuole = si ? 1 : 0; if (subito) { livello = vuole; posa(); } return vuole === 1; }
  function aggiorna(dt) {
    if (livello === vuole) return;
    // una quindicina di secondi per salire, una decina per ritirarsi
    const passo = Math.max(0, dt); livello = vuole > livello ? Math.min(1, livello + passo / 15) : Math.max(0, livello - passo / 10); posa();
  }
  function rifletti(r, s, c) {
    if (!specchio || !velo.visible) return false;
    c.updateWorldMatrix(true, false); occhio.setFromMatrixPosition(c.matrixWorld);
    // da molto in alto o da lontano la città nel velo non si distingue: resta il cielo
    const alto = occhio.y - velo.position.y, forza = alto > 0.02 ? (1 - THREE.MathUtils.smoothstep(alto, 90, 180)) * (1 - THREE.MathUtils.smoothstep(occhio.distanceTo(CENTRO), 500, 800)) : 0;
    U.uRiflesso.value = forza;
    if (forza <= 0) return false;
    tronco.setFromProjectionMatrix(vista.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    if (!tronco.intersectsBox(scatola)) return false;
    // un fotogramma sì e uno no: l'altro tocca al riflesso della laguna
    turno = !turno; if (disegnato && !turno) return false;
    if (!specchio.disegna(r, s, c, Math.min(0.5, acqua.riflessi), nascosti)) return false;
    U.uMatriceR.value.copy(specchio.matrice); disegnato = true;
    return true;
  }
  function butta() {
    scene.remove(velo, passerelle); velo.geometry.dispose(); materiale.dispose(); pianta.mappa.dispose(); passerelle.geometry.dispose(); passerelle.material.dispose(); specchio?.butta();
    if (acqua) { const k = acqua.nascosti.indexOf(velo); if (k >= 0) acqua.nascosti.splice(k, 1); }
  }
  posa();
  return { velo, passerelle, uniformi: U, imposta, aggiorna, rifletti, butta, get attiva() { return vuole === 1; }, get livello() { return livello; }, get bersaglio() { return specchio?.bersaglio ?? null; } };
}
