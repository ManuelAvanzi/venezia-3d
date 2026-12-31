// Il pavimento di Campo San Polo e la pianta dei suoi arredi.
// Trachite grigia a corsi; una lista di pietra d'Istria gira tutto il campo a sette metri dai muri e ne ripete la forma, col fianco curvo
// a levante; dal pozzo, al centro del suo riquadro, partono quattro liste in croce che arrivano fino al giro.
// Gli attrezzi sono quelli di campo-margherita-suolo.js. Gira dentro gli operai: niente three, niente DOM.
import { TRACHITE, ISTRIA, sentiero, telaio, mondo, verso, corsi, riquadroPozzo, aiuola, tombino, dado, soglie, muro, sgombroDi } from './campo-margherita-suolo.js';

// il campo, come sta nei dati aperti: a levante la fila curva dei palazzi, a ponente il muro lungo, a mezzogiorno l'abside della chiesa
const CAMPO = [[-632.7, -402.2], [-631.9, -399.7], [-633.8, -399.4], [-630.9, -379.4], [-629.6, -379.5], [-629.3, -373.6], [-629.1, -364.4], [-629.4, -357.4], [-629.6, -355.5], [-630.2, -354.1], [-632.9, -354.1], [-635.8, -354.5], [-646.1, -353.3],
  [-648.1, -353.2], [-657.9, -348.1], [-666.9, -342.5], [-669, -345.4], [-670.5, -350.4], [-668.4, -351], [-666.1, -355.2], [-667.4, -359.7], [-671.1, -361.8], [-673.6, -361.3], [-675.4, -368.2], [-694.5, -363.2], [-695, -365.1], [-709.1, -402],
  [-715.4, -416], [-716.6, -417.7], [-711.4, -422], [-710.6, -422.2], [-710.3, -423.4], [-706.1, -426.3], [-706.2, -426.5], [-697.6, -432.3], [-691.4, -436.4], [-686.7, -439.2], [-684.6, -440.1], [-677.1, -445.1], [-677.4, -445.7], [-671.1, -450.6],
  [-667.8, -452.9], [-663.9, -448.8], [-661.8, -446.2], [-656.8, -440.9], [-653.4, -437.6], [-647.6, -431.3], [-637.9, -417.2], [-634.9, -411]];
// lo stesso contorno senza i denti dell'abside e delle calli: lungo questo corre il giro di pietra chiara
const GIRO = [[-632.7, -402.2], [-630.9, -379.4], [-629.1, -364.4], [-630.2, -354.1], [-648.1, -353.2], [-660, -350], [-675.4, -368.2], [-694.5, -363.2], [-709.1, -402], [-716.6, -417.7], [-706.1, -426.3], [-686.7, -439.2], [-667.8, -452.9],
  [-653.4, -437.6], [-647.6, -431.3], [-637.9, -417.2]];
// il telaio del campo: l'origine sul pozzo, x verso tramontana lungo l'asse, y verso levante
const POLO = { o: [-676.4, -396.5], a: [-0.316, -0.949] };
const ALBERI = [[-650.1, -404.7], [-671.4, -434.2], [-648.2, -366.5], [-688.6, -378.4]];
// il muro lungo di ponente (il campo sta a sinistra di chi va dal primo al secondo punto)
const PONENTE = muro([-695, -365.1], [-715.4, -416]), VERSO_P = verso(0.928, -0.372);
const NORD = verso(0, -1), SUD = verso(0, 1), EST = verso(1, 0), OVEST = verso(-1, 0);

export const PIANTA = {
  campo: CAMPO, alberi: ALBERI,
  // il pozzo grande, in mezzo: avvolge la vera generica delle tessere
  pozzi: [{ x: -676.4, z: -396.5, k: 1.35, gradini: 3, giro: verso(-0.316, -0.949) }],
  // i due casotti che nelle tessere sono solidi generici: qui sopra ci stanno un chiosco chiuso e l'edicola a otto lati
  chioschi: [{ pianta: [[-653.1, -378], [-652.2, -374.8], [-655.3, -374], [-656.1, -377.1]], fronti: [3], genere: 'chiosco', gronda: 3.3 },
    { pianta: [[-663.1, -354], [-661.5, -354.5], [-660.2, -353.8], [-659.6, -352], [-660.3, -350.9], [-662.1, -350.3], [-663.2, -350.9], [-663.8, -352.8]], fronti: [0, 1, 2], genere: 'edicola', gronda: 3.3 }],
  // le panchine sotto i quattro alberi (di schiena al tronco) e lungo il muro di ponente
  panchine: [[-652.6, -404.7, OVEST], [-650.1, -407.2, NORD], [-671.4, -431.7, SUD], [-668.9, -434.2, EST], [-648.2, -369, NORD], [-650.7, -366.5, OVEST], [-686.1, -378.4, EST], [-688.6, -380.9, NORD],
    [...PONENTE.p(16, 1.4), VERSO_P], [...PONENTE.p(18.6, 1.4), VERSO_P], [...PONENTE.p(33, 1.4), VERSO_P], [...PONENTE.p(35.6, 1.4), VERSO_P]],
  steli: [[-690, -408], [-682, -420], [-657, -420], [-660, -392], [-680, -375], [-641, -380]],
  bracci: [[-633.11, -394.65, -0.99, 0.14], [-629.46, -376.8, -1, 0.05], [-637.03, -354.36, -0.12, -0.99], [-655.39, -349.27, -0.47, -0.88], [-667.59, -352.47, 0.88, 0.48], [-674.83, -365.98, 0.97, -0.25], [-691.8, -363.87, -0.24, -0.97],
    [-700.27, -378.88, 0.93, -0.36], [-707.05, -396.63, 0.93, -0.36], [-714.69, -414.42, 0.91, -0.41], [-705.18, -427.19, 0.56, 0.83], [-689.05, -437.8, 0.51, 0.86], [-673.66, -448.61, 0.61, 0.79], [-658.97, -443.2, -0.73, 0.69],
    [-646.03, -429.02, -0.82, 0.57], [-635.86, -412.99, -0.9, 0.44]],
  cestini: [[-652.6, -403], [-673.1, -431.7], [-650.7, -368.3], [-686.1, -376.7], PONENTE.p(20.6, 1.3), PONENTE.p(31, 1.3)],
  fontanelle: [[-665.5, -365.4, verso(0.6, -0.8)]],
  pennoni: [[-654.1, -372.6, verso(-0.6, -0.8), 'venezia']],
};

function dipingi(c, q) {
  const fine = q.pxPerMetro >= 3, giunto = Math.max(0.07, 0.8 / q.pxPerMetro), tratto = Math.max(0.5, 2 / q.pxPerMetro);
  c.save(); c.globalAlpha = 1; c.setLineDash([]); c.lineCap = 'butt'; c.lineJoin = 'round';
  const campo = sentiero(CAMPO), giro = sentiero(GIRO); c.fillStyle = TRACHITE; c.fill(campo);
  c.save(); c.clip(campo);
  // la croce che parte dal pozzo: la trachite stesa dopo lungo i muri la ferma al giro
  c.save(); telaio(c, POLO); c.strokeStyle = ISTRIA; c.lineWidth = tratto; c.beginPath(); c.moveTo(-70, 0); c.lineTo(70, 0); c.moveTo(0, -70); c.lineTo(0, 70); c.stroke(); c.restore();
  // il giro: una lista a sette metri dai muri (prima una fascia chiara larga quattordici metri a cavallo del contorno, poi la trachite sopra, un filo più stretta)
  c.strokeStyle = ISTRIA; c.lineWidth = 14 + tratto; c.stroke(giro); c.strokeStyle = TRACHITE; c.lineWidth = 14 - tratto; c.stroke(giro);
  c.restore();
  corsi(c, POLO, [CAMPO], -62, 60, -52, 52, fine, giunto, 1700);
  c.save(); c.clip(campo);
  riquadroPozzo(c, -676.4, -396.5, Math.atan2(-0.949, -0.316), 13, tratto, fine);
  // le soglie delle calli e dei sottoporteghi
  soglie(c, [[[-629.6, -355.5], [-630.2, -354.1], [-635.8, -354.5]], [[-646.1, -353.3], [-648.1, -353.2]], [[-657.9, -348.1], [-666.9, -342.5], [-669, -345.4]], [[-715.4, -416], [-716.6, -417.7], [-711.4, -422]], [[-710.6, -422.2], [-710.3, -423.4]],
    [[-686.7, -439.2], [-684.6, -440.1]], [[-671.1, -450.6], [-667.8, -452.9]], [[-632.7, -402.2], [-631.9, -399.7], [-633.8, -399.4]]], tratto);
  // gli alberi, i dadi di pietra sotto i due casotti, la fontanella e il pennone, i tombini
  for (const a of ALBERI) aiuola(c, a[0], a[1], tratto);
  dado(c, -654.2, -376, 1.296, 4.6); c.fillStyle = ISTRIA; c.beginPath(); c.arc(-661.7, -352.4, 2.9, 0, 6.2832); c.fill();
  dado(c, -665.5, -365.4, 0.64, 1.5); dado(c, -654.1, -372.6, 0.3, 1.7);
  if (fine) { c.fillStyle = 'rgba(40,38,34,.7)'; c.fillRect(-665.4, -366.2, 0.5, 0.5); for (const p of [mondo(POLO, 22, 22), mondo(POLO, -18, -20), mondo(POLO, 20, -24), mondo(POLO, -16, 26)]) tombino(c, p[0], p[1], 0.32); }
  c.restore();
  c.restore();
}

export default { x0: -718, x1: -628, z0: -454, z1: -341, dipingi, sgombro: sgombroDi(PIANTA) };
