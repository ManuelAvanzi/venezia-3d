// Le sagome fotografiche: persone, ciclisti e scooter ritagliati da un atlante (public/tex/*.webp), che guardano sempre
// chi osserva girando solo attorno alla verticale. Ogni soggetto ha una o più viste: chi viene incontro mostra il viso,
// chi si allontana la schiena, chi passa di traverso il profilo (nell'atlante il profilo guarda a sinistra: si specchia da solo).
// Quale soggetto: sta nel rosso del colore dell'istanza. Nel verde quanto è chiaro, nel blu se va specchiato.
import * as THREE from 'three';

// Da vicino una sagoma lascia il posto al corpo vero (folla3d.js). Quanto se n'è già andata sta nel blu del colore dell'istanza, insieme allo
// specchio: blu = 0,5 * specchio + 0,45 * via (via da 0, tutta sagoma, a 1, sparita). Sfuma a retino, e il corpo sfuma al contrario con lo
// stesso retino: in ogni punto dello schermo c'è l'una o l'altro. Chi non scrive niente nel blu (0 o 1) vede le sagome di sempre.
export const RETINO = 'float retinoFolla(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }';
const CON_FOLLA = new URLSearchParams(globalThis.location?.search ?? '').get('folla') !== 'no';

// viste: 1 una sola (i seduti) · 2 fronte e spalle · 3 fronte, spalle e profilo. Ogni vista occupa righe / viste righe.
// bucata: la sagoma lascia il posto ai corpi veri (solo gli atlanti ricavati dagli avatar)
function sagome({ tex, colonne, righe, viste, alta, larga, anisotropia, chiave, bucata = false }) {
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, anisotropia);
  const perVista = righe / viste, quanti = colonne * perVista, U = { uGriglia: { value: new THREE.Vector4(colonne, righe, perVista, viste) }, uQuanti: { value: quanti } };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-larga / 2, 0, 0, larga / 2, 0, 0, larga / 2, alta, 0, -larga / 2, alta, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, alta / 2, 0), Math.max(alta, larga) * 0.75);

  const vertici = (sh, luce) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uGriglia; uniform float uQuanti;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
      #if defined(USE_MAP) && defined(USE_INSTANCING)
      {
        mat4 mS = modelMatrix * instanceMatrix; vec2 vS = normalize(cameraPosition.xz - mS[3].xz), hS = normalize(mS[0].xz);
        float chi = 0.0, specchio = 0.0, vista = 0.0, incontro = dot(hS, vS), uS = uv.x;
        #ifdef USE_INSTANCING_COLOR
        chi = min(uQuanti - 1.0, floor(instanceColor.r * uQuanti)); specchio = step(0.5, instanceColor.b);
        #endif
        if (uGriglia.w > 2.5) { vista = incontro > 0.6 ? 0.0 : incontro < -0.6 ? 1.0 : 2.0; if (vista > 1.5) specchio = step(0.0, hS.x * vS.y - hS.y * vS.x); }
        else if (uGriglia.w > 1.5) vista = incontro > 0.0 ? 0.0 : 1.0;
        if (specchio > 0.5) uS = 1.0 - uS;
        float col = mod(chi, uGriglia.x), riga = vista * uGriglia.z + floor(chi / uGriglia.x);
        vMapUv = vec2((col + mix(0.012, 0.988, uS)) / uGriglia.x, (uGriglia.y - 1.0 - riga + mix(0.004, 0.996, uv.y)) / uGriglia.y);
      }
      #endif`)
      .replace('#include <project_vertex>', `
      ${bucata ? 'vVia = 0.0;' : ''}
      #ifdef USE_INSTANCING
      mat4 mP = modelMatrix * instanceMatrix; vec3 versoP = vec3(cameraPosition.x - mP[3].x, 0.0, cameraPosition.z - mP[3].z); versoP = normalize(versoP);
      float scalaP = length(mP[1].xyz);
      vec4 mvPosition = viewMatrix * vec4(mP[3].xyz + vec3(versoP.z, 0.0, -versoP.x) * transformed.x * scalaP + vec3(0.0, transformed.y * scalaP, 0.0), 1.0);
      gl_Position = projectionMatrix * mvPosition;
      ${bucata ? `#ifdef USE_INSTANCING_COLOR\nvVia = fract(instanceColor.b * 2.0) / 0.9;\nif (vVia > ${luce ? '0.999' : '0.5'}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);\n#endif` : ''}
      ${luce ? '#ifndef FLAT_SHADED\nvNormal = normalize((viewMatrix * vec4(normalize(versoP + vec3(0.0, 0.7, 0.0)), 0.0)).xyz);\n#endif' : ''}
      #else
      #include <project_vertex>
      #endif`);
    if (luce) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz = vec3(instanceColor.g * 2.0);\n#endif');
    if (bucata) { // l'ombra passa di colpo a metà strada; la figura sfuma a retino
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vVia;');
      if (luce) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vVia;\n${RETINO}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vVia > retinoFolla(gl_FragCoord.xy)) discard;');
    }
  };
  const materiale = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); // nella mappa delle ombre la sagoma guarda il sole
  materiale.onBeforeCompile = sh => vertici(sh, true); materiale.customProgramCacheKey = () => 'sagome-' + chiave;
  const profondita = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.42 });
  profondita.onBeforeCompile = sh => vertici(sh, false); profondita.customProgramCacheKey = () => 'sagomeOmbra-' + chiave;
  // il colore dell'istanza: nel rosso quale soggetto, nel verde quanto è chiaro (tre toni), nel blu lo specchio
  const tinte = []; for (let k = 0; k < quanti * 6; k++) tinte.push(new THREE.Color((k % quanti + 0.5) / quanti, 0.43 + 0.035 * (Math.floor(k / quanti) % 3), Math.floor(k / (quanti * 3)) % 2));
  return { geo, materiale, profondita, tinte, quanti, alta, larga, viste };
}

// Carica un atlante e la sua descrizione (public/tex/<nome>.webp e .json). Senza i file torna null: chi chiama ripiega.
export async function caricaSagome(nome, { anisotropia, alta, viste }) {
  if (nome === 'seduti' && CON_FOLLA) { const s = await caricaSagome('seduti3d', { anisotropia, alta, viste }); if (s) return s; } // i seduti ricavati dagli avatar, se ci sono
  const dati = await fetch('/venezia-3d/tex/' + nome + '.json').then(r => r.ok ? r.json() : null, () => null); if (!dati) return null;
  const tex = await new THREE.TextureLoader().loadAsync('/venezia-3d/tex/' + nome + '.webp').catch(() => null); if (!tex) return null;
  const cella = Array.isArray(dati.cella) ? dati.cella : [dati.cella, dati.cella], colonne = dati.colonne, righe = dati.righe;
  const dv = dati.viste, v = viste ?? (typeof dv === 'number' ? dv : dv ? Object.keys(dv).length : righe >= 6 ? 3 : righe === 2 ? 2 : 1), metri = dati.metri ?? alta; // nel file le viste possono essere un numero o un elenco (fronte, spalle, profilo)
  return { ...sagome({ tex, colonne, righe, viste: v, alta: metri, larga: metri * cella[0] / cella[1], anisotropia, chiave: nome, bucata: !!dati.avatar }), dati };
}
// I passanti: l'atlante ricavato dagli avatar in tre dimensioni (persone3d: da vicino diventano corpi veri, vedi folla3d.js), altrimenti
// quello fotografico (sedici persone, tre viste), altrimenti il primo (otto persone, fronte e spalle). Con ?folla=no restano le fotografie.
export async function caricaPersone({ anisotropia, folla = CON_FOLLA }) {
  return (folla ? await caricaSagome('persone3d', { anisotropia, alta: 1.92 }) : null) ?? await caricaSagome('persone2', { anisotropia, alta: 1.8 }) ?? await caricaSagome('persone', { anisotropia, alta: 1.72, viste: 2 }); // nell'atlante fotografico l'adulto occupa 0,96 della cella: un metro e settantatré
}
