// Le scie delle barche: l'onda di prua, i due bracci a V che si allargano e svaniscono, la striscia di schiuma dell'elica.
// Niente particelle. Di ogni barca che cammina si tiene la strada fatta negli ultimi secondi (una fila di punti, ognuno con la sua età);
// a ogni fotogramma quelle strade si disegnano come nastri, dall'alto, in una piccola mappa attorno a chi guarda (512 punti di lato:
// nel rosso la schiuma, nel verde l'altezza dell'onda). L'acqua (acqua.js) legge la mappa: imbianca dove c'è schiuma e piega i riflessi
// dove passa l'onda. Il nastro segue le virate, è più lungo quanto più la barca corre, e una barca ferma non lascia nulla.
//
//   import { creaScie } from './scie.js';
//   const scie = creaScie({ renderer, acqua, vita, livello: 2 });
//   scie.aggiorna(dt, camera, barca);       ogni fotogramma, prima di disegnare la scena
//
//   acqua     l'oggetto di creaAcqua: le scie gli danno la mappa con acqua.usaScie e ne scrivono le uniformi uScie e uScieRilievo
//   vita      l'oggetto Vita di vita.js: se ne leggono soltanto le barche del traffico (vita.inMarcia: x, z, ang, genere da 10 in su)
//             e le misure dei loro modelli (vita.barcheInMarcia); non gli si chiede e non gli si cambia nulla
//   livello   2: scie piene (mappa di 512 punti, la barca di chi guida e le barche del traffico vicine, col rilievo dell'onda)
//             1: semplici, per il telefono (256 punti, solo la barca di chi guida, solo schiuma); 0: creaScie torna null
//   barca     in aggiorna: la barca di chi guida (giro.js: pos, dir, lunga, larga, attivo), oppure null
// Torna { aggiorna, butta, bersaglio, tracce }.
import * as THREE from 'three';

// quanti punti tiene la strada di una barca, e ogni quanti metri se ne lascia uno (di più se la barca corre)
const PUNTI = 48, PASSO = 0.9;
// i lati possibili della mappa, in metri: da vicino stretta e fine, salendo sempre più larga
const LATI = [192, 272, 384, 544, 768, 1088, 1536];
// quanto è alta un'onda piena (verde = 1), in metri: da qui viene la pendenza che piega i riflessi
const ALTEZZA = 0.3;
// le misure delle barche del traffico se il modello non le dichiara: gondola, battello, motoscafo, barca da trasporto, barchino
const MISURE = [[10.8, 1.42], [22, 4.2], [9, 2.3], [8.5, 2.4], [5, 1.6]];
const LISCIO = THREE.MathUtils.smoothstep;
// quanto dura la scia lasciata a una certa velocità, in secondi, e quanto è forte
const durata = v => Math.max(3, Math.min(14, 3 + 1.5 * v)), forzaDi = v => LISCIO(v, 0.45, 4.2);

const VERTICI = `
attribute vec4 dati, barca; varying vec4 vDati, vBarca; uniform vec2 uCentro; uniform float uScala;
void main() { vDati = dati; vBarca = barca; gl_Position = vec4((position.xz - uCentro) * uScala, 0.0, 1.0); }`;
// dati: (di traverso da -1 a 1, età in secondi, forza, mezza larghezza in metri); barca: (metri dalla prua, lunghezza, larghezza, velocità)
const PUNTINI = `
varying vec4 vDati, vBarca; uniform float uPunto;
void main() {
  float u = abs(vDati.x), eta = vDati.y, forza = vDati.z, w = max(vDati.w, 0.02), metri = u * w;
  float corre = max(vBarca.w, 0.2), dura = clamp(3.0 + 1.5 * corre, 3.0, 14.0), resta = clamp(1.0 - eta / dura, 0.0, 1.0);
  // i due bracci: una cresta lungo l'orlo del nastro, che invecchiando si allarga e si abbassa; più dentro, quando la scia è larga, un'onda minore
  // (mai più stretta di un punto della mappa: da lontano la scia resta un filo bianco invece di sparire)
  float banda = min(w * 0.6, max(0.42 + 0.09 * eta + 0.04 * w, uPunto * 1.15));
  float t = clamp((metri - (w - 2.0 * banda)) / (2.0 * banda), 0.0, 1.0), cresta = sin(3.14159265 * t); cresta *= cresta;
  float t2 = clamp((metri - (w * 0.5 - banda)) / (2.0 * banda), 0.0, 1.0), minore = sin(3.14159265 * t2); minore *= minore * smoothstep(2.2, 5.5, w) * 0.4;
  float onda = (cresta + minore) * forza * resta * (0.35 + 0.65 * resta);
  // la schiuma dell'onda di prua e dei bracci: bianca accanto allo scafo, sparisce in qualche secondo
  float bracci = cresta * forza * min(forza, 1.0) * exp(-eta / (1.0 + 2.2 * forza)) * 1.4;
  // la scia dell'elica: una striscia di schiuma che nasce a poppa (la sua età si conta da quando è passata la poppa), si allarga poco e dura di più
  float etaP = max(eta - 0.85 * vBarca.y / corre, 0.0), mezza = max(vBarca.z * 0.4 + 0.22 * sqrt(etaP), uPunto * 1.3);
  float elica = (1.0 - smoothstep(mezza * 0.3, mezza, metri)) * smoothstep(vBarca.y * 0.8, vBarca.y * 1.08, vBarca.x) * forza * exp(-etaP / (1.0 + 0.25 * dura)) * resta;
  gl_FragColor = vec4(bracci + elica, onda * 0.5, 0.0, 1.0);
}`;

export function creaScie({ renderer, acqua, vita = null, livello = 2 } = {}) {
  if (!renderer || !acqua?.usaScie || livello <= 0) return null;
  const piene = livello >= 2, LATO = piene ? 512 : 256, BARCHE = piene ? 40 : 1, quanti = BARCHE * PUNTI * 2;
  const bersaglio = new THREE.WebGLRenderTarget(LATO, LATO, { type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
  bersaglio.texture.name = 'scie'; bersaglio.texture.wrapS = bersaglio.texture.wrapT = THREE.ClampToEdgeWrapping;

  // i nastri: per ogni barca una fila di PUNTI coppie di vertici (orlo sinistro e destro); i triangoli sono fissi, i numeri cambiano a ogni fotogramma
  const pos = new Float32Array(quanti * 3), dati = new Float32Array(quanti * 4), misure = new Float32Array(quanti * 4), ind = new Uint16Array(BARCHE * (PUNTI - 1) * 6);
  for (let b = 0, o = 0; b < BARCHE; b++) for (let k = 0; k < PUNTI - 1; k++) { const a = (b * PUNTI + k) * 2; ind[o++] = a; ind[o++] = a + 1; ind[o++] = a + 2; ind[o++] = a + 1; ind[o++] = a + 3; ind[o++] = a + 2; }
  const geo = new THREE.BufferGeometry(), attr = (a, n) => { const t = new THREE.BufferAttribute(a, n); t.setUsage(THREE.DynamicDrawUsage); return t; };
  geo.setAttribute('position', attr(pos, 3)); geo.setAttribute('dati', attr(dati, 4)); geo.setAttribute('barca', attr(misure, 4)); geo.setIndex(new THREE.BufferAttribute(ind, 1));
  const U = { uCentro: { value: new THREE.Vector2() }, uScala: { value: 1 }, uPunto: { value: 0.4 } };
  const materiale = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERTICI, fragmentShader: PUNTINI, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const nastri = new THREE.Mesh(geo, materiale); nastri.frustumCulled = false;
  const scena = new THREE.Scene(), dallAlto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scena.add(nastri);
  acqua.usaScie(bersaglio.texture, piene);

  // ---------- le strade delle barche ----------
  const tracce = new Map(), sguardo = new THREE.Vector3(), coloreEra = new THREE.Color(), scelte = [], lontane = [];
  let tempo = 0, giro = 0, traffico = [], daLista = null, sporca = true;
  // (peso: le barche larghe smuovono più acqua: un vaporetto lascia più schiuma di un barchino alla stessa velocità)
  const nuova = (lunga, larga) => ({ punti: [], x: 0, z: 0, v: 0, resto: 0, prima: true, visto: 0, viva: false, lunga, larga, hx: 1, hz: 0, peso: Math.max(0.85, Math.min(1.3, 0.62 + 0.2 * larga)) });

  // la prua di una barca è passata da dove stava a (bx, bz): lascia i punti della strada, uno ogni «passo» metri, con l'ora in cui è passata
  function segna(tr, bx, bz, dt) {
    const dx = bx - tr.x, dz = bz - tr.z, d = Math.hypot(dx, dz);
    // la prima volta, o dopo un salto (una barca ricomparsa altrove): la strada riparte da qui
    if (tr.prima || d > 12 + tr.v * dt * 3) { tr.prima = false; tr.x = bx; tr.z = bz; tr.resto = 0; tr.v = 0; tr.punti.length = 0; return; }
    tr.v += ((dt > 0 ? d / dt : 0) - tr.v) * Math.min(1, dt * 5);
    if (d < 1e-4) return;
    const passo = Math.max(PASSO, tr.v * 0.3), nx = -dz / d, nz = dx / d, forza = forzaDi(tr.v) * tr.peso;
    tr.resto += d;
    while (tr.resto >= passo) {
      tr.resto -= passo; const k = Math.max(0, Math.min(1, 1 - tr.resto / d));
      if (forza > 0.004) tr.punti.unshift({ x: tr.x + dx * k, z: tr.z + dz * k, nx, nz, t: tempo - dt * (1 - k), v: tr.v, forza });
    }
    if (tr.punti.length > PUNTI - 1) tr.punti.length = PUNTI - 1;
    tr.x = bx; tr.z = bz; tr.hx = dx / d; tr.hz = dz / d;
  }

  // scrive il nastro di una strada nel posto numero «posto»
  function nastro(tr, posto) {
    const P = tr.punti, base = posto * PUNTI * 2; let dist = 0, px = 0, pz = 0, ultimo = null;
    for (let k = 0; k < PUNTI; k++) {
      // in testa la prua com'è adesso (se la barca è ancora seguita), poi i punti lasciati, dal più giovane; i posti che avanzano ripetono l'ultimo
      let p = null, eta = 0, v = tr.v, forza = 0, x, z, nx, nz;
      if (k === 0 && tr.viva) { x = tr.x; z = tr.z; nx = -tr.hz; nz = tr.hx; forza = forzaDi(tr.v) * tr.peso; }
      else { p = P[tr.viva ? k - 1 : k] ?? ultimo; if (!p) p = { x: tr.x, z: tr.z, nx: -tr.hz, nz: tr.hx, t: tempo, v: 0, forza: 0 }; ultimo = p; x = p.x; z = p.z; nx = p.nx; nz = p.nz; eta = tempo - p.t; v = p.v; forza = p.forza; }
      if (k > 0) dist += Math.hypot(x - px, z - pz); px = x; pz = z;
      // la mezza larghezza: a punta sulla prua, larga come lo scafo al mascone, poi i bracci si aprono (una ventina di gradi) e rallentano
      const scafo = tr.larga * 0.5 * LISCIO(dist, 0, tr.lunga * 0.4), w = Math.min(0.12 + scafo + 0.36 * v * eta / (1 + 0.07 * eta), tr.larga * 0.5 + 1 + 1.6 * v);
      for (let lato = 0; lato < 2; lato++) {
        const i = base + k * 2 + lato, s = lato ? 1 : -1;
        pos[i * 3] = x + nx * w * s; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = z + nz * w * s;
        dati[i * 4] = s; dati[i * 4 + 1] = eta; dati[i * 4 + 2] = forza; dati[i * 4 + 3] = w;
        misure[i * 4] = dist; misure[i * 4 + 1] = tr.lunga; misure[i * 4 + 2] = tr.larga; misure[i * 4 + 3] = v;
      }
    }
  }

  function aggiorna(dt, camera, barca = null) {
    dt = dt > 0 ? Math.min(0.25, dt) : 0; tempo += dt; giro++;
    // la mappa: attorno al punto dell'acqua che si sta guardando, tanto più larga quanto più si è in alto
    camera.getWorldDirection(sguardo);
    const h = Math.max(0, camera.position.y), lato = piene ? LATI.find(l => l >= 130 + h * 3.2) ?? LATI[LATI.length - 1] : 128, punto = lato / LATO;
    const piatto = Math.hypot(sguardo.x, sguardo.z), avanti = piatto > 0.001 ? Math.min(sguardo.y < -0.01 ? h * piatto / -sguardo.y : lato, lato * 0.32) / piatto : 0;
    const cx = Math.round((camera.position.x + sguardo.x * avanti) / punto) * punto, cz = Math.round((camera.position.z + sguardo.z * avanti) / punto) * punto;

    // la barca di chi guida
    if (barca?.attivo) {
      let tr = tracce.get(barca); if (!tr) tracce.set(barca, tr = nuova(barca.lunga ?? 5, barca.larga ?? 1.6));
      const verso = barca.v < 0 ? -0.5 : 0.5;
      segna(tr, barca.pos.x + Math.cos(barca.dir) * tr.lunga * verso, barca.pos.z - Math.sin(barca.dir) * tr.lunga * verso, dt); tr.visto = giro;
    }
    // le barche del traffico: le più vicine al centro della mappa
    if (piene && vita?.inMarcia) {
      if (vita.inMarcia !== daLista) { daLista = vita.inMarcia; traffico = daLista.filter(a => a.genere >= 10); }
      const r2 = (lato * 0.62) ** 2; scelte.length = lontane.length = 0;
      for (const a of traffico) { const d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2; if (d2 < r2) { scelte.push(a); lontane.push(d2); } }
      // se sono troppe restano le più vicine (le distanze stanno in una lista a parte: negli oggetti di vita.js non si scrive nulla)
      let seguite = scelte;
      if (scelte.length > BARCHE - 1) seguite = scelte.map((a, k) => k).sort((a, b) => lontane[a] - lontane[b]).slice(0, BARCHE - 1).map(k => scelte[k]);
      for (const a of seguite) {
        let tr = tracce.get(a);
        if (!tr) { const m = vita.barcheInMarcia?.[a.genere - 10]?.mod?.v, r = MISURE[a.genere - 10] ?? MISURE[4]; tracce.set(a, tr = nuova(m?.lunghezza ?? r[0], m?.larghezza ?? r[1])); }
        const ang = typeof a.ang === 'number' ? a.ang : 0;
        segna(tr, a.x + Math.cos(ang) * tr.lunga * 0.5, a.z - Math.sin(ang) * tr.lunga * 0.5, dt); tr.visto = giro;
      }
    }
    // i punti troppo vecchi cadono; le strade vuote di barche non più seguite si dimenticano; le altre si disegnano (prima quelle seguite)
    let posto = 0;
    for (let passata = 0; passata < 2; passata++) for (const [chi, tr] of tracce) {
      const viva = tr.visto === giro; if (viva !== (passata === 0)) continue;
      const P = tr.punti; while (P.length && tempo - P[P.length - 1].t > durata(P[P.length - 1].v)) P.pop();
      if (!viva) { tr.prima = true; if (!P.length) { tracce.delete(chi); continue; } }
      tr.viva = viva;
      if (posto < BARCHE && (P.length || (viva && tr.v > 0.45))) nastro(tr, posto++);
    }
    if (!posto && !sporca) return;

    geo.setDrawRange(0, posto * (PUNTI - 1) * 6);
    if (posto) for (const n of ['position', 'dati', 'barca']) { const a = geo.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, posto * PUNTI * 2 * a.itemSize); a.needsUpdate = true; }
    U.uCentro.value.set(cx, cz); U.uScala.value = 2 / lato; U.uPunto.value = punto;
    acqua.uniformi.uScie.value.set(cx - lato / 2, cz - lato / 2, 1 / lato, 1 / LATO); acqua.uniformi.uScieRilievo.value = ALTEZZA / punto;
    // si disegna la mappa: nera dove non c'è scia. Le ombre non si toccano.
    const eraBersaglio = renderer.getRenderTarget(), eraAlfa = renderer.getClearAlpha(), eraXr = renderer.xr.enabled, eraAuto = renderer.shadowMap.autoUpdate, eraDaRifare = renderer.shadowMap.needsUpdate, eraPulisce = renderer.autoClear;
    renderer.getClearColor(coloreEra);
    renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(bersaglio); renderer.setClearColor(0x000000, 0);
    renderer.render(scena, dallAlto);
    renderer.setRenderTarget(eraBersaglio); renderer.setClearColor(coloreEra, eraAlfa);
    renderer.xr.enabled = eraXr; renderer.shadowMap.autoUpdate = eraAuto; renderer.shadowMap.needsUpdate = eraDaRifare; renderer.autoClear = eraPulisce;
    sporca = posto > 0;
  }

  function butta() { acqua.usaScie(null); bersaglio.dispose(); geo.dispose(); materiale.dispose(); tracce.clear(); }

  return { aggiorna, butta, bersaglio, tracce, get tempo() { return tempo; } };
}
