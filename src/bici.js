// La bicicletta: il modello col ciclista, la fisica (pedalata, ponti, sterzo, urti contro i muri, mai in acqua) e la camera che la segue.
// A Venezia si pedala su calli, campi, fondamenta e ponti: dove si può andare lo dice la griglia del suolo delle tessere (tessere.calpestabile, tessere.piano).
import * as THREE from 'three';

const SU = new THREE.Vector3(0, 1, 0);
function tubo(a, b, r, mat) { // un cilindro fra due punti
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 7), mat); posa(m, a, b); m.castShadow = true; return m;
}
const _d = new THREE.Vector3();
function posa(m, a, b) { _d.subVectors(b, a); const l = _d.length() || 1e-4; m.position.copy(a).addScaledVector(_d, 0.5); m.quaternion.setFromUnitVectors(SU, _d.divideScalar(l)); m.scale.set(1, l, 1); }
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

function modello() { // davanti è +X, la destra è +Z
  const g = new THREE.Group();
  const telaio = new THREE.MeshStandardMaterial({ color: '#2f5d73', roughness: 0.45, metalness: 0.2 }), nero = new THREE.MeshStandardMaterial({ color: '#1b1b1c', roughness: 0.8 }), acciaio = new THREE.MeshStandardMaterial({ color: '#c9c9c6', roughness: 0.35, metalness: 0.7 });
  const maglia = new THREE.MeshStandardMaterial({ color: '#efe9da', roughness: 0.85 }), calzoni = new THREE.MeshStandardMaterial({ color: '#2b2723', roughness: 0.9 }), pelle = new THREE.MeshStandardMaterial({ color: '#c99a7c', roughness: 0.8 }), casco = new THREE.MeshStandardMaterial({ color: '#d9c7a0', roughness: 0.5 });
  const RUOTA = 0.345, DIETRO = V(-0.52, RUOTA), DAVANTI = V(0.55, RUOTA), MOVIMENTO = V(-0.06, 0.29), SELLA = V(-0.24, 0.93), STERZO = V(0.36, 0.9), MANUBRIO = V(0.4, 1.02);
  const ruote = [DIETRO, DAVANTI].map(c => {
    const r = new THREE.Group(); r.position.copy(c);
    const gomma = new THREE.Mesh(new THREE.TorusGeometry(RUOTA - 0.025, 0.025, 6, 26), nero); gomma.castShadow = true; r.add(gomma);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; r.add(tubo(V(0, 0), V(Math.cos(a) * (RUOTA - 0.03), Math.sin(a) * (RUOTA - 0.03)), 0.004, acciaio)); }
    g.add(r); return r;
  });
  for (const [a, b, r] of [[MOVIMENTO, SELLA, 0.019], [MOVIMENTO, STERZO, 0.021], [V(-0.2, 0.86), STERZO, 0.018], [MOVIMENTO, DIETRO, 0.013], [V(-0.2, 0.84), DIETRO, 0.012], [STERZO, DAVANTI, 0.015], [STERZO, MANUBRIO, 0.014]]) g.add(tubo(a, b, r, telaio));
  g.add(tubo(V(0.4, 1.02, -0.23), V(0.4, 1.02, 0.23), 0.013, nero));
  const sella = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.13), nero); sella.position.set(-0.25, 0.955, 0); g.add(sella);
  // il ciclista
  const ANCA = V(-0.22, 1.0), SPALLA = V(0.14, 1.47), TESTA = V(0.24, 1.68);
  const busto = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 3, 8), maglia); posa(busto, ANCA, SPALLA); busto.scale.set(1, 1, 1.15); busto.castShadow = true; g.add(busto);
  const testa = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 9), pelle); testa.position.copy(TESTA); testa.castShadow = true; g.add(testa);
  const elmo = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), casco); elmo.position.copy(TESTA).add(V(-0.005, 0.012)); elmo.scale.set(1.12, 1, 1); g.add(elmo);
  for (const z of [-0.2, 0.2]) { const gomito = V(0.33, 1.2, z * 1.15); g.add(tubo(V(SPALLA.x, SPALLA.y - 0.03, z), gomito, 0.04, maglia), tubo(gomito, V(MANUBRIO.x, MANUBRIO.y + 0.02, z * 1.1), 0.034, pelle)); }
  const gambe = [-1, 1].map(lato => { const coscia = tubo(V(0, 0), V(0, 1), 0.065, calzoni), stinco = tubo(V(0, 0), V(0, 1), 0.045, pelle), piede = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.09), nero), pedivella = tubo(V(0, 0), V(0, 1), 0.011, acciaio); piede.castShadow = true; g.add(coscia, stinco, piede, pedivella); return { lato, coscia, stinco, piede, pedivella }; });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), COSCIA = 0.45, STINCO = 0.47;
  function muovi(giro, ruota) { // giro: angolo delle pedivelle; ruota: angolo delle ruote
    for (const r of ruote) r.rotation.z = -ruota;
    for (const q of gambe) {
      const an = -giro + (q.lato > 0 ? 0 : Math.PI), z = q.lato * 0.11;
      b.set(MOVIMENTO.x + Math.cos(an) * 0.17, MOVIMENTO.y + Math.sin(an) * 0.17, z); // il pedale
      posa(q.pedivella, c.set(MOVIMENTO.x, MOVIMENTO.y, z * 0.75), b);
      a.set(ANCA.x + 0.03, ANCA.y - 0.02, z); c.copy(b); c.y += 0.07; // l'anca e la caviglia
      const d = Math.min(COSCIA + STINCO - 0.01, a.distanceTo(c)), k = (d * d + COSCIA * COSCIA - STINCO * STINCO) / (2 * d), alt = Math.sqrt(Math.max(0, COSCIA * COSCIA - k * k));
      const ex = (c.x - a.x) / d, ey = (c.y - a.y) / d; b.set(a.x + ex * k - ey * alt, a.y + ey * k + ex * alt, z); // il ginocchio, piegato in avanti
      posa(q.coscia, a, b); posa(q.stinco, b, c); q.piede.position.set(c.x + 0.05, c.y - 0.07, z);
    }
  }
  muovi(0, 0);
  return { gruppo: g, muovi };
}


// Il manubrio visto da chi pedala: sta attaccato alla camera (che guarda verso -Z), così non trema mai rispetto allo sguardo.
function cabina() {
  const g = new THREE.Group(), sterzo = new THREE.Group(); sterzo.position.set(0, -0.275, -0.72); g.add(sterzo);
  const cromo = new THREE.MeshStandardMaterial({ color: '#d6d6d2', roughness: 0.22, metalness: 1 }), gomma = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 0.75 }), nero = new THREE.MeshStandardMaterial({ color: '#19191a', roughness: 0.6, metalness: 0.3 });
  const metti = (m, ombra = true) => { m.receiveShadow = ombra; sterzo.add(m); return m; };
  const curva = (punti, r, mat, n = 24) => metti(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punti), n, r, 8), mat));
  const fra = (a, b, r, mat, tappi = 0) => { const l = a.distanceTo(b), m = new THREE.Mesh(tappi ? new THREE.CapsuleGeometry(r, Math.max(0.001, l - 2 * r), 4, 10) : new THREE.CylinderGeometry(r, r, 1, 10), mat); posa(m, a, b); if (tappi) m.scale.set(1, 1, 1); return metti(m); };
  for (const s of [-1, 1]) {
    // la piega del manubrio da città: esce di lato e torna indietro verso chi guida
    curva([V(0, 0, 0), V(0.11 * s, 0.012, -0.012), V(0.21 * s, 0.026, 0.0), V(0.265 * s, 0.03, 0.06), V(0.278 * s, 0.022, 0.15), V(0.28 * s, 0.014, 0.25)], 0.0115, cromo);
    fra(V(0.279 * s, 0.02, 0.135), V(0.28 * s, 0.014, 0.252), 0.0175, gomma); // la manopola
    curva([V(0.262 * s, 0.012, 0.09), V(0.255 * s, -0.012, 0.075), V(0.243 * s, -0.03, 0.14), V(0.24 * s, -0.036, 0.215)], 0.0048, cromo, 12); // la leva del freno
  }
  fra(V(0, 0.0, 0.0), V(0, -0.2, 0.07), 0.0145, cromo); const morsetto = metti(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.034, 0.04), cromo)); morsetto.position.set(0, 0.002, 0.004);
  const campanello = metti(new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), cromo)); campanello.position.set(0.16, 0.03, -0.004);
  const fanale = metti(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.05, 14), nero)); fanale.rotation.x = Math.PI / 2; fanale.position.set(0, -0.07, -0.05);
  g.visible = false;
  return { gruppo: g, sterzo, lucidi: [cromo, nero] };
}

const _qc = new THREE.Quaternion(), _qd = new THREE.Quaternion(), _e = new THREE.Euler();
export class Bici {
  constructor({ scene, tessere, mondo }) {
    this.tessere = tessere; this.mondo = mondo;
    this.perno = new THREE.Group(); this.assetto = new THREE.Group(); const m = modello(); this.muovi = m.muovi; this.assetto.add(m.gruppo); this.perno.add(this.assetto); this.perno.visible = false; scene.add(this.perno);
    this.pos = new THREE.Vector3(0, 1, 0); this.dir = 0; this.v = 0; this.sterzo = 0; this.piega = 0; this.salita = 0; this.giro = 0; this.ruota = 0; this.percorsi = 0;
    this.camDir = 0; this.camDist = 5.2; this.camPos = new THREE.Vector3(); this.guardaA = new THREE.Vector3(); this.primo = true; this.urto = 0; this.attivo = false;
    this.prima = true; /* si guida in prima persona: «prima» falso torna alla vista da dietro */
    this.cabina = cabina(); this.occhioY = 0; this.rollio = 0; this.beccheggio = 0;
    this.sguardoX = 0; this.sguardoY = 0; this.tSguardo = 9; /* lo sguardo di chi pedala, che si può girare col mouse e poi torna avanti da sé */
  }
  // il manubrio va attaccato alla camera, e la camera alla scena
  aggancia(cam) { cam.add(this.cabina.gruppo); }
  quota(x, z) { return this.tessere.piano(x, z); }
  // la terra sotto le ruote: mai in acqua
  libero(x, z) { const t = this.tessere, m = 0.28; return t.calpestabile(x, z) && t.calpestabile(x + m, z) && t.calpestabile(x - m, z) && t.calpestabile(x, z + m) && t.calpestabile(x, z - m); }
  metti(x, z, dir) { this.pos.set(x, this.quota(x, z), z); this.dir = this.camDir = dir; this.v = 0; this.sterzo = this.piega = this.salita = 0; this.sguardoX = this.sguardoY = 0; this.primo = true; this.attivo = true; this.perno.visible = true; this.posa(); }
  togli() { this.attivo = false; this.perno.visible = false; this.cabina.gruppo.visible = false; this.suono(null); }
  // Il suono della bici, fatto in codice: il fruscio delle gomme (rumore filtrato, più forte quanto più si corre) e il ticchettio della
  // ruota libera quando si smette di pedalare. ctx nullo lo spegne.
  suono(ctx, uscita, pedala = false) {
    if (!ctx || !this.attivo) { if (this.voce) { const v = this.voce; this.voce = null; try { v.g.gain.setTargetAtTime(0, v.ctx.currentTime, 0.08); v.gt.gain.setTargetAtTime(0, v.ctx.currentTime, 0.08); setTimeout(() => { v.rumore.stop(); v.tic.stop(); v.g.disconnect(); v.gt.disconnect(); }, 500); } catch {} } return; }
    if (!this.voce) {
      const n = ctx.sampleRate, fruscio = ctx.createBuffer(1, n, n), a = fruscio.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
      const scatti = ctx.createBuffer(1, n, n), b = scatti.getChannelData(0), DENTI = 12; for (let k = 0; k < DENTI; k++) { const i0 = Math.floor(k * n / DENTI), lungo = Math.floor(n * 0.0035); for (let i = 0; i < lungo; i++) b[i0 + i] = (Math.random() * 2 - 1) * (1 - i / lungo) ** 2; }
      const rumore = ctx.createBufferSource(); rumore.buffer = fruscio; rumore.loop = true; const filtro = ctx.createBiquadFilter(); filtro.type = 'bandpass'; filtro.frequency.value = 900; filtro.Q.value = 0.7; const g = ctx.createGain(); g.gain.value = 0; rumore.connect(filtro).connect(g).connect(uscita); rumore.start();
      const tic = ctx.createBufferSource(); tic.buffer = scatti; tic.loop = true; const alto = ctx.createBiquadFilter(); alto.type = 'highpass'; alto.frequency.value = 2200; const gt = ctx.createGain(); gt.gain.value = 0; tic.connect(alto).connect(gt).connect(uscita); tic.start();
      this.voce = { ctx, rumore, tic, filtro, g, gt, denti: DENTI };
    }
    const v = this.voce, t = ctx.currentTime, corre = Math.abs(this.v);
    v.g.gain.setTargetAtTime(Math.min(0.05, corre * 0.006), t, 0.15); v.filtro.frequency.setTargetAtTime(700 + corre * 90, t, 0.2);
    v.tic.playbackRate.setTargetAtTime(Math.max(0.2, corre / (2 * Math.PI * 0.345) * 18 / v.denti), t, 0.1); v.gt.gain.setTargetAtTime(!pedala && this.v > 0.6 ? 0.05 : 0, t, 0.06);
  }
  guarda(dx, dy) { this.sguardoX = THREE.MathUtils.clamp(this.sguardoX - dx * 0.0026, -2.4, 2.4); this.sguardoY = THREE.MathUtils.clamp(this.sguardoY - dy * 0.0022, -0.9, 1.0); this.tSguardo = 0; }
  get veloce() { return Math.abs(this.v); }

  // comandi: gas 0..1, freno 0..1, sterzo -1 (destra) .. 1 (sinistra), corsa (si spinge di più)
  aggiorna(dt, cmd) {
    const T = this.tessere, p = this.pos, fx = Math.cos(this.dir), fz = -Math.sin(this.dir), PASSO = 0.9;
    // la pendenza lungo la marcia, lisciata: i ponti si salgono piano e si scendono in volata (l'acqua accanto non conta)
    const qa = T.calpestabile(p.x + fx * PASSO, p.z + fz * PASSO) ? this.quota(p.x + fx * PASSO, p.z + fz * PASSO) : p.y, qd = T.calpestabile(p.x - fx * PASSO, p.z - fz * PASSO) ? this.quota(p.x - fx * PASSO, p.z - fz * PASSO) : p.y;
    this.salita += (THREE.MathUtils.clamp((qa - qd) / (2 * PASSO), -0.42, 0.42) - this.salita) * Math.min(1, dt * 7);
    let acc = -9.81 * this.salita * 0.3 - 0.011 * this.v * Math.abs(this.v) - Math.sign(this.v) * 0.09;
    if (cmd.gas > 0) acc += cmd.gas * (cmd.corsa ? 3.6 : 2.6) * Math.max(0, 1 - this.v / (cmd.corsa ? 9.5 : 6.2));
    if (cmd.freno > 0) { if (this.v > 0.25) acc -= cmd.freno * 7.5; else acc -= cmd.freno * 1.6 * Math.max(0, 1 + this.v / 1.6); } /* da fermi il freno fa indietreggiare piano */
    this.v += acc * dt; if (!cmd.gas && !cmd.freno && Math.abs(this.v) < 0.12 && Math.abs(this.salita) < 0.03) this.v = 0;
    this.v = THREE.MathUtils.clamp(this.v, -1.6, 13);
    this.sterzo += (cmd.sterzo - this.sterzo) * Math.min(1, dt * 7);
    const svolta = this.sterzo * (2.4 / (1 + Math.abs(this.v) * 0.16)) * THREE.MathUtils.clamp(Math.abs(this.v) / 1.1, 0.35, 1) * (this.v < -0.05 ? -1 : 1);
    this.dir += svolta * dt;
    this.piega += (THREE.MathUtils.clamp(-svolta * this.v * 0.085, -0.5, 0.5) - this.piega) * Math.min(1, dt * 6);
    let nx = p.x + Math.cos(this.dir) * this.v * dt, nz = p.z - Math.sin(this.dir) * this.v * dt;
    // urti: il cerchio della bici spinto fuori dai muri, e la velocità che vi si perde
    const RAGGIO = 0.33; let colpo = 0;
    for (let giri = 0; giri < 2; giri++) T.muriVicini(nx, nz, RAGGIO + 0.1, (ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((nx - ax) * dx + (nz - az) * dz) / l2)), ox = nx - ax - dx * k, oz = nz - az - dz * k, d = Math.hypot(ox, oz);
      if (d >= RAGGIO) return;
      let ux = ox / (d || 1), uz = oz / (d || 1); if (d < 1e-4) { ux = p.x - nx; uz = p.z - nz; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; }
      nx += ux * (RAGGIO - d); nz += uz * (RAGGIO - d);
      colpo = Math.max(colpo, Math.max(0, -(Math.cos(this.dir) * ux - Math.sin(this.dir) * uz) * Math.sign(this.v)));
    });
    // l'acqua non si pedala: si scivola lungo la riva, e contro la riva ci si ferma
    if (!this.libero(nx, nz)) { if (this.libero(nx, p.z)) { nz = p.z; colpo = Math.max(colpo, Math.abs(Math.sin(this.dir)) * 0.5); } else if (this.libero(p.x, nz)) { nx = p.x; colpo = Math.max(colpo, Math.abs(Math.cos(this.dir)) * 0.5); } else { nx = p.x; nz = p.z; colpo = 1; } }
    if (colpo > 0) { this.v *= 1 - Math.min(1, colpo * (0.35 + dt * 12)); this.urto = Math.max(this.urto, colpo); }
    this.urto = Math.max(0, this.urto - dt * 2.5);
    const M = this.mondo; nx = THREE.MathUtils.clamp(nx, M.x0 + 20, M.x1 - 20); nz = THREE.MathUtils.clamp(nz, M.z0 + 20, M.z1 - 20);
    this.percorsi += Math.hypot(nx - p.x, nz - p.z); const y = this.quota(nx, nz); p.set(nx, p.y + (y - p.y) * Math.min(1, dt * 14), nz);
    this.ruota += this.v * dt / 0.345; if (cmd.gas > 0 && this.v > 0.2) this.giro += Math.max(2.2, this.v / 0.345 * 0.38) * dt; else if (this.v < -0.1) this.giro += this.v * dt * 2;
    // lo sguardo girato col mouse torna avanti da sé quando si riparte
    this.tSguardo += dt; if (this.tSguardo > 1.6 && Math.abs(this.v) > 0.8) { const k = Math.min(1, dt * 1.8); this.sguardoX -= this.sguardoX * k; this.sguardoY -= this.sguardoY * k; }
    this.posa();
  }
  posa() { this.perno.position.copy(this.pos); this.perno.rotation.y = this.dir; this.assetto.rotation.set(this.piega, 0, Math.atan(this.salita), 'ZXY'); this.muovi(this.giro, this.ruota); }

  camera(cam, dt) {
    this.cabina.gruppo.visible = this.prima; this.assetto.visible = !this.prima;
    if (this.prima) { /* dagli occhi di chi pedala: lo sguardo un po' in basso, la testa che si piega meno della bici */
      const p = this.pos, k = this.primo ? 1 : Math.min(1, dt * 10); this.primo = false; this.camDir = this.dir;
      this.occhioY += (p.y + 1.62 - this.occhioY) * (k === 1 ? 1 : Math.min(1, dt * 14)); this.rollio += (-this.piega * 0.32 - this.rollio) * k; this.beccheggio += (Math.atan(this.salita) * 0.6 - 0.13 - this.beccheggio) * k;
      cam.position.set(p.x + Math.cos(this.dir) * 0.12, this.occhioY + Math.sin(this.percorsi * 2.1) * 0.006 * Math.min(1, Math.abs(this.v) / 3), p.z - Math.sin(this.dir) * 0.12);
      const imb = this.dir - Math.PI / 2 + this.sterzo * 0.09;
      cam.rotation.set(this.beccheggio + this.sguardoY, imb + this.sguardoX, this.rollio, 'YXZ');
      // il manubrio resta dov'è la bici anche quando la testa si gira
      const c = this.cabina; _qc.setFromEuler(cam.rotation).invert(); _qd.setFromEuler(_e.set(this.beccheggio, imb, this.rollio, 'YXZ')); c.gruppo.quaternion.copy(_qc.multiply(_qd));
      c.sterzo.rotation.set(0, this.sterzo * 0.3, -this.piega * 0.4); c.gruppo.position.y = Math.sin(this.percorsi * 2.1 + 1) * 0.003;
      return;
    }
    // da dietro: la camera segue, si avvicina se un muro la coprirebbe
    let da = this.dir - this.camDir; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    this.camDir += da * Math.min(1, dt * (2.2 + Math.abs(this.v) * 0.22));
    const p = this.pos, an = this.camDir + this.sguardoX, bx = -Math.cos(an), bz = Math.sin(an), tx = p.x, tz = p.z; let dist = this.camDist;
    this.tessere.muriVicini(tx + bx * dist / 2, tz + bz * dist / 2, dist / 2 + 1, (ax, az, cx, cz) => { /* dove il segmento bici→camera incontra un muro */
      const rx = bx * (dist + 0.6), rz = bz * (dist + 0.6), sx = cx - ax, sz = cz - az, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) return;
      const t = ((ax - tx) * sz - (az - tz) * sx) / den, u = ((ax - tx) * rz - (az - tz) * rx) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) dist = Math.min(dist, Math.max(1.3, t * (dist + 0.6) - 0.6));
    });
    const stretto = 1 - dist / this.camDist, alto = 1.75 + this.camDist * 0.16 + stretto * 1.6;
    const cx = tx + bx * dist, cz = tz + bz * dist, cy = Math.max(p.y + alto, this.quota(cx, cz) + 1.1);
    const k = this.primo ? 1 : Math.min(1, dt * 9); this.primo = false;
    this.camPos.lerp(V(cx, cy, cz), k); cam.position.copy(this.camPos);
    this.guardaA.lerp(V(p.x - bx * 3.2, p.y + 1.25 + this.salita * 3, p.z - bz * 3.2), k); cam.lookAt(this.guardaA);
  }
}
