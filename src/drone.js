// Il drone: un quadricottero che resta in vista davanti alla camera. Volo libero con un po' d'inerzia, fra le case e sopra
// i tetti: non attraversa il terreno né gli edifici (tessere.tetto dà la quota del tetto sotto ogni punto).
// Il verso è lo stesso della bici: dir è l'angolo attorno alla verticale, e si avanza lungo (cos dir, 0, −sin dir).
import * as THREE from 'three';

const RAGGIO = 0.42, SOTTO = 0.24; // l'ingombro: quanto sta largo dai muri e alto dal suolo
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function modello(specchia) {
  const g = new THREE.Group(), eliche = [];
  const scocca = new THREE.MeshStandardMaterial({ color: '#e3e5e6', roughness: 0.32, metalness: 0.15 }), scuro = new THREE.MeshStandardMaterial({ color: '#1b1d21', roughness: 0.55, metalness: 0.2 });
  const lente = new THREE.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.08, metalness: 0.9 }), pala = new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.5 });
  const disco = new THREE.MeshBasicMaterial({ color: '#30343a', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const luce = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  specchia?.(scocca, 0.9); specchia?.(lente, 1.2); specchia?.(scuro, 0.5);
  const metti = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  // il corpo: un guscio affusolato, la batteria dietro, la camera sotto il muso
  metti(new THREE.SphereGeometry(0.5, 24, 14), scocca, 0, 0, 0).scale.set(0.36, 0.1, 0.16);
  metti(new THREE.SphereGeometry(0.5, 18, 10), scuro, -0.02, 0.034, 0).scale.set(0.25, 0.055, 0.105);
  metti(new THREE.BoxGeometry(0.13, 0.046, 0.086), scuro, -0.11, -0.012, 0);
  const snodo = metti(new THREE.SphereGeometry(0.034, 16, 12), scuro, 0.15, -0.045, 0);
  metti(new THREE.CylinderGeometry(0.019, 0.019, 0.016, 16), lente, 0.181, -0.047, 0).rotation.z = Math.PI / 2;
  // quattro bracci coi motori, le eliche e i piedini
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const mx = sx * 0.2, mz = sz * 0.215, braccio = metti(new THREE.CapsuleGeometry(0.014, 0.22, 4, 8), sx > 0 ? scocca : scuro, sx * 0.115, 0.004, sz * 0.125);
    braccio.rotation.set(Math.PI / 2, 0, 0); braccio.rotation.order = 'YXZ'; braccio.rotation.y = Math.atan2(mx - sx * 0.03, mz - sz * 0.035);
    metti(new THREE.CylinderGeometry(0.024, 0.027, 0.04, 14), scuro, mx, 0.022, mz);
    const perno = new THREE.Group(); perno.position.set(mx, 0.05, mz); g.add(perno);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.004, 0.022), pala); p.castShadow = false; perno.add(p);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.127, 28).rotateX(-Math.PI / 2), disco); d.castShadow = true; perno.add(d); // il disco è ciò che dell'elica si vede in volo, e fa ombra
    eliche.push({ perno, verso: sx * sz });
    metti(new THREE.CapsuleGeometry(0.008, 0.07, 3, 6), scuro, mx, -0.04, mz);
    metti(new THREE.SphereGeometry(0.011, 8, 6), luce(sx > 0 ? '#eafff0' : '#ff4030'), mx + sx * 0.012, -0.004, mz + sz * 0.02).castShadow = false;
  }
  return { g, eliche, snodo };
}

export class Drone {
  constructor({ scene, quota, tessere, mondo, specchia }) {
    this.quota = quota; this.tessere = tessere; this.mondo = mondo;
    const m = modello(specchia); this.eliche = m.eliche; this.snodo = m.snodo;
    this.perno = new THREE.Group(); this.assetto = new THREE.Group(); this.assetto.add(m.g); this.perno.add(this.assetto); this.perno.visible = false; scene.add(this.perno);
    // l'ombra morbida che il drone lascia sotto di sé quando è basso: si vede anche dove il sole non arriva (quella del sole la fa la luce della scena)
    const tela = document.createElement('canvas'); tela.width = tela.height = 128; const c = tela.getContext('2d'), sfuma = c.createRadialGradient(64, 64, 4, 64, 64, 62);
    sfuma.addColorStop(0, 'rgba(0,0,0,1)'); sfuma.addColorStop(0.45, 'rgba(0,0,0,0.5)'); sfuma.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sfuma; c.fillRect(0, 0, 128, 128);
    this.alone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tela), transparent: true, depthWrite: false, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }));
    this.alone.renderOrder = 3; this.alone.visible = false; scene.add(this.alone);
    this.pos = V(0, 0, 0); this.vel = V(0, 0, 0); this.dir = 0; this.sguardo = -0.3; this.camDist = 2.5; this.camPos = V(0, 0, 0); this.primo = true;
    this.beccheggio = 0; this.rollio = 0; this.giri = 0; this.spinta = 0; this.urto = 0; this.attivo = false; this.voce = null;
  }
  // il suolo o il tetto sotto il drone, contando il suo ingombro
  pavimento(x, z) {
    const t = this.tessere; let h = Math.max(this.quota(x, z), t.tetto(x, z), t.tetto(x + RAGGIO, z), t.tetto(x - RAGGIO, z), t.tetto(x, z + RAGGIO), t.tetto(x, z - RAGGIO));
    return h + SOTTO;
  }
  get alto() { return this.pos.y - Math.max(this.quota(this.pos.x, this.pos.z), this.tessere.tetto(this.pos.x, this.pos.z)); } // metri da ciò che ha sotto
  get veloce() { return Math.hypot(this.vel.x, this.vel.y, this.vel.z); }
  metti(x, y, z, dir, sguardo = -0.3) { this.pos.set(x, Math.max(y, this.pavimento(x, z) + 0.6), z); this.vel.set(0, 0, 0); this.dir = dir; this.sguardo = sguardo; this.primo = true; this.attivo = true; this.perno.visible = true; this.posa(); }
  togli() { this.attivo = false; this.perno.visible = this.alone.visible = false; this.suono(null, 0); }
  // lo sguardo: i pixel percorsi dal mouse o dal dito
  guarda(dx, dy) { this.dir -= dx * 0.0026; this.sguardo = THREE.MathUtils.clamp(this.sguardo - dy * 0.0022, -1.45, 0.7); }

  // c: { avanti, lato, su, giro } fra −1 e 1
  aggiorna(dt, c) {
    const p = this.pos, v = this.vel, M = this.mondo;
    this.dir += c.giro * dt * 1.7;
    const fx = Math.cos(this.dir), fz = -Math.sin(this.dir), rx = -fz, rz = fx, alto = Math.max(0, p.y - this.quota(p.x, p.z));
    const vmax = 8 + Math.min(34, alto * 0.42), vsu = 5 + Math.min(16, alto * 0.14); // in basso si va piano fra le case, in alto si copre la città
    let a = c.avanti, l = c.lato; const n = Math.hypot(a, l); if (n > 1) { a /= n; l /= n; }
    const tx = (fx * a + rx * l * 0.85) * vmax, tz = (fz * a + rz * l * 0.85) * vmax, ty = c.su * vsu;
    const k = 1 - Math.exp(-dt / (a || l ? 0.5 : 0.75)), ky = 1 - Math.exp(-dt / 0.32);
    v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; v.y += (ty - v.y) * ky;
    // il passo, e ciò che incontra
    let nx = THREE.MathUtils.clamp(p.x + v.x * dt, M.x0 + 30, M.x1 - 30), nz = THREE.MathUtils.clamp(p.z + v.z * dt, M.z0 + 30, M.z1 - 30), ny = Math.min(p.y + v.y * dt, this.quota(p.x, p.z) + 700);
    const qui = this.pavimento(p.x, p.z), pav = this.pavimento(nx, nz);
    if (ny < pav) {
      if (pav - ny < 0.7 || pav - qui < 0.7) { ny = pav; if (v.y < 0) v.y = 0; } // il suolo, un tetto appena sotto, un gradino: ci si posa o lo si scavalca
      else { // un muro: si scivola lungo il lato libero
        const forza = Math.hypot(v.x, v.z);
        if (ny >= this.pavimento(nx, p.z)) { nz = p.z; v.z *= -0.2; } else if (ny >= this.pavimento(p.x, nz)) { nx = p.x; v.x *= -0.2; } else { nx = p.x; nz = p.z; v.x *= -0.2; v.z *= -0.2; }
        if (ny < qui) { ny = qui; if (v.y < 0) v.y = 0; }
        if (forza > 3) this.urto = Math.min(1, forza / 14);
      }
    }
    p.set(nx, ny, nz);
    // l'assetto: il muso giù quando avanza, l'ala giù dalla parte in cui scivola o gira
    const va = v.x * fx + v.z * fz, vl = v.x * rx + v.z * rz, ka = 1 - Math.exp(-dt * 7);
    this.beccheggio += (-0.42 * THREE.MathUtils.clamp((a * vmax * 0.6 + va * 0.4) / vmax, -1, 1) - this.beccheggio) * ka;
    this.rollio += (0.4 * THREE.MathUtils.clamp((l * vmax * 0.6 + vl * 0.4) / vmax - c.giro * 0.35, -1, 1) - this.rollio) * ka;
    this.spinta += (Math.min(1, 0.35 + Math.abs(c.su) * 0.35 + Math.hypot(a, l) * 0.3 + Math.hypot(v.x, v.z) / 60) - this.spinta) * ka;
    this.giri += dt * (55 + this.spinta * 50); this.urto = Math.max(0, this.urto - dt * 2.5);
    this.posa(dt);
  }
  posa(dt = 0) {
    const t = this.giri * 0.11;
    this.perno.position.copy(this.pos); this.perno.position.y += Math.sin(t * 1.7) * 0.012 + Math.sin(t * 0.9 + 1) * 0.008; // in aria non sta mai del tutto fermo
    this.perno.rotation.set(0, this.dir, 0);
    this.assetto.rotation.set(this.rollio + Math.sin(t * 1.3) * 0.012 + this.urto * 0.25 * Math.sin(this.giri * 0.9), 0, this.beccheggio + Math.sin(t) * 0.01, 'YXZ');
    for (const e of this.eliche) e.perno.rotation.y = this.giri * e.verso;
    this.snodo.rotation.z = -this.beccheggio; // la camera di bordo resta in bolla
    const sotto = Math.max(this.quota(this.pos.x, this.pos.z), this.tessere.tetto(this.pos.x, this.pos.z)), alto = this.pos.y - sotto, forza = Math.max(0, 1 - alto / 16);
    this.alone.visible = forza > 0.01; this.alone.position.set(this.pos.x, sotto + 0.05, this.pos.z); this.alone.scale.setScalar(0.95 + alto * 0.16); this.alone.material.opacity = 0.5 * forza * forza;
  }
  // la camera: dietro al drone e un po' sopra, lungo lo sguardo; se dietro c'è un muro o un tetto si avvicina
  camera(cam, dt) {
    const p = this.pos, s = this.sguardo, cs = Math.cos(s), ss = Math.sin(s), fx = Math.cos(this.dir), fz = -Math.sin(this.dir);
    const lx = fx * cs, ly = ss, lz = fz * cs, ux = -fx * ss, uy = cs, uz = -fz * ss; // lungo lo sguardo, e la sua perpendicolare verso l'alto
    // la quota che la camera segue è quella del drone ammorbidita: i gradini dei tetti e delle rive non diventano sobbalzi dell'inquadratura
    const esp = t => 1 - Math.exp(-dt / t);
    if (this.primo || this.yDolce === undefined) this.yDolce = p.y; else this.yDolce += (p.y - this.yDolce) * esp(0.16);
    const py = this.yDolce; let d = this.camDist, cx, cy, cz;
    const dove = d => { cx = p.x - lx * d + ux * d * 0.3; cy = py - ly * d + uy * d * 0.3; cz = p.z - lz * d + uz * d * 0.3; };
    for (let giro = 0; giro < 12; giro++) { dove(d); if (cy >= this.pavimentoCamera(cx, cz) || d < 0.8) break; d *= 0.86; }
    // la distanza cambia con dolcezza (svelta ad accorciarsi, lenta a riallungarsi) e la camera sta rigida dietro al drone:
    // prima inseguiva un punto che saltava a ogni tetto, ed era quello a dare gli scatti
    if (this.primo || this.dCam === undefined) this.dCam = d; else this.dCam += (d - this.dCam) * esp(d < this.dCam ? 0.18 : 0.8);
    dove(this.dCam);
    const serve = Math.max(0, this.quota(cx, cz) + 0.3 - cy);
    if (this.primo || this.alza === undefined) this.alza = serve; else this.alza += (serve - this.alza) * esp(serve > this.alza ? 0.1 : 0.5);
    cy += this.alza; this.primo = false;
    this.camPos.set(cx, cy, cz); cam.position.copy(this.camPos);
    cam.rotation.set(s, this.dir - Math.PI / 2, -this.rollio * 0.18, 'YXZ');
  }
  pavimentoCamera(x, z) { return Math.max(this.quota(x, z), this.tessere.tetto(x, z)) + 0.25; }

  // il ronzio delle eliche: due onde appena scordate, più acute quando spinge. ctx nullo lo spegne.
  suono(ctx, uscita) {
    if (!ctx || !this.attivo) { if (this.voce) { const v = this.voce; this.voce = null; try { v.g.gain.setTargetAtTime(0, v.ctx.currentTime, 0.1); setTimeout(() => { for (const o of v.o) o.stop(); v.g.disconnect(); }, 600); } catch {} } return; }
    if (!this.voce) {
      const g = ctx.createGain(), filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900; g.gain.value = 0; filtro.connect(g).connect(uscita);
      const o = [0, 1].map(i => { const x = ctx.createOscillator(); x.type = 'sawtooth'; x.frequency.value = 170 + i * 9; x.connect(filtro); x.start(); return x; });
      this.voce = { ctx, g, o, filtro };
    }
    const v = this.voce, f = 150 + this.spinta * 95, t = ctx.currentTime;
    v.o[0].frequency.setTargetAtTime(f, t, 0.08); v.o[1].frequency.setTargetAtTime(f * 1.052, t, 0.08); v.filtro.frequency.setTargetAtTime(700 + this.spinta * 900, t, 0.1);
    v.g.gain.setTargetAtTime(0.018 + this.spinta * 0.03, t, 0.12);
  }
}
