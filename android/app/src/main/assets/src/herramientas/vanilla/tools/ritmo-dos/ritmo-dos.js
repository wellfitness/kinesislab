class RitmoDosTool {
  constructor() {
    this.notes = [261.63, 329.63, 392.0, 523.25]; // Do, Mi, Sol, Do alto
    this.mode = 'guiada';
    this.layout = 'juntos';
    this.stepMs = 520;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle'; // idle | showing | input | invent | done
    this.sequence = [];
    this.inputIndex = 0;
    this.rounds = 0;
    this.inventTurn = 1; // 1 o 2
    this.audioCtx = null;
    this.runToken = 0;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playNote(id, dur = 360) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = this.notes[id] || 440;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur / 1000);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur / 1000 + 0.02);
    } catch (_) {}
  }

  flashPad(id, dur = 300) {
    const el = document.getElementById('rpad-' + id);
    if (!el) return;
    el.classList.add('lit');
    setTimeout(() => el.classList.remove('lit'), dur);
  }

  changeMode(val) {
    this.mode = ['inventada', 'duelo'].includes(val) ? val : 'guiada';
    if (this.sessionActive) this.abortAndReset();
    mesa.onSetupChange();
    this.showIntro();
  }

  showIntro() {
    this.setStatus(this.mode === 'duelo'
      ? 'Una persona inventa y la siguiente repite'
      : 'Pulsa INICIAR para empezar juntos');
  }

  // ---------- Duelo ----------
  startInventing() {
    this.sequence = [];
    this.phase = 'invent';
    this.updateInvention();
  }

  updateInvention() {
    const n = this.sequence.length;
    const { MIN_NOTES, MAX_NOTES } = RitmoDosTool;
    this.setStatus(n < MIN_NOTES
      ? `Inventa una melodía de ${MIN_NOTES} a ${MAX_NOTES} notas. Llevas ${n}`
      : `Llevas ${n} notas`);
    const done = document.getElementById('btnInventDone');
    done.hidden = false;
    done.disabled = n < MIN_NOTES;
  }

  finishInventing() {
    if (!this.isPlaying || this.phase !== 'invent' || this.sequence.length < RitmoDosTool.MIN_NOTES) return;
    this.phase = 'done';
    document.getElementById('btnInventDone').hidden = true;
    const player = mesa.match.current;
    mesa.relay(player, `Le toca a Jugador ${player}`, 'Escucha la melodía y repítela', () => this.playSequence());
  }

  resumeDuel() {
    if (this.phase === 'invent') {
      this.updateInvention();
    } else if (this.phase === 'input') {
      this.setStatus('Sigue por donde ibas');
      mesa.startClock();
    } else {
      this.playSequence();
    }
  }

  repeatNote(id) {
    if (id !== this.sequence[this.inputIndex]) {
      this.phase = 'done';
      this.setStatus('Esa no era');
      mesa.resolve(0);
      return;
    }
    this.inputIndex++;
    if (this.inputIndex < this.sequence.length) return;
    this.phase = 'done';
    this.setStatus('¡Clavada!');
    mesa.resolve(1);
  }

  changeLayout(val) {
    this.layout = val === 'frente' ? 'frente' : 'juntos';
    const top = document.getElementById('halfP2');
    if (top) top.classList.toggle('is-flipped', this.layout === 'frente');
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.stepMs = [720, 520, 360].includes(parsed) ? parsed : 520;
  }

  abortAndReset() {
    mesa.stop();
    document.getElementById('btnInventDone').hidden = true;
    this.runToken++;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle';
    this.sequence = [];
    this.inputIndex = 0;
    this.rounds = 0;
    if (window.SessionStats) SessionStats.session.abort();
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.showIntro();
    this.updateStats();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.sequence = [];
      this.inputIndex = 0;
      this.rounds = 0;
      this.inventTurn = 1;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('ritmo-dos', { mode: this.mode, layout: this.layout });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      if (mesa.active) {
        mesa.start();
      } else if (this.mode === 'guiada') {
        this.nextGuidedRound();
      } else {
        this.phase = 'input';
        this.setStatus('Jugador 1 añade la primera nota');
      }
      this.updateStats();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      this.runToken++;
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.setStatus('En pausa. Pulsa REANUDAR');
      mesa.pause();
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.match) {
        if (!mesa.resume()) this.resumeDuel();
      } else if (this.mode === 'guiada') {
        this.playSequence();
      } else {
        this.phase = 'input';
        this.setStatus(`Turno de Jugador ${this.inventTurn} para añadir una nota`);
      }
    }
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    this.runToken++;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle';
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 1 });
    document.getElementById('btnInventDone').hidden = true;
    this.showIntro();
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  nextGuidedRound() {
    this.sequence.push(Math.floor(Math.random() * 4));
    this.rounds++;
    this.updateStats();
    this.playSequence();
  }

  replaySequence() {
    if (!this.isPlaying || this.phase !== 'input' || !this.sequence.length) return;
    this.playSequence();
  }

  async playSequence() {
    const token = ++this.runToken;
    this.phase = 'showing';
    this.setStatus(mesa.match ? 'Escucha la melodía...' : 'Escuchad la melodía...');
    await this.sleep(360);
    for (let i = 0; i < this.sequence.length; i++) {
      if (!this.isPlaying || token !== this.runToken) return;
      const id = this.sequence[i];
      this.flashPad(id, this.stepMs);
      this.playNote(id, this.stepMs);
      await this.sleep(this.stepMs + Math.round(this.stepMs * 0.35));
    }
    if (!this.isPlaying || token !== this.runToken) return;
    this.phase = 'input';
    this.inputIndex = 0;
    if (mesa.match) {
      this.setStatus('Repite la melodía');
      mesa.startClock();
      return;
    }
    this.setStatus(this.mode === 'guiada'
      ? 'Vuestro turno, repetidla juntos'
      : `Turno de Jugador ${this.inventTurn} para añadir una nota`);
  }

  handlePad(id) {
    this.flashPad(id, 240);
    this.playNote(id, 280);
    if (this.isPlaying && this.phase === 'invent') {
      this.sequence.push(id);
      this.updateInvention();
      if (this.sequence.length === RitmoDosTool.MAX_NOTES) this.finishInventing();
      return;
    }
    if (!this.isPlaying || this.phase !== 'input') return;

    if (mesa.match) {
      this.repeatNote(id);
      return;
    }

    if (this.mode === 'inventada') {
      const owner = id < 2 ? 1 : 2;
      if (owner !== this.inventTurn) {
        this.setStatus(`Ahora le toca añadir nota a Jugador ${this.inventTurn}`);
        return;
      }
      this.sequence.push(id);
      this.rounds++;
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: 'note-' + id, correct: true });
      }
      this.inventTurn = this.inventTurn === 1 ? 2 : 1;
      this.updateStats();
      this.setStatus(`¡Genial! Ahora le toca añadir una nota a Jugador ${this.inventTurn}`);
      return;
    }

    const expected = this.sequence[this.inputIndex];
    if (id === expected) {
      this.inputIndex++;
      if (this.inputIndex === this.sequence.length) {
        if (window.SessionStats && this.sessionActive) {
          SessionStats.session.recordTrial({ span: this.sequence.length, correct: true });
        }
        this.setStatus('¡En equipo! Sumamos una nota');
        this.phase = 'showing';
        const token = this.runToken;
        setTimeout(() => {
          if (this.isPlaying && token === this.runToken) this.nextGuidedRound();
        }, 900);
      }
    } else {
      this.setStatus('¡Casi! La escuchamos otra vez sin prisa');
      this.phase = 'showing';
      const token = this.runToken;
      setTimeout(() => {
        if (this.isPlaying && token === this.runToken) this.playSequence();
      }, 1000);
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  setStatus(text) {
    const el = document.getElementById('ritmoStatus');
    if (el) el.textContent = text;
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  updateStats() {
    document.getElementById('statNotes').textContent = String(this.sequence.length);
    document.getElementById('statRounds').textContent = String(this.rounds);
  }
}

RitmoDosTool.MIN_NOTES = 3;
RitmoDosTool.MAX_NOTES = 6;

const tool = new RitmoDosTool();

const mesa = LudovitaMesaUI.create({
  thinks: true,
  minPlayers: 2,
  enabled: () => tool.mode === 'duelo',
  scoring: 'Se juega en <strong>Duelo</strong>. Una persona inventa de 3 a 6 notas y la siguiente las repite. Si las clava suma un punto. Todos inventáis y repetís las mismas veces.',
  // Inventa quien va antes en la mesa, así quien acaba de repetir inventa la próxima.
  handoff: ({ player, players }) => {
    const inventor = player === 1 ? players : player - 1;
    return { player: inventor, title: `Jugador ${inventor} inventa una melodía`, note: `Para que la repita Jugador ${player}` };
  },
  onTurn: () => tool.startInventing(),
  onTimeout: () => { tool.phase = 'done'; },
  onEnd: () => tool.finalize(),
  onCancel: () => tool.abortAndReset(),
  onRepeat: () => tool.togglePlay()
});

if (window.KinesisConfig) {
  KinesisConfig.bind('ritmo-dos', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'disposicion', selector: '#layoutSelect' },
    { key: 'ritmo', selector: '#speedSelect' },
    ...mesa.configControls
  ]);
}

// Con dos personas tocando a la vez el navegador no lanza el click del segundo
// dedo, así que los botones responden al apoyar cada dedo.
if (window.KinesisTap) {
  tool.notes.forEach((_, id) => {
    KinesisTap.bind(document.getElementById('rpad-' + id), () => tool.handlePad(id));
  });
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'ritmo-dos',
    toolName: 'Ritmo de Dos',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
