// Il Canal Grande rifatto a mano, tutto in codice: i tre ponti (Accademia, Scalzi, Costituzione), la Ca' d'Oro, San Simeon Piccolo
// e le «pelli» dei palazzi famosi, cioè una facciata veneziana vera messa 25 cm davanti al muro generico che guarda il canale.
// Piante, assi, frecce e tratti d'acqua vengono dalle tessere: node tools/riferimento.mjs <x> <z> 70 tools/riferimenti/cg-<nome>.json
//
// Com'è fatto il modulo:
//  - tre tele: la grana (intonaco e pietra, si ripete), le fasce (mattoni, bugnato, coppi, rame: si ripetono in orizzontale),
//    l'atlante (vetri, portoni, balaustre, marmi, tondi);
//  - ogni pezzo (un ponte, un monumento, un gruppo di palazzi vicini) è una Zona: le parti fisse fuse per materiale, ciò che si
//    ripete (finestre, teste d'arco, colonne, trafori, travi, balaustri) in InstancedMesh, i dettagli minuti in un sottogruppo;
//  - aggiorna() accende le luci con la sera e nasconde con la distanza i dettagli minuti e le pelli lontane.
import * as THREE from 'three';
import * as CU from './cupola.js';

export const CENTRO = { x: -920, z: -352, raggio: 950 };

const TAU = Math.PI * 2, SU = new THREE.Vector3(0, 1, 0), BIANCO = new THREE.Color(1, 1, 1), ALZO = 0.03;
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const tinta = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
function caso(seme) { let s = seme % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }

// ---------- le tele ----------
function tela(n, m = n) { const t = document.createElement('canvas'); t.width = n; t.height = m; return t; }

// la grana: chiara, appena macchiata, si ripete nei due versi; i colori li danno i vertici
function telaGrana() {
  const n = 1024, t = tela(n), c = t.getContext('2d'), img = c.createImageData(n, n), d = img.data, r = caso(11);
  const strati = [[6, 0.3], [24, 0.26], [96, 0.24], [384, 0.2]].map(([per, peso]) => { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r(); return { per, peso, g }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (const s of strati) {
      const fx = x * s.per / n, fy = y * s.per / n, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0, x1 = (x0 + 1) % s.per, y1 = (y0 + 1) % s.per, sx = ax * ax * (3 - 2 * ax), sy = ay * ay * (3 - 2 * ay);
      v += s.peso * ((s.g[y0 * s.per + x0] * (1 - sx) + s.g[y0 * s.per + x1] * sx) * (1 - sy) + (s.g[y1 * s.per + x0] * (1 - sx) + s.g[y1 * s.per + x1] * sx) * sy);
    }
    const k = (y * n + x) * 4, tono = 212 + 43 * v;
    d[k] = tono; d[k + 1] = tono * 0.988; d[k + 2] = tono * 0.962; d[k + 3] = 255;
  }
  c.putImageData(img, 0, 0); return t;
}

// le fasce: cinque strisce alte 204 punti che si ripetono in orizzontale. Per ognuna: indice, metri per giro in U, metri in V.
const FASCE = { mattoni: [0, 6, 1.2], bugnato: [1, 8, 1.6], diamante: [2, 8, 1.6], coppi: [3, 8, 4], rame: [4, 16, 1] }, ALTA = 204;
function telaFasce() {
  const n = 1024, t = tela(n), c = t.getContext('2d'), r = caso(5);
  const grigio = (base, k) => { const v = Math.round(lim(base * k, 0, 255)); return `rgb(${v},${Math.round(v * 0.985)},${Math.round(v * 0.95)})`; };
  // i mattoni: sedici corsi
  c.fillStyle = '#c3b3a0'; c.fillRect(0, 0, n, ALTA);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 23; i++) {
    const w = n / 23, x = (i + (j % 2) * 0.5) * w, y = j * ALTA / 16, k = 0.82 + r() * 0.3;
    c.fillStyle = `rgb(${Math.round(196 * k)},${Math.round((118 + r() * 22) * k)},${Math.round((92 + r() * 16) * k)})`; c.fillRect(x + 1, y + 1, w - 2.4, ALTA / 16 - 2.2);
  }
  // il bugnato liscio: quattro corsi di conci smussati
  for (let j = 0; j < 4; j++) for (let i = -1; i < 10; i++) {
    const w = n / 10, hh = ALTA / 4, x = (i + (j % 2) * 0.5) * w, y = ALTA + j * hh, k = 0.9 + r() * 0.1;
    c.fillStyle = grigio(232, k); c.fillRect(x, y, w, hh);
    c.fillStyle = grigio(250, k); c.fillRect(x + 3, y + 3, w - 6, 4); c.fillRect(x + 3, y + 3, 4, hh - 6);
    c.fillStyle = grigio(176, k); c.fillRect(x + 3, y + hh - 7, w - 6, 4); c.fillRect(x + w - 7, y + 3, 4, hh - 6);
    c.fillStyle = grigio(120, 1); c.fillRect(x, y, w, 2.5); c.fillRect(x, y, 2.5, hh);
  }
  // il bugnato a punta di diamante: due corsi di piramidi
  for (let j = 0; j < 2; j++) for (let i = 0; i < 10; i++) {
    const w = n / 10, hh = ALTA / 2, x = i * w, y = 2 * ALTA + j * hh, mx = x + w / 2, my = y + hh / 2, k = 0.93 + r() * 0.07;
    const spicchio = (x1, y1, x2, y2, tono) => { c.fillStyle = grigio(tono, k); c.beginPath(); c.moveTo(mx, my); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath(); c.fill(); };
    spicchio(x + 4, y + 4, x + w - 4, y + 4, 252); spicchio(x + 4, y + 4, x + 4, y + hh - 4, 226); spicchio(x + w - 4, y + 4, x + w - 4, y + hh - 4, 188); spicchio(x + 4, y + hh - 4, x + w - 4, y + hh - 4, 164);
    c.strokeStyle = grigio(118, 1); c.lineWidth = 4; c.strokeRect(x, y, w, hh);
  }
  // i coppi: dieci file, quaranta coppi per giro
  for (let j = 0; j < 10; j++) for (let i = 0; i < 40; i++) {
    const w = n / 40, hh = ALTA / 10, x = i * w, y = 3 * ALTA + j * hh, k = 0.72 + r() * 0.4, g = c.createLinearGradient(x, 0, x + w, 0);
    const cotto = q => `rgb(${Math.round(204 * k * q)},${Math.round(122 * k * q)},${Math.round(88 * k * q)})`;
    g.addColorStop(0, cotto(0.62)); g.addColorStop(0.45, cotto(1.08)); g.addColorStop(1, cotto(0.55)); c.fillStyle = g; c.fillRect(x, y, w, hh);
    c.fillStyle = 'rgba(40,22,14,.42)'; c.fillRect(x, y + hh - 3, w, 3);
  }
  // Il rame col verderame: sedici file di lastre aggraffate per giro di tela. In verticale il disegno ha un periodo di 128 punti (la
  // fascia di mezzo della striscia): ciò che ha una quota si disegna tre volte, così la cupola lo ripete lungo l'arco senza cucitura
  { const y = 4 * ALTA, hh = n - y, PER = 128, M0 = y + (hh - PER) / 2, tre = f => { for (const dy of [-PER, 0, PER]) f(M0 + dy); };
    c.save(); c.beginPath(); c.rect(0, y, n, hh); c.clip(); c.fillStyle = '#93c4a6'; c.fillRect(0, y, n, hh);
    // le macchie larghe della patina: più chiara dove l'acqua ristagna, più scura e azzurra dove scorre
    for (let q = 0; q < 90; q++) { const x = r() * n, yy = r() * PER, rr = 14 + r() * 46, rgb = r() < 0.6 ? '206,234,214' : '70,120,94';
      tre(o => { for (const dx of [0, -n, n]) { const g = c.createRadialGradient(x + dx, o + yy, 0, x + dx, o + yy, rr); g.addColorStop(0, `rgba(${rgb},0.12)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x + dx - rr, o + yy - rr, 2 * rr, 2 * rr); } }); }
    for (let i = 0; i < 16; i++) { const x = i * 64, gi = (i % 2 ? [0.08, 0.58] : [0.33, 0.83]).map(g => (g + r() * 0.14) * PER);
      // ogni lastra col suo tono
      gi.forEach((ya, q) => { const yz = q ? gi[0] + PER : gi[1], chiara = r() < 0.5, a = 0.02 + r() * 0.07; tre(o => { c.fillStyle = `rgba(${chiara ? '210,236,218' : '62,108,86'},${a})`; c.fillRect(x, o + ya, 64, yz - ya); }); });
      // le colature lunghe, chiare e scure, e qualche riga bruna dove la patina è sottile
      for (let q = 0; q < 9; q++) { c.fillStyle = r() < 0.55 ? `rgba(208,234,216,${0.05 + r() * 0.12})` : `rgba(62,108,86,${0.04 + r() * 0.09})`; c.fillRect(x + r() * 64, y, 1 + r() * 5, hh); }
      if (r() < 0.5) { c.fillStyle = `rgba(112,96,70,${0.05 + r() * 0.07})`; c.fillRect(x + r() * 56, y, 3 + r() * 8, hh); }
      // le giunte orizzontali: il risvolto in luce, la riga d'ombra, le colature chiare che ne scendono
      for (const yg of gi) { const col = []; for (let q = 0; q < 4; q++) col.push([x + 4 + r() * 54, 1 + r() * 3, 12 + r() * 30, 0.14 + r() * 0.16]);
        tre(o => { const yy = o + yg; c.fillStyle = 'rgba(214,240,224,0.26)'; c.fillRect(x, yy - 1.5, 64, 1.5); c.fillStyle = 'rgba(44,84,66,0.36)'; c.fillRect(x, yy, 64, 1.3);
          const g = c.createLinearGradient(0, yy + 1.5, 0, yy + 9); g.addColorStop(0, 'rgba(44,84,66,0.13)'); g.addColorStop(1, 'rgba(44,84,66,0)'); c.fillStyle = g; c.fillRect(x, yy + 1.5, 64, 7.5);
          for (const [sx, sw, sl, a] of col) { const q = c.createLinearGradient(0, yy + 1.5, 0, yy + 1.5 + sl); q.addColorStop(0, `rgba(210,238,224,${a})`); q.addColorStop(1, 'rgba(210,238,224,0)'); c.fillStyle = q; c.fillRect(sx, yy + 1.5, sw, sl); } }); } }
    // le aggraffature in piedi, a cavallo fra una fila e l'altra: una lama chiara fra due ombre
    for (let i = 0; i <= 16; i++) { const x = i * 64, g = c.createLinearGradient(x - 9, 0, x + 9, 0); g.addColorStop(0, 'rgba(44,84,66,0)'); g.addColorStop(0.36, 'rgba(44,84,66,0.28)'); g.addColorStop(0.64, 'rgba(44,84,66,0.28)'); g.addColorStop(1, 'rgba(44,84,66,0)'); c.fillStyle = g; c.fillRect(x - 9, y, 18, hh);
      c.fillStyle = 'rgba(46,86,68,0.7)'; c.fillRect(x - 2.5, y, 1.7, hh); c.fillStyle = 'rgba(220,242,228,0.85)'; c.fillRect(x - 0.8, y, 1.8, hh); c.fillStyle = 'rgba(46,86,68,0.55)'; c.fillRect(x + 1, y, 1.3, hh); }
    c.restore(); }
  return t;
}
// la fascia di mezzo della striscia del rame, quella che si ripete in verticale: [v in basso, v in alto]
const RAME_FASCIA = [1 - 984 / 1024, 1 - 856 / 1024];
// il profilo della cupola di San Simeon Piccolo: un ovale allungato, in n passi uguali dall'imposta al piede della lanterna
function profiloSimeon(n) { return CU.liscia(Array.from({ length: 17 }, (_, j) => { const t = j / 16 * 80 * Math.PI / 180; return [9.2 * Math.pow(Math.cos(t), 0.85), 17.45 + 12.3 * Math.sin(t)]; }), n); }
// la striscia di una fascia: [v in basso, v in alto, metri per giro in U, metri in V]
function fascia(nome) { const [i, mu, mv] = FASCE[nome], y0 = i * ALTA, y1 = i === 4 ? 1024 : y0 + ALTA; return [1 - (y1 - 1.5) / 1024, 1 - (y0 + 1.5) / 1024, mu, mv]; }

// l'atlante: i pezzi che non si ripetono. REG[nome] = [u0, v0, u1, v1]
const REG = {};
function telaAtlante() {
  const n = 2048, t = tela(n), c = t.getContext('2d'), r = caso(3);
  const reg = (nome, x, y, w, h, pittore) => { REG[nome] = [(x + 1.5) / n, 1 - (y + h - 1.5) / n, (x + w - 1.5) / n, 1 - (y + 1.5) / n]; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); pittore(w, h); c.restore(); };
  const sfuma = (x0, y0, x1, y1, ...fermi) => { const g = c.createLinearGradient(x0, y0, x1, y1); fermi.forEach((f, i) => g.addColorStop(i / (fermi.length - 1), f)); return g; };
  const piombi = (w, h, nx, ny, spesso, col) => { c.fillStyle = col; for (let i = 1; i < nx; i++) c.fillRect(i * w / nx - spesso / 2, 0, spesso, h); for (let j = 1; j < ny; j++) c.fillRect(0, j * h / ny - spesso / 2, w, spesso); };
  // il vetro di una finestra abitata: di giorno grigio azzurro con le tende, di sera lo stesso disegno fa da luce
  reg('vetroA', 0, 0, 256, 512, (w, h) => {
    c.fillStyle = sfuma(0, 0, 0, h, '#5d6d78', '#3b4750'); c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(226,212,182,.62)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.36, 0); c.quadraticCurveTo(w * 0.3, h * 0.5, w * 0.1, h * 0.8); c.lineTo(0, h); c.fill();
    c.beginPath(); c.moveTo(w, 0); c.lineTo(w * 0.64, 0); c.quadraticCurveTo(w * 0.7, h * 0.5, w * 0.9, h * 0.8); c.lineTo(w, h); c.fill();
    c.fillStyle = 'rgba(214,228,238,.2)'; c.beginPath(); c.moveTo(w * 0.2, h); c.lineTo(w * 0.62, 0); c.lineTo(w * 0.86, 0); c.lineTo(w * 0.44, h); c.fill();
    piombi(w, h, 2, 5, 7, '#2a2622'); c.strokeStyle = '#3a2e25'; c.lineWidth = 16; c.strokeRect(0, 0, w, h);
  });
  // il vetro di una stanza buia
  reg('vetroS', 256, 0, 256, 512, (w, h) => {
    c.fillStyle = sfuma(0, 0, 0, h, '#313c46', '#1a2026'); c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(190,212,228,.2)'; c.beginPath(); c.moveTo(w * 0.05, h * 0.7); c.lineTo(w * 0.6, 0); c.lineTo(w * 0.95, 0); c.lineTo(w * 0.3, h); c.lineTo(w * 0.05, h); c.fill();
    piombi(w, h, 2, 5, 7, '#17181a'); c.strokeStyle = '#2a211b'; c.lineWidth = 16; c.strokeRect(0, 0, w, h);
  });
  // il portone d'acqua: legno scuro a doghe, bande di ferro, la lunetta con la grata
  reg('portone', 512, 0, 256, 512, (w, h) => {
    c.fillStyle = '#2c241d'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const k = 0.8 + r() * 0.4; c.fillStyle = `rgb(${Math.round(66 * k)},${Math.round(50 * k)},${Math.round(38 * k)})`; c.fillRect(i * w / 8 + 1.5, h * 0.3, w / 8 - 3, h * 0.7); }
    c.fillStyle = '#14110f'; c.fillRect(w / 2 - 3, h * 0.3, 6, h * 0.7); c.fillRect(0, h * 0.27, w, h * 0.035);
    for (const y of [0.42, 0.66, 0.9]) { c.fillStyle = '#1d1b1a'; c.fillRect(0, h * y, w, 12); c.fillStyle = '#6f6a62'; for (let i = 0; i < 8; i++) c.fillRect(i * w / 8 + w / 16 - 3, h * y + 3, 6, 6); }
    c.fillStyle = '#0d0f11'; c.fillRect(10, 8, w - 20, h * 0.27 - 12); c.strokeStyle = '#4a4640'; c.lineWidth = 5;
    for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(i * w / 7, 8); c.lineTo(i * w / 7, h * 0.27); c.stroke(); }
    for (let j = 1; j < 3; j++) { c.beginPath(); c.moveTo(10, j * h * 0.09); c.lineTo(w - 10, j * h * 0.09); c.stroke(); }
  });
  // la grata di ferro delle finestre a pelo d'acqua
  reg('grata', 768, 0, 256, 256, (w, h) => {
    c.fillStyle = sfuma(0, 0, 0, h, '#20262b', '#101315'); c.fillRect(0, 0, w, h); c.strokeStyle = '#5b5852'; c.lineWidth = 9;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); }
  });
  // il buio di un portico o di una loggia, con un filo di luce dal fondo
  reg('buio', 768, 256, 256, 256, (w, h) => { c.fillStyle = sfuma(0, 0, 0, h, '#1c2024', '#2a2b29', '#15171a'); c.fillRect(0, 0, w, h); });
  // la balaustra classica: otto balaustri per giro (1,6 m), pietra chiara su fondo d'ombra
  reg('balaustra', 0, 512, 512, 128, (w, h) => {
    c.fillStyle = '#35332f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const x = (i + 0.5) * w / 8, profilo = [[0.2, 0.14], [0.2, 0.2], [0.11, 0.25], [0.3, 0.48], [0.27, 0.58], [0.12, 0.76], [0.2, 0.82], [0.2, 0.88]];
      c.fillStyle = sfuma(x - 20, 0, x + 20, 0, '#fbf8ef', '#e9e4d6', '#a9a392'); c.beginPath(); profilo.forEach(([lx, ly], q) => c[q ? 'lineTo' : 'moveTo'](x - lx * 64, (1 - ly) * h)); [...profilo].reverse().forEach(([lx, ly]) => c.lineTo(x + lx * 64, (1 - ly) * h)); c.fill(); }
    c.fillStyle = sfuma(0, 0, 0, 18, '#fdfbf3', '#d9d4c6'); c.fillRect(0, 0, w, 17); c.fillStyle = sfuma(0, h - 16, 0, h, '#efeadd', '#bdb7a8'); c.fillRect(0, h - 16, w, 16);
  });
  // il parapetto gotico: colonnine con gli archetti trilobi
  reg('parapetto', 0, 640, 512, 128, (w, h) => {
    c.fillStyle = '#34322f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const x = (i + 0.5) * w / 8;
      c.fillStyle = sfuma(x - 9, 0, x + 9, 0, '#fbf7ee', '#e6e0d1', '#a59f8e'); c.fillRect(x - 7, 30, 14, h - 44); c.fillRect(x - 12, 26, 24, 9); c.fillRect(x - 11, h - 24, 22, 9);
      c.strokeStyle = '#ece6d8'; c.lineWidth = 7; c.beginPath(); c.arc(x + w / 16, 46, w / 16 - 7, Math.PI, TAU); c.stroke(); c.beginPath(); c.arc(x - w / 16, 46, w / 16 - 7, Math.PI, TAU); c.stroke(); }
    c.fillStyle = sfuma(0, 0, 0, 22, '#fdfbf3', '#d6d0c1'); c.fillRect(0, 0, w, 20); c.fillStyle = sfuma(0, h - 15, 0, h, '#efeadd', '#b9b3a4'); c.fillRect(0, h - 15, w, 15);
  });
  // i marmi della Ca' d'Oro: lastre bianche venate, riquadri di rosso e di grigio
  reg('marmi', 1024, 0, 512, 512, (w, h) => {
    c.fillStyle = '#ece7da'; c.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * w / 4, y = j * h / 4, k = 0.93 + r() * 0.07; c.fillStyle = `rgb(${Math.round(240 * k)},${Math.round(234 * k)},${Math.round(220 * k)})`; c.fillRect(x + 1.5, y + 1.5, w / 4 - 3, h / 4 - 3);
      c.strokeStyle = `rgba(120,116,124,${0.1 + r() * 0.14})`; c.lineWidth = 1 + r() * 2.5;
      for (let q = 0; q < 5; q++) { c.beginPath(); const y0 = y + r() * h / 4; c.moveTo(x, y0); c.bezierCurveTo(x + w / 12, y0 + (r() - 0.5) * 60, x + w / 6, y0 + (r() - 0.5) * 60, x + w / 4, y0 + (r() - 0.5) * 50); c.stroke(); } }
    c.strokeStyle = 'rgba(96,88,78,.55)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); }
  });
  // il riquadro di marmo colorato con la cornice (rosso di Verona, verde antico, grigio)
  const riquadro = (nome, x, y, fondo, vena) => reg(nome, x, y, 256, 256, (w, h) => {
    c.fillStyle = '#f1ecdf'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8b2a3'; c.fillRect(14, 14, w - 28, h - 28); c.fillStyle = fondo; c.fillRect(22, 22, w - 44, h - 44);
    c.strokeStyle = vena; for (let q = 0; q < 26; q++) { c.lineWidth = 1 + r() * 5; c.globalAlpha = 0.25 + r() * 0.4; c.beginPath(); const y0 = 22 + r() * (h - 44); c.moveTo(22, y0); c.bezierCurveTo(w * 0.35, y0 + (r() - 0.5) * 90, w * 0.65, y0 + (r() - 0.5) * 90, w - 22, y0 + (r() - 0.5) * 70); c.stroke(); } c.globalAlpha = 1;
  });
  riquadro('rosso', 1536, 0, '#a65a4c', '#e2b9a4'); riquadro('verde', 1792, 0, '#55705f', '#b9cdb8'); riquadro('bigio', 1536, 256, '#8b8c90', '#d9d9d6');
  // i tondi di marmo: porfido, serpentino, giallo antico, e la patera scolpita
  const tondo = (nome, x, y, fondo, macchia, patera) => reg(nome, x, y, 256, 256, (w, h) => {
    c.fillStyle = '#efeadd'; c.fillRect(0, 0, w, h); c.fillStyle = '#a9a394'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.47, 0, TAU); c.fill(); c.fillStyle = '#f7f3e8'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.44, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(w / 2, h / 2, w * 0.36, 0, TAU); c.clip(); c.fillStyle = fondo; c.fillRect(0, 0, w, h);
    for (let q = 0; q < (patera ? 0 : 420); q++) { c.fillStyle = macchia; c.globalAlpha = 0.25 + r() * 0.5; c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 3.5, 0, TAU); c.fill(); }
    c.globalAlpha = 1; if (patera) { c.strokeStyle = macchia; c.lineWidth = 9; for (let q = 0; q < 8; q++) { const a = q * TAU / 8; c.beginPath(); c.moveTo(w / 2, h / 2); c.quadraticCurveTo(w / 2 + Math.cos(a + 0.5) * w * 0.2, h / 2 + Math.sin(a + 0.5) * w * 0.2, w / 2 + Math.cos(a) * w * 0.34, h / 2 + Math.sin(a) * w * 0.34); c.stroke(); } c.fillStyle = macchia; c.beginPath(); c.arc(w / 2, h / 2, w * 0.08, 0, TAU); c.fill(); }
    c.restore(); c.strokeStyle = 'rgba(60,54,46,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, w * 0.36, 0, TAU); c.stroke();
  });
  tondo('porfido', 1024, 512, '#6d2433', '#b88a8e'); tondo('serpentino', 1280, 512, '#2f5a48', '#9cc0a4'); tondo('giallo', 1536, 512, '#c79a4e', '#f0dca6'); tondo('patera', 1792, 512, '#cfc9ba', '#8d8778', true);
  // il rilievo del timpano di San Simeon: figure chiare su fondo in ombra
  reg('rilievo', 0, 768, 1024, 256, (w, h) => {
    c.fillStyle = '#b4ad9d'; c.fillRect(0, 0, w, h);
    for (let q = 0; q < 15; q++) { const x = w * (0.08 + 0.84 * q / 14), alto = h * (0.82 - Math.abs(q - 7) * 0.09), k = 0.9 + r() * 0.1;
      c.fillStyle = `rgb(${Math.round(236 * k)},${Math.round(230 * k)},${Math.round(214 * k)})`; c.beginPath(); c.ellipse(x, h - alto * 0.5, 17 + r() * 8, alto * 0.42, (r() - 0.5) * 0.5, 0, TAU); c.fill(); c.beginPath(); c.arc(x + (r() - 0.5) * 12, h - alto * 0.98, 12, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(96,90,78,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 10, h - alto * 0.8); c.quadraticCurveTo(x + 8, h - alto * 0.5, x - 6, h - 6); c.stroke(); }
  });
  // la fila di dentelli di una cornice
  reg('dentelli', 0, 1024, 1024, 64, (w, h) => { c.fillStyle = '#f3efe4'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8d3c5'; c.fillRect(0, 0, w, 14); c.fillStyle = '#7d786b'; c.fillRect(0, 18, w, 30); c.fillStyle = '#f7f4ea'; for (let i = 0; i < 40; i++) c.fillRect(i * w / 40 + 3, 18, w / 40 - 9, 30); c.fillStyle = '#c9c4b6'; c.fillRect(0, 50, w, 14); });
  // la palla d'oro e i fiori del fregio: un quadro d'oro battuto
  reg('oro', 1024, 768, 128, 128, (w, h) => { c.fillStyle = sfuma(0, 0, w, h, '#f5dc8a', '#d2a33c', '#9a6f1f'); c.fillRect(0, 0, w, h); });
  return t;
}

// ---------- il mucchio: triangoli di un solo materiale, già in coordinate di mondo ----------
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
class Mucchio {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.ind = []; this.n = 0; this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); }
  // da qui in poi i punti si danno nel riferimento locale M
  dentro(M) { this.M.copy(M); this.N.getNormalMatrix(M); return this; }
  punto(x, y, z, nx, ny, nz, c, u, v) {
    _p.set(x, y, z).applyMatrix4(this.M); _n.set(nx, ny, nz).applyMatrix3(this.N).normalize();
    this.pos.push(_p.x, _p.y, _p.z); this.nor.push(_n.x, _n.y, _n.z); this.uv.push(u, v); this.col.push(c.r, c.g, c.b); return this.n++;
  }
  // un quadrilatero a, b, c, d in senso antiorario per chi lo guarda. uv = [u0, v0, u1, v1] oppure nulla (a metro, dalla posizione);
  // verso: se c'è, la faccia si gira perché la normale guardi da quella parte
  quad(a, b, c, d, col, uv = null, verso = null) {
    _e.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _f.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); _e.cross(_f); if (_e.lengthSq() < 1e-12) { _f.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _e.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(_f); }
    _e.normalize(); let pt = [a, b, c, d], q = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : null;
    if (verso && _e.dot(verso) < 0) { _e.negate(); pt = [b, a, d, c]; }
    const nx = _e.x, ny = _e.y, nz = _e.z, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), k = this.n;
    pt.forEach((p, i) => { const u = q ? q[i][0] : (ay >= ax && ay >= az ? p[0] : az >= ax ? p[0] : p[2]) * 0.3, v = q ? q[i][1] : (ay >= ax && ay >= az ? p[2] : p[1]) * 0.3; this.punto(p[0], p[1], p[2], nx, ny, nz, col, u, v); });
    this.ind.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // una scatola nel riferimento locale; salta: le facce da non fare (D davanti +z, R retro, S sinistra -x, E destra +x, A alto, B basso)
  scatola(x0, x1, y0, y1, z0, z1, col, salta = '', uv = null) {
    if (!salta.includes('D')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, uv);
    if (!salta.includes('R')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    if (!salta.includes('S')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    if (!salta.includes('E')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    if (!salta.includes('A')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
    if (!salta.includes('B')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  }
  // una trave dritta da p a q, di sezione larga per alta
  barra(p, q, larga, alta, col, testate = false) {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), l = new THREE.Vector3().crossVectors(d, SU); if (l.lengthSq() < 1e-6) l.set(1, 0, 0); l.normalize(); const a = new THREE.Vector3().crossVectors(l, d);
    const an = (o, sl, sa) => [o[0] + l.x * sl * larga / 2 + a.x * sa * alta / 2, o[1] + l.y * sl * larga / 2 + a.y * sa * alta / 2, o[2] + l.z * sl * larga / 2 + a.z * sa * alta / 2];
    const giri = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let i = 0; i < 4; i++) { const [s0, t0] = giri[i], [s1, t1] = giri[(i + 1) % 4], vs = new THREE.Vector3().addScaledVector(l, s0 + s1).addScaledVector(a, t0 + t1); this.quad(an(p, s0, t0), an(q, s0, t0), an(q, s1, t1), an(p, s1, t1), col, null, vs); }
    if (testate) { this.quad(an(p, 1, 1), an(p, -1, 1), an(p, -1, -1), an(p, 1, -1), col, null, d.clone().negate()); this.quad(an(q, 1, 1), an(q, -1, 1), an(q, -1, -1), an(q, 1, -1), col, null, d); }
  }
  // triangoli già pronti: punti [x, y, z], terne di indici, la normale, e da che parte devono guardare
  triangoli(pt, terne, n, col, uv = null) {
    const k = this.n; pt.forEach((p, i) => this.punto(p[0], p[1], p[2], n[0], n[1], n[2], col, uv ? uv[i][0] : p[0] * 0.3, uv ? uv[i][1] : p[2] * 0.3));
    for (const [a, b, c] of terne) { _e.set(pt[b][0] - pt[a][0], pt[b][1] - pt[a][1], pt[b][2] - pt[a][2]); _f.set(pt[c][0] - pt[a][0], pt[c][1] - pt[a][1], pt[c][2] - pt[a][2]); _e.cross(_f); if (_e.x * n[0] + _e.y * n[1] + _e.z * n[2] >= 0) this.ind.push(k + a, k + b, k + c); else this.ind.push(k + a, k + c, k + b); }
  }
  // una geometria intera (un tornio, una lastra), portata con la matrice m dentro il riferimento locale
  geo(g, m, col, uvRett = null) {
    const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color, k = this.n, T = new THREE.Matrix4().multiplyMatrices(this.M, m), TN = new THREE.Matrix3().getNormalMatrix(T), cc = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      _p.fromBufferAttribute(P, i).applyMatrix4(T); _n.fromBufferAttribute(Nn, i).applyMatrix3(TN).normalize(); if (K) cc.setRGB(K.getX(i) * col.r, K.getY(i) * col.g, K.getZ(i) * col.b); else cc.copy(col);
      let u = U ? U.getX(i) : 0, v = U ? U.getY(i) : 0; if (uvRett) { u = uvRett[0] + (uvRett[2] - uvRett[0]) * u; v = uvRett[1] + (uvRett[3] - uvRett[1]) * v; }
      this.pos.push(_p.x, _p.y, _p.z); this.nor.push(_n.x, _n.y, _n.z); this.uv.push(u, v); this.col.push(cc.r, cc.g, cc.b); this.n++;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.ind.push(k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.ind.push(k + i);
  }
  chiudi() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.ind, 1) : new THREE.Uint16BufferAttribute(this.ind, 1)); g.computeBoundingSphere(); return g;
  }
}

// ---------- i pezzi che si ripetono ----------
// Ogni fabbrica torna { geo, mat, ombra }: la geometria è bianca (il colore lo porta l'istanza) e sta nel suo riferimento.
function bianca(g, ombre = null) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1); if (ombre) for (let i = 0; i < n; i++) { const k = ombre(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function tornio(profilo, lati) { return bianca(new THREE.LatheGeometry(profilo.map(p => new THREE.Vector2(p[0], p[1])), lati)); }
// Una lastra di pietra: contorno e buchi (punti [x, y]) fanno la faccia davanti, a z1; le spallette dei buchi e, se si vuole, i fianchi
// del contorno scendono fino a z0 scurendosi (l'ombra dentro lo sguancio). Il retro non c'è: se serve, retro = true lo aggiunge.
function lastra(contorno, buchi = [], z0 = -0.2, z1 = 0.08, fianchi = true, retro = false) {
  const pos = [], nor = [], uv = [], col = [], ind = [], area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
  const V = contorno.map(p => new THREE.Vector2(p[0], p[1])), H = buchi.map(b => b.map(p => new THREE.Vector2(p[0], p[1]))), tutti = V.concat(...H);
  const terne = THREE.ShapeUtils.triangulateShape(V.slice(), H.map(h => h.slice()));
  for (const z of retro ? [z1, z0] : [z1]) { const k = pos.length / 3; tutti.forEach(p => { pos.push(p.x, p.y, z); nor.push(0, 0, z === z1 ? 1 : -1); uv.push(p.x * 0.3, p.y * 0.3); col.push(1, 1, 1); });
    for (const [a, b, c] of terne) { const su = (tutti[b].x - tutti[a].x) * (tutti[c].y - tutti[a].y) - (tutti[b].y - tutti[a].y) * (tutti[c].x - tutti[a].x) > 0; if (su === (z === z1)) ind.push(k + a, k + b, k + c); else ind.push(k + a, k + c, k + b); } }
  const bordo = (p, dentroIlBuco) => { const s = area(p) > 0 ? 1 : -1, n = p.length, nn = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = dentroIlBuco ? -s : s; return [(b[1] - a[1]) / l * k, -(b[0] - a[0]) / l * k]; });
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], ni = nn[i], np = nn[(i + n - 1) % n], ns = nn[(i + 1) % n], liscia = (m, q) => m[0] * q[0] + m[1] * q[1] > 0.64 ? [(m[0] + q[0]) / 2, (m[1] + q[1]) / 2] : m, na = liscia(ni, np), nb = liscia(ni, ns), k = pos.length / 3, scuro = dentroIlBuco ? 0.62 : 0.8;
      pos.push(a[0], a[1], z1, b[0], b[1], z1, b[0], b[1], z0, a[0], a[1], z0); nor.push(na[0], na[1], 0, nb[0], nb[1], 0, nb[0], nb[1], 0, na[0], na[1], 0); uv.push(0, a[1] * 0.3, 0.1, b[1] * 0.3, 0.1, b[1] * 0.3, 0, a[1] * 0.3); col.push(1, 1, 1, 1, 1, 1, scuro, scuro, scuro, scuro, scuro, scuro);
      _e.set(b[0] - a[0], b[1] - a[1], 0); _f.set(0, 0, z0 - z1); _e.cross(_f); if (_e.x * ni[0] + _e.y * ni[1] > 0) ind.push(k, k + 1, k + 2, k, k + 2, k + 3); else ind.push(k, k + 2, k + 1, k, k + 3, k + 2); } };
  for (const b of buchi) bordo(b, true); if (fianchi) bordo(contorno, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ind); return g;
}
// più geometrie in una (tutte con posizione, normale, uv, colore e indice)
function fondi(...geo) {
  const pos = [], nor = [], uv = [], col = [], ind = [];
  for (const g0 of geo) { const g = g0.index ? g0 : g0.toNonIndexed(), k = pos.length / 3, P = g.attributes.position, C = g.attributes.color; pos.push(...P.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); if (C) col.push(...C.array); else for (let i = 0; i < P.count; i++) col.push(1, 1, 1);
    if (g0.index) for (let i = 0; i < g0.index.count; i++) ind.push(k + g0.index.getX(i)); else for (let i = 0; i < P.count; i++) ind.push(k + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ind); return g;
}
const scatolaGeo = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// le curve degli archi, come file di punti
const curva = (p0, p1, p2, p3, n) => { const o = []; for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0], s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1]]); } return o; };
const giro = (cx, cy, r, a0, a1, n, ry = r) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]); } return o; };
// La testa di un arco da (w, ys) a (-w, ys), passando per il colmo: la metà destra, poi la sinistra a specchio.
function testaArco(foggia, w, ys, H) {
  let d;
  if (foggia === 'tondo') return giro(0, ys, w, 0, Math.PI, 12).slice(1, -1);
  if (foggia === 'stilo') return [[w, ys + 0.5 * w], ...giro(0, ys + 0.5 * w, w, 0, Math.PI, 10).slice(1, -1), [-w, ys + 0.5 * w]];
  if (foggia === 'trilobo') d = [...curva([w, ys], [w, ys + 0.22 * H], [0.86 * w, ys + 0.4 * H], [0.55 * w, ys + 0.38 * H], 4), ...curva([0.55 * w, ys + 0.38 * H], [0.8 * w, ys + 0.6 * H], [0.16 * w, ys + 0.66 * H], [0, ys + H], 5)];
  else d = curva([w, ys], [w, ys + 0.5 * H], [0.24 * w, ys + 0.6 * H], [0, ys + H], 7);
  return [...d, ...d.slice(0, -1).reverse().map(p => [-p[0], p[1]])];
}
// il foro di una finestra: la soglia, gli stipiti, la testa
const foro = (foggia, w, y0, ys, H) => foggia === 'rett' ? [[-w, y0], [w, y0], [w, ys], [-w, ys]] : [[-w, y0], [w, y0], [w, ys], ...testaArco(foggia, w, ys, H), [-w, ys]];
// il vano di un portale che arriva a terra: la lastra gli gira attorno a ferro di cavallo
const vano = (foggia, w, ys, H, W, Ht) => [[-W, 0], [-w, 0], [-w, ys], ...testaArco(foggia, w, ys, H).reverse(), [w, ys], [w, 0], [W, 0], [W, Ht], [-W, Ht]];
// il quadrilobo: quattro mezzi cerchi
const quadrilobo = (cx, cy, d, ruota = 0) => { const o = []; for (let k = 0; k < 4; k++) { const a = ruota + k * Math.PI / 2; o.push(...giro(cx + Math.cos(a) * d, cy + Math.sin(a) * d, d, a - Math.PI / 2, a + Math.PI / 2, 6).slice(0, -1)); } return o; };
// Le misure delle finestre intere: mezza larghezza e altezza della lastra (l'istanza le porta alla misura voluta)
const FINESTRE = { ogiva: [0.72, 2.7], trilobo: [0.72, 2.7], tondo: [0.72, 2.5], bizantina: [0.58, 2.4], timpano: [0.74, 2.6], curvo: [0.74, 2.6], rett: [0.64, 1.72], quadra: [0.62, 1.24], ovale: [0.72, 1.0], bifora: [1.5, 4.3], portale: [1.0, 3.2], portaleOgiva: [1.0, 3.4] };
// le teste d'arco delle polifore (passo 1, dall'imposta in su): altezza
const TESTE = { tondo: 0.62, stilo: 0.86, ogiva: 0.95, trilobo: 1.0 }, TRAFORO = 1.04;
const FABBRICA = {
  // una trave: lunga 1 lungo x, sezione 1 per 1. travetto:lacca è la stessa in acciaio verniciato
  travetto: mat => ({ geo: bianca(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0)), mat: mat || 'grana', ombra: true }),
  // il balaustro di pietra, a quattro facce
  balaustro: () => ({ geo: tornio([[0.62, 0], [0.36, 0.1], [1, 0.34], [0.4, 0.72], [0.62, 0.92], [0.62, 1]], 4), mat: 'grana', ombra: false }),
  // la colonna: gotica (snella, col capitello a campana), classica (base attica, entasi, capitello che si apre), media (la classica con meno facce)
  colonna: v => v === 'gotica' ? { geo: tornio([[1.55, 0], [1.55, 0.035], [1.05, 0.06], [1, 0.08], [0.94, 0.83], [1.12, 0.85], [0.98, 0.87], [1.6, 0.965], [1.75, 0.975], [1.75, 1]], 6), mat: 'grana', ombra: true }
    : { geo: tornio([[1.38, 0], [1.38, 0.022], [1.2, 0.034], [1.02, 0.05], [1, 0.3], [0.86, 0.885], [0.98, 0.895], [0.86, 0.905], [1.02, 0.95], [1.36, 0.985], [1.4, 1]], v === 'classica' ? 12 : 7), mat: 'grana', ombra: true },
  // la finestra intera: la lastra col foro e lo sguancio, la cornice in rilievo, il davanzale
  finestra: v => {
    const [W, Ht] = FINESTRE[v], pezzi = [];
    if (v === 'ogiva' || v === 'trilobo') pezzi.push(lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [foro(v, 0.5, 0.12, 1.55, 0.92)]), lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [[[-W + 0.1, 0.1], [W - 0.1, 0.1], [W - 0.1, Ht - 0.1], [-W + 0.1, Ht - 0.1]]], 0.08, 0.13), scatolaGeo(-W - 0.06, W + 0.06, -0.1, 0.03, 0.08, 0.2));
    else if (v === 'tondo') pezzi.push(lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [foro('tondo', 0.5, 0.1, 1.7, 0)]), lastra([[0.5, 1.62], [0.66, 1.62], ...giro(0, 1.7, 0.66, 0, Math.PI, 12), [-0.66, 1.62], [-0.5, 1.62], ...giro(0, 1.7, 0.5, Math.PI, 0, 12)], [], 0.08, 0.13), scatolaGeo(-0.09, 0.09, 2.16, 2.42, 0.08, 0.19), scatolaGeo(-W - 0.04, W + 0.04, -0.1, 0.03, 0.08, 0.2));
    else if (v === 'bizantina') pezzi.push(lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [foro('stilo', 0.4, 0.1, 1.5, 0)]), lastra([[0.4, 1.5], [0.52, 1.5], ...giro(0, 1.7, 0.52, 0, Math.PI, 10), [-0.52, 1.5], [-0.4, 1.5], ...giro(0, 1.7, 0.4, Math.PI, 0, 10)], [], 0.08, 0.12));
    else if (v === 'timpano' || v === 'curvo') pezzi.push(lastra([[-W, 0], [W, 0], [W, 2.1], [-W, 2.1]], [foro('rett', 0.5, 0.1, 1.96, 0)]), scatolaGeo(-W - 0.08, W + 0.08, 2.1, 2.22, -0.02, 0.22), lastra(v === 'timpano' ? [[-W - 0.08, 2.22], [W + 0.08, 2.22], [0, 2.6]] : [[-W - 0.08, 2.22], ...giro(0, 2.22, W + 0.08, 0, Math.PI, 8, 0.36).slice(0, -1)], [], -0.02, 0.18), scatolaGeo(-W - 0.04, W + 0.04, -0.1, 0.03, 0.08, 0.2));
    else if (v === 'rett') pezzi.push(lastra([[-W, 0], [W, 0], [W, 1.6], [-W, 1.6]], [foro('rett', 0.5, 0.1, 1.48, 0)]), scatolaGeo(-W - 0.05, W + 0.05, 1.6, 1.72, -0.02, 0.17));
    else if (v === 'quadra') pezzi.push(lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [foro('rett', 0.5, 0.12, 1.12, 0)]));
    else if (v === 'ovale') pezzi.push(lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [giro(0, 0.5, 0.52, 0, TAU, 16, 0.34).slice(0, -1)]), lastra(giro(0, 0.5, 0.64, 0, TAU, 16, 0.46).slice(0, -1), [giro(0, 0.5, 0.52, 0, TAU, 16, 0.34).slice(0, -1)], 0.08, 0.13));
    else if (v === 'bifora') { const luce = cx => foro('tondo', 0.45, 0.12, 2.3, 0).map(p => [p[0] + cx, p[1]]);
      pezzi.push(lastra([[-W, 0], [W, 0], [W, Ht], [-W, Ht]], [luce(-0.58), luce(0.58), giro(0, 3.3, 0.3, 0, TAU, 12).slice(0, -1)]), lastra([[1.2, 0.12], [1.36, 0.12], [1.36, 2.75], ...giro(0, 2.75, 1.36, 0, Math.PI, 14).slice(1, -1), [-1.36, 2.75], [-1.36, 0.12], [-1.2, 0.12], [-1.2, 2.75], ...giro(0, 2.75, 1.2, Math.PI, 0, 14).slice(1, -1), [1.2, 2.75]], [], 0.08, 0.15), new THREE.LatheGeometry([[0.16, 0], [0.11, 0.08], [0.1, 1.9], [0.17, 2.14], [0.17, 2.2]].map(p => new THREE.Vector2(p[0], p[1])), 6).translate(0, 0.12, 0.02)); }
    else if (v === 'portale') pezzi.push(lastra(vano('tondo', 0.72, 2.2, 0, W, Ht), [], -0.22, 0.1), lastra([[0.72, 0], [0.94, 0], [0.94, 2.2], ...giro(0, 2.2, 0.94, 0, Math.PI, 12).slice(1, -1), [-0.94, 2.2], [-0.94, 0], [-0.72, 0], [-0.72, 2.2], ...giro(0, 2.2, 0.72, Math.PI, 0, 12).slice(1, -1), [0.72, 2.2]], [], 0.1, 0.17), scatolaGeo(-0.13, 0.13, 2.86, 3.22, 0.1, 0.26));
    else pezzi.push(lastra(vano('ogiva', 0.72, 2.0, 1.25, W, Ht), [], -0.22, 0.1), lastra([[-W, 0], [-W + 0.12, 0], [-W + 0.12, Ht - 0.12], [W - 0.12, Ht - 0.12], [W - 0.12, 0], [W, 0], [W, Ht], [-W, Ht]], [], 0.1, 0.16));
    return { geo: fondi(...pezzi.map(g => g.attributes.color ? g : bianca(g))), mat: 'grana', ombra: true };
  },
  // la testa d'arco di una polifora, larga un passo: dall'imposta (y = 0) in su, col suo sguancio
  testa: v => { const H = TESTE[v], c = 0.09, w = 0.5 - c, testa = v === 'tondo' ? giro(0, 0, w, 0, Math.PI, 12) : v === 'stilo' ? [[w, 0], ...testaArco('stilo', w, 0, 0)] .concat([[-w, 0]]) : [[w, 0], ...testaArco(v, w, 0, v === 'ogiva' ? 0.74 : 0.8), [-w, 0]];
    return { geo: lastra([[0.5, 0], [0.5, H], [-0.5, H], [-0.5, 0], ...testa.reverse()], [], -0.2, 0.06, true), mat: 'grana', ombra: true }; },
  // il traforo gotico, largo un passo e centrato sulla colonna: due mezzi archi inflessi e il quadrilobo sopra; ruotato: il quadrilobo a punta
  // Varianti: n (il quadrilobo dritto) o r (a punta); poi s o d per il mezzo traforo che chiude la polifora al capo sinistro o destro.
  traforo: v => { const c = 0.085, d = curva([c, 0], [c, 0.34], [0.4, 0.26], [0.5, 0.64], 7), q = quadrilobo(0, 0.74, 0.105, v[0] === 'r' ? Math.PI / 4 : 0);
    if (!v[1]) return { geo: lastra([[-c, 0], [c, 0], ...d, [0.5, TRAFORO], [-0.5, TRAFORO], ...d.slice().reverse().map(p => [-p[0], p[1]])], [q], -0.16, 0.06, true), mat: 'grana', ombra: true };
    const k0 = q.findIndex(p => Math.abs(p[0]) < 1e-6 && p[1] < 0.74), giroQ = [...q.slice(k0), ...q.slice(0, k0)], k1 = giroQ.findIndex(p => Math.abs(p[0]) < 1e-6 && p[1] > 0.74);
    let contorno = [[0, 0], [c, 0], ...d, [0.5, TRAFORO], [0, TRAFORO], ...giroQ.slice(0, k1 + 1).reverse()]; if (v[1] === 'd') contorno = contorno.map(p => [-p[0], p[1]]).reverse();
    return { geo: lastra(contorno, [], -0.16, 0.06, true), mat: 'grana', ombra: true }; },
  // i merli: il giglio della Ca' d'Oro, la punta dei fonteghi veneto-bizantini
  merlo: v => ({ geo: lastra(v === 'giglio' ? [[-0.2, 0], [0.2, 0], [0.2, 0.3], [0.1, 0.42], [0.34, 0.62], [0.36, 0.86], [0.2, 0.98], [0.12, 0.86], [0.1, 1.12], [0, 1.5], [-0.1, 1.12], [-0.12, 0.86], [-0.2, 0.98], [-0.36, 0.86], [-0.34, 0.62], [-0.1, 0.42], [-0.2, 0.3]] : [[-0.42, 0], [0.42, 0], [0.42, 0.5], [0.2, 0.62], [0, 1.25], [-0.2, 0.62], [-0.42, 0.5]], [], -0.12, 0.12, true, true), mat: 'grana', ombra: true }),
};
// i pezzi delle cupole (San Simeon Piccolo): i costoloni e le aggraffature in rilievo, un periodo di quattro; la colonnina della lanterna
FABBRICA.cordoniSimeon = () => ({ geo: CU.cordoni(profiloSimeon(10 * CU.FINE), 64, { periodo: [{ fin: 1, w: 0.075, h: 0.085, lati: 3 }, 0.68, 0.84, 0.68], w: 0.022, h: 0.035, lati: 2, v: RAME_FASCIA, banda: CU.FINE, u: 0, du: 3 / 1024 }), mat: 'rame', ombra: false });
FABBRICA.colonnina = () => ({ geo: CU.colonnina(1, 0.044, CU.FINE > 1 ? 8 : 6, null, CU.FINE < 2), mat: 'grana', ombra: true });
const UNITA = new Map();
function unita(tipo) { let u = UNITA.get(tipo); if (!u) { const [nome, variante] = tipo.split(':'); UNITA.set(tipo, u = FABBRICA[nome](variante)); } return u; }
// la matrice di una trave (travetto) da p a q
function matTrave(p, q, larga, alta) {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = d.length(); d.divideScalar(l || 1); const lato = new THREE.Vector3().crossVectors(d, SU); if (lato.lengthSq() < 1e-6) lato.set(1, 0, 0); lato.normalize(); const alto = new THREE.Vector3().crossVectors(lato, d);
  return new THREE.Matrix4().makeBasis(d.multiplyScalar(l), alto.multiplyScalar(alta), lato.multiplyScalar(larga)).setPosition(p[0], p[1], p[2]);
}
const matPosto = (x, y, z, sx, sy, sz, giro = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(SU, giro), new THREE.Vector3(sx, sy, sz));

// ---------- la zona: un pezzo del Canal Grande ----------
let MAT = null;
class Zona {
  constructor(nome, x, z, raggio, pelle = false) {
    this.gruppo = new THREE.Group(); this.gruppo.name = nome; this.minuti = new THREE.Group(); this.minuti.name = nome + ' (dettagli minuti)'; this.gruppo.add(this.minuti);
    this.centro = new THREE.Vector3(x, 8, z); this.raggio = raggio; this.pelle = pelle; this.fissi = new Map(); this.ripetuti = new Map();
  }
  // il mucchio di un materiale; minuto: va fra i dettagli che da lontano spariscono
  mucchio(materiale, minuto = false) { const k = materiale + (minuto ? '|m' : ''); let m = this.fissi.get(k); if (!m) this.fissi.set(k, m = new Mucchio()); return m; }
  // un'istanza di un pezzo che si ripete
  metti(tipo, M, colore = BIANCO, minuto = false) { const k = tipo + (minuto ? '|m' : ''); let l = this.ripetuti.get(k); if (!l) this.ripetuti.set(k, l = { M: [], c: [] }); l.M.push(M); l.c.push(colore); }
  trave(p, q, larga, alta, colore, minuto = false, tipo = 'travetto') { this.metti(tipo, matTrave(p, q, larga, alta), colore, minuto); }
  chiudi(telefono) {
    // i pezzi ripetuti poche volte non meritano una mesh a sé: si fondono col resto, già al loro posto
    for (const [k, l] of this.ripetuti) { const [tipo, minuto] = k.split('|'), u = unita(tipo); if (l.M.length >= 12 || (minuto && telefono)) continue;
      const m = this.mucchio(u.mat, !!minuto).dentro(new THREE.Matrix4()); l.M.forEach((M, i) => m.geo(u.geo, M, l.c[i])); this.ripetuti.delete(k); }
    for (const [k, m] of this.fissi) { const [nome, minuto] = k.split('|'); if (!m.n || (minuto && telefono)) continue;
      const mesh = new THREE.Mesh(m.chiudi(), MAT[nome]); mesh.name = this.gruppo.name + ' · ' + k; mesh.castShadow = !minuto && nome !== 'cristallo' && nome !== 'vetroA' && nome !== 'vetroS'; mesh.receiveShadow = nome !== 'cristallo'; (minuto ? this.minuti : this.gruppo).add(mesh); }
    for (const [k, l] of this.ripetuti) { const [tipo, minuto] = k.split('|'); if (minuto && telefono) continue;
      const u = unita(tipo), mesh = new THREE.InstancedMesh(u.geo, MAT[u.mat], l.M.length); mesh.name = this.gruppo.name + ' · ' + k;
      l.M.forEach((M, i) => { mesh.setMatrixAt(i, M); mesh.setColorAt(i, l.c[i]); }); mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.computeBoundingSphere(); mesh.computeBoundingBox();
      mesh.castShadow = u.ombra && !minuto; mesh.receiveShadow = u.mat !== 'vetroA' && u.mat !== 'vetroS'; (minuto ? this.minuti : this.gruppo).add(mesh); }
    this.fissi.clear(); this.ripetuti.clear(); return this;
  }
}

// ---------- i ponti ----------
// Il profilo è quello della griglia di chi cammina (tools/riferimenti/COME-SI-RIFA-UN-LUOGO.md): le pedate lo seguono a gradini.
function fetta(pt, t0, t1) {
  const taglia = (lista, soglia, sopra) => { const o = [];
    for (let i = 0; i < lista.length; i++) { const a = lista[i], b = lista[(i + 1) % lista.length], da = sopra ? a[2] >= soglia : a[2] <= soglia, db = sopra ? b[2] >= soglia : b[2] <= soglia;
      if (da) o.push(a); if (da !== db) { const f = (soglia - a[2]) / (b[2] - a[2]); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, soglia]); } }
    return o; };
  const o = taglia(pt, t0, true); return o.length < 3 ? o : taglia(o, t1, false);
}
function misuraPonte(P) {
  const dx = P.B[0] - P.A[0], dz = P.B[1] - P.A[1], luce = Math.hypot(dx, dz), ux = dx / luce, uz = dz / luce, tc = lim((P.da + P.a) / 2, 0.2, 0.8);
  const quota = t => { t = lim(t, 0, 1); const u = t < tc ? 0.5 * t / tc : 0.5 + 0.5 * (t - tc) / (1 - tc); return 1 + P.freccia * (0.5 - 0.5 * Math.cos(TAU * u)); };
  const lungo = (x, z) => ((x - P.A[0]) * ux + (z - P.A[1]) * uz) / luce, pt = P.sagoma.map(q => [q[0], q[1], lungo(q[0], q[1])]);
  let area = 0; for (let i = 0; i < pt.length; i++) { const a = pt[i], b = pt[(i + 1) % pt.length]; area += a[0] * b[1] - b[0] * a[1]; }
  // la sezione a t: i due bordi del ponte, [sinistro, destro] per chi va da A a B
  const sezione = t => { let s0 = 1e9, s1 = -1e9, L = null, R = null;
    for (let i = 0; i < pt.length; i++) { const a = pt[i], b = pt[(i + 1) % pt.length]; if ((a[2] - t) * (b[2] - t) > 0 || a[2] === b[2]) continue; const f = (t - a[2]) / (b[2] - a[2]), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, s = (x - P.A[0]) * uz - (z - P.A[1]) * ux; if (s < s0) { s0 = s; R = [x, z]; } if (s > s1) { s1 = s; L = [x, z]; } }
    return [L, R]; };
  // il sotto dell'arco: dall'acqua al colmo, mai più su dell'impalcato meno lo spessore; fuori dall'acqua il ponte è pieno
  const arco = (esponente, spesso) => t => { if (t <= P.da || t >= P.a) return -1.6; const s = 2 * (t - P.da) / (P.a - P.da) - 1; return Math.max(-0.4, Math.min((1 + P.freccia - spesso) * Math.pow(Math.max(0, 1 - s * s), esponente), quota(t) - spesso)); };
  return { ...P, luce, ux, uz, tc, quota, lungo, pt, verso: area > 0 ? 1 : -1, sezione, arco };
}
// L'impalcato: le pedate a gradini sulla sagoma vera, le alzate, i fianchi pieni dove il ponte poggia a terra (e sopra l'acqua
// se o.pieno), il sotto. Torna i lati veri del ponte, da cui nascono i parapetti.
function impalcato(Z, G, o) {
  const N = Math.ceil(G.luce / o.passo), m = Z.mucchio('grana'), lati = [], asse = new THREE.Vector3(G.ux, 0, G.uz), su = [0, 1, 0], sotto = t => G.intr(lim(t, G.da + 1e-6, G.a - 1e-6));
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, tm = (t0 + t1) / 2, f = fetta(G.pt, t0 - 1e-9, t1 + 1e-9); if (f.length < 3) continue;
    const y = G.quota(tm) + ALZO, yDopo = G.quota(tm + 1 / N) + ALZO, terne = THREE.ShapeUtils.triangulateShape(f.map(q => new THREE.Vector2(q[0], q[1])), []), sopraAcqua = tm > G.da && tm < G.a;
    m.triangoli(f.map(q => [q[0], y, q[1]]), terne, su, o.pedata(i, tm));
    if (sopraAcqua) { if (o.pieno) { const k = (sotto(t1) - sotto(t0)) / (G.luce / N), l = Math.hypot(k, 1); m.triangoli(f.map(q => [q[0], sotto(q[2]), q[1]]), terne, [G.ux * k / l, -1 / l, G.uz * k / l], o.sotto); } else m.triangoli(f.map(q => [q[0], y - o.spesso, q[1]]), terne, [0, -1, 0], o.sotto); }
    for (let q = 0; q < f.length; q++) {
      const a = f[q], b = f[(q + 1) % f.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue;
      const su0 = Math.abs(a[2] - t0) < 1e-6 && Math.abs(b[2] - t0) < 1e-6, su1 = Math.abs(a[2] - t1) < 1e-6 && Math.abs(b[2] - t1) < 1e-6;
      if (su1 && i < N - 1) { if (Math.abs(yDopo - y) > 0.004) m.quad([a[0], Math.min(y, yDopo), a[1]], [b[0], Math.min(y, yDopo), b[1]], [b[0], Math.max(y, yDopo), b[1]], [a[0], Math.max(y, yDopo), a[1]], o.alzata, null, yDopo > y ? asse.clone().negate() : asse); continue; }
      if (su0 && i > 0) continue;
      if ((a[2] < 0.004 && b[2] < 0.004) || (a[2] > 0.996 && b[2] > 0.996)) continue;
      const nx = (b[1] - a[1]) / l * G.verso, nz = -(b[0] - a[0]) / l * G.verso, fuori = new THREE.Vector3(nx, 0, nz), ya = G.quota(a[2]), yb = G.quota(b[2]);
      lati.push({ a, b, nx, nz, l });
      if (!sopraAcqua || o.pieno) { const ba = sopraAcqua ? sotto(a[2]) : -1.6, bb = sopraAcqua ? sotto(b[2]) : -1.6, cordolo = o.cordolo ?? 0.1;
        m.quad([a[0], ba, a[1]], [b[0], bb, b[1]], [b[0], yb + cordolo, b[1]], [a[0], ya + cordolo, a[1]], o.fianco, null, fuori);
        if (!sopraAcqua && o.alga) m.quad([a[0] + nx * 0.012, -1.6, a[1] + nz * 0.012], [b[0] + nx * 0.012, -1.6, b[1] + nz * 0.012], [b[0] + nx * 0.012, 0.42, b[1] + nz * 0.012], [a[0] + nx * 0.012, 0.42, a[1] + nz * 0.012], o.alga, null, fuori); }
      else if (o.bordo) m.quad([a[0], ya - o.spesso, a[1]], [b[0], yb - o.spesso, b[1]], [b[0], yb + 0.06, b[1]], [a[0], ya + 0.06, a[1]], o.bordo, null, fuori);
    }
  }
  // le due spalle si chiudono verso l'acqua con un muro di traverso, fin sotto l'impalcato o fino all'imposta dell'arco
  for (const [t, s] of [[Math.ceil(G.da * N - 0.5) / N, 1], [(Math.floor(G.a * N - 0.5) + 1) / N, -1]]) {
    const [L, R] = G.sezione(t), y = o.pieno ? sotto(t) : G.quota(t) - o.spesso + ALZO;
    m.quad([L[0], -1.6, L[1]], [R[0], -1.6, R[1]], [R[0], y, R[1]], [L[0], y, L[1]], o.fianco, null, asse.clone().multiplyScalar(s));
  }
  return lati;
}
// Le corse dei parapetti: i lati lungo l'asse dove il ponte è già alto un palmo, e quelli di traverso dove si cadrebbe da due metri.
// Ogni corsa è una linea di punti [x, z, t, nx, nz] (la normale guarda fuori dal ponte), a passo quasi costante.
function corse(G, lati, passo) {
  const buoni = lati.filter(e => { const ya = G.quota(e.a[2]), yb = G.quota(e.b[2]); return (Math.abs(e.b[2] - e.a[2]) * G.luce > 0.5 * e.l && Math.max(ya, yb) >= 1.25) || Math.min(ya, yb) >= 1.9; });
  const vicino = (p, q) => Math.abs(p[0] - q[0]) < 0.002 && Math.abs(p[1] - q[1]) < 0.002, usati = new Set(), out = [];
  for (const e of buoni) {
    if (usati.has(e) || buoni.some(x => x !== e && vicino(x.b, e.a))) continue;
    const linea = []; let c = e; while (c && !usati.has(c)) { usati.add(c); linea.push(c); c = buoni.find(x => !usati.has(x) && vicino(c.b, x.a)); }
    let lung = 0; for (const s of linea) lung += s.l; if (lung < 1.2) continue;
    const quanti = Math.max(1, Math.round(lung / passo)), punti = []; let fatto = 0, k = 0;
    for (let i = 0; i <= quanti; i++) { const d = lung * i / quanti; while (k < linea.length - 1 && fatto + linea[k].l < d) fatto += linea[k++].l; const s = linea[k], f = lim((d - fatto) / s.l, 0, 1); punti.push([s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f, s.a[2] + (s.b[2] - s.a[2]) * f, s.nx, s.nz]); }
    out.push(punti);
  }
  return out;
}
// un fanale: il palo, la lanterna che di sera si accende
function fanale(Z, x, y, z, alto) {
  const ferro = tinta('#2b2d2c'); Z.mucchio('grana', true).barra([x, y, z], [x, y + alto, z], 0.09, 0.09, ferro);
  const m = Z.mucchio('luce', true).dentro(new THREE.Matrix4().makeTranslation(x, y + alto, z)); m.scatola(-0.16, 0.16, 0, 0.42, -0.16, 0.16, tinta('#f6e7c4'), 'B'); m.dentro(new THREE.Matrix4());
  const g = Z.mucchio('grana', true).dentro(new THREE.Matrix4().makeTranslation(x, y + alto, z)); g.scatola(-0.21, 0.21, 0.42, 0.48, -0.21, 0.21, ferro); g.scatola(-0.07, 0.07, 0.48, 0.62, -0.07, 0.07, ferro); g.scatola(-0.2, 0.2, -0.05, 0, -0.2, 0.2, ferro); g.dentro(new THREE.Matrix4());
}

// Il Ponte degli Scalzi: un solo arco di pietra d'Istria, le balaustre, quattro fanali alle testate
function ponteScalzi() {
  const Z = new Zona('Ponte degli Scalzi', -1232, -795, 40), r = caso(12);
  const G = misuraPonte({ A: [-1246.4, -819.6], B: [-1217.4, -771.4], freccia: 5.4, da: 0.113, a: 0.907, sagoma: [[-1219.7, -781.9], [-1216.2, -776.3], [-1213.9, -778.1], [-1213.3, -776.7], [-1213.5, -774.9], [-1214.4, -773.5], [-1220.7, -769.5], [-1222.3, -769.3], [-1223.8, -769.5], [-1224.9, -770.8], [-1222.5, -772.3], [-1247.8, -814.7], [-1250.5, -812.9], [-1251, -814.4], [-1250.7, -816.1], [-1249.5, -817.6], [-1243.5, -821.3], [-1241.7, -821.6], [-1240.3, -821.2], [-1239.2, -820.3], [-1241.9, -818.6]] });
  // l'arco è sottile al colmo e ingrossa verso le spalle; ma dove la barca può passare (dove il ponte generico lascia un metro
  // e trenta) il vano resta libero fino a un metro e quarantacinque, anche a costo di assottigliare la pietra presso le rive
  G.intr = t => { if (t <= G.da || t >= G.a) return -1.6; const s = 2 * (t - G.da) / (G.a - G.da) - 1, libero = Math.min(G.quota(t) - 0.4, 1.42);
    return Math.max(-0.4, libero, G.quota(t) - 0.58 - 1.15 * s * s * s * s - 0.25 * s * s); };
  const istria = tinta('#e9e4d6'), m = Z.mucchio('grana');
  const lati = impalcato(Z, G, { passo: 0.6, pedata: i => tinta('#cdc8ba', 0.93 + (i % 2) * 0.07), alzata: tinta('#e4dfd1'), fianco: istria, sotto: tinta('#c9c3b3'), pieno: true, alga: tinta('#57604a'), cordolo: 0.02 });
  // la ghiera dell'arco: una fascia di conci appena in rilievo lungo l'intradosso, sui due fianchi
  const Q = 44;
  for (const lato of [0, 1]) for (let i = 0; i < Q; i++) {
    const t0 = G.da + (G.a - G.da) * i / Q, t1 = G.da + (G.a - G.da) * (i + 1) / Q, tm = (t0 + t1) / 2, s0 = G.sezione(t0)[lato], s1 = G.sezione(t1)[lato], y0 = G.intr(lim(t0, G.da + 1e-6, G.a - 1e-6)), y1 = G.intr(lim(t1, G.da + 1e-6, G.a - 1e-6)), ds = (t1 - t0) * G.luce, pend = Math.hypot(ds, y1 - y0);
    const na = -(y1 - y0) / pend, ny = ds / pend, larga = 0.62, [sx, sz] = G.sezione(tm), fx = (lato ? -1 : 1) * (sx[0] - sz[0]), fz = (lato ? -1 : 1) * (sx[1] - sz[1]), fl = Math.hypot(fx, fz), ox = fx / fl * 0.05, oz = fz / fl * 0.05, fuori = new THREE.Vector3(fx, 0, fz);
    const alto = (p, y, t) => [p[0] + ox + G.ux * na * larga, Math.min(y + ny * larga, G.quota(t) - 0.02), p[1] + oz + G.uz * na * larga];
    m.quad([s0[0] + ox, y0, s0[1] + oz], [s1[0] + ox, y1, s1[1] + oz], alto(s1, y1, t1), alto(s0, y0, t0), tinta('#f1ede1', 0.93 + r() * 0.07), null, fuori);
  }
  // le balaustre: pilastrini ogni due metri e mezzo, il corrente in basso e il corrimano, i balaustri fra l'uno e l'altro
  for (const corsa of corse(G, lati, 2.5)) corsa.forEach((p, k) => {
    const x = p[0] - p[3] * 0.17, z = p[1] - p[4] * 0.17, y = G.quota(p[2]) + ALZO;
    m.barra([x, y - 0.25, z], [x, y + 1.14, z], 0.36, 0.36, istria); m.barra([x, y + 1.14, z], [x, y + 1.22, z], 0.46, 0.46, tinta('#f3efe3'), true);
    if ((k === 0 || k === corsa.length - 1) && corsa.length > 6) fanale(Z, x, y + 1.22, z, 2.1);
    if (k + 1 === corsa.length) return;
    const q = corsa[k + 1], x2 = q[0] - q[3] * 0.17, z2 = q[1] - q[4] * 0.17, y2 = G.quota(q[2]) + ALZO, lung = Math.hypot(x2 - x, z2 - z), quanti = Math.max(1, Math.round(lung / 0.36) - 1);
    m.barra([x, y + 0.02, z], [x2, y2 + 0.02, z2], 0.3, 0.2, istria); m.barra([x, y + 0.98, z], [x2, y2 + 0.98, z2], 0.32, 0.15, tinta('#f3efe3'));
    for (let j = 1; j <= quanti; j++) { const f = j / (quanti + 1); Z.metti('balaustro', matPosto(x + (x2 - x) * f, y + (y2 - y) * f + 0.1, z + (z2 - z) * f, 0.1, 0.82, 0.1, 0.785), tinta('#ece7da', 0.95 + r() * 0.05), true); }
  });
  return Z;
}

// Il Ponte dell'Accademia: l'arco di legno scuro con la struttura a vista, le spalle di pietra, i parapetti di legno
function ponteAccademia() {
  const Z = new Zona("Ponte dell'Accademia", -747, 258, 55), r = caso(21);
  const G = misuraPonte({ A: [-765.5, 296.9], B: [-730.1, 219.3], freccia: 6.5, da: 0.2, a: 0.695, sagoma: [[-756.8, 300.9], [-762.2, 292.5], [-775.6, 284.4], [-773, 280.1], [-764.5, 285.5], [-728.2, 220.1], [-723.4, 222.7], [-759.8, 288.1], [-754.1, 296.1]] });
  // l'arco di legno nasce dai pulvini delle spalle, un metro e mezzo sopra l'acqua: sotto, da riva a riva, passa la barca
  G.intr = t => { const s = lim(2 * (t - G.da) / (G.a - G.da) - 1, -1, 1); return Math.min(1.45 + (G.freccia - 1.4) * Math.pow(Math.max(0, 1 - s * s), 0.62), G.quota(t) - 0.95); };
  const legno = () => tinta('#5a3d2b', 0.8 + r() * 0.4), tavola = tinta('#8a7460'), m = Z.mucchio('grana');
  const lati = impalcato(Z, G, { passo: 0.56, pedata: i => tavola.clone().multiplyScalar(0.88 + ((i * 7) % 5) * 0.04), alzata: tinta('#4d3526'), fianco: tinta('#d9d3c4'), sotto: tinta('#3b281c'), pieno: false, spesso: 0.16, bordo: tinta('#553a29'), alga: tinta('#57604a') });
  // la struttura: quattro arconi dall'acqua al colmo, i correnti sotto il tavolato, montanti e saette fra gli uni e gli altri, i traversi
  const K = Math.round((G.a - G.da) * G.luce / 2.1), nodo = (k, f) => { const t = G.da + (G.a - G.da) * k / K, [L, R] = G.sezione(t); return { t, x: L[0] + (R[0] - L[0]) * f, z: L[1] + (R[1] - L[1]) * f, arco: G.intr(t) + 0.28, corrente: G.quota(t) - 0.42 }; };
  for (const f of [0.04, 0.35, 0.65, 0.96]) for (let k = 0; k < K; k++) {
    const a = nodo(k, f), b = nodo(k + 1, f), esterno = f < 0.1 || f > 0.9;
    Z.trave([a.x, a.arco, a.z], [b.x, b.arco, b.z], 0.34, 0.56, legno()); Z.trave([a.x, a.corrente, a.z], [b.x, b.corrente, b.z], 0.26, 0.42, legno());
    if (a.corrente - a.arco > 0.75) Z.trave([a.x, a.arco + 0.2, a.z], [a.x, a.corrente - 0.18, a.z], 0.2, 0.2, legno(), !esterno);
    const verso = k < K / 2 ? [a, b] : [b, a]; if (verso[0].corrente - verso[0].arco > 0.75 && verso[1].corrente - verso[1].arco > 0.3) Z.trave([verso[0].x, verso[0].arco + 0.2, verso[0].z], [verso[1].x, verso[1].corrente - 0.18, verso[1].z], 0.16, 0.16, legno(), true);
  }
  for (let k = 0; k <= K; k++) { const a = nodo(k, 0.04), b = nodo(k, 0.96); Z.trave([a.x, a.corrente - 0.05, a.z], [b.x, b.corrente - 0.05, b.z], 0.22, 0.3, legno(), true); if (k % 2 === 0 && a.corrente - a.arco > 0.6) Z.trave([a.x, a.arco, a.z], [b.x, b.arco, b.z], 0.2, 0.26, legno(), true); }
  // i pulvini di pietra da cui nasce l'arco
  for (const k of [0, K]) { const a = nodo(k, 0), b = nodo(k, 1), s = k ? 1 : -1; m.barra([a.x + G.ux * s * 0.78, 0.6, a.z + G.uz * s * 0.78], [b.x + G.ux * s * 0.78, 0.6, b.z + G.uz * s * 0.78], 2.0, 2.3, tinta('#d9d3c4'), true); }
  // i parapetti: ritti ogni due metri, il corrimano, il corrente a mezza altezza, le croci di Sant'Andrea
  for (const corsa of corse(G, lati, 2.05)) corsa.forEach((p, k) => {
    const x = p[0] - p[3] * 0.1, z = p[1] - p[4] * 0.1, y = G.quota(p[2]) + ALZO;
    Z.trave([x, y - 0.2, z], [x, y + 1.16, z], 0.15, 0.15, legno());
    if ((k === 2 || k === corsa.length - 3) && corsa.length > 12) fanale(Z, x, y + 1.16, z, 1.7);
    if (k + 1 === corsa.length) return;
    const q = corsa[k + 1], x2 = q[0] - q[3] * 0.1, z2 = q[1] - q[4] * 0.1, y2 = G.quota(q[2]) + ALZO;
    m.barra([x, y + 1.12, z], [x2, y2 + 1.12, z2], 0.2, 0.1, tinta('#4a3223')); Z.trave([x, y + 0.14, z], [x2, y2 + 0.14, z2], 0.09, 0.1, legno());
    Z.trave([x, y + 0.2, z], [x2, y2 + 1.04, z2], 0.06, 0.08, legno(), true); Z.trave([x, y + 1.04, z], [x2, y2 + 0.2, z2], 0.06, 0.08, legno(), true);
  });
  return Z;
}

// Il Ponte della Costituzione: l'arco ribassato d'acciaio rosso scuro a spina di pesce, i gradini di pietra e di vetro,
// i parapetti di cristallo col corrimano d'ottone che di sera fa luce
function ponteCostituzione() {
  const Z = new Zona('Ponte della Costituzione', -1489, -539, 60);
  const G = misuraPonte({ A: [-1520.1, -499], B: [-1457.9, -579.4], freccia: 6.5, da: 0.196, a: 0.809, sagoma: [[-1458, -579.2], [-1456.1, -577.9], [-1465.8, -562.5], [-1476, -547.8], [-1490.9, -528.4], [-1504, -513], [-1510.8, -505.4], [-1518.1, -497.5], [-1522, -500.5], [-1516.2, -509.8], [-1510.9, -517.9], [-1498.9, -534.8], [-1484.3, -553.7], [-1472.4, -567.5], [-1460, -581]] });
  // l'altezza della spina sotto l'impalcato: più fonda verso le spalle
  const fondo = t => { const s = lim(2 * (t - G.da) / (G.a - G.da) - 1, -1, 1); return 1.05 + 0.55 * s * s; };
  G.intr = t => G.quota(t) - fondo(t) - 0.25;
  const rosso = k => tinta('#8a1f1b', k), lacca = Z.mucchio('lacca'), vetro = Z.mucchio('cristallo'), ottone = Z.mucchio('ottone');
  const lati = impalcato(Z, G, { passo: 0.6, pedata: i => tinta('#b6b2a8', 0.94 + (i % 2) * 0.06), alzata: tinta('#8f8b82'), fianco: tinta('#d6d2c6'), sotto: tinta('#5a1a17'), pieno: false, spesso: 0.14, bordo: tinta('#6f1a17'), alga: tinta('#57604a') });
  // le due strisce di vetro ai lati delle pedate
  const N = Math.ceil(G.luce / 0.6);
  for (let i = 2; i < N - 2; i++) { const t0 = i / N, t1 = (i + 1) / N, y = G.quota((t0 + t1) / 2) + ALZO + 0.012, [L0, R0] = G.sezione(t0 + 1e-4), [L1, R1] = G.sezione(t1 - 1e-4); if (!L0 || !L1) continue;
    const verso = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; };
    for (const [a0, b0, a1, b1] of [[L0, R0, L1, R1], [R0, L0, R1, L1]]) { const p0 = verso(a0, b0, 0.22), p1 = verso(a1, b1, 0.22), q0 = verso(a0, b0, 1.25), q1 = verso(a1, b1, 1.25); lacca.quad([p0[0], y, p0[1]], [p1[0], y, p1[1]], [q1[0], y, q1[1]], [q0[0], y, q0[1]], tinta('#bcd3c9', 0.95 + (i % 2) * 0.05), null, SU); } }
  // la spina: l'arco di fondo, i due archi di bordo, le costole a V ogni metro e mezzo
  const K = Math.round(G.luce * 0.94 / 1.5), nodo = k => { const t = 0.03 + 0.94 * k / K, [L, R] = G.sezione(t), y = G.quota(t); return { t, L, R, C: [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2], y, yc: Math.max(y - fondo(t), t > G.da - 0.03 && t < G.a + 0.03 ? 1.56 : -1.2) }; };
  const dentro = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; };
  for (let k = 0; k <= K; k++) {
    const a = nodo(k), la = dentro(a.L, a.R, 0.2), ra = dentro(a.R, a.L, 0.2);
    Z.trave([a.C[0], a.yc + 0.1, a.C[1]], [la[0], a.y - 0.3, la[1]], 0.09, 0.34, rosso(0.92), true, 'travetto:lacca'); Z.trave([a.C[0], a.yc + 0.1, a.C[1]], [ra[0], a.y - 0.3, ra[1]], 0.09, 0.34, rosso(0.92), true, 'travetto:lacca');
    if (k === K) break;
    const b = nodo(k + 1), lb = dentro(b.L, b.R, 0.2), rb = dentro(b.R, b.L, 0.2);
    Z.trave([a.C[0], a.yc, a.C[1]], [b.C[0], b.yc, b.C[1]], 0.62, 0.46, rosso(1), false, 'travetto:lacca');
    Z.trave([la[0], a.y - 0.32, la[1]], [lb[0], b.y - 0.32, lb[1]], 0.3, 0.36, rosso(1.05), false, 'travetto:lacca'); Z.trave([ra[0], a.y - 0.32, ra[1]], [rb[0], b.y - 0.32, rb[1]], 0.3, 0.36, rosso(1.05), false, 'travetto:lacca');
    for (const f of [0.5]) { const pa = [a.C[0] + (la[0] - a.C[0]) * f, (a.yc + a.y - 0.3) / 2 - 0.12, a.C[1] + (la[1] - a.C[1]) * f], pb = [b.C[0] + (lb[0] - b.C[0]) * f, (b.yc + b.y - 0.3) / 2 - 0.12, b.C[1] + (lb[1] - b.C[1]) * f], qa = [a.C[0] + (ra[0] - a.C[0]) * f, pa[1], a.C[1] + (ra[1] - a.C[1]) * f], qb = [b.C[0] + (rb[0] - b.C[0]) * f, pb[1], b.C[1] + (rb[1] - b.C[1]) * f];
      Z.trave(pa, pb, 0.22, 0.22, rosso(0.97), false, 'travetto:lacca'); Z.trave(qa, qb, 0.22, 0.22, rosso(0.97), false, 'travetto:lacca'); }
  }
  // i parapetti di cristallo, i montanti d'acciaio, il corrimano
  for (const corsa of corse(G, lati, 1.6)) corsa.forEach((p, k) => {
    const x = p[0] - p[3] * 0.12, z = p[1] - p[4] * 0.12, y = G.quota(p[2]) + ALZO;
    Z.trave([x, y, z], [x, y + 1.04, z], 0.05, 0.07, tinta('#8d8f8e'), true, 'travetto:lacca');
    if (k + 1 === corsa.length) return;
    const q = corsa[k + 1], x2 = q[0] - q[3] * 0.12, z2 = q[1] - q[4] * 0.12, y2 = G.quota(q[2]) + ALZO;
    vetro.quad([x, y + 0.04, z], [x2, y2 + 0.04, z2], [x2, y2 + 1.0, z2], [x, y + 1.0, z], BIANCO); ottone.barra([x, y + 1.05, z], [x2, y2 + 1.05, z2], 0.08, 0.07, tinta('#c9a45a'));
  });
  return Z;
}

// ---------- le facciate ----------
// Dove sta la luce dentro ogni finestra intera: mezza larghezza, da che altezza a che altezza
const LUCE = { ogiva: [0.5, 0.12, 2.47], trilobo: [0.5, 0.12, 2.47], tondo: [0.5, 0.1, 2.2], bizantina: [0.4, 0.1, 2.1], timpano: [0.5, 0.1, 1.96], curvo: [0.5, 0.1, 1.96], rett: [0.5, 0.1, 1.48], quadra: [0.5, 0.12, 1.12], ovale: [0.52, 0.16, 0.84], bifora: [1.03, 0.12, 3.6], portale: [0.72, 0, 2.92], portaleOgiva: [0.72, 0, 3.25] };
const PIETRA = tinta('#ebe6d9'), VX = new THREE.Vector3(1, 0, 0), VXn = new THREE.Vector3(-1, 0, 0), VYn = new THREE.Vector3(0, -1, 0);
const GEO = { palo: new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0), punta: new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0), piramide: new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0), palla: new THREE.SphereGeometry(1, 10, 6) };
// un riquadro dell'atlante (un vetro, un portone, un tondo) appeso a un muro qualsiasi: il centro in basso, la normale del muro
function quadro(m, x, y, z, nx, nz, w, h, R) { const tx = nz * w / 2, tz = -nx * w / 2; m.quad([x - tx, y, z - tz], [x + tx, y, z + tz], [x + tx, y + h, z + tz], [x - tx, y + h, z - tz], BIANCO, R); }
// la matrice di un pezzo appeso a un muro: x lungo il muro (a destra per chi guarda), z fuori
const matMuro = (x, y, z, nx, nz, sx, sy) => new THREE.Matrix4().set(nz * sx, 0, nx, x, 0, sy, 0, y, -nx * sx, 0, nz, z, 0, 0, 0, 1);

// Una facciata veneziana su un muro dritto. S dice dove (A, B: i capi del muro; n: da che parte guarda; alto: l'altezza dell'edificio
// sopra il calpestio; riva: se davanti c'è la fondamenta invece dell'acqua) e com'è fatta, piano per piano dal basso:
//   { su, fondo, fascia: [alta, sporto], balcone: [sporto, 'balaustra' o 'parapetto', da, a], parti: [[larga, quante, tipo, opzioni]] }
// I tipi: f:<finestra> (finestre singole), x:<portale>, p:<testa> (polifora: colonne e teste d'arco; p:traforo coi quadrilobi), v (muro pieno).
// Riferimento locale: x verso destra per chi guarda da fuori, y in alto, z fuori dal muro; il piano della facciata sta a z = 0,
// cioè `stacco` metri davanti alla corda del muro generico: 25 cm, di più dove il muro vero fa pancia e sporgerebbe dai vetri.
function facciata(Z, S) {
  const r = caso(S.seme || 7), st = S.stacco ?? 0.25;
  let nx = S.B[1] - S.A[1], nz = S.A[0] - S.B[0]; const L = Math.hypot(nx, nz); nx /= L; nz /= L; if (nx * S.n[0] + nz * S.n[1] < 0) { nx = -nx; nz = -nz; }
  const ux = nz, uz = -nx, sin = (S.B[0] - S.A[0]) * ux + (S.B[1] - S.A[1]) * uz > 0 ? S.A : S.B;
  const M = new THREE.Matrix4().set(ux, 0, nx, sin[0] + nx * st, 0, 1, 0, 0, uz, 0, nz, sin[1] + nz * st, 0, 0, 0, 1);
  const g = Z.mucchio('grana').dentro(M), f = Z.mucchio('fasce').dentro(M), at = Z.mucchio('atl').dentro(M), gm = Z.mucchio('grana', true).dentro(M), am = Z.mucchio('atl', true).dentro(M), va = Z.mucchio('vetroA').dentro(M), vs = Z.mucchio('vetroS').dentro(M);
  const pietra = S.pietra || PIETRA, scura = pietra.clone().multiplyScalar(0.78), cima = 1 + S.alto, sulAcqua = !S.riva, base = sulAcqua ? -1.5 : 0.94, terra = sulAcqua ? 0.3 : 1;
  const sottoCornice = cima - (S.cornice === 'classica' ? 1.0 : S.cornice === 'nessuna' ? 0 : 0.34), gia = new Set();
  const ist = (tipo, x, y, z, sx, sy, sz, col = pietra, minuto = false) => Z.metti(tipo, new THREE.Matrix4().multiplyMatrices(M, matPosto(x, y, z, sx, sy, sz)), col, minuto);
  // un campo di muro: intonaco o pietra (la grana), una fascia che si ripete (mattoni, bugnato), le lastre di marmo dell'atlante
  const campo = (x0, x1, y0, y1, z, fondo) => {
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
    if (fondo.fascia) { const [v0, v1, mu, mv] = fascia(fondo.fascia); for (let ya = Math.floor(y0 / mv) * mv; ya < y1 - 1e-6; ya += mv) { const a = Math.max(ya, y0), b = Math.min(ya + mv, y1); f.quad([x0, a, z], [x1, a, z], [x1, b, z], [x0, b, z], fondo.col, [x0 / mu, v0 + (v1 - v0) * (a - ya) / mv, x1 / mu, v0 + (v1 - v0) * (b - ya) / mv]); } }
    else if (fondo.atl) { const R = REG[fondo.atl], T = fondo.passo || 4, du = R[2] - R[0], dv = R[3] - R[1];
      for (let ya = Math.floor(y0 / T) * T; ya < y1 - 1e-6; ya += T) for (let xa = Math.floor(x0 / T) * T; xa < x1 - 1e-6; xa += T) { const a = Math.max(ya, y0), b = Math.min(ya + T, y1), c = Math.max(xa, x0), d = Math.min(xa + T, x1); at.quad([c, a, z], [d, a, z], [d, b, z], [c, b, z], fondo.col, [R[0] + du * (c - xa) / T, R[1] + dv * (a - ya) / T, R[0] + du * (d - xa) / T, R[1] + dv * (b - ya) / T]); } }
    else g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], fondo.col);
  };
  // una striscia dell'atlante che si ripete (una balaustra, i dentelli)
  const striscia = (x0, x1, y, h, z, nome, passo = 1.6, mucchio = at) => { const R = REG[nome], q = Math.max(1, Math.round((x1 - x0) / passo)), p = (x1 - x0) / q; for (let i = 0; i < q; i++) mucchio.quad([x0 + i * p, y, z], [x0 + (i + 1) * p, y, z], [x0 + (i + 1) * p, y + h, z], [x0 + i * p, y + h, z], BIANCO, R); };
  const vetro = (tipo, cx, y, z, w, h) => (tipo === 'A' ? va : vs).quad([cx - w / 2, y, z], [cx + w / 2, y, z], [cx + w / 2, y + h, z], [cx - w / 2, y + h, z], BIANCO, REG[tipo === 'A' ? 'vetroA' : tipo === 'S' ? 'vetroS' : tipo]);
  const tondo = (cx, cy, d, nome) => at.quad([cx - d / 2, cy - d / 2, 0.03], [cx + d / 2, cy - d / 2, 0.03], [cx + d / 2, cy + d / 2, 0.03], [cx - d / 2, cy + d / 2, 0.03], BIANCO, REG[nome]);
  const colonna = (x, y, z, rr, h, tipo) => { const k = x.toFixed(2) + '|' + y.toFixed(2); if (gia.has(k)) return false; gia.add(k); ist('colonna:' + tipo, x, y, z, rr, h, rr); return true; };
  // un balcone: la lastra sulle mensole, il parapetto dipinto (balaustri o colonnine), il corrimano
  const balcone = (x0, x1, y, prof, tb = 'balaustra') => {
    g.scatola(x0, x1, y - 0.16, y, 0, prof, pietra, 'R');
    const nm = Math.max(2, Math.round((x1 - x0) / 1.6)); for (let i = 0; i < nm; i++) { const cx = x0 + 0.2 + (x1 - x0 - 0.4) * i / (nm - 1); gm.scatola(cx - 0.08, cx + 0.08, y - 0.5, y - 0.16, 0, prof * 0.7, scura, 'RA'); }
    striscia(x0 + 0.03, x1 - 0.03, y, 0.98, prof - 0.08, tb);
    const R = REG[tb], uf = [R[0], R[1], R[0] + (R[2] - R[0]) * lim(prof / 1.6, 0.1, 1), R[3]];
    at.quad([x0 + 0.06, y, 0], [x0 + 0.06, y, prof - 0.08], [x0 + 0.06, y + 0.98, prof - 0.08], [x0 + 0.06, y + 0.98, 0], BIANCO, uf, VXn);
    at.quad([x1 - 0.06, y, prof - 0.08], [x1 - 0.06, y, 0], [x1 - 0.06, y + 0.98, 0], [x1 - 0.06, y + 0.98, prof - 0.08], BIANCO, uf, VX);
    g.scatola(x0, x1, y + 0.98, y + 1.06, prof - 0.17, prof + 0.01, pietra); g.scatola(x0, x0 + 0.15, y + 0.98, y + 1.06, 0, prof - 0.17, pietra, 'RD'); g.scatola(x1 - 0.15, x1, y + 0.98, y + 1.06, 0, prof - 0.17, pietra, 'RD');
  };
  // dove stanno le colonne addossate fra una campata e l'altra: una sola o in coppia, mai fuori dal muro
  const posti = (bx, rr, doppie) => { const m = rr * 1.5, d = rr * 1.5; if (!doppie) return [lim(bx, m, L - m)]; if (bx < m + d) return [m, m + 2 * d]; if (bx > L - m - d) return [L - m - 2 * d, L - m]; return [bx - d, bx + d]; };

  let y0 = base;
  S.piani.forEach((P, ip) => {
    const ultimo = ip === S.piani.length - 1, y1 = P.su, yp = ip ? y0 : terra, fondo = P.fondo || S.fondo, buchi = [], [fa, fs] = ultimo ? [0, 0] : P.fascia ?? [0.2, 0.12], sotto = ultimo ? sottoCornice : y1 - fa;
    const somma = P.parti.reduce((s, q) => s + q[0], 0); let x = 0;
    for (const [larga, n, tipo, o = {}] of P.parti) {
      const xa = x, xb = x + larga * L / somma, passo = (xb - xa) / n, [fam, v, v2] = tipo.split(':'); x = xb;
      if (fam === 'f' || fam === 'x') {
        const [W, Ht] = FINESTRE[v], [lw, la, lb] = LUCE[v], porta = fam === 'x', sx = porta ? (o.w ?? 2.2) / 1.44 : (o.w ?? 1.1), alt = o.h ?? Ht * sx, sy = alt / Ht, yb = yp + (o.d ?? (porta ? 0 : 0.9));
        for (let i = 0; i < n; i++) {
          const cx = xa + (i + 0.5) * passo, xs = cx - W * sx, xd = cx + W * sx;
          buchi.push([xs, xd, yb, yb + alt]); ist('finestra:' + v, cx, yb, 0, sx, sy, 1, pietra, !porta);
          g.quad([xs, yb, -0.2], [xd, yb, -0.2], [xd, yb + alt, -0.2], [xs, yb + alt, -0.2], scura);
          const vt = o.vetro ?? (porta ? 'portone' : r() < (o.luce ?? 0.62) ? 'A' : 'S');
          if (vt === 'portone') at.quad([cx - lw * sx, yb, -0.15], [cx + lw * sx, yb, -0.15], [cx + lw * sx, yb + lb * sy, -0.15], [cx - lw * sx, yb + lb * sy, -0.15], BIANCO, REG.portone);
          else vetro(vt, cx, yb + la * sy, -0.15, 2 * lw * sx, (lb - la) * sy);
          if (o.par) striscia(cx - lw * sx, cx + lw * sx, yb + la * sy, 0.95, -0.07, o.par, 9, am);
          if (o.balc) balcone(xs - 0.1, xd + 0.1, yb, o.balc, o.tb);
        }
      } else if (fam === 'p') {
        const mg = o.mg ?? 0.35, X0 = xa + mg, X1 = xb - mg, p = (X1 - X0) / n, yb = yp + (o.d ?? 0), traf = v === 'traforo', kt = o.kt ?? 1, yt = yb + (o.h ?? y1 - yb - 0.8), ys = yt - (traf ? TRAFORO : TESTE[v]) * p * kt, fo = o.fondo ?? 0, D = fo || 0.2, ap = o.aperta || '';
        buchi.push([X0, X1, yb, yt]);
        // le spallette e la soglia; se la loggia è fonda (fondo), anche il soffitto, il muro in fondo e le sue porte
        if (!ap.includes('s')) g.quad([X0, yb, -D], [X0, yb, 0], [X0, yt, 0], [X0, yt, -D], scura, null, VX);
        if (!ap.includes('d')) g.quad([X1, yb, 0], [X1, yb, -D], [X1, yt, -D], [X1, yt, 0], scura, null, VXn);
        g.quad([X0, yb, 0], [X1, yb, 0], [X1, yb, -D], [X0, yb, -D], fo ? tinta('#a59c8b') : scura, null, SU);
        if (traf) for (let i = 0; i <= n; i++) ist('traforo:' + (v2 === 'ruotato' ? 'r' : 'n') + (i === 0 ? 's' : i === n ? 'd' : ''), X0 + i * p, ys, 0, p, p * kt, 1);
        else for (let i = 0; i < n; i++) ist('testa:' + v, X0 + (i + 0.5) * p, ys, 0, p, p * kt, 1);
        for (let i = 0; i <= n; i++) colonna(X0 + i * p, yb, -0.05, o.rc ?? 0.07 * p, ys - yb, o.colonna || 'gotica');
        if (fo) {
          g.quad([X0, yb, -fo], [X1, yb, -fo], [X1, yt, -fo], [X0, yt, -fo], tinta('#8a7f70')); g.quad([X0, yt, -fo], [X1, yt, -fo], [X1, yt, 0], [X0, yt, 0], tinta('#6a6258'), null, VYn);
          for (let i = 0; i < n; i++) vetro(o.vetro ?? 'A', X0 + (i + 0.5) * p, yb + 0.06, -fo + 0.03, p * 0.5, (yt - yb) * 0.66);
        } else { const vt = o.vetro ?? (r() < 0.7 ? 'A' : 'S'); for (let i = 0; i < n; i++) vetro(vt, X0 + (i + 0.5) * p, yb, -0.18, p, yt - yb); }
        if (o.par) striscia(X0, X1, yb, 0.96, -0.1, o.par);
      }
      // i tondi di marmo: al centro di ogni campata (tondi) o fra una campata e l'altra (fra)
      if (o.tondi) for (let i = 0; i < n; i++) tondo(xa + (i + 0.5) * passo, yp + (o.td ?? (y1 - yp) / 2), o.tw ?? 1.2, o.tondi[i % o.tondi.length]);
      if (o.fra) for (let i = 1; i < n; i++) tondo(xa + i * passo, yp + o.fra[2], o.fra[1], o.fra[0]);
      // l'ordine: colonne addossate sul loro piedistallo, o lesene, fra una campata e l'altra
      if (o.col) { const rr = o.col, yc = yp + (o.cb ?? 0); for (let i = 0; i <= n; i++) for (const bx of posti(xa + i * passo, rr, o.col2)) if (colonna(bx, yc, rr * 0.6, rr, sotto - yc, 'media') && o.cb) g.scatola(bx - rr * 1.45, bx + rr * 1.45, yp, yc, 0, rr * 2.05, pietra, 'RB'); }
      if (o.les) { const w = o.les; for (let i = 0; i <= n; i++) { const bx = lim(xa + i * passo, w / 2, L - w / 2), k = 'l' + bx.toFixed(2) + '|' + ip; if (gia.has(k)) continue; gia.add(k); g.scatola(bx - w / 2, bx + w / 2, yp, sotto, 0, 0.07, pietra, 'RBA'); g.scatola(bx - w / 2 - 0.05, bx + w / 2 + 0.05, sotto - 0.28, sotto, 0, 0.12, pietra, 'RA'); } }
    }
    // il muro coi suoi buchi
    buchi.sort((a, b) => a[0] - b[0]); let xx = 0;
    for (const b of buchi) { campo(xx, b[0], y0, y1, 0, fondo); campo(b[0], b[1], y0, b[2], 0, fondo); campo(b[0], b[1], Math.min(b[3], y1), y1, 0, fondo); xx = b[1]; }
    campo(xx, L, y0, y1, 0, fondo);
    if (fa) g.scatola(-0.04, L + 0.04, y1 - fa, y1, 0, fs, pietra, 'R');
    if (P.balcone && ip) { const [prof, tb, da = 0, a = 1] = P.balcone; balcone(0.12 + (L - 0.24) * da, 0.12 + (L - 0.24) * a, y0, prof, tb); }
    // lo zoccolo di pietra, verde d'alga dove bagna; si interrompe davanti ai portali e ai portici
    if (!ip) { const zt = sulAcqua ? S.zoccolo ?? 0.95 : 1.42, zc = tinta('#d3cec0'), alga = tinta('#5b6650'); let xz = -0.03;
      const pezzo = (xa, xb, top) => { if (xb - xa < 0.02 || top - base < 0.02) return; if (sulAcqua) { g.scatola(xa, xb, base, Math.min(top, 0.45), 0, 0.07, alga, 'RBA'); if (top > 0.45) g.scatola(xa, xb, 0.45, top, 0, 0.07, zc, 'RB'); } else g.scatola(xa, xb, base, top, 0, 0.07, zc, 'RB'); };
      for (const b of buchi) { if (b[2] >= zt) continue; pezzo(xz, b[0], zt); pezzo(b[0], b[1], b[2]); xz = b[1]; } pezzo(xz, L + 0.03, zt); }
    y0 = y1;
  });
  // il cornicione
  if (S.cornice === 'classica') { g.scatola(-0.04, L + 0.04, cima - 1.0, cima - 0.6, -st, 0.13, pietra, 'R'); g.scatola(-0.06, L + 0.06, cima - 0.6, cima - 0.34, -st, 0.3, pietra, 'R'); striscia(0, L, cima - 0.6, 0.26, 0.32, 'dentelli', 4.2, am); g.scatola(-0.1, L + 0.1, cima - 0.34, cima - 0.1, -st, 0.6, pietra, 'R'); g.scatola(-0.12, L + 0.12, cima - 0.1, cima + 0.08, -st, 0.72, pietra, 'R'); }
  else if (S.cornice !== 'nessuna') { g.scatola(-0.03, L + 0.03, cima - 0.34, cima - 0.14, -st, 0.14, pietra, 'R'); g.scatola(-0.05, L + 0.05, cima - 0.14, cima + 0.05, -st, 0.3, pietra, 'R'); }
  else g.scatola(-0.03, L + 0.03, cima - 0.2, cima + 0.02, -st, 0.12, pietra, 'R');
  if (S.merli) { const [tipo, passo, scala, da = 0, a = L] = S.merli, q = Math.floor((a - da) / passo); for (let i = 0; i < q; i++) ist('merlo:' + tipo, da + (a - da - (q - 1) * passo) / 2 + i * passo, cima + 0.04, -0.1, scala * (S.merliAlterni && i % 2 ? 0.8 : 1), scala * (S.merliAlterni && i % 2 ? 0.8 : 1), 1); }
  // i fianchi dello stacco, i cantonali
  if (st > 0.01) { const cf = (S.piani[0].fondo || S.fondo).fascia ? pietra : S.fondo.col; g.quad([0, base, -st], [0, base, 0], [0, cima, 0], [0, cima, -st], cf, null, VXn); g.quad([L, base, 0], [L, base, -st], [L, cima, -st], [L, cima, 0], cf, null, VX); }
  if (S.cantonali) { g.scatola(0, S.cantonali, base, sottoCornice, 0, 0.06, pietra, 'RBA'); g.scatola(L - S.cantonali, L, base, sottoCornice, 0, 0.06, pietra, 'RBA'); }
  // le paline davanti all'approdo: il palo, le fasce di colore, il pomolo
  if (sulAcqua && S.paline) { const [c1, c2] = S.paline.map(c => tinta(c)), cxp = L * (S.porta ?? 0.5);
    for (const dx of [-5.3, -2.4, 2.4, 5.3]) { const x = cxp + dx; if (x < 0.8 || x > L - 0.8) continue; const z = 1.9 + r() * 1.4, alto = 3.0 + r() * 1.0, rr = 0.1, passo = (alto - 1.1) / 4;
      gm.geo(GEO.palo, matPosto(x, -1.5, z, rr, alto + 1.5, rr), c1); for (let k = 0; k < 4; k++) gm.geo(GEO.palo, matPosto(x, 0.9 + k * passo, z, rr + 0.014, passo / 2, rr + 0.014), c2); gm.geo(GEO.punta, matPosto(x, alto, z, rr * 1.5, 0.3, rr * 1.5), tinta('#d9b65a')); } }
  if (S.dopo) S.dopo({ g, f, at, gm, am, ist, campo, striscia, vetro, tondo, balcone, colonna, L, cima, base, pietra, fondo: S.fondo, M, r });
}

// Le pelli: i palazzi famosi che restano solidi generici, con la facciata vera messa davanti al muro che guarda il canale.
// Dove il solido generico ha i suoi balconcini (a 4,6 e a 7,9 m) la facciata ha lì un balcone continuo che li nasconde.
function palazzi() {
  const bianco = { col: tinta('#e8e3d6') }, bugnato = { fascia: 'bugnato', col: tinta('#f2eee2') }, diamante = { fascia: 'diamante', col: tinta('#f2eee2') }, mattoni = { fascia: 'mattoni', col: tinta('#f6e9df') };
  const zona = (nome, x, z, raggio, lista) => { const Z = new Zona(nome, x, z, raggio, true); for (const S of lista) facciata(Z, S); return Z; };
  // gli obelischi di Palazzo Balbi
  const obelischi = K => { for (const x of [K.L * 0.27, K.L * 0.73]) { K.g.scatola(x - 0.45, x + 0.45, K.cima + 0.08, K.cima + 0.7, -0.75, 0.15, K.pietra, 'B'); K.g.geo(GEO.piramide, matPosto(x, K.cima + 0.7, -0.3, 0.42, 3.6, 0.42, Math.PI / 4), K.pietra); K.g.geo(GEO.palla, matPosto(x, K.cima + 4.45, -0.3, 0.2, 0.2, 0.2), K.pietra); } };
  // le due torricelle del Fontego, più alte del corpo, coi loro merli; una fila di tondi sotto i merli di mezzo
  const torri = K => {
    for (const [x0, x1] of [[0, 6.9], [K.L - 6.9, K.L]]) { K.g.scatola(x0, x1, K.cima - 0.02, K.cima + 2.3, -3.2, 0, K.fondo.col, 'B'); K.g.scatola(x0 - 0.04, x1 + 0.04, K.cima + 2.12, K.cima + 2.32, -3.24, 0.1, K.pietra, 'B');
      for (let k = 0; k < 6; k++) K.ist('merlo:punta', x0 + 0.6 + k * 1.14, K.cima + 2.32, -0.1, 1, 1, 1); K.tondo((x0 + x1) / 2, K.cima + 1.05, 1.3, 'patera'); }
    for (const x of [6.9, K.L - 6.9]) K.g.scatola(x - 0.16, x + 0.16, K.base, K.cima, 0, 0.09, K.pietra, 'RB');
    for (let k = 0; k < 8; k++) K.tondo(6.9 + (K.L - 13.8) * (k + 0.5) / 8, 17.5, 1.15, ['porfido', 'patera', 'serpentino', 'patera'][k % 4]);
  };
  const grataT = { w: 0.95, d: 1.5, vetro: 'grata' };
  return [
    zona('Palazzi della volta del canal', -888, -21, 95, [
      { nome: "Ca' Foscari", A: [-914.7, -73.5], B: [-914.3, -47.4], n: [1, 0], alto: 17.4, seme: 31, fondo: mattoni, cornice: 'gotica', cantonali: 0.4, paline: ['#1d3f7a', '#e9e4d6'], piani: [
        { su: 5.2, parti: [[7.4, 2, 'f:quadra', grataT], [11.3, 1, 'x:portaleOgiva', { w: 2.6, h: 4.3 }], [7.4, 2, 'f:quadra', grataT]] },
        { su: 9.7, parti: [[7.4, 2, 'f:ogiva', { w: 1.15, d: 0.85, h: 3.1 }], [11.3, 8, 'p:ogiva', { h: 3.7, par: 'parapetto' }], [7.4, 2, 'f:ogiva', { w: 1.15, d: 0.85, h: 3.1 }]] },
        { su: 14.5, fascia: [0.45, 0.14], parti: [[7.4, 2, 'f:ogiva', { w: 1.2, d: 0.85, h: 3.3 }], [11.3, 8, 'p:traforo', { h: 3.9, par: 'parapetto' }], [7.4, 2, 'f:ogiva', { w: 1.2, d: 0.85, h: 3.3 }]] },
        { su: 18.4, parti: [[7.4, 2, 'f:trilobo', { w: 1.05, d: 0.8, h: 2.6 }], [11.3, 8, 'p:trilobo', { d: 0.9, h: 2.6, kt: 0.75 }], [7.4, 2, 'f:trilobo', { w: 1.05, d: 0.8, h: 2.6 }]] }] },
      { nome: 'Palazzo Balbi', A: [-876.9, -109.4], B: [-898.5, -94.4], n: [0.57, 0.82], alto: 18.4, seme: 33, fondo: bianco, cornice: 'classica', paline: ['#1d5a3a', '#e9e4d6'], dopo: obelischi, piani: [
        { su: 4.6, fondo: bugnato, fascia: [0.3, 0.2], parti: [[8.6, 2, 'f:rett', { w: 1.1, d: 1.3, h: 2.1, vetro: 'grata' }], [9.1, 3, 'x:portale', { w: 1.8, h: 3.6 }], [8.6, 2, 'f:rett', { w: 1.1, d: 1.3, h: 2.1, vetro: 'grata' }]] },
        { su: 7.9, fascia: [0.28, 0.2], balcone: [0.85, 'balaustra'], parti: [[26.3, 7, 'f:rett', { w: 1.2, d: 0.06, h: 2.5 }]] },
        { su: 13.6, fascia: [0.6, 0.5], balcone: [0.85, 'balaustra'], parti: [[8.6, 2, 'f:timpano', { w: 1.3, d: 0.06, h: 3.8, les: 0.5 }], [9.1, 3, 'f:tondo', { w: 1.5, d: 0.06, h: 4.3, col: 0.25, cb: 1.06 }], [8.6, 2, 'f:timpano', { w: 1.3, d: 0.06, h: 3.8, les: 0.5 }]] },
        { su: 19.4, parti: [[8.6, 2, 'f:curvo', { w: 1.25, d: 0.9, h: 3.2, les: 0.5 }], [9.1, 3, 'f:tondo', { w: 1.4, d: 0.5, h: 3.5, les: 0.5 }], [8.6, 2, 'f:curvo', { w: 1.25, d: 0.9, h: 3.2, les: 0.5 }]] }] },
      { nome: "Ca' Rezzonico", A: [-901.5, 36], B: [-898.9, 61.2], n: [1, 0], alto: 16.8, seme: 32, fondo: bianco, cornice: 'classica', paline: ['#7a1d1d', '#e9e4d6'], piani: [
        { su: 4.6, fondo: bugnato, fascia: [0.3, 0.2], parti: [[7.6, 2, 'f:rett', { w: 1.2, d: 1.3, h: 2.2, vetro: 'grata' }], [10.1, 3, 'x:portale', { w: 1.9, h: 3.7 }], [7.6, 2, 'f:rett', { w: 1.2, d: 1.3, h: 2.2, vetro: 'grata' }]] },
        { su: 10.6, fascia: [0.7, 0.62], balcone: [0.85, 'balaustra'], parti: [[25.3, 7, 'f:tondo', { w: 1.5, d: 0.06, h: 4.1, col: 0.29, cb: 1.06 }]] },
        { su: 15.6, fascia: [0.6, 0.58], parti: [[25.3, 7, 'f:tondo', { w: 1.45, d: 0.06, h: 3.7, col: 0.27, cb: 1.0, par: 'balaustra' }]] },
        { su: 17.8, parti: [[25.3, 7, 'f:ovale', { w: 1.25, d: 0.12, h: 1.0 }]] }] },
      { nome: 'Palazzo Grassi', A: [-845.7, 44.4], B: [-852.9, 11.2], n: [-0.98, 0.21], alto: 17.1, seme: 34, fondo: { col: tinta('#efebe0') }, cornice: 'classica', paline: ['#1d3f7a', '#d9b65a'], piani: [
        { su: 5.4, fondo: bugnato, fascia: [0.32, 0.2], parti: [[11.5, 3, 'f:rett', { w: 1.2, d: 1.5, h: 2.3, vetro: 'grata' }], [11, 3, 'x:portale', { w: 2.0, h: 4.2 }], [11.5, 3, 'f:rett', { w: 1.2, d: 1.5, h: 2.3, vetro: 'grata' }]] },
        { su: 10.7, fascia: [0.3, 0.2], balcone: [0.7, 'balaustra', 0.345, 0.655], parti: [[11.5, 3, 'f:timpano', { w: 1.3, d: 0.9, h: 3.4, les: 0.5 }], [11, 3, 'f:curvo', { w: 1.35, d: 0.06, h: 4.2, les: 0.5 }], [11.5, 3, 'f:timpano', { w: 1.3, d: 0.9, h: 3.4, les: 0.5 }]] },
        { su: 15.0, fascia: [0.26, 0.16], parti: [[34, 9, 'f:rett', { w: 1.25, d: 0.9, h: 2.7, les: 0.5 }]] },
        { su: 18.1, parti: [[34, 9, 'f:quadra', { w: 1.15, d: 0.45, h: 1.3 }]] }] },
    ]),
    zona("Palazzi dell'Accademia", -595, 290, 125, [
      { nome: 'Palazzo Cavalli-Franchetti', A: [-687.6, 258.4], B: [-708.2, 248.7], n: [-0.42, 0.91], alto: 20.7, stacco: 0.35, seme: 35, fondo: mattoni, cornice: 'gotica', cantonali: 0.4, paline: ['#7a1d1d', '#d9b65a'], piani: [
        { su: 5.6, parti: [[6.4, 2, 'f:ogiva', { w: 0.9, d: 1.6, h: 2.5, vetro: 'grata' }], [10, 1, 'x:portaleOgiva', { w: 2.5, h: 4.4 }], [6.4, 2, 'f:ogiva', { w: 0.9, d: 1.6, h: 2.5, vetro: 'grata' }]] },
        { su: 11.0, fascia: [0.3, 0.14], parti: [[6.4, 1, 'f:ogiva', { w: 1.4, d: 0.06, h: 4.3, balc: 0.6, tb: 'parapetto' }], [10, 5, 'p:traforo', { h: 4.7, par: 'parapetto' }], [6.4, 1, 'f:ogiva', { w: 1.4, d: 0.06, h: 4.3, balc: 0.6, tb: 'parapetto' }]] },
        { su: 16.4, fascia: [0.3, 0.14], parti: [[6.4, 1, 'f:ogiva', { w: 1.4, d: 0.06, h: 4.3, balc: 0.6, tb: 'parapetto' }], [10, 5, 'p:traforo:ruotato', { h: 4.7, par: 'parapetto' }], [6.4, 1, 'f:ogiva', { w: 1.4, d: 0.06, h: 4.3, balc: 0.6, tb: 'parapetto' }]] },
        { su: 21.7, parti: [[6.4, 2, 'f:trilobo', { w: 1.0, d: 0.9, h: 2.8 }], [10, 5, 'p:trilobo', { d: 0.9, h: 3.2, kt: 0.8 }], [6.4, 2, 'f:trilobo', { w: 1.0, d: 0.9, h: 2.8 }]] }] },
      { nome: "Palazzo Corner della Ca' Granda", A: [-508.6, 276.4], B: [-540.7, 275.8], n: [0, 1], alto: 17, seme: 36, fondo: bianco, cornice: 'classica', paline: ['#1d3f7a', '#e9e4d6'], piani: [
        { su: 6.4, fondo: bugnato, fascia: [0.5, 0.4], parti: [[10.5, 2, 'f:timpano', { w: 1.2, d: 1.5, h: 2.7, vetro: 'grata' }], [11.1, 3, 'x:portale', { w: 2.3, h: 4.9 }], [10.5, 2, 'f:timpano', { w: 1.2, d: 1.5, h: 2.7, vetro: 'grata' }]] },
        { su: 12.2, fascia: [0.7, 0.6], balcone: [0.8, 'balaustra'], parti: [[32.1, 7, 'f:tondo', { w: 1.6, d: 0.06, h: 4.1, col: 0.26, col2: true, cb: 1.06 }]] },
        { su: 18, parti: [[32.1, 7, 'f:tondo', { w: 1.6, d: 0.06, h: 3.7, col: 0.25, col2: true, cb: 1.0, par: 'balaustra' }]] }] },
      { nome: "Ca' Dario", A: [-496, 341.5], B: [-485.4, 340.4], n: [-0.1, -0.99], alto: 14.5, seme: 37, fondo: { atl: 'marmi', col: tinta('#fbf6ea'), passo: 4 }, cornice: 'gotica', cantonali: 0.3, paline: ['#7a1d1d', '#e9e4d6'], porta: 0.22, piani: [
        { su: 4.6, parti: [[4.2, 1, 'x:portale', { w: 1.5, h: 3.3 }], [6.5, 2, 'f:tondo', { w: 0.85, d: 1.2, h: 2.3, vetro: 'grata' }]] },
        { su: 7.9, fascia: [0.22, 0.12], balcone: [0.85, 'parapetto'], parti: [[5.6, 4, 'p:tondo', { mg: 0.4, h: 2.75 }], [2.3, 1, 'v', { tondi: ['porfido'], tw: 1.5, td: 1.5 }], [2.8, 1, 'f:tondo', { w: 0.95, d: 0.06, h: 2.6 }]] },
        { su: 11.4, fascia: [0.22, 0.12], balcone: [0.85, 'parapetto'], parti: [[5.6, 4, 'p:tondo', { mg: 0.4, h: 2.8 }], [2.3, 1, 'v', { tondi: ['serpentino'], tw: 1.5, td: 1.6 }], [2.8, 1, 'f:tondo', { w: 0.95, d: 0.06, h: 2.7 }]] },
        { su: 15.5, parti: [[5.6, 4, 'p:tondo', { mg: 0.4, h: 2.9, par: 'parapetto' }], [2.3, 1, 'v', { tondi: ['giallo'], tw: 1.5, td: 1.6 }], [2.8, 1, 'f:tondo', { w: 0.95, d: 0.9, h: 2.4 }]] }] },
    ]),
    zona('Palazzi di San Stae', -645, -870, 150, [
      { nome: "Ca' Pesaro", A: [-535.5, -809.2], B: [-515, -791.3], n: [0.66, -0.75], alto: 11.9, seme: 38, fondo: bianco, cornice: 'classica', paline: ['#1d3f7a', '#e9e4d6'], piani: [
        { su: 6.2, fondo: diamante, fascia: [0.6, 0.5], parti: [[8.1, 2, 'f:rett', { w: 1.25, d: 2.0, h: 2.5 }], [11, 2, 'x:portale', { w: 2.3, h: 4.6 }], [8.1, 2, 'f:rett', { w: 1.25, d: 2.0, h: 2.5 }]] },
        { su: 12.9, balcone: [0.8, 'balaustra'], parti: [[27.2, 7, 'f:tondo', { w: 1.7, d: 0.06, h: 4.4, col: 0.32, cb: 1.06 }]] }] },
      { nome: 'Fontego dei Turchi', A: [-782.7, -906.3], B: [-741.6, -895.6], n: [0.25, -0.97], alto: 18.1, seme: 39, fondo: { col: tinta('#e2ddd0') }, cornice: 'nessuna', merli: ['punta', 1.05, 1.0, 7.1, 35.4], paline: ['#7a1d1d', '#e9e4d6'], dopo: torri, piani: [
        { su: 6.6, fascia: [0.3, 0.14], parti: [[6.9, 3, 'p:stilo', { mg: 1.0, d: 1.8, h: 3.2, vetro: 'S' }], [28.7, 10, 'p:stilo', { mg: 0.3, d: 0.05, h: 5.3, colonna: 'media', rc: 0.2, vetro: 'buio' }], [6.9, 3, 'p:stilo', { mg: 1.0, d: 1.8, h: 3.2, vetro: 'S' }]] },
        { su: 12.0, fascia: [0.3, 0.14], parti: [[6.9, 3, 'p:stilo', { mg: 1.0, d: 0.9, h: 3.3 }], [28.7, 18, 'p:stilo', { mg: 0.3, h: 3.9, par: 'parapetto' }], [6.9, 3, 'p:stilo', { mg: 1.0, d: 0.9, h: 3.3 }]] },
        { su: 19.1, parti: [[6.9, 3, 'p:stilo', { mg: 1.0, d: 1.0, h: 3.2 }], [28.7, 9, 'f:bizantina', { w: 1.0, d: 1.3, h: 2.6, fra: ['patera', 1.0, 2.5] }], [6.9, 3, 'p:stilo', { mg: 1.0, d: 1.0, h: 3.2 }]] }] },
      { nome: "Ca' Vendramin Calergi", A: [-675.2, -935], B: [-701.7, -943], n: [-0.29, 0.96], alto: 15.8, seme: 40, fondo: bianco, cornice: 'classica', paline: ['#7a1d1d', '#d9b65a'], piani: [
        { su: 5.6, fascia: [0.55, 0.5], parti: [[10.6, 2, 'f:bifora', { w: 1.0, d: 1.2, h: 3.5, les: 0.5 }], [6.5, 1, 'x:portale', { w: 2.2, h: 4.3 }], [10.6, 2, 'f:bifora', { w: 1.0, d: 1.2, h: 3.5, les: 0.5 }]] },
        { su: 11.2, fascia: [0.6, 0.6], balcone: [0.8, 'balaustra'], parti: [[27.7, 5, 'f:bifora', { w: 1.06, d: 0.06, h: 4.3, col: 0.26, col2: true, cb: 1.06 }]] },
        { su: 16.8, parti: [[27.7, 5, 'f:bifora', { w: 1.06, d: 0.06, h: 4.0, col: 0.25, col2: true, cb: 1.0, par: 'balaustra' }]] }] },
    ]),
    zona('Palazzi della riva del Carbon', -385, -272, 65, [
      { nome: 'Palazzo Grimani', A: [-445.4, -243.9], B: [-419.3, -257.3], n: [-0.46, -0.89], alto: 18.1, stacco: 0.3, seme: 41, fondo: { col: tinta('#ece8dc') }, cornice: 'classica', paline: ['#1d3f7a', '#e9e4d6'], piani: [
        { su: 4.6, fascia: [0.4, 0.3], parti: [[9.6, 2, 'f:rett', { w: 1.3, d: 1.2, h: 2.4, vetro: 'grata', les: 0.7 }], [10.1, 3, 'x:portale', { w: 2.2, h: 3.8 }], [9.6, 2, 'f:rett', { w: 1.3, d: 1.2, h: 2.4, vetro: 'grata', les: 0.7 }]] },
        { su: 7.9, fascia: [0.3, 0.3], balcone: [0.85, 'balaustra'], parti: [[29.3, 7, 'f:rett', { w: 1.5, d: 0.06, h: 2.6, les: 0.7 }]] },
        { su: 13.6, fascia: [0.75, 0.7], balcone: [0.85, 'balaustra'], parti: [[29.3, 7, 'f:tondo', { w: 1.75, d: 0.06, h: 4.3, col: 0.33, cb: 1.06 }]] },
        { su: 19.1, parti: [[29.3, 7, 'f:tondo', { w: 1.75, d: 0.06, h: 3.8, col: 0.31, cb: 1.0, par: 'balaustra' }]] }] },
      { nome: "Ca' Farsetti", A: [-377, -270.3], B: [-357.4, -282], n: [-0.51, -0.86], alto: 19.5, riva: 4.8, seme: 43, fondo: { col: tinta('#ebe5d6') }, cornice: 'classica', piani: [
        { su: 5.6, fascia: [0.28, 0.14], parti: [[6, 2, 'f:bizantina', { w: 1.0, d: 0.5, h: 3.1 }], [10.8, 5, 'p:stilo', { mg: 0.2, d: 0.02, h: 4.0, kt: 0.85, colonna: 'media', rc: 0.16, vetro: 'buio' }], [6, 2, 'f:bizantina', { w: 1.0, d: 0.5, h: 3.1 }]] },
        { su: 10.4, fascia: [0.3, 0.14], parti: [[22.8, 15, 'p:stilo', { mg: 0.45, h: 3.7, kt: 0.9, par: 'parapetto' }]] },
        { su: 15.2, fascia: [0.24, 0.12], parti: [[22.8, 7, 'f:tondo', { w: 1.1, d: 0.9, h: 3.0 }]] },
        { su: 20.5, parti: [[22.8, 7, 'f:rett', { w: 1.1, d: 0.9, h: 2.4 }]] }] },
      { nome: "Ca' Loredan", A: [-355.1, -284.5], B: [-337.2, -294.1], n: [-0.47, -0.88], alto: 14.8, riva: 2.6, seme: 42, fondo: { col: tinta('#e6dcc6') }, cornice: 'gotica', piani: [
        { su: 4.6, fascia: [0.25, 0.14], parti: [[5.2, 2, 'f:bizantina', { w: 0.95, d: 0.45, h: 2.7 }], [9.9, 5, 'p:stilo', { mg: 0.2, d: 0.02, h: 3.2, kt: 0.8, colonna: 'media', rc: 0.15, vetro: 'buio' }], [5.2, 2, 'f:bizantina', { w: 0.95, d: 0.45, h: 2.7 }]] },
        { su: 7.9, fascia: [0.3, 0.14], balcone: [0.85, 'parapetto'], parti: [[20.3, 13, 'p:stilo', { mg: 0.45, h: 2.8, kt: 0.85 }]] },
        { su: 11.9, fascia: [0.22, 0.12], balcone: [0.85, 'balaustra'], parti: [[20.3, 7, 'f:tondo', { w: 1.05, d: 0.06, h: 3.0 }]] },
        { su: 15.8, parti: [[20.3, 7, 'f:rett', { w: 1.0, d: 0.9, h: 2.0 }]] }] },
    ]),
    zona('Palazzo Labia', -1002, -1008, 22, [
      { nome: 'Palazzo Labia', A: [-1007.1, -1022.3], B: [-996.6, -994], n: [0.94, -0.35], alto: 18.9, riva: 2.8, seme: 44, fondo: bianco, cornice: 'classica', piani: [
        { su: 4.6, fondo: bugnato, fascia: [0.3, 0.2], parti: [[10.6, 3, 'f:rett', { w: 1.1, d: 0.6, h: 2.1, vetro: 'grata' }], [9, 1, 'x:portale', { w: 2.2, h: 3.2 }], [10.6, 3, 'f:rett', { w: 1.1, d: 0.6, h: 2.1, vetro: 'grata' }]] },
        { su: 7.9, fascia: [0.3, 0.2], balcone: [0.85, 'balaustra'], parti: [[30.2, 9, 'f:tondo', { w: 1.15, d: 0.06, h: 2.75, les: 0.55 }]] },
        { su: 13.8, fascia: [0.7, 0.58], balcone: [0.85, 'balaustra'], parti: [[30.2, 9, 'f:tondo', { w: 1.35, d: 0.06, h: 4.3, col: 0.25, cb: 1.06 }]] },
        { su: 19.9, parti: [[30.2, 9, 'f:tondo', { w: 1.3, d: 0.06, h: 3.7, col: 0.24, cb: 1.0, par: 'balaustra' }]] }] },
    ]),
  ];
}

// La Ca' d'Oro: la facciata gotica sul canale (il portico d'acqua, le due logge traforate, l'ala piena coi marmi, i merli a giglio)
// e dietro il corpo semplice, sulla pianta vera.
function caDoro() {
  const Z = new Zona("Ca' d'Oro", -358, -767, 34), r = caso(13), g = Z.mucchio('grana'), va = Z.mucchio('vetroA'), vs = Z.mucchio('vetroS');
  const pianta = [[-339.3, -775.9], [-342.6, -770.8], [-349.9, -775.9], [-352.9, -771.5], [-355.9, -767], [-348.4, -761.8], [-353.8, -753.5], [-358.4, -745.5], [-377.4, -757.8], [-357.2, -787.1]], TOP = 17.3, muro = tinta('#d9b79c');
  let area = 0; pianta.forEach((a, i) => { const b = pianta[(i + 1) % pianta.length]; area += a[0] * b[1] - b[0] * a[1]; }); const verso = area > 0 ? 1 : -1;
  pianta.forEach((a, i) => {
    // il lato sul canale è la facciata
    if (i === 7) return;
    const b = pianta[(i + 1) % pianta.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), fx = (b[1] - a[1]) / l * verso, fz = -(b[0] - a[0]) / l * verso, fuori = new THREE.Vector3(fx, 0, fz);
    g.quad([a[0], 0.9, a[1]], [b[0], 0.9, b[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]], muro, null, fuori);
    g.quad([a[0] + fx * 0.05, 0.9, a[1] + fz * 0.05], [b[0] + fx * 0.05, 0.9, b[1] + fz * 0.05], [b[0] + fx * 0.05, 1.7, b[1] + fz * 0.05], [a[0] + fx * 0.05, 1.7, a[1] + fz * 0.05], tinta('#d3cec0'), null, fuori);
    // le finestre dei fianchi: semplici vetri nel muro
    if (l > 7) { const q = Math.floor(l / 3.3); for (const [y, h] of [[2.7, 1.9], [7.3, 2.6], [12.6, 2.4]]) for (let k = 0; k < q; k++) { const t = (k + 0.5) / q, luce = r() < 0.5; quadro(luce ? va : vs, a[0] + (b[0] - a[0]) * t + fx * 0.04, y, a[1] + (b[1] - a[1]) * t + fz * 0.04, fx, fz, 1.05, h, REG[luce ? 'vetroA' : 'vetroS']); } }
  });
  g.triangoli(pianta.map(q => [q[0], TOP - 0.04, q[1]]), THREE.ShapeUtils.triangulateShape(pianta.map(q => new THREE.Vector2(q[0], q[1])), []), [0, 1, 0], tinta('#b9694b'));
  const gotica = { w: 1.25, d: 0.06, h: 3.6, balc: 0.55, tb: 'parapetto' }, portico = { mg: 0, d: 0.05, h: 5.0, fondo: 3.4, rc: 0.17, vetro: 'S' };
  facciata(Z, { nome: "Ca' d'Oro", A: [-358.4, -745.5], B: [-377.4, -757.8], n: [-0.54, 0.84], alto: 16.3, stacco: 0, seme: 13, fondo: { atl: 'marmi', col: tinta('#fffaf0'), passo: 4 }, cornice: 'gotica', cantonali: 0.3, merli: ['giglio', 0.94, 1.4], merliAlterni: true, paline: ['#7a1d1d', '#e9e4d6'], porta: 0.33,
    piani: [
      { su: 6.1, fascia: [0.26, 0.14], parti: [[0.5, 1, 'v'], [4.7, 2, 'p:ogiva', { ...portico, kt: 1.224, aperta: 'd' }], [4.4, 1, 'p:tondo', { ...portico, aperta: 'sd' }], [4.7, 2, 'p:ogiva', { ...portico, kt: 1.224, aperta: 's' }], [8.3, 2, 'f:quadra', { w: 1.0, d: 2.4, vetro: 'grata' }]] },
      { su: 11.5, fascia: [0.26, 0.14], parti: [[0.5, 1, 'v'], [13.8, 6, 'p:traforo', { mg: 0.05, h: 4.6, fondo: 2.6, par: 'parapetto', rc: 0.13 }], [8.3, 2, 'f:ogiva', gotica]] },
      { su: 17.3, parti: [[0.5, 1, 'v'], [13.8, 6, 'p:traforo:ruotato', { mg: 0.05, h: 4.2, fondo: 2.6, par: 'parapetto', rc: 0.12 }], [8.3, 2, 'f:ogiva', { ...gotica, w: 1.2, h: 3.4 }]] }],
    // i riquadri e i tondi di marmo colorato dell'ala e della fascia sotto i merli
    dopo: K => { for (const [x, y, d, nome] of [[18.45, 8.0, 1.05, 'rosso'], [18.45, 13.3, 1.05, 'verde'], [18.45, 3.6, 1.2, 'bigio'], [15.0, 16.3, 0.8, 'porfido'], [18.45, 16.3, 0.8, 'serpentino'], [21.9, 16.3, 0.8, 'porfido'], [3.0, 16.3, 0.8, 'serpentino'], [7.4, 16.3, 0.8, 'porfido'], [11.8, 16.3, 0.8, 'serpentino']]) K.tondo(x, y, d, nome); } });
  return Z;
}

// San Simeon Piccolo: la scalinata e il pronao corinzio col timpano, la rotonda, il tamburo, l'alta cupola di rame verde con la
// lanterna, il presbiterio con la cupoletta e i due campaniletti. I muri seguono la pianta vera; la scalinata sta dentro la pianta.
function sanSimeon() {
  const Z = new Zona('San Simeon Piccolo', -1257, -703, 34);
  const pianta = [[-1246.2, -705.6], [-1247, -705], [-1246.8, -704.1], [-1246.7, -701.9], [-1246.8, -701.3], [-1247.1, -700.6], [-1245.9, -699.2], [-1245.2, -699.3], [-1244.6, -699.2], [-1243.4, -698.7], [-1242.4, -697.8], [-1242, -697.2], [-1241.7, -696.1], [-1241.8, -694.9], [-1242, -694.2], [-1240.2, -692], [-1247.1, -686.1], [-1245.8, -684.5], [-1248.3, -682.4], [-1250.4, -685], [-1249.8, -685.5], [-1250.8, -686.8], [-1251.9, -686.6], [-1252.7, -686.8], [-1253.4, -687.1], [-1254.1, -687.7], [-1254.8, -688.8], [-1255.2, -689.9], [-1255.2, -690.9], [-1255, -691.4], [-1256.2, -692.9], [-1258.5, -692.8], [-1259.4, -693], [-1261.6, -694], [-1263.6, -695.4], [-1265.1, -696.9], [-1266, -698.7], [-1266.4, -700.1], [-1266.7, -701.7], [-1266.8, -703.1], [-1266.4, -705], [-1268, -706.8], [-1268.2, -706.6], [-1268.7, -707.1], [-1268.9, -706.9], [-1269.2, -707.3], [-1269.5, -707.1], [-1272.3, -710.5], [-1272.1, -710.6], [-1272.5, -711.1], [-1272.3, -711.3], [-1272.9, -712], [-1263.4, -720.2], [-1262.9, -719.6], [-1262.7, -719.8], [-1262.2, -719.2], [-1262, -719.4], [-1259.1, -716.1], [-1259.3, -715.9], [-1259, -715.6], [-1259.3, -715.4], [-1258.8, -714.8], [-1259.3, -714.3], [-1257.6, -712.3], [-1255.5, -712.3], [-1254.6, -712.2], [-1253.1, -711.7], [-1252.3, -712.4], [-1251.4, -712.1], [-1250.5, -711.6], [-1249.6, -711], [-1248.8, -710.3], [-1247.4, -708.5], [-1246.9, -707.5]];
  // il riferimento della chiesa: l'origine a metà del fronte, x verso destra per chi la guarda dal canale, z verso il canale
  const O = [-1268.15, -716.1], lu = Math.hypot(9.5, 8.2), ux = -9.5 / lu, uz = 8.2 / lu, nx = -uz, nz = ux, M = new THREE.Matrix4().set(ux, 0, nx, O[0], 0, 1, 0, 0, uz, 0, nz, O[1], 0, 0, 0, 1);
  const P = pianta.map(p => [(p[0] - O[0]) * ux + (p[1] - O[1]) * uz, (p[0] - O[0]) * nx + (p[1] - O[1]) * nz]);
  const g = Z.mucchio('grana').dentro(M), gm = Z.mucchio('grana', true).dentro(M), at = Z.mucchio('atl').dentro(M), rame = Z.mucchio('rame').dentro(M), vs = Z.mucchio('vetroS').dentro(M), oro = Z.mucchio('oro').dentro(M);
  const istria = tinta('#ebe6d9'), intonaco = tinta('#e0dacb'), piombo = tinta('#8f9692'), CR = -17.9, PAV = 3.85, FR = fascia('rame'), tornito = (profilo, lati) => new THREE.LatheGeometry(profilo.map(p => new THREE.Vector2(p[0], p[1])), lati);
  let area = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }); const verso = area > 0 ? 1 : -1;
  // i muri sulla pianta: le guance della scalinata e il podio, le ante del pronao, la rotonda, il presbiterio
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) return;
    const zm = (a[1] + b[1]) / 2, fx = (b[1] - a[1]) / l * verso, fz = -(b[0] - a[0]) / l * verso, fuori = new THREE.Vector3(fx, 0, fz), rotonda = zm <= -7.2 && zm > -25.45;
    const top = p => zm > -5.95 ? lim(1 - p[1] / 3.25 * (PAV - 1), 1, PAV) + 0.12 : zm > -7.2 ? 12.75 : zm > -9.9 ? 14.5 : rotonda ? 14.2 : 12.6;
    g.quad([a[0], 0.9, a[1]], [b[0], 0.9, b[1]], [b[0], top(b), b[1]], [a[0], top(a), a[1]], zm > -7.2 ? istria : intonaco, null, fuori);
    if (zm <= -7.2) g.quad([a[0] + fx * 0.06, 0.9, a[1] + fz * 0.06], [b[0] + fx * 0.06, 0.9, b[1] + fz * 0.06], [b[0] + fx * 0.06, 2.1, b[1] + fz * 0.06], [a[0] + fx * 0.06, 2.1, a[1] + fz * 0.06], tinta('#d3cec0'), null, fuori);
    // le finestre della rotonda e del presbiterio, una per ogni tratto di muro abbastanza lungo
    if (zm <= -9.9 && l >= 1.9 && l < 4) { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; Z.metti('finestra:tondo', new THREE.Matrix4().multiplyMatrices(M, matMuro(mx, 6.6, mz, fx, fz, 1.0, 1.25)), istria, true); quadro(vs, mx + fx * 0.02, 6.7, mz + fz * 0.02, fx, fz, 1.02, 2.7, REG.vetroS); }
  });
  // dove la rotonda supera il pronao e il presbiterio, il suo muro si chiude
  g.quad([P[63][0], 12.6, P[63][1]], [P[40][0], 12.6, P[40][1]], [P[40][0], 14.2, P[40][1]], [P[63][0], 14.2, P[63][1]], intonaco, null, new THREE.Vector3(0, 0, 1));
  g.quad([P[30][0], 12.5, P[30][1]], [P[5][0], 12.5, P[5][1]], [P[5][0], 14.2, P[5][1]], [P[30][0], 14.2, P[30][1]], intonaco, null, new THREE.Vector3(0, 0, -1));
  // la scalinata: tredici gradini larghi quanto il fronte
  const NS = 13, alz = (PAV - 1) / NS, ped = 3.25 / NS;
  for (let k = 0; k < NS; k++) { const z0 = -k * ped, z1 = -(k + 1) * ped, y = 1 + (k + 1) * alz, w = z1 > -0.86 ? 6.3 : z1 > -1.51 ? 6.55 : 6.85;
    g.quad([-w, y - alz, z0], [w, y - alz, z0], [w, y, z0], [-w, y, z0], tinta('#e3ded0', 0.86 + (k % 2) * 0.1)); g.quad([-w, y, z0], [w, y, z0], [w, y, z1], [-w, y, z1], tinta('#d6d1c3', 0.95 + (k % 2) * 0.05));
    // l'ombra sotto il filo di ogni pedata: dal basso, senza, la scalinata sembrerebbe un muro
    g.quad([-w, y - 0.055, z0 + 0.006], [w, y - 0.055, z0 + 0.006], [w, y, z0 + 0.006], [-w, y, z0 + 0.006], tinta('#f1ede2')); g.quad([-w, y - alz, z0 + 0.006], [w, y - alz, z0 + 0.006], [w, y - alz + 0.05, z0 + 0.006], [-w, y - alz + 0.05, z0 + 0.006], tinta('#8d897e')); }
  // il pavimento del pronao, il muro di fondo col portale e le due nicchie
  g.quad([-6.9, PAV, -3.25], [6.9, PAV, -3.25], [6.9, PAV, -7.14], [-6.9, PAV, -7.14], tinta('#cfcabc'));
  g.quad([-6.2, PAV, -7.14], [6.2, PAV, -7.14], [6.2, 12.75, -7.14], [-6.2, 12.75, -7.14], istria);
  at.quad([-1.3, PAV, -7.1], [1.3, PAV, -7.1], [1.3, PAV + 5.3, -7.1], [-1.3, PAV + 5.3, -7.1], BIANCO, REG.portone);
  g.scatola(-1.75, -1.3, PAV, PAV + 5.6, -7.14, -6.98, istria, 'RB'); g.scatola(1.3, 1.75, PAV, PAV + 5.6, -7.14, -6.98, istria, 'RB'); g.scatola(-1.95, 1.95, PAV + 5.3, PAV + 5.9, -7.14, -6.9, istria, 'R');
  g.triangoli([[-1.95, PAV + 5.9, -6.92], [1.95, PAV + 5.9, -6.92], [0, PAV + 6.9, -6.92]], [[0, 1, 2]], [0, 0, 1], istria);
  for (const x of [-4.0, 4.0]) { Z.metti('finestra:tondo', new THREE.Matrix4().multiplyMatrices(M, matPosto(x, PAV + 1.2, -7.14, 1.3, 1.5, 1)), istria); vs.quad([x - 0.7, PAV + 1.3, -7.12], [x + 0.7, PAV + 1.3, -7.12], [x + 0.7, PAV + 4.6, -7.12], [x - 0.7, PAV + 4.6, -7.12], BIANCO, REG.buio); }
  // le quattro colonne corinzie del fronte; dietro, le ante del muro
  for (const [x, z] of [[-5.85, -4.1], [-1.95, -4.1], [1.95, -4.1], [5.85, -4.1]]) { Z.metti('colonna:classica', new THREE.Matrix4().multiplyMatrices(M, matPosto(x, PAV, z, 0.6, 12.75 - PAV, 0.6)), istria); g.scatola(x - 0.85, x + 0.85, 12.55, 12.75, z - 0.85, z + 0.85, istria, 'A'); }
  // la trabeazione, il timpano col rilievo, le due falde di rame fino al tamburo
  g.scatola(-6.65, 6.65, 12.75, 14.05, -7.3, -3.25, istria, 'R'); g.scatola(-7.0, 7.0, 14.05, 14.32, -7.3, -2.9, istria, 'R');
  { const R = REG.dentelli; for (let k = 0; k < 3; k++) at.quad([-6.6 + k * 4.4, 13.7, -3.23], [-2.2 + k * 4.4, 13.7, -3.23], [-2.2 + k * 4.4, 13.98, -3.23], [-6.6 + k * 4.4, 13.98, -3.23], BIANCO, R); }
  { const R = REG.rilievo; g.triangoli([[-7.0, 14.32, -3.2], [7.0, 14.32, -3.2], [0, 17.3, -3.2]], [[0, 1, 2]], [0, 0, 1], istria); at.triangoli([[-5.9, 14.45, -3.17], [5.9, 14.45, -3.17], [0, 16.95, -3.17]], [[0, 1, 2]], [0, 0, 1], BIANCO, [[R[0], R[1]], [R[2], R[1]], [(R[0] + R[2]) / 2, R[3]]]); }
  g.barra([-7.1, 14.38, -3.08], [0, 17.42, -3.08], 0.5, 0.26, istria); g.barra([7.1, 14.38, -3.08], [0, 17.42, -3.08], 0.5, 0.26, istria);
  rame.quad([-7.1, 14.42, -2.85], [-7.1, 14.42, -9.9], [0, 17.46, -9.9], [0, 17.46, -2.85], BIANCO, [0, FR[0], 0.44, FR[1]], new THREE.Vector3(-3, 7, 0)); rame.quad([7.1, 14.42, -2.85], [7.1, 14.42, -9.9], [0, 17.46, -9.9], [0, 17.46, -2.85], BIANCO, [0, FR[0], 0.44, FR[1]], new THREE.Vector3(3, 7, 0));
  // Le cupole (attrezzi comuni: cupola.js). F2 = 2 sui computer, 1 sul telefono; «asse» posa un pezzo tornito attorno a un asse verticale
  const F2 = CU.FINE, NSP = F2 > 1 ? 64 : 48, NL = 12 * F2, UG = [0, 0, 0.3, 0.3], asse = (m, geo, col = BIANCO, uv = null, x = 0, z = CR, giro = 0) => { m.geo(geo, matPosto(x, 0, z, 1, 1, 1, giro), col, uv); geo.dispose(); };
  // la cornice della rotonda a tre fasce; il tamburo con lo zoccolo, le lesene binate e gli otto occhi ovali rientranti con la ghiera
  asse(g, CU.modanatura([[10.2, 13.4], [10.42, 13.5], [10.42, 13.66], [10.8, 13.78], [10.8, 13.94], [11.15, 14.06], [11.15, 14.2], [9.5, 14.32]], NSP), istria, UG);
  { const a = CU.anelloArcate({ R: 9.35, y0: 14.32, y1: 16.85, n: 8, forma: 'occhio', w: 0.8, b: 0.58, yc: 15.64, fondo: 0.32, ghiera: [0.15, 0.06], lati: NSP, archi: 2 * F2 });
    asse(g, a.muro, intonaco, UG); asse(g, a.imbotte, intonaco, UG); asse(vs, a.vetro, BIANCO, REG.buio); asse(g, a.pietra, istria, UG); }
  asse(g, CU.modanatura([[9.35, 14.32], [9.5, 14.32], [9.5, 14.6], [9.38, 14.64]], NSP), istria, UG);
  for (const f of [-0.21, 0.21]) asse(g, CU.attorno(CU.unisci([new THREE.BoxGeometry(0.56, 1.9, 0.14).translate(0, 15.6, 9.38), new THREE.BoxGeometry(0.66, 0.2, 0.2).translate(0, 16.65, 9.39), new THREE.BoxGeometry(0.66, 0.14, 0.18).translate(0, 14.71, 9.39)]), 8, f), istria, UG);
  asse(g, CU.modanatura([[9.35, 16.85], [9.5, 16.9], [9.5, 17.02], [9.68, 17.08], [9.68, 17.2], [9.92, 17.28], [9.92, 17.4], [9.1, 17.47]], NSP), istria, UG);
  // la cupola alta di rame: il guscio liscio lungo l'arco, vestito a fasce; sopra, sedici costoloni e le aggraffature in rilievo
  asse(rame, CU.guscio(profiloSimeon(10 * F2), { spicchi: NSP, giri: 4, v: RAME_FASCIA, banda: F2 }));
  for (let k = 0; k < 16; k++) Z.metti('cordoniSimeon', new THREE.Matrix4().multiplyMatrices(M, matPosto(0, 0, CR, 1, 1, 1, k * TAU / 16)), BIANCO, true);
  // la lanterna: l'anello di base, il tamburino con otto finestre ad arco, otto coppie di colonnine, la trabeazione
  asse(g, CU.modanatura([[1.5, 29.3], [2.45, 29.3], [2.45, 29.52], [2.3, 29.6], [2.3, 29.88], [2.12, 29.98], [1.0, 30]], NL), istria, UG);
  { const a = CU.anelloArcate({ R: 1.3, y0: 30, y1: 32.5, n: 8, w: 0.3, ys: 30.4, yi: 31.7, fondo: 0.16, lati: 16, archi: 1 + F2 });
    asse(g, a.muro, istria, UG); asse(g, a.imbotte, istria, UG); asse(vs, a.vetro, BIANCO, REG.buio); a.pietra.dispose(); }
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const a = k * TAU / 8 + s * 0.115; Z.metti('colonnina', new THREE.Matrix4().multiplyMatrices(M, matPosto(Math.sin(a) * 1.74, 30, CR + Math.cos(a) * 1.74, 2.5, 2.5, 2.5)), istria); }
  asse(g, CU.modanatura([[1.3, 32.5], [1.96, 32.5], [1.96, 32.63], [2.06, 32.67], [2.06, 32.79], [2.22, 32.86], [2.22, 32.96], [1.8, 33.0]], NL), istria, UG);
  // il cupolino di rame, il collo, la palla e la croce dorate
  asse(rame, CU.guscio(CU.ellisse(1.85, 2.05, 33.0, 5 * F2, 1.5), { spicchi: 16 * F2, giri: 1, v: RAME_FASCIA }));
  asse(oro, CU.modanatura([[0.42, 35.0], [0.26, 35.06], [0.14, 35.14], [0.12, 35.2]], 12, { liscio: true })); asse(oro, CU.palla(0.36).translate(0, 35.42, 0)); asse(oro, CU.croce(1.9, { palla: false, lungoX: true, spesso: 0.03 }).translate(0, 35.65, 0));
  // il presbiterio: il tetto di piombo sulla sua pianta, la cupoletta di rame sul suo anello a fasce, i due campaniletti
  { const cat = P.slice(5, 31); g.triangoli(cat.map(q => [q[0], 12.6, q[1]]), THREE.ShapeUtils.triangulateShape(cat.map(q => new THREE.Vector2(q[0], q[1])), []), [0, 1, 0], piombo); }
  asse(g, CU.modanatura([[3.5, 12.6], [3.5, 13.45], [3.62, 13.5], [3.62, 13.6], [3.78, 13.66], [3.78, 13.84], [3.3, 13.9]], NL + 8), istria, UG, 0.2, -30.9);
  asse(rame, CU.guscio(CU.ellisse(3.4, 3.0, 13.88, 6 * F2, 88 * Math.PI / 180), { spicchi: 16 * F2, giri: 2, v: RAME_FASCIA, banda: 2 * F2 }), BIANCO, null, 0.2, -30.9);
  asse(oro, CU.modanatura([[0.3, 16.84], [0.16, 16.9], [0.09, 16.98]], 10, { liscio: true }), BIANCO, null, 0.2, -30.9); asse(oro, CU.palla(0.22, null, 10, 8).translate(0, 17.14, 0), BIANCO, null, 0.2, -30.9);
  // i campaniletti: il fusto, la cella con un arco rientrante per faccia, la cornice a fasce, la cuspide di rame con la palla e la croce
  for (const x of [-4.3, 2.6]) { const zc = -35.45, R2 = Math.SQRT2;
    g.scatola(x - 0.85, x + 0.85, 12.6, 14.0, zc - 0.85, zc + 0.85, intonaco, 'AB');
    for (let q = 0; q < 4; q++) { const a = CU.muroArcate({ larga: 1.7, y0: 14.0, y1: 16.2, w: 0.34, ys: 14.35, yi: 15.4, fondo: 0.22, archi: 1 + F2, davanzale: [0.06, 0.1, 0.1] }), sposta = geo => geo.translate(0, 0, 0.85);
      asse(g, sposta(a.muro), intonaco, UG, x, zc, q * Math.PI / 2); asse(g, sposta(a.imbotte), intonaco, UG, x, zc, q * Math.PI / 2); asse(vs, sposta(a.vetro), BIANCO, REG.buio, x, zc, q * Math.PI / 2); asse(gm, sposta(a.pietra), istria, UG, x, zc, q * Math.PI / 2); }
    asse(g, CU.modanatura([[0.85, 16.2], [0.94, 16.24], [0.94, 16.33], [1.04, 16.39], [1.04, 16.47], [0.9, 16.5]].map(p => [p[0] * R2, p[1]]), 4, { piatto: true }), istria, UG, x, zc, Math.PI / 4);
    asse(rame, CU.modanatura([[0.98 * R2, 16.47], [0.04, 18.1]], 4, { piatto: true }), BIANCO, [0, RAME_FASCIA[0], 1 / 8.71, RAME_FASCIA[0] + (RAME_FASCIA[1] - RAME_FASCIA[0]) / 2.2], x, zc, Math.PI / 4);
    asse(oro, CU.palla(0.14, null, 8, 6).translate(0, 18.16, 0), BIANCO, null, x, zc); asse(oro, CU.croce(0.75, { palla: false, pomi: false, lungoX: true, spesso: 0.035 }).translate(0, 18.26, 0), BIANCO, null, x, zc); }
  return Z;
}

// ---------- tutto insieme ----------
export async function costruisci(contesto) {
  const telefono = !!contesto.telefono, anis = contesto.anisotropia ?? 4, specchia = contesto.specchia ?? (() => {});
  const tex = (t, ripeti) => { const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = anis; if (ripeti) { x.wrapS = THREE.RepeatWrapping; if (ripeti > 1) x.wrapT = THREE.RepeatWrapping; } return x; };
  const grana = tex(telaGrana(), 2), fasce = tex(telaFasce(), 1), atlante = tex(telaAtlante(), 0);
  MAT = {
    grana: new THREE.MeshStandardMaterial({ map: grana, vertexColors: true, roughness: 0.9 }),
    fasce: new THREE.MeshStandardMaterial({ map: fasce, vertexColors: true, roughness: 0.92 }),
    atl: new THREE.MeshStandardMaterial({ map: atlante, vertexColors: true, roughness: 0.85 }),
    rame: new THREE.MeshStandardMaterial({ map: fasce, vertexColors: true, roughness: 0.55, metalness: 0.35 }),
    vetroA: new THREE.MeshStandardMaterial({ map: atlante, emissiveMap: atlante, emissive: new THREE.Color('#ffb25a'), emissiveIntensity: 0, roughness: 0.16, metalness: 0.1 }),
    vetroS: new THREE.MeshStandardMaterial({ map: atlante, roughness: 0.12, metalness: 0.1 }),
    lacca: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }),
    cristallo: new THREE.MeshStandardMaterial({ color: '#cfe6dd', transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }),
    ottone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0 }),
    luce: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: new THREE.Color('#ffc67a'), emissiveIntensity: 0 }),
    oro: new THREE.MeshStandardMaterial({ color: '#d9ae45', roughness: 0.3, metalness: 0.9 }),
  };
  specchia(MAT.rame, 0.5); specchia(MAT.vetroA, 0.8); specchia(MAT.vetroS, 1); specchia(MAT.lacca, 0.4); specchia(MAT.cristallo, 1.2); specchia(MAT.ottone, 0.9); specchia(MAT.oro, 1);
  const zone = [ponteAccademia(), ponteScalzi(), ponteCostituzione(), caDoro(), sanSimeon(), ...palazzi()];
  const gruppo = new THREE.Group(); gruppo.name = 'Canal Grande';
  for (const z of zone) gruppo.add(z.chiudi(telefono).gruppo);
  let seraPrima = -1;
  return {
    gruppo, cime: [[11, 8.8], [12, 7.7], [13, 19.6], [24, 37.6], [25, 8.6]], senzaCorpo: [11, 12, 25, 13, 24],
    aggiorna(dt, camera, sera) {
      const o = camera.position;
      for (const z of zone) { const d = Math.hypot(o.x - z.centro.x, o.y - z.centro.y, o.z - z.centro.z) - z.raggio; z.minuti.visible = d < 700; if (z.pelle) z.gruppo.visible = d < 1400; }
      if (Math.abs(sera - seraPrima) > 0.004) { seraPrima = sera; const k = sera * sera * (3 - 2 * sera); MAT.vetroA.emissiveIntensity = 2.6 * k; MAT.luce.emissiveIntensity = 3.2 * k; MAT.ottone.emissiveIntensity = 1.1 * k; }
    },
  };
}
