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
    this.muro = 1; this.ultimoLato = 0; this.tMuro = -9; this.assistita = 0; this.camDir = 0; this.camDist = 11; this.camPos = V(0, 0, 0); this.guardaA = V(0, 0, 0); this.primo = true; this.prima = false; this.attivo = false;
  }
  // l'acqua sotto tutta la barca: prua, poppa, i due fianchi e il centro
  libera(x, z, dir) { const T = this.tessere, fx = Math.cos(dir), fz = -Math.sin(dir), a = this.lunga * 0.46, b = this.larga * 0.5;
    return T.navigabile(x, z) && T.navigabile(x + fx * a, z + fz * a) && T.navigabile(x - fx * a, z - fz * a) && T.navigabile(x - fz * b + fx * a * 0.4, z + fx * b + fz * a * 0.4) && T.navigabile(x + fz * b + fx * a * 0.4, z - fx * b + fz * a * 0.4) && T.navigabile(x - fz * b - fx * a * 0.4, z + fx * b - fz * a * 0.4) && T.navigabile(x + fz * b - fx * a * 0.4, z - fx * b - fz * a * 0.4); }
  // (il tondo del corpo: il mezzo e otto punti attorno, tutti in acqua)
  tondo(x, z, r) { const T = this.tessere; if (!T.navigabile(x, z)) return false; if (!r) return true; const d = r * 0.7071;
    return T.navigabile(x + r, z) && T.navigabile(x - r, z) && T.navigabile(x, z + r) && T.navigabile(x, z - r) && T.navigabile(x + d, z + d) && T.navigabile(x - d, z + d) && T.navigabile(x + d, z - d) && T.navigabile(x - d, z - d); }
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
    // l'aiuto: dove l'acqua è stretta la barca si tiene da sola lontana dalle rive, e davanti a un muro piega verso la parte libera.
    // Chi tiene il timone comanda sempre: più si sterza, meno l'aiuto conta
    const spinge = this.v > 0.25 || (cmd.gas > 0 && this.v > -0.2); if (!spinge) this.muro = 1;
    const aiuto = spinge ? this.aiuto(p.x, p.z, this.dir) : 0;
    this.assistita = aiuto;
    const voluto = THREE.MathUtils.clamp(cmd.sterzo + aiuto * (1 - 0.65 * Math.abs(cmd.sterzo)), -1.25, 1.25);
    this.sterzo += (voluto - this.sterzo) * Math.min(1, dt * 9);
    // il timone risponde subito, anche da fermi (un barchino col fuoribordo gira su sé stesso); in corsa gira un po' più largo
    const presa = this.v < -0.05 ? -1 : 1, lena = 0.62 + 0.38 * Math.min(1, Math.abs(this.v) / 2.2);
    this.svolta += (this.sterzo * (1.05 + 0.25 * Math.min(1, Math.abs(this.v) / 6)) * lena * presa - this.svolta) * Math.min(1, dt * 7);
    // davanti a un muro il motore cala da solo: si arriva alla svolta a una velocità con cui la si può fare
    if (this.muro < 1 && this.v > 1.2 + this.muro * 8) this.v -= Math.min(this.v - (1.2 + this.muro * 8), 8 * dt);
    // L'urto con le rive, fatto perché non ci si incastri mai. Il corpo della barca è un tondo attorno al mezzo: contro una riva scivola
    // (prima il passo intero, poi lungo un asse solo). Prua e poppa non fermano niente: quando toccano terra girano la barca dalla parte
    // dove c'è acqua, come farebbe un parabordo; solo col muso piantato dritto nella riva non si avanza, e intanto la prua gira
    this.dir += this.svolta * dt;
    const T = this.tessere, fx = Math.cos(this.dir), fz = -Math.sin(this.dir), lx = fz, lz = -fx, passo = this.v * dt, forte = Math.abs(this.v) > 2.2;
    let R = this.larga * 0.44; if (!this.tondo(p.x, p.z, R)) R = this.tondo(p.x, p.z, R * 0.5) ? R * 0.5 : 0; /* partiti a ridosso di una riva: ci si stacca col tondo più piccolo */
    let nx = p.x + fx * passo, nz = p.z + fz * passo;
    const parte = Math.abs(voluto) > 0.08 ? Math.sign(voluto) : this.ultimoLato || 1;
    if (!this.tondo(nx, nz, R)) { this.urto = Math.max(this.urto, 0.12); let via = false;
      /* si scivola: lo stesso passo, piegato poco per volta da una parte e dall'altra (prima quella verso cui si vira), più corto quanto più è piegato.
         Così si gira anche attorno a uno spigolo preso di striscio, dove scivolare lungo un asse solo non basta */
      for (const [C, S] of [[0.906, 0.423], [0.906, -0.423], [0.643, 0.766], [0.643, -0.766], [0.26, 0.966], [0.26, -0.966], [0, 1], [0, -1]]) { const q = S * parte, k = C ? passo * Math.max(C, 0.4) : Math.max(Math.abs(passo) * 0.4, 0.6 * dt), /* (l'ultimo: tutto di lato, almeno un palmo) */
          x = p.x + (fx * C + lx * q) * k, z = p.z + (fz * C + lz * q) * k;
        if (this.tondo(x, z, R)) { nx = x; nz = z; this.v *= 1 - Math.min(1, dt * (1 - C) * 2.2); via = true; break; } }
      if (!via) { nx = p.x; nz = p.z; if (forte) this.urto = Math.min(1, Math.abs(this.v) / 3); this.v *= forte ? 0.3 : 1 - Math.min(1, dt * 4); } }
    const A = this.lunga * 0.42, gira = (1.7 + 0.35 * Math.min(6, Math.abs(this.v))) * dt;
    { const AP = this.lunga * 0.47, bx = nx + fx * AP, bz = nz + fz * AP, tB = !T.navigabile(bx, bz), tS = !T.navigabile(bx - fx * 0.6 + lx * 0.62, bz - fz * 0.6 + lz * 0.62), tD = !T.navigabile(bx - fx * 0.6 - lx * 0.62, bz - fz * 0.6 - lz * 0.62);
      if (tB || tS || tD) { this.urto = Math.max(this.urto, 0.12);
        let via = tS && !tD ? -1 : tD && !tS ? 1 : 0; /* da che parte portare la prua: 1 a sinistra */
        if (!via) { const aS = T.navigabile(bx + lx * 1.3, bz + lz * 1.3), aD = T.navigabile(bx - lx * 1.3, bz - lz * 1.3); via = aS && !aD ? 1 : aD && !aS ? -1 : parte; } /* punta sola: si guarda più largo */
        if (this.svolta * via < 0) { this.dir -= this.svolta * dt; this.svolta *= 0.6; } /* il timone non può spingere la prua dentro la riva */
        this.dir += via * gira;
        if (tB && this.v > 0) { /* il muso tocca: non si avanza dentro la riva, si scivola di fianco verso l'acqua */
          const k = Math.max(Math.abs(passo) * 0.6, 0.5 * dt), x = p.x + lx * via * k, z = p.z + lz * via * k;
          if (this.tondo(x, z, R)) { nx = x; nz = z; } else { nx = p.x; nz = p.z; }
          if (forte) this.urto = Math.min(1, this.v / 3); this.v *= forte ? 0.35 : 1 - Math.min(1, dt * 2.2); }
        else this.v *= 1 - Math.min(1, dt * 0.6); } }
    { const qx = nx - fx * A, qz = nz - fz * A; if (!T.navigabile(qx, qz)) { const tS = !T.navigabile(qx + fx * 0.6 + lx * 0.62, qz + fz * 0.6 + lz * 0.62), tD = !T.navigabile(qx + fx * 0.6 - lx * 0.62, qz + fz * 0.6 - lz * 0.62);
        if (tS !== tD) this.dir += (tS ? 1 : -1) * gira * 0.7; /* la poppa a sinistra tocca: va a destra, cioè la prua a sinistra */
        if (this.v < 0) { nx = p.x; nz = p.z; this.v *= 1 - Math.min(1, dt * 4); } } }
    this.urto = Math.max(0, this.urto - dt * 2);
    const M = this.mondo; p.set(THREE.MathUtils.clamp(nx, M.x0 + 25, M.x1 - 25), 0, THREE.MathUtils.clamp(nz, M.z0 + 25, M.z1 - 25));
    this.posa();
  }
  // quanto sterzare (da -1 a 1, positivo a sinistra) per stare in acqua libera: si misura l'acqua ai due fianchi un po' più avanti della prua,
  // e l'acqua davanti; in laguna aperta torna zero
  aiuto(x, z, dir) { const T = this.tessere, fx = Math.cos(dir), fz = -Math.sin(dir), sx = fz, sz = -fx; /* (sx, sz): la sinistra */
    const fino = (ox, oz, dx, dz, max) => { for (let d = 0.7; d <= max; d += 0.7) if (!T.navigabile(ox + dx * d, oz + dz * d)) return d; return max; };
    const av = this.lunga * 0.5 + 1 + Math.min(6, this.v * 0.9), ax = x + fx * av, az = z + fz * av, LATO = 6.3;
    const sin = fino(ax, az, sx, sz, LATO), des = fino(ax, az, -sx, -sz, LATO), stretto = Math.min(sin, des);
    let c = stretto < 4.2 ? THREE.MathUtils.clamp((sin - des) / 3.2, -1, 1) * (1 - stretto / 4.2 * 0.6) : 0;
    /* il varco: quanta acqua c'è dritto davanti (tre raggi: il mezzo e i due fianchi, così uno spigolo sottile non sfugge). Se non basta, si
       guarda a ventaglio e si piega verso la direzione che ne ha di più, preferendo le meno storte e quella scelta un attimo prima: davanti
       a uno spigolo fra due canali, cambiare idea a ogni istante vuol dire restare fermi */
    const vista = 5 + this.v * 1.7, verso = t => { const C = Math.cos(t), S = Math.sin(t), dx = fx * C + sx * S, dz = fz * C + sz * S, lx = dz, lz = -dx;
      return Math.min(fino(x, z, dx, dz, vista), fino(x + lx * 0.5, z + lz * 0.5, dx, dz, vista), fino(x - lx * 0.5, z - lz * 0.5, dx, dz, vista)); };
    const dritto = verso(0); this.muro = dritto / vista; /* 1: via libera */
    if (dritto < vista) { const fresco = this.tempo - this.tMuro < 1.5; let meglio = 0, voto = dritto + 0.6, quanta = dritto;
      for (const t of [0.17, -0.17, 0.35, -0.35, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25]) { const d = verso(t), p = d - Math.abs(t) * 2.2 + (fresco && t * this.ultimoLato > 0 ? 1.4 : 0);
        if (p > voto) { voto = p; meglio = t; quanta = d; } }
      if (meglio) { const lato = meglio > 0 ? 1 : -1; this.ultimoLato = lato; this.tMuro = this.tempo;
        if (c * lato < 0) c = 0; /* il tenersi al centro non deve tirare dall'altra parte */
        c += THREE.MathUtils.clamp(meglio / 0.55, -1.3, 1.3);
        this.muro = Math.max(dritto, quanta * Math.max(0, 1 - Math.abs(meglio) / 0.9)) / vista; /* una piega dolce verso acqua libera non chiede di rallentare */ } }
    else if (this.tempo - this.tMuro < 0.8 && c * this.ultimoLato < 0) c *= 0.25;
    return THREE.MathUtils.clamp(c, -1.2, 1.2); }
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
