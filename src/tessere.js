// Le tessere: quali servono, chi le costruisce (gli operai), come entrano in scena e come ne escono.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buco } from './modelli.js';

function geometriaAlbero(fine) { // da vicino tre masse di foglie morbide e il tronco; da lontano un solo solido
  const tinta = (g, hex, sfuma) => { const c = new THREE.Color(hex), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const o = sfuma ? 0.7 + 0.3 * Math.min(1, Math.max(0, (p.getY(i) - 2.6) / 4.6)) : 1; a[i * 3] = c.r * o; a[i * 3 + 1] = c.g * o; a[i * 3 + 2] = c.b * o; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  if (!fine) { const g = new THREE.IcosahedronGeometry(1, 0); g.scale(2.7, 3.3, 2.7); g.translate(0, 5.4, 0); g.computeVertexNormals(); return tinta(g, '#ffffff', true); }
  const massa = (r, x, y, z) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 1 + 0.14 * Math.sin(vx * 5.1 + vz * 3.3 + x * 2) * Math.cos(vy * 4.3 + vx * 2.2 + z); n.setXYZ(i, vx, vy, vz); p.setXYZ(i, vx * k * r + x, vy * k * r * 1.08 + y, vz * k * r + z); } return tinta(g, '#ffffff', true); };
  const tronco = new THREE.CylinderGeometry(0.2, 0.36, 3.8, 6, 1, true).toNonIndexed(); tronco.translate(0, 1.9, 0);
  return mergeGeometries([massa(2.25, 0, 5.3, 0), massa(1.65, 1.25, 4.4, 0.6), massa(1.6, -1.1, 4.7, -0.85), tinta(tronco, '#6f5744', false)]);
}
// la sfera che racchiude una geometria, dal riquadro dei suoi punti: un giro solo sui numeri, molto più svelto di computeBoundingSphere
const _min = [0, 0, 0], _max = [0, 0, 0];
function sfera(geo, pos) {
  if (pos.length < 3) { geo.boundingSphere = new THREE.Sphere(); return; }
  _min[0] = _min[1] = _min[2] = Infinity; _max[0] = _max[1] = _max[2] = -Infinity;
  for (let k = 0; k < pos.length; k += 3) { const x = pos[k], y = pos[k + 1], z = pos[k + 2]; if (x < _min[0]) _min[0] = x; if (x > _max[0]) _max[0] = x; if (y < _min[1]) _min[1] = y; if (y > _max[1]) _max[1] = y; if (z < _min[2]) _min[2] = z; if (z > _max[2]) _max[2] = z; }
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((_min[0] + _max[0]) / 2, (_min[1] + _max[1]) / 2, (_min[2] + _max[2]) / 2), Math.hypot(_max[0] - _min[0], _max[1] - _min[1], _max[2] - _min[2]) / 2);
}
const chiaveMuri = (cx, cz) => (cx + 8192) * 16384 + cz + 8192; /* la cella di 20 metri dei muri, come numero: niente stringhe a ogni domanda */
export const VERDI = ['#78984f', '#688646', '#86a35a', '#5f7d45', '#739456', '#88a065'].map(h => new THREE.Color(h));

export class Tessere {
  constructor({ scene, indice, rilievo, qualita, anisotropia, materiali, vita, fotoAlberi = null, senzaCorpo = [] }) {
    this.fotoAlberi = fotoAlberi; // gli alberi fotografici, se l'atlante c'è: altrimenti restano le sagome
    this.scene = scene; this.indice = indice; this.q = qualita; this.anisotropia = anisotropia; this.materiali = materiali; this.vita = vita; if (vita) vita.acque = this; /* le barche chiedono alle tessere dov'è acqua libera (navigabile, tetto) */
    this.lato = indice.lato; this.mappa = new Map(); this.coda = 0; this.scaricati = 0; this.pronte = 0; this.edifici = 0;
    this.matAlberi = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    // le foglie lasciano passare la luce: anche il lato in ombra di una chioma resta verde, non nero
    this.matAlberi.onBeforeCompile = sh => { buco(sh, materiali.uniformi.uVicinoAlberi, 'uVicinoAlberi'); sh.uniforms.uGiorno = materiali.uniformi.uGiorno; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGiorno;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.03 + 0.43 * uGiorno);'); };
    this.geoAlbero = geometriaAlbero(qualita.alberiFini); this.geoAlberoLontano = geometriaAlbero(false);
    // i negozi veri: le tende (teli a strisce) e le insegne coi nomi, che di sera si accendono
    this.matTende = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92 });
    this.matInsegne = tela => { const m = new THREE.MeshStandardMaterial({ map: tela, roughness: 0.55 });
      m.onBeforeCompile = sh => { sh.uniforms.uSera = materiali.uniformi.uSera; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSera;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uSera * 0.85;'); };
      m.customProgramCacheKey = () => 'insegne'; return m; };
    const { i0, i1, j0, j1 } = indice.tessere;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.mappa.set(i + '_' + j, { i, j, cx: (i + 0.5) * this.lato, cz: (j + 0.5) * this.lato, stato: 'vuota', px: 0, chiesto: 0 });
    this.totale = this.mappa.size;
    this.operai = [];
    for (let k = 0; k < qualita.operai; k++) {
      const w = new Worker('/venezia-3d/src/operaio.js', { type: 'module' });
      w.postMessage({ rilievo: { ...indice.rilievo, dati: rilievo.slice() }, lato: this.lato, cella: indice.cella, orto: indice.orto ?? null, ortoPx: qualita.ortoPx ?? 0, senza: senzaCorpo });
      w.onmessage = e => { w.libero = true; if (this.aPassi && performance.now() - this.tPasso < 300) this.arrivati.push(e.data); else this.arriva(e.data); };
      w.onerror = e => { w.libero = true; console.error('operaio:', e.message); };
      w.libero = true; this.operai.push(w);
    }
    this.onCarica = null; this.onTogli = null;
    this.arrivati = []; this.aPassi = false; this.tPasso = 0; /* le tessere pronte in attesa di entrare in scena, una per fotogramma (passo) */
  }

  // A ogni fotogramma entra in scena al più una tessera, e in due tempi: prima la sua immagine del suolo va alla scheda grafica, al fotogramma
  // dopo arrivano i solidi. Così il lavoro non cade tutto sullo stesso fotogramma. Se i fotogrammi non corrono (scheda nascosta) non si aspetta.
  passo(renderer = null) {
    this.aPassi = true; this.tPasso = performance.now(); const d = this.arrivati[0]; if (!d) return;
    if (renderer && d.suolo && !d.tex && !d.errore) { d.tex = this.immagineSuolo(d.suolo); renderer.initTexture(d.tex); if (d.edifici) return; }
    this.arrivati.shift(); this.arriva(d);
  }
  immagineSuolo(bitmap) { const tex = new THREE.CanvasTexture(bitmap); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.anisotropia; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; return tex; }

  // Sceglie il lavoro: prima le tessere mancanti più vicine, poi i suoli da ridisegnare più fini o più leggeri.
  aggiorna(tx, tz, raggio, alto, bici = false, daDove = 0) { // daDove: quanto è lontano l'occhio dal punto guardato
    const q = this.q, liberi = this.operai.filter(w => w.libero);
    const lista = [];
    for (const t of this.mappa.values()) {
      t.dist = Math.hypot(t.cx - tx, t.cz - tz);
      const vuole = t.dist < raggio, pxVoluto = bici && t.dist < q.finissimoFinoA ? q.pxBici : !alto && t.dist < q.fineFinoA ? q.pxVicino : q.pxLontano;
      if (t.stato === 'vuota' && vuole) lista.push({ t, cosa: 'tutto', px: pxVoluto, peso: t.dist });
      else if (t.stato === 'pronta') {
        if (q.scarica && t.dist > raggio + 700) this.togli(t);
        else if (t.px !== pxVoluto && !t.chiesto && (pxVoluto > t.px || t.dist > (t.px > q.pxVicino ? q.finissimoFinoA + 200 : q.fineFinoA + 250) || alto)) lista.push({ t, cosa: 'suolo', px: pxVoluto, peso: t.dist + (pxVoluto > t.px ? 300 : 3000) });
        if (t.stato === 'pronta') { // il dettaglio secondo la distanza dall'occhio
          const d = bici ? t.dist * 2 : Math.max(t.dist, daDove * 0.8); // in sella si vede vicino: il dettaglio sta tutto attorno alla bici
          t.gruppo.visible = !bici || t.dist < raggio + 250;
          if (t.alberi) {
            if (!t.alberi.userData.foto) { const g = d > q.alberiFiniFinoA ? this.geoAlberoLontano : this.geoAlbero; if (t.alberi.geometry !== g) t.alberi.geometry = g; }
            t.alberi.visible = d < (t.alberi.userData.foto ? q.alberiFinoA * 2 : q.alberiFinoA); t.alberi.castShadow = q.ombreAlberi && d < 900;
          }
          this.vita.livello(t.ferme, bici ? Math.max(0, t.dist - this.lato * 0.5) * 2.6 : d);
          if (t.insegne) t.insegne.visible = d < 420; if (t.tende) { t.tende.visible = d < 1100; t.tende.castShadow = d < 350; }
          if (t.geoEdifici) t.geoEdifici.setDrawRange(0, d < q.dettagliFinoA ? Infinity : t.triBase);
        }
      }
    }
    this.coda = lista.length;
    if (!liberi.length || !lista.length) return;
    lista.sort((a, b) => a.peso - b.peso);
    for (const w of liberi) {
      const l = lista.shift(); if (!l) break;
      if (l.cosa === 'tutto') l.t.stato = 'attesa'; else l.t.chiesto = l.px;
      w.libero = false; w.postMessage({ id: 0, i: l.t.i, j: l.t.j, px: l.px, cosa: l.cosa, rado: this.q.alberi, poca: this.q.scarica });
    }
  }

  arriva(d) {
    const t = this.mappa.get(d.i + '_' + d.j); if (!t) return;
    if (d.errore) { console.error(d.errore); t.stato = 'vuota'; t.chiesto = 0; return; }
    const tex = d.tex ?? this.immagineSuolo(d.suolo);
    if (!d.edifici) { // solo il suolo ridisegnato
      if (t.stato !== 'pronta') { d.suolo.close(); tex.dispose(); return; }
      d.foto?.close?.(); t.tex.image.close?.(); t.tex.dispose(); t.tex = tex; t.terreno.material.map = tex; t.px = d.px; t.chiesto = 0; return;
    }
    const g = new THREE.Group(); g.name = 'tessera ' + d.i + '_' + d.j;
    let foto = null; // la fotografia aerea della tessera, stesa sui tetti
    if (d.foto) { foto = new THREE.Texture(d.foto); foto.flipY = false; foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = this.anisotropia; foto.wrapS = foto.wrapT = THREE.ClampToEdgeWrapping; foto.needsUpdate = true; }
    const o = this.indice.orto, bordo = o?.margine ?? 0, matEdifici = this.materiali.edifici(foto, d.i * this.lato - bordo, d.j * this.lato - bordo, this.lato + 2 * bordo);
    if (d.edifici.ind.length) {
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.BufferAttribute(d.edifici.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(d.edifici.nor, 3));
      b.setAttribute('color', new THREE.BufferAttribute(d.edifici.col, 3)); b.setAttribute('muro', new THREE.BufferAttribute(d.edifici.muro, 4));
      b.setIndex(new THREE.BufferAttribute(d.edifici.ind, 1)); sfera(b, d.edifici.pos);
      const m = new THREE.Mesh(b, matEdifici); m.castShadow = m.receiveShadow = true; g.add(m); t.geoEdifici = b; t.triBase = d.edifici.quanti[0];
    }
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.BufferAttribute(d.terreno.pos, 3)); s.setAttribute('normal', new THREE.BufferAttribute(d.terreno.nor, 3)); s.setAttribute('uv', new THREE.BufferAttribute(d.terreno.uv, 2));
    s.setIndex(new THREE.BufferAttribute(d.terreno.ind, 1)); sfera(s, d.terreno.pos);
    const terreno = new THREE.Mesh(s, this.materiali.suolo(tex)); terreno.receiveShadow = true; g.add(terreno);
    t.piano = d.piano ?? null; // dove si cammina e dove si naviga, metro per metro
    t.vano = d.vano ?? null; // sotto gli archi dei ponti: la quota della pietra, per chi vola
    if (t.piano && !t.piano.some(v => v)) terreno.visible = false; // tutta acqua: il suolo non serve
    const n = d.alberi.length / 5;
    if (n && this.fotoAlberi) { const a = this.fotoAlberi.crea(d.alberi); g.add(a); t.alberi = a; }
    else if (n) {
      const a = new THREE.InstancedMesh(this.geoAlbero, this.matAlberi, n), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
      for (let k = 0; k < n; k++) {
        const o = k * 5, sc = d.alberi[o + 3], r = d.alberi[o + 4];
        P.set(d.alberi[o], d.alberi[o + 1] - 0.2, d.alberi[o + 2]); Q.setFromAxisAngle(Y, r * 6.283); S.set(sc * (0.85 + r * 0.3), sc, sc * (0.85 + r * 0.3));
        a.setMatrixAt(k, M.compose(P, Q, S)); a.setColorAt(k, c.copy(VERDI[Math.floor(r * 997) % VERDI.length]).multiplyScalar(0.85 + (r * 13 % 1) * 0.3));
      }
      a.castShadow = this.q.ombreAlberi; a.receiveShadow = true; a.computeBoundingSphere(); g.add(a); t.alberi = a;
    }
    const ferme = this.vita.ferme(d.vie, d.ormeggi); g.add(ferme);
    if (d.insegne) { const I = d.insegne, attr = (a, n) => new THREE.BufferAttribute(a, n);
      const tela = new THREE.CanvasTexture(I.tela); tela.flipY = false; tela.colorSpace = THREE.SRGBColorSpace; tela.anisotropy = this.anisotropia; tela.wrapS = tela.wrapT = THREE.ClampToEdgeWrapping;
      const gi = new THREE.BufferGeometry(); gi.setAttribute('position', attr(I.pos, 3)); gi.setAttribute('normal', attr(I.nor, 3)); gi.setAttribute('uv', attr(I.uv, 2)); gi.setIndex(attr(I.ind, 1)); sfera(gi, I.pos);
      t.insegne = new THREE.Mesh(gi, this.matInsegne(tela)); t.insegne.receiveShadow = true; g.add(t.insegne);
      if (I.tInd.length) { const gt = new THREE.BufferGeometry(); gt.setAttribute('position', attr(I.tPos, 3)); gt.setAttribute('normal', attr(I.tNor, 3)); gt.setAttribute('color', attr(I.tCol, 3)); gt.setIndex(attr(I.tInd, 1)); sfera(gt, I.tPos);
        t.tende = new THREE.Mesh(gt, this.matTende); t.tende.castShadow = t.tende.receiveShadow = true; g.add(t.tende); } }
    // per la bici: i muri contro cui si urta, in una griglia di 20 metri, e le vie coi loro nomi
    const griglia = new Map(), u = d.urti;
    for (let k = 0; k < u.length; k += 4) { const x0 = Math.floor(Math.min(u[k], u[k + 2]) / 20), x1 = Math.floor(Math.max(u[k], u[k + 2]) / 20), z0 = Math.floor(Math.min(u[k + 1], u[k + 3]) / 20), z1 = Math.floor(Math.max(u[k + 1], u[k + 3]) / 20);
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) { const c = chiaveMuri(cx, cz); let l = griglia.get(c); if (!l) griglia.set(c, l = []); l.push(k); } }
    Object.assign(t, { urti: u, griglia, strade: d.vie.strade, nomi: d.nomi, ferme, autoFerme: d.vie.auto, alberiDati: d.alberi, piccioni: d.vie.piccioni, fontane: d.vie.fontane });
    this.vita.entra(d.i + '_' + d.j, d.vie, d.ormeggi);
    t.tetti = d.tetti ?? null; // per il drone: la quota dei tetti, metro per metro
    // i dettagli della strada (strada.js): semafori, cartelli, lanterne, già in triangoli
    t.strada = d.strada ?? null;
    t.verdeDati = d.verde ?? null; t.pratiDati = d.prati ?? null;
    this.scene.add(g);
    Object.assign(t, { stato: 'pronta', gruppo: g, tex, terreno, foto, matEdifici, px: d.px, chiesto: 0, quanti: d.quanti });
    this.pronte++; this.edifici += d.quanti; this.scaricati += this.indice.tessere.elenco[d.i + '_' + d.j]?.[1] ?? 0;
    this.onCarica?.(t);
  }

  togli(t) {
    this.onTogli?.(t); t.tetti = null; t.piano = null; t.vano = null; this.vita.esce(t.i + '_' + t.j); this.vita.butta(t.ferme);
    t.verdeDati = t.pratiDati = null;
    this.scene.remove(t.gruppo); if (t.insegne) { t.insegne.geometry.dispose(); t.insegne.material.map.image.close?.(); t.insegne.material.map.dispose(); t.insegne.material.dispose(); } t.tende?.geometry.dispose(); t.geoEdifici?.dispose(); t.terreno.geometry.dispose(); t.terreno.material.dispose(); t.tex.image.close?.(); t.tex.dispose(); if (t.alberi?.userData.foto) t.alberi.geometry.dispose(); t.alberi?.dispose(); t.matEdifici?.dispose(); t.foto?.image.close?.(); t.foto?.dispose();
    this.pronte--; this.edifici -= t.quanti;
    Object.assign(t, { stato: 'vuota', gruppo: null, tex: null, terreno: null, foto: null, matEdifici: null, alberi: null, geoEdifici: null, insegne: null, tende: null, px: 0, chiesto: 0, urti: null, griglia: null, strade: null, nomi: null, ferme: null, autoFerme: null, alberiDati: null, piccioni: null, fontane: null });
  }

  // ---- domande della bici ----
  // i muri entro r metri da un punto: chiama fn(ax, az, bx, bz) per ciascuno
  // per il drone: la quota del tetto sotto un punto, in metri (0 dove non c'è un edificio o la tessera non è ancora pronta)
  tetto(x, z) {
    const i = Math.floor(x / this.lato), j = Math.floor(z / this.lato), g = this.mappa.get(i + '_' + j)?.tetti; if (!g) return 0;
    const n = Math.round(Math.sqrt(g.length)), p = this.lato / n;
    return g[Math.min(n - 1, Math.max(0, Math.floor((z - j * this.lato) / p))) * n + Math.min(n - 1, Math.max(0, Math.floor((x - i * this.lato) / p)))] * 0.1;
  }
  // la griglia del suolo: 0 acqua, da 1 a 127 la quota di calpestio in decimetri, più 128 se sotto passa una barca (l'arco di un ponte); -1 se la tessera non c'è ancora
  cella(x, z) { const n = this.lato, i = Math.floor(x / n), j = Math.floor(z / n), g = this.mappa.get(i + '_' + j)?.piano; if (!g) return -1; return g[Math.min(n - 1, Math.max(0, Math.floor(z - j * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(x - i * n)))]; }
  calpestabile(x, z) { const v = this.cella(x, z); return v < 0 || (v & 127) > 0; }
  // sotto l'arco di un ponte: a che quota sta la pietra, in metri; 0 dove non c'è un arco sotto cui passare
  sottoArco(x, z) { const n = this.lato, i = Math.floor(x / n), j = Math.floor(z / n), g = this.mappa.get(i + '_' + j)?.vano; if (!g) return 0; return g[Math.min(n - 1, Math.max(0, Math.floor(z - j * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(x - i * n)))] * 0.1; }
  navigabile(x, z) { const v = this.cella(x, z); return v < 0 || v === 0 || (v & 128) !== 0; }
  // la quota di chi cammina, in metri, ammorbidita fra una cella e l'altra (sui ponti); 0 sull'acqua aperta
  piano(x, z) {
    const fx = x - 0.5, fz = z - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), a = fx - x0, b = fz - z0; let s = 0, w = 0;
    for (let q = 0; q < 4; q++) { const v = this.cella(x0 + (q & 1) + 0.5, z0 + (q >> 1) + 0.5), h = v < 0 ? 10 : v & 127; if (!h) continue; const k = ((q & 1) ? a : 1 - a) * ((q >> 1) ? b : 1 - b); s += h * k; w += k; }
    return w > 0.02 ? s / w * 0.1 : 0;
  }
  muriVicini(x, z, r, fn) {
    const L = this.lato, visti = this._visti ??= new Set(); visti.clear();
    for (let tj = Math.floor((z - r - 60) / L); tj <= Math.floor((z + r + 60) / L); tj++) for (let ti = Math.floor((x - r - 60) / L); ti <= Math.floor((x + r + 60) / L); ti++) {
      const t = this.mappa.get(ti + '_' + tj); if (!t?.griglia) continue;
      for (let cz = Math.floor((z - r) / 20); cz <= Math.floor((z + r) / 20); cz++) for (let cx = Math.floor((x - r) / 20); cx <= Math.floor((x + r) / 20); cx++) {
        const l = t.griglia.get(chiaveMuri(cx, cz)); if (!l) continue;
        for (const k of l) { const id = ti * 4096 + tj + k * 16777216; if (visti.has(id)) continue; visti.add(id); fn(t.urti[k], t.urti[k + 1], t.urti[k + 2], t.urti[k + 3]); }
      }
    }
  }
  // la via più vicina a un punto: { x, z, ux, uz, dist, classe, larga, nome } oppure null
  viaVicina(x, z, fino = 60, soloConNome = false, classi = null) { // classi: una funzione che dice quali classi di via contano
    const L = this.lato; let meglio = null;
    for (let tj = Math.floor((z - fino) / L); tj <= Math.floor((z + fino) / L); tj++) for (let ti = Math.floor((x - fino) / L); ti <= Math.floor((x + fino) / L); ti++) {
      const t = this.mappa.get(ti + '_' + tj), s = t?.strade; if (!s) continue;
      for (let o = 0; o < s.length;) {
        const cl = s[o], larga = s[o + 1], n = s[o + 2], nome = t.nomi[s[o + 3]] ?? ''; o += 4;
        if ((soloConNome && !nome) || (classi && !classi(cl))) { o += n * 2; continue; }
        for (let p = 0; p + 1 < n; p++) { const ax = s[o + p * 2], az = s[o + p * 2 + 1], dx = s[o + p * 2 + 2] - ax, dz = s[o + p * 2 + 3] - az, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * k, pz = az + dz * k, dist = Math.hypot(x - px, z - pz);
          if (dist < fino && (!meglio || dist < meglio.dist)) { const l = Math.sqrt(l2); meglio = { x: px, z: pz, ux: dx / l, uz: dz / l, dist, classe: cl, larga, nome }; } }
        o += n * 2;
      }
    }
    return meglio;
  }

  get ferma() { return this.coda === 0 && !this.arrivati.length && this.operai.every(w => w.libero); }
}
