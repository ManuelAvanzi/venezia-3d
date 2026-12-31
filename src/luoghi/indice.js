// I luoghi rifatti a mano, tutti in codice (nessuna fotografia): San Marco e il bacino, Rialto, il Canal Grande, la Salute e la Dogana.
//
// IL PATTO DI UN MODULO  public/src/luoghi/<nome>.js
//   export const CENTRO = { x, z, raggio };            dove sta, in metri di mondo (serve alla pagina di prova /prova-luogo.html?luogo=<nome>)
//   export async function costruisci(contesto)         torna { gruppo, cime, senzaCorpo, aggiorna }
//     contesto.lista        i luoghi di public/data/indice.json: { n, chiave, nome, x, z, ux, uz, lu, lv, alt } (centro, asse lungo, lati della scatola)
//     contesto.specchia     (materiale, forza) mette nel materiale il riflesso del cielo: per ori, vetri, rame
//     contesto.telefono     true sugli schermi piccoli: lì si rinuncia ai dettagli minuti
//     contesto.anisotropia  per le texture fatte su tela
//     gruppo                un THREE.Group già in coordinate di mondo (x est, z sud, y in alto, metri; acqua a y = 0, calpestio a y = 1)
//     cime                  [[numero del luogo, altezza in metri della cima]]: lì sopra va l'etichetta
//     senzaCorpo            i numeri dei luoghi di cui le tessere NON devono costruire il solido generico (edificio o ponte)
//     aggiorna(dt, camera, sera)   facoltativa, a ogni fotogramma: sera va da 0 (giorno) a 1 (notte); qui si accendono le luci e si
//                           nascondono i dettagli minuti quando la camera è lontana
//
// IL SUOLO DI UN LUOGO  public/src/luoghi/<nome>-suolo.js   (facoltativo; gira dentro gli operai: niente three, niente DOM)
//   export default { x0, x1, z0, z1, dipingi(c, riquadro), sgombro(x, z) }
//     dipingi   disegna il pavimento su una tela 2D già messa in metri di mondo (x verso destra, z verso il basso); riquadro = { x0, z0, x1, z1,
//               pxPerMetro } è la tessera che si sta dipingendo. L'acqua viene ritagliata dopo, da sé.
//     sgombro   true dove alberi, arredi e passanti generici non devono comparire
//     aperto(x, z)   facoltativa: true dove sotto l'edificio si passa a piedi (i portici). Lì il muro dell'impronta non ferma chi cammina:
//               deve valere anche sulla linea di facciata, quindi la striscia va allargata di mezzo metro verso fuori
//     muri      facoltativo: { numero del luogo: [[ax, az, bx, bz], …] } i muri in più contro cui si urta (il fondo del portico, le testate,
//               i pilastri), in metri di mondo; valgono solo quando la pagina rifà quel luogo
//   Il suolo va poi elencato in public/src/piazze/suolo.js, il modulo in MODULI qui sotto.
import * as THREE from 'three';

const MODULI = ['basilica', 'ducale', 'piazza', 'rialto', 'salute', 'san-giorgio', 'canal-grande', 'redentore', 'zanipolo', 'arsenale', 'frari', 'stazione', 'campo-margherita', 'campo-polo', 'campo-stefano'];

export async function costruisci(contesto) {
  const gruppo = new THREE.Group(); gruppo.name = 'luoghi rifatti a mano'; const cime = [], senzaCorpo = [], vivi = [];
  for (const nome of MODULI) {
    try { const m = await import(`./${nome}.js`), r = await m.costruisci(contesto); if (!r) continue;
      if (r.gruppo) gruppo.add(r.gruppo); cime.push(...(r.cime ?? [])); senzaCorpo.push(...(r.senzaCorpo ?? [])); if (r.aggiorna) vivi.push(r); }
    catch (e) { console.warn('luogo non costruito:', nome, e); }
  }
  return { gruppo, cime, senzaCorpo, aggiorna(dt, camera, sera) { for (const r of vivi) r.aggiorna(dt, camera, sera); } };
}
