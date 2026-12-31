// Le barche di Venezia, modellate in codice sulle misure vere: niente file di modello, niente immagini, niente marchi.
// A Venezia non ci sono auto: il traffico sono le barche. Qui ci sono la gondola (in servizio e ormeggiata col telo), il battello
// di linea, il motoscafo taxi, la barca da trasporto (il «topo») e il barchino, più i pali d'ormeggio (paline) e le bricole.
//
// ---------------------------------------------------------------------------------------------------------------------------
// COME SI USA
//
//   import { creaBarche, TINTE_BARCHE, PALINE, bricola, materialeBarche } from './barche.js';
//   const barche = await creaBarche({ riflessi, uniformi, telefono });
//
// creaBarche ha lo stesso contratto di creaAutoPiccole (auto-piccole.js) e di caricaAutoVere (auto.js): torna una lista di
//   { geo, geoLontano, materiali: [m], v: { file, nome, lunghezza, larghezza, peso, tinte, ... }, vera: true, tinge: true }
// - la prua guarda +x, y è in alto, le misure sono in metri; l'origine sta al centro della barca (a metà lunghezza, sulla mezzeria)
//   e sulla linea di galleggiamento: y = 0 è il pelo dell'acqua, l'opera viva scende sotto zero. La dritta è +z, la sinistra −z;
// - «geo» è per la vista da vicino, «geoLontano» è la stessa sagoma con pochi triangoli;
// - un materiale solo, lo stesso per tutte le barche (una sola compilazione), con tutto nei vertici: colore, ruvidezza, metallo,
//   luce propria e quanto il vertice prende la tinta dell'istanza. Si usa con InstancedMesh + setColorAt, come le auto:
//   il colore dell'istanza entra solo nelle parti ricolorabili (lo scafo del topo e del barchino, la fascia del battello,
//   i cuscini del taxi); la gondola non ha parti ricolorabili e ignora la tinta;
// - riflessi.usa(materiale, forza) riceve il materiale, come per le auto: vetri, lacca e metalli specchiano il cielo;
// - uniformi.uSera (0 giorno .. 1 sera) accende le luci di bordo: fanali di via e finestrini di battello e taxi, il fanale della gondola.
//
// In più, in «v»: genere ('gondola', 'battello', 'taxi', 'topo', 'barchino'), uso ('marcia' = con equipaggio, per il traffico;
// 'ormeggio' = vuota, per le rive), altezza (metri sopra l'acqua, per i ponti), pescaggio, velocita (metri al secondo, indicativa),
// larghezza (lo scafo; nella gondola in servizio il remo sporge di quasi due metri a dritta: l'ingombro vero è geo.boundingBox).
// «tinte» sono indici dentro TINTE_BARCHE: i colori che stanno bene a quella barca.
//
// PALINE è una lista di geometrie (pali d'ormeggio: di legno, a spirale bianca e rossa, bianca e blu, con la punta dorata),
// bricola è la geometria dei tre pali legati che segnano i canali in laguna. Origine sul pelo dell'acqua, il palo scende sotto
// fino a −1,8 m. Hanno i colori nei vertici e vanno con qualunque materiale con vertexColors (anche con materialeBarche(), che
// dà in più l'oro della punta): da 90 a 270 triangoli l'una, da istanziare a centinaia. Nome e altezza in geo.userData.
// Per dare ai pali lo stesso materiale delle barche: const mat = materialeBarche({ riflessi, uniformi }); poi
// creaBarche({ materiale: mat }) e new THREE.InstancedMesh(PALINE[0], mat, quante).
//
// Com'è fatta una barca. Lo scafo è una pelle tesa su sezioni trasversali: per ogni stazione lungo la chiglia si danno la quota
// della chiglia, lo spigolo del fondo, la mezza larghezza e la quota del bordo (a sinistra e a dritta separatamente: la gondola
// è asimmetrica). Dove la barca è aperta ci sono la falchetta, la pelle di dentro, il pagliolo e le paratie; altrove la coperta,
// col suo bolzone. Il resto (ferro di prua, forcola, cabine, panche, carico, persone) è fatto di pezzi semplici: scatole, tubi,
// solidi di rotazione, lastre ritagliate. Le assi del fasciame e della coperta sono disegnate dal materiale, non dai triangoli.
import * as THREE from 'three';

// ---------------------------------------------------------------- numeri, vettori, curve

const lerp = (a, b, t) => a + (b - a) * t;
const stringi = (v, a, b) => Math.min(b, Math.max(a, v));
const liscio = (a, b, v) => { const t = stringi((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const piu = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], meno = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], per = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croce = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lung = a => Math.hypot(a[0], a[1], a[2]), norma = a => { const l = lung(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const fra = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Una funzione di x che passa liscia per i punti [x, y] senza mai scavalcarli (cubica monotona): le linee di uno scafo.
function curva(punti) {
  const P = [...punti].sort((a, b) => a[0] - b[0]), n = P.length, d = [], t = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++) t.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / d[i], b = t[i + 1] / d[i], q = a * a + b * b;
    if (q > 9) { const k = 3 / Math.sqrt(q); t[i] = k * a * d[i]; t[i + 1] = k * b * d[i]; }
  }
  return x => {
    if (x <= P[0][0]) return P[0][1];
    if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (x > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0], u = (x - P[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * P[i][1] + (u3 - 2 * u2 + u) * h * t[i] + (-2 * u3 + 3 * u2) * P[i + 1][1] + (u3 - u2) * h * t[i + 1];
  };
}
// n + 1 stazioni fra x0 e x1, più fitte verso i capi (dove lo scafo si chiude)
function stazioni(x0, x1, n, capi = 0.6) { const xs = []; for (let i = 0; i <= n; i++) { const u = i / n; xs.push(lerp(x0, x1, lerp(u, (1 - Math.cos(Math.PI * u)) / 2, capi))); } return xs; }

// ---------------------------------------------------------------- fatture

// Di che cosa è fatto un vertice: c colore, r ruvidezza, m metallo, t quanto prende la tinta dell'istanza, e luce propria,
// d le assi (0 niente, 1 dipinte: un filo scuro fra un'asse e l'altra, 2 legno a vista con le venature, 3 coperta coi comenti chiari).
const tavolozza = new THREE.Color();
const rgb = h => { tavolozza.set(h); return [tavolozza.r, tavolozza.g, tavolozza.b]; };
const fa = (c, r, m = 0, altro) => ({ c: rgb(c), r, m, t: 0, e: [0, 0, 0], d: 0, ...altro });
const luce = (h, k = 1) => per(rgb(h), k);

const FAT = {
  // la gondola
  lacca: fa('#0a0a0c', 0.1), laccaDentro: fa('#111113', 0.38), assiScure: fa('#1d1a18', 0.55, 0, { d: 1 }),
  acciaio: fa('#b7bcc4', 0.28, 0.9), ferroPrua: fa('#cdd1d8', 0.4, 0.35), ottone: fa('#c9a548', 0.28, 1), velluto: fa('#a01624', 0.85), tappeto: fa('#741722', 0.95), noce: fa('#5b3a24', 0.42),
  remo: fa('#b08d5e', 0.5), remoPala: fa('#274a38', 0.5), teloBlu: fa('#1d3f8a', 0.8, 0, { d: 1 }), lampada: fa('#ffe9b8', 0.4, 0, { e: luce('#ffb866', 1) }),
  // metalli, vetri, gomma
  cromo: fa('#e8e8e8', 0.14, 1), ferro: fa('#2b2d31', 0.5, 0.8), gomma: fa('#121213', 0.9), nero: fa('#17181a', 0.6),
  vetro: fa('#454f5e', 0.04, 1), vetroAcceso: fa('#454f5e', 0.04, 1, { e: luce('#ffc078', 0.17) }),
  // le luci di via: bianca, rossa a sinistra, verde a dritta
  fanale: fa('#fff6e0', 0.3, 0, { e: luce('#fff0cc', 1) }), rossoVia: fa('#7c0d0a', 0.3, 0, { e: luce('#ff1a0c', 0.5) }), verdeVia: fa('#0b5a2c', 0.3, 0, { e: luce('#00d048', 0.4) }),
  // il battello
  scafoScuro: fa('#15181d', 0.42), fascia: fa('#efefef', 0.4, 0.05, { t: 1 }), carena: fa('#4b1d1a', 0.75), ponte: fa('#59625f', 0.9), bianco: fa('#ece9df', 0.42), tetto: fa('#dcddd8', 0.55),
  panca: fa('#3f6a63', 0.6), salvagente: fa('#e2571e', 0.6),
  // il taxi
  mogano: fa('#7b3a1a', 0.12, 0, { d: 2 }), moganoCoperta: fa('#87451f', 0.13, 0, { d: 3 }), moganoLiscio: fa('#743419', 0.14), teak: fa('#9b7a55', 0.6, 0, { d: 2 }),
  carenaTaxi: fa('#e7e3d6', 0.5), tettoTaxi: fa('#f0ead9', 0.5), cuscino: fa('#f1f1f1', 0.8, 0, { t: 1 }),
  verdeBandiera: fa('#1f7a3d', 0.8), biancoBandiera: fa('#f2f2ee', 0.8), rossoBandiera: fa('#c1272d', 0.8), parabordo: fa('#efeee8', 0.5),
  // il topo e il barchino
  vernice: fa('#efefef', 0.4, 0.04, { t: 1, d: 1 }), verniceLiscia: fa('#efefef', 0.4, 0.04, { t: 1 }), bordoChiaro: fa('#e6e2d4', 0.5, 0, { d: 1 }),
  carenaScura: fa('#2a2f2f', 0.8), dentroChiaro: fa('#a8b1a6', 0.6, 0, { d: 1 }), grigioAssi: fa('#8a8e89', 0.7, 0, { d: 1 }), legno: fa('#9b7b54', 0.7, 0, { d: 2 }), legnoScuro: fa('#6a4e33', 0.6, 0, { d: 2 }),
  motore: fa('#6d7780', 0.5, 0.3), calotta: fa('#1f2226', 0.35, 0.1), gambo: fa('#9aa0a4', 0.45, 0.5), tanica: fa('#b3261e', 0.5),
  cassaLegno: fa('#b9955f', 0.75, 0, { d: 2 }), cassaRossa: fa('#b6332b', 0.55), cassaVerde: fa('#2f6b47', 0.55), cassaBlu: fa('#2c5ea4', 0.55), cassaGialla: fa('#d7a21f', 0.55),
  arance: fa('#de7f28', 0.7), verdura: fa('#6f9a3d', 0.8), cartone: fa('#a67d53', 0.85), sacco: fa('#cbb98f', 0.95), bidone: fa('#2b62a8', 0.45), bidoneGrigio: fa('#3b4046', 0.5),
  teloVerde: fa('#2f5642', 0.82, 0, { d: 1 }), teloGrigio: fa('#7b8185', 0.85, 0, { d: 1 }), corda: fa('#c2ad84', 0.95),
  // i pali
  paloLegno: fa('#8d7a66', 0.9), paloBagnato: fa('#4a4136', 0.75), paloAlghe: fa('#2e3a2b', 0.7), paloTesta: fa('#b6a58c', 0.9),
  paloBianco: fa('#efece2', 0.55), paloRosso: fa('#b3241f', 0.5), paloBlu: fa('#1f4f9c', 0.5),
  // la gente
  pelle: [fa('#d2a17e', 0.75), fa('#c58f6b', 0.75), fa('#e0b79a', 0.75), fa('#a8744f', 0.75)],
  capelli: [fa('#2a211b', 0.8), fa('#4d3523', 0.8), fa('#b99a62', 0.8), fa('#8f8a84', 0.8), fa('#15130f', 0.8)],
  scarpa: fa('#1c1b1c', 0.7), paglia: fa('#dcc07c', 0.85),
  rigaBianca: fa('#f1efe8', 0.85), rigaBlu: fa('#1c2a52', 0.85), rigaRossa: fa('#b0161e', 0.85), pantaloniNeri: fa('#16161a', 0.85), nastroRosso: fa('#a41219', 0.7), nastroBlu: fa('#1a2a5a', 0.7),
};
const STOFFE = ['#d6dde8', '#c9503e', '#3c6d8e', '#e0c04e', '#6a8a56', '#f0ede6', '#7c4a78', '#2f3a4f', '#d98a5a', '#9fb9c9'].map(h => fa(h, 0.9));
const CALZONI = ['#b9a98b', '#39496a', '#e6e2d6', '#3a3f45', '#6b5a48', '#22262e'].map(h => fa(h, 0.9));

// ---------------------------------------------------------------- maglia

// Raccoglie punti e triangoli. Alla fine calcola le normali fondendo i punti che stanno nello stesso posto e nello stesso «gruppo»:
// dentro un gruppo la superficie è liscia anche attraverso i cambi di colore, gli spigoli vivi stanno fra gruppi diversi.
class Maglia {
  constructor() { this.pos = []; this.loc = []; this.col = []; this.luc = []; this.fat = []; this.dog = []; this.gr = []; this.ind = []; this.n = 0; this.gruppi = 0; this.T = null; }
  gruppo() { return ++this.gruppi; }
  // un punto: posizione (nel sistema corrente), fattura, gruppo, e dove sta fra le assi (u lungo l'asse in metri, q di traverso in assi)
  v(x, y, z, f, g, u = 0, q = 0) {
    this.loc.push(x, y, z);
    if (this.T) { const e = this.T.elements; this.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } else this.pos.push(x, y, z);
    this.col.push(f.c[0], f.c[1], f.c[2]); this.luc.push(f.e[0], f.e[1], f.e[2]); this.fat.push(f.t, f.r, f.m, f.d); this.dog.push(u, q); this.gr.push(g);
    return this.n++;
  }
  // ciò che «fai» aggiunge finisce spostato e girato da T (solo rotazioni e spostamenti)
  con(T, fai) { const prima = this.T; this.T = prima ? prima.clone().multiply(T) : T; fai(); this.T = prima; }
  // gira i triangoli aggiunti da «da» in poi se, in maggioranza, non guardano dalla parte di «fuori» (un vettore o una funzione del punto)
  orienta(da, fuori) {
    const P = this.loc, I = this.ind, dove = typeof fuori === 'function' ? fuori : () => fuori; let somma = 0;
    for (let t = da; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const nx = (P[b + 1] - P[a + 1]) * (P[c + 2] - P[a + 2]) - (P[b + 2] - P[a + 2]) * (P[c + 1] - P[a + 1]), ny = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]), nz = (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]);
      const f = dove((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3); somma += nx * f[0] + ny * f[1] + nz * f[2]; }
    if (somma < 0) for (let t = da; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
  }
  // Una griglia di punti P[i][j]: guarda dalla parte di (passo lungo i) × (passo lungo j); «gira» la rovescia, «fuori» decide da sé.
  // fat è una fattura o una funzione del punto; uq, se c'è, dice dove sta il punto fra le assi.
  griglia(P, fat, { g = this.gruppo(), gira = false, fuori = null, uq = null } = {}) {
    const fd = typeof fat === 'function' ? fat : null;
    const id = P.map((riga, i) => riga.map((p, j) => { const t = uq ? uq(p, i, j) : [0, 0]; return this.v(p[0], p[1], p[2], fd ? fd(p, i, j) : fat, g, t[0], t[1]); }));
    const da = this.ind.length;
    for (let i = 0; i + 1 < id.length; i++) for (let j = 0; j + 1 < id[i].length; j++) {
      if (gira) this.ind.push(id[i][j], id[i + 1][j + 1], id[i + 1][j], id[i][j], id[i][j + 1], id[i + 1][j + 1]);
      else this.ind.push(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j], id[i + 1][j + 1], id[i][j + 1]);
    }
    if (fuori) this.orienta(da, fuori);
    return g;
  }
  // quattro punti in giro, in senso antiorario per chi guarda da fuori
  quadro(a, b, c, d, fat, opz) { return this.griglia([[a, d], [b, c]], fat, opz); }
  // lo stesso, visibile dalle due parti (vetri, bandiere)
  lastra(a, b, c, d, fat) { this.quadro(a, b, c, d, fat); this.quadro(d, c, b, a, fat); }
  ventaglio(centro, giro, fat, { g = this.gruppo(), fuori } = {}) {
    const c = this.v(centro[0], centro[1], centro[2], fat, g), id = giro.map(p => this.v(p[0], p[1], p[2], fat, g)), da = this.ind.length;
    for (let i = 0; i + 1 < id.length; i++) this.ind.push(c, id[i], id[i + 1]);
    this.orienta(da, fuori);
  }
  // una scatola a spigoli vivi; «senza» elenca le facce da non fare ('y-' il fondo, 'x+' quella verso prua...), «facce» dà a una faccia una fattura sua
  scatola(x0, x1, y0, y1, z0, z1, fat, senza = '', { facce = {}, uq = null } = {}) {
    const F = { 'x+': [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], 'x-': [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
      'y+': [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], 'y-': [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      'z+': [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 'z-': [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]] };
    for (const k in F) if (!senza.includes(k)) this.quadro(...F[k], facce[k] ?? fat, { uq });
  }
  // Un tubo lungo la spezzata «punti». raggi: uno solo o uno per punto; fat: una fattura, o una funzione del tratto (fasce di colore),
  // o (con «perPunto») una funzione del punto;
  // «piatto» schiaccia la sezione; «su» orienta il primo anello; «chiuso» salda l'ultimo punto al primo (un anello: «su» è il suo asse).
  tubo(punti, raggi, lati, fat, { g = this.gruppo(), tappi = true, chiuso = false, piatto = 1, su = [0, 1, 0], perPunto = false } = {}) {
    const n = punti.length, r = i => typeof raggi === 'number' ? raggi : raggi[i], anelli = [], tg = [];
    for (let i = 0; i < n; i++) { const a = punti[chiuso ? (i - 1 + n) % n : Math.max(0, i - 1)], b = punti[chiuso ? (i + 1) % n : Math.min(n - 1, i + 1)]; tg.push(norma(meno(b, a))); }
    let N = meno(su, per(tg[0], dot(su, tg[0]))); if (lung(N) < 1e-3) N = meno([1, 0, 0], per(tg[0], tg[0][0])); if (lung(N) < 1e-3) N = [0, 0, 1];
    for (let i = 0; i < n; i++) {
      N = norma(meno(N, per(tg[i], dot(N, tg[i])))); const B = croce(tg[i], N), riga = [];
      for (let j = 0; j <= lati; j++) { const a = Math.PI * 2 * (j % lati) / lati; riga.push(piu(punti[i], piu(per(N, Math.cos(a) * r(i)), per(B, Math.sin(a) * r(i) * piatto)))); }
      anelli.push(riga);
    }
    if (chiuso) anelli.push(anelli[0]);
    if (typeof fat === 'function' && !perPunto) for (let i = 0; i + 1 < anelli.length; i++) this.griglia([anelli[i], anelli[i + 1]], fat(i), { g, gira: true });
    else this.griglia(anelli, fat, { g, gira: true });
    if (tappi && !chiuso) { const f0 = perPunto ? fat(punti[0]) : typeof fat === 'function' ? fat(0) : fat, f1 = perPunto ? fat(punti[n - 1]) : typeof fat === 'function' ? fat(n - 2) : fat;
      if (r(0) > 1e-4) this.ventaglio(punti[0], anelli[0], f0, { fuori: per(tg[0], -1) });
      if (r(n - 1) > 1e-4) this.ventaglio(punti[n - 1], anelli[n - 1], f1, { fuori: tg[n - 1] }); }
  }
  // Un solido di rotazione attorno alla verticale che passa per c. Il profilo [raggio, quota, spigolo?] va disegnato dal basso
  // all'alto tenendo il fuori a destra; un punto con «spigolo» stacca le normali. fat: una fattura, o una funzione del tratto di profilo,
  // o (con «perPunto») una funzione del punto, o (con «perFaccia») una funzione del centro di ogni faccia. sx e sz schiacciano la pianta.
  tornio(profilo, lati, fat, { c = [0, 0, 0], sx = 1, sz = 1, perPunto = false, perFaccia = false } = {}) {
    const riga = k => { const p = profilo[k], out = []; for (let j = 0; j <= lati; j++) { const a = Math.PI * 2 * (j % lati) / lati; out.push([c[0] + p[0] * Math.cos(a) * sx, c[1] + p[1], c[2] + p[0] * Math.sin(a) * sz]); } return out; };
    let g = this.gruppo();
    for (let k = 0; k + 1 < profilo.length; k++) {
      if (perFaccia) { const a = riga(k), b = riga(k + 1); for (let j = 0; j < lati; j++) this.griglia([[a[j], a[j + 1]], [b[j], b[j + 1]]], fat([(a[j][0] + a[j + 1][0] + b[j][0] + b[j + 1][0]) / 4, (a[j][1] + b[j][1]) / 2, (a[j][2] + a[j + 1][2] + b[j][2] + b[j + 1][2]) / 4]), { g }); }
      else this.griglia([riga(k), riga(k + 1)], perPunto || typeof fat !== 'function' ? fat : fat(k), { g });
      if (profilo[k + 1][2]) g = this.gruppo();
    }
  }
  ellissoide(c, r, fat, lati = 8, fette = 5, opz = {}) {
    const profilo = []; for (let k = 0; k <= fette; k++) { const f = Math.PI * k / fette; profilo.push([Math.sin(f), -Math.cos(f) * r[1]]); }
    this.tornio(profilo, lati, fat, { c, sx: r[0], sz: r[2], ...opz });
  }
  // una lastra ritagliata: il contorno [x, y] nel piano xy, spessa da z0 a z1 (senza «bordo» restano le due facce)
  estruso(contorno, z0, z1, fat, bordo = true) {
    let c = contorno, area = 0; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) c = [...c].reverse();
    const tri = THREE.ShapeUtils.triangulateShape(c.map(p => new THREE.Vector2(p[0], p[1])), []), gA = this.gruppo(), gB = this.gruppo();
    const A = c.map(p => this.v(p[0], p[1], z1, fat, gA)), B = c.map(p => this.v(p[0], p[1], z0, fat, gB));
    for (const t of tri) { this.ind.push(A[t[0]], A[t[1]], A[t[2]]); this.ind.push(B[t[0]], B[t[2]], B[t[1]]); }
    if (bordo) for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; this.griglia([[[a[0], a[1], z0], [a[0], a[1], z1]], [[b[0], b[1], z0], [b[0], b[1], z1]]], fat); }
  }
  // un anello (copertone, salvagente, timone): centro, asse, raggio grande e piccolo
  toro(c, asse, R, r, fat, n = 10, lati = 5) {
    const a = norma(asse); let e1 = croce(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); e1 = norma(e1); const e2 = croce(a, e1), punti = [];
    for (let i = 0; i < n; i++) { const f = Math.PI * 2 * i / n; punti.push(piu(c, piu(per(e1, Math.cos(f) * R), per(e2, Math.sin(f) * R)))); }
    this.tubo(punti, r, lati, fat, { chiuso: true, su: a });
  }
  geometria() {
    const n = this.n, P = this.pos, chi = new Uint32Array(n), dove = new Map(), somma = [], ind = [];
    for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 4000) + ',' + Math.round(P[i * 3 + 1] * 4000) + ',' + Math.round(P[i * 3 + 2] * 4000) + ',' + this.gr[i]; let q = dove.get(k); if (q === undefined) { q = somma.length / 3; somma.push(0, 0, 0); dove.set(k, q); } chi[i] = q; }
    for (let t = 0; t < this.ind.length; t += 3) { const id = [this.ind[t], this.ind[t + 1], this.ind[t + 2]], q = id.map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      const u = meno(q[1], q[0]), w = meno(q[2], q[0]); let nn = croce(u, w); const l = lung(nn);
      // i triangoli schiacciati (dove lo scafo si chiude in punta) si buttano
      if (l < 1e-10) continue;
      nn = per(nn, 1 / l); ind.push(id[0], id[1], id[2]);
      for (let v = 0; v < 3; v++) { const e = meno(q[(v + 1) % 3], q[v]), f = meno(q[(v + 2) % 3], q[v]), peso = Math.acos(stringi(dot(e, f) / ((lung(e) * lung(f)) || 1), -1, 1)), o = chi[id[v]] * 3; somma[o] += nn[0] * peso; somma[o + 1] += nn[1] * peso; somma[o + 2] += nn[2] * peso; } }
    const N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const o = chi[i] * 3, l = Math.hypot(somma[o], somma[o + 1], somma[o + 2]) || 1; N[i * 3] = somma[o] / l; N[i * 3 + 1] = somma[o + 1] / l; N[i * 3 + 2] = somma[o + 2] / l; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); geo.setAttribute('luce', new THREE.Float32BufferAttribute(this.luc, 3));
    geo.setAttribute('fattura', new THREE.Float32BufferAttribute(this.fat, 4)); geo.setAttribute('doga', new THREE.Float32BufferAttribute(this.dog, 2));
    geo.setIndex(ind); geo.clearGroups(); geo.addGroup(0, ind.length, 0); geo.computeBoundingBox(); geo.computeBoundingSphere();
    return geo;
  }
}

// ---------------------------------------------------------------- lo scafo

// Lo scafo per sezioni. S.forma(x, lato) dà la sezione alla stazione x per il lato (+1 dritta, −1 sinistra):
//   { k: quota della chiglia, zc, yc: lo spigolo del fondo, b, s: mezza larghezza e quota del bordo, gonfio: la pancia del fianco }
// S.aperti sono i tratti [xa, xb] senza coperta (pozzetti, stive): lì si fanno falchetta, pelle di dentro, pagliolo e paratie.
// S.fasce divide il fianco in fasce di colore dal basso: [[0, fattura], [0.7, fattura]]. S.specchio chiude la poppa con una tavola.
// d dice quanto è fitta la maglia. Torna le funzioni che servono a posare il resto (quote della coperta, larghezze di dentro).
function scafo(m, S, d) {
  const { forma, aperti = [], fat, bolzone = 0.02, asse = 0.09, corsi = 5, spessore = 0.03 } = S, nf = S.fondo ?? d.fondo, ns = d.fianco, nc = d.coperta, ni = d.dentro;
  const fal = x => typeof S.falchetta === 'function' ? S.falchetta(x) : (S.falchetta ?? 0.06), pag = x => typeof S.pagliolo === 'function' ? S.pagliolo(x) : (S.pagliolo ?? 0);
  let xs = [...S.xs]; for (const z of aperti) xs.push(z[0], z[1]);
  xs = [...new Set(xs.map(x => Math.round(x * 1e4) / 1e4))].sort((a, b) => a - b);
  const x0 = xs[0];
  // un punto della pelle di fuori: t da 0 a 1 sul fondo (dalla chiglia allo spigolo), da 1 a 2 sul fianco (dallo spigolo al bordo)
  const punto = (x, l, t) => { const q = forma(x, l);
    if (t <= 1) return [x, lerp(q.k, q.yc, t), lerp(0, q.zc, t) * l];
    const u = t - 1, L = Math.hypot(q.b - q.zc, q.s - q.yc) || 1, p = (q.gonfio ?? 0) * 4 * u * (1 - u);
    return [x, lerp(q.yc, q.s, u) - p * (q.b - q.zc) / L, (lerp(q.zc, q.b, u) + p * (q.s - q.yc) / L) * l]; };
  // la mezza larghezza di fuori alla quota y, e quella di dentro (oltre lo spessore del fasciame, mai oltre la falchetta)
  const largo = (x, l, y) => { const q = forma(x, l); if (y >= q.yc) { const u = stringi((y - q.yc) / Math.max(1e-4, q.s - q.yc), 0, 1); return lerp(q.zc, q.b, u) + (q.gonfio ?? 0) * 4 * u * (1 - u); } return q.zc * stringi((y - q.k) / Math.max(1e-4, q.yc - q.k), 0, 1); };
  const dentro = (x, l, y) => Math.max(0.012, Math.min(forma(x, l).b - fal(x), largo(x, l, y) - spessore));
  // la coperta: f da −1 (bordo di sinistra) a +1 (bordo di dritta), col bolzone in mezzo
  const coperta = (x, f) => { const P = forma(x, -1), D = forma(x, 1); return [x, lerp(P.s, D.s, (f + 1) / 2) + bolzone * (P.b + D.b) * (1 - f * f), f * (f < 0 ? P.b : D.b)]; };
  const altoCoperta = (x, z) => { const q = forma(x, z < 0 ? -1 : 1); return coperta(x, stringi(z / Math.max(q.b, 1e-4), -1, 1))[1]; };
  const traverso = []; for (let j = 0; j <= nc; j++) traverso.push(-1 + 2 * j / nc);

  // la pelle di fuori
  const gFondo = m.gruppo();
  for (const l of [1, -1]) {
    const gF = S.chigliaViva ? m.gruppo() : gFondo, gS = S.spigoloMorbido ? gF : m.gruppo();
    m.griglia(xs.map(x => { const r = []; for (let j = 0; j <= nf; j++) r.push(punto(x, l, j / nf)); return r; }), fat.carena, { g: gF, gira: l < 0 });
    const fasce = S.fasce ?? [[0, fat.fianco]];
    fasce.forEach(([t0, f], k) => { const t1 = k + 1 < fasce.length ? fasce[k + 1][0] : 1, n = Math.max(1, Math.round(ns * (t1 - t0)));
      m.griglia(xs.map(x => { const r = []; for (let j = 0; j <= n; j++) r.push(punto(x, l, 1 + lerp(t0, t1, j / n))); return r; }), f, { g: gS, gira: l < 0, uq: (p, i, j) => [p[0], (1 - lerp(t0, t1, j / n)) * corsi] }); });
  }
  // la coperta e i tratti aperti
  const aperto = i => { const xm = (xs[i] + xs[i + 1]) / 2; return aperti.some(z => xm > z[0] && xm < z[1]); };
  const paratia = (x, versoPrua) => { const P = forma(x, -1), D = forma(x, 1), kP = Math.max(0, P.b - fal(x)) / Math.max(P.b, 1e-4), kD = Math.max(0, D.b - fal(x)) / Math.max(D.b, 1e-4), righe = [];
    righe.push(traverso.map(f => coperta(x, f * (f < 0 ? kP : kD))));
    for (let r = 0; r <= ni; r++) { const yP = lerp(P.s, pag(x), r / ni), yD = lerp(D.s, pag(x), r / ni); righe.push(traverso.map(f => { const u = (f + 1) / 2; return [x, lerp(yP, yD, u), lerp(-dentro(x, -1, yP), dentro(x, 1, yD), u)]; })); }
    m.griglia(righe, fat.paratia ?? fat.dentro, { fuori: [versoPrua ? 1 : -1, 0, 0], uq: p => [p[2], p[1] / asse] }); };
  for (let i = 0; i < xs.length - 1;) {
    let j = i; const ap = aperto(i); while (j < xs.length - 1 && aperto(j) === ap) j++;
    const tratto = xs.slice(i, j + 1); i = j;
    if (!ap) { m.griglia(tratto.map(x => traverso.map(f => coperta(x, f))), fat.coperta, { gira: true, uq: p => [p[0], p[2] / asse + 0.5] }); continue; }
    for (const l of [1, -1]) {
      m.griglia(tratto.map(x => { const q = forma(x, l); return [[x, q.s, l * q.b], [x, q.s, l * Math.max(0.012, q.b - fal(x))]]; }), fat.bordo, { gira: l < 0, uq: p => [p[0], p[2] / asse + 0.5] });
      m.griglia(tratto.map(x => { const q = forma(x, l), r = []; for (let k = 0; k <= ni; k++) { const y = lerp(q.s, pag(x), k / ni); r.push([x, y, l * dentro(x, l, y)]); } return r; }), fat.dentro, { gira: l < 0, uq: (p, a, k) => [p[0], k / ni * 3] });
    }
    m.griglia(tratto.map(x => { const y = pag(x), a = -dentro(x, -1, y), b = dentro(x, 1, y); return [[x, y, a], [x, y, (a + b) / 2], [x, y, b]]; }), fat.pagliolo, { gira: true, uq: p => [p[0], p[2] / (asse * 1.4) + 0.5] });
    paratia(tratto[0], true); paratia(tratto[tratto.length - 1], false);
  }
  // lo specchio di poppa
  if (S.specchio) { const righe = [];
    for (let j = 0; j <= nf; j++) righe.push([punto(x0, -1, j / nf), punto(x0, 1, j / nf)]);
    for (let j = 1; j <= ns; j++) righe.push([punto(x0, -1, 1 + j / ns), punto(x0, 1, 1 + j / ns)]);
    const f = fat.specchio ?? fat.fianco, uq = p => [p[2], p[1] / 0.13];
    m.griglia(righe, f, { fuori: [-1, 0, 0], uq });
    m.griglia([traverso.map(t => coperta(x0, t)), traverso.map(t => { const c = coperta(x0, t), P = forma(x0, -1), D = forma(x0, 1); return [x0, lerp(P.s, D.s, (t + 1) / 2), c[2]]; })], f, { fuori: [-1, 0, 0], uq }); }
  return { xs, forma, punto, largo, dentro, coperta, altoCoperta, pag, fal };
}
// il bottazzo: un tondino lungo il bordo, sui due fianchi
function bottazzo(m, sc, r, fat, { giu = 0.02, lati = 4, ogni = 1 } = {}) {
  for (const l of [1, -1]) m.tubo(sc.xs.filter((x, i) => i % ogni === 0 || i === sc.xs.length - 1).map(x => { const p = sc.punto(x, l, 2); return [p[0], p[1] - giu, p[2]]; }), r, lati, fat, { tappi: false });
}

// ---------------------------------------------------------------- la gente

// il gomito (o il ginocchio) di un arto di due ossa fra A e la meta T, piegato dalla parte di «polo»; torna la giuntura e dove arriva davvero l'estremità
function giuntura(A, T, l1, l2, polo) {
  const v = meno(T, A); let dd = lung(v); const u = dd > 1e-6 ? per(v, 1 / dd) : [0, -1, 0]; dd = stringi(dd, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.998);
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = norma(meno(polo, per(u, dot(polo, u))));
  return [piu(piu(A, per(u, a)), per(p, h)), piu(A, per(u, dd))];
}

// Una persona, in piedi o seduta. o.p è il bacino nel sistema della barca, o.verso l'angolo in cui guarda (0 = verso prua, +π/2 = verso dritta),
// o.busto quanto si piega in avanti, o.mani e o.piedi (facoltativi) dove stanno mani e caviglie [sinistra, destra], o.seduta l'altezza
// del bacino sul pavimento (se c'è, è seduta), o.abiti le fatture: { maglia (una, o due per le righe), pantaloni, pelle, capelli, scarpe,
// maniche: 'corte' | 'lunghe', corti: calzoni corti }, o.cappello 'paglia' | 'berretto'.
function persona(m, o, d) {
  if (d.lontano) return personaLontana(m, o);
  const k = (o.alta ?? 1.74) / 1.74, T = new THREE.Matrix4().makeRotationY(-(o.verso ?? 0)).setPosition(o.p[0], o.p[1], o.p[2]), Ti = T.clone().invert(), tmp = new THREE.Vector3();
  const loc = p => { tmp.set(p[0], p[1], p[2]).applyMatrix4(Ti); return [tmp.x, tmp.y, tmp.z]; };
  const A = o.abiti, fine = d.gente !== 'media', lt = fine ? 8 : 6, lg = fine ? 6 : 4, lb = fine ? 5 : 4, righe = Array.isArray(A.maglia), maglia = i => righe ? A.maglia[i % 2] : A.maglia;
  const b = o.busto ?? 0, sp = [Math.sin(b), Math.cos(b), 0], av = [Math.cos(b), -Math.sin(b), 0], lungo = h => per(sp, h * k);
  // gli anelli del busto: quota lungo la schiena, mezzo spessore, mezza larghezza, quanto sporge in avanti
  const TAB = [[-0.08, 0.1, 0.158, 0], [0.02, 0.108, 0.166, 0], [0.11, 0.098, 0.15, 0.004], [0.22, 0.097, 0.146, 0.008], [0.36, 0.112, 0.168, 0.012], [0.46, 0.098, 0.182, 0.004], [0.525, 0.058, 0.082, 0]];
  const anello = h => { let i = 0; while (i < TAB.length - 2 && h > TAB[i + 1][0]) i++; const t = stringi((h - TAB[i][0]) / (TAB[i + 1][0] - TAB[i][0]), 0, 1), rx = lerp(TAB[i][1], TAB[i + 1][1], t) * k, rz = lerp(TAB[i][2], TAB[i + 1][2], t) * k * (o.larga ?? 1), c = piu(lungo(h), per(av, lerp(TAB[i][3], TAB[i + 1][3], t) * k)), out = [];
    for (let j = 0; j <= lt; j++) { const a = Math.PI * 2 * (j % lt) / lt; out.push(piu(c, piu(per(av, Math.cos(a) * rx), [0, 0, Math.sin(a) * rz]))); } return out; };
  m.con(T, () => {
    const gB = m.gruppo();
    m.griglia([-0.08, 0.02, 0.11].map(anello), A.pantaloni, { g: gB });
    m.ventaglio(lungo(-0.08), anello(-0.08), A.pantaloni, { fuori: [0, -1, 0] });
    if (righe) { const n = 10; for (let i = 0; i < n; i++) m.griglia([anello(lerp(0.11, 0.525, i / n)), anello(lerp(0.11, 0.525, (i + 1) / n))], maglia(i), { g: gB }); }
    else m.griglia([0.11, 0.22, 0.36, 0.46, 0.525].map(anello), A.maglia, { g: gB });
    m.tubo([lungo(0.5), lungo(0.61)], 0.046 * k, lb, A.pelle, { tappi: false });
    // la testa: i capelli sono le facce in alto e dietro
    const tc = piu(lungo(0.695), per(av, 0.012 * k)), capelli = A.capelli;
    m.ellissoide(tc, [0.093 * k, 0.118 * k, 0.08 * k], p => { const x = (p[0] - tc[0]) / k, y = (p[1] - tc[1]) / k; return y > 0.06 || (y > 0 && x < 0.05) || (x < -0.03 && y > -0.075) ? capelli : A.pelle; }, fine ? 8 : 6, fine ? 6 : 4, { perFaccia: true });
    if (o.cappello === 'paglia') m.tornio([[0.085, 0], [0.172, 0, 1], [0.172, 0.014, 1], [0.1, 0.014, 1], [0.1, 0.048, 1], [0.097, 0.086, 1], [0, 0.09]].map(p => [p[0] * k, p[1] * k, p[2]]), fine ? 10 : 6, i => i === 3 ? (A.nastro ?? FAT.nastroRosso) : FAT.paglia, { c: [tc[0], tc[1] + 0.07 * k, tc[2]] });
    if (o.cappello === 'berretto') { const f = A.berretto ?? FAT.nero; m.tornio([[0.098, 0], [0.097, 0.04], [0.075, 0.082], [0, 0.098]].map(p => [p[0] * k, p[1] * k]), fine ? 8 : 6, f, { c: [tc[0] - 0.004 * k, tc[1] + 0.045 * k, tc[2]], sz: 0.9 });
      m.scatola(tc[0] + 0.07 * k, tc[0] + 0.17 * k, tc[1] + 0.045 * k, tc[1] + 0.058 * k, tc[2] - 0.07 * k, tc[2] + 0.07 * k, f); }
    for (const s of [-1, 1]) {
      // il braccio: spalla, gomito, polso; la manica fin dove arriva, poi la pelle
      const S = piu(lungo(0.455), [0, 0, s * 0.178 * k * (o.larga ?? 1)]), meta = o.mani?.[s < 0 ? 0 : 1] ? loc(o.mani[s < 0 ? 0 : 1]) : o.seduta != null ? [0.23 * k, 0.07 * k, s * 0.1 * k] : piu(S, [0.035 * k, -0.52 * k, s * 0.04 * k]);
      const [G, W] = giuntura(S, meta, 0.28 * k, 0.25 * k, [-0.5, -0.5, s * 0.75]), lunghe = A.maniche === 'lunghe', nA = righe ? 4 : 2, nB = righe && lunghe ? 4 : 1, pts = [], rr = [], ff = [];
      // gomito e ginocchio si fanno in due punti, perché il tubo non si strozzi dove l'arto è piegato
      const Ga = piu(G, per(norma(meno(S, G)), 0.035 * k)), Gb = piu(G, per(norma(meno(W, G)), 0.035 * k));
      for (let i = 0; i < nA; i++) { pts.push(fra(S, Ga, i / nA)); rr.push(lerp(0.05, 0.042, i / nA) * k); ff.push(lunghe || i / nA < 0.6 ? maglia(i + 1) : A.pelle); }
      pts.push(Ga, Gb); rr.push(0.041 * k, 0.04 * k); ff.push(lunghe ? maglia(nA + 1) : A.pelle);
      for (let i = 1; i <= nB; i++) { pts.push(fra(Gb, W, i / nB)); rr.push(lerp(0.04, 0.03, i / nB) * k); ff.push(lunghe ? maglia(nA + 1 + i) : A.pelle); }
      m.tubo(pts, rr, lb, i => ff[i], { tappi: false });
      m.ellissoide(piu(W, per(norma(meno(W, G)), 0.04 * k)), [0.036 * k, 0.045 * k, 0.036 * k], A.pelle, fine ? 5 : 4, 3);
      // la gamba: anca, ginocchio, caviglia; poi la scarpa
      const H = [0, -0.05 * k, s * 0.085 * k], pm = o.piedi?.[s < 0 ? 0 : 1] ? loc(o.piedi[s < 0 ? 0 : 1]) : o.seduta != null ? [0.4 * k, -o.seduta + 0.08 * k, s * 0.11 * k] : [0.01, -0.84 * k, s * 0.1 * k];
      const [K, C] = giuntura(H, pm, 0.42 * k, 0.42 * k, [1, 0.3, s * 0.1]);
      const Ka = piu(K, per(norma(meno(H, K)), 0.05 * k)), Kb = piu(K, per(norma(meno(C, K)), 0.05 * k));
      m.tubo([H, Ka, Kb, C], [0.08 * k, 0.06 * k, 0.055 * k, 0.042 * k], lg, i => i >= 1 && A.corti ? A.pelle : A.pantaloni, { tappi: false });
      m.ellissoide([C[0] + 0.055 * k, C[1] - 0.038 * k, C[2]], [0.125 * k, 0.045 * k, 0.05 * k], A.scarpe ?? FAT.scarpa, fine ? 6 : 4, 3);
    }
  });
}
// da lontano: un prisma per le gambe, uno per il busto, la testa
function personaLontana(m, o) {
  const k = (o.alta ?? 1.74) / 1.74, T = new THREE.Matrix4().makeRotationY(-(o.verso ?? 0)).setPosition(o.p[0], o.p[1], o.p[2]), A = o.abiti, b = o.busto ?? 0;
  m.con(T, () => {
    const cima = [Math.sin(b) * 0.5 * k, Math.cos(b) * 0.5 * k, 0];
    if (o.seduta == null) m.tubo([[0, -0.9 * k, 0], [0, 0.05 * k, 0]], [0.1 * k, 0.14 * k], 4, A.pantaloni, { su: [1, 0, 1] });
    m.tubo([[0, 0.02 * k, 0], cima], [0.15 * k, 0.16 * k], 4, Array.isArray(A.maglia) ? { ...A.maglia[0], c: fra(A.maglia[0].c, A.maglia[1].c, 0.5) } : A.maglia, { su: [1, 0, 1] });
    m.tornio([[0, 0.5 * k], [0.085 * k, 0.56 * k], [0.085 * k, 0.72 * k], [0, 0.79 * k]], 4, o.cappello === 'paglia' ? FAT.paglia : o.cappello === 'berretto' ? (A.berretto ?? FAT.nero) : A.capelli, { c: [cima[0], 0, 0] });
  });
}
// i vestiti di un passante qualunque, scelti da un numero
function vestiti(n, altro = {}) {
  return { maglia: STOFFE[n % STOFFE.length], pantaloni: CALZONI[(n * 3 + 1) % CALZONI.length], pelle: FAT.pelle[n % FAT.pelle.length], capelli: FAT.capelli[(n * 2 + 1) % FAT.capelli.length], corti: n % 3 === 1, maniche: n % 4 === 2 ? 'lunghe' : 'corte', ...altro };
}

// ---------------------------------------------------------------- la gondola

// Undici metri per uno e quarantadue, nera lucida. Il fondo è piatto e arcuato (a mezzaluna: prua e poppa stanno fuori dall'acqua),
// il fianco sinistro è più largo del destro di una spanna e la barca sta sbandata a dritta. A prua il ferro col pettine, a poppa il riccio.
// o.passeggeri: quanti (0, 2, 4) se è in servizio col gondoliere; senza, è ormeggiata col telo blu sopra i sedili.
function gondola(m, o, d) {
  const sA = curva([[-5.42, 1.12], [-5.0, 0.93], [-4.4, 0.74], [-3.5, 0.58], [-2.2, 0.47], [-0.5, 0.42], [1.0, 0.42], [2.3, 0.46], [3.4, 0.55], [4.3, 0.68], [4.9, 0.8], [5.25, 0.9]]);
  const kA = curva([[-5.42, 1.05], [-5.0, 0.8], [-4.4, 0.5], [-3.6, 0.2], [-2.8, 0.02], [-2.0, -0.1], [-1.0, -0.16], [0, -0.18], [1.2, -0.15], [2.2, -0.06], [3.0, 0.06], [3.8, 0.24], [4.5, 0.46], [5.0, 0.68], [5.25, 0.84]]);
  const fA = curva([[-5.42, 0], [-5.3, 0.045], [-5.0, 0.1], [-4.2, 0.3], [-3.2, 0.58], [-2.0, 0.86], [-0.8, 0.99], [-0.2, 1], [1.0, 0.95], [2.2, 0.78], [3.2, 0.56], [4.2, 0.3], [4.9, 0.11], [5.15, 0.04], [5.25, 0]]);
  const forma = (x, l) => { const ff = fA(x), b = (l < 0 ? 0.8 : 0.62) * ff, k = kA(x); return { k, s: Math.max(sA(x), k + 0.02), b, zc: b * lerp(0.3, 0.66, ff), yc: k + 0.012 + 0.03 * (1 - ff), gonfio: 0.025 * ff }; };
  const servizio = o.passeggeri != null, R = new THREE.Matrix4().makeRotationX(o.sbanda), tmp = new THREE.Vector3(), gira = p => { tmp.set(p[0], p[1], p[2]).applyMatrix4(R); return [tmp.x, tmp.y, tmp.z]; };
  const POZZO = [-2.1, 2.3], FORCOLA = [-2.95, 0.31], PAG = 0.045;
  let sc = null, perno = null;
  m.con(R, () => {
    sc = scafo(m, { xs: stazioni(-5.42, 5.25, d.lontano ? 12 : 36), forma, aperti: servizio && !d.lontano ? [POZZO] : [], falchetta: 0.045, pagliolo: PAG, bolzone: 0.05, corsi: 4,
      fat: { carena: FAT.lacca, fianco: FAT.lacca, coperta: FAT.lacca, bordo: FAT.lacca, dentro: FAT.laccaDentro, pagliolo: FAT.assiScure } }, d);
    // il ferro di prua: la lama con le sei punte in avanti, una indietro, e in cima il corno
    // (il contorno si disegna dal piede, su per il davanti, e giù per il dietro)
    const fx = 5.25, fy = 0.9, lama = [[0.06, -0.14], [0.1, -0.02], [0.105, 0.1]];
    if (d.lontano) lama.push([0.105, 0.115], [0.26, 0.115], [0.26, 0.405], [0.105, 0.405]);
    else for (let i = 0; i < 6; i++) { const y = 0.115 + i * 0.052; lama.push([0.105, y], [0.31, y], [0.31, y + 0.03], [0.105, y + 0.03]); }
    const corno = [[0.105, 0.44], [0.17, 0.475], [0.25, 0.485], [0.33, 0.47], [0.395, 0.44], [0.43, 0.52], [0.445, 0.62], [0.435, 0.72], [0.4, 0.81], [0.34, 0.885], [0.26, 0.93], [0.17, 0.945], [0.09, 0.925], [0.03, 0.875], [0, 0.8], [0.005, 0.72], [-0.005, 0.63], [-0.025, 0.55], [-0.035, 0.47]];
    lama.push(...(d.lontano ? corno.filter((p, i) => i % 2 === 0) : corno), [-0.04, 0.36]);
    if (!d.lontano) lama.push([-0.04, 0.33], [-0.18, 0.33], [-0.18, 0.298], [-0.04, 0.298]);
    lama.push([-0.045, 0.1], [-0.07, -0.04], [-0.03, -0.15]);
    m.estruso(lama.map(p => [fx + p[0] * 0.85, fy + p[1] * 0.9]), -0.009, 0.009, FAT.ferroPrua, !d.lontano);
    if (!d.lontano) {
      // la lama scende lungo l'asta di prua; a poppa il riccio
      m.tubo([4.25, 4.5, 4.75, 5.0, 5.2, 5.3].map(x => [x, kA(Math.min(x, 5.25)) - 0.012 + Math.max(0, x - 5.25) * 0.9, 0]), 0.016, 4, FAT.acciaio, { piatto: 0.6, su: [0, 0, 1] });
      m.tubo([[-5.39, 1.09, 0], [-5.47, 1.19, 0], [-5.46, 1.3, 0], [-5.38, 1.35, 0], [-5.31, 1.31, 0], [-5.33, 1.25, 0]], [0.014, 0.014, 0.013, 0.012, 0.011, 0.009], 4, FAT.acciaio, { su: [0, 0, 1] });
      // il fanale sulla coperta di prua
      const yl = sc.altoCoperta(2.85, 0) - 0.01;
      m.tornio([[0.035, 0], [0.035, 0.02, 1], [0.012, 0.03], [0.012, 0.11, 1], [0.03, 0.11]], 6, FAT.ottone, { c: [2.85, yl, 0] });
      m.tornio([[0.03, 0.11], [0.042, 0.15], [0.03, 0.2, 1]], 6, FAT.lampada, { c: [2.85, yl, 0] });
      m.tornio([[0.034, 0.2], [0.012, 0.225], [0, 0.245]], 6, FAT.ottone, { c: [2.85, yl, 0] });
    }
    if (servizio && !d.lontano) {
      const zi = (x, l, y) => sc.dentro(x, l, y) - 0.015, yp = x => sc.pag(x);
      // il divano in fondo al pozzetto: cassa nera, cuscino e schienale di velluto rosso, il filo d'ottone in cima
      m.scatola(-2.04, -1.4, yp(-1.7), 0.23, -zi(-1.7, -1, 0.2), zi(-1.7, 1, 0.2), FAT.laccaDentro, 'y-');
      m.scatola(-2.0, -1.37, 0.23, 0.305, -zi(-1.7, -1, 0.28) + 0.015, zi(-1.7, 1, 0.28) - 0.015, FAT.velluto, 'y-');
      const zP = zi(-2.0, -1, 0.42), zD = zi(-2.0, 1, 0.42);
      m.con(new THREE.Matrix4().makeTranslation(-1.99, 0.28, 0).multiply(new THREE.Matrix4().makeRotationZ(0.26)), () => {
        m.scatola(-0.06, 0, 0, 0.46, -zP, zD, FAT.laccaDentro);
        m.scatola(0, 0.055, 0.03, 0.37, -zP + 0.03, zD - 0.03, FAT.velluto, 'x-');
        m.scatola(-0.068, 0.008, 0.46, 0.482, -zP - 0.008, zD + 0.008, FAT.ottone);
      });
      // i due seggiolini e la panchetta davanti
      for (const l of [-1, 1]) { const z1 = zi(-0.46, l, 0.2), a = l * (z1 - 0.3), b = l * z1;
        m.scatola(-0.62, -0.3, yp(-0.46), 0.2, Math.min(a, b), Math.max(a, b), FAT.laccaDentro, 'y-'); m.scatola(-0.605, -0.315, 0.2, 0.25, Math.min(a, b) + 0.015, Math.max(a, b) - 0.015, FAT.velluto, 'y-'); }
      m.scatola(0.95, 1.2, 0.17, 0.22, -zi(1.07, -1, 0.2), zi(1.07, 1, 0.2), FAT.laccaDentro);
      m.scatola(0.965, 1.185, 0.22, 0.265, -zi(1.07, -1, 0.2) + 0.03, zi(1.07, 1, 0.2) - 0.03, FAT.velluto, 'y-');
      // il tappeto sul pagliolo
      m.griglia([-1.38, -0.8, -0.2, 0.4, 0.92].map(x => [[x, yp(x) + 0.012, -0.3], [x, yp(x) + 0.012, 0.22]]), FAT.tappeto, { gira: true });
      // i cavalli d'ottone a mezza barca
      for (const l of [-1, 1]) { const q = forma(-0.95, l); m.tornio([[0.02, 0], [0.03, 0.03], [0.017, 0.06], [0.028, 0.09], [0, 0.118]], 6, FAT.ottone, { c: [-0.95, q.s - 0.005, l * (q.b - 0.03)] }); }
      // la forcola, a dritta: il braccio di noce col morso dove appoggia il remo
      const yf = sc.altoCoperta(FORCOLA[0], FORCOLA[1]) - 0.015;
      m.con(new THREE.Matrix4().makeTranslation(FORCOLA[0], yf, FORCOLA[1]), () => m.estruso([[-0.05, 0], [0.05, 0], [0.045, 0.2], [0.07, 0.36], [0.13, 0.47], [0.14, 0.56], [0.09, 0.65], [0, 0.66], [-0.05, 0.6], [-0.02, 0.52], [0.03, 0.5], [0.02, 0.44], [-0.05, 0.4], [-0.07, 0.3], [-0.06, 0.15]], -0.028, 0.028, FAT.noce));
      perno = [FORCOLA[0] - 0.01, yf + 0.475, FORCOLA[1]];
    }
    if (servizio && d.lontano) { const yf = sc.altoCoperta(FORCOLA[0], FORCOLA[1]); m.scatola(FORCOLA[0] - 0.04, FORCOLA[0] + 0.07, yf, yf + 0.62, FORCOLA[1] - 0.025, FORCOLA[1] + 0.025, FAT.noce, 'y-'); perno = [FORCOLA[0] - 0.01, yf + 0.475, FORCOLA[1]];
      m.scatola(-2.0, -1.4, 0.36, 0.66, -0.5, 0.4, FAT.velluto, 'y-'); }
    if (!servizio) {
      // il telo blu teso da un bordo all'altro sopra i sedili, più alto dove sotto c'è lo schienale
      const xa = -2.3, xb = 2.5, n = d.lontano ? 5 : 14, righe = [];
      for (let i = 0; i <= n; i++) { const x = lerp(xa, xb, i / n), P = forma(x, -1), D = forma(x, 1), capo = liscio(0, 0.35, x - xa) * liscio(0, 0.35, xb - x), h = (0.1 + 0.2 * Math.exp(-(((x + 1.8) / 0.55) ** 2)) + 0.025 * Math.sin(x * 3.1)) * capo + 0.012;
        righe.push([[x, P.s - 0.07 * capo, -(P.b + 0.02)], [x, P.s + 0.012, -P.b], [x, lerp(P.s, D.s, 0.25) + h * 0.72, -P.b * 0.5], [x, (P.s + D.s) / 2 + h, 0], [x, lerp(P.s, D.s, 0.75) + h * 0.72, D.b * 0.5], [x, D.s + 0.012, D.b], [x, D.s - 0.07 * capo, D.b + 0.02]]); }
      m.griglia(righe, FAT.teloBlu, { gira: true, uq: p => [p[2], p[0] / 1.15] });
    }
  });
  if (!servizio) return;
  // il remo: appoggiato nel morso della forcola, la pala nell'acqua dietro a dritta, il girone nelle mani del gondoliere
  const N = gira(perno), u = norma([-0.679, -0.519, 0.519]), capo = piu(N, per(u, -1.3)), pala = piu(N, per(u, 1.72)), punta = piu(N, per(u, 2.9));
  m.tubo([capo, pala], [0.02, 0.024], d.lontano ? 3 : 5, FAT.remo);
  { const su = norma(meno([0, 1, 0], per(u, u[1]))), lato = croce(u, su), B = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(...su), new THREE.Vector3(...lato)).setPosition(pala[0], pala[1], pala[2]);
    m.con(B, () => m.scatola(-0.05, 1.18, -0.06, 0.06, -0.011, 0.011, FAT.remoPala, d.lontano ? 'x-x+y-y+' : '')); }
  // il gondoliere in piedi sulla coperta di poppa, un passo dietro lo schienale: maglia a righe, pantaloni scuri, cappello di paglia col nastro
  const blu = o.righe !== 'rosse', piede = gira([-2.62, sc.altoCoperta(-2.62, -0.2), -0.2]), kg = 1.02;
  persona(m, { p: [piede[0], piede[1] + 0.92 * kg, piede[2]], alta: 1.74 * kg, verso: 0.05, busto: 0.16, mani: [piu(N, per(u, -1.16)), piu(N, per(u, -0.74))],
    piedi: [[piede[0] + 0.2, piede[1] + 0.08, piede[2] - 0.09], [piede[0] - 0.16, piede[1] + 0.08, piede[2] + 0.1]], cappello: 'paglia',
    abiti: { maglia: [FAT.rigaBianca, blu ? FAT.rigaBlu : FAT.rigaRossa], maniche: 'corte', pantaloni: FAT.pantaloniNeri, pelle: FAT.pelle[1], capelli: FAT.capelli[0], nastro: blu ? FAT.nastroBlu : FAT.nastroRosso } }, d);
  // i passeggeri: due sul divano, gli altri due sui seggiolini
  const posti = [[-1.72, 0.4, -0.27, 0, -0.14], [-1.72, 0.4, 0.2, 0, -0.14], [-0.47, 0.345, -0.4, 0.3, 0], [-0.47, 0.345, 0.3, -0.3, 0]];
  for (let i = 0; i < Math.min(o.passeggeri, posti.length); i++) { const q = posti[i], p = gira([q[0], q[1], q[2]]), suolo = gira([q[0] + 0.4, sc.pag(q[0] + 0.4), q[2]])[1];
    persona(m, { p, verso: q[3], busto: q[4], seduta: p[1] - suolo, alta: 1.62 + ((i * 7 + o.passeggeri) % 5) * 0.035, abiti: vestiti(i * 3 + o.passeggeri), cappello: (i + o.passeggeri) % 4 === 3 ? 'berretto' : null }, d); }
}

// ---------------------------------------------------------------- il battello di linea

// Ventitré metri per quattro e venti: scafo scuro con la fascia (ricolorabile), cabina di guida a prua, l'imbarco coperto, la cabina
// dei passeggeri con la fila continua di finestrini, i due ponti aperti con le ringhiere e il tettuccio piano. Nessuna scritta.
function battello(m, o, d) {
  const sA = curva([[-11.5, 1.02], [-9, 0.92], [0, 0.9], [6, 0.94], [9, 1.08], [10.6, 1.26], [11.5, 1.4]]);
  const kA = curva([[-11.5, 0.5], [-11.0, 0.05], [-10.2, -0.28], [-9, -0.42], [7.5, -0.45], [9.5, -0.36], [10.6, -0.05], [11.2, 0.55], [11.5, 1.32]]);
  const bA = curva([[-11.5, 0], [-11.42, 0.53], [-11.2, 1.0], [-10.8, 1.46], [-10.2, 1.84], [-9.2, 2.08], [-7.5, 2.1], [5.5, 2.1], [7.2, 2.0], [8.6, 1.72], [9.7, 1.3], [10.6, 0.78], [11.2, 0.32], [11.5, 0]]);
  const forma = (x, l) => { const b = bA(x), k = kA(x), s = Math.max(sA(x), k + 0.03); return { k, s, b, zc: b * (0.86 - 0.3 * liscio(6.5, 11.5, x)), yc: k + Math.min(0.42, 0.45 * (s - k)), gonfio: 0.03 }; };
  const xs = d.lontano ? [-11.5, -11.3, -10.6, -9.2, -5, 0, 5.5, 7.6, 9.2, 10.4, 11.1, 11.5] : [-11.5, -11.42, -11.2, -10.8, -10.2, -9.2, -7.6, -5, -2.5, 0, 2.4, 5, 6.9, 7.8, 8.6, 9.3, 9.9, 10.4, 10.8, 11.1, 11.35, 11.5];
  const sc = scafo(m, { xs, forma, bolzone: 0.008, spigoloMorbido: true, corsi: 1, fondo: d.lontano ? 1 : 2, fasce: [[0, FAT.scafoScuro], [0.62, FAT.fascia]], fat: { carena: p => p[1] < 0.08 ? FAT.carena : FAT.scafoScuro, coperta: FAT.ponte } }, d);
  if (!d.lontano) bottazzo(m, sc, 0.07, FAT.gomma, { giu: 0.03 });
  const muro = (xa, za, xb, zb, y0, y1, f, fuori) => m.griglia([[[xa, y0, za], [xa, y1, za]], [[xb, y0, zb], [xb, y1, zb]]], f, { fuori });
  // una cabina: zoccolo chiaro, fascia di vetro continua coi montanti, cornice; sui quattro lati
  const cabina = (xa, xb, z, y0, yv0, yv1, y1, passo) => {
    for (const l of [-1, 1]) { muro(xa, l * z, xb, l * z, y0, yv0, FAT.bianco, [0, 0, l]); muro(xa, l * z, xb, l * z, yv0, yv1, FAT.vetroAcceso, [0, 0, l]); muro(xa, l * z, xb, l * z, yv1, y1, FAT.bianco, [0, 0, l]);
      if (!d.lontano) { const n = Math.max(1, Math.round((xb - xa) / passo)); for (let i = 0; i <= n; i++) { const x = lerp(xa + 0.04, xb - 0.04, i / n); m.scatola(x - 0.04, x + 0.04, yv0, yv1, l > 0 ? z : -z - 0.025, l > 0 ? z + 0.025 : -z, FAT.bianco, l > 0 ? 'z-y-y+' : 'z+y-y+'); } } }
    for (const [x, v] of [[xa, -1], [xb, 1]]) { muro(x, -z, x, z, y0, yv0, FAT.bianco, [v, 0, 0]); muro(x, -z, x, z, yv0, yv1, FAT.vetroAcceso, [v, 0, 0]); muro(x, -z, x, z, yv1, y1, FAT.bianco, [v, 0, 0]);
      if (!d.lontano) for (const zz of [-z + 0.04, -z / 3, z / 3, z - 0.04]) m.scatola(v > 0 ? x : x - 0.025, v > 0 ? x + 0.025 : x, yv0, yv1, zz - 0.04, zz + 0.04, FAT.bianco, v > 0 ? 'x-y-y+' : 'x+y-y+'); }
  };
  const Y = 0.86;
  cabina(-7.6, 2.4, 1.93, Y, 1.72, 2.6, 3.0, 1.02);
  cabina(5.0, 6.9, 1.22, Y, 2.05, 2.86, 3.28, 0.95);
  m.scatola(-8.3, 5.05, 3.0, 3.1, -2.06, 2.06, FAT.tetto, '', { facce: { 'y-': FAT.bianco } });
  m.scatola(4.9, 7.06, 3.28, 3.36, -1.33, 1.33, FAT.tetto, '', { facce: { 'y-': FAT.bianco } });
  if (d.lontano) return;
  // le porte delle due cabine, sull'imbarco
  m.quadro([2.41, 0.92, -0.42], [2.41, 0.92, 0.42], [2.41, 2.72, 0.42], [2.41, 2.72, -0.42], FAT.vetro);
  m.quadro([-7.61, 0.92, 0.42], [-7.61, 0.92, -0.42], [-7.61, 2.72, -0.42], [-7.61, 2.72, 0.42], FAT.vetro);
  // l'imbarco, coperto dal tettuccio: le murate ai due capi, i montanti, le sbarre del cancello, le lampade
  for (const l of [-1, 1]) { const z = l * 2.0;
    m.scatola(2.4, 3.0, 0.88, 1.85, z - 0.03, z + 0.03, FAT.bianco, 'y-'); m.scatola(4.4, 5.0, 0.88, 1.85, z - 0.03, z + 0.03, FAT.bianco, 'y-');
    for (const x of [3.0, 4.4]) m.tubo([[x, 0.9, z], [x, 3.0, z]], 0.035, 5, FAT.acciaio, { tappi: false });
    for (const y of [1.3, 1.78]) m.tubo([[3.0, y, z], [4.4, y, z]], 0.02, 4, FAT.acciaio, { tappi: false });
    m.tubo([[-8.22, 0.95, z], [-8.22, 3.0, z]], 0.035, 5, FAT.acciaio, { tappi: false }); }
  for (const x of [3.2, 4.0]) m.scatola(x, x + 0.3, 2.975, 3.0, -0.15, 0.15, FAT.lampada, 'y+');
  // la ringhiera di prua: corrimano e traverso sui candelieri, chiusa in punta
  const giro = h => { const lato = l => [6.95, 7.8, 8.6, 9.4, 10.1, 10.7, 11.12].map(x => [x, sA(x) + h, l * Math.max(0.06, bA(x) - 0.1)]); return [...lato(-1), [11.38, sA(11.38) + h, 0], ...lato(1).reverse()]; };
  m.tubo(giro(0.95), 0.022, 4, FAT.acciaio); m.tubo(giro(0.5), 0.016, 4, FAT.acciaio);
  giro(0).forEach(p => m.tubo([[p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.95, p[2]]], 0.018, 4, FAT.acciaio, { tappi: false }));
  // la ringhiera di poppa, tonda
  const tondo = h => { const out = [[-7.65, 0, -1.98]]; for (let a = -90; a <= 90; a += 22.5) { const f = a * Math.PI / 180; out.push([-9.1 - 2.28 * Math.cos(f), 0, 1.98 * Math.sin(f)]); } out.push([-7.65, 0, 1.98]); return out.map(p => [p[0], sA(p[0]) + h, p[2]]); };
  m.tubo(tondo(0.95), 0.022, 4, FAT.acciaio); m.tubo(tondo(0.5), 0.016, 4, FAT.acciaio);
  tondo(0).forEach(p => m.tubo([[p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.95, p[2]]], 0.018, 4, FAT.acciaio, { tappi: false }));
  // le panche: due file a prua, una in giro a poppa
  const panca = (x, z0, z1, versoPrua = 1) => { const y = sc.altoCoperta(x, 0) - 0.02; m.scatola(x - 0.22, x + 0.22, y + 0.4, y + 0.45, z0, z1, FAT.panca); m.scatola(x - versoPrua * 0.27, x - versoPrua * 0.22, y + 0.45, y + 0.86, z0, z1, FAT.panca);
    for (const z of [z0 + 0.1, z1 - 0.1]) m.scatola(x - 0.2, x + 0.2, y, y + 0.4, z - 0.02, z + 0.02, FAT.ferro, 'y-y+'); };
  panca(8.05, -1.3, -0.15); panca(8.05, 0.15, 1.3); panca(9.2, -1.0, -0.12); panca(9.2, 0.12, 1.0); panca(-10.55, -1.15, 1.15);
  for (const l of [-1, 1]) { const y = 0.92; m.scatola(-10.0, -8.5, y + 0.38, y + 0.43, l * 1.4 - 0.2, l * 1.4 + 0.2, FAT.panca); m.scatola(-10.0, -8.5, y, y + 0.38, l * 1.55 - 0.03, l * 1.55 + 0.03, FAT.ferro, 'y-y+'); }
  // le bitte, l'albero col fanale bianco, le luci di via (rossa a sinistra, verde a dritta), la luce di poppa, i salvagenti
  for (const [x, z] of [[10.45, 0], [-10.95, 0.6], [-10.95, -0.6]]) m.tornio([[0.07, 0], [0.07, 0.2, 1], [0.1, 0.22], [0.1, 0.27, 1], [0, 0.28]], 6, FAT.ferro, { c: [x, sc.altoCoperta(x, z) - 0.01, z] });
  m.tubo([[5.95, 3.36, 0], [5.95, 4.3, 0]], [0.035, 0.022], 5, FAT.bianco); m.ellissoide([5.95, 4.36, 0], [0.06, 0.07, 0.06], FAT.fanale, 6, 4);
  m.scatola(6.3, 6.52, 3.06, 3.2, -1.36, -1.22, FAT.rossoVia); m.scatola(6.3, 6.52, 3.06, 3.2, 1.22, 1.36, FAT.verdeVia);
  m.scatola(-8.34, -8.3, 2.84, 2.96, -0.08, 0.08, FAT.fanale, 'x+');
  for (const l of [-1, 1]) m.toro([5.95, 1.5, l * 1.25], [0, 0, 1], 0.27, 0.055, FAT.salvagente, 10, 4);
  for (const x of [-4.2, -0.6]) m.scatola(x, x + 0.9, 3.1, 3.24, -0.4, 0.4, FAT.bianco, 'y-');
  // la gente: il marinaio all'imbarco, chi aspetta in piedi, chi sta seduto fuori
  const dg = { ...d, gente: 'media' }, yp = (x, z) => sc.altoCoperta(x, z) - 0.02;
  const inPiedi = (x, z, verso, n, altro) => { const k = 0.95 + (n % 5) * 0.022; persona(m, { p: [x, yp(x, z) + 0.92 * k, z], alta: 1.74 * k, verso, abiti: vestiti(n), ...altro }, dg); };
  const seduto = (x, z, verso, n) => { const k = 0.94 + (n % 4) * 0.025; persona(m, { p: [x, yp(x, z) + 0.54, z], alta: 1.74 * k, verso, seduta: 0.54, busto: -0.06, abiti: vestiti(n), cappello: n % 5 === 0 ? 'berretto' : null }, dg); };
  inPiedi(3.75, 1.55, Math.PI / 2, 2, { abiti: { maglia: fa('#dfe6ee', 0.85), pantaloni: fa('#1d2433', 0.85), pelle: FAT.pelle[0], capelli: FAT.capelli[1], maniche: 'corte' }, mani: [[3.55, yp(3.7, 1.9) + 0.9, 1.95], null] });
  inPiedi(3.3, -0.7, 0.4, 5); inPiedi(4.2, 0.2, 2.6, 8); inPiedi(-9.4, 0.3, 3.3, 11); inPiedi(10.2, -0.35, 0.2, 4);
  seduto(8.1, -0.75, 0, 1); seduto(8.1, 0.7, 0, 6); seduto(9.25, 0.5, 0, 9); seduto(-10.5, -0.5, 0, 7); seduto(-9.3, 1.42, -Math.PI / 2, 3);
}

// ---------------------------------------------------------------- il motoscafo taxi

// Nove metri per due e venti, di mogano verniciato: prua lunga e affilata, il parabrezza, il posto di guida, la cabina bassa
// coi finestrini e il tetto chiaro, il pozzetto a poppa coi divanetti (ricolorabili), lo specchio di poppa. o.conducente: c'è chi guida.
function taxi(m, o, d) {
  const sA = curva([[-4.5, 0.6], [-2, 0.66], [0.5, 0.74], [2.5, 0.87], [3.8, 0.98], [4.5, 1.04]]);
  const kA = curva([[-4.5, -0.3], [0, -0.36], [2.4, -0.28], [3.3, -0.08], [3.9, 0.25], [4.3, 0.62], [4.5, 0.98]]);
  const bA = curva([[-4.5, 0.96], [-3.2, 1.06], [-1, 1.1], [0.6, 1.09], [1.8, 1.02], [2.8, 0.84], [3.6, 0.56], [4.15, 0.27], [4.5, 0]]);
  const cA = curva([[-4.5, -0.06], [1.5, 0.02], [3, 0.3], [4.0, 0.7], [4.5, 1.0]]), rA = curva([[-4.5, 0.9], [2, 0.88], [3.5, 0.72], [4.3, 0.4], [4.5, 0.3]]);
  const forma = (x, l) => { const b = bA(x), k = kA(x), s = Math.max(sA(x), k + 0.03); return { k, s, b, zc: b * rA(x), yc: stringi(cA(x), k + 0.01, s - 0.02), gonfio: 0.02 }; };
  const GUIDA = [0.35, 1.45], POZZO = [-3.65, -2.05];
  const sc = scafo(m, { xs: stazioni(-4.5, 4.5, d.lontano ? 10 : 26, 0.5), forma, specchio: true, chigliaViva: true, aperti: d.lontano ? [] : [POZZO, GUIDA], falchetta: 0.2, pagliolo: 0.03, bolzone: 0.035, asse: 0.07, corsi: 5,
    fat: { carena: FAT.carenaTaxi, fianco: FAT.mogano, coperta: FAT.moganoCoperta, bordo: FAT.moganoCoperta, dentro: FAT.moganoLiscio, pagliolo: FAT.teak, specchio: FAT.mogano } }, d);
  if (!d.lontano) { bottazzo(m, sc, 0.016, FAT.cromo, { giu: 0.012 }); m.tubo([3.7, 3.95, 4.2, 4.4, 4.5].map(x => [x + 0.008, kA(x) - 0.004, 0]), 0.012, 4, FAT.cromo, { su: [0, 0, 1] }); }
  // la cabina: pareti di mogano un po' rientranti, tre finestrini per parte, il tetto chiaro col suo bolzone
  const X0 = -2.05, X1 = 0.35, Y0 = 0.62, YV0 = 0.93, YV1 = 1.33, Y1 = 1.46, zc = y => lerp(0.9, 0.84, (y - Y0) / (Y1 - Y0)), tetto = z => Y1 + 0.065 * (1 - (z / 0.9) ** 2);
  const parete = (xa, xb, y0, y1, f, l) => m.griglia([[[xa, y0, l * zc(y0)], [xa, y1, l * zc(y1)]], [[xb, y0, l * zc(y0)], [xb, y1, l * zc(y1)]]], f, { fuori: [0, 0, l] });
  for (const l of [-1, 1]) { parete(X0, X1, Y0, YV0, FAT.moganoLiscio, l); parete(X0, X1, YV1, Y1, FAT.moganoLiscio, l);
    const tagli = d.lontano ? [X0, X0 + 0.15, X1 - 0.15, X1] : [X0, -1.9, -1.22, -1.12, -0.44, -0.34, 0.2, X1];
    for (let i = 0; i + 1 < tagli.length; i++) parete(tagli[i], tagli[i + 1], YV0, YV1, i % 2 ? FAT.vetroAcceso : FAT.moganoLiscio, l); }
  const zz = [-0.9, -0.5, 0, 0.5, 0.9];
  for (const [x, v] of [[X0, -1], [X1, 1]]) m.griglia([zz.map(z => [x, Y0, z * zc(Y0) / 0.9]), zz.map(z => [x, tetto(z) - 0.02, z * zc(Y1) / 0.9])], FAT.moganoLiscio, { fuori: [v, 0, 0] });
  m.griglia([X0 - 0.07, X1 + 0.07].map(x => zz.map(z => [x, tetto(z), z])), FAT.tettoTaxi, { gira: true });
  { const orlo = [[X0 - 0.07, -0.9], [X1 + 0.07, -0.9], [X1 + 0.07, 0.9], [X0 - 0.07, 0.9], [X0 - 0.07, -0.9]]; m.griglia(orlo.map(p => [[p[0], Y1 - 0.035, p[1]], [p[0], Y1, p[1]]]), FAT.tettoTaxi, { fuori: (x, y, z) => [x - (X0 + X1) / 2, 0, z] });
    for (const x of [X0 - 0.07, X1 + 0.07]) m.griglia([zz.map(z => [x, Y1, z]), zz.map(z => [x, tetto(z), z])], FAT.tettoTaxi, { fuori: [x - (X0 + X1) / 2, 0, 0] });
    m.quadro([X0 - 0.07, Y1 - 0.035, -0.9], [X1 + 0.07, Y1 - 0.035, -0.9], [X1 + 0.07, Y1 - 0.035, 0.9], [X0 - 0.07, Y1 - 0.035, 0.9], FAT.tettoTaxi); }
  // il parabrezza a tre lastre, inclinato, col telaio cromato
  const yb = (x, z) => sc.altoCoperta(x, z) - 0.01, PB = [[0.93, 0.87], [1.5, 0.5], [1.5, -0.5], [0.93, -0.87]], PT = [[0.84, 0.8], [1.27, 0.46], [1.27, -0.46], [0.84, -0.8]].map((p, i) => [p[0], yb(1.5, 0.5) + (i === 1 || i === 2 ? 0.5 : 0.46), p[1]]), PBB = PB.map(p => [p[0], yb(p[0], p[1]), p[1]]);
  for (let i = 0; i < 3; i++) m.lastra(PBB[i], PBB[i + 1], PT[i + 1], PT[i], FAT.vetro);
  const chi = { p: [0.74, 0.03 + 0.92, 0.46], verso: 0, busto: 0.1, mani: [[1.07, 1.0, 0.32], [1.07, 1.0, 0.6]], abiti: { maglia: fa('#f1f0ea', 0.85), pantaloni: fa('#1c2233', 0.85), pelle: FAT.pelle[1], capelli: FAT.capelli[4], maniche: 'corte' } };
  if (d.lontano) { m.scatola(-3.6, -2.1, 0.5, 0.66, -0.82, 0.82, FAT.cuscino, 'y-'); if (o.conducente) persona(m, chi, d); return; }
  m.tubo(PT, 0.014, 4, FAT.cromo); for (let i = 0; i < 4; i++) m.tubo([PBB[i], PT[i]], 0.012, 4, FAT.cromo, { tappi: false });
  // le porte della cabina (vetro scuro), davanti e dietro
  m.quadro([X1 + 0.012, 0.08, -0.3], [X1 + 0.012, 0.08, 0.3], [X1 + 0.012, 1.38, 0.3], [X1 + 0.012, 1.38, -0.3], FAT.vetro);
  m.quadro([X0 - 0.012, 0.08, 0.3], [X0 - 0.012, 0.08, -0.3], [X0 - 0.012, 1.38, -0.3], [X0 - 0.012, 1.38, 0.3], FAT.vetro);
  for (const l of [-1, 1]) m.quadro([X0 - 0.008, YV0, l > 0 ? 0.78 : -0.4], [X0 - 0.008, YV0, l > 0 ? 0.4 : -0.78], [X0 - 0.008, YV1, l > 0 ? 0.4 : -0.78], [X0 - 0.008, YV1, l > 0 ? 0.78 : -0.4], FAT.vetroAcceso);
  // il cruscotto e la ruota del timone, a dritta
  m.scatola(1.2, 1.44, 0.03, 0.9, 0.1, 0.86, FAT.moganoLiscio, 'y-x+');
  const ruota = [1.1, 1.02, 0.46], asseRuota = norma([-0.93, 0.36, 0]);
  m.toro(ruota, asseRuota, 0.15, 0.014, FAT.noce, 10, 4); m.tubo([ruota, [1.22, 0.975, 0.46]], 0.018, 4, FAT.cromo);
  // il pozzetto: i divanetti a ferro di cavallo, coi cuscini
  const zin = 0.82;
  for (const l of [-1, 1]) { const a = l * 0.46, b = l * zin; m.scatola(-3.32, -2.12, 0.03, 0.33, Math.min(a, b), Math.max(a, b), FAT.moganoLiscio, 'y-'); m.scatola(-3.32, -2.14, 0.33, 0.41, Math.min(a, b), Math.max(a, b), FAT.cuscino, 'y-');
    const c = l * (zin - 0.07), e = l * (zin + 0.01); m.scatola(-3.6, -2.14, 0.41, 0.74, Math.min(c, e), Math.max(c, e), FAT.cuscino, 'y-'); }
  m.scatola(-3.62, -3.32, 0.03, 0.33, -zin, zin, FAT.moganoLiscio, 'y-'); m.scatola(-3.62, -3.32, 0.33, 0.41, -zin, zin, FAT.cuscino, 'y-'); m.scatola(-3.64, -3.56, 0.41, 0.74, -zin + 0.08, zin - 0.08, FAT.cuscino, 'y-');
  // la bitta a prua, l'asta con la bandiera a poppa, il fanale bianco sul tetto, le luci di via ai lati
  { const y = yb(3.6, 0) + 0.01; m.scatola(3.52, 3.74, y + 0.035, y + 0.055, -0.02, 0.02, FAT.cromo); m.scatola(3.6, 3.66, y, y + 0.04, -0.012, 0.012, FAT.cromo, 'y-y+'); }
  { const y = yb(-3.95, 0), cima = [-4.1, y + 0.92, 0]; m.tubo([[-3.95, y, 0], cima], 0.011, 4, FAT.cromo);
    const drappo = (t, s) => [cima[0] - 0.02 - t * 0.34, cima[1] - 0.02 - s * 0.26 - t * 0.1, 0.035 * Math.sin(t * 4)];
    [FAT.verdeBandiera, FAT.biancoBandiera, FAT.rossoBandiera].forEach((f, i) => m.lastra(drappo(i / 3, 1), drappo((i + 1) / 3, 1), drappo((i + 1) / 3, 0), drappo(i / 3, 0), f)); }
  m.tubo([[-1.85, tetto(0) - 0.01, 0], [-1.85, tetto(0) + 0.3, 0]], 0.011, 4, FAT.cromo); m.ellissoide([-1.85, tetto(0) + 0.33, 0], [0.035, 0.04, 0.035], FAT.fanale, 6, 4);
  m.scatola(0.14, 0.3, tetto(0.8) - 0.005, tetto(0.8) + 0.055, -0.86, -0.76, FAT.rossoVia, 'y-'); m.scatola(0.14, 0.3, tetto(0.8) - 0.005, tetto(0.8) + 0.055, 0.76, 0.86, FAT.verdeVia, 'y-');
  if (o.conducente) persona(m, chi, d);
  else for (const l of [-1, 1]) for (const x of [-1.4, 2.0]) { const q = forma(x, l); m.tornio([[0, -0.46], [0.07, -0.42], [0.085, -0.3], [0.085, -0.12], [0.06, -0.03], [0.02, 0]], 6, FAT.parabordo, { c: [x, q.s - 0.02, l * (q.b + 0.09)] }); m.tubo([[x, q.s - 0.02, l * (q.b + 0.09)], [x, q.s + 0.02, l * (q.b - 0.06)]], 0.008, 3, FAT.corda, { tappi: false }); }
}

// ---------------------------------------------------------------- la barca da trasporto (il topo)

// Nove metri per due e venti: prua piena e alta, poppa tonda, fondo piatto, scafo di legno dipinto (ricolorabile) col bordo chiaro
// e i copertoni per parabordi; la stiva aperta col carico, il cofano del motore, a poppa chi guida in piedi con la barra in mano.
// o.conducente: in marcia col carico in vista; senza, è ormeggiata col telo sul carico.
function topo(m, o, d) {
  const sA = curva([[-4.5, 0.78], [-3.5, 0.66], [-1.5, 0.56], [1.0, 0.56], [2.5, 0.68], [3.6, 0.9], [4.5, 1.15]]);
  const kA = curva([[-4.5, 0.48], [-4.0, 0.05], [-3.2, -0.22], [-2, -0.3], [1.5, -0.3], [2.8, -0.2], [3.6, 0.1], [4.2, 0.6], [4.5, 1.06]]);
  const bA = curva([[-4.5, 0], [-4.45, 0.35], [-4.3, 0.62], [-4.0, 0.86], [-3.4, 1.02], [-2.5, 1.09], [0, 1.1], [2.0, 1.06], [3.0, 0.92], [3.7, 0.68], [4.2, 0.38], [4.45, 0.12], [4.5, 0]]);
  const forma = (x, l) => { const b = bA(x), k = kA(x), s = Math.max(sA(x), k + 0.03); return { k, s, b, zc: b * (0.86 - 0.25 * liscio(2.6, 4.5, x)), yc: k + Math.min(0.05, 0.3 * (s - k)), gonfio: 0.03 }; };
  const STIVA = [-2.6, 2.9], PAG = 0.05;
  const xs = d.lontano ? [-4.5, -4.3, -3.6, -2, 0, 2, 3.3, 4.0, 4.4, 4.5] : [-4.5, -4.45, -4.3, -4.0, -3.4, -2.0, -1.4, -0.7, 0, 0.7, 1.4, 2.1, 3.3, 3.7, 4.0, 4.2, 4.35, 4.45, 4.5];
  const sc = scafo(m, { xs, forma, aperti: d.lontano ? [] : [STIVA], falchetta: 0.15, pagliolo: PAG, bolzone: 0.03, corsi: 6, asse: 0.11, fasce: [[0, FAT.vernice], [0.8, FAT.bordoChiaro]],
    fat: { carena: p => p[1] < 0.06 ? FAT.carenaScura : FAT.verniceLiscia, coperta: FAT.grigioAssi, bordo: FAT.grigioAssi, dentro: FAT.dentroChiaro, pagliolo: FAT.legno } }, d);
  const yc = (x, z = 0) => sc.altoCoperta(x, z) - 0.01;
  // le luci di via di chi naviga: la bianca su un'asta dietro la stiva, la rossa a sinistra e la verde a dritta sul bordo di prua (si accendono di sera, come sul battello)
  const luciDiVia = () => { const yb = sA(3.5); m.tubo([[-2.9, 0.6, 0.5], [-2.9, 1.72, 0.5]], 0.018, 4, FAT.ferro); m.ellissoide([-2.9, 1.78, 0.5], [0.06, 0.07, 0.06], FAT.fanale, 6, 4);
    m.scatola(3.42, 3.58, yb, yb + 0.07, -bA(3.5) + 0.04, -bA(3.5) + 0.14, FAT.rossoVia, 'y-'); m.scatola(3.42, 3.58, yb, yb + 0.07, bA(3.5) - 0.14, bA(3.5) - 0.04, FAT.verdeVia, 'y-'); };
  if (d.lontano) { // da lontano: la stiva è una toppa di legno sulla coperta, il carico due blocchi
    m.quadro([-1.7, 0.66, -0.8], [-1.7, 0.66, 0.8], [2.8, 0.81, 0.8], [2.8, 0.81, -0.8], FAT.legno);
    if (o.conducente) { m.scatola(1.3, 2.55, 0.5, 1.02, -0.66, 0.66, FAT.cassaVerde, 'y-', { facce: { 'y+': FAT.cassaGialla, 'z+': FAT.cassaLegno } }); m.scatola(-0.1, 1.05, 0.5, 0.8, -0.6, 0.6, FAT.sacco, 'y-'); m.scatola(-1.45, -0.3, 0.5, 0.96, -0.6, 0.5, FAT.bidone, 'y-');
      persona(m, { p: [-3.35, yc(-3.35) + 0.92, -0.12], cappello: 'berretto', abiti: { maglia: fa('#586b78', 0.9), pantaloni: fa('#232a3a', 0.9), capelli: FAT.capelli[3], berretto: fa('#27324a', 0.85) } }, d); luciDiVia(); }
    else m.scatola(-1.6, 2.6, 0.5, 0.92, -0.85, 0.85, FAT.teloVerde, 'y-');
    return; }
  bottazzo(m, sc, 0.045, FAT.gomma, { giu: 0.05 });
  // i copertoni appesi ai fianchi
  for (const l of [-1, 1]) for (const x of [-1.9, 1.5]) { const q = forma(x, l); m.toro([x, q.s - 0.3, l * (q.b + 0.085)], [0, 0, 1], 0.2, 0.085, FAT.gomma, 9, 5); m.tubo([[x, q.s - 0.12, l * (q.b + 0.085)], [x, q.s + 0.01, l * (q.b - 0.05)]], 0.009, 3, FAT.corda, { tappi: false }); }
  // a prua la bitta di legno e la cima in tondo; il cofano del motore col tubo di scarico; la barra del timone
  m.tornio([[0.06, 0], [0.055, 0.3, 1], [0.03, 0.31], [0, 0.315]], 6, FAT.legnoScuro, { c: [3.65, yc(3.65), 0] });
  m.toro([3.3, yc(3.3) + 0.035, 0.25], [0, 1, 0], 0.17, 0.035, FAT.corda, 9, 4); m.toro([3.3, yc(3.3) + 0.095, 0.25], [0, 1, 0], 0.13, 0.032, FAT.corda, 8, 4);
  m.scatola(-2.5, -1.72, PAG, 0.5, -0.38, 0.38, FAT.motore, 'y-'); m.scatola(-2.54, -1.68, 0.5, 0.55, -0.42, 0.42, FAT.grigioAssi);
  m.tubo([[-2.36, 0.55, -0.28], [-2.36, 1.1, -0.28]], 0.035, 5, FAT.ferro);
  m.tubo([[-4.28, yc(-4.28), 0], [-4.28, yc(-4.28) + 0.34, 0]], 0.04, 5, FAT.legnoScuro); m.tubo([[-4.28, yc(-4.28) + 0.3, 0], [-3.5, yc(-3.5) + 0.86, 0.14]], [0.028, 0.022], 5, FAT.legnoScuro);
  if (!o.conducente) {
    // ormeggiata: il telo sul carico, teso da una falchetta all'altra, coi suoi gobbi
    const xa = -1.65, xb = 2.75, n = 12, righe = [], gobbo = (x, z) => 0.34 * Math.exp(-(((x - 1.7) / 0.6) ** 2) - (z / 0.75) ** 2) + 0.22 * Math.exp(-(((x - 0.2) / 0.55) ** 2) - ((z + 0.15) / 0.6) ** 2) + 0.3 * Math.exp(-(((x + 1.0) / 0.45) ** 2) - ((z - 0.1) / 0.5) ** 2);
    for (let i = 0; i <= n; i++) { const x = lerp(xa, xb, i / n), q = forma(x, 1), w = q.b - 0.14, capo = liscio(0, 0.3, x - xa) * liscio(0, 0.3, xb - x), riga = [];
      for (const f of [-1, -0.72, -0.4, 0, 0.4, 0.72, 1]) riga.push([x, Math.abs(f) === 1 ? q.s + 0.012 - 0.1 * (1 - capo) : q.s + 0.03 + (0.06 * (1 - f * f) + gobbo(x, f * w)) * capo, f * w]);
      righe.push(riga); }
    m.griglia(righe, FAT.teloVerde, { gira: true, uq: p => [p[2], p[0] / 1.3] });
    return; }
  // il carico: casse impilate, sacchi, bidoni, cartoni
  const cassa = (x, z, y, f, sopra) => m.scatola(x - 0.29, x + 0.29, y, y + 0.31, z - 0.2, z + 0.2, f, 'y-', { facce: sopra ? { 'y+': sopra } : {}, uq: p => [p[0] + p[2], p[1] / 0.1] });
  const pile = [[2.25, -0.44, [FAT.cassaLegno, FAT.cassaLegno], FAT.arance], [2.25, 0, [FAT.cassaVerde, FAT.cassaVerde, FAT.cassaLegno], FAT.verdura], [2.25, 0.44, [FAT.cassaRossa, FAT.cassaLegno], FAT.arance],
    [1.62, -0.44, [FAT.cassaBlu, FAT.cassaBlu, FAT.cassaGialla], null], [1.62, 0, [FAT.cassaLegno, FAT.cassaRossa], FAT.verdura], [1.62, 0.44, [FAT.cassaGialla, FAT.cassaVerde, FAT.cassaVerde], null]];
  for (const [x, z, col, sopra] of pile) col.forEach((f, i) => cassa(x, z, PAG + i * 0.315, f, i === col.length - 1 ? sopra : null));
  [[0.72, -0.4, 0, 0.1], [0.72, 0.38, 0, -0.08], [0.2, 0, 0, 1.45], [0.62, 0, 1, 0.05], [0.1, -0.3, 1, 1.3], [0.35, 0.3, 2, 0.4]].forEach(([x, z, piano, giro]) =>
    m.con(new THREE.Matrix4().makeTranslation(x, PAG + 0.1 + piano * 0.17, z).multiply(new THREE.Matrix4().makeRotationY(giro)), () => m.ellissoide([0, 0, 0], [0.37, 0.105, 0.23], FAT.sacco, 7, 4)));
  [[-1.15, -0.42, FAT.bidone], [-1.15, 0.22, FAT.bidone], [-0.55, -0.1, FAT.bidoneGrigio]].forEach(([x, z, f]) => m.tornio([[0.27, 0], [0.275, 0.28], [0.29, 0.3], [0.275, 0.32], [0.275, 0.6], [0.29, 0.62], [0.275, 0.64], [0.27, 0.9, 1], [0.24, 0.9, 1], [0.24, 0.87, 1], [0, 0.87]], 9, f, { c: [x, PAG, z] }));
  m.scatola(-0.75, -0.25, PAG, PAG + 0.3, 0.36, 0.8, FAT.cartone, 'y-'); m.scatola(-0.7, -0.3, PAG + 0.3, PAG + 0.56, 0.4, 0.78, FAT.cartone, 'y-');
  // chi guida: in piedi a poppa, la barra nella destra
  const py = yc(-3.35, -0.12);
  persona(m, { p: [-3.35, py + 0.92, -0.12], verso: 0.08, busto: 0.03, mani: [null, [-3.52, yc(-3.5) + 0.86, 0.13]], piedi: [[-3.3, py + 0.08, -0.26], [-3.42, py + 0.08, 0.02]], cappello: 'berretto',
    abiti: { maglia: fa('#586b78', 0.9), pantaloni: fa('#232a3a', 0.9), pelle: FAT.pelle[1], capelli: FAT.capelli[3], maniche: 'corte', berretto: fa('#27324a', 0.85) } }, d);
  luciDiVia();
}

// ---------------------------------------------------------------- il barchino

// Cinque metri per uno e sessanta: la barca aperta che si tiene sotto casa. Fondo piatto, prua a punta con la sua copertina, specchio
// di poppa col fuoribordo, la panca di mezzo e quella di poppa. Scafo ricolorabile. o.telo: coperta dal telo; o.conducente: c'è chi la porta.
function barchino(m, o, d) {
  const sA = curva([[-2.5, 0.42], [0, 0.4], [1.5, 0.48], [2.5, 0.66]]);
  const kA = curva([[-2.5, -0.14], [1.0, -0.16], [1.8, -0.06], [2.2, 0.2], [2.5, 0.6]]);
  const bA = curva([[-2.5, 0.7], [-1.5, 0.78], [-0.3, 0.8], [0.8, 0.72], [1.5, 0.55], [2.0, 0.34], [2.35, 0.13], [2.5, 0]]);
  const forma = (x, l) => { const b = bA(x), k = kA(x), s = Math.max(sA(x), k + 0.03); return { k, s, b, zc: b * (0.84 - 0.3 * liscio(1.2, 2.5, x)), yc: k + Math.min(0.04, 0.3 * (s - k)), gonfio: 0.02 }; };
  const aperta = !o.telo && !d.lontano, PAG = 0.05;
  const sc = scafo(m, { xs: stazioni(-2.5, 2.5, d.lontano ? 8 : 18, 0.45), forma, specchio: true, aperti: aperta ? [[-2.45, 1.55]] : [], falchetta: 0.06, pagliolo: PAG, bolzone: 0.025, corsi: 3, asse: 0.1,
    fat: { carena: p => p[1] < 0.06 ? FAT.carenaScura : FAT.verniceLiscia, fianco: FAT.vernice, coperta: d.lontano && !o.telo ? FAT.dentroChiaro : FAT.verniceLiscia, bordo: FAT.legno, dentro: FAT.dentroChiaro, pagliolo: FAT.grigioAssi, specchio: FAT.vernice } }, d);
  // il fuoribordo sullo specchio: calotta scura, gambo chiaro che scende in acqua, la barra verso prua
  const ym = sA(-2.5);
  if (d.lontano) { m.scatola(-2.8, -2.48, ym - 0.1, ym + 0.36, -0.11, 0.11, FAT.calotta); m.scatola(-2.7, -2.56, -0.4, ym - 0.1, -0.04, 0.04, FAT.gambo, 'y+'); }
  else {
    m.scatola(-2.57, -2.44, ym - 0.14, ym + 0.05, -0.1, 0.1, FAT.gambo);
    m.ellissoide([-2.65, ym + 0.24, 0], [0.18, 0.14, 0.125], p => p[1] < ym + 0.16 ? FAT.gambo : FAT.calotta, 8, 5, { perPunto: true });
    m.scatola(-2.7, -2.58, -0.2, ym + 0.14, -0.045, 0.045, FAT.gambo, 'y+'); m.scatola(-2.86, -2.52, -0.22, -0.2, -0.1, 0.1, FAT.gambo);
    m.ellissoide([-2.66, -0.37, 0], [0.15, 0.05, 0.05], FAT.gambo, 6, 3); m.scatola(-2.69, -2.6, -0.36, -0.2, -0.02, 0.02, FAT.gambo, 'y+');
    m.tubo([[-2.5, ym + 0.14, 0], [-2.0, ym + 0.1, -0.1]], 0.017, 4, FAT.calotta);
    // la bitta sulla copertina di prua e la cima
    const yb = sc.altoCoperta(1.95, 0); m.scatola(1.86, 2.04, yb + 0.03, yb + 0.048, -0.018, 0.018, FAT.cromo); m.scatola(1.92, 1.98, yb - 0.005, yb + 0.03, -0.012, 0.012, FAT.cromo, 'y-y+');
  }
  if (o.telo) {
    // il telo: dalla copertina di prua allo specchio, col colmo in mezzeria
    const xa = -2.47, xb = 1.62, n = d.lontano ? 4 : 10, righe = [];
    for (let i = 0; i <= n; i++) { const x = lerp(xa, xb, i / n), q = forma(x, 1), capo = liscio(0, 0.3, xb - x), colmo = (0.2 + 0.02 * Math.sin(x * 4)) * (0.35 + 0.65 * capo);
      righe.push([-1, -0.97, -0.5, 0, 0.5, 0.97, 1].map(f => [x, Math.abs(f) === 1 ? q.s - 0.08 : q.s + 0.015 + colmo * (1 - Math.abs(f)) ** 0.85, f * (q.b + (Math.abs(f) === 1 ? 0.02 : 0.012))])); }
    m.griglia(righe, FAT.teloGrigio, { gira: true, uq: p => [p[2], p[0] / 1.1] });
    m.griglia([[-1, -0.97, -0.5, 0, 0.5, 0.97, 1].map(f => [xa - 0.02, sA(xa) - 0.09, f * (bA(xa) + 0.015)]), righe[0]], FAT.teloGrigio, { fuori: [-1, 0, 0] });
    return; }
  const chi = { p: [-2.17, 0.31 + 0.1, -0.3], verso: 0.12, busto: 0.02, seduta: 0.41 - PAG, mani: [null, [-2.03, ym + 0.11, -0.1]], cappello: 'berretto',
    abiti: { maglia: fa('#c7d0d6', 0.9), pantaloni: fa('#3b4a63', 0.9), pelle: FAT.pelle[0], capelli: FAT.capelli[1], maniche: 'corte', berretto: fa('#8a2a22', 0.85) } };
  // chi naviga porta le luci di via: la bianca su un'astina a poppa, la rossa e la verde sulla copertina di prua
  if (o.conducente) { m.tubo([[-2.34, ym, 0.5], [-2.34, ym + 0.72, 0.5]], 0.012, 4, FAT.ferro); m.ellissoide([-2.34, ym + 0.77, 0.5], [0.045, 0.055, 0.045], FAT.fanale, 6, 4);
    const yp = sA(1.9) + 0.01; m.scatola(1.84, 1.96, yp, yp + 0.05, -0.2, -0.12, FAT.rossoVia, 'y-'); m.scatola(1.84, 1.96, yp, yp + 0.05, 0.12, 0.2, FAT.verdeVia, 'y-'); }
  if (d.lontano) { if (o.conducente) persona(m, chi, d); return; }
  // le panche: quella di mezzo e quella di poppa, di legno; la tanica rossa, la cima
  const zi = (x, l, y) => sc.dentro(x, l, y);
  m.scatola(-0.22, 0.08, 0.27, 0.31, -zi(-0.07, -1, 0.29), zi(-0.07, 1, 0.29), FAT.legno, '', { uq: p => [p[2], p[0] / 0.15] });
  m.scatola(-2.42, -1.98, 0.27, 0.31, -zi(-2.2, -1, 0.29), zi(-2.2, 1, 0.29), FAT.legno, '', { uq: p => [p[2], p[0] / 0.15] });
  m.scatola(-0.2, 0.06, PAG, 0.27, -0.02, 0.02, FAT.dentroChiaro, 'y-y+');
  m.scatola(-1.72, -1.4, PAG, PAG + 0.24, 0.3, 0.52, FAT.tanica, 'y-'); m.scatola(-1.62, -1.5, PAG + 0.24, PAG + 0.275, 0.37, 0.45, FAT.nero, 'y-');
  m.toro([1.1, PAG + 0.03, -0.1], [0, 1, 0], 0.15, 0.03, FAT.corda, 8, 4);
  if (o.conducente) persona(m, chi, d);
}

// ---------------------------------------------------------------- il materiale

// Un solo materiale per tutte le barche: ogni cosa sta nei vertici (color, luce, fattura = tinta, ruvidezza, metallo, assi; doga = dove
// sta il punto fra le assi). Il colore dell'istanza entra solo dove «tinta» lo dice, come nelle auto; le luci si accendono con uSera.
export function materialeBarche({ riflessi, uniformi } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.name = 'barca'; m.userData.tinge = true; m.userData.pronto = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.uSera = uniformi?.uSera ?? { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fattura;\nattribute vec3 luce;\nattribute vec2 doga;\nvarying vec4 vFattura;\nvarying vec3 vLuce;\nvarying vec2 vDoga;')
      // il colore dell'istanza entra solo nei vertici ricolorabili
      .replace('#include <color_vertex>', 'vColor = vec4(1.0);\n#ifdef USE_COLOR\nvColor.rgb *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= mix(vec3(1.0), instanceColor.rgb, fattura.x);\n#endif\nvFattura = fattura; vLuce = luce; vDoga = doga;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSera;\nvarying vec4 vFattura;\nvarying vec3 vLuce;\nvarying vec2 vDoga;')
      // le assi: un filo fra l'una e l'altra, un tono diverso per ciascuna e, nel legno a vista, le venature
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vFattura.w > 0.5) {
  float q = vDoga.y, tavola = floor(q), dq = min(q - tavola, 1.0 - q + tavola), aa = fwidth(q) + 1e-5;
  float largo = vFattura.w > 2.5 ? 0.032 : 0.022;
  float filo = clamp((largo - dq) / aa + 0.5, 0.0, 1.0) * clamp(3.0 * largo / aa, 0.0, 1.0);
  float vicino = clamp(1.5 - aa * 3.0, 0.0, 1.0);
  float caso = mix(0.5, fract(sin(tavola * 127.1 + 3.7) * 43758.5453), vicino);
  if (vFattura.w < 1.5) diffuseColor.rgb *= (0.96 + 0.08 * caso) * mix(1.0, 0.55, filo);
  else {
    float vena = sin(q * 43.0 + 2.6 * sin(vDoga.x * 1.9 + caso * 6.28) + 1.3 * sin(vDoga.x * 7.3 + tavola)) * clamp(1.0 - aa * 14.0, 0.0, 1.0);
    diffuseColor.rgb *= (0.88 + 0.24 * caso) * (1.0 + 0.08 * vena);
    if (vFattura.w < 2.5) diffuseColor.rgb *= mix(1.0, 0.3, filo); else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.46, 0.26), filo * 0.8);
  }
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vFattura.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vFattura.z;')
      // fanali e finestrini: di giorno appena vivi, di sera accesi (la stessa ricetta delle auto)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vLuce * (0.25 + 3.2 * uSera);');
  };
  m.customProgramCacheKey = () => 'barca';
  riflessi?.usa?.(m, 1.0);
  return m;
}

// ---------------------------------------------------------------- le barche

// I colori che uno scafo dipinto può avere; «tinte» di ogni barca sono indici qui dentro.
export const TINTE_BARCHE = ['#1f4f8f', '#2f6b4a', '#7a1f1c', '#6f777d', '#e9e6dc', '#3c7f9a', '#c9a227', '#20242b', '#d8cdb0', '#f2f2ee'];

// quanto è fitta la maglia: da vicino e oltre una cinquantina di metri
const VICINO = { lontano: false, fondo: 1, fianco: 3, coperta: 4, dentro: 2 };
const LONTANO = { lontano: true, fondo: 1, fianco: 1, coperta: 2, dentro: 1 };

const BARCHE = [
  { file: 'barca/gondola-coppia', nome: 'Gondola in servizio, due passeggeri', genere: 'gondola', uso: 'marcia', peso: 3, velocita: 1.2, larghezza: 1.42, pescaggio: 0.2, fai: gondola, o: { sbanda: 0.045, passeggeri: 2, righe: 'blu' } },
  { file: 'barca/gondola-comitiva', nome: 'Gondola in servizio, quattro passeggeri', genere: 'gondola', uso: 'marcia', peso: 2, velocita: 1.1, larghezza: 1.42, pescaggio: 0.2, fai: gondola, o: { sbanda: 0.035, passeggeri: 4, righe: 'rosse' } },
  { file: 'barca/gondola-ormeggiata', nome: 'Gondola ormeggiata, col telo', genere: 'gondola', uso: 'ormeggio', peso: 4, velocita: 0, larghezza: 1.42, fai: gondola, o: { sbanda: 0.075 } },
  { file: 'barca/battello', nome: 'Battello di linea', genere: 'battello', uso: 'marcia', peso: 1, velocita: 3, larghezza: 4.2, tinte: [1, 6, 0, 2], fai: battello, o: {} },
  { file: 'barca/taxi', nome: 'Motoscafo taxi', genere: 'taxi', uso: 'marcia', peso: 3, velocita: 3, larghezza: 2.2, tinte: [8, 9, 0, 2], fai: taxi, o: { conducente: true } },
  { file: 'barca/taxi-ormeggiato', nome: 'Motoscafo taxi ormeggiato', genere: 'taxi', uso: 'ormeggio', peso: 1, velocita: 0, larghezza: 2.2, tinte: [8, 9, 0, 2], fai: taxi, o: {} },
  { file: 'barca/topo', nome: 'Barca da trasporto col carico', genere: 'topo', uso: 'marcia', peso: 3, velocita: 2.2, larghezza: 2.2, tinte: [0, 1, 2, 3, 5], fai: topo, o: { conducente: true } },
  { file: 'barca/topo-ormeggiato', nome: 'Barca da trasporto ormeggiata', genere: 'topo', uso: 'ormeggio', peso: 2, velocita: 0, larghezza: 2.2, tinte: [0, 1, 2, 3, 5], fai: topo, o: {} },
  { file: 'barca/barchino', nome: 'Barchino col fuoribordo', genere: 'barchino', uso: 'marcia', peso: 4, velocita: 2.5, larghezza: 1.6, tinte: [4, 0, 5, 1, 2, 3], fai: barchino, o: { conducente: true } },
  { file: 'barca/barchino-ormeggiato', nome: 'Barchino ormeggiato', genere: 'barchino', uso: 'ormeggio', peso: 3, velocita: 0, larghezza: 1.6, tinte: [4, 0, 5, 1, 2, 3], fai: barchino, o: {} },
  { file: 'barca/barchino-telo', nome: 'Barchino ormeggiato, col telo', genere: 'barchino', uso: 'ormeggio', peso: 4, velocita: 0, larghezza: 1.6, tinte: [4, 0, 5, 1, 2, 3], fai: barchino, o: { telo: true } },
];

// costruisce una barca a un livello di dettaglio e la mette col centro nell'origine (a metà lunghezza); y = 0 resta il pelo dell'acqua
function costruisci(b, d, centro) {
  const m = new Maglia(); b.fai(m, b.o, d);
  const geo = m.geometria(), box = geo.boundingBox, cx = centro ?? (box.min.x + box.max.x) / 2;
  geo.translate(-cx, 0, 0); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { geo, cx };
}

// Tutte le barche. Stesso contratto di creaAutoPiccole: { geo, geoLontano, materiali: [m], v, vera: true, tinge: true }.
export async function creaBarche({ riflessi, uniformi, telefono = false, materiale = null } = {}) {
  const mat = materiale ?? materialeBarche({ riflessi, uniformi }), fuori = [];
  for (const b of BARCHE) {
    try {
      const vicino = costruisci(b, telefono ? { ...VICINO, gente: 'media' } : VICINO), lontano = costruisci(b, LONTANO, vicino.cx), box = vicino.geo.boundingBox, r2 = n => Math.round(n * 100) / 100;
      fuori.push({ geo: vicino.geo, geoLontano: lontano.geo, materiali: [mat], vera: true, tinge: true,
        v: { file: b.file, nome: b.nome, genere: b.genere, uso: b.uso, lunghezza: r2(box.max.x - box.min.x), larghezza: b.larghezza, altezza: r2(box.max.y), pescaggio: b.pescaggio ?? r2(-box.min.y), peso: b.peso, velocita: b.velocita, ...(b.tinte ? { tinte: b.tinte } : {}) } });
    } catch (e) { console.warn('barca non costruita:', b.file, e); }
  }
  return fuori;
}

// ---------------------------------------------------------------- paline e bricole

// il colore di un palo secondo la quota: alghe sotto il pelo dell'acqua, legno bagnato fin dove arriva la marea, poi il legno asciutto
const fustoA = y => y < 0.12 ? FAT.paloAlghe : y < 0.5 ? FAT.paloBagnato : FAT.paloLegno;

// Una palina: «alta» sul pelo dell'acqua, raggio, e (se a righe) i due colori della spirale con la punta dorata.
function palina({ nome, alta, raggio = 0.12, colori = null, giri = 1.3 }) {
  const m = new Maglia(), lati = colori ? 6 : 8, r = raggio;
  if (!colori) m.tornio([[r * 1.03, -1.8], [r * 1.03, 0.1], [r, 0.5], [r * 0.98, alta * 0.6], [r * 0.95, alta - 0.1], [r * 0.7, alta, 1], [0, alta + 0.015]], lati, p => p[1] > alta - 0.02 ? FAT.paloTesta : fustoA(p[1]), { perPunto: true });
  else {
    const y0 = 0.62, y1 = alta - 0.3, n = Math.max(6, Math.round((y1 - y0) / 0.24)), g = m.gruppo();
    m.tornio([[r * 1.03, -1.8], [r * 1.03, 0.1], [r, 0.5], [r, y0]], lati, p => fustoA(p[1]), { perPunto: true });
    // la spirale: ogni spicchio del palo ha il suo colore e sale girando
    const punto = (i, j) => { const a = Math.PI * 2 * (j / lati + giri * i / n), y = lerp(y0, y1, i / n); return [r * Math.cos(a), y, r * Math.sin(a)]; };
    for (let j = 0; j < lati; j++) { const righe = []; for (let i = 0; i <= n; i++) righe.push([punto(i, j), punto(i, j + 1)]); m.griglia(righe, colori[j % 2], { g }); }
    m.tornio([[r, y1], [r * 1.16, y1 + 0.02, 1], [r * 1.16, y1 + 0.08, 1], [r * 0.9, y1 + 0.1], [r * 0.5, y1 + 0.17], [r * 0.72, y1 + 0.24], [r * 0.62, y1 + 0.32], [0, y1 + 0.37]], lati, FAT.ottone);
  }
  const geo = m.geometria(); geo.name = 'palina ' + nome; geo.userData = { nome, alta: geo.boundingBox.max.y };
  return geo;
}
// La bricola: tre grossi pali piantati a ventaglio che si toccano in cima, legati da due cerchi di ferro.
function faiBricola() {
  const m = new Maglia(), pali = [[0, 0.3, 3.3], [2.2, 0.3, 2.75], [4.3, 0.3, 2.95]].map(([a, d, h]) => ({ piede: [Math.cos(a) * (d + 0.32), -1.8, Math.sin(a) * (d + 0.32)], cima: [Math.cos(a) * (d - 0.13), h, Math.sin(a) * (d - 0.13)], h }));
  const asse = (p, y) => fra(p.piede, p.cima, (y + 1.8) / (p.h + 1.8));
  for (const p of pali) { m.tubo([-1.8, 0.1, 0.5, 1.6, p.h].map(y => asse(p, y)), [0.17, 0.17, 0.165, 0.16, 0.15], 6, q => fustoA(q[1]), { tappi: false, perPunto: true });
    m.ventaglio(asse(p, p.h + 0.01), (() => { const out = []; for (let j = 0; j <= 6; j++) { const a = Math.PI * 2 * (j % 6) / 6, c = asse(p, p.h); out.push([c[0] + Math.cos(a) * 0.15, c[1], c[2] + Math.sin(a) * 0.15]); } return out; })(), FAT.paloTesta, { fuori: [0, 1, 0] }); }
  for (const y of [1.5, 2.35]) { const giro = []; for (const p of pali) { const c = asse(p, y), f = Math.atan2(c[2], c[0]); for (const da of [-1.0, 0, 1.0]) giro.push([c[0] + Math.cos(f + da) * 0.185, y, c[2] + Math.sin(f + da) * 0.185]); }
    m.tubo(giro, 0.024, 3, FAT.ferro, { chiuso: true, su: [0, 1, 0], piatto: 1.8 }); }
  const geo = m.geometria(); geo.name = 'bricola'; geo.userData = { nome: 'bricola', alta: geo.boundingBox.max.y };
  return geo;
}

export const PALINE = [
  palina({ nome: 'legno', alta: 2.6, raggio: 0.12 }),
  palina({ nome: 'legno bassa', alta: 1.8, raggio: 0.11 }),
  palina({ nome: 'rossa', alta: 3.5, raggio: 0.115, colori: [FAT.paloBianco, FAT.paloRosso] }),
  palina({ nome: 'blu', alta: 3.5, raggio: 0.115, colori: [FAT.paloBianco, FAT.paloBlu] }),
];
export const bricola = faiBricola();
