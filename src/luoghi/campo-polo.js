// Campo San Polo rifinito a mano, tutto in codice: grande, aperto e sobrio. La vera da pozzo grande al centro sui suoi tre gradini,
// le panchine rosse sotto i quattro alberi (che restano quelli generici) e lungo il muro di ponente, i lampioni a stelo e a braccio,
// i cestini, la fontanella di ghisa, il pennone, e i due casotti dei dati vestiti da chiosco e da edicola. Niente palco, niente porte.
// Le case attorno restano quelle generiche delle tessere. Il pavimento e la pianta degli arredi stanno in campo-polo-suolo.js;
// i pezzi (Cantiere, pozzo, panchina, lampioni, chiosco) sono quelli di campo-margherita.js.
import { Cantiere } from './campo-margherita.js';
import { PIANTA } from './campo-polo-suolo.js';

export const CENTRO = { x: -673, z: -398, raggio: 110 };

export async function costruisci(contesto) {
  const K = new Cantiere(contesto, 'campo San Polo', CENTRO);
  K.arreda(PIANTA);
  return K.chiudi();
}
