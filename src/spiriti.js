// Venezia 3D: le figure che volano (al posto del drone). Quattro spiriti luminosi, legati alla città e alla sua storia, fatti in codice:
//   gondola   una gondola di luce che vola invece di stare sull'acqua, col ferro di prua che brilla
//   vetro     un soffio di vetro di Murano: una goccia incandescente che cambia forma mentre vola
//   lanterna  il lume dei codega, che di notte accompagnavano i veneziani per le calli: una lanterna che fluttua da sola
//   musica    la musica fatta visibile: un nastro di pentagramma che ondeggia nell'aria, con le note che si staccano e svaniscono
// Ogni figura ha: un gruppo (il corpo, che sta nel perno di chi vola: il davanti è +x), ciò che lascia nel mondo (la scia) e aggiorna(st),
// con st = { dt, t, pos, dir, vel, passo (quanto corre, da 0 a 1), corsa (Maiusc), sera, scala (punti schermo per metro a un metro) }.
// Di giorno il corpo è traslucido ma si vede; di sera l'alone cresce e la figura si vede da lontano.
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

// ---------- la gondola di luce ----------
function gondola(scene) {
  const g = new THREE.Group(), LUNGA = 0.64; // mezza lunghezza: lo scafo è lungo un metro e trenta, stretto come una gondola vera (uno a sette)
  // lo scafo: sezioni a mezza luna lungo l'asse, strette e rialzate ai capi (la prua un po' più della poppa)
  const N = 44, M = 8, pos = [], ind = [], orlo = [[], []];
  const alza = s => 0.015 + 0.2 * Math.pow(Math.abs(s), 3.1) * (s > 0 ? 1 : 0.82), pieno = s => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.7)), 0.72);
  for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1, w = 0.088 * pieno(s) + 0.002, su = alza(s), fondo = su - 0.078 * pieno(s) - 0.01;
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI; pos.push(s * LUNGA, su - (su - fondo) * Math.pow(Math.sin(a), 0.8), -Math.cos(a) * w); }
    orlo[0].push(V(s * LUNGA, su, -w)); orlo[1].push(V(s * LUNGA, su, w)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ind);
  const scafo = pezzo(g, geo, velo('#a9dcff', 0.5)), oro = lume('#ffe7a8', 0.95), filo = new THREE.LineBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0.95, toneMapped: false, fog: false });
  for (const o of orlo) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(o), filo));
  { const ch = []; for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1; ch.push(V(s * LUNGA, alza(s) - 0.078 * pieno(s) - 0.01, 0)); } g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ch), filo)); } // la chiglia
  for (const s of [-0.42, 0.1, 0.45]) pezzo(g, new THREE.BoxGeometry(0.014, 0.004, 0.16 * pieno(s)), oro, s * LUNGA, alza(s) - 0.012, 0); // i banchi
  // il ferro di prua: il collo che sale, la testa tonda (il corno del doge), sei denti in avanti (i sestieri) e uno all'indietro (la Giudecca)
  const ferro = new THREE.Group(); ferro.position.set(LUNGA - 0.005, alza(1) - 0.01, 0); g.add(ferro);
  pezzo(ferro, new THREE.BoxGeometry(0.022, 0.17, 0.02), oro, 0.008, 0.075, 0).rotation.z = -0.1;
  pezzo(ferro, new THREE.CylinderGeometry(0.042, 0.042, 0.02, 20, 1, false, 0, Math.PI * 1.45), oro, 0.03, 0.172, 0).rotation.set(Math.PI / 2, 0, -1.0);
  for (let k = 0; k < 6; k++) pezzo(ferro, new THREE.BoxGeometry(0.044, 0.009, 0.02), oro, 0.042, 0.022 + k * 0.0195, 0);
  pezzo(ferro, new THREE.BoxGeometry(0.034, 0.009, 0.02), oro, -0.014, 0.105, 0);
  pezzo(g, new THREE.TorusGeometry(0.03, 0.005, 6, 14, Math.PI * 1.5), oro, -LUNGA + 0.012, alza(-1) + 0.022, 0).rotation.z = 0.6; // il ricciolo di poppa
  // il remo, che voga da solo sul fianco destro, e il lume a prua
  const remo = new THREE.Group(); remo.position.set(-0.3, alza(-0.47) + 0.05, 0.09); g.add(remo); { const asta = pezzo(remo, new THREE.CylinderGeometry(0.0035, 0.0055, 0.44, 6), lume('#fff4d6', 0.75), -0.1, -0.09, 0.11); asta.rotation.set(0.95, 0, -0.75); } /* il remo: dalla forcola all'indietro, in fuori e in giù */
  const fanale = pezzo(g, new THREE.SphereGeometry(0.016, 10, 8), lume('#fff6d8'), LUNGA * 0.7, alza(0.7) + 0.03, 0);
  const luceProra = alone('#ffd58a', 0.5); luceProra.position.copy(fanale.position); g.add(luceProra);
  const a1 = alone('#8fd0ff', 1.7); g.add(a1);
  const scia = new Scia(scene, 70, MORBIDO(), '#bfe6ff'); let resto = 0;
  return { nome: 'Gondola di luce', gruppo: g, colore: '#a9dcff', assetto: 0.55, scie: [scia],
    aggiorna(st) { const t = st.t; scafo.material.opacity = 0.46 + 0.14 * st.sera; a1.material.opacity = 0.16 + 0.5 * st.sera + 0.12 * st.corsa; luceProra.material.opacity = 0.55 + 0.3 * Math.sin(t * 5.1) * Math.sin(t * 3.3);
      g.rotation.set(Math.sin(t * 1.15) * 0.05, 0, Math.sin(t * 0.8) * 0.025 + st.passo * 0.07); g.position.y = Math.sin(t * 1.6) * 0.012;
      remo.rotation.set(0, Math.sin(t * (2 + st.passo * 2.5)) * 0.5, 0.15 * Math.cos(t * (2 + st.passo * 2.5)));
      // la scia: gocce di luce che si staccano dalla poppa e dalla pala del remo
      resto += st.dt * (4 + st.passo * 46); while (resto > 1) { resto -= 1; const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), d = -LUNGA * (0.5 + Math.random() * 0.5);
        scia.emetti(st.pos.x + fx * d + caso(0.06), st.pos.y + 0.02 + caso(0.04), st.pos.z + fz * d + caso(0.06), caso(0.08), -0.05 - Math.random() * 0.12, caso(0.08), 0.1 + Math.random() * 0.16, 0.9 + Math.random() * 1.1); }
      scia.mat.uniforms.uForza.value = 0.5 + 0.5 * st.sera; scia.aggiorna(st.dt, st.scala); } };
}

// ---------- il soffio di vetro ----------
function vetro(scene) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uPasso: { value: 0 }, uSera: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
    vertexShader: `uniform float uT, uPasso; varying vec3 vN, vOcchio, vP; varying float vGobba;
      void main() { vec3 p = position; vP = position; /* la goccia respira: tre onde che si rincorrono sulla pelle; in corsa si allunga e si assottiglia in coda */
        float gobba = sin(p.x * 11.0 + uT * 1.7) * sin(p.y * 9.0 - uT * 1.3) * sin(p.z * 10.0 + uT * 0.9) + 0.6 * sin(p.y * 17.0 + p.x * 6.0 + uT * 2.3);
        p += normal * gobba * 0.026; float coda = smoothstep(0.1, -0.22, position.x);
        p.x *= 1.0 + 0.9 * uPasso; p.yz *= 1.0 - coda * (0.25 + 0.45 * uPasso); p.x -= coda * coda * 0.22 * uPasso;
        vGobba = gobba; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vOcchio = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT, uSera; varying vec3 vN, vOcchio, vP; varying float vGobba;
      void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float f = pow(1.0 - abs(dot(n, normalize(vOcchio))), 1.6); /* di taglio il vetro si vede di più, e lì prende i colori */
        vec3 iride = 0.5 + 0.5 * cos(6.2832 * (f * 1.4 + vGobba * 0.25 + uT * 0.07 + vec3(0.0, 0.33, 0.67)));
        vec3 c = mix(vec3(1.0, 0.62, 0.25), mix(vec3(0.4, 0.88, 1.0), iride, 0.5), smoothstep(0.05, 0.8, f)); float a = 0.1 + 0.75 * f;
        /* i fili: canne di vetro colorato (blu cobalto e rubino) avvolte a spirale dentro la goccia, come nella filigrana */
        float giro = atan(vP.z, vP.y), filo = smoothstep(0.5, 0.96, sin(giro * 4.0 + vP.x * 16.0 + uT * 0.5));
        vec3 tinta = mix(vec3(0.1, 0.32, 1.0), vec3(1.0, 0.16, 0.3), step(0.0, sin(giro * 2.0 + vP.x * 8.0 + uT * 0.25 + 0.8)));
        c = mix(c, tinta, filo * 0.8); a = max(a, filo * (gl_FrontFacing ? 0.75 : 0.4));
        /* un riflesso: la luce che batte in alto a sinistra */
        float riflesso = pow(max(0.0, dot(n, normalize(vec3(-0.45, 0.75, 0.5)))), 38.0) * (gl_FrontFacing ? 1.0 : 0.0); c += riflesso; a = max(a, riflesso);
        gl_FragColor = vec4(c * (1.0 + 0.25 * uSera), min(1.0, a)); }` });
  const goccia = pezzo(g, new THREE.IcosahedronGeometry(0.2, 12), mat), cuore = pezzo(g, new THREE.SphereGeometry(0.05, 18, 14), acceso('#ffa23a', 0.75)), bianco = pezzo(g, new THREE.SphereGeometry(0.022, 14, 10), lume('#fff3cf'));
  const a1 = alone('#ff9a3d', 1.1), a2 = alone('#7fe0ff', 2.2); g.add(a1, a2);
  const scia = new Scia(scene, 60, MORBIDO(), '#ffae55'); let resto = 0;
  return { nome: 'Soffio di vetro', gruppo: g, colore: '#ffb068', assetto: 0.25, scie: [scia],
    aggiorna(st) { const t = st.t; mat.uniforms.uT.value = t; mat.uniforms.uPasso.value += (st.passo - mat.uniforms.uPasso.value) * Math.min(1, st.dt * 4); mat.uniforms.uSera.value = st.sera;
      const batte = 1 + 0.12 * Math.sin(t * 3.1) + 0.06 * Math.sin(t * 7.3); cuore.scale.setScalar(batte); bianco.scale.setScalar(0.9 + 0.2 * Math.sin(t * 5.7)); goccia.rotation.x = t * 0.25;
      a1.material.opacity = 0.16 + 0.5 * st.sera + 0.06 * Math.sin(t * 3.1); a2.material.opacity = 0.05 + 0.3 * st.sera; g.position.y = Math.sin(t * 1.3) * 0.02;
      // la scia: faville di vetro che cadono e si spengono
      resto += st.dt * (3 + st.passo * 40); while (resto > 1) { resto -= 1; const fx = Math.cos(st.dir), fz = -Math.sin(st.dir), d = -0.15 - Math.random() * 0.25;
        scia.emetti(st.pos.x + fx * d + caso(0.07), st.pos.y + caso(0.07), st.pos.z + fz * d + caso(0.07), caso(0.12), -0.18 - Math.random() * 0.25, caso(0.12), 0.05 + Math.random() * 0.1, 0.7 + Math.random() * 0.9); }
      scia.mat.uniforms.uForza.value = 0.7 + 0.3 * st.sera; scia.aggiorna(st.dt, st.scala); } };
}

// ---------- la lanterna del codega ----------
function lanterna(scene) {
  const g = new THREE.Group(), appesa = new THREE.Group(); appesa.position.y = 0.2; g.add(appesa); // appesa all'anello: dondola attorno a lì
  const bronzo = lume('#e9b55c', 0.95), R = 0.078, H = 0.2;
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; pezzo(appesa, new THREE.CylinderGeometry(0.0055, 0.0055, H, 6), bronzo, Math.cos(a) * R, -0.13 - H / 2, Math.sin(a) * R); }
  for (const y of [-0.13, -0.13 - H]) pezzo(appesa, new THREE.TorusGeometry(R, 0.0065, 6, 6), bronzo, 0, y, 0).rotation.set(Math.PI / 2, 0, Math.PI / 6);
  pezzo(appesa, new THREE.ConeGeometry(0.105, 0.075, 6), velo('#d99a45', 0.85, { side: THREE.FrontSide }), 0, -0.13 + 0.038, 0).rotation.y = Math.PI / 6;
  pezzo(appesa, new THREE.CylinderGeometry(0.02, 0.03, 0.03, 8), bronzo, 0, -0.045, 0); pezzo(appesa, new THREE.TorusGeometry(0.028, 0.005, 6, 18), bronzo, 0, -0.012, 0); // il cupolino e l'anello
  pezzo(appesa, new THREE.CylinderGeometry(0.07, 0.085, 0.02, 6), bronzo, 0, -0.13 - H - 0.012, 0).rotation.y = Math.PI / 6;
  const vetri = pezzo(appesa, new THREE.CylinderGeometry(R - 0.004, R - 0.004, H, 6, 1, true), acceso('#ffc060', 0.2), 0, -0.13 - H / 2, 0); vetri.rotation.y = Math.PI / 6;
  // la fiamma: una goccia arancio e, dentro, una più chiara
  const fiamma = new THREE.Group(); fiamma.position.set(0, -0.13 - H + 0.045, 0); appesa.add(fiamma);
  const fuori = pezzo(fiamma, new THREE.SphereGeometry(0.026, 12, 10), acceso('#ff9a2e', 0.95)), dentro = pezzo(fiamma, new THREE.SphereGeometry(0.014, 10, 8), lume('#fff2c2')); fuori.scale.y = 2.1; fuori.position.y = 0.03; dentro.scale.y = 1.9; dentro.position.y = 0.02;
  pezzo(fiamma, new THREE.CylinderGeometry(0.012, 0.014, 0.03, 8), lume('#f4e3c0', 0.9), 0, -0.022, 0); // il mozzicone di candela
  const a1 = alone('#ffb347', 1.5), a2 = alone('#ff8a2b', 3); a1.position.y = a2.position.y = -0.2; appesa.add(a1, a2);
  const scia = new Scia(scene, 50, MORBIDO(), '#ffb85a'); let resto = 0, ondaX = 0, ondaZ = 0;
  return { nome: 'Lanterna del codega', gruppo: g, colore: '#ffb347', assetto: 0,
    scie: [scia],
    aggiorna(st) { const t = st.t, k = 1 - Math.exp(-st.dt * 3.5);
      // il dondolio: il corpo resta indietro quando si parte e in virata, e oscilla sempre un poco
      ondaZ += (st.becc * 1.5 + Math.sin(t * 1.9) * 0.05 - ondaZ) * k; ondaX += (st.rollio * 1.4 + Math.sin(t * 1.4 + 1) * 0.04 - ondaX) * k; appesa.rotation.set(ondaX, 0, ondaZ);
      const guizzo = 0.82 + 0.18 * Math.sin(t * 11.3) * Math.sin(t * 7.1) + 0.1 * Math.sin(t * 23.0); fuori.scale.set(1 - 0.25 * st.passo, 2.1 * guizzo, 1 - 0.25 * st.passo); fuori.rotation.z = st.passo * 0.5; dentro.scale.y = 1.9 * (0.9 + 0.1 * guizzo);
      a1.material.opacity = (0.5 + 0.35 * st.sera) * guizzo; a2.material.opacity = (0.1 + 0.5 * st.sera) * guizzo; vetri.material.opacity = 0.16 + 0.16 * st.sera;
      // la scia: faville che salgono dalla fiamma
      resto += st.dt * (2.5 + st.passo * 22); while (resto > 1) { resto -= 1; scia.emetti(st.pos.x + caso(0.05), st.pos.y - 0.08 + caso(0.05), st.pos.z + caso(0.05), caso(0.1), 0.12 + Math.random() * 0.3, caso(0.1), 0.035 + Math.random() * 0.06, 0.8 + Math.random() * 1.2); }
      scia.mat.uniforms.uForza.value = 0.75 + 0.25 * st.sera; scia.aggiorna(st.dt, st.scala); } };
}

// ---------- il nastro di musica ----------
function musica(scene) {
  const g = new THREE.Group(), N = 52, PASSO = 0.09, LARGO = 0.25; // cinquantadue nodi: il nastro è lungo poco più di quattro metri e mezzo
  const testa = pezzo(g, new THREE.SphereGeometry(0.035, 14, 10), lume('#fff6d6')), a1 = alone('#ffe1a0', 1.1), a2 = alone('#ffd27a', 2.4); g.add(a1, a2);
  // il pentagramma: cinque righe, le stanghette, e le note già scritte sopra
  const righe = tela(512, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(255,243,208,0.62)'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,214,130,0.9)'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); /* la pergamena e i suoi orli dorati */
    c.fillStyle = 'rgba(74,44,22,0.95)'; for (let k = 0; k < 5; k++) c.fillRect(0, 11 + k * 10, w, 2);
    for (const x of [0, 170, 341]) c.fillRect(x, 11, 2, 42);
    const nota = (x, y, su) => { c.save(); c.translate(x, y); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 6.2, 4.4, 0, 0, Math.PI * 2); c.fill(); c.restore(); c.fillRect(su ? x + 4.6 : x - 6.4, su ? y - 26 : y, 1.8, 26); };
    [[22, 41, 1], [48, 31, 1], [74, 36, 1], [100, 21, 0], [126, 26, 0], [150, 46, 1], [192, 31, 1], [214, 41, 1], [236, 36, 1], [262, 26, 0], [290, 16, 0], [318, 31, 1], [362, 46, 1], [388, 36, 1], [414, 26, 0], [440, 31, 1], [466, 21, 0], [492, 41, 1]].forEach(n => nota(...n)); });
  righe.wrapS = THREE.RepeatWrapping; righe.anisotropy = 4;
  const pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), col = new Float32Array(N * 2 * 4), ind = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  for (let i = 0; i < N; i++) { const f = i / (N - 1), al = Math.min(1, f * 12) * Math.pow(1 - f, 0.8); for (const s of [0, 1]) { col.set([1, 1, 1, al], (i * 2 + s) * 4); uv[(i * 2 + s) * 2 + 1] = s; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(ind);
  const nastro = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: righe, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); nastro.frustumCulled = false; nastro.visible = false; nastro.renderOrder = 4; scene.add(nastro);
  const velatura = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffcf80', vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); velatura.frustumCulled = false; velatura.visible = false; velatura.renderOrder = 3; scene.add(velatura); // il fondo del nastro, appena luminoso
  const notaT = tela(64, 64, c => { c.shadowColor = 'rgba(60,34,14,0.9)'; c.shadowBlur = 5; c.fillStyle = '#fff'; c.save(); c.translate(24, 47); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); c.fill(); c.restore(); c.fillRect(32.5, 11, 3.4, 36); c.beginPath(); c.moveTo(34, 11); c.quadraticCurveTo(54, 18, 47, 36); c.quadraticCurveTo(48, 24, 34, 21); c.fill(); });
  const note = new Scia(scene, 40, notaT, '#ffe9b8', false), polvere = new Scia(scene, 40, MORBIDO(), '#ffd98a');
  const nodi = Array.from({ length: N }, () => V(0, 0, 0)); let pronto = false, resto = 0, restoP = 0, scorre = 0; const d = V(0, 0, 0), lato = V(0, 0, 0), su = V(0, 1, 0), tg = V(0, 0, 0), q = V(0, 0, 0);
  return { nome: 'Nastro di musica', gruppo: g, colore: '#ffd98a', assetto: 0.2, scie: [note, polvere], mondo: [nastro, velatura],
    riparti() { pronto = false; },
    aggiorna(st) { const t = st.t, fx = Math.cos(st.dir), fz = -Math.sin(st.dir);
      testa.scale.setScalar(1 + 0.15 * Math.sin(t * 4.2)); a1.material.opacity = 0.45 + 0.35 * st.sera; a2.material.opacity = 0.06 + 0.4 * st.sera;
      // il nastro: ogni nodo segue quello davanti a distanza fissa, come una coda; da fermi resta disteso e ondeggia
      if (!pronto) { for (let i = 0; i < N; i++) nodi[i].set(st.pos.x - fx * i * PASSO, st.pos.y, st.pos.z - fz * i * PASSO); pronto = true; }
      nodi[0].copy(st.pos); for (let i = 1; i < N; i++) { d.subVectors(nodi[i], nodi[i - 1]); d.y += st.dt * 0.05 * (i / N); /* la coda tende appena a salire */ const l = d.length() || 1; nodi[i].copy(nodi[i - 1]).addScaledVector(d, PASSO / l); }
      scorre += st.dt * (0.12 + st.passo * 0.5);
      for (let i = 0; i < N; i++) { const f = i / (N - 1), a = nodi[Math.max(0, i - 1)], b = nodi[Math.min(N - 1, i + 1)]; tg.subVectors(a, b).normalize(); lato.crossVectors(tg, su); if (lato.lengthSq() < 1e-4) lato.set(1, 0, 0); lato.normalize();
        // la larghezza gira attorno al nastro (una torsione lenta): così lo si vede da dietro, da sopra e di fianco
        const giro = i * 0.13 - t * 0.7, cg = Math.cos(giro), sg = Math.sin(giro), w = LARGO * (0.35 + 0.65 * Math.min(1, f * 7)) * (1 - 0.45 * f) * 0.5, onda = Math.sin(i * 0.33 - t * 3.2) * 0.07 * Math.min(1, f * 5);
        q.set(lato.x * cg, sg, lato.z * cg); // dal lato verso l'alto
        pos.set([nodi[i].x + q.x * w, nodi[i].y + onda + q.y * w, nodi[i].z + q.z * w], i * 6); pos.set([nodi[i].x - q.x * w, nodi[i].y + onda - q.y * w, nodi[i].z - q.z * w], i * 6 + 3);
        uv[i * 4] = uv[i * 4 + 2] = i * PASSO / 2.4 - scorre; }
      geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true; velatura.material.opacity = 0.1 + 0.28 * st.sera;
      // le note si staccano dal nastro, salgono e svaniscono; dietro, una polvere di luce
      resto += st.dt * (1.6 + st.passo * 5); while (resto > 1) { resto -= 1; const n = nodi[4 + Math.floor(Math.random() * (N * 0.6))]; note.emetti(n.x + caso(0.05), n.y + 0.08, n.z + caso(0.05), caso(0.12), 0.18 + Math.random() * 0.22, caso(0.12), 0.16 + Math.random() * 0.1, 1.6 + Math.random() * 1.4); }
      restoP += st.dt * (4 + st.passo * 26); while (restoP > 1) { restoP -= 1; const n = nodi[Math.floor(Math.random() * N * 0.8)]; polvere.emetti(n.x + caso(0.1), n.y + caso(0.1), n.z + caso(0.1), caso(0.05), caso(0.05), caso(0.05), 0.03 + Math.random() * 0.06, 0.8 + Math.random()); }
      note.mat.uniforms.uForza.value = 0.95; note.aggiorna(st.dt, st.scala); polvere.mat.uniforms.uForza.value = 0.5 + 0.5 * st.sera; polvere.aggiorna(st.dt, st.scala); } };
}

export const SPIRITI = ['gondola', 'vetro', 'lanterna', 'musica'];
export function creaSpiriti(scene) { const fatti = { gondola: gondola(scene), vetro: vetro(scene), lanterna: lanterna(scene), musica: musica(scene) }; for (const s of Object.values(fatti)) s.gruppo.visible = false; return fatti; }
// accende una figura (il corpo e ciò che lascia nel mondo) o la spegne
export function accendi(s, si) { s.gruppo.visible = si; for (const x of s.scie) { x.punti.visible = si; if (!si) x.svuota(); } for (const m of s.mondo ?? []) m.visible = si; if (si) s.riparti?.(); }
