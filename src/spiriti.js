// Venezia 3D: le figure che volano (al posto del drone). Tre spiriti legati alla città e alla sua storia, fatti in codice:
//   musica     la musica fatta visibile: un lungo nastro di pentagramma
//   tessere    una fascia di mosaico: le tessere d'oro di San Marco in file ordinate, con gli orli e la coda che si sfaldano
//   merletto   un velo di merletto di Burano, bianco e traforato
// Ogni figura ha: un gruppo (il corpo, che sta nel perno di chi vola: il davanti è +x), ciò che lascia nel mondo (teli, scie), le sue
// regolazioni (par: i valori dei cursori del pannello; iniziali: quelli di partenza) e aggiorna(st), con
// st = { dt, t, pos, vel, dir, passo (quanto corre, da 0 a 1), corsa (Maiusc), sera, scala (punti schermo per metro a un metro),
// becc, rollio, suolo (la quota di ciò che c'è sotto un punto, o nullo quando si vola alti) }.
// I teli sono catene di nodi che restano sulla strada fatta da chi vola: in curva il telo disegna la curva, poi si distende piano.
// Il vento li sposta appena (quanto, lo dice il cursore), l'aria che li investe li fa ondeggiare.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function tela(w, h, disegna) { const c = document.createElement('canvas'); c.width = w; c.height = h; disegna(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let morbido = null;
const MORBIDO = () => morbido ??= tela(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,0.55)'); g.addColorStop(0.55, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
// una materia che fa luce da sé: non prende ombre né nebbia, e non passa dalla curva dei toni
const lume = (colore, opacita = 1, extra = {}) => new THREE.MeshBasicMaterial({ color: colore, transparent: opacita < 1, opacity: opacita, toneMapped: false, fog: false, ...extra });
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
// Una bora leggera: soffia verso sud-ovest, a raffiche, gira piano e cambia un poco da punto a punto. SOFFIO è quanto ne arriva ai teli
// (il cursore «Vento» della figura che vola): a zero l'aria è ferma e il telo resta esattamente sulla strada fatta.
const W = { x: 0, y: 0, z: 0 }; let SOFFIO = 1;
function vento(x, y, z, t) {
  const a = 2.36 + 0.35 * Math.sin(t * 0.07) + 0.2 * Math.sin(t * 0.19 + 1), f = 2.4 + 0.9 * Math.sin(t * 0.31) + 0.6 * Math.sin(t * 0.83 + 2);
  const ca = Math.cos(a), sa = Math.sin(a), tr = Math.sin(x * 0.33 + z * 0.21 + t * 0.9) + 0.6 * Math.sin(x * 0.85 - z * 0.7 - t * 1.7);
  W.x = (ca * f - sa * tr) * SOFFIO; W.z = (sa * f + ca * tr) * SOFFIO; W.y = 0.4 * Math.sin(x * 0.45 + z * 0.4 + y * 0.6 + t * 1.3) * SOFFIO; return W;
}
// L'aria che investe chi vola: il vento meno la sua velocità. Da qui vengono la forza con cui i teli ondeggiano e il passo delle onde.
class Aria {
  constructor() { this.U = 0; this.fase = 0; this.forza = 0; }
  aggiorna(st, ritmo = 1) { const w = vento(st.pos.x, st.pos.y, st.pos.z, st.t), u = Math.hypot(w.x - st.vel.x, w.y - st.vel.y, w.z - st.vel.z);
    this.U += (u - this.U) * (1 - Math.exp(-st.dt * 3)); this.fase += st.dt * Math.min(0.9 + 0.5 * this.U, 8.5) * ritmo; this.forza = Math.min(1, 0.3 + this.U / 6); }
}
// Le regolazioni: per ogni cursore la chiave, il nome, il minimo e il massimo. Telo, camera e luce valgono per figura (una figura mostra
// solo le chiavi che ha nel suo «par»); quelle del volo stanno in drone.js e valgono per tutte.
export const REGOLE = {
  telo: [['vento', 'Vento', 0, 1.5], ['rigido', 'Rigidezza', 0, 1], ['slancio', 'Slancio in curva', 0, 1], ['peso', 'Peso', 0, 1.5], ['onde', 'Onde', 0, 2.5], ['ritmo', 'Ritmo delle onde', 0.2, 3], ['lungo', 'Lunghezza', 0.3, 1.8], ['largo', 'Larghezza', 0.5, 1.7]],
  camera: [['dist', 'Distanza', 2.5, 16], ['alta', 'Altezza', 0, 0.8], ['ritardo', 'Ritardo in virata', 0, 0.8], ['piega', 'Inclinazione', 0, 0.6]],
  luce: [['punta', 'Chiarore in punta', 0, 3], ['pozza', 'Luce al suolo', 0, 2], ['scia', 'Scia', 0, 3], ['luce', 'Luminosità', 0.5, 1.6]],
};
// dai cursori al telo. Slancio: quanto prosegue per dove andava (a zero segue la strada fatta come su un binario, in alto la coda allarga in
// curva). Rigidezza: quanto in fretta si distende (a zero tiene la forma della strada finché l'aria non la disfa, a uno sta teso dietro e
// gira tutto insieme). Peso: la velocità con cui scende, in decimi di metro al secondo per ogni quarto di cursore.
function fisica(telo, par, base = 0) { SOFFIO = par.vento; telo.slancio = 0.62 * Math.min(1, par.slancio) ** 0.6; /* oltre 0,62 il telo si accartoccia: il cursore si ferma lì */ telo.rigido = base + 14 * par.rigido ** 2; telo.cade = 0.4 * par.peso; }
const fra = (x, a, b) => x < a ? a : x > b ? b : x;

// ---------- il telo ----------
// K fili affiancati di N nodi, a passo fisso. La prima riga sta alle ancore; ogni altro nodo resta dov'è nel mondo e viene tirato dal nodo
// che lo precede, a un passo di distanza: così il telo sta sulla strada fatta da chi vola, e in curva disegna la curva. Su questo si
// aggiungono, piccoli: l'aria che lo porta con sé (il vento), il peso che lo fa scendere, lo slancio (prosegue un poco per dove andava, e in
// curva la coda allarga) e la rigidezza (ogni nodo tende a stare sul prolungamento dei due davanti: il telo si distende).
// Non c'è una velocità che si accumula: lo slancio usa la velocità vista negli ultimi istanti, ammorbidita e con un tetto, quindi il telo
// non frusta mai (la versione con le forze frustava appena si toglieva attrito).
// Dove «lega» è positivo i fili vicini si tengono alla distanza «largo» (è un telo solo); dove è zero ogni filo va per conto suo.
class Telo {
  constructor(K, N, passo, o = {}) {
    this.K = K; this.N = N; this.P = passo; this.slancio = 0.4; this.rigido = 0.3; this.cade = 0.1; this.largo = o.largo ?? null; this.lega = o.lega ?? null; this.teso = o.teso ?? 0.8; this.M = Math.max(N, o.max ?? N); /* i nodi che può arrivare ad avere (la lunghezza si regola) */
    this.p = new Float32Array(K * this.M * 3); this.v = new Float32Array(K * this.M * 3); this.a0 = new Float32Array(K * 3); this.r = new Float32Array(K * 3); this.pronto = false;
  }
  riparti() { this.pronto = false; }
  // cambia la lunghezza: i nodi nuovi proseguono la coda
  lunghi(n) { n = Math.max(6, Math.min(this.M, Math.round(n))); const { p, v } = this, R = this.K * 3; if (this.pronto) for (let o = this.N * R; o < n * R; o++) { p[o] = 2 * p[o - R] - p[o - 2 * R]; v[o] = v[o - R]; } this.N = n; return n; }
  muovi(dt, t, anc, fx, fz, suolo) {
    const { K, N, P, p, v, a0, r } = this, R = K * 3;
    if (!this.pronto || dt > 0.25) { // disteso dietro, fermo
      const stretto = K > 1 ? Math.hypot(anc[3] - anc[0], anc[4] - anc[1], anc[5] - anc[2]) : 0; // già largo quanto deve: se partisse stretto, ai primi quadri si aprirebbe di scatto
      for (let i = 0; i < this.M; i++) for (let k = 0; k < K; k++) { const o = (i * K + k) * 3, e = this.lega && this.lega(i) > 0 ? (k - (K - 1) / 2) * (this.largo(i) - stretto) : 0; p[o] = anc[k * 3] - fx * i * P - fz * e; p[o + 1] = anc[k * 3 + 1]; p[o + 2] = anc[k * 3 + 2] - fz * i * P + fx * e; }
      v.fill(0); a0.set(anc); this.pronto = true; return; }
    if (dt <= 0) return;
    let mossa = 0; for (let k = 0; k < R; k += 3) mossa = Math.max(mossa, Math.hypot(anc[k] - a0[k], anc[k + 1] - a0[k + 1], anc[k + 2] - a0[k + 2]));
    const giri = Math.min(6, Math.max(1, Math.ceil(mossa / (P * 2)))), h = dt / giri, ks = this.slancio, kr = 1 - Math.exp(-h * this.rigido), cade = this.cade, kv = 1 - Math.exp(-h / 0.12), tetto = mossa / dt * 1.1 + 2.5;
    for (let q = 1; q <= giri; q++) { const f = q / giri;
      for (let k = 0; k < R; k++) { v[k] = (anc[k] - a0[k]) / dt; p[k] = a0[k] + (anc[k] - a0[k]) * f; }
      for (let i = 1; i < N; i++) { const b = i * R, u = b - R, u2 = u - R;
        for (let k = 0; k < R; k += 3) { const o = b + k, w = vento(p[o], p[o + 1], p[o + 2], t); // l'aria lo porta, il peso lo abbassa, lo slancio lo fa proseguire
          let x = p[o] + (w.x + v[o] * ks) * h, y = p[o + 1] + (w.y + v[o + 1] * ks - cade) * h, z = p[o + 2] + (w.z + v[o + 2] * ks) * h;
          if (i > 1) { x += (2 * p[u + k] - p[u2 + k] - x) * kr; y += (2 * p[u + k + 1] - p[u2 + k + 1] - y) * kr; z += (2 * p[u + k + 2] - p[u2 + k + 2] - z) * kr; } // la rigidezza: verso il prolungamento dei due nodi davanti
          r[k] = x; r[k + 1] = y; r[k + 2] = z; }
        const lg = this.lega ? this.lega(i) : 0;
        if (lg > 0) { const L = this.largo(i); // la larghezza del telo
          for (let giro = 0; giro < 2; giro++) for (let k = 3; k < R; k += 3) { const dx = r[k] - r[k - 3], dy = r[k + 1] - r[k - 2], dz = r[k + 2] - r[k - 1], l = Math.hypot(dx, dy, dz) || 1e-6, c = (l - L) / l * 0.5 * lg;
            r[k - 3] += dx * c; r[k - 2] += dy * c; r[k - 1] += dz * c; r[k] -= dx * c; r[k + 1] -= dy * c; r[k + 2] -= dz * c; }
          for (let k = 6; k < R; k += 3) { const dx = r[k] - r[k - 6], dy = r[k + 1] - r[k - 5], dz = r[k + 2] - r[k - 4], l = Math.hypot(dx, dy, dz) || 1e-6; if (l >= L * 1.9) continue; const c = (l - L * 1.9) / l * 0.5 * lg * this.teso; /* non si piega a fisarmonica: anche i fili a due posti di distanza restano larghi */
            r[k - 6] += dx * c; r[k - 5] += dy * c; r[k - 4] += dz * c; r[k] -= dx * c; r[k + 1] -= dy * c; r[k + 2] -= dz * c; } }
        for (let k = 0; k < R; k += 3) { const o = b + k, a = u + k, dx = r[k] - p[a], dy = r[k + 1] - p[a + 1], dz = r[k + 2] - p[a + 2], s = P / (Math.hypot(dx, dy, dz) || 1e-6); // la lunghezza del filo
          const x = p[a] + dx * s, z = p[a + 2] + dz * s; let y = p[a + 1] + dy * s;
          if (suolo) { const q = suolo(x, z); if (y < q && q - y < 1.5) y = q; } else if (y < 0.06) y = 0.06; // non entra nel suolo né nell'acqua
          // la velocità vista: quella del passo appena fatto, ammorbidita nel tempo e mai più svelta di chi vola (più un poco)
          let nx = v[o] + ((x - p[o]) / h - v[o]) * kv, ny = v[o + 1] + ((y - p[o + 1]) / h - v[o + 1]) * kv, nz = v[o + 2] + ((z - p[o + 2]) / h - v[o + 2]) * kv; const n = Math.hypot(nx, ny, nz); if (n > tetto) { nx *= tetto / n; ny *= tetto / n; nz *= tetto / n; }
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
  const g = new THREE.Group(), N0 = 132, N = 238, P = 0.11, LARGO = 0.36; // centotrentadue nodi: il nastro è lungo quattordici metri e mezzo (col cursore arriva a ventisei)
  const par = { vento: 0.25, rigido: 0.15, slancio: 0.3, peso: 0.25, onde: 1, ritmo: 1, lungo: 1, largo: 1, dist: 9.5, alta: 0.12, ritardo: 0.32, piega: 0.18, punta: 1, pozza: 0.3, scia: 1, luce: 1 };
  const telo = new Telo(1, N0, P, { max: N }), aria = new Aria(), anc = new Float32Array(3);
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
  for (let i = 0; i < N; i++) { uv[i * 4] = uv[i * 4 + 2] = i * P / 2.9; uv[i * 4 + 3] = 1; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aAlfa', new THREE.BufferAttribute(alfa, 1)); geo.setIndex(ind);
  const mat = stoffa(righe, '#8a6a4a'), nastro = nelMondo(scene, new THREE.Mesh(geo, mat));
  // la lunghezza: quanti nodi, dove sfuma la coda, quanto se ne disegna
  const taglia = n => { n = telo.lunghi(n); for (let i = 0; i < n; i++) alfa[i * 2] = alfa[i * 2 + 1] = Math.min(1, i / 3) * Math.min(1, (n - 1 - i) / ((n - 1) * 0.1)); geo.attributes.aAlfa.needsUpdate = true; geo.setDrawRange(0, (n - 1) * 6); }; taglia(N0);
  const notaT = tela(64, 64, c => { c.shadowColor = 'rgba(60,34,14,0.9)'; c.shadowBlur = 5; c.fillStyle = '#fff'; c.save(); c.translate(24, 47); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); c.fill(); c.restore(); c.fillRect(32.5, 11, 3.4, 36); c.beginPath(); c.moveTo(34, 11); c.quadraticCurveTo(54, 18, 47, 36); c.quadraticCurveTo(48, 24, 34, 21); c.fill(); });
  const note = new Scia(scene, 40, notaT, '#ffe9b8', false); let resto = 0;
  return { nome: 'Nastro di musica', gruppo: g, colore: '#ffd98a', assetto: 0.15, par, iniziali: { ...par }, scie: [note], mondo: [nastro],
    riparti() { telo.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = telo.p, vuole = fra(Math.round(N0 * par.lungo), 6, telo.M); if (vuole !== telo.N) taglia(vuole);
      const N = telo.N; a1.material.opacity = Math.min(1, (0.12 + 0.2 * st.sera) * par.punta); fisica(telo, par); aria.aggiorna(st, par.ritmo);
      anc[0] = st.pos.x; anc[1] = st.pos.y; anc[2] = st.pos.z; telo.muovi(st.dt, st.t, anc, fx, fz, st.suolo);
      // la pelle: la larghezza sta di piatto e si torce con l'aria; le onde corrono dalla punta alla coda, tanto più svelte quanto più tira
      const F = aria.forza * par.onde, fa = aria.fase, LW = LARGO * par.largo;
      for (let i = 0; i < N; i++) { const o = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(N - 1, i + 1) * 3, f = i / (N - 1), ent = Math.min(1, i / 10);
        tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.crossVectors(tg, SU); if (lato.lengthSq() < 1e-3) lato.set(-fz, 0, fx); lato.normalize(); nor.crossVectors(lato, tg);
        const giro = st.rollio * 1.2 * Math.exp(-i * 0.04) + F * ent * (0.8 * Math.sin(i * P * 0.55 - fa * 0.45) + 0.45 * Math.sin(i * P * 1.3 - fa * 0.8 + 2)), cg = Math.cos(giro), sg = Math.sin(giro);
        const onda = F * ent * (0.4 + 0.6 * f) * (0.14 * Math.sin(i * P * 2 - fa) + 0.06 * Math.sin(i * P * 4.3 - fa * 1.8 + 1)), sbanda = F * ent * 0.11 * Math.sin(i * P * 1.1 - fa * 0.6 + 0.7);
        q.copy(lato).multiplyScalar(cg).addScaledVector(nor, sg); m.copy(nor).multiplyScalar(cg).addScaledVector(lato, -sg);
        const w = LW * 0.5 * Math.min(1, 0.1 + i / 7), x = p[o] + nor.x * onda + lato.x * sbanda, y = p[o + 1] + nor.y * onda + lato.y * sbanda, z = p[o + 2] + nor.z * onda + lato.z * sbanda;
        pos.set([x + q.x * w, y + q.y * w, z + q.z * w, x - q.x * w, y - q.y * w, z - q.z * w], i * 6); nrm.set([m.x, m.y, m.z, m.x, m.y, m.z], i * 6); }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; mat.uniforms.uForza.value = (1 + 0.12 * st.sera) * par.luce;
      // le note si staccano dal nastro, salgono e il vento se le porta via
      resto += st.dt * (1.2 + st.passo * 5) * par.scia; while (resto > 1) { resto -= 1; const i = (6 + Math.floor(Math.random() * N * 0.6)) * 6, w = vento(pos[i], pos[i + 1], pos[i + 2], st.t); note.emetti(pos[i] + caso(0.05), pos[i + 1] + 0.08, pos[i + 2] + caso(0.05), w.x * 0.5 + caso(0.12), 0.2 + Math.random() * 0.22, w.z * 0.5 + caso(0.12), 0.17 + Math.random() * 0.1, 1.6 + Math.random() * 1.4); }
      note.mat.uniforms.uForza.value = 0.95; note.aggiorna(st.dt, st.scala); } };
}

// ---------- la fascia di mosaico ----------
function tessere(scene) {
  const g = new THREE.Group(), N0 = 112, NM = 200, P = 0.09, C0 = 6, CM = 10, Q = NM * CM; // sei tessere di largo, centododici file: una fascia di mezzo metro lunga dieci
  const par = { vento: 0.25, rigido: 0.15, slancio: 0.3, peso: 0.18, onde: 1, ritmo: 1, lungo: 1, largo: 1, dist: 8, alta: 0.12, ritardo: 0.32, piega: 0.18, punta: 1, pozza: 0.6, scia: 1, luce: 1 };
  const spina = new Telo(1, N0, P, { max: NM }), aria = new Aria(), anc = new Float32Array(3);
  pezzo(g, new THREE.SphereGeometry(0.026, 12, 8), lume('#ffe9b0')); const a1 = alone('#ffd27a', 0.7); g.add(a1);
  const tinte = new Float32Array(Q * 3), sorte = new Float32Array(Q), col = new THREE.Color(); for (let i = 0; i < Q; i++) sorte[i] = Math.random();
  // il disegno: un orlo di lapislazzuli con una perla ogni sette file, il campo d'oro (cinque ori diversi), e ogni quattordici file una losanga
  // verde, rossa e perla
  const ORI = ['#f6c544', '#e2a526', '#ffd972', '#d3931c', '#f0b938'], BLU = '#1c3a9a', BLU2 = '#2a52c4', ROSSO = '#b5281f', VERDE = '#1f8a6a', PERLA = '#ece4cf';
  const disegno = (i, c, cols) => { const mezzo = (cols - 1) / 2, e = Math.abs(c - mezzo), orlo = cols >= 4; if (orlo && (c === 0 || c === cols - 1)) return i % 7 === 3 ? PERLA : (i & 1 ? BLU : BLU2);
    const d = e + Math.abs((i % 14) - 7); if (d <= 0.75) return PERLA; if (d <= 1.75) return ROSSO; if (d <= 2.75 && e <= mezzo - (orlo ? 1 : 0)) return VERDE; return ORI[Math.floor(sorte[(i * 7 + c * 13) % Q] * ORI.length)]; };
  const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('aTinta', new THREE.InstancedBufferAttribute(tinte, 3));
  const mat = new THREE.ShaderMaterial({ uniforms: { uSera: { value: 0 }, uForza: { value: 1 } }, side: THREE.DoubleSide, fog: false,
    vertexShader: 'attribute vec3 aTinta; varying vec3 vC, vN, vO; varying vec2 vUv;\nvoid main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vO = normalize(cameraPosition - w.xyz); vC = aTinta; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uSera, uForza; varying vec3 vC, vN, vO; varying vec2 vUv;
      void main() { vec3 n = normalize(vN), s = vec3(${SOLE.x.toFixed(3)}, ${SOLE.y.toFixed(3)}, ${SOLE.z.toFixed(3)}); /* la tessera è uno specchietto: quando prende il sole di faccia, lampeggia */
        float lampo = pow(abs(dot(n, normalize(s + normalize(vO)))), 48.0), luce = 0.5 + 0.45 * abs(dot(n, s)) + 0.45 * uSera;
        vec2 b = abs(vUv - 0.5); float smusso = 1.0 - 0.3 * smoothstep(0.36, 0.5, max(b.x, b.y)); /* l'orlo della tessera è un filo più scuro: le file si leggono */
        gl_FragColor = vec4((vC * luce * smusso + vec3(1.0, 0.9, 0.62) * lampo * (1.1 + 0.7 * uSera)) * uForza, 1.0);
        #include <colorspace_fragment>
      }` });
  const sciame = nelMondo(scene, new THREE.InstancedMesh(geo, mat, Q), 2), polvere = new Scia(scene, 50, MORBIDO(), '#ffd27a'); let resto = 0, righe = 0, colonne = 0;
  // quante file e quante colonne: i colori si ridanno solo quando cambiano
  const componi = (n, cols) => { righe = n; colonne = cols; for (let i = 0; i < n; i++) for (let c = 0; c < cols; c++) { col.set(disegno(i, c, cols)); tinte.set([col.r, col.g, col.b], (i * cols + c) * 3); } sciame.count = n * cols; geo.attributes.aTinta.needsUpdate = true; };
  componi(N0, C0);
  return { nome: 'Tessere d\'oro', gruppo: g, colore: '#ffd27a', assetto: 0.15, par, iniziali: { ...par }, scie: [polvere], mondo: [sciame],
    riparti() { spina.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = spina.p, t = st.t; fisica(spina, par); aria.aggiorna(st, par.ritmo);
      mat.uniforms.uSera.value = st.sera; mat.uniforms.uForza.value = par.luce; a1.material.opacity = Math.min(1, (0.1 + 0.22 * st.sera) * par.punta);
      const n = fra(Math.round(N0 * par.lungo), 6, NM), cols = fra(Math.round(C0 * par.largo), 3, CM); if (n !== spina.N) spina.lunghi(n); if (n !== righe || cols !== colonne) componi(n, cols);
      anc[0] = st.pos.x; anc[1] = st.pos.y; anc[2] = st.pos.z; spina.muovi(st.dt, t, anc, fx, fz, st.suolo);
      // ogni fila sta di traverso alla spina, come il nastro: si torce e ondeggia con l'aria. Le tessere tengono il loro posto nella fila;
      // verso la coda e lungo gli orli si sciolgono: escono di lato, frullano, rimpiccioliscono
      const F = aria.forza * par.onde, fa = aria.fase, e = sciame.instanceMatrix.array, mezzo = (cols - 1) / 2, T = P * 0.92;
      for (let i = 0; i < n; i++) { const o = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, f = i / (n - 1), ent = Math.min(1, i / 10);
        tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.crossVectors(tg, SU); if (lato.lengthSq() < 1e-3) lato.set(-fz, 0, fx); lato.normalize(); nor.crossVectors(lato, tg);
        const giro = st.rollio * 1.2 * Math.exp(-i * 0.05) + F * ent * (0.7 * Math.sin(i * P * 0.6 - fa * 0.45) + 0.35 * Math.sin(i * P * 1.4 - fa * 0.8 + 2)), cg = Math.cos(giro), sg = Math.sin(giro);
        const onda = F * ent * (0.4 + 0.6 * f) * (0.13 * Math.sin(i * P * 2 - fa) + 0.05 * Math.sin(i * P * 4.3 - fa * 1.8 + 1));
        q.copy(lato).multiplyScalar(cg).addScaledVector(nor, sg); m.copy(nor).multiplyScalar(cg).addScaledVector(lato, -sg);
        const x0 = p[o] + nor.x * onda, y0 = p[o + 1] + nor.y * onda, z0 = p[o + 2] + nor.z * onda, stretta = Math.min(1, 0.15 + i / 8), coda = Math.min(1, (n - 1 - i) / 5);
        for (let c = 0; c < cols; c++) { const j = i * cols + c, h = sorte[j], lat = mezzo ? (c - mezzo) / mezzo : 0, bordo = Math.abs(lat);
          let sc = fra((f - (0.62 + 0.3 * h - 0.3 * bordo)) / 0.22, 0, 1); if (bordo > 0.9 && h > 0.87) sc = Math.max(sc, 0.4 * ent); // quanto è sciolta
          const an = (h - 0.5) * 0.26 + 0.07 * Math.sin(t * 2.1 + i * 0.55 + c * 1.7) + sc * (t * (1.5 + h * 4) + h * 20), ca = Math.cos(an), sa = Math.sin(an);
          const dl = (c - mezzo) * P * stretta + lat * sc * (0.1 + 0.3 * h), dn = sc * 0.22 * Math.sin(t * 1.6 + h * 40), s = T * stretta * coda * (1 - 0.55 * sc), k = j * 16;
          e[k] = (q.x * ca + m.x * sa) * s; e[k + 1] = (q.y * ca + m.y * sa) * s; e[k + 2] = (q.z * ca + m.z * sa) * s; e[k + 3] = 0;
          e[k + 4] = tg.x * s; e[k + 5] = tg.y * s; e[k + 6] = tg.z * s; e[k + 7] = 0;
          e[k + 8] = m.x * ca - q.x * sa; e[k + 9] = m.y * ca - q.y * sa; e[k + 10] = m.z * ca - q.z * sa; e[k + 11] = 0;
          e[k + 12] = x0 + q.x * dl + m.x * dn; e[k + 13] = y0 + q.y * dl + m.y * dn; e[k + 14] = z0 + q.z * dl + m.z * dn; e[k + 15] = 1; } }
      sciame.instanceMatrix.needsUpdate = true;
      // la polvere d'oro: si stacca dalla metà di coda
      resto += st.dt * (2 + st.passo * 12) * par.scia; while (resto > 1) { resto -= 1; const k = (Math.floor(n * (0.45 + 0.5 * Math.random())) * cols + Math.floor(Math.random() * cols)) * 16; polvere.emetti(e[k + 12], e[k + 13], e[k + 14], caso(0.06), -0.05 - Math.random() * 0.1, caso(0.06), 0.03 + Math.random() * 0.05, 0.7 + Math.random() * 0.9); }
      polvere.mat.uniforms.uForza.value = 0.5 + 0.5 * st.sera; polvere.aggiorna(st.dt, st.scala); } };
}

// ---------- il velo di merletto ----------
function merletto(scene) {
  const g = new THREE.Group(), K = 5, N0 = 86, N = 150, P = 0.1, LARGO = 0.95, S = LARGO / (K - 1), C = K * 2 - 1; // cinque fili: il velo è largo quasi un metro e lungo otto e mezzo; in punta si raccoglie in un nodo
  const par = { vento: 0.25, rigido: 0.2, slancio: 0.3, peso: 0.18, onde: 1, ritmo: 1, lungo: 1, largo: 1, dist: 9, alta: 0.12, ritardo: 0.32, piega: 0.18, punta: 1, pozza: 0.35, luce: 1 };
  const telo = new Telo(K, N0, P, { max: N, largo: i => S * par.largo * Math.min(1, 0.08 + i / 9), lega: () => 0.9, teso: 0.5 }), aria = new Aria(), anc = new Float32Array(K * 3);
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
  const NV = C * N, pos = new Float32Array(NV * 3), nrm = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), alfa = new Float32Array(NV), ind = [];
  for (let i = 0; i < N; i++) for (let c = 0; c < C; c++) { const a = i * C + c; uv[a * 2] = c / (C - 1); if (i < N - 1 && c < C - 1) ind.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aAlfa', new THREE.BufferAttribute(alfa, 1)); geo.setIndex(ind);
  const mat = stoffa(trina, '#9fb0d0'), velame = nelMondo(scene, new THREE.Mesh(geo, mat)); let larga = 0;
  // la lunghezza e la larghezza: quanti nodi, dove sfuma, quanto se ne disegna, e la trina che non si stira
  const taglia = (n, l) => { n = telo.lunghi(n); larga = l; for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) { const a = i * C + c; uv[a * 2 + 1] = i * P / (LARGO * l); alfa[a] = Math.min(1, i / 4) * Math.min(1, (n - 1 - i) / 9); } geo.attributes.uv.needsUpdate = geo.attributes.aAlfa.needsUpdate = true; geo.setDrawRange(0, (n - 1) * (C - 1) * 6); }; taglia(N0, 1);
  return { nome: 'Velo di merletto', gruppo: g, colore: '#eef4ff', assetto: 0.15, par, iniziali: { ...par }, scie: [], mondo: [velame],
    riparti() { telo.riparti(); },
    aggiorna(st) { const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), p = telo.p, vuole = fra(Math.round(N0 * par.lungo), 6, telo.M); if (vuole !== telo.N || par.largo !== larga) taglia(vuole, par.largo);
      const N = telo.N; fisica(telo, par, 0.6); aria.aggiorna(st, par.ritmo); a1.material.opacity = Math.min(1, (0.1 + 0.25 * st.sera) * par.punta); mat.uniforms.uForza.value = (1 + 0.1 * st.sera) * par.luce;
      for (let k = 0; k < K; k++) { const d = (k - (K - 1) / 2) * 0.02; anc.set([st.pos.x - fz * d, st.pos.y, st.pos.z + fx * d], k * 3); } telo.muovi(st.dt, st.t, anc, fx, fz, st.suolo);
      // nove colonne di punti: i cinque fili e i punti di mezzo, con le pieghe che l'aria fa correre di sbieco
      const F = aria.forza * par.onde, fa = aria.fase, at = (k, i) => (i * K + k) * 3;
      for (let i = 0; i < N; i++) { const amp = F * 0.085 * Math.min(1, i / 10);
        for (let c = 0; c < C; c++) { const k = c >> 1, k1 = Math.min(K - 1, k + (c & 1)), o = at(k, i), o1 = at(k1, i), a = at(k, Math.max(0, i - 1)), b = at(k, Math.min(N - 1, i + 1)), l0 = at(Math.max(0, k - 1), i), l1 = at(Math.min(K - 1, k + 1), i);
          tg.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize(); lato.set(p[l1] - p[l0], p[l1 + 1] - p[l0 + 1], p[l1 + 2] - p[l0 + 2]); if (lato.lengthSq() < 1e-6) lato.crossVectors(tg, SU); nor.crossVectors(lato, tg).normalize();
          const f1 = i * P * 1.9 - fa + c * 0.45, f2 = i * P * 3.7 - fa * 1.6 - c * 0.8, d = amp * (Math.sin(f1) + 0.5 * Math.sin(f2)), pende = amp * (1.9 * Math.cos(f1) + 1.85 * Math.cos(f2)), v = (i * C + c) * 3;
          pos[v] = (p[o] + p[o1]) / 2 + nor.x * d; pos[v + 1] = (p[o + 1] + p[o1 + 1]) / 2 + nor.y * d; pos[v + 2] = (p[o + 2] + p[o1 + 2]) / 2 + nor.z * d;
          nor.addScaledVector(tg, pende).normalize(); nrm[v] = nor.x; nrm[v + 1] = nor.y; nrm[v + 2] = nor.z; } } // la normale segue la piega dell'onda: è lei a dare il chiaroscuro
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; } };
}

export const SPIRITI = ['musica', 'tessere', 'merletto'];
export function creaSpiriti(scene) { const fatti = { musica: musica(scene), tessere: tessere(scene), merletto: merletto(scene) }; for (const s of Object.values(fatti)) s.gruppo.visible = false; return fatti; }
// accende una figura (il corpo e ciò che lascia nel mondo) o la spegne
export function accendi(s, si) { s.gruppo.visible = si; for (const x of s.scie) { x.punti.visible = si; if (!si) x.svuota(); } for (const m of s.mondo ?? []) m.visible = si; if (si) s.riparti?.(); }
