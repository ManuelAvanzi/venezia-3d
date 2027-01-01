// Il cielo: due fotografie a mezza sfera (Poly Haven, CC0), una di pieno giorno e una di sera, stese su una cupola.
// La cupola gira col sole, così il chiarore della fotografia sta dalla parte da cui arriva la luce; di notte si spegne nel blu.
// Sopra le fotografie sta «l'aria», tutta in codice: il tramonto (arancio e rosa verso il sole, blu dalla parte opposta), il disco
// del sole basso, il blu della sera col chiarore che resta a ponente, e la nebbia di laguna che fa del cielo un velo lattiginoso.
// La stessa aria la usa l'acqua (acqua.js) per ciò che specchia: per questo il pezzo di shader è esportato.
import * as THREE from 'three';

// dove sta il sole nelle due fotografie (frazione della larghezza) e il colore del loro orizzonte
const SOLE_U = [0.595, 0.615], ORIZZONTE = [[154, 159, 173], [150, 156, 158]], ZENIT = [[124, 138, 169], [64, 105, 143]];
// le fotografie sono già «sviluppate»: questo le riporta alla luce della scena
const FORZA = 1.55;

// L'aria, per la cupola e per l'acqua.
//   c       il cielo fotografato, già sfumato nella foschia dell'orizzonte
//   d       la direzione in cui si guarda (lunga 1); sole: la direzione del sole
//   aria    x: tramonto (0..1), y: crepuscolo, il blu della sera (0..1), z: nebbia (0..1), w: il chiarore che resta a ponente (0..1)
//   velo    rgb: il colore della nebbia in cielo; a: quanto si vede il sole dietro la nebbia
//   disco   il colore del sole basso (nero: il disco non si disegna)
//   nitido  1 per la cupola; 0 per l'acqua, dove il disco diventa una macchia larga (le onde la spezzano in una striscia)
export const ARIA_GLSL = `
vec3 cieloAria(vec3 c, vec3 d, vec3 sole, vec4 aria, vec4 velo, vec3 disco, float nitido) {
  float su = clamp(d.y, 0.0, 1.0), cs = max(dot(d, sole), 0.0);
  float lato = clamp(0.5 + 0.5 * dot(normalize(d.xz + vec2(0.00001, 0.0)), normalize(sole.xz + vec2(0.00001, 0.0))), 0.0, 1.0);
  float chiaro = dot(c, vec3(0.3, 0.59, 0.11));
  // il tramonto: verso il sole l'orizzonte si accende d'arancio, più in alto e più in largo il cielo e le nuvole virano al rosa;
  // dalla parte opposta il cielo si fa più blu e più fondo, con una fascia rosata appena sopra l'orizzonte
  // (le potenze sono scritte a prodotti: pow con la base a zero o appena sotto darebbe un valore non valido, che poi sporca i riflessi)
  float lato2 = lato * lato, lato5 = lato2 * lato2 * lato, alone = lato5 * exp(-su * 6.0), rosa = lato * sqrt(lato) * exp(-su * 2.4), contro = 1.0 - lato, fascia = (su - 0.13) / 0.075;
  c *= mix(vec3(1.0), vec3(1.08, 0.96, 0.86), aria.x);
  c *= mix(vec3(1.0), vec3(1.30, 0.84, 0.56), aria.x * rosa);
  c *= mix(vec3(1.0), vec3(1.16, 0.86, 0.88), aria.x * aria.x * lato * (1.0 - exp(-su * 6.0)) * exp(-su * 1.3));
  c += aria.x * alone * vec3(1.0, 0.40, 0.08) * (0.3 + 1.1 * chiaro);
  c *= mix(vec3(1.0), vec3(0.56, 0.72, 1.06), aria.x * contro * (0.55 + 0.45 * exp(-su * 1.5)));
  c += aria.x * contro * contro * contro * exp(-fascia * fascia) * vec3(0.075, 0.022, 0.05);
  // il blu della sera: un blu pieno, più chiaro verso l'orizzonte, e a ponente il chiarore che resta
  vec3 blu = mix(vec3(0.016, 0.040, 0.125), vec3(0.050, 0.105, 0.250), exp(-su * 3.2));
  c += aria.y * blu * (0.55 + 0.6 * lato);
  c += aria.w * lato5 * lato2 * (exp(-su * 11.0) * vec3(0.62, 0.21, 0.05) + exp(-su * 4.5) * vec3(0.10, 0.045, 0.06));
  // il sole basso: il disco e il suo alone
  float tondo = mix(pow(cs, 900.0) * 0.6, smoothstep(0.99974, 0.99989, cs), nitido);
  c += disco * (tondo * 2.6 + pow(cs, 280.0) * 0.5 + pow(cs, 36.0) * 0.09) * (1.0 - 0.9 * aria.z);
  // la nebbia: il cielo è un velo di latte, appena più chiaro dove sta il sole
  vec3 latte = velo.rgb * (1.0 + velo.a * (pow(cs, 14.0) * 0.22 + pow(cs, 160.0) * 0.5 + mix(pow(cs, 600.0), smoothstep(0.99970, 0.99990, cs), nitido) * 0.9));
  return mix(c, latte, aria.z * (0.9 + 0.1 * (1.0 - su)));
}
// La notte, sopra l'aria: il blu che si spegne verso lo zenit, il chiarore della città sull'orizzonte, la luna e le stelle.
//   luna    xyz: dov'è la luna; w: quanto è accesa (0..1)      fonda   0 nell'ora blu .. 1 a notte fatta      nebbia  0..1
//   nitido  1 per la cupola (disco e stelle); 0 per l'acqua, dove la luna è una macchia larga che le onde spezzano in una striscia
float stelleCielo(vec3 d) {
  vec3 p = d * 150.0, i = floor(p), f = fract(p) - 0.5; float h = fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  vec3 o = (vec3(fract(h * 17.0), fract(h * 113.0), fract(h * 271.0)) - 0.5) * 0.6;
  return step(0.982, h) * smoothstep(0.13, 0.02, length(f - o)) * (0.3 + 0.7 * fract(h * 57.0));
}
vec3 cieloNotte(vec3 c, vec3 d, vec4 luna, float fonda, float nebbia, float nitido) {
  float su = clamp(d.y, 0.0, 1.0), cl = max(dot(d, normalize(luna.xyz)), 0.0), sereno = 1.0 - nebbia;
  c *= mix(1.0, 0.36 + 0.30 * exp(-su * 3.0), fonda * (1.0 - 0.6 * nebbia));
  c += fonda * exp(-su * 9.0) * vec3(0.030, 0.021, 0.012);
  float tondo = mix(pow(cl, 700.0) * 0.55, smoothstep(0.99990, 0.99996, cl), nitido);
  c += luna.w * (0.15 + 0.85 * sereno) * (tondo * vec3(1.9, 1.85, 1.65) * (0.25 + 0.75 * sereno) + pow(cl, 220.0) * vec3(0.20, 0.22, 0.26) + pow(cl, 14.0) * vec3(0.022, 0.030, 0.045));
  c += nitido * sereno * sqrt(fonda) * stelleCielo(d) * smoothstep(0.02, 0.22, d.y) * (1.0 - smoothstep(0.9990, 0.9999, cl)) * vec3(0.80, 0.86, 1.0) * 1.15;
  return c;
}`;

export function creaCielo({ scene, leggero, alCarico }) {
  const carica = new THREE.TextureLoader(), coda = leggero ? '_telefono' : '';
  const posa = t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
  const U = {
    tGiorno: { value: posa(carica.load(`/venezia-3d/tex/cielo_giorno${coda}.jpg`, alCarico)) }, tSera: { value: posa(carica.load(`/venezia-3d/tex/cielo_sera${coda}.jpg`, alCarico)) },
    uSole: { value: new THREE.Vector3(0, 1, 0) }, uMisto: { value: 0 }, uLuce: { value: 1 }, uNotte: { value: 0 }, uNebbia: { value: new THREE.Color() },
    uLuna: { value: new THREE.Vector4(0, 1, 0, 0) }, uFonda: { value: 0 }, uAria: { value: new THREE.Vector4(0, 0, 0, 0) }, uVelo: { value: new THREE.Vector4(0.8, 0.8, 0.8, 0) }, uDisco: { value: new THREE.Color(0, 0, 0) },
  };
  const materiale = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `
      uniform sampler2D tGiorno, tSera; uniform vec3 uSole, uNebbia, uDisco; uniform vec4 uAria, uVelo, uLuna; uniform float uMisto, uLuce, uNotte, uFonda; varying vec3 vDir;
      ${ARIA_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float u = (atan(d.z, d.x) - atan(uSole.z, uSole.x)) / 6.28318530718, v = clamp(asin(clamp(d.y, -1.0, 1.0)) / 1.57079632679, 0.004, 0.996);
        vec3 c = mix(texture2D(tGiorno, vec2(u + ${SOLE_U[0]}, v)).rgb, texture2D(tSera, vec2(u + ${SOLE_U[1]}, v)).rgb, uMisto);
        float chiaro = dot(c, vec3(0.3, 0.59, 0.11));
        // la notte: resta la forma delle nuvole, nel blu
        c = mix(c, vec3(0.05, 0.09, 0.2) * (0.35 + chiaro), uNotte) * ${FORZA.toFixed(2)} * uLuce;
        // verso l'orizzonte il cielo si perde nella foschia
        c = mix(c, uNebbia, smoothstep(0.075, -0.01, d.y));
        c = cieloAria(c, d, normalize(uSole), uAria, uVelo, uDisco, 1.0);
        c = cieloNotte(c, d, uLuna, uFonda, uAria.z, 1.0);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), materiale); cupola.scale.setScalar(20000); cupola.frustumCulled = false; cupola.renderOrder = -10; scene.add(cupola);
  const a = new THREE.Color(), b = new THREE.Color(), tinta = (coppia, misto, out) => out.copy(a.setRGB(coppia[0][0] / 255, coppia[0][1] / 255, coppia[0][2] / 255, THREE.SRGBColorSpace)).lerp(b.setRGB(coppia[1][0] / 255, coppia[1][1] / 255, coppia[1][2] / 255, THREE.SRGBColorSpace), misto);
  const LISCIO = THREE.MathUtils.smoothstep, ROSSO = new THREE.Color('#ff5a26'), ORO = new THREE.Color('#ffb25e'), GRIGIO = new THREE.Color(0.80, 0.815, 0.83), SERENA = new THREE.Color();

  return {
    cupola, uniformi: U, orizzonte: new THREE.Color(), zenit: new THREE.Color(), velo: new THREE.Color(), tramonto: 0, crepuscolo: 0,
    // la luna: dov'è (sale da sud-est verso sud fra le otto di sera e mezzanotte, poi scende verso sud-ovest fino all'alba), quanto è accesa, e quanto è fonda la notte
    luna: new THREE.Vector3(0.6, 0.4, 0.7).normalize(), lunaSu: 0, fonda: 0,
    // versoSole: direzione del sole; el: la sua altezza in radianti; su: 0 notte .. 1 giorno; nebbia: 0 sereno .. 1 nebbia di laguna.
    // Torna il colore della foschia all'orizzonte (quello da dare alla nebbia della scena).
    imposta(versoSole, el, su, nebbia = 0, ora = 12) {
      { const o = ora < 12 ? Math.min(31, ora + 24) : Math.max(17, ora), az = (-56 + (o - 20) * 10) * Math.PI / 180, e = (o <= 24 ? 13 + (o - 20) * 3 : 25 - (o - 24) * 2.6) * Math.PI / 180; /* le ore dopo mezzanotte contano come 24 + ora: la notte è una sola */ /* bassa sul bacino: la sua striscia sull'acqua è lunga */
        this.luna.set(-Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).normalize();
        this.lunaSu = LISCIO(-el, 0.03, 0.2); this.fonda = LISCIO(-el, 0.12, 0.36);
        U.uLuna.value.set(this.luna.x, this.luna.y, this.luna.z, this.lunaSu); U.uFonda.value = this.fonda; }
      const misto = 1 - LISCIO(el, 0.33, 0.7), notte = 1 - LISCIO(el, -0.1, 0.06), luce = 0.2 + 0.8 * su;
      U.uSole.value.copy(versoSole); U.uMisto.value = misto; U.uNotte.value = notte; U.uLuce.value = luce;
      tinta(ORIZZONTE, misto, this.orizzonte); tinta(ZENIT, misto, this.zenit);
      // il tramonto scalda l'orizzonte
      if (el < 0.33) this.orizzonte.lerp(a.set('#e8b98a'), 0.5 * (1 - LISCIO(el, 0.0, 0.33)) * su);
      // l'aria: il tramonto comincia verso le sette di sera ed è pieno col sole sull'orizzonte; poi viene il blu, e a ponente resta un chiarore
      const tramonto = LISCIO(0.37 - el, 0, 0.27) * LISCIO(el, -0.14, -0.02), crepuscolo = LISCIO(0.04 - el, 0, 0.11), bagliore = crepuscolo * LISCIO(el, -0.2, -0.03);
      this.tramonto = tramonto; this.crepuscolo = crepuscolo;
      U.uAria.value.set(tramonto, crepuscolo, nebbia, bagliore);
      // il disco: si disegna solo quando il sole è basso (più su c'è quello della fotografia); scendendo passa dall'oro al rosso
      U.uDisco.value.copy(ROSSO).lerp(ORO, LISCIO(el, 0.0, 0.13)).multiplyScalar(LISCIO(0.3 - el, 0, 0.16) * LISCIO(el, -0.035, 0.0));
      // la foschia serena all'orizzonte, e il velo della nebbia: un grigio di latte che prende un poco del colore dell'ora
      SERENA.copy(this.orizzonte).lerp(a.setRGB(0.03, 0.05, 0.1), notte).multiplyScalar(FORZA * luce);
      this.velo.copy(GRIGIO).lerp(this.orizzonte, 0.22).multiplyScalar(0.05 + 0.95 * Math.pow(su, 1.3)).lerp(a.setRGB(0.035, 0.045, 0.065), 0.55 * notte);
      U.uVelo.value.set(this.velo.r, this.velo.g, this.velo.b, LISCIO(el, -0.02, 0.12));
      U.uNebbia.value.copy(SERENA).lerp(this.velo, nebbia);
      return U.uNebbia.value;
    },
  };
}
