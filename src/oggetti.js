// Gli oggetti che la gente tiene in mano o porta addosso: telefono, macchina fotografica, cuffie, trolley, borsa, ombrello.
// Tutti fatti in codice, a istanze (una maglia per genere), rifatti a ogni quadro da folla3d.js per i soli corpi vicini: le sagome
// lontane non li hanno. I colori stanno nei vertici; le parti bianche prendono la tinta dell'istanza (la valigia, la borsa, il telo).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const colora = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const scatola = (lx, ly, lz, x, y, z, hex) => colora(new THREE.BoxGeometry(lx, ly, lz).translate(x, y, z), hex);
const tubo = (r, lungo, x, y, z, hex, asse = 'y', lati = 8, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, lungo, lati); if (asse === 'x') g.rotateZ(-Math.PI / 2); else if (asse === 'z') g.rotateX(Math.PI / 2); return colora(g.translate(x, y, z), hex); };
const NERO = '#17181a', FERRO = '#3b3d40', CHIARO = '#ffffff';

// Ogni oggetto ha la sua origine dove lo si tiene e i suoi assi: lo dice il commento. Misure in metri.
const GEO = {
  // telefono: in piedi lungo Y, lo schermo guarda +Z, l'origine al centro
  telefono: () => mergeGeometries([scatola(0.072, 0.148, 0.009, 0, 0, 0, NERO), scatola(0.064, 0.136, 0.002, 0, 0, 0.0052, '#2b3a55')]),
  // macchina fotografica: l'obiettivo guarda +X, Y in alto, l'origine al centro del corpo
  macchina: () => mergeGeometries([scatola(0.055, 0.082, 0.128, 0, 0, 0, NERO), scatola(0.04, 0.026, 0.05, -0.004, 0.052, 0, NERO), tubo(0.034, 0.06, 0.056, -0.004, 0, FERRO, 'x', 12, 0.03),
    tubo(0.027, 0.004, 0.088, -0.004, 0, '#4a5f78', 'x', 12), scatola(0.02, 0.012, 0.022, 0.004, 0.047, 0.045, '#8d9096')]),
  // cuffie: l'archetto passa sopra la testa da un orecchio all'altro (piano YZ), l'origine al centro della testa; raggio 1 = la testa (si scala)
  cuffie: () => { const arco = new THREE.TorusGeometry(1.06, 0.07, 6, 14, Math.PI).rotateY(Math.PI / 2); // mezzo anello sopra, nel piano YZ
    return mergeGeometries([colora(arco, NERO), tubo(0.36, 0.24, 0, -0.06, 1.04, NERO, 'z', 12), tubo(0.36, 0.24, 0, -0.06, -1.04, NERO, 'z', 12), tubo(0.26, 0.05, 0, -0.06, 1.17, '#6d7178', 'z', 12), tubo(0.26, 0.05, 0, -0.06, -1.17, '#6d7178', 'z', 12)]); },
  // trolley: in piedi a terra, l'origine a terra sotto la maniglia; la maniglia sta a 1 metro (si scala sull'altezza della mano); largo lungo Z
  trolley: () => mergeGeometries([scatola(0.24, 0.56, 0.38, 0, 0.34, 0, CHIARO), scatola(0.246, 0.03, 0.386, 0, 0.34, 0, '#8a8d92'), scatola(0.05, 0.3, 0.3, 0.13, 0.34, 0, '#d9d9d9'),
    tubo(0.03, 0.05, -0.09, 0.03, 0.15, NERO, 'z'), tubo(0.03, 0.05, -0.09, 0.03, -0.15, NERO, 'z'), tubo(0.03, 0.05, 0.09, 0.03, 0.15, NERO, 'z'), tubo(0.03, 0.05, 0.09, 0.03, -0.15, NERO, 'z'),
    tubo(0.009, 0.38, -0.08, 0.81, 0.09, FERRO), tubo(0.009, 0.38, -0.08, 0.81, -0.09, FERRO), scatola(0.03, 0.028, 0.22, -0.08, 1.0, 0, NERO)]),
  // borsa: una sporta appesa alla mano, l'origine in cima ai manici; larga lungo X (il verso in cui si cammina)
  borsa: () => { const manico = (x0, z, verso) => { const g = new THREE.BoxGeometry(0.008, 0.2, 0.008).rotateZ(verso * 0.5).translate(x0, -0.085, z); return colora(g, FERRO); };
    return mergeGeometries([scatola(0.27, 0.27, 0.1, 0, -0.3, 0, CHIARO), scatola(0.274, 0.012, 0.104, 0, -0.166, 0, '#cfcfcf'),
      manico(-0.048, 0.04, -1), manico(0.048, 0.04, 1), manico(-0.048, -0.04, -1), manico(0.048, -0.04, 1)]); },
  // ombrello: l'origine all'impugnatura, l'asta sale lungo Y, il telo in cima
  ombrello: () => { const telo = new THREE.ConeGeometry(0.54, 0.2, 8, 1, true).translate(0, 0.7, 0); // aperto sotto: il materiale ha due facce
    return mergeGeometries([colora(telo, CHIARO), tubo(0.008, 0.82, 0, 0.37, 0, FERRO), tubo(0.016, 0.12, 0, -0.02, 0, NERO), tubo(0.006, 0.05, 0, 0.82, 0, FERRO)]); },
};
// le tinte di ciò che è bianco nei vertici
export const TINTE_OGGETTI = { trolley: ['#27425e', '#7a1f24', '#2f2f33', '#4d6b3a', '#b5651d', '#6b6f76', '#8e3b5e'], borsa: ['#c9b48f', '#2c2c30', '#7d2a2a', '#3d5a80', '#d8d4cc', '#5b4636'],
  ombrello: ['#1d1f24', '#1d1f24', '#7a1f24', '#27425e', '#3f5d3a', '#c9a227', '#6a2c70'] };

export class Oggetti {
  constructor(gruppo, quanti) {
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide });
    this.maglie = {}; this.n = {}; this.tinte = {}; const bianco = new THREE.Color(1, 1, 1);
    for (const nome in GEO) { const m = this.maglie[nome] = new THREE.InstancedMesh(GEO[nome](), this.mat, quanti); m.name = 'oggetti-' + nome; m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let k = 0; k < quanti; k++) m.setColorAt(k, bianco); m.instanceColor.setUsage(THREE.DynamicDrawUsage); gruppo.add(m);
      this.n[nome] = 0; this.tinte[nome] = (TINTE_OGGETTI[nome] ?? ['#ffffff']).map(h => new THREE.Color(h)); }
    this.quanti = quanti;
  }
  inizia() { for (const nome in this.n) this.n[nome] = 0; }
  // matrice: nel mondo; seme (0..1) sceglie la tinta
  metti(nome, matrice, seme = 0) { const m = this.maglie[nome], k = this.n[nome]; if (k >= this.quanti) return; m.setMatrixAt(k, matrice); const t = this.tinte[nome]; m.setColorAt(k, t[Math.floor(seme * t.length) % t.length]); this.n[nome] = k + 1; }
  chiudi() { for (const nome in this.maglie) { const m = this.maglie[nome], n = this.n[nome]; if (m.count || n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } m.count = n; } }
}
