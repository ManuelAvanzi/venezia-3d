// L'ingresso dell'Arsenale (luogo 29), rifatto a mano: tutto in codice, texture dipinte su tela, nessuna fotografia.
//
// Che cosa c'è: la Porta Magna di terra (arco trionfale di pietra d'Istria con le colonne binate, l'attico col leone di San Marco,
// il timpano e la statua in cima), la terrazza davanti con la cancellata, i pilastri e le otto statue, i quattro leoni di marmo
// sul campo, le due torri di mattoni ai lati del Rio dell'Arsenale (quella a levante con l'orologio), le mura merlate a coda di
// rondine e i corpi di fabbrica che nei dati facevano un solo solido con la porta e con le torri: a ponente le case intonacate
// lungo il rio della porta e il magazzino dietro il muro, a levante il recinto della fondamenta coi suoi tetti a capannoni.
//
// Tre riferimenti: quello delle torri (origine al centro della torre di ponente, t verso levante lungo la linea delle due torri,
// n verso mezzogiorno, cioè verso il campo); quello della porta (origine a metà della facciata, t lungo il muro, n in fuori);
// e i metri di mondo per i corpi di fabbrica, che ricalcano lato per lato le piante vere di tools/riferimenti/arsenale.json.
//
// Le geometrie si accumulano per materiale (classe Maglia) e diventano una mesh sola per materiale; merli, colonne, statue,
// camini, sbarre e punte della cancellata sono InstancedMesh. Tre tele: il cotto (si ripete: mattoni per i muri e, girato di un
// quarto, coppi per i tetti), la pietra d'Istria (si ripete), l'atlante (leone, orologio, lapide, portone, iscrizione, finestre,
// intonaco). Di sera si accendono piano le finestre, la rosta del portone, i fanali e i lampioni.
import * as THREE from 'three';

export const CENTRO = { x: 905, z: -90, raggio: 175 };

const SU = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;
const giroY = a => new THREE.Matrix4().makeRotationY(a), giroX = a => new THREE.Matrix4().makeRotationX(a);
const sposta = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), stira = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
// un riferimento a terra: origine in o, t lungo (ux, uz), n alla sua destra guardando dall'alto col nord in su (verso sud se t va a est)
const telaioDi = (o, ux, uz) => new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), SU, new THREE.Vector3(-uz, 0, ux)).setPosition(o[0], 0, o[1]);

// ---------- dove stanno le cose (metri di mondo: x a levante, z a mezzogiorno; acqua a y = 0, campo a y = 1) ----------
// le due torri: gemelle, 5,6 x 5,4 m (la misura che sta, a meno di mezzo metro, nelle due basi vere), sulla stessa linea girata di sei gradi
const TORRE_O = [904.05, -94.05], TORRE_E = [924.4, -91.75], UX = 0.99421, UZ = 0.10748, MEZZA_T = 2.8, MEZZA_N = 2.7;
// la Porta Magna: il mezzo della facciata e la direzione del muro
const PORTA = [891.15, -92.55], PX = 0.99827, PZ = 0.05872;
// la terrazza sta un metro sopra il campo (sei gradini)
const TERR = 2.02;
// le quote dei muri merlati (il cammino di ronda) e delle gronde
const Y_RONDA = 7.2, Y_CASE = 11.2, Y_ANDRONE = 10.4;

// ---------- le piante vere dei corpi di fabbrica ----------
// a ponente (nei dati un solo solido): le case lungo il rio col loro cortile, il magazzino dietro il muro, l'androne della porta,
// la cortina fra la porta e la torre (che entra di mezzo metro nella torre, per non lasciare fessure)
const CASE = [[840.5, -144.8], [837.2, -135.7], [832.4, -137.5], [833.2, -133], [831.5, -132.8], [831.9, -130.8], [832.6, -129.9], [832.4, -128.8], [836.4, -127.4], [842.2, -144.1], [877.5, -130.9], [869.2, -108.6],
  [869.3, -94.4], [863.7, -94.9], [861.3, -95], [842.5, -96.6], [819.3, -98.9], [814.4, -124.8], [832.6, -142.9], [834, -147.2]];
const CORTILE = [[862.7, -109.8], [863, -110.9], [858.5, -112.2], [859.4, -115], [853.8, -117], [854.4, -118.9], [845.3, -122.5], [844.7, -120.7], [835.2, -123.4], [836, -126], [834.6, -127], [832.9, -126.6], [835.5, -112.5]];
const MAGAZZINO = [[869.3, -94.4], [886.9, -92.8], [887.9, -102.6], [869.2, -108.6]];
const ANDRONE = [[886.9, -92.8], [895.4, -92.3], [895.2, -96.6], [895.8, -101.9], [888, -102.9], [887.9, -102.6]];
const CORTINA = [[895.4, -92.3], [901.3, -91.97], [901.8, -96.27], [895.2, -96.6]];
// a levante (nei dati un solo solido con la base della torre): il recinto lungo la fondamenta e i suoi due cortili
const RECINTO = [[954.2, -85.8], [967.6, -81.5], [966.5, -44.3], [964.4, 0.4], [953.5, -0.9], [951.6, 12.1], [949.1, 11.7], [948.3, 15], [945.1, 26.1], [963, 30.2], [962.4, 41.7], [956.5, 40.2], [955.5, 45.1], [952.9, 44.9],
  [952.3, 48.9], [936.6, 43.9], [935.1, 43.7], [930.3, 42.1], [930.8, 40.6], [927.8, 39.7], [927.3, 41.1], [924.5, 40.1], [922.9, 45], [919.35, 54.25], [918, 57.1], [911.2, 54.4], [916.7, 40.4], [917.5, 40.7], [918.3, 38.7],
  [917.5, 38.3], [924.8, 19.3], [925.3, 19.5], [930, 7.2], [915.6, 3.7], [917.15, -7.3], [921.9, -55.5], [926.7, -54.5], [931.3, -89], [926.75, -89.6], [927.05, -93.1]];
const CORTI_EST = [[[935.3, 3.3], [936.9, 3.5], [936.5, 5.9], [941.3, 7], [942.6, 1.3], [935.9, 0.1]], [[954.3, -59.8], [954.6, -65.8], [934.5, -71.7], [933, -65.5]]];

// ---------- colori ----------
const CHIARA = '#fffcf4', PIETRA = '#f1ede2', GRIGIA = '#d9d5c9', OMBRA = '#c4c0b3', ZOCCOLO = '#cbc7b9', BAGNATA = '#6f755f', MARMO = '#dcd9d0';
// il cotto è dipinto chiaro: questi colori lo scuriscono in mattone (al piede, bagnato; in alto, cotto dal sole) o lo lasciano coppo
const MATTONE_GIU = '#a8917f', MATTONE = '#d6ad9b', MATTONE_SU = '#e0bba8', INTONACO_GIU = '#b7a18c', INTONACO_SU = '#e6bf98', COPPO = '#f6e6d8', COPPO_SCURO = '#e6d2c2';
const FERRO = '#23262a', BRONZO = '#4c5a4b';
const PASSO_COTTO = 1 / 2.56, PASSO_PIETRA = 1 / 4, K_FALDA = 1 / (2.56 * 1.6), K_GRONDA = 1 / (2.56 * 2.4);

// ---------- numeri a caso ripetibili ----------
function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// =====================================================================================================================
// LE TELE
// =====================================================================================================================
function nuovaTela(lato) { const c = document.createElement('canvas'); c.width = c.height = lato; return c; }

// Il cotto: mattoni chiari in corsi da otto centimetri, giunti di malta, qualche mattone di testa e qualcuno più cotto.
// La tela vale 2,56 m e si ripete; è chiara apposta, perché la tinta dei vertici la scurisce soltanto.
function telaCotto() {
  const L = 1024, c = nuovaTela(L), g = c.getContext('2d'), r = casuale(11), corso = 32, lungo = L / 10;
  g.fillStyle = '#c9b9a6'; g.fillRect(0, 0, L, L);
  for (let k = 0; k < 32; k++) {
    let x = -(k % 2 ? lungo / 2 : 0) - r() * 10;
    while (x < L) {
      const w = r() < 0.2 ? lungo / 2 : lungo, tono = 13 + r() * 9, sat = 42 + r() * 16, luce = 60 + r() * 12 - (r() < 0.09 ? 13 : 0);
      for (const dx of [0, -L]) {
        g.fillStyle = `hsl(${tono}, ${sat}%, ${luce}%)`; g.fillRect(x + dx + 2, k * corso + 3, w - 4, corso - 6);
        g.fillStyle = 'rgba(255,240,225,0.16)'; g.fillRect(x + dx + 2, k * corso + 3, w - 4, 3);
        g.fillStyle = 'rgba(70,40,30,0.2)'; g.fillRect(x + dx + 2, k * corso + corso - 6, w - 4, 3);
      }
      x += w;
    }
  }
  for (let k = 0; k < 9000; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,244,230,${0.03 + r() * 0.07})` : `rgba(70,44,34,${0.03 + r() * 0.07})`; g.fillRect(r() * L, r() * L, s, s); }
  for (let k = 0; k < 26; k++) {
    const x = r() * L, y = r() * L, R = 50 + r() * 120, chiaro = r() < 0.5, a = 0.04 + r() * 0.05;
    for (const dx of [0, -L, L]) for (const dy of [0, -L, L]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); gr.addColorStop(0, chiaro ? `rgba(255,246,236,${a})` : `rgba(84,60,48,${a})`); gr.addColorStop(1, chiaro ? 'rgba(255,246,236,0)' : 'rgba(84,60,48,0)'); g.fillStyle = gr; g.fillRect(x + dx - R, y + dy - R, 2 * R, 2 * R); }
  }
  return c;
}

// Pietra d'Istria: conci in corsi da mezzo metro (la tela vale quattro metri), giunti sottili, grana e qualche colatura.
// Il primo concio in alto a sinistra è largo e sta sempre lì: le sculture pescano da quello, così non hanno giunti addosso.
function telaPietra() {
  const L = 1024, c = nuovaTela(L), g = c.getContext('2d'), r = casuale(29), corso = L / 8;
  g.fillStyle = '#f0ede5'; g.fillRect(0, 0, L, L);
  for (let k = 0; k < 8; k++) {
    let x = k ? r() * 200 : 4;
    const tagli = []; while (x < L - 150) { tagli.push(x); x += k || tagli.length > 1 ? 210 + r() * 220 : 240; }
    tagli.forEach((x0, i) => {
      const x1 = i + 1 < tagli.length ? tagli[i + 1] : tagli[0] + L, chiaro = r() < 0.5, a = chiaro ? 0.05 + r() * 0.1 : 0.015 + r() * 0.045;
      for (const dx of [0, -L]) { g.fillStyle = chiaro ? `rgba(255,255,250,${a})` : `rgba(112,104,90,${a})`; g.fillRect(x0 + dx, k * corso, x1 - x0, corso); g.fillStyle = 'rgba(96,90,78,0.2)'; g.fillRect(x0 + dx - 1, k * corso, 2, corso); }
    });
    g.fillStyle = 'rgba(96,90,78,0.24)'; g.fillRect(0, k * corso, L, 2); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(0, k * corso + 2, L, 1);
  }
  for (let k = 0; k < 10000; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.06})` : `rgba(90,84,72,${0.015 + r() * 0.035})`; g.fillRect(r() * L, r() * L, s, s); }
  for (let k = 0; k < 40; k++) {
    const x = r() * L, y = r() * L, w = 5 + r() * 22, h = 90 + r() * 360, a = 0.03 + r() * 0.045;
    for (const dx of [0, -L]) for (const dy of [0, -L]) { const gr = g.createLinearGradient(0, y + dy, 0, y + dy + h); gr.addColorStop(0, `rgba(98,94,84,${a})`); gr.addColorStop(1, 'rgba(98,94,84,0)'); g.fillStyle = gr; g.fillRect(x + dx, y + dy, w, h); }
  }
  return c;
}

// L'atlante: le celle sono [x, y, larghezza, altezza] in punti della tela (y verso il basso).
const LATO_ATL = 2048;
const CELLE = { leone: [0, 0, 1408, 736], orologio: [1408, 0, 640, 640], lapide: [1408, 640, 640, 640], portone: [0, 736, 512, 944], iscrizione: [512, 736, 896, 144], vittoria: [512, 880, 384, 448],
  tondo: [896, 880, 256, 256], vetrata: [1152, 880, 256, 512], scuri: [896, 1136, 256, 448], finestra: [1152, 1392, 256, 448], porta: [1408, 1280, 384, 512], intonaco: [512, 1328, 384, 720] };
// la cella in coordinate uv, [u0, v0, u1, v1] con v0 in basso, ritirata di due punti per non pescare dalle vicine
const cella = nome => { const [x, y, w, h] = CELLE[nome]; return [(x + 2) / LATO_ATL, 1 - (y + h - 2) / LATO_ATL, (x + w - 2) / LATO_ATL, 1 - (y + 2) / LATO_ATL]; };
// le uv dei quattro angoli di un rettangolo che prende tutta una cella (dal basso a sinistra, in senso antiorario); a specchio se serve
const angoli = (nome, specchio = false) => { const q = cella(nome), a = specchio ? q[2] : q[0], b = specchio ? q[0] : q[2]; return [[a, q[1]], [b, q[1]], [b, q[3]], [a, q[3]]]; };

// il fondo di pietra di una cella: chiaro, con la grana
function fondoPietra(g, r, x, y, w, h, colore = '#e6e2d6') {
  g.fillStyle = colore; g.fillRect(x, y, w, h);
  for (let k = 0; k < w * h / 190; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.04 + r() * 0.06})` : `rgba(96,88,74,${0.02 + r() * 0.045})`; g.fillRect(x + r() * w, y + r() * h, s, s); }
}
// da qui in poi ciò che si riempie prende l'ombra di un rilievo: luce dall'alto a sinistra
function rilievo(g, quanto = 1) { g.shadowColor = 'rgba(58,50,38,0.6)'; g.shadowOffsetX = 5 * quanto; g.shadowOffsetY = 7 * quanto; g.shadowBlur = 7 * quanto; }
function piatto(g) { g.shadowColor = 'rgba(0,0,0,0)'; g.shadowOffsetX = g.shadowOffsetY = g.shadowBlur = 0; }
function ovale(g, x, y, rx, ry, giro = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, giro, 0, TAU); g.fill(); }
function poligono(g, pt) { g.beginPath(); g.moveTo(pt[0][0], pt[0][1]); for (let k = 1; k < pt.length; k++) g.lineTo(pt[k][0], pt[k][1]); g.closePath(); g.fill(); }

// Il leone di San Marco in bassorilievo: passante verso sinistra, alato, col nimbo e il libro chiuso sotto la zampa.
// Disegnato su un campo di 1408 x 736 e poi messo in scala nella cella che lo ospita.
function dipingiLeone(g, r, x, y, w, h, cornice = true) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / 1408, h / 736);
  fondoPietra(g, r, 0, 0, 1408, 736, '#d9d4c6');
  const gr = g.createLinearGradient(0, 0, 0, 736); gr.addColorStop(0, 'rgba(60,52,40,0.2)'); gr.addColorStop(0.25, 'rgba(60,52,40,0)'); gr.addColorStop(1, 'rgba(255,255,250,0.1)'); g.fillStyle = gr; g.fillRect(0, 0, 1408, 736);
  const CORPO = '#ece8dc', LUCE = '#f6f3ea';
  rilievo(g);
  // il nimbo, l'ala dietro, la coda
  g.fillStyle = '#e2ddd0'; ovale(g, 372, 262, 156, 156);
  g.fillStyle = '#e6e1d4'; poligono(g, [[560, 330], [640, 170], [800, 78], [990, 48], [1160, 70], [1030, 132], [1110, 168], [960, 214], [1020, 262], [860, 292], [730, 340]]);
  g.strokeStyle = CORPO; g.lineWidth = 30; g.lineCap = 'round'; g.beginPath(); g.moveTo(1085, 392); g.bezierCurveTo(1230, 372, 1290, 250, 1212, 170); g.stroke(); g.fillStyle = CORPO; ovale(g, 1196, 150, 44, 30, -0.7);
  // le zampe lontane, il corpo, la groppa, le zampe vicine
  g.fillStyle = '#e3decf'; poligono(g, [[1010, 452], [1092, 430], [1106, 642], [1042, 642]]); ovale(g, 1052, 652, 56, 22); poligono(g, [[420, 424], [486, 446], [352, 566], [300, 540]]); ovale(g, 304, 558, 46, 24);
  g.fillStyle = CORPO; ovale(g, 740, 412, 306, 112); ovale(g, 962, 402, 152, 138); ovale(g, 506, 372, 152, 152);
  poligono(g, [[474, 452], [546, 452], [530, 642], [472, 642]]); ovale(g, 478, 652, 58, 22); poligono(g, [[900, 470], [992, 470], [962, 642], [900, 642]]); ovale(g, 902, 652, 58, 22);
  // il libro, la criniera a ciocche, la testa
  g.fillStyle = LUCE; g.fillRect(196, 566, 150, 96);
  g.fillStyle = CORPO; for (let k = 0; k < 9; k++) { const a = -2.6 + k * 0.52; ovale(g, 446 + 104 * Math.cos(a), 306 + 104 * Math.sin(a), 62, 52, a); }
  ovale(g, 446, 306, 120, 120); g.fillStyle = LUCE; ovale(g, 362, 272, 100, 98); ovale(g, 288, 306, 62, 52); ovale(g, 404, 182, 30, 34);
  piatto(g);
  // i segni: le penne dell'ala, le ciocche, l'occhio e la bocca, le pagine del libro
  g.strokeStyle = 'rgba(84,74,58,0.55)'; g.lineWidth = 5; g.lineCap = 'round';
  for (const [a, b] of [[[640, 180], [600, 320]], [[790, 92], [690, 322]], [[980, 62], [800, 300]], [[1020, 140], [880, 282]], [[950, 220], [860, 286]]]) { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2 + 30, (a[1] + b[1]) / 2 - 10, b[0], b[1]); g.stroke(); }
  for (let k = 0; k < 8; k++) { const a = -2.5 + k * 0.5; g.beginPath(); g.arc(446 + 70 * Math.cos(a), 306 + 70 * Math.sin(a), 34, a - 0.9, a + 0.9); g.stroke(); }
  g.fillStyle = 'rgba(60,50,38,0.8)'; ovale(g, 338, 252, 9, 7); g.beginPath(); g.moveTo(246, 322); g.quadraticCurveTo(290, 344, 322, 322); g.stroke();
  g.lineWidth = 4; g.beginPath(); g.moveTo(206, 590); g.lineTo(336, 590); g.moveTo(206, 640); g.lineTo(336, 640); g.stroke();
  // il terreno a onde sotto le zampe
  g.strokeStyle = 'rgba(84,74,58,0.4)'; g.lineWidth = 6; g.beginPath(); for (let k = 0; k < 13; k++) { g.moveTo(90 + k * 96, 690); g.quadraticCurveTo(138 + k * 96, 668, 186 + k * 96, 690); } g.stroke();
  if (cornice) { g.strokeStyle = 'rgba(70,62,48,0.55)'; g.lineWidth = 10; g.strokeRect(14, 14, 1380, 708); g.strokeStyle = 'rgba(255,255,250,0.7)'; g.lineWidth = 5; g.strokeRect(24, 24, 1360, 688); }
  g.restore();
}

// Il quadrante dell'orologio: la cornice di pietra, l'anello blu con le ore romane dorate, il disco chiaro, le lancette.
function dipingiOrologio(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / 640, h / 640);
  fondoPietra(g, r, 0, 0, 640, 640, '#e2ded2');
  g.strokeStyle = 'rgba(70,62,48,0.5)'; g.lineWidth = 8; g.strokeRect(10, 10, 620, 620);
  rilievo(g, 0.8); g.fillStyle = '#f0ece2'; ovale(g, 320, 320, 292, 292); piatto(g);
  g.fillStyle = '#263653'; ovale(g, 320, 320, 268, 268); g.fillStyle = '#f2eee2'; ovale(g, 320, 320, 186, 186);
  const gr = g.createRadialGradient(320, 320, 20, 320, 320, 186); gr.addColorStop(0, 'rgba(255,255,250,0.5)'); gr.addColorStop(1, 'rgba(120,110,92,0.16)'); g.fillStyle = gr; ovale(g, 320, 320, 186, 186);
  const ORE = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = '#e9c66a'; g.font = '600 54px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ORE.forEach((t, k) => { const a = k * TAU / 12 - Math.PI / 2; g.save(); g.translate(320 + 227 * Math.cos(a), 320 + 227 * Math.sin(a)); g.rotate(a + Math.PI / 2); g.fillText(t, 0, 2); g.restore(); });
  g.strokeStyle = '#3a3a36'; g.lineWidth = 3; for (let k = 0; k < 60; k++) { const a = k * TAU / 60; g.beginPath(); g.moveTo(320 + 170 * Math.cos(a), 320 + 170 * Math.sin(a)); g.lineTo(320 + (k % 5 ? 180 : 186) * Math.cos(a), 320 + (k % 5 ? 180 : 186) * Math.sin(a)); g.stroke(); }
  // il sole al centro e le due lancette (le dieci e dieci)
  g.fillStyle = '#d8b04e'; for (let k = 0; k < 16; k++) { const a = k * TAU / 16; g.beginPath(); g.moveTo(320 + 64 * Math.cos(a), 320 + 64 * Math.sin(a)); g.lineTo(320 + 22 * Math.cos(a - 0.2), 320 + 22 * Math.sin(a - 0.2)); g.lineTo(320 + 22 * Math.cos(a + 0.2), 320 + 22 * Math.sin(a + 0.2)); g.closePath(); g.fill(); } ovale(g, 320, 320, 30, 30);
  g.strokeStyle = '#1d1e22'; g.lineCap = 'round';
  for (const [a, l, s] of [[-Math.PI / 2 - TAU / 6 + TAU / 72, 112, 16], [-Math.PI / 2 + TAU / 6, 164, 10]]) { g.lineWidth = s; g.beginPath(); g.moveTo(320 - 24 * Math.cos(a), 320 - 24 * Math.sin(a)); g.lineTo(320 + l * Math.cos(a), 320 + l * Math.sin(a)); g.stroke(); }
  g.fillStyle = '#1d1e22'; ovale(g, 320, 320, 14, 14);
  g.restore();
}

// La lapide della torre di ponente: il leone in piccolo sopra quattro righe incise.
function dipingiLapide(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  fondoPietra(g, r, x, y, w, h, '#e2ded2');
  dipingiLeone(g, r, x + w * 0.06, y + h * 0.08, w * 0.88, w * 0.88 * 736 / 1408, true);
  g.fillStyle = 'rgba(84,76,62,0.62)'; g.font = `600 ${Math.round(h * 0.062)}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['RESPVBLICAE · VENETAE', 'NAVALE · PRAESIDIVM', 'A · FVNDAMENTIS · REFECTVM', 'ANNO · MDCLXXXVI'].forEach((t, k) => g.fillText(t, x + w / 2, y + h * (0.635 + k * 0.083)));
  g.strokeStyle = 'rgba(70,62,48,0.5)'; g.lineWidth = 8; g.strokeRect(x + 10, y + 10, w - 20, h - 20);
  g.restore();
}

// Il portone: i due battenti di legno scuro a specchiature fino all'imposta dell'arco, sopra la rosta di ferro a raggiera.
function dipingiPortone(g, r, x, y, w, h) {
  const yI = y + w / 2, cx = x + w / 2, alta = y + h - yI;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#15191b'; g.fillRect(x, y, w, h);
  for (let i = 0; i < 9; i++) { const a0 = Math.PI + i * Math.PI / 9; g.beginPath(); g.moveTo(cx, yI); g.arc(cx, yI, w / 2, a0, a0 + Math.PI / 9); g.closePath(); g.fillStyle = `hsl(${200 + r() * 12}, 12%, ${17 + r() * 12}%)`; g.fill(); }
  g.strokeStyle = '#0a0c0d'; g.lineWidth = 7; for (let i = 1; i < 9; i++) { const a = Math.PI * i / 9; g.beginPath(); g.moveTo(cx, yI); g.lineTo(cx + w / 2 * Math.cos(a), yI - w / 2 * Math.sin(a)); g.stroke(); }
  for (const k of [0.36, 0.7]) { g.beginPath(); g.arc(cx, yI, w / 2 * k, Math.PI, 0); g.stroke(); }
  g.fillStyle = '#3d4a40'; g.fillRect(x, yI, w, alta);
  for (let px = x; px < x + w; px += 11) { g.fillStyle = `rgba(0,0,0,${r() * 0.16})`; g.fillRect(px, yI, 11, alta); }
  for (let b = 0; b < 2; b++) for (let j = 0; j < 4; j++) {
    const px = x + b * w / 2 + 22, py = yI + 30 + j * (alta - 40) / 4, pw = w / 2 - 44, ph = (alta - 40) / 4 - 22;
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(px, py, pw, ph); g.fillStyle = '#48584c'; g.fillRect(px + 6, py + 6, pw - 12, ph - 12); g.fillStyle = 'rgba(220,236,214,0.18)'; g.fillRect(px + 6, py + 6, pw - 12, 4); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 6, py + ph - 10, pw - 12, 4);
    g.fillStyle = 'rgba(198,176,110,0.85)'; for (const [u, v] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) ovale(g, px + pw * u, py + ph * v, 5, 5);
  }
  g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(cx - 3, yI, 6, alta);
  g.fillStyle = '#5d5548'; g.fillRect(x, yI - 9, w, 20); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, yI + 11, w, 5);
  const gr = g.createLinearGradient(0, y + h - alta * 0.25, 0, y + h); gr.addColorStop(0, 'rgba(150,150,128,0)'); gr.addColorStop(1, 'rgba(150,150,128,0.22)'); g.fillStyle = gr; g.fillRect(x, y + h - alta * 0.25, w, alta * 0.25);
  g.restore();
}

// L'iscrizione del fregio: capitali romane incise.
function dipingiIscrizione(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fondoPietra(g, r, x, y, w, h, '#ece8dd');
  g.font = `600 ${Math.round(h * 0.42)}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,252,0.8)'; g.fillText('VICTORIAE · NAVALIS · MONIMENTVM · MDLXXI', x + w / 2 + 1.5, y + h / 2 + 3.5, w - 40);
  g.fillStyle = 'rgba(84,76,62,0.78)'; g.fillText('VICTORIAE · NAVALIS · MONIMENTVM · MDLXXI', x + w / 2, y + h / 2 + 2, w - 40);
  g.restore();
}

// Una Vittoria alata nel pennacchio di destra dell'arco: vola verso la chiave tendendo la corona. A sinistra va a specchio.
function dipingiVittoria(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / 384, h / 448);
  fondoPietra(g, r, 0, 0, 384, 448, '#ebe7dc');
  rilievo(g, 0.6);
  g.fillStyle = '#e4dfd2'; poligono(g, [[214, 236], [268, 120], [352, 60], [366, 150], [330, 212], [352, 262], [286, 282]]);
  g.fillStyle = '#f1ede3'; poligono(g, [[150, 196], [214, 216], [270, 300], [330, 420], [236, 436], [176, 330]]);
  ovale(g, 176, 226, 44, 66, -0.5); ovale(g, 128, 150, 30, 32);
  g.strokeStyle = '#f1ede3'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(150, 200); g.lineTo(78, 112); g.stroke();
  g.lineWidth = 11; g.beginPath(); g.arc(58, 78, 30, 0, TAU); g.stroke();
  piatto(g);
  g.strokeStyle = 'rgba(84,74,58,0.45)'; g.lineWidth = 4; for (const [a, b] of [[[268, 130], [250, 240]], [[330, 90], [290, 250]], [[356, 150], [310, 262]], [[210, 250], [250, 420]], [[240, 250], [300, 410]]]) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.restore();
}

// Il tondo del timpano: un disco in rilievo con la rosa a otto petali.
function dipingiTondo(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fondoPietra(g, r, x, y, w, h, '#ebe7dc');
  const cx = x + w / 2, cy = y + h / 2; rilievo(g, 0.6); g.fillStyle = '#f3efe6'; ovale(g, cx, cy, w * 0.42, w * 0.42); g.fillStyle = '#e2ddd0'; ovale(g, cx, cy, w * 0.33, w * 0.33);
  g.fillStyle = '#f3efe6'; for (let k = 0; k < 8; k++) { const a = k * TAU / 8; ovale(g, cx + w * 0.17 * Math.cos(a), cy + w * 0.17 * Math.sin(a), w * 0.12, w * 0.06, a); } ovale(g, cx, cy, w * 0.07, w * 0.07); piatto(g);
  g.restore();
}

// Vetri a piombo: riquadri di vetro grigio azzurro, i ferri di traverso, il montante di mezzo.
function dipingiVetrata(g, r, x, y, w, h, nc, nr) {
  const pw = w / nc, ph = h / nr;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#161c20'; g.fillRect(x, y, w, h);
  for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) { g.fillStyle = `hsl(${198 + r() * 14}, ${7 + r() * 7}%, ${42 + r() * 12 + (1 - j / nr) * 6}%)`; g.fillRect(x + i * pw + 1.5, y + j * ph + 1.5, pw - 3, ph - 3); }
  g.fillStyle = '#0d1114'; for (let j = 3; j < nr; j += 3) g.fillRect(x, y + j * ph - 3, w, 6); g.fillRect(x + w / 2 - 4, y, 8, h);
  g.restore();
}

// Una finestra di casa (1,15 x 2 m): la cornice di pietra col davanzale e, dentro, i vetri bui oppure gli scuri verdi chiusi.
function dipingiFinestra(g, r, x, y, w, h, chiusa) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fondoPietra(g, r, x, y, w, h, '#e4e0d4');
  g.fillStyle = 'rgba(60,52,40,0.4)'; g.fillRect(x + 30, y + 30, w - 60, h - 78); g.fillStyle = '#d4d0c3'; g.fillRect(x, y + h - 40, w, 40); g.fillStyle = 'rgba(255,255,250,0.5)'; g.fillRect(x, y + h - 40, w, 5);
  const x0 = x + 38, y0 = y + 38, ww = w - 76, hh = h - 94;
  if (chiusa) {
    g.fillStyle = '#3f5a47'; g.fillRect(x0, y0, ww, hh);
    for (let q = y0 + 6; q < y0 + hh - 4; q += 12) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 + 6, q, ww - 12, 4); g.fillStyle = 'rgba(210,235,214,0.12)'; g.fillRect(x0 + 6, q + 4, ww - 12, 2); }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x0 + ww / 2 - 2, y0, 4, hh); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 4; g.strokeRect(x0 + 2, y0 + 2, ww - 4, hh - 4);
  } else {
    g.fillStyle = '#1b2227'; g.fillRect(x0, y0, ww, hh);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `hsl(204, 12%, ${13 + r() * 9}%)`; g.fillRect(x0 + 5 + i * ww / 2, y0 + 5 + j * hh / 4, ww / 2 - 10, hh / 4 - 10); }
    g.fillStyle = '#6a5a47'; g.fillRect(x0 + ww / 2 - 4, y0, 8, hh); for (let j = 1; j < 4; j++) g.fillRect(x0, y0 + j * hh / 4 - 3, ww, 6); g.strokeStyle = '#6a5a47'; g.lineWidth = 8; g.strokeRect(x0 + 3, y0 + 3, ww - 6, hh - 6);
  }
  g.restore();
}

// Una porta di servizio ad arco (1,8 x 2,4 m): la ghiera di pietra a conci e il battente di tavole.
function dipingiPorta(g, r, x, y, w, h) {
  const cx = x + w / 2, R = w / 2 - 40, yI = y + 40 + R;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fondoPietra(g, r, x, y, w, h, '#e6e2d6');
  g.strokeStyle = 'rgba(84,76,62,0.5)'; g.lineWidth = 3; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; g.beginPath(); g.moveTo(cx + R * Math.cos(a), yI - R * Math.sin(a)); g.lineTo(cx + (R + 44) * Math.cos(a), yI - (R + 44) * Math.sin(a)); g.stroke(); }
  for (let q = yI; q < y + h; q += 62) { g.beginPath(); g.moveTo(x, q); g.lineTo(x + 40, q); g.moveTo(x + w - 40, q); g.lineTo(x + w, q); g.stroke(); }
  g.beginPath(); g.moveTo(cx - R, y + h); g.lineTo(cx - R, yI); g.arc(cx, yI, R, Math.PI, 0); g.lineTo(cx + R, y + h); g.closePath(); g.clip();
  g.fillStyle = '#4a3b2d'; g.fillRect(x, y, w, h);
  for (let px = cx - R; px < cx + R; px += 26) { g.fillStyle = `rgba(255,220,170,${r() * 0.08})`; g.fillRect(px, y, 26, h); g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.2})`; g.fillRect(px, y, 3, h); }
  for (const q of [0.3, 0.62, 0.92]) { g.fillStyle = '#2a2622'; g.fillRect(x, y + h * q, w, 14); }
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(cx - 2, y, 4, h);
  g.restore();
}

// L'intonaco delle case: quasi bianco (lo colora la tinta dei vertici), a chiazze, con le colature sotto la gronda, l'umido che risale
// dal piede e due o tre scrostature dove torna fuori il mattone. Ai due fianchi è uguale a se stesso, perché sui muri si ripete a specchio.
function dipingiIntonaco(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#f3eee6'; g.fillRect(x, y, w, h);
  for (let k = 0; k < 90; k++) { const cx = x + r() * w, cy = y + r() * h, R = 26 + r() * 100, chiaro = r() < 0.5, a = 0.03 + r() * 0.06, gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, chiaro ? `rgba(255,253,248,${a})` : `rgba(120,100,84,${a})`); gr.addColorStop(1, chiaro ? 'rgba(255,253,248,0)' : 'rgba(120,100,84,0)'); g.fillStyle = gr; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
  for (let k = 0; k < w * h / 70; k++) { const q = 1 + r() * 2; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.04 + r() * 0.06})` : `rgba(96,84,70,${0.02 + r() * 0.05})`; g.fillRect(x + r() * w, y + r() * h, q, q); }
  for (let k = 0; k < 16; k++) { const cx = x + r() * w, lw = 5 + r() * 16, lh = h * (0.08 + r() * 0.3), gr = g.createLinearGradient(0, y, 0, y + lh); gr.addColorStop(0, `rgba(96,82,70,${0.08 + r() * 0.08})`); gr.addColorStop(1, 'rgba(96,82,70,0)'); g.fillStyle = gr; g.fillRect(cx, y, lw, lh); }
  let gr = g.createLinearGradient(0, y, 0, y + h * 0.07); gr.addColorStop(0, 'rgba(80,66,56,0.22)'); gr.addColorStop(1, 'rgba(80,66,56,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h * 0.07);
  gr = g.createLinearGradient(0, y + h * 0.8, 0, y + h); gr.addColorStop(0, 'rgba(104,98,80,0)'); gr.addColorStop(1, 'rgba(104,98,80,0.3)'); g.fillStyle = gr; g.fillRect(x, y + h * 0.8, w, h * 0.2);
  for (const [u, v, R] of [[0.3, 0.955, 34], [0.72, 0.93, 26], [0.52, 0.975, 20]]) {
    const cx = x + u * w, cy = y + v * h; g.save(); g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, q = R * (0.7 + r() * 0.5); if (i) g.lineTo(cx + q * 1.5 * Math.cos(a), cy + q * Math.sin(a)); else g.moveTo(cx + q * 1.5, cy); } g.closePath(); g.clip();
    g.fillStyle = '#c9a089'; g.fillRect(cx - 2 * R, cy - 2 * R, 4 * R, 4 * R); g.fillStyle = 'rgba(236,226,212,0.7)'; for (let q = cy - 2 * R; q < cy + 2 * R; q += 6) g.fillRect(cx - 2 * R, q, 4 * R, 1.5); g.restore();
  }
  g.restore();
}

function telaAtlante() {
  const c = nuovaTela(LATO_ATL), g = c.getContext('2d'), r = casuale(53);
  g.fillStyle = '#e6e2d6'; g.fillRect(0, 0, LATO_ATL, LATO_ATL);
  dipingiLeone(g, r, ...CELLE.leone); dipingiOrologio(g, r, ...CELLE.orologio); dipingiLapide(g, r, ...CELLE.lapide); dipingiPortone(g, r, ...CELLE.portone); dipingiIscrizione(g, r, ...CELLE.iscrizione);
  dipingiVittoria(g, r, ...CELLE.vittoria); dipingiTondo(g, r, ...CELLE.tondo); dipingiVetrata(g, r, ...CELLE.vetrata, 4, 12); dipingiFinestra(g, r, ...CELLE.scuri, true); dipingiFinestra(g, r, ...CELLE.finestra, false); dipingiPorta(g, r, ...CELLE.porta); dipingiIntonaco(g, r, ...CELLE.intonaco);
  return c;
}

// =====================================================================================================================
// L'ACCUMULO DEI TRIANGOLI
// =====================================================================================================================
const area = pol => { let s = 0; for (let j = 0; j < pol.length; j++) { const a = pol[j], b = pol[(j + 1) % pol.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function nelPoligono(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
// la normale di un poligono nello spazio (metodo di Newell): antiorario visto da dove punta
function normale(pt) { let nx = 0, ny = 0, nz = 0; for (let j = 0; j < pt.length; j++) { const p = pt[j], q = pt[(j + 1) % pt.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); } const l = Math.hypot(nx, ny, nz); return l < 1e-9 ? null : [nx / l, ny / l, nz / l]; }
// la sagoma di un vano ad arco nel piano (t, y): piedritti da y0 fino all'imposta ys, poi il mezzo cerchio
const sagomaArco = (tc, y0, mezza, ys, seg = 10) => { const o = [[tc - mezza, y0], [tc + mezza, y0]]; for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg; o.push([tc + mezza * Math.cos(a), ys + mezza * Math.sin(a)]); } return o; };
const mezzoDisco = (tc, y0, R, seg = 12) => { const o = []; for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg; o.push([tc + R * Math.cos(a), y0 + R * Math.sin(a)]); } return o; };
// il profilo di una sfera di raggio uno, dal polo sotto a quello sopra
const sfera = fasce => { const o = []; for (let i = 0; i <= fasce; i++) { const a = -Math.PI / 2 + Math.PI * i / fasce; o.push([i === 0 || i === fasce ? 0 : Math.cos(a), Math.sin(a)]); } return o; };

// Il riferimento corrente: una pila di matrici, ognuna con la sua matrice delle normali (così anche gli ovali stirati prendono la luce giusta).
class Telaio {
  constructor() { this.ora = null; }
  matrice(M) { return this.ora ? this.ora.m.clone().multiply(M) : M.clone(); }
  dentro(M, fn) { const prima = this.ora, m = this.matrice(M); this.ora = { m, n: new THREE.Matrix3().getNormalMatrix(m) }; try { fn(); } finally { this.ora = prima; } }
}

class Maglia {
  constructor(telaio, passo = 1) { this.f = telaio; this.passo = passo; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.v = 0; this.t = [1, 1, 1]; this.s = null; this.l = false; }
  // da qui in poi marmo liscio (sculture, fusti): la tela si pesca tutta dentro un solo concio, senza giunti
  liscio(si = true) { this.l = si; return this; }
  tinta(hex) { const k = new THREE.Color(hex); this.t = [k.r, k.g, k.b]; this.s = null; return this; }
  // la tinta cambia con la quota: `giu` fino a y0, `su` da y1 in poi
  sfuma(giu, su, y0, y1) { const a = new THREE.Color(giu), b = new THREE.Color(su); this.s = [a.r, a.g, a.b, b.r, b.g, b.b, y0, y1]; return this; }
  vertice(x, y, z, nx, ny, nz, u, v) {
    const f = this.f.ora; let Y = y;
    if (f) {
      const e = f.m.elements, q = f.n.elements, NX = q[0] * nx + q[3] * ny + q[6] * nz, NY = q[1] * nx + q[4] * ny + q[7] * nz, NZ = q[2] * nx + q[5] * ny + q[8] * nz, l = Math.hypot(NX, NY, NZ) || 1;
      Y = e[1] * x + e[5] * y + e[9] * z + e[13]; this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], Y, e[2] * x + e[6] * y + e[10] * z + e[14]); this.n.push(NX / l, NY / l, NZ / l);
    } else { this.p.push(x, y, z); this.n.push(nx, ny, nz); }
    const s = this.s;
    if (s) { const k = Math.min(1, Math.max(0, (Y - s[6]) / (s[7] - s[6]))); this.c.push(s[0] + (s[3] - s[0]) * k, s[1] + (s[4] - s[1]) * k, s[2] + (s[5] - s[2]) * k); } else this.c.push(this.t[0], this.t[1], this.t[2]);
    if (this.l) this.u.push(0.03 + 0.17 * (0.5 + 0.5 * Math.sin(x * 2.1 + y * 1.3)), 0.895 + 0.085 * (0.5 + 0.5 * Math.cos(z * 1.7 + y * 1.1))); else this.u.push(u, v);
    return this.v++;
  }
  // una faccia piana convessa, antioraria vista da fuori (o girata verso `verso`); senza uv la tela si stende in metri
  faccia(pt, uv = null, verso = null) {
    let N = normale(pt); if (!N) return;
    if (verso && N[0] * verso[0] + N[1] * verso[1] + N[2] * verso[2] < 0) { pt = pt.slice().reverse(); if (uv) uv = uv.slice().reverse(); N = [-N[0], -N[1], -N[2]]; }
    const ax = Math.abs(N[0]), ay = Math.abs(N[1]), az = Math.abs(N[2]), k = this.v, s = this.passo;
    pt.forEach((q, j) => { let U, W; if (uv) { U = uv[j][0]; W = uv[j][1]; } else if (ay > 0.75) { U = q[0] * s; W = q[2] * s; } else if (ax > az) { U = q[2] * s; W = q[1] * s; } else { U = q[0] * s; W = q[1] * s; } this.vertice(q[0], q[1], q[2], N[0], N[1], N[2], U, W); });
    for (let j = 1; j < pt.length - 1; j++) this.i.push(k, k + j, k + j + 1);
  }
  // un rettangolo sul piano z = n che prende una cella dell'atlante
  quadro(t0, t1, y0, y1, n, uv) { this.faccia([[t0, y0, n], [t1, y0, n], [t1, y1, n], [t0, y1, n]], uv); }
  // una scatola; `senza` elenca le facce da non fare ('y-' il fondo, 'z+' quella verso +z...)
  scatola(x0, x1, y0, y1, z0, z1, senza = '') {
    if (!senza.includes('x+')) this.faccia([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]);
    if (!senza.includes('x-')) this.faccia([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
    if (!senza.includes('z+')) this.faccia([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
    if (!senza.includes('z-')) this.faccia([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]);
    if (!senza.includes('y+')) this.faccia([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
    if (!senza.includes('y-')) this.faccia([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
  }
  // il coperchio orizzontale di un poligono (anche concavo, anche coi buchi); ku e kv stirano la tela
  tappo(pol, y, su = true, buchi = [], ku = this.passo, kv = this.passo) {
    const V2 = q => new THREE.Vector2(q[0], q[1]), T = THREE.ShapeUtils.triangulateShape(pol.map(V2), buchi.map(b => b.map(V2))), tutti = pol.concat(...buchi), k = this.v;
    for (const q of tutti) this.vertice(q[0], y, q[1], 0, su ? 1 : -1, 0, q[0] * ku, q[1] * kv);
    for (const [a, b, c] of T) { const A = tutti[a], B = tutti[b], D = tutti[c], verso = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if ((verso > 0) === su) this.i.push(k + a, k + c, k + b); else this.i.push(k + a, k + b, k + c); }
  }
  // una parete piana nel piano z = n del riferimento corrente, coi suoi fori: pol e buchi in (t, y). o.uv = [u0, v0, u1, v1, t0, y0, t1, y1]
  forma(pol, buchi, n, o = {}) {
    const V2 = q => new THREE.Vector2(q[0], q[1]), T = THREE.ShapeUtils.triangulateShape(pol.map(V2), buchi.map(b => b.map(V2))), tutti = pol.concat(...buchi), k = this.v, s = this.passo, d = o.dietro ? -1 : 1, q = o.uv;
    for (const p of tutti) this.vertice(p[0], p[1], n, 0, 0, d, q ? q[0] + (p[0] - q[4]) / (q[6] - q[4]) * (q[2] - q[0]) : p[0] * s, q ? q[1] + (p[1] - q[5]) / (q[7] - q[5]) * (q[3] - q[1]) : p[1] * s);
    for (const [a, b, c] of T) { const A = tutti[a], B = tutti[b], D = tutti[c], verso = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if ((verso > 0) === (d > 0)) this.i.push(k + a, k + b, k + c); else this.i.push(k + a, k + c, k + b); }
  }
  // la spalla di un vano o di un rilievo: la striscia fra il contorno (t, y) a z = n0 e lo stesso a z = n1; guarda dentro o fuori
  spalla(pol, n0, n1, dentro = true) {
    let ct = 0, cy = 0; for (const q of pol) { ct += q[0]; cy += q[1]; } ct /= pol.length; cy /= pol.length; const s = dentro ? 1 : -1;
    for (let j = 0; j < pol.length; j++) { const a = pol[j], b = pol[(j + 1) % pol.length]; this.faccia([[a[0], a[1], n0], [b[0], b[1], n0], [b[0], b[1], n1], [a[0], a[1], n1]], null, [(ct - (a[0] + b[0]) / 2) * s, (cy - (a[1] + b[1]) / 2) * s, 0]); }
  }
  // una superficie di rotazione attorno alla verticale per (cx, cz): prof = [[r, y], ...] dal basso in alto per una parete che guarda fuori
  giro(prof, o = {}) {
    const seg = o.seg ?? 12, cx = o.cx ?? 0, cz = o.cz ?? 0, soglia = Math.cos((o.spigolo ?? 35) * Math.PI / 180), S = [];
    for (let j = 0; j < prof.length - 1; j++) { const dr = prof[j + 1][0] - prof[j][0], dy = prof[j + 1][1] - prof[j][1], l = Math.hypot(dr, dy) || 1; S.push([dy / l, -dr / l]); }
    const media = (A, B) => { const x = A[0] + B[0], y = A[1] + B[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    let rMax = 0; for (const q of prof) rMax = Math.max(rMax, q[0]);
    for (let j = 0; j < prof.length - 1; j++) {
      const A = prof[j], B = prof[j + 1], k = this.v;
      const nA = j > 0 && S[j - 1][0] * S[j][0] + S[j - 1][1] * S[j][1] > soglia ? media(S[j - 1], S[j]) : S[j];
      const nB = j < S.length - 1 && S[j + 1][0] * S[j][0] + S[j + 1][1] * S[j][1] > soglia ? media(S[j + 1], S[j]) : S[j];
      for (let i = 0; i <= seg; i++) {
        const a = TAU * i / seg, sn = Math.sin(a), cs = Math.cos(a), U = a * rMax * this.passo;
        this.vertice(cx + A[0] * sn, A[1], cz + A[0] * cs, nA[0] * sn, nA[1], nA[0] * cs, U, A[1] * this.passo);
        this.vertice(cx + B[0] * sn, B[1], cz + B[0] * cs, nB[0] * sn, nB[1], nB[0] * cs, U, B[1] * this.passo);
      }
      for (let i = 0; i < seg; i++) { const q = k + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    }
  }
  // una falda di coppi, sempre rivolta in su: pt[0] e pt[1] stanno sulla gronda. La tela corre girata di un quarto,
  // così i corsi dei mattoni diventano le file dei coppi che scendono lungo la pendenza
  falda(pt) {
    let N = normale(pt); if (!N) return; const a = pt[0], b = pt[1]; let ex = b[0] - a[0], ez = b[2] - a[2]; const l = Math.hypot(ex, ez) || 1; ex /= l; ez /= l;
    const P = N[1] < 0 ? pt.slice().reverse() : pt, s = N[1] < 0 ? -1 : 1, k = this.v;
    for (const q of P) this.vertice(q[0], q[1], q[2], N[0] * s, N[1] * s, N[2] * s, Math.hypot((q[0] - a[0]) * ez - (q[2] - a[2]) * ex, q[1] - a[1]) * K_FALDA, ((q[0] - a[0]) * ex + (q[2] - a[2]) * ez) * K_GRONDA);
    for (let j = 1; j < P.length - 1; j++) this.i.push(k, k + j, k + j + 1);
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// Il cantiere: le maglie per materiale, il riferimento corrente e le pose di ciò che si ripete.
class Cantiere {
  constructor(telefono) {
    this.f = new Telaio(); this.m = {}; this.pose = {}; this.telefono = telefono; this.caso = casuale(2029);
    for (const [nome, passo] of [['cotto', PASSO_COTTO], ['pietra', PASSO_PIETRA], ['minuta', PASSO_PIETRA], ['atl', 1], ['vetro', 1], ['tinta', 1], ['ferri', 1], ['oro', 1], ['luce', 1]]) this.m[nome] = new Maglia(this.f, passo);
  }
  dentro(M, fn) { this.f.dentro(M, fn); }
  posa(tipo, x, y, z, sx = 1, sy = sx, sz = sx, giro = 0) { (this.pose[tipo] ??= []).push(this.f.matrice(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(SU, giro), new THREE.Vector3(sx, sy, sz)))); }
}
// un ovale di marmo: la sfera stirata, messa al suo posto e magari piegata in avanti
function ovo(f, m, x, y, z, rx, ry, rz, seg = 10, fasce = 6, piega = 0) { f.dentro(sposta(x, y, z).multiply(giroX(piega)).multiply(stira(rx, ry, rz)), () => m.giro(sfera(fasce), { seg, spigolo: 80 })); }

// =====================================================================================================================
// CIÒ CHE SI RIPETE: merlo, colonna, statua, sbarra e punta della cancellata
// =====================================================================================================================
// Un merlo a coda di rondine: largo 1,12 m, alto 1,55, spesso 45 cm; origine al piede, sul filo esterno del muro (z = 0).
function protoMerlo() {
  const m = new Maglia(new Telaio(), PASSO_COTTO), w = 0.56, sag = [[-w, 0], [w, 0], [w, 1.55], [0.3, 1.55], [0, 1.08], [-0.3, 1.55], [-w, 1.55]];
  m.sfuma(MATTONE, '#c9a797', 0.9, 1.6); m.forma(sag, [], 0); m.forma(sag, [], -0.45, { dietro: true });
  // i fianchi di mattone, la cima coperta di pietra chiara
  for (let j = 0; j < sag.length; j++) { const a = sag[j], b = sag[(j + 1) % sag.length]; if (j === 0) continue; if (j >= 2 && j <= 5) m.tinta('#fbf6ee'); else m.sfuma(MATTONE, '#c9a797', 0.9, 1.6); m.faccia([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -0.45], [a[0], a[1], -0.45]], null, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.4, 0]); }
  return m.geometria();
}
// Una colonna alta 1 col fusto di raggio 1 al piede: base attica, fusto rastremato di marmo greco, capitello a cesto, abaco quadrato.
function protoColonna() {
  const m = new Maglia(new Telaio(), 0.5);
  m.tinta(CHIARA); m.giro([[1.44, 0], [1.44, 0.014], [1.24, 0.024], [1.36, 0.036], [1.36, 0.044], [1.04, 0.054], [1, 0.064]], { seg: 12, spigolo: 50 });
  m.liscio().tinta('#d2d3d2'); m.giro([[1, 0.064], [0.99, 0.4], [0.86, 0.862]], { seg: 12, spigolo: 50 });
  m.liscio(false).tinta(CHIARA); m.giro([[0.86, 0.862], [0.96, 0.868], [0.96, 0.878], [0.88, 0.884], [1.0, 0.92], [1.34, 0.966], [1.4, 0.972]], { seg: 12, spigolo: 50 });
  m.scatola(-1.5, 1.5, 0.972, 1, -1.5, 1.5); return m.geometria();
}
// Una figura in piedi alta 1, rivolta a +z: la veste a campana, il busto, la testa, le braccia accennate, lo zoccolo sotto i piedi.
function protoStatua() {
  const f = new Telaio(), m = new Maglia(f, 0.5); m.liscio().tinta(MARMO);
  f.dentro(stira(1, 1, 0.76), () => m.giro([[0.2, 0], [0.2, 0.035], [0.185, 0.05], [0.15, 0.24], [0.128, 0.43], [0.134, 0.53], [0.118, 0.61], [0.162, 0.725], [0.172, 0.78], [0.08, 0.838], [0.045, 0.858]], { seg: 8, spigolo: 80 }));
  m.giro([[0.045, 0.852], [0.068, 0.886], [0.07, 0.934], [0.05, 0.978], [0, 0.998]], { seg: 6, spigolo: 80 });
  // un braccio: un fuso da un punto all'altro
  const arto = (a, b, r0, r1) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); f.dentro(new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Quaternion().setFromUnitVectors(SU, d.normalize()), new THREE.Vector3(1, 1, 1)), () => m.giro([[r0 * 0.5, -0.02], [r0, 0.03], [r1, L - 0.02], [r1 * 0.5, L + 0.02]], { seg: 5, spigolo: 80 })); };
  arto([0.15, 0.79, 0], [0.188, 0.47, 0.035], 0.046, 0.034); arto([-0.15, 0.79, 0], [-0.186, 0.6, 0], 0.046, 0.038); arto([-0.186, 0.6, 0], [-0.05, 0.665, 0.125], 0.038, 0.03);
  return m.geometria();
}
// Un camino veneziano: la canna e in cima la campana rovesciata; origine al piede.
function protoCamino() {
  const m = new Maglia(new Telaio(), PASSO_COTTO); m.sfuma('#d9b79f', '#b89a88', 1.2, 2.5);
  m.giro([[0.3, 0], [0.3, 1.45], [0.36, 1.5], [0.36, 1.6], [0.74, 2.3], [0.74, 2.44], [0.3, 2.52], [0, 2.52]], { seg: 6, spigolo: 40 }); return m.geometria();
}
function protoSbarra() { const m = new Maglia(new Telaio(), 1); m.tinta(FERRO); m.scatola(-0.015, 0.015, 0, 1, -0.015, 0.015, 'y-y+'); return m.geometria(); }
function protoPunta() { const m = new Maglia(new Telaio(), 1); m.giro([[0, 0], [0.04, 0.08], [0, 0.24]], { seg: 4, spigolo: 20 }); return m.geometria(); }

// =====================================================================================================================
// I PEZZI CHE TORNANO: finestra ad arco, fanale, lampione, cancellata, leone
// =====================================================================================================================
// una finestra ad arco sul piano z = n del riferimento: i vetri, la ghiera di pietra in rilievo, il davanzale
function finestra(C, tc, y0, mezza, ys, n, ghiera = 0.2) {
  const cel = cella('vetrata'), sag = sagomaArco(tc, y0, mezza, ys, 8), fuori = sagomaArco(tc, y0 - ghiera, mezza + ghiera, ys, 8), P = C.m.pietra;
  C.m.vetro.forma(sag, [], n + 0.02, { uv: [cel[0], cel[1], cel[2], cel[3], tc - mezza, y0, tc + mezza, ys + mezza] });
  P.tinta(CHIARA); P.forma(fuori, [sag], n + 0.12); P.spalla(fuori, n + 0.12, n, false); P.spalla(sag, n + 0.12, n + 0.02, true);
  P.scatola(tc - mezza - ghiera - 0.1, tc + mezza + ghiera + 0.1, y0 - ghiera - 0.12, y0 - ghiera, n, n + 0.22, 'z-');
}
// un fanale a braccio sul muro (piano z = n): la mensola di ferro, la lanterna che di sera si accende, il cappello (non sul telefono)
function fanale(C, t, y, n) {
  if (C.telefono) return;
  const F = C.m.ferri, L = C.m.luce; F.tinta(FERRO);
  F.scatola(t - 0.025, t + 0.025, y + 0.3, y + 0.35, n, n + 0.62); F.scatola(t - 0.02, t + 0.02, y - 0.25, y + 0.3, n, n + 0.04); F.scatola(t - 0.012, t + 0.012, y + 0.02, y + 0.3, n + 0.55, n + 0.575);
  L.giro([[0.07, y - 0.42], [0.16, y - 0.04], [0.16, y]], { cx: t, cz: n + 0.56, seg: 6, spigolo: 80 });
  F.giro([[0.2, y], [0.06, y + 0.16], [0, y + 0.2]], { cx: t, cz: n + 0.56, seg: 6, spigolo: 80 }); F.giro([[0, y - 0.42], [0.07, y - 0.42]], { cx: t, cz: n + 0.56, seg: 6 });
}
// un lampione di ghisa col suo dado di pietra
function lampione(C, t, n) {
  const F = C.m.ferri, L = C.m.luce, P = C.m.minuta, o = { cx: t, cz: n, seg: 6, spigolo: 60 };
  P.tinta(GRIGIA); P.scatola(t - 0.26, t + 0.26, 0.95, 1.3, n - 0.26, n + 0.26, 'y-');
  F.tinta(FERRO); F.giro([[0.16, 1.3], [0.16, 1.5], [0.09, 1.62], [0.11, 1.95], [0.06, 2.2], [0.05, 3.9], [0.1, 4.0], [0.05, 4.08]], o);
  L.giro([[0.1, 4.08], [0.21, 4.52], [0.21, 4.56]], o); F.giro([[0.26, 4.56], [0.07, 4.76], [0.04, 4.9], [0, 4.92]], o);
}
// una cancellata dritta nel riferimento corrente, da t = 0 a t = L: i correnti, le sbarre e le punte dorate
function cancellata(C, L, y, alta = 1.95) {
  const F = C.m.ferri; F.tinta(FERRO); F.scatola(0, L, y + 0.1, y + 0.16, -0.022, 0.022); F.scatola(0, L, y + alta - 0.28, y + alta - 0.23, -0.022, 0.022);
  const quante = Math.max(2, Math.round(L / 0.16)), passo = L / quante;
  for (let q = 0; q < quante; q++) { C.posa('sbarra', (q + 0.5) * passo, y + 0.04, 0, 1, alta - 0.04, 1); C.posa('punta', (q + 0.5) * passo, y + alta, 0); }
}
// Un leone di marmo, rivolto a +z, coi piedi a quota zero: seduto sulle zampe di dietro (alto tre metri) oppure sdraiato col capo alzato.
function leone(C, posa) {
  const f = C.f, m = C.m.pietra; m.liscio().tinta(MARMO);
  if (posa === 'seduto') {
    // la groppa, il tronco che sale inclinato, il petto, la criniera, la testa alta col muso in avanti
    ovo(f, m, 0, 0.58, -0.52, 0.5, 0.58, 0.68); ovo(f, m, 0, 1.3, -0.1, 0.4, 1.02, 0.46, 8, 5, 0.52); ovo(f, m, 0, 1.72, 0.3, 0.43, 0.62, 0.38); ovo(f, m, 0, 2.2, 0.28, 0.57, 0.68, 0.55, 8, 6); ovo(f, m, 0, 2.64, 0.52, 0.31, 0.33, 0.36);
    ovo(f, m, 0, 2.53, 0.84, 0.17, 0.15, 0.21, 8, 5); ovo(f, m, 0, 2.4, 0.76, 0.13, 0.08, 0.17, 6, 4);
    for (const s of [-1, 1]) { ovo(f, m, s * 0.24, 2.9, 0.4, 0.07, 0.08, 0.05, 5, 3); ovo(f, m, s * 0.26, 0.82, 0.5, 0.115, 0.84, 0.14, 6, 5); ovo(f, m, s * 0.26, 0.1, 0.64, 0.15, 0.1, 0.25, 6, 4); ovo(f, m, s * 0.48, 0.42, -0.3, 0.22, 0.42, 0.5, 6, 5); ovo(f, m, s * 0.5, 0.1, 0.16, 0.13, 0.1, 0.3, 6, 4); }
    ovo(f, m, 0.36, 0.09, -1.05, 0.48, 0.08, 0.08, 6, 4);
  } else {
    // il corpo disteso, la criniera, il capo alzato, le zampe davanti allungate
    ovo(f, m, 0, 0.5, -0.1, 0.46, 0.48, 1.2); ovo(f, m, 0, 0.94, 0.8, 0.55, 0.66, 0.54, 8, 6); ovo(f, m, 0, 1.42, 1.04, 0.31, 0.33, 0.36);
    ovo(f, m, 0, 1.31, 1.36, 0.17, 0.15, 0.21, 8, 5); ovo(f, m, 0, 1.18, 1.28, 0.13, 0.08, 0.17, 6, 4);
    for (const s of [-1, 1]) { ovo(f, m, s * 0.24, 1.69, 0.92, 0.07, 0.08, 0.05, 5, 3); ovo(f, m, s * 0.3, 0.16, 1.42, 0.13, 0.16, 0.78, 6, 5); ovo(f, m, s * 0.44, 0.38, -0.82, 0.27, 0.38, 0.52, 6, 5); ovo(f, m, s * 0.54, 0.1, -0.32, 0.13, 0.1, 0.34, 6, 4); }
    ovo(f, m, -0.5, 0.09, -1.12, 0.09, 0.09, 0.54, 6, 4);
  }
  m.liscio(false);
}
// un leone sul suo piedistallo, in (t, n) del riferimento corrente: il dado di pietra con zoccolo e cimasa, la bestia sopra
function leoneSulDado(C, t, n, posa, grande, giro = 0) {
  const P = C.m.pietra, lt = (posa === 'seduto' ? 0.82 : 0.78) * grande, ln = (posa === 'seduto' ? 1.2 : 1.75) * grande, alto = posa === 'seduto' ? 1.5 : 1.25 * Math.min(1, grande + 0.25);
  C.dentro(sposta(t, 0, n).multiply(giroY(giro)), () => {
    P.tinta(GRIGIA); P.scatola(-lt - 0.12, lt + 0.12, 0.9, 1.28, -ln - 0.12, ln + 0.12, 'y-'); P.tinta(PIETRA); P.scatola(-lt, lt, 1.28, 1 + alto - 0.16, -ln, ln, 'y-y+'); P.tinta(CHIARA); P.scatola(-lt - 0.1, lt + 0.1, 1 + alto - 0.16, 1 + alto, -ln - 0.1, ln + 0.1);
    C.dentro(sposta(0, 1 + alto, posa === 'seduto' ? 0.1 * grande : -0.35 * grande).multiply(stira(grande, grande, grande)), () => leone(C, posa));
  });
}

// =====================================================================================================================
// I CORPI DI FABBRICA: muri sulla pianta vera, merli, tetti di coppi
// =====================================================================================================================
// chiama fn nel riferimento di ogni lato di un anello: t lungo il muro da 0 a L, n in fuori dal solido. `buco` per i cortili
function perLato(C, anello, buco, fn) {
  const v = (area(anello) > 0 ? 1 : -1) * (buco ? -1 : 1), n = anello.length;
  for (let i = 0; i < n; i++) {
    const a = anello[i], b = anello[(i + 1) % n]; let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz); if (L < 0.05) continue; dx /= L; dz /= L;
    const nx = dz * v, nz = -dx * v, X = new THREE.Vector3(nz, 0, -nx), o = X.x * dx + X.z * dz > 0 ? a : b;
    C.dentro(new THREE.Matrix4().makeBasis(X, SU, new THREE.Vector3(nx, 0, nz)).setPosition(o[0], 0, o[1]), () => fn(L, i));
  }
}
// il muro di un lato, da sotto il pelo dell'acqua fino a y1: lo zoccolo di pietra, verde dove bagna, e sopra il mattone
function latoDiMattoni(C, L, y1, giu = MATTONE_GIU, su = MATTONE_SU) {
  const P = C.m.pietra, K = C.m.cotto;
  P.sfuma(BAGNATA, ZOCCOLO, 0.15, 1.15); P.faccia([[0, -1.5, 0.06], [L, -1.5, 0.06], [L, 1.5, 0.06], [0, 1.5, 0.06]]); P.faccia([[0, 1.5, 0.06], [L, 1.5, 0.06], [L, 1.5, 0], [0, 1.5, 0]]);
  K.sfuma(giu, su, 1.5, Math.max(6, y1)); K.faccia([[0, 1.5, 0], [L, 1.5, 0], [L, y1, 0], [0, y1, 0]]);
}
// una fila di finestre di casa su un lato, col davanzale a quota y: alcune hanno gli scuri chiusi, altre di sera si accendono
function filaDiFinestre(C, L, y, alta = 1.9) {
  const quante = Math.floor((L - 0.9) / 3.3); if (quante < 1) return; const passo = L / quante;
  for (let q = 0; q < quante; q++) {
    const t = (q + 0.5) * passo - 0.55, sorte = C.caso();
    C.m.atl.tinta('#ffffff'); C.m.atl.quadro(t, t + 1.1, y, y + alta, 0.035, angoli(sorte < 0.34 ? 'scuri' : 'finestra'));
    if (sorte > 0.62) { const v = cella('vetrata'); C.m.vetro.quadro(t + 0.17, t + 0.93, y + alta * 0.21, y + alta * 0.9, 0.05, [[v[0], v[1]], [v[2], v[1]], [v[2], v[1] + (v[3] - v[1]) * 0.5], [v[0], v[1] + (v[3] - v[1]) * 0.5]]); }
  }
}
// gli stili di un lato: muro merlato col cammino di ronda, muro di servizio col suo coperchio, casa con le finestre, muro cieco
function latoMerlato(C, L, y) {
  const P = C.m.pietra, K = C.m.cotto; latoDiMattoni(C, L, y);
  P.tinta(CHIARA); P.scatola(0, L, y - 0.2, y, 0, 0.1, 'z-');
  K.tinta(MATTONE_SU); K.scatola(0, L, y, y + 0.45, -0.45, 0, 'y-');
  const quanti = Math.max(1, Math.round(L / 1.9)), passo = L / quanti; for (let q = 0; q < quanti; q++) C.posa('merlo', (q + 0.5) * passo, y + 0.45, 0);
}
function latoDiServizio(C, L, y) {
  const P = C.m.pietra, K = C.m.cotto; latoDiMattoni(C, L, y + 0.5);
  K.tinta(MATTONE_SU); K.faccia([[0, y, -0.4], [L, y, -0.4], [L, y + 0.5, -0.4], [0, y + 0.5, -0.4]], null, [0, 0, -1]);
  P.tinta(GRIGIA); P.scatola(0, L, y + 0.5, y + 0.62, -0.46, 0.07);
  if (y > 6 && L > 5) filaDiFinestre(C, L, 3.3, 1.7);
}
function latoDiCasa(C, L, y, cieco) {
  const P = C.m.pietra, A = C.m.atl, cel = cella('intonaco'), tratti = Math.max(1, Math.round(L / 7)), w = L / tratti;
  P.sfuma(BAGNATA, ZOCCOLO, 0.15, 1.15); P.faccia([[0, -1.5, 0.06], [L, -1.5, 0.06], [L, 1.5, 0.06], [0, 1.5, 0.06]]); P.faccia([[0, 1.5, 0.06], [L, 1.5, 0.06], [L, 1.5, 0], [0, 1.5, 0]]);
  A.sfuma(INTONACO_GIU, INTONACO_SU, 1.5, 4.5);
  for (let q = 0; q < tratti; q++) { const a = q % 2 ? cel[2] : cel[0], b = q % 2 ? cel[0] : cel[2]; A.faccia([[q * w, 1.5, 0], [(q + 1) * w, 1.5, 0], [(q + 1) * w, y, 0], [q * w, y, 0]], [[a, cel[1]], [b, cel[1]], [b, cel[3]], [a, cel[3]]]); }
  P.tinta(GRIGIA); P.scatola(0, L, y - 0.26, y, 0, 0.2, 'z-y+');
  if (!cieco && L > 2.8) for (let q = 2.3; q + 2.6 < y; q += 3.1) filaDiFinestre(C, L, q, q < 5 ? 1.75 : q > 8 ? 1.6 : 2);
  // i camini, appena dentro il filo del muro
  if (!cieco && L > 9) { C.posa('camino', L * 0.31, y + 0.15, -1.15); if (L > 22) C.posa('camino', L * 0.74, y + 0.15, -1.15); }
}

// l'anello spostato di d verso l'interno del solido (anello esterno antiorario, cortili orari); null se si rovescia
function rientra(r, d) {
  const n = r.length, o = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n]; let x0 = b[0] - a[0], z0 = b[1] - a[1], x1 = c[0] - b[0], z1 = c[1] - b[1];
    const l0 = Math.hypot(x0, z0) || 1, l1 = Math.hypot(x1, z1) || 1; x0 /= l0; z0 /= l0; x1 /= l1; z1 /= l1;
    let k = 1 + x0 * x1 + z0 * z1; if (k < 0.35) k = 0.35;
    o[i] = [b[0] + (-z0 - z1) / k * d, b[1] + (x0 + x1) / k * d];
  }
  for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], a2 = o[i], b2 = o[(i + 1) % n]; if ((b2[0] - a2[0]) * (b[0] - a[0]) + (b2[1] - a2[1]) * (b[1] - a[1]) <= 0.02) return null; }
  return area(o) * area(r) <= 0 ? null : o;
}
// toglie da un anello i vertici che sporgono meno di `scarto` dalla retta dei due vicini: per i tetti, che non amano i dentini
function semplifica(r, scarto) {
  const o = r.slice();
  while (o.length > 4) {
    let quale = -1, meno = scarto;
    for (let i = 0; i < o.length; i++) { const a = o[(i + o.length - 1) % o.length], b = o[i], c = o[(i + 1) % o.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, d = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l; if (d < meno) { meno = d; quale = i; } }
    if (quale < 0) break; o.splice(quale, 1);
  }
  return o;
}
// Il tetto di coppi: falde lungo tutto il perimetro, ripetute verso l'interno finché c'è posto, e in cima un piano di coppi.
// È lo stesso modo dei tetti generici della città (operaio.js), così i due stanno bene vicini.
function tetto(C, anelli, y0, dMax, pendenza, giri) {
  const K = C.m.cotto; let ora = anelli, y = y0;
  for (let g = 0; g < giri; g++) {
    let A = 0, P = 0; for (const r of ora) { A += area(r); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; P += Math.hypot(b[0] - a[0], b[1] - a[1]); } }
    const largo = 2 * A / P; let passo = null;
    for (const f of [0.92, 0.7, 0.5, 0.36, 0.24]) {
      const d = Math.min(dMax, f * largo); if (d < 0.45) break; const dentro = ora.map(r => rientra(r, d)); if (dentro.some(r => !r)) continue;
      let resta = 0; for (const r of dentro) resta += area(r);
      if (resta <= 0.5 || (ora.length > 1 && dentro.slice(1).some(b => !nelPoligono(b[0][0], b[0][1], dentro[0])))) continue;
      passo = { d, dentro }; break;
    }
    if (!passo) break;
    const alza = passo.d * pendenza; K.tinta(g % 2 ? COPPO_SCURO : COPPO);
    ora.forEach((r, k) => { for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, p = passo.dentro[k]; K.falda([[r[i][0], y, r[i][1]], [r[j][0], y, r[j][1]], [p[j][0], y + alza, p[j][1]], [p[i][0], y + alza, p[i][1]]]); } });
    ora = passo.dentro; y += alza;
  }
  K.tinta(COPPO_SCURO); K.tappo(ora[0], y, true, ora.slice(1), K_FALDA, K_GRONDA);
  return y;
}
// Il tetto a capannoni, come le tese dell'Arsenale: colmi paralleli ogni `passo` metri di traverso a `dir`. La pianta (coi suoi cortili)
// viene triangolata e ogni triangolo tagliato lungo colmi e compluvi, così ogni pezzo è piano; lungo il bordo salgono i timpani di mattoni.
function capannoni(C, fuori, buchi, yPiede, yGronda, o) {
  const K = C.m.cotto, ux = o.dir[0], uz = o.dir[1], mezzo = o.passo / 2, alza = o.alza, lungo = Math.hypot(mezzo, alza) / mezzo;
  const U = q => q[0] * ux + q[1] * uz, W = q => q[1] * ux - q[0] * uz;
  // la quota dentro la striscia k: nelle pari la falda sale, nelle dispari scende
  const quota = (u, k) => { const f = Math.min(1, Math.max(0, u / mezzo - k)); return yGronda + alza * (k % 2 === 0 ? f : 1 - f); };
  // la parte di un poligono convesso dal lato giusto della retta U = lim
  const taglia = (pol, lim, segno) => {
    const out = [];
    for (let i = 0; i < pol.length; i++) { const p = pol[i], q = pol[(i + 1) % pol.length], dp = segno * (U(p) - lim), dq = segno * (U(q) - lim); if (dp >= 0) out.push(p); if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const s = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); } }
    return out;
  };
  const V2 = q => new THREE.Vector2(q[0], q[1]), tutti = fuori.concat(...buchi);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(fuori.map(V2), buchi.map(r => r.map(V2)))) {
    const tri = [tutti[a], tutti[b], tutti[c]], us = tri.map(U), k0 = Math.floor(Math.min(us[0], us[1], us[2]) / mezzo), k1 = Math.floor(Math.max(us[0], us[1], us[2]) / mezzo);
    for (let k = k0; k <= k1; k++) {
      const pezzo = taglia(taglia(tri, k * mezzo, 1), (k + 1) * mezzo, -1); if (pezzo.length < 3) continue;
      K.tinta(k % 2 === 0 ? COPPO : COPPO_SCURO); K.faccia(pezzo.map(q => [q[0], quota(U(q), k), q[1]]), pezzo.map(q => [(U(q) - k * mezzo) * lungo * K_FALDA, W(q) * K_GRONDA]), [0, 1, 0]);
    }
  }
  // i timpani: il muro che dal piano di ronda sale fino alle falde, lato per lato e striscia per striscia
  K.tinta(MATTONE_SU);
  for (const r of [fuori, ...buchi]) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) continue;
    const ua = U(a), ub = U(b), k0 = Math.floor(Math.min(ua, ub) / mezzo), k1 = Math.floor(Math.max(ua, ub) / mezzo);
    for (let k = k0; k <= k1; k++) {
      let s0 = 0, s1 = 1;
      if (Math.abs(ub - ua) > 1e-6) { const sa = (k * mezzo - ua) / (ub - ua), sb = ((k + 1) * mezzo - ua) / (ub - ua); s0 = Math.max(0, Math.min(sa, sb)); s1 = Math.min(1, Math.max(sa, sb)); }
      if (s1 - s0 < 1e-4) continue;
      const p = [a[0] + dx * s0, a[1] + dz * s0], q = [a[0] + dx * s1, a[1] + dz * s1];
      K.faccia([[p[0], yPiede, p[1]], [q[0], yPiede, q[1]], [q[0], quota(U(q), k), q[1]], [p[0], quota(U(p), k), p[1]]], null, [dz / L, 0, -dx / L]);
    }
  }
}
// Un corpo di fabbrica: i muri lato per lato sulla pianta vera (stile(i, buco) dice come: 'merlato', 'servizio', 'casa', 'cieco' o niente),
// il piano in cima ai muri e il tetto. `sporge` > 0 è la gronda che esce dal muro, < 0 il tetto che parte dietro i merli.
function corpo(C, pianta, cortili, y, stile, o = {}) {
  const lato = (L, s) => { if (s === 'merlato') latoMerlato(C, L, y); else if (s === 'servizio') latoDiServizio(C, L, y); else if (s === 'casa' || s === 'cieco') latoDiCasa(C, L, y, s === 'cieco'); };
  perLato(C, pianta, false, (L, i) => lato(L, stile(i, -1)));
  cortili.forEach((b, k) => perLato(C, b, true, (L, i) => lato(L, stile(i, k))));
  // per il tetto: anello esterno antiorario, cortili orari, senza dentini
  const verso = (r, segno) => (area(r) > 0) === (segno > 0) ? r : r.slice().reverse(), fuori = semplifica(verso(pianta, 1), 0.9), dentro = cortili.map(b => semplifica(verso(b, -1), 0.9)), sporge = o.sporge ?? 0.35;
  C.m.cotto.tinta('#b3a597'); C.m.cotto.tappo(fuori, y - 0.01, true, dentro);
  if (o.piano) return y;
  // il tetto parte un po' fuori dal muro (la gronda) oppure dietro i merli, lasciando il cammino di ronda
  let anelli = [fuori, ...dentro], riuscito = false;
  for (const d of sporge < 0 ? [-sporge, -sporge * 0.65, 0.7] : [-sporge]) { const larghi = anelli.map(r => rientra(r, d)); if (larghi.every(r => r)) { anelli = larghi; riuscito = true; break; } }
  if (!riuscito) console.warn('arsenale: un tetto non rientra dal muro');
  if (o.capannoni) { capannoni(C, anelli[0], anelli.slice(1), y, y + 0.5, o.capannoni); return y + 0.5 + o.capannoni.alza; }
  return tetto(C, anelli, y + (sporge > 0 ? 0 : 0.06), o.dMax ?? 4.2, o.pendenza ?? 0.36, o.giri ?? 3);
}

// =====================================================================================================================
// LE TORRI
// =====================================================================================================================
// Una torre nel suo riferimento (origine al centro, t verso levante, n verso il campo). Le quattro facce: 0 il campo, 1 levante,
// 2 la darsena, 3 ponente. `est` è la torre dell'orologio (con la porticina sulla fondamenta); l'altra ha la lapide col leone e la porta d'acqua dietro.
function torre(C, est) {
  const K = C.m.cotto, P = C.m.pietra, D = C.m.minuta, A = C.m.atl, F = C.m.ferri, a = MEZZA_T, b = MEZZA_N, Y1 = 17.2, YM = 19.25;
  // il basamento di pietra che scende in acqua, il toro, il fusto di mattoni, la fascia bianca
  P.sfuma(BAGNATA, ZOCCOLO, 0.15, 1.2); P.scatola(-a - 0.13, a + 0.13, -1.5, 2, -b - 0.13, b + 0.13, 'y-');
  P.tinta(CHIARA); P.scatola(-a - 0.22, a + 0.22, 2, 2.24, -b - 0.22, b + 0.22, 'y-');
  K.sfuma(MATTONE_GIU, MATTONE_SU, 2, 15); K.scatola(-a, a, 2.24, Y1, -b, b, 'y-y+');
  P.tinta(CHIARA); P.scatola(-a - 0.07, a + 0.07, 12.6, 12.95, -b - 0.07, b + 0.07);
  // il coronamento: fascia, mensole, cornice di pietra, il parapetto di mattoni e il lastrico
  P.scatola(-a - 0.1, a + 0.1, Y1, Y1 + 0.3, -b - 0.1, b + 0.1, 'y-'); P.scatola(-a - 0.5, a + 0.5, 18.1, 18.4, -b - 0.5, b + 0.5);
  K.tinta(MATTONE_SU); K.scatola(-a - 0.42, a + 0.42, 18.4, YM, -b - 0.42, b + 0.42, 'y-y+'); K.scatola(-a - 0.1, a + 0.1, Y1 + 0.3, 18.1, -b - 0.1, b + 0.1, 'y-y+');
  P.tinta('#a39f93'); P.faccia([[-a - 0.42, YM, b + 0.42], [a + 0.42, YM, b + 0.42], [a + 0.42, YM, -b - 0.42], [-a - 0.42, YM, -b - 0.42]], null, [0, 1, 0]);
  for (let k = 0; k < 4; k++) C.dentro(giroY(k * Math.PI / 2), () => {
    // d: quanto dista la faccia dal centro; w: la sua mezza larghezza
    const d = k % 2 ? a : b, w = k % 2 ? b : a, davanti = k === 0;
    for (let q = 0; q < 4; q++) C.posa('merlo', -(w - 0.14) + q * 2 * (w - 0.14) / 3, YM, d + 0.42);
    D.tinta(CHIARA); for (let q = 0; q < 9; q++) { const t = -(w - 0.2) + q * (w - 0.2) / 4; D.scatola(t - 0.15, t + 0.15, Y1 + 0.3, 18.1, d + 0.1, d + 0.46, 'z-y+'); }
    finestra(C, 0, 9.5, 0.52, 11.1, d);
    if (davanti) {
      // sulla faccia del campo: la feritoia, il fanale, e in alto il quadro di pietra con l'orologio o con la lapide del leone
      { const v = cella('vetrata'), u0 = v[0] + (v[2] - v[0]) * 0.05, u1 = v[0] + (v[2] - v[0]) * 0.45; C.m.vetro.quadro(-0.17, 0.17, 4.9, 6.3, d + 0.02, [[u0, v[1]], [u1, v[1]], [u1, v[3]], [u0, v[3]]]); } P.tinta(CHIARA); P.scatola(-0.34, 0.34, 6.3, 6.5, d, d + 0.1, 'z-'); P.scatola(-0.34, 0.34, 4.72, 4.9, d, d + 0.14, 'z-');
      for (const s of [-1, 1]) P.scatola(s * 0.26 - 0.09, s * 0.26 + 0.09, 4.9, 6.3, d, d + 0.08, 'z-y-y+');
      A.tinta('#ffffff'); A.quadro(-1.42, 1.42, 13.42, 16.26, d + 0.05, angoli(est ? 'orologio' : 'lapide'));
      P.tinta(CHIARA); P.scatola(-1.64, 1.64, 13.2, 13.42, d, d + 0.2, 'z-'); P.scatola(-1.64, 1.64, 16.26, 16.48, d, d + 0.2, 'z-');
      for (const s of [-1, 1]) P.scatola(s * 1.53 - 0.11, s * 1.53 + 0.11, 13.42, 16.26, d, d + 0.16, 'z-y-y+');
      fanale(C, est ? -1.9 : 1.9, 4.6, d);
    } else finestra(C, 0, 14.2, 0.42, 15.3, d, 0.16);
    // la porticina a terra: per la torre di ponente dalla parte della darsena, per quella di levante sulla fondamenta
    if (k === (est ? 0 : 2)) { A.tinta('#ffffff'); A.quadro((est ? 1.35 : 0) - 0.8, (est ? 1.35 : 0) + 0.8, 1, 3.15, d + 0.24, angoli('porta')); }
  });
  // l'asta in cima, con la palla dorata e il pennone rosso a due code (non sul telefono)
  if (C.telefono) return;
  F.tinta('#5b4a3a'); F.giro([[0.075, YM], [0.05, 27]], { seg: 6 }); C.m.oro.giro(sfera(4).map(q => [q[0] * 0.17, 27.1 + q[1] * 0.17]), { seg: 8, spigolo: 80 });
  F.tinta('#9c2a22'); F.faccia([[0.05, 26.7, 0], [2.3, 26.55, 0.25], [2.3, 26.0, 0.25], [1.5, 25.7, 0.12], [2.3, 25.35, 0.25], [2.3, 24.85, 0.25], [0.05, 24.7, 0]].reverse(), null, [0, 0, 1]);
}

// =====================================================================================================================
// LA PORTA MAGNA E LA SUA TERRAZZA
// =====================================================================================================================
// Nel riferimento della porta: t lungo la facciata (da -4,3 a 4,3), n in fuori verso il campo, il piano della terrazza a TERR.
function portaMagna(C) {
  const P = C.m.pietra, K = C.m.cotto, A = C.m.atl, W = 4.3, Y0 = TERR, YP = TERR + 2.08, YC = 9, YT = 10.5, YA = 13.4, YV = 15.35, NF = 0.22, R = 1.6, YI = 6.3, DIETRO = -1.3;
  // il corpo di mattoni dietro il frontespizio: la schiena col timpano e i due fianchi
  K.sfuma(MATTONE_GIU, MATTONE_SU, 2, 12); K.forma([[-W, 1], [W, 1], [W, YA], [0, YV - 0.1], [-W, YA]], [], DIETRO, { dietro: true });
  for (const s of [-1, 1]) K.faccia([[s * W, -1.5, DIETRO], [s * W, -1.5, NF], [s * W, YA - 0.45, NF], [s * W, YA - 0.45, DIETRO]], null, [s, 0, 0]);
  // la parete di pietra con il fornice scavato, il portone in fondo e la rosta che di sera si accende
  const vano = sagomaArco(0, Y0, R, YI, 14), cp = cella('portone'), cv = cella('vetrata');
  P.tinta(PIETRA); P.forma([[-W, Y0], [W, Y0], [W, YC], [-W, YC]], [vano], NF);
  P.tinta(OMBRA); P.spalla(vano, NF + 0.12, -0.95, true);
  A.tinta('#ffffff'); A.forma(vano, [], -0.95, { uv: [cp[0], cp[1], cp[2], cp[3], -R, Y0, R, YI + R] });
  C.m.vetro.forma(mezzoDisco(0, YI + 0.08, R - 0.14, 10), [], -0.93, { uv: [cv[0], cv[1], cv[2], cv[1] + (cv[3] - cv[1]) * 0.5, -R, YI, R, YI + R] });
  // la ghiera dell'arco, i piedritti con le imposte, la chiave
  P.tinta(CHIARA);
  const gh = [], dn = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; gh.push([(R + 0.36) * Math.cos(a), YI + (R + 0.36) * Math.sin(a)]); dn.push([R * Math.cos(a), YI + R * Math.sin(a)]); }
  P.forma(gh.concat(dn.slice().reverse()), [], NF + 0.12);
  for (let i = 0; i < 14; i++) P.faccia([[gh[i][0], gh[i][1], NF], [gh[i + 1][0], gh[i + 1][1], NF], [gh[i + 1][0], gh[i + 1][1], NF + 0.12], [gh[i][0], gh[i][1], NF + 0.12]], null, [gh[i][0], gh[i][1] - YI, 0]);
  for (const s of [-1, 1]) { P.scatola(Math.min(s * R, s * (R + 0.36)), Math.max(s * R, s * (R + 0.36)), Y0, YI, NF, NF + 0.12, 'z-y-y+'); P.scatola(s * (R + 0.18) - 0.27, s * (R + 0.18) + 0.27, YI - 0.24, YI, NF, NF + 0.2, 'z-'); }
  P.scatola(-0.27, 0.27, YI + R - 0.08, YC, NF, NF + 0.3, 'z-y+');
  // le due Vittorie nei pennacchi
  A.quadro(0.52, 1.93, 7.22, 8.92, NF + 0.012, angoli('vittoria')); A.quadro(-1.93, -0.52, 7.22, 8.92, NF + 0.012, angoli('vittoria', true));
  // i piedistalli doppi, le lesene, le quattro colonne binate
  for (const s of [-1, 1]) {
    const t0 = s > 0 ? 2.02 : -4.24, t1 = s > 0 ? 4.24 : -2.02;
    P.tinta(PIETRA); P.scatola(t0, t1, Y0, YP, NF, 1.3, 'z-y-'); P.tinta(CHIARA); P.scatola(t0 - 0.07, t1 + 0.07, Y0, Y0 + 0.28, NF, 1.37, 'z-y-'); P.scatola(t0 - 0.09, t1 + 0.09, YP - 0.2, YP, NF, 1.39, 'z-');
    for (const t of [s * 2.5, s * 3.6]) { P.scatola(t - 0.27, t + 0.27, YP, YC, NF, NF + 0.1, 'z-y-y+'); C.posa('colonna', t, YP, 0.78, 0.27, YC - YP, 0.27); }
  }
  // la trabeazione: architrave, fregio, cornice a due gole; sopra le colonne binate avanza in risalto
  const trabeazione = (t0, t1, n1) => { P.tinta(CHIARA); P.scatola(t0, t1, YC, YC + 0.42, 0, n1, 'z-'); P.tinta(PIETRA); P.scatola(t0 + 0.03, t1 - 0.03, YC + 0.42, YC + 1, 0, n1 - 0.04, 'z-y-y+'); P.tinta(CHIARA); P.scatola(t0 - 0.12, t1 + 0.12, YC + 1, YC + 1.2, 0, n1 + 0.12, 'z-'); P.scatola(t0 - 0.3, t1 + 0.3, YC + 1.2, YT, 0, n1 + 0.3, 'z-'); };
  trabeazione(-1.95, 1.95, 0.36); trabeazione(-W, -1.95, 1.22); trabeazione(1.95, W, 1.22);
  A.quadro(-1.72, 1.72, YC + 0.46, YC + 0.96, 0.326, angoli('iscrizione'));
  // l'attico: lo zoccolo, le lesene sulle colonne, il leone di San Marco nel suo riquadro, la cornice
  P.tinta(PIETRA); P.scatola(-4.1, 4.1, YT, YA - 0.45, 0, 0.3, 'z-y-y+'); P.tinta(CHIARA); P.scatola(-4.2, 4.2, YT, YT + 0.3, 0, 0.42, 'z-y-');
  for (const t of [-3.6, -2.5, 2.5, 3.6]) P.scatola(t - 0.26, t + 0.26, YT + 0.3, YA - 0.45, 0.3, 0.44, 'z-y-y+');
  A.quadro(-1.82, 1.82, 10.92, 12.82, 0.312, angoli('leone'));
  P.scatola(-1.96, 1.96, 10.8, 10.92, 0.3, 0.42, 'z-'); P.scatola(-1.96, 1.96, 12.82, 12.94, 0.3, 0.42, 'z-'); for (const s of [-1, 1]) P.scatola(s * 1.89 - 0.07, s * 1.89 + 0.07, 10.92, 12.82, 0.3, 0.4, 'z-y-y+');
  P.scatola(-4.25, 4.25, YA - 0.45, YA - 0.22, DIETRO, 0.46); P.scatola(-4.42, 4.42, YA - 0.22, YA, DIETRO - 0.1, 0.64);
  // il timpano: la cornice inclinata, il campo arretrato col tondo, le due falde di pietra
  const tri = [[-4.42, YA], [4.42, YA], [0, YV]], entro = [[-3.5, YA + 0.24], [3.5, YA + 0.24], [0, YV - 0.38]];
  P.forma(tri, [entro], 0.64); P.spalla(entro, 0.64, 0.34, true); P.tinta(PIETRA); P.forma(entro, [], 0.34);
  A.quadro(-0.42, 0.42, YA + 0.36, YA + 1.2, 0.35, angoli('tondo'));
  P.tinta(GRIGIA); for (const s of [-1, 1]) P.faccia([[s * 4.42, YA, 0.64], [0, YV, 0.64], [0, YV, DIETRO - 0.1], [s * 4.42, YA, DIETRO - 0.1]], null, [s * 0.4, 1, 0]);
  // in cima la statua sul suo dado; ai due capi del timpano le palle di pietra
  P.tinta(CHIARA); P.scatola(-0.36, 0.36, YV - 0.25, YV + 0.42, -0.7, 0.02, 'y-'); C.posa('statua', 0, YV + 0.42, -0.34, 2.05);
  for (const s of [-1, 1]) { P.scatola(s * 4.16 - 0.26, s * 4.16 + 0.26, YA, YA + 0.5, -0.5, 0.1, 'y-'); P.giro(sfera(4).map(q => [q[0] * 0.25, YA + 0.74 + q[1] * 0.25]), { cx: s * 4.16, cz: -0.2, seg: 8, spigolo: 80 }); }
}

// La terrazza: il piano, i due fianchi sul rio con l'arco ribassato (largo quanto il rio, alto 1,65 m sull'acqua) sotto cui passano le barche, i sei gradini, gli otto pilastri
// con le statue, la cancellata, i due pili di bronzo con le aste.
function terrazza(C) {
  const P = C.m.pietra, F = C.m.ferri, W = 4.3, FRONTE = 5.9, RIVA = 3.45;
  P.tinta('#dcd8cc'); P.faccia([[-W, TERR, FRONTE], [W, TERR, FRONTE], [W, TERR, 0], [-W, TERR, 0]], null, [0, 1, 0]);
  const arco = []; for (let i = 0; i <= 10; i++) { const a = Math.PI - Math.PI * i / 10; arco.push([1.72 + 1.6 * Math.cos(a), 0.15 + 1.5 * Math.sin(a)]); }
  const fianco = [[0, -1.5], [0.12, -1.5], ...arco, [3.32, -1.5], [RIVA, -1.5], [RIVA, 0.9], [FRONTE, 0.9], [FRONTE, TERR], [0, TERR]];
  P.sfuma(BAGNATA, PIETRA, 0.15, 1.1);
  C.dentro(sposta(-W, 0, 0).multiply(giroY(-Math.PI / 2)), () => P.forma(fianco, [], 0)); C.dentro(sposta(W, 0, 0).multiply(giroY(Math.PI / 2)), () => P.forma(fianco.map(q => [-q[0], q[1]]), [], 0));
  for (let i = 0; i < 10; i++) { const a = arco[i], b = arco[i + 1]; P.faccia([[-W, a[1], a[0]], [W, a[1], a[0]], [W, b[1], b[0]], [-W, b[1], b[0]]], null, [0, 0.15 - (a[1] + b[1]) / 2, 1.72 - (a[0] + b[0]) / 2]); }
  P.faccia([[-W, -1.5, 0.12], [W, -1.5, 0.12], [W, 0.15, 0.12], [-W, 0.15, 0.12]], null, [0, 0, 1]); P.faccia([[-W, -1.5, 3.32], [W, -1.5, 3.32], [W, 0.15, 3.32], [-W, 0.15, 3.32]], null, [0, 0, -1]);
  // la cornice che gira sotto il piano, il fronte ai lati dei gradini, i sei gradini
  P.tinta(CHIARA); P.scatola(-W - 0.07, W + 0.07, TERR - 0.2, TERR, 0, FRONTE + 0.07, 'y+z-');
  P.tinta(PIETRA); for (const s of [-1, 1]) P.faccia([[s * 2.85, 0.9, FRONTE], [s * W, 0.9, FRONTE], [s * W, TERR, FRONTE], [s * 2.85, TERR, FRONTE]], null, [0, 0, 1]);
  for (let k = 0; k < 6; k++) { P.tinta(k % 2 ? '#e4e0d5' : '#d8d4c8'); P.scatola(-2.85, 2.85, 0.9, 1 + 0.17 * (k + 1), FRONTE, 7.8 - 0.317 * k, 'y-z-'); }
  // i pilastri con le statue: quattro in fronte, due per fianco
  const pilastri = [[-4, 5.6, 0], [-1.75, 5.6, 0], [1.75, 5.6, 0], [4, 5.6, 0], [-4, 3.62, -Math.PI / 2], [4, 3.62, Math.PI / 2], [-4, 1.66, -Math.PI / 2], [4, 1.66, Math.PI / 2]];
  for (const [t, n, giro] of pilastri) {
    P.tinta(PIETRA); P.scatola(t - 0.29, t + 0.29, TERR, TERR + 2.25, n - 0.29, n + 0.29, 'y-y+'); P.tinta(CHIARA); P.scatola(t - 0.36, t + 0.36, TERR, TERR + 0.3, n - 0.36, n + 0.36, 'y-'); P.scatola(t - 0.38, t + 0.38, TERR + 2.25, TERR + 2.44, n - 0.38, n + 0.38);
    C.posa('statua', t, TERR + 2.44, n, 1.85, 1.85, 1.85, giro);
  }
  if (!C.telefono) {
    // la cancellata: due tratti in fronte, il cancello chiuso in mezzo, due tratti per fianco fino ai piedistalli delle colonne
    for (const [t0, n0, t1, n1] of [[-3.71, 5.6, -2.04, 5.6], [2.04, 5.6, 3.71, 5.6], [-1.46, 5.6, 1.46, 5.6], [-4, 5.31, -4, 3.91], [-4, 3.33, -4, 1.95], [-4, 1.37, -4, 1.3], [4, 5.31, 4, 3.91], [4, 3.33, 4, 1.95]]) {
      const L = Math.hypot(t1 - t0, n1 - n0); if (L < 0.3) continue;
      C.dentro(sposta(t0, 0, n0).multiply(giroY(Math.atan2(-(n1 - n0), t1 - t0))), () => cancellata(C, L, TERR, n0 === n1 && t0 < 0 && t1 > 0 ? 2.25 : 1.95));
    }
    // i due pili: il piede di bronzo, l'asta rossa, la palla dorata
    for (const s of [-1, 1]) {
      const o = { cx: s * 2.95, cz: 4.2, seg: 8, spigolo: 50 };
      F.tinta(BRONZO); F.giro([[0.44, TERR], [0.44, TERR + 0.16], [0.3, TERR + 0.3], [0.35, TERR + 0.72], [0.22, TERR + 1.02], [0.26, TERR + 1.16], [0.13, TERR + 1.42]], o);
      F.tinta('#6e3a30'); F.giro([[0.075, TERR + 1.42], [0.04, TERR + 12.6]], { ...o, seg: 6 }); C.m.oro.giro(sfera(4).map(q => [q[0] * 0.14, TERR + 12.72 + q[1] * 0.14]), { ...o, spigolo: 80 });
    }
    lampione(C, -6.1, 8.3); lampione(C, 6.1, 8.3);
  }
  // i quattro leoni sul campo, lungo il rio: quello seduto a ponente della terrazza, a levante quello sdraiato e i due piccoli
  leoneSulDado(C, -6.25, 5.25, 'seduto', 1, 0.06); leoneSulDado(C, 6.45, 5.65, 'sdraiato', 1, -0.05); leoneSulDado(C, 8.95, 5.35, 'sdraiato', 0.62, 0.04); leoneSulDado(C, 11.1, 5.4, 'seduto', 0.56, -0.04);
}

// =====================================================================================================================
export async function costruisci(contesto) {
  const gruppo = new THREE.Group(); gruppo.name = "ingresso dell'Arsenale";
  const telefono = !!contesto.telefono, an = contesto.anisotropia ?? 4, tex = (c, ripete) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (ripete) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; return t; };
  const tCotto = tex(telaCotto(), true), tPietra = tex(telaPietra(), true), tAtl = tex(telaAtlante(), false);
  const M = {
    cotto: new THREE.MeshStandardMaterial({ map: tCotto, vertexColors: true, roughness: 0.92, metalness: 0 }),
    pietra: new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.84, metalness: 0, emissive: '#ffd9a8', emissiveMap: tPietra, emissiveIntensity: 0 }),
    atl: new THREE.MeshStandardMaterial({ map: tAtl, vertexColors: true, roughness: 0.86, metalness: 0, emissive: '#ffd9a8', emissiveMap: tAtl, emissiveIntensity: 0 }),
    vetro: new THREE.MeshStandardMaterial({ map: tAtl, color: '#727a80', roughness: 0.25, metalness: 0, emissive: '#ffc27a', emissiveMap: tAtl, emissiveIntensity: 0 }),
    ferri: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }),
    oro: new THREE.MeshStandardMaterial({ color: '#e2b23c', roughness: 0.28, metalness: 1 }),
    luce: new THREE.MeshStandardMaterial({ color: '#f4ead2', roughness: 0.35, metalness: 0, emissive: '#ffd596', emissiveIntensity: 0 }),
  };
  contesto.specchia?.(M.vetro, 0.5); contesto.specchia?.(M.oro, 1.2); contesto.specchia?.(M.ferri, 0.4);

  const C = new Cantiere(telefono);
  // le due torri
  C.dentro(telaioDi(TORRE_O, UX, UZ), () => torre(C, false)); C.dentro(telaioDi(TORRE_E, UX, UZ), () => torre(C, true));
  // la porta e la terrazza
  C.dentro(telaioDi(PORTA, PX, PZ), () => { portaMagna(C); terrazza(C); });
  // a ponente: le case sul rio, il magazzino dietro il muro merlato, l'androne della porta, la cortina fino alla torre
  corpo(C, CASE, [CORTILE], Y_CASE, (i, k) => k < 0 && i === 11 ? 'cieco' : 'casa', { dMax: 4.2, pendenza: 0.36, giri: 3 });
  corpo(C, MAGAZZINO, [], Y_RONDA, i => i === 0 ? 'merlato' : i === 2 ? 'servizio' : null, { sporge: -3, dMax: 3, pendenza: 0.22, giri: 2 });
  corpo(C, ANDRONE, [], Y_ANDRONE, i => i === 0 ? null : 'cieco', { sporge: 0.3, dMax: 3.2, pendenza: 0.34, giri: 2 });
  corpo(C, CORTINA, [], Y_RONDA, i => i === 0 ? 'merlato' : i === 2 ? 'servizio' : null, { piano: true });
  // a levante: il recinto lungo la fondamenta, merlato dove guarda il rio e la torre
  corpo(C, RECINTO, CORTI_EST, Y_RONDA, (i, k) => k >= 0 ? 'servizio' : i === 38 ? null : (i >= 32 && i <= 37) || i === 39 ? 'merlato' : 'servizio', { sporge: -2.4, capannoni: { dir: [-0.101, 0.995], passo: 11, alza: 1.8 } });
  // sui muri merlati: due porte di servizio sulla fondamenta di levante e i fanali a braccio
  // (da a verso b il fuori del muro resta a destra, guardando dall'alto col nord in su)
  const sulMuro = (a, b, fn) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); C.dentro(telaioDi(a, dx / L, dz / L), () => fn(L)); };
  sulMuro([931.3, -89], [926.7, -54.5], L => { for (const k of [0.3, 0.72]) { C.m.atl.tinta('#ffffff'); C.m.atl.quadro(L * k - 0.9, L * k + 0.9, 1, 3.4, 0.08, angoli('porta')); } for (const k of [0.12, 0.5, 0.9]) fanale(C, L * k, 4.4, 0); });
  sulMuro([895.4, -92.3], [900.9, -92], L => fanale(C, L / 2, 4.6, 0));
  sulMuro([869.3, -94.4], [886.9, -92.8], L => { for (const k of [0.25, 0.75]) fanale(C, L * k, 4.6, 0); });

  const mesh = (nome, materiale, ombra = true) => { const m = C.m[nome]; if (!m.v) return null; const o = new THREE.Mesh(m.geometria(), materiale); o.name = nome; o.castShadow = o.receiveShadow = ombra; return o; };
  const istanze = (nome, geometria, materiale) => { const pose = C.pose[nome] ?? []; if (!pose.length) return null; const o = new THREE.InstancedMesh(geometria, materiale, pose.length); pose.forEach((m, k) => o.setMatrixAt(k, m)); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); o.castShadow = o.receiveShadow = true; o.name = nome; return o; };
  for (const o of [mesh('cotto', M.cotto), mesh('pietra', M.pietra), mesh('atl', M.atl), mesh('vetro', M.vetro, false), mesh('oro', M.oro), mesh('luce', M.luce, false), istanze('merlo', protoMerlo(), M.cotto), istanze('colonna', protoColonna(), M.pietra), istanze('statua', protoStatua(), M.pietra), istanze('camino', protoCamino(), M.cotto)]) if (o) gruppo.add(o);
  // i dettagli minuti: ferri, cancellata, mensole delle torri; non sul telefono, e nascosti da lontano
  let dettagli = null;
  if (!telefono) { dettagli = new THREE.Group(); dettagli.name = 'dettagli minuti'; for (const o of [mesh('minuta', M.pietra), mesh('ferri', M.ferri), istanze('sbarra', protoSbarra(), M.ferri), istanze('punta', protoPunta(), M.oro)]) if (o) dettagli.add(o); gruppo.add(dettagli); }

  return {
    gruppo, cime: [[29, 28]], senzaCorpo: [29],
    aggiorna(dt, camera, sera) {
      const s = Math.min(1, Math.max(0, sera ?? 0)), acceso = s * s * (3 - 2 * s);
      M.vetro.emissiveIntensity = 2.4 * acceso; M.luce.emissiveIntensity = 0.02 + 2.6 * acceso; M.pietra.emissiveIntensity = 0.07 * acceso; M.atl.emissiveIntensity = 0.04 * acceso;
      if (dettagli) { const p = camera.position; dettagli.visible = Math.hypot(p.x - 904, p.y - 10, p.z + 90) < 700; }
    },
  };
}
