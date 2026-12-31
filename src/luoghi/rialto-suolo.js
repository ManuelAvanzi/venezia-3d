// Il suolo di Rialto: per ora tiene soltanto sgombro dall'arredo generico il bordo della Riva del Vin, dove rialto.js mette i suoi
// tavolini, gli ombrelloni e i fanali. Gira dentro gli operai: niente three, niente DOM.
// Il riquadro è stretto apposta: dentro il riquadro di un luogo gli operai non mettono lanterne né lampioni.

// il ponte in pianta, come in rialto.js: s corre lungo il ponte (verso il mercato), w di traverso (verso il Fondaco)
const OX = -200.625, OZ = -451.025, LX = -0.76655, LZ = -0.64219;
const sDi = (x, z) => (x - OX) * LX + (z - OZ) * LZ, wDi = (x, z) => -(x - OX) * LZ + (z - OZ) * LX;

export default {
  x0: -251.8, x1: -230.6, z0: -452.6, z1: -428.4,
  // la striscia dei tavolini: dal bordo dell'acqua a tre metri e mezzo verso le case, dal piede del ponte per ventotto metri
  sgombro(x, z) { const s = sDi(x, z), w = wDi(x, z); return s > 22.4 && s < 26.3 && w > -48 && w < -20.2; },
};
