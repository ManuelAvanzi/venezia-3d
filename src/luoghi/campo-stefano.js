// Campo Santo Stefano rifinito a mano, tutto in codice: al centro il monumento a Niccolò Tommaseo (la statua di marmo sul piedistallo,
// con la pila di libri dietro), le due vere da pozzo, i tavolini dei caffè sui due lati, l'edicola verso la chiesa, il pennone,
// le panchine lungo Palazzo Loredan, i lampioni a stelo e a braccio, i cestini, i gradini della riva verso San Vidal.
// Le case attorno restano quelle generiche delle tessere. Il pavimento e la pianta degli arredi stanno in campo-stefano-suolo.js;
// i pezzi (Cantiere, Mucchio, pozzo, lampioni, chiosco) sono quelli di campo-margherita.js.
import * as THREE from 'three';
import { Cantiere, C, mat, uvDi, ISTRIA, ISTRIA2, ISTRIA3, BIANCO } from './campo-margherita.js';
import { PIANTA } from './campo-stefano-suolo.js';

export const CENTRO = { x: -647, z: 101, raggio: 125 };

const MARMO = C('#f3f0e9'), MARMO2 = C('#e2ddd1'), VELATO = C('#cfc9bb');

// il monumento: due gradini, il basamento, il dado con la lapide, la cornice, e in cima la figura in piedi col soprabito, le braccia
// conserte e la pila di libri dietro. Stilizzato: pochi solidi, ma la sagoma è quella. Il davanti è verso +z.
function monumento(K, m) {
  const M = K.grande, T0 = mat(m.x, 1, m.z, m.giro);
  M.T = T0;
  M.scatola(-2.2, 2.2, 0, 0.18, -2.2, 2.2, ISTRIA3, 'b'); M.scatola(-1.85, 1.85, 0.18, 0.36, -1.85, 1.85, ISTRIA2, 'b');
  M.scatola(-1.36, 1.36, 0.36, 0.78, -1.36, 1.36, ISTRIA, 'b'); M.scatola(-1.2, 1.2, 0.78, 0.94, -1.2, 1.2, ISTRIA2, 'b');
  M.scatola(-1, 1, 0.94, 3.02, -1, 1, MARMO, 'tb'); M.quad([-0.78, 1.5, 1.005], [0.78, 1.5, 1.005], [0.78, 2.54, 1.005], [-0.78, 2.54, 1.005], BIANCO, uvDi('lapide'));
  M.scatola(-1.14, 1.14, 3.02, 3.16, -1.14, 1.14, ISTRIA2); M.scatola(-1.26, 1.26, 3.16, 3.32, -1.26, 1.26, ISTRIA); M.scatola(-0.72, 0.72, 3.32, 3.46, -0.62, 0.62, MARMO2, 'b');
  // i libri, impilati dietro la gamba
  [[-0.5, 0.02, -0.56, -0.12, 0.14], [-0.46, 0.04, -0.54, -0.16, 0.13], [-0.52, -0.02, -0.5, -0.1, 0.15], [-0.44, 0.02, -0.52, -0.16, 0.12], [-0.48, 0, -0.55, -0.14, 0.14], [-0.42, 0.02, -0.5, -0.18, 0.12]].reduce((y, [x0, x1, z0, z1, h], k) => { M.scatola(x0, x1, y, y + h, z0, z1, k % 2 ? MARMO2 : VELATO, 'b'); return y + h; }, 3.46);
  // la figura: le gambe e le scarpe, il soprabito al ginocchio (un tornio schiacciato da davanti a dietro), le braccia conserte, la testa e la barba lunga
  for (const s of [-1, 1]) { M.scatola(0.06 + s * 0.19 - 0.13, 0.06 + s * 0.19 + 0.13, 3.46, 4.3, -0.14, 0.12, MARMO2, 'bt'); M.scatola(0.06 + s * 0.19 - 0.13, 0.06 + s * 0.19 + 0.13, 3.46, 3.6, 0.12, 0.32, MARMO2, 'br'); }
  M.T = T0.clone().multiply(new THREE.Matrix4().makeScale(1, 1, 0.72));
  M.tornio(0.06, 0, [[0.02, 4.16], [0.48, 4.14], [0.46, 4.24], [0.38, 4.78], [0.33, 5.06], [0.36, 5.36], [0.41, 5.6], [0.27, 5.77], [0.11, 5.85]], 8, MARMO);
  M.T = T0;
  for (const s of [-1, 1]) M.scatola(0.06 + s * 0.43 - 0.08, 0.06 + s * 0.43 + 0.08, 5.1, 5.63, -0.15, 0.13, MARMO2);
  M.scatola(-0.36, 0.48, 5.08, 5.23, 0.1, 0.33, MARMO2); M.scatola(-0.14, 0.3, 5.23, 5.34, 0.16, 0.33, MARMO, 'b');
  M.tornio(0.06, 0.03, [[0.09, 5.83], [0.15, 5.92], [0.175, 6.05], [0.15, 6.19], [0.07, 6.27], [0.01, 6.28]], 8, MARMO); M.scatola(-0.04, 0.16, 5.68, 5.97, 0.12, 0.24, MARMO2, 'r');
  M.T = null; K.ingombri.push([m.x, m.z, 3.1, 'monumento']); K.alone(m.x, m.z, 9, 0.3);
}

// i gradini di pietra che scendono nel rio (verso +z): tre, e l'ultimo sta sott'acqua
function gradiniRiva(K, r) {
  const M = K.grande; M.T = mat(r.x, 1, r.z, r.giro);
  for (let j = 1; j <= 3; j++) M.scatola(-1.3, 1.3, -1.35, -0.26 * j, 0.04 + (j - 1) * 0.3, 0.04 + j * 0.3, j === 3 ? ISTRIA3 : ISTRIA2, 'br');
  M.T = null;
}

export async function costruisci(contesto) {
  const K = new Cantiere(contesto, 'campo Santo Stefano', CENTRO);
  K.arreda(PIANTA);
  monumento(K, PIANTA.monumento); gradiniRiva(K, PIANTA.riva);
  return K.chiudi();
}
