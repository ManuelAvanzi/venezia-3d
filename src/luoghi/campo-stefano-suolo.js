// Il pavimento di Campo Santo Stefano e la pianta dei suoi arredi.
// Trachite grigia a corsi; il «liston», due liste di pietra d'Istria che corrono per tutta la lunghezza del campo dalla chiesa verso
// San Vidal, legate da traverse ogni tredici metri: nel riquadro di mezzo sta il monumento a Niccolò Tommaseo. I due pozzi hanno il
// loro riquadro con le pilelle. Gli attrezzi sono quelli di campo-margherita-suolo.js. Gira dentro gli operai: niente three, niente DOM.
import { TRACHITE, ISTRIA, sentiero, telaio, mondo, verso, corsi, linea, riquadroPozzo, tombino, dado, soglie, muro, sgombroDi } from './campo-margherita-suolo.js';

// il campo, come sta nei dati aperti: la chiesa a tramontana, Palazzo Loredan e San Vidal verso mezzogiorno
const CAMPO = [[-706.5, 157.3], [-705, 155.6], [-703.5, 156.3], [-702.8, 154.7], [-703.8, 154.2], [-700.3, 150.3], [-692.1, 153.8], [-687.2, 155.5], [-675.6, 140.5], [-672, 135.5], [-650.3, 102.6], [-663.9, 93.3], [-657, 84.1], [-642.7, 64.9],
  [-634.1, 52.9], [-631.2, 48.3], [-623.7, 37.3], [-618.4, 29.8], [-614.2, 28.4], [-611.6, 31.3], [-608.3, 34.4], [-588.1, 46.5], [-594.6, 60.4], [-596.1, 64.4], [-596.3, 64.3], [-606.1, 91.6], [-617.9, 128.2], [-624.7, 125.5], [-636.2, 121.2],
  [-645.3, 143.7], [-647.8, 151.8], [-640.5, 154.1], [-643, 164.7], [-651, 162.4], [-653.8, 173.6], [-660.2, 171.3], [-672.3, 166.2], [-677.2, 165.1]];
// la parte di mezzogiorno, dove il campo piega verso San Vidal
const ZONA_S = [[-696.1, 82.3], [-584.9, 127.3], [-584.9, 190], [-720, 190], [-720, 82.3]];
// i due telai: quello di tramontana ha l'origine sul monumento e x lungo l'asse verso mezzogiorno; quello di mezzogiorno parte dalla piega
const ASSE_N = { o: [-631, 81.3], a: [-0.375, 0.927] }, ASSE_S = { o: [-640.5, 104.8], a: [-0.529, 0.849] };
// il monumento: il davanti guarda a tramontana, verso la chiesa (x è il davanti)
const MONUMENTO = { o: [-631, 81.3], a: [0.515, -0.858] };
// le due liste del liston, a quattro metri e venti dall'asse: cominciano dopo l'edicola
const LISTA_P = [[-620.27, 43.57], [-644.26, 102.89], [-678.97, 158.68]], LISTA_L = [[-612.48, 46.72], [-636.74, 106.71], [-671.83, 163.12]];
// i muri davanti ai quali stanno i tavolini e le panchine (il campo sta a sinistra di chi va dal primo al secondo punto)
const PONENTE = [[-663.9, 93.3], [-618.4, 29.8]], LEVANTE = [[-596.3, 64.3], [-606.1, 91.6]], LEVANTE2 = [[-606.1, 91.6], [-617.9, 128.2]], PISANI = [[-636.2, 121.2], [-645.3, 143.7]], LOREDAN = muro([-687.2, 155.5], [-650.3, 102.6]), VERSO_L = verso(0.82, 0.572);

export const PIANTA = {
  campo: CAMPO, alberi: [],
  // i due pozzi stanno dove le tessere mettono le vere generiche: queste le avvolgono
  pozzi: [{ x: -624.8, z: 111.5, giro: verso(-0.375, 0.927), quadra: true }, { x: -604.5, z: 59.2, giro: verso(-0.375, 0.927) }],
  // l'edicola sta sul casotto che nelle tessere è un solido generico, verso la chiesa
  chioschi: [{ pianta: [[-608.2, 41.3], [-609.7, 43.9], [-612.5, 42.3], [-611, 39.6]], fronti: [2], genere: 'edicola', gronda: 3.3 }],
  monumento: { x: -631, z: 81.3, giro: verso(0.515, -0.858) },
  // i gradini della riva verso San Vidal: il mezzo della riva e il verso dell'acqua
  riva: { x: -701.55, z: 152.5, giro: verso(-0.87, -0.494) },
  panchine: [[...LOREDAN.p(14, 1.9), VERSO_L], [...LOREDAN.p(16.6, 1.9), VERSO_L], [...LOREDAN.p(38, 1.9), VERSO_L], [...LOREDAN.p(40.6, 1.9), VERSO_L], [-620.3, 111.5, verso(-1, 0)], [-624.8, 116.2, verso(0, -1)]],
  steli: [[-615.5, 68], [-628.3, 59.1], [-642.6, 79], [-622, 89.5], [-641.1, 120.9], [-660.5, 129.5], [-662, 160]],
  bracci: [[-694.61, 152.73, -0.39, 0.92], [-680.33, 146.62, 0.79, 0.61], [-669.13, 131.12, 0.84, 0.55], [-658.39, 114.89, 0.84, 0.55], [-656.16, 99.24, 0.55, -0.84], [-658.05, 85.5, 0.8, 0.6], [-646.42, 69.9, 0.8, 0.6], [-635.1, 54.3, 0.81, 0.58],
    [-624.39, 38.32, 0.83, 0.56], [-606.37, 35.57, -0.51, 0.86], [-590.04, 45.35, -0.51, 0.86], [-595.18, 61.96, -0.94, -0.35], [-601.75, 79.61, -0.94, -0.34], [-608.17, 98.02, -0.95, -0.31], [-614.15, 116.55, -0.95, -0.31], [-628.61, 124.04, 0.35, -0.94],
    [-640.38, 131.53, -0.93, -0.37], [-647.14, 149.66, -0.96, -0.29], [-649.35, 162.87, 0.28, -0.96], [-702.41, 158.36, 0.25, -0.97]],
  cestini: [LOREDAN.p(18.4, 1.7), LOREDAN.p(42.4, 1.7), [-620.3, 113.3], [-607.4, 43.9], [-637.5, 76.5]],
  pennoni: [[-655, 135.7, verso(0.849, 0.529), 'italia']],
  // i tavolini dei caffè sui due lati: tre terrazze a ponente, quattro a levante (fra una e l'altra restano libere le calli)
  terrazze: [
    { a: PONENTE[0], b: PONENTE[1], s0: 31, s1: 44, file: [2.3, 4.5, 6.7], seme: 31, tovaglia: '#ffffff', sedia: '#e9cf7a', ombrello: '#f3efe4' },
    { a: PONENTE[0], b: PONENTE[1], s0: 53, s1: 66, file: [2.3, 4.5, 6.7], seme: 37, tovaglia: '#f6f1e4', sedia: '#3a3f3a', ombrello: '#efe7d2' },
    { a: PONENTE[0], b: PONENTE[1], s0: 68, s1: 73.2, file: [1.9], seme: 41, tovaglia: '#ffffff', sedia: '#9fb3a0', ombrello: '#f3efe4' },
    { a: LEVANTE[0], b: LEVANTE[1], s0: 2.5, s1: 10.3, file: [1.9, 4.1], seme: 43, tovaglia: '#ffffff', sedia: '#b9482f', ombrello: '#7a2a26' },
    { a: LEVANTE[0], b: LEVANTE[1], s0: 16.6, s1: 20.6, file: [1.9], seme: 47, tovaglia: '#efe6cf', sedia: '#6a5a44', ombrello: '#efe7d2' },
    { a: LEVANTE2[0], b: LEVANTE2[1], s0: 9, s1: 19.4, file: [1.9, 4.1], seme: 53, tovaglia: '#ffffff', sedia: '#27344f', ombrello: '#f3efe4' },
    { a: PISANI[0], b: PISANI[1], s0: 13.5, s1: 21.3, file: [1.9, 4.1], seme: 59, tovaglia: '#f6f1e4', sedia: '#2f4a3a', ombrello: '#2f4a3a' },
  ],
  sgombri: [[-631, 81.3, 4.7]],
};

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.5, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'miter';
  // il fondo di trachite: i corsi stanno di traverso all'asse, e piegano dove piega il campo
  const campo = sentiero(CAMPO); c.fillStyle = TRACHITE; c.fill(campo);
  corsi(c, ASSE_N, [CAMPO], -62, 40, -40, 44, fine, giunto, 2300);
  c.save(); c.clip(campo); c.fillStyle = TRACHITE; c.fill(sentiero(ZONA_S)); c.restore();
  corsi(c, ASSE_S, [CAMPO, ZONA_S], -16, 80, -44, 40, fine, giunto, 2500);
  c.save(); c.clip(campo);
  // il liston: le due liste lunghe e le traverse
  c.strokeStyle = ISTRIA; c.lineWidth = tratto; linea(c, LISTA_P); linea(c, LISTA_L);
  c.save(); telaio(c, ASSE_N); c.beginPath(); for (const x of [-39, -32.5, -19.5, -6.5, 6.5, 19.5]) { c.moveTo(x, -4.2); c.lineTo(x, 4.2); } c.stroke(); c.restore();
  c.save(); telaio(c, ASSE_S); c.beginPath(); for (const x of [7, 20, 33, 46, 59]) { c.moveTo(x, -4.2); c.lineTo(x, 4.2); } c.stroke(); c.restore();
  // il riquadro del monumento, appena più chiaro, con la sua lista
  c.save(); telaio(c, MONUMENTO); c.fillStyle = 'rgba(255,255,250,.1)'; c.fillRect(-3.3, -3.3, 6.6, 6.6); c.strokeStyle = ISTRIA; c.lineWidth = tratto * 0.8; c.strokeRect(-3.3, -3.3, 6.6, 6.6); c.restore();
  riquadroPozzo(c, -624.8, 111.5, Math.atan2(0.927, -0.375), 8.4, tratto, fine); riquadroPozzo(c, -604.5, 59.2, Math.atan2(0.927, -0.375), 8.4, tratto, fine);
  // l'orlo della riva verso San Vidal e le soglie delle calli
  c.strokeStyle = ISTRIA; c.lineWidth = 1.6; linea(c, [[-700.3, 150.3], [-702.8, 154.7]]);
  soglie(c, [[[-618.4, 29.8], [-614.2, 28.4], [-611.6, 31.3], [-608.3, 34.4]], [[-600.22, 75.22], [-601.23, 78.04]], [[-605.7, 90.3], [-606.5, 92.9]], [[-617.9, 128.2], [-624.7, 125.5]], [[-640.5, 154.1], [-643, 164.7]],
    [[-653.8, 173.6], [-660.2, 171.3], [-672.3, 166.2], [-677.2, 165.1], [-683, 163.6]]], tratto);
  // i dadi di pietra sotto il pennone e l'edicola, i tombini
  dado(c, -655, 135.7, 0.56, 1.7); dado(c, -610.35, 41.78, 1.047, 4.4);
  if (fine) for (const p of [mondo(ASSE_N, -26, 9), mondo(ASSE_N, 13, -11), mondo(ASSE_N, -40, -7), mondo(ASSE_S, 26.5, 7.5), mondo(ASSE_S, 52, -7)]) tombino(c, p[0], p[1], 1.19);
  c.restore();
  c.restore();
}

export default { x0: -708, x1: -587, z0: 27, z1: 175, dipingi, sgombro: sgombroDi(PIANTA) };
