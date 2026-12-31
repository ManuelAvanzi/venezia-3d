// La stazione di Venezia Santa Lucia (luogo 14) rifatta a mano, tutta in codice: nessuna fotografia, nessun marchio.
// Il fabbricato di testa degli anni Cinquanta, basso e lungo: il fronte di pietra d'Istria con la vetrata dell'atrio
// arretrata sotto la pensilina piatta, il muro alto dietro, la scalinata che scende al piazzale sul Canal Grande,
// le rampe e il padiglione di fianco; dietro, la galleria di testa, le due ali lungo i binari, le pensiline e tre treni fermi.
// La pianta è quella vera (tools/riferimenti/stazione.json); le altezze vengono dai dati della mappa dove ci sono.
// Il patto dei moduli sta in testa a indice.js.
import * as THREE from 'three';

export const CENTRO = { x: -1440, z: -835, raggio: 300 };

const TAU = Math.PI * 2;
const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function casuale(seme) { let s = seme >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const tinta = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const nuovaTela = (w, h = w) => { const t = document.createElement('canvas'); t.width = w; t.height = h; return t; };

// ---------- il riferimento della stazione ----------
// L'origine è il mezzo del fronte sul piazzale. «a» corre verso il Canal Grande (negativo: verso i binari);
// «b» corre lungo il fronte verso sud-ovest (a sinistra per chi guarda la facciata dal canale).
const OX = -1359.55, OZ = -766.3, AX = 0.7840957, AZ = 0.62064, BX = -0.62064, BZ = 0.7840957;
const P = (a, b, y) => [OX + AX * a + BX * b, y, OZ + AZ * a + BZ * b];
// una normale data nel riferimento della stazione [verso a, verso b, verso l'alto] portata nel mondo
const N = n => [AX * n[0] + BX * n[1], n[2], AZ * n[0] + BZ * n[1]];
const GIRO = Math.atan2(-AZ, AX);

// le quote: terra, podio, sotto e sopra la pensilina del fronte, fascia della scritta, tetto del fronte, corpi alti, galleria
const YT = 1, YP = 2.8, Y_SOFF = 6.7, Y_PENS = 7.0, Y_FASCIA = 8.3, Y_FRONTE = 9.8, Y_ALTO = 13.6, Y_GALL = 9.0, Y_SOTTO = 5.4;
// le pensiline dei binari: la gronda ai bordi e l'impluvio nel mezzo
const Y_PG = 6.15, Y_PI = 5.72;

// i binari veri (le mezzerie nei dati): b dove a = -60 e quanto b cambia per metro di a
const BINARI = [[-63.8, 0.00895], [-60.1, 0.00789], [-49.5, 0.01053], [-46.0, 0.01], [-35.7, 0.00737], [-32.0, 0.00842], [-28.5, 0.00842], [-17.7, 0.00895], [-14.3, 0.00737], [-10.8, 0.00789], [0, 0.0121], [3.0, 0.0063], [6.0, 0.0047], [17.6, 0.0079], [20.9, 0.0068], [31.5, 0.0084], [35.0, 0.0068]];
const binario = (k, a) => BINARI[k][0] + BINARI[k][1] * (a + 60);
// i muri delle due ali verso i binari (le ali non sono in squadra col fabbricato di testa: seguono i binari)
const muroNE = a => -73.0 + 0.00913 * (a + 49.8);
const muroSO = a => 44.6 + 0.00863 * (a + 50.7);
const fuoriSO = a => 55.0 + 0.00911 * (a + 50.3);

// le tinte (moltiplicano la tela)
const BIANCO = [1, 1, 1];
const ISTRIA = tinta('#fffdf6'), OMBRA = tinta('#e4e0d5'), ZOCCOLO = tinta('#d6d1c5'), LASTRICO = tinta('#dedad0'), GRADINO = tinta('#ebe7dc'), ALZATA = tinta('#c3bfb3');
const GUAINA = tinta('#8f8e89'), CEMENTO = tinta('#c4c0b5'), SOFFITTO = tinta('#ecebe6'), BRONZO = tinta('#4c4a40'), FERRO = tinta('#27302c'), ZINCO = tinta('#8a959a'), ZINCO_SCURO = tinta('#6f797d');
const COSTOLA = tinta('#aba79c'), INTONACO = tinta('#dccfb2'), LUCERNARIO = tinta('#9fb3b0'), RESPINGENTE = tinta('#3a3d40'), COPPO = tinta('#a8755a'), SCURO = tinta('#1c1d1f');

// ---------- l'atlante: fasce che si ripetono per tutta la larghezza e, in fondo, i riquadri ----------
// in punti su 2048: [da, a] dall'alto
const RIGHE = { vetrata: [0, 448], sopraluce: [448, 592], lucernaio: [592, 688], ala: [688, 1024], terra: [1024, 1160], alto: [1160, 1288], coppi: [1288, 1416], botteghe: [1416, 1672], treno: [1672, 1864] };
// [x, y, larghezza, altezza]
const RIQUADRI = { scritta: [0, 1876, 1536, 120], orologio: [1552, 1872, 168, 168], testata: [1736, 1872, 150, 168], bianco: [1904, 1880, 128, 128] };
const fascia = nome => { const [y0, y1] = RIGHE[nome]; return [1 - (y1 - 2.5) / 2048, 1 - (y0 + 2.5) / 2048]; };
const vRiga = riga => 1 - riga / 2048;
const UVB = [(RIQUADRI.bianco[0] + 64) / 2048, 1 - (RIQUADRI.bianco[1] + 64) / 2048];
// metri per ripetizione della tela di pietra
const T = 6.4;

// lastre di pietra con le loro fughe, per la tela di pietra e per i fondi dell'atlante
function lastre(c, x, y, w, h, base, lw, lh, rnd, lato = 0) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let r = 0, yy = y; yy < y + h; r++, yy += lh) { const sfalsa = (r % 2) * lw / 2;
    for (let xx = x + sfalsa; xx < x + w + 1; xx += lw) { const g = (rnd() - 0.5) * 11, caldo = rnd() * 5; c.fillStyle = `rgb(${base[0] + g | 0},${base[1] + g - caldo * 0.3 | 0},${base[2] + g - caldo | 0})`; c.fillRect(xx, yy, lw, lh); if (lato && xx + lw > x + lato) c.fillRect(xx - lato, yy, lw, lh); } }
  for (let r = 0, yy = y; yy <= y + h; r++, yy += lh) { c.fillStyle = 'rgba(70,64,52,.4)'; c.fillRect(x, yy - 1, w, 2); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x, yy + 1, w, 1.2);
    const sfalsa = (r % 2) * lw / 2; for (let xx = x + sfalsa; xx < x + w + 1; xx += lw) { c.fillStyle = 'rgba(70,64,52,.36)'; c.fillRect(xx - 1, yy, 2, lh); c.fillStyle = 'rgba(255,255,255,.26)'; c.fillRect(xx + 1, yy, 1.2, lh); } }
  c.restore();
}

function telaPietra() {
  const n = 1024, t = nuovaTela(n), c = t.getContext('2d', { willReadFrequently: true }), rnd = casuale(1407);
  c.fillStyle = '#f6f3ec'; c.fillRect(0, 0, n, n);
  lastre(c, 0, 0, n, n, [246, 243, 236], 256, 128, rnd, n);
  const im = c.getImageData(0, 0, n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, m = Math.sin(x * TAU / n * 3 + Math.sin(y * TAU / n * 2) * 2) * Math.sin(y * TAU / n * 5 + x * TAU / n) * 4, r = (rnd() - 0.5) * 9 + m; d[i] += r; d[i + 1] += r; d[i + 2] += r * 0.9; }
  c.putImageData(im, 0, 0);
  for (let q = 0; q < 300; q++) { c.fillStyle = `rgba(90,84,70,${0.04 + rnd() * 0.07})`; c.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  return t;
}

// l'atlante di giorno (2048) e quello delle luci della sera (1024, stessa disposizione)
function telaAtlante(luci) {
  const lato = luci ? 1024 : 2048, t = nuovaTela(lato), c = t.getContext('2d'), rnd = casuale(luci ? 577 : 311);
  c.scale(lato / 2048, lato / 2048);
  const ret = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const sfuma = (x, y, w, h, c0, c1) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c0); g.addColorStop(1, c1); c.fillStyle = g; c.fillRect(x, y, w, h); };
  const cerchio = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  ret(0, 0, 2048, 2048, luci ? '#000000' : '#d8d4ca');

  // la vetrata dell'atrio: due campate per giro, quattro specchiature per campata, le porte nelle due di mezzo
  { const h = 448;
    if (!luci) { sfuma(0, 0, 2048, h, '#44565f', '#1c2428');
      for (let q = 0; q < 12; q++) { const x = rnd() * 2048, w = 80 + rnd() * 130; for (const dx of [0, -2048, 2048]) { c.fillStyle = `rgba(190,215,230,${0.03 + rnd() * 0.04})`; c.beginPath(); c.moveTo(x + dx, 0); c.lineTo(x + dx + w, 0); c.lineTo(x + dx + w - 170, h); c.lineTo(x + dx - 170, h); c.fill(); } }
    } else { sfuma(0, 0, 2048, h, '#ffe3ae', '#d9984f'); ret(0, 12, 2048, 24, '#fff7de');
      for (let q = 0; q < 30; q++) { const x = rnd() * 2048, w = 20 + rnd() * 24, hh = 60 + rnd() * 52, col = `rgba(74,42,14,${0.22 + rnd() * 0.25})`; for (const dx of [0, -2048, 2048]) { ret(x + dx, h - 12 - hh, w, hh, col); cerchio(x + dx + w / 2, h - 12 - hh - 7, w * 0.3, col); } } }
    const telaio = luci ? '#2c1d0c' : '#7d8078';
    for (let x = 0; x <= 2048; x += 256) ret(x - 5, 0, 10, h, telaio);
    ret(0, 172, 2048, 9, telaio); ret(0, 0, 2048, 8, telaio); ret(0, h - 12, 2048, 12, luci ? '#1a1208' : '#55584f');
    for (const cam of [0, 1024]) for (const x of [cam + 256, cam + 512]) { ret(x + 126, 181, 4, h - 193, telaio); if (!luci) for (const dx of [20, 148]) ret(x + dx, 318, 88, 5, '#b9bdb5'); } }

  // il sopraluce sopra la pensilina
  { const y = 448, h = 144; if (!luci) sfuma(0, y, 2048, h, '#4d616b', '#2a353b'); else sfuma(0, y, 2048, h, '#f5d196', '#d9a35d');
    const telaio = luci ? '#2c1d0c' : '#7d8078'; for (let x = 0; x <= 2048; x += 256) ret(x - 4, y, 8, h, telaio); ret(0, y, 2048, 8, telaio); ret(0, y + h - 8, 2048, 8, telaio); }

  // la vetrata del lucernario sopra l'atrio
  { const y = 592, h = 96; if (!luci) sfuma(0, y, 2048, h, '#72899a', '#46565f'); else ret(0, y, 2048, h, '#b48a4e');
    const telaio = luci ? '#3a2a14' : '#8d9390'; for (let x = 0; x <= 2048; x += 128) ret(x - 3, y, 6, h, telaio); ret(0, y, 2048, 7, telaio); ret(0, y + h - 7, 2048, 7, telaio); }

  // la parete di pietra con due file di finestre (fronte basso, ali): quattro campate per giro
  { const y = 688, h = 336;
    if (!luci) { lastre(c, 0, y, 2048, h, [240, 236, 227], 256, 42, rnd, 2048); ret(0, y, 2048, 10, '#f7f4ec'); ret(0, y + 10, 2048, 3, 'rgba(60,54,44,.3)'); ret(0, y + h - 20, 2048, 20, '#cbc6b9'); ret(0, y + h - 22, 2048, 2, 'rgba(60,54,44,.35)'); }
    for (let k = 0; k < 4; k++) for (const [fy, fh, traverso] of [[44, 86, false], [176, 122, true]]) { const x = k * 512 + 176, w = 160, yy = y + fy;
      if (!luci) { ret(x - 8, yy - 8, w + 16, fh + 16, '#f7f4ec'); ret(x, yy, w, fh, '#1a2024'); sfuma(x + 5, yy + 9, w - 10, fh - 14, '#5a6f7c', '#26313a'); ret(x + w / 2 - 2, yy + 9, 4, fh - 14, '#c9cbc6'); if (traverso) ret(x + 5, yy + 44, w - 10, 4, '#c9cbc6'); ret(x - 12, yy + fh + 8, w + 24, 5, '#e3dfd3'); }
      else if (rnd() < 0.4) { sfuma(x + 5, yy + 9, w - 10, fh - 14, '#ffd993', '#dfa052'); ret(x + w / 2 - 2, yy + 9, 4, fh - 14, '#3a2a14'); } } }

  // le case vecchie dell'ala di nord-est: il piano terra e il piano alto, intonaco, cornici di pietra, scuri verdi
  { const y = 1024, h = 136, y2 = 1160, h2 = 128;
    if (!luci) { ret(0, y, 2048, h + h2, '#dccfb2'); for (let q = 0; q < 1500; q++) ret(rnd() * 2048, y + rnd() * (h + h2), 2 + rnd() * 5, 2 + rnd() * 4, `rgba(${rnd() < 0.5 ? '120,100,70' : '255,250,235'},${0.04 + rnd() * 0.07})`);
      for (let q = 0; q < 26; q++) { const x = rnd() * 2048, l = 30 + rnd() * 70; sfuma(x, y2 + 12, 4 + rnd() * 8, l, 'rgba(96,84,60,.2)', 'rgba(96,84,60,0)'); }
      ret(0, y, 2048, 6, '#efe9da'); ret(0, y + 6, 2048, 2, 'rgba(60,50,36,.3)'); ret(0, y + h - 16, 2048, 16, '#b9b3a4'); ret(0, y2, 2048, 10, '#efe9da'); ret(0, y2 + 10, 2048, 4, 'rgba(40,32,22,.3)'); }
    const finestra = (x, yy, w, fh) => { if (!luci) { ret(x - 7, yy - 7, w + 14, fh + 14, '#efe9da'); sfuma(x, yy, w, fh, '#3b4850', '#20282d'); ret(x + w / 2 - 1.5, yy, 3, fh, '#d8d5cb'); ret(x, yy + fh * 0.4, w, 3, '#d8d5cb'); ret(x - 48, yy - 2, 40, fh + 4, '#4b6652'); ret(x + w + 8, yy - 2, 40, fh + 4, '#4b6652'); for (let q = 6; q < fh; q += 9) { ret(x - 46, yy + q, 36, 1.5, 'rgba(20,34,26,.5)'); ret(x + w + 10, yy + q, 36, 1.5, 'rgba(20,34,26,.5)'); } ret(x - 12, yy + fh + 7, w + 24, 5, '#e6dfcf'); }
      else if (rnd() < 0.32) { sfuma(x, yy, w, fh, '#ffd48a', '#e0a050'); ret(x + w / 2 - 1.5, yy, 3, fh, '#3a2a14'); } };
    for (let k = 0; k < 4; k++) { const x = k * 512 + 196;
      if (k === 1) { if (!luci) { ret(x - 2, y + 20, 124, h - 20, '#efe9da'); ret(x + 6, y + 28, 108, h - 28, '#56432f'); ret(x + 58, y + 50, 3, h - 50, '#32261a'); sfuma(x + 10, y + 31, 100, 18, '#3b4850', '#20282d'); for (const dx of [14, 68]) { c.strokeStyle = 'rgba(30,22,14,.55)'; c.lineWidth = 2; c.strokeRect(x + dx, y + 58, 38, 30); c.strokeRect(x + dx, y + 94, 38, 34); } } else if (rnd() < 0.6) sfuma(x + 10, y + 31, 100, 18, '#ffd48a', '#e0a050'); }
      else finestra(x, y + 30, 120, 78);
      finestra(x, y2 + 28, 120, 78); } }

  // i coppi
  { const y = 1288, h = 128, toni = ['#b8795a', '#ad6e52', '#bf8562', '#a5684e', '#b27c60', '#c18b6a', '#9f6a55', '#b98a70'];
    if (!luci) { for (let r = 0; r < 8; r++) for (let q = -1; q < 64; q++) { const x = q * 32 + (r % 2) * 16, yy = y + r * 16; ret(x, yy, 32, 16, toni[rnd() * toni.length | 0]); ret(x, yy, 4, 16, 'rgba(60,30,20,.32)'); ret(x + 12, yy, 9, 16, 'rgba(255,230,200,.1)'); ret(x, yy + 13, 32, 3, 'rgba(40,20,10,.38)'); }
      for (let q = 0; q < 40; q++) ret(rnd() * 2048, y + rnd() * h, 20 + rnd() * 60, 3 + rnd() * 6, `rgba(70,74,50,${0.06 + rnd() * 0.1})`); } }

  // le botteghe sotto la galleria di testa: quattro per giro, insegne di parole comuni (nessun marchio)
  { const y = 1416, h = 256, parole = ['BIGLIETTI', 'BAR', 'EDICOLA', 'LIBRI'];
    if (!luci) lastre(c, 0, y, 2048, h, [228, 223, 212], 256, 64, rnd, 2048);
    for (let k = 0; k < 4; k++) { const x = k * 512;
      if (!luci) { ret(x + 28, y + 16, 456, 46, '#2f3336'); ret(x + 28, y + 68, 456, 180, '#5f625c'); sfuma(x + 34, y + 74, 444, 168, '#40505a', '#1f272b');
        for (let q = 0; q < 5; q++) ret(x + 50 + q * 84, y + 120 + (q % 2) * 34, 60, 22, 'rgba(210,200,170,.12)'); ret(x + 210, y + 74, 4, 168, '#5f625c'); ret(x + 298, y + 74, 4, 168, '#5f625c'); ret(x + 254, y + 100, 4, 142, '#5f625c'); ret(x + 210, y + 98, 92, 4, '#5f625c'); }
      else { sfuma(x + 34, y + 74, 444, 168, '#fff1cf', '#e8bf80'); for (let q = 0; q < 5; q++) { ret(x + 46 + q * 84, y + 112 + (q % 2) * 30, 64, 10, 'rgba(96,62,28,.45)'); ret(x + 52 + q * 84, y + 86 + (q % 2) * 30, 52, 26, 'rgba(140,90,40,.28)'); } ret(x + 210, y + 74, 4, 168, '#2c1d0c'); ret(x + 298, y + 74, 4, 168, '#2c1d0c'); ret(x + 254, y + 100, 4, 142, '#2c1d0c'); ret(x + 210, y + 98, 92, 4, '#2c1d0c'); }
      c.font = '700 30px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = luci ? '#fff3da' : '#eeeae0'; c.fillText(parole[k], x + 256, y + 40); }
    if (!luci) { ret(0, y + h - 9, 2048, 9, '#8f8b80'); } }

  // la fiancata della carrozza (un giro = una carrozza): tetto, cassa chiara, fascia dei finestrini, sottocassa. Tinte neutre, nessuna livrea
  { const y = 1672, porte = [86, 1872];
    if (!luci) { ret(0, y, 2048, 34, '#8f9396'); for (let q = 0; q < 5; q++) ret(0, y + 4 + q * 6, 2048, 1.5, 'rgba(40,44,48,.25)'); for (const x of [300, 700, 1100, 1500]) ret(x, y + 8, 130, 16, '#6c7074');
      ret(0, y + 34, 2048, 138, '#d3d6d8'); ret(0, y + 34, 2048, 5, '#b4b8bb'); ret(52, y + 60, 1944, 48, '#262b31');
      for (let x = 210; x < 1840; x += 136) sfuma(x + 8, y + 65, 120, 38, '#5d6e7b', '#2d3740');
      for (const x of porte) { ret(x, y + 48, 92, 122, '#c6c9cb'); c.strokeStyle = '#6a6e72'; c.lineWidth = 2.5; c.strokeRect(x, y + 48, 92, 122); ret(x + 45, y + 48, 2.5, 122, '#6a6e72'); sfuma(x + 9, y + 62, 28, 46, '#5d6e7b', '#2d3740'); sfuma(x + 55, y + 62, 28, 46, '#5d6e7b', '#2d3740'); }
      ret(0, y + 118, 2048, 4, '#8c9197'); ret(0, y + 150, 2048, 22, '#7a7f84'); ret(0, y + 172, 2048, 20, '#1b1c1e'); ret(700, y + 174, 520, 12, '#2c2e31');
      for (const x of [230, 330, 1718, 1818]) cerchio(x, y + 183, 9, '#3a3c3f'); }
    else { for (let x = 210; x < 1840; x += 136) sfuma(x + 8, y + 65, 120, 38, '#fff0cf', '#e6c588'); for (const x of porte) { ret(x + 9, y + 62, 28, 46, '#f1dcab'); ret(x + 55, y + 62, 28, 46, '#f1dcab'); } } }

  // la scritta col nome della stazione (un toponimo): lettere sole su fondo trasparente
  { const [x, y, w, h] = RIQUADRI.scritta, testo = 'VENEZIA SANTA LUCIA';
    if (!luci) c.clearRect(x, y - 8, w + 8, h + 16); else ret(x, y - 8, w + 8, h + 16, '#000000');
    c.font = '700 88px Arial, Helvetica, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = luci ? '#ffdfa6' : '#3b382f';
    const spazio = 16, larghe = [...testo].map(l => c.measureText(l).width), tutta = larghe.reduce((s, v) => s + v, 0) + spazio * (testo.length - 1), k = Math.min(1, (w - 28) / tutta);
    c.save(); c.translate(x + w / 2 - tutta * k / 2, y + h / 2 + 32); c.scale(k, 1); let px = 0; [...testo].forEach((l, i) => { c.fillText(l, px, 0); px += larghe[i] + spazio; }); c.restore(); }

  // l'orologio della galleria
  { const [x, y, w] = RIQUADRI.orologio, cx = x + w / 2, cy = y + w / 2;
    if (!luci) ret(x, y, w, w, '#2e3134'); cerchio(cx, cy, 74, luci ? '#fff2d0' : '#f3f1ea');
    c.strokeStyle = luci ? '#3a2a14' : '#1e2023'; c.lineCap = 'butt';
    for (let q = 0; q < 12; q++) { const an = q * TAU / 12; c.lineWidth = q % 3 ? 3 : 6; c.beginPath(); c.moveTo(cx + Math.sin(an) * 58, cy - Math.cos(an) * 58); c.lineTo(cx + Math.sin(an) * 68, cy - Math.cos(an) * 68); c.stroke(); }
    for (const [an, l, sp] of [[-TAU / 6, 38, 8], [TAU / 6, 56, 5]]) { c.lineWidth = sp; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(an) * l, cy - Math.cos(an) * l); c.stroke(); }
    cerchio(cx, cy, 6, luci ? '#3a2a14' : '#1e2023'); }

  // la testata della carrozza
  { const [x, y, w, h] = RIQUADRI.testata;
    if (!luci) { ret(x, y, w, h, '#cfd2d4'); ret(x, y, w, 10, '#8f9396'); ret(x + 44, y + 22, 62, 124, '#b9bcbe'); c.strokeStyle = '#6a6e72'; c.lineWidth = 2.5; c.strokeRect(x + 44, y + 22, 62, 124); sfuma(x + 52, y + 32, 46, 48, '#5d6e7b', '#2d3740'); ret(x, y + h - 22, w, 22, '#7a7f84'); cerchio(x + 22, y + 118, 7, '#f1ede0'); cerchio(x + w - 22, y + 118, 7, '#f1ede0'); }
    else { ret(x + 52, y + 32, 46, 48, '#c9b080'); cerchio(x + 22, y + 118, 7, '#fff6d8'); cerchio(x + w - 22, y + 118, 7, '#fff6d8'); } }

  // il bianco per le parti a tinta piana
  if (!luci) { const [x, y, w, h] = RIQUADRI.bianco; ret(x - 8, y - 6, w + 12, h + 14, '#ffffff'); }
  return t;
}

// ---------- l'accumulo dei triangoli, un mucchio per materiale ----------
class Mucchio {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  punto(p, n, uv, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[0], uv[1]); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // il triangolo si gira da sé verso la normale voluta
  tri(a, b, c, n) {
    const Q = this.p, ax = Q[a * 3], ay = Q[a * 3 + 1], az = Q[a * 3 + 2], ex = Q[b * 3] - ax, ey = Q[b * 3 + 1] - ay, ez = Q[b * 3 + 2] - az, fx = Q[c * 3] - ax, fy = Q[c * 3 + 1] - ay, fz = Q[c * 3 + 2] - az;
    if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  // un poligono piano per punti [x, y, z] del mondo (fino a quattro: convesso; di più: anche concavo). uv: una coppia sola o una per punto; col: un colore solo o uno per punto
  poli(pts, n, uv, col) {
    const k = [], piuUv = Array.isArray(uv[0]), piuCol = Array.isArray(col[0]);
    for (let q = 0; q < pts.length; q++) k.push(this.punto(pts[q], n, piuUv ? uv[q] : uv, piuCol ? col[q] : col));
    if (pts.length <= 4) { for (let q = 1; q + 1 < pts.length; q++) this.tri(k[0], k[q], k[q + 1], n); return; }
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    const piatto = ay >= ax && ay >= az ? p => new THREE.Vector2(p[0], p[2]) : ax >= az ? p => new THREE.Vector2(p[2], p[1]) : p => new THREE.Vector2(p[0], p[1]);
    for (const f of THREE.ShapeUtils.triangulateShape(pts.map(piatto), [])) this.tri(k[f[0]], k[f[1]], k[f[2]], n);
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
// la normale del piano per tre punti, girata dalla parte di «verso»
function normale(a, b, c, verso) { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let n = [ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / l); return n[0] * verso[0] + n[1] * verso[1] + n[2] * verso[2] < 0 ? n.map(v => -v) : n; }

// ---------- i pezzi, nel riferimento della stazione ----------
const ret = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const quad = (p, q, y0, y1) => [[p[0], p[1], y0], [q[0], q[1], y0], [q[0], q[1], y1], [p[0], p[1], y1]];
// una faccia di pietra per punti [a, b, y]; n = la normale [verso a, verso b, verso l'alto]; la tela corre secondo la giacitura
function faccia(M, pts, n, col, scala = T) {
  const uv = Math.abs(n[2]) > 0.7 ? q => [q[1] / scala, q[0] / scala] : Math.abs(n[0]) >= Math.abs(n[1]) ? q => [q[1] / scala, q[2] / scala] : q => [q[0] / scala, q[2] / scala];
  M.poli(pts.map(q => P(q[0], q[1], q[2])), N(n), pts.map(uv), col);
}
// una faccia a tinta piana (il bianco dell'atlante per la tinta)
function facciaTinta(M, pts, n, col) { M.poli(pts.map(q => P(q[0], q[1], q[2])), N(n), UVB, col); }
// una faccia inclinata: la normale si calcola dai punti e si gira dalla parte di «verso»
function falda(M, pts, col, verso, piana = false) {
  const W = pts.map(q => P(q[0], q[1], q[2])), n = normale(W[0], W[1], W[2], N(verso));
  M.poli(W, n, piana ? UVB : pts.map(q => [q[1] / T, q[0] / T]), col);
}
// la normale di un lato del poligono, girata in fuori rispetto al mezzo [ca, cb]
function inFuori(p, q, ca, cb) { let na = q[1] - p[1], nb = p[0] - q[0]; const l = Math.hypot(na, nb) || 1; na /= l; nb /= l; return ((p[0] + q[0]) / 2 - ca) * na + ((p[1] + q[1]) / 2 - cb) * nb < 0 ? [-na, -nb, 0] : [na, nb, 0]; }
const mezzo = pts => { let ca = 0, cb = 0; for (const p of pts) { ca += p[0] / pts.length; cb += p[1] / pts.length; } return [ca, cb]; };
// un prisma dritto sulla pianta «pts» (convessa), da y0 a y1. o.salta = i lati senza muro; o.sopra = tinta del coperchio (false: niente);
// o.sotto = tinta del fondo; o.piano = vero per le facce a tinta piana (per il mucchio dell'atlante)
function prisma(M, pts, y0, y1, col, o = {}) {
  const [ca, cb] = mezzo(pts), fa = o.piano ? facciaTinta : faccia;
  for (let k = 0; k < pts.length; k++) { if (o.salta && o.salta.includes(k)) continue; const p = pts[k], q = pts[(k + 1) % pts.length]; fa(M, quad(p, q, y0, y1), inFuori(p, q, ca, cb), o.muri ?? col); }
  if (o.sopra !== false) fa(M, pts.map(p => [p[0], p[1], y1]), [0, 0, 1], o.sopra ?? col);
  if (o.sotto) fa(M, pts.map(p => [p[0], p[1], y0]), [0, 0, -1], o.sotto);
}
// un corpo con le cime a quote diverse (guance delle scale, rampe, muretti in pendenza)
function corpoPendente(M, pts, yb, cime, col, colSopra = col) {
  const [ca, cb] = mezzo(pts);
  for (let k = 0; k < pts.length; k++) { const j = (k + 1) % pts.length, p = pts[k], q = pts[j]; faccia(M, [[p[0], p[1], yb], [q[0], q[1], yb], [q[0], q[1], cime[j]], [p[0], p[1], cime[k]]], inFuori(p, q, ca, cb), col); }
  falda(M, pts.map((p, k) => [p[0], p[1], cime[k]]), colSopra, [0, 0, 1]);
}
// il tetto piano di un corpo: il giro del parapetto di pietra e, più sotto, il campo della guaina
function tettoPiano(B, pts, y, o = {}) {
  const bordo = o.bordo ?? 0.4, giu = o.giu ?? 0.35, n = pts.length, dentro = [], [ca, cb] = mezzo(pts), M = B.pietra;
  for (let k = 0; k < n; k++) { const v = pts[k], p = pts[(k + n - 1) % n], q = pts[(k + 1) % n], l1 = Math.hypot(q[0] - v[0], q[1] - v[1]), l2 = Math.hypot(p[0] - v[0], p[1] - v[1]);
    dentro.push([v[0] + bordo * ((q[0] - v[0]) / l1 + (p[0] - v[0]) / l2), v[1] + bordo * ((q[1] - v[1]) / l1 + (p[1] - v[1]) / l2)]); }
  for (let k = 0; k < n; k++) { const j = (k + 1) % n, v = pts[k], q = pts[j], v2 = dentro[k], q2 = dentro[j], nf = inFuori(v, q, ca, cb);
    faccia(M, [[v[0], v[1], y], [q[0], q[1], y], [q2[0], q2[1], y], [v2[0], v2[1], y]], [0, 0, 1], o.col ?? ISTRIA);
    faccia(M, quad(v2, q2, y - giu, y), [-nf[0], -nf[1], 0], OMBRA); }
  faccia(M, dentro.map(p => [p[0], p[1], y - giu]), [0, 0, 1], o.campo ?? GUAINA, 9.6);
}
// un pannello dell'atlante su un muro dritto da p a q, da y0 a y1; nl = da che parte guarda il muro [verso a, verso b];
// la fascia «nome» si ripete «giri» volte, da sinistra a destra per chi guarda da fuori. o.v = [da, a] la parte di fascia in altezza (0 in basso, 1 in alto)
function pannello(M, p, q, nl, y0, y1, nome, giri, o = {}) {
  let n = inFuori(p, q, (p[0] + q[0]) / 2 - nl[0], (p[1] + q[1]) / 2 - nl[1]); const W = N(n), s = o.sporge ?? 0;
  // chi guarda da fuori ha a destra il verso (nz, -nx)
  let A0 = P(p[0], p[1], 0), A1 = P(q[0], q[1], 0); if ((A1[0] - A0[0]) * W[2] - (A1[2] - A0[2]) * W[0] < 0) { const x = A0; A0 = A1; A1 = x; }
  const pt = (A, y) => [A[0] + W[0] * s, y, A[2] + W[2] * s];
  let uv;
  if (RIGHE[nome]) { const [vb, va] = fascia(nome), f = o.v ?? [0, 1], v0 = vb + (va - vb) * f[0], v1 = vb + (va - vb) * f[1], u0 = o.u0 ?? 0; uv = [[u0, v0], [u0 + giri, v0], [u0 + giri, v1], [u0, v1]]; }
  else { const [x, y, w, h] = RIQUADRI[nome], u0 = (x + 1.5) / 2048, u1 = (x + w - 1.5) / 2048, v0 = 1 - (y + h - 1.5) / 2048, v1 = 1 - (y + 1.5) / 2048; uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; }
  M.poli([pt(A0, y0), pt(A1, y0), pt(A1, y1), pt(A0, y1)], W, uv, o.col ?? BIANCO);
}
// un muro di pietra da yb a yt con dentro, da y0 a y1, una fascia dell'atlante (finestre, vetri)
function muroFascia(B, p, q, nl, yb, yt, y0, y1, nome, giri, o = {}) {
  const n = inFuori(p, q, (p[0] + q[0]) / 2 - nl[0], (p[1] + q[1]) / 2 - nl[1]);
  if (y0 > yb + 0.01) faccia(B.pietra, quad(p, q, yb, y0), n, o.sotto ?? ISTRIA);
  if (yt > y1 + 0.01) faccia(B.pietra, quad(p, q, y1, yt), n, ISTRIA);
  pannello(o.vetro ? B.vetro : B.atl, p, q, nl, y0, y1, nome, giri, o);
}
// una scalinata che scende verso il canale: da a0 (in alto, a quota yAlto) ad a1 (il piede), larga da b0 a b1, con n alzate
function scalinata(M, a0, a1, b0, b1, yAlto, n, alzata) {
  const pedata = (a1 - a0) / (n - 1);
  for (let k = 0; k < n; k++) { const a = a0 + k * pedata, y = yAlto - k * alzata;
    faccia(M, [[a, b0, y - alzata], [a, b1, y - alzata], [a, b1, y], [a, b0, y]], [1, 0, 0], ALZATA);
    if (k < n - 1) faccia(M, [[a, b0, y - alzata], [a + pedata, b0, y - alzata], [a + pedata, b1, y - alzata], [a, b1, y - alzata]], [0, 0, 1], GRADINO); }
}
// un'asta a sezione quadra fra due punti del mondo (corrimano, pali)
function asta(M, p0, p1, r, col) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
  const su = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let v = [d[1] * su[2] - d[2] * su[1], d[2] * su[0] - d[0] * su[2], d[0] * su[1] - d[1] * su[0]]; const lv = Math.hypot(v[0], v[1], v[2]) || 1; v = v.map(x => x / lv);
  const u = [v[1] * d[2] - v[2] * d[1], v[2] * d[0] - v[0] * d[2], v[0] * d[1] - v[1] * d[0]];
  const spigoli = [[1, 1], [-1, 1], [-1, -1], [1, -1]], c = (p, k) => [p[0] + (u[0] * spigoli[k][0] + v[0] * spigoli[k][1]) * r, p[1] + (u[1] * spigoli[k][0] + v[1] * spigoli[k][1]) * r, p[2] + (u[2] * spigoli[k][0] + v[2] * spigoli[k][1]) * r];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4, su2 = (spigoli[k][0] + spigoli[j][0]) / 2, sv2 = (spigoli[k][1] + spigoli[j][1]) / 2;
    M.poli([c(p0, k), c(p1, k), c(p1, j), c(p0, j)], [u[0] * su2 + v[0] * sv2, u[1] * su2 + v[1] * sv2, u[2] * su2 + v[2] * sv2], UVB, col); }
}
// un tetto di coppi su un corpo lungo: p0→p1 e p3→p2 i lati lunghi; gronda a yg, colmo a yc; a padiglione oppure a capanna
function tettoCoppi(B, q, yg, yc, padiglione) {
  const [p0, p1, p2, p3] = q, m0 = [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2], m1 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], lung = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]), d = [(m1[0] - m0[0]) / lung, (m1[1] - m0[1]) / lung];
  const larga = Math.hypot(p0[0] - p3[0], p0[1] - p3[1]), w = [(p0[0] - p3[0]) / larga, (p0[1] - p3[1]) / larga], s = 0.4, rientro = padiglione ? Math.min(larga / 2, lung / 2 - 0.3) : -s;
  const g = (p, sd, sw) => [p[0] + d[0] * s * sd + w[0] * s * sw, p[1] + d[1] * s * sd + w[1] * s * sw, yg - 0.12];
  const e0 = g(p0, -1, 1), e1 = g(p1, 1, 1), e2 = g(p2, 1, -1), e3 = g(p3, -1, -1), r0 = [m0[0] + d[0] * rientro, m0[1] + d[1] * rientro, yc], r1 = [m1[0] - d[0] * rientro, m1[1] - d[1] * rientro, yc];
  const [vb, va] = fascia('coppi'), M = B.atl, lungo = p => ((p[0] - p0[0]) * d[0] + (p[1] - p0[1]) * d[1]) / 8, largo = p => ((p[0] - p3[0]) * w[0] + (p[1] - p3[1]) * w[1]) / 8;
  const stendi = (pts, uv, verso) => { const W = pts.map(p => P(p[0], p[1], p[2])); M.poli(W, normale(W[0], W[1], W[2], N(verso)), uv, BIANCO); };
  stendi([e0, e1, r1, r0], [[lungo(e0), vb], [lungo(e1), vb], [lungo(r1), va], [lungo(r0), va]], [w[0], w[1], 1]);
  stendi([e2, e3, r0, r1], [[lungo(e2), vb], [lungo(e3), vb], [lungo(r0), va], [lungo(r1), va]], [-w[0], -w[1], 1]);
  if (padiglione) { stendi([e3, e0, r0], [[largo(e3), vb], [largo(e0), vb], [largo(r0), va]], [-d[0], -d[1], 1]); stendi([e1, e2, r1], [[largo(e1), vb], [largo(e2), vb], [largo(r1), va]], [d[0], d[1], 1]); }
  else { facciaTinta(M, [[p3[0], p3[1], yg], [p0[0], p0[1], yg], [m0[0], m0[1], yc - 0.1]], [-d[0], -d[1], 0], INTONACO); facciaTinta(M, [[p1[0], p1[1], yg], [p2[0], p2[1], yg], [m1[0], m1[1], yc - 0.1]], [d[0], d[1], 0], INTONACO); }
}
// uno scatolone ripetuto (pilastri, colonne, respingenti): finisce in una sola mesh a istanze
const scatola = (B, a, b, y, la, lb, h, col) => B.scatole.push({ a, b, y, la, lb, h, col });

// ---------- il fronte sul piazzale: podio, scalinata, facciata, pensilina, padiglione ----------
function fronte(B) {
  const M = B.pietra, campata = (18.6 + 39.5) / 11;
  // il podio: i pezzi piani a quota del pavimento dell'atrio
  prisma(M, ret(-1.6, 5.1, -45.9, 14.5), YT, YP, ZOCCOLO, { sopra: LASTRICO, salta: [1] });
  prisma(M, ret(-5.1, -1.6, -45.9, -40.7), YT, YP, ZOCCOLO, { sopra: LASTRICO });
  prisma(M, ret(-1.6, 6.6, 14.5, 16), YT, YP, ZOCCOLO, { sopra: LASTRICO });
  prisma(M, ret(-1.6, 3.5, 16, 45.5), YT, YP, ZOCCOLO, { sopra: LASTRICO });
  prisma(M, ret(-23.5, -1.6, 40.7, 45.5), YT, YP, ZOCCOLO, { sopra: LASTRICO });
  prisma(M, ret(-23.5, -12.3, 45.5, 55.5), YT, YP, ZOCCOLO, { sopra: LASTRICO, salta: [1] });
  prisma(M, ret(-5.2, 9.5, -61.7, -45.9), YT, YP, ZOCCOLO, { sopra: LASTRICO });
  // la scalinata larga verso il canale (dodici alzate) e le due guance
  scalinata(M, 5.1, 13.6, -45.9, 13.9, YP, 12, (YP - YT) / 12);
  corpoPendente(M, ret(5.1, 13.9, 13.9, 14.5), YT, [YP + 0.5, YT + 0.5, YT + 0.5, YP + 0.5], ISTRIA);
  corpoPendente(M, ret(5.1, 13.9, -46.5, -45.9), YT, [YP + 0.5, YT + 0.5, YT + 0.5, YP + 0.5], ISTRIA);
  // le rampe a sud-ovest: la salita lungo il muro, il pianerottolo, la discesa verso il piazzale; i loro muretti
  const yPian = YT + 0.46;
  corpoPendente(M, ret(3.5, 6.6, 16, 41.6), YT, [YP, YP, yPian, yPian], ZOCCOLO, LASTRICO);
  prisma(M, ret(3.5, 10, 41.6, 45.7), YT, yPian, ZOCCOLO, { sopra: LASTRICO });
  corpoPendente(M, ret(6.6, 10, 32.9, 41.6), YT, [YT + 0.01, YT + 0.01, yPian, yPian], ZOCCOLO, LASTRICO);
  prisma(M, ret(3.35, 3.65, 16, 45.7), YT, YP + 1, ISTRIA);
  corpoPendente(M, ret(6.45, 6.75, 14.5, 41.2), YT, [YP + 0.95, YP + 0.95, yPian + 0.95, yPian + 0.95], ISTRIA);
  prisma(M, ret(9.85, 10.15, 32.9, 45.85), YT, yPian + 0.95, ISTRIA);
  prisma(M, ret(3.65, 9.85, 45.55, 45.85), YT, yPian + 0.95, ISTRIA);
  prisma(M, ret(-11.5, 3.65, 45.35, 45.65), YT, YP + 1, ISTRIA);
  // il cortile di fianco: la scala verso il canale, i muri di cinta
  scalinata(M, -12.3, -7.5, 45.65, 55.4, YP, 12, (YP - YT) / 12);
  prisma(M, ret(-23.5, -7.4, 55.4, 55.7), YT, YP + 1, ISTRIA);
  prisma(M, ret(-6.25, -5.95, 55.7, 60.5), YT, 3.2, ISTRIA);
  prisma(M, [[-6.1, 60.35], [10.7, 61.25], [10.7, 61.55], [-6.1, 60.65]], YT, 3.2, ISTRIA);

  // il corpo basso del fronte: la spalla di nord-est, il tratto pieno di sud-ovest, la fascia sopra la vetrata
  prisma(M, ret(-5.1, 0, -40.7, -39.5), YT, Y_FRONTE, ISTRIA, { sopra: false });
  prisma(M, ret(-5.1, 0, 18.6, 40.7), YT, Y_FRONTE, ISTRIA, { sopra: false, salta: [1, 2] });
  faccia(M, quad([0, 18.6], [0, 19.8], YT, Y_FRONTE), [1, 0, 0], ISTRIA);
  muroFascia(B, [0, 40.7], [0, 19.8], [1, 0], YT, Y_FRONTE, YP, Y_FRONTE, 'ala', 5 / 4);
  muroFascia(B, [-23.6, 40.7], [0, 40.7], [0, 1], YT, Y_FRONTE, YP, Y_FRONTE, 'ala', 5 / 4);
  faccia(M, quad([0, -39.5], [0, 18.6], Y_FASCIA, Y_FRONTE), [1, 0, 0], ISTRIA);
  faccia(M, [[-1.6, -39.5, Y_FASCIA], [0, -39.5, Y_FASCIA], [0, 18.6, Y_FASCIA], [-1.6, 18.6, Y_FASCIA]], [0, 0, -1], OMBRA);
  tettoPiano(B, ret(-5.1, 0, -40.7, 40.7), Y_FRONTE);
  // la vetrata dell'atrio, arretrata: sotto la pensilina le porte, sopra il sopraluce; davanti i pilastri di pietra
  pannello(B.vetro, [-1.6, 18.6], [-1.6, -39.5], [1, 0], YP, Y_SOFF, 'vetrata', 5.5);
  pannello(B.vetro, [-1.6, 18.6], [-1.6, -39.5], [1, 0], Y_PENS, Y_FASCIA, 'sopraluce', 5.5);
  for (let k = 1; k <= 10; k++) { const b = 18.6 - k * campata; prisma(M, ret(-0.75, -0.1, b - 0.26, b + 0.26), YP, Y_FASCIA, ISTRIA, { sopra: false }); }
  // la pensilina piatta, che gira l'angolo di nord-est: zinco sopra, bordo scuro, cielo chiaro
  prisma(B.atl, ret(-1.6, 4.6, -40.7, 19.8), Y_SOFF, Y_PENS, BRONZO, { piano: true, sopra: ZINCO, sotto: SOFFITTO });
  prisma(B.atl, ret(-5.1, 4.6, -44.2, -40.7), Y_SOFF, Y_PENS, BRONZO, { piano: true, sopra: ZINCO, sotto: SOFFITTO });
  // la scritta, lettere scure sulla fascia di pietra
  { const alta = Y_FRONTE - Y_FASCIA - 0.1, larga = alta * RIQUADRI.scritta[2] / RIQUADRI.scritta[3], bc = (18.6 - 39.5) / 2;
    pannello(B.scritta, [0, bc + larga / 2], [0, bc - larga / 2], [1, 0], Y_FASCIA + 0.05, Y_FRONTE - 0.05, 'scritta', 1, { sporge: 0.03 }); }
  if (B.luce) {
    // i lumi sotto la pensilina, uno per campata, e il loro chiarore sul podio
    for (let k = 0; k < 11; k++) { const b = 18.6 - (k + 0.5) * campata; facciaTinta(B.luce, [[1.9, b - 0.22, Y_SOFF - 0.02], [3.1, b - 0.22, Y_SOFF - 0.02], [3.1, b + 0.22, Y_SOFF - 0.02], [1.9, b + 0.22, Y_SOFF - 0.02]], [0, 0, -1], BIANCO); }
    const c = [0.3, 0.2, 0.1], z = [0, 0, 0], y = YP + 0.05, W = (a, b) => P(a, b, y);
    B.aloni.poli([W(-1.5, -43.8), W(2.2, -43.8), W(2.2, 19.6), W(-1.5, 19.6)], [0, 1, 0], [0, 0], [c, c, c, c]);
    B.aloni.poli([W(2.2, -43.8), W(5.0, -43.8), W(5.0, 19.6), W(2.2, 19.6)], [0, 1, 0], [0, 0], [c, z, z, c]);
    // i corrimano della scalinata
    for (const b of [-34, -22, -10, 2]) { asta(B.ferro, P(5.2, b, YP + 0.95), P(13.5, b, YT + 0.95), 0.035, FERRO); for (const f of [0.02, 0.5, 0.98]) { const a = 5.2 + 8.3 * f, y0 = YP - (YP - YT) * f; asta(B.ferro, P(a, b, y0 - 0.2), P(a, b, y0 + 0.95), 0.03, FERRO); } }
  }

  // il padiglione vetrato di nord-est, sotto il suo tetto piatto alla quota della pensilina
  pannello(B.vetro, [8.3, -46.9], [8.3, -60.7], [1, 0], YP, Y_SOFF, 'vetrata', 1.5);
  pannello(B.vetro, [8.3, -60.7], [-5.1, -60.7], [0, -1], YP, Y_SOFF, 'vetrata', 1.5);
  pannello(B.vetro, [-5.1, -46.9], [8.3, -46.9], [0, 1], YP, Y_SOFF, 'vetrata', 1.5);
  prisma(B.atl, ret(-5.1, 9.5, -61.7, -45.9), Y_SOFF, Y_PENS, BRONZO, { piano: true, sopra: ZINCO, sotto: SOFFITTO });
  for (const b of [-61.35, -46.25]) scatola(B, 9.15, b, YP, 0.3, 0.3, Y_SOFF - YP, ISTRIA);
}

// ---------- il fabbricato di testa dietro il fronte: muro alto, corpi alti, tetto dell'atrio col lucernario, corpi bassi ----------
function testa(B) {
  const M = B.pietra;
  // il muro alto dietro il fronte
  prisma(M, ret(-5.8, -5.1, -40.7, 22.8), Y_FRONTE - 0.4, Y_ALTO, ISTRIA);
  // il corpo alto di nord-est, arretrato rispetto al fronte
  prisma(M, ret(-20, -5.1, -73.4, -40.7), YT, Y_ALTO, ISTRIA, { sopra: false, salta: [0, 1] });
  muroFascia(B, [-5.1, -40.7], [-5.1, -73.4], [1, 0], YT, Y_ALTO, YP, Y_FRONTE, 'ala', 7 / 4, { sotto: ZOCCOLO });
  muroFascia(B, [-20, -73.4], [-5.1, -73.4], [0, -1], YT, Y_ALTO, YP, Y_FRONTE, 'ala', 3 / 4, { sotto: ZOCCOLO });
  tettoPiano(B, ret(-20, -5.1, -73.4, -40.7), Y_ALTO);
  prisma(M, ret(-37.5, -20, -73.7, -67), YT, Y_ALTO, ISTRIA, { sopra: false, salta: [0] });
  muroFascia(B, [-37.5, -73.7], [-20, -73.7], [0, -1], YT, Y_ALTO, YP, Y_FRONTE, 'ala', 1, { sotto: ZOCCOLO });
  tettoPiano(B, ret(-37.5, -20, -73.7, -67), Y_ALTO);
  // il corpo alto di sud-ovest
  prisma(M, ret(-38.2, -5.1, 22.8, 32), YT, Y_ALTO, ISTRIA, { sopra: false });
  tettoPiano(B, ret(-38.2, -5.1, 22.8, 32), Y_ALTO);
  prisma(M, ret(-38.1, -26.4, 13.2, 22.8), YT, Y_ALTO, ISTRIA, { sopra: false });
  tettoPiano(B, ret(-38.1, -26.4, 13.2, 22.8), Y_ALTO);
  // il tetto basso dell'atrio e il suo orlo verso la galleria
  faccia(M, [[-38, -67], [-20, -67], [-20, -40.7], [-5.8, -40.7], [-5.8, 22.8], [-26.4, 22.8], [-26.4, 13.2], [-38, 13.2]].map(p => [p[0], p[1], Y_FRONTE]), [0, 0, 1], GUAINA, 9.6);
  faccia(M, quad([-38, -67], [-38, 13.2], Y_GALL - 0.4, Y_FRONTE), [-1, 0, 0], ISTRIA);
  // il lucernario: zoccolo, giro di vetri, tetto di lamiera a due falde
  { const a0 = -25.2, a1 = -8, b0 = -40, b1 = 13.1, ac = (a0 + a1) / 2, y0 = Y_FRONTE + 0.5, y1 = 12.2, yc = 13.1, s = 0.4, giri = (b1 - b0) / 10.6;
    prisma(M, ret(a0, a1, b0, b1), Y_FRONTE, y0, ISTRIA, { sopra: false });
    pannello(B.vetro, [a1, b1], [a1, b0], [1, 0], y0, y1, 'lucernaio', giri); pannello(B.vetro, [a0, b0], [a0, b1], [-1, 0], y0, y1, 'lucernaio', giri);
    pannello(B.vetro, [a0, b1], [a1, b1], [0, 1], y0, y1, 'lucernaio', 1.5); pannello(B.vetro, [a1, b0], [a0, b0], [0, -1], y0, y1, 'lucernaio', 1.5);
    falda(B.atl, [[a0 - s, b0 - s, y1], [a0 - s, b1 + s, y1], [ac, b1 + s, yc], [ac, b0 - s, yc]], ZINCO, [0, 0, 1], true);
    falda(B.atl, [[a1 + s, b0 - s, y1], [a1 + s, b1 + s, y1], [ac, b1 + s, yc], [ac, b0 - s, yc]], ZINCO, [0, 0, 1], true);
    facciaTinta(B.atl, [[a0, b1, y1], [a1, b1, y1], [ac, b1, yc]], [0, 1, 0], ZINCO_SCURO); facciaTinta(B.atl, [[a0, b0, y1], [a1, b0, y1], [ac, b0, yc]], [0, -1, 0], ZINCO_SCURO); }
  // i corpi bassi di sud-ovest
  prisma(M, ret(-38.2, -5.1, 32, 40.7), YT, Y_FRONTE, ISTRIA, { sopra: false, salta: [2] });
  tettoPiano(B, ret(-38.2, -5.1, 32, 40.7), Y_FRONTE);
  prisma(M, ret(-38.8, -23.6, 40.7, 61.3), YT, Y_FRONTE, ISTRIA, { sopra: false, salta: [1] });
  muroFascia(B, [-23.6, 61.3], [-23.6, 40.7], [1, 0], YT, Y_FRONTE, YP, Y_FRONTE, 'ala', 5 / 4, { sotto: ZOCCOLO });
  tettoPiano(B, ret(-38.8, -23.6, 40.7, 61.3), Y_FRONTE);
  prisma(M, ret(-39.3, -28.2, 61.3, 68.1), YT, 7.8, ISTRIA, { sopra: false });
  tettoPiano(B, ret(-39.3, -28.2, 61.3, 68.1), 7.8);
  // qualche macchina sui tetti
  for (const [a, b, y, la, lb, h] of [[-13, -62, Y_ALTO - 0.35, 3.2, 2.2, 1.3], [-13, -52, Y_ALTO - 0.35, 2.2, 2.2, 1.0], [-30, 27.4, Y_ALTO - 0.35, 3.4, 2.4, 1.3], [-31, -55, Y_FRONTE, 2.6, 2.0, 1.1], [-33, 3, Y_FRONTE, 2.6, 2.0, 1.1], [-20, 36.3, Y_FRONTE - 0.35, 3, 2.2, 1.2]]) scatola(B, a, b, y, la, lb, h, ZINCO);
}

// ---------- la galleria di testa (aperta a terra verso i binari), la pensilina di testa ----------
function galleria(B) {
  const M = B.pietra, a0 = -50.2, a1 = -37.8, b0 = -73.8, b1 = 45.3;
  // il corpo alto sopra il passaggio: verso i binari un nastro di vetri e l'orologio
  prisma(M, ret(a0, a1, b0, b1), Y_SOTTO, Y_GALL, ISTRIA, { sopra: false, sotto: SOFFITTO, salta: [3] });
  faccia(M, quad([a0, b0], [a0, -71], Y_SOTTO, Y_GALL), [-1, 0, 0], ISTRIA); faccia(M, quad([a0, 42.4], [a0, b1], Y_SOTTO, Y_GALL), [-1, 0, 0], ISTRIA);
  muroFascia(B, [a0, -71], [a0, 42.4], [-1, 0], Y_SOTTO, Y_GALL, 6.5, 7.9, 'sopraluce', 10.5, { vetro: true });
  pannello(B.atl, [a0, -15], [a0, -13], [-1, 0], 6.25, 8.25, 'orologio', 1, { sporge: 0.06 });
  tettoPiano(B, ret(a0, a1, b0, b1), Y_GALL);
  // il fondo del passaggio: le botteghe ai lati, in mezzo le porte a vetri dell'atrio
  faccia(M, quad([a1, b0], [a1, -67], YT, Y_SOTTO), [-1, 0, 0], ISTRIA); faccia(M, quad([a1, 43], [a1, b1], YT, Y_SOTTO), [-1, 0, 0], ISTRIA);
  pannello(B.atl, [a1, -67], [a1, -24], [-1, 0], YT, Y_SOTTO, 'botteghe', 7 / 4);
  pannello(B.vetro, [a1, -24], [a1, 0], [-1, 0], YT, Y_SOTTO, 'vetrata', 2.5);
  pannello(B.atl, [a1, 0], [a1, 43], [-1, 0], YT, Y_SOTTO, 'botteghe', 7 / 4);
  for (let b = -71; b < 44; b += 6) scatola(B, a0 + 0.5, b, YT, 0.6, 0.6, Y_SOTTO - YT, ISTRIA);
  // i due passaggi coperti alle testate della galleria
  prisma(B.atl, ret(-53, -49.4, -79.6, -73.8), 5.5, 6.0, CEMENTO, { piano: true, sotto: SOFFITTO });
  for (const a of [-52.6, -49.8]) scatola(B, a, -79.2, YT, 0.4, 0.4, 4.5, CEMENTO);
  prisma(M, ret(-50.7, -38.3, 45.3, 56), 4.8, 6.0, ISTRIA, { sopra: GUAINA, sotto: SOFFITTO });
  for (const a of [-50.3, -44.5, -38.7]) scatola(B, a, 55.6, YT, 0.45, 0.45, 3.8, ISTRIA);
  // la pensilina di testa, di traverso davanti ai respingenti
  prisma(B.atl, ret(-54.6, a0, -73, 44.4), Y_PI + 0.03, Y_PI + 0.23, CEMENTO, { piano: true, sotto: SOFFITTO });
  if (B.luce) { const c = [0.26, 0.19, 0.11], z = [0, 0, 0], W = (a, b) => P(a, b, YT + 0.05);
    facciaTinta(B.luce, [[-44.3, -70, Y_SOTTO - 0.02], [-43.7, -70, Y_SOTTO - 0.02], [-43.7, 42, Y_SOTTO - 0.02], [-44.3, 42, Y_SOTTO - 0.02]], [0, 0, -1], BIANCO);
    B.aloni.poli([W(-55, -72), W(-44, -72), W(-44, 44), W(-55, 44)], [0, 1, 0], [0, 0], [z, c, c, z]); B.aloni.poli([W(-44, -72), W(-38, -72), W(-38, 44), W(-44, 44)], [0, 1, 0], [0, 0], [c, c, c, c]); }
}

// ---------- le due ali lungo i binari ----------
function ali(B) {
  const M = B.pietra;
  // l'ala di sud-ovest, moderna e rivestita di pietra: la testa bassa, il corpo lungo a due piani, la coda
  for (const [a0, a1, cima, campate, v] of [[-68.4, -50.5, 6.6, 4, [0, 0.56]], [-229, -68.4, 10, 36, [0, 1]], [-247.8, -229, 8, 4, [0, 1]]]) {
    const pts = [[a0, muroSO(a0)], [a1, muroSO(a1)], [a1, fuoriSO(a1)], [a0, fuoriSO(a0)]], yf = v[1] < 1 ? YT + 9 * v[1] : cima;
    prisma(M, pts, YT, cima, ISTRIA, { sopra: false, salta: [0, 2] });
    muroFascia(B, pts[0], pts[1], [0, -1], YT, cima, YT, yf, 'ala', campate / 4, { v });
    muroFascia(B, pts[3], pts[2], [0, 1], YT, cima, YT, yf, 'ala', campate / 4, { v });
    tettoPiano(B, pts, cima);
  }
  // l'ala di nord-est: case più vecchie, intonaco e coppi. [da, a, quanto è fonda, gronda, colmo, a padiglione]
  for (const [a0, a1, fonda, yg, yc, pad] of [[-81.7, -52.5, 7.3, 5.6, 7.0, true], [-104.5, -81.7, 12.2, 10.8, 13.0, true], [-180.3, -104.5, 11.6, 7.6, 9.6, false], [-202.9, -180.3, 12.0, 10.8, 13.0, true], [-225.1, -202.9, 7.4, 5.6, 7.0, true]]) {
    const pts = [[a0, muroNE(a0)], [a1, muroNE(a1)], [a1, muroNE(a1) - fonda], [a0, muroNE(a0) - fonda]], campate = Math.max(1, Math.round((a1 - a0) / 4));
    prisma(B.atl, pts, YT, yg, INTONACO, { piano: true, sopra: false, salta: [0, 2] });
    for (const [p, q, nl] of [[pts[0], pts[1], [0, 1]], [pts[3], pts[2], [0, -1]]]) {
      pannello(B.atl, p, q, nl, YT, YT + 3.4, 'terra', campate / 4);
      for (let y = YT + 3.4; y + 3.2 <= yg + 0.01; y += 3.2) pannello(B.atl, p, q, nl, y, y + 3.2, 'alto', campate / 4);
      const resto = YT + 3.4 + 3.2 * Math.floor((yg + 0.01 - YT - 3.4) / 3.2); if (yg > resto + 0.05) facciaTinta(B.atl, quad(p, q, resto, yg), [nl[0], nl[1], 0], INTONACO);
    }
    tettoCoppi(B, pts, yg, yc, pad);
  }
  // la tettoia bassa addossata in fondo
  prisma(B.atl, [[-220.1, muroNE(-220.1) - 7.4], [-203, muroNE(-203) - 7.4], [-203, muroNE(-203) - 10.2], [-220.1, muroNE(-220.1) - 10.2]], YT, 4.2, INTONACO, { piano: true, sopra: COPPO });
}

// ---------- i binari: pensiline, respingenti, treni fermi ----------
function pensiline() {
  const L = [], tra = (k, d) => a => binario(k, a) + d, pezzo = (a0, a1, fl, fr) => [[a0, fl(a0), fr(a0)], [a1, fl(a1), fr(a1)]];
  L.push(pezzo(-54.6, -225.1, a => muroNE(a) + 0.05, tra(0, -1.1)));
  L.push(pezzo(-225.1, -327, () => -77.5, tra(0, -1.1)));
  for (const [i, j, fine] of [[1, 2, -357], [3, 4, -357], [6, 7, -357], [9, 10, -356], [12, 13, -325], [14, 15, -292]]) L.push(pezzo(-54.6, fine, tra(i, 1.1), tra(j, -1.1)));
  L.push(pezzo(-54.6, -247.8, tra(16, 1.1), a => muroSO(a) - 0.05));
  L.push(pezzo(-247.8, -293, tra(16, 1.1), a => 42.9 + (a + 247.8) * 0.0435));
  return L;
}
function binari(B) {
  const sp = 0.16, giu = q => [q[0], q[1], q[2] - sp];
  for (const [s0, s1] of pensiline()) {
    // la pensilina «a farfalla»: due ali di cemento che scendono verso il mezzo, dove corre un nastro di vetro
    const sez = s => { const c = (s[1] + s[2]) / 2; return [[s[0], s[1], Y_PG], [s[0], c - 0.9, Y_PI], [s[0], c + 0.9, Y_PI], [s[0], s[2], Y_PG]]; }, A0 = sez(s0), A1 = sez(s1);
    for (let k = 0; k < 3; k++) { const f = [A0[k], A1[k], A1[k + 1], A0[k + 1]]; falda(B.atl, f, k === 1 ? LUCERNARIO : CEMENTO, [0, 0, 1], true); falda(B.atl, f.map(giu), SOFFITTO, [0, 0, -1], true); }
    const orlo = (p, q, nb) => facciaTinta(B.atl, [[p[0], p[1], Y_PG - 0.3], [q[0], q[1], Y_PG - 0.3], [q[0], q[1], Y_PG + 0.02], [p[0], p[1], Y_PG + 0.02]], [0, nb, 0], BRONZO);
    orlo(A0[0], A1[0], -1); orlo(A0[3], A1[3], 1);
    for (const [S, na] of [[A0, 1], [A1, -1]]) facciaTinta(B.atl, [...S, ...S.map(giu).reverse()], [na, 0, 0], CEMENTO);
    // le colonne nel mezzo
    const lunga = Math.abs(s1[0] - s0[0]), n = Math.max(1, Math.round(lunga / 9)), c0 = (s0[1] + s0[2]) / 2, c1 = (s1[1] + s1[2]) / 2;
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, a = s0[0] + (s1[0] - s0[0]) * f, c = c0 + (c1 - c0) * f, bl = s0[1] + (s1[1] - s0[1]) * f, br = s0[2] + (s1[2] - s0[2]) * f, ys = Y_PI - sp;
      scatola(B, a, c, YT, 0.42, 0.55, ys - 0.5 - YT, CEMENTO);
      // la costola: una lama di cemento che segue il cielo della pensilina e si ingrossa sulla colonna
      const quotaSotto = b => ys + (Y_PG - Y_PI) * Math.max(0, Math.abs(b - c) - 0.9) / Math.max(0.1, (br - bl) / 2 - 0.9), lama = [[bl + 0.35, quotaSotto(bl + 0.35)], [c - 0.9, ys], [c + 0.9, ys], [br - 0.35, quotaSotto(br - 0.35)], [br - 0.35, quotaSotto(br - 0.35) - 0.14], [c + 0.3, ys - 0.55], [c - 0.3, ys - 0.55], [bl + 0.35, quotaSotto(bl + 0.35) - 0.14]];
      for (const [da, na] of [[0.13, 1], [-0.13, -1]]) facciaTinta(B.atl, lama.map(q => [a + da, q[0], q[1]]), [na, 0, 0], COSTOLA); }
    if (B.luce) { const yl = Y_PI - sp - 0.02, c = [0.24, 0.18, 0.11], z = [0, 0, 0], W = (a, b) => P(a, b, YT + 0.05), l0 = Math.min(3.6, (s0[2] - s0[1]) / 2), l1 = Math.min(3.6, (s1[2] - s1[1]) / 2);
      facciaTinta(B.luce, [[s0[0], c0 - 0.14, yl], [s1[0], c1 - 0.14, yl], [s1[0], c1 + 0.14, yl], [s0[0], c0 + 0.14, yl]], [0, 0, -1], BIANCO);
      B.aloni.poli([W(s0[0], c0 - l0), W(s1[0], c1 - l1), W(s1[0], c1), W(s0[0], c0)], [0, 1, 0], [0, 0], [z, z, c, c]); B.aloni.poli([W(s0[0], c0), W(s1[0], c1), W(s1[0], c1 + l1), W(s0[0], c0 + l0)], [0, 1, 0], [0, 0], [c, c, z, z]); }
  }
  // i respingenti in testa ai binari
  for (let k = 0; k < BINARI.length; k++) scatola(B, -59.4, binario(k, -59.4), YT, 0.5, 2.3, 1.15, RESPINGENTE);
  // i treni fermi: [binario, carrozze, tono]
  for (const [k, n, tono] of [[2, 7, 0], [7, 5, 1], [12, 8, 0]]) { const m = BINARI[k][1], dx = AX + BX * m, dz = AZ + BZ * m, ang = Math.atan2(-dz, dx);
    for (let q = 0; q < n; q++) { const a = -62.6 - 13.05 - q * 26.5; B.carrozze.push({ a, b: binario(k, a), ang, tono }); } }
}
// una carrozza semplice lunga 26,1 m: cassa a tetto curvo, sottocassa scuro, mantice
function geoCarrozza() {
  const M = new Mucchio(), h = 13.05, R = RIGHE.treno[0];
  // mezza sezione: [di traverso, in alto, riga dell'atlante]
  const prof = [[1.25, 0.15, R + 190], [1.25, 1.0, R + 173], [1.45, 1.0, R + 171.5], [1.45, 3.45, R + 35], [1.15, 3.85, R + 21], [0.5, 4.02, R + 8], [0, 4.05, R + 3]];
  for (const s of [1, -1]) for (let k = 0; k + 1 < prof.length; k++) { const p = prof[k], q = prof[k + 1], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1;
    M.poli([[-h, p[1], s * p[0]], [h, p[1], s * p[0]], [h, q[1], s * q[0]], [-h, q[1], s * q[0]]], [0, -dz / l, s * dy / l], [[0, vRiga(p[2])], [1, vRiga(p[2])], [1, vRiga(q[2])], [0, vRiga(q[2])]], BIANCO); }
  const [x, y, w, hh] = RIQUADRI.testata, sagoma = [[1.45, 1.0], [1.45, 3.45], [1.15, 3.85], [0.5, 4.02], [-0.5, 4.02], [-1.15, 3.85], [-1.45, 3.45], [-1.45, 1.0]];
  for (const s of [1, -1]) { M.poli(sagoma.map(q => [s * h, q[1], q[0]]), [s, 0, 0], sagoma.map(q => [(x + 2 + (w - 4) * (q[0] + 1.45) / 2.9) / 2048, 1 - (y + hh - 2 - (hh - 4) * (q[1] - 1.0) / 3.05) / 2048]), BIANCO);
    M.poli([[s * h, 0.15, -1.25], [s * h, 0.15, 1.25], [s * h, 1.0, 1.25], [s * h, 1.0, -1.25]], [s, 0, 0], UVB, SCURO); }
  // il mantice verso la carrozza che segue
  for (const z of [0.85, -0.85]) M.poli([[h, 1.0, z], [h + 0.4, 1.0, z], [h + 0.4, 3.3, z], [h, 3.3, z]], [0, 0, Math.sign(z)], UVB, SCURO);
  M.poli([[h, 3.3, -0.85], [h + 0.4, 3.3, -0.85], [h + 0.4, 3.3, 0.85], [h, 3.3, 0.85]], [0, 1, 0], UVB, SCURO);
  return M.geometria();
}
function geoScatola() {
  const M = new Mucchio(), v = (x, y, z) => [x, y, z];
  for (const [n, pts] of [[[1, 0, 0], [v(0.5, 0, -0.5), v(0.5, 0, 0.5), v(0.5, 1, 0.5), v(0.5, 1, -0.5)]], [[-1, 0, 0], [v(-0.5, 0, -0.5), v(-0.5, 0, 0.5), v(-0.5, 1, 0.5), v(-0.5, 1, -0.5)]], [[0, 0, 1], [v(-0.5, 0, 0.5), v(0.5, 0, 0.5), v(0.5, 1, 0.5), v(-0.5, 1, 0.5)]], [[0, 0, -1], [v(-0.5, 0, -0.5), v(0.5, 0, -0.5), v(0.5, 1, -0.5), v(-0.5, 1, -0.5)]], [[0, 1, 0], [v(-0.5, 1, -0.5), v(0.5, 1, -0.5), v(0.5, 1, 0.5), v(-0.5, 1, 0.5)]]]) M.poli(pts, n, UVB, BIANCO);
  return M.geometria();
}

// ---------- il piazzale: i lampioni e la loro luce a terra ----------
function lampione(B, a, b) {
  const y = YT, cima = y + 3.95, W = (da, db, dy) => P(a + da, b + db, y + dy);
  // il piede, il fusto, il collare
  prisma(B.ferro, ret(a - 0.17, a + 0.17, b - 0.17, b + 0.17), y, y + 0.55, FERRO, { piano: true });
  prisma(B.ferro, ret(a - 0.11, a + 0.11, b - 0.11, b + 0.11), y + 0.55, y + 0.8, FERRO, { piano: true });
  asta(B.ferro, W(0, 0, 0.8), W(0, 0, 3.95), 0.05, FERRO);
  prisma(B.ferro, ret(a - 0.1, a + 0.1, b - 0.1, b + 0.1), cima - 0.12, cima, FERRO, { piano: true });
  // la lanterna: un vetro che si allarga verso l'alto, il cappello scuro col suo pomolo
  const r0 = 0.09, r1 = 0.2, y1 = cima + 0.5, sp = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4, p0 = P(a + sp[k][0] * r0, b + sp[k][1] * r0, cima), p1 = P(a + sp[j][0] * r0, b + sp[j][1] * r0, cima), q1 = P(a + sp[j][0] * r1, b + sp[j][1] * r1, y1), q0 = P(a + sp[k][0] * r1, b + sp[k][1] * r1, y1), verso = N([(sp[k][0] + sp[j][0]) / 2, (sp[k][1] + sp[j][1]) / 2, 0]);
    B.luce.poli([p0, p1, q1, q0], normale(p0, p1, q1, verso), UVB, BIANCO);
    const apice = P(a, b, y1 + 0.24), e0 = P(a + sp[k][0] * (r1 + 0.05), b + sp[k][1] * (r1 + 0.05), y1), e1 = P(a + sp[j][0] * (r1 + 0.05), b + sp[j][1] * (r1 + 0.05), y1);
    B.ferro.poli([e0, e1, apice], normale(e0, e1, apice, [verso[0], 1, verso[2]]), UVB, FERRO); }
  asta(B.ferro, P(a, b, y1 + 0.2), P(a, b, y1 + 0.4), 0.025, FERRO);
  // il chiarore a terra
  const c = [0.3, 0.19, 0.09], z = [0, 0, 0], M = B.aloni, k0 = M.punto(P(a, b, y + 0.06), [0, 1, 0], [0, 0], c), giro = [];
  for (let k = 0; k < 12; k++) giro.push(M.punto(P(a + Math.cos(k * TAU / 12) * 6.5, b + Math.sin(k * TAU / 12) * 6.5, y + 0.06), [0, 1, 0], [0, 0], z));
  for (let k = 0; k < 12; k++) M.tri(k0, giro[k], giro[(k + 1) % 12], [0, 1, 0]);
}
function piazzale(B) {
  if (!B.luce) return;
  // due file: una verso la riva, una al piede della scalinata (fuori dalle aiuole)
  for (const b of [-52, -36, -20, -4, 12, 28, 46]) lampione(B, 37, b);
  for (const b of [-38, -22, -6, 10, 25]) lampione(B, 17.5, b);
}

function istanze(geo, mat, lista, nome, matrice) {
  const m = new THREE.InstancedMesh(geo, mat, lista.length), M4 = new THREE.Matrix4(), col = new THREE.Color();
  lista.forEach((e, i) => { matrice(e, M4); m.setMatrixAt(i, M4); if (e.col) { col.setRGB(e.col[0], e.col[1], e.col[2]); m.setColorAt(i, col); } });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = m.receiveShadow = true; m.name = nome; m.computeBoundingSphere(); return m;
}

// ---------- il luogo ----------
export async function costruisci(contesto) {
  const telefono = !!contesto.telefono, an = contesto.anisotropia ?? 4;
  const B = { pietra: new Mucchio(), atl: new Mucchio(), vetro: new Mucchio(), scritta: new Mucchio(), ferro: telefono ? null : new Mucchio(), luce: telefono ? null : new Mucchio(), aloni: telefono ? null : new Mucchio(), scatole: [], carrozze: [] };
  fronte(B); testa(B); galleria(B); ali(B); binari(B); piazzale(B);

  const tela = (t, ripeti) => { const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; if (ripeti) x.wrapT = THREE.RepeatWrapping; x.anisotropy = an; return x; };
  const tPietra = tela(telaPietra(), true), tAtlante = tela(telaAtlante(false), false), tLuci = tela(telaAtlante(true), false);
  const mPietra = new THREE.MeshStandardMaterial({ map: tPietra, vertexColors: true, roughness: 0.86, metalness: 0 });
  const mAtlante = new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.82, metalness: 0, emissive: '#ffffff', emissiveMap: tLuci, emissiveIntensity: 0 });
  const mVetro = new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.12, metalness: 0, emissive: '#ffffff', emissiveMap: tLuci, emissiveIntensity: 0 });
  const mScritta = new THREE.MeshStandardMaterial({ map: tAtlante, vertexColors: true, roughness: 0.6, metalness: 0.2, alphaTest: 0.4, emissive: '#ffffff', emissiveMap: tLuci, emissiveIntensity: 0 });
  const mLuce = new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 0.4, emissive: '#ffc983', emissiveIntensity: 0 });
  const mAloni = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  contesto.specchia?.(mVetro, 0.9);

  const gruppo = new THREE.Group(); gruppo.name = 'Stazione di Santa Lucia: fabbricato di testa, ali, pensiline, treni, piazzale';
  const minuti = telefono ? null : new THREE.Group(); if (minuti) { minuti.name = 'Stazione: i dettagli minuti'; gruppo.add(minuti); }
  const mesh = (mucchio, mat, nome, dove = gruppo, ombra = true) => { if (!mucchio || !mucchio.i.length) return null; const m = new THREE.Mesh(mucchio.geometria(), mat); m.name = nome; m.castShadow = ombra; m.receiveShadow = ombra; dove.add(m); return m; };
  mesh(B.pietra, mPietra, 'Stazione: la pietra'); mesh(B.atl, mAtlante, 'Stazione: pareti a finestre, tetti, pensiline'); mesh(B.vetro, mVetro, 'Stazione: le vetrate');
  mesh(B.scritta, mScritta, 'Stazione: la scritta', gruppo, false);
  const su = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  gruppo.add(istanze(geoScatola(), mAtlante, B.scatole, 'Stazione: pilastri, colonne delle pensiline, respingenti', (e, M4) => { const p = P(e.a, e.b, e.y); pos.set(p[0], p[1], p[2]); q.setFromAxisAngle(su, GIRO); sc.set(e.la, e.h, e.lb); M4.compose(pos, q, sc); }));
  gruppo.add(istanze(geoCarrozza(), mAtlante, B.carrozze.map(e => ({ ...e, col: e.tono ? [0.8, 0.83, 0.87] : BIANCO })), 'Stazione: le carrozze dei treni fermi', (e, M4) => { const p = P(e.a, e.b, YT); pos.set(p[0], p[1], p[2]); q.setFromAxisAngle(su, e.ang); sc.set(1, 1, 1); M4.compose(pos, q, sc); }));
  let aloni = null;
  if (minuti) { mesh(B.ferro, mAtlante, 'Stazione: lampioni e corrimano', minuti); mesh(B.luce, mLuce, 'Stazione: i lumi', minuti, false); aloni = mesh(B.aloni, mAloni, 'Stazione: la luce della sera a terra', minuti, false); if (aloni) { aloni.visible = false; aloni.renderOrder = 2; } }

  let seraPrima = -1; const fx = P(0, -10, 0)[0], fz = P(0, -10, 0)[2];
  function aggiorna(dt, camera, sera) {
    if (minuti && camera) { const c = camera.position; minuti.visible = Math.min(Math.hypot(c.x - fx, c.y, c.z - fz), Math.hypot(c.x - CENTRO.x, c.y, c.z - CENTRO.z)) < 700; }
    if (!Number.isFinite(sera)) sera = 0;
    if (Math.abs(sera - seraPrima) < 0.004) return; seraPrima = sera; const k = liscio(0.3, 0.85, sera);
    mVetro.emissiveIntensity = 1.5 * k; mAtlante.emissiveIntensity = 1.2 * k; mScritta.emissiveIntensity = liscio(0.72, 0.95, sera); mLuce.emissiveIntensity = 0.04 + 2.6 * k; mAloni.opacity = 0.85 * k; if (aloni) aloni.visible = k > 0.01;
  }
  // la cima sopra la terra (quota 1), dove va l'etichetta: il parapetto dei corpi alti
  return { gruppo, cime: [[14, Y_ALTO - YT]], senzaCorpo: [14], aggiorna };
}
