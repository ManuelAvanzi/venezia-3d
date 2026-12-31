// I modelli veri (auto, alberi) di public/modelli: ognuno ridotto a una sola geometria a gruppi (uno per materiale),
// posata a terra, in metri, col muso verso +X. E «Vicini»: attorno a chi guarda, auto in sosta e alberi sono questi modelli;
// più in là restano le sagome leggere delle tessere, che il materiale fa sparire dove c'è già il modello.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { caricaAutoVere, sceltaAuto } from './auto.js';

export const riflessi = { usa: null }; // chi tiene l'ambiente del cielo lo mette qui: usa(materiale, forza)

const GIRO = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2, '-z': -Math.PI / 2 };

export async function caricaModelli({ telefono = false, uniformi = null, anisotropia = 4, autoVecchie = false } = {}) {
  const out = { auto: [], albero: [], arredo: [], barche: [] };
  const indice = await fetch('/venezia-3d/modelli/indice.json').then(r => r.ok ? r.json() : null, () => null); if (!indice) return out;
  const carica = new GLTFLoader();
  // le auto vere (generate, con vernice che si tinge e vetri a specchio): se ci sono, quelle stilizzate restano fuori
  const vere = autoVecchie ? [] : await caricaAutoVere((indice.modelli ?? indice).filter(v => v.tex && v.genere === 'auto' && !(telefono && v.telefono === false)), { riflessi, uniformi, anisotropia });
  // le barche di Venezia, modellate in codice (barche.js)
  try { const m = await import('./barche.js'); out.barche = await m.creaBarche({ riflessi, uniformi, telefono }); out.tinteBarche = m.TINTE_BARCHE ?? null; } catch (e) { console.warn('barche non caricate:', e); }
  await Promise.all((indice.modelli ?? indice).filter(v => !v.tex && !/retro|cipresso|bidone/.test(v.file) && !(vere.length && v.genere === 'auto')).map(async v => { // le auto in stile anni Novanta e le sagome troppo povere restano fuori
    try {
      const g = await carica.loadAsync('/venezia-3d/modelli/' + v.file); g.scene.updateMatrixWorld(true);
      const pezzi = []; let conColore = false;
      g.scene.traverse(o => { if (o.isMesh && o.geometry?.attributes.position) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.vertexColors && o.geometry.attributes.color) conColore = true; pezzi.push([o, m]); } });
      const perMateriale = new Map();
      for (const [o, m] of pezzi) {
        let geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (geo.index) geo = geo.toNonIndexed();
        if (!geo.attributes.normal) geo.computeVertexNormals();
        const n = geo.attributes.position.count;
        if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
        if (conColore && !(m.vertexColors && geo.attributes.color)) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
        if (conColore && geo.attributes.color.itemSize !== 3) { const c = geo.attributes.color, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.getX(i); a[i * 3 + 1] = c.getY(i); a[i * 3 + 2] = c.getZ(i); } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
        for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(conColore && k === 'color')) geo.deleteAttribute(k);
        for (const k of ['position', 'normal', 'uv', 'color']) { const a = geo.attributes[k]; if (a && (a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array) || a.normalized)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let q = 0; q < a.itemSize; q++) f[i * a.itemSize + q] = a.getComponent(i, q); geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } }
        geo.morphAttributes = {};
        if (!perMateriale.has(m)) perMateriale.set(m, []); perMateriale.get(m).push(geo);
      }
      const materiali = [...perMateriale.keys()]; let geo = mergeGeometries(materiali.map(m => mergeGeometries(perMateriale.get(m))), true);
      if (v.genere === 'auto') geo = toCreasedNormals(geo, 0.75); // le lamiere tornano curve: gli spigoli restano solo dove la piega è netta
      geo.rotateY(GIRO[v.avanti] ?? 0); geo.computeBoundingBox();
      const b = geo.boundingBox, lungo = b.max.x - b.min.x, alto = b.max.y - b.min.y;
      const scala = v.genere === 'auto' ? (v.lunghezza ?? (lungo > 3.2 && lungo < 5.6 ? lungo : 4.1)) / lungo : v.genere === 'albero' ? (alto > 5 && alto < 12 ? 1 : 7.6 / alto) : v.altezza ? v.altezza / alto : 1;
      if (v.genere !== 'albero') geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); // gli alberi hanno già l'origine al piede del tronco, con le radici sotto
      geo.scale(scala, scala, scala); geo.computeBoundingSphere();
      for (const m of materiali) {
        if (m.transparent || m.alphaTest > 0 || m.alphaMap || /foglie|foglia|leaf|leaves/i.test(m.name)) { m.transparent = false; m.alphaTest = m.alphaTest || 0.5; m.side = THREE.DoubleSide; m.userData.foglie = true; }
        m.metalness = Math.min(m.metalness ?? 0, 0.3); if (m.map) m.map.anisotropy = 4;
      }
      (out[v.genere] ?? out.arredo).push({ geo, materiali, v });
    } catch (e) { console.warn('modello non caricato:', v.file, e); }
  }));
  for (const k of ['auto', 'albero', 'arredo']) out[k].sort((a, b) => a.v.file < b.v.file ? -1 : 1);
  if (vere.length) out.auto = vere;
  return out;
}

// Il colore dell'istanza tinge solo la carrozzeria: gli altri materiali lo ignorano.
function senzaTinta(m) { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = vec3(1.0);\n#ifdef USE_COLOR\nvColor.rgb = color.rgb;\n#endif\n#endif'); }; m.customProgramCacheKey = () => 'senzaTinta'; }
export function preparaAuto(modello) { // carrozzerie e telai (bianchi, senza fotografia) prendono il colore dell'istanza; il resto tiene il suo
  let tinge = false;
  for (const m of modello.materiali) { if (m.userData.tinge) { tinge = true; continue; } const si = /carrozzeria|telaio/.test(m.name) && !m.map; tinge ||= si; if (m.userData.pronto) continue; m.userData.pronto = true;
    if (si) { m.color.set('#ffffff'); m.roughness = 0.3; m.metalness = 0.3; riflessi.usa?.(m, 0.85); } else senzaTinta(m);
    if (m.name === 'vetri') { m.color.set('#4d5762'); m.roughness = 0.07; m.metalness = 0.9; riflessi.usa?.(m, 1.0); } }
  return tinge;
}

export class Vicini {
  constructor({ scene, modelli, tessere, uniformi, qualita }) {
    this.tessere = tessere; this.U = uniformi; this.x = 1e9; this.z = 1e9; this.t = 0; this.attivo = false;
    this.raggioAuto = qualita.autoVereFinoA; this.raggioAlberi = qualita.alberiVeriFinoA;
    const gruppo = (lista, quante, ombra) => lista.map(mod => { const m = new THREE.InstancedMesh(mod.geo, mod.materiali, quante); m.count = 0; m.frustumCulled = false; m.castShadow = ombra; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
    this.auto = this.raggioAuto ? gruppo(modelli.auto, qualita.autoVere, true) : [];
    this.autoL = this.auto.map((_, k) => modelli.auto[k].geoLontano ? gruppo([{ geo: modelli.auto[k].geoLontano, materiali: modelli.auto[k].materiali }], qualita.autoVere * 4, true)[0] : null); this.vicinoAuto = qualita.autoVereVicino ?? 36;
    this.alberi = this.raggioAlberi ? gruppo(modelli.albero, qualita.alberiVeri, true) : [];
    for (const mod of modelli.auto) mod.tinge = preparaAuto(mod);
    this.tingeAuto = modelli.auto.map(m => m.tinge); this.tinteDi = modelli.auto.map(m => m.v?.tinte ?? null); this.sceltaAuto = sceltaAuto(modelli.auto);
    // le chiome fatte di foglie in trasparenza fanno ombra con la loro sagoma, non col rettangolo che le porta
    for (const mod of modelli.albero) for (const q of mod.materiali) if (q.userData.foglie && !q.userData.pronto) { q.userData.pronto = true; // le foglie lasciano passare la luce
      q.onBeforeCompile = sh => { sh.uniforms.uGiorno = uniformi.uGiorno; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGiorno;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.03 + 0.4 * uGiorno);'); }; q.customProgramCacheKey = () => 'foglie'; }
    for (const m of this.alberi) { const foglie = m.material.find(q => q.userData.foglie && q.map); if (foglie) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: foglie.map, alphaTest: 0.5, side: THREE.DoubleSide }); }
    this.M = new THREE.Matrix4(); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0); this.c = new THREE.Color();
  }

  // attorno al punto (x, z): riempie le istanze coi più vicini; «acceso» falso le svuota (in volo alto non servono)
  aggiorna(ora, x, z, acceso, tinteAuto, verdi) {
    if (!this.auto.length && !this.alberi.length) return;
    if (!acceso) { if (this.attivo) { this.attivo = false; for (const m of [...this.auto, ...this.autoL, ...this.alberi]) if (m) m.count = 0; this.U.uVicinoAuto.value.z = this.U.uVicinoAlberi.value.z = 0; this.x = 1e9; } return; }
    if (this.attivo && ora - this.t < 220 && Math.hypot(x - this.x, z - this.z) < 6) return;
    this.attivo = true; this.t = ora; this.x = x; this.z = z;
    const { M, P, Q, S, Y, c } = this, L = this.tessere.lato;
    const tessereVicine = r => { const l = []; for (let j = Math.floor((z - r) / L); j <= Math.floor((z + r) / L); j++) for (let i = Math.floor((x - r) / L); i <= Math.floor((x + r) / L); i++) { const t = this.tessere.mappa.get(i + '_' + j); if (t?.stato === 'pronta') l.push(t); } return l; };
    if (this.auto.length) {
      const r = this.raggioAuto, nV = this.auto.map(() => 0), nL = this.auto.map(() => 0), N = this.auto.length, V2 = this.vicinoAuto ** 2; S.set(1, 1, 1); let pieno = false;
      for (const t of tessereVicine(r)) { const d = t.autoFerme; if (!d) continue;
        for (let o = 0; o < d.length; o += 5) { const d2 = (d[o] - x) ** 2 + (d[o + 2] - z) ** 2; if (d2 > r * r) continue; const k = this.sceltaAuto[(o / 5 + d[o + 4]) % this.sceltaAuto.length], tn = this.tinteDi[k], m = d2 > V2 && this.autoL[k] || this.auto[k], n = m === this.auto[k] ? nV : nL; if (n[k] >= m.instanceMatrix.count) { pieno = true; continue; }
          P.set(d[o], d[o + 1], d[o + 2]); Q.setFromAxisAngle(Y, d[o + 3]); m.setMatrixAt(n[k], M.compose(P, Q, S)); m.setColorAt(n[k]++, this.tingeAuto[k] ? tinteAuto[tn ? tn[d[o + 4] % tn.length] : d[o + 4] % tinteAuto.length] : c.setRGB(1, 1, 1)); } }
      this.auto.forEach((m, k) => { m.count = nV[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
      this.autoL.forEach((m, k) => { if (m) { m.count = nL[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } });
      this.U.uVicinoAuto.value.set(x, z, pieno ? 0 : r); // se non ci stanno tutte, restano le sagome
    }
    if (this.alberi.length) {
      const r = this.raggioAlberi, n = this.alberi.map(() => 0), N = this.alberi.length; let pieno = false;
      for (const t of tessereVicine(r)) { const d = t.alberiDati; if (!d) continue;
        for (let o = 0; o < d.length; o += 5) { if ((d[o] - x) ** 2 + (d[o + 2] - z) ** 2 > r * r) continue; const q = d[o + 4], k = Math.floor(q * 7919) % N, m = this.alberi[k]; if (n[k] >= m.instanceMatrix.count) { pieno = true; continue; }
          const sc = d[o + 3]; P.set(d[o], d[o + 1] - 0.15, d[o + 2]); Q.setFromAxisAngle(Y, q * 6.283); S.set(sc * (0.9 + q * 0.2), sc, sc * (0.9 + q * 0.2)); m.setMatrixAt(n[k], M.compose(P, Q, S));
          m.setColorAt(n[k]++, c.copy(verdi[Math.floor(q * 997) % verdi.length]).lerp(BIANCO, 0.55).multiplyScalar(1.25)); } }
      this.alberi.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
      this.U.uVicinoAlberi.value.set(x, z, pieno ? 0 : r);
    }
  }
}
const BIANCO = new THREE.Color(1, 1, 1);

// Aggiunta ai materiali delle sagome: l'istanza sparisce dove, attorno a chi guarda, c'è già il modello vero.
export function buco(sh, uniforme, nome) {
  sh.uniforms[nome] = uniforme;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 ${nome};`).replace('#include <project_vertex>', `#ifdef USE_INSTANCING\nif (${nome}.z > 0.0 && distance(instanceMatrix[3].xz, ${nome}.xy) < ${nome}.z) transformed *= 0.0;\n#endif\n#include <project_vertex>`);
}
