// La folla in tre dimensioni: attorno a chi guarda (l'occhio, non il punto guardato) le persone più vicine diventano corpi veri che camminano,
// parlano e stanno seduti; tutte le altre restano le sagome di persone.js, che sono ritratti degli stessi avatar: il passante k è lo stesso da
// lontano e da vicino. Gli avatar sono quelli di Microsoft Rocketbox (licenza MIT, public/modelli/persone/LICENZA.txt), alleggeriti da
// tools/persone-3d: 22 ossa, un'immagine sola, e le animazioni in un file unico che vale per tutti (animazioni.bin).
// Dentro il raggio TUTTI sono corpi, fuori tutti sagome: se i corpi non bastano il raggio si stringe finché bastano. Chi passa il confine si
// scambia in meno di mezzo secondo: la sagoma sfuma a retino e il corpo sfuma al contrario con lo stesso retino (persone.js): né doppioni né buchi.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Oggetti } from './oggetti.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RETINO } from './persone.js';

const CARTELLA = '/venezia-3d/modelli/persone/';
const RAGGIO = 40;          // oltre questa distanza dall'occhio restano le sagome
const MARGINE = 1.5;        // chi è diventato corpo torna sagoma solo quando è uscito dal raggio di tanto: sul confine non si cambia di continuo
const TEMPO = 0.4;          // secondi in cui la sagoma lascia il posto al corpo, e viceversa
const RISERVA = 8;          // corpi in più, per chi sta ancora sfumando via mentre altri entrano
const AVANTI_SEDIA = 0.05;  // la sedia sta 5 cm più avanti del bacino di chi ci siede (come nei ritratti: tools/persone-3d/converti.py)
const CAMMINA = 0, FERMO = 1, SEDUTO = 2;
// Che cosa fa chi sta fermo: il numero lo dà l'operaio (operaio-vita.js, vie.azioni), 0 = lo si decide qui. Il nome è quello della clip.
const AZIONI = [null, 'fotografa', 'guarda', 'saluta', 'indica', 'telefona', 'scrive', 'cuffie', 'trolley', 'borsa', 'ombrello', 'ascolta', 'attesa', 'parla'];
const OGGETTO = { fotografa: 'macchina', telefona: 'telefono', scrive: 'telefono', cuffie: 'cuffie', trolley: 'trolley', borsa: 'borsa', ombrello: 'ombrello' }; // che cosa tiene (oggetti.js)
const A_TRATTI = { saluta: ['attesa', 5, 8], fotografa: ['guarda', 3, 6], indica: ['parla', 2, 5] }; // il gesto si fa una volta, poi una pausa (clip, secondi, secondi in più a sorte)
const BRACCIO = { S: [6, 7, 8, 9], D: [10, 11, 12, 13] }, TESTA = 5; // le ossa del braccio sinistro e destro (clavicola, braccio, avambraccio, mano)
const MANO = { trolley: { f: 'D', m: 'S' }, borsa: { f: 'D', m: 'S' } }; // la mano che tiene l'oggetto dove le braccia pendono tutte e due (misurato sulle clip); altrove è la più alta
const PARTENZE = [[-1447, -851, 300], [-1560, -520, 280]]; // la stazione e piazzale Roma: lì attorno si vedono più trolley
const DI_FRONTE = 0;        // avatar, sagome, sedie e direzione di marcia hanno tutti il davanti verso +X

// animazioni.bin: lunghezza dell'intestazione (uint32), intestazione JSON, dati. Per ogni clip: p il bacino (3 float per quadro, metri, scheletro
// d'origine), s la prima vertebra rispetto al bacino (3 float), Q le rotazioni di ogni osso rispetto al padre (4 interi a 16 bit, x y z w).
// Nel file le rotazioni sono scritte con gli assi della scena (Y in alto) anche DENTRO ogni osso, mentre le ossa dei GLB tengono i loro assi
// d'origine (quelli di Blender, Z in alto): fra le due convenzioni c'è un quarto di giro attorno all'asse X dell'osso. Senza questa correzione
// il busto gira di un quarto da una parte e le gambe dall'altra (le loro ossa puntano in versi opposti): gambe avanti, busto e testa indietro.
// no = quante ossa (rotazioni: 4 numeri per osso per quadro); 0 = posizioni (3 numeri per quadro: la prima vertebra negli assi del bacino).
function assiOssa(a, no) {
  if (!no) { const b = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { b[i] = a[i]; b[i + 1] = -a[i + 2]; b[i + 2] = a[i + 1]; } return b; }
  const b = new Float32Array(a.length), passo = no * 4;
  for (let i = 0; i < a.length; i += 4) { const x = a[i], y = a[i + 1], z = a[i + 2], w = a[i + 3];
    if (i % passo === 0) { b[i] = x - w; b[i + 1] = y - z; b[i + 2] = y + z; b[i + 3] = w + x; } /* il bacino: rotazione nel mondo, corretta a destra */
    else { b[i] = x; b[i + 1] = -z; b[i + 2] = y; b[i + 3] = w; } }                              /* le altre: rispetto al padre, cambiano solo gli assi */
  return b;
}
function leggiAnimazioni(buf) {
  const n = new DataView(buf).getUint32(0, true), testa = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, no = testa.ossa.length, clip = {};
  for (const [nome, c] of Object.entries(testa.clip)) clip[nome] = { nome, fps: c.fps, quadri: c.quadri, durata: c.durata, passo: c.passo ?? 0, velocita: c.velocita ?? 0,
    P: new Float32Array(buf, base + c.p, c.quadri * 3), S: assiOssa(new Float32Array(buf, base + c.s, c.quadri * 3), 0), Q: assiOssa(new Int16Array(buf, base + c.q, c.quadri * no * 4), no) };
  return { ossa: testa.ossa, padri: testa.padri, clip };
}

// Dove stanno le orecchie e la cima della testa, negli assi dell'osso della testa: servono a posare le cuffie. Si misura sui vertici
// che seguono quell'osso (i più laterali sono le orecchie), nella posa di riposo; il modello guarda +X, Y in alto.
function misuraTesta(geo, inversa) {
  const P = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight; let z0 = 9, z1 = -9, y1 = -9; const suoi = [];
  for (let i = 0; i < P.count; i++) if (si.getX(i) === TESTA && sw.getX(i) >= 0.9) { suoi.push(i); const z = P.getZ(i), y = P.getY(i); if (z < z0) z0 = z; if (z > z1) z1 = z; if (y > y1) y1 = y; }
  if (suoi.length < 20) return null;
  const zc = (z0 + z1) / 2, r = (z1 - z0) / 2; let x = 0, y = 0, n = 0; for (const i of suoi) if (Math.abs(P.getZ(i) - zc) > r * 0.85) { x += P.getX(i); y += P.getY(i); n++; }
  x /= n; y /= n; const giro = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(); inversa.decompose(p, giro, sc);
  return { m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, zc).applyMatrix4(inversa), giro, new THREE.Vector3(r, (y1 - y) / 1.03, r)) };
}

// Tutto ciò che serve a vestire un corpo: le animazioni e, per ogni avatar, maglia, materiale e scheletro a riposo nell'ordine delle ossa delle clip.
// nomi: quali avatar e in che ordine (i nomi dei file senza .glb); senza, tutti quelli dell'elenco.
export async function caricaCorredo({ anisotropia = 4, nomi = null } = {}) {
  const [indice, buf] = await Promise.all([fetch(CARTELLA + 'indice.json').then(r => r.json()), fetch(CARTELLA + 'animazioni.bin').then(r => r.arrayBuffer())]);
  const anim = leggiAnimazioni(buf), carica = new GLTFLoader(), voci = (nomi ?? indice.avatar.map(a => a.file.slice(0, -4))).map(n => indice.avatar.find(a => a.file === n + '.glb'));
  if (voci.some(v => !v)) throw new Error('folla3d: nell\'elenco manca un avatar');
  const avatar = await Promise.all(voci.map(async voce => {
    const gltf = await carica.loadAsync(CARTELLA + voce.file); let m = null; gltf.scene.traverse(o => { if (o.isSkinnedMesh) m = o; });
    const ossa = m.skeleton.bones, ordine = ossa.map(o => anim.ossa.indexOf(o.name)), geo = m.geometry, si = geo.attributes.skinIndex;
    if (ossa.length !== anim.ossa.length || ordine.includes(-1)) throw new Error('folla3d: scheletro inatteso in ' + voce.file);
    for (let k = 0; k < si.array.length; k++) si.array[k] = ordine[si.array[k]]; // i pesi puntano alle ossa nell'ordine delle clip: così lo scheletro è uno per tutti
    const inverse = [], posto = []; ordine.forEach((k, j) => { inverse[k] = m.skeleton.boneInverses[j].clone(); posto[k] = ossa[j].position.clone(); });
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3);
    const mappa = m.material.map; mappa.anisotropy = Math.min(4, anisotropia);
    return { ...voce, donna: voce.sesso === 'f', geo, mappa, inverse, posto, testa: misuraTesta(geo, inverse[TESTA]) };
  }));
  return { anim, avatar };
}

// Un corpo: 22 ossa e una maglia che cambia vestito (avatar) senza rifare niente. Lo si posa a mano, clip e istante: niente miscelatori.
// sfumato: col retino della dissolvenza (nella scena); uVia va da 0 (non c'è ancora, c'è la sagoma) a 1 (c'è tutto).
export class Corpo {
  constructor(corredo, { sfumato = false } = {}) {
    const a = corredo.anim; this.corredo = corredo; this.chi = null; this.av = null; this.quale = -1; this.ang = 0; this.fase = 0; this.dPrima = 0; this.passo = null; this.conSedia = false;
    this.uVia = { value: 1 }; this.materiale = new THREE.MeshStandardMaterial({ map: corredo.avatar[0].mappa, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
    if (sfumato) { this.materiale.onBeforeCompile = sh => { sh.uniforms.uVia = this.uVia;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uVia;\n${RETINO}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uVia <= retinoFolla(gl_FragCoord.xy)) discard;'); };
      this.materiale.customProgramCacheKey = () => 'folla3d'; }
    this.ossa = a.ossa.map(nome => { const o = new THREE.Bone(); o.name = nome; return o; });
    a.padri.forEach((p, k) => { if (p >= 0) this.ossa[p].add(this.ossa[k]); });
    this.scheletro = new THREE.Skeleton(this.ossa, this.ossa.map(() => new THREE.Matrix4()));
    const m = this.mesh = new THREE.SkinnedMesh(corredo.avatar[0].geo, this.materiale);
    m.add(this.ossa[0]); m.bind(this.scheletro, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3);
  }
  veste(quale) { // cambia avatar: maglia, immagine, ossa a riposo
    if (quale === this.quale) return; const av = this.av = this.corredo.avatar[quale]; this.quale = quale;
    this.mesh.geometry = av.geo; this.materiale.map = av.mappa; this.scheletro.boneInverses = av.inverse;
    for (let k = 0; k < this.ossa.length; k++) this.ossa[k].position.copy(av.posto[k]);
  }
  clip(nome) { return this.corredo.anim.clip[nome + (this.av.donna ? '_f' : '_m')]; }
  // la clip c all'istante t (secondi): gira in tondo, fra un quadro e l'altro si mescola. peso < 1: si mescola alla posa che il corpo ha già;
  // solo: l'elenco delle ossa da posare (un braccio), le altre restano come sono
  posa(c, t, peso = 1, solo = null) {
    const n = c.quadri, f = ((t * c.fps) % n + n) % n, k0 = Math.floor(f) % n, k1 = (k0 + 1) % n, b = f - Math.floor(f), a = 1 - b, s = this.av.scala, O = this.ossa, no = O.length, Q = c.Q, P = c.P, S = c.S, tutto = peso >= 1;
    if (!solo) { const i = k0 * 3, j = k1 * 3;
      if (tutto) { O[0].position.set((P[i] * a + P[j] * b) * s, (P[i + 1] * a + P[j + 1] * b) * s, (P[i + 2] * a + P[j + 2] * b) * s); O[1].position.set((S[i] * a + S[j] * b) * s, (S[i + 1] * a + S[j + 1] * b) * s, (S[i + 2] * a + S[j + 2] * b) * s); }
      else { const p0 = O[0].position, p1 = O[1].position, r = 1 - peso;
        p0.set(p0.x * r + (P[i] * a + P[j] * b) * s * peso, p0.y * r + (P[i + 1] * a + P[j + 1] * b) * s * peso, p0.z * r + (P[i + 2] * a + P[j + 2] * b) * s * peso);
        p1.set(p1.x * r + (S[i] * a + S[j] * b) * s * peso, p1.y * r + (S[i + 1] * a + S[j + 1] * b) * s * peso, p1.z * r + (S[i + 2] * a + S[j + 2] * b) * s * peso); } }
    const i0 = k0 * no * 4, j0 = k1 * no * 4, quante = solo ? solo.length : no;
    for (let q = 0; q < quante; q++) { const k = solo ? solo[q] : q, i = i0 + k * 4, j = j0 + k * 4;
      const x0 = Q[i], y0 = Q[i + 1], z0 = Q[i + 2], w0 = Q[i + 3], x1 = Q[j], y1 = Q[j + 1], z1 = Q[j + 2], w1 = Q[j + 3], bb = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -b : b;
      let x = x0 * a + x1 * bb, y = y0 * a + y1 * bb, z = z0 * a + z1 * bb, w = w0 * a + w1 * bb, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l;
      if (!tutto) { const g = O[k].quaternion, v = g.x * x + g.y * y + g.z * z + g.w * w < 0 ? -peso : peso, r = 1 - peso; x = g.x * r + x * v; y = g.y * r + y * v; z = g.z * r + z * v; w = g.w * r + w * v; l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l; }
      O[k].quaternion.set(x, y, z, w);
    }
  }
}

// La sedia dei locali, uguale a quella degli ombrelloni di vita.js; rivolta verso +X, col piano AVANTI_SEDIA più avanti dell'origine.
export function geoSedia() {
  const scatola = (lx, ly, lz, x, y, z, hex) => { const g = new THREE.BoxGeometry(lx, ly, lz).translate(x + AVANTI_SEDIA, y, z).toNonIndexed(), c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const FERRO = '#2a2c2b', PAGLIA = '#b49562';
  return mergeGeometries([scatola(0.4, 0.035, 0.4, 0, 0.45, 0, PAGLIA), scatola(0.03, 0.44, 0.03, 0.18, 0.22, 0.18, FERRO), scatola(0.03, 0.44, 0.03, 0.18, 0.22, -0.18, FERRO),
    scatola(0.03, 0.88, 0.03, -0.185, 0.44, 0.18, FERRO), scatola(0.03, 0.88, 0.03, -0.185, 0.44, -0.18, FERRO), scatola(0.025, 0.2, 0.36, -0.185, 0.76, 0, PAGLIA)]);
}

const casuale = k => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// quanto la sagoma se n'è andata, scritto nel blu della sua istanza accanto allo specchio (vedi persone.js)
function scrivi(maglia, k, via) { const c = maglia.instanceColor.array, o = k * 3 + 2, b = Math.fround((c[o] >= 0.5 ? 0.5 : 0) + 0.45 * via); if (c[o] !== b) { c[o] = b; maglia.instanceColor.needsUpdate = true; } }

class Folla {
  constructor({ scene, quota, vita, tessere, corredo, massimo, diPersona, diSeduto, renderer = null }) {
    this.renderer = renderer; this.daScaldare = renderer ? corredo.avatar.map(a => a.mappa) : []; // le immagini degli avatar vanno alla scheda grafica una per quadro, prima che servano: niente scatti al primo arrivo
    this.quota = quota; this.vita = vita; this.tessere = tessere; this.corredo = corredo; this.massimo = massimo; this.diPersona = diPersona; this.diSeduto = diSeduto;
    this.gruppo = new THREE.Group(); this.gruppo.name = 'folla3d'; scene.add(this.gruppo);
    this.corpi = []; this.liberi = []; for (let k = 0; k < massimo + RISERVA; k++) { const c = new Corpo(corredo, { sfumato: true }); this.corpi.push(c); this.liberi.push(c); this.gruppo.add(c.mesh); }
    // le sedie di chi siede: nelle sagome la sedia è nel ritratto, qui è un modello a istanze
    this.sedie = new THREE.InstancedMesh(geoSedia(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), massimo + RISERVA);
    this.sedie.count = 0; this.sedie.frustumCulled = false; this.sedie.castShadow = this.sedie.receiveShadow = true; this.sedie.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.gruppo.add(this.sedie);
    this.vicini = []; this.D = new Float32Array(256); this.liste = new WeakMap(); this.giro = 0; this.tempo = 0; this.raggio = 0; this.quanti = 0; this.avviso = false; this.sedieDaRifare = false;
    this.F = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.palla = new THREE.Sphere(new THREE.Vector3(), 4); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0);
    this.oggetti = new Oggetti(this.gruppo, massimo + RISERVA); this.mani = new Map(); this.pioggia = false; this.tPioggia = 0;
    this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.C = new THREE.Vector3(); this.D3 = new THREE.Vector3(); this.E = new THREE.Vector3(); this.X = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.Q2 = new THREE.Quaternion(); this.Q3 = new THREE.Quaternion();
  }

  // chi sta fermo in una tessera, letto dalle istanze delle sagome (posto, giro, statura, soggetto): una volta sola per tessera
  ferme(g) {
    let l = this.liste.get(g); if (l) return l;
    const u = g.userData, leggi = (m, tipo, quanti, di) => { const out = []; if (!m?.instanceColor) return out; const a = m.instanceMatrix.array, c = m.instanceColor.array;
      for (let k = 0, tutti = m.instanceMatrix.count; k < tutti; k++) { const o = k * 16, chi = di[Math.min(quanti - 1, Math.floor(c[k * 3] * quanti))]; if (chi === undefined) continue; // tutti, anche quelli che di sera vita.js non disegna (m.count si accorcia)
        out.push({ tipo, x: a[o + 12], y: a[o + 13], z: a[o + 14], ang: Math.atan2(-a[o + 2], a[o]), scala: Math.hypot(a[o], a[o + 2]), chi, seme: casuale(k + a[o + 12] * 7.3 + a[o + 14] * 3.1), clip: 'attesa', az: m.userData.azioni?.[k] ?? 0, ombrello: false, corpo: null, d: 0, giro: 0, dentro: false, via: 0, maglia: m, k, a: null }); }
      return out; };
    l = { gente: leggi(u.gente, FERMO, this.vita.fp.quanti, this.diPersona), seduti: this.diSeduto ? leggi(u.seduti, SEDUTO, this.vita.fs.quanti, this.diSeduto) : [] };
    // chi ha qualcuno accanto parla o ascolta, gli altri aspettano
    // ma prima viene ciò che ha deciso l'operaio (chi fotografa, la guida, chi aspetta col trolley), e chi è solo fa qualcosa di suo
    l.gente.forEach((p, k) => { const sorte = casuale(p.seme * 91.7 + 3.3);
      if (p.az) p.clip = AZIONI[p.az] ?? 'attesa';
      else if (l.gente.some(q => q !== p && Math.abs(q.x - p.x) < 1.8 && Math.abs(q.z - p.z) < 1.8)) p.clip = k % 2 ? 'ascolta' : 'parla';
      else if (PARTENZE.some(s => Math.hypot(p.x - s[0], p.z - s[1]) < s[2]) && sorte < 0.6) p.clip = sorte < 0.42 ? 'trolley' : 'borsa';
      else p.clip = sorte < 0.26 ? 'attesa' : sorte < 0.42 ? 'guarda' : sorte < 0.57 ? 'scrive' : sorte < 0.68 ? 'telefona' : sorte < 0.76 ? 'cuffie' : sorte < 0.88 ? 'borsa' : 'attesa';
      p.ombrello = casuale(p.seme * 17.3 + 0.7) < 0.45 && ['attesa', 'guarda', 'ascolta', 'parla', 'borsa', 'cuffie'].includes(p.clip) && p.az !== 12; }); // col brutto tempo quasi metà apre l'ombrello
    // chi siede guarda il suo tavolino: sotto ogni ombrellone ce ne sono due, a 85 cm dal palo
    const om = u.ombrelloni?.instanceMatrix.array ?? [], quantiOm = u.ombrelloni?.count ?? 0;
    for (const p of l.seduti) { let meglio = 1.2; p.clip = p.seme < 0.5 ? 'seduto' : 'seduto2';
      for (let k = 0; k < quantiOm; k++) { const o = k * 16; if (Math.abs(om[o + 12] - p.x) > 3 || Math.abs(om[o + 14] - p.z) > 3) continue;
        for (const lato of [0.85, -0.85]) { const tx = om[o + 12] + om[o] * lato, tz = om[o + 14] + om[o + 2] * lato, d = Math.hypot(tx - p.x, tz - p.z); if (d < meglio) { meglio = d; p.ang = Math.atan2(p.z - tz, tx - p.x); } } } }
    this.liste.set(g, l); return l;
  }

  prende(c, p) {
    c.chi = p; p.corpo = c; p.via = 0; c.veste(p.chi); c.mesh.scale.setScalar(p.scala); c.ang = p.ang; c.fase = p.seme; c.dPrima = p.a ? p.a.d : 0; c.conSedia = false; c.nome = null;
    c.mesh.position.set(p.x, p.y, p.z); c.mesh.rotation.y = p.ang + DI_FRONTE;
    if (p.tipo === CAMMINA) { // fra il passo normale e quello lento, quello che ha la velocità più vicina alla sua
      const v = Math.abs(p.a.v) / (c.av.scala * p.scala), a = c.clip('cammina'), b = c.clip('lento'); c.passo = b && Math.abs(b.velocita - v) < Math.abs(a.velocita - v) ? b : a;
    } else { c.nome = c.clip(p.clip) ? p.clip : 'attesa'; c.passo = c.clip(c.nome); }
  }
  lascia(c) { // il corpo torna libero e la sagoma torna intera
    const p = c.chi; if (!p) return; if (c.conSedia) this.sedieDaRifare = true;
    p.via = 0; p.dentro = false; p.corpo = null; if (p.maglia) scrivi(p.maglia, p.k, 0);
    c.chi = null; c.conSedia = false; c.mesh.visible = false; this.liberi.push(c);
  }
  libero(r) { // un corpo da dare: se sono finiti, il più sfumato fra quelli che se ne stanno andando, o il più lontano fra quelli sul margine
    let c = this.liberi.pop(); if (c) return c; let meno = 2, lontano = r;
    for (const altro of this.corpi) if (!altro.chi.dentro && altro.chi.via < meno) { meno = altro.chi.via; c = altro; }
    if (!c) for (const altro of this.corpi) if (altro.chi.d > lontano) { lontano = altro.chi.d; c = altro; }
    if (!c) return null; this.lascia(c); return this.liberi.pop();
  }
  spegni() { if (this.quanti) { for (const c of this.corpi) this.lascia(c); this.sedie.count = 0; this.sedieDaRifare = false; this.oggetti.inizia(); this.oggetti.chiudi(); } this.raggio = this.quanti = 0; }

  // Con quale mano: quella scritta in MANO, altrimenti la più alta lungo la clip. Si misura una volta per clip, su questo corpo, e si segna
  // anche l'istante in cui quella mano è più in alto (cl.tAlto: il telefono all'orecchio), per chi il gesto lo tiene fermo mentre cammina
  mano(c, cl, nome) {
    let m = this.mani.get(cl); if (m) return m;
    const O = c.ossa, sin = O[BRACCIO.S[3]], des = O[BRACCIO.D[3]], prima = O.map(o => o.quaternion.clone()), p0 = O[0].position.clone(), p1 = O[1].position.clone(), hS = [], hD = []; let piu = 0;
    for (let k = 0; k < 16; k++) { c.posa(cl, cl.durata * (k + 0.5) / 16); c.mesh.updateMatrixWorld(true); hS.push(sin.matrixWorld.elements[13]); hD.push(des.matrixWorld.elements[13]); piu += hD[k] - hS[k]; }
    O.forEach((o, k) => o.quaternion.copy(prima[k])); O[0].position.copy(p0); O[1].position.copy(p1); /* la posa torna quella di prima */
    m = MANO[nome]?.[c.av.donna ? 'f' : 'm'] ?? (piu > 0 ? 'D' : 'S'); const h = m === 'D' ? hD : hS; let su = 0; for (let k = 1; k < 16; k++) if (h[k] > h[su]) su = k; cl.tAlto = cl.durata * (su + 0.5) / 16;
    this.mani.set(cl, m); return m;
  }
  // chi cammina tirandosi dietro il trolley tiene il braccio un po' indietro: il braccio gira attorno all'asse che va da un fianco all'altro
  tiraDietro(c, lato) {
    const o = c.ossa[BRACCIO[lato][1]]; c.mesh.updateMatrixWorld(true); o.parent.getWorldQuaternion(this.Q2);
    this.Q.setFromAxisAngle(this.Z.set(Math.sin(c.ang), 0, Math.cos(c.ang)), -0.5); this.Q3.copy(this.Q2).invert().multiply(this.Q).multiply(this.Q2); o.quaternion.premultiply(this.Q3);
  }
  // L'oggetto al suo posto, nel mondo, dopo la posa: il telefono nel palmo con lo schermo verso il viso, la macchina fotografica fra le mani,
  // le cuffie sulla testa, il trolley a terra sotto la mano (inclinato dietro a chi cammina), la borsa appesa, l'ombrello dritto
  daInMano(c, p, nome, cl, cammina) {
    const tipo = OGGETTO[nome], O = c.ossa, { A, B, C, D3, E, X, Z, Y, M, Q2, S } = this, sc = p.scala, seme = p.seme;
    if (tipo === 'cuffie') { const t = c.av.testa; if (!t) return; c.mesh.updateMatrixWorld(true); this.oggetti.metti('cuffie', M.multiplyMatrices(O[TESTA].matrixWorld, t.m), seme); return; }
    const lato = this.mano(c, cl, nome);
    c.mesh.updateMatrixWorld(true);
    const palmo = (l, in_) => { A.setFromMatrixPosition(O[BRACCIO[l][3]].matrixWorld); B.setFromMatrixPosition(O[BRACCIO[l][2]].matrixWorld); D3.subVectors(A, B).normalize(); return in_.copy(A).addScaledVector(D3, 0.085 * sc); };
    palmo(lato, C); const ux = Math.cos(c.ang), uz = -Math.sin(c.ang); // C il palmo, D3 il verso dell'avambraccio, (ux, uz) il davanti del corpo
    if (tipo === 'telefono') { E.setFromMatrixPosition(O[TESTA].matrixWorld); E.y += 0.09 * sc; Z.subVectors(E, C).normalize(); // lo schermo guarda la testa
      X.copy(D3).addScaledVector(Z, -D3.dot(Z)); if (X.lengthSq() < 0.01) X.set(0, 1, 0).addScaledVector(Z, -Z.y); X.normalize(); B.crossVectors(X, Z); // X qui è il lato lungo (l'asse Y del telefono), B il suo asse X
      M.makeBasis(B, X, Z); M.scale(S.set(sc, sc, sc)); M.setPosition(C.x + Z.x * 0.014, C.y + Z.y * 0.014, C.z + Z.z * 0.014); }
    else if (tipo === 'macchina') { const altra = lato === 'S' ? 'D' : 'S'; E.copy(C); palmo(altra, C); if (C.distanceTo(E) < 0.3 * sc) C.add(E).multiplyScalar(0.5); else C.copy(E); // fra le due mani, se sono vicine
      X.set(ux, 0, uz); Z.set(-uz, 0, ux); M.makeBasis(X, Y, Z); M.scale(S.set(sc, sc, sc)); M.setPosition(C.x + ux * 0.035, C.y + 0.01, C.z + uz * 0.035); }
    else { Q2.setFromAxisAngle(Y, c.ang); let s = sc;
      if (tipo === 'trolley') { const h = Math.max(0.5, C.y - p.y); let t = 0;
        if (cammina) { t = Math.acos(Math.min(1, h / sc)); t = Math.acos(Math.max(0.3, Math.min(1, h / sc - 0.08 * Math.sin(t)))); const dietro = (-0.08 * Math.cos(t) + Math.sin(t)) * sc; // inclinato: la maniglia arriva alla mano, le ruote stanno dietro
          Q2.multiply(this.Q.setFromAxisAngle(Z.set(0, 0, 1), -t)); C.set(C.x - ux * dietro, p.y + 0.12 * Math.sin(t), C.z - uz * dietro); }
        else { s = Math.min(1.12 * sc, h); C.set(C.x + ux * 0.08 * s, p.y, C.z + uz * 0.08 * s); } }
      else if (tipo === 'borsa') C.y -= 0.03 * sc;
      M.compose(C, Q2, S.set(s, s, s)); }
    this.oggetti.metti(tipo, M, seme);
  }

  // a ogni quadro, DOPO vita.aggiorna. attivo: falso quando la vita in strada è ferma (si guarda da troppo lontano)
  aggiorna(dt, camera, attivo = true) {
    const { vita, quota, massimo } = this, cx = camera.position.x, cz = camera.position.z, alto = Math.max(0, camera.position.y - quota(cx, cz) - 1.6);
    const rMax = attivo && alto < RAGGIO ? Math.sqrt(RAGGIO * RAGGIO - alto * alto) : 0;
    if (rMax <= 0) { this.spegni(); return; }
    if (vita.gente.count && !vita.passanti) { if (!this.avviso) { this.avviso = true; console.warn('folla3d: vita.js non dice chi sono i passanti disegnati (vita.passanti): restano le sagome'); } this.spegni(); return; }
    this.tempo += dt; const giro = ++this.giro, C = this.vicini, lim = rMax + MARGINE, lim2 = lim * lim; let n = 0;
    // chi cammina: gli stessi passanti che vita.js ha appena disegnato come sagome, nello stesso ordine delle istanze
    const pas = vita.passanti, im = vita.gente.instanceMatrix.array, quantiP = pas ? Math.min(vita.gente.count, pas.length) : 0, nt = vita.fp.tinte.length, nq = vita.fp.quanti;
    for (let k = 0; k < quantiP; k++) { const a = pas[k], dx = a.x - cx, dz = a.z - cz, d2 = dx * dx + dz * dz; if (d2 > lim2) continue;
      const chi = this.diPersona[a.colore % nt % nq]; if (chi === undefined) continue;
      const p = a.folla ??= { tipo: CAMMINA, x: 0, y: 0, z: 0, ang: 0, scala: 1, chi, seme: casuale(a.colore + a.da * 0.37), clip: 'cammina', porta: null, ombrello: false, corpo: null, d: 0, giro: 0, dentro: false, via: 0, maglia: null, k: 0, a };
      if (p.porta === null) { const sorte = casuale(p.seme * 53.9 + 1.7), parte = PARTENZE.some(s => Math.hypot(a.x - s[0], a.z - s[1]) < s[2]); // una volta per tutte
        p.porta = parte && sorte < 0.3 ? 'trolley' : sorte < 0.035 ? 'trolley' : sorte < 0.1 ? 'telefona' : sorte < 0.15 ? 'scrive' : sorte < 0.23 ? 'cuffie' : sorte < 0.36 ? 'borsa' : ''; p.ombrello = casuale(p.seme * 17.3 + 0.7) < 0.45; }
      const o = k * 16; p.x = a.x; p.z = a.z; p.y = quota(a.x, a.z); p.ang = Math.atan2(-im[o + 2], im[o]); p.scala = im[o + 5]; p.k = k; p.d = Math.sqrt(d2); p.giro = giro; C[n++] = p; }
    // chi sta fermo e chi siede, nelle tessere attorno
    const mezzo = this.tessere.lato / 2 + lim;
    for (const t of this.tessere.mappa.values()) { if (t.stato !== 'pronta' || !t.ferme || !t.gruppo?.visible || Math.abs(t.cx - cx) > mezzo || Math.abs(t.cz - cz) > mezzo) continue;
      const l = this.ferme(t.ferme), u = t.ferme.userData;
      for (let quale = 0; quale < 2; quale++) { const lista = quale ? l.seduti : l.gente; if (!(quale ? u.seduti : u.gente)?.visible) continue;
        for (let k = 0; k < lista.length; k++) { const p = lista[k], dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 > lim2 || p.k >= p.maglia.count) continue; p.d = Math.sqrt(d2); p.giro = giro; C[n++] = p; } } } // chi di sera non c'è (la sagoma non è disegnata) non prende corpo
    // il raggio: chi è dentro deve avere un corpo; se sono troppi si stringe fino al più lontano che ci sta
    let r = rMax;
    if (n > massimo) { if (this.D.length < n) this.D = new Float32Array(n * 2); const D = this.D; for (let k = 0; k < n; k++) D[k] = C[k].d; D.fill(Infinity, n); D.sort(); r = Math.min(rMax, Math.max(0, D[massimo] - 0.05)); }
    this.raggio = r;
    for (let k = 0; k < n; k++) { const p = C[k]; if (p.d < r) p.dentro = true; else if (p.d > r + MARGINE) p.dentro = false;
      if (p.d < r && !p.corpo) { const c = this.libero(r); if (c) this.prende(c, p); } }
    // i corpi: la dissolvenza, il passo, la posa
    camera.updateMatrixWorld(); this.F.setFromProjectionMatrix(this.M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const gira = Math.min(1, dt * 8), sfuma = dt / TEMPO, palla = this.palla, gente = vita.gente; let quanti = 0;
    if ((this.tPioggia -= dt) < 0) { this.tPioggia = 0.7; this.pioggia = ['nebbia-btn', 'acqua-alta-btn'].some(id => document.getElementById(id)?.getAttribute('aria-pressed') === 'true'); } // con la nebbia o l'acqua alta si aprono gli ombrelli
    const pioggia = this.pioggia; this.oggetti.inizia(); if (this.daScaldare.length) this.renderer.initTexture(this.daScaldare.pop());
    for (const c of this.corpi) { const p = c.chi; if (!p) continue; const m = c.mesh;
      if (p.giro !== giro) { this.lascia(c); continue; } // non è più in scena: la tessera è stata tolta, il passante è uscito
      p.via = p.dentro ? Math.min(1, p.via + sfuma) : Math.max(0, p.via - sfuma);
      if (p.via <= 0 && !p.dentro) { if (p.tipo === CAMMINA) scrivi(gente, p.k, 0); this.lascia(c); continue; }
      scrivi(p.tipo === CAMMINA ? gente : p.maglia, p.k, p.via); c.uVia.value = p.via; quanti++;
      m.castShadow = p.via > 0.5; // prima di metà strada l'ombra è ancora quella della sagoma
      if (p.tipo === SEDUTO && c.conSedia !== p.via > 0.5) { c.conSedia = p.via > 0.5; this.sedieDaRifare = true; }
      if (p.tipo === CAMMINA) { // il passo segue la strada fatta: i piedi non scivolano
        const fatta = Math.abs(p.a.d - c.dPrima); c.dPrima = p.a.d; if (fatta < 1) c.fase += fatta / (c.passo.passo * c.av.scala * p.scala);
        let da = p.ang - c.ang; da -= Math.round(da / 6.2832) * 6.2832; c.ang += da * gira; m.position.set(p.x, p.y, p.z); m.rotation.y = c.ang + DI_FRONTE; if (m.scale.x !== p.scala) m.scale.setScalar(p.scala); }
      palla.center.set(p.x, p.y + 0.9, p.z); m.visible = this.F.intersectsSphere(palla); if (!m.visible) continue;
      let tiene = null, clipT = null; // che cosa tiene in mano, e la clip che dice come
      if (p.tipo === CAMMINA) { c.posa(c.passo, c.fase * c.passo.durata); // sul passo, il braccio che porta qualcosa prende la posa di chi lo porta da fermo
        const porta = pioggia && p.ombrello ? 'ombrello' : p.porta, cl = porta ? c.clip(porta) : null;
        if (cl) { tiene = porta; clipT = cl;
          if (porta !== 'cuffie') { const lato = this.mano(c, cl, porta); c.posa(cl, porta === 'telefona' ? cl.tAlto : this.tempo + p.seme * cl.durata, 1, BRACCIO[lato]); if (porta === 'trolley') this.tiraDietro(c, lato); } } }
      else if (p.tipo === FERMO) { const vuole = pioggia && p.ombrello ? 'ombrello' : p.clip; if (c.nome !== vuole && c.clip(vuole)) { c.nome = vuole; c.passo = c.clip(vuole); }
        const tr = A_TRATTI[c.nome];
        if (tr) { const pausa = c.clip(tr[0]) ?? c.clip('attesa'), dg = c.passo.durata, T = dg + tr[1] + p.seme * tr[2], f = (this.tempo + p.seme * 37) % T; // il gesto, poi la pausa
          c.posa(pausa, this.tempo + p.seme * pausa.durata); if (f < dg) c.posa(c.passo, f, Math.min(1, f / 0.45, (dg - f) / 0.45)); }
        else c.posa(c.passo, this.tempo + p.seme * c.passo.durata);
        if (OGGETTO[c.nome]) { tiene = c.nome; clipT = c.passo; } }
      else c.posa(c.passo, this.tempo + p.seme * c.passo.durata);
      if (tiene && p.via > 0.5) this.daInMano(c, p, tiene, clipT, p.tipo === CAMMINA); }
    this.oggetti.chiudi();
    this.quanti = quanti;
    if (this.sedieDaRifare) { this.sedieDaRifare = false; let k = 0; const { M, P, Q, S, Y } = this;
      for (const c of this.corpi) { const p = c.chi; if (!p || !c.conSedia) continue; P.set(p.x, p.y, p.z); Q.setFromAxisAngle(Y, p.ang); S.setScalar(p.scala); this.sedie.setMatrixAt(k++, M.compose(P, Q, S)); }
      this.sedie.count = k; this.sedie.instanceMatrix.needsUpdate = true; }
  }
}

// Carica gli avatar e prepara i corpi. Torna null (e restano le sagome) sul telefono, con ?folla=no, se le sagome non sono quelle ricavate
// dagli avatar (public/tex/persone3d) o se i modelli non si caricano. massimo: quanti corpi al più (28 sul computer, 36 col profilo alto).
export async function caricaFolla3D({ scene, quota, qualita, uniformi = null, anisotropia = 4, vita, tessere, massimo = null, renderer = null }) {
  const par = new URLSearchParams(location.search), nomi = vita?.fp?.dati?.avatar;
  if (qualita?.nome === 'telefono' || par.get('folla') === 'no' || !nomi?.length || !vita.gente) return null;
  const quanti = Math.max(1, Math.min(64, Math.round(+(par.get('corpi') ?? massimo ?? qualita?.corpi ?? (qualita?.nome === 'alta' ? 36 : 28)))));
  try {
    const seduti = vita.fs?.dati?.avatar ?? null, tutti = [...new Set([...nomi, ...(seduti ?? [])])];
    const corredo = await caricaCorredo({ anisotropia, nomi: tutti });
    return new Folla({ scene, quota, vita, tessere, corredo, massimo: quanti, diPersona: nomi.map(n => tutti.indexOf(n)), diSeduto: seduti && seduti.map(n => tutti.indexOf(n)), renderer });
  } catch (e) { console.warn('folla3d: i corpi non si caricano, restano le sagome.', e); return null; }
}
