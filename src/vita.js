// La vita di Venezia: barche ormeggiate e in navigazione, persone a piedi e sedute, lampioni, ombrelloni dei locali.
// (Il motore sa muovere anche auto, autobus e due ruote: qui l'operaio non ne manda.)
// Tutto a istanze: un solo modello per genere, ripetuto dalla scheda grafica.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buco, preparaAuto } from './modelli.js';
import { sceltaAuto } from './auto.js';
import { Cose } from './panni.js';
import { Gabbiani } from './gabbiani.js';

const tinta = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const scatola = (lx, ly, lz, x, y, z, hex) => tinta(new THREE.BoxGeometry(lx, ly, lz).translate(x, y, z), hex);
const BIANCO = '#ffffff'; // le parti bianche prendono il colore dell'istanza, le altre tengono il proprio

function geoAuto() { // il muso verso +X
  const sotto = new THREE.BoxGeometry(4.05, 0.62, 1.7).translate(0, 0.58, 0), sopra = new THREE.BoxGeometry(2.15, 0.5, 1.52).translate(-0.18, 1.14, 0);
  const p = sopra.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.2) { p.setX(i, -0.18 + (p.getX(i) + 0.18) * 0.74); p.setZ(i, p.getZ(i) * 0.86); }
  const q = sotto.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0.7 && Math.abs(q.getX(i)) > 1.5) q.setY(i, 0.8);
  sopra.computeVertexNormals(); sotto.computeVertexNormals();
  const ruota = (x, z) => tinta(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10).rotateX(Math.PI / 2).translate(x, 0.32, z), '#17181a');
  return mergeGeometries([tinta(sotto, BIANCO), tinta(sopra, '#1a2027'), ruota(1.28, 0.8), ruota(1.28, -0.8), ruota(-1.3, 0.8), ruota(-1.3, -0.8), scatola(0.06, 0.14, 1.3, 2.03, 0.62, 0, '#e9e4d2'), scatola(0.06, 0.12, 1.4, -2.03, 0.66, 0, '#7a1c16')]);
}
function geoAutoLontana() { // da lontano: due scatole
  return mergeGeometries([tinta(new THREE.BoxGeometry(4.05, 0.72, 1.7).translate(0, 0.6, 0), BIANCO), tinta(new THREE.BoxGeometry(1.9, 0.46, 1.45).translate(-0.18, 1.16, 0), '#1a2027')]);
}
// L'autobus fotografico: le cinque viste dell'atlante (fianchi, tetto, muso, coda) stese sulle facce di un parallelepipedo, il muso verso +X.
// Sotto la scocca, fra le ruote, le viste sono trasparenti: ci pensa la soglia sull'alfa.
function geoBusFoto(dati) {
  const [LU, LA, AL] = [dati.metri.lungo, dati.metri.largo, dati.metri.alto], [W, H] = dati.immagine, v = dati.viste, a = LU / 2, b = LA / 2;
  const pos = [], uv = [], nor = [], ind = [];
  // una faccia: i quattro angoli nell'ordine alto-sinistra, alto-destra, basso-destra, basso-sinistra come li vede chi guarda l'immagine
  const faccia = (r, q, n) => { const k = pos.length / 3, u0 = r.x / W, u1 = (r.x + r.w) / W, v1 = 1 - r.y / H, v0 = 1 - (r.y + r.h) / H;
    for (const c of q) pos.push(...c); uv.push(u0, v1, u1, v1, u1, v0, u0, v0); for (let i = 0; i < 4; i++) nor.push(...n); ind.push(k, k + 3, k + 2, k, k + 2, k + 1); };
  faccia(v.destro, [[-a, AL, b], [a, AL, b], [a, 0, b], [-a, 0, b]], [0, 0, 1]);       // fianco delle porte: muso a destra
  faccia(v.sinistro, [[a, AL, -b], [-a, AL, -b], [-a, 0, -b], [a, 0, -b]], [0, 0, -1]); // l'altro fianco: muso a sinistra
  faccia(v.tetto, [[a, AL, b], [-a, AL, b], [-a, AL, -b], [a, AL, -b]], [0, 1, 0]);     // dall'alto: muso a sinistra, fianco destro in alto
  faccia(v.fronte, [[a, AL, b], [a, AL, -b], [a, 0, -b], [a, 0, b]], [1, 0, 0]);
  faccia(v.dietro, [[-a, AL, -b], [-a, AL, b], [-a, 0, b], [-a, 0, -b]], [-1, 0, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
  return g;
}
function geoBus() { // un autobus di città, il muso verso +X: 12 metri per 2,55, alto 3
  const VETRO = '#1b2229', parti = [scatola(11.9, 1.12, 2.5, 0, 0.94, 0, BIANCO), scatola(11.86, 0.98, 2.46, 0, 1.98, 0, VETRO), scatola(11.9, 0.52, 2.5, 0, 2.72, 0, BIANCO), scatola(3.4, 0.2, 1.7, -2.4, 3.07, 0, '#d4d6d3'), scatola(11.9, 0.14, 2.52, 0, 0.44, 0, '#2b2e33'),
    scatola(0.06, 1.5, 2.3, 5.95, 1.9, 0, '#121820'), scatola(0.05, 0.3, 1.5, 5.97, 2.78, 0, '#f0b23a'), scatola(0.06, 0.16, 2.2, 5.96, 0.72, 0, '#e9e4d2'), scatola(0.06, 0.16, 2.2, -5.96, 0.72, 0, '#7a1c16'), scatola(0.05, 0.9, 2.1, -5.96, 2.0, 0, VETRO)];
  for (let x = -5.3; x <= 5.4; x += 1.52) parti.push(scatola(0.1, 0.98, 2.5, x, 1.98, 0, BIANCO)); // i montanti fra i finestrini
  for (const x of [3.3, -0.4, -3.9]) parti.push(scatola(1.25, 2.0, 0.04, x, 1.45, 1.24, '#2a3138')); // le porte, sul fianco destro
  const ruota = (x, z) => tinta(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 12).rotateX(Math.PI / 2).translate(x, 0.48, z), '#17181a');
  parti.push(ruota(3.6, 1.12), ruota(3.6, -1.12), ruota(-3.3, 1.12), ruota(-3.3, -1.12));
  return mergeGeometries(parti);
}
function geoPersona() { // rivolta verso +X, alta 1,72; «arto» dice al materiale quali vertici oscillano camminando: ±1 gambe, ±2 braccia
  const pezzo = (g, hex, arto = 0) => { const t = tinta(g, hex); t.setAttribute('arto', new THREE.BufferAttribute(new Float32Array(t.attributes.position.count).fill(arto), 1)); return t; };
  const PELLE = '#c99a7c', BRAGHE = '#2c3038', parti = [];
  for (const lato of [1, -1]) {
    parti.push(pezzo(new THREE.CapsuleGeometry(0.075, 0.74, 2, 6).translate(0, 0.45, 0.092 * lato), BRAGHE, lato));
    parti.push(pezzo(new THREE.BoxGeometry(0.25, 0.075, 0.095).translate(0.05, 0.04, 0.092 * lato), '#1b1b1c', lato));
    parti.push(pezzo(new THREE.CapsuleGeometry(0.048, 0.5, 2, 5).translate(0, 1.13, 0.225 * lato), BIANCO, 2 * lato));
    parti.push(pezzo(new THREE.IcosahedronGeometry(0.047, 0).translate(0, 0.8, 0.225 * lato), PELLE, 2 * lato));
  }
  parti.push(pezzo(new THREE.CapsuleGeometry(0.15, 0.34, 3, 8).scale(0.74, 1, 1.12).translate(0, 1.17, 0), BIANCO));
  parti.push(pezzo(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 6).translate(0, 1.5, 0), PELLE));
  parti.push(pezzo(new THREE.SphereGeometry(0.105, 9, 7).scale(1, 1.14, 0.93).translate(0.005, 1.62, 0), PELLE));
  parti.push(pezzo(new THREE.SphereGeometry(0.112, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 1.12, 0.95).rotateZ(0.32).translate(-0.012, 1.63, 0), '#3a2d25'));
  return mergeGeometries(parti);
}
function geoLampione() { // palo, braccio verso +X, lanterna
  const palo = tinta(new THREE.CylinderGeometry(0.04, 0.065, 4.3, 6).translate(0, 2.15, 0), '#2c322e'), braccio = scatola(0.7, 0.05, 0.05, 0.33, 4.25, 0, '#20221f');
  const lanterna = tinta(new THREE.CylinderGeometry(0.2, 0.11, 0.36, 6).translate(0.66, 3.98, 0), '#fff0c8'), cappello = tinta(new THREE.ConeGeometry(0.27, 0.16, 6).translate(0.66, 4.24, 0), '#20221f');
  return mergeGeometries([palo, braccio, lanterna, cappello]);
}
function geoOmbrellone(conSeduti) { // l'ombrellone di un locale: col suo tavolino e tre sedie, oppure con due tavolini attorno a cui stanno i seduti fotografici
  const FERRO = '#2a2c2b', PAGLIA = '#b49562';
  const telo = tinta(new THREE.ConeGeometry(1.6, 0.48, 8, 1, true).rotateY(Math.PI / 8).translate(0, 2.5, 0), BIANCO), balza = tinta(new THREE.CylinderGeometry(1.6, 1.6, 0.13, 8, 1, true).rotateY(Math.PI / 8).translate(0, 2.2, 0), BIANCO);
  const palo = tinta(new THREE.CylinderGeometry(0.025, 0.025, 2.65, 6).translate(0, 1.33, 0), '#cfcbc0'), piede = tinta(new THREE.CylinderGeometry(0.24, 0.27, 0.07, 10).translate(0, 0.035, 0), FERRO);
  const tavolo = (x, z) => [tinta(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 14).translate(x, 0.73, z), '#d9d4c8'), tinta(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6).translate(x, 0.37, z), FERRO), tinta(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 10).translate(x, 0.015, z), FERRO)];
  const sedia = (x, z, verso) => { const g = mergeGeometries([scatola(0.4, 0.035, 0.4, 0, 0.45, 0, PAGLIA), scatola(0.03, 0.44, 0.03, 0.18, 0.22, 0.18, FERRO), scatola(0.03, 0.44, 0.03, 0.18, 0.22, -0.18, FERRO), scatola(0.03, 0.88, 0.03, -0.185, 0.44, 0.18, FERRO), scatola(0.03, 0.88, 0.03, -0.185, 0.44, -0.18, FERRO), scatola(0.025, 0.2, 0.36, -0.185, 0.76, 0, PAGLIA)]); return g.rotateY(verso).translate(x, 0, z); };
  if (conSeduti) return mergeGeometries([telo, balza, palo, piede, ...tavolo(0.85, 0), ...tavolo(-0.85, 0), sedia(1.5, 0, Math.PI), sedia(-1.5, 0, 0)]);
  return mergeGeometries([telo, balza, palo, piede, ...tavolo(0.75, 0.2), sedia(1.32, 0.2, Math.PI), sedia(0.75, 0.78, Math.PI / 2), sedia(0.75, -0.38, -Math.PI / 2)]);
}

const C = l => l.map(h => new THREE.Color(h));
export const TINTE_AUTO = C(['#e8e8e6', '#d9dadc', '#b9bcc0', '#8c9096', '#4a4d52', '#1f2125', '#23262b', '#7d1f1c', '#22385c', '#5c6f84', '#c9c2ad', '#35513f']);
const TINTE_GENTE = C(['#d8d2c4', '#39507a', '#8a2f2a', '#2f3136', '#c7a35a', '#4d6b52', '#b9b9bd', '#6b4a66', '#d6714a', '#26435e', '#e6e1d6', '#7b8a94']);
const TINTE_TELI = C(['#efe9da', '#c0603a', '#6d8f78', '#e0d0a6']), TINTE_BUS = C(['#ececea', '#d8622b', '#ececea', '#2f5f9e']);
const TINTE_BARCHE = C(['#1f3a52', '#7d2a22', '#2f5a45', '#e8e4d8', '#c9a24d', '#3a3d42', '#4a6d86', '#8a5a36']);
const MISURE_BARCA = [[11, 1.42], [24, 4.2], [9, 2.2], [9, 2.2], [5, 1.6]], GIRO_BARCA = [0.8, 0.5, 1.2, 0.9, 1.3]; /* lunghezza e larghezza se manca il modello; quanto in fretta vira (radianti al secondo) */
/* la corsia di una barca: quanto sta a destra dell'asse del canale. Anche nei rii stretti un poco a destra, così due barche che s'incontrano si sfiorano invece di passarsi attraverso */
export const corsiaBarca = larga => larga < 8 ? Math.max(0, Math.min(larga * 0.22, larga / 2 - 1)) : Math.min(larga >= 25 ? 9 : 5, larga * 0.23);
/* la luce fra due scafi (rettangoli orientati: centro, prua, [lunghezza, larghezza]): metri liberi fra l'uno e l'altro, negativi se si compenetrano */
function luceScafi(ax, az, afx, afz, ma, bx, bz, bfx, bfz, mb) { const dx = bx - ax, dz = bz - az, al = ma[0] / 2, aw = ma[1] / 2, bl = mb[0] / 2, bw = mb[1] / 2, c = Math.abs(afx * bfx + afz * bfz), s = Math.abs(afx * bfz - afz * bfx);
  return Math.max(Math.abs(dx * afx + dz * afz) - al - bl * c - bw * s, Math.abs(dz * afx - dx * afz) - aw - bl * s - bw * c, Math.abs(dx * bfx + dz * bfz) - bl - al * c - aw * s, Math.abs(dz * bfx - dx * bfz) - bw - al * s - aw * c); }
/* la distanza fra due segmenti (a-b e c-d) nel piano */
function traSegmenti(ax, az, bx, bz, cx, cz, dx, dz) {
  const daPunto = (px, pz, x0, z0, x1, z1) => { const ex = x1 - x0, ez = z1 - z0, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((px - x0) * ex + (pz - z0) * ez) / l2)); return Math.hypot(px - x0 - ex * t, pz - z0 - ez * t); };
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  if (o(ax, az, bx, bz, cx, cz) * o(ax, az, bx, bz, dx, dz) < 0 && o(cx, cz, dx, dz, ax, az) * o(cx, cz, dx, dz, bx, bz) < 0) return 0;
  return Math.min(daPunto(ax, az, cx, cz, dx, dz), daPunto(bx, bz, cx, cz, dx, dz), daPunto(cx, cz, ax, az, bx, bz), daPunto(dx, dz, ax, az, bx, bz));
}
/* il senso unico di un rio stretto: verso est (un poco sud), dal primo all'ultimo punto. Lo stesso in operaio-vita.js, dove le barche nascono */
const sensoRio = via => (via.s[via.da + 2 + via.n * 2] - via.s[via.da + 4]) + 0.37 * (via.s[via.da + 3 + via.n * 2] - via.s[via.da + 5]) >= 0 ? 1 : -1;
const BORDO_SCAFO = [[1, 0], [-1, 0], [0.8, 1], [0.8, -1], [0.4, 1], [0.4, -1], [0, 1], [0, -1], [-0.4, 1], [-0.4, -1], [-0.8, 1], [-0.8, -1]]; /* dodici punti sul bordo di uno scafo */
const LARGA_MINIMA = [2.6, 14, 4.4, 4.4, 2.6]; // quanto dev'essere largo un canale perché ci entri: gondola, battello, motoscafo, barca da trasporto, barchino
const firmaDi = (s, da, n) => s[da + 4].toFixed(1) + ',' + s[da + 5].toFixed(1) + ',' + n + ',' + s[da + 2 + n * 2].toFixed(1) + ',' + s[da + 3 + n * 2].toFixed(1);

export class Vita {
  constructor({ scene, quota, qualita, uniformi, modelli, fotoPersone = null, fotoSeduti = null, fotoRuote = null, fotoBus = null }) {
    this.fs = fotoSeduti; this.fr = fotoRuote; this.strade = new Map(); this.nodi = null; this.vicini = { gente: 0, auto: 0 }; // quanti passano vicino a chi guarda: lo usano i suoni
    this.fp = fotoPersone; // i passanti fotografici, se l'atlante c'è: altrimenti restano i manichini
    this.quota = quota; this.q = qualita; this.scene = scene; this.autoVere = []; this.quanteAuto = 0;
    // gli arredi delle vie pedonali, se i modelli ci sono: nell'ordine dei generi che manda l'operaio
    this.arredi = ['panchina', 'cestino', 'fioriera', null, null].map(n => { const m = n && modelli?.arredo.find(a => a.v.file.includes(n)); /* a Venezia niente biciclette né dissuasori */ if (m) m.tinge = preparaAuto(m); return m ?? null; });
    const mat = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
      m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif (min(color.r, min(color.g, color.b)) < 0.99) vColor.rgb = color.rgb;\n#endif'); }; return m; };
    this.matAuto = mat(); this.matAuto.roughness = 0.42; this.matGente = mat();
    { const prima = this.matAuto.onBeforeCompile; this.matAuto.onBeforeCompile = sh => { prima(sh); buco(sh, uniformi.uVicinoAuto, 'uVicinoAuto'); }; } // le auto in sosta vicine sono modelli veri: qui la sagoma sparisce
    // chi cammina muove gambe e braccia: lo fa la scheda grafica, vertice per vertice
    this.tempo = { value: 0 }; this.matCammina = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    this.matCammina.onBeforeCompile = sh => { sh.uniforms.uTempo = this.tempo;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float arto;\nuniform float uTempo;')
        .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif (min(color.r, min(color.g, color.b)) < 0.99) vColor.rgb = color.rgb;\n#endif')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { float fase = uTempo * 5.6 + float(gl_InstanceID) * 2.4, braccio = step(1.5, abs(arto)), ang = sign(arto) * sin(fase) * mix(0.5, -0.38, braccio) * step(0.5, abs(arto)), perno = mix(0.9, 1.4, braccio);
          vec2 r = transformed.xy - vec2(0.0, perno); float ca = cos(ang), sa = sin(ang); transformed.xy = vec2(r.x * ca - r.y * sa, r.x * sa + r.y * ca) + vec2(0.0, perno); }
        #endif`); }; this.matTeli = mat(); this.matTeli.side = THREE.DoubleSide;
    this.matLampioni = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#ffb45e', emissiveIntensity: 0 });
    this.matLampioni.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= step(0.9, vColor.r) * step(0.8, vColor.g);'); };
    this.geo = { auto: geoAuto(), autoLontana: geoAutoLontana(), persona: geoPersona(), lampione: geoLampione(), ombrellone: geoOmbrellone(!!fotoSeduti), bus: geoBus() };
    // chi si muove: due gruppi di istanze per tutta la città, riempiti a ogni quadro con chi è vicino
    this.inMarcia = []; this.percorsi = new Map();
    this.auto = new THREE.InstancedMesh(this.geo.auto, this.matAuto, qualita.auto); this.gente = new THREE.InstancedMesh(this.fp?.geo ?? this.geo.persona, this.fp?.materiale ?? this.matCammina, qualita.gente); if (this.fp) this.gente.customDepthMaterial = this.fp.profondita;
    if (fotoBus) { // l'autobus fotografico: bianco crema, appena tinto da una vettura all'altra
      this.bus = new THREE.InstancedMesh(geoBusFoto(fotoBus.dati), new THREE.MeshStandardMaterial({ map: fotoBus.mappa, alphaTest: 0.5, roughness: 0.42, metalness: 0 }), qualita.bus ?? 8); this.tinteBus = C(['#ffffff', '#f3efe6', '#ffffff', '#e9eef4']);
    } else { this.bus = new THREE.InstancedMesh(this.geo.bus, mat(), qualita.bus ?? 8); this.bus.material.roughness = 0.45; this.tinteBus = TINTE_BUS; }
    this.ruote = fotoRuote ? new THREE.InstancedMesh(fotoRuote.geo, fotoRuote.materiale, qualita.ruote ?? 30) : null; if (this.ruote) this.ruote.customDepthMaterial = fotoRuote.profondita;
    for (const m of [this.auto, this.gente, this.bus, ...(this.ruote ? [this.ruote] : [])]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, TINTE_AUTO[0]); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
    this.M = new THREE.Matrix4(); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(1, 1, 1); this.Y = new THREE.Vector3(0, 1, 0);
    // la vita in più (operaio-vita.js): le cose di ogni tessera (panni stesi, banchi, lanterne), i gabbiani, le fermate dei battelli
    this.cose = new Cose({ tempo: this.tempo, qualita }); this.gabbiani = new Gabbiani({ scene, tempo: this.tempo, qualita });
    this.attivi = []; this.daRifare = true; this.scorre = 0; this.orologio = 0; this.seraOra = 0; this.rG = 0; this.giro = 0; this.inPiu = true; /* falso: la città com'era prima della vita in più, per misurare quanto pesa (dalla console: __venezia.vita.inPiu = false, e __venezia.vivi.inPiu = false per gli stormi) */ this.occhio = { x: 1e9, z: 1e9, r: 0 }; this.approdi = new Map(); this.fermate = null;
  }

  // le auto in marcia prendono i modelli veri, uno per gruppo di istanze
  usaModelli(lista) {
    const crea = (mod, geo, tinge) => { const m = new THREE.InstancedMesh(geo, mod.materiali, this.q.auto); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, TINTE_AUTO[0]); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.userData.tinge = tinge; m.userData.tinte = mod.v?.tinte ?? null; this.scene.add(m); return m; };
    this.sceltaAuto = sceltaAuto(lista); // quale modello a quale vettura, secondo i pesi dell'indice
    // nei vicoli (meno di cinque metri fra i muri) girano solo le auto strette: una tabella a parte, coi soli modelli fino a un metro e settantacinque
    this.largaAuto = lista.map(mod => { if (mod.v?.larghezza) return mod.v.larghezza; if (!mod.geo.boundingBox) mod.geo.computeBoundingBox(); const b = mod.geo.boundingBox; return b.max.z - b.min.z; }); // la larghezza dichiarata (carrozzeria, senza specchietti) o quella della geometria
    this.sceltaStretta = this.largaAuto.some(l => l <= 1.75) ? sceltaAuto(lista.map((mod, k) => ({ v: { peso: this.largaAuto[k] <= 1.75 ? (mod.v?.peso ?? 1) : 0 } }))) : this.sceltaAuto;
    this.autoVere = lista.map(mod => crea(mod, mod.geo, preparaAuto(mod)));
    this.autoVereL = lista.map((mod, k) => mod.geoLontano ? crea(mod, mod.geoLontano, this.autoVere[k].userData.tinge) : null); // oltre una cinquantina di metri basta la geometria leggera
  }
  // le barche (barche.js): un modello per genere (10 gondola, 11 battello, 12 motoscafo, 13 barca da trasporto, 14 barchino)
  usaBarche(lista, tinte = null) {
    if (tinte?.length) this.tinteBarche = C(tinte);
    const cerca = (genere, uso) => lista.find(m => m.v.genere === genere && m.v.uso === uso) ?? lista.find(m => m.v.genere === genere) ?? null;
    this.barche = ['gondola', 'battello', 'taxi', 'topo', 'barchino'].map(g => ({ mossa: cerca(g, 'marcia'), ferma: cerca(g, 'ormeggio') }));
    const quante = [50, 12, 26, 26, 40].map(n => Math.round(n * (this.q.nome === 'telefono' ? 0.5 : 1)));
    const crea = (mod, geo, n) => { const m = new THREE.InstancedMesh(geo, mod.materiali, n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, TINTE_BARCHE[0]); m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return m; };
    this.barcheInMarcia = this.barche.map((b, k) => b.mossa ? { mod: b.mossa, vicino: crea(b.mossa, b.mossa.geo, quante[k]), lontano: b.mossa.geoLontano ? crea(b.mossa, b.mossa.geoLontano, quante[k]) : null, nV: 0, nL: 0, max: quante[k] } : null);
  }
  tintaBarca(mod, colore) { const T = this.tinteBarche ?? TINTE_BARCHE, tn = mod.v?.tinte; return mod.tinge ? T[tn?.length ? tn[colore % tn.length] % T.length : colore % T.length] : TINTE_AUTO[0]; }
  ferma() { for (const B of this.barcheInMarcia ?? []) if (B) { B.vicino.count = 0; if (B.lontano) B.lontano.count = 0; } this.auto.count = this.gente.count = this.bus.count = this.quanteAuto = 0; if (this.ruote) this.ruote.count = 0; for (const m of this.autoVere) m.count = 0; for (const m of this.autoVereL ?? []) if (m) m.count = 0; this.vicini.gente = this.vicini.auto = 0; this.vicini.mezzo = -1; this.gabbiani.ferma(); }

  sera(quanto) { this.matLampioni.emissiveIntensity = quanto * 5; this.seraOra = quanto; this.cose.sera(quanto); }

  // ciò che sta fermo in una tessera: auto in sosta, lampioni, persone nelle piazze, ombrelloni
  ferme(vie, ormeggi = null) {
    const g = new THREE.Group(), { M, P, Q, S, Y } = this;
    const fai = (dati, passo, geo, mat, tinte, ombra, alto = () => 1) => {
      const n = dati.length / passo; if (!n) return;
      const m = new THREE.InstancedMesh(geo, mat, n);
      for (let k = 0; k < n; k++) { const o = k * passo, a = alto(k); P.set(dati[o], dati[o + 1], dati[o + 2]); Q.setFromAxisAngle(Y, dati[o + 3]); S.set(a, a, a); m.setMatrixAt(k, M.compose(P, Q, S)); if (tinte) m.setColorAt(k, tinte[dati[o + 4] % tinte.length]); }
      m.castShadow = ombra; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); return m;
    };
    g.userData.auto = fai(vie.auto, 5, this.geo.auto, this.matAuto, TINTE_AUTO, true);
    g.userData.lampioni = fai(vie.lampioni, 4, this.geo.lampione, this.matLampioni, null, false);
    g.userData.gente = fai(vie.gente, 5, this.fp?.geo ?? this.geo.persona, this.fp?.materiale ?? this.matGente, this.fp?.tinte ?? TINTE_GENTE, true, k => 0.93 + (k * 0.618 % 1) * 0.14);
    if (this.fp && g.userData.gente) g.userData.gente.customDepthMaterial = this.fp.profondita;
    if (g.userData.gente) g.userData.gente.userData.azioni = vie.azioni ?? null; /* che cosa fa ognuno (operaio-vita.js): lo legge folla3d.js */
    g.userData.ombrelloni = fai(vie.ombrelloni, 5, this.geo.ombrellone, this.matTeli, TINTE_TELI, true);
    if (this.fs && vie.seduti?.length) { g.userData.seduti = fai(vie.seduti, 5, this.fs.geo, this.fs.materiale, this.fs.tinte, true, k => 0.95 + (k * 0.618 % 1) * 0.1); g.userData.seduti.customDepthMaterial = this.fs.profondita; }
    // la gente in più di sera si dirada (restano i primi dell'elenco); poi le cose della tessera: panni, banchi, lanterne, e i loro aloni
    if (g.userData.gente && vie.conti) { g.userData.genteTutta = g.userData.gente.count; g.userData.genteSera = Math.min(g.userData.gente.count, vie.conti[0]); g.userData.genteDiPrima = Math.max(0, g.userData.gente.count - vie.conti[4]); }
    { const c = this.cose.crea(vie); if (c.cose) { g.add(c.cose); g.userData.cose = c.cose; } if (c.aloni) { g.add(c.aloni); g.userData.aloni = c.aloni; } }
    g.userData.arredi = []; g.userData.barche = [];
    if (ormeggi?.length && this.barche) this.barche.forEach((b, k) => { const mod = b.ferma; if (!mod) return; const d = [];
      for (let o = 0; o < ormeggi.length; o += 5) if (ormeggi[o + 3] === 10 + k) d.push(ormeggi[o], Math.sin(ormeggi[o] * 0.7 + ormeggi[o + 1]) * 0.02, ormeggi[o + 1], ormeggi[o + 2], ormeggi[o + 4]);
      const n = d.length / 5; if (!n) return; const m = new THREE.InstancedMesh(mod.geo, mod.materiali, n);
      for (let q = 0; q < n; q++) { const o = q * 5; P.set(d[o], d[o + 1], d[o + 2]); Q.setFromAxisAngle(Y, d[o + 3]); S.set(1, 1, 1); m.setMatrixAt(q, M.compose(P, Q, S)); m.setColorAt(q, this.tintaBarca(mod, d[o + 4])); }
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.mod = mod; g.add(m); g.userData.barche.push(m); });
    if (vie.arredi?.length) this.arredi.forEach((mod, genere) => { if (!mod) return; const d = []; for (let o = 0; o < vie.arredi.length; o += 5) if (vie.arredi[o + 4] === genere) d.push(vie.arredi[o], vie.arredi[o + 1], vie.arredi[o + 2], vie.arredi[o + 3], o / 5);
      const m = fai(d, 5, mod.geo, mod.materiali, mod.tinge ? TINTE_GENTE : null, genere !== 4); if (m) g.userData.arredi.push(m); });
    return g;
  }
  // quanto se ne vede, secondo la distanza: da lontano le auto sono due scatole, poi spariscono con tutto il resto
  livello(g, d) {
    const u = g.userData;
    if (u.auto) { u.auto.visible = d < 1700; const geo = d < 420 ? this.geo.auto : this.geo.autoLontana; if (u.auto.geometry !== geo) u.auto.geometry = geo; u.auto.castShadow = d < 700; }
    if (u.lampioni) u.lampioni.visible = d < 650;
    if (u.gente) { u.gente.visible = d < 520; if (u.genteSera !== undefined) { const quanti = !this.inPiu ? u.genteDiPrima : this.seraOra > 0.5 ? u.genteSera : u.genteTutta; if (u.gente.count !== quanti) u.gente.count = quanti; } }
    this.cose.livello(u, d); if (!this.inPiu) { if (u.cose) u.cose.visible = false; if (u.aloni) u.aloni.visible = false; }
    if (u.ombrelloni) u.ombrelloni.visible = d < 1300;
    if (u.seduti) { u.seduti.visible = d < 520; u.seduti.castShadow = d < 300; }
    for (const m of u.arredi) m.visible = d < 430;
    for (const m of u.barche ?? []) { m.visible = d < 2600; const geo = d < 330 || !m.userData.mod.geoLontano ? m.userData.mod.geo : m.userData.mod.geoLontano; if (m.geometry !== geo) m.geometry = geo; m.castShadow = d < 600; }
  }
  butta(g) { for (const m of g.children) { if (m.dispose) m.dispose(); else m.geometry?.dispose(); } }

  // chi si muove lungo le vie di una tessera
  entra(chiave, vie, ormeggi = null) {
    if (ormeggi?.length) { (this.ormeggi ??= new Map()).set(chiave, ormeggi); this.grigliaOrm = null; }
    const s = vie.strade, c = vie.corse, lista = []; let gruppo = (this.gruppi ??= 1);
    for (let k = 0; k < c.length; k += 6) {
      if (c[k + 4] !== 1 && c[k + 4] < 10) continue; // auto, autobus e due ruote: a Venezia non ce ne sono
      if (!(k >= 6 && c[k + 4] === 1 && c[k - 2] === 1 && c[k] === c[k - 6] && c[k + 2] === c[k - 4])) gruppo++; // chi cammina insieme (stessa via, stesso passo) resta insieme anche alle svolte
      const da = c[k], n = s[da + 2], cumulo = new Float32Array(n); let l = 0;
      for (let p = 1; p < n; p++) { l += Math.hypot(s[da + 4 + p * 2] - s[da + 2 + p * 2], s[da + 5 + p * 2] - s[da + 3 + p * 2]); cumulo[p] = l; }
      // il posto di partenza è quello vero lungo la via, non il capo della via: chi è lontano dall'occhio resta fermo lì finché non ci si avvicina
      const genere = c[k + 4], d = Math.max(0, Math.min(c[k + 1], l - 0.1)); let tratto = 1; while (tratto < n - 1 && cumulo[tratto] < d) tratto++;
      const qui = da + 4 + tratto * 2, quanto = (d - cumulo[tratto - 1]) / (cumulo[tratto] - cumulo[tratto - 1] || 1);
      lista.push({ s, da, n, cumulo, lungo: l, d, v: c[k + 2], lato: c[k + 3], genere, auto: genere !== 1, colore: c[k + 5], seme: c[k + 5] + da, stretta: s[da + 1] < 5, larga: s[da + 1], tratto, x: s[qui - 2] + (s[qui] - s[qui - 2]) * quanto, z: s[qui - 1] + (s[qui + 1] - s[qui - 1]) * quanto, ang: null, firma: firmaDi(s, da, n), gruppo, rado: gruppo & 3, sorte: (h => h - Math.floor(h))(Math.abs(Math.sin(gruppo * 12.9898) * 43758.5453)), vicino: false, resto: 0, inPiu: genere === 1 && !!vie.conti && k >= c.length - vie.conti[5] * 6 });
    }
    this.gruppi = gruppo; for (const a of lista) if (a.genere >= 10 && a.larga >= 25) a.lato = this.corsiaDi(a, a.larga) * (a.lato < 0 ? -1 : 1);
    if (vie.larghi?.length) { const L = vie.larghi, m = new Map(); this.larghiVie ??= new Map();
      /* una via sta intera in ogni tessera che tocca, ma ogni tessera misura solo il suo pezzo: i pezzi della stessa via si fondono (fonde) */
      for (let k = 0; k < L.length; k += 3 + L[k + 1] * 2) { const da = L[k], o = da + 4, firma = this.firmaVia(s, da);
        let P = this.larghiVie.get(firma); if (!P) this.larghiVie.set(firma, P = { n: L[k + 1], passo: L[k + 2], parti: new Map(), fuso: null, firma });
        if (P.n === L[k + 1]) { P.parti.set(s, [L, k + 3]); P.fuso = null; m.set(da, P); } }
      (this.larghi ??= new Map()).set(s, m); }
    this.percorsi.set(chiave, lista); this.strade.set(chiave, s); this.nodi = null; this.riordina();
    { let fatti = false; for (const a of lista) if (a.genere >= 10 && a.larga < 8) { if (!fatti) { this.faiNodi(); fatti = true; } const via = this.viePerFirma.get(a.firma); if (via) a.v = Math.abs(a.v) * this.sensoDi(via); } } /* le barche dei rii stretti nascono nel senso del rio, che conosce solo la pagina (dipende dai canali attorno) */
    if (vie.approdi?.length) this.approdi.set(chiave, vie.approdi); this.fermate = null; this.gabbiani.entra(chiave, vie);
  }
  esce(chiave) { if (this.ormeggi?.delete(chiave)) this.grigliaOrm = null; { const s = this.strade.get(chiave), m = this.larghi?.get(s); if (m) for (const P of m.values()) { P.parti.delete(s); P.fuso = null; if (!P.parti.size) this.larghiVie.delete(P.firma); } } this.larghi?.delete(this.strade.get(chiave)); this.percorsi.delete(chiave); this.strade.delete(chiave); this.nodi = null; this.riordina(); this.approdi.delete(chiave); this.fermate = null; this.gabbiani.esce(chiave); }
  // Quanto si scosta dalla sua riga chi cammina. Dove la via si allarga (un campo, una riva) ogni gruppo prende un posto suo in tutta
  // la larghezza libera, misurata dagli operai (vie.larghi), e ci ondeggia un poco: così non si cammina tutti in fila sull'asse.
  sparso(a) {
    if (a.pS !== a.s || a.pDa !== a.da) { a.pS = a.s; a.pDa = a.da; a.prof = this.larghi?.get(a.s)?.get(a.da) ?? this.larghiVie?.get(this.firmaVia(a.s, a.da)) ?? null; a.fd = null; /* la stessa via può averla misurata un'altra tessera */
      if (a.sparge === undefined) { const h = Math.abs(Math.sin(a.gruppo * 91.7 + 3.1) * 15731.743), g = h - Math.floor(h); a.sparge = g * 2 - 1; a.ondaW = 0.11 + g * 0.13; a.ondaF = g * 40; } }
    const P = a.prof; if (!P) return 0;
    const L = P.fuso ?? this.fonde(P), q = Math.max(0, Math.min(P.n - 1.001, a.d / P.passo)), i = Math.floor(q), f = q - i, o = i * 2;
    const sin = L[o] + (L[o + 2] - L[o]) * f, des = L[o + 1] + (L[o + 3] - L[o + 1]) * f, g = a.sparge;
    return (g > 0 ? g * des : g * sin) + Math.sin(a.d * a.ondaW + a.ondaF) * Math.min(0.5, Math.min(sin, des) * 0.3);
  }
  firmaVia(s, da) { const o = da + 4; return s[o] + ',' + s[o + 1] + ',' + s[o + 2] + ',' + s[o + 3] + ',' + s[da + 2]; }
  // il posto libero lungo tutta una via: per ogni campione vale la tessera che lo conosce; poi nessuno scarto cresce più di 30 cm al metro
  fonde(P) { const n = P.n, F = new Float32Array(n * 2), passo = 0.3 * P.passo;
    for (const [L, o] of P.parti.values()) for (let i = 0; i < n * 2; i++) if (L[o + i] > F[i]) F[i] = L[o + i];
    for (let i = 2; i < n * 2; i++) F[i] = Math.min(F[i], F[i - 2] + passo); for (let i = n * 2 - 3; i >= 0; i--) F[i] = Math.min(F[i], F[i + 2] + passo);
    return P.fuso = F; }
  riordina() { this.inMarcia = [...this.percorsi.values()].flat(); this.daRifare = true; }

  // gli incroci: per ogni punto delle vie percorribili, quali vie ci passano. Serve a chi guida per proseguire invece di tornare indietro.
  // Sull'acqua larga la curva si taglia. Arrivando a un nodo (dove un canale finisce e ne cominciano altri) la barca sceglie subito il
  // prossimo e ci va dritta, da dove si trova a un punto più avanti sulla sua corsia: ognuna comincia a una distanza sua, da trenta a
  // centoquaranta metri. Prima passavano tutte per il punto del nodo e ci giravano di colpo: all'incontro fra Canal Grande, Giudecca e bacino
  // si ingorgavano. La corda si prova sull'acqua (ingombro): se tocca terra si accorcia, e se non va si svolta al nodo come prima.
  taglia(a) {
    const prima = { s: a.s, da: a.da, n: a.n, cumulo: a.cumulo, lungo: a.lungo, d: a.d, v: a.v, tratto: a.tratto, firma: a.firma, lato: a.lato, larga: a.larga }, raggio = a.rTaglio;
    if (!this.svolta(a, a.v > 0)) { a.noTaglio = true; return; }
    const verso = a.v > 0 ? 1 : -1, hw = this.misureBarche()[a.genere - 10][1] / 2 + 0.8, R0 = a.larga >= 25 ? raggio : Math.min(raggio, 12), c = a.cumulo;
    for (const f of [1, 0.55, 0.3]) { const R = Math.min(R0 * f, a.lungo * 0.4); if (R < 5) break;
      const d = a.d + verso * R; let p = 1; while (p < a.n - 1 && c[p] < d) p++;
      const o = a.da + 4 + p * 2, x0 = a.s[o - 2], z0 = a.s[o - 1], l = c[p] - c[p - 1] || 1, ux = (a.s[o] - x0) / l, uz = (a.s[o + 1] - z0) / l, k = (d - c[p - 1]) / l, lato = Math.abs(a.lato) * verso;
      const x1 = x0 + ux * l * k - uz * lato, z1 = z0 + uz * l * k + ux * lato, dx = x1 - a.rx, dz = z1 - a.rz, L = Math.hypot(dx, dz); if (L < 4) continue;
      const nx = -dz / L * hw, nz = dx / L * hw; let libero = true;
      for (let t = 0; t <= L && libero; t += 2.5) { const x = a.rx + dx * t / L, z = a.rz + dz * t / L; if (this.ingombro(x, z) || this.ingombro(x + nx, z + nz) || this.ingombro(x - nx, z - nz)) libero = false; }
      if (libero) { a.d = d; a.tratto = p; a.taglio = { x: a.rx, z: a.rz, s: 0, lungo: L }; a.fl = lato; a.acLo = undefined; this.tagli = (this.tagli ?? 0) + 1; return; } }
    Object.assign(a, prima); a.noTaglio = true; a.rTaglio = raggio;
  }
  // un rio stretto, preso in quel verso, in fondo ha un canale dove questa barca può proseguire? (Un rio a senso unico senza uscita è una
  // trappola: in fondo non si può né proseguire né girarsi.)
  haUscita(via, verso, genere) {
    const chiave = (verso > 0 ? 0 : 5) + genere - 10, nota = via.esce ??= []; if (nota[chiave] !== undefined) return nota[chiave];
    const q = verso > 0 ? via.n - 1 : 0, l = this.nodi.get(Math.round(via.s[via.da + 4 + q * 2]) + ',' + Math.round(via.s[via.da + 5 + q * 2])); let esce = false;
    for (let k = 0; l && k < l.length && !esce; k += 2) { const altra = l[k], p = l[k + 1]; if (altra.firma === via.firma || altra.cl !== 6 || altra.larga < LARGA_MINIMA[genere - 10]) continue;
      if (altra.larga >= 8) { esce = true; break; } const s2 = this.sensi?.get(altra.firma) ?? sensoRio(altra), q2 = p + s2; if (q2 >= 0 && q2 < altra.n) esce = true; }
    return nota[chiave] = esce;
  }
  // Il senso unico di un rio stretto: di regola verso est (sensoRio); ma se così in fondo non c'è uscita e nell'altro verso sì, l'altro. Un rio
  // cieco, così, scorre verso l'uscita: chi ci nasce esce e non ci rientra nessuno. Una volta deciso non cambia più (this.sensi).
  sensoDi(via) {
    let v = (this.sensi ??= new Map()).get(via.firma); if (v !== undefined) return v;
    if (!this.nodi) this.faiNodi(); v = sensoRio(via); if (!this.haUscita(via, v, 10) && this.haUscita(via, -v, 10)) { v = -v; this.rovesciati = (this.rovesciati ?? 0) + 1; }
    this.sensi.set(via.firma, v); return v;
  }
  // In fondo a un rio stretto senza uscita (capita solo a chi ci è nata dentro, o ai bordi della città caricata): la barca aspetta lì. Quando
  // né lei né l'imbocco del rio sono in vista ricomincia dall'imbocco. Prima invertiva la marcia: girava su sé stessa dentro i muri e
  // tornava contromano addosso a chi la seguiva.
  inFondo(a, cx, cz, r2) {
    if ((a.x - cx) ** 2 + (a.z - cz) ** 2 <= r2 || a.mx === undefined) return false; const o = a.da + 4 + (a.v > 0 ? 0 : a.n - 1) * 2, x = a.s[o], z = a.s[o + 1]; if ((x - cx) ** 2 + (z - cz) ** 2 <= r2) return false;
    for (const b of this.inAcqua ?? []) if (b !== a && (b.x - x) ** 2 + (b.z - z) ** 2 < 400) return false;
    a.d = a.v > 0 ? 0.01 : a.lungo - 0.01; a.tratto = a.v > 0 ? 1 : a.n - 1; a.mx = undefined; a.ang = null; a.fl = undefined; a.acLo = undefined; a.tBlocco = 0; a.contro = null; this.daCapo = (this.daCapo ?? 0) + 1; return true;
  }
  faiNodi() {
    const nodi = this.nodi = new Map(), viste = new Set(), perFirma = this.viePerFirma = new Map();
    for (const s of this.strade.values()) for (let o = 0; o < s.length;) { const cl = s[o], n = s[o + 2];
      if ((cl <= 4 || cl === 6) && n >= 2) { const firma = firmaDi(s, o, n); if (!viste.has(firma)) { viste.add(firma); const via = { s, da: o, n, cl, larga: s[o + 1], firma, cumulo: null }; if (cl === 6) perFirma.set(firma, via);
        for (let p = 0; p < n; p++) { const k = Math.round(s[o + 4 + p * 2]) + ',' + Math.round(s[o + 5 + p * 2]); let l = nodi.get(k); if (!l) nodi.set(k, l = []); l.push(via, p); } } }
      o += 4 + n * 2; }
  }
  svolta(a, inFine) { // in fondo alla via: sceglie una via che parte da lì (meglio se va dritto) e ci entra; falso se non ce n'è
    if (!this.nodi) this.faiNodi();
    const fine = (inFine ?? a.d > a.lungo) ? a.n - 1 : 0, o = a.da + 4 + fine * 2, x = a.s[o], z = a.s[o + 1], l = this.nodi.get(Math.round(x) + ',' + Math.round(z)); if (!l) return false;
    const tab = a.stretta ? this.sceltaStretta : this.sceltaAuto, minimo = tab?.length && this.largaAuto[tab[a.seme % tab.length]] > 1.75 ? 4.4 : 3.2; // un'auto larga non imbocca un vicolo
    const o2 = a.da + 4 + (fine ? a.n - 2 : 1) * 2, ax = x - a.s[o2], az = z - a.s[o2 + 1], al = Math.hypot(ax, az) || 1, buone = []; let peso = 0;
    const barca = a.genere >= 10, piedi = a.genere === 1, cieche = [];
    for (let k = 0; k < l.length; k += 2) { const via = l[k], p = l[k + 1]; if (via.firma === a.firma) continue;
      if (barca) { if (via.cl !== 6 || via.larga < LARGA_MINIMA[a.genere - 10]) continue; if (via.larga < 8 && via.senso === undefined) via.senso = this.sensoDi(via); } else if (piedi) { if (via.cl !== 3 && via.cl !== 4) continue; }
      else if (via.cl > (a.genere === 4 ? 3 : a.genere === 2 ? 1 : 2) || via.larga < (a.genere === 2 ? 6 : a.genere === 4 ? 2.4 : minimo)) continue; // la larghezza è quella vera fra i muri: dove un'auto non passa non ci entra
      for (const verso of [1, -1]) { const q = p + verso; if (q < 0 || q >= via.n || (barca && via.senso === -verso)) continue; /* un rio stretto si prende solo nel suo senso, lo stesso con cui ci nascono le barche */ const bx = via.s[via.da + 4 + q * 2] - x, bz = via.s[via.da + 5 + q * 2] - z, c = (ax * bx + az * bz) / (al * (Math.hypot(bx, bz) || 1)); if (c < -0.35) continue; const w = (c > 0.7 ? 3 : 1) * (a.genere === 10 && via.larga >= 50 ? 0.12 : 1); /* le gondole stanno nei rii e sul Canal Grande: sul bacino e sulla Giudecca, lente come sono, col tempo si ammassavano */ if (barca && via.larga < 8 && !this.haUscita(via, verso, a.genere)) { cieche.push(via, p, verso, w); continue; } buone.push(via, p, verso, w); peso += w; } }
    if (!buone.length && cieche.length) { buone.push(...cieche); for (let k = 3; k < cieche.length; k += 4) peso += cieche[k]; } /* solo rii senza uscita: meglio quelli che fermarsi qui */
    if (!buone.length) return false;
    const sorte = piedi ? (h => h - Math.floor(h))(Math.abs(Math.sin(a.gruppo * 12.9898 + x * 78.233 + z * 37.719) * 43758.5453)) : Math.random(); // chi cammina insieme sceglie la stessa via
    let caso = sorte * peso, k = 0; while (k + 4 < buone.length && (caso -= buone[k + 3]) > 0) k += 4;
    const via = buone[k], p = buone[k + 1], verso = buone[k + 2];
    if (!via.cumulo) { const cm = via.cumulo = new Float32Array(via.n); let t = 0; for (let q = 1; q < via.n; q++) { t += Math.hypot(via.s[via.da + 4 + q * 2] - via.s[via.da + 2 + q * 2], via.s[via.da + 5 + q * 2] - via.s[via.da + 3 + q * 2]); cm[q] = t; } }
    a.s = via.s; a.da = via.da; a.n = via.n; a.cumulo = via.cumulo; a.lungo = via.cumulo[via.n - 1]; a.d = via.cumulo[p]; a.v = Math.abs(a.v) * verso; a.tratto = Math.max(1, Math.min(via.n - 1, p + (verso > 0 ? 1 : 0))); a.firma = via.firma;
    if (barca) { a.lato = this.corsiaDi(a, via.larga); a.larga = via.larga; a.noTaglio = false; a.rTaglio = undefined; } else if (piedi) { const m = Math.max(0, via.larga / 2 - 0.38); a.lato = Math.max(-m, Math.min(m, a.lato)); } else a.lato = via.larga * (a.genere === 4 ? 0.36 : 0.22);
    return true;
  }

  // ---- le fermate dei battelli ----
  // Per ogni approdo caricato (operaio-vita.js dà il punto dove il battello accosta) il canale largo più vicino e a che punto del suo asse si trova;
  // si rifà quando entra o esce una tessera, e solo se un battello lo chiede. Vale se fra l'asse e l'approdo c'è acqua.
  faiFermate() {
    const fermate = this.fermate = new Map(), canali = [], viste = new Set(), acqua = (x, z) => this.quota(x, z) < 0.05; let nChiuse = 0;
    const tutti = [], visteT = new Set();
    for (const s of this.strade.values()) for (let o = 0; o < s.length;) { const n = s[o + 2];
      if (s[o] === 6 && n >= 2) { const firma = firmaDi(s, o, n); if (!visteT.has(firma)) { visteT.add(firma); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let p = 0; p < n; p++) { const x = s[o + 4 + p * 2], z = s[o + 5 + p * 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } tutti.push({ s, o, n, firma, larga: s[o + 1], x0: x0 - 20, x1: x1 + 20, z0: z0 - 20, z1: z1 + 20 }); } }
      if (s[o] === 6 && s[o + 1] >= LARGA_MINIMA[1] && n >= 2) { const firma = firmaDi(s, o, n); if (!viste.has(firma)) { viste.add(firma); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let p = 0; p < n; p++) { const x = s[o + 4 + p * 2], z = s[o + 5 + p * 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } canali.push({ s, o, n, firma, larga: s[o + 1], x0, x1, z0, z1 }); } }
      o += 4 + n * 2; }
    for (const a of this.approdi.values()) for (let k = 0; k + 5 < a.length; k += 6) { const x = a[k], z = a[k + 1], ux = a[k + 2], uz = a[k + 3], buoni = [];
      for (const c of canali) { const fino = c.larga >= 50 ? 360 : c.larga / 2 + 16; if (x < c.x0 - fino || x > c.x1 + fino || z < c.z0 - fino || z > c.z1 + fino) continue; let fatto = 0, m = null;
        for (let p = 0; p + 1 < c.n; p++) { const ax = c.s[c.o + 4 + p * 2], az = c.s[c.o + 5 + p * 2], dx = c.s[c.o + 6 + p * 2] - ax, dz = c.s[c.o + 7 + p * 2] - az, l = Math.hypot(dx, dz) || 1, f = ((x - ax) * dx + (z - az) * dz) / (l * l);
          if (f >= 0 && f <= 1) { const qx = ax + dx * f, qz = az + dz * f, d = Math.hypot(x - qx, z - qz); if (d < fino && (!m || d < m.dist)) m = { c, dist: d, d: fatto + l * f, qx, qz, nx: -dz / l, nz: dx / l }; }
          fatto += l; }
        if (m) { m.lungo = fatto; buoni.push(m); } }
      buoni.sort((p, q) => p.dist - q.dist);
      for (const m of buoni) { // dal canale più vicino: il primo dove c'è spazio e acqua
        // lungo il canale serve spazio per accostare e ripartire: vicino a un capo la manovra si accorcia, ma non troppo
        let corsa = Math.max(60, Math.min(260, m.dist * 1.7 + 30)); const spazio = Math.min(m.d, m.lungo - m.d) - 12;
        if (spazio < corsa) { if (spazio < Math.max(60, m.dist * 0.9)) continue; corsa = spazio; }
        // Il punto d'accosto si prova: si rifà la manovra d'arrivo e di partenza (dalla corsia al pontone e ritorno) e lungo tutta la strada sotto
        // lo scafo ci dev'essere acqua libera: niente rive, pontili, cabine, case sull'acqua, barche ormeggiate. Se non va, si prova qualche metro
        // più in là lungo il pontone e un poco più al largo; se non va in nessun modo, a quella fermata i battelli non accostano.
        const verso = (x - m.qx) * m.nx + (z - m.qz) * m.nz >= 0 ? 1 : -1, lato = corsiaBarca(m.c.larga) * verso; let wl = Math.hypot(x - a[k + 4], z - a[k + 5]) || 1; const wx = (x - a[k + 4]) / wl, wz = (z - a[k + 5]) / wl;
        const nota = x.toFixed(1) + ',' + z.toFixed(1) + '|' + m.c.firma, saputa = (this.accostiNoti ??= new Map()).get(nota); let scelta = saputa ?? null;
        if (saputa === undefined) { /* la prova si fa una volta sola per fermata e canale, se le tessere attorno ci sono tutte */
        for (const fuori of [0, 1.2, 2.4]) { for (const sp of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { const fx = x + ux * sp + wx * fuori, fz = z + uz * sp + wz * fuori, dq = m.d + ((fx - x) * (m.nz) - (fz - z) * (m.nx)) /* quanto ci si sposta lungo l'asse */;
            let va = true; for (const q of [-10, -5, 0, 5, 10]) if (!acqua(fx + ux * q, fz + uz * q)) { va = false; break; } if (!va) continue;
            /* non sulla bocca di un altro canale: il battello fermo lì lo tappa, e chi esce dal rio gli finisce contro */
            for (const r of tutti) { if (fx < r.x0 || fx > r.x1 || fz < r.z0 || fz > r.z1 || r.firma === m.c.firma) continue; const lim = 2.6 + Math.min(4, r.larga / 2); for (let q = 0; q + 1 < r.n && va; q++) if (traSegmenti(fx - ux * 12, fz - uz * 12, fx + ux * 12, fz + uz * 12, r.s[r.o + 4 + q * 2], r.s[r.o + 5 + q * 2], r.s[r.o + 6 + q * 2], r.s[r.o + 7 + q * 2]) < lim) va = false; if (!va) break; } if (!va) continue;
            const dist = Math.hypot(fx - m.qx, fz - m.qz), lat = Math.max(30, Math.min(corsa, dist * 1.5 + 18));
            if (this.manovraLibera(m.c, dq, verso, lato, fx, fz, ux, uz, lat)) { scelta = { fx, fz, d: dq, lat }; break; } }
          if (scelta) break; }
          const A = this.acque, e = Math.min(corsa, 120); if (!A || [[x, z], [x + ux * 30, z + uz * 30], [x - ux * 30, z - uz * 30], [m.qx + m.nz * e, m.qz - m.nx * e], [m.qx - m.nz * e, m.qz + m.nx * e]].every(q => A.cella(q[0], q[1]) >= 0)) this.accostiNoti.set(nota, scelta); }
        if (!scelta) { nChiuse++; continue; }
        const fx = scelta.fx, fz = scelta.fz;
        let l = fermate.get(m.c.firma); if (!l) fermate.set(m.c.firma, l = []);
        // due approdi uno accanto all'altro (i pontoni in fila di Rialto, di San Zaccaria) fanno una fermata sola: due battelli lì si salirebbero addosso
        if (!l.some(s => Math.abs(s.d - scelta.d) < 32 && Math.hypot(s.x - fx, s.z - fz) < 34)) l.push({ firma: m.c.firma, d: scelta.d, x: fx, z: fz, ux, uz, corsa, lat: scelta.lat, chi: null, liberaDa: 0, parte: verso }); /* parte: da che lato dell'asse sta, nel verso in cui cresce d */
        break; } }
    for (const b of this.inMarcia) if (b.genere === 11 && b.meta) { b.meta = null; b.fase = 0; } // le fermate di prima non ci sono più: chi era accostato riparte da dov'è
    this.fermateChiuse = nChiuse;
  }
  // la manovra d'accosto di un battello, rifatta a passi di un metro e mezzo: vero se lo scafo trova sempre acqua libera
  manovraLibera(c, d0, verso, lato, fx, fz, ux, uz, lat) {
    const m = this.misureBarche()[1], hl = m[0] / 2, hw = m[1] / 2 - 0.2, s = c.s, o = c.o, liscio = k => k * k * (3 - 2 * k);
    const sullAsse = d => { let fatto = 0; for (let p = 0; p + 1 < c.n; p++) { const ax = s[o + 4 + p * 2], az = s[o + 5 + p * 2], dx = s[o + 6 + p * 2] - ax, dz = s[o + 7 + p * 2] - az, l = Math.hypot(dx, dz) || 1; if (d <= fatto + l || p + 2 >= c.n) { const f = (d - fatto) / l; return [ax + dx * f, az + dz * f, dx / l, dz / l]; } fatto += l; } return null; };
    let px = null, pz = null, hx = 0, hz = 0;
    for (let t = -lat; t <= lat; t += 1.5) { const q = sullAsse(Math.max(0, d0 + verso * t)); if (!q) return false;
      const acc = t <= 0 ? liscio(1 + t / lat) : 1 - liscio(t / lat), cx = q[0] - q[3] * lato, cz = q[1] + q[2] * lato, x = cx + (fx - cx) * acc, z = cz + (fz - cz) * acc;
      if (px === null || Math.abs(t) < 2) { const lu = ux * q[2] * verso + uz * q[3] * verso >= 0 ? 1 : -1; hx = Math.abs(t) < 2 ? ux * lu : q[2] * verso; hz = Math.abs(t) < 2 ? uz * lu : q[3] * verso; }
      else { const l = Math.hypot(x - px, z - pz); if (l > 0.05) { hx = (x - px) / l; hz = (z - pz) / l; } }
      px = x; pz = z;
      for (const [fl, fw] of BORDO_SCAFO) if (this.ingombro(x + hx * hl * fl - hz * hw * fw, z + hz * hl * fl + hx * hw * fw)) return false; }
    return true;
  }
  // il battello a: sceglie la prossima fermata, rallenta, sta fermo qualche secondo, riparte. Torna quanto va veloce (da 0 a 1);
  // a.accosto dice quanto è spostato verso l'approdo (0 in mezzo al canale, 1 accostato)
  fermata(a, dt) {
    if (!this.fermate) this.faiFermate();
    const verso = a.v >= 0 ? 1 : -1; let f = a.meta;
    if (f && f.firma !== a.firma) { if (f.chi === a) f.chi = null; f = a.meta = null; a.fase = 0; }
    if (!f) { a.accosto = Math.max(0, (a.accosto ?? 0) - dt * 0.25);
      if ((a.cerca = (a.cerca ?? Math.random() * 2) - dt) > 0) return 1; a.cerca = 1.5 + Math.random();
      const l = this.fermate.get(a.firma); if (!l) return 1; let vicina = 1e9;
      for (const s of l) { const avanti = (s.d - a.d) * verso; if (avanti < s.corsa || avanti > s.corsa + 150 || avanti >= vicina || s.parte !== verso || s === a.ultima || (s.chi && s.chi.vicino && s.chi.meta === s) || s.liberaDa > this.orologio) continue; f = s; vicina = avanti; }
      if (!f) return 1;
      if (Math.random() < 0.3) { a.ultima = f; return 1; } // ogni tanto una fermata si salta
      if (f.chi && f.chi !== a && f.chi.meta === f) { f.chi.meta = null; f.chi.fase = 0; } // la teneva un battello rimasto lontano, fuori dall'elenco dei vicini: la lascia
      a.meta = f; f.chi = a; a.fase = 0; a.accosto = 0; }
    const avanti = (f.d - a.d) * verso;
    if (a.fase === 0) { // in arrivo: si sposta verso l'approdo e rallenta
      if (avanti > f.corsa) { a.accosto = 0; return 1; }
      if (avanti < -3) { f.chi = null; a.meta = null; return 1; }
      const k = 1 - Math.max(0, avanti) / f.corsa, kl = Math.max(0, 1 - Math.max(0, avanti) / (f.lat ?? f.corsa)); a.accosto = kl * kl * (3 - 2 * kl); /* di lato ci si sposta solo negli ultimi metri: prima si strisciava lungo la riva per tutta la corsa */
      if (avanti <= 0.12) { a.fase = 1; a.attesa = 9 + Math.random() * 7; a.accosto = 1; return 0; }
      return Math.max(0.1, 1 - k * 0.9); }
    if (a.fase === 1) { a.accosto = 1; a.attesa -= dt; if (a.attesa <= 0) { a.fase = 2; a.dParte = a.d; } return 0; } // fermo all'approdo
    // riparte: torna in mezzo al canale e riprende velocità
    const k = Math.min(1, Math.abs(a.d - a.dParte) / (f.lat ?? f.corsa * 0.8)); a.accosto = 1 - k * k * (3 - 2 * k);
    if (k >= 1) { a.ultima = f; f.chi = null; f.liberaDa = this.orologio + 25; a.meta = null; a.fase = 0; a.accosto = 0; a.cerca = 3; return 1; }
    return Math.min(1, 0.12 + k * 1.7);
  }

  // ---- come vanno le barche ----
  // Il punto che corre lungo l'asse del canale (il «binario») non è la barca: è la sua mira. Lo scafo la insegue come una barca vera: vira
  // verso la mira quanto il suo timone consente e avanza SOLO nel verso della prua, restandole un poco dietro. Così alle curve e ai cambi di
  // canale non salta di lato, non scivola di traverso e non va mai all'indietro: in fondo a un canale cieco si ferma, gira e riparte.
  // Solo all'approdo il battello viene tirato al pontone anche di fianco, come con le cime.
  misureBarche() { return this.mBarche ?? (this.barcheInMarcia ? this.mBarche = MISURE_BARCA.map((r, k) => { const m = this.barcheInMarcia[k]?.mod?.v; return [m?.lunghezza ?? r[0], m?.larghezza ?? r[1]]; }) : MISURE_BARCA); }
  scafo(a, ang, ux, uz, dt) {
    const g = a.genere - 10, acc = a.accosto > 0 ? a.accosto : 0, D = Math.max(1.8, this.misureBarche()[g][0] * 0.25) * (1 - acc), e = 1 - Math.exp(-dt / 0.3);
    if (a.mx === undefined) { a.mx = a.x; a.mz = a.z; a.sx = a.x - ux * D; a.sz = a.z - uz * D; if (a.ang === null) a.ang = ang; }
    a.mx += (a.x - a.mx) * e; a.mz += (a.z - a.mz) * e;
    const tx = a.mx - a.sx, tz = a.mz - a.sz, tl = Math.hypot(tx, tz), rotta = acc > 0.6 ? ang : tl < 0.5 ? a.ang : Math.atan2(-tz, tx);
    let da = rotta - a.ang; da -= Math.round(da / 6.2832) * 6.2832; const w = GIRO_BARCA[g] * dt;
    let na = a.ang + Math.max(-w, Math.min(w, da * Math.min(1, dt * 3.5))), fx = Math.cos(na), fz = -Math.sin(na);
    let passo = Math.max(0, Math.min((tx * fx + tz * fz - D) * Math.min(1, dt * 2.5), (Math.abs(a.v) * 2 + 0.6) * dt));
    const passa = a.libera > 0; if (passa) a.libera -= dt;
    if (a.indietro > 0) { /* macchina indietro, piano, finché dietro c'è acqua */ a.indietro -= dt; passo = -0.8 * dt; const m = this.misureBarche()[g][0] / 2 + 0.8; if (this.ingombro(a.sx - fx * m, a.sz - fz * m)) { passo = 0; a.indietro = 0; } }
    // Nessuna mossa che stringa su un altro scafo. Si prova la mossa intera (girare e avanzare); se porta a meno di un palmo da un'altra barca,
    // e più vicino di adesso, si prova ad avanzare senza girare, poi a girare sul posto; altrimenti si resta fermi (a.contro: chi sbarra la strada).
    let contro = null;
    if (!passa) { contro = this.stretto(a, a.sx + fx * passo, a.sz + fz * passo, fx, fz);
      if (contro) { const ox = Math.cos(a.ang), oz = -Math.sin(a.ang);
        if (passo !== 0 && !this.stretto(a, a.sx + ox * passo, a.sz + oz * passo, ox, oz)) { na = a.ang; fx = ox; fz = oz; contro = null; }
        else if (!this.stretto(a, a.sx, a.sz, fx, fz)) passo = 0;
        else { na = a.ang; fx = ox; fz = oz; passo = 0; } } }
    a.ang = na; a.sx += fx * passo; a.sz += fz * passo;
    if (acc > 0.6) { const k = (1 - Math.exp(-dt / 0.9)) * (acc - 0.6) / 0.4, qx = a.sx + (a.mx - a.sx) * k, qz = a.sz + (a.mz - a.sz) * k; if (passa || !this.stretto(a, qx, qz, fx, fz)) { a.sx = qx; a.sz = qz; } }
    a.cf = fx; a.sf = fz; a.contro = contro;
    // Chi resta sbarrato aspetta; dopo un poco fa macchina indietro (prima chi non ha la precedenza) e la sua mira scarta dalla parte libera.
    // Solo se proprio non se ne esce passa lo stesso (a.libera): si conta in this.passate.
    if (contro) { /* in coda dietro chi aspetta in fondo a un rio o è accostata non c'è niente da sbloccare: si aspetta e basta. Il tempo corre pieno solo se ci si sbarra a vicenda (in cerchio) */
      let conta = 1; { let b = contro, n = 0; while (b && b !== a && n++ < 6) { if (this.orologio - (b.fondo ?? -9) < 0.5 || b.accosto > 0.6) { conta = 0; break; } b = b.contro; } if (conta && b !== a) conta = 0.3; }
      a.tBlocco = (a.tBlocco ?? 0) + dt * conta;
      /* chi indietreggia per prima: chi ha l'altra davanti alla prua (chi segue lascia a chi precede lo spazio per girare la poppa); se ce l'hanno davanti tutte e due, chi non ha la precedenza */
      const davanti = (contro.x - a.sx) * fx + (contro.z - a.sz) * fz > 0, luiDavanti = (a.sx - contro.x) * contro.cf + (a.sz - contro.z) * contro.sf > 0;
      const prima = davanti !== luiDavanti ? !davanti : (a.genere === 11) !== (contro.genere === 11) ? a.genere === 11 : a.numero < contro.numero;
      if (!(a.indietro > 0) && !(acc > 0.3) && a.tBlocco > (a.poiIndietro ?? (prima ? 6 : 1.5))) { a.indietro = davanti && luiDavanti ? 4 : 2.5; a.poiIndietro = a.tBlocco + (prima ? 6 : 3); }
      if (a.tBlocco > ((a.sx - this.occhio.x) ** 2 + (a.sz - this.occhio.z) ** 2 > this.occhio.r ** 2 ? 12 : 60)) { /* dove non si vede, presto; in vista solo dopo un minuto */ a.libera = 7; a.tBlocco = 0; a.poiIndietro = undefined; this.passate = (this.passate ?? 0) + 1; if (a.vista) this.passateViste = (this.passateViste ?? 0) + 1; const P = this.passateDove ??= []; if (P.length > 80) P.splice(0, 40); P.push((a.vista ? 'IN VISTA ' : '') + Math.round(a.sx) + ' ' + Math.round(a.sz) + ' g' + a.genere + ' contro g' + contro.genere + (contro.contro === a ? ' a vicenda' : contro.contro ? ' in catena' : contro.accosto > 0 ? ' accostata' : (contro.fr ?? 1) < 0.1 ? ' ferma' : '') + ' larga ' + Math.round(a.larga)); /* dove e contro chi: per capire gli ingorghi */ } }
    else if (passo > 0 && a.tBlocco) { a.tBlocco = Math.max(0, a.tBlocco - dt * 0.7); if (!a.tBlocco) a.poiIndietro = undefined; }
    a.man = contro || a.indietro > 0 ? 0 : Math.max(0.12, Math.min(1, 1.35 - Math.abs(da))) * (tl > D + 9 ? 0.3 : 1); /* chi deve virare molto, o è rimasto indietro, o è sbarrato, fa aspettare la mira */
    a.x = a.sx; a.z = a.sz; return a.ang;
  }
  // la mossa porterebbe lo scafo di a (centro x z, prua fx fz) a meno di un palmo da un altro, e più vicino di quanto è ora? Rende chi.
  stretto(a, x, z, fx, fz) {
    const L = a.vic ?? this.inAcqua; if (!L || !L.length) return null; const MB = this.misureBarche(), ma = MB[a.genere - 10], ox = a.cf ?? fx, oz = a.sf ?? fz;
    for (let j = 0; j < L.length; j++) { const b = L[j]; if (b === a) continue; const dx = b.x - x; if (dx > 34 || dx < -34) continue; const dz = b.z - z; if (dz > 34 || dz < -34) continue;
      const mb = MB[b.genere - 10], g1 = luceScafi(x, z, fx, fz, ma, b.x, b.z, b.cf, b.sf, mb); if (g1 >= 0.25) continue;
      if (g1 < luceScafi(a.sx, a.sz, ox, oz, ma, b.x, b.z, b.cf, b.sf, mb) - 1e-4) return b; }
    return null;
  }
  // La corsia di una barca. Nei canali è quella di tutte (corsiaBarca). Sull'acqua larga (bacino, Giudecca, Canal Grande) ognuna ha la sua,
  // dal mezzo verso la riva: i battelli e i motoscafi più al largo, gondole e barchini verso riva. Tutte sulla stessa riga facevano una fila
  // sola, le svelte dietro le lente, e dove tre canali si incontrano si ammassavano in un punto.
  corsiaDi(a, larga) {
    const base = corsiaBarca(larga); if (larga < 25) return base;
    const m = MISURE_BARCA[a.genere - 10], h = (v => v - Math.floor(v))(Math.abs(Math.sin(a.seme * 12.9898) * 43758.5453)), dentro = m[1] / 2 + 1.6, fuori = Math.max(dentro + 1, Math.min(larga / 2 - m[1] / 2 - 3, 30));
    const da = a.genere === 11 ? 0.1 : a.genere === 12 ? 0 : a.genere === 13 ? 0.2 : 0.55, fin = a.genere === 11 ? 0.5 : a.genere === 12 ? 0.75 : a.genere === 13 ? 0.9 : 1;
    return dentro + (fuori - dentro) * (da + (fin - da) * h);
  }
  // ---- dove una barca non può stare ----
  // Terra e pontili (la griglia del suolo), case e cabine sull'acqua (la griglia dei tetti), barche ormeggiate. `acque` lo dà la pagina
  // (le tessere); finché manca, tutto è acqua libera.
  ingombro(x, z) {
    const A = this.acque; if (!A) return false; const n = A.lato, i = Math.floor(x / n), j = Math.floor(z / n);
    /* le due griglie della tessera (suolo e tetti) si tengono a mente finché si resta nella stessa tessera: si chiede migliaia di volte a quadro */
    if (i !== this.gi || j !== this.gj) { const t = A.mappa.get(i + '_' + j); this.gi = i; this.gj = j; this.gPiano = t?.piano ?? null; this.gTetti = t?.tetti ?? null; this.gN = this.gTetti ? Math.round(Math.sqrt(this.gTetti.length)) : 0; }
    const P = this.gPiano; if (P) { const v = P[Math.min(n - 1, Math.max(0, Math.floor(z - j * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(x - i * n)))];
      if (v > 0) { if (!(v & 128)) return true; /* terra o pontile; sotto l'arco di un ponte si passa, anche a Rialto che ha le botteghe sopra */ }
      else if (this.gTetti) { const m = this.gN, p = n / m; if (this.gTetti[Math.min(m - 1, Math.max(0, Math.floor((z - j * n) / p))) * m + Math.min(m - 1, Math.max(0, Math.floor((x - i * n) / p)))] > 12) return true; /* sull'acqua, una cabina o una casa */ } }
    const l = (this.grigliaOrm ?? this.faiGrigliaOrm()).get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); if (!l) return false;
    for (let k = 0; k < l.length; k += 6) { const dx = x - l[k], dz = z - l[k + 1]; if (Math.abs(dx * l[k + 2] + dz * l[k + 3]) < l[k + 4] && Math.abs(dz * l[k + 2] - dx * l[k + 3]) < l[k + 5]) return true; }
    return false;
  }
  faiGrigliaOrm() { const G = this.grigliaOrm = new Map(), MB = this.misureBarche();
    for (const o of this.ormeggi?.values() ?? []) for (let k = 0; k + 4 < o.length; k += 5) { const m = MB[o[k + 3] - 10] ?? MB[4], x = o[k], z = o[k + 1], hl = m[0] / 2, hw = m[1] / 2 + 0.1, ux = Math.cos(o[k + 2]), uz = -Math.sin(o[k + 2]);
      for (let cz = Math.floor((z - hl) / 8); cz <= Math.floor((z + hl) / 8); cz++) for (let cx = Math.floor((x - hl) / 8); cx <= Math.floor((x + hl) / 8); cx++) { const c = cx * 4096 + cz; let l = G.get(c); if (!l) G.set(c, l = []); l.push(x, z, ux, uz, hl, hw); } }
    return G; }
  // La corsia sta nell'acqua libera. Ogni dieci quadri si guarda di traverso al canale, dalla mira e lungo lo scafo, dov'è libero: la corsia
  // voluta t si porta dentro il tratto libero più vicino a dove la barca è già, a mezza larghezza di scafo (più un palmo) dai suoi bordi.
  entroAcqua(a, t, bx, bz, ux, uz, verso) {
    if (!this.acque || !a.vista) return t;
    /* si riguarda ogni metro e mezzo di strada (o dopo mezzo secondo se la corsia voluta è cambiata), e solo di traverso fra dove la barca è e dove vuole andare, più otto metri per parte */
    const giro = a.giroAcqua = (a.giroAcqua ?? 0) + 1;
    if (a.acLo === undefined || Math.abs(bx - a.acX) + Math.abs(bz - a.acZ) > 1.5 || (giro > 30 && Math.abs(t - a.acT) > 0.5) || giro > 240) { a.giroAcqua = 0; a.acX = bx; a.acZ = bz; a.acT = t;
      const m = this.misureBarche()[a.genere - 10], W = Math.min(34, (a.larga ?? 8) / 2 + 4), P = W > 16 ? 0.9 : 0.6, hb = m[1] / 2 + (W > 16 ? 1 : 0.3) + P / 2 /* sull'acqua larga un metro di rispetto: in curva la poppa passa più all'interno della mira */, qui = a.fl ?? t, f0 = Math.max(-W, Math.min(qui, t) - 8), f1 = Math.min(W, Math.max(qui, t) + 8), fx = ux * verso, fz = uz * verso, L = m[0], va = Math.abs(a.v) * (a.fr ?? 1);
      /* si guarda lungo la rotta da sotto la poppa fino a cinque secondi avanti, ogni tre metri al più: per scansare un pontile che sporge la corsia va spostata per tempo */
      const quanti = Math.max(4, Math.ceil((L + 5 * va) / 3)), passoL = (L + 5 * va) / quanti, t0 = -0.75 * L;
      let scelto = null, sDist = 0, s0 = 0, s1 = 0, largo = false, l0 = 0, l1 = 0, da = null;
      for (let f = f0; f <= f1 + P; f += P) { const px = bx - uz * f, pz = bz + ux * f; let libero = f <= f1; for (let q = 0; libero && q <= quanti; q++) if (this.ingombro(px + fx * (t0 + q * passoL), pz + fz * (t0 + q * passoL))) libero = false;
        if (libero) { if (da === null) da = f; continue; } if (da === null) continue;
        const a0 = da - P / 2, a1 = f - P / 2, dist = qui < a0 ? a0 - qui : qui > a1 ? qui - a1 : 0; da = null;
        /* fra i tratti liberi larghi quanto lo scafo, il più vicino a dove la barca è già; se non ce n'è, il più largo (non la striscia fra una cabina e la riva) */
        if (a1 - a0 >= m[1] + 0.9 || a0 <= f0 || a1 > f1 - P / 2) { if (scelto === null || dist < sDist) { scelto = true; sDist = dist; s0 = a0; s1 = a1; } } else if (!largo || a1 - a0 > l1 - l0) { largo = true; l0 = a0; l1 = a1; } }
      let lo = -1e9, hi = 1e9; if (!scelto && largo) { s0 = l0; s1 = l1; }
      if (scelto || largo) { lo = s0 + hb; hi = s1 - hb; if (lo > hi) lo = hi = (s0 + s1) / 2; if (s0 <= f0) lo = -1e9; if (s1 > f1 - P / 2) hi = 1e9; if (lo > hi) lo = hi = (s0 + s1) / 2; }
      a.acLo = lo; a.acHi = hi; }
    return Math.max(a.acLo, Math.min(a.acHi, t));
  }
  // quanto sta a destra dell'asse: la sua corsia, o quella del sorpasso, più lo scarto per chi viene incontro; il cambio è graduale e resta dentro il canale
  corsia(a, verso, dt, bx, bz, ux, uz) {
    let l = Math.abs(a.lato); if (a.sorp > 0 && (a.d < 70 || a.d > a.lungo - 70)) a.sorp = 0; /* niente sorpassi dove i canali confluiscono */ if (a.sorp > 0) { a.sorp -= dt; l = a.latoS; }
    if (a.scansaT) { const m = Math.max(l, (a.larga ?? 8) / 2 - this.misureBarche()[a.genere - 10][1] / 2 - 0.3); l = Math.max(-m, Math.min(m, l + a.scansaT)); } /* a destra per chi viene incontro; da una parte o dall'altra attorno a chi è ferma */
    const t = this.entroAcqua(a, l * verso, bx, bz, ux, uz, verso); if (a.fl === undefined) return a.fl = t; const p = (t !== l * verso ? 1.5 : a.scansaT ? 1.2 : 0.7) * dt; /* più svelti quando c'è da scansare qualcosa di fermo */ return a.fl += Math.max(-p, Math.min(p, t - a.fl));
  }
  // quanto va rispetto alla sua velocità (da 0 a 1): frena dolce, riparte piano. Chi resta fermo troppo a lungo dietro a un'altra passa lo stesso
  andatura(a, dt) {
    let T = a.frT ?? 1;
    if (a.vai > 0) { a.vai -= dt; T = 1; } else if (T < 0.06) { if ((a.fermo = (a.fermo ?? 0) + dt) > 10) { a.vai = 8; a.fermo = 0; } } else a.fermo = 0; /* ferma da dieci secondi per dare la precedenza: va; il contatto fra scafi resta vietato (scafo) */
    const f = a.fr ?? 1; a.fr = f + (T - f) * Math.min(1, dt * (T < f ? 3.2 : 0.9));
    return a.fr * (a.man ?? 1);
  }
  // Le barche si tengono a distanza. 1) Chi ne ha un'altra davanti, nella propria scia, rallenta e se serve si ferma; sui canali larghi, se è più
  // svelta, la sorpassa all'interno. 2) Chi viene incontro non frena: ognuna scarta a destra quanto basta. 3) Agli incroci si guarda avanti di
  // qualche secondo: se le due rotte si toccano passa il battello, poi chi è nata prima; l'altra rallenta in tempo e aspetta.
  distanze(vicini, cx, cz, fin2) {
    const MB = this.misureBarche(), L = this.inAcqua ?? (this.inAcqua = []); L.length = 0;
    for (const a of vicini) if (a.genere >= 10 && a.mx !== undefined) { if (!a.numero) a.numero = this.contaBarche = (this.contaBarche ?? 0) + 1; a.vista = (a.x - cx) ** 2 + (a.z - cz) ** 2 <= fin2; a.cf = Math.cos(a.ang); a.sf = -Math.sin(a.ang); L.push(a); } /* anche quelle che non si vedono: andando per conto loro si salivano addosso, e così le si trovava arrivando */
    if (this.turnoD = !this.turnoD) return; /* un quadro sì e uno no: le distanze cambiano piano */
    /* le vicine di ognuna (entro sessanta metri), messe in fila da ovest a est per non confrontarle tutte con tutte: le usano le regole qui sotto e il divieto di contatto (stretto) */
    L.sort((p, q) => p.x - q.x); for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.vic) a.vic.length = 0; else a.vic = []; }
    for (let i = 0; i < L.length; i++) { const a = L[i], fin = a.x + 60; for (let j = i + 1; j < L.length && L[j].x <= fin; j++) { const b = L[j], dz = b.z - a.z; if (dz <= 60 && dz >= -60) { a.vic.push(b); b.vic.push(a); } } }
    for (let i = 0; i < L.length; i++) { const a = L[i], ma = MB[a.genere - 10], fx = a.cf, fz = a.sf, va = Math.abs(a.v), ax = a.x, az = a.z, posto = (a.larga ?? 8) / 2 - ma[1] / 2 - 0.3 - Math.abs(a.lato) > 1; let libero = 1, scansa = 0;
      for (let j = 0, Vc = a.vic; j < Vc.length; j++) { const b = Vc[j], dx = b.x - ax, dz = b.z - az;
        const mb = MB[b.genere - 10], gx = b.cf, gz = b.sf, c = fx * gx + fz * gz, avanti = dx * fx + dz * fz, aDestra = dz * fx - dx * fz;
        const s = Math.sqrt(Math.max(0, 1 - c * c)), ac = Math.abs(c), lb = (ac * mb[0] + s * mb[1]) / 2, wb = (s * mb[0] + ac * mb[1]) / 2;
        if (c < -0.85) { /* viene incontro: dove mi passerà accanto, se tiriamo dritto tutte e due? Se troppo vicino, scarto a destra la mia metà */
          if (avanti > 0) { const vb = Math.abs(b.v) * (b.fr ?? 1), wx = gx * vb - fx * va, wz = gz * vb - fz * va, t = Math.max(0, -(dx * wx + dz * wz) / (wx * wx + wz * wz || 1));
            if (t < 20) { const fianco = (dz + wz * t) * fx - (dx + wx * t) * fz, serve = ma[1] / 2 + wb + 0.6; if (fianco > -serve && fianco < serve) { if (t < 6 && posto) libero = Math.min(libero, Math.max(0.35, t / 6)); /* nei rii dove non c'è posto per scartare rallentare allunga solo l'incontro */ scansa = Math.max(scansa, (fianco + serve) * Math.max(0.3, Math.min(1, va / (va + vb + 0.01) + 0.15)) + 0.3); } } } /* scarta di più chi va più svelta: una gondola quasi non si sposta, se l'altra è ferma lo scarto è tutto mio */
          continue; }
        const prima = (a.genere === 11) !== (b.genere === 11) ? a.genere === 11 : a.numero < b.numero;
        const miHaDavanti = -(dx * gx + dz * gz) > 0 && Math.abs(dx * gz - dz * gx) < mb[1] / 2 + (s * ma[0] + ac * ma[1]) / 2 + 0.7; /* sono già sulla sua rotta */
        if (avanti > 0 && Math.abs(aDestra) <= ma[1] / 2 + wb + 0.7 && !(prima && miHaDavanti)) {
          const spazio = avanti - ma[0] / 2 - lb, quanto = Math.max(0, Math.min(1, (spazio - 1.5) / (3 + va * 2.5))); if (quanto < libero) libero = quanto;
          if (quanto < 0.8 && c > 0.5 && !(a.sorp > 0) && !(b.sorp > 0) && !a.meta && Math.abs(a.lato) >= 4.5 && a.d > 120 && a.d < a.lungo - 120) { const piu = va - Math.abs(b.v); /* solo chi è davvero più svelta: non si sorpassa chi sta solo frenando in coda */
            if (piu > 0.5) { a.sorp = Math.min(45, (Math.max(0, spazio) + ma[0] + mb[0] + 8) / piu); a.latoS = Math.max(ma[1] / 2 + 1.2, Math.abs(a.lato) - (ma[1] / 2 + mb[1] / 2 + 2.2)); } } }
        if (c < 0.85 && !prima && !miHaDavanti) { /* chi è già sulla rotta dell'altra non si ferma lì ad aspettarla: la sgombra */ const vb = Math.abs(b.v) * (b.fr ?? 1) * (b.man ?? 1); /* le due rotte, se ognuna tira dritto: dove e quando passano più vicine */
          if (vb > 0.3) { const wx = gx * vb - fx * va, wz = gz * vb - fz * va, t = -(dx * wx + dz * wz) / (wx * wx + wz * wz || 1);
            if (t > 0 && t < 9) { const ex = dx + wx * t, ez = dz + wz * t, r = (ma[1] + mb[1]) / 2 + (ma[0] + mb[0]) * 0.25; if (ex * ex + ez * ez < r * r) { const quanto = Math.max(0, Math.min(1, (t - 2) / 5)); /* più prudenti di così si formano le code: provato */ if (quanto < libero) libero = quanto; } } } } }
      a.frT = libero; a.scansaT = scansa; }
    // Due scafi a meno di un metro: chi, avanzando, si avvicinerebbe ancora frena per tempo (il divieto vero è in scafo); se si stringono tutti
    // e due, la mira di ognuno scarta dalla parte opposta all'altro. Chi è sbarrato o fa macchina indietro scarta dalla parte libera.
    for (let i = 0; i < L.length; i++) { const a = L[i], ma = MB[a.genere - 10];
      if (a.contro && (a.indietro > 0 || a.tBlocco > 1)) { const b = a.contro, sc = ((b.z - a.z) * a.cf - (b.x - a.x) * a.sf > 0 ? -1 : 1) * ((ma[1] + MB[b.genere - 10][1]) / 2 + 1.5); if (Math.abs(sc) > Math.abs(a.scansaT)) a.scansaT = sc; }
      for (let j = 0, Vc = a.vic; j < Vc.length; j++) { const b = Vc[j]; if (b.numero < a.numero) continue; /* ogni coppia una volta */ const dx = b.x - a.x; if (dx > 34 || dx < -34) continue; const dz = b.z - a.z; if (dz > 34 || dz < -34) continue;
        const mb = MB[b.genere - 10], g = luceScafi(a.x, a.z, a.cf, a.sf, ma, b.x, b.z, b.cf, b.sf, mb); if (g >= 1.1) continue;
        const ca = luceScafi(a.x + a.cf * 0.7, a.z + a.sf * 0.7, a.cf, a.sf, ma, b.x, b.z, b.cf, b.sf, mb) < g - 0.02, cb = luceScafi(a.x, a.z, a.cf, a.sf, ma, b.x + b.cf * 0.7, b.z + b.sf * 0.7, b.cf, b.sf, mb) < g - 0.02;
        const q = g < 0.35 ? 0.05 : 0.05 + (g - 0.35) / 0.75 * 0.6;
        if (ca) { if (q < a.frT) a.frT = q; if (cb) { const sc = (dz * a.cf - dx * a.sf > 0 ? -1 : 1) * (2 - g); if (Math.abs(sc) > Math.abs(a.scansaT)) a.scansaT = sc; } }
        if (cb) { if (q < b.frT) b.frT = q; if (ca) { const sc = (dx * b.sf - dz * b.cf > 0 ? -1 : 1) * (2 - g); if (Math.abs(sc) > Math.abs(b.scansaT)) b.scansaT = sc; } } } }
  }
  aggiorna(dt, cx, cz, raggio) {
    this.tempo.value = (this.tempo.value + dt) % 1000; this.orologio += dt; this.gi = undefined;
    const { M, P, Q, S, Y, quota } = this, vere = this.autoVere, nV = vere.map(() => 0), vereL = this.autoVereL ?? [], nL = vere.map(() => 0); let nA = 0, nG = 0, nB = 0, nR = 0, vicG = 0, vicA = 0;
    const maxA = this.q.auto, maxG = this.q.gente, maxB = this.bus.instanceMatrix.count, maxR = this.ruote?.instanceMatrix.count ?? 0, r2 = raggio * raggio, gira = Math.min(1, dt * 4.5); S.set(1, 1, 1);
    let conta = 0, mezzoD = 170, mezzoG = -1, nBarche = 0; for (const B of this.barcheInMarcia ?? []) if (B) B.nV = B.nL = 0; // il mezzo a motore più vicino, entro tredici metri: chi ascolta lo sente passare
    // Chi è nei paraggi: l'elenco si tiene aggiornato scorrendo a ogni quadro solo una fetta di tutti quelli che si muovono in città
    // (tutti insieme solo quando cambia l'elenco o l'occhio fa un salto); gli altri, lontani, restano fermi dove sono.
    const tutti = this.inMarcia, vicini = this.attivi, R2 = r2 * 2.2, E = this.occhio;
    if (this.daRifare || (cx - E.x) ** 2 + (cz - E.z) ** 2 > 2500 || raggio > E.r * 1.1) { for (const a of vicini) a.vicino = false; vicini.length = 0; for (const a of tutti) if ((a.x - cx) ** 2 + (a.z - cz) ** 2 <= R2 * 1.2) { a.vicino = true; vicini.push(a); } this.daRifare = false; this.rG = Math.min(this.rG || raggio, raggio); }
    else for (let k = 0, quanti = Math.min(tutti.length, (tutti.length >> 5) + 8); k < quanti; k++) { const a = tutti[this.scorre = (this.scorre + 1) % tutti.length]; if (!a.vicino && (a.x - cx) ** 2 + (a.z - cz) ** 2 <= R2 * 1.2) { a.vicino = true; vicini.push(a); } }
    E.x = cx; E.z = cz; E.r = raggio;
    this.distanze(vicini, cx, cz, r2 * 1.15);
    // la gente: prima i più vicini. Se sono più di quanti il profilo ne consente il raggio si stringe, poi si riallarga; di sera ne gira poco più di metà
    // chi cammina oltre quel raggio non si vede: si muove un quadro su quattro, col tempo di quattro
    const rG2 = this.rG * this.rG, soglia = 1 - 0.45 * this.seraOra, lento2 = (this.rG + 25) ** 2, giro = this.giro = (this.giro + 1) & 3; let dentroG = 0, tieni = 0;
    for (let quale = 0; quale < vicini.length; quale++) { const a = vicini[quale]; conta++;
      let mio = dt;
      { const lontano = (a.x - cx) ** 2 + (a.z - cz) ** 2; if (lontano > R2) { if (lontano > R2 * 1.3) a.vicino = false; else vicini[tieni++] = a; continue; } vicini[tieni++] = a;
        if (a.genere === 1) { a.resto += dt; if (lontano > lento2 && ((quale + giro) & 3)) continue; mio = Math.min(1, a.resto); a.resto = 0; } }
      { const passoD = a.v * mio * (a.genere === 11 && !a.taglio ? this.fermata(a, dt) : 1) * (a.genere >= 10 ? this.andatura(a, dt) : 1);
        if (a.taglio) a.taglio.s += Math.abs(passoD); /* sta tagliando la curva: avanza lungo la corda, non lungo il canale */
        else { a.d += passoD; if (a.genere >= 10 && a.larga >= 25 && !a.noTaglio && !a.meta && !(a.accosto > 0) && a.rx !== undefined && (a.v > 0 ? a.lungo - a.d : a.d) < (a.rTaglio ??= 30 + (h => h - Math.floor(h))(Math.abs(Math.sin(a.seme * 7.13 + a.lungo) * 43758.5453)) * 110)) this.taglia(a); } }
      if (a.d > a.lungo || a.d < 0) { if (!this.svolta(a)) { a.d = a.d < 0 ? 0 : a.lungo; if (a.genere >= 10 && a.larga < 8) { a.fondo = this.orologio; if (this.inFondo(a, cx, cz, r2)) continue; /* ricomincia dall'imbocco: lo scafo riparte al prossimo quadro */ } else a.v = -a.v; } } // in fondo si prosegue su un'altra via o un altro canale; se non ce n'è si torna indietro
      let p = a.tratto; while (p < a.n - 1 && a.cumulo[p] < a.d) p++; while (p > 1 && a.cumulo[p - 1] > a.d) p--; a.tratto = p;
      const o = a.da + 4 + p * 2, x0 = a.s[o - 2], z0 = a.s[o - 1], x1 = a.s[o], z1 = a.s[o + 1], l = a.cumulo[p] - a.cumulo[p - 1] || 1, k = (a.d - a.cumulo[p - 1]) / l;
      let ux = (x1 - x0) / l, uz = (z1 - z0) / l; const verso = a.v >= 0 ? 1 : -1, sparso = a.genere === 1 ? this.sparso(a) : 0, fianco = a.genere >= 10 ? this.corsia(a, verso, dt, x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, ux, uz) : a.auto ? Math.abs(a.lato) * verso : a.lato + sparso; // chi guida tiene la destra
      a.x = x0 + (x1 - x0) * k - uz * fianco; a.z = z0 + (z1 - z0) * k + ux * fianco;
      if (a.genere >= 10) { if (a.taglio) { const T = a.taglio, q = Math.min(1, T.s / T.lungo); a.x = T.x + (a.x - T.x) * q; a.z = T.z + (a.z - T.z) * q; if (q >= 1) a.taglio = null; } a.rx = a.x; a.rz = a.z; }
      if (a.genere === 1) { /* chi si sparge guarda dove va davvero, non lungo l'asse della via */ const dd = a.fd === null || a.fd === undefined ? 0 : a.d - a.fd, pend = dd > 0.01 || dd < -0.01 ? Math.max(-0.5, Math.min(0.5, (sparso - a.fo) / dd)) : a.pend ?? 0; a.pend = (a.pend ?? pend) + (pend - (a.pend ?? pend)) * 0.25; a.fd = a.d; a.fo = sparso; const nx = -uz, nz = ux; ux += nx * a.pend; uz += nz * a.pend; }
      ux *= verso; uz *= verso; let ang = Math.atan2(-uz, ux);
      if (a.accosto > 0) { // il battello che accosta: dal mezzo del canale al punto dell'approdo; la prua segue la strada che fa, da fermo sta lungo il pontone
        const f = a.meta, s = a.accosto; if (f) { a.ax = f.x; a.az = f.z; } a.x += (a.ax - a.x) * s; a.z += (a.az - a.z) * s;
        if (f && a.fase === 1) { const lungo = f.ux * ux + f.uz * uz >= 0 ? 1 : -1; ang = Math.atan2(-f.uz * lungo, f.ux * lungo); }
        else if (a.px !== undefined) { const mx = a.x - a.px, mz = a.z - a.pz; if (mx * mx + mz * mz > 1e-5 && mx * mx + mz * mz < 9) ang = Math.atan2(-mz, mx); else if (a.ang !== null) ang = a.ang; } }
      if (a.genere === 11) { a.px = a.x; a.pz = a.z; }
      if (a.genere >= 10) ang = this.scafo(a, ang, ux, uz, dt); /* da qui a.x e a.z sono il centro dello scafo, non più il punto sul binario */
      const d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2; if (d2 > r2) continue;
      if (a.auto) { // la svolta agli incroci è morbida
        if (a.ang === null) a.ang = ang; else { let da = ang - a.ang; da -= Math.round(da / 6.2832) * 6.2832; a.ang += da * gira; } ang = a.ang; if (d2 < 2500) vicA += a.genere === 2 ? 2 : 1; if (d2 < mezzoD && a.genere !== 4) { mezzoD = d2; mezzoG = a.genere; } }
      else if (d2 < 1600) vicG++;
      if (a.genere >= 10) { const B = this.barcheInMarcia?.[a.genere - 10]; if (!B) continue; const lont = d2 > 8100 && B.lontano, m = lont || B.vicino, n = lont ? B.nL : B.nV; if (n >= B.max) continue;
        P.set(a.x, Math.sin(this.tempo.value * 1.4 + a.seme) * 0.03, a.z); Q.setFromAxisAngle(Y, ang); m.setMatrixAt(n, M.compose(P, Q, S)); m.setColorAt(n, this.tintaBarca(B.mod, a.colore)); if (lont) B.nL++; else B.nV++; nBarche++; }
      else if (a.genere === 0) { if (nA >= maxA) continue; P.set(a.x, quota(a.x, a.z), a.z); Q.setFromAxisAngle(Y, ang); M.compose(P, Q, S);
        if (vere.length) { const tab = a.stretta ? this.sceltaStretta : this.sceltaAuto, k = tab[a.seme % tab.length], // il modello resta lo stesso per tutta la corsa, anche dopo una svolta
          lont = d2 > 2500 && vereL[k], m = lont || vere[k], n = lont ? nL : nV, tn = m.userData.tinte; m.setMatrixAt(n[k], M); m.setColorAt(n[k]++, m.userData.tinge ? TINTE_AUTO[tn ? tn[a.colore % tn.length] : a.colore % TINTE_AUTO.length] : TINTE_AUTO[0]); nA++; }
        else { this.auto.setMatrixAt(nA, M); this.auto.setColorAt(nA++, TINTE_AUTO[a.colore % TINTE_AUTO.length]); } }
      else if (a.genere === 1) { if (a.inPiu && !this.inPiu) continue; if ((d2 > 62500 && a.rado) || (d2 > 22500 && (a.rado & 1)) || a.sorte > soglia) continue; if (d2 > rG2) continue; dentroG++; if (nG >= maxG) continue; P.set(a.x, quota(a.x, a.z) + Math.abs(Math.sin(a.d * 3.6)) * 0.035, a.z); Q.setFromAxisAngle(Y, ang); { const alto = this.fp?.dati?.avatar ? 0.94 + (a.colore >> 4) % 6 * 0.024 : 1; S.set(alto, alto, alto); (this.passanti ??= [])[nG] = a; this.gente.setMatrixAt(nG, M.compose(P, Q, S)); S.set(1, 1, 1); } this.gente.setColorAt(nG++, this.fp ? this.fp.tinte[a.colore % this.fp.tinte.length] : TINTE_GENTE[a.colore % TINTE_GENTE.length]); }
      else if (a.genere === 2) { if (nB >= maxB) continue; P.set(a.x, quota(a.x, a.z), a.z); Q.setFromAxisAngle(Y, ang); this.bus.setMatrixAt(nB, M.compose(P, Q, S)); this.bus.setColorAt(nB++, this.tinteBus[a.colore % this.tinteBus.length]); }
      else if (this.ruote) { if (nR >= maxR) continue; const f = this.fr, quale = a.genere === 4 ? a.colore % f.ciclisti : f.ciclisti + a.colore % Math.max(1, f.quanti - f.ciclisti); // ciclisti e scooter: sagome a tre viste
        P.set(a.x, quota(a.x, a.z), a.z); Q.setFromAxisAngle(Y, ang); this.ruote.setMatrixAt(nR, M.compose(P, Q, S)); this.ruote.setColorAt(nR++, f.tinte[quale + f.quanti * (a.colore % 3)]); }
    }
    vicini.length = tieni;
    if (dentroG > maxG * 0.97) this.rG = Math.max(50, this.rG * 0.96); else if (dentroG < maxG * 0.82) this.rG = Math.min(raggio, this.rG * 1.03 + 0.5);
    this.gabbiani.aggiorna(dt, cx, cz, Math.min(520, raggio * 1.4), this.seraOra); if (!this.inPiu) this.gabbiani.mesh.count = 0;
    this.vicini.gente = vicG; this.vicini.auto = vicA; this.vicini.mezzo = mezzoG; this.vicini.mezzoD = Math.sqrt(mezzoD);
    for (const B of this.barcheInMarcia ?? []) if (B) for (const [m, n] of [[B.vicino, B.nV], [B.lontano, B.nL]]) if (m) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    this.quanteBarche = nBarche; this.quanteAuto = nA + nB + nR + this.gabbiani.mesh.count; /* anche i gabbiani: finché ce n'è uno in scena, quando si guarda da troppo lontano la pagina chiama ferma() */ this.auto.count = vere.length ? 0 : nA; this.gente.count = nG; this.bus.count = nB; vere.forEach((m, k) => { m.count = nV[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
    vereL.forEach((m, k) => { if (m) { m.count = nL[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } });
    for (const m of [this.auto, this.gente, this.bus]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    if (this.ruote) { this.ruote.count = nR; this.ruote.instanceMatrix.needsUpdate = true; this.ruote.instanceColor.needsUpdate = true; }
  }
}
