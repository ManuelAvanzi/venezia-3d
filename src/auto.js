// Le auto vere: modelli generati e alleggeriti (tools/auto-ai), ognuno con due geometrie (da vicino e da lontano) e quattro
// immagini: colore, ORM (nel rosso quanto è vernice, nel verde la ruvidezza, nel blu il metallo), normali, luci.
// La vernice è grigio chiaro: la tinge il colore dell'istanza, e solo lei. I vetri sono specchi scuri: ci si riflette il cielo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GIRO = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2, '-z': -Math.PI / 2 };

async function geometria(carica, file, v) {
  const g = await carica.loadAsync(file); g.scene.updateMatrixWorld(true); let geo = null;
  g.scene.traverse(o => { if (o.isMesh && !geo) geo = o.geometry.clone().applyMatrix4(o.matrixWorld); });
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
  geo.rotateY(GIRO[v.avanti] ?? 0); geo.computeBoundingBox();
  const b = geo.boundingBox, scala = v.lunghezza / (b.max.x - b.min.x);
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(scala, scala, scala);
  geo.clearGroups(); geo.addGroup(0, geo.index ? geo.index.count : geo.attributes.position.count, 0); geo.computeBoundingSphere();
  return geo;
}

// Quale modello tocca a ogni vettura: una tabella in cui ogni modello compare secondo il suo «peso» (indice.json; 1 se manca),
// distribuito in modo uniforme, così le berline sono tante e i furgoni pochi senza che si vedano file dello stesso modello.
export function sceltaAuto(lista, lunga = 40) {
  const pesi = lista.map(m => m.v?.peso ?? 1), tot = pesi.reduce((a, b) => a + b, 0) || 1, dati = pesi.map(() => 0), tab = new Uint8Array(lista.length ? lunga : 0);
  for (let i = 0; i < tab.length; i++) { let k = 0, piu = -1e9; pesi.forEach((q, j) => { const manca = q * (i + 1) / tot - dati[j]; if (manca > piu) { piu = manca; k = j; } }); dati[k]++; tab[i] = k; }
  return tab;
}

// voci: gli elementi di indice.json che hanno il campo «tex» (il nome comune delle quattro immagini)
export async function caricaAutoVere(voci, { riflessi, uniformi, anisotropia = 4 } = {}) {
  const carica = new GLTFLoader(), immagini = new THREE.TextureLoader(), fuori = [];
  const tex = async (file, colore) => { const t = await immagini.loadAsync(file); t.flipY = false; t.colorSpace = colore ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = anisotropia; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  await Promise.all(voci.map(async v => {
    try {
      const base = '/venezia-3d/modelli/' + v.tex;
      const [geo, geoLontano, colore, orm, normali, luci] = await Promise.all([geometria(carica, '/venezia-3d/modelli/' + v.file, v), v.lontano ? geometria(carica, '/venezia-3d/modelli/' + v.lontano, v) : null,
        tex(base + '-colore.webp', true), tex(base + '-orm.webp', false), tex(base + '-normali.webp', false), tex(base + '-luci.webp', true)]);
      const m = new THREE.MeshStandardMaterial({ map: colore, roughnessMap: orm, metalnessMap: orm, normalMap: normali, emissiveMap: luci, emissive: '#ffffff', roughness: 1, metalness: 1 });
      m.name = 'auto vera'; m.userData.tinge = true; m.userData.pronto = true;
      m.onBeforeCompile = sh => { sh.uniforms.uSera = uniformi?.uSera ?? { value: 0 };
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSera;')
          // il colore dell'istanza entra solo dove l'ORM dice «vernice»
          .replace('#include <color_fragment>', '#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\ndiffuseColor.rgb *= mix(vec3(1.0), vColor.rgb, texture2D(roughnessMap, vRoughnessMapUv).r);\n#endif')
          // fanali e fari: di giorno appena vivi, di sera accesi
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.25 + 3.2 * uSera;'); };
      m.customProgramCacheKey = () => 'autoVera';
      riflessi?.usa?.(m, 1.0);
      fuori.push({ geo, geoLontano, materiali: [m], v, vera: true, tinge: true });
    } catch (e) { console.warn('auto vera non caricata:', v.file, e); }
  }));
  return fuori.sort((a, b) => a.v.file < b.v.file ? -1 : 1);
}
