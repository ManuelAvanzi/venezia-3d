// I materiali: fotografie di coppi, intonaco, pietra, selciato e asfalto (Poly Haven, CC0) stese su muri, tetti e suolo.
// Il colore resta quello di ogni edificio; la fotografia ci mette la grana, le fughe, il rilievo.
import * as THREE from 'three';

const FILE = { coppi: 'clay_roof_tiles_02', intonaco: 'grey_plaster_03', pietra: 'medieval_blocks_03', selciato: 'cobblestone_floor_08', asfalto: 'asphalt_02' };

function unPunto(r, g, b) { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; }

export function creaMateriali({ anisotropia, rilievo, leggero = false, facciate = true, cielo = null }) { // cielo: le uniformi della cupola (cielo.js): se ci sono, nei vetri si specchia il cielo fotografato
  const bianco = unPunto(255, 255, 255), piatto = unPunto(128, 128, 255), carica = new THREE.TextureLoader();
  const U = {}; // uniformi condivise da tutti i materiali
  let mancano = 0; const pronto = { tutto: false };
  for (const [nome, file] of Object.entries(FILE)) {
    const K = nome[0].toUpperCase() + nome.slice(1);
    U['t' + K] = { value: bianco }; U['n' + K] = { value: piatto }; U['m' + K] = { value: new THREE.Vector3(1, 1, 1) };
    const posa = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropia; return t; };
    mancano++;
    carica.load(`/venezia-3d/tex/${file}_diff.jpg`, t => {
      posa(t).colorSpace = THREE.SRGBColorSpace;
      // il colore medio: serve a togliere la tinta della fotografia e tenerne solo la grana
      const c = new OffscreenCanvas(16, 16).getContext('2d'); c.drawImage(t.image, 0, 0, 16, 16); const d = c.getImageData(0, 0, 16, 16).data, m = new THREE.Color(), s = new THREE.Vector3();
      for (let k = 0; k < d.length; k += 4) { m.setRGB(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, THREE.SRGBColorSpace); s.x += m.r; s.y += m.g; s.z += m.b; }
      U['m' + K].value.copy(s.multiplyScalar(4 / d.length)); U['t' + K].value = t; if (--mancano === 0) pronto.tutto = true;
    });
    if (rilievo) carica.load(`/venezia-3d/tex/${file}_nor_gl.jpg`, t => { U['n' + K].value = posa(t); });
  }
  U.uRilievo = { value: rilievo ? 1 : 0 }; U.uSera = { value: 0 }; U.uNotte = { value: 0 }; U.uFaro = { value: 0 }; U.uGesso = { value: 0 }; U.uGessoP = { value: new THREE.Vector4(0.90, 0.88, 0.84, 0.5) }; /* tinta del gesso e quanto resta del disegno */ U.uGiorno = { value: 1 }; U.uVicinoAuto = { value: new THREE.Vector3() }; U.uVicinoAlberi = { value: new THREE.Vector3() }; U.uCielo = { value: new THREE.Color(1, 1, 1) }; U.uVersoSole = { value: new THREE.Vector3(0.45, 0.7, 0.55) }; /* da dove arriva la luce, nel mondo: la pagina ci mette il suo vettore */
  const cieloVero = !!cielo && !leggero; if (cieloVero) Object.assign(U, { tCieloG: cielo.tGiorno, tCieloS: cielo.tSera, uSoleC: cielo.uSole, uMistoC: cielo.uMisto, uLuceC: cielo.uLuce, uNotteC: cielo.uNotte }); // uVicino*: (x, z, raggio) attorno a cui stanno i modelli veri

  // l'atlante delle facciate: 32 fotografie di finestre, porte e botteghe (8 colonne per 4 righe); nell'alfa: 255 muro, 160 oggetto, 64 vetro
  // Lo shader si compila in due versioni (CON_FACCIATE oppure no): con un «if» le schede grafiche integrate calcolano tutti e due i rami.
  U.tFacciate = { value: bianco }; U.uFacciate = { value: 0 }; let conFacciate = facciate; const muriVivi = new Set();
  if (facciate) new THREE.ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).load(`/venezia-3d/tex/facciate/facciate${leggero ? '-telefono' : ''}.webp`, bmp => {
    const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropia; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    U.tFacciate.value = t; U.uFacciate.value = bmp.height > bmp.width * 0.75 ? 2 : 1; // 1: atlante di 4 righe; 2: di 8, col piano terra esteso
  }, undefined, () => { conFacciate = false; for (const m of muriVivi) { delete m.defines.CON_FACCIATE; m.needsUpdate = true; } }); // senza atlante si torna alle facciate disegnate

  const COMUNE = `
    uniform sampler2D tCoppi, nCoppi, tIntonaco, nIntonaco, tPietra, nPietra, tSelciato, nSelciato, tAsfalto, nAsfalto;
    uniform vec3 mCoppi, mIntonaco, mPietra, mSelciato, mAsfalto; uniform float uRilievo;
    float caso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(caso(i), caso(i + vec2(1.0, 0.0)), f.x), mix(caso(i + vec2(0.0, 1.0)), caso(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 grana(sampler2D t, vec3 media, vec2 uv, vec2 gx, vec2 gy, float quanto) { return clamp(mix(vec3(1.0), textureGrad(t, uv, gx, gy).rgb / media, quanto), 0.3, 2.2); }
    vec3 piega(vec3 N, vec3 pv, vec2 uv, vec3 n, float forza) { // normale spostata dal rilievo della fotografia, senza tangenti
      vec3 q0 = dFdx(pv), q1 = dFdy(pv); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
      vec3 q1p = cross(q1, N), q0p = cross(N, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
      float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : inversesqrt(det);
      return normalize(N + (T * n.x + B * n.y) * sc * forza);
    }`;

  // ---------- edifici ----------
  // Un materiale per tessera (stesso programma per tutti): cambia solo la fotografia aerea stesa sui tetti.
  const preparaEdifici = (sh, propri) => {
    Object.assign(sh.uniforms, U, propri);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 muro;\nvarying vec4 vMuro;\nvarying vec2 vMondo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMuro = muro; vMondo = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMuro;\nvarying vec2 vMondo;\nuniform sampler2D tFoto, tFacciate; uniform vec4 uFoto; uniform float uSera, uFacciate, uGesso; uniform vec4 uGessoP; uniform vec3 uCielo, uVersoSole;' + (cieloVero ? `
#define CIELO_VERO
uniform sampler2D tCieloG, tCieloS; uniform vec3 uSoleC; uniform float uMistoC, uLuceC, uNotteC;
vec3 cieloVerso(vec3 d) { // lo stesso cielo della cupola, guardato lungo una direzione del mondo
  float u = (atan(d.z, d.x) - atan(uSoleC.z, uSoleC.x)) / 6.28318530718, v = clamp(asin(clamp(d.y, -1.0, 1.0)) / 1.57079632679, 0.004, 0.996);
  vec3 c = mix(texture2D(tCieloG, vec2(u + 0.595, v)).rgb, texture2D(tCieloS, vec2(u + 0.615, v)).rgb, uMistoC);
  return mix(c, vec3(0.05, 0.09, 0.2) * (0.35 + dot(c, vec3(0.3, 0.59, 0.11))), uNotteC) * 1.55 * uLuceC;
}` : '') + COMUNE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 uvD = vec2(0.0), gxD = vec2(0.0), gyD = vec2(0.0); vec3 nD = vec3(0.0, 0.0, 1.0); float lucido = 0.0, materia = 0.0, accesa = 0.0, specchio = 0.0; vec3 luceC = vec3(1.0, 0.62, 0.28), cieloR = uCielo;
      vec3 fotoC = texture2D(tFoto, (vMondo - uFoto.xy) * uFoto.z).rgb;
      {
        float dist = length(vViewPosition);
        if (vMuro.y < -500.0) { // ---- tetti: il colore è quello della fotografia aerea, la grana quella dei coppi
          diffuseColor.rgb = mix(diffuseColor.rgb, fotoC, (vMuro.w < 1.5 ? 0.86 : vMuro.w < 2.5 ? 0.7 : 0.0) * uFoto.w); // anche i tetti piani e di lastre prendono il colore dal vero
          if (vMuro.w < 0.5) { uvD = vMuro.xz / 4.6; gxD = dFdx(uvD); gyD = dFdy(uvD); diffuseColor.rgb *= grana(tCoppi, mCoppi, uvD, gxD, gyD, mix(0.95, 0.6, uFoto.w) * smoothstep(900.0, 250.0, dist)); materia = 1.0; }
          else if (vMuro.w < 1.5) { uvD = vMuro.xz / 7.0; gxD = dFdx(uvD); gyD = dFdy(uvD); diffuseColor.rgb *= grana(tAsfalto, mAsfalto, uvD, gxD, gyD, mix(0.7, 0.3, uFoto.w)); materia = 4.0; }
          else { // le facce lisce (pietra delle rive e dei ponti, tavolati, piombo dei tetti): la grana fine, stesa secondo il mondo
            uvD = vMondo / 2.6; gxD = dFdx(uvD); gyD = dFdy(uvD); diffuseColor.rgb *= grana(tIntonaco, mIntonaco, uvD, gxD, gyD, 0.8 * smoothstep(420.0, 30.0, dist)); materia = 2.0;
            if (vMuro.w > 3.5) { // la copertina della riva: conci di pietra d'Istria lunghi un metro e un quarto, il giunto scuro, lo spigolo verso l'acqua consumato e più chiaro, il piede sporco
              float cn = vMuro.x / 1.25, fg = min(fract(cn), 1.0 - fract(cn)) * 1.25, giunto = 1.0 - smoothstep(0.005, 0.016 + dist * 0.0012, fg), vic = smoothstep(260.0, 30.0, dist);
              diffuseColor.rgb *= (1.0 - 0.5 * giunto * vic) * (0.9 + 0.2 * caso(vec2(floor(cn), 3.0)) * vic) * mix(1.08, 0.8, smoothstep(0.1, 0.6, vMuro.z)) * (0.9 + 0.2 * rumore(vMondo * 1.3));
            }
          }
        } else if (vMuro.z < -5.0) { // ---- ringhiere: le sbarre si ritagliano dal pannello
          float passo = vMuro.x / 0.11, sbarra = step(abs(fract(passo) - 0.5), 0.1), fitto = fwidth(passo);
          float corrente = step(0.94, vMuro.y) + step(vMuro.y, 0.05);
          float resta = fitto < 0.45 ? sbarra : step(mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 3.0), 0.5);
          if (max(resta, corrente) < 0.5) discard;
        } else { // ---- muri
          float lw = abs(vMuro.w), semeT = floor(lw / 1000.0), lungo = lw - semeT * 1000.0, forzata = floor(vMuro.z / 1000.0 + 0.0005), alto = vMuro.z - forzata * 1000.0, stile = floor(semeT / 16.0), seme = semeT - stile * 16.0, sullAcqua = step(1.5, stile); /* stile 2 e 3: lo stesso muro, ma a filo d'acqua */
          stile -= sullAcqua * 2.0; // stile: 0 storico, 1 condominio moderno; forzata: la cella dell'atlante (+1) voluta da un negozio vero
          if (vMuro.w < 0.0) { uvD = vMuro.xy / 2.8; gxD = dFdx(uvD); gyD = dFdy(uvD); diffuseColor.rgb *= grana(tPietra, mPietra, uvD, gxD, gyD, 0.9); materia = 3.0; }
          else {
            uvD = vMuro.xy / 5.2 + seme * 0.37; gxD = dFdx(uvD); gyD = dFdy(uvD); diffuseColor.rgb *= grana(tIntonaco, mIntonaco, uvD, gxD, gyD, 0.9); materia = 2.0;
            diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.7, 0.95, vMuro.y)); // lo zoccolo
          }
          // il tempo sui muri: chiazze larghe, colature dall'alto, lo sporco che risale da terra
          float chiazze = rumore(vMuro.xy * 0.42 + seme * 17.0), colature = rumore(vec2(vMuro.x * 2.6 + seme * 5.0, vMuro.y * 0.22));
          diffuseColor.rgb *= (0.9 + 0.2 * chiazze) * (1.0 - 0.16 * colature * smoothstep(0.35, 1.0, colature)) * mix(0.86, 1.0, smoothstep(0.0, 1.6, vMuro.y + chiazze * 0.8));
          if (vMuro.w > 0.0 && stile < 0.5 && dist < 1100.0 && abs(lungo - 1.0) > 0.012) { // (lungo = 1 esatto: comignoli, solette, tavolati, che non hanno mattoni sotto) l'intonaco caduto: in basso, e a chiazze più su, resta il mattone. Quanto, lo decide l'edificio (ce n'è di tenuti bene e di lasciati andare)
            float cura = caso(vec2(seme, 2.7)), cade = rumore(vMuro.xy * 0.5 + seme * 9.1) * 0.62 + rumore(vMuro.xy * 2.3 + seme * 3.7) * 0.38;
            float soglia = mix(0.5, 0.8, smoothstep(0.2, 3.2, vMuro.y)) + 0.13 * cura - 0.08 * sullAcqua, nudo = smoothstep(soglia, soglia + 0.022, cade) * smoothstep(1100.0, 500.0, dist);
            if (nudo > 0.003) {
              vec2 b = vec2(vMuro.x / 0.27, vMuro.y / 0.075); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 fb = fract(b), ib = floor(b);
              float malta = max(step(fb.y, 0.17), step(fb.x, 0.05)) * (1.0 - smoothstep(0.3, 0.9, max(fwidth(b.x), fwidth(b.y)))); /* da lontano i corsi si fondono in un tono solo */
              vec3 mattone = mix(vec3(0.5, 0.245, 0.165) * (0.7 + 0.6 * caso(ib)) * (0.8 + 0.4 * chiazze), vec3(0.62, 0.58, 0.5), malta * 0.8);
              float orlo = smoothstep(soglia - 0.035, soglia, cade) * (1.0 - nudo); /* il bordo dell'intonaco fa una riga d'ombra */
              diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.3 * orlo), mattone, nudo);
            }
          }
          /* Le altezze arrivano a decimetri interi e sono uguali ai quattro vertici del muro, ma fra un punto e l'altro la scheda le restituisce con
             un errore sull'ultima cifra: una soglia che cade proprio su un decimetro (17,0 m = cinque piani esatti) scattava di qua e di là a ogni
             punto e l'ultimo piano di finestre sfarfallava. Per questo le soglie qui sotto stanno a metà fra due decimetri. */
          #ifdef CON_FACCIATE
          if (alto > 1.0) { // ---- finestre, porte e botteghe fotografate: una cella dell'atlante per campata e per piano
            const float PIANO = 3.3, CAMPATA = 2.7;
            float campate = floor(lungo / CAMPATA), piani = floor((alto - 0.5) / PIANO + 0.01);
            vec2 q = vec2(vMuro.x / CAMPATA + campate * 0.5, vMuro.y / PIANO), f = fract(q), n = floor(q);
            float dentro = step(0.0, q.x) * step(q.x, campate) * step(0.0, q.y) * step(n.y, piani - 0.5), terra = step(n.y, 0.5);
            float sposta = caso(vec2(floor(lungo * 20.0) * 0.013, seme + 0.5)) * 53.0; // ogni muro la sua sequenza: senza, tutti i lati di un edificio cominciano con le stesse botteghe
            float h1 = caso(n + seme * 7.3 + sposta), h2 = caso(n.yx * 1.7 + seme * 3.1 + sposta * 1.9), h3 = caso(vec2(n.x * 5.3 + seme + sposta, n.y + 9.1));
            float fam = mod(seme, 3.0), nobile = max(step(mod(seme, 5.0), 0.5), step(vMuro.w, 0.0)); // le persiane di un edificio sono tutte di un colore; i palazzi di pietra hanno le cornici
            float m4 = mod(seme, 4.0), balcone = (1.0 - terra) * step(7.15, alto) * min(1.0, step(abs(m4 - 1.0), 0.1) * step(n.y, 1.5 + step(10.75, alto)) * step(0.5, mod(n.x * 7.0 + seme, 3.0)) + step(abs(m4 - 3.0), 0.1) * step(n.y, 1.5) * step(abs(n.x - floor(campate * 0.5)), 0.5) * step(2.5, campate));
            float k;
            if (terra > 0.5) {
              // quante botteghe ha un muro lo decide il muro (da nessuna a tre su quattro); bar e panetteria, che hanno la scritta, al più una campata su cinque
              float quante = caso(vec2(seme * 1.31, 4.2)) * 0.78, insegna = step(abs(mod(n.x + seme, 5.0) - 2.0), 0.1) * step(h2, 0.5), g1 = h1 / (1.0 - quante);
              if (uFacciate > 1.5) { // atlante esteso (8 righe): il piano terra pesca fra una quarantina di elementi
                const float BOT[12] = float[12](24.0, 32.0, 33.0, 34.0, 35.0, 36.0, 37.0, 38.0, 39.0, 47.0, 27.0, 40.0);
                const float MOD[8] = float[8](27.0, 44.0, 45.0, 46.0, 44.0, 45.0, 40.0, 41.0);
                const float POR[9] = float[9](29.0, 48.0, 49.0, 50.0, 53.0, 55.0, 28.0, 51.0, 52.0);
                const float FIN[7] = float[7](31.0, 22.0, 56.0, 57.0, 58.0, 59.0, 63.0);
                const float VAR[6] = float[6](23.0, 60.0, 61.0, 62.0, 42.0, 54.0);
                if (g1 > 1.0) k = insegna > 0.5 ? (h3 < 0.5 ? 25.0 : 26.0) : stile > 0.5 ? MOD[int(h2 * 7.99)] : BOT[int(h2 * 11.99)];
                else if (stile > 0.5) k = g1 < 0.1 ? 30.0 : g1 < 0.18 ? 43.0 : g1 < 0.24 ? 62.0 : g1 < 0.62 ? (h2 < 0.5 ? 17.0 : 18.0) : 21.0;
                else k = g1 < 0.18 ? POR[int(h2 * 8.99)] : g1 < 0.3 ? VAR[int(h2 * 5.99)] : FIN[int(h2 * 6.99)];
                if (sullAcqua > 0.5) { /* un muro che scende nel rio: porte d'acqua e finestre con l'inferriata, niente botteghe */
                  const float PAQ[4] = float[4](51.0, 52.0, 28.0, 42.0); const float FAQ[6] = float[6](31.0, 57.0, 59.0, 22.0, 56.0, 60.0);
                  k = h1 < 0.16 ? PAQ[int(h2 * 3.99)] : FAQ[int(h2 * 5.99)]; }
                if (forzata > 0.5) { k = forzata - 1.0; h3 = 0.0; } // un negozio vero: la sua vetrina, non specchiata
              } else
              if (stile > 0.5) k = h1 > 1.0 - quante ? (insegna > 0.5 ? (h3 < 0.5 ? 25.0 : 26.0) : 27.0) : h1 < 0.1 ? 30.0 : h1 < 0.5 ? (h2 < 0.5 ? 17.0 : 18.0) : 21.0;
              else k = h1 > 1.0 - quante ? (insegna > 0.5 ? (h3 < 0.5 ? 25.0 : 26.0) : h2 < 0.3 ? 24.0 : h2 < 0.56 ? 27.0 : h2 < 0.76 ? 29.0 : 31.0) : h1 < 0.14 ? (h2 > 0.5 ? 28.0 : 29.0) : h1 < 0.2 ? 23.0 : (h2 > 0.4 ? 31.0 : 22.0);
            } else if (stile > 0.5) k = balcone > 0.5 ? 20.0 : h2 < 0.36 ? 16.0 : h2 < 0.62 ? 17.0 : h2 < 0.82 ? 18.0 : h2 < 0.92 ? 19.0 : 21.0;
            else if (balcone > 0.5) k = h2 > 0.82 ? 15.0 : 12.0 + fam;
            else if (nobile > 0.5) k = h2 > 0.55 ? 7.0 : 6.0;
            else k = h2 > 0.74 ? 8.0 + fam : (h2 > 0.66 && fam < 0.5) ? 11.0 : fam * 2.0 + step(0.5, h1);
            vec2 fu = clamp(vec2(1.0 - f.x, 1.0 - f.y), 0.002, 0.998); if (h3 > 0.5 && (terra < 0.5 || abs(k - 25.5) > 1.0)) fu.x = 1.0 - fu.x; // lungo il muro la x corre da destra a sinistra per chi guarda da fuori; una cella su due è specchiata, tranne quelle con la scritta
            vec2 PASSO = vec2(0.125, uFacciate > 1.5 ? 0.125 : 0.25);
            vec4 t = textureGrad(tFacciate, (vec2(mod(k, 8.0), floor(k / 8.0)) + fu) * PASSO, dFdx(q) * PASSO, dFdy(q) * PASSO);
            float vicino = dentro * smoothstep(1500.0, 600.0, dist);
            float muroQui = smoothstep(0.66, 0.97, t.a), vetro = (1.0 - smoothstep(0.28, 0.58, t.a)) * vicino;
            vec3 muroC = diffuseColor.rgb;
            // dove la fotografia dice «muro» resta l'intonaco dell'edificio, con l'ombra e lo sporco che la fotografia ha attorno al serramento
            diffuseColor.rgb = mix(muroC, mix(t.rgb, muroC * clamp(t.g / 0.604, 0.3, 1.25), muroQui), vicino);
            { // il rilievo dei serramenti: il vetro sta una spanna dentro il muro, persiane e cornici qualche centimetro fuori.
              // Un secondo e un terzo campione dell'atlante, spostati verso il sole, dicono se qui cade la loro ombra: l'ombra gira col sole
              vec3 Nm = inverseTransformDirection(normalize(vNormal), viewMatrix); float sn = dot(uVersoSole, Nm), quanto = smoothstep(0.03, 0.22, sn) * vicino * smoothstep(300.0, 110.0, dist) * step(0.5, uRilievo); /* sui telefoni no: sono due letture in più dell'atlante per ogni punto di muro al sole */
              if (quanto > 0.01) {
                vec2 versoS = vec2(dot(uVersoSole, vec3(-Nm.z, 0.0, Nm.x)), uVersoSole.y) / max(sn, 0.3) / vec2(CAMPATA, PIANO); /* di quanto ci si sposta sul muro, in celle, per ogni metro di profondità */
                versoS = vec2(h3 > 0.5 && (terra < 0.5 || abs(k - 25.5) > 1.0) ? versoS.x : -versoS.x, -versoS.y); versoS *= min(1.0, 0.75 / (length(versoS) + 0.001));
                vec2 cella = vec2(mod(k, 8.0), floor(k / 8.0)), gxF = dFdx(q) * PASSO, gyF = dFdy(q) * PASSO;
                float aDentro = textureGrad(tFacciate, (cella + clamp(fu + versoS * 0.24, 0.002, 0.998)) * PASSO, gxF, gyF).a, aFuori = textureGrad(tFacciate, (cella + clamp(fu + versoS * 0.1, 0.002, 0.998)) * PASSO, gxF, gyF).a;
                float vetroQui = 1.0 - smoothstep(0.28, 0.58, t.a), oggettoLi = smoothstep(0.45, 0.55, aFuori) * (1.0 - smoothstep(0.75, 0.9, aFuori));
                diffuseColor.rgb *= 1.0 - quanto * (0.6 * vetroQui * smoothstep(0.4, 0.6, aDentro) + 0.42 * muroQui * oggettoLi);
              }
            }
            diffuseColor.rgb *= 1.0 + 0.1 * (1.0 - smoothstep(0.0, 0.05, abs(q.y - 1.0))) * vicino * muroQui; // il marcapiano
            diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(alto - 0.45, alto - 0.05, vMuro.y) * smoothstep(900.0, 200.0, dist);
            lucido = vetro; materia *= 1.0 - (1.0 - muroQui) * vicino;
            vec3 Vv = normalize(vViewPosition), Nv = normalize(vNormal), suV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            vec3 rifl = reflect(-Vv, Nv); float sbieco = 1.0 - max(0.0, dot(Vv, Nv)); sbieco *= sbieco; sbieco *= sbieco;
            specchio = vetro * (0.06 + 0.55 * sbieco) * smoothstep(-0.1, 0.4, dot(rifl, suV)) * mix(1.0, 0.25, terra) * smoothstep(1.5, 9.0, vMuro.y + 2.0);
            #ifdef CIELO_VERO
            cieloR = cieloVerso(inverseTransformDirection(rifl, viewMatrix)); specchio *= 1.25;
            #endif
            accesa = vetro * max(step(0.42, caso(n * 3.1 + seme)) * (0.5 + 0.5 * h1), terra * (step(23.5, k) * step(k, 27.5) + step(31.5, k) * step(k, 39.5) + step(43.5, k) * step(k, 47.5))); // di sera: chi è in casa, e le botteghe
            accesa *= min(1.05, 0.28 + 1.7 * dot(t.rgb, vec3(0.3, 0.5, 0.2))); luceC = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.8, 0.56), h2); // la luce passa attraverso ciò che la fotografia mostra dietro il vetro: tende, scaffali, merce
          }
          #else
          if (alto > 1.0) { // ---- senza atlante: finestre, persiane, portoni e botteghe disegnati
            const float PIANO = 3.3, CAMPATA = 2.7;
            float campate = floor(lungo / CAMPATA), piani = floor((alto - 0.5) / PIANO + 0.01);
            vec2 q = vec2(vMuro.x / CAMPATA + campate * 0.5, vMuro.y / PIANO), f = fract(q), n = floor(q), aa = fwidth(q) * 1.1 + 0.0015;
            float dentro = step(0.0, q.x) * step(q.x, campate) * step(0.0, q.y) * step(n.y, piani - 0.5), terra = step(n.y, 0.5);
            float h1 = caso(n + seme * 7.3), h2 = caso(n.yx * 1.7 + seme * 3.1);
            float bottega = terra * step(0.45, h1), cieco = terra * step(h1, 0.12), chiusa = step(0.7, h2) * (1.0 - terra), portone = terra * (1.0 - bottega);
            float m4 = mod(seme, 4.0), balcone = (1.0 - terra) * step(7.15, alto) * min(1.0, step(abs(m4 - 1.0), 0.1) * step(n.y, 1.5 + step(10.75, alto)) * step(0.5, mod(n.x * 7.0 + seme, 3.0)) + step(abs(m4 - 3.0), 0.1) * step(n.y, 1.5) * step(abs(n.x - floor(campate * 0.5)), 0.5) * step(2.5, campate)); // la portafinestra sul balcone
            vec2 centro = mix(vec2(0.5, 0.56), vec2(0.5, 0.39), terra), mezzo = mix(vec2(0.185, 0.25), vec2(mix(0.2, 0.34, bottega), 0.385), terra);
            centro = mix(centro, vec2(0.5, 0.45), balcone); mezzo = mix(mezzo, vec2(0.2, 0.36), balcone);
            vec2 d = abs(f - centro) - mezzo, dc = d - vec2(0.04, 0.035);
            float vano = (1.0 - smoothstep(-aa.x, aa.x, d.x)) * (1.0 - smoothstep(-aa.y, aa.y, d.y)) * (1.0 - cieco);
            float cornice = (1.0 - smoothstep(-aa.x, aa.x, dc.x)) * (1.0 - smoothstep(-aa.y, aa.y, dc.y)) * (1.0 - cieco);
            float vicino = dentro * smoothstep(1100.0, 320.0, dist), fine = smoothstep(140.0, 40.0, dist);
            // l'incasso: vetri e serramenti stanno dentro lo spessore del muro, e spostandosi si vede la spalla del vano
            vec3 Vv = normalize(vViewPosition), Nv = normalize(vNormal), suV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), Tv = cross(Nv, suV);
            vec2 scivola = vec2(dot(-Vv, Tv), dot(-Vv, suV)) / max(0.16, dot(Vv, Nv));
            float fondo = mix(mix(0.2, 0.05, chiusa), mix(0.3, 0.16, bottega), terra) * smoothstep(420.0, 160.0, dist);
            vec2 fp = f + scivola * fondo / vec2(CAMPATA, PIANO), dp = abs(fp - centro) - mezzo;
            float vetroQui = (1.0 - smoothstep(-aa.x, aa.x, dp.x)) * (1.0 - smoothstep(-aa.y, aa.y, dp.y));
            vec3 muroC = diffuseColor.rgb;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(muroC, vec3(0.66, 0.63, 0.56), 0.7), (cornice - vano) * vicino);
            float cs = fract(seme * 0.37 + 0.11);
            vec3 legno = cs < 0.38 ? vec3(0.055, 0.12, 0.07) : cs < 0.7 ? vec3(0.13, 0.075, 0.045) : vec3(0.15, 0.17, 0.17);
            float stecche = mix(1.0, 0.72 + 0.28 * step(0.5, fract(vMuro.y / 0.085)), fine);
            vec3 vetro = mix(vec3(0.022, 0.03, 0.04), vec3(0.11, 0.15, 0.19), smoothstep(0.25, 0.85, fp.y) * (0.6 + 0.4 * h2));
            float telaio = fine * max(1.0 - smoothstep(0.0, 0.012, abs(fp.x - centro.x)), max((1.0 - smoothstep(0.0, 0.012, abs(fp.y - centro.y - 0.07))) * (1.0 - terra), step(-0.022, max(dp.x / 0.7, dp.y))));
            vetro = mix(vetro, vec3(0.5, 0.47, 0.42), telaio * 0.8);
            // la bottega: dentro è illuminata in basso e buia in alto, con la merce esposta, i montanti della porta e lo zoccolo
            vec2 vv = vec2((fp.x - centro.x) / mezzo.x, (fp.y - centro.y + mezzo.y) / (2.0 * mezzo.y));
            float merce = caso(floor(vec2(vv.x * 4.0 + 4.0, vv.y * 8.0)) + n * 3.7 + seme);
            vec3 vetrina = mix(vec3(0.1, 0.085, 0.07), vec3(0.4, 0.31, 0.19), h2) * (0.3 + 0.7 * smoothstep(0.8, 0.15, vv.y));
            vetrina *= mix(vec3(1.0), 0.45 + 1.1 * vec3(merce, fract(merce * 7.3), fract(merce * 13.7)), 0.5 * step(0.14, vv.y) * step(vv.y, 0.5) * step(0.3, merce) * fine);
            vetrina = mix(vetrina, legno * 1.5 + 0.02, max(step(abs(abs(vv.x) - 0.38), 0.035), step(abs(vv.y - 0.76), 0.014)) * fine);
            vetrina = mix(vetrina, muroC * 0.5, step(vv.y, 0.11));
            vetro = mix(vetro, vetrina, bottega);
            vec3 interno = mix(vetro, legno * stecche, chiusa);
            interno = mix(interno, legno * (0.8 + 0.2 * step(0.02, abs(fp.x - centro.x))) * mix(1.0, 0.85 + 0.15 * step(0.5, fract(fp.x * 9.0)), fine), portone);
            interno *= 1.0 - 0.4 * smoothstep(centro.y + mezzo.y - 0.1, centro.y + mezzo.y, fp.y); // l'ombra dell'architrave
            // la spalla: scura sotto l'architrave e ai lati, chiara sul davanzale
            vec3 spalla = muroC * mix(0.5, 1.05, step(0.0, dp.y) * step(fp.y, centro.y));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(spalla, interno, vetroQui), vano * vicino);
            // le ante aperte ai lati delle finestre
            float ax = abs(f.x - centro.x) - mezzo.x, anta = step(0.0, ax) * (1.0 - smoothstep(0.105 - aa.x, 0.105 + aa.x, ax)) * (1.0 - smoothstep(-aa.y, aa.y, d.y)) * (1.0 - terra) * (1.0 - chiusa) * step(0.3, h1);
            diffuseColor.rgb = mix(diffuseColor.rgb, legno * stecche * 1.25, anta * vicino);
            // l'insegna sopra la bottega: una fascia di colore con una riga chiara al centro
            float fascia = bottega * step(abs(f.x - 0.5), mezzo.x) * step(0.8, f.y) * step(f.y, 0.9) * step(0.25, h2);
            vec3 insegna = h2 < 0.45 ? vec3(0.05, 0.1, 0.07) : h2 < 0.65 ? vec3(0.16, 0.03, 0.03) : h2 < 0.85 ? vec3(0.03, 0.04, 0.08) : vec3(0.5, 0.45, 0.34);
            float scritta = step(abs(f.x - 0.5), mezzo.x * 0.5) * step(abs(f.y - 0.85), 0.011) * step(0.25, caso(vec2(floor(f.x * 90.0), n.x + seme))) * fine * 0.75;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(insegna, vec3(0.72, 0.68, 0.56) * (h2 < 0.85 ? 1.0 : 0.12), scritta), fascia * vicino);
            // il marcapiano sopra il piano terra e l'ombra sotto la gronda
            diffuseColor.rgb *= 1.0 + 0.1 * (1.0 - smoothstep(0.0, 0.05, abs(q.y - 1.0))) * vicino;
            diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(alto - 0.45, alto - 0.05, vMuro.y) * smoothstep(900.0, 200.0, dist);
            float vetroVero = vano * vetroQui * vicino * (1.0 - chiusa) * (1.0 - portone);
            lucido = vetroVero; materia *= 1.0 - max(vano, anta) * vicino;
            // il cielo nei vetri: poco guardando dritto, molto di sbieco, e solo se il riflesso guarda in alto
            vec3 rifl = reflect(-Vv, Nv); float sbieco = 1.0 - max(0.0, dot(Vv, Nv)); sbieco *= sbieco; sbieco *= sbieco;
            specchio = vetroVero * (0.05 + 0.5 * sbieco) * smoothstep(-0.1, 0.4, dot(rifl, suV)) * mix(1.0, 0.22, terra) * smoothstep(1.5, 9.0, vMuro.y + 2.0); // in basso, nei vicoli, il cielo non arriva
            #ifdef CIELO_VERO
            cieloR = cieloVerso(inverseTransformDirection(rifl, viewMatrix)); specchio *= 1.25;
            #endif
            accesa = vetroVero * step(0.42, caso(n * 3.1 + seme)) * (0.5 + 0.5 * h1); // di sera, le finestre di chi è in casa
          }
          #endif
          // i muri che scendono in acqua: sotto il piano di calpestio la pietra delle fondazioni, poi la fascia bagnata e le alghe fino al pelo dell'acqua
          if (vMuro.y < 0.14) {
            float giu = -vMuro.y, onda = (rumore(vec2(vMuro.x * 1.7 + seme, 3.0)) - 0.5) * 0.16, corsi = 0.86 + 0.14 * step(0.08, fract(vMuro.y / 0.42)) * step(0.03, fract(vMuro.x / 1.1 + 0.5 * floor(vMuro.y / 0.42)));
            vec3 fondazione = vec3(0.56, 0.54, 0.49) * (0.82 + 0.3 * rumore(vMuro.xy * vec2(1.3, 5.0))) * corsi;
            vec3 c = mix(diffuseColor.rgb, fondazione, smoothstep(0.14, 0.02, vMuro.y) * 0.9);
            c = mix(c, vec3(0.15, 0.14, 0.11), smoothstep(0.36 + onda, 0.58 + onda, giu) * 0.82);
            c = mix(c, vec3(0.09, 0.15, 0.07), smoothstep(0.62 + onda, 0.86 + onda, giu) * 0.88);
            diffuseColor.rgb = c; specchio *= step(0.14, vMuro.y); accesa *= step(0.14, vMuro.y);
          }
        }
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.1, lucido);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += luceC * accesa * uSera * 1.6 + cieloR * specchio;
      diffuseColor.rgb = mix(diffuseColor.rgb, uGessoP.rgb * (1.0 - 0.68 * uGessoP.a + uGessoP.a * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), uGesso); /* lo stile «plastico bianco»: tutto di gesso, resta solo un'ombra del disegno */
      { /* la sera ai piedi dei muri: la luce calda di lanterne e vetrine, a pozze lungo la via, che si perde salendo */
        float drittoS = 1.0 - smoothstep(0.25, 0.6, abs(inverseTransformDirection(normalize(vNormal), viewMatrix).y));
        float pozzaS = 0.5 + 0.5 * cos(vMuro.x * 0.52 + vMuro.w * 0.37); pozzaS = 0.42 + 0.58 * pozzaS * pozzaS;
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.36) * (uSera * 0.36 * drittoS * pozzaS * step(2.5, abs(vMuro.w)) * exp(-max(vMuro.y, 0.0) * 0.26)); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uRilievo > 0.5 && materia > 0.5) {
        vec3 nn = materia < 1.5 ? textureGrad(nCoppi, uvD, gxD, gyD).xyz : materia < 2.5 ? textureGrad(nIntonaco, uvD, gxD, gyD).xyz : materia < 3.5 ? textureGrad(nPietra, uvD, gxD, gyD).xyz : textureGrad(nAsfalto, uvD, gxD, gyD).xyz;
        normal = piega(normal, -vViewPosition, uvD, nn * 2.0 - 1.0, (materia < 1.5 ? 1.5 : 1.0) * smoothstep(520.0, 80.0, length(vViewPosition)));
      }`);
  };
  // foto: la fotografia aerea della tessera (o niente); x0, z0: l'angolo che copre; lato: quanti metri copre
  const edifici = (foto = null, x0 = 0, z0 = 0, lato = 1) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }), propri = { tFoto: { value: foto ?? bianco }, uFoto: { value: new THREE.Vector4(x0, z0, 1 / lato, foto ? 1 : 0) } };
    if (conFacciate) m.defines.CON_FACCIATE = ''; muriVivi.add(m); m.addEventListener('dispose', () => muriVivi.delete(m));
    m.onBeforeCompile = sh => preparaEdifici(sh, propri); m.customProgramCacheKey = () => 'edifici'; return m;
  };

  // ---------- suolo: il disegno della tessera più la grana fotografica da vicino ----------
  const preparaSuolo = sh => {
    Object.assign(sh.uniforms, U); sh.uniforms.uSeraSuolo = U.uSera;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTerra;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerra = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTerra;\nuniform float uSeraSuolo, uGesso; uniform vec4 uGessoP;' + COMUNE)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec2 uvA = vTerra / 3.6, uvS = vTerra / 1.2, pendenzaM = vec2(0.0); float pesoA = 0.0, pesoS = 0.0;
      {
        vec3 b = diffuseColor.rgb; float vicino = smoothstep(420.0, 40.0, length(vViewPosition));
        float verde = smoothstep(0.008, 0.04, b.g - b.r), acqua = smoothstep(0.02, 0.07, b.b - b.r), caldo = smoothstep(0.035, 0.075, b.r - b.b);
        float lastra = smoothstep(0.07, 0.12, (b.r + b.g + b.b) / 3.0) * (1.0 - caldo) * (1.0 - verde) * (1.0 - acqua); // a Venezia l'asfalto non c'è: ogni grigio neutro è pietra in lastre
        pesoA = (1.0 - caldo) * (1.0 - verde) * (1.0 - acqua) * (1.0 - lastra) * vicino; pesoS = caldo * (1.0 - verde) * vicino;
        vec3 a = texture2D(tAsfalto, uvA).rgb / mAsfalto, s = texture2D(tSelciato, uvS).rgb / mSelciato;
        diffuseColor.rgb *= clamp(mix(vec3(1.0), a, pesoA * 0.85) * mix(vec3(1.0), s, pesoS * 0.9), 0.35, 1.9);
        diffuseColor.rgb *= 1.0 + ((rumore(vTerra * 4.3) - 0.5) * 0.045 * vicino + (caso(floor(vTerra * 17.0)) - 0.5) * 0.06 * smoothstep(45.0, 6.0, length(vViewPosition))) * lastra; // la grana fine della pietra tagliata, senza crepe: il puntinato solo da vicino
        { // i masegni: lastre di trachite a corsi sfalsati, ogni corso della sua altezza e ogni lastra della sua lunghezza e del suo tono;
          // la fuga è scura e un po' irregolare, gli spigoli sono consumati. Da lontano sfumano. pendenzaM serve più sotto, al rilievo
          float dv = length(vViewPosition), fino = smoothstep(120.0, 24.0, dv) * lastra;
          if (fino > 0.01) { float riga = floor(vTerra.y / 0.48), lungaR = 0.78 + 0.5 * caso(vec2(riga, 3.0));
            vec2 q = vec2(vTerra.x / lungaR + 0.5 * mod(riga, 2.0) + 0.37 * caso(vec2(riga, 7.0)), vTerra.y / 0.48), f = fract(q), id = floor(q);
            vec2 d2 = vec2(min(f.x, 1.0 - f.x) * lungaR, min(f.y, 1.0 - f.y) * 0.48); float orlo = min(d2.x, d2.y) + (rumore(vTerra * 9.0) - 0.5) * 0.012;
            float larga = 0.015 + dv * 0.0017, fuga = 1.0 - smoothstep(0.004, larga + 0.01, orlo), smusso = 1.0 - smoothstep(larga, larga + 0.035, orlo);
            float t1 = caso(id), t2 = caso(id + 31.7), usura = rumore(vTerra * 1.7 + id * 0.3);
            vec3 tono = vec3(1.0) + (t1 - 0.5) * 0.24 + vec3(0.035, 0.0, -0.045) * (t2 - 0.5) * 2.0; /* qualche lastra più calda, qualcuna più azzurra */
            diffuseColor.rgb *= mix(vec3(1.0), tono * (0.9 + 0.2 * usura), fino) * mix(1.0, 0.36, fuga * fino) * (1.0 - 0.13 * smusso * (1.0 - fuga) * fino); /* attorno alla fuga lo sporco che ci si ferma */
            diffuseColor.rgb *= 1.0 + (caso(floor(vTerra * 61.0)) - 0.5) * 0.09 * smoothstep(16.0, 3.0, dv) * lastra; /* la bocciardatura, a due passi */
            vec2 versoOrlo = d2.x < d2.y ? vec2(f.x < 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, f.y < 0.5 ? -1.0 : 1.0);
            pendenzaM = versoOrlo * smusso * (1.0 - 0.6 * fuga) * fino * smoothstep(60.0, 10.0, dv); }
        }
        diffuseColor.rgb *= mix(1.0, pow(0.27 / max(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), 0.04), 0.6), lastra); /* la trachite è un grigio medio: al sole non sbianca, e dove la fotografia aerea è scura non annerisce */
        diffuseColor.rgb *= 0.86 + 0.28 * (rumore(vTerra * 0.13) * 0.6 + rumore(vTerra * 0.47 + 9.0) * 0.4) * (1.0 - acqua); // chiazze larghe: il suolo non è mai tutto uguale
        float erba = caso(floor(vTerra * 3.0)) * 0.5 + caso(floor(vTerra * 0.7)) * 0.5;
        diffuseColor.rgb *= 1.0 + (erba - 0.5) * 0.28 * verde * vicino;
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uRilievo > 0.5 && pesoA + pesoS > 0.02) {
        vec3 na = texture2D(nAsfalto, uvA).xyz * 2.0 - 1.0, ns = texture2D(nSelciato, uvS).xyz * 2.0 - 1.0;
        normal = piega(piega(normal, -vViewPosition, uvA, na, pesoA * 0.8), -vViewPosition, uvS, ns, pesoS * 1.3);
      }
      /* gli spigoli consumati dei masegni: la lastra scende verso la fuga, e la luce radente la disegna */
      if (uRilievo > 0.5 && dot(pendenzaM, pendenzaM) > 0.0001) normal = normalize(normal + (viewMatrix * vec4(pendenzaM.x, 0.0, pendenzaM.y, 0.0)).xyz * 0.38);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, uGessoP.rgb * (1.0 - 0.68 * uGessoP.a + uGessoP.a * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), uGesso); 
      /* la sera a terra: il chiarore diffuso delle luci della città, a chiazze larghe (le pozze sotto le lampade si sommano sopra) */
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.68, 0.40) * (uSeraSuolo * (0.10 + 0.12 * rumore(vTerra * 0.085 + 3.0)));`);
  };
  const suolo = mappa => { const m = new THREE.MeshStandardMaterial({ map: mappa, roughness: 0.96, metalness: 0, alphaTest: 0.5 }); m.onBeforeCompile = preparaSuolo; /* alphaTest: il suolo è trasparente dove c'è acqua */ m.customProgramCacheKey = () => 'suolo'; return m; };

  // ---------- i luoghi rifatti a mano: la grana della pietra ----------
  // I loro materiali sono tinte e disegni stesi su facce lisce: da vicino sembrano di plastica. Qui a ogni materiale opaco si aggiunge
  // la grana fotografica (stesa secondo il mondo, senza bisogno di coordinate) e, dove la scheda lo regge, il suo rilievo.
  const rifinisci = m => {
    if (!m || !m.isMeshStandardMaterial || m.transparent || m.metalness > 0.4 || m.userData.rifinito || m.userData.senzaGrana) return;
    m.userData.rifinito = true; const prima = m.onBeforeCompile, chiave = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
    m.onBeforeCompile = (sh, r) => { prima?.call(m, sh, r);
      sh.uniforms.tIntonaco = U.tIntonaco; sh.uniforms.nIntonaco = U.nIntonaco; sh.uniforms.mIntonaco = U.mIntonaco; sh.uniforms.uRilievo = U.uRilievo; sh.uniforms.uFaro = U.uFaro; sh.uniforms.uGesso = U.uGesso; sh.uniforms.uGessoP = U.uGessoP;
      const dichiara = /\btIntonaco\b/.test(sh.fragmentShader) ? '' : 'uniform sampler2D tIntonaco, nIntonaco; uniform vec3 mIntonaco; uniform float uRilievo;';
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPosLuogo;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 pL = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        pL = instanceMatrix * pL;
        #endif
        vPosLuogo = (modelMatrix * pL).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPosLuogo; uniform float uFaro, uGesso; uniform vec4 uGessoP; ${dichiara}
      float casoL(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rumoreL(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(casoL(i), casoL(i + vec2(1.0, 0.0)), f.x), mix(casoL(i + vec2(0.0, 1.0)), casoL(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 uvL; float vicinoL = smoothstep(240.0, 25.0, length(vViewPosition));
      { vec3 nL = abs(inverseTransformDirection(normalize(vNormal), viewMatrix));
        uvL = (nL.y > 0.62 ? vPosLuogo.xz : nL.x > nL.z ? vPosLuogo.zy : vPosLuogo.xy) / 3.4;
        diffuseColor.rgb *= mix(vec3(1.0), clamp(texture2D(tIntonaco, uvL).rgb / mIntonaco, 0.5, 1.6), 0.6 * vicinoL);
        diffuseColor.rgb *= 0.93 + 0.14 * rumoreL(vec2(vPosLuogo.x + vPosLuogo.z, vPosLuogo.y * 1.7) * 0.23); /* il tempo: chiazze larghe */
      }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, uGessoP.rgb * (1.0 - 0.68 * uGessoP.a + uGessoP.a * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), uGesso); 
      { /* la sera i monumenti sono illuminati dal basso: i fari scaldano i muri, accendono il sotto di cornici e archi, lasciano scuri i tetti,
           e la luce si perde salendo */
        float nyF = inverseTransformDirection(normalize(vNormal), viewMatrix).y;
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.79, 0.54) * (uFaro * 0.40 * clamp(0.82 - 0.62 * nyF, 0.26, 1.35) * mix(1.0, 0.42, smoothstep(3.0, 48.0, vPosLuogo.y))); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uRilievo > 0.5 && vicinoL > 0.02) { vec3 nT = texture2D(nIntonaco, uvL).xyz * 2.0 - 1.0, pv = -vViewPosition;
        vec3 q0 = dFdx(pv), q1 = dFdy(pv); vec2 s0 = dFdx(uvL), s1 = dFdy(uvL); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), Tl = q1p * s0.x + q0p * s1.x, Bl = q1p * s0.y + q0p * s1.y;
        float det = max(dot(Tl, Tl), dot(Bl, Bl)); normal = normalize(normal + (Tl * nT.x + Bl * nT.y) * (det == 0.0 ? 0.0 : inversesqrt(det)) * 0.9 * vicinoL); }`);
    };
    m.customProgramCacheKey = () => chiave + '|grana'; m.needsUpdate = true;
  };

  return { edifici, suolo, uniformi: U, pronto, rifinisci };
}
