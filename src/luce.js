// La luce del giorno e l'aria: dove sta il sole a ogni ora, di che colore sono il sole e la luce del cielo, quanto si espone la scena,
// la foschia serena e la nebbia di laguna. I colori del cielo (tramonto, blu della sera, velo della nebbia) stanno in cielo.js.
//
//   import { creaLuce } from './luce.js';
//   const luce = creaLuce({ scene, renderer, sole, volta, cielo, uniformi: materiali.uniformi, versoSole, alCambio });
//   luce.imposta(ora);                 l'ora del giorno, da 0 a 24 (dal tramonto all'alba la luce delle ombre è quella della luna)
//   luce.nebbia(true);                 la nebbia sale in un paio di secondi (luce.nebbia(true, true): subito)
//   luce.aggiorna(dt, camera);         ogni fotogramma: porta avanti il passaggio e regola la nebbia sull'altezza di chi guarda
//
//   sole, volta   la luce direzionale e la luce di cielo e terra (HemisphereLight) della scena
//   uniformi      quelle di materiali.js: qui si scrivono uGiorno, uSera, uCielo
//   versoSole     un Vector3 della pagina: ci si scrive la direzione da cui arriva la luce (quella delle ombre; mai più bassa di due gradi)
//   alCambio      chiamata con lo stato { sera, su, el, nebbia, versoSole } ogni volta che la luce cambia (per rifare l'ambiente dei riflessi)
import * as THREE from 'three';

const LISCIO = THREE.MathUtils.smoothstep, GRADI = Math.PI / 180;
// La curva dei toni «ACES» di three, rifatta qui per un colore solo. Serve alla nebbia: quando la scena si disegna direttamente sullo
// schermo three mescola il colore della nebbia DOPO la curva dei toni, così com'è; il cielo invece ci passa. Senza questa correzione
// ciò che sparisce nella nebbia verrebbe più chiaro del cielo che gli sta dietro, e i campanili lontani resterebbero come sagome bianche.
const curva = v => Math.max(0, Math.min(1, (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)));
function aSchermo(c, esposizione, fuori) {
  const k = esposizione / 0.6, r = c.r * k, g = c.g * k, b = c.b * k;
  const x = curva(0.59719 * r + 0.35458 * g + 0.04823 * b), y = curva(0.07600 * r + 0.90834 * g + 0.01566 * b), z = curva(0.02840 * r + 0.13383 * g + 0.83777 * b);
  return fuori.setRGB(Math.max(0, Math.min(1, 1.60475 * x - 0.53108 * y - 0.07367 * z)), Math.max(0, Math.min(1, -0.10208 * x + 1.10813 * y - 0.00605 * z)), Math.max(0, Math.min(1, -0.00327 * x - 0.07276 * y + 1.07602 * z)));
}
// la nebbia di laguna, per chi sta a terra o in barca: tutto bianco oltre i duecentocinquanta metri
const NEBBIA_VICINO = 3, NEBBIA_LONTANO = 250;

export function creaLuce({ scene, renderer, sole, volta, cielo, uniformi = {}, versoSole = new THREE.Vector3(), alCambio = null }) {
  const sereno = { vicino: scene.fog.near, lontano: scene.fog.far }, vero = new THREE.Vector3(), terra = volta.groundColor.clone();
  const BIANCO = new THREE.Color(1, 1, 1), ROSSO = new THREE.Color('#ff6f38'), ORO = new THREE.Color('#ffb46e'), CHIARO = new THREE.Color('#fff1dc'), LUNA = new THREE.Color('#a8bcf2'), BLU = new THREE.Color('#3f5f9c'), TERRA_BLU = new THREE.Color('#56607a'), c = new THREE.Color();
  const stato = { ora: 12, el: 1, su: 1, sera: 0, notte: 0, nebbia: 0, versoSole };
  let nebbia = 0, vuole = 0, altezza = 0;
  // il colore della nebbia «di scena» (per ciò che si disegna in un bersaglio: riflessi, compositore) e quello già passato dalla curva
  // dei toni (per ciò che si disegna direttamente sullo schermo): si sceglie a ogni disegno
  const nebbiaScena = scene.fog.color.clone(), nebbiaSchermo = scene.fog.color.clone(), primaDelDisegno = scene.onBeforeRender;
  scene.onBeforeRender = function (r, s, c, bersaglio) {
    primaDelDisegno.call(this, r, s, c, bersaglio);
    scene.fog.color.copy(bersaglio === null && r.toneMapping === THREE.ACESFilmicToneMapping ? nebbiaSchermo : nebbiaScena);
  };

  // le distanze della nebbia: serena quanto vuole la pagina; di laguna fitta per chi sta in basso, più rada via via che si sale
  // (dall'alto la città deve restare leggibile, dentro il suo velo)
  function distanze(k) {
    const vicino = NEBBIA_VICINO + altezza * 0.3, lontano = NEBBIA_LONTANO + altezza * 2.6;
    scene.fog.near = sereno.vicino * Math.pow(vicino / sereno.vicino, k); scene.fog.far = sereno.lontano * Math.pow(lontano / sereno.lontano, k);
  }

  function applica() {
    // posizione del sole a Venezia in una giornata di tarda primavera
    const ora = stato.ora, lat = 45.43 * GRADI, decl = 17 * GRADI, H = (ora - 13.3) * 15 * GRADI;
    const el = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H));
    // da sud, positivo verso ovest
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
    vero.set(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    // la luce delle ombre non scende sotto i due gradi: più giù le ombre non avrebbero più senso (e a quel punto il sole è spento)
    const elLuce = Math.max(el, 0.04); versoSole.set(-Math.sin(az) * Math.cos(elLuce), Math.sin(elLuce), Math.cos(az) * Math.cos(elLuce)).normalize();
    const alto = LISCIO(el, 0.03, 0.6), su = LISCIO(el, -0.03, 0.2), k = nebbia * nebbia * (3 - 2 * nebbia);
    // la foschia ha il colore dell'orizzonte fotografato; la nebbia quello del velo
    nebbiaScena.copy(cielo.imposta(vero, el, su, k, ora)); scene.fog.color.copy(nebbiaScena); distanze(k);
    const fonda = cielo.fonda ?? 0, lunaSu = cielo.lunaSu ?? 0;
    // il sole: bianco caldo da alto, d'oro verso sera, rosso sull'orizzonte; nella nebbia è velato e senza colore
    sole.color.copy(ROSSO).lerp(ORO, LISCIO(el, 0.0, 0.11)).lerp(CHIARO, LISCIO(el, 0.09, 0.6)).lerp(c.copy(cielo.velo).lerp(BIANCO, 0.6), 0.7 * k);
    sole.intensity = 3.9 * su * (1 - 0.86 * k);
    // tramontato il sole (la sua luce è già a zero) la luce delle ombre passa alla luna: fredda e debole, ma le ombre tornano
    if (el < -0.03 && cielo.luna) { versoSole.copy(cielo.luna); sole.color.copy(LUNA).lerp(c.copy(cielo.velo).lerp(BIANCO, 0.6), 0.7 * k); sole.intensity = 0.62 * lunaSu * (1 - 0.86 * k); }
    // la luce del cielo: l'ombra prende l'azzurro del cielo, nel blu della sera si fa blu, nella nebbia è bianca e più forte
    const crepuscolo = cielo.crepuscolo ?? 0;
    volta.color.copy(cielo.zenit).lerp(BIANCO, 0.45).lerp(BLU, 0.55 * crepuscolo).lerp(c.copy(cielo.velo).lerp(BIANCO, 0.75).multiplyScalar(0.55 + 0.45 * su), 0.85 * k);
    volta.groundColor.copy(terra).lerp(TERRA_BLU, 0.6 * crepuscolo);
    volta.intensity = (0.7 + 1.05 * su) * (1 + 0.5 * k) * (1 - 0.38 * fonda);
    // di sera l'occhio si abitua: la scena non sprofonda nel nero
    renderer.toneMappingExposure = 0.6 + 0.1 * alto + 0.3 * (1 - su);
    aSchermo(nebbiaScena, renderer.toneMappingExposure, nebbiaSchermo);
    // le luci si accendono quando il sole è basso: le prime verso le otto, tutte al tramonto
    const sera = 1 - LISCIO(el, -0.02, 0.13);
    if (uniformi.uGiorno) uniformi.uGiorno.value = su;
    if (uniformi.uSera) uniformi.uSera.value = sera;
    if (uniformi.uNotte) uniformi.uNotte.value = fonda;
    if (uniformi.uFaro) uniformi.uFaro.value = sera;
    // ciò che i vetri riflettono
    if (uniformi.uCielo) uniformi.uCielo.value.copy(cielo.orizzonte).lerp(cielo.zenit, 0.5).multiplyScalar(0.3 + 1.6 * su).lerp(cielo.velo, k);
    stato.el = el; stato.su = su; stato.sera = sera; stato.notte = fonda; stato.nebbia = nebbia;
    alCambio?.(stato);
  }

  return {
    stato,
    imposta(ora) { stato.ora = ora; applica(); return stato; },
    // accende o spegne la nebbia; «subito» salta il passaggio
    nebbia(si, subito = false) { vuole = si ? 1 : 0; if (subito && nebbia !== vuole) { nebbia = vuole; applica(); } return vuole === 1; },
    get conNebbia() { return vuole === 1; },
    aggiorna(dt, camera) {
      if (camera) altezza = Math.max(0, camera.position.y - 2);
      if (nebbia !== vuole) { const passo = Math.max(0, dt) / 2.2; nebbia = vuole > nebbia ? Math.min(vuole, nebbia + passo) : Math.max(vuole, nebbia - passo); applica(); }
      else if (nebbia > 0) distanze(1);
    },
  };
}
