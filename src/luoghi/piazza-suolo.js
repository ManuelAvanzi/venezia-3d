// Il pavimento di Piazza San Marco, della Piazzetta, della Piazzetta dei Leoncini e del Molo.
// Trachite grigia a corsi con i disegni di pietra d'Istria: due fasce larghe e parallele: un contorno bianco a greca attorno a quadri e
// rettangoli alternati, con una cornice dentro ognuno e un tondo bianco nelle strozzature (com'è dal vero), sull'asse che va dal portale maggiore della Basilica al centro del lato di fondo; lo stesso disegno, più piccolo,
// nella Piazzetta, parallelo alla Libreria. In fondo, per chi cammina: dove si passa sotto i portici (aperto) e i muri contro cui si urta (muri).
// Gira dentro gli operai: niente three, niente DOM.

// l'area pedonale della piazza (con i Leoncini), come sta nelle tessere
const PIAZZA = [[41.7, 12.9], [-48.2, 48.2], [-65.5, 55.4], [-83.1, 62.3], [-85.3, 62.8], [-90.6, 48.5], [-92.9, 43.2], [-105.1, 8.4], [-77.5, -8.7], [-62, -18.5], [-38.2, -32.9], [26.4, -72.7],
  [33.8, -77.2], [38.4, -79.9], [45, -84], [45.9, -84.3], [46.3, -88.2], [58, -95.8], [69.4, -102.1], [72.3, -103.8], [75.2, -105.3], [78, -106.8], [80.9, -107.7], [79.9, -109.6], [84.3, -111.8], [85.6, -113.7],
  [87.4, -115.5], [89.5, -115.5], [91.4, -116.5], [90.6, -118.5], [96.8, -120.9], [98.8, -116.3], [106.2, -97.8], [104.3, -97.2], [104.7, -95.6], [95.4, -92.9], [94.9, -94.6], [92.8, -93.9], [93.5, -91.6], [88.2, -90.1],
  [88.6, -89.7], [89.6, -85.4], [57.7, -75.2], [70.1, -35.8], [72.4, -27.7], [54, -20], [55.4, -16.5], [45.8, -13.2], [46.2, -12.1], [40.2, -10], [40, -10.6], [38.4, -10], [38.7, -9.4], [34.5, -7.9], [38.8, 4], [50.5, -0.1], [53.9, 8.4]];
// la Piazzetta, fra la Libreria e il Palazzo Ducale, dalla Basilica fino alla linea del Molo
const PIAZZETTA = [[53.9, 8.4], [50.5, -0.1], [45.8, -13.2], [54, -20], [72.4, -27.7], [95.3, -25.5], [97.6, -19], [115, 44.6], [118.4, 55.5], [84.4, 86.7]];
// il Molo: dalla Zecca al Ponte della Paglia, largo (l'acqua lo ritaglia da sé, gli edifici lo coprono)
const MOLO = [[84.4, 86.7], [118.4, 55.5], [189.6, 34.6], [194.5, 58.5], [192.5, 64], [116.5, 93.5], [52.5, 119], [45.5, 102.6]];
// dove si dipinge: le tre zone un po' più larghe, fin sotto i portici e i muri
const PIAZZA_L = [[43, 13.4], [-85.6, 64], [-106.6, 8.6], [26.4, -73.7], [45.9, -85.3], [46.3, -88.2], [58, -95.8], [69.4, -102.1], [80.9, -107.7], [79.9, -109.6], [85.6, -113.7], [91.4, -116.5], [90.6, -118.5], [96.8, -120.9],
  [106.2, -97.8], [89.6, -86], [57, -76], [71, -36], [73, -29], [54, -20], [45.8, -13.2], [34.5, -7.9], [38.8, 4], [50.5, -0.1], [53.9, 8.4]];
const PIAZZETTA_L = [[53, 8.8], [50.5, -0.1], [45.8, -13.2], [54, -20], [73, -29], [96, -27], [99, -19.5], [116.5, 44.4], [119.5, 54.6], [83.6, 87]];

const TRACHITE = '#a2a09b', ISTRIA = '#e8e5db';
// l'asse della piazza: dal centro dell'Ala Napoleonica al portale maggiore della Basilica
const ASSE = { o: [-95.3, 35.9], a: [0.8817, -0.4718] };
// la Piazzetta: lungo la Libreria, dall'angolo verso il Molo
const LIBRERIA = { o: [53.9, 8.4], a: [0.363, 0.932] };
// il Molo: lungo la riva, da ponente a levante
const RIVA = { o: [52.4, 116.9], a: [0.931, -0.364] };

function dentro(x, z, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function sentiero(...zone) { const p = new Path2D(); for (const P of zone) { p.moveTo(P[0][0], P[0][1]); for (let k = 1; k < P.length; k++) p.lineTo(P[k][0], P[k][1]); p.closePath(); } return p; }
// un numero a caso, sempre lo stesso per la stessa casella: le tessere vicine dipingono le stesse lastre
function caso(i, j) { let h = Math.imul(i * 374761393 + j * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// mette la tela nel telaio di una zona: x lungo l'asse, y di traverso
function telaio(c, t) { c.transform(t.a[0], t.a[1], -t.a[1], t.a[0], t.o[0], t.o[1]); }

// i corsi della trachite: lastre un po' diverse l'una dall'altra e i giunti fra un corso e l'altro, di traverso all'asse
function corsi(c, t, zona, a0, a1, b0, b1, fine, giunti) {
  c.save(); c.clip(sentiero(zona)); telaio(c, t);
  if (fine) for (let i = Math.floor(a0 / 1.25); i < a1 / 1.25; i++) for (let j = Math.floor(b0 / 3.5) - 1; j < b1 / 3.5; j++) { const q = caso(i + 900, j + 77 + (giunti > 0.5 ? 31 : 0)); c.fillStyle = q < 0.5 ? `rgba(60,58,54,${(0.5 - q) * 0.16})` : `rgba(255,255,250,${(q - 0.5) * 0.12})`; c.fillRect(i * 1.25, j * 3.5 + caso(i, 5) * 3.5, 1.25, 3.5); }
  if (fine) { c.strokeStyle = 'rgba(66,63,58,.2)'; c.lineWidth = giunti; c.beginPath(); for (let a = Math.ceil(a0 / 1.25) * 1.25; a < a1; a += 1.25) { c.moveTo(a, b0); c.lineTo(a, b1); } c.stroke(); }
  c.restore();
}

// Una fascia del disegno, com'è dal vero (guardato dall'alto il 30/12/2026): non due binari dritti ma un solo contorno di pietra d'Istria
// che corre a greca attorno a quadri e rettangoli alternati, stringendosi a gradini fra l'uno e l'altro; nella strozzatura un tondo bianco;
// dentro ogni quadro e ogni rettangolo una cornice più piccola. Lungo l'asse da a0, a cavallo di ym; quante: quanti campi (il primo è un quadro).
// m: { S: [lungo, mezza larghezza], R: [...], nodo: [lungo, mezza larghezza], scala: lunghezza del gradino, rientro: quanto sta dentro la cornice }
function fascia(c, a0, ym, quante, m, tratto) {
  const su = [], campi = [], nodi = []; let x = a0;
  for (let i = 0; i < quante; i++) { const [l, h] = i % 2 ? m.R : m.S; su.push([x, h], [x + l, h]); campi.push([x, l, h]); x += l;
    if (i < quante - 1) { const h2 = ((i + 1) % 2 ? m.R : m.S)[1], [ln, hn] = m.nodo, s = m.scala, g1 = (h + hn) / 2, g2 = (h2 + hn) / 2;
      su.push([x, g1], [x + s, g1], [x + s, hn], [x + s + ln, hn], [x + s + ln, g2], [x + 2 * s + ln, g2]); nodi.push(x + s + ln / 2); x += 2 * s + ln; } }
  c.strokeStyle = ISTRIA; c.lineJoin = 'miter'; c.lineCap = 'butt'; c.lineWidth = tratto;
  c.beginPath(); su.forEach((p, i) => i ? c.lineTo(p[0], ym - p[1]) : c.moveTo(p[0], ym - p[1])); for (let i = su.length - 1; i >= 0; i--) c.lineTo(su[i][0], ym + su[i][1]); c.closePath(); c.stroke();
  for (const [x0, l, h] of campi) { const r = m.rientro * (l > h * 2.2 ? 1.1 : 1);
    c.fillStyle = 'rgba(255,255,250,.06)'; c.fillRect(x0 + r, ym - h + r, l - 2 * r, 2 * h - 2 * r); c.lineWidth = tratto * 0.8; c.strokeRect(x0 + r, ym - h + r, l - 2 * r, 2 * h - 2 * r); }
  c.fillStyle = ISTRIA; for (const xn of nodi) { c.beginPath(); c.arc(xn, ym, Math.max(0.42, tratto * 0.8), 0, 6.2832); c.fill(); }
}

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.6, 2.2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt';
  // il fondo di trachite
  const tutto = sentiero(PIAZZA_L, PIAZZETTA_L, MOLO); c.fillStyle = TRACHITE; c.fill(tutto, 'nonzero');
  corsi(c, ASSE, PIAZZA_L, -16, 248, -54, 50, fine, giunto);
  corsi(c, LIBRERIA, PIAZZETTA_L, -40, 92, -63, 9, fine, giunto * 1.001);
  corsi(c, RIVA, MOLO, -12, 156, -66, 8, fine, giunto * 1.002);
  // i disegni di pietra d'Istria, dentro le zone
  c.save(); c.clip(tutto, 'nonzero');
  // la piazza: due fasce ai lati dell'asse, dall'Ala fino alla linea dei tre pennoni
  c.save(); telaio(c, ASSE);
  { const m = { S: [9, 4.8], R: [14, 5.75], nodo: [2.8, 2.1], scala: 1.2, rientro: 2.2 }; fascia(c, 9, -12.5, 9, m, tratto); fascia(c, 9, 12.5, 9, m, tratto); }
  c.restore();
  // la Piazzetta: lo stesso disegno, più piccolo, lungo la Libreria; verso il Palazzo resta un trapezio liscio
  c.save(); telaio(c, LIBRERIA);
  { const m = { S: [7.9, 4.1], R: [12.2, 4.9], nodo: [2.4, 1.8], scala: 1.25, rientro: 1.9 }; fascia(c, 5, -10, 5, m, tratto * 0.9); fascia(c, 5, -26.5, 5, m, tratto * 0.9); }
  c.restore();
  // il Molo: una fascia chiara lungo la riva e i ricorsi di traverso
  c.save(); c.clip(sentiero(MOLO)); telaio(c, RIVA); c.strokeStyle = ISTRIA; c.lineWidth = tratto * 0.9; c.beginPath(); c.moveTo(-10, -5.2); c.lineTo(152, -5.2); c.moveTo(-10, -17); c.lineTo(152, -17); for (let a = 8; a < 150; a += 17.5) { c.moveTo(a, -5.2); c.lineTo(a, -17); } c.stroke(); c.restore();
  // la Piazzetta dei Leoncini: una cornice chiara attorno al rialzo di mezzo
  c.save(); c.translate(74, -90.5); c.rotate(-0.31); c.strokeStyle = ISTRIA; c.lineWidth = tratto * 0.8; c.strokeRect(-12, -5.5, 24, 11); c.restore();
  c.restore();
  c.restore();
}

// niente alberi, arredi o passanti generici sulla piazza (non nei Leoncini) e nella Piazzetta
function sgombro(x, z) {
  if (dentro(x, z, PIAZZETTA)) return true;
  if (!dentro(x, z, PIAZZA)) return false;
  return (57.7 - 45.9) * (z + 84.3) - (-75.2 + 84.3) * (x - 45.9) > 0;
}

// ---------- i portici, per chi cammina ----------
// Le stesse misure di piazza.js (linee di facciata, profondità dei portici, passo delle arcate, pilastri, sottoportego): vanno cambiate insieme.
// f: i due capi della facciata (il portico sta a sinistra di chi va dal primo al secondo); fondo: quanto è profondo il portico; spesso e mezzo: lo spessore
// e la mezza larghezza dei pilastri; primo: dove sta il primo pilastro; davanti: quanto sporge il piedistallo della mezza colonna;
// varco: il sottoportego che passa il corpo da parte a parte [da dove, a dove lungo la facciata, fin dove in profondità];
// vano: il vano nella testata in fondo alla facciata [da quanto a quanto dentro la linea di facciata], da cui si entra in un sotoportego
const PORTICI = [
  { n: 15, f: [[-105.5, 8.6], [26.4, -72.7]], fondo: 4.7, spesso: 0.85, mezzo: 0.42, primo: 0, campate: 50, davanti: 0 },
  { n: 16, f: [[41.7, 12.9], [-85.3, 62.9]], fondo: 5.6, spesso: 1.05, mezzo: 0.696, primo: 0, campate: 36, davanti: 0.3, vano: [1.55, 4.55] },
  { n: 17, f: [[-85.5, 62.6], [-105.1, 9.2]], fondo: 7.5, spesso: 1.05, mezzo: 0.686, primo: 0.39, campate: 15, davanti: 0.3, varco: [27, 29.88, 17.55] },
];
for (const p of PORTICI) { const [a, b] = p.f; p.L = Math.hypot(b[0] - a[0], b[1] - a[1]); p.ux = (b[0] - a[0]) / p.L; p.uz = (b[1] - a[1]) / p.L; p.passo = (p.L - 2 * p.primo) / p.campate; }

// ---------- i sotoporteghi ----------
// Le gallerie che passano i corpi da parte a parte dove la mappa segna un passaggio, ognuna nel telaio di una facciata (n come in PORTICI:
// s lungo la facciata, d negativo verso dentro). pianta: il giro della galleria, col dentro a sinistra di chi lo percorre;
// bocche: i lati aperti, per indice del primo punto: 'p' la bocca nel fondo del portico (larga quanto una bottega, fra le due lesene),
// 'u' l'uscita in un muro esterno del corpo (sul ponte, sulla fondamenta o sulla calle), 't' l'entrata dalla testata di un altro portico,
// 'i' il passo verso un'altra galleria; alto: la quota del soffitto.
// Dove un ponte entra nel corpo i fianchi della galleria stanno tre centimetri dentro la sagoma del ponte. piazza.js le costruisce da qui.
export const SOTOPORTEGHI = [
  // dalla quinta arcata delle Procuratie Vecchie alla fondamenta del Bacino Orseolo (Ramo del Selvadego)
  { n: 15, nome: 'Sotoportego de l\'Arco Celeste', alto: 5.4, pianta: [[12.63, -4.7], [13.2, -23.79], [15.8, -24.01], [15.26, -4.7]], bocche: { 1: 'u', 3: 'p' } },
  // dall'undicesima arcata al Ponte del Cavalletto; a metà si stacca il ramo che va al ponte senza nome
  { n: 15, nome: 'Sotoportego del Cavalletto', alto: 5.4, pianta: [[31.22, -4.7], [30.54, -22.43], [29.77, -24.98], [32.3, -25.15], [32.97, -22.66], [33.25, -17], [36.23, -22.33], [37.32, -25.4], [39.16, -25.47], [38, -22.25], [33.54, -11.2], [33.86, -4.7]], bocche: { 2: 'u', 7: 'u', 11: 'p' } },
  // dalla ventitreesima arcata a Corte Riva: l'androne passa sotto le botteghe e si allarga nella corte, che è cieca (nella mappa la via finisce lì).
  // Dal vero la corte è a cielo aperto; qui resta coperta come l'androne, perché il corpo delle Procuratie ha un tetto solo
  { n: 15, nome: 'Sotoportego e Corte Riva', alto: 5.4, pianta: [[68.41, -4.7], [68.82, -10.92], [68.82, -17.45], [72.79, -17.49], [72.74, -10.95], [71.04, -10.93], [71.04, -4.7]], bocche: { 6: 'p' } },
  // dalla ventiseiesima arcata al Ponte dei Dai; sul fianco di levante si apre la Calle del Cappello Nero
  { n: 15, nome: 'Sotoportego dei Dai', alto: 5.4, pianta: [[77.7, -4.7], [76.63, -24.92], [79.63, -24.85], [79.84, -18.9], [79.93, -16.3], [80.34, -4.7]], bocche: { 1: 'u', 3: 'i', 5: 'p' } },
  // la Calle del Cappello Nero, coperta: dal Sotoportego dei Dai alla Merceria dell'Orologio, con la bocca in piazza alla quarantottesima arcata
  { n: 15, nome: 'Sotoportego e Calle del Cappello Nero', alto: 5.4, pianta: [[79.93, -16.3], [79.84, -18.9], [164.46, -18.9], [164.52, -16.3], [148.52, -16.3], [148.52, -4.7], [145.88, -4.7], [145.88, -16.3]], bocche: { 0: 'i', 2: 'u', 5: 'p' } },
  // in fondo al portico delle Procuratie Nuove, attraverso la testa di mezzogiorno dell'Ala Napoleonica fino a Calle Larga de l'Ascension
  { n: 17, nome: 'passaggio verso Calle Larga de l\'Ascension', alto: 5.4, pianta: [[-4.9, 0.08], [-4.9, -17.31], [-1.9, -17.33], [-1.9, 0.03]], bocche: { 1: 'u', 3: 't' } },
];
for (const g of SOTOPORTEGHI) { g.s0 = Math.min(...g.pianta.map(q => q[0])) - 1; g.s1 = Math.max(...g.pianta.map(q => q[0])) + 1; g.d0 = Math.min(...g.pianta.map(q => q[1])) - 1; g.d1 = Math.max(...g.pianta.map(q => q[1])) + 1; }
for (const p of PORTICI) p.gallerie = SOTOPORTEGHI.filter(g => g.n === p.n);
// vero dentro una galleria e a cavallo delle sue uscite, ottanta centimetri per parte: lì il muro dell'impronta deve cadere
function nelSotoportego(g, s, d) {
  if (s < g.s0 || s > g.s1 || d < g.d0 || d > g.d1) return false;
  if (dentro(s, d, g.pianta)) return true;
  for (const k in g.bocche) { if (g.bocche[k] !== 'u' && g.bocche[k] !== 't') continue;
    const a = g.pianta[+k], b = g.pianta[(+k + 1) % g.pianta.length], ex = b[0] - a[0], ed = b[1] - a[1], l = Math.hypot(ex, ed), t = ((s - a[0]) * ex + (d - a[1]) * ed) / l, q = ((s - a[0]) * ed - (d - a[1]) * ex) / l;
    if (t > 0 && t < l && Math.abs(q) < 0.8) return true; }
  return false;
}

// vero sotto i portici (dalla linea di facciata, presa larga verso la piazza perché le piante hanno i risalti delle colonne, fino al fronte delle botteghe),
// nel sottoportego dell'Ala, fin oltre il muro di ponente, e nei sotoporteghi; non alle testate, che sono chiuse
function aperto(x, z) {
  for (const p of PORTICI) { const rx = x - p.f[0][0], rz = z - p.f[0][1], s = rx * p.ux + rz * p.uz, d = rz * p.ux - rx * p.uz;
    if (s > 0.3 && s < p.L - 0.3 && d > -p.fondo && d < 0.8) return true;
    if (p.varco && s > p.varco[0] && s < p.varco[1] && d <= -p.fondo && d > -p.varco[2] - 0.8) return true;
    for (const g of p.gallerie) if (nelSotoportego(g, s, d)) return true; }
  return false;
}

// i muri contro cui si urta: il fondo del portico (spezzato dove si apre una bocca), le due testate, i fianchi dei sotoporteghi e un rettangolo per pilastro
function muriDi(p) {
  const out = [], P = (s, d) => [p.f[0][0] + p.ux * s - p.uz * d, p.f[0][1] + p.uz * s + p.ux * d];
  // un muro dritto, a tratti di non più di quindici metri (chi cammina li cerca in una griglia di venti)
  const muro = (s0, d0, s1, d1) => { const k = Math.max(1, Math.ceil(Math.hypot(s1 - s0, d1 - d0) / 15));
    for (let q = 0; q < k; q++) { const a = P(s0 + (s1 - s0) * q / k, d0 + (d1 - d0) * q / k), b = P(s0 + (s1 - s0) * (q + 1) / k, d0 + (d1 - d0) * (q + 1) / k); out.push([+a[0].toFixed(2), +a[1].toFixed(2), +b[0].toFixed(2), +b[1].toFixed(2)]); } };
  // il fondo: intero, meno il varco dell'Ala e le bocche dei sotoporteghi
  const vani = p.varco ? [[p.varco[0], p.varco[1]]] : [];
  for (const g of p.gallerie) for (const k in g.bocche) if (g.bocche[k] === 'p') { const a = g.pianta[+k], b = g.pianta[(+k + 1) % g.pianta.length]; vani.push([Math.min(a[0], b[0]), Math.max(a[0], b[0])]); }
  vani.sort((a, b) => a[0] - b[0]); let da = 0;
  for (const [va, vb] of vani) { muro(da, -p.fondo, va, -p.fondo); da = vb; }
  muro(da, -p.fondo, p.L, -p.fondo);
  if (p.varco) { const [va, vb, fin] = p.varco; muro(va, -p.fondo, va, -fin); muro(vb, -p.fondo, vb, -fin); }
  muro(0, p.davanti, 0, -p.fondo);
  if (p.vano) { muro(p.L, p.davanti, p.L, -p.vano[0]); muro(p.L, -p.vano[1], p.L, -p.fondo); } else muro(p.L, p.davanti, p.L, -p.fondo);
  for (let k = 0; k <= p.campate; k++) { const c = p.primo + k * p.passo, a = Math.max(0, c - p.mezzo), b = Math.min(p.L, c + p.mezzo);
    muro(a, p.davanti, b, p.davanti); muro(a, -p.spesso, b, -p.spesso); muro(a, p.davanti, a, -p.spesso); muro(b, p.davanti, b, -p.spesso); }
  // i sotoporteghi: un muro per ogni lato chiuso; ai due capi di ogni uscita una spalla di settanta centimetri lungo il muro del corpo,
  // perché fra il fianco della galleria e il muro dell'impronta (che cade a tratti di sessanta) non resti una fessura
  for (const g of p.gallerie) { const n = g.pianta.length;
    for (let k = 0; k < n; k++) { const a = g.pianta[k], b = g.pianta[(k + 1) % n], tipo = g.bocche[k];
      if (!tipo) { muro(a[0], a[1], b[0], b[1]); continue; }
      if (tipo !== 'u' && tipo !== 't') continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = (b[0] - a[0]) / l * 0.7, ed = (b[1] - a[1]) / l * 0.7; muro(a[0] - ex, a[1] - ed, a[0], a[1]); muro(b[0], b[1], b[0] + ex, b[1] + ed); } }
  return out;
}
const MURI = {};
for (const p of PORTICI) MURI[p.n] = muriDi(p);

export default { x0: -116, x1: 196, z0: -122, z1: 121, dipingi, sgombro, aperto, muri: MURI };
