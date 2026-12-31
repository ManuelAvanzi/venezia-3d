// I gabbiani: girano in tondo sopra il bacino, i canali larghi e i mercati, e stanno posati su bricole, rive, pontili e lampioni.
// Dove, lo dice l'operaio (operaio-vita.js: «posatoi» e «voli» di ogni tessera). Un solo gruppo di istanze per tutta la città:
// le ali battono nello shader dei vertici, qui si muovono solo le poche decine di uccelli più vicini a chi guarda.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function geoGabbiano() { // il becco verso +X, lungo una sessantina di centimetri, un metro e trenta d'ali; «ala»: 0 sul corpo, ±1 in punta. Un'ottantina di triangoli: si vedono da lontano
  const pezzo = (g0, hex, ala = null) => { const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('ala', new THREE.BufferAttribute(ala ? new Float32Array(ala) : new Float32Array(n), 1)); return g; };
  const BIANCO = '#f3f3ee', GRIGIO = '#9aa3ab', NERO = '#26282b';
  const corpo = pezzo(new THREE.SphereGeometry(0.1, 6, 4).scale(2.3, 0.95, 1), BIANCO).translate(0, 0.2, 0);
  const testa = pezzo(new THREE.SphereGeometry(0.062, 5, 3), BIANCO).translate(0.21, 0.28, 0);
  const becco = pezzo(new THREE.ConeGeometry(0.018, 0.09, 4, 1, true).rotateZ(-Math.PI / 2), '#e3ae32').translate(0.3, 0.27, 0);
  const coda = pezzo(new THREE.BoxGeometry(0.17, 0.014, 0.11), BIANCO).translate(-0.29, 0.2, 0);
  const zampe = [1, -1].map(s => pezzo(new THREE.PlaneGeometry(0.018, 0.12).rotateY(Math.PI / 4), '#d9a070').translate(0.02, 0.06, 0.035 * s));
  const ala = s => { // tre pezzi: il braccio grigio, la mano grigia, la punta nera
    const z0 = 0.07 * s, z1 = 0.38 * s, z2 = 0.6 * s, z3 = 0.68 * s, y = 0.23, tri = (p, hex, pesi) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return pezzo(g, hex, pesi.map(v => v * s)); };
    return [
      tri([0.1, y, z0, -0.13, y, z0, -0.1, y, z1, 0.1, y, z0, -0.1, y, z1, 0.09, y, z1], GRIGIO, [0, 0, 0.5, 0, 0.5, 0.5]),
      tri([0.09, y, z1, -0.1, y, z1, -0.08, y, z2, 0.09, y, z1, -0.08, y, z2, 0.03, y, z2], GRIGIO, [0.5, 0.5, 0.88, 0.5, 0.88, 0.88]),
      tri([0.03, y, z2, -0.08, y, z2, -0.05, y, z3], NERO, [0.88, 0.88, 1]),
    ]; };
  return mergeGeometries([corpo, testa, becco, coda, ...zampe, ...ala(1), ...ala(-1)]);
}

export class Gabbiani {
  constructor({ scene, tempo, qualita = null }) {
    this.max = qualita?.nome === 'telefono' ? 30 : qualita?.nome === 'alta' ? 110 : 90;
    this.posatoi = new Map(); this.voli = new Map(); this.scelti = []; this.t = Math.random() * 100; this.prossima = 0; this.daRifare = true; this.sera = 0;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
    // il colore dell'istanza qui non tinge: il rosso dice se è in volo, il verde quanto batte le ali (poco quando plana)
    mat.onBeforeCompile = sh => { sh.uniforms.uTempo = tempo;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ala;\nuniform float uTempo;')
        .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = color.rgb;\n#endif')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING_COLOR
        { float inVolo = instanceColor.r, lato = sign(ala), punta = abs(ala);
          if (punta > 0.01) { float ang = inVolo * (0.1 + instanceColor.g * 0.62 * sin(uTempo * 7.53982 + float(gl_InstanceID) * 1.7 - punta * 0.9)), fuori = transformed.z - 0.07 * lato;
            transformed.z = 0.07 * lato + fuori * mix(0.13, cos(ang), inVolo); transformed.y += abs(fuori) * sin(ang) * inVolo - punta * 0.03 * (1.0 - inVolo); transformed.x -= abs(fuori) * 0.35 * (1.0 - inVolo); } }
        #endif`); };
    mat.customProgramCacheKey = () => 'gabbiani';
    const m = this.mesh = new THREE.InstancedMesh(geoGabbiano(), mat, this.max); m.name = 'gabbiani'; m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(0, 0, 0)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m);
    this.M = new THREE.Matrix4(); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(1, 1, 1); this.E = new THREE.Euler(0, 0, 0, 'YZX'); this.C = new THREE.Color();
  }

  entra(chiave, vie) {
    const p = vie.posatoi, v = vie.voli, posati = [], inVolo = [];
    for (let k = 0; p && k + 3 < p.length; k += 4) posati.push({ x: p[k], y: p[k + 1], z: p[k + 2], giro: p[k + 3], volo: null, d: 0 });
    for (let k = 0; v && k + 4 < v.length; k += 5) for (let q = 0; q < v[k + 4]; q++) inVolo.push({ x: v[k], z: v[k + 1], d: 0,
      volo: { r: v[k + 2] * (0.75 + Math.random() * 0.5), h: v[k + 3] + (Math.random() - 0.5) * 6, fase: Math.random() * 6.283, verso: Math.random() < 0.5 ? 1 : -1, passo: 6.5 + Math.random() * 3, f2: Math.random() * 6.283, px: v[k], pz: v[k + 1] } });
    if (posati.length) this.posatoi.set(chiave, posati); if (inVolo.length) this.voli.set(chiave, inVolo); this.daRifare = true;
  }
  esce(chiave) { if (this.posatoi.delete(chiave) | this.voli.delete(chiave)) this.daRifare = true; }
  ferma() { this.mesh.count = 0; }

  // sceglie i più vicini al punto guardato: prima chi vola (fino a metà dei posti), poi chi è posato. Ogni mezzo secondo, non a ogni quadro.
  sceglie(cx, cz, raggio) {
    const r2 = raggio * raggio, volano = [], posati = [];
    for (const l of this.voli.values()) for (const g of l) { g.d = (g.x - cx) ** 2 + (g.z - cz) ** 2; if (g.d < r2 * 1.5) volano.push(g); }
    for (const l of this.posatoi.values()) for (const g of l) { g.d = (g.x - cx) ** 2 + (g.z - cz) ** 2; if (g.d < r2) posati.push(g); }
    const perD = (a, b) => a.d - b.d; volano.sort(perD); posati.sort(perD);
    // di sera volano in pochi: gli altri sono già a dormire
    const quantiVolo = Math.min(volano.length, Math.round(this.max * 0.5 * (1 - 0.7 * this.sera)));
    this.scelti = [...volano.slice(0, quantiVolo), ...posati.slice(0, this.max - quantiVolo)];
  }

  aggiorna(dt, cx, cz, raggio, sera = 0) {
    this.t += dt; this.sera = sera; const t = this.t, { M, P, Q, S, E, C, mesh } = this;
    if (this.daRifare || t >= this.prossima) { this.sceglie(cx, cz, raggio); this.daRifare = false; this.prossima = t + 0.5; }
    let n = 0;
    for (const g of this.scelti) { const v = g.volo;
      if (!v) { P.set(g.x, g.y, g.z); E.set(0, g.giro + Math.sin(t * 0.21 + g.x) * 0.25, 0); C.setRGB(0, 0, 0); }
      else { // un giro largo, che si stringe e si allarga, sale e scende piano
        const a = v.fase + v.verso * t * v.passo / v.r, rr = v.r * (1 + 0.28 * Math.sin(t * 0.13 + v.f2)), x = g.x + Math.cos(a) * rr, z = g.z + Math.sin(a) * rr * 0.8, y = v.h + Math.sin(t * 0.17 + v.f2 * 2) * 2.6;
        const dx = x - v.px, dz = z - v.pz; if (dx * dx + dz * dz > 1e-6 && dx * dx + dz * dz < 4) v.ang = Math.atan2(-dz, dx); v.px = x; v.pz = z;
        P.set(x, y, z); E.set(v.verso * 0.32, v.ang ?? 0, Math.cos(t * 0.17 + v.f2 * 2) * 0.08);
        C.setRGB(1, 0.18 + 0.82 * THREE.MathUtils.smoothstep(Math.sin(t * 0.37 + v.fase * 3), 0.1, 0.7), 0); }
      Q.setFromEuler(E); mesh.setMatrixAt(n, M.compose(P, Q, S)); mesh.setColorAt(n++, C); }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
}
