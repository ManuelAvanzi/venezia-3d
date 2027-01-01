// Chi vola: uno spirito (spiriti.js: nastro di musica, fascia di tessere d'oro, velo di merletto) che resta in vista
// davanti alla camera. Volo libero con un po' d'inerzia, fra le case, sopra i tetti e sotto gli archi dei ponti: non attraversa il terreno
// né gli edifici (tessere.tetto dà la quota del tetto sotto ogni punto, tessere.sottoArco quella della pietra sotto un ponte).
// Il verso è lo stesso della bici: dir è l'angolo attorno alla verticale, e si avanza lungo (cos dir, 0, −sin dir).
import * as THREE from 'three';
import { creaSpiriti, accendi } from './spiriti.js';

const RAGGIO = 0.42, SOTTO = 0.24, SOPRA = 0.32, ACQUA = 0.3; /* SOPRA: quanto sta sotto la pietra di un arco; ACQUA: quanto sta alto sull'acqua lì sotto */ // l'ingombro: quanto sta largo dai muri e alto dal suolo
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Le regolazioni del volo (i cursori del pannello; valgono per tutte le figure): chiave, nome, minimo, massimo. I valori stanno in drone.par.
export const VOLO = [['vel', 'Velocità', 0.4, 2.5], ['corsa', 'Spinta con Maiusc', 1, 4], ['virata', 'Virata', 0.6, 3.4], ['dolce', 'Dolcezza della virata', 0, 0.8], ['inerzia', 'Inerzia', 0.1, 1.5], ['rollio', 'Inclinazione in curva', 0, 2.5], ['salita', 'Salita e discesa', 0.4, 2.5]];

export class Drone {
  constructor({ scene, quota, tessere, mondo, specchia }) {
    // il suolo sotto un punto: sull'acqua vale zero (la quota di calpestio, interpolata, sbava di un metro dalle rive e dai ponti sull'acqua accanto,
    // e davanti a un arco diventava un muro)
    this.quota = (x, z) => tessere.cella(x, z) === 0 ? 0 : quota(x, z); this.tessere = tessere; this.mondo = mondo;
    this.spiriti = creaSpiriti(scene); this.figura = 'musica';
    // vel e salita moltiplicano le velocità; corsa è quante volte si accelera con Maiusc; virata sono i radianti al secondo; dolce è il tempo
    // con cui la virata entra ed esce (la curva si arrotonda); inerzia è il tempo per prendere velocità; rollio è quanto la figura s'inclina
    this.par = { vel: 1, corsa: 2.4, virata: 1.7, dolce: 0.18, inerzia: 0.5, rollio: 1, salita: 1 }; this.iniziali = { ...this.par }; this.gira = 0;
    // ciò che sta sotto un punto, per i teli che seguono la figura (non entrano nel suolo né nei tetti); sotto l'arco di un ponte non vale
    this.suolo = (x, z) => { const c = tessere.cella(x, z); return c > 0 && (c & 128) ? -1e3 : Math.max(c > 0 ? (c & 127) * 0.1 : 0, tessere.tetto(x, z)) + 0.06; }; this.sera = 0; this.scala = 800; this.tempo = 0;
    this.perno = new THREE.Group(); this.assetto = new THREE.Group(); for (const f of Object.values(this.spiriti)) this.assetto.add(f.gruppo); this.perno.add(this.assetto); this.perno.visible = false; scene.add(this.perno);
    // la luce che lo spirito lascia cadere sotto di sé quando è basso: una pozza chiara, più forte di sera
    const tela = document.createElement('canvas'); tela.width = tela.height = 128; const c = tela.getContext('2d'), sfuma = c.createRadialGradient(64, 64, 2, 64, 64, 62);
    sfuma.addColorStop(0, 'rgba(255,255,255,1)'); sfuma.addColorStop(0.35, 'rgba(255,255,255,0.42)'); sfuma.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sfuma; c.fillRect(0, 0, 128, 128);
    this.alone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tela), color: this.spiriti.musica.colore, transparent: true, depthWrite: false, opacity: 0.3, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }));
    this.alone.renderOrder = 3; this.alone.visible = false; scene.add(this.alone);
    this.pos = V(0, 0, 0); this.vel = V(0, 0, 0); this.dir = 0; this.sguardo = -0.3; this.camDist = 3.1; this.camPos = V(0, 0, 0); this.primo = true;
    this.corsa = 0; this.beccheggio = 0; this.rollio = 0; this.giri = 0; this.spinta = 0; this.urto = 0; this.attivo = false; this.voce = null;
  }
  // il suolo o il tetto sotto il drone, contando il suo ingombro
  pavimento(x, z) {
    const t = this.tessere; let h = Math.max(this.quota(x, z), t.tetto(x, z), t.tetto(x + RAGGIO, z), t.tetto(x - RAGGIO, z), t.tetto(x, z + RAGGIO), t.tetto(x, z - RAGGIO));
    return h + SOTTO;
  }
  // Sotto un ponte c'è un secondo spazio libero, fra l'acqua e la pietra dell'arco. soffitto() dice fin dove si può salire lì sotto:
  // vale solo se tutto l'ingombro sta sopra l'acqua (non contro una spalla), altrimenti è nullo e resta la regola di sempre (si sta sopra)
  soffitto(x, z) { const t = this.tessere; let s = t.sottoArco(x, z); if (!s) return null;
    for (const [dx, dz] of [[RAGGIO, 0], [-RAGGIO, 0], [0, RAGGIO], [0, -RAGGIO]]) { const c = t.cella(x + dx, z + dz); if (c < 0) continue; if (c === 0) continue; if (!(c & 128)) return null; const q = t.sottoArco(x + dx, z + dz); if (q) s = Math.min(s, q); }
    s -= SOPRA; return s > ACQUA + 0.25 ? s : null; }
  sotto(x, y, z) { const s = this.soffitto(x, z); return s !== null && y <= s + 0.02; } // sta nel vano sotto un arco?
  get alto() { return this.pos.y - Math.max(this.quota(this.pos.x, this.pos.z), this.tessere.tetto(this.pos.x, this.pos.z)); } // metri da ciò che ha sotto
  get veloce() { return Math.hypot(this.vel.x, this.vel.y, this.vel.z); }
  metti(x, y, z, dir, sguardo = -0.3) { this.pos.set(x, Math.max(y, this.pavimento(x, z) + 0.6), z); this.vel.set(0, 0, 0); this.dir = dir; this.gira = 0; this.sguardo = sguardo; this.primo = true; this.attivo = true; this.perno.visible = true; accendi(this.spiriti[this.figura], true); this.posa(); }
  // quale figura vola: il nome di una di quelle di spiriti.js
  scegli(nome) { if (!(nome in this.spiriti)) return this.figura; if (this.attivo) accendi(this.spiriti[this.figura], false); this.figura = nome; const f = this.spiriti[nome]; this.alone.material.color.set(f.colore); if (this.attivo) { accendi(f, true); this.posa(); } return nome; }
  togli() { this.attivo = false; this.perno.visible = this.alone.visible = false; accendi(this.spiriti[this.figura], false); this.suono(null, 0); }
  // lo sguardo: i pixel percorsi dal mouse o dal dito
  guarda(dx, dy) { this.dir -= dx * 0.0026; if (this.dirCam !== undefined) this.dirCam -= dx * 0.0026; /* lo sguardo non aspetta: il ritardo della camera vale solo per la virata */ this.sguardo = THREE.MathUtils.clamp(this.sguardo - dy * 0.0022, -1.45, 0.7); }

  // c: { avanti, lato, su, giro } fra −1 e 1
  aggiorna(dt, c) {
    const p = this.pos, v = this.vel, M = this.mondo, R = this.par;
    this.gira += (c.giro - this.gira) * (R.dolce > 0.01 ? 1 - Math.exp(-dt / R.dolce) : 1); this.dir += this.gira * dt * R.virata;
    const fx = Math.cos(this.dir), fz = -Math.sin(this.dir), rx = -fz, rz = fx, alto = Math.max(0, p.y - this.quota(p.x, p.z));
    const svelto = c.corsa ? Math.max(1, R.corsa * (1 - 0.25 * Math.min(1, alto / 60))) : 1; /* Maiusc: si accelera (in alto, dove già si corre, un po' meno) */
    const vmax = (8 + Math.min(34, alto * 0.42)) * svelto * R.vel, vsu = (5 + Math.min(16, alto * 0.14)) * (c.corsa ? 1.6 : 1) * R.salita; // in basso si va piano fra le case, in alto si copre la città
    let a = c.avanti, l = c.lato; const n = Math.hypot(a, l); if (n > 1) { a /= n; l /= n; }
    const tx = (fx * a + rx * l * 0.85) * vmax, tz = (fz * a + rz * l * 0.85) * vmax, ty = c.su * vsu;
    const k = 1 - Math.exp(-dt / ((a || l ? (c.corsa ? 0.76 : 1) : 1.5) * R.inerzia)), ky = 1 - Math.exp(-dt / 0.32);
    v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; v.y += (ty - v.y) * ky; this.corsa += ((c.corsa && (a || l) ? 1 : 0) - this.corsa) * (1 - Math.exp(-dt * 3));
    // il passo, e ciò che incontra
    let nx = THREE.MathUtils.clamp(p.x + v.x * dt, M.x0 + 30, M.x1 - 30), nz = THREE.MathUtils.clamp(p.z + v.z * dt, M.z0 + 30, M.z1 - 30), ny = Math.min(p.y + v.y * dt, this.quota(p.x, p.z) + 700);
    const qui = this.pavimento(p.x, p.z), pav = this.pavimento(nx, nz);
    if (ny < pav) {
      const eroSotto = p.y < qui - 0.01 && this.sotto(p.x, p.y, p.z), tet = this.soffitto(nx, nz);
      if (tet !== null && (ny <= tet || eroSotto)) { // il vano sotto l'arco di un ponte: si passa, fra l'acqua e la pietra
        if (ny > tet) { ny = tet; if (v.y > 0) v.y = 0; } if (ny < ACQUA) { ny = ACQUA; if (v.y < 0) v.y = 0; }
      } else if (eroSotto) { // da sotto un ponte contro una spalla: si scivola lungo il lato libero, restando nel vano
        const libero = (x, z) => { const s = this.soffitto(x, z); return s !== null ? ny <= s : ny >= this.pavimento(x, z); };
        if (libero(nx, p.z)) { nz = p.z; v.z *= -0.2; } else if (libero(p.x, nz)) { nx = p.x; v.x *= -0.2; } else { nx = p.x; nz = p.z; v.x *= -0.2; v.z *= -0.2; }
        const s = this.soffitto(nx, nz); if (s !== null) { if (ny > s) { ny = s; if (v.y > 0) v.y = 0; } if (ny < ACQUA) { ny = ACQUA; if (v.y < 0) v.y = 0; } } else ny = Math.max(ny, this.pavimento(nx, nz));
      }
      else if (pav - ny < 0.7 || pav - qui < 0.7) { ny = pav; if (v.y < 0) v.y = 0; } // il suolo, un tetto appena sotto, un gradino: ci si posa o lo si scavalca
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
    this.rollio += (0.4 * THREE.MathUtils.clamp((l * vmax * 0.6 + vl * 0.4) / vmax - this.gira * 0.35, -1, 1) - this.rollio) * ka;
    this.spinta += (Math.min(1, 0.35 + Math.abs(c.su) * 0.35 + Math.hypot(a, l) * 0.3 + Math.hypot(v.x, v.z) / 60) - this.spinta) * ka;
    this.giri += dt * (55 + this.spinta * 50); this.urto = Math.max(0, this.urto - dt * 2.5);
    this.posa(dt);
  }
  posa(dt = 0) {
    const f = this.spiriti[this.figura], kr = f.assetto.r ?? f.assetto, kb = f.assetto.b ?? f.assetto; this.tempo += dt;
    this.perno.position.copy(this.pos); this.perno.rotation.set(0, this.dir, 0);
    this.assetto.rotation.set(this.rollio * kr * this.par.rollio + this.urto * 0.25 * Math.sin(this.giri * 0.9), 0, this.beccheggio * kb, 'YXZ'); // ogni figura s'inclina a modo suo (la gondola alza la prua)
    f.aggiorna({ dt, t: this.tempo, pos: this.pos, vel: this.vel, suolo: this.alto < 16 ? this.suolo : null, dir: this.dir, passo: Math.min(1, this.veloce / 24), corsa: this.corsa, sera: this.sera, scala: this.scala, becc: this.beccheggio, rollio: this.rollio });
    const sottoArco = this.pos.y < this.pavimento(this.pos.x, this.pos.z) - 0.01 && this.sotto(this.pos.x, this.pos.y, this.pos.z);
    const sotto = sottoArco ? 0.02 : Math.max(this.quota(this.pos.x, this.pos.z), this.tessere.tetto(this.pos.x, this.pos.z)), alto = this.pos.y - sotto, forza = Math.max(0, 1 - alto / 14);
    this.alone.visible = forza > 0.01; this.alone.position.set(this.pos.x, sotto + 0.05, this.pos.z); this.alone.scale.setScalar(2.4 + alto * 0.7); this.alone.material.opacity = (0.1 + 0.5 * this.sera) * forza * forza * f.par.pozza;
  }
  // la camera: dietro a chi vola e un po' sopra, lungo lo sguardo; se dietro c'è un muro o un tetto si avvicina
  camera(cam, dt) {
    const p = this.pos, s = this.sguardo, cs = Math.cos(s), ss = Math.sin(s), C = this.spiriti[this.figura].par, esp = t => 1 - Math.exp(-dt / t);
    // la camera gira con un po' di ritardo rispetto a chi vola: in virata la figura si vede di tre quarti e il telo che curva resta in vista
    if (this.primo || this.dirCam === undefined) this.dirCam = this.dir; else this.dirCam += (this.dir - this.dirCam) * (C.ritardo > 0.01 ? esp(C.ritardo) : 1);
    const fx = Math.cos(this.dirCam), fz = -Math.sin(this.dirCam);
    const lx = fx * cs, ly = ss, lz = fz * cs, ux = -fx * ss, uy = cs, uz = -fz * ss; // lungo lo sguardo, e la sua perpendicolare verso l'alto
    // la quota che la camera segue è quella del drone ammorbidita: i gradini dei tetti e delle rive non diventano sobbalzi dell'inquadratura
    if (this.primo || this.yDolce === undefined) this.yDolce = p.y; else this.yDolce += (p.y - this.yDolce) * esp(0.16);
    // ogni figura vuole la sua distanza: i teli lunghi si guardano da più lontano
    const voluta = C.dist; if (this.primo) this.camDist = voluta; else this.camDist += (voluta - this.camDist) * esp(0.5);
    const py = this.yDolce; let d = this.camDist, cx, cy, cz;
    const dove = d => { cx = p.x - lx * d + ux * d * C.alta; cy = py - ly * d + uy * d * C.alta; cz = p.z - lz * d + uz * d * C.alta; };
    const sottoArco = p.y < this.pavimento(p.x, p.z) - 0.01, passa = () => cy >= this.pavimentoCamera(cx, cz) || (this.sotto(cx, cy - 0.1, cz) && cy >= ACQUA * 0.6); /* libera: sopra il suolo, oppure anche lei nel vano di un arco */
    for (let giro = 0; giro < 12; giro++) { dove(d); if (passa() || d < 0.8) break; d *= 0.86; }
    // la distanza cambia con dolcezza (svelta ad accorciarsi, lenta a riallungarsi) e la camera sta rigida dietro a chi vola:
    // prima inseguiva un punto che saltava a ogni tetto, ed era quello a dare gli scatti
    if (this.primo || this.dCam === undefined) this.dCam = d; else this.dCam += (d - this.dCam) * esp(d < this.dCam ? 0.18 : 0.8);
    dove(this.dCam);
    const serve = sottoArco || this.sotto(cx, cy - 0.1, cz) ? Math.max(0, ACQUA * 0.6 - cy) : Math.max(0, this.quota(cx, cz) + 0.3 - cy);
    if (this.primo || this.alza === undefined) this.alza = serve; else this.alza += (serve - this.alza) * esp(serve > this.alza ? 0.1 : 0.5);
    cy += this.alza; this.primo = false;
    this.camPos.set(cx, cy, cz); cam.position.copy(this.camPos);
    cam.rotation.set(s, this.dirCam - Math.PI / 2, -this.rollio * C.piega, 'YXZ');
  }
  pavimentoCamera(x, z) { return Math.max(this.quota(x, z), this.tessere.tetto(x, z)) + 0.25; }

  // la voce dello spirito: due note tenute a una quinta, appena udibili, che si alzano quando corre. ctx nullo la spegne.
  suono(ctx, uscita) {
    if (!ctx || !this.attivo) { if (this.voce) { const v = this.voce; this.voce = null; try { v.g.gain.setTargetAtTime(0, v.ctx.currentTime, 0.1); setTimeout(() => { for (const o of v.o) o.stop(); v.g.disconnect(); }, 600); } catch {} } return; }
    if (!this.voce) {
      const g = ctx.createGain(), filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900; g.gain.value = 0; filtro.connect(g).connect(uscita);
      const o = [0, 1].map(i => { const x = ctx.createOscillator(); x.type = i ? 'sine' : 'triangle'; x.frequency.value = 196 * (i ? 1.5 : 1); x.connect(filtro); x.start(); return x; });
      this.voce = { ctx, g, o, filtro };
    }
    const v = this.voce, f = 196 + this.spinta * 40 + this.corsa * 50, t = ctx.currentTime;
    v.o[0].frequency.setTargetAtTime(f, t, 0.25); v.o[1].frequency.setTargetAtTime(f * 1.5, t, 0.25); v.filtro.frequency.setTargetAtTime(600 + this.spinta * 700, t, 0.2);
    v.g.gain.setTargetAtTime(0.006 + this.spinta * 0.012, t, 0.2);
  }
}
