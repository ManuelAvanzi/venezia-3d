// Santa Maria della Salute (luogo 6) e Punta della Dogana (luogo 23), rifatte a mano guardando il vero: tutto in codice, texture
// dipinte su tela. Le misure osservate stanno in tools/riferimenti/salute.json (chiave «osservato»).
//
// La Salute si costruisce in un riferimento suo: origine al centro dell'ottagono, x verso est, z verso sud, girato di 2,7 gradi
// come la pianta vera (la facciata guarda a nord, sul Canal Grande). Ogni lato dell'ottagono ha poi il suo riferimento
// (t lungo il muro, y in alto, n in fuori): lato(0) guarda a sud, lato(2) a est, lato(4) a nord, lato(6) a ovest.
// La Dogana si costruisce in metri di mondo, muro per muro (t lungo il muro, n in fuori); la torretta ha il suo riferimento
// (t verso nord, n verso la punta).
//
// Le geometrie si accumulano per materiale (classe Maglia) e diventano una mesh sola per materiale; volute, colonne, capitelli,
// statue, balaustri e bitte sono InstancedMesh. Tre tele: pietra d'Istria (si ripete), piombo (si ripete), atlante (varco e muri
// della Dogana, mattoni, coppi, vetrate, portale di bronzo, bugnato, persiane, orologio); sui computer sono dipinte al doppio.
//
// Le sculture (statue delle nicchie e dei frontoni, la Vergine in cima alla lanterna, le figure distese sull'archivolto, la chiave
// del portale, i capitelli, gli Atlanti e la Fortuna della Dogana) sono scolpite con gli attrezzi di scultura.js: sui computer
// (FINE = 2) hanno il doppio dei lati, sul telefono restano leggere e i dettagli minuti non si costruiscono.
import * as THREE from 'three';
import { FINE, condotto, veste, uovo, cassa, triangoli, fondi, pronta, figura, testa, capitello, ala } from './scultura.js';

export const CENTRO = { x: -225, z: 368, raggio: 170 };

const SU = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2, T8 = Math.tan(Math.PI / 8), Q = Math.SQRT1_2;
const giroY = a => new THREE.Matrix4().makeRotationY(a), giroZ = a => new THREE.Matrix4().makeRotationZ(a);
const sposta = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const scala = (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);
const lato = k => giroY(k * Math.PI / 4);

// ---------- misure della Salute (metri; y di mondo: acqua 0, campo 1) ----------
// AP: apotema dell'ottagono; AP_A: dell'attico; AP_T: del tamburo; R_CUP: raggio della cupola grande.
// Quote: podio, architrave e cornice dell'ordine minore, cornicione, cima dell'attico, trabeazione del tamburo, balaustra del
// tamburo, imposta della cupola, piede della lanterna.
const SAL = { x: -295.05, z: 369.6, giro: 2.7 * Math.PI / 180 };
const AP = 20.05, AP_A = 19.45, AP_T = 11.4, R_CUP = 11;
const Y_PODIO = 3.7, Y_TRAB = 12.3, Y_IMP = 13.1, Y_CORN = 18, Y_ATT = 21.4, Y_TAMB = 29.3, Y_BAL = 30.9, Y_CUP = 35.3, Y_LANT = 46.7;
const CHIARA = '#fffcf5', PIETRA = '#ebe6d9', ZOCCOLO = '#e4e0d3', OMBRA = '#c6c2b6', INTONACO = '#ece3cf', SCURO = '#2b2f33';

// ---------- misure della Dogana ----------
// Quote: fascia di pietra sotto il parapetto, gronda (piede del parapetto e dei tetti), cima del parapetto, architrave del portico,
// terrazza della torretta.
const DOG = { o: [-170.6, 355.3], ux: 0.9784, uz: -0.2065 };
const P0 = [-226.3, 328.1], P1 = [-134.9, 337.1], P2 = [-132.6, 352.1], P3 = [-210.3, 402.7], P4 = [-214.6, 388.2], P5 = [-214.6, 370.4], P6 = [-217.7, 368.5];
const CORTE = [[-205, 373.7], [-194.7, 371.6], [-198.1, 355.1], [-208.4, 357.3]], DENTRO = [-180, 352];
const Y_FASCIA = 9.6, Y_GRONDA = 10.2, Y_PAR = 11.6, Y_PORT = 7.9, Y_TERR = 9.85;
const TORRE = new THREE.Matrix4().makeBasis(new THREE.Vector3(-0.1516, 0, -0.9884), SU, new THREE.Vector3(0.9884, 0, -0.1516)).setPosition(-133.75, 0, 344.6);
const LAMPIONE = [-111.6, 338.9], LAMPIONI = [[-263, 336, 0.05], [-231, 331, 0.1]];

// ---------- numeri a caso ripetibili ----------
function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// =====================================================================================================================
// LE TELE
// =====================================================================================================================
// la tela è dipinta in punti «logici»: sui computer ha il doppio dei punti veri (FINE = 2) e i tratti escono più fini
function nuovaTela(lato) { const c = document.createElement('canvas'); c.width = c.height = lato * FINE; c.getContext('2d').scale(FINE, FINE); return c; }
// Le sculture non devono avere addosso i giunti dei conci: le loro uv si ripiegano dentro un concio solo della tela di pietra
// (telaPietra dice quale). CONCIO = [u0, v0, u1, v1]
let CONCIO = [0.02, 0.93, 0.12, 0.99];
const onda = x => { const f = x - Math.floor(x / 2) * 2; return f < 1 ? f : 2 - f; };
function scolpita(g, passo = 2.5) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, CONCIO[0] + (CONCIO[2] - CONCIO[0]) * onda(uv.getX(i) / passo + 0.5), CONCIO[1] + (CONCIO[3] - CONCIO[1]) * onda(uv.getY(i) / passo)); uv.needsUpdate = true; return g; }

// La rifinitura che si vede solo sui computer, dove la tela ha il doppio dei punti: grana minuta, peli e venature sottili
function rifinisci(g, r, x, y, w, h, o = {}) {
  if (FINE < 2) return;
  const chiaro = o.chiaro ?? '255,255,250', scuro = o.scuro ?? '70,64,54';
  for (let k = 0; k < w * h / 40 * (o.grana ?? 1); k++) { const q = 0.5 + r() * 0.9; g.fillStyle = r() < 0.5 ? `rgba(${chiaro},${0.05 + r() * 0.09})` : `rgba(${scuro},${0.04 + r() * 0.08})`; g.fillRect(x + r() * w, y + r() * h, q, q); }
  g.lineWidth = 0.6;
  for (let k = 0; k < w * h / 26000 * (o.vene ?? 1); k++) {
    let px = x + r() * w, py = y + r() * h, a = r() * TAU; g.strokeStyle = r() < 0.6 ? `rgba(${scuro},${0.04 + r() * 0.06})` : `rgba(${chiaro},${0.1 + r() * 0.1})`;
    g.beginPath(); g.moveTo(px, py); for (let q = 0; q < 5 + r() * 8; q++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * (6 + r() * 12); py += Math.sin(a) * (6 + r() * 12); g.lineTo(px, py); } g.stroke();
  }
}

// Pietra d'Istria: conci in corsi da mezzo metro (la tela vale sei metri), giunti sottili, grana e colature leggere.
function telaPietra() {
  const L = 1024, c = nuovaTela(L), g = c.getContext('2d'), r = casuale(7), corso = L / 12;
  g.fillStyle = '#f1eee6'; g.fillRect(0, 0, L, L);
  for (let k = 0; k < 12; k++) {
    const tagli = []; let x = r() * 180; while (x < L - 120) { tagli.push(x); x += 150 + r() * 150; }
    if (k === 0) CONCIO = [(tagli[0] + 8) / L, 1 - (corso - 8) / L, (tagli[1] - 8) / L, 1 - 10 / L];
    tagli.forEach((x0, i) => {
      const x1 = i + 1 < tagli.length ? tagli[i + 1] : tagli[0] + L, chiaro = r() < 0.5, a = chiaro ? 0.04 + r() * 0.1 : 0.015 + r() * 0.04;
      for (const dx of [0, -L]) { g.fillStyle = chiaro ? `rgba(255,255,250,${a})` : `rgba(110,102,88,${a})`; g.fillRect(x0 + dx, k * corso, x1 - x0, corso); g.fillStyle = 'rgba(92,86,74,0.22)'; g.fillRect(x0 + dx - 1, k * corso, 2, corso); }
    });
    g.fillStyle = 'rgba(92,86,74,0.26)'; g.fillRect(0, k * corso, L, 2); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(0, k * corso + 2, L, 1);
    if (FINE > 1) { g.fillStyle = 'rgba(52,48,40,0.3)'; g.fillRect(0, k * corso + 0.5, L, 0.6); const gr = g.createLinearGradient(0, k * corso - 7, 0, k * corso); gr.addColorStop(0, 'rgba(70,64,54,0)'); gr.addColorStop(1, 'rgba(70,64,54,0.1)'); g.fillStyle = gr; g.fillRect(0, k * corso - 7, L, 7); }
  }
  for (let k = 0; k < 11000; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.06})` : `rgba(88,82,70,${0.015 + r() * 0.035})`; g.fillRect(r() * L, r() * L, s, s); }
  for (let k = 0; k < 46; k++) {
    const x = r() * L, y = r() * L, w = 5 + r() * 24, h = 90 + r() * 380, a = 0.03 + r() * 0.05;
    for (const dx of [0, -L]) for (const dy of [0, -L]) { const gr = g.createLinearGradient(0, y + dy, 0, y + dy + h); gr.addColorStop(0, `rgba(96,92,82,${a})`); gr.addColorStop(1, 'rgba(96,92,82,0)'); g.fillStyle = gr; g.fillRect(x + dx, y + dy, w, h); }
  }
  rifinisci(g, r, 0, 0, L, L, { vene: 0.8 });
  return c;
}

// Piombo: due spicchi di lastre per tela, col cordone verticale e le giunte orizzontali sfalsate, ossido chiaro e colature.
function telaPiombo() {
  const L = 1024, c = nuovaTela(L), g = c.getContext('2d'), r = casuale(23), alta = L / 3;
  g.fillStyle = '#939c9e'; g.fillRect(0, 0, L, L);
  for (let col = 0; col < 2; col++) for (let k = 0; k < 3; k++) { const y = (k + col * 0.5) * alta, a = 0.012 + r() * 0.035; g.fillStyle = r() < 0.5 ? `rgba(225,232,234,${a})` : `rgba(48,58,64,${a})`; for (const dy of [0, -L]) g.fillRect(col * 512, y + dy, 512, alta); }
  for (let k = 0; k < 7000; k++) { const s = 1 + r() * 4; g.fillStyle = r() < 0.55 ? `rgba(230,236,238,${0.03 + r() * 0.06})` : `rgba(40,50,56,${0.03 + r() * 0.06})`; g.fillRect(r() * L, r() * L, s, s * (1 + r() * 2)); }
  for (let k = 0; k < 90; k++) {
    const x = r() * L, y = r() * L, w = 3 + r() * 12, h = 60 + r() * 320, a = 0.05 + r() * 0.1, t = r() < 0.6 ? '226,233,235' : '44,54,60';
    for (const dy of [0, -L]) { const gr = g.createLinearGradient(0, y + dy, 0, y + dy + h); gr.addColorStop(0, `rgba(${t},${a})`); gr.addColorStop(1, `rgba(${t},0)`); g.fillStyle = gr; g.fillRect(x, y + dy, w, h); }
  }
  for (let col = 0; col < 2; col++) for (let k = 0; k < 3; k++) { const y = (k + col * 0.5) * alta; g.fillStyle = 'rgba(38,46,52,0.34)'; g.fillRect(col * 512, y, 512, 3); g.fillStyle = 'rgba(236,241,242,0.22)'; g.fillRect(col * 512, y + 3, 512, 2); }
  // i sormonti: sotto ogni giunta l'ombra della lastra di sopra, e le colature chiare d'ossido che ne scendono
  for (let col = 0; col < 2; col++) for (let k = 0; k < 3; k++) for (const dy of [0, -L]) {
    const y = (k + col * 0.5) * alta + dy; let gr = g.createLinearGradient(0, y + 5, 0, y + 20); gr.addColorStop(0, 'rgba(28,36,42,0.3)'); gr.addColorStop(1, 'rgba(28,36,42,0)'); g.fillStyle = gr; g.fillRect(col * 512, y + 5, 512, 15);
    for (let q = 0; q < 16; q++) { const sx = col * 512 + 10 + r() * 492, sh = 30 + r() * 170, a = 0.07 + r() * 0.12; gr = g.createLinearGradient(0, y + 4, 0, y + 4 + sh); gr.addColorStop(0, `rgba(232,238,240,${a})`); gr.addColorStop(1, 'rgba(232,238,240,0)'); g.fillStyle = gr; g.fillRect(sx, y + 4, 0.8 + r() * 2.4, sh); }
  }
  // i rotoli: il cordone tondo fra uno spicchio e l'altro, con la luce da sinistra
  for (const x of [0, 512]) for (const dx of [0, L]) { const x0 = x - 7 + dx, gr = g.createLinearGradient(x0, 0, x0 + 14, 0); gr.addColorStop(0, 'rgba(26,34,40,0.5)'); gr.addColorStop(0.3, 'rgba(238,243,244,0.6)'); gr.addColorStop(0.62, 'rgba(150,160,164,0.3)'); gr.addColorStop(1, 'rgba(22,30,36,0.55)'); g.fillStyle = gr; g.fillRect(x0, 0, 14, L); }
  rifinisci(g, r, 0, 0, L, L, { chiaro: '236,241,243', scuro: '34,44,50', vene: 0.5 });
  return c;
}

// L'atlante: le celle sono [x, y, larghezza, altezza] in punti della tela (y verso il basso).
const LATO_ATL = 2048;
const CELLE = { porta: [0, 0, 512, 832], mattoni: [0, 832, 512, 192], persiana: [512, 0, 128, 256], orologio: [512, 256, 128, 128], coppi: [640, 0, 704, 704], finestra: [640, 704, 176, 320], vetrata: [1344, 0, 352, 1024], portale: [1696, 0, 352, 832], bugnato: [0, 1024, 1024, 1024], muro: [1024, 1024, 896, 1024] };
// la cella in coordinate uv, [u0, v0, u1, v1] con v0 in basso, ritirata di due punti per non pescare dalle vicine
const cella = nome => { const [x, y, w, h] = CELLE[nome]; return [(x + 2) / LATO_ATL, 1 - (y + h - 2) / LATO_ATL, (x + w - 2) / LATO_ATL, 1 - (y + 2) / LATO_ATL]; };

// Il muro a bugne della Dogana: alto 8,64 m (da terra all'attico), zoccolo liscio, corsi col canale d'ombra, attico in cima.
function muroBugnato(g, r, x, y, w, h) {
  const m = h / 8.64, Y = q => y + h - q * m;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#dcd8cd'; g.fillRect(x, y, w, h);
  let riga = 0;
  for (let q = 0.78; q < 7.2; q += 0.48, riga++) {
    const y1 = Y(q), y0 = Y(q + 0.48), passo = 1.35 * m;
    g.fillStyle = riga % 2 ? 'rgba(255,255,250,0.10)' : 'rgba(120,112,98,0.07)'; g.fillRect(x, y0, w, y1 - y0);
    for (let gx = x + (riga % 2 ? passo / 2 : 0) - passo; gx < x + w; gx += passo) {
      const a = r();
      g.fillStyle = a < 0.5 ? `rgba(255,255,250,${a * 0.14})` : `rgba(104,98,86,${(a - 0.5) * 0.14})`; g.fillRect(gx, y0, passo, y1 - y0);
      g.fillStyle = 'rgba(66,62,54,0.42)'; g.fillRect(gx, y0 + 3, 3, y1 - y0 - 3); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(gx + 3, y0 + 3, 2, y1 - y0 - 3);
    }
    g.fillStyle = 'rgba(54,50,44,0.6)'; g.fillRect(x, y0 - 2, w, 5); g.fillStyle = 'rgba(255,255,255,0.42)'; g.fillRect(x, y0 + 3, w, 2);
    if (FINE > 1) { g.fillStyle = 'rgba(30,28,24,0.45)'; g.fillRect(x, y0 - 0.5, w, 1.4); const gr = g.createLinearGradient(0, y1 - 9, 0, y1 - 2); gr.addColorStop(0, 'rgba(60,54,46,0)'); gr.addColorStop(1, 'rgba(60,54,46,0.2)'); g.fillStyle = gr; g.fillRect(x, y1 - 9, w, 7); }
  }
  g.fillStyle = '#cfcabd'; g.fillRect(x, Y(0.78), w, 0.78 * m); g.fillStyle = 'rgba(56,52,46,0.55)'; g.fillRect(x, Y(0.78) - 2, w, 4); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, Y(0.78) + 2, w, 2);
  let gr = g.createLinearGradient(0, Y(1.1), 0, Y(0)); gr.addColorStop(0, 'rgba(70,82,58,0)'); gr.addColorStop(1, 'rgba(58,70,52,0.55)'); g.fillStyle = gr; g.fillRect(x, Y(1.1), w, 1.1 * m);
  g.fillStyle = '#e2ded3'; g.fillRect(x, y, w, Y(7.2) - y);
  gr = g.createLinearGradient(0, Y(7.2), 0, Y(6.7)); gr.addColorStop(0, 'rgba(40,38,34,0.38)'); gr.addColorStop(1, 'rgba(40,38,34,0)'); g.fillStyle = gr; g.fillRect(x, Y(7.2), w, 0.5 * m);
  for (let k = 0; k < w * h / 260; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(80,76,66,${0.03 + r() * 0.05})`; g.fillRect(x + r() * w, y + r() * h, s, s); }
  for (let k = 0; k < w / 22; k++) { const sx = x + r() * w, sy = y + r() * h * 0.7, sh = 60 + r() * 260, a = 0.05 + r() * 0.08; gr = g.createLinearGradient(0, sy, 0, sy + sh); gr.addColorStop(0, `rgba(84,82,72,${a})`); gr.addColorStop(1, 'rgba(84,82,72,0)'); g.fillStyle = gr; g.fillRect(sx, sy, 4 + r() * 16, sh); }
  rifinisci(g, r, x, y, w, h, { vene: 1.2 });
  g.restore();
}

// Coppi visti dalla falda: file verticali (la gronda in basso), canali in ombra, tegole di terre diverse, muschio.
function dipingiCoppi(g, r, x, y, w, h) {
  const T = ['#b8795a', '#ad6e52', '#bf8562', '#a5684e', '#b27c60', '#c18b6a', '#9f6a55', '#b98a70'], larg = w / 32, lung = h / 15;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#8a5a48'; g.fillRect(x, y, w, h);
  for (let col = 0; col < 32; col++) {
    const x0 = x + col * larg; let yy = y - r() * lung;
    while (yy < y + h) { g.fillStyle = T[Math.floor(r() * T.length)]; g.fillRect(x0 + 1, yy, larg * 0.64, lung - 1.5); g.fillStyle = 'rgba(255,240,220,0.17)'; g.fillRect(x0 + larg * 0.14, yy, larg * 0.2, lung - 1.5); g.fillStyle = 'rgba(40,20,14,0.3)'; g.fillRect(x0 + 1, yy + lung - 4, larg * 0.64, 2.5); yy += lung; }
    g.fillStyle = 'rgba(52,30,24,0.55)'; g.fillRect(x0 + larg * 0.66, y, larg * 0.34, h); g.fillStyle = 'rgba(190,130,100,0.35)'; g.fillRect(x0 + larg * 0.76, y, larg * 0.12, h);
  }
  for (let k = 0; k < 2600; k++) { const s = 2 + r() * 5; g.fillStyle = r() < 0.5 ? `rgba(70,74,54,${0.04 + r() * 0.1})` : `rgba(236,214,190,${0.03 + r() * 0.07})`; g.fillRect(x + r() * w, y + r() * h, s, s * 1.6); }
  g.restore();
}

// Vetrata a piombo: riquadri di vetro grigio azzurro, ferri orizzontali e montante di mezzo.
function dipingiVetrata(g, r, x, y, w, h, nc, nr) {
  const pw = w / nc, ph = h / nr;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#161c20'; g.fillRect(x, y, w, h);
  for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) { g.fillStyle = `hsl(${198 + r() * 14}, ${7 + r() * 7}%, ${40 + r() * 12 + (1 - j / nr) * 6}%)`; g.fillRect(x + i * pw + 1.5, y + j * ph + 1.5, pw - 3, ph - 3); if (r() < 0.1) { g.fillStyle = 'rgba(222,234,242,0.16)'; g.fillRect(x + i * pw + 1.5, y + j * ph + 1.5, pw - 3, ph - 3); } }
  g.fillStyle = '#0d1114'; for (let j = 4; j < nr; j += 4) g.fillRect(x, y + j * ph - 3, w, 6); g.fillRect(x + w / 2 - 4, y, 8, h);
  g.restore();
}

// Un varco della Dogana (la cella vale 4,4 m per 7,15 da terra): la mostra di pietra a bugne, la porta verde, l'architrave e la
// lunetta di vetro con la raggiera di ferro.
function dipingiPorta(g, r, x, y, w, h) {
  const m = w / 4.4, cx = x + w / 2, Y = q => y + h - q * m, GIUNTO = 'rgba(52,48,42,0.6)', CORSO = 4.25 / 8;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#dedad0'; g.fillRect(x, y, w, h);
  for (let riga = 0; riga < 8; riga++) {
    const y0 = Y((riga + 1) * CORSO), alto = CORSO * m, lungo = riga % 2 === 0;
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? x : cx + 0.95 * m, larga = w / 2 - 0.95 * m;
      g.fillStyle = lungo ? '#ebe7dd' : '#d6d2c6'; g.fillRect(x0, y0, larga, alto);
      g.fillStyle = GIUNTO; g.fillRect(x0, y0, larga, 3); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x0, y0 + 3, larga, 2);
      if (!lungo) { g.fillStyle = 'rgba(52,48,42,0.45)'; g.fillRect(cx + s * 1.6 * m - 1, y0, 3, alto); }
    }
  }
  // i conci dell'arco, a ventaglio, con la chiave più chiara
  const N = 11, yc = Y(4.25);
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI + i * Math.PI / N, a1 = a0 + Math.PI / N;
    g.beginPath(); g.arc(cx, yc, 2.3 * m, a0, a1); g.arc(cx, yc, 1.3 * m, a1, a0, true); g.closePath(); g.fillStyle = i === 5 ? '#f2eee5' : i % 2 === 0 ? '#ebe7dd' : '#d6d2c6'; g.fill(); g.strokeStyle = GIUNTO; g.lineWidth = 3; g.stroke();
  }
  // l'architrave fra la porta e la lunetta
  g.fillStyle = '#e8e4da'; g.fillRect(cx - 0.95 * m, yc, 1.9 * m, 0.75 * m); g.fillStyle = GIUNTO; g.fillRect(cx - 1.3 * m, yc - 1, 2.6 * m, 3); g.fillRect(cx - 0.95 * m, Y(3.5) - 3, 1.9 * m, 3);
  // la porta di legno verde a doghe, con le bandelle di ferro
  const px = cx - 0.95 * m, pw = 1.9 * m, py = Y(3.5), ph = 3.5 * m;
  g.fillStyle = '#3d5648'; g.fillRect(px, py, pw, ph);
  for (let q = px; q < px + pw; q += 0.19 * m) { g.fillStyle = `rgba(255,255,255,${r() * 0.07})`; g.fillRect(q, py, 0.19 * m, ph); g.fillStyle = `rgba(0,0,0,${0.18 + r() * 0.2})`; g.fillRect(q, py, 2, ph); }
  for (const q of [0.25, 1.7, 3.1]) { g.fillStyle = '#2c4034'; g.fillRect(px, Y(q + 0.2), pw, 0.2 * m); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(px, Y(q), pw, 3); for (let b = px + 10; b < px + pw; b += 0.3 * m) { g.fillStyle = 'rgba(205,205,185,0.5)'; g.fillRect(b, Y(q + 0.12), 4, 4); } }
  g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(cx - 2, py, 4, ph);
  let gr = g.createLinearGradient(0, Y(1.1), 0, Y(0)); gr.addColorStop(0, 'rgba(150,150,128,0)'); gr.addColorStop(1, 'rgba(150,150,128,0.32)'); g.fillStyle = gr; g.fillRect(px, Y(1.1), pw, 1.1 * m);
  // la lunetta
  g.save(); g.beginPath(); g.arc(cx, yc, 1.3 * m, Math.PI, 0); g.closePath(); g.clip(); g.fillStyle = '#14181b'; g.fillRect(cx - 1.3 * m, yc - 1.3 * m, 2.6 * m, 1.3 * m);
  for (let i = 0; i < 8; i++) { const a0 = Math.PI + i * Math.PI / 8, a1 = a0 + Math.PI / 8; g.beginPath(); g.moveTo(cx, yc); g.arc(cx, yc, 1.3 * m, a0, a1); g.closePath(); g.fillStyle = `hsl(${196 + r() * 14}, 14%, ${34 + r() * 22}%)`; g.fill(); }
  g.strokeStyle = '#0b0e10'; g.lineWidth = 5;
  for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8; g.beginPath(); g.moveTo(cx, yc); g.lineTo(cx + 1.3 * m * Math.cos(a), yc - 1.3 * m * Math.sin(a)); g.stroke(); }
  for (const k of [0.5, 0.97]) { g.beginPath(); g.arc(cx, yc, 1.3 * m * k, Math.PI, 0); g.stroke(); }
  g.restore();
  // grana, colature dall'alto, verde al piede
  for (let k = 0; k < w * h / 240; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(80,76,66,${0.03 + r() * 0.05})`; g.fillRect(x + r() * w, y + r() * h, s, s); }
  for (let k = 0; k < 16; k++) { const sx = x + r() * w, sy = y + r() * h * 0.5, sh = 50 + r() * 220, a = 0.05 + r() * 0.07; gr = g.createLinearGradient(0, sy, 0, sy + sh); gr.addColorStop(0, `rgba(84,82,72,${a})`); gr.addColorStop(1, 'rgba(84,82,72,0)'); g.fillStyle = gr; g.fillRect(sx, sy, 4 + r() * 14, sh); }
  for (const s of [-1, 1]) { gr = g.createLinearGradient(0, Y(0.9), 0, Y(0)); gr.addColorStop(0, 'rgba(70,82,58,0)'); gr.addColorStop(1, 'rgba(58,70,52,0.5)'); g.fillStyle = gr; g.fillRect(s < 0 ? x : cx + 0.95 * m, Y(0.9), w / 2 - 0.95 * m, 0.9 * m); }
  rifinisci(g, r, x, y, w, h, { vene: 0.8 });
  g.restore();
}

// Il muro d'intonaco della Dogana (la cella vale 8 m per 9,14): crema consumata, toppe di mattone vivo fitte al piede e rade più
// su, zoccolo di pietra, colature sotto la fascia.
function dipingiMuro(g, r, x, y, w, h) {
  const m = w / 8, Y = q => y + h - q * m;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#e4d8c0'; g.fillRect(x, y, w, h);
  for (let k = 0; k < 90; k++) { const px = x + r() * w, py = y + r() * h, R = 40 + r() * 130, gr = g.createRadialGradient(px, py, 0, px, py, R), t = r() < 0.5 ? '255,247,228' : '128,112,90'; gr.addColorStop(0, `rgba(${t},${0.07 + r() * 0.1})`); gr.addColorStop(1, `rgba(${t},0)`); g.fillStyle = gr; g.fillRect(px - R, py - R, 2 * R, 2 * R); }
  const toppa = (px, py, rx, ry) => {
    g.save(); g.beginPath(); for (let i = 0; i <= 14; i++) { const a = TAU * i / 14, k = 0.75 + r() * 0.4; g.lineTo(px + rx * k * Math.cos(a), py + ry * k * Math.sin(a)); } g.closePath(); g.clip();
    g.fillStyle = '#a58573'; g.fillRect(px - rx * 1.3, py - ry * 1.3, rx * 2.6, ry * 2.6);
    const alto = 0.075 * m; let riga = 0;
    for (let q = py - ry * 1.3; q < py + ry * 1.3; q += alto, riga++) for (let b = px - rx * 1.3 - (riga % 2) * 0.13 * m; b < px + rx * 1.3; b += 0.26 * m) { g.fillStyle = `hsl(${14 + r() * 10}, ${24 + r() * 12}%, ${47 + r() * 14}%)`; g.fillRect(b + 1, q + 1, 0.26 * m - 2, alto - 2); }
    g.restore();
  };
  for (let k = 0; k < 6; k++) toppa(x + r() * w, Y(0.95 + r() * 1.1), (0.45 + r() * 0.8) * m, (0.16 + r() * 0.3) * m);
  for (let k = 0; k < 2; k++) toppa(x + r() * w, Y(2.6 + r() * 2), (0.14 + r() * 0.2) * m, (0.1 + r() * 0.14) * m);
  // lo zoccolo: lastre di pietra lunghe 1,6 m
  g.fillStyle = '#d7d3c8'; g.fillRect(x, Y(0.8), w, 0.8 * m);
  for (let b = 0; b < 5; b++) { const a = r(); g.fillStyle = a < 0.5 ? `rgba(255,255,250,${a * 0.2})` : `rgba(104,98,86,${(a - 0.5) * 0.2})`; g.fillRect(x + b * w / 5, Y(0.8), w / 5, 0.8 * m); g.fillStyle = 'rgba(60,56,50,0.5)'; g.fillRect(x + (b + 0.5) * w / 5 - 1, Y(0.8), 3, 0.8 * m); }
  g.fillStyle = 'rgba(56,52,46,0.55)'; g.fillRect(x, Y(0.8) - 2, w, 4); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, Y(0.8) + 2, w, 2);
  let gr = g.createLinearGradient(0, Y(1.2), 0, Y(0)); gr.addColorStop(0, 'rgba(70,82,58,0)'); gr.addColorStop(1, 'rgba(58,70,52,0.5)'); g.fillStyle = gr; g.fillRect(x, Y(1.2), w, 1.2 * m);
  for (let k = 0; k < 40; k++) { const sx = x + r() * w, sh = 80 + r() * 420, a = 0.04 + r() * 0.08; gr = g.createLinearGradient(0, y, 0, y + sh); gr.addColorStop(0, `rgba(96,86,70,${a})`); gr.addColorStop(1, 'rgba(96,86,70,0)'); g.fillStyle = gr; g.fillRect(sx, y, 5 + r() * 22, sh); }
  for (let k = 0; k < 6000; k++) { const s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(80,70,56,${0.03 + r() * 0.05})`; g.fillRect(x + r() * w, y + r() * h, s, s); }
  rifinisci(g, r, x, y, w, h, { chiaro: '255,250,236', scuro: '96,84,66', vene: 2.2 });
  g.restore();
}

// La fascia di mattoni del parapetto (la cella vale 4 m per 1,5): venti corsi sfalsati, cotti di terre diverse.
function dipingiMattoni(g, r, x, y, w, h) {
  const alto = h / 20, lungo = w / 15;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#8d6a58'; g.fillRect(x, y, w, h);
  for (let k = 0; k < 20; k++) for (let b = -1; b < 16; b++) { g.fillStyle = `hsl(${10 + r() * 14}, ${36 + r() * 16}%, ${38 + r() * 18}%)`; g.fillRect(x + (b + (k % 2) * 0.5) * lungo + 1, y + k * alto + 1, lungo - 2, alto - 2); }
  for (let k = 0; k < 900; k++) { const s = 2 + r() * 4; g.fillStyle = r() < 0.5 ? `rgba(240,226,206,${0.04 + r() * 0.08})` : `rgba(50,34,28,${0.04 + r() * 0.1})`; g.fillRect(x + r() * w, y + r() * h, s, s); }
  for (let k = 0; k < 14; k++) { const sx = x + r() * w, a = 0.08 + r() * 0.1, gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(236,230,214,${a})`); gr.addColorStop(1, 'rgba(236,230,214,0)'); g.fillStyle = gr; g.fillRect(sx, y, 6 + r() * 20, h); }
  g.restore();
}

// Una finestra con le persiane verdi chiuse (due battenti a stecche).
function dipingiPersiana(g, r, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#263c30'; g.fillRect(x, y, w, h);
  for (const b of [0, 1]) {
    const x0 = x + b * w / 2 + 4, ww = w / 2 - 8; g.fillStyle = '#3f6450'; g.fillRect(x0, y + 5, ww, h - 10);
    for (let q = y + 12; q < y + h - 12; q += 8) { g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x0 + 5, q, ww - 10, 3); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x0 + 5, q + 3, ww - 10, 2); }
    g.fillStyle = '#35553f'; g.fillRect(x0, y + h / 2 - 5, ww, 10);
  }
  for (let k = 0; k < 300; k++) { g.fillStyle = `rgba(220,230,210,${r() * 0.08})`; g.fillRect(x + r() * w, y + r() * h, 2, 3 + r() * 8); }
  g.restore();
}

// Il quadrante dell'orologio del campanile: bianco, cerchio scuro, dodici tacche, due lancette.
function dipingiOrologio(g, r, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, R = w / 2 - 5;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#efeadf'; g.fillRect(x, y, w, h);
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = '#f8f5ec'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#3a3a36'; g.stroke();
  g.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = TAU * i / 12; g.beginPath(); g.moveTo(cx + R * 0.74 * Math.cos(a), cy + R * 0.74 * Math.sin(a)); g.lineTo(cx + R * 0.9 * Math.cos(a), cy + R * 0.9 * Math.sin(a)); g.stroke(); }
  g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - R * 0.42, cy - R * 0.3); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * 0.56, cy - R * 0.44); g.stroke();
  g.restore();
}

// Il portale della Salute (la cella vale 5,1 m per 12,25 dalla soglia): battenti di bronzo verde a formelle ottagonali, due per
// cinque, la sovrapporta, e in alto la lunetta scura con la raggiera.
function dipingiPortale(g, r, x, y, w, h) {
  const m = w / 5.1, Y = q => y + h - q * m, cx = x + w / 2, yL = Y(9.7), yT = Y(7.65), R = w / 2;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#161b1d'; g.fillRect(x, y, w, h);
  for (let i = 0; i < 10; i++) { const a0 = Math.PI + i * Math.PI / 10, a1 = a0 + Math.PI / 10; g.beginPath(); g.moveTo(cx, yL); g.arc(cx, yL, R, a0, a1); g.closePath(); g.fillStyle = `hsl(${196 + r() * 14}, 12%, ${22 + r() * 16}%)`; g.fill(); }
  g.strokeStyle = '#0b0e10'; g.lineWidth = 4;
  for (let i = 1; i < 10; i++) { const a = Math.PI * i / 10; g.beginPath(); g.moveTo(cx, yL); g.lineTo(cx + R * Math.cos(a), yL - R * Math.sin(a)); g.stroke(); }
  for (const k of [0.45, 0.75]) { g.beginPath(); g.arc(cx, yL, R * k, Math.PI, 0); g.stroke(); }
  // la sovrapporta
  g.fillStyle = '#34443e'; g.fillRect(x, yL, w, yT - yL); g.fillStyle = '#d9d5c9'; g.fillRect(x, yL - 4, w, 10);
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 14, yL + 16, w - 28, yT - yL - 30); g.fillStyle = '#42564e'; g.fillRect(x + 19, yL + 21, w - 38, yT - yL - 40);
  // i battenti
  const alta = Y(0) - yT;
  g.fillStyle = '#31403b'; g.fillRect(x, yT, w, alta); g.fillStyle = '#1c2422'; g.fillRect(x, yT - 3, w, 6);
  for (let b = 0; b < 2; b++) for (let j = 0; j < 5; j++) {
    const px = x + b * w / 2 + 12, py = yT + 10 + j * (alta - 14) / 5, pw = w / 2 - 24, ph = (alta - 14) / 5 - 12, sm = pw * 0.2;
    const otto = d => { g.beginPath(); g.moveTo(px + sm + d, py + d); g.lineTo(px + pw - sm - d, py + d); g.lineTo(px + pw - d, py + sm + d); g.lineTo(px + pw - d, py + ph - sm - d); g.lineTo(px + pw - sm - d, py + ph - d); g.lineTo(px + sm + d, py + ph - d); g.lineTo(px + d, py + ph - sm - d); g.lineTo(px + d, py + sm + d); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(px, py, pw, ph); otto(5); g.fillStyle = `hsl(${150 + r() * 16}, 13%, ${29 + r() * 7}%)`; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(196,214,198,0.3)'; g.stroke();
    otto(pw * 0.22); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill(); g.strokeStyle = 'rgba(196,214,198,0.2)'; g.stroke();
    g.beginPath(); g.arc(px + pw / 2, py + ph / 2, pw * 0.09, 0, TAU); g.fillStyle = '#5a7266'; g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(cx - 2, yT, 4, alta);
  for (let k = 0; k < 60; k++) { const sx = x + r() * w, sy = yT + r() * alta * 0.8, sh = 30 + r() * 160, gr = g.createLinearGradient(0, sy, 0, sy + sh); gr.addColorStop(0, `rgba(140,190,160,${0.05 + r() * 0.1})`); gr.addColorStop(1, 'rgba(140,190,160,0)'); g.fillStyle = gr; g.fillRect(sx, sy, 3 + r() * 8, sh); }
  g.restore();
}

function telaAtlante() {
  const c = nuovaTela(LATO_ATL), g = c.getContext('2d'), r = casuale(41);
  g.fillStyle = '#d8d4c9'; g.fillRect(0, 0, LATO_ATL, LATO_ATL);
  dipingiPorta(g, r, ...CELLE.porta); dipingiMattoni(g, r, ...CELLE.mattoni); dipingiPersiana(g, r, ...CELLE.persiana); dipingiOrologio(g, r, ...CELLE.orologio);
  dipingiCoppi(g, r, ...CELLE.coppi); dipingiVetrata(g, r, ...CELLE.finestra, 4, 8); dipingiVetrata(g, r, ...CELLE.vetrata, 8, 24); dipingiPortale(g, r, ...CELLE.portale);
  muroBugnato(g, r, ...CELLE.bugnato); dipingiMuro(g, r, ...CELLE.muro);
  return c;
}

// =====================================================================================================================
// L'ACCUMULO DEI TRIANGOLI
// =====================================================================================================================
const area = pol => { let s = 0; for (let j = 0; j < pol.length; j++) { const a = pol[j], b = pol[(j + 1) % pol.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// la normale di un poligono nello spazio (metodo di Newell): antiorario visto da dove punta
function normale(pt) { let nx = 0, ny = 0, nz = 0; for (let j = 0; j < pt.length; j++) { const p = pt[j], q = pt[(j + 1) % pt.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); } const l = Math.hypot(nx, ny, nz); return l < 1e-9 ? null : [nx / l, ny / l, nz / l]; }
// allarga (d > 0) un poligono chiuso [[x, z], ...] spostando ogni vertice lungo la bisettrice
function allarga(pol, d) {
  const n = pol.length, s = area(pol) > 0 ? 1 : -1, o = [];
  for (let j = 0; j < n; j++) {
    const a = pol[(j + n - 1) % n], b = pol[j], c = pol[(j + 1) % n];
    let e1x = b[0] - a[0], e1z = b[1] - a[1], e2x = c[0] - b[0], e2z = c[1] - b[1]; const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1; e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
    const n1x = e1z * s, n1z = -e1x * s, n2x = e2z * s, n2z = -e2x * s; let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = Math.min(2.2, 1 / Math.max(0.2, mx * n1x + mz * n1z)); o.push([b[0] + mx * d * k, b[1] + mz * d * k]);
  }
  return o;
}
const ottagono = ap => { const R = ap / Math.cos(Math.PI / 8), o = []; for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; o.push([R * Math.sin(a), R * Math.cos(a)]); } return o; };
// la sagoma di un vano ad arco nel piano (t, y): piedritti da y0 fino all'imposta ys, poi il mezzo cerchio
const sagomaArco = (tc, y0, mezza, ys, seg = 10) => { const o = [[tc - mezza, y0], [tc + mezza, y0]]; for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg; o.push([tc + mezza * Math.cos(a), ys + mezza * Math.sin(a)]); } return o; };
const mezzoDisco = (tc, y0, R, seg = 14) => { const o = []; for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg; o.push([tc + R * Math.cos(a), y0 + R * Math.sin(a)]); } return o; };
// il profilo di una calotta: da (R, y0) verso l'alto fino al raggio rMin, schiacciata o rialzata secondo H
const calotta = (R, H, y0, rMin, passi = 12) => { const fine = Math.acos(Math.min(1, rMin / R)), o = []; for (let i = 0; i <= passi; i++) { const a = fine * i / passi; o.push([R * Math.cos(a), y0 + H * Math.sin(a)]); } return o; };

class Maglia {
  constructor(stato, passo = 1 / 6) { this.stato = stato; this.passo = passo; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.v = 0; this.t = [1, 1, 1]; }
  tinta(hex) { const k = new THREE.Color(hex); this.t = [k.r, k.g, k.b]; return this; }
  vertice(x, y, z, nx, ny, nz, u, v) {
    const b = this.stato.b;
    if (b) {
      const e = b.elements, NX = e[0] * nx + e[4] * ny + e[8] * nz, NY = e[1] * nx + e[5] * ny + e[9] * nz, NZ = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(NX, NY, NZ) || 1;
      this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); this.n.push(NX / l, NY / l, NZ / l);
    } else { this.p.push(x, y, z); this.n.push(nx, ny, nz); }
    this.u.push(u, v); this.c.push(this.t[0], this.t[1], this.t[2]); return this.v++;
  }
  // una faccia piana convessa, antioraria vista da fuori (o girata verso `verso`); senza uv la tela si stende in metri
  faccia(pt, uv = null, verso = null) {
    let N = normale(pt); if (!N) return;
    if (verso && N[0] * verso[0] + N[1] * verso[1] + N[2] * verso[2] < 0) { pt = pt.slice().reverse(); if (uv) uv = uv.slice().reverse(); N = [-N[0], -N[1], -N[2]]; }
    const ax = Math.abs(N[0]), ay = Math.abs(N[1]), az = Math.abs(N[2]), k = this.v, s = this.passo;
    pt.forEach((q, j) => { let U, W; if (uv) { U = uv[j][0]; W = uv[j][1]; } else if (ay > 0.75) { U = q[0] * s; W = q[2] * s; } else if (ax > az) { U = q[2] * s; W = q[1] * s; } else { U = q[0] * s; W = q[1] * s; } this.vertice(q[0], q[1], q[2], N[0], N[1], N[2], U, W); });
    for (let j = 1; j < pt.length - 1; j++) this.i.push(k, k + j, k + j + 1);
  }
  // una scatola; `senza` elenca le facce da non fare ('y-' il fondo, 'z+' quella verso +z...)
  scatola(x0, x1, y0, y1, z0, z1, senza = '') {
    if (!senza.includes('x+')) this.faccia([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]);
    if (!senza.includes('x-')) this.faccia([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
    if (!senza.includes('z+')) this.faccia([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
    if (!senza.includes('z-')) this.faccia([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]);
    if (!senza.includes('y+')) this.faccia([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
    if (!senza.includes('y-')) this.faccia([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
  }
  // i muri verticali attorno a un poligono chiuso [[x, z], ...], rivolti in fuori (o in dentro, a richiesta)
  muri(pol, y0, y1, dentro = false) { const s = (area(pol) > 0) !== dentro; for (let j = 0; j < pol.length; j++) { const a = pol[j], b = pol[(j + 1) % pol.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) continue; this.faccia(s ? [[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]] : [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]]); } }
  // il coperchio orizzontale di un poligono (anche concavo, anche coi buchi)
  tappo(pol, y, su = true, buchi = []) {
    const V2 = q => new THREE.Vector2(q[0], q[1]), T = THREE.ShapeUtils.triangulateShape(pol.map(V2), buchi.map(b => b.map(V2))), tutti = pol.concat(...buchi), k = this.v, s = this.passo;
    for (const q of tutti) this.vertice(q[0], y, q[1], 0, su ? 1 : -1, 0, q[0] * s, q[1] * s);
    for (const [a, b, c] of T) { const A = tutti[a], B = tutti[b], D = tutti[c], verso = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if ((verso > 0) === su) this.i.push(k + a, k + c, k + b); else this.i.push(k + a, k + b, k + c); }
  }
  prisma(pol, y0, y1, sopra = true, sotto = false) { this.muri(pol, y0, y1); if (sopra) this.tappo(pol, y1, true); if (sotto) this.tappo(pol, y0, false); }
  // una parete piana nel piano z = n del riferimento corrente, coi suoi fori: pol e buchi in (t, y). o.uv = [u0, v0, u1, v1, t0, y0, t1, y1]
  forma(pol, buchi, n, o = {}) {
    const V2 = q => new THREE.Vector2(q[0], q[1]), T = THREE.ShapeUtils.triangulateShape(pol.map(V2), buchi.map(b => b.map(V2))), tutti = pol.concat(...buchi), k = this.v, s = this.passo, d = o.dietro ? -1 : 1, q = o.uv;
    for (const p of tutti) this.vertice(p[0], p[1], n, 0, 0, d, q ? q[0] + (p[0] - q[4]) / (q[6] - q[4]) * (q[2] - q[0]) : p[0] * s, q ? q[1] + (p[1] - q[5]) / (q[7] - q[5]) * (q[3] - q[1]) : p[1] * s);
    for (const [a, b, c] of T) { const A = tutti[a], B = tutti[b], D = tutti[c], verso = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if ((verso > 0) === (d > 0)) this.i.push(k + a, k + b, k + c); else this.i.push(k + a, k + c, k + b); }
  }
  // la spalla di un vano o di un rilievo: la striscia fra il contorno (t, y) a z = n0 e lo stesso a z = n1; guarda dentro o fuori
  spalla(pol, n0, n1, dentro = true, uv = null) {
    let ct = 0, cy = 0; for (const q of pol) { ct += q[0]; cy += q[1]; } ct /= pol.length; cy /= pol.length; const s = dentro ? 1 : -1;
    for (let j = 0; j < pol.length; j++) { const a = pol[j], b = pol[(j + 1) % pol.length]; this.faccia([[a[0], a[1], n0], [b[0], b[1], n0], [b[0], b[1], n1], [a[0], a[1], n1]], uv && [uv, uv, uv, uv], [(ct - (a[0] + b[0]) / 2) * s, (cy - (a[1] + b[1]) / 2) * s, 0]); }
  }
  // un profilo convesso [[z, y], ...] tirato lungo x da t0 a t1, coi due tappi
  estruso(prof, t0, t1) {
    let s = 0; for (let j = 0; j < prof.length; j++) { const a = prof[j], b = prof[(j + 1) % prof.length]; s += a[0] * b[1] - b[0] * a[1]; }
    const p = s > 0 ? prof : prof.slice().reverse();
    for (let j = 0; j < p.length; j++) { const a = p[j], b = p[(j + 1) % p.length]; this.faccia([[t0, a[1], a[0]], [t1, a[1], a[0]], [t1, b[1], b[0]], [t0, b[1], b[0]]]); }
    this.faccia(p.map(q => [t0, q[1], q[0]])); this.faccia([p[0], ...p.slice(1).reverse()].map(q => [t1, q[1], q[0]]));
  }
  // una superficie di rotazione attorno alla verticale per (cx, cz): prof = [[r, y], ...] col pieno a sinistra (dal basso in alto
  // per una parete che guarda fuori). uGiri: quante volte la tela gira attorno; senza, la tela si stende in metri
  giro(prof, o = {}) {
    const seg = o.seg ?? 24, a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, cx = o.cx ?? 0, cz = o.cz ?? 0, uGiri = o.uGiri ?? 0, vPasso = o.vPasso ?? this.passo, soglia = Math.cos((o.spigolo ?? 35) * Math.PI / 180), S = [];
    for (let j = 0; j < prof.length - 1; j++) { const dr = prof[j + 1][0] - prof[j][0], dy = prof[j + 1][1] - prof[j][1], l = Math.hypot(dr, dy) || 1; S.push([dy / l, -dr / l]); }
    const media = (A, B) => { const x = A[0] + B[0], y = A[1] + B[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    let lung = 0, rMax = 0; for (const q of prof) rMax = Math.max(rMax, q[0]);
    for (let j = 0; j < prof.length - 1; j++) {
      const A = prof[j], B = prof[j + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), k = this.v;
      const nA = j > 0 && S[j - 1][0] * S[j][0] + S[j - 1][1] * S[j][1] > soglia ? media(S[j - 1], S[j]) : S[j];
      const nB = j < S.length - 1 && S[j + 1][0] * S[j][0] + S[j + 1][1] * S[j][1] > soglia ? media(S[j + 1], S[j]) : S[j];
      for (let i = 0; i <= seg; i++) {
        const f = i / seg, a = a0 + (a1 - a0) * f, sn = Math.sin(a), cs = Math.cos(a), U = uGiri ? f * uGiri : a * rMax * this.passo;
        this.vertice(cx + A[0] * sn, A[1], cz + A[0] * cs, nA[0] * sn, nA[1], nA[0] * cs, U, uGiri ? lung * vPasso : A[1] * this.passo);
        this.vertice(cx + B[0] * sn, B[1], cz + B[0] * cs, nB[0] * sn, nB[1], nB[0] * cs, U, uGiri ? (lung + l) * vPasso : B[1] * this.passo);
      }
      for (let i = 0; i < seg; i++) { const q = k + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1); }
      lung += l;
    }
  }
  // una falda: la tela corre lungo la pendenza (ku giri per metro in orizzontale, kv lungo la falda); sempre rivolta in su
  falda(pt, ku = 1 / 1.5, kv = 1 / 6) {
    let N = normale(pt); if (!N) return; if (N[1] < 0) { pt = pt.slice().reverse(); N = [-N[0], -N[1], -N[2]]; }
    let ax = N[2], az = -N[0]; const la = Math.hypot(ax, az); if (la < 1e-5) { ax = 1; az = 0; } else { ax /= la; az /= la; }
    const bx = N[1] * az, by = N[2] * ax - N[0] * az, bz = -N[1] * ax, o = pt[0];
    this.faccia(pt, pt.map(p => [((p[0] - o[0]) * ax + (p[2] - o[2]) * az) * ku, ((p[0] - o[0]) * bx + (p[1] - o[1]) * by + (p[2] - o[2]) * bz) * kv]));
  }
  // una scultura già fatta (geometria con posizione, normale, uv, colore e indice) messa nel riferimento corrente e poi in M; il
  // colore dei suoi vertici si moltiplica per la tinta
  aggiungi(g, M = null) {
    const b = this.stato.b, T = b ? (M ? b.clone().multiply(M) : b) : M, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color, I = g.index.array, k = this.v, v = new THREE.Vector3();
    const nm = T ? new THREE.Matrix3().getNormalMatrix(T) : null, gira = T ? T.determinant() < 0 : false;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (T) v.applyMatrix4(T); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.u.push(U.getX(i), U.getY(i)); this.c.push(K.getX(i) * this.t[0], K.getY(i) * this.t[1], K.getZ(i) * this.t[2]);
    }
    for (let i = 0; i < I.length; i += 3) { if (gira) this.i.push(k + I[i], k + I[i + 2], k + I[i + 1]); else this.i.push(k + I[i], k + I[i + 1], k + I[i + 2]); }
    this.v += P.count; return this;
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// Il cantiere: le maglie per materiale, il riferimento corrente (una pila di matrici) e le pose di ciò che si ripete.
class Cantiere {
  constructor() { this.stato = { b: null }; this.pila = []; this.m = {}; this.pose = {}; for (const [nome, passo] of [['pietra', 1 / 6], ['minuta', 1 / 6], ['piombo', 1 / 1.5], ['atlante', 1], ['vetro', 1], ['oro', 1], ['metallo', 1], ['luce', 1]]) this.m[nome] = new Maglia(this.stato, passo); }
  dentro(M, fn) { this.pila.push(this.stato.b); this.stato.b = this.stato.b ? this.stato.b.clone().multiply(M) : M.clone(); try { fn(); } finally { this.stato.b = this.pila.pop(); } }
  posa(tipo, x, y, z, sx = 1, sy = sx, sz = sx, giro = 0) { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(SU, giro), new THREE.Vector3(sx, sy, sz)); (this.pose[tipo] ??= []).push(this.stato.b ? this.stato.b.clone().multiply(M) : M); }
}

// =====================================================================================================================
// CIÒ CHE SI RIPETE: voluta, colonna, statua, balaustro, bitta
// =====================================================================================================================
// Le statue. Quelle che si guardano da vicino (nicchie, frontone della facciata) sono le figure scolpite di scultura.js, in
// quattro stampi: il profeta con la barba e il libro, la figura velata, il braccio levato, l'angelo con le ali. Quelle in alto
// (sui frontoni delle cappelle, sugli orecchioni) hanno la stessa posa con meno lati: tre stampi. Tutte alte 1,85, rivolte a +z.
function figuraLieve(o = {}) {
  const t = CHIARA, T = 5, g = [];
  g.push(veste([[0, 0.275, 0.72, 0.13], [0.3, 0.24, 0.7, 0.11, 0.01, 0.01], [0.8, 0.216, 0.68, 0.06, 0.03, 0.012], [1, 0.19, 0.66, 0.03, 0.02, 0], [1.2, 0.215, 0.66, 0, 0.01, 0], [1.34, 0.27, 0.56, 0, 0, 0], [1.43, 0.2, 0.52, 0, 0, 0], [1.5, 0.085, 0.9, 0, 0, 0.012], [1.58, 0.07, 0.95, 0, 0, 0.012]], 10, t, 5, -0.5));
  g.push(uovo(0.113, 0.145, 0.124, 0, 1.69, 0.02, t, 6, 4));
  if (o.velo) g.push(uovo(0.145, 0.155, 0.15, 0, 1.712, -0.02, t, 6, 4), condotto([[-0.2, 1.4, -0.05, 0.05, 0.07], [0, 1.8, -0.05, 0.05, 0.1], [0.2, 1.4, -0.05, 0.05, 0.07]], T, t)); else g.push(uovo(0.128, 0.128, 0.132, 0, 1.718, -0.015, t, 6, 4));
  g.push(condotto([[-0.25, 1.36, 0, 0.088], [-0.315, 1.1, 0.03, 0.072], [-0.2, 1.12, 0.17, 0.056], [-0.09, 1.2, 0.21, 0.045]], T, t));
  if (!o.velo) g.push(cassa(-0.11, 0.07, 1.06, 1.27, 0.2, 0.26, t));
  if (o.braccio) g.push(condotto([[0.25, 1.36, 0, 0.088], [0.37, 1.52, 0.04, 0.066], [0.41, 1.86, 0.085, 0.05]], T, t)); else g.push(condotto([[0.25, 1.36, 0, 0.088], [0.325, 1.08, 0.02, 0.072], [0.3, 0.82, 0.1, 0.055]], T, t));
  g.push(condotto([[0.27, 1.38, -0.02, 0.08, 0.035], [0.14, 1.3, 0.135, 0.088, 0.03], [-0.06, 1.12, 0.168, 0.09, 0.03], [-0.2, 0.92, 0.125, 0.09, 0.03], [-0.245, 0.7, 0.02, 0.07, 0.03]], T, t));
  if (o.ali) for (const s of [-1, 1]) g.push(ala(s, t).applyMatrix4(sposta(s * 0.1, 1.08, -0.14).multiply(scala(0.95))));
  return fondi(g);
}
const STATUE = {
  profeta: () => figura({ tinta: CHIARA }), velata: () => figura({ tinta: CHIARA, velo: true, libro: false }), levato: () => figura({ tinta: CHIARA, braccio: 1 }), angelo: () => figura({ tinta: CHIARA, ali: true, barba: false, braccio: 1, libro: false }),
  santo: () => figuraLieve(), santa: () => figuraLieve({ velo: true }), nunzio: () => figuraLieve({ braccio: 1, ali: true }),
};
function statua(C, quale, x, y, z, alta, giro = 0) { const s = alta / 1.85; C.posa('statua ' + quale, x, y, z, s, s, s, giro); }
function protoBalaustro() { const m = new Maglia({ b: null }, 0.3); m.tinta(CHIARA); m.giro([[0.09, 0], [0.055, 0.12], [0.11, 0.4], [0.05, 0.82], [0.09, 1]], { seg: 5, spigolo: 80 }); return m.geometria(); }
// Una bitta di pietra alta 0,72: fusto appena rastremato, collo e testa a fungo.
function protoBitta() { const m = new Maglia({ b: null }, 0.5); m.tinta('#dcd8cc'); m.giro([[0.17, 0], [0.17, 0.08], [0.12, 0.12], [0.105, 0.5], [0.18, 0.56], [0.18, 0.65], [0.09, 0.72], [0, 0.72]], { seg: 6, spigolo: 50 }); return m.geometria(); }
// Una colonna corinzia a misura vera (raggio r al piede, alta h): plinto, base attica coi due tori e la scozia, fusto appena
// rigonfio che si rastrema, capitello a foglie scolpito. I rocchi del fusto sono alti un metro (la tela vale dodici metri).
function protoColonna(r, h, ricca) {
  const m = new Maglia({ b: null }, 1 / 12), rc = 0.85 * r, yf = h - 2.3 * rc, seg = ricca ? 12 * FINE : 8;
  m.tinta(CHIARA); m.scatola(-1.42 * r, 1.42 * r, 0, 0.3 * r, -1.42 * r, 1.42 * r, 'y-');
  m.giro([[1.36 * r, 0.3 * r], [1.41 * r, 0.39 * r], [1.36 * r, 0.48 * r], [1.17 * r, 0.52 * r], [1.13 * r, 0.6 * r], [1.19 * r, 0.67 * r], [1.25 * r, 0.74 * r], [1.2 * r, 0.82 * r], [1.05 * r, 0.86 * r], [1.05 * r, 0.92 * r], [r, 0.98 * r],
    [1.006 * r, yf * 0.22], [r, yf * 0.38], [0.965 * r, yf * 0.6], [0.915 * r, yf * 0.82], [rc, yf]], { seg, spigolo: 40 });
  m.aggiungi(scolpita(capitello({ semplice: !ricca })), sposta(0, yf, 0).multiply(scala(rc)));
  return m.geometria();
}
// Il capitello di una lesena, largo 1 e alto 1,2, col dorso a z = 0: collarino, due giri di foglie a facce vive con la punta che si
// arriccia in fuori, le due volute ai canti, il fiore e l'abaco a due fasce
function protoCapLesena() {
  const t = CHIARA, g = [], tri = [];
  const foglia = (x, y0, w, h, z0) => { const L = [x - w / 2, y0, z0], R = [x + w / 2, y0, z0], ML = [x - w / 2, y0 + 0.6 * h, z0 + 0.05], MR = [x + w / 2, y0 + 0.6 * h, z0 + 0.05], MC = [x, y0 + 0.5 * h, z0 + 0.11], TL = [x - w * 0.34, y0 + h, z0 + 0.17], TR = [x + w * 0.34, y0 + h, z0 + 0.17], PU = [x, y0 + 0.8 * h, z0 + 0.24];
    tri.push([L, R, MC], [L, MC, ML], [R, MR, MC], [ML, MC, TL], [MR, TR, MC], [MC, TR, TL], [TL, PU, TR]); };
  for (const x of [-0.42, -0.14, 0.14, 0.42]) foglia(x, 0.4, 0.26, 0.44, 0.11);
  for (const x of [-0.33, 0, 0.33]) foglia(x, 0.07, 0.3, 0.45, 0.12);
  g.push(cassa(-0.54, 0.54, 0, 0.07, 0, 0.2, t), cassa(-0.5, 0.5, 0.07, 1.02, 0, 0.12, PIETRA), triangoli(tri, t));
  for (const q of [-1, 1]) g.push(uovo(0.12, 0.12, 0.1, q * 0.48, 0.92, 0.2, t, 5, 3));
  g.push(uovo(0.07, 0.07, 0.05, 0, 1.1, 0.3, t, 4, 3), cassa(-0.6, 0.6, 1.02, 1.11, 0, 0.3, t), cassa(-0.64, 0.64, 1.11, 1.2, 0, 0.34, t));
  return fondi(g);
}
// Voluta («orecchione»). Origine al piede, contro il tamburo, sul piano dell'attico; Z in fuori, Y in alto, X lo spessore (1,04 m).
// È una fascia di pietra larga quanto lo spessore: scende dal tamburo con una curva concava, monta sul ricciolo e gli si avvolge
// attorno per due giri e mezzo stringendosi verso l'occhio. Il fondo fra una spira e l'altra è scavato di 14 cm sui due fianchi:
// la spirale è in rilievo vero. Sotto, il dado che affonda nel tetto del deambulatorio; in cima al ricciolo, il dado della statua.
function protoVoluta() {
  const m = new Maglia({ b: null }, 1 / 6), W = 0.52, F = 0.3, CZ = 4.7, CY = 2.45, R = 1.75, FI0 = 110 * Math.PI / 180, GIRI = 2.6, PER = FINE > 1 ? 26 : 16, CALO = 0.3;
  m.tinta(PIETRA); m.scatola(-W, W, -1, 0, 0, CZ + R + 0.15, 'y-z-');
  m.tinta(CHIARA); m.scatola(-W - 0.08, W + 0.08, 0, 0.2, 0, CZ + R + 0.3, 'y-z-'); m.scatola(-W, W, 0.2, 0.74, CZ - 1.5, CZ + 1.5, 'y-');
  // la linea esterna della fascia: z, y, la tangente del verso di marcia e la larghezza; prima la curva, poi la spirale
  const linea = [], A = [CZ + R * Math.cos(FI0), CY + R * Math.sin(FI0)], TA = [Math.sin(FI0), -Math.cos(FI0)], B0 = [0.5, 7.9], B1 = [0.62, 5.2], B2 = [A[0] - 1.6 * TA[0], A[1] - 1.6 * TA[1]], NB = FINE > 1 ? 16 : 10;
  for (let j = 0; j < NB; j++) {
    const t = j / NB, u = 1 - t, bz = k => u * u * u * B0[k] + 3 * u * u * t * B1[k] + 3 * u * t * t * B2[k] + t * t * t * A[k], dz = k => 3 * u * u * (B1[k] - B0[k]) + 6 * u * t * (B2[k] - B1[k]) + 3 * t * t * (A[k] - B2[k]);
    const l = Math.hypot(dz(0), dz(1)); linea.push({ z: bz(0), y: bz(1), tz: dz(0) / l, ty: dz(1) / l, h: 0.5 - 0.18 * t, giri: -1 });
  }
  const NS = Math.round(GIRI * PER), dr = -CALO * R / TAU;
  for (let j = 0; j <= NS; j++) {
    const th = TAU * j / PER, fi = FI0 - th, rr = R * (1 - CALO * th / TAU), c = Math.cos(fi), s = Math.sin(fi), tz = dr * c + rr * s, ty = dr * s - rr * c, l = Math.hypot(tz, ty);
    linea.push({ z: CZ + rr * c, y: CY + rr * s, tz: tz / l, ty: ty / l, h: Math.min(0.32, rr - 0.07), giri: th / TAU });
  }
  // il bordo interno sta a destra del verso di marcia (verso il pieno)
  for (const p of linea) { p.iz = Math.max(0, p.z + p.ty * p.h); p.iy = p.y - p.tz * p.h; }
  for (let j = 0; j < linea.length - 1; j++) {
    const a = linea[j], b = linea[j + 1], fuori = [0, (a.tz + b.tz) / 2, -(a.ty + b.ty) / 2], dentro = [0, -fuori[1], -fuori[2]];
    m.tinta(CHIARA);
    for (const s of [-1, 1]) {
      m.faccia([[s * W, a.y, a.z], [s * W, b.y, b.z], [s * W, b.iy, b.iz], [s * W, a.iy, a.iz]], null, [s, 0, 0]);
      m.faccia([[s * F, a.iy, a.iz], [s * W, a.iy, a.iz], [s * W, b.iy, b.iz], [s * F, b.iy, b.iz]], null, dentro);
      if (b.giri > 1.04) m.faccia([[s * F, a.y, a.z], [s * W, a.y, a.z], [s * W, b.y, b.z], [s * F, b.y, b.z]], null, fuori);
    }
    if (b.giri <= 1.04) m.faccia([[-W, a.y, a.z], [W, a.y, a.z], [W, b.y, b.z], [-W, b.y, b.z]], null, fuori);
  }
  // il fondo scavato del ricciolo, a ventaglio dall'occhio, e il bottone dell'occhio
  for (const s of [-1, 1]) {
    m.tinta(OMBRA);
    const fondo = [[s * F, CY, CZ]]; for (let j = 0; j <= PER; j++) { const th = TAU * j / PER, fi = FI0 - th, rr = R * (1 - CALO * th / TAU) - 0.06; fondo.push([s * F, CY + rr * Math.sin(fi), CZ + rr * Math.cos(fi)]); }
    m.faccia(fondo, null, [s, 0, 0]);
    m.tinta(CHIARA);
    const occhio = []; for (let i = 0; i < 8; i++) { const a = TAU * i / 8; occhio.push([s * (W + 0.04), CY + 0.27 * Math.sin(a), CZ + 0.27 * Math.cos(a)]); }
    m.faccia(occhio, null, [s, 0, 0]);
    if (FINE > 1) m.aggiungi(scolpita(uovo(0.09, 0.17, 0.17, s * (W + 0.04), CY, CZ, null, 6, 4)));
    for (let i = 0; i < 8; i++) { const p = occhio[i], q = occhio[(i + 1) % 8]; m.faccia([[s * F, p[1], p[2]], [s * F, q[1], q[2]], q, p], null, [0, p[1] + q[1] - 2 * CY, p[2] + q[2] - 2 * CZ]); }
    // la parete piena sotto la curva: strisce verticali fra il bordo interno della fascia e il piede
    m.tinta(PIETRA);
    for (let j = 0; j < NB; j++) { const a = linea[j], b = linea[j + 1]; m.faccia([[s * F, 0.2, a.iz], [s * F, 0.2, b.iz], [s * F, b.iy, b.iz], [s * F, a.iy, a.iz]], null, [s, 0, 0]); }
    m.faccia([[s * F, 0.2, linea[NB].iz], [s * F, 0.2, CZ], [s * F, CY, CZ], [s * F, linea[NB].iy, linea[NB].iz]], null, [s, 0, 0]);
  }
  // l'attacco al tamburo e il dado della statua in cima al ricciolo
  m.tinta(CHIARA); m.scatola(-W, W, 7.55, 8.1, 0, 0.8, 'z-'); m.scatola(-0.42, 0.42, CY + R - 0.15, CY + R + 0.9, CZ - 0.42, CZ + 0.42, 'y-'); m.scatola(-0.5, 0.5, CY + R + 0.78, CY + R + 0.9, CZ - 0.5, CZ + 0.5);
  return m.geometria();
}

// Una figura distesa sull'archivolto, lunga 2,8: si scolpisce dritta (coricata lungo x coi piedi a -x, il busto appena rialzato sul
// gomito e il capo verso +x; y in fuori dall'arco, z in fuori dal muro) e poi si piega attorno all'estradosso di raggio R, così le
// gambe e l'avambraccio seguono la curva. Le gambe sotto il panneggio, il manto in grembo, il velo sulle spalle.
function distesa(R) {
  const t = CHIARA, T = 4 + 2 * FINE, g = [], coricata = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  g.push(veste([[0, 0.1, 1.6, 0.05, 0.08], [0.35, 0.15, 1.45, 0.08, 0.02], [0.8, 0.21, 1.25, 0.08, -0.12], [1.15, 0.23, 1.15, 0.05, -0.05], [1.5, 0.24, 1.05, 0.02, 0]], 8 * FINE, t, 4, 0.3).applyMatrix4(sposta(-1.4, 0.22, 0.32).multiply(coricata)));
  g.push(condotto([[0.02, 0.24, 0.32, 0.24, 0.2], [0.35, 0.4, 0.32, 0.25, 0.19], [0.68, 0.58, 0.33, 0.27, 0.18], [0.82, 0.68, 0.34, 0.09, 0.09]], T + 2, t));
  g.push(uovo(0.125, 0.15, 0.13, 0.93, 0.83, 0.37, t), uovo(0.14, 0.14, 0.14, 0.91, 0.87, 0.33, t), condotto([[0.88, 0.99, 0.3, 0.06, 0.12], [0.7, 0.86, 0.25, 0.05, 0.14], [0.48, 0.7, 0.2, 0.04, 0.12]], T, t));
  /* il braccio su cui si appoggia, con l'avambraccio steso sull'arco; l'altro lungo il fianco, la mano sul ginocchio */
  g.push(condotto([[0.8, 0.46, 0.47, 0.09], [0.97, 0.13, 0.5, 0.075], [1.3, 0.085, 0.46, 0.055]], T, t), uovo(0.075, 0.045, 0.06, 1.37, 0.075, 0.46, t, 6, 4));
  g.push(condotto([[0.54, 0.66, 0.46, 0.09], [0.14, 0.54, 0.56, 0.072], [-0.3, 0.5, 0.52, 0.055]], T, t), uovo(0.065, 0.05, 0.055, -0.36, 0.49, 0.52, t, 6, 4));
  g.push(condotto([[0.36, 0.58, 0.48, 0.05, 0.09], [0.1, 0.4, 0.55, 0.06, 0.11], [-0.14, 0.1, 0.5, 0.05, 0.09]], T, t));
  const f = fondi(g), P = f.attributes.position, N = f.attributes.normal;
  for (let i = 0; i < P.count; i++) { const a = P.getX(i) / R, c = Math.cos(a), sn = Math.sin(a), rr = R + P.getY(i), nx = N.getX(i), ny = N.getY(i); P.setXY(i, rr * sn, rr * c - R); N.setXY(i, nx * c + ny * sn, -nx * sn + ny * c); }
  return f;
}

// una balaustra lungo t fra t0 e t1 sul piano z = n: zoccolo, corrimano, pilastrini ai capi e balaustri
function balaustra(C, t0, t1, n, y, alta = 0.95, ogni = 0.36) {
  const P = C.m.minuta; P.tinta(CHIARA);
  P.scatola(t0, t1, y, y + 0.12, n - 0.15, n + 0.15, 'y-'); P.scatola(t0, t1, y + alta - 0.13, y + alta, n - 0.17, n + 0.17);
  for (const t of [t0, t1]) P.scatola(t - 0.18, t + 0.18, y, y + alta + 0.07, n - 0.18, n + 0.18, 'y-');
  const quanti = Math.max(1, Math.round((t1 - t0 - 0.4) / ogni)), passo = (t1 - t0 - 0.4) / quanti;
  for (let q = 0; q < quanti; q++) C.posa('balaustro', t0 + 0.2 + (q + 0.5) * passo, y + 0.12, n, 1, alta - 0.25, 1);
}

// una finestra ad arco sul piano z = n del riferimento: il vetro, la ghiera in rilievo attorno e il davanzale
function finestra(C, tc, y0, mezza, ys, n, o = {}) {
  const cel = cella(o.cella ?? 'finestra'), sag = sagomaArco(tc, y0, mezza, ys, o.seg ?? 8), P = C.m[o.dove ?? 'pietra'], ril = o.rilievo ?? 0.16, sp = o.ghiera ?? 0.22;
  C.m.vetro.forma(sag, [], n + 0.03, { uv: [cel[0], cel[1], cel[2], cel[3], tc - mezza, y0, tc + mezza, ys + mezza] });
  if (o.nuda) return;
  const fuori = sagomaArco(tc, y0 - sp, mezza + sp, ys, o.seg ?? 8);
  P.tinta(o.tinta ?? CHIARA); P.forma(fuori, [sag], n + ril); P.spalla(fuori, n + ril, n, false); P.spalla(sag, n + ril, n + 0.03, true);
  P.scatola(tc - mezza - sp - 0.12, tc + mezza + sp + 0.12, y0 - sp - 0.14, y0 - sp, n, n + ril + 0.12);
}
// una finestra rettangolare: il vetro (o una cella dell'atlante), la cornice in rilievo, il davanzale e, volendo, la cimasa
function finestraRetta(C, tc, y0, w, h, n, o = {}) {
  const cel = cella(o.cella ?? 'finestra'), V = C.m[o.dove ?? 'vetro'], D = C.m.minuta, a = tc - w / 2, b = tc + w / 2;
  V.tinta('#ffffff'); V.faccia([[a, y0, n + 0.03], [b, y0, n + 0.03], [b, y0 + h, n + 0.03], [a, y0 + h, n + 0.03]], [[cel[0], cel[1]], [cel[2], cel[1]], [cel[2], cel[3]], [cel[0], cel[3]]]);
  if (o.nuda) return;
  D.tinta(o.tinta ?? CHIARA); riquadro(D, a - 0.16, b + 0.16, y0 - 0.16, y0 + h + 0.16, n, 0.16, 0.1); D.scatola(a - 0.3, b + 0.3, y0 - 0.3, y0 - 0.16, n, n + 0.2, 'z-');
  if (o.cimasa) D.scatola(a - 0.32, b + 0.32, y0 + h + 0.16, y0 + h + 0.34, n, n + 0.26, 'z-');
}
// Il cavo di una nicchia che si apre sul piano z = n0 ed è fondo «fonda»: il fusto è mezzo cilindro schiacciato (più scuro verso il
// fondo), il pavimento, e in cima la conchiglia: le costole si aprono a ventaglio dal cardine, in fondo all'imposta, fino all'arco
function conca(M, tc, y0, mezza, ys, n0, fonda, seg = 8) {
  const CH = new THREE.Color('#d6d2c6'), SC = new THREE.Color('#9d998e'), K = new THREE.Color(), tono = q => { K.copy(CH).lerp(SC, q); M.t = [K.r, K.g, K.b]; }, s = M.passo, k0 = M.v;
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI * i / seg, c = Math.cos(a), sn = Math.sin(a), x = tc + mezza * c, z = n0 - fonda * sn, l = Math.hypot(c / mezza, sn / fonda);
    tono(0.25 + 0.75 * sn); M.vertice(x, y0, z, -c / mezza / l, 0, sn / fonda / l, x * s, y0 * s); M.vertice(x, ys, z, -c / mezza / l, 0, sn / fonda / l, x * s, ys * s);
  }
  for (let i = 0; i < seg; i++) { const q = k0 + i * 2; M.i.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  const piede = []; for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg; piede.push([tc + mezza * Math.cos(a), y0, n0 - fonda * Math.sin(a)]); }
  tono(0.5); M.faccia(piede, null, [0, 1, 0]);
  /* la conchiglia: fi gira lungo l'arco, q va dal cardine (0) all'arco (1); una colonna sì e una no è una costola in rilievo */
  const passi = FINE > 1 ? 3 : 2, punto = (i, j) => { const fi = Math.PI * i / seg, q = j / passi, r = Math.sin(q * Math.PI / 2) * (i % 2 ? 1 - 0.13 * Math.sin(Math.PI * q) : 1), fo = Math.cos(q * Math.PI / 2) * (i % 2 ? 0.9 : 1); return [tc + mezza * Math.cos(fi) * r, ys + mezza * Math.sin(fi) * r, n0 - fonda * fo]; };
  for (let i = 0; i < seg; i++) for (let j = 0; j < passi; j++) {
    const k = M.v, quattro = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    for (const [ii, jj] of quattro) { const p = punto(ii, jj), nx = tc - p[0], ny = ys - p[1], nz = n0 + 0.6 * fonda - p[2], l = Math.hypot(nx, ny, nz) || 1; tono(ii % 2 ? 0.02 : 0.95 - 0.35 * jj / passi); M.vertice(p[0], p[1], p[2], nx / l, ny / l, nz / l, p[0] * s, p[1] * s); }
    if (j) M.i.push(k, k + 3, k + 2, k, k + 2, k + 1); else M.i.push(k + 1, k + 3, k + 2);
  }
}
// una nicchia applicata al muro: il cavo con la conchiglia, la ghiera in rilievo a due fasce, la mensola e la statua
function nicchia(C, tc, y0, mezza, ys, n, alta, o = {}) {
  const P = C.m.pietra, D = C.m.minuta, sp = o.ghiera ?? 0.2, ril = o.rilievo ?? 0.3, seg = 6 * FINE + 2 * (2 - FINE), sag = sagomaArco(tc, y0, mezza, ys, seg), fuori = sagomaArco(tc, y0 - 0.12, mezza + sp, ys, seg), mezzo = sagomaArco(tc, y0 - 0.06, mezza + sp * 0.45, ys, seg);
  conca(P, tc, y0, mezza, ys, n + ril, ril - 0.03, seg);
  P.tinta(CHIARA); P.forma(fuori, [mezzo], n + ril - 0.08); P.spalla(fuori, n + ril - 0.08, n, false); P.forma(mezzo, [sag], n + ril); P.tinta(OMBRA); P.spalla(mezzo, n + ril, n + ril - 0.08, false);
  D.tinta(CHIARA); D.scatola(tc - mezza - sp - 0.1, tc + mezza + sp + 0.1, y0 - 0.4, y0 - 0.12, n, n + ril + 0.22, 'z-'); D.scatola(tc - mezza - sp - 0.04, tc + mezza + sp + 0.04, y0 - 0.54, y0 - 0.4, n, n + ril + 0.1, 'z-y+');
  if (alta) statua(C, o.statua ?? 'profeta', tc, y0, n + ril * 0.5 + 0.1, alta);
}
// una lesena corinzia sul piano z = n: fusto, base a due fasce e capitello a foglie (questi due fra i dettagli minuti)
function lesena(C, t, y0, y1, n, mezza = 0.36, sp = 0.16) {
  const P = C.m.pietra, D = C.m.minuta, h = Math.min(0.95, mezza * 2.4);
  P.tinta(CHIARA); P.scatola(t - mezza, t + mezza, y0, y1, n - 0.02, n + sp, 'z-y-y+');
  D.tinta(CHIARA); D.scatola(t - mezza - 0.09, t + mezza + 0.09, y0, y0 + 0.15, n - 0.02, n + sp + 0.09, 'z-y-'); D.scatola(t - mezza - 0.05, t + mezza + 0.05, y0 + 0.15, y0 + 0.27, n - 0.02, n + sp + 0.05, 'z-y-');
  C.posa('capitello lesena', t, y1 - h, n + sp - 0.05, 2 * mezza, h / 1.2, 2 * mezza);
}
// una cornice piatta in rilievo attorno a un riquadro sul piano z = n
function riquadro(M, t0, t1, y0, y1, n, w = 0.1, sp = 0.07) {
  M.scatola(t0, t1, y0, y0 + w, n, n + sp, 'z-'); M.scatola(t0, t1, y1 - w, y1, n, n + sp, 'z-'); M.scatola(t0, t0 + w, y0 + w, y1 - w, n, n + sp, 'z-y-y+'); M.scatola(t1 - w, t1, y0 + w, y1 - w, n, n + sp, 'z-y-y+');
}
// un tondo in rilievo sul piano z = n
function tondo(M, tc, yc, R, n, sp = 0.08, seg = 12) {
  const pol = []; for (let i = 0; i < seg; i++) { const a = TAU * i / seg; pol.push([tc + R * Math.cos(a), yc + R * Math.sin(a)]); }
  M.forma(pol, [], n + sp); M.spalla(pol, n + sp, n, false);
}
// una patera: il tondo a due cornici con la borchia in mezzo (la borchia non sul telefono)
function patera(C, tc, yc, R, n, sp = 0.07) {
  const D = C.m.minuta, seg = 7 * FINE; D.tinta(CHIARA); tondo(D, tc, yc, R, n, sp, seg); D.tinta('#dcd8cc'); tondo(D, tc, yc, R * 0.74, n + sp, 0.012, seg); D.tinta(CHIARA); tondo(D, tc, yc, R * 0.56, n + sp + 0.012, sp * 0.6, seg);
  D.aggiungi(scolpita(uovo(R * 0.3, R * 0.3, R * 0.16, tc, yc, n + sp * 1.6, null, 6, 4)));
}
// una stella a punte sul piano z = n, scolpita a facce: ogni punta è uno spigolo che sale verso il centro
function stella(M, tc, yc, R, n, punte = 8, alta = 0.14) {
  for (let i = 0; i < punte * 2; i++) { const a0 = Math.PI / 2 + Math.PI * i / punte, a1 = a0 + Math.PI / punte, r0 = i % 2 ? R * 0.42 : R, r1 = i % 2 ? R : R * 0.42; M.tinta(i % 2 ? CHIARA : '#cfcbbf'); M.faccia([[tc, yc, n + alta], [tc + r0 * Math.cos(a0), yc + r0 * Math.sin(a0), n], [tc + r1 * Math.cos(a1), yc + r1 * Math.sin(a1), n]], null, [0, 0, 1]); }
}
// l'occhio di un timpano: cornice tonda a due fasce, fondo scuro, stella
function occhio(C, tc, yc, R, n) { const P = C.m.pietra, D = C.m.minuta, seg = 8 * FINE; P.tinta(CHIARA); tondo(P, tc, yc, R * 1.12, n, 0.08, seg); tondo(P, tc, yc, R, n + 0.08, 0.08, seg); P.tinta(SCURO); tondo(P, tc, yc, R * 0.76, n + 0.16, 0.01, seg); D.tinta(CHIARA); stella(D, tc, yc, R * 0.72, n + 0.18); }

// un archivolto a fasce attorno a (tc, yc): semicorone concentriche sul piano z = n, ognuna col suo aggetto; raggi ha un numero in
// più di sporti. I gradini fra una fascia e l'altra restano in ombra
function archivolto(M, tc, yc, raggi, sporti, n, seg, tinte) {
  const pt = (r, a, z) => [tc + r * Math.cos(a), yc + r * Math.sin(a), z];
  for (let f = 0; f < sporti.length; f++) {
    const r0 = raggi[f], r1 = raggi[f + 1], z = n + sporti[f], zd = f ? n + sporti[f - 1] : n;
    for (let i = 0; i < seg; i++) {
      const a0 = Math.PI * i / seg, a1 = Math.PI * (i + 1) / seg, am = (a0 + a1) / 2, rad = [Math.cos(am), Math.sin(am), 0];
      M.tinta(tinte[f]); M.faccia([pt(r0, a0, z), pt(r1, a0, z), pt(r1, a1, z), pt(r0, a1, z)], null, [0, 0, 1]);
      if (f && Math.abs(z - zd) > 1e-3) { M.tinta(OMBRA); M.faccia([pt(r0, a0, zd), pt(r0, a1, zd), pt(r0, a1, z), pt(r0, a0, z)], null, z > zd ? [-rad[0], -rad[1], 0] : rad); }
      if (f === sporti.length - 1) { M.tinta(tinte[f]); M.faccia([pt(r1, a0, n), pt(r1, a1, n), pt(r1, a1, z), pt(r1, a0, z)], null, rad); }
    }
    M.tinta(tinte[f]); for (const q of [-1, 1]) M.faccia([[tc + q * r0, yc, n], [tc + q * r1, yc, n], [tc + q * r1, yc, z], [tc + q * r0, yc, z]], null, [0, -1, 0]);
  }
}

// =====================================================================================================================
// LA SALUTE
// =====================================================================================================================
// La pianta ideale del corpo basso (ottagono, sei cappelle, avancorpo della facciata), ricalcata su quella vera.
function piantaCorpo() {
  const NO = (n, t) => [-Q * n - Q * t, -Q * n + Q * t], SO = (n, t) => [-Q * n + Q * t, Q * n + Q * t];
  const ovest = [[-9.55, -20.9], [-9.55, -19.6], [-8.85, -19.6], [-8.85, -17.75], NO(18.8, -5.1), NO(22.3, -5.1), NO(22.3, 5.1), NO(AP, 5.1), [-AP, -AP * T8], [-AP, -5.1], [-22.45, -5.1], [-22.45, 5.1], [-AP, 5.1], [-AP, AP * T8], SO(AP, -5.1), SO(22.4, -5.1), SO(22.4, 5.1), SO(AP, 5.1), [-AP * T8, AP]];
  return ovest.concat(ovest.map(p => [-p[0], p[1]]).reverse());
}
// il contorno di un gradino della scalinata (davanti alla facciata e alle due cappelle accanto), all'apotema a
function gradino(a) { const NE = (n, t) => [Q * n + Q * t, -Q * n + Q * t], e = NE(a, 6.6), ei = NE(19, 6.6); return [ei, e, [a * T8, -a], [-a * T8, -a], [-e[0], e[1]], [-ei[0], ei[1]], [-19 * T8, -19], [19 * T8, -19]]; }

function salute(C) {
  const P = C.m.pietra, Pb = C.m.piombo, V = C.m.vetro, A = C.m.atlante, D = C.m.minuta, B = C.m.metallo, corpo = piantaCorpo();

  // ----- il corpo basso: muri, podio, trabeazione dell'ordine minore, cornicione -----
  P.tinta(PIETRA); P.muri(corpo, 1, Y_CORN);
  P.tinta(ZOCCOLO); P.prisma(allarga(corpo, 0.18), 1, Y_PODIO, true); P.prisma(allarga(corpo, 0.3), Y_PODIO - 0.22, Y_PODIO + 0.12, true, true);
  P.tinta(CHIARA);
  P.prisma(allarga(corpo, 0.16), Y_TRAB, Y_TRAB + 0.32, false, true); P.muri(allarga(corpo, 0.12), Y_TRAB + 0.32, Y_IMP - 0.22); P.prisma(allarga(corpo, 0.27), Y_IMP - 0.34, Y_IMP - 0.22, false, true); P.prisma(allarga(corpo, 0.46), Y_IMP - 0.22, Y_IMP, true, true);
  P.prisma(allarga(corpo, 0.14), Y_CORN - 1, Y_CORN - 0.55, false, true); P.muri(allarga(corpo, 0.1), Y_CORN - 0.55, Y_CORN - 0.42); P.prisma(allarga(corpo, 0.42), Y_CORN - 0.42, Y_CORN - 0.26, false, true); P.prisma(allarga(corpo, 0.62), Y_CORN - 0.26, Y_CORN - 0.17, false, true); P.prisma(allarga(corpo, 0.8), Y_CORN - 0.17, Y_CORN, true, true);

  // ----- la scalinata: sedici gradini attorno ai tre lati davanti, con le due guance ai capi -----
  P.tinta('#e7e3d8');
  for (let j = 0; j < 16; j++) P.prisma(gradino(24.3 + 0.36 * j), 1, Y_PODIO - (Y_PODIO - 1) / 16 * j);
  for (const [k, s] of [[3, -1], [5, 1]]) C.dentro(lato(k), () => P.estruso([[22, 1], [30.2, 1], [30.2, 1.6], [24.5, 4.15], [22, 4.15]], Math.min(s * 6.58, s * 7.5), Math.max(s * 6.58, s * 7.5)));

  // ----- le sei cappelle: ordine minore con sei lesene e tre nicchie, finestrone termale, timpano con l'occhio a stella -----
  for (const [k, nf] of [[1, 22.4], [2, 22.45], [3, 22.3], [5, 22.3], [6, 22.45], [7, 22.4]]) C.dentro(lato(k), () => {
    for (const t of [-4.6, -3.5, -1.45, 1.45, 3.5, 4.6]) lesena(C, t, Y_PODIO + 0.12, Y_TRAB, nf, Math.abs(t) > 2 ? 0.36 : 0.32, 0.18);
    nicchia(C, 0, 6, 0.8, 9.3, nf, 2.5, { rilievo: 0.46, statua: k % 2 ? 'profeta' : 'velata' });
    D.tinta(CHIARA); riquadro(D, -0.95, 0.95, 4.15, 5.35, nf); patera(C, 0, 4.75, 0.36, nf, 0.06); riquadro(D, -0.95, 0.95, 10.75, 11.9, nf);
    for (const s of [-1, 1]) {
      nicchia(C, s * 2.48, 6.7, 0.5, 8.7, nf, 1.8, { ghiera: 0.16, rilievo: 0.34, statua: s < 0 ? 'levato' : k % 2 ? 'velata' : 'profeta' });
      D.tinta(CHIARA); riquadro(D, s * 2.48 - 0.62, s * 2.48 + 0.62, 4.15, 5.9, nf); riquadro(D, s * 2.48 - 0.62, s * 2.48 + 0.62, 10.1, 11.9, nf);
      D.scatola(s * 4.05 - 0.14, s * 4.05 + 0.14, 11, 11.5, nf, nf + 0.1, 'z-');
    }
    // il finestrone termale: mezzo disco di vetro in tre luci, ghiera con la chiave, due tondi nei pennacchi, due lesene ai lati
    const R = 3.05, yb = Y_IMP + 0.3, cel = cella('vetrata'), vetro = mezzoDisco(0, yb, R), ghiera = mezzoDisco(0, yb, R + 0.42);
    V.forma(vetro, [], nf + 0.03, { uv: [cel[0], cel[1], cel[2], cel[1] + (cel[3] - cel[1]) * 0.5, -R, yb, R, yb + R] });
    ghiera.unshift([R + 0.42, yb - 0.3]); ghiera.push([-R - 0.42, yb - 0.3]);
    P.tinta(CHIARA); P.forma(ghiera, [vetro.map(q => [q[0], q[1] + 0.001])], nf + 0.24); P.spalla(ghiera, nf + 0.24, nf, false); P.spalla(vetro, nf + 0.24, nf + 0.03, true);
    for (const s of [-1, 1]) {
      P.scatola(s * 1.02 - 0.16, s * 1.02 + 0.16, yb, yb + Math.sqrt(R * R - 1.04) + 0.05, nf + 0.03, nf + 0.2, 'z-y-');
      lesena(C, s * 4.55, Y_IMP, Y_CORN - 1, nf, 0.4, 0.16);
      patera(C, s * 3.5, yb + 2.85, 0.42, nf, 0.07);
    }
    D.tinta(CHIARA); D.scatola(-0.3, 0.3, yb + R + 0.2, Y_CORN - 1, nf, nf + 0.42, 'z-');
    // il timpano: fondo arretrato, cornici, occhio con la stella, dentelli, falde di piombo
    const colmo = Y_CORN + 2.8, nt = nf + 0.14, na = nf + 0.8, entro = [[-4.7, Y_CORN + 0.3], [4.7, Y_CORN + 0.3], [0, colmo - 0.42]], entro2 = allarga(entro, -0.2);
    P.tinta(PIETRA); P.forma([[-5.1, Y_CORN], [5.1, Y_CORN], [0, colmo - 0.3]], [], nt);
    P.tinta(CHIARA); P.forma([[-5.95, Y_CORN], [5.95, Y_CORN], [0, colmo]], [entro], na); P.forma(entro, [entro2], nf + 0.5); P.tinta(PIETRA); P.spalla(entro, na, nf + 0.5, true); P.spalla(entro2, nf + 0.5, nt, true);
    occhio(C, 0, Y_CORN + 1.2, 0.52, nt);
    D.tinta(CHIARA); for (let q = -11; q <= 11; q++) D.scatola(q * 0.44 - 0.11, q * 0.44 + 0.11, Y_CORN - 0.42, Y_CORN - 0.26, nf + 0.1, nf + 0.4, 'z-y+');
    for (const s of [-1, 1]) Pb.falda([[s * 5.95, Y_CORN, na], [0, colmo, na], [0, colmo, AP_A], [s * 5.95, Y_CORN, AP_A]]);
    D.tinta(CHIARA); D.scatola(-0.42, 0.42, colmo - 0.1, colmo + 0.45, na - 0.9, na - 0.06, 'y-'); statua(C, 'nunzio', 0, colmo + 0.45, na - 0.48, 2.5);
    for (const s of [-1, 1]) { D.scatola(s * 5.35 - 0.4, s * 5.35 + 0.4, Y_CORN, Y_CORN + 0.55, na - 0.9, na - 0.1, 'y-'); statua(C, s < 0 ? 'santo' : 'santa', s * 5.35, Y_CORN + 0.55, na - 0.5, 2.2, s * 0.25); }
    // i pilastri d'angolo dell'ottagono, più indietro: intonaco chiaro, una finestra ad arco, specchiature, balaustra in cima
    for (const s of [-1, 1]) {
      const a = Math.min(s * 5.14, s * 8.28), b = Math.max(s * 5.14, s * 8.28), tc = s * 6.7;
      P.tinta(INTONACO); P.faccia([[a, Y_PODIO + 0.12, AP + 0.02], [b, Y_PODIO + 0.12, AP + 0.02], [b, Y_TRAB, AP + 0.02], [a, Y_TRAB, AP + 0.02]]); P.faccia([[a, Y_IMP, AP + 0.02], [b, Y_IMP, AP + 0.02], [b, Y_CORN - 1, AP + 0.02], [a, Y_CORN - 1, AP + 0.02]]);
      finestra(C, tc, 5.4, 0.55, 7.7, AP + 0.02, { ghiera: 0.18 });
      D.tinta(CHIARA); riquadro(D, tc - 0.95, tc + 0.95, 9.3, 11.8, AP + 0.02); riquadro(D, tc - 0.95, tc + 0.95, Y_IMP + 0.5, Y_CORN - 1.4, AP + 0.02);
      balaustra(C, Math.min(s * 6.15, s * 8.1), Math.max(s * 6.15, s * 8.1), AP + 0.35, Y_CORN, 0.9);
    }
  });

  // ----- la facciata: arco trionfale con quattro colonne giganti sui piedistalli, portale di bronzo, due ordini di edicole con
  // le statue fra le colonne, trabeazione coi dentelli, timpano con l'occhio a stella e le statue in cima -----
  C.dentro(lato(4), () => {
    const nW = 22.4, mz = 9.55, Yb = 7.4, Yc = 17.8, Ye = 20.2, Yp = 23.2, VR = 2.55, VI = 13.4, cel = cella('portale');
    P.tinta(PIETRA);
    for (const s of [-1, 1]) P.faccia([[s * mz, 1, 20.9], [s * mz, 1, nW], [s * mz, Yc, nW], [s * mz, Yc, 20.9]], null, [s, 0, 0]);
    const NA = 14 * FINE, NN = 6 * FINE + 2 * (2 - FINE), parete = [[-mz, Y_PODIO], [-VR, Y_PODIO]]; for (let i = 0; i <= NA; i++) { const a = Math.PI - Math.PI * i / NA; parete.push([VR * Math.cos(a), VI + VR * Math.sin(a)]); } parete.push([VR, Y_PODIO], [mz, Y_PODIO], [mz, Yc], [-mz, Yc]);
    const nicchie = []; for (const s of [-1, 1]) nicchie.push(sagomaArco(s * 6.3, 8.4, 0.62, 10.6, NN), sagomaArco(s * 6.3, 13.75, 0.6, 15.6, NN));
    P.forma(parete, nicchie, nW);
    for (const sag of nicchie) {
      const tc = (sag[0][0] + sag[1][0]) / 2, y0 = sag[0][1], bassa = y0 < 10, fusto = bassa ? 2.9 : 2.5, yt = y0 + fusto;
      conca(P, tc, y0, bassa ? 0.62 : 0.6, bassa ? 10.6 : 15.6, nW, 0.55, NN); statua(C, bassa ? (tc < 0 ? 'profeta' : 'levato') : (tc < 0 ? 'velata' : 'profeta'), tc, y0, nW - 0.2, bassa ? 2.35 : 2.1);
      // l'edicola: mensola, due colonnine, trabeazione, e sopra la cimasa (dritta in basso, curva in alto)
      D.tinta(CHIARA); D.scatola(tc - 1.25, tc + 1.25, y0 - 0.45, y0, nW, nW + 0.5, 'z-'); D.scatola(tc - 1.25, tc + 1.25, yt, yt + 0.3, nW, nW + 0.48, 'z-');
      for (const q of [-1, 1]) C.posa('colonnina', tc + q * 0.98, y0, nW + 0.25, 1, fusto / 2.9, 1);
      if (bassa) D.scatola(tc - 1.35, tc + 1.35, yt + 0.3, yt + 0.48, nW, nW + 0.58, 'z-');
      else { const arco = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.22 + 0.56 * i / 8); arco.push([tc + 2.1 * Math.cos(a), yt + 0.3 - 2.1 * Math.sin(Math.PI * 0.22) + 2.1 * Math.sin(a)]); } D.forma(arco, [], nW + 0.5); D.spalla(arco, nW + 0.5, nW, false); }
    }
    // il vano del portale: in fondo i battenti di bronzo fra gli stipiti di pietra a due fasce, l'architrave con la sua cimasa e il
    // traverso all'imposta della lunetta
    const vano = sagomaArco(0, Y_PODIO, VR, VI, NA), nB = nW - 1.2, YA = Y_PODIO + 7.65;
    P.tinta(PIETRA); P.spalla(vano, nW, nB, true); A.tinta('#ffffff'); A.forma(vano, [], nB, { uv: [cel[0], cel[1], cel[2], cel[3], -VR, Y_PODIO, VR, VI + VR] });
    for (const s of [-1, 1]) {
      P.tinta(CHIARA); P.scatola(Math.min(s * (VR - 0.42), s * VR), Math.max(s * (VR - 0.42), s * VR), Y_PODIO, VI, nB, nB + 0.44, 'z-y-');
      P.tinta(PIETRA); P.scatola(Math.min(s * (VR - 0.6), s * (VR - 0.42)), Math.max(s * (VR - 0.6), s * (VR - 0.42)), Y_PODIO, YA, nB, nB + 0.2, 'z-y-y+');
    }
    P.tinta(PIETRA); P.scatola(-VR + 0.42, VR - 0.42, YA, YA + 0.3, nB, nB + 0.2, 'z-'); P.tinta(CHIARA); P.scatola(-VR + 0.42, VR - 0.42, YA + 0.3, YA + 0.46, nB, nB + 0.52, 'z-'); P.scatola(-VR + 0.42, VR - 0.42, VI - 0.16, VI + 0.12, nB, nB + 0.36, 'z-');
    // i battenti in rilievo vero (non sul telefono, dove restano dipinti): cinque formelle per battente, ognuna con la sua cornice,
    // lo specchio a ottagono che sporge e la borchia; le borchie piccole sui traversi
    if (!C.telefono) {
      const B2 = C.m.metallo, y0 = Y_PODIO + 0.04, alto = (YA - 0.02 - y0) / 5;
      for (const s of [-1, 1]) {
        const a = Math.min(s * 0.03, s * (VR - 0.6)), b = Math.max(s * 0.03, s * (VR - 0.6));
        B2.tinta('#2c3d37'); B2.scatola(a, b, y0, YA - 0.02, nB + 0.02, nB + 0.07, 'z-');
        for (let j = 0; j < 5; j++) {
          const p0 = a + 0.13, p1 = b - 0.13, q0 = y0 + j * alto + 0.11, q1 = y0 + (j + 1) * alto - 0.11, cx = (p0 + p1) / 2, cy = (q0 + q1) / 2;
          const otto = (d, sm) => [[p0 + d + sm, q0 + d], [p1 - d - sm, q0 + d], [p1 - d, q0 + d + sm], [p1 - d, q1 - d - sm], [p1 - d - sm, q1 - d], [p0 + d + sm, q1 - d], [p0 + d, q1 - d - sm], [p0 + d, q0 + d + sm]];
          B2.tinta('#4a6458'); riquadro(B2, p0, p1, q0, q1, nB + 0.07, 0.09, 0.05);
          const fuori = otto(0.16, 0.26), dentro = otto(0.3, 0.2);
          B2.tinta('#3a4f46'); for (let i = 0; i < 8; i++) { const u = fuori[i], v = fuori[(i + 1) % 8], w = dentro[(i + 1) % 8], x = dentro[i]; B2.faccia([[u[0], u[1], nB + 0.07], [v[0], v[1], nB + 0.07], [w[0], w[1], nB + 0.16], [x[0], x[1], nB + 0.16]], null, [0, 0, 1]); }
          B2.tinta('#527063'); B2.forma(dentro, [], nB + 0.16); B2.tinta('#7c9a89'); B2.aggiungi(uovo(0.13, 0.13, 0.08, cx, cy, nB + 0.16, null, 6, 4));
        }
        B2.tinta('#6f8c7c'); for (let j = 0; j <= 5; j++) for (const x of [a + 0.065, (a + b) / 2, b - 0.065]) B2.aggiungi(uovo(0.035, 0.035, 0.03, x, Math.min(YA - 0.08, Math.max(y0 + 0.06, y0 + j * alto)), nB + 0.07, null, 4, 3));
      }
    }
    // l'archivolto a tre fasce in aggetto, la chiave a mensola con la testa scolpita, le figure distese nei pennacchi
    archivolto(P, 0, VI, [VR, VR + 0.3, VR + 0.66, VR + 0.94], [0.12, 0.24, 0.4], nW, NA, ['#f1ede3', CHIARA, CHIARA]);
    P.tinta(CHIARA); P.estruso([[nW, VI + VR - 0.2], [nW + 0.5, VI + VR - 0.2], [nW + 0.8, Yc - 0.5], [nW + 0.8, Yc], [nW, Yc]], -0.42, 0.42);
    P.scatola(-0.5, 0.5, Yc - 0.22, Yc, nW, nW + 0.88, 'z-y+');
    D.tinta(CHIARA); D.aggiungi(scolpita(testa()), sposta(0, VI + VR + 0.12, nW + 0.54).multiply(new THREE.Matrix4().makeRotationX(0.2)).multiply(scala(1.75)));
    for (const s of [-1, 1]) {
      /* la figura distesa sull'archivolto: a 52 gradi sull'estradosso, coi piedi verso l'imposta e il capo verso la chiave */
      { const a = 52 * Math.PI / 180, R = VR + 0.94; D.tinta(CHIARA); D.aggiungi(scolpita(distesa(R)), sposta(s * R * Math.cos(a), VI + R * Math.sin(a), nW + 0.04).multiply(giroZ(s * (a - Math.PI / 2))).multiply(scala(-s, 1, 1))); }
      // l'ordine minore: lesena accanto al vano e trabeazione che corre fino al canto, dietro le colonne
      lesena(C, s * 3.12, Y_PODIO, 12.6, nW, 0.42, 0.22);
      const a = Math.min(s * (VR + 0.02), s * mz), b = Math.max(s * (VR + 0.02), s * mz);
      P.tinta(CHIARA); P.scatola(a, b, 12.6, 13, nW, nW + 0.24, 'z-'); P.scatola(a, b, 13, VI, nW, nW + 0.4, 'z-');
      // il muretto fra i due piedistalli, col tondo
      P.tinta(PIETRA); P.scatola(s * 6.3 - 1, s * 6.3 + 1, Y_PODIO, Yb - 0.1, nW, 23.2, 'z-y-'); patera(C, s * 6.3, 5.55, 0.64, 23.2, 0.09);
    }
    // piedistalli, colonne giganti e le lesene di risposta sul muro
    for (const t of [-8.3, -4.3, 4.3, 8.3]) {
      P.tinta(PIETRA); P.scatola(t - 1, t + 1, 1, Yb, nW, 23.7, 'z-y-');
      P.tinta(CHIARA); P.scatola(t - 1.1, t + 1.1, Y_PODIO, Y_PODIO + 0.5, nW, 23.8, 'z-y-'); P.scatola(t - 1.12, t + 1.12, Yb - 0.4, Yb, nW, 23.82, 'z-');
      D.tinta(CHIARA); riquadro(D, t - 0.7, t + 0.7, Y_PODIO + 0.85, Yb - 0.7, 23.7);
      C.posa('colonna grande', t, Yb, 22.9);
      P.tinta(CHIARA); P.scatola(t - 0.6, t + 0.6, Yb, Yc, nW - 0.02, nW + 0.14, 'z-y-y+');
    }
    // la trabeazione maggiore: architrave, fregio, dentelli, cornice
    /* architrave a due fasce con la cimasa; sottocornice a due fasce; ovolo e corona della cornice */
    P.tinta(CHIARA); P.scatola(-9.92, 9.92, Yc, 18.12, 20.9, 23.66, 'z-'); P.scatola(-9.97, 9.97, 18.12, 18.42, 20.9, 23.73, 'z-y-'); P.scatola(-10.06, 10.06, 18.42, 18.55, 20.9, 23.84, 'z-');
    P.scatola(-10.02, 10.02, 19.3, 19.42, 20.9, 23.76, 'z-'); P.scatola(-10.16, 10.16, 19.42, 19.55, 20.9, 23.9, 'z-');
    P.scatola(-10.42, 10.42, 19.75, 19.87, 20.9, 24.14, 'z-'); P.scatola(-10.6, 10.6, 19.87, Ye, 20.9, 24.35, 'z-');
    P.tinta(PIETRA); P.scatola(-9.9, 9.9, 18.55, 19.3, 20.9, 23.62, 'z-y-y+'); P.scatola(-10, 10, 19.55, 19.75, 20.9, 23.7, 'z-y-y+');
    D.tinta(CHIARA); for (let q = -22; q <= 22; q++) D.scatola(q * 0.45 - 0.12, q * 0.45 + 0.12, 19.55, 19.75, 23.7, 24, 'z-y+');
    // il timpano
    const entro = [[-8.3, Ye + 0.42], [8.3, Ye + 0.42], [0, Yp - 0.55]], entro2 = allarga(entro, -0.26);
    P.tinta(PIETRA); P.forma([[-9.9, Ye], [9.9, Ye], [0, Yp - 0.2]], [], 23.62);
    P.tinta(CHIARA); P.forma([[-10.6, Ye], [10.6, Ye], [0, Yp]], [entro], 24.35); P.forma(entro, [entro2], 23.98); P.tinta(PIETRA); P.spalla(entro, 24.35, 23.98, true); P.spalla(entro2, 23.98, 23.62, true);
    occhio(C, 0, Ye + 1.3, 0.68, 23.62);
    for (const s of [-1, 1]) Pb.falda([[s * 10.6, Ye, 24.35], [0, Yp, 24.35], [0, Yp - 0.9, AP_T], [s * 10.6, Ye, 18]]);
    P.tinta(CHIARA); P.scatola(-0.7, 0.7, Yp - 0.15, Yp + 0.5, 23.2, 24.4, 'y-'); P.scatola(-0.5, 0.5, Yp + 0.5, Yp + 1.1, 23.35, 24.3, 'y-'); statua(C, 'velata', 0, Yp + 1.1, 23.85, 3.3);
    for (const s of [-1, 1]) {
      P.scatola(s * 10 - 0.55, s * 10 + 0.55, Ye, Ye + 0.9, 23.3, 24.4, 'y-'); statua(C, 'angelo', s * 10, Ye + 0.9, 23.85, 2.8, s * 0.3);
      D.tinta(CHIARA); D.scatola(s * 5 - 0.4, s * 5 + 0.4, Yp - 1.6, Yp - 0.95, 23.4, 24.3, 'y-'); statua(C, s < 0 ? 'levato' : 'profeta', s * 5, Yp - 0.95, 23.85, 2.2, s * 0.15);
    }
  });

  // ----- l'attico dietro i timpani e il tetto di piombo del deambulatorio -----
  P.tinta(PIETRA); P.muri(ottagono(AP_A), Y_CORN, Y_ATT - 0.3); P.tinta(CHIARA); P.muri(ottagono(AP_A + 0.22), Y_ATT - 0.3, Y_ATT); P.tappo(ottagono(AP_A + 0.22), Y_ATT - 0.3, false, [ottagono(AP_A)]); P.tappo(ottagono(AP_A + 0.22), Y_ATT, true, [ottagono(AP_A - 0.6)]);
  for (let k = 0; k < 8; k++) C.dentro(lato(k), () => {
    Pb.falda([[-(AP_A - 0.6) * T8, Y_ATT, AP_A - 0.6], [(AP_A - 0.6) * T8, Y_ATT, AP_A - 0.6], [AP_T * T8, 22.3, AP_T], [-AP_T * T8, 22.3, AP_T]]);
    if (k % 4) for (const s of [-1, 1]) { D.tinta(CHIARA); riquadro(D, s * 6.95 - 0.9, s * 6.95 + 0.9, Y_CORN + 1.15, Y_ATT - 0.6, AP_A); }
  });

  // ----- le sedici volute: due per lato del tamburo, di taglio, ciascuna con la statua sul suo dado -----
  for (let k = 0; k < 8; k++) C.dentro(lato(k), () => { for (const s of [-1, 1]) { C.posa('voluta', s * 4, Y_ATT, AP_T); statua(C, ['profeta', 'velata', 'levato'][(k * 2 + (s > 0 ? 1 : 0)) % 3], s * 4, Y_ATT + 5.1, AP_T + 4.7, 2.7, s * 0.2); } });

  // ----- il tamburo: zoccolo, sedici finestroni a coppie fra le lesene, trabeazione a mensole, balaustra -----
  const mezzaT = AP_T * T8, celV = cella('vetrata');
  P.tinta(PIETRA); P.muri(ottagono(AP_T + 0.2), Y_ATT - 0.6, 22.1); P.tinta(CHIARA); P.prisma(ottagono(AP_T + 0.34), 22.1, 22.35, true, true);
  for (let k = 0; k < 8; k++) C.dentro(lato(k), () => {
    const fori = [sagomaArco(-1.95, 22.6, 1.15, 27.25), sagomaArco(1.95, 22.6, 1.15, 27.25)];
    P.tinta(PIETRA); P.forma([[-mezzaT, 22.35], [mezzaT, 22.35], [mezzaT, Y_TAMB], [-mezzaT, Y_TAMB]], fori, AP_T);
    for (const sag of fori) {
      const tc = (sag[0][0] + sag[1][0]) / 2, fuori = sagomaArco(tc, 22.35, 1.45, 27.25);
      P.tinta(PIETRA); P.spalla(sag, AP_T, AP_T - 0.45, true); V.forma(sag, [], AP_T - 0.45, { uv: [celV[0], celV[1], celV[2], celV[3], tc - 1.15, 22.6, tc + 1.15, 28.4] });
      P.tinta(CHIARA); P.forma(fuori, [sag.map((q, j) => j < 2 ? [q[0], q[1] + 0.001] : q)], AP_T + 0.14); P.spalla(fuori, AP_T + 0.14, AP_T, false);
      D.tinta(CHIARA); D.scatola(tc - 0.22, tc + 0.22, 28.3, Y_TAMB, AP_T, AP_T + 0.32, 'z-'); D.scatola(tc - 1.15, tc + 1.15, 23.4, 23.52, AP_T - 0.4, AP_T - 0.2);
    }
    lesena(C, 0, 22.35, Y_TAMB, AP_T, 0.36, 0.2);
    for (const s of [-1, 1]) lesena(C, s * (mezzaT - 0.36), 22.35, Y_TAMB, AP_T, 0.36, 0.2);
    D.tinta(CHIARA); for (let q = -5; q <= 5; q++) D.scatola(q * 0.86 - 0.14, q * 0.86 + 0.14, 30.15, 30.52, AP_T + 0.4, AP_T + 0.88, 'z-y+');
    balaustra(C, -12 * T8, 12 * T8, 12, Y_BAL, 0.95, 0.43);
  });
  P.tinta(CHIARA); P.prisma(ottagono(AP_T + 0.2), Y_TAMB, Y_TAMB + 0.45, false, true); P.prisma(ottagono(AP_T + 0.46), 30.15, 30.52, false, true); P.prisma(ottagono(AP_T + 0.95), 30.52, Y_BAL, true, true);
  P.tinta(PIETRA); P.muri(ottagono(AP_T + 0.14), Y_TAMB + 0.45, 30.15);
  for (let k = 0; k < 8; k++) C.dentro(giroY((k + 0.5) * Math.PI / 4), () => { D.tinta(CHIARA); D.scatola(-0.3, 0.3, Y_BAL, Y_BAL + 1.25, 12.68, 13.28, 'y-'); D.giro([[0.22, Y_BAL + 1.25], [0.28, Y_BAL + 1.5], [0.12, Y_BAL + 1.78], [0, Y_BAL + 1.82]], { cz: 12.98, seg: 6, spigolo: 80 }); });

  // ----- l'attico arretrato sopra la balaustra, tondo, con sedici lesene piatte e le specchiature; poi la cornice della cupola -----
  P.tinta(PIETRA); P.giro([[R_CUP + 0.12, Y_BAL], [R_CUP + 0.12, 34.5]], { seg: 48, spigolo: 20 });
  P.tinta(CHIARA); P.giro([[R_CUP + 0.12, 34.5], [R_CUP + 0.3, 34.5], [R_CUP + 0.3, 34.75], [R_CUP + 0.8, 34.95], [R_CUP + 0.8, Y_CUP], [R_CUP - 0.1, Y_CUP]], { seg: 48, spigolo: 20 });
  for (let q = 0; q < 16; q++) {
    C.dentro(giroY(q * Math.PI / 8), () => { P.tinta(CHIARA); P.scatola(-0.42, 0.42, Y_BAL, 34.5, R_CUP, R_CUP + 0.3, 'z-y-y+'); });
    C.dentro(giroY((q + 0.5) * Math.PI / 8), () => { D.tinta(CHIARA); riquadro(D, -1.25, 1.25, 32.3, 34.05, R_CUP + 0.1, 0.12, 0.08); });
  }

  // ----- la cupola grande: calotta di piombo rialzata con trentadue costoloni veri, otto abbaini bassi -----
  const profilo = calotta(R_CUP, 12.2, Y_CUP, 3.7, 14), verso = q => { const x = q[0] / R_CUP, y = (q[1] - Y_CUP) / 12.2 * (R_CUP / 12.2), l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  Pb.tinta('#ffffff'); Pb.giro(profilo, { seg: 64, uGiri: 32, vPasso: 1 / 6 });
  for (let q = 0; q < 32; q++) C.dentro(giroY(TAU * (q + 0.5) / 32), () => {
    Pb.tinta('#f1f4f4');
    for (let j = 0; j < profilo.length - 1; j++) {
      const a = profilo[j], b = profilo[j + 1], na = verso(a), nb = verso(b), wa = 0.05 + 0.11 * a[0] / R_CUP, wb = 0.05 + 0.11 * b[0] / R_CUP, ca = [0, a[1] + na[1] * 0.17, a[0] + na[0] * 0.17], cb = [0, b[1] + nb[1] * 0.17, b[0] + nb[0] * 0.17];
      Pb.faccia([[-wa, a[1], a[0]], ca, cb, [-wb, b[1], b[0]]], null, [-1, na[1] * 0.5, na[0] * 0.5]); Pb.faccia([ca, [wa, a[1], a[0]], [wb, b[1], b[0]], cb], null, [1, na[1] * 0.5, na[0] * 0.5]);
    }
  });
  for (let k = 0; k < 8; k++) C.dentro(lato(k), () => {
    Pb.tinta('#e6eaea'); Pb.scatola(-0.55, 0.55, 37.2, 38.9, 9.6, 11.15, 'z-y-'); Pb.scatola(-0.68, 0.68, 38.9, 39.06, 9.6, 11.3, 'z-');
    P.tinta(SCURO); P.forma(sagomaArco(0, 37.55, 0.3, 38.3, 6), [], 11.17);
  });

  // ----- la lanterna: anello con la balaustra e gli obelischi, otto pilastri coi contrafforti a ricciolo, archi vetrati,
  // cornice, cupolino a costoloni e in cima la Vergine di bronzo -----
  const YL = Y_LANT;
  P.tinta(CHIARA); P.giro([[3.6, YL - 0.4], [4, YL - 0.1], [4, YL + 0.25], [1.9, YL + 0.25]], { seg: 24 * FINE, spigolo: 20 });
  P.tinta('#dedad0'); P.giro([[1.95, YL + 0.25], [1.95, YL + 5.9]], { seg: 16 * FINE, spigolo: 20 });
  /* la cornice della lanterna: architrave, fregio, sottocornice e gocciolatoio */
  P.tinta(CHIARA); P.giro([[1.95, YL + 5.9], [2.62, YL + 5.9], [2.62, YL + 6.12], [2.9, YL + 6.18], [2.9, YL + 6.5], [3.08, YL + 6.56], [3.08, YL + 6.68], [3.25, YL + 6.74], [3.25, YL + 7], [2.4, YL + 7], [2.4, YL + 7.3], [2.2, YL + 7.3]], { seg: 24 * FINE, spigolo: 20 });
  Pb.tinta('#ffffff'); Pb.giro(calotta(2.3, 2.7, YL + 7.3, 0.4, 7), { seg: 16 * FINE, uGiri: 8, vPasso: 1 / 3 });
  P.tinta(CHIARA); P.giro([[0.45, YL + 9.85], [0.62, YL + 9.95], [0.62, YL + 10.45], [0.5, YL + 10.52], [0.5, YL + 10.9], [0, YL + 10.9]], { seg: 8 * FINE, spigolo: 20 });
  /* la Vergine col bastone da Capitana da Mar, di bronzo verde, guarda il Canal Grande */
  { const posa = sposta(0, YL + 10.9, 0).multiply(giroY(Math.PI)).multiply(scala(3.3 / 1.85)), corona = [], giroStelle = [];
    B.tinta('#5f8470'); B.aggiungi(figura({ velo: true, libro: false, asta: 2.3 }), posa);
    /* la corona di dodici stelle attorno al capo, d'oro */
    for (let i = 0; i <= 12; i++) { const a = TAU * i / 12; giroStelle.push([0.27 * Math.cos(a), 1.74 + 0.27 * Math.sin(a), -0.1, 0.012]); if (i < 12) corona.push(uovo(0.04, 0.04, 0.022, 0.27 * Math.cos(a), 1.74 + 0.27 * Math.sin(a), -0.1, null, 4, 3)); }
    corona.push(condotto(giroStelle, 4, null)); C.m.oro.aggiungi(fondi(corona), posa); }
  for (let k = 0; k < 8; k++) {
    C.dentro(giroY((k + 0.5) * Math.PI / 4), () => finestra(C, 0, YL + 0.9, 0.5, YL + 4.2, 1.95, { rilievo: 0.1, ghiera: 0.14, seg: 6, cella: 'vetrata' }));
    C.dentro(giroY(k * Math.PI / 4), () => {
      P.tinta(CHIARA); P.scatola(-0.3, 0.3, YL + 0.25, YL + 5.9, 1.85, 2.75, 'z-y-y+');
      P.estruso([[2.75, YL + 0.25], [3.55, YL + 0.25], [3.55, YL + 1], [3.1, YL + 1.45], [2.75, YL + 1.45]], -0.2, 0.2); P.estruso([[2.75, YL + 1.45], [3.1, YL + 1.45], [2.97, YL + 3.4], [2.75, YL + 4.6]], -0.2, 0.2);
      C.posa('capitello lesena', 0, YL + 5.2, 2.72, 0.62, 0.7 / 1.2, 0.62);
    });
    C.dentro(giroY((k + 0.5) * Math.PI / 4), () => { D.tinta(CHIARA); D.scatola(-0.2, 0.2, YL + 0.25, YL + 1.3, 3.58, 3.98, 'y-'); D.giro([[0.17, YL + 1.3], [0.03, YL + 2.9]], { cz: 3.78, seg: 4, spigolo: 20 }); });
  }
  D.tinta(CHIARA); D.giro([[3.66, YL + 1.03], [3.9, YL + 1.03], [3.9, YL + 1.17], [3.66, YL + 1.17], [3.66, YL + 1.03]], { seg: 24, spigolo: 20 });
  for (let k = 0; k < 32; k++) { const a = TAU * (k + 0.5) / 32; C.posa('balaustro', 3.78 * Math.sin(a), YL + 0.25, 3.78 * Math.cos(a), 1, 0.8, 1); }

  // ----- presbiterio, absidi, cupola minore -----
  P.tinta(PIETRA); P.scatola(-9.5, 9.5, 1, Y_ATT, 18.5, 33, 'y-y+'); P.tinta(CHIARA); P.scatola(-9.95, 9.95, Y_ATT, Y_ATT + 0.6, 18.1, 33.45, 'y+'); Pb.tinta('#ffffff'); Pb.falda([[-9.95, Y_ATT + 0.6, 18.1], [-9.95, Y_ATT + 0.6, 33.45], [9.95, Y_ATT + 0.6, 33.45], [9.95, Y_ATT + 0.6, 18.1]]);
  for (const s of [-1, 1]) {
    const o = { cx: s * 9.5, cz: 26, a0: s > 0 ? 0 : Math.PI, a1: s > 0 ? Math.PI : TAU, seg: 16, spigolo: 20 }, verso = g => sposta(s * 9.5, 0, 26).multiply(giroY(s * Math.PI / 2 + g * Math.PI / 180));
    P.tinta(ZOCCOLO); P.giro([[7.1, 1], [7.1, Y_PODIO], [7, Y_PODIO]], o);
    P.tinta(PIETRA); P.giro([[7, Y_PODIO], [7, 16.6]], o);
    P.tinta(CHIARA); P.giro([[7, Y_TRAB], [7.12, Y_TRAB], [7.12, Y_IMP - 0.2], [7.32, Y_IMP - 0.2], [7.32, Y_IMP], [7, Y_IMP]], o); P.giro([[7, 16.6], [7.15, 16.6], [7.15, 17.3], [7.6, 17.5], [7.6, Y_CORN], [7, Y_CORN]], o);
    Pb.tinta('#ffffff'); Pb.giro([[7.6, Y_CORN], [3.6, 20.3], [0.4, 21.4]], { ...o, uGiri: 8, vPasso: 1 / 6 });
    for (const g of [-52, 0, 52]) C.dentro(verso(g), () => { finestra(C, 0, 6.2, 0.8, 9.6, 7, { ghiera: 0.2 }); finestraRetta(C, 0, 13.8, 1.3, 2.1, 7); });
    for (const g of [-78, -26, 26, 78]) C.dentro(verso(g), () => { lesena(C, 0, Y_PODIO, Y_TRAB, 7, 0.42, 0.14); P.tinta(CHIARA); P.scatola(-0.42, 0.42, Y_IMP, 16.6, 6.95, 7.12, 'z-y-y+'); });
  }
  {
    const o = { cx: 0, cz: 26, seg: 32, spigolo: 20 }, Y0 = Y_ATT + 0.6;
    P.tinta(CHIARA); P.giro([[6.5, Y0], [6.5, 27.6], [6.65, 27.6], [6.65, 28], [7, 28.2], [7, 28.6], [6.3, 28.6]], o);
    Pb.tinta('#ffffff'); Pb.giro(calotta(6.4, 6.9, 28.6, 1.3, 10), { ...o, uGiri: 16, vPasso: 1 / 5 });
    P.tinta(CHIARA); P.giro([[1.35, 35.2], [1.6, 35.3], [1.6, 35.55], [1.05, 35.55], [1.05, 37.9], [1.4, 38], [1.4, 38.3], [1.1, 38.3]], { cx: 0, cz: 26, seg: 12, spigolo: 20 });
    Pb.giro(calotta(1.12, 1.4, 38.3, 0.15, 5), { cx: 0, cz: 26, seg: 12, uGiri: 4, vPasso: 1 / 3 });
    P.giro([[0.3, 39.5], [0.3, 39.72], [0, 39.72]], { cx: 0, cz: 26, seg: 6, spigolo: 20 }); statua(C, 'santo', 0, 39.7, 26, 1.9);
    for (let k = 0; k < 8; k++) {
      C.dentro(sposta(0, 0, 26).multiply(giroY((k + 0.5) * Math.PI / 4)), () => finestraRetta(C, 0, 23.7, 1.05, 2.5, 6.5));
      C.dentro(sposta(0, 0, 26).multiply(giroY(k * Math.PI / 4)), () => { P.tinta(CHIARA); P.estruso([[1.05, 35.55], [1.7, 35.55], [1.7, 35.9], [1.22, 37.2], [1.05, 37.6]], -0.1, 0.1); });
    }
    for (let k = 0; k < 6; k++) C.dentro(sposta(0, 0, 26).multiply(giroY((k + 0.5) * Math.PI / 3)), () => finestra(C, 0, 36, 0.24, 37.3, 1.04, { nuda: true, seg: 5 }));
  }

  // ----- i due campanili gemelli dietro: fusto bianco con tre arcate cieche strette per lato, cella con la bifora e la cimasa
  // curva, tamburo tondo, cupolino a bulbo di piombo, lanternino e croce -----
  for (const s of [-1, 1]) C.dentro(sposta(s * 8.8, 0, 35), () => {
    const M2 = 2.2, celO = cella('orologio');
    P.tinta(CHIARA); P.scatola(-M2, M2, 1, 22.4, -M2, M2, 'y-y+'); P.scatola(-M2 - 0.2, M2 + 0.2, 22, 22.4, -M2 - 0.2, M2 + 0.2);
    P.scatola(-M2 - 0.22, M2 + 0.22, 32, 32.3, -M2 - 0.22, M2 + 0.22); P.scatola(-M2 - 0.45, M2 + 0.45, 32.3, 32.6, -M2 - 0.45, M2 + 0.45);
    P.scatola(-2.3, 2.3, 37, 37.25, -2.3, 2.3); P.scatola(-2.55, 2.55, 37.25, 37.5, -2.55, 2.55);
    P.tinta('#34312d'); P.scatola(-1.55, 1.55, 32.6, 37, -1.55, 1.55, 'y-y+');
    for (let k = 0; k < 4; k++) C.dentro(giroY(k * Math.PI / 2), () => {
      const archi = [-1.25, 0, 1.25].map(t => sagomaArco(t, 23.2, 0.4, 28.4, 5)), bifora = [sagomaArco(-0.52, 34.2, 0.4, 35.5, 6), sagomaArco(0.52, 34.2, 0.4, 35.5, 6)];
      P.tinta(CHIARA); P.forma([[-M2, 22.4], [M2, 22.4], [M2, 32], [-M2, 32]], archi, M2);
      for (const sag of archi) { P.tinta('#ebe6da'); P.forma(sag, [], M2 - 0.14); P.tinta(OMBRA); P.spalla(sag, M2, M2 - 0.14, true); }
      // l'orologio verso fuori (un campanile solo) e le finestrelle
      if (s > 0 && k === 1) { A.tinta('#ffffff'); A.faccia([[-0.85, 29.6, M2 + 0.03], [0.85, 29.6, M2 + 0.03], [0.85, 31.3, M2 + 0.03], [-0.85, 31.3, M2 + 0.03]], [[celO[0], celO[1]], [celO[2], celO[1]], [celO[2], celO[3]], [celO[0], celO[3]]]); }
      P.tinta(SCURO); P.forma(sagomaArco(0, 14 + k, 0.22, 15 + k, 5), [], M2 + 0.02);
      // la cella campanaria
      P.tinta(CHIARA); P.forma([[-2.05, 32.6], [2.05, 32.6], [2.05, 37], [-2.05, 37]], bifora, 2.05); for (const sag of bifora) P.spalla(sag, 2.05, 1.55, true);
      for (const t of [-1.7, 1.7]) P.scatola(t - 0.35, t + 0.35, 32.6, 37, 2.03, 2.18, 'z-y-y+');
      D.tinta(CHIARA); D.scatola(-0.95, 0.95, 33.5, 34.2, 1.85, 2.12); D.scatola(-1.1, 1.1, 36.2, 36.4, 2.05, 2.2, 'z-'); C.posa('colonnina', 0, 34.2, 2.1, 0.7, 1.3 / 2.9, 0.7);
      const cimasa = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.2 + 0.6 * i / 8); cimasa.push([2.9 * Math.cos(a), 37.5 - 2.9 * Math.sin(Math.PI * 0.2) + 2.9 * Math.sin(a)]); }
      P.tinta(CHIARA); P.forma(cimasa, [], 2.45); P.spalla(cimasa, 2.45, 1.6, false);
    });
    P.tinta(CHIARA); P.giro([[1.7, 37.5], [1.7, 39.1], [1.92, 39.1], [1.92, 39.35], [1.75, 39.35]], { seg: 12, spigolo: 20 });
    Pb.tinta('#ffffff'); Pb.giro([[1.75, 39.35], [2.02, 39.9], [2.02, 40.6], [1.62, 41.5], [0.95, 42.25], [0.42, 42.7]], { seg: 12, uGiri: 6, vPasso: 1 / 4, spigolo: 60 });
    P.tinta(CHIARA); P.giro([[0.42, 42.65], [0.42, 43.5], [0.58, 43.5], [0.58, 43.68], [0.4, 43.68]], { seg: 8, spigolo: 20 }); Pb.giro([[0.42, 43.68], [0.32, 44.05], [0.1, 44.35], [0, 44.4]], { seg: 8, uGiri: 2, vPasso: 1 / 3, spigolo: 60 });
    B.tinta('#3b3f3a'); B.scatola(-0.05, 0.05, 44.3, 45.7, -0.05, 0.05); B.scatola(-0.38, 0.38, 45.1, 45.21, -0.05, 0.05);
  });

  // ----- coro e annessi dietro -----
  P.tinta(PIETRA); P.scatola(-6.5, 6.5, 1, 17.6, 33, 43.8, 'y-y+z-'); P.tinta(CHIARA); P.scatola(-6.9, 6.9, 17.6, 18.3, 33, 44.2, 'z-');
  Pb.tinta('#ffffff'); Pb.falda([[-6.9, 18.3, 33], [-6.9, 18.3, 44.2], [0, 20.6, 40.3], [0, 20.6, 33]]); Pb.falda([[6.9, 18.3, 44.2], [6.9, 18.3, 33], [0, 20.6, 33], [0, 20.6, 40.3]]); Pb.falda([[-6.9, 18.3, 44.2], [6.9, 18.3, 44.2], [0, 20.6, 40.3]]);
  finestra(C, 0, 11.8, 1.2, 15, 43.8, { cella: 'vetrata' });
  P.tinta(INTONACO); P.scatola(-14.8, -6.5, 1, 9.6, 37, 43.8, 'y-y+x+'); P.scatola(-14.8, -11, 1, 9.6, 35.6, 37, 'y-y+z+'); P.scatola(-4.13, 6.55, 1, 9.6, 43.8, 48.2, 'y-y+z-');
  P.tinta(CHIARA); P.scatola(-15, -6.5, 9.6, 9.85, 35.4, 44, 'x+'); P.scatola(-4.33, 6.75, 9.6, 9.85, 43.8, 48.4, 'z-');
  tegole(C, [[-15, 9.85, 35.4], [-15, 9.85, 44], [-6.5, 11.6, 44], [-6.5, 11.6, 35.4]]); tegole(C, [[-4.33, 9.85, 48.4], [6.75, 9.85, 48.4], [6.75, 11.3, 43.8], [-4.33, 11.3, 43.8]]);
  P.tinta(INTONACO); P.faccia([[-15, 9.85, 44], [-6.5, 9.85, 44], [-6.5, 11.6, 44]], null, [0, 0, 1]); P.faccia([[-15, 9.85, 35.4], [-6.5, 9.85, 35.4], [-6.5, 11.6, 35.4]], null, [0, 0, -1]);
  for (const x of [-4.33, 6.75]) P.faccia([[x, 9.85, 48.4], [x, 9.85, 43.8], [x, 11.3, 43.8]], null, [x < 0 ? -1 : 1, 0, 0]);

  // ----- la gradinata che dal sagrato scende nel Canal Grande: otto gradini, gli ultimi verdi d'alga sotto il pelo dell'acqua -----
  for (let k = 1; k <= 8; k++) { const y = 1 - 0.2 * k; P.tinta(y > 0.5 ? '#e2ded3' : y > 0.15 ? '#b9b8a6' : '#76806a'); P.scatola(-13.2, 14.57, -1.5, y, -40.12 - 0.38 * k, -40.12 - 0.38 * (k - 1), 'y-z+'); }
}

// Una falda di coppi: la cella dell'atlante non si ripete, quindi la falda si taglia a strisce larghe quanto la cella.
function tegole(C, pt) {
  let N = normale(pt); if (!N) return; if (N[1] < 0) { pt = pt.slice().reverse(); N = [-N[0], -N[1], -N[2]]; }
  let ax = N[2], az = -N[0]; const la = Math.hypot(ax, az); if (la < 1e-5) { ax = 1; az = 0; } else { ax /= la; az /= la; }
  const bx = N[1] * az, by = N[2] * ax - N[0] * az, bz = -N[1] * ax, o = pt[0], cel = cella('coppi'), LARGA = 6.3;
  const loc = pt.map(p => [(p[0] - o[0]) * ax + (p[2] - o[2]) * az, (p[0] - o[0]) * bx + (p[1] - o[1]) * by + (p[2] - o[2]) * bz]);
  const a0 = Math.min(...loc.map(q => q[0])), a1 = Math.max(...loc.map(q => q[0])), b0 = Math.min(...loc.map(q => q[1])), lunga = Math.max(6.4, Math.max(...loc.map(q => q[1])) - b0);
  const taglia = (pol, valore, segno) => { const u = []; for (let j = 0; j < pol.length; j++) { const p = pol[j], q = pol[(j + 1) % pol.length], dp = (p[0] - valore) * segno, dq = (q[0] - valore) * segno; if (dp >= 0) u.push(p); if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const f = dp / (dp - dq); u.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } } return u; };
  for (let s = a0; s < a1 - 1e-4; s += LARGA) {
    const pol = taglia(taglia(loc, s, 1), s + LARGA, -1); if (pol.length < 3) continue;
    C.m.atlante.tinta('#ffffff'); C.m.atlante.faccia(pol.map(q => [o[0] + q[0] * ax + q[1] * bx, o[1] + q[1] * by, o[2] + q[0] * az + q[1] * bz]), pol.map(q => [cel[0] + (q[0] - s) / 6.4 * (cel[2] - cel[0]), cel[1] + (q[1] - b0) / lunga * (cel[3] - cel[1])]), [0, 1, 0]);
  }
}

// =====================================================================================================================
// LA DOGANA
// =====================================================================================================================
const daAsse = (u, v) => [DOG.o[0] + u * DOG.ux - v * DOG.uz, DOG.o[1] + u * DOG.uz + v * DOG.ux];
// costruisce nel riferimento di un muro da a a b: t lungo il muro (da 0 a l), n in fuori; verso = 1 se il muro guarda verso rif
function lungo(C, a, b, rif, verso, fn) {
  let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  if ((-dz * (rif[0] - a[0]) + dx * (rif[1] - a[1])) * verso < 0) return lungo(C, b, a, rif, verso, (ll) => fn(ll, true));
  C.dentro(new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), SU, new THREE.Vector3(-dz, 0, dx)).setPosition(a[0], 0, a[1]), () => fn(l, false));
}
// un tratto di muro senza rilievi: 'muro' (intonaco con le toppe di mattone) o 'bugnato' (pietra a corsi). La cella vale otto metri:
// i tratti lunghi si spezzano e i pezzi si specchiano a turno, così le giunte non si vedono
function parete(C, t0, t1, nome = 'muro', y0 = 1, y1 = Y_FASCIA, n = 0) {
  const cel = cella(nome), alta = nome === 'muro' ? 9.14 : 8.64, quanti = Math.max(1, Math.round((t1 - t0) / 8)), w = (t1 - t0) / quanti, vv = y => cel[1] + (cel[3] - cel[1]) * Math.min(1, (y - 1) / alta);
  C.m.atlante.tinta('#ffffff');
  for (let q = 0; q < quanti; q++) {
    const a = t0 + q * w, b = a + w; let ua = cel[0], ub = cel[0] + (cel[2] - cel[0]) * Math.min(1, w / 8); if (q % 2) [ua, ub] = [ub, ua];
    C.m.atlante.faccia([[a, y0, n], [b, y0, n], [b, y1, n], [a, y1, n]], [[ua, vv(y0)], [ub, vv(y0)], [ub, vv(y1)], [ua, vv(y1)]]);
  }
}
// un varco della Dogana: la mostra di pietra a bugne in rilievo sul muro, la porta verde e la lunetta di vetro (che di sera si
// accende) un po' più indietro; `testa` aggiunge il mascherone in chiave
function varco(C, tc, o = {}) {
  const A = C.m.atlante, D = C.m.minuta, cel = cella('porta'), uv = [cel[0], cel[1], cel[2], cel[3], tc - 2.2, 1, tc + 2.2, 8.15], liscio = [cel[0] + 0.004, cel[3] - 0.004];
  const fuori = sagomaArco(tc, 1, 2.1, 5.25, 12), porta = [[tc - 0.95, 1.02], [tc + 0.95, 1.02], [tc + 0.95, 4.5], [tc - 0.95, 4.5]], lunetta = mezzoDisco(tc, 5.25, 1.3, 10);
  A.tinta('#ffffff'); A.forma(fuori, [porta, lunetta], 0.16, { uv }); A.forma(porta, [], 0.02, { uv });
  A.tinta('#d6d2c6'); A.spalla(fuori, 0.16, 0, false, liscio); A.spalla(porta, 0.16, 0.02, true, liscio); A.spalla(lunetta, 0.16, 0.02, true, liscio);
  C.m.vetro.forma(lunetta, [], 0.02, { uv });
  if (o.testa) { D.tinta(CHIARA); D.scatola(tc - 0.3, tc + 0.3, 6.45, 7.45, 0.16, 0.42, 'z-'); D.scatola(tc - 0.2, tc + 0.2, 6.2, 6.45, 0.16, 0.34, 'z-y+'); }
}
// ciò che corona un muro fra t0 e t1: la fascia di pietra, poi il parapetto (di mattoni con la copertina, oppure di pietra coi merli)
function corona(C, t0, t1, merli = false) {
  const P = C.m.pietra, A = C.m.atlante, D = C.m.minuta, cel = cella('mattoni');
  P.tinta(CHIARA); P.scatola(t0, t1, Y_FASCIA, Y_FASCIA + 0.25, -0.02, 0.18, 'z-'); P.scatola(t0, t1, Y_FASCIA + 0.25, Y_GRONDA, -0.02, 0.4, 'z-');
  if (merli) {
    P.tinta(PIETRA); P.scatola(t0, t1, Y_GRONDA, Y_GRONDA + 0.7, -0.4, 0.08, 'y-'); P.tinta(CHIARA); P.scatola(t0, t1, Y_GRONDA + 0.7, Y_GRONDA + 0.85, -0.45, 0.14);
    const quanti = Math.max(1, Math.round((t1 - t0) / 1.15)), passo = (t1 - t0) / quanti;
    D.tinta(CHIARA); for (let q = 0; q < quanti; q++) { const t = t0 + (q + 0.5) * passo; D.scatola(t - 0.33, t + 0.33, Y_GRONDA + 0.85, Y_PAR + 0.15, -0.36, 0.05, 'y-'); D.scatola(t - 0.38, t + 0.38, Y_PAR + 0.15, Y_PAR + 0.27, -0.41, 0.1); }
    return;
  }
  const quanti = Math.max(1, Math.round((t1 - t0) / 4)), w = (t1 - t0) / quanti;
  A.tinta('#ffffff');
  for (let q = 0; q < quanti; q++) { const a = t0 + q * w, b = a + w; let ua = cel[0], ub = cel[2]; if (q % 2) [ua, ub] = [ub, ua]; A.faccia([[a, Y_GRONDA, 0.02], [b, Y_GRONDA, 0.02], [b, Y_PAR - 0.2, 0.02], [a, Y_PAR - 0.2, 0.02]], [[ua, cel[1]], [ub, cel[1]], [ub, cel[3]], [ua, cel[3]]]); }
  P.tinta('#b08a74'); P.faccia([[t0, Y_GRONDA, -0.4], [t1, Y_GRONDA, -0.4], [t1, Y_PAR - 0.2, -0.4], [t0, Y_PAR - 0.2, -0.4]], null, [0, 0, -1]);
  P.tinta(CHIARA); P.scatola(t0, t1, Y_PAR - 0.2, Y_PAR, -0.46, 0.12);
}
// un cantonale a bugne alterne su un capo del muro (verso = 1 se il muro prosegue verso t crescenti)
function cantonale(C, t, verso, y1 = Y_FASCIA) {
  const D = C.m.minuta; D.tinta(CHIARA);
  for (let q = 0, y = 1.85; y + 0.44 < y1; q++, y += 0.5) { const lg = q % 2 ? 0.95 : 0.6; D.scatola(Math.min(t, t + verso * lg), Math.max(t, t + verso * lg), y, y + 0.44, -0.02, 0.1, 'z-'); }
}
// un fanale a braccio sul muro: mensola di ferro e lanterna
function fanale(C, t, y = 5.7) {
  const F = C.m.metallo, L = C.m.luce;
  F.tinta('#27302c'); F.scatola(t - 0.03, t + 0.03, y + 0.52, y + 0.58, 0, 0.75); F.scatola(t - 0.025, t + 0.025, y + 0.1, y + 0.16, 0, 0.4);
  L.giro([[0.07, y], [0.15, y + 0.34], [0.15, y + 0.38]], { cx: t, cz: 0.72, seg: 6, spigolo: 80 }); F.giro([[0.19, y + 0.38], [0.04, y + 0.54], [0, y + 0.56]], { cx: t, cz: 0.72, seg: 6, spigolo: 80 });
}
// un lampione di ghisa verde sul suo dado di pietra: con una lanterna sola o con tre (due sui bracci)
function lampione(C, x, z, giro, tre) {
  C.dentro(sposta(x, 0, z).multiply(giroY(giro)), () => {
    const P = C.m.pietra, F = C.m.metallo, L = C.m.luce;
    P.tinta(ZOCCOLO); P.prisma(ottagono(0.55), 1, 1.3); P.prisma(ottagono(0.4), 1.3, 1.55);
    F.tinta('#2c4a3c'); F.giro([[0.26, 1.55], [0.26, 1.75], [0.17, 1.9], [0.21, 2.3], [0.12, 2.6], [0.085, 4.6], [0.15, 4.72], [0.09, 4.85], [0.07, 5.4], [0.12, 5.47], [0.12, 5.55]], { seg: 8, spigolo: 40 });
    const lanterne = tre ? [[-0.95, 5], [0.95, 5], [0, 5.55]] : [[0, 5.55]];
    if (tre) { F.scatola(-0.95, 0.95, 4.74, 4.82, -0.04, 0.04); for (const s of [-1, 1]) { F.scatola(s * 0.5 - 0.03, s * 0.5 + 0.03, 4.4, 4.78, -0.03, 0.03); F.scatola(s * 0.95 - 0.05, s * 0.95 + 0.05, 4.74, 5, -0.05, 0.05); } }
    for (const [lx, y] of lanterne) { L.giro([[0.1, y], [0.2, y + 0.42], [0.2, y + 0.46]], { cx: lx, seg: 6, spigolo: 80 }); F.giro([[0.25, y + 0.46], [0.06, y + 0.66], [0.04, y + 0.8], [0, y + 0.82]], { cx: lx, seg: 6, spigolo: 80 }); F.giro([[0, y + 0.46], [0.25, y + 0.46]], { cx: lx, seg: 6 }); }
  });
}

function dogana(C) {
  const P = C.m.pietra, A = C.m.atlante, D = C.m.minuta, Pb = C.m.piombo, B = C.m.metallo, magazzino = [P0, P1, P2, P3, P4, P5, P6], corteC = [(CORTE[0][0] + CORTE[2][0]) / 2, (CORTE[0][1] + CORTE[2][1]) / 2];
  // il tratto di pietra accanto alla torretta è lungo LP e ha due terne di archi; il resto è d'intonaco, con sei varchi radi
  const LP = 28, TERNE = [2.3, 6.7, 11.1, 16.9, 21.3, 25.7];

  // ----- i due fronti sull'acqua (s è la distanza dal capo verso la torretta) -----
  const fronte = (a, b) => lungo(C, a, b, DENTRO, -1, (l, girato) => {
    const T = s => girato ? l - s : s, tra = (s0, s1) => [Math.min(T(s0), T(s1)), Math.max(T(s0), T(s1))], lontano = T(l) > T(0) ? 1 : -1;
    parete(C, ...tra(0, LP), 'bugnato'); parete(C, ...tra(LP, l), 'muro');
    for (const s of TERNE) varco(C, T(s), { testa: true });
    for (let q = 0; q < 6; q++) { varco(C, T(LP + (l - LP) * (q + 0.5) / 6)); if (q) fanale(C, T(LP + (l - LP) * q / 6)); }
    corona(C, ...tra(0, LP), true);
    const [c0, c1] = tra(LP, l); corona(C, lontano > 0 ? c0 : c0 - 0.42, lontano > 0 ? c1 + 0.42 : c1);
    cantonale(C, T(l), -lontano); cantonale(C, T(LP), lontano); cantonale(C, T(LP), -lontano);
  });
  fronte(P1, P0); fronte(P2, P3);
  // ----- il lato verso il campo: tre varchi dal canto del Canal Grande, poi il muro corre contro il Seminario -----
  lungo(C, P0, P6, DENTRO, -1, (l, girato) => {
    const T = s => girato ? l - s : s;
    parete(C, 0, l, 'muro'); for (const s of [5.5, 14.5, 23.5]) varco(C, T(s)); fanale(C, T(10)); fanale(C, T(19));
    corona(C, -0.42, l + 0.42); cantonale(C, T(0), girato ? -1 : 1);
  });
  for (const [a, b] of [[P6, P5], [P5, P4], [P4, P3]]) lungo(C, a, b, DENTRO, -1, l => { parete(C, 0, l, 'muro'); corona(C, 0, l); });
  // ----- la corte: muri d'intonaco fin sopra la gronda -----
  for (let j = 0; j < 4; j++) lungo(C, CORTE[j], CORTE[(j + 1) % 4], corteC, 1, l => parete(C, 0, l, 'muro', 1, Y_GRONDA + 0.25));

  // ----- i tetti: nove capannoni di traverso, ognuno a padiglione, coi coppi; sotto, il piano delle converse -----
  P.tinta('#8f8a80'); P.tappo(magazzino, Y_GRONDA - 0.03, true, [CORTE]);
  const vN = u => -38.11 + 0.31609 * (u + 48.88) + 0.5, vS = u => 38.18 - 0.38695 * (u + 48.63) - 0.5, U = [-48.6, -37.43, -26.9]; for (let k = 1; k <= 7; k++) U.push(-26.9 + (38.3 + 26.9) * k / 7);
  const p3 = (u, v, y) => { const q = daAsse(u, v); return [q[0], y, q[1]]; };
  const padiglione = (u0, u1, va0, vb0, va1, vb1) => {
    /* va, vb: i due capi (nord e sud) della gronda lungo u0 e lungo u1 */
    const um = (u0 + u1) / 2, hw = (u1 - u0) / 2, yr = Y_GRONDA + 0.42 * hw, vam = (va0 + va1) / 2 + hw, vbm = (vb0 + vb1) / 2 - hw;
    tegole(C, [p3(u0, va0, Y_GRONDA), p3(u0, vb0, Y_GRONDA), p3(um, vbm, yr), p3(um, vam, yr)]); tegole(C, [p3(u1, vb1, Y_GRONDA), p3(u1, va1, Y_GRONDA), p3(um, vam, yr), p3(um, vbm, yr)]);
    tegole(C, [p3(u1, va1, Y_GRONDA), p3(u0, va0, Y_GRONDA), p3(um, vam, yr)]); tegole(C, [p3(u0, vb0, Y_GRONDA), p3(u1, vb1, Y_GRONDA), p3(um, vbm, yr)]);
  };
  for (let k = 0; k < U.length - 1; k++) {
    const u0 = U[k], u1 = U[k + 1];
    if (k === 1) { padiglione(u0, u1, vN(u0), -6.3, vN(u1), -6.3); padiglione(u0, u1, 11.3, vS(u0), 11.3, vS(u1)); } else padiglione(u0, u1, vN(u0), vS(u0), vN(u1), vS(u1));
  }

  // ----- la torretta in punta -----
  // Nel riferimento della torretta: t di traverso alla punta (verso nord), n verso la punta. La pianta vera: un blocco largo 15,2 e
  // profondo 7,2, e nel mezzo un avancorpo largo 8,2 che arriva a 11,9. Il nucleo a bugne sta nel mezzo del blocco (9,2 per 7,2);
  // attorno gira il portico: una navata a nord, una a sud e il pronao sulla punta. Colonne doriche a fasce e pilastri quadri
  // reggono l'architrave; sopra, la terrazza col parapetto pieno e la torre quadra.
  C.dentro(TORRE, () => {
    const pianta = [[-7.6, 0], [7.6, 0], [7.6, 7.2], [4.1, 7.2], [4.1, 11.9], [-4.1, 11.9], [-4.1, 7.2], [-7.6, 7.2]], dentroP = allarga(pianta, -0.3), TN = 3.6, TM = 3.15;
    for (const s of [-1, 1]) C.dentro(sposta(s * 4.6, 0, 3.6).multiply(giroY(s * Math.PI / 2)), () => { parete(C, -3.6, 3.6, 'bugnato', 1, Y_PORT + 0.2); varco(C, 0, { testa: true }); });
    C.dentro(sposta(0, 0, 7.2), () => { parete(C, -4.6, 4.6, 'bugnato', 1, Y_PORT + 0.2); varco(C, 0, { testa: true }); });
    // l'architrave e la cornice del portico, il soffitto, la terrazza col parapetto pieno e i dadi ai canti
    P.tinta(CHIARA); P.muri(pianta, Y_PORT, Y_TERR - 0.45); P.prisma(allarga(pianta, 0.32), Y_TERR - 0.45, Y_TERR, true, true);
    P.tinta('#cfcbc0'); P.tappo(pianta, Y_PORT, false);
    P.tinta(PIETRA); P.muri(pianta, Y_TERR, 11.15); P.muri(dentroP, Y_TERR, 11.15, true); P.tinta(CHIARA); P.tappo(pianta, 11.15, true, [dentroP]);
    D.tinta(CHIARA); for (const [t, n] of [[7.45, 0.3], [7.45, 7.05], [3.95, 11.75], [-3.95, 11.75], [-7.45, 7.05], [-7.45, 0.3], [7.45, 3.7], [-7.45, 3.7], [0, 11.75]]) D.scatola(t - 0.3, t + 0.3, Y_TERR, 11.5, n - 0.3, n + 0.3, 'y-');
    // i sostegni: pilastri quadri a fasce e colonne doriche a fasce
    const pilastro = (t, n) => { P.tinta(PIETRA); P.scatola(t - 0.45, t + 0.45, 1, Y_PORT, n - 0.45, n + 0.45, 'y-y+'); P.tinta(CHIARA); for (let q = 0; q < 6; q++) { const y = 1.3 + q * 1.04; P.scatola(t - 0.52, t + 0.52, y, y + 0.62, n - 0.52, n + 0.52); } P.scatola(t - 0.56, t + 0.56, Y_PORT - 0.3, Y_PORT, n - 0.56, n + 0.56, 'y+'); };
    const colonna = (t, n) => {
      const prof = [[0.52, 1], [0.52, 1.2], [0.47, 1.3]]; for (let q = 0; q < 6; q++) { const y = 1.3 + q * 1.04; prof.push([0.47, y + 0.62], [0.4, y + 0.66]); if (q < 5) prof.push([0.4, y + 1], [0.47, y + 1.04]); } prof.push([0.4, 7.2], [0.44, 7.22], [0.44, 7.28], [0.4, 7.3], [0.4, 7.4], [0.45, 7.43], [0.53, 7.52], [0.56, 7.57], [0.56, 7.62]);
      P.tinta(CHIARA); P.giro(prof, { cx: t, cz: n, seg: 8 * FINE, spigolo: 25 }); P.scatola(t - 0.6, t + 0.6, 7.62, Y_PORT, n - 0.6, n + 0.6, 'y+');
    };
    for (const s of [-1, 1]) { pilastro(s * 7.1, 0.5); pilastro(s * 7.1, 6.7); colonna(s * 7.1, 2.6); colonna(s * 7.1, 4.6); pilastro(s * 3.6, 7.7); colonna(s * 3.6, 9.55); pilastro(s * 3.6, 11.4); colonna(s * 1.4, 11.4); colonna(s * 5.35, 6.7); }

    // la torre: zoccolo, fusto di pietra coi cantonali e una finestra a persiane per faccia, cornice a mensole
    C.dentro(sposta(0, 0, TN), () => {
      P.tinta(CHIARA); P.scatola(-TM - 0.2, TM + 0.2, Y_TERR, Y_TERR + 0.7, -TM - 0.2, TM + 0.2, 'y-');
      P.tinta(PIETRA); P.scatola(-TM, TM, Y_TERR + 0.7, 17.6, -TM, TM, 'y-y+');
      P.tinta(CHIARA); P.scatola(-TM - 0.15, TM + 0.15, 17.6, 18, -TM - 0.15, TM + 0.15, 'y+'); P.scatola(-TM - 0.3, TM + 0.3, 18, 18.3, -TM - 0.3, TM + 0.3, 'y+'); P.scatola(-TM - 0.78, TM + 0.78, 18.3, 18.7, -TM - 0.78, TM + 0.78);
      for (let k = 0; k < 4; k++) C.dentro(giroY(k * Math.PI / 2), () => {
        finestraRetta(C, 0, 12.4, 1.35, 2.5, TM, { cella: 'persiana', dove: 'atlante', cimasa: true });
        D.tinta(CHIARA); for (let q = -3; q <= 3; q++) D.scatola(q * 1.05 - 0.14, q * 1.05 + 0.14, 18, 18.3, TM + 0.3, TM + 0.72, 'z-y+');
        for (let q = 0; q < 13; q++) { const lg = q % 2 ? 0.85 : 0.55, y = Y_TERR + 0.8 + q * 0.52; D.scatola(TM - lg, TM + 0.08, y, y + 0.44, TM - lg, TM + 0.08); }
      });
      // la base e il piedistallo di piombo a pareti concave, i due atlanti di bronzo schiena contro schiena, la palla d'oro
      P.tinta(CHIARA); P.scatola(-2.7, 2.7, 18.7, 19.05, -2.7, 2.7, 'y-');
      Pb.tinta('#ffffff'); Pb.giro([[3.55, 19.05], [2.75, 19.35], [2.15, 19.95], [1.85, 20.75], [2.06, 20.88], [2.06, 21], [0, 21]], { seg: 4, a0: Math.PI / 4, a1: Math.PI / 4 + TAU, spigolo: 30 });
      B.tinta('#4f6a58'); { const stampo = atlante(); for (const s of [-1, 1]) B.aggiungi(stampo, sposta(s * 0.8, 21, 0).multiply(giroY(s * Math.PI / 2))); }
      const palla = [], NP = 12 * FINE; for (let i = 0; i <= NP; i++) { const a = -Math.PI / 2 + Math.PI * i / NP; palla.push([1.35 * Math.cos(a), 23.9 + 1.35 * Math.sin(a)]); }
      C.m.oro.giro(palla, { seg: 24 * FINE, spigolo: 80 });
    });
  });

  // ----- i fanali: quello a una lanterna sulla punta, quelli a tre sul campo -----
  lampione(C, LAMPIONE[0], LAMPIONE[1], 1.42, false);
  for (const [x, z, g] of LAMPIONI) lampione(C, x, z, g, true);
  // ----- le bitte di pietra lungo le due fondamenta e sulla riva del campo -----
  const fila = (a, b, quante, dx, dz) => { for (let q = 0; q < quante; q++) { const f = (q + 0.5) / quante; C.posa('bitta', a[0] + (b[0] - a[0]) * f + dx, 1, a[1] + (b[1] - a[1]) * f + dz); } };
  fila([-221.2, 324.7], [-147.4, 332], 6, -0.07, 0.75); fila([-147.4, 332], [-112, 336.5], 3, -0.09, 0.75); fila([-114, 344.8], [-212, 409.2], 9, -0.41, -0.63);
  fila([-281.5, 329], [-260, 328.6], 3, 0, 0.75); fila([-309, 330.1], [-284, 329], 3, 0, 0.75);
}

// Un Atlante di bronzo, più grande del vero, rivolto a +z: un ginocchio a terra e l'altro piede avanti, il torso piegato sotto il
// peso, il capo chino, le braccia levate a reggere la palla che gli poggia sulle spalle (la palla ha il centro a (0, 2,9, -0,8) e
// raggio 1,35: l'altro Atlante le sta dietro, schiena contro schiena)
function atlante() {
  const T = 4 + 2 * FINE, X = [1, 0, 0], g = [];
  g.push(uovo(0.31, 0.2, 0.27, 0, 0.8, -0.27), condotto([[0, 0.78, -0.3, 0.2, 0.3], [0, 1.0, -0.24, 0.23, 0.33], [0, 1.3, -0.1, 0.26, 0.38], [0, 1.55, 0.04, 0.22, 0.42], [0, 1.66, 0.14, 0.12, 0.16]], T + 2, null, X));
  g.push(uovo(0.17, 0.2, 0.19, 0, 1.8, 0.3), uovo(0.18, 0.17, 0.19, 0, 1.84, 0.26), uovo(0.11, 0.13, 0.09, 0, 1.68, 0.42));
  for (const s of [-1, 1]) g.push(condotto([[s * 0.42, 1.56, 0.04, 0.125], [s * 0.66, 1.66, 0.22, 0.1], [s * 0.56, 1.96, 0.16, 0.08]], T, null), uovo(0.085, 0.06, 0.11, s * 0.52, 2.03, 0.12, null, 6, 4), uovo(0.15, 0.14, 0.15, s * 0.4, 1.56, 0.03, null, 6, 4));
  /* la gamba che avanza: coscia in piano, ginocchio, stinco a piombo, piede */
  g.push(condotto([[-0.2, 0.82, -0.26, 0.18], [-0.24, 0.86, 0.08, 0.16], [-0.26, 0.84, 0.36, 0.125]], T, null), uovo(0.13, 0.13, 0.13, -0.26, 0.83, 0.38, null, 6, 4), condotto([[-0.26, 0.82, 0.4, 0.115], [-0.26, 0.46, 0.44, 0.105], [-0.26, 0.1, 0.42, 0.07]], T, null), uovo(0.09, 0.065, 0.17, -0.26, 0.065, 0.48, null, 6, 4));
  /* la gamba in ginocchio: coscia che scende, ginocchio a terra, stinco all'indietro, piede sulle dita */
  g.push(condotto([[0.2, 0.8, -0.3, 0.18], [0.23, 0.46, -0.1, 0.16], [0.25, 0.16, 0.1, 0.125]], T, null), uovo(0.13, 0.12, 0.13, 0.25, 0.13, 0.12, null, 6, 4), condotto([[0.25, 0.14, 0.08, 0.115], [0.25, 0.13, -0.28, 0.1], [0.25, 0.1, -0.6, 0.07]], T, null), uovo(0.08, 0.11, 0.1, 0.25, 0.11, -0.66, null, 6, 4));
  return fondi(g);
}

// La Fortuna in cima alla palla: nuda, in equilibrio su un piede, regge con la destra l'albero di una vela dorata che il vento
// gonfia alle sue spalle; gira piano col vento (è una mesh a sé). Alta 2,5; l'origine è sotto il piede.
function fortuna(materiale) {
  const m = new Maglia({ b: null }, 1), T = 4 + 2 * FINE, X = [1, 0, 0], g = [], K = scala(1.45);
  g.push(condotto([[0.02, 0.03, 0, 0.05], [0.03, 0.26, -0.01, 0.072], [0.04, 0.5, 0.02, 0.066], [0.07, 0.75, 0.01, 0.1], [0.09, 0.92, 0, 0.115]], T, null), uovo(0.05, 0.035, 0.11, 0.02, 0.03, 0.05, null, 6, 4));
  g.push(condotto([[-0.1, 0.92, 0, 0.115], [-0.14, 0.7, 0.1, 0.1], [-0.16, 0.5, 0.14, 0.068], [-0.17, 0.3, -0.02, 0.064], [-0.18, 0.12, -0.16, 0.048]], T, null), uovo(0.045, 0.035, 0.1, -0.18, 0.08, -0.22, null, 6, 4));
  g.push(condotto([[0, 0.84, 0, 0.125, 0.2], [0, 1.02, 0, 0.115, 0.175], [0, 1.14, 0.01, 0.1, 0.145], [0, 1.3, 0.02, 0.115, 0.175], [0, 1.44, 0, 0.095, 0.2], [0, 1.5, 0, 0.05, 0.056], [0, 1.58, 0.01, 0.045, 0.05]], T + 2, null, X));
  for (const q of [-1, 1]) g.push(uovo(0.055, 0.055, 0.05, q * 0.075, 1.33, 0.1, null, 6, 4));
  g.push(uovo(0.085, 0.105, 0.095, 0, 1.66, 0.02), uovo(0.095, 0.09, 0.1, 0, 1.69, -0.02), uovo(0.05, 0.05, 0.06, 0, 1.71, -0.12, null, 6, 4));
  g.push(condotto([[0.2, 1.44, 0, 0.06], [0.34, 1.52, 0.06, 0.05], [0.4, 1.74, 0.04, 0.042]], T, null), uovo(0.045, 0.05, 0.045, 0.4, 1.78, 0.04, null, 6, 4));
  g.push(condotto([[-0.2, 1.44, 0, 0.06], [-0.23, 1.2, 0.1, 0.05], [0.05, 1.08, 0.21, 0.042], [0.36, 1.1, 0.1, 0.036]], T, null), uovo(0.045, 0.045, 0.045, 0.39, 1.1, 0.08, null, 6, 4));
  /* il drappo che le gira sui fianchi e vola dietro */
  g.push(condotto([[-0.2, 1.0, -0.06, 0.015, 0.09], [0, 0.92, 0.13, 0.015, 0.1], [0.19, 0.98, 0.02, 0.015, 0.09], [0.26, 1.02, -0.25, 0.012, 0.08], [0.2, 0.9, -0.55, 0.01, 0.05]], T, null, [0, 1, 0]));
  m.tinta('#5a7a66'); m.aggiungi(fondi(g), K); m.giro([[0.16, -0.02], [0.05, 0.1]], { seg: 6, spigolo: 80 });
  m.tinta('#3d4a42'); m.aggiungi(pronta(condotto([[0.4, 0.62, 0.05, 0.018], [0.4, 2.25, 0.03, 0.013]], 5, null)), K);
  /* la vela: attaccata all'albero, gonfia verso dietro */
  const NV = 4 * FINE, MV = 3 * FINE, pos = [], idx = [];
  for (let i = 0; i <= NV; i++) for (let j = 0; j <= MV; j++) { const u = i / NV, d = j / MV, pancia = Math.sin(Math.PI * d) * Math.pow(Math.sin(Math.PI * u), 0.6); pos.push(0.4 + 0.24 * pancia + 0.05 * d, 1.02 + 1.18 * u + 0.1 * d * (0.5 - u), 0.04 - 0.72 * d * (1 - 0.3 * (2 * u - 1) ** 2)); }
  for (let i = 0; i < NV; i++) for (let j = 0; j < MV; j++) { const a = i * (MV + 1) + j, b = a + 1, c = a + MV + 1, e = c + 1; idx.push(a, b, e, a, e, c); }
  const vela = new THREE.BufferGeometry(); vela.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); vela.setIndex(idx); vela.computeVertexNormals();
  m.tinta('#c9a23a'); m.aggiungi(pronta(vela), K);
  const o = new THREE.Mesh(m.geometria(), materiale); o.name = 'la Fortuna'; o.castShadow = true; return o;
}

// =====================================================================================================================
// IL SEMINARIO PATRIARCALE
// =====================================================================================================================
// Il corpo dell'edificio lo danno le tessere (non è un monumento numerato): qui gli si mette davanti la pelle delle due facciate che
// guardano il campo e la chiesa: basamento di pietra con le finestre ad arco e il portale, due piani di finestre, cornicione.
function seminario(C) {
  const P = C.m.pietra, D = C.m.minuta, S0 = [-258.4, 357.9], S1 = [-220.3, 356.5], S2 = [-256.5, 396.3], RIF = [-240, 380];
  const facciata = (l, assi, portale) => {
    P.tinta('#f3eee2'); P.faccia([[0, 6, 0.12], [l, 6, 0.12], [l, 16.5, 0.12], [0, 16.5, 0.12]]);
    P.tinta(ZOCCOLO); P.scatola(0, l, 1, 6, 0, 0.22, 'z-y-');
    P.tinta(CHIARA); P.scatola(0, l, 6, 6.3, 0, 0.36, 'z-'); P.scatola(0, l, 11.5, 11.72, 0, 0.28, 'z-'); P.scatola(-0.3, l + 0.3, 16.5, 16.75, 0, 0.42, 'z-'); P.scatola(-0.5, l + 0.5, 16.75, 17.05, 0, 0.72, 'z-');
    for (let q = 0; q < assi; q++) {
      const t = l * (q + 0.5) / assi;
      if (portale && q === (assi - 1) / 2) {
        const vano = sagomaArco(t, 1.03, 1.1, 4.3, 8), fuori = sagomaArco(t, 1, 1.5, 4.3, 8);
        P.tinta('#3a3128'); P.forma(vano, [], 0.25); P.tinta(CHIARA); P.forma(fuori, [vano], 0.42); P.spalla(fuori, 0.42, 0.22, false); P.spalla(vano, 0.42, 0.25, true);
        D.tinta(CHIARA); D.scatola(t - 1.7, t + 1.7, 6.3, 6.46, 0.12, 1.05); balaustra(C, t - 1.6, t + 1.6, 0.9, 6.46, 0.9);
      } else finestra(C, t, 2.7, 0.55, 4.3, 0.22, { ghiera: 0.18, rilievo: 0.1 });
      finestraRetta(C, t, 7.5, 1.15, 2.6, 0.12, { cimasa: true }); finestraRetta(C, t, 12.7, 1.05, 1.5, 0.12);
    }
  };
  /* la pelle sta 1,1 m davanti al muro delle tessere, per coprirne balconi e tende */
  const pelle = (l, assi, portale) => C.dentro(sposta(0, 0, 1.1), () => { facciata(l, assi, portale); P.tinta('#f3eee2'); for (const t of [0, l]) P.faccia([[t, 1, -1.1], [t, 1, 0.12], [t, 16.75, 0.12], [t, 16.75, -1.1]], null, [t ? 1 : -1, 0, 0]); P.faccia([[0, 16.75, -1.1], [l, 16.75, -1.1], [l, 16.75, 0.12], [0, 16.75, 0.12]], null, [0, 1, 0]); });
  lungo(C, S0, S1, RIF, -1, l => pelle(l, 11, true));
  lungo(C, S0, S2, RIF, -1, l => pelle(l, 11, false));
}

// =====================================================================================================================
export async function costruisci(contesto) {
  const gruppo = new THREE.Group(); gruppo.name = 'salute e punta della dogana';
  const an = contesto.anisotropia ?? 4, tex = (c, ripete) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (ripete) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; return t; };
  const tPietra = tex(telaPietra(), true), tPiombo = tex(telaPiombo(), true), tAtlante = tex(telaAtlante(), false);
  const M = {
    pietra: new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.84, metalness: 0, emissive: '#ffd9a8', emissiveMap: tPietra, emissiveIntensity: 0 }),
    piombo: new THREE.MeshStandardMaterial({ map: tPiombo, vertexColors: true, roughness: 0.58, metalness: 0.2 }),
    atlante: new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.86, metalness: 0, emissive: '#ffd9a8', emissiveMap: tAtlante, emissiveIntensity: 0 }),
    vetro: new THREE.MeshStandardMaterial({ map: tAtlante, color: '#69727a', roughness: 0.25, metalness: 0, emissive: '#ffc27a', emissiveMap: tAtlante, emissiveIntensity: 0 }),
    oro: new THREE.MeshStandardMaterial({ color: '#e8b83e', roughness: 0.24, metalness: 1 }),
    metallo: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.55, side: THREE.DoubleSide }),
    luce: new THREE.MeshStandardMaterial({ color: '#f6dcd4', roughness: 0.35, metalness: 0, emissive: '#ffd0a0', emissiveIntensity: 0 }),
  };
  contesto.specchia?.(M.piombo, 0.3); contesto.specchia?.(M.vetro, 0.5); contesto.specchia?.(M.oro, 1.25); contesto.specchia?.(M.metallo, 0.6);

  const C = new Cantiere(); C.telefono = !!contesto.telefono;
  C.dentro(sposta(SAL.x, 0, SAL.z).multiply(giroY(SAL.giro)), () => salute(C));
  dogana(C);
  seminario(C);

  const mesh = (nome, materiale, ombra = true) => { const m = C.m[nome]; if (!m.v) return null; const o = new THREE.Mesh(m.geometria(), materiale); o.name = nome; o.castShadow = o.receiveShadow = ombra; return o; };
  const istanze = (nome, geometria, materiale, ombra = true) => { const pose = C.pose[nome] ?? []; if (!pose.length) return null; const o = new THREE.InstancedMesh(geometria, materiale, pose.length); pose.forEach((m, k) => o.setMatrixAt(k, m)); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); o.castShadow = ombra; o.receiveShadow = true; o.name = nome; return o; };
  for (const o of [mesh('pietra', M.pietra), mesh('piombo', M.piombo), mesh('atlante', M.atlante), mesh('vetro', M.vetro, false), mesh('oro', M.oro), mesh('metallo', M.metallo), mesh('luce', M.luce, false), istanze('voluta', protoVoluta(), M.pietra), istanze('colonna grande', protoColonna(0.63, 10.4, true), M.pietra), istanze('colonnina', protoColonna(0.13, 2.9, false), M.pietra)]) if (o) gruppo.add(o);
  // la Fortuna: sta in piedi sulla palla d'oro della torretta
  const banderuola = fortuna(M.metallo); banderuola.position.copy(new THREE.Vector3(0, 25.25, 3.6).applyMatrix4(TORRE)); gruppo.add(banderuola);
  // le statue: un gruppo a sé, che da lontano si nasconde. Ci sono anche sul telefono, dove gli stessi stampi hanno meno lati
  // (FINE = 1) e non gettano ombra: nicchie e piedistalli vuoti si noterebbero
  const statue = new THREE.Group(); statue.name = 'statue';
  for (const q of Object.keys(STATUE)) { const o = C.pose['statua ' + q] ? istanze('statua ' + q, scolpita(STATUE[q]()), M.pietra, !C.telefono) : null; if (o) statue.add(o); }
  gruppo.add(statue);
  // i dettagli minuti: balaustre, capitelli delle lesene, figure distese, dentelli, merli, bitte; non sul telefono, e nascosti da lontano
  let dettagli = null;
  /* balaustri e bitte non gettano ombra: troppo minuti per vederla, e sono un passaggio in meno */
  if (!contesto.telefono) { dettagli = new THREE.Group(); dettagli.name = 'dettagli minuti'; for (const o of [mesh('minuta', M.pietra), istanze('capitello lesena', scolpita(protoCapLesena()), M.pietra), istanze('balaustro', protoBalaustro(), M.pietra, false), istanze('bitta', protoBitta(), M.pietra, false)]) if (o) dettagli.add(o); gruppo.add(dettagli); }

  let tempo = 0;
  return {
    gruppo, cime: [[6, 62.5], [23, 29.5]], senzaCorpo: [6, 23],
    aggiorna(dt, camera, sera) {
      const s = Math.min(1, Math.max(0, sera ?? 0)), acceso = s * s * (3 - 2 * s);
      M.vetro.emissiveIntensity = 2.6 * acceso; M.luce.emissiveIntensity = 0.02 + 2.4 * acceso; M.pietra.emissiveIntensity = 0.07 * acceso; M.atlante.emissiveIntensity = 0.06 * acceso;
      { const p = camera.position, d = Math.min(Math.hypot(p.x - SAL.x, p.y - 20, p.z - SAL.z), Math.hypot(p.x + 150, p.y - 10, p.z - 350)); statue.visible = d < 700; if (dettagli) dettagli.visible = d < 700; }
      // la Fortuna segue il vento: gira piano attorno alla direzione di bora, con qualche ripensamento
      tempo += dt; banderuola.rotation.y = 1.2 + 0.9 * Math.sin(tempo * 0.07) + 0.22 * Math.sin(tempo * 0.31 + 1);
    },
  };
}
