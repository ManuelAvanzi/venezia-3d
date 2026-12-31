// I dettagli vivi: gli stormi di piccioni nelle piazze (beccano, si alzano in volo, tornano a posarsi) e le fontane con l'acqua.
// I dati arrivano con le tessere: dove stanno gli stormi e le fontane lo decide l'operaio.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function geoPiccione() { // il becco verso +X, lungo una trentina di centimetri; «ala» dice quali vertici battono: ±1 la punta delle ali
  const pezzo = (g0, hex, ala = 0) => { const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('ala', new THREE.BufferAttribute(new Float32Array(n).fill(ala), 1)); return g; };
  const corpo = pezzo(new THREE.SphereGeometry(0.075, 8, 6).scale(1.7, 0.95, 1), '#8d939b').translate(0, 0.11, 0);
  const testa = pezzo(new THREE.SphereGeometry(0.042, 7, 5), '#6f7781').translate(0.125, 0.19, 0);
  const becco = pezzo(new THREE.ConeGeometry(0.012, 0.04, 4).rotateZ(-Math.PI / 2), '#3a3a38').translate(0.18, 0.185, 0);
  const coda = pezzo(new THREE.BoxGeometry(0.11, 0.012, 0.07), '#5d646d').translate(-0.16, 0.1, 0);
  const ala = s => { // un triangolo largo: la base sul fianco, la punta in fuori
    const g = new THREE.BufferGeometry(), z0 = 0.05 * s, z1 = 0.3 * s;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.07, 0.14, z0, -0.1, 0.14, z0, -0.06, 0.14, z1, 0.07, 0.14, z0, -0.06, 0.14, z1, 0.03, 0.14, z1 * 0.85], 3));
    g.computeVertexNormals(); const t = pezzo(g, '#767d86'); t.setAttribute('ala', new THREE.Float32BufferAttribute([0, 0, s, 0, s, s * 0.85], 1)); return t; };
  return mergeGeometries([corpo, testa, becco, coda, ala(1), ala(-1)]);
}

export class Vivi {
  // tempo: { value } in secondi (lo fa avanzare la vita in strada); specchia: dà ai materiali lucidi il cielo da riflettere
  constructor({ scene, quota, tempo, qualita, specchia = null, alVolo = null }) {
    this.scene = scene; this.quota = quota; this.tempo = tempo; this.alVolo = alVolo; this.stormi = new Map(); this.fontane = new Map(); this.tutte = []; this.attivi = [];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => { sh.uniforms.uTempo = tempo;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ala;\nuniform float uTempo;')
        .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = color.rgb;\n#endif') // il colore dell'istanza qui non tinge: porta quanto l'ala è aperta
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING_COLOR
        { float inVolo = instanceColor.r, lato = sign(ala), punta = abs(ala);
          float ang = inVolo * (0.25 + 0.95 * sin(uTempo * 26.0 + float(gl_InstanceID) * 1.7)); // in volo l'ala batte; a terra è chiusa sul fianco
          float fuori = transformed.z - 0.05 * lato;
          if (punta > 0.01) { transformed.z = 0.05 * lato + fuori * mix(0.16, cos(ang), inVolo); transformed.y += abs(fuori) * sin(ang) * inVolo; }
          transformed.y += sin(uTempo * 7.0 + float(gl_InstanceID) * 2.3) * 0.012 * (1.0 - inVolo) * step(0.1, position.x); } // a terra la testa becca
        #endif`); };
    mat.customProgramCacheKey = () => 'piccioni';
    this.max = qualita.piccioni ?? 160;
    this.piccioni = new THREE.InstancedMesh(geoPiccione(), mat, this.max); this.piccioni.count = 0; this.piccioni.frustumCulled = false; this.piccioni.castShadow = true;
    this.piccioni.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.piccioni.setColorAt(0, new THREE.Color(0, 0, 0)); this.piccioni.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(this.piccioni);
    this.M = new THREE.Matrix4(); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(1, 1, 1); this.Y = new THREE.Vector3(0, 1, 0); this.E = new THREE.Euler(0, 0, 0, 'YZX'); this.C = new THREE.Color();

    // ---- le fontane: una vasca di pietra, l'acqua, un catino in mezzo e il getto che ricade
    const pietra = new THREE.MeshStandardMaterial({ color: '#b5ad9c', roughness: 0.9 });
    this.matAcqua = new THREE.MeshStandardMaterial({ color: '#4f7d86', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86 }); specchia?.(this.matAcqua, 1.3);
    this.matAcqua.onBeforeCompile = sh => { sh.uniforms.uTempo = tempo;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOnda;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnda = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTempo; varying vec2 vOnda;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + 0.09 * vec3(sin(vOnda.x * 9.0 + uTempo * 2.6) + sin(vOnda.y * 13.0 - uTempo * 3.1), sin(vOnda.y * 8.0 + uTempo * 2.2) + sin(vOnda.x * 15.0 + uTempo * 3.4), 0.0));'); };
    // il velo d'acqua che cade: strisce chiare che scorrono verso il basso
    const tela = document.createElement('canvas'); tela.width = 64; tela.height = 128; const c = tela.getContext('2d');
    for (let x = 0; x < 64; x += 2) { const forza = 0.25 + Math.random() * 0.75; for (let y = 0; y < 128; y += 4) { c.fillStyle = `rgba(235,246,250,${(forza * (0.25 + 0.75 * Math.random())).toFixed(2)})`; c.fillRect(x, y, 2, 4); } }
    this.velo = new THREE.CanvasTexture(tela); this.velo.wrapS = this.velo.wrapT = THREE.RepeatWrapping; this.velo.colorSpace = THREE.SRGBColorSpace;
    this.matVelo = new THREE.MeshBasicMaterial({ map: this.velo, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, fog: true });
    const giro = (punti, seg = 28) => new THREE.LatheGeometry(punti.map(p => new THREE.Vector2(p[0], p[1])), seg);
    this.pezzi = { // tutto per una vasca di raggio 1: si scala col raggio vero
      vasca: giro([[1.06, -0.4], [1.06, 0.42], [1.0, 0.5], [0.86, 0.5], [0.82, 0.44], [0.82, 0.1]]),
      acqua: new THREE.CircleGeometry(0.84, 28).rotateX(-Math.PI / 2).translate(0, 0.36, 0),
      stelo: giro([[0.2, 0.1], [0.13, 0.3], [0.08, 0.75], [0.1, 0.95], [0.34, 1.06], [0.36, 1.12], [0.3, 1.12], [0.06, 1.02], [0.05, 1.3], [0.0, 1.34]], 16),
      catino: new THREE.CircleGeometry(0.31, 16).rotateX(-Math.PI / 2).translate(0, 1.1, 0),
      getto: giro([[0.012, 1.3], [0.03, 1.78], [0.1, 1.72], [0.22, 1.42], [0.29, 1.12]], 14),
      cade: giro([[0.35, 1.1], [0.4, 0.9], [0.44, 0.36]], 18),
    };
    this.pietra = pietra;
  }

  entra(chiave, vie) {
    const p = vie.piccioni, f = vie.fontane, stormi = [], fontane = [], diPrima = p ? p.length / 5 - (vie.conti?.[8] ?? 0) : 0; // gli stormi oltre quelli di prima sono della vita in più (operaio-vita.js)
    for (let k = 0; p && k + 4 < p.length; k += 5) { const n = p[k + 3], uccelli = [];
      for (let q = 0; q < n; q++) { const g = Math.random() * 6.283, r = 0.4 + Math.sqrt(Math.random()) * Math.min(2.6, p[k + 4] - 0.6); uccelli.push({ ox: Math.cos(g) * r, oz: Math.sin(g) * r, fase: Math.random() * 6.283, giro: Math.random() * 6.283, sx: (Math.random() - 0.5) * 2.6, sy: Math.random() * 1.8, sz: (Math.random() - 0.5) * 2.6, ritardo: Math.random() * 0.7, x: 0, z: 0 }); }
      stormi.push({ x: p[k], y: p[k + 1], z: p[k + 2], libero: p[k + 4], uccelli, inVolo: false, t: 0, dura: 10, prossimo: 12 + Math.random() * 55, verso: Math.random() < 0.5 ? 1 : -1, inPiu: k / 5 >= diPrima }); }
    for (let k = 0; f && k + 3 < f.length; k += 4) { const r = THREE.MathUtils.clamp(f[k + 3] || 1.5, 1, 7), g = new THREE.Group(); g.position.set(f[k], f[k + 1] - 0.03, f[k + 2]);
      const metti = (geo, mat, sx, sy, ombra) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sx); m.castShadow = ombra; m.receiveShadow = true; g.add(m); return m; };
      const centro = Math.min(1.25, Math.max(0.8, r * 0.5)); // il catino al centro non cresce con la vasca
      metti(this.pezzi.vasca, this.pietra, r, 1, true); metti(this.pezzi.acqua, this.matAcqua, r, 1, false);
      metti(this.pezzi.stelo, this.pietra, centro, centro, true); metti(this.pezzi.catino, this.matAcqua, centro, centro, false);
      metti(this.pezzi.getto, this.matVelo, centro, centro, false); metti(this.pezzi.cade, this.matVelo, centro, centro, false);
      this.scene.add(g); fontane.push({ x: f[k], z: f[k + 2], gruppo: g }); }
    this.stormi.set(chiave, stormi); this.fontane.set(chiave, fontane); this.tutte = [...this.fontane.values()].flat(); this.attivi = [...this.stormi.values()].flat();
  }
  esce(chiave) {
    for (const f of this.fontane.get(chiave) ?? []) this.scene.remove(f.gruppo);
    this.stormi.delete(chiave); this.fontane.delete(chiave); this.tutte = [...this.fontane.values()].flat(); this.attivi = [...this.stormi.values()].flat();
  }
  // a quanti metri è la fontana più vicina (per il suono dell'acqua)
  fontanaVicina(x, z) { let d = 1e9; for (const f of this.tutte) d = Math.min(d, Math.hypot(f.x - x, f.z - z)); return d; }

  // cx, cz: il punto guardato; (ox, oz): chi osserva da vicino (la bici), che fa alzare in volo gli stormi a cui si avvicina
  aggiorna(dt, cx, cz, raggio, vicino = null) {
    this.velo.offset.y = (this.velo.offset.y + dt * 0.9) % 1;
    const { M, P, Q, S, E, C, quota } = this; let n = 0; const r2 = raggio * raggio, t = this.tempo.value;
    const qx = vicino ? vicino.x : cx, qz = vicino ? vicino.z : cz; let piuVicino = 1e9;
    // gli stormi sono più di una volta (operaio-vita.js): prima i più vicini. Se gli uccelli sono più di quanti il profilo ne consente il raggio si stringe, poi si riallarga
    const rP = this.rP = Math.min(this.rP || raggio, raggio), rP2 = rP * rP; let voluti = 0;
    for (const s of this.attivi) {
      const lontano = (s.x - cx) ** 2 + (s.z - cz) ** 2; if (lontano > r2 || (s.inPiu && this.inPiu === false)) continue; // inPiu = false: solo gli stormi di prima, per misurare (come vita.inPiu)
      if (!s.inVolo) piuVicino = Math.min(piuVicino, Math.hypot(s.x - qx, s.z - qz));
      if (!s.inVolo) { s.prossimo -= dt; const paura = vicino && Math.hypot(vicino.x - s.x, vicino.z - s.z) < 6.5;
        if (paura || s.prossimo <= 0) { s.inVolo = true; s.t = 0; s.dura = 9 + Math.random() * 5; s.verso = -s.verso; this.alVolo?.(s, paura); } }
      else { s.t += dt; if (s.t > s.dura + 1) { s.inVolo = false; s.prossimo = 25 + Math.random() * 60; } }
      if (lontano > rP2) continue; voluti += s.uccelli.length;
      const R = THREE.MathUtils.clamp(s.libero - 1.5, 2.5, 11), H = 7 + Math.min(6, s.libero * 0.5);
      for (const u of s.uccelli) { if (n >= this.max) break;
        // a terra: passetti lenti attorno al proprio posto
        const gx = s.x + u.ox + Math.sin(t * 0.31 + u.fase) * 0.35, gz = s.z + u.oz + Math.cos(t * 0.27 + u.fase * 1.3) * 0.35;
        let x = gx, z = gz, y = quota(gx, gz), ang = u.giro + Math.sin(t * 0.4 + u.fase) * 1.2, beccheggio = 0, aperta = 0;
        if (s.inVolo) { const k = THREE.MathUtils.clamp((s.t - u.ritardo) / s.dura, 0, 1);
          if (k > 0 && k < 1) { const w = Math.sin(Math.PI * k), in_ = THREE.MathUtils.smoothstep(w, 0, 0.45), th = u.fase + s.verso * k * 7.6;
            const fx = s.x + Math.cos(th) * R + u.sx, fz = s.z + Math.sin(th) * R + u.sz;
            x = gx + (fx - gx) * in_; z = gz + (fz - gz) * in_; y = quota(gx, gz) + (H + u.sy) * Math.pow(w, 0.75);
            const dx = x - u.x, dz = z - u.z; if (dx * dx + dz * dz > 1e-6) ang = Math.atan2(-dz, dx);
            beccheggio = Math.cos(Math.PI * k) * 0.5 * (1 - in_ * 0.6); aperta = 1; } }
        u.x = x; u.z = z;
        P.set(x, y, z); E.set(0, ang, beccheggio); Q.setFromEuler(E); this.piccioni.setMatrixAt(n, M.compose(P, Q, S)); this.piccioni.setColorAt(n++, C.setRGB(aperta, 0, 0));
      }
    }
    this.stormoVicino = piuVicino; // a quanti metri è lo stormo posato più vicino
    if (voluti > this.max) this.rP = Math.max(40, rP * 0.96); else if (voluti < this.max * 0.8) this.rP = Math.min(raggio, rP * 1.03 + 0.5);
    this.piccioni.count = n; this.piccioni.instanceMatrix.needsUpdate = true; this.piccioni.instanceColor.needsUpdate = true;
  }
}
