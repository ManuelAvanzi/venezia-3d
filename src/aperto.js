// La mappa «canale stretto / laguna»: per ogni punto della città, quanto è aperta l'acqua lì attorno (0 in un rio fra le case,
// 1 in laguna o in mezzo al Canal Grande). L'acqua (acqua.js) la legge per tenere quasi ferma e più scura l'acqua dei rii,
// dove il vento non entra e dal cielo arriva poca luce, e mossa e chiara quella della laguna.
// Si costruisce da sola, man mano che arrivano le tessere: di ogni tessera si guarda la griglia «dove si cammina e dove si naviga»
// (metro per metro), si conta quanta acqua c'è in ogni casella di otto metri e si fa la media su una finestra di cinquantasei.
// Dove le tessere non sono ancora arrivate vale «aperto»: da lontano è tutta laguna.
//
//   import { creaAperto } from './aperto.js';
//   const aperto = creaAperto({ lato: 400, tessere: indice.tessere });      tessere: { i0, i1, j0, j1 }, gli indici estremi
//   acqua.usaAperto(aperto);                                                l'oggetto ha già mappa, x0, z0, x1, z1
//   aperto.entra(t);                                                        per ogni tessera arrivata: t.i, t.j, t.piano
import * as THREE from 'three';

// il lato di una casella della mappa, in metri, e di quante caselle si allarga la media da ogni parte
const CASELLA = 8, GIRO = 3;

export function creaAperto({ lato = 400, tessere }) {
  const perTessera = Math.round(lato / CASELLA), i0 = tessere.i0, j0 = tessere.j0, W = (tessere.i1 - i0 + 1) * perTessera, H = (tessere.j1 - j0 + 1) * perTessera;
  // quanta acqua c'è in ogni casella (1: tutta acqua, anche dove non si sa ancora) e ciò che legge l'acqua
  const frazione = new Float32Array(W * H).fill(1), dati = new Uint8Array(W * H).fill(255);
  const mappa = new THREE.DataTexture(dati, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  mappa.name = 'acqua aperta'; mappa.magFilter = mappa.minFilter = THREE.LinearFilter; mappa.generateMipmaps = false; mappa.wrapS = mappa.wrapT = THREE.ClampToEdgeWrapping; mappa.colorSpace = THREE.NoColorSpace; mappa.unpackAlignment = 1; mappa.needsUpdate = true;
  const finestra = (2 * GIRO + 1) ** 2, viste = new Set();

  function entra(t) {
    const g = t?.piano; if (!g || g.length !== lato * lato) return;
    const chiave = t.i + '_' + t.j; if (viste.has(chiave)) return; viste.add(chiave);
    const a0 = (t.i - i0) * perTessera, b0 = (t.j - j0) * perTessera; if (a0 < 0 || b0 < 0 || a0 + perTessera > W || b0 + perTessera > H) return;
    // l'acqua di ogni casella: dove la griglia dice zero, o dove una barca passa sotto un ponte
    for (let b = 0; b < perTessera; b++) for (let a = 0; a < perTessera; a++) {
      let n = 0;
      for (let z = b * CASELLA, z1 = z + CASELLA; z < z1; z++) for (let x = a * CASELLA, x1 = x + CASELLA, o = z * lato; x < x1; x++) { const v = g[o + x]; if (v === 0 || (v & 128) !== 0) n++; }
      frazione[(b0 + b) * W + a0 + a] = n / (CASELLA * CASELLA);
    }
    // la media attorno, rifatta per la tessera e per l'orlo delle vicine; fuori dalla mappa è laguna
    for (let b = Math.max(0, b0 - GIRO), bf = Math.min(H, b0 + perTessera + GIRO); b < bf; b++) for (let a = Math.max(0, a0 - GIRO), af = Math.min(W, a0 + perTessera + GIRO); a < af; a++) {
      let s = 0;
      for (let q = b - GIRO; q <= b + GIRO; q++) for (let p = a - GIRO; p <= a + GIRO; p++) s += q < 0 || q >= H || p < 0 || p >= W ? 1 : frazione[q * W + p];
      const m = Math.max(0, Math.min(1, (s / finestra - 0.12) / 0.63));
      dati[b * W + a] = Math.round(255 * m * m * (3 - 2 * m));
    }
    mappa.needsUpdate = true;
  }

  // quanto è aperta l'acqua in un punto del mondo (0..1): per le prove
  function leggi(x, z) { const a = Math.floor(x / CASELLA) - i0 * perTessera, b = Math.floor(z / CASELLA) - j0 * perTessera; return a < 0 || b < 0 || a >= W || b >= H ? 1 : dati[b * W + a] / 255; }

  return { mappa, x0: i0 * lato, z0: j0 * lato, x1: (tessere.i1 + 1) * lato, z1: (tessere.j1 + 1) * lato, entra, leggi, butta: () => mappa.dispose() };
}
