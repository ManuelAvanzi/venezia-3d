// Venezia 3D: le figure che volano (al posto del drone). Sei spiriti legati alla città e alla sua storia, fatti in codice:
//   musica     la musica fatta visibile: un lungo nastro di pentagramma che il vento porta, piega e fa sventolare
//   gondola    una gondola di lacca scura dagli orli di luce, col ferro di prua dorato e il remo che voga da solo
//   tessere    uno sciame di tessere d'oro dei mosaici di San Marco, che vola come uno stormo
//   gonfalone  un drappo rosso e oro con le sei code dei sestieri
//   merletto   un velo di merletto di Burano, bianco e traforato
//   onda       un'onda di laguna che si è alzata dall'acqua e vola, con la schiuma e le gocce
// Ogni figura ha: un gruppo (il corpo, che sta nel perno di chi vola: il davanti è +x), ciò che lascia nel mondo (teli, scie) e aggiorna(st),
// con st = { dt, t, pos, vel, dir, passo (quanto corre, da 0 a 1), corsa (Maiusc), sera, scala (punti schermo per metro a un metro),
// becc, rollio, suolo (la quota di ciò che c'è sotto un punto, o nullo quando si vola alti) }.
// I teli (nastro, gonfalone, merletto) e le spine dello sciame e dell'onda sono catene di nodi con una fisica vera: li porta il vento,
// hanno inerzia (in virata la coda allarga e il telo si incurva) e sventolano tanto più svelti quanto più forte è l'aria che li investe.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function tela(w, h, disegna) { const c = document.createElement('canvas'); c.width = w; c.height = h; disegna(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let morbido = null;
const MORBIDO = () => morbido ??= tela(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,0.55)'); g.addColorStop(0.55, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
// una materia che fa luce da sé: non prende ombre né nebbia, e non passa dalla curva dei toni
const lume = (colore, opacita = 1, extra = {}) => new THREE.MeshBasicMaterial({ color: colore, transparent: opacita < 1, opacity: opacita, toneMapped: false, fog: false, ...extra });
const velo = (colore, opacita, extra = {}) => lume(colore, opacita, { transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });
const acceso = (colore, opacita) => velo(colore, opacita, { blending: THREE.AdditiveBlending });
function alone(colore, grande) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MORBIDO(), color: colore, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); s.scale.setScalar(grande); s.userData.grande = grande; return s; }
const pezzo = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };

// La scia: punti luminosi lasciati nel mondo, che salgono appena e svaniscono. Un solo disegno per tutta la scia.
class Scia {
  constructor(scene, n, mappa, colore, additiva = true) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.vita = new Float32Array(n); this.grande = new Float32Array(n); this.dura = new Float32Array(n).fill(1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aVita', new THREE.BufferAttribute(this.vita, 1)); g.setAttribute('aGrande', new THREE.BufferAttribute(this.grande, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { tMappa: { value: mappa }, uColore: { value: new THREE.Color(colore) }, uScala: { value: 800 }, uForza: { value: 1 } }, transparent: true, depthWrite: false, blending: additiva ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, fog: false,
      vertexShader: 'attribute float aVita, aGrande; uniform float uScala; varying float vV;\nvoid main() { vV = aVita; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aVita > 0.0 ? aGrande * (0.45 + 0.55 * aVita) * uScala / max(0.2, -mv.z) : 0.0; }',
      fragmentShader: 'uniform sampler2D tMappa; uniform vec3 uColore; uniform float uForza; varying float vV;\nvoid main() { vec4 t = texture2D(tMappa, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)); gl_FragColor = vec4(uColore * t.rgb, t.a * vV * uForza); if (gl_FragColor.a < 0.004) discard; }' });
    this.punti = new THREE.Points(g, this.mat); this.punti.frustumCulled = false; this.punti.visible = false; this.punti.renderOrder = 4; scene.add(this.punti);
  }
  emetti(x, y, z, vx, vy, vz, grande, dura) { const i = this.i; this.i = (i + 1) % this.n; this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.vita[i] = 1; this.grande[i] = grande; this.dura[i] = dura; }
  aggiorna(dt, scala) { const p = this.pos, v = this.vel;
    for (let i = 0; i < this.n; i++) { if (this.vita[i] <= 0) continue; this.vita[i] = Math.max(0, this.vita[i] - dt / this.dura[i]); p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt; }
    const a = this.punti.geometry.attributes; a.position.needsUpdate = a.aVita.needsUpdate = a.aGrande.needsUpdate = true; this.mat.uniforms.uScala.value = scala; }
  svuota() { this.vita.fill(0); this.punti.geometry.attributes.aVita.needsUpdate = true; }
}
const caso = (a = 1) => (Math.random() - 0.5) * 2 * a;

const SOLE = new THREE.Vector3(0.37, 0.82, 0.43).normalize(), SU = V(0, 1, 0);

// ---------- il vento ----------
// Una bora leggera: soffia verso sud-ovest, a raffiche, gira piano e cambia un poco da punto a punto (è questo a piegare i teli a esse).
const W = { x: 0, y: 0, z: 0 };
function vento(x, y, z, t) {
  const a = 2.36 + 0.35 * Math.sin(t * 0.07) + 0.2 * Math.sin(t * 0.19 + 1), f = 2.4 + 0.9 * Math.sin(t * 0.31) + 0.6 * Math.sin(t * 0.83 + 2);
  const ca = Math.cos(a), sa = Math.sin(a), tr = Math.sin(x * 0.33 + z * 0.21 + t * 0.9) + 0.6 * Math.sin(x * 0.85 - z * 0.7 - t * 1.7);
  W.x = ca * f - sa * tr; W.z = sa * f + ca * tr; W.y = 0.4 * Math.sin(x * 0.45 + z * 0.4 + y * 0.6 + t * 1.3); return W;
}
// L'aria che investe chi vola: il vento meno la sua velocità. Da qui vengono la forza con cui i teli sventolano e il passo delle onde.
class Aria {
  constructor() { this.U = 0; this.fase = 0; this.forza = 0; }
  aggiorna(st) { const w = vento(st.pos.x, st.pos.y, st.pos.z, st.t), u = Math.hypot(w.x - st.vel.x, w.y - st.vel.y, w.z - st.vel.z);
    this.U += (u - this.U) * (1 - Math.exp(-st.dt * 3)); this.fase += st.dt * Math.min(0.9 + 0.5 * this.U, 8.5); this.forza = Math.min(1, 0.25 + this.U / 6); }
}

// ---------- il telo ----------
// K fili affiancati di N nodi, a passo fisso. La prima riga sta alle ancore; ogni altro nodo è portato dall'aria (va verso la velocità del vento),
// pesa appena, l'aria lo frena di taglio più che di filo, e resta a un passo dal nodo che lo precede: così la coda segue con la sua inerzia, allarga in virata e da fermi si stende sottovento.
// Dove «lega» è positivo i fili vicini si tengono alla distanza «largo» (è un telo solo); dove è zero ogni filo va per conto suo (le code).
class Telo {
  constructor(K, N, passo, o = {}) {
    this.K = K; this.N = N; this.P = passo; this.aria = o.aria ?? 2.4; this.peso = o.peso ?? 0.4; this.largo = o.largo ?? null; this.lega = o.lega ?? null; this.teso = o.teso ?? 0.8; this.smorza = o.smorza ?? 3; this.taglio = o.taglio ?? 16; this.w = new Float32Array(K * 3);
    this.p = new Float32Array(K * N * 3); this.v = new Float32Array(K * N * 3); this.a0 = new Float32Array(K * 3); this.r = new Float32Array(K * 3); this.pronto = false;
  }
  riparti() { this.pronto = false; }
  muovi(dt, t, anc, fx, fz, suolo) {
    const { K, N, P, p, v, a0, r, w: aria } = this, R = K * 3;
    if (!this.pronto || dt > 0.25) { // disteso dietro, fermo
      for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const o = (i * K + k) * 3; p[o] = anc[k * 3] - fx * i * P; p[o + 1] = anc[k * 3 + 1]; p[o + 2] = anc[k * 3 + 2] - fz * i * P; }
      v.fill(0); a0.set(anc); this.pronto = true; return; }
    if (dt <= 0) return;
    let mossa = 0; for (let k = 0; k < R; k += 3) mossa = Math.max(mossa, Math.hypot(anc[k] - a0[k], anc[k + 1] - a0[k + 1], anc[k + 2] - a0[k + 2]));
    const giri = Math.min(6, Math.max(1, Math.ceil(mossa / (P * 2)))), h = dt / giri, ka = 1 - Math.exp(-h * this.aria), g = this.peso * h, sm = 1 - Math.exp(-h * this.smorza), kt = 1 - Math.exp(-h * this.taglio);
    for (let q = 1; q <= giri; q++) { const f = q / giri;
      for (let k = 0; k < R; k++) { v[k] = (anc[k] - a0[k]) / dt; p[k] = a0[k] + (anc[k] - a0[k]) * f; }
      for (let i = 1; i < N; i++) { const b = i * R, u = b - R;
        for (let k = 0; k < R; k += 3) { const o = b + k, w = vento(p[o], p[o + 1], p[o + 2], t); // l'aria lo porta con sé
          const vx = v[o] + (w.x - v[o]) * ka, vy = v[o + 1] + (w.y - v[o + 1]) * ka - g, vz = v[o + 2] + (w.z - v[o + 2]) * ka;
          r[k] = p[o] + vx * h; r[k + 1] = p[o + 1] + vy * h; r[k + 2] = p[o + 2] + vz * h; aria[k] = w.x; aria[k + 1] = w.y; aria[k + 2] = w.z; }
        const lg = this.lega ? this.lega(i) : 0;
        if (lg > 0) { const L = this.largo(i); // la larghezza del telo
          for (let giro = 0; giro < 2; giro++) for (let k = 3; k < R; k += 3) { const dx = r[k] - r[k - 3], dy = r[k + 1] - r[k - 2], dz = r[k + 2] - r[k - 1], l = Math.hypot(dx, dy, dz) || 1e-6, c = (l - L) / l * 0.5 * lg;
            r[k - 3] += dx * c; r[k - 2] += dy * c; r[k - 1] += dz * c; r[k] -= dx * c; r[k + 1] -= dy * c; r[k + 2] -= dz * c; }
          for (let k = 6; k < R; k += 3) { const dx = r[k] - r[k - 6], dy = r[k + 1] - r[k - 5], dz = r[k + 2] - r[k - 4], l = Math.hypot(dx, dy, dz) || 1e-6; if (l >= L * 1.9) continue; const c = (l - L * 1.9) / l * 0.5 * lg * this.teso; /* non si piega a fisarmonica: anche i fili a due posti di distanza restano larghi */
            r[k - 6] += dx * c; r[k - 5] += dy * c; r[k - 4] += dz * c; r[k] -= dx * c; r[k + 1] -= dy * c; r[k + 2] -= dz * c; } }
        for (let k = 0; k < R; k += 3) { const o = b + k, a = u + k, dx = r[k] - p[a], dy = r[k + 1] - p[a + 1], dz = r[k + 2] - p[a + 2], s = P / (Math.hypot(dx, dy, dz) || 1e-6); // la lunghezza del filo
          const x = p[a] + dx * s, z = p[a + 2] + dz * s; let y = p[a + 1] + dy * s;
          if (suolo) { const q = suolo(x, z); if (y < q && q - y < 1.5) y = q; } else if (y < 0.06) y = 0.06; // non entra nel suolo né nell'acqua
          let nx = (x - p[o]) / h * 0.992, ny = (y - p[o + 1]) / h * 0.992, nz = (z - p[o + 2]) / h * 0.992; nx += (v[a] - nx) * sm; ny += (v[a + 1] - ny) * sm; nz += (v[a + 2] - nz) * sm; /* l'attrito interno: ogni nodo tende alla velocità di quello che lo precede, e il telo non si accartoccia */
          { const ux = (x - p[a]) / P, uy = (y - p[a + 1]) / P, uz = (z - p[a + 2]) / P, rx = aria[k] - nx, ry = aria[k + 1] - ny, rz = aria[k + 2] - nz, lungo = rx * ux + ry * uy + rz * uz; /* l'aria frena di taglio molto più che di filo: un telo scivola lungo se stesso, ma a sbattere di traverso fa fatica (senza, la coda frusta) */
            nx += (rx - ux * lungo) * kt; ny += (ry - uy * lungo) * kt; nz += (rz - uz * lungo) * kt; }
          { const ex = nx - v[a], ey = ny - v[a + 1], ez = nz - v[a + 2], e = Math.hypot(ex, ey, ez); if (e > 5) { const c = 5 / e; nx = v[a] + ex * c; ny = v[a + 1] + ey * c; nz = v[a + 2] + ez * c; } } // nessun anello gira attorno al precedente più svelto di così
          const n = Math.hypot(nx, ny, nz); if (n > 140) { nx *= 140 / n; ny *= 140 / n; nz *= 140 / n; }
          v[o] = nx; v[o + 1] = ny; v[o + 2] = nz; p[o] = x; p[o + 1] = y; p[o + 2] = z; }
      }
    }
    a0.set(anc);
  }
}
// la stoffa: la trama viene da un disegno, le pieghe dalla luce che batte sulle normali; fa un po' di luce da sé
function stoffa(mappa, ombra, piena = false) {
  return new THREE.ShaderMaterial({ uniforms: { tMappa: { value: mappa }, uOmbra: { value: new THREE.Color(ombra) }, uForza: { value: 1 } }, transparent: !piena, depthWrite: piena, side: THREE.DoubleSide, fog: false,
    vertexShader: 'attribute float aAlfa; varying vec2 vUv; varying vec3 vN; varying float vA;\nvoid main() { vUv = uv; vN = normal; vA = aAlfa; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tMappa; uniform vec3 uOmbra; uniform float uForza; varying vec2 vUv; varying vec3 vN; varying float vA;
      void main() { vec4 t = texture2D(tMappa, vUv); float a = t.a * vA; if (a < ${piena ? '0.5' : '0.02'}) discard;
        float l = abs(dot(normalize(vN), vec3(${SOLE.x.toFixed(3)}, ${SOLE.y.toFixed(3)}, ${SOLE.z.toFixed(3)})));
        gl_FragColor = vec4(t.rgb * mix(uOmbra, vec3(1.0), 0.2 + 0.8 * l) * uForza, ${piena ? '1.0' : 'a'});
        #include <colorspace_fragment>
      }` });
}
function nelMondo(scene, m, ordine = 4) { m.frustumCulled = false; m.visible = false; m.renderOrder = ordine; scene.add(m); return m; }
const tg = V(0, 0, 0), lato = V(0, 0, 0), nor = V(0, 0, 0), q = V(0, 0, 0), m = V(0, 0, 0), c0 = V(0, 0, 0);

// ---------- il nastro di musica ----------
function musica(scene) {
  const g = new THREE.Group(), N = 132, P = 0.11, LARGO = 0.36; // centotrentadue nodi: il nastro è lungo quattordici metri e mezzo
  const telo = new Telo(1, N, P, { aria: 7, peso: 0.32, smorza: 5 }), aria = new Aria(), anc = new Float32Array(3);
  // la punta: un grano d'oro e un chiarore appena accennato (la luce è del nastro, non della punta)
  pezzo(g, new THREE.SphereGeometry(0.024, 12, 8), lume('#ffe9b0')); const a1 = alone('#ffd98a', 0.5); g.add(a1);
  // il pentagramma: cinque righe, le stanghette, e le note già scritte sopra
  const righe = tela(512, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(255,243,208,0.93)'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(240,190,96,1)'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); /* la pergamena e i suoi orli dorati */
    c.fillStyle = 'rgba(74,44,22,0.95)'; for (let k = 0; k < 5; k++) c.fillRect(0, 11 + k * 10, w, 2);
    for (const x of [0, 170, 341]) c.fillRect(x, 11, 2, 42);
    const nota = (x, y, su) => { c.save(); c.translate(x, y); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 6.2, 4.4, 0, 0, Math.PI * 2); c.fill(); c.restore(); c.fillRect(su ? x + 4.6 : x - 6.4, su ? y - 26 : y, 1.8, 26); };
    [[22, 41, 1], [48, 31, 1], [74, 36, 1], [100, 21, 0], [126, 26, 0], [150, 46, 1], [192, 31, 1], [214, 41, 1], [236, 36, 1], [262, 26, 0], [290, 16, 0], [318, 31, 1], [362, 46, 1], [388, 36, 1], [414, 26, 0], [440, 31, 1], [466, 21, 0], [492, 41, 1]].forEach(n => nota(...n)); });
  righe.wrapS = THREE.RepeatWrapping; righe.anisotropy = 4;
  const pos = new Float32Array(N * 6), nrm = new Float32Array(N * 6), uv = new Float32Array(N * 4), alfa = new Float32Array(N * 2), ind = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  for (let i = 0; i < N; i++) { const f = i / (N - 1); alfa[i * 2] = alfa[i * 2 + 1] = Math.min(1, i / 3) * Math.min(1, (1 - f) / 0.1); uv[i * 4] = uv[i * 4 + 2] = i * P / 2.9; uv[i * 4 + 3] = 1; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aAlfa', new THREE.BufferAttribute(alfa, 1)); geo.setIndex(ind);
  const mat = stoffa(righe, '#8a6a4a'), nastro = nelMondo(scene, new THREE.Mesh(geo, mat));
  const notaT = tela(64, 64, c => { c.shadowColor = 'rgba(60,34,14,0.9)'; c.shadowBlur = 5; c.fillStyle = '#fff'; c.save(); c.translate(24, 47); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); c.fill(); c.restore(); c.fillRect(32.5, 11, 3.4, 36); c.beginPath(); c.moveTo(34, 11); c.quadraticCurveTo(54, 18, 47, 36); c.quadraticCurveTo(48, 24, 34, 21); c.fill(); });
  const note = new Scia(scene, 40, notaT, '#ffe9b8', false); let resto = 0;
  return { nome: 'Nastro di musica', gruppo: g, colore: '#ffd98a', assetto: 0.15, camera: 7, pozza: 0.3, scie: [note], mondo: [nastro],
    riparti() { telo.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = telo.p;
      a1.material.opacity = 0.12 + 0.2 * st.sera; aria.aggiorna(st);
      anc[0] = st.pos.x; anc[1] = st.pos.y; anc[2] = st.pos.z; telo.muovi(st.dt, st.t, anc, fx, fz, st.suolo);
      // la pelle: la larghezza sta di piatto e si torce con l'aria; le onde corrono dalla punta alla coda, tanto più svelte quanto più tira
      const F = aria.forza, fa = aria.fase;
      for (let i = 0; i < N; i++) { const o = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(N - 1, i + 1) * 3, f = i / (N - 1), ent = Math.min(1, i / 10);
        tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.crossVectors(tg, SU); if (lato.lengthSq() < 1e-3) lato.set(-fz, 0, fx); lato.normalize(); nor.crossVectors(lato, tg);
        const giro = st.rollio * 1.2 * Math.exp(-i * 0.04) + F * ent * (0.8 * Math.sin(i * P * 0.55 - fa * 0.45) + 0.45 * Math.sin(i * P * 1.3 - fa * 0.8 + 2)), cg = Math.cos(giro), sg = Math.sin(giro);
        const onda = F * ent * (0.4 + 0.6 * f) * (0.14 * Math.sin(i * P * 2 - fa) + 0.06 * Math.sin(i * P * 4.3 - fa * 1.8 + 1)), sbanda = F * ent * 0.11 * Math.sin(i * P * 1.1 - fa * 0.6 + 0.7);
        q.copy(lato).multiplyScalar(cg).addScaledVector(nor, sg); m.copy(nor).multiplyScalar(cg).addScaledVector(lato, -sg);
        const w = LARGO * 0.5 * Math.min(1, 0.1 + i / 7), x = p[o] + nor.x * onda + lato.x * sbanda, y = p[o + 1] + nor.y * onda + lato.y * sbanda, z = p[o + 2] + nor.z * onda + lato.z * sbanda;
        pos.set([x + q.x * w, y + q.y * w, z + q.z * w, x - q.x * w, y - q.y * w, z - q.z * w], i * 6); nrm.set([m.x, m.y, m.z, m.x, m.y, m.z], i * 6); }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; mat.uniforms.uForza.value = 1 + 0.12 * st.sera;
      // le note si staccano dal nastro, salgono e il vento se le porta via
      resto += st.dt * (1.2 + st.passo * 5); while (resto > 1) { resto -= 1; const i = (6 + Math.floor(Math.random() * N * 0.6)) * 6, w = vento(pos[i], pos[i + 1], pos[i + 2], st.t); note.emetti(pos[i] + caso(0.05), pos[i + 1] + 0.08, pos[i + 2] + caso(0.05), w.x * 0.5 + caso(0.12), 0.2 + Math.random() * 0.22, w.z * 0.5 + caso(0.12), 0.17 + Math.random() * 0.1, 1.6 + Math.random() * 1.4); }
      note.mat.uniforms.uForza.value = 0.95; note.aggiorna(st.dt, st.scala); } };
}

// ---------- la gondola ----------
function gondola(scene) {
  const g = new THREE.Group(), barca = new THREE.Group(); g.add(barca);
  const L = 1.35, W0 = 0.175, H = 0.13; // lunga due metri e settanta e stretta uno a otto, come quella vera
  // lo scafo: nero di lacca, con l'orlo che prende luce. Le sezioni sono a fondo piatto; la prua sale piano fino al ferro,
  // la poppa sale tardi e più alta; e l'asse è un poco incurvato, come nella gondola vera (che è storta per andare dritta con un remo solo)
  const lacca = new THREE.ShaderMaterial({ uniforms: { uBase: { value: new THREE.Color('#070d1c') }, uOrlo: { value: new THREE.Color('#9bd8ff') }, uSera: { value: 0 } }, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec3 vN, vO; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vO = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uBase, uOrlo; uniform float uSera; varying vec3 vN, vO;\nvoid main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vO))), 3.2); gl_FragColor = vec4(mix(uBase, uOrlo, f * (0.55 + 0.35 * uSera)) + uOrlo * (0.015 + 0.05 * uSera), 1.0);\n#include <colorspace_fragment>\n}' });
  const N = 56, M = 10, pos = [], ind = [], orlo = [[], []];
  const pieno = s => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.4)), 0.8), alza = s => 0.02 + (s > 0 ? 0.3 * Math.pow(s, 3.2) : 0.36 * Math.pow(-s, 4.2)), asse = s => 0.03 * (1 - s * s) - 0.012;
  const largo = s => W0 * pieno(s) + 0.003, fondo = s => alza(s) - H * Math.pow(pieno(s), 0.8) - 0.012;
  for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1, w = largo(s), su = alza(s), giu = fondo(s), c = asse(s);
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI; pos.push(s * L, su - (su - giu) * Math.pow(Math.sin(a), 0.55), c - Math.cos(a) * w); }
    orlo[0].push(V(s * L, su, c - w)); orlo[1].push(V(s * L, su, c + w)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ind); geo.computeVertexNormals(); pezzo(barca, geo, lacca);
  const oro = lume('#ffd98a'), oroChiaro = lume('#fff0c4');
  for (const o of orlo) pezzo(barca, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(o), 64, 0.0075, 5), oro); // i bordi dorati
  // le coperte di prua e di poppa (appena bombate), e in mezzo il pagliolo col tappeto rosso
  const striscia = (s0, s1, fy, fw, mat, gobba = 0) => { const P = [], I = [], n = 18; for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, w = largo(s) * fw, y = fy(s), c = asse(s); P.push(s * L, y, c - w, s * L, y + gobba * w, c, s * L, y, c + w); if (i < n) { const a = i * 3; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setIndex(I); ge.computeVertexNormals(); return pezzo(barca, ge, mat); };
  striscia(0.4, 0.995, s => alza(s) - 0.004, 0.97, lacca, 0.16); striscia(-0.995, -0.5, s => alza(s) - 0.004, 0.97, lacca, 0.16);
  striscia(-0.5, 0.4, s => alza(s) - H * 0.62, 0.86, lume('#8c1824'));
  for (const s of [0.4, -0.5]) pezzo(barca, new THREE.BoxGeometry(0.012, 0.012, largo(s) * 1.9), oro, s * L, alza(s), asse(s)); // il filo d'oro dove finiscono le coperte
  // la poltrona a centro barca (schienale scuro dal bordo d'oro, cuscino rosso) e i due sgabelli
  { const s = -0.16, y = alza(s) - H * 0.62, c = asse(s); pezzo(barca, new THREE.BoxGeometry(0.17, 0.05, 0.22), lume('#b3202c'), s * L, y + 0.03, c); pezzo(barca, new THREE.BoxGeometry(0.025, 0.14, 0.25), lacca, s * L - 0.1, y + 0.08, c); pezzo(barca, new THREE.BoxGeometry(0.03, 0.014, 0.26), oro, s * L - 0.1, y + 0.155, c);
    for (const z of [-0.09, 0.09]) pezzo(barca, new THREE.BoxGeometry(0.09, 0.035, 0.06), lume('#b3202c'), s * L + 0.22, y + 0.02, c + z); }
  // il ferro di prua, ritagliato di profilo: il collo, la testa tonda in avanti (il corno del doge), sei denti davanti (i sestieri) e uno dietro (la Giudecca)
  { const f = new THREE.Shape(); f.moveTo(0.035, -0.03); let y = 0.075; f.lineTo(0.03, y);
    for (let k = 0; k < 6; k++) { f.lineTo(0.105, y); f.lineTo(0.105, y + 0.02); f.lineTo(0.034, y + 0.02); y += 0.036; if (k < 5) f.lineTo(0.034, y); }
    f.lineTo(0.04, 0.3); f.bezierCurveTo(0.09, 0.3, 0.15, 0.33, 0.15, 0.39); f.bezierCurveTo(0.15, 0.46, 0.08, 0.5, 0.02, 0.5); f.bezierCurveTo(-0.03, 0.5, -0.05, 0.46, -0.045, 0.42);
    f.lineTo(-0.012, 0.25); f.lineTo(-0.075, 0.25); f.lineTo(-0.075, 0.228); f.lineTo(-0.012, 0.228); f.lineTo(-0.01, -0.03); f.closePath();
    const ge = new THREE.ExtrudeGeometry(f, { depth: 0.026, bevelEnabled: false, curveSegments: 10 }); ge.translate(0, 0, -0.013); const ferro = pezzo(barca, ge, oroChiaro, L - 0.03, alza(1) - 0.02, asse(1)); ferro.scale.setScalar(0.92); }
  pezzo(barca, new THREE.TorusGeometry(0.045, 0.009, 6, 18, Math.PI * 1.5), oro, -L + 0.01, alza(-1) + 0.05, asse(-1)).rotation.z = 0.6; // il ricciolo di poppa
  // la forcola e il remo, che voga da solo sul fianco destro: il giro è quello della voga alla veneta (spinge, esce, torna)
  const sf = -0.55, remo = new THREE.Group(); pezzo(barca, new THREE.BoxGeometry(0.03, 0.12, 0.028), lume('#c89a55'), sf * L, alza(sf) + 0.06, asse(sf) + largo(sf) - 0.005).rotation.x = -0.15;
  remo.position.set(sf * L, alza(sf) + 0.12, asse(sf) + largo(sf) + 0.012); barca.add(remo);
  { const d = V(-1, -0.4, 0.34).normalize(), asta = new THREE.Group(); asta.quaternion.setFromUnitVectors(SU, d); remo.add(asta);
    pezzo(asta, new THREE.CylinderGeometry(0.008, 0.008, 1.15, 6), lume('#f3dfb4'), 0, 0.255, 0); pezzo(asta, new THREE.BoxGeometry(0.055, 0.34, 0.008), lume('#f3dfb4'), 0, 0.68, 0); }
  // il fanale di prua e un chiarore attorno allo scafo
  const fanale = pezzo(barca, new THREE.SphereGeometry(0.02, 10, 8), lume('#fff6d8'), L * 0.78, alza(0.78) + 0.035, asse(0.78)), luceProra = alone('#ffd58a', 0.55); luceProra.position.copy(fanale.position); barca.add(luceProra);
  const a1 = alone('#8fd0ff', 3.2); g.add(a1);
  const scia = new Scia(scene, 90, MORBIDO(), '#bfe6ff'); let resto = 0, voga = 0, sbanda = 0;
  return { nome: 'Gondola', gruppo: g, colore: '#a9dcff', assetto: { r: 1.05, b: -0.22 }, camera: 5, pozza: 0.8, scie: [scia],
    aggiorna(st) { const t = st.t, k = 1 - Math.exp(-st.dt * 3); lacca.uniforms.uSera.value = st.sera; a1.material.opacity = 0.05 + 0.3 * st.sera + 0.06 * st.corsa; luceProra.material.opacity = 0.35 + 0.45 * st.sera;
      // come sull'acqua: rolla e beccheggia sull'onda lunga, a ogni vogata avanza d'un colpo e s'inclina dalla parte del remo, in virata la poppa allarga
      voga += st.dt * (1.5 + st.passo * 2.6); const s = Math.sin(voga), c = Math.cos(voga); sbanda += (-st.rollio * 0.75 - sbanda) * k;
      barca.rotation.set(Math.sin(t * 0.9) * 0.05 + 0.04 * Math.sin(voga - 0.5), sbanda, Math.sin(t * 1.25 + 1) * 0.035 + 0.022 * c, 'YXZ'); barca.position.set(0.04 * Math.max(0, s), Math.sin(t * 1.25) * 0.035 + Math.sin(t * 2.1) * 0.012, 0);
      remo.rotation.set(0.12 * c, 0.34 * s, 0.14 * Math.max(0, -c));
      // la scia: gocce di luce dalla poppa e dalla pala del remo
      resto += st.dt * (4 + st.passo * 50); while (resto > 1) { resto -= 1; const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), d = -L * (0.6 + Math.random() * 0.5), l = Math.random() < 0.4 ? 0.3 : 0;
        scia.emetti(st.pos.x + fx * d - fz * l + caso(0.08), st.pos.y - 0.05 + caso(0.05), st.pos.z + fz * d + fx * l + caso(0.08), caso(0.1), -0.06 - Math.random() * 0.14, caso(0.1), 0.12 + Math.random() * 0.2, 0.9 + Math.random() * 1.2); }
      scia.mat.uniforms.uForza.value = 0.45 + 0.5 * st.sera; scia.aggiorna(st.dt, st.scala); } };
}

// ---------- lo sciame di tessere d'oro ----------
function tessere(scene) {
  const g = new THREE.Group(), Q = 320, NS = 46, PS = 0.2, spina = new Telo(1, NS, PS, { aria: 5, peso: 0.04, smorza: 5 }), aria = new Aria(), anc = new Float32Array(3);
  const a1 = alone('#ffd27a', 1.1); g.add(a1);
  // ogni tessera: dove sta lungo lo sciame, a che distanza e a che angolo dall'asse, quanto gira, quanto è grande, quanto è pronta a seguire
  const lungo = new Float32Array(Q), ang = new Float32Array(Q), rag = new Float32Array(Q), gira = new Float32Array(Q), tag = new Float32Array(Q), pronta = new Float32Array(Q), rot = new Float32Array(Q), frulla = new Float32Array(Q), dove = new Float32Array(Q * 3), assi = [];
  const tinte = new Float32Array(Q * 3), col = new THREE.Color(), ORI = ['#ffd66b', '#f2b33d', '#ffe9a8', '#e8a72e', '#ffdf8a'], ALTRI = ['#2450b8', '#c22d2d', '#1f8a6a', '#f6f2e6', '#3b2a7a'];
  for (let i = 0; i < Q; i++) { lungo[i] = Math.pow(Math.random(), 1.7); ang[i] = Math.random() * 6.283; rag[i] = Math.sqrt(Math.random()); gira[i] = (0.5 + Math.random() * 1.6) * (Math.random() < 0.5 ? -1 : 1); tag[i] = 0.05 + Math.random() * 0.05; pronta[i] = 4.5 + Math.random() * 8; rot[i] = Math.random() * 6.283; frulla[i] = 1.5 + Math.random() * 5;
    assi.push(V(caso(), caso(), caso()).normalize()); col.set(Math.random() < 0.78 ? ORI[i % ORI.length] : ALTRI[i % ALTRI.length]); tinte.set([col.r, col.g, col.b], i * 3); }
  const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('aTinta', new THREE.InstancedBufferAttribute(tinte, 3));
  const mat = new THREE.ShaderMaterial({ uniforms: { uSera: { value: 0 } }, side: THREE.DoubleSide, fog: false,
    vertexShader: 'attribute vec3 aTinta; varying vec3 vC, vN, vO;\nvoid main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vO = normalize(cameraPosition - w.xyz); vC = aTinta; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uSera; varying vec3 vC, vN, vO;
      void main() { vec3 n = normalize(vN), s = vec3(${SOLE.x.toFixed(3)}, ${SOLE.y.toFixed(3)}, ${SOLE.z.toFixed(3)}); /* la tessera è uno specchietto: quando prende il sole di faccia, lampeggia */
        float lampo = pow(abs(dot(n, normalize(s + normalize(vO)))), 22.0), luce = 0.5 + 0.45 * abs(dot(n, s)) + 0.45 * uSera;
        gl_FragColor = vec4(vC * luce + vec3(1.0, 0.9, 0.62) * lampo * (1.3 + 0.7 * uSera), 1.0);
        #include <colorspace_fragment>
      }` });
  const sciame = nelMondo(scene, new THREE.InstancedMesh(geo, mat, Q), 2), polvere = new Scia(scene, 50, MORBIDO(), '#ffd27a');
  const M4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = V(1, 1, 1), lati = new Float32Array(NS * 3), nori = new Float32Array(NS * 3), prima = V(0, 0, 0); let pronto = false, resto = 0;
  return { nome: 'Tessere d\'oro', gruppo: g, colore: '#ffd27a', assetto: 0, camera: 4.6, pozza: 0.7, scie: [polvere], mondo: [sciame],
    riparti() { spina.riparti(); pronto = false; },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = spina.p, t = st.t; aria.aggiorna(st); mat.uniforms.uSera.value = st.sera; a1.material.opacity = 0.1 + 0.25 * st.sera;
      anc[0] = st.pos.x; anc[1] = st.pos.y; anc[2] = st.pos.z; spina.muovi(st.dt, t, anc, fx, fz, st.suolo);
      for (let i = 0; i < NS; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(NS - 1, i + 1) * 3; tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.crossVectors(tg, SU); if (lato.lengthSq() < 1e-3) lato.set(-fz, 0, fx); lato.normalize(); nor.crossVectors(lato, tg); lati.set([lato.x, lato.y, lato.z], i * 3); nori.set([nor.x, nor.y, nor.z], i * 3); }
      // lo stormo: da fermo si raccoglie in una nuvola attorno alla punta, in corsa si allunga in una cometa; ogni tessera insegue il suo posto
      // con la sua prontezza, così in virata le più lente allargano e poi rientrano
      const tira = 0.22 + 0.78 * Math.min(1, aria.U / 16), gonfia = 1.25 - 0.45 * Math.min(1, aria.U / 20), dx = pronto ? st.pos.x - prima.x : 0, dy = pronto ? st.pos.y - prima.y : 0, dz = pronto ? st.pos.z - prima.z : 0, svelte = 0.6 + 2.2 * st.passo;
      for (let i = 0; i < Q; i++) { const f = lungo[i], s = f * tira * (NS - 1.01), n = Math.floor(s), u = s - n, a = n * 3, o = i * 3;
        const R = (0.14 + 0.5 * Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.08))) * rag[i] * gonfia, an = ang[i] + t * gira[i] * (0.5 + aria.forza), ca = Math.cos(an) * R, sa = Math.sin(an) * R * 0.75;
        const x = p[a] + (p[a + 3] - p[a]) * u + lati[a] * ca + nori[a] * sa, y = p[a + 1] + (p[a + 4] - p[a + 1]) * u + lati[a + 1] * ca + nori[a + 1] * sa + 0.05 * Math.sin(t * 2.3 + i), z = p[a + 2] + (p[a + 5] - p[a + 2]) * u + lati[a + 2] * ca + nori[a + 2] * sa;
        if (!pronto) { dove[o] = x; dove[o + 1] = y; dove[o + 2] = z; } else { const k = 1 - Math.exp(-st.dt * pronta[i]); dove[o] += dx * 0.8 + (x - dove[o] - dx * 0.8) * k; dove[o + 1] += dy * 0.8 + (y - dove[o + 1] - dy * 0.8) * k; dove[o + 2] += dz * 0.8 + (z - dove[o + 2] - dz * 0.8) * k; }
        rot[i] += st.dt * frulla[i] * svelte; qt.setFromAxisAngle(assi[i], rot[i]); c0.set(dove[o], dove[o + 1], dove[o + 2]); sc.setScalar(tag[i]); M4.compose(c0, qt, sc); sciame.setMatrixAt(i, M4); }
      sciame.instanceMatrix.needsUpdate = true; prima.copy(st.pos); pronto = true;
      resto += st.dt * (2 + st.passo * 14); while (resto > 1) { resto -= 1; const o = Math.floor(Math.random() * Q) * 3; polvere.emetti(dove[o], dove[o + 1], dove[o + 2], caso(0.06), -0.05 - Math.random() * 0.1, caso(0.06), 0.03 + Math.random() * 0.05, 0.7 + Math.random() * 0.9); }
      polvere.mat.uniforms.uForza.value = 0.5 + 0.5 * st.sera; polvere.aggiorna(st.dt, st.scala); } };
}

// ---------- il gonfalone a sei code ----------
function gonfalone(scene) {
  const g = new THREE.Group(), K = 6, S = 0.2, M = 14, N = 42, P = 0.11; // sei fili, uno per coda: il campo è largo un metro e venti e lungo uno e mezzo, le code quasi tre metri
  const telo = new Telo(K, N, P, { aria: 9, peso: 0.45, largo: () => S, lega: i => i <= M ? 1 : 0, smorza: 14 }), aria = new Aria(), anc = new Float32Array(K * 3);
  // l'asta d'oro a cui è appeso, di traverso, coi due pomi
  const oro = lume('#ffd98a'); pezzo(g, new THREE.CylinderGeometry(0.014, 0.014, K * S + 0.1, 8), oro).rotation.x = Math.PI / 2; for (const z of [-1, 1]) pezzo(g, new THREE.SphereGeometry(0.03, 10, 8), oro, 0, 0, z * (K * S / 2 + 0.06));
  const a1 = alone('#ffb070', 1.6); g.add(a1);
  // il drappo: campo cremisi a damasco, cornice d'oro, un sole raggiato al centro (il leone no: è un drappo di fantasia), e le sei code orlate d'oro
  const ASP = (1536 / ((N - 1) * P)) / (512 / (K * S)), HB = Math.round(1536 * M / (N - 1));
  const drappo = tela(512, 1536, (c, w, h) => { const ROSSO = '#b0141f', ORO = '#f2c14e', CHIARO = '#ffe39a'; c.fillStyle = ROSSO; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(70,0,10,0.24)'; for (let y = 24, r = 0; y < h; y += 44, r++) for (let x = 24 + (r & 1) * 24; x < w; x += 48) for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.ellipse(x + ex * 7, y + ey * 7 * ASP, 7, 7 * ASP, 0, 0, 7); c.fill(); }
    c.strokeStyle = ORO; c.lineWidth = 16; c.strokeRect(14, 14, w - 28, HB - 24); c.strokeStyle = CHIARO; c.lineWidth = 3; c.strokeRect(34, 32, w - 68, HB - 60);
    const stella = (cx, cy, punte, r0, r1, r2) => { c.beginPath(); for (let k = 0; k < punte * 2; k++) { const a = k / (punte * 2) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? r0 : (k % 4 ? r1 : r2); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * ASP); } c.closePath(); c.fill(); };
    const cx = w / 2, cy = HB / 2; c.fillStyle = ORO; stella(cx, cy, 16, 66, 118, 158); c.fillStyle = ROSSO; c.beginPath(); c.ellipse(cx, cy, 52, 52 * ASP, 0, 0, 7); c.fill(); c.fillStyle = CHIARO; stella(cx, cy, 8, 16, 40, 40); c.fillStyle = ROSSO; c.beginPath(); c.ellipse(cx, cy, 9, 9 * ASP, 0, 0, 7); c.fill();
    c.fillStyle = ORO; for (const [x, y] of [[84, 76], [w - 84, 76], [84, HB - 84], [w - 84, HB - 84]]) stella(x, y, 8, 9, 24, 24);
    c.fillRect(0, HB - 12, w, 14); const cw = w / K;
    for (let k = 0; k < K; k++) { const x0 = k * cw; c.fillStyle = ORO; c.fillRect(x0, HB, 7, h - HB); c.fillRect(x0 + cw - 7, HB, 7, h - HB); c.fillStyle = CHIARO; for (let y = HB + 70; y < h - 50; y += 118) { c.beginPath(); c.moveTo(x0 + cw / 2, y - 26); c.lineTo(x0 + cw / 2 + 15, y); c.lineTo(x0 + cw / 2, y + 26); c.lineTo(x0 + cw / 2 - 15, y); c.closePath(); c.fill(); } } });
  drappo.anisotropy = 4;
  const NV = K * N * 2, pos = new Float32Array(NV * 3), nrm = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), alfa = new Float32Array(NV).fill(1), ind = [];
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const a = (i * K + k) * 2; uv.set([k / K, 1 - i / (N - 1), (k + 1) / K, 1 - i / (N - 1)], a * 2); if (i < N - 1) { const b = a + K * 2; ind.push(a, b, a + 1, a + 1, b, b + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aAlfa', new THREE.BufferAttribute(alfa, 1)); geo.setIndex(ind);
  const mat = stoffa(drappo, '#5a2a34', true), panno = nelMondo(scene, new THREE.Mesh(geo, mat), 2);
  const Qn = new Float32Array(K * N * 3), Nn = new Float32Array(K * N * 3), Ln = new Float32Array(K * N * 3), e0 = V(0, 0, 0), e1 = V(0, 0, 0), n0 = V(0, 0, 0), n1 = V(0, 0, 0);
  const passoLiscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return { nome: 'Gonfalone a sei code', gruppo: g, colore: '#ff9a6a', assetto: 0.6, camera: 7.5, pozza: 0.5, scie: [], mondo: [panno],
    riparti() { telo.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = telo.p; aria.aggiorna(st); a1.material.opacity = 0.04 + 0.22 * st.sera; mat.uniforms.uForza.value = 1 + 0.15 * st.sera;
      g.updateWorldMatrix(true, false); for (let k = 0; k < K; k++) { c0.set(0, 0, (k - (K - 1) / 2) * S).applyMatrix4(g.matrixWorld); anc.set([c0.x, c0.y, c0.z], k * 3); }
      telo.muovi(st.dt, st.t, anc, fx, fz, st.suolo);
      // prima i nodi, mossi dalle pieghe che l'aria fa correre di traverso sul panno; poi gli orli: nel campo i fili vicini si toccano, nelle code ognuno ha i suoi
      const F = aria.forza, fa = aria.fase, at = (k, i) => (i * K + k) * 3;
      for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const o = at(k, i), a = at(k, Math.max(0, i - 1)), b = at(k, Math.min(N - 1, i + 1)), l0 = at(Math.max(0, k - 1), i), l1 = at(Math.min(K - 1, k + 1), i);
        tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.set(p[l1] - p[l0], p[l1 + 1] - p[l0 + 1], p[l1 + 2] - p[l0 + 2]); lato.addScaledVector(tg, -lato.dot(tg)); if (lato.lengthSq() < 1e-5) lato.crossVectors(tg, SU); lato.normalize(); nor.crossVectors(lato, tg);
        const amp = F * Math.min(1, i / 6) * (i <= M ? 0.075 : 0.075 + 0.06 * Math.min(1, (i - M) / 8)), d = amp * (Math.sin(i * P * 2.3 - fa + k * 0.6) + 0.5 * Math.sin(i * P * 4.1 - fa * 1.7 - k * 0.9));
        Qn.set([p[o] + nor.x * d, p[o + 1] + nor.y * d, p[o + 2] + nor.z * d], o); Nn.set([nor.x, nor.y, nor.z], o); Ln.set([lato.x, lato.y, lato.z], o); }
      for (let i = 0; i < N; i++) { const b = passoLiscio(M, M + 3, i), w = S * 0.46 * Math.sqrt(Math.min(1, (N - 1 - i) / 3.5)), f = i > M ? (i - M) / (N - 1 - M) : 0;
        for (let k = 0; k < K; k++) { const o = at(k, i), v = (i * K + k) * 6; c0.set(Qn[o], Qn[o + 1], Qn[o + 2]); n0.set(Nn[o], Nn[o + 1], Nn[o + 2]); lato.set(Ln[o], Ln[o + 1], Ln[o + 2]);
          // gli orli nel campo: a metà fra un filo e l'altro (ai due lati del panno, mezzo passo in fuori)
          if (k > 0) { const l = at(k - 1, i); e0.set((Qn[l] + Qn[o]) / 2, (Qn[l + 1] + Qn[o + 1]) / 2, (Qn[l + 2] + Qn[o + 2]) / 2); } else { const l = at(1, i); e0.set(Qn[o] * 1.5 - Qn[l] * 0.5, Qn[o + 1] * 1.5 - Qn[l + 1] * 0.5, Qn[o + 2] * 1.5 - Qn[l + 2] * 0.5); }
          if (k < K - 1) { const l = at(k + 1, i); e1.set((Qn[l] + Qn[o]) / 2, (Qn[l + 1] + Qn[o + 1]) / 2, (Qn[l + 2] + Qn[o + 2]) / 2); } else { const l = at(K - 2, i); e1.set(Qn[o] * 1.5 - Qn[l] * 0.5, Qn[o + 1] * 1.5 - Qn[l + 1] * 0.5, Qn[o + 2] * 1.5 - Qn[l + 2] * 0.5); }
          // gli orli nelle code: ogni coda ha la sua larghezza e si torce per conto suo
          if (b > 0) { const giro = F * f * 1.1 * Math.sin(i * P * 1.7 - fa * 0.7 + k * 1.9), cg = Math.cos(giro), sg = Math.sin(giro); q.copy(lato).multiplyScalar(cg).addScaledVector(n0, sg); n1.copy(n0).multiplyScalar(cg).addScaledVector(lato, -sg);
            e0.lerp(m.copy(c0).addScaledVector(q, -w), b); e1.lerp(m.copy(c0).addScaledVector(q, w), b); n0.lerp(n1, b).normalize(); }
          pos.set([e0.x, e0.y, e0.z, e1.x, e1.y, e1.z], v); nrm.set([n0.x, n0.y, n0.z, n0.x, n0.y, n0.z], v); } }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; } };
}

// ---------- il velo di merletto ----------
function merletto(scene) {
  const g = new THREE.Group(), K = 5, N = 86, P = 0.1, LARGO = 0.95, S = LARGO / (K - 1), C = K * 2 - 1; // cinque fili: il velo è largo quasi un metro e lungo otto e mezzo; in punta si raccoglie in un nodo
  const telo = new Telo(K, N, P, { aria: 9, peso: 0.22, largo: i => S * Math.min(1, 0.08 + i / 9), lega: () => 0.9, teso: 0.5, smorza: 9 }), aria = new Aria(), anc = new Float32Array(K * 3);
  pezzo(g, new THREE.SphereGeometry(0.03, 12, 8), lume('#fffaf0')); const a1 = alone('#eaf2ff', 0.7); g.add(a1); // la perla che lo tira
  // la trina: fondo a rete, orli smerlati coi picò, e lungo l'asse rosoni e fiori legati da tralci. Dove non c'è filo si vede attraverso.
  const trina = tela(512, 512, (c, w, h) => { const B = 'rgba(255,255,255,', PIENO = B + '0.96)'; c.clearRect(0, 0, w, h); c.fillStyle = B + '0.1)'; c.fillRect(30, 0, w - 60, h);
    c.strokeStyle = B + '0.5)'; c.lineWidth = 1.4; c.beginPath(); for (let d = -h; d < w + h; d += 16) { c.moveTo(d, 0); c.lineTo(d + h, h); c.moveTo(d, 0); c.lineTo(d - h, h); } c.save(); c.rect(30, 0, w - 60, h); c.clip(); c.stroke(); c.restore();
    const buca = f => { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; f(); c.globalCompositeOperation = 'source-over'; c.fillStyle = PIENO; }; c.fillStyle = PIENO; c.strokeStyle = PIENO;
    for (const [x, verso] of [[30, -1], [482, 1]]) { for (let y = 16; y < h; y += 32) { c.beginPath(); c.arc(x + verso * 2, y, 15.5, 0, 7); c.fill(); buca(() => { c.beginPath(); c.arc(x + verso * 5, y, 6, 0, 7); c.fill(); }); c.beginPath(); c.arc(x + verso * 21, y, 3, 0, 7); c.fill(); } c.fillRect(x - 5, 0, 10, h); c.fillRect(x - verso * 16 - 1.5, 0, 3, h); }
    const fiore = (cx, cy, R, petali) => { for (let k = 0; k < petali; k++) { const a = k / petali * Math.PI * 2; c.beginPath(); c.ellipse(cx + Math.cos(a) * R * 0.56, cy + Math.sin(a) * R * 0.56, R * 0.42, R * 0.2, a, 0, 7); c.fill(); buca(() => { c.beginPath(); c.ellipse(cx + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.6, R * 0.22, R * 0.075, a, 0, 7); c.fill(); }); }
      c.beginPath(); c.arc(cx, cy, R * 0.22, 0, 7); c.fill(); buca(() => { c.beginPath(); c.arc(cx, cy, R * 0.09, 0, 7); c.fill(); }); c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R * 1.04, 0, 7); c.stroke(); };
    for (const dy of [-512, 0, 512]) { c.lineWidth = 4; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(256, 128 + dy); c.bezierCurveTo(256 + s * 90, 180 + dy, 256 + s * 150, 200 + dy, 256 + s * 138, 256 + dy); c.bezierCurveTo(256 + s * 150, 320 + dy, 256 + s * 80, 330 + dy, 256, 384 + dy); c.stroke();
        for (const [x, y, a] of [[70, 176, 0.5], [120, 214, 1.1], [122, 300, 2.1], [66, 338, 2.6]]) { c.beginPath(); c.ellipse(256 + s * x, y + dy, 17, 7, s * a, 0, 7); c.fill(); } }
      fiore(256, 128 + dy, 72, 8); fiore(256, 384 + dy, 46, 6); for (const x of [118, 394]) { fiore(x, 256 + dy, 30, 6); fiore(x, dy, 22, 5); } } });
  trina.wrapT = THREE.RepeatWrapping; trina.anisotropy = 4;
  const NV = C * N, pos = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), alfa = new Float32Array(NV), ind = [];
  for (let i = 0; i < N; i++) for (let c = 0; c < C; c++) { const a = i * C + c; uv.set([c / (C - 1), i * P / LARGO], a * 2); alfa[a] = Math.min(1, i / 4) * Math.min(1, (N - 1 - i) / 9); if (i < N - 1 && c < C - 1) ind.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NV * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aAlfa', new THREE.BufferAttribute(alfa, 1)); geo.setIndex(ind);
  const mat = stoffa(trina, '#9fb0d0'), velame = nelMondo(scene, new THREE.Mesh(geo, mat));
  return { nome: 'Velo di merletto', gruppo: g, colore: '#eef4ff', assetto: 0.15, camera: 7, pozza: 0.35, scie: [], mondo: [velame],
    riparti() { telo.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = telo.p; aria.aggiorna(st); a1.material.opacity = 0.1 + 0.25 * st.sera; mat.uniforms.uForza.value = 1 + 0.1 * st.sera;
      for (let k = 0; k < K; k++) { const d = (k - (K - 1) / 2) * 0.02; anc.set([st.pos.x - fz * d, st.pos.y, st.pos.z + fx * d], k * 3); } telo.muovi(st.dt, st.t, anc, fx, fz, st.suolo);
      // nove colonne di punti: i cinque fili e i punti di mezzo, con le pieghe che l'aria fa correre di sbieco
      const F = aria.forza, fa = aria.fase, at = (k, i) => (i * K + k) * 3;
      for (let i = 0; i < N; i++) { const amp = F * 0.085 * Math.min(1, i / 10);
        for (let c = 0; c < C; c++) { const k = c >> 1, k1 = Math.min(K - 1, k + (c & 1)), o = at(k, i), o1 = at(k1, i), a = at(k, Math.max(0, i - 1)), b = at(k, Math.min(N - 1, i + 1)), l0 = at(Math.max(0, k - 1), i), l1 = at(Math.min(K - 1, k + 1), i);
          tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.set(p[l1] - p[l0], p[l1 + 1] - p[l0 + 1], p[l1 + 2] - p[l0 + 2]); if (lato.lengthSq() < 1e-6) lato.crossVectors(tg, SU); nor.crossVectors(lato, tg).normalize();
          const d = amp * (Math.sin(i * P * 1.9 - fa + c * 0.45) + 0.5 * Math.sin(i * P * 3.7 - fa * 1.6 - c * 0.8));
          pos.set([(p[o] + p[o1]) / 2 + nor.x * d, (p[o + 1] + p[o1 + 1]) / 2 + nor.y * d, (p[o + 2] + p[o1 + 2]) / 2 + nor.z * d], (i * C + c) * 3); } }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); } };
}

// ---------- l'onda di laguna ----------
function onda(scene) {
  const g = new THREE.Group(), N = 58, P = 0.14, G = 16, R0 = 0.23; // una lingua d'acqua lunga otto metri: tonda in testa, sottile in coda
  const spina = new Telo(1, N, P, { aria: 4.5, peso: 0.55, smorza: 6 }), aria = new Aria(), anc = new Float32Array(3);
  const a1 = alone('#7fe6d8', 1.3); g.add(a1);
  const NV = N * G, pos = new Float32Array(NV * 3), nrm = new Float32Array(NV * 3), dati = new Float32Array(NV * 3), ind = []; // dati: quanto lungo la lingua (da 0 a 1), i metri, l'angolo attorno
  for (let i = 0; i < N; i++) for (let j = 0; j < G; j++) { const a = i * G + j, b = i * G + (j + 1) % G; dati.set([i / (N - 1), i * P, j / G * 6.2832], a * 3); if (i < N - 1) ind.push(a, a + G, b, b, a + G, b + G); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('aDati', new THREE.BufferAttribute(dati, 3)); geo.setIndex(ind);
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uSera: { value: 0 }, uFondo: { value: new THREE.Color('#2a9aa6') }, uChiaro: { value: new THREE.Color('#c4f7ee') }, uSchiuma: { value: new THREE.Color('#f2fffb') } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: 'attribute vec3 aDati; varying vec3 vN, vP, vD;\nvoid main() { vN = normal; vP = position; vD = aDati; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uSera; uniform vec3 uFondo, uChiaro, uSchiuma; varying vec3 vN, vP, vD;
      void main() { vec3 n = normalize(vN), o = normalize(cameraPosition - vP); if (!gl_FrontFacing) n = -n; float f = pow(1.0 - abs(dot(n, o)), 1.7); /* di taglio l'acqua è chiara, di faccia è verde e ci si vede attraverso */
        vec3 c = mix(uFondo, uChiaro, f);
        float su = max(0.0, sin(vD.z)), riga = sin(vD.y * 9.0 - uT * 3.0 + sin(vD.z * 3.0 + vD.y * 2.3) * 1.7) * 0.5 + 0.5;
        float cresta = smoothstep(0.5, 1.0, su) * smoothstep(0.2, 0.7, riga), testa = smoothstep(0.17, 0.0, vD.x); /* la schiuma: corre lungo il dorso, e la testa ne è piena */
        float schiuma = clamp(cresta * (1.0 - 0.55 * vD.x) + testa * (0.3 + 0.5 * riga), 0.0, 1.0);
        float luce = pow(max(0.0, dot(reflect(-o, n), vec3(${SOLE.x.toFixed(3)}, ${SOLE.y.toFixed(3)}, ${SOLE.z.toFixed(3)}))), 36.0) * (gl_FrontFacing ? 1.0 : 0.0);
        c = mix(c, uSchiuma, schiuma) + luce * 0.8 + uChiaro * f * uSera * 0.5;
        float a = clamp(0.6 + 0.4 * f + schiuma * 0.4 + luce, 0.0, 1.0) * smoothstep(1.0, 0.88, vD.x) * (gl_FrontFacing ? 1.0 : 0.3);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }` });
  const lingua = nelMondo(scene, new THREE.Mesh(geo, mat)), gocce = new Scia(scene, 90, MORBIDO(), '#f4fffc', false); let resto = 0;
  return { nome: 'Onda di laguna', gruppo: g, colore: '#7fe6d8', assetto: 0, camera: 6.2, pozza: 0.6, scie: [gocce], mondo: [lingua],
    riparti() { spina.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = spina.p, t = st.t; aria.aggiorna(st); mat.uniforms.uT.value = t; mat.uniforms.uSera.value = st.sera; a1.material.opacity = 0.04 + 0.28 * st.sera;
      anc[0] = st.pos.x; anc[1] = st.pos.y; anc[2] = st.pos.z; spina.muovi(st.dt, t, anc, fx, fz, st.suolo);
      // la lingua: anelli attorno alla spina, schiacciati (più larga che alta), con le gobbe che corrono verso la coda come le onde
      const F = aria.forza, fa = aria.fase;
      for (let i = 0; i < N; i++) { const o = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(N - 1, i + 1) * 3, f = i / (N - 1), ent = Math.min(1, i / 8);
        tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.crossVectors(tg, SU); if (lato.lengthSq() < 1e-3) lato.set(-fz, 0, fx); lato.normalize(); nor.crossVectors(lato, tg);
        const r = R0 * Math.sqrt(Math.min(1, i / 5)) * Math.pow(1 - f, 0.55) * (1 + 0.2 * ent * Math.sin(i * P * 4.2 - fa * 1.5)) + 0.004, su = F * ent * (0.1 + 0.12 * f) * Math.sin(i * P * 1.6 - fa), x = p[o] + nor.x * su, y = p[o + 1] + nor.y * su, z = p[o + 2] + nor.z * su;
        for (let j = 0; j < G; j++) { const an = j / G * 6.2832, ca = Math.cos(an), sa = Math.sin(an), v = (i * G + j) * 3; pos.set([x + (lato.x * ca * 1.45 + nor.x * sa * 0.78) * r, y + (lato.y * ca * 1.45 + nor.y * sa * 0.78) * r, z + (lato.z * ca * 1.45 + nor.z * sa * 0.78) * r], v);
          q.set(lato.x * ca * 0.78 + nor.x * sa * 1.45, lato.y * ca * 0.78 + nor.y * sa * 1.45, lato.z * ca * 0.78 + nor.z * sa * 1.45).normalize(); nrm.set([q.x, q.y, q.z], v); } }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
      // le gocce: si staccano dalla testa e dai fianchi, e cadono
      resto += st.dt * (5 + st.passo * 55); while (resto > 1) { resto -= 1; const i = Math.floor(Math.pow(Math.random(), 2) * N * 0.7) * 3; gocce.emetti(p[i] + caso(0.2), p[i + 1] + caso(0.12), p[i + 2] + caso(0.2), caso(0.35), -0.3 - Math.random() * 0.9, caso(0.35), 0.05 + Math.random() * 0.08, 0.6 + Math.random() * 0.7); }
      gocce.mat.uniforms.uForza.value = 0.9; gocce.aggiorna(st.dt, st.scala); } };
}

export const SPIRITI = ['musica', 'gondola', 'tessere', 'gonfalone', 'merletto', 'onda'];
export function creaSpiriti(scene) { const fatti = { musica: musica(scene), gondola: gondola(scene), tessere: tessere(scene), gonfalone: gonfalone(scene), merletto: merletto(scene), onda: onda(scene) }; for (const s of Object.values(fatti)) s.gruppo.visible = false; return fatti; }
// accende una figura (il corpo e ciò che lascia nel mondo) o la spegne
export function accendi(s, si) { s.gruppo.visible = si; for (const x of s.scie) { x.punti.visible = si; if (!si) x.svuota(); } for (const m of s.mondo ?? []) m.visible = si; if (si) s.riparti?.(); }
