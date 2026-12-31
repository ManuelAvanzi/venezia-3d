// I panni stesi e le altre «cose» che l'operaio prepara per ogni tessera (operaio-vita.js): fili da muro a muro con lenzuola e maglie,
// banchi del mercato e dei ricordi, pensiline e pontoni degli approdi, lanterne a muro e lampioni.
// Per ogni tessera una maglia sola, già in triangoli; il vento sta nello shader dei vertici (niente lavoro a ogni fotogramma),
// i vetri delle lanterne si accendono di sera e sotto ogni luce c'è un alone a terra, in una seconda maglia che di giorno non si disegna.
import * as THREE from 'three';

export class Cose {
  // tempo: { value } in secondi, quello della vita in strada
  constructor({ tempo, qualita = null }) {
    this.telefono = qualita?.nome === 'telefono'; this.uSera = { value: 0 }; this.accesi = false;
    const mat = this.materiale = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
    // «moto» per vertice: x quanto si sposta al vento (metri), y la fase, z quanto fa luce.
    // Le tre onde hanno periodi che dividono mille secondi: quando il tempo ricomincia da capo il panno non fa salti.
    mat.onBeforeCompile = sh => { sh.uniforms.uTempo = tempo; sh.uniforms.uSeraCose = this.uSera;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 moto;\nuniform float uTempo;\nvarying float vLume;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLume = moto.z;
        if (moto.x > 0.0) { float f = moto.y + position.x * 0.7 + position.z * 0.9;
          transformed += normal * moto.x * (sin(uTempo * 1.25664 + f) * 0.62 + sin(uTempo * 3.14159 + f * 1.7) * 0.3 + sin(uTempo * 5.02655 + f * 2.3 + position.y * 2.0) * 0.14); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeraCose;\nvarying float vLume;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vLume * (0.2 + 3.6 * uSeraCose);'); };
    mat.customProgramCacheKey = () => 'cose-vive';
    this.matAloni = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  }

  // le due maglie di una tessera (o niente, se l'operaio non ha mandato nulla): { cose, aloni }
  crea(vie) {
    const out = { cose: null, aloni: null }, attr = (a, n) => new THREE.BufferAttribute(a, n);
    if (vie.coseI?.length) { const g = new THREE.BufferGeometry();
      g.setAttribute('position', attr(vie.coseP, 3)); g.setAttribute('normal', attr(vie.coseN, 3)); g.setAttribute('color', attr(vie.coseC, 3)); g.setAttribute('moto', attr(vie.coseM, 3)); g.setIndex(attr(vie.coseI, 1));
      g.computeBoundingSphere(); g.boundingSphere.radius += 0.5;
      const m = out.cose = new THREE.Mesh(g, this.materiale); m.name = 'panni, banchi e lanterne'; m.castShadow = false; m.receiveShadow = true;
      m.userData.tutti = vie.coseI.length; m.userData.base = Math.min(vie.coseI.length, vie.conti?.[1] ?? vie.coseI.length); }
    if (vie.aloniI?.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(vie.aloniP, 3)); g.setAttribute('color', attr(vie.aloniC, 3)); g.setIndex(attr(vie.aloniI, 1)); g.computeBoundingSphere();
      const m = out.aloni = new THREE.Mesh(g, this.matAloni); m.name = 'luce della sera a terra'; m.visible = false; m.renderOrder = 2; m.castShadow = m.receiveShadow = false; }
    return out;
  }

  // quanto se ne vede secondo la distanza d della tessera: da lontano solo i teli e i vetri, da vicino anche corde, pali e cassette
  livello(u, d) {
    if (u.cose) { const m = u.cose; m.visible = d < (this.telefono ? 420 : 660); const quanti = d < (this.telefono ? 240 : 340) ? m.userData.tutti : m.userData.base; if (m.geometry.drawRange.count !== quanti) m.geometry.setDrawRange(0, quanti); m.castShadow = !this.telefono && d < 290; }
    if (u.aloni) u.aloni.visible = this.accesi && d < (this.telefono ? 700 : 1700); /* dall'alto, di notte, sono le pozze a disegnare la città */
  }

  sera(quanto) { this.uSera.value = quanto; this.matAloni.opacity = quanto; this.accesi = quanto > 0.02; }
}
