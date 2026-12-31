// A piedi e in barca: i due modi di stare dentro Venezia.
// A piedi si cammina su calli, campi, ponti e pontili (mai in acqua); in barca si naviga sui canali e si passa sotto gli archi.
// Dove si può andare lo dice la griglia del suolo di ogni tessera (tessere.calpestabile, tessere.navigabile); i muri sono quelli degli edifici.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// il cerchio (nx, nz) di raggio r spinto fuori dai muri vicini; torna il punto corretto e quanto si è urtato lungo la marcia (fx, fz)
function fuoriDaiMuri(tessere, nx, nz, px, pz, r, fx = 0, fz = 0) {
  let colpo = 0;
  for (let giri = 0; giri < 2; giri++) tessere.muriVicini(nx, nz, r + 0.1, (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((nx - ax) * dx + (nz - az) * dz) / l2)), ox = nx - ax - dx * k, oz = nz - az - dz * k, d = Math.hypot(ox, oz);
    if (d >= r) return;
    let ux = ox / (d || 1), uz = oz / (d || 1); if (d < 1e-4) { ux = px - nx; uz = pz - nz; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; }
    nx += ux * (r - d); nz += uz * (r - d); colpo = Math.max(colpo, Math.max(0, -(fx * ux + fz * uz)));
  });
  return [nx, nz, colpo];
}

// ---------- a piedi ----------
export class Piedi {
  constructor({ tessere, mondo }) {
    this.tessere = tessere; this.mondo = mondo; this.pos = V(0, 1, 0); this.vel = new THREE.Vector2(); this.dir = 0; this.sguardo = -0.04; this.passi = 0; this.occhioY = 0; this.primo = true; this.attivo = false;
  }
  libero(x, z) { const t = this.tessere, m = 0.26; return t.calpestabile(x, z) && t.calpestabile(x + m, z) && t.calpestabile(x - m, z) && t.calpestabile(x, z + m) && t.calpestabile(x, z - m); }
  metti(x, z, dir, sguardo = -0.04) { this.pos.set(x, this.tessere.piano(x, z), z); this.vel.set(0, 0); this.dir = dir; this.sguardo = sguardo; this.primo = true; this.attivo = true; }
  togli() { this.attivo = false; }
  guarda(dx, dy) { this.dir -= dx * 0.0026; this.sguardo = THREE.MathUtils.clamp(this.sguardo - dy * 0.0022, -1.3, 1.25); }
  get veloce() { return this.vel.length(); }
  // comandi: avanti e lato da -1 a 1, giro (positivo a sinistra), corsa
  aggiorna(dt, c) {
    const p = this.pos, T = this.tessere; this.dir += c.giro * 1.9 * dt;
    const fx = Math.cos(this.dir), fz = -Math.sin(this.dir), rx = -fz, rz = fx, passo = c.corsa ? 5.4 : 2.4, k = Math.min(1, dt * 9);
    let vx = (fx * c.avanti + rx * c.lato * 0.8) * passo, vz = (fz * c.avanti + rz * c.lato * 0.8) * passo;
    this.vel.x += (vx - this.vel.x) * k; this.vel.y += (vz - this.vel.y) * k;
    let nx = p.x + this.vel.x * dt, nz = p.z + this.vel.y * dt;
    [nx, nz] = fuoriDaiMuri(T, nx, nz, p.x, p.z, 0.3);
    // l'acqua non si calpesta: si scivola lungo la riva
    if (!this.libero(nx, nz)) { if (this.libero(nx, p.z)) { nz = p.z; this.vel.y = 0; } else if (this.libero(p.x, nz)) { nx = p.x; this.vel.x = 0; } else { nx = p.x; nz = p.z; this.vel.set(0, 0); } }
    const M = this.mondo; nx = THREE.MathUtils.clamp(nx, M.x0 + 20, M.x1 - 20); nz = THREE.MathUtils.clamp(nz, M.z0 + 20, M.z1 - 20);
    this.passi += Math.hypot(nx - p.x, nz - p.z);
    const y = T.piano(nx, nz); p.set(nx, p.y + (y - p.y) * Math.min(1, dt * 11), nz);
  }
  camera(cam, dt) {
    const p = this.pos, k = this.primo ? 1 : Math.min(1, dt * 14); this.primo = false;
    this.occhioY += (p.y + 1.64 - this.occhioY) * k;
    const dondolo = Math.sin(this.passi * 4.4) * 0.022 * Math.min(1, this.veloce / 2);
    cam.position.set(p.x, this.occhioY + dondolo, p.z); cam.rotation.set(this.sguardo, this.dir - Math.PI / 2, 0, 'YXZ');
  }
}

// ---------- in barca ----------
// modello: un oggetto con la prua verso +X e l'origine al centro della linea di galleggiamento.
export class Barca {
  constructor({ scene, tessere, mondo, modello, lunga = 5, larga = 1.6 }) {
    this.tessere = tessere; this.mondo = mondo; this.lunga = lunga; this.larga = larga;
    this.perno = new THREE.Group(); this.assetto = new THREE.Group(); this.assetto.add(modello); this.perno.add(this.assetto); this.perno.visible = false; scene.add(this.perno);
    this.pos = V(0, 0, 0); this.dir = 0; this.v = 0; this.sterzo = 0; this.svolta = 0; this.urto = 0; this.tempo = 0; this.spinta = 0;
    this.camDir = 0; this.camDist = 11; this.camPos = V(0, 0, 0); this.guardaA = V(0, 0, 0); this.primo = true; this.prima = false; this.attivo = false;
  }
  // l'acqua sotto tutta la barca: prua, poppa, i due fianchi e il centro
  libera(x, z, dir) { const T = this.tessere, fx = Math.cos(dir), fz = -Math.sin(dir), a = this.lunga * 0.46, b = this.larga * 0.5;
    return T.navigabile(x, z) && T.navigabile(x + fx * a, z + fz * a) && T.navigabile(x - fx * a, z - fz * a) && T.navigabile(x - fz * b + fx * a * 0.4, z + fx * b + fz * a * 0.4) && T.navigabile(x + fz * b + fx * a * 0.4, z - fx * b + fz * a * 0.4) && T.navigabile(x - fz * b - fx * a * 0.4, z + fx * b - fz * a * 0.4) && T.navigabile(x + fz * b - fx * a * 0.4, z - fx * b - fz * a * 0.4); }
  metti(x, z, dir) { this.pos.set(x, 0, z); this.dir = this.camDir = dir; this.v = 0; this.sterzo = this.svolta = 0; this.primo = true; this.attivo = true; this.perno.visible = true; this.posa(); }
  togli() { this.attivo = false; this.perno.visible = false; this.suono(null); }
  // Il motore fuoribordo, fatto in codice: due onde basse filtrate, col battito dei cilindri; sale di tono e di volume con la spinta. ctx nullo lo spegne.
  suono(ctx, uscita) {
    if (!ctx || !this.attivo) { if (this.voce) { const v = this.voce; this.voce = null; try { v.g.gain.setTargetAtTime(0, v.ctx.currentTime, 0.12); setTimeout(() => { for (const o of v.o) o.stop(); v.batte.stop(); v.g.disconnect(); }, 700); } catch {} } return; }
    if (!this.voce) {
      const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 320; const colpi = ctx.createGain(); colpi.gain.value = 0.6; const g = ctx.createGain(); g.gain.value = 0; filtro.connect(colpi).connect(g).connect(uscita);
      const o = [0, 1].map(i => { const x = ctx.createOscillator(); x.type = i ? 'square' : 'sawtooth'; x.frequency.value = 46 * (i ? 2.02 : 1); x.connect(filtro); x.start(); return x; });
      const batte = ctx.createOscillator(), quanto = ctx.createGain(); batte.type = 'sine'; batte.frequency.value = 11; quanto.gain.value = 0.4; batte.connect(quanto).connect(colpi.gain); batte.start();
      this.voce = { ctx, o, batte, filtro, g };
    }
    const v = this.voce, t = ctx.currentTime, corre = Math.min(1, Math.abs(this.v) / 8), spinge = Math.min(1, Math.max(0, this.spinta) / 2.5), giri = 0.25 + 0.5 * corre + 0.25 * spinge;
    v.o[0].frequency.setTargetAtTime(40 + giri * 46, t, 0.15); v.o[1].frequency.setTargetAtTime((40 + giri * 46) * 2.02, t, 0.15); v.batte.frequency.setTargetAtTime(9 + giri * 14, t, 0.2);
    v.filtro.frequency.setTargetAtTime(260 + giri * 420, t, 0.2); v.g.gain.setTargetAtTime(0.03 + giri * 0.05, t, 0.2);
  }
  get veloce() { return Math.abs(this.v); }
  // comandi: gas e freno da 0 a 1, sterzo da -1 (dritta) a 1 (sinistra), corsa (più motore)
  aggiorna(dt, cmd) {
    const p = this.pos; this.tempo += dt;
    let acc = -0.03 * this.v * Math.abs(this.v) - 0.1 * this.v; /* a tutto gas si va sui 19 km/h, con «corsa» sui 26 */
    if (cmd.gas > 0) acc += cmd.gas * (cmd.corsa ? 4.6 : 2.6) * Math.max(0, 1 - this.v / (cmd.corsa ? 14 : 11));
    if (cmd.freno > 0) acc -= cmd.freno * (this.v > 0.3 ? 2.6 : 1.1 * Math.max(0, 1 + this.v / 2.2)); // da fermi si va indietro piano
    this.spinta += (acc - this.spinta) * Math.min(1, dt * 3);
    this.v = THREE.MathUtils.clamp(this.v + acc * dt, -2.6, 12); if (!cmd.gas && !cmd.freno && Math.abs(this.v) < 0.04) this.v = 0;
    this.sterzo += (cmd.sterzo - this.sterzo) * Math.min(1, dt * 4);
    // il timone lavora solo se la barca cammina
    this.svolta += (this.sterzo * (0.95 + 0.3 * Math.min(1, Math.abs(this.v) / 6)) * THREE.MathUtils.clamp(Math.abs(this.v) / 2.4, 0.1, 1) * (this.v < -0.05 ? -1 : 1) - this.svolta) * Math.min(1, dt * 3);
    const dir = this.dir + this.svolta * dt; let nx = p.x + Math.cos(dir) * this.v * dt, nz = p.z - Math.sin(dir) * this.v * dt;
    if (this.libera(nx, nz, dir)) this.dir = dir;
    else if (this.libera(nx, nz, this.dir)) { /* la svolta farebbe toccare: si prosegue dritti */ }
    else if (this.libera(nx, p.z, this.dir)) { nz = p.z; this.v *= 1 - Math.min(1, dt * 3); this.urto = 0.4; }
    else if (this.libera(p.x, nz, this.dir)) { nx = p.x; this.v *= 1 - Math.min(1, dt * 3); this.urto = 0.4; }
    else { nx = p.x; nz = p.z; this.urto = Math.min(1, Math.abs(this.v) / 3); this.v *= -0.25; if (this.libera(p.x, p.z, dir)) this.dir = dir; }
    this.urto = Math.max(0, this.urto - dt * 2);
    const M = this.mondo; p.set(THREE.MathUtils.clamp(nx, M.x0 + 25, M.x1 - 25), 0, THREE.MathUtils.clamp(nz, M.z0 + 25, M.z1 - 25));
    this.posa();
  }
  posa() { const t = this.tempo, corre = Math.min(1, Math.abs(this.v) / 8);
    this.perno.position.set(this.pos.x, Math.sin(t * 1.5) * 0.035 + Math.sin(t * 2.3 + 1) * 0.02, this.pos.z); this.perno.rotation.y = this.dir;
    // la prua si alza con la spinta, lo scafo sbanda in virata e dondola da fermo
    this.assetto.rotation.set(-this.svolta * corre * 0.22 + Math.sin(t * 1.1) * 0.028, 0, corre * 0.035 + this.spinta * 0.02 + Math.sin(t * 0.9 + 2) * 0.014, 'ZXY'); }
  // la camera segue da dietro; se un muro la coprirebbe si avvicina. «prima»: dal posto di chi governa
  camera(cam, dt) {
    const p = this.pos;
    if (this.prima) { const k = this.primo ? 1 : Math.min(1, dt * 10); this.primo = false; this.camDir = this.dir; const a = this.lunga * 0.2;
      this.camPos.lerp(V(p.x - Math.cos(this.dir) * a, 1.55 + this.perno.position.y, p.z + Math.sin(this.dir) * a), k); cam.position.copy(this.camPos);
      cam.rotation.set(-0.06, this.dir - Math.PI / 2 + this.sterzo * 0.12, -this.svolta * 0.05, 'YXZ'); return; }
    let da = this.dir - this.camDir; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    this.camDir += da * Math.min(1, dt * (1.6 + Math.abs(this.v) * 0.2));
    const bx = -Math.cos(this.camDir), bz = Math.sin(this.camDir); let dist = this.camDist;
    this.tessere.muriVicini(p.x + bx * dist / 2, p.z + bz * dist / 2, dist / 2 + 1, (ax, az, cx, cz) => { // dove il segmento barca→camera incontra un muro
      const rx = bx * (dist + 0.6), rz = bz * (dist + 0.6), sx = cx - ax, sz = cz - az, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) return;
      const t = ((ax - p.x) * sz - (az - p.z) * sx) / den, u = ((ax - p.x) * rz - (az - p.z) * rx) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) dist = Math.min(dist, Math.max(2.2, t * (dist + 0.6) - 0.6));
    });
    const alto = 2.0 + dist * 0.2, cx = p.x + bx * dist, cz = p.z + bz * dist, sopra = this.tessere.piano(cx, cz), cy = this.tessere.navigabile(cx, cz) ? (sopra > 0.5 ? Math.min(alto, Math.max(1.1, sopra - 0.9)) : alto) : Math.max(alto, sopra + 1.5); /* sotto un ponte la camera resta bassa con la barca, non salta sull'impalcato */
    const k = this.primo ? 1 : Math.min(1, dt * 6); this.primo = false;
    this.camPos.lerp(V(cx, cy, cz), k); cam.position.copy(this.camPos);
    this.guardaA.lerp(V(p.x - bx * 4, 0.9, p.z - bz * 4), k); cam.lookAt(this.guardaA);
  }
}

// una barca semplice, se i modelli veri non ci sono: scafo a punta, bordo e panca
export function barcaSemplice() {
  const g = new THREE.Group(), legno = new THREE.MeshStandardMaterial({ color: '#2d4a5c', roughness: 0.55 }), chiaro = new THREE.MeshStandardMaterial({ color: '#c9b48a', roughness: 0.8 });
  const forma = new THREE.Shape(); forma.moveTo(-2.3, -0.7); forma.lineTo(1.0, -0.75); forma.quadraticCurveTo(2.2, -0.5, 2.7, 0); forma.quadraticCurveTo(2.2, 0.5, 1.0, 0.75); forma.lineTo(-2.3, 0.7); forma.closePath();
  const scafo = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.62, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.42, 0), legno); scafo.castShadow = scafo.receiveShadow = true; g.add(scafo);
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 1.2).translate(-0.2, 0.3, 0), chiaro); g.add(fondo);
  for (const x of [-1.2, 0.4]) { const panca = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 1.36).translate(x, 0.36, 0), chiaro); panca.castShadow = true; g.add(panca); }
  return g;
}
