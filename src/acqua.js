// L'acqua: la laguna e i canali. Un solo piano a y = 0 che segue chi guarda e arriva all'orizzonte.
// Le onde sono fatte in codice (nessuna immagine scaricata): un tessuto di pendenze che si ripete senza giunta, letto quattro volte
// a scale e direzioni diverse. Il colore è quello dell'acqua di Venezia: verde-azzurro opaco, scuro guardando in giù, chiaro e
// specchiante di sbieco. Nell'acqua si specchiano il cielo fotografato di cielo.js (lo stesso della cupola, giorno e sera) e,
// se i riflessi sono accesi, la città: la scena ridisegnata capovolta rispetto al pelo dell'acqua, a definizione ridotta.
//
// ---------------------------------------------------------------------------------------------------------------------------
// COME SI USA
//
//   import { creaAcqua, LIVELLO_MINUTO } from './acqua.js';
//   const acqua = creaAcqua({ renderer, scene, camera, uniformi: materiali.uniformi, cielo, qualita: { riflessi: 0.5, onde: 1 } });
//   acqua.aggiorna(dt, tempo);
//   acqua.rifletti(renderer, scene, camera);
//   acqua.imposta({ riflessi: 1, onde: 0.7 });
//   acqua.usaAperto({ mappa, x0, z0, x1, z1 });     facoltativo, anche dopo: la mappa «canale stretto / laguna» (vedi «aperto» qui sotto)
//   acqua.usaScie(trama, conRilievo);               facoltativo: le scie delle barche (lo chiama scie.js)
//   acqua.butta();
//
// creaAcqua aggiunge da sé il piano alla scena (acqua.mesh, di nome «acqua») e lo toglie con butta().
//
// Parametri di creaAcqua:
//   renderer, scene, camera   quelli della pagina (camera: prospettica; serve solo come valore di riserva per rifletti)
//   uniformi                  l'oggetto «uniformi» di creaMateriali (materiali.js): se ne legge uSera, per il tono della sera.
//                             Basta anche { uSera: { value: 0 } }; se manca, l'acqua resta col tono del giorno.
//   cielo                     l'oggetto di creaCielo (cielo.js): se ne usano le fotografie e le uniformi (tGiorno, tSera, uSole, uMisto,
//                             uLuce, uNotte, uNebbia), le stesse della cupola, e la cupola viene nascosta mentre si disegna il riflesso.
//                             Senza cielo l'acqua specchia una tinta unita (uniformi.uCielo, se c'è).
//   qualita.riflessi          0 = solo cielo (telefono); 0.5 = città specchiata a metà definizione; 1 = a definizione piena
//   qualita.onde              ampiezza delle onde: 0 specchio fermo, 1 normale, 2 molto mossa (è l'uniform uOnde)
//   qualita.apertura          facoltativo: senza la mappa «aperto», quanto è aperta l'acqua dappertutto, da 0 (canale stretto, quasi ferma)
//                             a 1 (laguna, mossa). Di suo 0.45: una via di mezzo che sta bene nei canali e non appiattisce la laguna.
//   qualita.ogni              facoltativo: il riflesso si ridisegna un fotogramma ogni N (1 = sempre; 2 dimezza il costo, con un filo di ritardo)
//   qualita.ottoBit           solo per prova: forza il bersaglio a otto bit, quello che si usa dove i mezzi toni non si possono disegnare
//   quota                     facoltativo: altezza del pelo dell'acqua (0)
//   raggio                    facoltativo: fin dove arriva il piano, in metri (45000: oltre la fine della nebbia di main.js, che è 30000)
//   ombre                     facoltativo: l'acqua riceve le ombre del sole (true)
//   finoA                     facoltativo: altezza di chi guarda sopra la quale il riflesso della città non si disegna più (300 m;
//                             sfuma da metà di quell'altezza): dall'alto nell'acqua si vede solo il cielo, e la città non viene
//                             disegnata due volte proprio quando in vista ce n'è di più
//   aperto                    facoltativo: { mappa, x0, z0, x1, z1 }, una texture stesa sul rettangolo di mondo x0..x1, z0..z1
//                             (u lungo x, v lungo z, quindi flipY = false) che nel rosso dice quanto l'acqua è aperta:
//                             0 canale stretto (quasi ferma), 1 laguna (mossa). Fuori dal rettangolo vale 1. Senza mappa vale dappertutto
//                             «qualita.apertura». Basta una mappa piccola e sfocata (la terra in nero, l'acqua larga in bianco).
//
// Che cosa restituisce:
//   mesh        il piano (già in scena)
//   uniformi    le uniformi dell'acqua, da ritoccare a mano se serve: uOnde (ampiezza), uApertura (vedi qualita.apertura), uCanale
//               (quanto resta delle onde dove l'acqua è stretta: 0.3), uFondo e uVelo (i due colori: guardando in giù e di sbieco),
//               uRiflettanza, uPortata (metri: più è grande più le onde spezzano il riflesso della città), uOmbraRii (quanta luce del
//               cielo arriva all'acqua dei canali stretti: 0.55; vale solo con la mappa «aperto»)
//   nascosti    gli oggetti che non si disegnano nel riflesso (l'acqua stessa, la cupola del cielo): chi aggiunge un altro specchio
//               d'acqua (acqua-alta.js) ci mette il suo
//   aggiorna(dt, tempo)             ogni fotogramma: fa scorrere le onde. dt in secondi; tempo non serve (le onde avanzano di dt,
//                                   così se la pagina si ferma non saltano)
//   rifletti(renderer, scene, camera)  ogni fotogramma PRIMA del disegno principale, a camera già spostata: disegna il riflesso.
//                                   Non fa nulla con riflessi = 0, sopra «finoA» metri e sotto il pelo dell'acqua.
//   imposta({ riflessi, onde, apertura, ogni })  cambio di qualità a caldo (il bersaglio del riflesso si crea e si butta da sé)
//   usaAperto({ mappa, x0, z0, x1, z1 })   dà o cambia la mappa «aperto» a caldo (la costruisce aperto.js dalle tessere, man mano che arrivano)
//   usaScie(trama, conRilievo)      accende le scie: «trama» è la mappa disegnata da scie.js attorno a chi guarda (rosso: schiuma, verde:
//                                   altezza dell'onda), stesa sul riquadro uniformi.uScie (x0, z0, 1 / lato in metri, 1 / lato in punti);
//                                   con «conRilievo» l'onda piega anche i riflessi. usaScie(null) le spegne.
//   butta()                         toglie il piano dalla scena e libera geometria, materiale, tessuto e bersaglio
//
// ---------------------------------------------------------------------------------------------------------------------------
// COME SI INNESTA IN main.js (quattro righe)
//
//   1. fra gli import:
//        import { creaAcqua, LIVELLO_MINUTO } from './acqua.js';
//   2. dopo `const materiali = creaMateriali({ ... });`
//        const acqua = creaAcqua({ renderer, scene, camera, uniformi: materiali.uniformi, cielo, qualita: { riflessi: telefono ? 0 : alta ? 1 : 0.5, onde: 1 } });
//        camera.layers.enable(LIVELLO_MINUTO);
//   3. nel ciclo `quadro()`, dopo che camera e ombre sono a posto e subito PRIMA della riga
//      `if (compositore && conAO) { ... compositore.render(dt); } else renderer.render(scene, camera);`
//        acqua.aggiorna(dt); acqua.rifletti(renderer, scene, camera);
//   Il terreno dei dintorni di Brescia (`terrenoLontano()`, col piano «oltre» a y = 60) a Venezia va tolto: coprirebbe l'acqua.
//
// ---------------------------------------------------------------------------------------------------------------------------
// CHE COSA SI SPECCHIA, E COME SI ESCLUDE CIÒ CHE È MINUTO
//
// Nel riflesso si disegna solo ciò che sta nel livello 0 di three (dove sta tutto, se non si dice altro). Per NON far specchiare
// una cosa (passanti, piccioni, arredi, cartelli, fili: ciò che nell'acqua non si noterebbe e costa disegnarlo due volte):
//     oggetto.layers.set(LIVELLO_MINUTO);
//     camera.layers.enable(LIVELLO_MINUTO);
// La seconda riga va data una volta sola: la camera principale vede i livelli 0 e 1, quella del riflesso solo lo 0.
// I figli non ereditano il livello: per un gruppo, gruppo.traverse(o => o.layers.set(LIVELLO_MINUTO)).
// Le luci restano nel livello 0. Le ombre non cambiano (three le decide con la camera principale). Attenzione al Raycaster:
// di suo guarda solo il livello 0, quindi per colpire gli oggetti spostati serve `raycaster.layers.enable(LIVELLO_MINUTO)`.
//
// Altre cose da sapere:
// - Il piano di taglio sta un metro sotto il pelo dell'acqua: ciò che è sommerso più giù non entra nel riflesso, e resta una fascia
//   di muro in più così le onde non scoprono il vuoto lungo la riva, nemmeno da lontano. I muri devono quindi scendere sotto l'acqua
//   (lo fanno). Dove l'onda manderebbe comunque la lettura nel vuoto vale ciò che si specchia ad acqua ferma: niente orlo chiaro
//   al piede dei muri.
// - Lo specchio (la camera capovolta, il piano di taglio, il bersaglio) sta in creaSpecchio, che è esportata: la usa anche l'acqua alta
//   di Piazza San Marco per il suo velo, a un'altra quota.
// - Il riflesso si disegna in un bersaglio lineare a mezzi toni (HalfFloat): three, quando disegna in un bersaglio, non applica
//   né la curva dei toni né lo spazio colore, e l'acqua li applica una volta sola alla fine come ogni altro materiale.
//   Per questo funziona allo stesso modo col disegno diretto e col compositore (EffectComposer).
// - Nel bersaglio l'alfa dice dove c'è città (1) e dove cielo (0): il cielo l'acqua lo legge dalla fotografia lungo il raggio
//   riflesso, così le onde lo deformano bene. I materiali opachi di three scrivono alfa 1; uno ShaderMaterial fatto a mano
//   che scrivesse alfa 0 nel riflesso sembrerebbe di vetro.
// - Mentre si disegna il riflesso le ombre non si ricalcolano (resta la mappa del fotogramma prima) e `scene.background` è spento.
// - Costo: il riflesso ridisegna la scena (solo livello 0, senza acqua e senza cielo). A metà definizione i pixel sono un quarto,
//   ma triangoli e chiamate sono gli stessi del disegno principale: dove la scena è pesante per numero di oggetti conviene
//   spostare il minuto nel livello 1 oppure usare `ogni: 2`.
import * as THREE from 'three';
import { ARIA_GLSL } from './cielo.js';

// il livello di three su cui la pagina mette ciò che non deve specchiarsi nell'acqua
export const LIVELLO_MINUTO = 1;

// gli stessi numeri di cielo.js (lì non sono esportati): dove sta il sole nelle due fotografie e di quanto vanno schiarite
const SOLE_U = [0.595, 0.615], FORZA_CIELO = 1.55;

// Il tessuto delle onde: una somma di onde con numeri d'onda interi, quindi si ripete senza giunta.
// Nel rosso e nel verde le pendenze lungo x e z (0.5 = piatto), nel blu l'altezza.
function tessutoOnde(lato, anisotropia) {
  const N = lato, TAV = 2048, PASSO = TAV / N, coseno = new Float32Array(TAV);
  for (let i = 0; i < TAV; i++) coseno[i] = Math.cos(i / TAV * Math.PI * 2);
  let seme = 20261224;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const onde = [];
  for (let k = 0; k < 44; k++) {
    // poche onde lunghe e molte corte, a ventaglio largo attorno a una direzione di vento, più qualcuna di traverso
    const cicli = 2 + Math.pow(caso(), 1.6) * 27, dir = 0.55 + (caso() - 0.5) * 2.5 + (caso() < 0.22 ? Math.PI * 0.5 : 0);
    let kx = Math.round(Math.cos(dir) * cicli), kz = Math.round(Math.sin(dir) * cicli);
    if (!kx && !kz) kx = 2;
    onde.push({ kx, kz, a: Math.pow(Math.hypot(kx, kz), -1.3), fase: Math.floor(caso() * TAV) });
  }
  const h = new Float32Array(N * N);
  let somma2 = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let v = 0;
    for (const o of onde) v += o.a * coseno[((o.kx * i + o.kz * j) * PASSO + o.fase) & (TAV - 1)];
    h[j * N + i] = v; somma2 += v * v;
  }
  // creste più strette e cavi più larghi, come le onde vere
  const sigma = Math.sqrt(somma2 / (N * N));
  for (let k = 0; k < h.length; k++) { const v = h[k] / sigma; h[k] = v + 0.22 * v * v; }
  let hMin = Infinity, hMax = -Infinity, p2 = 0;
  const px = new Float32Array(N * N), pz = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, dx = h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N], dz = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i];
    px[k] = dx; pz[k] = dz; p2 += dx * dx + dz * dz; hMin = Math.min(hMin, h[k]); hMax = Math.max(hMax, h[k]);
  }
  // la pendenza piena (0 o 255) vale tre volte lo scarto medio: oltre si taglia
  const tetto = 3 * Math.sqrt(p2 / (2 * N * N)), dati = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    dati[k * 4] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, px[k] / tetto)));
    dati[k * 4 + 1] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, pz[k] / tetto)));
    dati[k * 4 + 2] = Math.round(255 * (h[k] - hMin) / (hMax - hMin));
    dati[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(dati, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = anisotropia; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}

// Il piano: un ventaglio di anelli attorno a chi guarda, fitti da vicino e sempre più larghi fino all'orizzonte.
// (Con due soli triangoli grandi 90 km le coordinate del mondo, da vicino, non sarebbero abbastanza precise per le onde.)
function ventaglio(raggio) {
  const SPICCHI = 72, raggi = [];
  for (let r = 1.5; r < raggio * 0.8; r *= 1.42) raggi.push(r);
  raggi.push(raggio);
  const pos = [0, 0, 0], ind = [];
  for (const r of raggi) for (let k = 0; k < SPICCHI; k++) { const a = k / SPICCHI * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let k = 0; k < SPICCHI; k++) ind.push(0, 1 + (k + 1) % SPICCHI, 1 + k);
  for (let j = 0; j + 1 < raggi.length; j++) for (let k = 0; k < SPICCHI; k++) {
    const a = 1 + j * SPICCHI + k, b = 1 + j * SPICCHI + (k + 1) % SPICCHI, c = a + SPICCHI, d = b + SPICCHI;
    ind.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(), normali = new Float32Array(pos.length);
  for (let k = 1; k < normali.length; k += 3) normali[k] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normali, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(ind), 1));
  return g;
}

// ---------- lo shader: pezzi aggiunti al materiale standard di three (che ci mette sole, ombre, nebbia, toni) ----------
// Il cielo che l'acqua specchia: lo stesso della cupola (fotografie, notte, foschia all'orizzonte e «aria» di cielo.js: tramonto, sole
// basso, blu della sera, nebbia), guardato lungo una direzione del mondo. Lo usa anche l'acqua alta. Con CON_CIELO servono le uniformi
// di uniformiCielo(); senza, basta uCieloPiatto.
export const CIELO_GLSL = `
#ifdef CON_CIELO
uniform sampler2D tCieloG, tCieloS; uniform vec3 uSoleC, uNebbiaC, uDiscoC; uniform vec4 uAriaC, uVeloC, uLunaC; uniform float uMistoC, uLuceC, uNotteC, uFondaC;
${ARIA_GLSL}
vec3 acquaCielo(vec3 d) {
  float u = (atan(d.z, d.x) - atan(uSoleC.z, uSoleC.x)) / 6.28318530718, v = clamp(asin(clamp(d.y, -1.0, 1.0)) / 1.57079632679, 0.004, 0.996);
  vec3 c = mix(texture2D(tCieloG, vec2(u + ${SOLE_U[0]}, v)).rgb, texture2D(tCieloS, vec2(u + ${SOLE_U[1]}, v)).rgb, uMistoC);
  c = mix(c, vec3(0.05, 0.09, 0.2) * (0.35 + dot(c, vec3(0.3, 0.59, 0.11))), uNotteC) * ${FORZA_CIELO.toFixed(2)} * uLuceC;
  return cieloNotte(cieloAria(mix(uNebbiaC, c, smoothstep(-0.01, 0.075, d.y)), d, normalize(uSoleC), uAriaC, uVeloC, uDiscoC, 0.0), d, uLunaC, uFondaC, uAriaC.z, 0.0);
}
#else
uniform vec3 uCieloPiatto;
vec3 acquaCielo(vec3 d) { return uCieloPiatto; }
#endif
`;
// le uniformi che servono a CIELO_GLSL, prese da quelle della cupola (cielo.uniformi); senza cielo, una tinta unita
export function uniformiCielo(cieloU, uniformi = {}) {
  if (!cieloU) return { uCieloPiatto: uniformi.uCielo ?? { value: new THREE.Color(0.5, 0.62, 0.78) } };
  return { tCieloG: cieloU.tGiorno, tCieloS: cieloU.tSera, uSoleC: cieloU.uSole, uMistoC: cieloU.uMisto, uLuceC: cieloU.uLuce, uNotteC: cieloU.uNotte, uNebbiaC: cieloU.uNebbia,
    uAriaC: cieloU.uAria ?? { value: new THREE.Vector4() }, uVeloC: cieloU.uVelo ?? { value: new THREE.Vector4(0.8, 0.8, 0.8, 0) }, uDiscoC: cieloU.uDisco ?? { value: new THREE.Color(0, 0, 0) },
    uLunaC: cieloU.uLuna ?? { value: new THREE.Vector4(0, 1, 0, 0) }, uFondaC: cieloU.uFonda ?? { value: 0 } };
}

const TESTA = `
varying vec2 vAcqua;
uniform sampler2D tOnde; uniform vec4 uDerivaA, uDerivaB; uniform vec3 uFondo, uVelo; uniform float uOnde, uCanale, uApertura, uQuota, uSera, uRiflettanza, uOmbraRii;
${CIELO_GLSL}
#ifdef CON_RIFLESSO
uniform sampler2D tRiflesso; uniform mat4 uMatriceR; uniform float uRiflesso, uPortata;
#endif
#ifdef CON_APERTO
uniform sampler2D tAperto; uniform vec4 uAperto;
#endif
#ifdef CON_SCIE
uniform sampler2D tScie; uniform vec4 uScie; uniform float uScieRilievo;
#endif
`;

const CORPO = `
vec3 acquaN = vec3(0.0, 1.0, 0.0), acquaSpecchio = vec3(0.0); float acquaRuvida = 0.2;
{
  vec3 P = vec3(vAcqua.x, uQuota, vAcqua.y), verso = cameraPosition - P;
  float dist = max(length(verso), 0.001); vec3 V = verso / dist;
  // quanto è aperta l'acqua qui: nei canali stretti è quasi ferma, in laguna è mossa
  #ifdef CON_APERTO
  vec2 uvA = (vAcqua - uAperto.xy) * uAperto.zw, dentroA = step(vec2(0.0), uvA) * step(uvA, vec2(1.0));
  float aperto = mix(1.0, texture2D(tAperto, uvA).r, dentroA.x * dentroA.y);
  #else
  float aperto = uApertura;
  #endif
  float mosso = uOnde * mix(uCanale, 1.0, aperto);
  // quattro letture dello stesso tessuto: due increspature fini che si incrociano, un'onda media, un'onda lunga di laguna
  const mat2 GIRO1 = mat2(0.8, 0.6, -0.6, 0.8), GIRO2 = mat2(0.28, -0.96, 0.96, 0.28), GIRO3 = mat2(-0.6, 0.8, -0.8, -0.6);
  vec4 o1 = texture2D(tOnde, vAcqua * 0.29 + uDerivaA.xy), o2 = texture2D(tOnde, GIRO1 * vAcqua * 0.173 + uDerivaA.zw);
  vec4 o3 = texture2D(tOnde, GIRO2 * vAcqua * 0.047 + uDerivaB.xy), o4 = texture2D(tOnde, GIRO3 * vAcqua * 0.0113 + uDerivaB.zw);
  // da vicino tutte, da lontano solo le lunghe: l'acqua lontana è calma
  float vicino = 1.0 - smoothstep(12.0, 260.0, dist), medio = 1.0 - smoothstep(90.0, 1700.0, dist);
  vec2 pend = ((o1.rg - 0.5) + (o2.rg - 0.5) * GIRO1) * (0.5 * vicino) + ((o3.rg - 0.5) * GIRO2) * (0.44 * medio) + ((o4.rg - 0.5) * GIRO3) * (0.34 * aperto);
  pend *= mosso * 0.55;
  // le scie delle barche (scie.js): la mappa attorno a chi guarda dà la schiuma (rosso) e l'altezza dell'onda di prua e dei due
  // bracci della scia (verde); la grana delle increspature rompe la schiuma in chiazze
  float schiuma = 0.0;
  #ifdef CON_SCIE
  vec2 uvS = (vAcqua - uScie.xy) * uScie.z, orloS = min(uvS, 1.0 - uvS);
  float dentroS = smoothstep(0.0, 0.035, min(orloS.x, orloS.y));
  vec4 scia = texture2D(tScie, uvS) * dentroS;
  #ifdef SCIE_RILIEVO
  pend += (vec2(texture2D(tScie, uvS + vec2(uScie.w, 0.0)).g, texture2D(tScie, uvS + vec2(0.0, uScie.w)).g) * dentroS - scia.g) * uScieRilievo;
  #endif
  schiuma = smoothstep(0.2, 0.74, scia.r * (0.46 + 1.08 * mix(0.5, mix(texture2D(tOnde, GIRO2 * vAcqua * 0.61 + uDerivaA.zw).b, o1.b, 0.45), vicino)));
  #endif
  acquaN = normalize(vec3(-pend.x, 1.0, -pend.y));
  // Fresnel: poco specchio guardando in giù, molto di sbieco; le increspature che da lontano non si vedono più lo smorzano
  float cosNV = max(dot(acquaN, V), 0.0), nonViste = 0.045 + 0.09 * (1.0 - vicino) * min(mosso, 1.5);
  float fres = (0.02 + 0.98 * pow(1.0 - min(1.0, cosNV + nonViste), 4.0)) * (1.0 - 0.82 * schiuma);
  vec3 R = reflect(-V, acquaN);
  vec3 specchio = acquaCielo(normalize(vec3(R.x, abs(R.y) + 0.015, R.z)));
  #ifdef CON_RIFLESSO
  // la città specchiata: si legge il bersaglio nel punto dove cade il raggio riflesso dall'onda, a uPortata metri dall'acqua
  // (con l'acqua ferma quel punto è lo stesso del pixel; più l'onda piega il raggio, più la lettura si sposta, soprattutto in verticale)
  // lontano le cose specchiate sono più lontane dall'acqua, e l'immagine intera si sfalda: lì il riflesso si attenua
  vec4 q = uMatriceR * vec4(P + vec3(R.x, max(R.y, 0.0), R.z) * (uPortata + dist * 0.12), 1.0), q0 = uMatriceR * vec4(P, 1.0);
  vec4 citta = texture2D(tRiflesso, clamp(q.xy / max(q.w, 0.0001), 0.002, 0.998));
  // al piede dei muri la cosa specchiata è lì a un passo, non a uPortata metri: l'onda manderebbe la lettura nel vuoto sotto la linea
  // di riva (un orlo chiaro di cielo che sfarfalla). Dove la lettura spostata non trova nulla vale ciò che si specchia ad acqua ferma.
  vec4 ferma = texture2D(tRiflesso, clamp(q0.xy / max(q0.w, 0.0001), 0.002, 0.998));
  citta = (citta + ferma * (1.0 - citta.a)) * (uRiflesso * (1.0 - 0.55 * smoothstep(150.0, 1400.0, dist) * min(mosso, 1.0)));
  specchio = specchio * (1.0 - citta.a) + citta.rgb;
  #else
  #ifdef CON_APERTO
  // senza la città specchiata (telefono): nei canali stretti del cielo si vede solo una striscia, il resto sono muri in ombra
  specchio *= mix(0.42, 1.0, aperto);
  // e di sera, al posto della città specchiata, le luci delle rive: un chiarore caldo che le increspature rompono, pieno nei rii e
  // lungo le fondamenta, niente in laguna aperta
  // (le luci stanno basse: le specchia l'onda che manda lo sguardo verso l'orizzonte, non quella che lo manda in cielo)
  { float basso = exp(-max(R.y, 0.0) * 6.5), rotto = 0.55 + 0.9 * smoothstep(0.38, 0.62, mix(0.5, o1.b * 0.5 + o2.b * 0.5, vicino));
    specchio += vec3(1.0, 0.60, 0.27) * (uSera * (1.0 - 0.86 * aperto * aperto) * basso * rotto * 0.8); }
  #endif
  #endif
  // di sera il riflesso si fa più scuro e più caldo
  specchio *= mix(vec3(1.0), vec3(0.86, 0.76, 0.66), uSera);
  acquaSpecchio = specchio * fres * uRiflettanza;
  // il corpo dell'acqua: torbido, verde; più chiaro di sbieco e sulle creste
  vec3 corpo = mix(uFondo, uVelo, pow(1.0 - cosNV, 1.6)) * (0.9 + 0.2 * mix(0.5, (o1.b + o3.b) * 0.5, vicino));
  // nei canali stretti arriva poca luce dal cielo: l'acqua è più scura (dove batte il sole ci pensano le ombre)
  #ifdef CON_APERTO
  corpo *= mix(uOmbraRii * vec3(0.93, 1.0, 0.86), vec3(1.0), aperto);
  #endif
  // nella nebbia l'acqua perde il suo verde e si confonde col cielo
  #ifdef CON_CIELO
  corpo = mix(corpo, vec3(dot(corpo, vec3(0.3, 0.5, 0.2))) * vec3(1.04, 1.1, 1.08), 0.62 * uAriaC.z);
  #endif
  corpo = mix(corpo * (1.0 - fres), vec3(0.83, 0.87, 0.86), schiuma * 0.94);
  diffuseColor.rgb = corpo * mix(vec3(1.0), vec3(0.9, 0.84, 0.8), uSera);
  acquaRuvida = mix(mix(0.16, 0.36, smoothstep(6.0, 900.0, dist)), 0.92, schiuma);
}`;

// Uno specchio d'acqua orizzontale: la scena ridisegnata capovolta rispetto a un piano a quota fissa, in un bersaglio a definizione ridotta.
//   quota     l'altezza del pelo dell'acqua (si può cambiare a caldo: specchio.quota)
//   sotto     di quanto il piano di taglio sta sotto il pelo dell'acqua, in metri
//   ottoBit   forza il bersaglio a otto bit
// Torna { trama, matrice, virtuale, bersaglio, quota, disegna(renderer, scene, camera, scala, nascosti), butta() }:
//   disegna   ridisegna il riflesso visto da «camera», con «scala» volte i punti della tela; «nascosti» sono gli oggetti che non devono
//             entrarci (l'acqua stessa, la cupola del cielo). Torna false, senza disegnare, se chi guarda sta sotto lo specchio.
//   matrice   porta un punto del mondo nel punto del bersaglio in cui si specchia (vale per l'ultimo riflesso disegnato)
export function creaSpecchio({ renderer, quota = 0, sotto = 0.3, ottoBit = false, nome = 'acqua.riflesso' } = {}) {
  const virtuale = new THREE.PerspectiveCamera(); virtuale.layers.set(0); virtuale.matrixAutoUpdate = true;
  const occhio = new THREE.Vector3(), mira = new THREE.Vector3(), giro = new THREE.Matrix4(), piano = new THREE.Plane(), taglio = new THREE.Vector4(), q = new THREE.Vector4();
  const SU = new THREE.Vector3(0, 1, 0), punto = new THREE.Vector3(), misure = new THREE.Vector2(), coloreEra = new THREE.Color(), erano = [];
  // mezzi toni se la scheda li sa disegnare (tengono le luci forti e i toni scuri della sera); se no otto bit in sRGB
  const mezzi = ottoBit !== true && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const bersaglio = new THREE.WebGLRenderTarget(4, 4, { type: mezzi ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: mezzi ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace, depthBuffer: true, samples: 0, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  bersaglio.texture.name = nome;
  const S = { virtuale, bersaglio, trama: bersaglio.texture, matrice: new THREE.Matrix4(), quota, sotto, disegna, butta: () => bersaglio.dispose() };

  function disegna(r, s, c, scala = 0.5, nascosti = []) {
    c.updateWorldMatrix(true, false); occhio.setFromMatrixPosition(c.matrixWorld);
    const quota = S.quota, alto = occhio.y - quota; if (!(alto > 0.02) || !c.isPerspectiveCamera) return false;
    r.getDrawingBufferSize(misure);
    const w = Math.max(2, Math.round(misure.x * scala)), h = Math.max(2, Math.round(misure.y * scala));
    if (bersaglio.width !== w || bersaglio.height !== h) bersaglio.setSize(w, h);

    // la camera specchiata rispetto al pelo dell'acqua: stessa apertura, posizione, mira e «su» capovolti
    giro.extractRotation(c.matrixWorld);
    virtuale.position.set(occhio.x, 2 * quota - occhio.y, occhio.z);
    mira.set(0, 0, -1).applyMatrix4(giro).add(occhio); mira.y = 2 * quota - mira.y;
    virtuale.up.set(0, 1, 0).applyMatrix4(giro); virtuale.up.y *= -1;
    virtuale.lookAt(mira); virtuale.near = c.near; virtuale.far = c.far; virtuale.updateMatrixWorld();
    virtuale.projectionMatrix.copy(c.projectionMatrix);
    virtuale.projectionMatrix.elements[8] *= -1; virtuale.projectionMatrix.elements[12] *= -1;
    // dal punto del mondo al punto del bersaglio
    S.matrice.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(virtuale.projectionMatrix).multiply(virtuale.matrixWorldInverse);
    // il piano vicino della camera diventa il pelo dell'acqua (un po' sotto): ciò che è sommerso resta fuori (Lengyel, «oblique near plane»)
    piano.setFromNormalAndCoplanarPoint(SU, punto.set(0, quota - Math.min(S.sotto, alto * 0.5), 0)).applyMatrix4(virtuale.matrixWorldInverse);
    taglio.set(piano.normal.x, piano.normal.y, piano.normal.z, piano.constant);
    const pm = virtuale.projectionMatrix.elements;
    q.set((Math.sign(taglio.x) + pm[8]) / pm[0], (Math.sign(taglio.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
    taglio.multiplyScalar(2 / taglio.dot(q));
    pm[2] = taglio.x; pm[6] = taglio.y; pm[10] = taglio.z + 1; pm[14] = taglio.w;
    virtuale.projectionMatrixInverse.copy(virtuale.projectionMatrix).invert();

    // si disegna: senza gli oggetti nascosti (l'acqua, la cupola: il cielo l'acqua lo legge dalla fotografia), senza sfondo, senza rifare le ombre
    const eraBersaglio = r.getRenderTarget(), eraXr = r.xr.enabled, eraAuto = r.shadowMap.autoUpdate, eraDaRifare = r.shadowMap.needsUpdate, eraSfondo = s.background, eraAlfa = r.getClearAlpha();
    r.getClearColor(coloreEra);
    for (let k = 0; k < nascosti.length; k++) { erano[k] = nascosti[k].visible; nascosti[k].visible = false; }
    s.background = null;
    r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    r.setRenderTarget(bersaglio); r.setClearColor(0x000000, 0); r.state.buffers.depth.setMask(true);
    if (r.autoClear === false) r.clear();
    r.render(s, virtuale);
    r.setRenderTarget(eraBersaglio); r.setClearColor(coloreEra, eraAlfa);
    r.xr.enabled = eraXr; r.shadowMap.autoUpdate = eraAuto; r.shadowMap.needsUpdate = eraDaRifare;
    for (let k = 0; k < nascosti.length; k++) nascosti[k].visible = erano[k];
    s.background = eraSfondo;
    if (c.viewport !== undefined) r.state.viewport(c.viewport);
    return true;
  }
  return S;
}

export function creaAcqua({ renderer, scene, camera, uniformi = {}, cielo = null, qualita = {}, quota = 0, raggio = 45000, ombre = true, finoA = 300, aperto = null } = {}) {
  const cieloU = cielo?.uniformi ?? null, cupola = cielo?.cupola ?? null;
  const tessuto = tessutoOnde(256, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const U = {
    tOnde: { value: tessuto }, uDerivaA: { value: new THREE.Vector4() }, uDerivaB: { value: new THREE.Vector4() },
    uOnde: { value: 1 }, uCanale: { value: 0.3 }, uApertura: { value: qualita.apertura ?? 0.45 }, uQuota: { value: quota }, uRiflettanza: { value: 1 }, uOmbraRii: { value: 0.46 },
    uFondo: { value: new THREE.Color('#31615b') }, uVelo: { value: new THREE.Color('#6a9c90') },
    uSera: uniformi.uSera ?? { value: 0 },
    tRiflesso: { value: null }, uMatriceR: { value: new THREE.Matrix4() }, uRiflesso: { value: 0 }, uPortata: { value: 6 },
    tAperto: { value: null }, uAperto: { value: new THREE.Vector4(0, 0, 1, 1) },
    tScie: { value: null }, uScie: { value: new THREE.Vector4(0, 0, 1, 1) }, uScieRilievo: { value: 0 },
  };
  Object.assign(U, uniformiCielo(cieloU, uniformi));

  const materiale = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0 });
  materiale.name = 'acqua';
  if (cieloU) materiale.defines.CON_CIELO = '';
  materiale.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAcqua;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcqua = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TESTA)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + CORPO)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = acquaRuvida;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(acquaN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += acquaSpecchio;');
  };
  materiale.customProgramCacheKey = () => 'acqua';

  const mesh = new THREE.Mesh(ventaglio(raggio), materiale);
  mesh.name = 'acqua'; mesh.frustumCulled = false; mesh.receiveShadow = ombre; mesh.position.y = quota;
  // dopo gli altri solidi: dove un palazzo la copre, l'acqua non si calcola
  mesh.renderOrder = 10;
  // il ventaglio sta sempre sotto chi sta disegnando, qualunque camera sia
  mesh.onBeforeRender = (r, s, c) => { const e = c.matrixWorld.elements, m = mesh.matrixWorld.elements; mesh.position.x = m[12] = e[12]; mesh.position.z = m[14] = e[14]; };
  scene.add(mesh);

  // ---------- il riflesso della città ----------
  // ciò che nel riflesso non si disegna: l'acqua stessa e la cupola (il cielo l'acqua lo legge dalla fotografia)
  const nascosti = cupola ? [mesh, cupola] : [mesh], occhio = new THREE.Vector3();
  const SOTTO = 1;
  let specchio = null, scala = 0, ogni = 1, contaGiri = 0, disegnato = false;

  function rifletti(r = renderer, s = scene, c = camera) {
    if (!specchio) return;
    c.updateWorldMatrix(true, false); occhio.setFromMatrixPosition(c.matrixWorld);
    // sopra una certa altezza la città nell'acqua non si distingue più: il riflesso sfuma e poi non si disegna
    const alto = occhio.y - quota, forza = c.isPerspectiveCamera && alto > 0.02 ? 1 - THREE.MathUtils.smoothstep(alto, finoA * 0.5, finoA) : 0;
    U.uRiflesso.value = forza;
    if (forza <= 0) return;
    if (disegnato && contaGiri++ % ogni !== 0) return;
    if (specchio.disegna(r, s, c, scala, nascosti)) { U.uMatriceR.value.copy(specchio.matrice); disegnato = true; }
  }

  // la mappa «canale stretto / laguna», data o cambiata a caldo
  function usaAperto(a) {
    const c = !!a;
    if (c) { U.tAperto.value = a.mappa; U.uAperto.value.set(a.x0, a.z0, 1 / (a.x1 - a.x0), 1 / (a.z1 - a.z0)); } else U.tAperto.value = null;
    if (c !== (materiale.defines.CON_APERTO !== undefined)) { if (c) materiale.defines.CON_APERTO = ''; else delete materiale.defines.CON_APERTO; materiale.needsUpdate = true; }
  }
  if (aperto) usaAperto(aperto);

  // le scie: la mappa disegnata da scie.js attorno a chi guarda; il riquadro su cui è stesa sta in U.uScie, la forza del rilievo in U.uScieRilievo
  function usaScie(trama, conRilievo = true) {
    const c = !!trama, r = c && conRilievo; U.tScie.value = trama ?? null;
    if (c !== (materiale.defines.CON_SCIE !== undefined) || r !== (materiale.defines.SCIE_RILIEVO !== undefined)) {
      if (c) materiale.defines.CON_SCIE = ''; else delete materiale.defines.CON_SCIE;
      if (r) materiale.defines.SCIE_RILIEVO = ''; else delete materiale.defines.SCIE_RILIEVO;
      materiale.needsUpdate = true;
    }
  }

  function imposta({ riflessi, onde, apertura, ogni: passo } = {}) {
    if (onde !== undefined) U.uOnde.value = Math.max(0, +onde || 0);
    if (apertura !== undefined) U.uApertura.value = Math.max(0, Math.min(1, +apertura || 0));
    if (passo !== undefined) ogni = Math.max(1, Math.round(+passo || 1));
    if (riflessi === undefined) return;
    scala = Math.max(0, Math.min(1, +riflessi || 0));
    // lo shader si compila in due versioni (con o senza la città specchiata): senza, la lettura del bersaglio non costa nulla
    if (scala > 0 && !specchio) { specchio = creaSpecchio({ renderer, quota, sotto: SOTTO, ottoBit: qualita.ottoBit === true }); U.tRiflesso.value = specchio.trama; disegnato = false; materiale.defines.CON_RIFLESSO = ''; materiale.needsUpdate = true; }
    else if (scala === 0 && specchio) { specchio.butta(); specchio = null; U.tRiflesso.value = null; U.uRiflesso.value = 0; delete materiale.defines.CON_RIFLESSO; materiale.needsUpdate = true; }
  }
  imposta({ riflessi: qualita.riflessi ?? 0.5, onde: qualita.onde ?? 1, ogni: qualita.ogni ?? 1 });

  // quanto corrono le quattro letture del tessuto, in ripetizioni al secondo (da 0,3 m/s le increspature a 1 m/s l'onda lunga)
  const CORSA = [0.083, 0.031, -0.047, 0.052, 0.021, -0.019, 0.0071, 0.0088];
  function aggiorna(dt = 1 / 60) {
    const a = U.uDerivaA.value, b = U.uDerivaB.value, d = dt > 0 ? Math.min(0.25, dt) : 0;
    a.set((a.x + CORSA[0] * d) % 1, (a.y + CORSA[1] * d) % 1, (a.z + CORSA[2] * d) % 1, (a.w + CORSA[3] * d) % 1);
    b.set((b.x + CORSA[4] * d) % 1, (b.y + CORSA[5] * d) % 1, (b.z + CORSA[6] * d) % 1, (b.w + CORSA[7] * d) % 1);
  }

  function butta() {
    scene.remove(mesh); mesh.geometry.dispose(); materiale.dispose(); tessuto.dispose();
    if (specchio) { specchio.butta(); specchio = null; }
  }

  return { mesh, materiale, uniformi: U, nascosti, aggiorna, rifletti, imposta, usaAperto, usaScie, butta, get virtuale() { return specchio?.virtuale ?? null; }, get bersaglio() { return specchio?.bersaglio ?? null; }, get riflessi() { return scala; } };
}
