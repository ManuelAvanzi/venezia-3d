// Per chi cammina, attorno alla Basilica: il fornice della Torre dell'Orologio (18), da cui la piazza esce verso la Merceria dell'Orologio.
// Le misure ripetono quelle di basilica.js (il telaio della torre, l'asse e la mezza luce del fornice, la profondità del corpo): chi cambia là cambi anche qui.
// Gira dentro gli operai: niente three, niente DOM.

// il telaio della torre: x corre lungo il fronte (verso levante), z viene verso la piazza; l'origine a metà del fronte
const O = [36.15, -78.5], GIRO = Math.atan2(0.511, 0.859), CS = Math.cos(GIRO), SN = Math.sin(GIRO);
const mondo = (x, z) => [O[0] + x * CS + z * SN, O[1] - x * SN + z * CS];
// il fornice: l'asse, la mezza luce, e da dove a dove va in profondità. Il fronte del corpo sporge di quindici centimetri dalla linea delle ali;
// dietro, la pianta vera corre un po' di sbieco: da -8,35 a ponente a -8,6 a levante
const XC = 0.45, RF = 2.25, DAVANTI = 0.15, DIETRO = -8.6;
// quanto la striscia sporge oltre le due facce del corpo, e di quanto lì si stringe ai lati: fuori dal corpo non deve toccare i muri dei vicini
// (dietro, il fianco delle Procuratie Vecchie lungo la Merceria arriva proprio allo spigolo del piedritto)
const FUORI = 0.7, STRETTA = 0.35;

// vero sotto il fornice, da una faccia all'altra del corpo (le due linee dell'impronta comprese) e, un po' più stretto, poco oltre
function aperto(x, z) {
  const rx = x - O[0], rz = z - O[1], lx = rx * CS - rz * SN, lz = rx * SN + rz * CS;
  if (lx <= XC - RF || lx >= XC + RF || lz <= DIETRO - FUORI || lz >= DAVANTI + FUORI) return false;
  return (lz > DIETRO && lz < DAVANTI + 0.05) || (lx > XC - RF + STRETTA && lx < XC + RF - STRETTA);
}

// i muri contro cui si urta: i due piedritti, da davanti a dietro, e dietro una spalla di settanta centimetri lungo il muro del corpo,
// perché fra il piedritto e il muro dell'impronta (che cade a tratti di sessanta) non resti una fessura
const cm = v => Math.round(v * 100) / 100;
const muro = (x0, z0, x1, z1) => { const a = mondo(x0, z0), b = mondo(x1, z1); return [cm(a[0]), cm(a[1]), cm(b[0]), cm(b[1])]; };
const dietro = x => -8.35 - 0.25 * (x + 11.5) / 22.5;
const MURI = { 18: [
  muro(XC - RF, DAVANTI + 0.1, XC - RF, DIETRO), muro(XC + RF, DAVANTI + 0.1, XC + RF, DIETRO),
  muro(XC - RF, dietro(XC - RF), XC - RF - 0.7, dietro(XC - RF - 0.7)), muro(XC + RF, dietro(XC + RF), XC + RF + 0.7, dietro(XC + RF + 0.7)),
] };

export default { x0: 24, x1: 46, z0: -93, z1: -72, aperto, muri: MURI };
