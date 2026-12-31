// I pavimenti dei luoghi rifatti a mano e le zone che tengono sgombre dall'arredo generico.
// Lo leggono gli operai (operaio.js, operaio-strada.js). Qui si aggiungono, luogo per luogo, i disegni fatti dal vero.
import piazza from '../luoghi/piazza-suolo.js';
import salute from '../luoghi/salute-suolo.js';
import ducale from '../luoghi/ducale-suolo.js';
import redentore from '../luoghi/redentore-suolo.js';
import basilica from '../luoghi/basilica-suolo.js';
import zanipolo from '../luoghi/zanipolo-suolo.js';
import arsenale from '../luoghi/arsenale-suolo.js';
import frari from '../luoghi/frari-suolo.js';
import stazione from '../luoghi/stazione-suolo.js';
import campoMargherita from '../luoghi/campo-margherita-suolo.js';
import campoPolo from '../luoghi/campo-polo-suolo.js';
import campoStefano from '../luoghi/campo-stefano-suolo.js';
import rialto from '../luoghi/rialto-suolo.js';
const LUOGHI = [piazza, salute, ducale, redentore, basilica, zanipolo, arsenale, frari, stazione, campoMargherita, campoPolo, campoStefano, rialto];

// disegna sul suolo della tessera (c è la tela, già in metri del mondo) i pavimenti dei luoghi che la toccano
export function dipingiPiazze(c, riquadro) { for (const l of LUOGHI) if (l.x1 > riquadro.x0 && l.x0 < riquadro.x1 && l.z1 > riquadro.z0 && l.z0 < riquadro.z1) l.dipingi?.(c, riquadro); }
// vero dove un luogo rifatto a mano non vuole arredi, alberi o passanti generici
export function sgombro(x, z) { for (const l of LUOGHI) if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && l.sgombro?.(x, z)) return true; return false; }
export function haSgombri(x0, z0, x1, z1) { for (const l of LUOGHI) if (l.sgombro && l.x1 > x0 && l.x0 < x1 && l.z1 > z0 && l.z0 < z1) return true; return false; }
export function registra(luogo) { LUOGHI.push(luogo); }
// vero dove sotto un luogo rifatto a mano si passa a piedi (i portici): lì il muro dell'impronta non ferma chi cammina
export function aperto(x, z) { for (const l of LUOGHI) if (l.aperto && x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && l.aperto(x, z)) return true; return false; }
export function haAperti(x0, z0, x1, z1) { for (const l of LUOGHI) if (l.aperto && l.x1 > x0 && l.x0 < x1 && l.z1 > z0 && l.z0 < z1) return true; return false; }
// i muri in più di un luogo (il fondo dei portici, i pilastri), per numero di monumento: quelli col punto di mezzo nel riquadro
export function muriIn(x0, z0, x1, z1, numeri) { const out = [];
  for (const l of LUOGHI) for (const n in l.muri ?? {}) { if (!numeri.has(+n)) continue; for (const m of l.muri[n]) { const x = (m[0] + m[2]) / 2, z = (m[1] + m[3]) / 2; if (x >= x0 && x < x1 && z >= z0 && z < z1) out.push(m); } }
  return out; }
