// Venezia 3D: la scena, i quattro modi di visita (dall'alto, in volo con uno spirito luminoso, in bicicletta, in barca), il cielo, le etichette.
// La città la costruiscono gli operai (operaio.js); l'acqua è in acqua.js, le barche in barche.js.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { creaCielo } from './cielo.js';
import { creaLuce } from './luce.js';
import { caricaAlberi } from './alberi.js';
import { creaVerde } from './verde.js';
import { caricaPersone, caricaSagome } from './persone.js';
import { Vivi } from './vivi.js';
import { Suoni } from './suoni.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Tessere, VERDI } from './tessere.js';
import { caricaModelli, Vicini, riflessi } from './modelli.js';
import { creaMateriali } from './materiali.js';
import { Vita, TINTE_AUTO } from './vita.js';
import { Piedi, Barca, barcaSemplice } from './giro.js';
import { Bici } from './bici.js';
import { Drone, VOLO } from './drone.js';
import { SPIRITI, REGOLE } from './spiriti.js';

// ---------- profilo di qualità ----------
const par = new URLSearchParams(location.search);
const chiesto = par.get('qualita');
const telefono = chiesto ? chiesto === 'telefono' : matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
globalThis.__veneziaFine = telefono ? 1 : 2; /* archi e colonne dei luoghi fatti a mano: sui computer il doppio dei lati */
const nuclei = navigator.hardwareConcurrency || 4;
const tela = document.getElementById('vista');
const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
// la scheda grafica che il browser sta usando: su una dedicata (GeForce, Radeon RX, Arc, Apple M) si parte dal profilo alto
const schedaGrafica = (() => { try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch { return ''; } })();
const nomeScheda = (/ANGLE \([^,]+,\s*([^,(]+)/.exec(schedaGrafica)?.[1] ?? schedaGrafica).replace(/\s+/g, ' ').trim().slice(0, 44) || 'non dichiarata';
const forte = !telefono && /nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|arc\(tm\) [ab]|apple m\d/i.test(schedaGrafica);
const alta = chiesto ? chiesto === 'alta' : forte;
const Q = telefono
  ? { nome: 'telefono', pixel: 1.3e6, rapporto: 2, ombra: 1024, pxVicino: 512, pxLontano: 256, pxBici: 1024, fineFinoA: 480, finissimoFinoA: 230, raggioMax: 1700, raggioBici: 800, scarica: true, alberi: 0.4, alberiFini: false, alberiFiniFinoA: 0, alberiFinoA: 900, dettagliFinoA: 260, ombreAlberi: false, operai: 2, rilievo: false, auto: 26, gente: 110, bus: 4, ruote: 12, piccioni: 60, occlusione: false, ortoPx: 320, autoVere: 16, autoVereFinoA: 45, autoVereVicino: 18, alberiVeri: 0, alberiVeriFinoA: 0 }
  : { nome: alta ? 'alta' : 'computer', pixel: 9e6, pixelAO: alta ? 8e6 : 5e6, rapporto: alta ? 2 : 1.5, ombra: alta ? 4096 : 2048, pxVicino: 1024, pxLontano: 256, pxBici: 2048, fineFinoA: 760, finissimoFinoA: 330, raggioMax: 9000, raggioBici: 1500, scarica: false, alberi: 1, alberiFini: true, alberiFiniFinoA: 520, alberiFinoA: 2000, dettagliFinoA: 800, ombreAlberi: true, operai: Math.min(4, Math.max(2, nuclei - 2)), rilievo: true, auto: alta ? 150 : 110, gente: alta ? 1100 : 900, bus: 14, ruote: alta ? 90 : 70, piccioni: 260, occlusione: par.get('occlusione') !== 'no', ortoPx: 0, autoVere: alta ? 90 : 60, autoVereFinoA: alta ? 120 : 85, autoVereVicino: alta ? 46 : 32, alberiVeri: 90, alberiVeriFinoA: 110 };

// ---------- dati di base ----------
const [indice, rilievoBuf, lontanoBuf] = await Promise.all([
  fetch('/venezia-3d/data/indice.json').then(r => r.json()), fetch('/venezia-3d/data/rilievo.bin').then(r => r.arrayBuffer()), fetch('/venezia-3d/data/lontano.bin').then(r => r.arrayBuffer()),
]);
const R = indice.rilievo, rilievo = new Int16Array(rilievoBuf), MONDO = indice.mondo, LATO = indice.lato;
let tessereRif = null; // la quota di calpestio viene dalla griglia del suolo delle tessere: un metro sulla terra, zero sull'acqua, di più sui ponti
function quota(x, z) { return tessereRif ? tessereRif.piano(x, z) : 1; }

// ---------- scena ----------
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.7;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 4, 80000);
scene.fog = new THREE.Fog('#c8d5e0', 700, 16000);

const cielo = creaCielo({ scene, leggero: telefono, alCarico: () => rifaAmbiente() });
// l'ambiente che si specchia in cromature, vetri e carrozzerie: la cupola del cielo, ridisegnata quando cambia l'ora
const pmrem = new THREE.PMREMGenerator(renderer), scenaCielo = new THREE.Scene(), specchi = []; let ambiente = null, tAmbiente = 0, ultimoAmbiente = 0;
scenaCielo.add(new THREE.Mesh(cielo.cupola.geometry, cielo.cupola.material));
function rifaAmbiente() { ultimoAmbiente = performance.now(); const prima = ambiente; ambiente = pmrem.fromScene(scenaCielo, 0, 0.1, 10); for (const [m, k] of specchi) { if (!m.envMap) m.needsUpdate = true; m.envMap = ambiente.texture; m.envMapIntensity = k; } prima?.dispose(); }
function specchia(m, k = 1) { specchi.push([m, k]); if (ambiente) { m.envMap = ambiente.texture; m.envMapIntensity = k; m.needsUpdate = true; } }
riflessi.usa = specchia;
const sole = new THREE.DirectionalLight('#fff3e0', 3); sole.castShadow = true; sole.shadow.mapSize.setScalar(Q.ombra); sole.shadow.camera.near = 200; sole.shadow.camera.far = 7000; scene.add(sole, sole.target);
const volta = new THREE.HemisphereLight('#bcd3ee', '#a29b8b', 1.1); scene.add(volta);
const versoSole = new THREE.Vector3(), BIANCO = new THREE.Color(1, 1, 1); let sera = 0;


// l'ora del giorno: dove sta il sole, i colori della luce e del cielo, l'esposizione, la foschia e la nebbia di laguna stanno in luce.js
function impostaOra(ora) { luce.imposta(ora); }

// ---------- città ----------
const anisotropia = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const materiali = creaMateriali({ anisotropia, rilievo: Q.rilievo, leggero: telefono, facciate: par.get('facciate') !== 'no', cielo: par.get('vetri') === 'piatti' ? null : cielo.uniformi });
// la luce del giorno e la nebbia (luce.js); a ogni cambio si rifà, con calma, l'ambiente che si specchia nei metalli e nei vetri
materiali.uniformi.uVersoSole.value = versoSole; /* i muri sanno da dove arriva il sole: le ombre dei serramenti */
const luce = creaLuce({ scene, renderer, sole, volta, cielo, uniformi: materiali.uniformi, versoSole, alCambio: s => { sera = s.sera; clearTimeout(tAmbiente); tAmbiente = setTimeout(rifaAmbiente, performance.now() - ultimoAmbiente > (telefono ? 1600 : 700) ? 0 : 250); } }); // si rifà quando l'ora si ferma; se scorre da sola, ogni tanto
const modelli = par.get('modelli') === 'no' ? { auto: [], albero: [], arredo: [], barche: [] } : await caricaModelli({ uniformi: materiali.uniformi, anisotropia, autoVecchie: par.get('auto') === 'vecchie', telefono }); // auto, alberi e arredi veri (public/modelli); senza, restano le sagome
const senzaFoto = par.get('persone') === 'no';
const [fotoPersone, fotoSeduti, fotoRuote] = senzaFoto ? [null, null, null] : await Promise.all([caricaPersone({ anisotropia }), caricaSagome('seduti', { anisotropia, alta: 1.27, viste: 1 }), null]);
const fotoBus = null;
const vita = new Vita({ scene, quota, qualita: Q, uniformi: materiali.uniformi, modelli, fotoPersone, fotoSeduti, fotoRuote, fotoBus });
materiali.uniformi.uTempo = vita.tempo; // il tempo che scorre: lo usano il vento negli alberi, l'acqua, le ali
if (modelli.barche?.length) vita.usaBarche(modelli.barche, modelli.tinteBarche);
// ---------- la laguna: la superficie dell'acqua, coi riflessi (acqua.js) ----------
let acqua = null;
try { const { creaAcqua } = await import('./acqua.js'); acqua = creaAcqua({ renderer, scene, camera, uniformi: materiali.uniformi, cielo, qualita: { riflessi: par.get('riflessi') === 'no' ? 0 : telefono ? 0 : alta ? 1 : 0.5, onde: telefono ? 0.6 : 1 } }); }
catch (e) { console.warn('acqua: resta una superficie semplice', e);
  const piana = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3d6b6e', roughness: 0.18, metalness: 0 })); piana.receiveShadow = true; scene.add(piana); specchia(piana.material, 1.2); }
const fotoAlberi = par.get('alberi') === 'no' ? null : await caricaAlberi({ uniformi: materiali.uniformi, anisotropia, ombre: Q.ombreAlberi });
if (fotoAlberi) Q.alberiVeriFinoA = 0; // con gli alberi fotografici i modelli di vicino non servono
// i luoghi rifatti a mano (public/src/luoghi): San Marco, Rialto, il Canal Grande, la Salute. Ognuno può togliere dalle tessere il solido generico del suo edificio.
const cime = new Map(); let luoghiFatti = null;
if (par.get('luoghi') !== 'no') try { const m = await import('./luoghi/indice.js'); luoghiFatti = await m.costruisci({ lista: indice.monumenti, anisotropia, uniformi: materiali.uniformi, qualita: Q, telefono, specchia }); if (luoghiFatti?.gruppo) { if (par.get('grana') !== 'no') luoghiFatti.gruppo.traverse(o => { for (const mt of [].concat(o.material ?? [])) materiali.rifinisci(mt); }); scene.add(luoghiFatti.gruppo); } /* la grana della pietra sui luoghi fatti a mano */ for (const [n, c] of luoghiFatti?.cime ?? []) cime.set(n, c); } catch (e) { console.warn('luoghi rifatti a mano non disponibili:', e); }
const senzaCorpo = luoghiFatti?.senzaCorpo ?? [];
const tessere = new Tessere({ scene, indice, rilievo, qualita: Q, anisotropia, materiali, vita, fotoAlberi, senzaCorpo }); tessereRif = tessere;
// le persone in tre dimensioni attorno a chi guarda (avatar Rocketbox): oltre restano le sagome degli stessi avatar. Se il modulo non si carica restano le sagome.
let folla = null;
if (!telefono && !senzaFoto) import('./folla3d.js').then(m => m.caricaFolla3D({ scene, quota, qualita: Q, uniformi: materiali.uniformi, anisotropia, vita, tessere, renderer })).then(f => { folla = f; }).catch(e => console.warn('folla3d:', e));
// in bici (bici.js) e in barca (giro.js). La barca di chi guida è una di quelle di barche.js, se ci sono.
const piedi = new Piedi({ tessere, mondo: MONDO }); scene.add(camera); /* il cammino resta solo per i collaudi: in pagina si va in bici */
const bici = new Bici({ scene, tessere, mondo: MONDO }); bici.aggancia(camera); for (const m of bici.cabina.lucidi) specchia(m, 1.1);
const barca = (() => { const B = modelli.barche ?? [], mod = B.find(m => m.v.genere === 'barchino' && m.v.uso === 'marcia') ?? B.find(m => m.v.genere === 'barchino') ?? B.find(m => m.v.genere === 'topo');
  if (!mod) return new Barca({ scene, tessere, mondo: MONDO, modello: barcaSemplice(), lunga: 5, larga: 1.5 });
  const m = new THREE.InstancedMesh(mod.geo, mod.materiali, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color('#1f4a63')); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return new Barca({ scene, tessere, mondo: MONDO, modello: m, lunga: mod.v.lunghezza ?? 5, larga: mod.v.larghezza ?? 1.6 }); })();
const drone = new Drone({ scene, quota, tessere, mondo: MONDO, specchia });
const vicini = new Vicini({ scene, modelli, tessere, uniformi: materiali.uniformi, qualita: Q });
// il verde da vicino: alberi veri al posto delle fotografie, e vasi, siepi, cespugli, rampicanti, aiuole, erba
const verde3d = par.get('verde') === 'no' ? null : await creaVerde({ scene, tessere, fotoAlberi, uniformi: materiali.uniformi, qualita: Q, anisotropia, quota, ombre: Q.ombreAlberi }).catch(e => { console.warn('verde non disponibile:', e); return null; });
// i dettagli vivi (piccioni, fontane) e i suoni
const suoni = new Suoni();
const vivi = new Vivi({ scene, quota, tempo: vita.tempo, qualita: Q, specchia, alVolo: (s, paura) => { if (dentro || camera.position.distanceTo(controlli.target) < 260) suoni.colpo('piccioni-volo', paura ? 0.7 : 0.35); } });
tessere.onCarica = t => vivi.entra(t.i + '_' + t.j, t); tessere.onTogli = t => vivi.esce(t.i + '_' + t.j);
// l'acqua da vicino: la mappa dei canali stretti (aperto.js), le scie delle barche (scie.js), l'acqua alta in piazza (acqua-alta.js)
let scie = null, acquaAlta = null;
if (acqua?.usaAperto) try {
  const [A, S, P] = await Promise.all([import('./aperto.js'), import('./scie.js'), import('./acqua-alta.js')]);
  const aperto = A.creaAperto({ lato: indice.lato, tessere: indice.tessere }), primaCarica = tessere.onCarica; acqua.usaAperto(aperto);
  tessere.onCarica = t => { primaCarica?.(t); aperto.entra(t); }; for (const t of tessere.mappa.values()) aperto.entra(t);
  if (par.get('scie') !== 'no') scie = S.creaScie({ renderer, acqua, vita, livello: telefono ? 1 : 2 });
  acquaAlta = P.creaAcquaAlta({ renderer, scene, acqua, cielo, uniformi: materiali.uniformi, leggera: telefono });
  window.__aria = { luce, aperto, scie, acquaAlta };
} catch (e) { console.warn('scie, canali stretti e acqua alta non disponibili:', e); }
// ---------- volo ----------
const controlli = new MapControls(camera, tela);
Object.assign(controlli, { enableDamping: true, dampingFactor: 0.09, zoomToCursor: true, minDistance: 70, maxDistance: 6500, maxPolarAngle: 1.36, minPolarAngle: 0.05, panSpeed: 1.1, rotateSpeed: 0.55, zoomSpeed: 1.1 });
const CENTRO = indice.monumenti.find(m => m.chiave === 'sanMarco') ?? { x: 0, z: 0, quota: 1 };
controlli.target.set(CENTRO.x - 180, 1, CENTRO.z + 120);
const sf = new THREE.Spherical(3400, 0.55, 0); camera.position.setFromSpherical(sf).add(controlli.target);
controlli.update();

let volo = null;
function vola(dove, raggio, polare, durata = 1.7, azimut = null) {
  const da = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controlli.target));
  let a1 = azimut ?? da.theta; while (a1 - da.theta > Math.PI) a1 -= 2 * Math.PI; while (a1 - da.theta < -Math.PI) a1 += 2 * Math.PI;
  volo = { t: 0, durata, t0: controlli.target.clone(), t1: new THREE.Vector3(dove.x, dove.quota ?? quota(dove.x, dove.z), dove.z), da, a: new THREE.Spherical(raggio, polare ?? da.phi, a1) };
}
const fermaVolo = () => { volo = null; };
for (const ev of ['pointerdown', 'wheel', 'touchstart']) tela.addEventListener(ev, fermaVolo, { passive: true });

const tasti = new Set();
addEventListener('keydown', e => { if (e.target instanceof HTMLInputElement) return; tasti.add(e.code); if (/^(Arrow|Key[WASDQERFC]|Space|Page)/.test(e.code)) { fermaVolo(); if (/^(Arrow|Space|Page)/.test(e.code)) e.preventDefault(); } if (e.code === 'KeyB') cambiaModo(); if (e.code === 'KeyG' && inDrone) impostaFigura(SPIRITI[(SPIRITI.indexOf(drone.figura) + 1) % SPIRITI.length]); if (e.code === 'Digit1') impostaModo('alto'); if (e.code === 'Digit2') impostaModo('drone'); if (e.code === 'Digit3') impostaModo('bici'); if (e.code === 'Digit4') impostaModo('barca'); if (e.code === 'KeyV' && dentro) { const chi = inBici ? bici : barca; chi.prima = !chi.prima; chi.primo = true; misura(); mostraGuida(); } });
addEventListener('keyup', e => tasti.delete(e.code)); addEventListener('blur', () => tasti.clear());
const avanti = new THREE.Vector3(), destra = new THREE.Vector3(), scarto = new THREE.Vector3();
function tastiera(dt) {
  if (!tasti.size) return;
  const d = camera.position.distanceTo(controlli.target), passo = d * 0.9 * dt;
  camera.getWorldDirection(avanti); avanti.y = 0; avanti.normalize(); destra.set(-avanti.z, 0, avanti.x);
  const f = (tasti.has('KeyW') || tasti.has('ArrowUp') ? 1 : 0) - (tasti.has('KeyS') || tasti.has('ArrowDown') ? 1 : 0), l = (tasti.has('KeyD') || tasti.has('ArrowRight') ? 1 : 0) - (tasti.has('KeyA') || tasti.has('ArrowLeft') ? 1 : 0);
  if (f || l) { scarto.copy(avanti).multiplyScalar(f * passo).addScaledVector(destra, l * passo); controlli.target.add(scarto); camera.position.add(scarto); }
  const giro = (tasti.has('KeyQ') ? 1 : 0) - (tasti.has('KeyE') ? 1 : 0), zoom = (tasti.has('KeyF') ? 1 : 0) - (tasti.has('KeyR') ? 1 : 0);
  if (giro || zoom) { const s = new THREE.Spherical().setFromVector3(scarto.copy(camera.position).sub(controlli.target)); s.theta += giro * dt * 1.1; s.radius = THREE.MathUtils.clamp(s.radius * (1 + zoom * dt * 1.2), controlli.minDistance, controlli.maxDistance); camera.position.setFromSpherical(s).add(controlli.target); }
}

const $ = id => document.getElementById(id);
const scheda = $('scheda');

// ---------- etichette: il nome a fianco, legato al luogo da un filo ----------
const strato = document.getElementById('luoghi-3d'), elenco = document.getElementById('elenco');
const luoghi = indice.monumenti.filter(m => m.etichetta).map(m => {
  const el = document.createElement('div'); el.className = 'luogo';
  el.innerHTML = '<i class="punto"></i><i class="filo"></i><button class="nome" type="button"><b></b><small></small></button>';
  el.querySelector('b').textContent = m.nome; el.querySelector('small').textContent = m.nota ?? '';
  const cima = cime.get(m.n) ?? m.alt, apri = () => vai(m, cima);
  el.querySelector('button').addEventListener('click', apri); strato.append(el);
  const voce = document.createElement('button'); voce.type = 'button'; voce.textContent = m.nome; voce.addEventListener('click', apri); elenco.append(voce);
  return { m, el, voce, ancora: new THREE.Vector3(m.x, m.quota + cima + 2, m.z), larga: 30 + m.nome.length * 7.6, vista: false };
});
const pv = new THREE.Vector3();
// il riquadro di un elemento della pagina, riletto due volte al secondo: chiederlo a ogni fotogramma costringe il browser a rifare l'impaginazione
const _rett = new Map(), rettDi = el => { let r = _rett.get(el); const ora = performance.now(); if (!r || ora - r.t > 400) { const b = el.getBoundingClientRect(); _rett.set(el, r = { t: ora, left: b.left, top: b.top, right: b.right, bottom: b.bottom }); } return r; };
function etichette(w, h) {
  const occupati = []; let vicino = null, dMin = 260;
  // da bassa quota i monumenti lontani stanno dietro le case: la loro etichetta finirebbe sopra un edificio qualunque
  const finoA = dentro ? 220 : Math.min(3400, Math.max(inDrone ? 150 : 260, (camera.position.y - quota(camera.position.x, camera.position.z)) * 16));
  if (!scheda.hidden) { const b = rettDi(scheda); occupati.push({ x0: b.left - 20, y0: b.top - 20, x1: b.right + 6, y1: b.bottom + 6, fisso: true }); }
  if (modo !== 'alto') { const b = rettDi(cruscottoBici); occupati.push({ x0: b.left - 20, y0: b.top - 20, x1: b.right + 12, y1: b.bottom + 12, fisso: true }); } // il riquadro con la via e la velocità: le etichette non ci passano sotto
  for (const l of luoghi) { const d = Math.hypot(l.m.x - controlli.target.x, l.m.z - controlli.target.z); if (d < dMin) { dMin = d; vicino = l; } }
  for (const l of luoghi) {
    pv.copy(l.ancora).project(camera);
    const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h, d = camera.position.distanceTo(l.ancora);
    let ok = pv.z < 1 && x > -40 && x < w + 40 && y > 10 && y < h + 40 && d < finoA;
    const r = { x0: x + 24, y0: y - 52, x1: x + 34 + l.larga, y1: y - 20 };
    if (ok && occupati.some(o => (o.fisso || l !== vicino) && r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0)) ok = false;
    if (ok) occupati.push(r);
    if (ok !== l.vista) { l.vista = ok; l.el.classList.toggle('vista', ok); }
    if (ok) l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    l.el.classList.toggle('vicino', l === vicino); l.voce.classList.toggle('qui', l === vicino);
  }
}

// ---------- interfaccia ----------
$('chiudi-scheda').addEventListener('click', () => { scheda.hidden = true; $('apri-scheda').hidden = false; });
$('apri-scheda').addEventListener('click', () => { scheda.hidden = false; $('apri-scheda').hidden = true; });
if (telefono) { scheda.hidden = true; $('apri-scheda').hidden = false; }
const cursore = $('ora'), oraTesto = $('ora-testo'); let oraOra = Number(cursore.value);
const scriviOra = v => { oraOra = v; impostaOra(v); const m = Math.round(v * 60) % 1440; oraTesto.textContent = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const mostraOra = () => scriviOra(Number(cursore.value));
// Il giorno che scorre da solo: dall'alba al tramonto nel tempo scelto (30 secondi, un minuto, cinque), poi la notte passa in due secondi e
// mezzo e si ricomincia. ALBA e TRAMONTO sono le ore in cui il sole è sei gradi sotto l'orizzonte: il chiarore comincia e finisce lì.
// Toccare il cursore dell'ora lo ferma. Dall'indirizzo: ?ciclo=60 (i secondi).
const ALBA = 5.4, TRAMONTO = 21.2, NOTTE = 2.5, cicloBtn = $('ciclo-btn'), cicloDura = $('ciclo-dura'); let ciclo = 0;
function impostaCiclo(sec) { ciclo = Math.min(3600, Math.max(0, Number(sec) || 0)); if (ciclo && ciclo < 10) ciclo = 10; cicloBtn.setAttribute('aria-pressed', String(ciclo > 0)); cicloDura.hidden = !ciclo; if (ciclo && [...cicloDura.options].some(o => Number(o.value) === ciclo)) cicloDura.value = String(ciclo); return ciclo; }
function avanzaGiorno(dt) { if (!ciclo) return; let v = oraOra; v += dt * (v >= ALBA && v < TRAMONTO ? (TRAMONTO - ALBA) / ciclo : (24 - TRAMONTO + ALBA) / NOTTE); if (v >= 24) v -= 24; cursore.value = v; scriviOra(v); }
cicloBtn.addEventListener('click', e => { impostaCiclo(ciclo ? 0 : Number(cicloDura.value)); e.currentTarget.blur(); });
cicloDura.addEventListener('change', () => { impostaCiclo(Number(cicloDura.value)); cicloDura.blur(); }); // senza, la scelta si tiene la tastiera
cursore.addEventListener('input', () => { impostaCiclo(0); mostraOra(); }); mostraOra();
if (par.get('ciclo')) impostaCiclo(par.get('ciclo') === 'si' ? 60 : par.get('ciclo'));
cursore.addEventListener('change', () => cursore.blur()); // altrimenti il cursore si tiene la tastiera e i tasti di guida non rispondono più
$('misure-btn').addEventListener('click', () => { const m = $('misure'); m.hidden = !m.hidden; $('misure-btn').setAttribute('aria-pressed', String(!m.hidden)); });
// la nebbia di laguna e l'acqua alta in Piazza San Marco: due pulsanti della barra; si accendono anche dall'indirizzo (?nebbia=si, ?acqua-alta=si)
for (const [id, fa, acceso] of [['nebbia-btn', (si, subito) => luce.nebbia(si, subito), par.get('nebbia') === 'si'], ['acqua-alta-btn', acquaAlta ? (si, subito) => acquaAlta.imposta(si, subito) : null, par.get('acqua-alta') === 'si']]) {
  const b = $(id); if (!b) continue; if (!fa) { b.hidden = true; continue; }
  b.addEventListener('click', () => { const si = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(si)); fa(si, false); });
  if (acceso) { b.setAttribute('aria-pressed', 'true'); fa(true, true); }
}
// ---------- i comandi a schermo: la prima volta che si sceglie un modo compare al centro una scheda coi tasti disegnati, e sparisce al
// primo movimento. Il pulsante «?» della barra la riapre. Quali modi si sono già visti resta scritto nel browser ----------
const COMANDI = {
  alto: { titolo: "Dall'alto", tasti: [[['Trascinare'], 'spostarsi sulla città', 1], [['Tasto destro'], 'ruotare la vista', 1], [['Rotella'], 'avvicinarsi e allontanarsi', 1]],
    dita: [[['Un dito'], 'spostarsi sulla città'], [['Due dita'], 'ruotare e avvicinarsi']] },
  drone: { titolo: 'In volo', tasti: [[['W', 'A', 'S', 'D'], 'muoversi'], [['Maiusc'], 'accelerare (tenendolo premuto)'], [['Spazio'], 'salire'], [['C'], 'scendere'], [['Q', 'E'], 'ruotare'], [['G'], 'cambiare figura'], [['Clic sulla scena'], 'guardare col mouse', 1]],
    dita: [[['Leva sinistra'], 'muoversi; spinta a fondo, accelera'], [['Leva destra'], 'ruotare e cambiare quota'], [['Trascinare'], 'guardare attorno']], nota: 'Salire e scendere anche con la rotella. Sotto i ponti si passa, volando bassi sull\'acqua.', notaDita: 'Sotto i ponti si passa, volando bassi sull\'acqua.' },
  bici: { titolo: 'In bici', tasti: [[['W'], 'pedalare'], [['A', 'D'], 'sterzare'], [['S'], 'frenare'], [['Maiusc'], 'andare più forte'], [['V'], 'cambiare vista'], [['Clic sulla scena'], 'guardarsi attorno', 1]],
    dita: [[['Tenere premuto'], 'pedalare'], [['Trascinare di lato'], 'sterzare'], [['Trascinare in basso'], 'frenare']], nota: 'Valgono anche le frecce.' },
  barca: { titolo: 'In barca', tasti: [[['W'], 'avanzare'], [['A', 'D'], 'virare'], [['S'], 'rallentare e andare indietro'], [['Maiusc'], 'dare più motore'], [['V'], 'cambiare vista']],
    dita: [[['Tenere premuto'], 'avanzare'], [['Trascinare di lato'], 'virare'], [['Trascinare in basso'], 'rallentare']], nota: 'Valgono anche le frecce. Nei rii stretti la barca si tiene da sola lontana dalle rive.', notaDita: 'Nei rii stretti la barca si tiene da sola lontana dalle rive.' },
};
const schedaComandi = $('comandi'), comandiVisti = (() => { try { return new Set(JSON.parse(localStorage.getItem('venezia-comandi') ?? '[]')); } catch { return new Set(); } })(); let tComandi = 0, comandiSu = false;
function mostraComandi(sempre = false) {
  if (!sempre && (comandiVisti.has(modo) || par.get('comandi') === 'no')) return false;
  const c = COMANDI[modo], corpo = $('comandi-corpo'); $('comandi-titolo').textContent = c.titolo; corpo.textContent = '';
  for (const [nomi, che, gesto] of tocco ? c.dita : c.tasti) { const a = document.createElement('div'); a.className = 'tasti';
    for (const n of nomi) { const k = document.createElement('kbd'); k.textContent = n; if (tocco || gesto) k.className = 'gesto'; a.append(k); }
    const b = document.createElement('span'); b.textContent = che; corpo.append(a, b); }
  schedaComandi.querySelector('p')?.remove(); const nota = tocco ? c.notaDita : c.nota; if (nota) { const n = document.createElement('p'); n.textContent = nota; schedaComandi.append(n); }
  schedaComandi.hidden = false; requestAnimationFrame(() => schedaComandi.classList.add('su')); comandiSu = true; tComandi = performance.now();
  if (!comandiVisti.has(modo)) { comandiVisti.add(modo); try { localStorage.setItem('venezia-comandi', JSON.stringify([...comandiVisti])); } catch {} }
  return true;
}
function nascondiComandi(subito = false) { if (!comandiSu || (!subito && performance.now() - tComandi < 900)) return; comandiSu = false; schedaComandi.classList.remove('su'); setTimeout(() => { if (!comandiSu) schedaComandi.hidden = true; }, 400); }
addEventListener('keydown', e => { if (e.code === 'Escape') nascondiComandi(true); else if (/^(Arrow|Key[WASDQERFVC]|Space|Shift|Page)/.test(e.code)) nascondiComandi(); });
addEventListener('pointerdown', e => { if (comandiSu && e.target instanceof Element && !schedaComandi.contains(e.target) && !e.target.closest('.barra, #stili, .scheda')) nascondiComandi(); });
tela.addEventListener('wheel', () => nascondiComandi(), { passive: true });
$('chiudi-comandi').addEventListener('click', () => nascondiComandi(true));
$('comandi-btn').addEventListener('click', e => { if (comandiSu) nascondiComandi(true); else { mostraComandi(true); guida.classList.add('via'); } e.currentTarget.blur(); });

const guida = $('guida'), tocco = matchMedia('(pointer: coarse)').matches; let tGuida = 0, dentro = false, inBici = false, inBarca = false, inDrone = false, modo = 'alto';
function mostraGuida() {
  guida.textContent = inDrone ? (tocco ? 'Leva sinistra per muoversi (a fondo accelera) · leva destra per ruotare e cambiare quota · trascinare per guardare' : 'W A S D per muoversi · Maiusc per accelerare · Spazio sale, C scende (anche con la rotella) · Q ed E per ruotare · clic sulla scena per guardare')
    : inBici ? (tocco ? 'Tenere premuto per pedalare · trascinare di lato per sterzare · verso il basso per frenare' : 'W per pedalare · A e D per sterzare · S per frenare · Maiusc per andare più forte · clic sulla scena per guardarsi attorno · ' + (bici.prima ? 'V per la vista da dietro' : 'V per la vista dal manubrio'))
    : inBarca ? (telefono ? 'Tenere premuto per avanzare · trascinare di lato per virare · verso il basso per rallentare' : 'W per avanzare · A e D per virare · S per rallentare e andare indietro · Maiusc per andare più forte · ' + (barca.prima ? 'V per la vista da dietro' : 'V per la vista da bordo'))
    : (telefono ? 'Un dito per spostarsi · due dita per ruotare e avvicinarsi' : 'Trascinare per spostarsi · tasto destro per ruotare · rotella per avvicinarsi');
  /* la prima volta di ogni modo i comandi stanno nella scheda al centro; poi basta la riga in alto */
  if (mostraComandi()) { guida.classList.add('via'); clearTimeout(tGuida); return; } nascondiComandi(true);
  guida.classList.remove('via'); clearTimeout(tGuida); tGuida = setTimeout(() => guida.classList.add('via'), 9000);
}
mostraGuida();

// ---------- in bici e in barca ----------
const tasto = { gas: 0, freno: 0, sterzo: 0, corsa: false }, dito = { giu: false, x0: 0, y0: 0, x: 0, y: 0 };
const cruscottoBici = $('in-sella'), viaTesto = $('via'), velTesto = $('velocita'), modiBtn = [...document.querySelectorAll('#modi button')], quotaVolo = $('quota-volo'), altTesto = $('altezza'), leve = $('leve');
const soloCalli = cl => cl === 3 || cl === 4, soloCanali = cl => cl === 6;
function parti(x, z, dir) { // in bici sulla calle più vicina al punto, in barca sul canale più vicino, rivolti lungo la via
  const v = tessere.viaVicina(x, z, inBarca ? 500 : 300, false, inBarca ? soloCanali : soloCalli);
  if (!inBarca) {
    // in bici: chi è già all'aperto (una piazza, una riva) resta dov'è e guarda dove guardava; chi è sull'acqua o dentro un isolato va sulla calle più vicina
    const largo = tessere.calpestabile(x, z) && [0, 1, 2, 3, 4, 5, 6, 7].every(a => spazioLibero(x, z, Math.cos(a * 0.7854), Math.sin(a * 0.7854), 2.5) >= 2.5);
    const fuori = largo && (!v || (v.dist < 60 && (v.dist < 0.5 || spazioLibero(x, z, (v.x - x) / v.dist, (v.z - z) / v.dist, v.dist) >= v.dist)));
    if (!fuori && v) { let verso = v.ux * Math.cos(dir) - v.uz * Math.sin(dir) < 0 ? -1 : 1; x = v.x; z = v.z;
      /* lungo la calle, dalla parte dove c'è strada: non con la faccia al muro in fondo a un vicolo cieco */
      if (spazioLibero(x, z, v.ux * verso, v.uz * verso, 9) < 5 && spazioLibero(x, z, -v.ux * verso, -v.uz * verso, 9) > 6) verso = -verso;
      dir = Math.atan2(-v.uz * verso, v.ux * verso); }
    bici.metti(x, z, dir); return; }
  if (v) { const verso = v.ux * Math.cos(dir) - v.uz * Math.sin(dir) < 0 ? -1 : 1; dir = Math.atan2(-v.uz * verso, v.ux * verso); x = v.x; z = v.z;
    /* non incastrati sotto un ponticello o contro una riva: lungo il canale, il primo punto dove la barca sta tutta in acqua e ha strada davanti */
    const fx = Math.cos(dir), fz = -Math.sin(dir), buono = (px, pz) => barca.libera(px, pz, dir) && barca.libera(px + fx * 4, pz + fz * 4, dir);
    if (!buono(x, z)) for (const d of [3, -3, 6, -6, 10, -10, 15, -15, 22, -22, 30, -30]) if (buono(x + fx * d, z + fz * d)) { x += fx * d; z += fz * d; break; } }
  barca.metti(x, z, dir);
}
// quanti metri liberi ci sono da (x, z) nella direzione (dx, dz), fino a «fino»: contro i muri delle tessere vicine
function spazioLibero(x, z, dx, dz, fino) { let meglio = fino;
  tessere.muriVicini(x + dx * fino / 2, z + dz * fino / 2, fino / 2 + 1, (ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) return;
    const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * dz - (az - z) * dx) / den; if (t > 0 && t < meglio && u >= 0 && u <= 1) meglio = t; });
  return meglio; }
// i quattro modi di visita: dall'alto, col drone, in bici, in barca. Cambiando modo si resta dove si era.
function impostaModo(nuovo) {
  if (nuovo === 'piedi') nuovo = 'bici';
  if (nuovo === modo || !['alto', 'drone', 'bici', 'barca'].includes(nuovo)) return;
  const qui = new THREE.Vector3(); let verso; // dove si era, e verso dove si guardava
  if (modo === 'bici') { qui.copy(bici.pos); verso = bici.prima ? bici.dir : bici.camDir; bici.togli(); }
  else if (modo === 'barca') { qui.copy(barca.pos); verso = barca.prima ? barca.dir : barca.camDir; barca.togli(); }
  else if (modo === 'drone') { qui.copy(drone.pos); verso = drone.dir; drone.togli(); }
  else { qui.copy(controlli.target); verso = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controlli.target)).theta + Math.PI / 2; }
  if (document.pointerLockElement === tela) document.exitPointerLock();
  const prima = modo; modo = nuovo; inBici = modo === 'bici'; inBarca = modo === 'barca'; inDrone = modo === 'drone'; dentro = inBici || inBarca; fermaVolo();
  document.body.classList.toggle('dentro', dentro); document.body.classList.toggle('drone', inDrone);
  for (const b of modiBtn) b.setAttribute('aria-pressed', String(b.dataset.modo === modo));
  cruscottoBici.hidden = modo === 'alto'; quotaVolo.hidden = !inDrone; figureBox.hidden = !inDrone; if (!inDrone) { $('volo').hidden = true; $('regola-btn').setAttribute('aria-expanded', 'false'); } leve.hidden = !(inDrone && tocco); quotaBtn.hidden = !inDrone || tocco; viaTesto.textContent = '';
  controlli.enabled = modo === 'alto'; camera.near = modo === 'alto' ? 4 : 0.28; camera.far = modo === 'alto' ? 80000 : 60000; misura();
  if (dentro) parti(qui.x, qui.z, verso);
  else if (inDrone) { const terra = quota(qui.x, qui.z), daTerra = prima === 'bici' || prima === 'barca'; drone.metti(qui.x, daTerra ? terra + 5 : Math.max(terra + 32, tessere.tetto(qui.x, qui.z) + 8), qui.z, verso, daTerra ? -0.12 : -0.32); }
  else { controlli.target.set(qui.x, quota(qui.x, qui.z), qui.z); camera.position.setFromSpherical(new THREE.Spherical(520, 1.0, verso - Math.PI / 2)).add(controlli.target); controlli.update(); }
  mostraGuida();
}
function cambiaModo() { impostaModo(inBici ? 'alto' : 'bici'); }
for (const b of modiBtn) b.addEventListener('click', () => { impostaModo(b.dataset.modo); b.blur(); });
function vai(m, cima) { // dall'elenco dei luoghi: in volo ci si avvicina; in bici e in barca ci si arriva davanti
  if (inDrone) { const a = drone.dir, d = Math.max(55, cima * 2.2); drone.metti(m.x - Math.cos(a) * d, m.quota + Math.max(14, cima * 0.55), m.z + Math.sin(a) * d, a, -0.1); return; } // davanti al monumento, a mezza altezza
  if (dentro) { const v = tessere.viaVicina(m.x, m.z, inBarca ? 420 : 220, false, inBarca ? soloCanali : soloCalli); if (v) { parti(v.x, v.z, Math.atan2(v.z - m.z, m.x - v.x)); return; } impostaModo('alto'); }
  vola(m, Math.max(230, cima * 5.5), 1.02);
}
// col drone e in bici: il mouse (catturato al primo clic) muove lo sguardo; col drone anche il dito che trascina, e le due leve sugli schermi da toccare
const occhio = { giu: false, id: -1, x: 0, y: 0 };
tela.addEventListener('pointerdown', e => { if (!inDrone && !(inBici && e.pointerType === 'mouse')) return; occhio.giu = true; occhio.id = e.pointerId; occhio.x = e.clientX; occhio.y = e.clientY; try { tela.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'mouse' && document.pointerLockElement !== tela) { try { tela.requestPointerLock()?.catch?.(() => {}); } catch {} } });
tela.addEventListener('pointermove', e => { if (!inDrone && !inBici) return; const chi = inBici ? bici : drone;
  if (document.pointerLockElement === tela) chi.guarda(e.movementX, e.movementY);
  else if (occhio.giu && e.pointerId === occhio.id) { chi.guarda((e.clientX - occhio.x) * 1.7, (e.clientY - occhio.y) * 1.7); occhio.x = e.clientX; occhio.y = e.clientY; } });
for (const ev of ['pointerup', 'pointercancel']) tela.addEventListener(ev, e => { if (e.pointerId === occhio.id) occhio.giu = false; });
function leva(el) { const v = { x: 0, y: 0 }, pomo = el.firstElementChild; let id = null;
  const muovi = e => { const b = el.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / (r * 0.72), y = (e.clientY - b.top - r) / (r * 0.72); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } v.x = x; v.y = -y; pomo.style.transform = `translate(${(x * r * 0.5).toFixed(1)}px,${(y * r * 0.5).toFixed(1)}px)`; };
  el.addEventListener('pointerdown', e => { id = e.pointerId; try { el.setPointerCapture(id); } catch {} muovi(e); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) muovi(e); });
  for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, e => { if (e.pointerId === id) { id = null; v.x = v.y = 0; pomo.style.transform = ''; } });
  return v; }
const levaSx = leva($('leva-sx')), levaDx = leva($('leva-dx')), cDrone = { avanti: 0, lato: 0, su: 0, giro: 0, corsa: 0 };
// la quota del drone: oltre ai tasti, i due pulsanti a destra (si tengono premuti) e la rotella
const quotaBtn = $('quota-btn'); let quotaPuls = 0, quotaRot = 0, quotaRotFino = 0;
for (const bt of quotaBtn.querySelectorAll('button')) { const molla = () => { quotaPuls = 0; bt.classList.remove('premuto'); };
  bt.addEventListener('pointerdown', e => { e.preventDefault(); bt.setPointerCapture(e.pointerId); quotaPuls = Number(bt.dataset.su); bt.classList.add('premuto'); fermaVolo(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) bt.addEventListener(ev, molla); }
let tLevaFondo = 0; // da quando la leva sinistra è spinta a fondo (sugli schermi da toccare è così che si accelera)
function comandiDrone() {
  const k = c => tasti.has(c) ? 1 : 0, lim = v => Math.max(-1, Math.min(1, v));
  cDrone.avanti = lim(k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') + levaSx.y); cDrone.lato = lim(k('KeyD') - k('KeyA') + levaSx.x);
  cDrone.su = lim(Math.max(k('Space'), k('KeyR'), k('PageUp')) - Math.max(k('KeyC'), k('KeyF'), k('PageDown')) + levaDx.y + quotaPuls + (performance.now() < quotaRotFino ? quotaRot : 0)); cDrone.giro = lim(k('KeyQ') + k('ArrowLeft') - k('KeyE') - k('ArrowRight') - levaDx.x);
  if (Math.hypot(levaSx.x, levaSx.y) > 0.94) tLevaFondo ||= performance.now(); else tLevaFondo = 0;
  cDrone.corsa = k('ShiftLeft') || k('ShiftRight') || (tLevaFondo && performance.now() - tLevaFondo > 450) ? 1 : 0; // Maiusc tenuto premuto: si accelera
  return cDrone;
}
// la figura che vola: la scelgono i tre pulsanti a sinistra (o il tasto G), e resta scritta nel browser
const figureBox = $('figure'), figureBtn = [...figureBox.querySelectorAll('button[data-figura]')]; let aggiornaPannelloVolo = null;
function impostaFigura(nome, scrivi = true) { nome = drone.scegli(nome); for (const b of figureBtn) b.setAttribute('aria-checked', String(b.dataset.figura === nome)); if (scrivi) try { localStorage.setItem('venezia-figura', nome); } catch {} aggiornaPannelloVolo?.(); return nome; }
for (const b of figureBtn) b.addEventListener('click', e => { impostaFigura(b.dataset.figura); e.currentTarget.blur(); });
impostaFigura(par.get('figura') ?? (() => { try { return localStorage.getItem('venezia-figura'); } catch { return null; } })() ?? 'musica', false);
tela.addEventListener('pointerdown', e => { if (!inBarca && !(inBici && e.pointerType !== 'mouse')) return; dito.giu = true; dito.x0 = dito.x = e.clientX; dito.y0 = dito.y = e.clientY; try { tela.setPointerCapture(e.pointerId); } catch {} });
tela.addEventListener('pointermove', e => { if (dito.giu) { dito.x = e.clientX; dito.y = e.clientY; } });
for (const ev of ['pointerup', 'pointercancel']) tela.addEventListener(ev, () => { dito.giu = false; });
tela.addEventListener('wheel', e => { if (inDrone) { quotaRot = e.deltaY > 0 ? -1 : 1; quotaRotFino = performance.now() + 320; } if (inBarca) barca.camDist = THREE.MathUtils.clamp(barca.camDist * (e.deltaY > 0 ? 1.12 : 0.89), 5, 42); if (inBici) bici.camDist = THREE.MathUtils.clamp(bici.camDist * (e.deltaY > 0 ? 1.12 : 0.89), 3, 14); }, { passive: true });
function comandi() {
  const su = tasti.has('KeyW') || tasti.has('ArrowUp'), giu = tasti.has('KeyS') || tasti.has('ArrowDown') || tasti.has('Space');
  tasto.gas = su ? 1 : 0; tasto.freno = giu ? 1 : 0; tasto.sterzo = (tasti.has('KeyA') || tasti.has('ArrowLeft') ? 1 : 0) - (tasti.has('KeyD') || tasti.has('ArrowRight') ? 1 : 0); tasto.corsa = tasti.has('ShiftLeft') || tasti.has('ShiftRight');
  if (dito.giu) { const dy = (dito.y - dito.y0) / 70; tasto.sterzo = THREE.MathUtils.clamp(-(dito.x - dito.x0) / 90, -1, 1); if (dy > 0.5) tasto.freno = Math.min(1, dy); else tasto.gas = 1; }
  return tasto;
}
let tVia = 0;
function inSella(ora) { // in bici e in barca: la calle o il canale dove si è, e la velocità
  const chi = inBici ? bici : barca; velTesto.textContent = Math.round(chi.veloce * 3.6);
  if (ora - tVia > 350) { tVia = ora; const v = tessere.viaVicina(chi.pos.x, chi.pos.z, inBarca ? 60 : 26, true, inBarca ? soloCanali : soloCalli); const nome = v && v.dist < v.larga / 2 + (inBarca ? 25 : 7) ? v.nome : ''; if (viaTesto.textContent !== nome) viaTesto.textContent = nome; }
}
function inVolo(ora) { // col drone: la via che si ha sotto (finché si è bassi), la velocità e i metri da terra
  if (ora - tVia < 200) return; tVia = ora; let alto = drone.pos.y - quota(drone.pos.x, drone.pos.z); const sottoPonte = alto < 0; if (sottoPonte) alto = drone.pos.y;
  velTesto.textContent = Math.round(drone.veloce * 3.6); altTesto.textContent = Math.round(alto);
  const v = alto < 40 && !sottoPonte ? tessere.viaVicina(drone.pos.x, drone.pos.z, 30, true) : null, nome = v && v.dist < v.larga / 2 + 9 ? v.nome : ''; if (viaTesto.textContent !== nome) viaTesto.textContent = nome;
}
$('fonti').textContent = indice.fonti;
// i crediti dei modelli e dei suoni: un riquadro che si apre dal piè di pagina.
// I testi vengono da file di dati: entrano nella pagina solo come testo, e i collegamenti solo se portano alle fonti attese.
{ const apri = document.createElement('button'); apri.type = 'button'; apri.textContent = 'Crediti di modelli e suoni'; $('fonti').append(' · ', apri);
  const leggi = u => fetch(u).then(r => r.ok ? r.json() : null, () => null);
  const autoreDi = a => { const m = /taken by\s+([^.]+?)\s*\./i.exec(a ?? ''); return (m ? m[1] : a ?? 'autore non indicato').replace(/\s+/g, ' ').trim().slice(0, 70); };
  const voce = (testo, url, attese) => { const ok = attese.some(x => String(url ?? '').startsWith(x)), e = document.createElement(ok ? 'a' : 'span'); e.textContent = testo; if (ok) { e.href = url; e.target = '_blank'; e.rel = 'noopener noreferrer'; } return e; };
  const gruppi = (righe, attese) => { const per = new Map(); // un capoverso per autore e licenza, con dentro i soggetti
    for (const r of righe) { const k = r.licenza === 'registrazioni di' ? r.autore : r.autore + ' · ' + r.licenza; let l = per.get(k); if (!l) per.set(k, l = new Map()); if (!l.has(r.nome)) l.set(r.nome, r.url); }
    return [...per].map(([k, l]) => { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = k; p.append(b, ' — '); [...l].forEach(([n, u], i) => p.append(i ? ', ' : '', voce(n, u, attese))); return p; }); };
  let pronto = false;
  apri.addEventListener('click', async () => { const r = $('crediti'); if (!r.hidden) { r.hidden = true; return; }
    if (!pronto) { pronto = true; const corpo = $('crediti-corpo'), [fa, fb, su, mo] = await Promise.all([null, null, leggi('/venezia-3d/suoni/suoni.json'), leggi('/venezia-3d/modelli/crediti.json')]);
      const foto = [...(fa ?? []), ...(fb ?? [])].flatMap(f => [...new Set(String(f.soggetto ?? f.titolo ?? '').split(';').map(x => x.split(',')[0].trim()).filter(Boolean))].map(nome => ({ nome, url: f.url, autore: autoreDi(f.autore), licenza: f.licenza ?? '' })));
      const titolo = t => { const h = document.createElement('h3'); h.textContent = t; return h; };
      if (foto.length) corpo.append(titolo('Fotografie dei monumenti, da Wikimedia Commons'), ...gruppi(foto, ['https://commons.wikimedia.org/']));
      const suoniElenco = (su?.suoni ?? []).map(x => ({ nome: x.nome + ' (' + autoreDi(x.autore) + ')', url: x.fonte, autore: x.licenza ?? 'licenza non indicata', licenza: 'registrazioni di' })); // i suoni si raggruppano per licenza: occupano meno righe
      if (suoniElenco.length) corpo.append(titolo('Suoni d\'ambiente'), ...gruppi(suoniElenco, ['https://archive.org/', 'https://commons.wikimedia.org/', 'https://opengameart.org/']));
      const modelliElenco = (Array.isArray(mo) ? mo : []).map(x => ({ nome: String(x.nome ?? ''), url: x.url, autore: String(x.autore ?? 'autore non indicato').slice(0, 90), licenza: String(x.licenza ?? '') }));
      if (modelliElenco.length) corpo.append(titolo('Modelli 3D'), ...gruppi(modelliElenco, ['https://github.com/microsoft/', 'https://poly.pizza/', 'https://kenney.nl/', 'https://opengameart.org/']));
      if (!corpo.childNodes.length) corpo.append(titolo('Nessun credito da mostrare')); }
    r.hidden = false; });
  $('chiudi-crediti').addEventListener('click', () => { $('crediti').hidden = true; });
}

// ---------- occlusione ambientale: gli angoli, i vicoli e il piede dei muri prendono meno luce dal cielo ----------
renderer.shadowMap.autoUpdate = false; let passoOmbre = 1, nQuadro = 0, scalaRis = 1, piano = 0, svelto = 0; // scalaRis: quanto si abbassa la definizione quando la scheda grafica non regge
let compositore = null, compositoreLeggero = null, passoStile = null, stile = 'normale', passoAO = null, bagliore = null, conAO = false, lenti = 0, svelti = 0, provataAO = false; // si accende da sola se la scheda grafica ha margine
if (Q.occlusione) {
  compositore = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  compositore.addPass(new RenderPass(scene, camera));
  passoAO = new GTAOPass(scene, camera, 1, 1); passoAO.blendIntensity = 0.95; compositore.addPass(passoAO);
  passoAO.updateGtaoMaterial({ radius: 2, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, distanceFallOff: 1 });
  passoAO.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.4, rings: 2, samples: 12 });
  // sul profilo alto, di sera, le luci hanno un alone: fanali, lampioni, finestre accese
  if (alta && par.get('bagliore') !== 'no') { bagliore = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.1); bagliore.enabled = false; compositore.addPass(bagliore); }
  compositore.addPass(new OutputPass());
  if (alta) conAO = provataAO = true;
}
function misura() {
  const w = innerWidth, h = innerHeight, r = Math.max(0.6, Math.min(devicePixelRatio || 1, Q.rapporto, Math.sqrt((compositore && conAO ? Q.pixelAO ?? 5e6 : Q.pixel) / (w * h))) * scalaRis);
  renderer.setPixelRatio(r); renderer.setSize(w, h, false);
  if (compositore) { compositore.setPixelRatio(r); compositore.setSize(w, h); passoAO.setSize(Math.round(w * r / 2), Math.round(h * r / 2)); } // l'occlusione si calcola a mezza definizione
  if (compositoreLeggero) { compositoreLeggero.setPixelRatio(r); compositoreLeggero.setSize(w, h); }
  if (passoStile) passoStile.uniforms.uPasso.value.set(1 / Math.max(1, Math.round(w * r)), 1 / Math.max(1, Math.round(h * r)));
  camera.aspect = w / h; camera.fov = inDrone ? (w < h ? 76 : 62) : inBici ? (bici.prima ? (w < h ? 84 : 70) : w < h ? 74 : 62) : inBarca ? (barca.prima ? (w < h ? 82 : 68) : w < h ? 74 : 60) : w < h ? 54 : 42; camera.updateProjectionMatrix();
}
addEventListener('resize', misura); misura();

// ---------- lo stile visivo: oltre al normale, il diorama. È un passaggio sull'immagine finita, dopo la curva dei toni: sfocato sopra e
// sotto una fascia a fuoco, colori più pieni, e la città sembra un modellino. Dieci parametri, ciascuno un cursore da 0 a 1 (DIORAMA: nome
// e valore di partenza): cinque per il fuoco, cinque per il colore. I valori scelti restano scritti nel browser (venezia-stile).
// Il passaggio si crea la prima volta che serve; dove il compositore non c'è (telefono) se ne fa uno leggero solo per questo ----------
const DIORAMA = [['Sfocatura', 0.38], ['Fascia a fuoco', 0.3], ['Altezza del fuoco', 0.5], ['Bordo della fascia', 0.5], ['Inclinazione', 0.5],
  ['Colore', 0.5], ['Contrasto', 0.5], ['Luminosità', 0.5], ['Temperatura', 0.5], ['Bordi scuri', 0.4]];
const STILI = { normale: { n: 0, p: [] }, diorama: { n: 1, post: true, p: DIORAMA } };
const stiliBtn = [...document.querySelectorAll('#stili-elenco button')], menuStili = $('stili'), stileBtn = $('stile-btn'), regola = $('stili-regola'), iniziali = $('stili-iniziali');
const valori = (() => { let v = {}; try { localStorage.removeItem('venezia-stili'); /* i valori di quando gli stili erano otto */ v = JSON.parse(localStorage.getItem('venezia-stile') ?? '{}') ?? {}; } catch {}
  const o = {}; for (const [nome, s] of Object.entries(STILI)) o[nome] = s.p.map(([, parte], i) => { const x = Number(v?.[nome]?.[i]); return v?.[nome]?.length === s.p.length && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : parte; }); return o; })();
const fattoStile = () => new ShaderPass({ uniforms: { tDiffuse: { value: null }, uPasso: { value: new THREE.Vector2(1 / 1600, 1 / 900) }, uFuoco: { value: 0.5 }, uP: { value: DIORAMA.map(([, parte]) => parte) } },
  vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uPasso; uniform float uFuoco; uniform float uP[10]; varying vec2 vUv;
    float chiaro(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 dalCentro = (vUv - 0.5) * vec2(1.1, 1.0); float lato = uPasso.y / uPasso.x; /* lato: larghezza su altezza */
      /* la fascia a fuoco: a che altezza sta, quanto è larga, quanto è morbido il suo bordo, quanto pende; più se ne è lontani, più è sfocato (ventiquattro letture a spirale) */
      float lontano = abs(vUv.y - uFuoco - (vUv.x - 0.5) * (uP[4] - 0.5) * 0.9), orlo = 0.01 + 0.3 * uP[1];
      float fuori = smoothstep(orlo, orlo + 0.05 + 0.6 * uP[3], lontano), raggio = fuori * fuori * 0.042 * uP[0];
      if (raggio > 0.0004) { vec2 r = vec2(raggio / lato, raggio); vec3 s = c;
        for (int i = 1; i <= 24; i++) { float a = float(i) * 2.39996, d = sqrt(float(i) / 24.0); s += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * d * r).rgb; }
        c = s / 25.0; }
      /* il colore: quanto è pieno, il contrasto, la luce, la temperatura (dal freddo al caldo), i bordi scuri */
      c = mix(vec3(chiaro(c)), c, 0.1 + 2.7 * uP[5]); c = (c - 0.5) * (0.7 + 0.84 * uP[6]) + 0.5 + (uP[7] - 0.5) * 0.5 + 0.025;
      float caldo = uP[8] - 0.5; c *= vec3(1.0 + 0.32 * caldo, 1.0 + 0.04 * caldo, 1.0 - 0.32 * caldo);
      c *= 1.0 - 0.7 * uP[9] * smoothstep(0.35, 0.8, length(dalCentro));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }` });
// i valori dei cursori, portati al passaggio
function applicaValori() { if (passoStile) { const u = passoStile.uniforms.uP.value; for (let i = 0; i < DIORAMA.length; i++) u[i] = valori.diorama[i]; } }
function scriviValori() { try { localStorage.setItem('venezia-stile', JSON.stringify(valori)); } catch {} }
function regolaStile(nome, i, x, scrivi = true) { if (!(nome in STILI) || !(i in valori[nome])) return; valori[nome][i] = Math.min(1, Math.max(0, +x || 0)); if (nome === stile) applicaValori(); if (scrivi) scriviValori(); }
function disegnaCursori() { const s = STILI[stile]; regola.textContent = ''; regola.hidden = iniziali.hidden = !s.p.length;
  s.p.forEach(([nome], i) => { const l = document.createElement('label'), t = document.createElement('span'), c = document.createElement('input');
    t.textContent = nome; c.type = 'range'; c.min = 0; c.max = 100; c.step = 1; c.value = Math.round(valori[stile][i] * 100);
    c.addEventListener('input', () => regolaStile(stile, i, c.value / 100, false)); c.addEventListener('change', scriviValori); l.append(t, c); regola.append(l); }); }
function impostaStile(nome, con) {
  if (!(nome in STILI)) nome = 'normale';
  stile = nome; const post = !!STILI[nome].post;
  if (con) STILI[nome].p.forEach(([etichetta], i) => { const x = Array.isArray(con) ? con[i] : con[etichetta]; if (x !== undefined) valori[nome][i] = Math.min(1, Math.max(0, +x || 0)); });
  if (post && !passoStile) { passoStile = fattoStile();
    if (compositore) compositore.addPass(passoStile); /* dopo il passaggio d'uscita: lavora sull'immagine già pronta per lo schermo */
    else { const mezzi = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
      compositoreLeggero = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: mezzi ? THREE.HalfFloatType : THREE.UnsignedByteType }));
      compositoreLeggero.addPass(new RenderPass(scene, camera)); compositoreLeggero.addPass(new OutputPass()); compositoreLeggero.addPass(passoStile); } }
  if (passoStile) passoStile.enabled = post;
  applicaValori(); disegnaCursori();
  for (const b of stiliBtn) b.setAttribute('aria-checked', String(b.dataset.stile === nome));
  stileBtn.setAttribute('aria-pressed', String(nome !== 'normale'));
  misura();
}
// il pannello resta aperto mentre ci si muove nella scena, così si regola guardando: lo chiudono il pulsante «Stile», la crocetta ed Esc
const apriStili = si => { menuStili.hidden = !si; stileBtn.setAttribute('aria-expanded', String(si)); };
stileBtn.addEventListener('click', e => { apriStili(menuStili.hidden); e.currentTarget.blur(); });
$('chiudi-stili').addEventListener('click', () => apriStili(false));
for (const b of stiliBtn) b.addEventListener('click', () => impostaStile(b.dataset.stile));
iniziali.addEventListener('click', () => { valori[stile] = STILI[stile].p.map(([, parte]) => parte); applicaValori(); disegnaCursori(); scriviValori(); });
addEventListener('keydown', e => { if (e.code === 'Escape') apriStili(false); });
if (par.get('stile')) impostaStile(par.get('stile'));

// ---------- le regolazioni del volo: un pannello di cursori in quattro gruppi, uno alla volta. Telo, camera e luce valgono per la figura
// che vola (ognuna tiene i suoi valori, in spiriti.js); il volo vale per tutte (drone.js). I valori restano scritti nel browser
// (venezia-volo); «Copia valori» li mette negli appunti come testo, per farne i valori di partenza.
const GRUPPI = { telo: REGOLE.telo, volo: VOLO, camera: REGOLE.camera, luce: REGOLE.luce }, LIMITI = Object.fromEntries(Object.values(GRUPPI).flat().map(([k, , a, b]) => [k, [a, b]]));
const pannelloVolo = $('volo'), regolaBtn = $('regola-btn'), gruppiBtn = [...document.querySelectorAll('#volo-gruppi button')], voloRegola = $('volo-regola'), voloPer = $('volo-per'), copiaBtn = $('volo-copia'), voloTesto = $('volo-testo'); let gruppoVolo = 'telo';
const parVolo = g => g === 'volo' ? drone : drone.spiriti[drone.figura]; // chi tiene i valori di un gruppo (par e iniziali)
const mettiValori = (par, v) => { if (!v || typeof v !== 'object') return; for (const k in par) { const x = Number(v[k]); if (v[k] != null && Number.isFinite(x)) par[k] = Math.min(LIMITI[k][1], Math.max(LIMITI[k][0], x)); } };
const valoriVolo = () => ({ volo: { ...drone.par }, figure: Object.fromEntries(SPIRITI.map(n => [n, { ...drone.spiriti[n].par }])) });
const scriviVolo = () => { try { localStorage.setItem('venezia-volo', JSON.stringify(valoriVolo())); } catch {} };
try { const v = JSON.parse(localStorage.getItem('venezia-volo') ?? 'null'); if (v) { mettiValori(drone.par, v.volo); for (const n of SPIRITI) mettiValori(drone.spiriti[n].par, v.figure?.[n]); } } catch {}
const cifre = x => (Math.round(x * 100) / 100).toLocaleString('it-IT', { maximumFractionDigits: 2 });
function disegnaVolo() { const chi = parVolo(gruppoVolo); voloRegola.textContent = ''; voloPer.textContent = gruppoVolo === 'volo' ? 'Vale per tutte le figure.' : 'Vale per: ' + chi.nome + '.';
  for (const [k, nome, min, max] of GRUPPI[gruppoVolo]) { if (!(k in chi.par)) continue; const l = document.createElement('label'), t = document.createElement('span'), o = document.createElement('output'), c = document.createElement('input');
    t.append(nome, o); o.textContent = cifre(chi.par[k]); c.type = 'range'; c.min = min; c.max = max; c.step = max - min > 5 ? 0.1 : 0.01; c.value = chi.par[k];
    c.addEventListener('input', () => { chi.par[k] = Math.round(Number(c.value) * 1000) / 1000; o.textContent = cifre(chi.par[k]); }); c.addEventListener('change', () => { scriviVolo(); c.blur(); }); /* senza, il cursore si tiene la tastiera e i tasti di volo non rispondono */
    l.append(t, c); voloRegola.append(l); }
  for (const b of gruppiBtn) b.setAttribute('aria-checked', String(b.dataset.gruppo === gruppoVolo)); }
// come quello degli stili, resta aperto mentre si vola, così si regola guardando; se ne tiene aperto uno solo
const apriVolo = si => { pannelloVolo.hidden = !si; voloTesto.hidden = true; regolaBtn.setAttribute('aria-expanded', String(si)); if (si) { apriStili(false); disegnaVolo(); } };
regolaBtn.addEventListener('click', e => { apriVolo(pannelloVolo.hidden); e.currentTarget.blur(); });
$('chiudi-volo').addEventListener('click', () => apriVolo(false));
stileBtn.addEventListener('click', () => { if (!menuStili.hidden) apriVolo(false); });
for (const b of gruppiBtn) b.addEventListener('click', e => { gruppoVolo = b.dataset.gruppo; disegnaVolo(); e.currentTarget.blur(); });
$('volo-iniziali').addEventListener('click', e => { const chi = parVolo(gruppoVolo); for (const [k] of GRUPPI[gruppoVolo]) if (k in chi.iniziali) chi.par[k] = chi.iniziali[k]; disegnaVolo(); scriviVolo(); e.currentTarget.blur(); });
copiaBtn.addEventListener('click', async () => { const testo = 'Venezia 3D, regolazioni del volo: ' + JSON.stringify(valoriVolo()); let fatto = false;
  try { await navigator.clipboard.writeText(testo); fatto = true; } catch { try { const a = document.createElement('textarea'); a.value = testo; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); fatto = document.execCommand('copy'); a.remove(); } catch {} }
  // dove gli appunti non sono permessi, il testo compare in un campo da cui si copia a mano
  voloTesto.hidden = fatto; if (!fatto) { voloTesto.value = testo; voloTesto.focus(); voloTesto.select(); } else copiaBtn.blur();
  copiaBtn.textContent = fatto ? 'Copiato' : 'Testo qui sotto'; setTimeout(() => { copiaBtn.textContent = 'Copia valori'; }, 1800); });
addEventListener('keydown', e => { if (e.code === 'Escape') apriVolo(false); });
aggiornaPannelloVolo = () => { if (!pannelloVolo.hidden) disegnaVolo(); };
// dal codice: regolaVolo('vento', 0.1) cambia un valore della figura che vola (o del volo, se la chiave è sua)
const regolaVolo = (chiave, valore, figura = drone.figura) => { const chi = VOLO.some(([k]) => k === chiave) ? drone : drone.spiriti[figura]; if (!chi || !(chiave in chi.par)) return null; mettiValori(chi.par, { [chiave]: valore }); aggiornaPannelloVolo(); return chi.par[chiave]; };

// ---------- ombre: un riquadro che segue lo sguardo e si allarga salendo ----------
const dx = new THREE.Vector3(), su = new THREE.Vector3(), bersaglio = new THREE.Vector3(), centroOmbra = new THREE.Vector3(); let mezzoOmbra = 0;
function ombre(dist, centro = controlli.target) {
  const S = THREE.MathUtils.clamp(dist * 0.62, 110, 1700);
  if (Math.abs(S - mezzoOmbra) > mezzoOmbra * 0.06) { mezzoOmbra = S; const c = sole.shadow.camera; c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.updateProjectionMatrix(); sole.shadow.normalBias = S / Q.ombra * 2.4; sole.shadow.bias = -(S / Q.ombra * 3 + 0.02) / (c.far - c.near); } // lo scarto vale un texel e mezzo: con uno fisso le cose basse (persone, sedie, auto) non facevano ombra
  const passo = 2 * mezzoOmbra / Q.ombra;
  dx.crossVectors(THREE.Object3D.DEFAULT_UP, versoSole).normalize(); su.crossVectors(versoSole, dx);
  const a = centro.dot(dx), b = centro.dot(su);
  bersaglio.copy(centro).addScaledVector(dx, Math.round(a / passo) * passo - a).addScaledVector(su, Math.round(b / passo) * passo - b);
  sole.target.position.copy(bersaglio); sole.position.copy(bersaglio).addScaledVector(versoSole, 3500); sole.target.updateMatrixWorld();
}

// ---------- suoni d'ambiente: spenti finché non si accendono dal pulsante ----------
const suoniBtn = $('suoni-btn'); let verde = 0, tVerde = 0, vuoleSuoni = false;
async function impostaSuoni(si) {
  vuoleSuoni = si; suoniBtn.setAttribute('aria-pressed', String(si)); try { localStorage.setItem('venezia3d-suoni', si ? '1' : '0'); } catch {}
  if (si) await suoni.accendi(); else suoni.spegni();
}
suoniBtn.addEventListener('click', () => impostaSuoni(!vuoleSuoni));
try { if (localStorage.getItem('venezia3d-suoni') === '1') { // la scelta resta da una visita all'altra, ma il suono parte solo al primo gesto: lo vuole il browser
  vuoleSuoni = true; suoniBtn.setAttribute('aria-pressed', 'true'); const parti = () => { removeEventListener('pointerdown', parti); removeEventListener('keydown', parti); if (vuoleSuoni) suoni.accendi(); };
  addEventListener('pointerdown', parti); addEventListener('keydown', parti); } } catch {}
// quanto dista l'acqua da un punto, in metri (fino a 12): la sentono i suoni
function acquaVicina(x, z) { if (tessere.cella(x, z) === 0) return 0; for (let d = 2; d <= 12; d += 2) for (let a = 0; a < 8; a++) if (tessere.cella(x + Math.cos(a * 0.7854) * d, z + Math.sin(a * 0.7854) * d) === 0) return d; return 99; }
function ascolto(dt, ora, t, dist) {
  if (!suoni.acceso) return;
  if (ora - tVerde > 900) { tVerde = ora; // quanti alberi ci sono attorno: da lì viene il canto degli uccelli
    const a = tessere.mappa.get(Math.floor(t.x / LATO) + '_' + Math.floor(t.z / LATO))?.alberiDati; let n = 0;
    if (a) for (let k = 0; k < a.length; k += 5) if ((a[k] - t.x) ** 2 + (a[k + 2] - t.z) ** 2 < 3600) n++;
    verde = Math.min(1, n / 10); }
  const vicino = dentro || dist < 900;
  suoni.aggiorna({ dt, alto: dentro ? 1.5 : camera.position.y - quota(camera.position.x, camera.position.z), inBarca, velocita: inBarca ? barca.v : 0, acqua: dentro || inDrone ? acquaVicina(t.x, t.z) : 99, barche: vicino ? vita.vicini.auto : 0, gente: vicino ? vita.vicini.gente : 0, auto: vicino ? vita.vicini.auto : 0,
    fontana: vivi.fontanaVicina(t.x, t.z), verde, sera, piccioni: vicino && vivi.stormoVicino < 28 ? 1 : 0 });
}

// ---------- ciclo ----------
const orologio = new THREE.Clock(); let ultimoLavoro = 0, quadri = 0, tQuadri = 0, fps = 0, partito = false, tAvvio = performance.now();
const numero = n => n.toLocaleString('it-IT');
let tQuadro = 0; /* il tempo passa secondo l'orologio dei fotogrammi dello schermo, non secondo l'istante in cui parte il codice: così il movimento non trema */
function quadro(tq) {
  requestAnimationFrame(quadro);
  const dOrologio = orologio.getDelta(), dt = Math.min(0.1, tq && tQuadro ? Math.max(0, (tq - tQuadro) / 1000) : dOrologio), ora = performance.now(); tQuadro = tq || 0;
  tessere.passo(renderer); /* le tessere pronte entrano in scena una per fotogramma */
  if (!partito && (tessere.pronte >= 10 || ora - tAvvio > 2500)) { partito = true; document.body.classList.add('pronto'); vola({ x: CENTRO.x - 60, z: CENTRO.z + 60 }, 1250, 1.0, 4.6, 0.3); }
  if (volo) {
    volo.t = Math.min(1, volo.t + dt / volo.durata); const k = volo.t * volo.t * (3 - 2 * volo.t);
    controlli.target.lerpVectors(volo.t0, volo.t1, k);
    sf.set(THREE.MathUtils.lerp(volo.da.radius, volo.a.radius, k), THREE.MathUtils.lerp(volo.da.phi, volo.a.phi, k), THREE.MathUtils.lerp(volo.da.theta, volo.a.theta, k));
    camera.position.setFromSpherical(sf).add(controlli.target); if (volo.t >= 1) volo = null;
  }
  const t = controlli.target; let dist;
  if (inDrone) {
    drone.sera = materiali.uniformi.uSera.value; drone.scala = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    drone.aggiorna(dt, comandiDrone()); drone.camera(camera, dt); t.set(drone.pos.x, quota(drone.pos.x, drone.pos.z), drone.pos.z); inVolo(ora);
    /* più la camera è alta sui tetti che ha attorno, più lontano può cominciare a vedere: a 0,28 m la profondità distingue cinque centimetri
       a mezzo chilometro, e i rilievi delle facciate lontane sfarfallano; a due metri ne distingue meno di uno */
    { const c = camera.position; let sotto = Math.max(quota(c.x, c.z), tessere.tetto(c.x, c.z)); for (let k = 0; k < 8; k++) sotto = Math.max(sotto, tessere.tetto(c.x + Math.cos(k * 0.7854) * 4, c.z + Math.sin(k * 0.7854) * 4));
      const vicino = THREE.MathUtils.clamp(Math.min((c.y - sotto - 3) * 0.25, (drone.dCam ?? 1) * 0.35), 0.28, 2); if (Math.abs(vicino - camera.near) > camera.near * 0.08) { camera.near = vicino; camera.updateProjectionMatrix(); } }
    const alto = drone.pos.y - t.y; dist = 200 + alto * 3.2; // più si sale, più lontano si guarda: tessere, vita e ombre si allargano
    if (ora - ultimoLavoro > 120) { ultimoLavoro = ora; tessere.aggiorna(t.x, t.z, Math.min(Q.raggioMax, Q.raggioBici + alto * 12), false, alto < 45, alto * 1.5); }
  } else if (inBici) {
    bici.aggiorna(dt, comandi()); bici.camera(camera, dt); t.copy(bici.pos); dist = 180; inSella(ora);
    if (ora - ultimoLavoro > 120) { ultimoLavoro = ora; tessere.aggiorna(t.x, t.z, Q.raggioBici, false, true, 0); }
  } else if (inBarca) {
    barca.aggiorna(dt, comandi()); barca.camera(camera, dt); t.copy(barca.pos); dist = 200; inSella(ora);
    if (ora - ultimoLavoro > 120) { ultimoLavoro = ora; tessere.aggiorna(t.x, t.z, Q.raggioBici, false, true, 0); }
  } else {
    tastiera(dt);
    // il punto guardato resta dentro la città e posato sul terreno
    t.x = THREE.MathUtils.clamp(t.x, MONDO.x0 + 60, MONDO.x1 - 60); t.z = THREE.MathUtils.clamp(t.z, MONDO.z0 + 60, MONDO.z1 - 60);
    const dy = (quota(t.x, t.z) - t.y) * Math.min(1, dt * 6); t.y += dy; camera.position.y += dy;
    controlli.update();
    const pavimento = quota(camera.position.x, camera.position.z) + 14; if (camera.position.y < pavimento) camera.position.y = pavimento;
    dist = camera.position.distanceTo(t);
    if (ora - ultimoLavoro > 120) { ultimoLavoro = ora; tessere.aggiorna(t.x, t.z, Math.min(Q.raggioMax, Math.max(1000, dist * 1.9 + 500)), dist > 2300, false, dist); }
  }
  if (dentro || dist < 1500) vita.aggiorna(dt, t.x, t.z, dentro ? 300 : Math.min(700, 250 + dist * 0.5)); else if (vita.quanteAuto || vita.gente.count) vita.ferma();
  folla?.aggiorna(dt, camera, dentro || dist < 1500);
  if (dentro || dist < 900) vivi.aggiorna(dt, t.x, t.z, dentro ? 260 : 420, inBici ? bici.pos : inBarca ? barca.pos : inDrone && drone.alto < 9 ? drone.pos : null); else if (vivi.piccioni.count) vivi.piccioni.count = 0;
  ascolto(dt, ora, t, dist); drone.suono(inDrone && suoni.acceso ? suoni.ctx : null, suoni.uscita);
  bici.suono(inBici && suoni.acceso ? suoni.ctx : null, suoni.uscita, tasto.gas > 0); barca.suono(inBarca && suoni.acceso ? suoni.ctx : null, suoni.uscita);
  vicini.aggiorna(ora, t.x, t.z, dentro || dist < 420, TINTE_AUTO, VERDI);
  verde3d?.aggiorna(ora, t.x, t.z, dentro || dist < 300); // dopo i vicini, che azzerano il buco delle fotografie quando si spengono
  luoghiFatti?.aggiorna?.(dt, camera, sera);
  vita.sera(sera); if (bagliore) { bagliore.enabled = sera > 0.08; bagliore.strength = 0.7 * sera; }
  if (++nQuadro % passoOmbre === 0) { if (inDrone) { const S = dist * 0.62 * 0.4; ombre(dist, centroOmbra.set(t.x + Math.cos(drone.dir) * S, t.y, t.z - Math.sin(drone.dir) * S)); } else ombre(dist); renderer.shadowMap.needsUpdate = true; } // le ombre si rifanno ogni fotogramma solo se la scheda grafica regge
  cielo.cupola.position.copy(camera.position);
  avanzaGiorno(dt); luce.aggiorna(dt, camera);
  /* l'acqua: le onde, le scie, l'acqua alta; i due specchi (laguna e piazza allagata) si ridisegnano a turno, uno per fotogramma */
  if (acqua) { acqua.aggiorna(dt, vita.tempo.value); scie?.aggiorna(dt, camera, barca); acquaAlta?.aggiorna(dt); if (!acquaAlta?.rifletti(renderer, scene, camera)) acqua.rifletti(renderer, scene, camera); }
  { const comp = compositore ?? compositoreLeggero, conPost = !!passoStile?.enabled; /* uno stile che lavora sull'immagine passa dal compositore anche senza occlusione */
    if (comp && (conAO || conPost)) { if (passoAO) { passoAO.enabled = conAO; if (conAO) passoAO.updateGtaoMaterial({ radius: dentro ? 1.7 : THREE.MathUtils.clamp(dist * 0.011, 2, 16) }); }
      if (conPost) { passoStile.uniforms.uFuoco.value = 0.25 + 0.5 * valori.diorama[2] - (dentro ? 0.06 : inDrone ? 0.12 : 0); /* in volo il fuoco scende verso la figura */ } comp.render(dt); }
    else renderer.render(scene, camera); }
  etichette(innerWidth, innerHeight);
  quadri++; if (ora - tQuadri > 500) { fps = quadri * 1000 / (ora - tQuadri); quadri = 0; tQuadri = ora; cruscotto();
    if (partito && document.visibilityState === 'visible' && ora - tAvvio > 5000) {
      if (fps < 50) passoOmbre = Math.min(3, passoOmbre + 1); else if (fps > 58) passoOmbre = Math.max(1, passoOmbre - 1);
      piano = fps < 46 && !tessere.coda ? piano + 1 : 0; svelto = fps > 58 ? svelto + 1 : 0; // mentre le tessere si costruiscono la lentezza non conta
      if (piano >= 3 && scalaRis > 0.7) { scalaRis = Math.max(0.7, scalaRis - 0.1); piano = 0; misura(); }
      else if (svelto >= 8 && scalaRis < 1) { scalaRis = Math.min(1, scalaRis + 0.1); svelto = 0; misura(); }
    }
    // se la scheda grafica non regge, l'occlusione si spegne da sola
    if (compositore && partito && ora - tAvvio > 8000 && !document.hidden) {
      if (conAO) { lenti = fps < 48 ? lenti + 1 : 0; if (lenti >= 4) { conAO = false; misura(); } }
      else if (!provataAO) { svelti = fps > 57 ? svelti + 1 : 0; if (svelti >= 5) { conAO = provataAO = true; lenti = 0; misura(); } }
    } }
}
function cruscotto() {
  const av = $('avanzamento'); av.textContent = tessere.ferma ? '' : `Costruzione della città: ${tessere.pronte} tessere di ${tessere.totale}`;
  if ($('misure').hidden) return;
  const i = renderer.info.render, d = renderer.getDrawingBufferSize(new THREE.Vector2());
  $('misure').innerHTML = [['Fotogrammi al secondo', fps.toFixed(0)], ['Triangoli disegnati', numero(i.triangles)], ['Chiamate di disegno', i.calls], ['Tessere in scena', `${tessere.pronte} di ${tessere.totale}`], ['Edifici in scena', numero(tessere.edifici)], ['Dati della città scaricati', (tessere.scaricati / 1024).toFixed(0) + ' KB'], ['Risoluzione', `${d.x} × ${d.y}`], ['Barche e persone in movimento', `${vita.quanteBarche ?? 0} e ${vita.gente.count}`], ['Occlusione ambientale', conAO ? 'attiva' : 'spenta'], ['Profilo', Q.nome], ['Scheda grafica', nomeScheda]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
}
// ---------- riscaldamento: gli shader e le immagini di ciò che è già in scena (i luoghi rifatti a mano, le barche, la gente) vanno alla scheda
// grafica subito, un po' alla volta, e non alla prima volta che entrano nell'inquadratura: lì davano uno scatto ----------
{ const viste = new Set(), immagini = [];
  scene.traverse(o => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap']) { const t = m[k];
    if (t?.isTexture && !t.isRenderTargetTexture && t.image && !viste.has(t) && (!(t.image instanceof HTMLImageElement) || t.image.complete)) { viste.add(t); immagini.push(t); } } });
  /* i dettagli che un luogo tiene spenti da lontano contano anche loro: accesi il tempo di mettere in coda i loro shader */
  const spenti = []; luoghiFatti?.gruppo?.traverse(o => { if (!o.visible) { spenti.push(o); o.visible = true; } });
  try { renderer.compileAsync(scene, camera).catch(() => {}); } catch {}
  for (const o of spenti) o.visible = false;
  const una = () => { const t = immagini.pop(); if (!t) return; try { renderer.initTexture(t); } catch {} setTimeout(una, 40); }; setTimeout(una, 600); }
quadro();
window.__venezia = { impostaFigura, regolaVolo, get voloValori() { return valoriVolo(); }, THREE, scene, camera, controlli, tessere, renderer, vola, quota, piedi, bici, barca, drone, acqua, verde: verde3d, get folla() { return folla; }, get luoghiFatti() { return luoghiFatti; }, vita, vivi, suoni, materiali, cambiaModo, impostaModo, get modo() { return modo; }, schedaGrafica, vicini, modelli, compositore, passoAO, set occlusione(v) { conAO = v && !!compositore; provataAO = true; lenti = -1e6; misura(); }, get occlusione() { return conAO; }, tasti, luoghi: indice.monumenti, stile: impostaStile, regolaStile, get stileOra() { return stile; }, get stiliValori() { return valori; }, mostraComandi, ora: v => { impostaCiclo(0); cursore.value = v; scriviOra(Number(v)); }, ciclo: impostaCiclo, get oraOra() { return oraOra; }, Q };
