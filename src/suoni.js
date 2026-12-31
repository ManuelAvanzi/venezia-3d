// I suoni d'ambiente: strati che girano in ciclo (brusio di piazza, traffico, uccelli, vento, acqua di fontana, sera,
// catena della bici) e colpi singoli (campane, campanello, piccioni che si alzano, un mezzo che passa).
// Il volume di ogni strato dipende da ciò che c'è attorno a chi guarda. I file e le loro misure stanno in public/suoni/suoni.json.
// Tutto resta spento finché non si accende dal pulsante: il browser non lascia suonare una pagina prima di un gesto.

const liscio = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Suoni {
  constructor() { this.acceso = false; this.ctx = null; this.cicli = new Map(); this.colpi = new Map(); this.caricati = false; this.prossimaCampana = 20 + Math.random() * 40; this.prossimoTubare = 6; this.ultimoMezzo = 0; }

  async accendi() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC) return false;
      this.ctx = new AC(); this.uscita = this.ctx.createGain(); this.uscita.gain.value = 0; this.uscita.connect(this.ctx.destination);
    }
    await this.ctx.resume(); this.acceso = true;
    this.uscita.gain.cancelScheduledValues(this.ctx.currentTime); this.uscita.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.4);
    if (!this.caricati) { this.caricati = true; this.carica(); } // i file arrivano mentre già si ascolta: ogni strato entra quando è pronto
    return true;
  }
  spegni() {
    this.acceso = false; if (!this.ctx) return;
    this.uscita.gain.cancelScheduledValues(this.ctx.currentTime); this.uscita.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    setTimeout(() => { if (!this.acceso) this.ctx.suspend(); }, 700);
  }

  async carica() {
    const elenco = await fetch('/venezia-3d/suoni/suoni.json').then(r => r.ok ? r.json() : null, () => null); if (!elenco) return;
    const voci = Array.isArray(elenco) ? elenco : elenco.suoni ?? [];
    await Promise.all(voci.map(async v => {
      try {
        const dati = await fetch('/venezia-3d/suoni/' + v.file).then(r => r.arrayBuffer()), buffer = await this.ctx.decodeAudioData(dati);
        const guadagno = v.guadagno ?? 1; // il manifesto può ritoccare il volume di un file
        if (v.tipo === 'ciclo') {
          const sorgente = this.ctx.createBufferSource(), g = this.ctx.createGain(); sorgente.buffer = buffer; sorgente.loop = true;
          if (v.fineCiclo > (v.inizioCiclo ?? 0)) { sorgente.loopStart = v.inizioCiclo ?? 0; sorgente.loopEnd = v.fineCiclo; }
          g.gain.value = 0; sorgente.connect(g).connect(this.uscita); sorgente.start(0, Math.random() * buffer.duration * 0.5);
          this.cicli.set(v.nome, { sorgente, g, guadagno, ora: 0 });
        } else this.colpi.set(v.nome, { buffer, guadagno });
      } catch (e) { console.warn('suono non caricato:', v.file, e.message); }
    }));
  }

  livello(nome, v, passo = 1) { // il volume a cui deve stare uno strato, da 0 a 1
    const c = this.cicli.get(nome); if (!c) return;
    const voluto = Math.max(0, Math.min(1.2, v)) * c.guadagno;
    if (Math.abs(voluto - c.ora) > 0.012) { c.ora = voluto; c.g.gain.setTargetAtTime(voluto, this.ctx.currentTime, 0.45); }
    if (passo !== 1 && Math.abs(c.sorgente.playbackRate.value - passo) > 0.02) c.sorgente.playbackRate.setTargetAtTime(passo, this.ctx.currentTime, 0.2);
  }
  colpo(nome, volume = 1, passo = 1) {
    const c = this.colpi.get(nome); if (!c || !this.acceso) return false;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = c.buffer; s.playbackRate.value = passo; g.gain.value = volume * c.guadagno; s.connect(g).connect(this.uscita); s.start(); return true;
  }

  // s: { dt, alto: metri sopra il suolo di chi guarda, inBici, velocita (m/s), gente e auto vicine, fontana: metri, verde: 0..1, sera: 0..1 }
  aggiorna(s) {
    if (!this.acceso || !this.ctx) return;
    const giu = 1 - liscio(s.alto, 40, 420), giorno = 1 - s.sera; // vicino a terra si sente la strada, in alto solo il vento e un brusio lontano
    this.livello('piazza', Math.min(1, s.gente / 16) * giu * (0.9 - 0.45 * s.sera));
    this.livello('uccelli', giorno * (0.12 + 0.6 * s.verde) * giu);
    this.livello('sera', s.sera * 0.55 * (0.35 + 0.65 * giu));
    this.livello('vento', (1 - giu) * 0.55 + (s.inBarca ? Math.min(0.3, Math.abs(s.velocita) * 0.05) : 0));
    const sciabordio = (s.acqua ?? 99) < 14 ? 0.16 * (1 - s.acqua / 14) + (s.inBarca ? 0.05 + Math.min(0.16, Math.abs(s.velocita) * 0.03) : 0) : 0; // l'acqua contro le rive e contro lo scafo
    this.livello('fontana', Math.max(s.fontana < 60 ? 0.95 / (1 + (s.fontana / 5) ** 2) * giu : 0, sciabordio * giu), s.fontana < 60 ? 1 : 0.8);
    this.prossimoTubare -= s.dt; // i piccioni che tubano, se ce n'è uno stormo a pochi passi
    if (this.prossimoTubare <= 0) { this.prossimoTubare = 12 + Math.random() * 22; if (s.piccioni && giu > 0.5 && giorno > 0.4) this.colpo('piccioni-tubare', 0.3); }
    // le campane, ogni tanto, da lontano
    this.prossimaCampana -= s.dt;
    if (this.prossimaCampana <= 0) { this.prossimaCampana = 80 + Math.random() * 110; this.colpo(Math.random() < 0.5 ? 'campana1' : 'campana2', 0.16 + 0.22 * giu); }
  }
}
