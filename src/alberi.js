// Gli alberi fotografici: ogni albero è una fotografia ritagliata stesa su due piani verticali incrociati, più un piano
// orizzontale con la chioma vista dall'alto. Sei triangoli per albero, a qualsiasi distanza.
// L'atlante (public/tex/alberi2.webp, 4 × 4) ha dodici specie viste di lato e quattro chiome viste dall'alto; se manca
// si ripiega sul primo (alberi.webp, 4 × 2: sei specie e due chiome). Le misure stanno nel file .json accanto.
import * as THREE from 'three';
import { buco } from './modelli.js';

// Il passaggio fra la fotografia e l'albero vero (alberi3d.js): attorno a chi guarda, entro uVicinoAlberi.z metri, c'è il solido;
// nei BANDA metri seguenti i due si danno il cambio a retino (un punto all'uno, un punto all'altro), poi resta la fotografia.
export const BANDA = 8;
export function sfuma(sh, uniforme, foto) { // foto: vero per la fotografia (sparisce da vicino), falso per il solido (sparisce da lontano)
  sh.uniforms.uVicinoAlberi = uniforme;
  if (!sh.vertexShader.includes('uniform vec3 uVicinoAlberi;')) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uVicinoAlberi;');
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSfuma;')
    .replace('#include <project_vertex>', `#ifdef USE_INSTANCING\nvSfuma = uVicinoAlberi.z > 0.0 ? 1.0 - smoothstep(uVicinoAlberi.z, uVicinoAlberi.z + ${BANDA.toFixed(1)}, distance(instanceMatrix[3].xz, uVicinoAlberi.xy)) : 0.0;\n#else\nvSfuma = 0.0;\n#endif\n#include <project_vertex>`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSfuma;\nfloat retino(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }')
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (foto ? 'if (vSfuma > 0.001 && retino(gl_FragCoord.xy) < vSfuma) discard;' : 'if (vSfuma < 0.999 && retino(gl_FragCoord.xy) >= vSfuma) discard;'));
}

// quanto è frequente ogni specie lungo le strade e nei giardini di Brescia (per nome: vale per tutti e due gli atlanti)
const FREQUENZA = { platano: 0.15, tiglio: 0.2, ippocastano: 0.1, 'alberello giovane': 0.14, cipresso: 0.03, 'pino domestico': 0.03, bagolaro: 0.13, magnolia: 0.06, cedro: 0.03, carpino: 0.07, betulla: 0.03, lagerstroemia: 0.03 };
const MAX = 12;

export async function caricaAlberi({ uniformi, anisotropia, ombre }) {
  let dati = null, tex = null;
  for (const nome of ['alberi2', 'alberi']) {
    dati = await fetch('/venezia-3d/tex/' + nome + '.json').then(r => r.ok ? r.json() : null, () => null); if (!dati) continue;
    tex = await new THREE.TextureLoader().loadAsync('/venezia-3d/tex/' + nome + '.webp').catch(() => null); if (tex) break;
  }
  if (!tex || !dati?.alberi) return null;
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, anisotropia);
  const COL = dati.colonne, RIGHE = dati.righe, lati = dati.alberi.filter(a => a.vista === 'lato').slice(0, MAX), alti = dati.alberi.filter(a => a.vista === 'alto');
  const specie = lati.map(a => ({ ...a, peso: Object.entries(FREQUENZA).find(([n]) => a.specie.startsWith(n))?.[1] ?? 0.05, cima: a.alto ?? alti[(a.specie.includes('cipresso') || a.specie.includes('pino')) && alti.length > 1 ? 1 : 0]?.indice ?? 0 }));
  const somma = specie.reduce((s, a) => s + a.peso, 0); let fin = 0; for (const a of specie) { fin += a.peso / somma; a.fino = fin; }
  const riempi = f => { const v = specie.map(f); while (v.length < MAX) v.push(v[0]); return v; };
  const U = { uLarga: { value: riempi(s => Math.min(1, s.larga * 1.02)) }, uCima: { value: riempi(s => s.tronco + (1 - s.tronco) * 0.58) }, uCella: { value: riempi(s => s.indice) }, uAlto: { value: riempi(s => s.cima) },
    uGriglia: { value: new THREE.Vector2(COL, RIGHE) }, uGiorno: uniformi.uGiorno, uTempo: uniformi.uTempo ?? { value: 0 } };

  // la sagoma di base: alta 1, larga 1, col piede nell'origine
  const pos = [], uv = [], parte = [], ind = [];
  const quadro = (a, b, c, d, p) => { const o = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(0, 0, 1, 0, 1, 1, 0, 1); parte.push(p, p, p, p); ind.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quadro([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0], 0); quadro([0, 0, 0.5], [0, 0, -0.5], [0, 1, -0.5], [0, 1, 0.5], 0);
  quadro([-0.5, 0.6, 0.5], [0.5, 0.6, 0.5], [0.5, 0.6, -0.5], [-0.5, 0.6, -0.5], 1);
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); base.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); base.setAttribute('parte', new THREE.Float32BufferAttribute(parte, 1));
  base.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, k) => k % 3 === 1 ? 1 : 0), 3)); base.setIndex(ind);

  const vertici = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float parte, specie; uniform float uLarga[${MAX}], uCima[${MAX}], uCella[${MAX}], uAlto[${MAX}], uTempo; uniform vec2 uGriglia;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
      { int ks = int(specie + 0.5); float sp = parte > 0.5 ? uAlto[ks] : uCella[ks]; vMapUv = (vec2(mod(sp, uGriglia.x), uGriglia.y - 1.0 - floor(sp / uGriglia.x)) + mix(vec2(0.004), vec2(0.996), uv)) / uGriglia; }
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      if (parte > 0.5) { // la chioma dall'alto serve solo a chi sta sopra l'albero (e al sole, per l'ombra): da sotto sparisce
        int k = int(specie + 0.5); transformed.xz *= uLarga[k]; transformed.y = uCima[k];
        #ifdef USE_INSTANCING
        { vec3 dC = cameraPosition - instanceMatrix[3].xyz; if (dC.y - instanceMatrix[1].y * 0.9 < length(dC.xz) * 0.5) transformed *= 0.0; } // e anche a chi la guarda di striscio: sembrerebbe un disco che taglia l'albero
        #endif
      }
      #ifdef USE_INSTANCING
      { // il vento: la chioma ondeggia piano, il piede sta fermo; ogni albero col suo tempo
        float fase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23, su = transformed.y * transformed.y;
        transformed.x += su * (sin(uTempo * 1.1 + fase) * 0.022 + sin(uTempo * 2.7 + fase * 1.7) * 0.008);
        transformed.z += su * (cos(uTempo * 0.9 + fase * 1.3) * 0.018 + sin(uTempo * 3.1 + fase) * 0.006);
      }
      #endif`);
    // dove c'è l'albero vero (alberi3d.js) la fotografia sparisce: di netto dentro il raggio, a retino sul bordo
    if (uniformi.uVicinoAlberi) { buco(sh, uniformi.uVicinoAlberi, 'uVicinoAlberi'); sfuma(sh, uniformi.uVicinoAlberi, true); }
  };
  const materiale = new THREE.MeshStandardMaterial({ map: tex, color: '#c9c9c9', alphaTest: 0.38, side: THREE.DoubleSide, roughness: 1, metalness: 0 }); // la fotografia è già illuminata: il sole della scena non deve sbiancarla
  materiale.onBeforeCompile = sh => {
    vertici(sh);
    // la luce: come se la chioma fosse un volume tondo, non due cartoni; e le foglie lasciano passare il sole
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(position.x * 1.5, (position.y - 0.5) * 1.1 + 0.5, position.z * 1.5));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGiorno;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.02 + 0.17 * uGiorno);');
  };
  materiale.customProgramCacheKey = () => 'alberiFoto';
  const profondita = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.38, side: THREE.DoubleSide });
  profondita.onBeforeCompile = vertici; profondita.customProgramCacheKey = () => 'alberiFotoOmbra';

  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const caso = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const scegli = r => { let s = 0; while (s < specie.length - 1 && r > specie[s].fino) s++; return s; };
  // Specie, posto, misura e tinta di un albero: d è l'elenco dell'operaio, o dove comincia l'albero. Scrive la matrice in Mo e la tinta in co,
  // rende la specie. La usano la fotografia e il solido che la sostituisce da vicino (alberi3d.js): così avvicinandosi l'albero non cambia.
  const posa = (d, o, Mo, co, forzata = -1) => {
    const sc = d[o + 3], r = d[o + 4], r2 = r * 7919 % 1, r3 = r * 104729 % 1;
    // un filare, un giardino: gli alberi vicini sono quasi tutti della stessa specie (a zone di una settantina di metri)
    const s = forzata >= 0 ? forzata : scegli(r2 < 0.72 ? caso(Math.floor(d[o] / 70), Math.floor(d[o + 2] / 70), 1) : r * 31337 % 1);
    const q = specie[s], alto = q.altezza * (q.altezza > 8 ? 0.7 : 1) * (0.75 + 0.4 * r3) * THREE.MathUtils.clamp(sc, 0.75, 1.25) // in città gli alberi sono potati: più bassi dell'albero adulto di campagna
     , largo = alto * (q.alta ?? 0.97) > 0 ? alto * (0.92 + 0.16 * r) : alto;
    P.set(d[o], d[o + 1] - 0.05, d[o + 2]); Q.setFromAxisAngle(Y, r * 6.283); S.set(largo, alto, largo); Mo.compose(P, Q, S);
    const v = 0.86 + 0.2 * r3; co.setRGB(v, v * (0.97 + 0.06 * r2), v * 0.96);
    return s;
  };
  return {
    materiale, tex, specie, posa, colonne: COL, righe: RIGHE,
    // d: (x, y, z, scala, caso) per albero, come lo manda l'operaio; forzate: la specie di ognuno, per le pagine di prova
    crea(d, forzate = null) {
      const n = d.length / 5, geo = base.clone(), sp = new Float32Array(n), m = new THREE.InstancedMesh(geo, materiale, n);
      for (let k = 0; k < n; k++) { sp[k] = posa(d, k * 5, M, c, forzate ? forzate[k] : -1); m.setMatrixAt(k, M); m.setColorAt(k, c); }
      geo.setAttribute('specie', new THREE.InstancedBufferAttribute(sp, 1));
      m.customDepthMaterial = profondita; m.castShadow = ombre; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.foto = true;
      return m;
    },
  };
}
