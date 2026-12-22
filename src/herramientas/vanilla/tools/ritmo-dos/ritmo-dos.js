class RitmoDosTool {
  constructor() {
    this.notes = [261.63, 329.63, 392.0, 523.25]; // Do, Mi, Sol, Do alto
    this.mode = 'guiada';
    this.layout = 'juntos';
    this.stepMs = 520;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle'; // idle | showing | input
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
    this.mode = val === 'inventada' ? 'inventada' : 'guiada';
    if (this.sessionActive) this.abortAndReset();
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
    this.setStatus('Pulsa INICIAR para empezar juntos');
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
      if (window.SessionStats) {
        SessionStats.session.start('ritmo-dos', { mode: this.mode, layout: this.layout });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      if (this.mode === 'guiada') {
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
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      if (this.mode === 'guiada') {
        this.playSequence();
      } else {
        this.phase = 'input';
        this.setStatus(`Turno de Jugador ${this.inventTurn} para añadir una nota`);
      }
    }
  }

  finalize() {
    if (!this.sessionActive) return;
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
    this.setStatus('Pulsa INICIAR para empezar juntos');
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
    this.setStatus('Escuchad la melodía...');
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
    this.setStatus(this.mode === 'guiada'
      ? 'Vuestro turno, repetidla juntos'
      : `Turno de Jugador ${this.inventTurn} para añadir una nota`);
  }

  handlePad(id) {
    this.flashPad(id, 240);
    this.playNote(id, 280);
    if (!this.isPlaying || this.phase !== 'input') return;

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

const tool = new RitmoDosTool();

if (window.KinesisConfig) {
  KinesisConfig.bind('ritmo-dos', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'disposicion', selector: '#layoutSelect' },
    { key: 'ritmo', selector: '#speedSelect' }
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
