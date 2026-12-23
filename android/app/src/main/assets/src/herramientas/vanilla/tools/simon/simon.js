class SimonTool {
  constructor() {
    this.colors = [
      { id: 0, freq: 329.6 },
      { id: 1, freq: 440 },
      { id: 2, freq: 554.4 },
      { id: 3, freq: 659.3 }
    ];
    this.sequence = [];
    this.playerIndex = 0;
    this.phase = 'idle';
    this.isPlaying = false;
    this.sessionActive = false;
    this.stepMs = 520;
    this.direction = 'forward';
    this.hits = 0;
    this.misses = 0;
    this.bestStreak = 0;
    this.round = 0;
    this.audioCtx = null;
    this.runToken = 0;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playTone(freq, dur) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur / 1000);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur / 1000 + 0.02);
    } catch (_) {}
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.resetStats();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('simon', { direction: this.direction, cadence: this.stepMs });
      }
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.active) mesa.start();
      else this.nextRound();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      this.runToken++;
      if (window.KinesisSession) KinesisSession.set('paused');
      this.setPlayButton('play_arrow', 'REANUDAR');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.phase = 'idle';
      mesa.pause();
      this.setInstruction('En pausa. Pulsa REANUDAR cuando quieras');
      this.setButtonsClickable(false);
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.match) {
        // Una melodía nueva, para que pausar no sirva para escucharla otra vez.
        if (!mesa.resume()) this.playTurn(mesa.match.round);
      } else if (this.sequence.length === 0) {
        this.nextRound();
      } else {
        this.playSequence();
      }
    }
  }

  manualReset() {
    this.runToken++;
    this.resetStats();
    if (this.isPlaying) {
      this.nextRound();
    } else {
      this.phase = 'idle';
      this.setInstruction('Pulsa INICIAR para empezar desde la ronda 1');
      this.setButtonsClickable(false);
    }
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    this.isPlaying = false;
    this.sessionActive = false;
    this.runToken++;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.phase = 'idle';
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setButtonsClickable(false);

    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end({
        maxStreak: this.bestStreak,
        direction: this.direction,
        primaryMetric: 'accuracy',
        minTrials: 3
      });
    }

    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.setInstruction('Pulsa INICIAR para escuchar y repetir la melodía');
    this.resetStats();

    if (result && result.summary && result.summary.total >= 3 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  changeDirection(val) {
    this.direction = val === 'reverse' ? 'reverse' : 'forward';
    this.abortSession();
  }

  abortSession() {
    if (this.isPlaying || this.sessionActive) {
      mesa.stop();
      this.isPlaying = false;
      this.sessionActive = false;
      this.runToken++;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.phase = 'idle';
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setButtonsClickable(false);
      if (window.SessionStats) SessionStats.session.abort();
      this.setPlayButton('play_arrow', 'INICIAR');
      this.setFinalizeVisible(false);
      this.setInstruction('Pulsa INICIAR para escuchar y repetir la melodía');
      this.resetStats();
    }
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.stepMs = [750, 520, 360].includes(parsed) ? parsed : 520;
  }

  resetStats() {
    this.sequence = [];
    this.playerIndex = 0;
    this.hits = 0;
    this.misses = 0;
    this.bestStreak = 0;
    this.round = 0;
    this.updateStats();
  }

  nextRound() {
    if (!this.isPlaying) return;
    this.round++;
    this.sequence.push(Math.floor(Math.random() * 4));
    this.updateStats();
    this.playSequence();
  }

  playTurn(round) {
    const notes = round + SimonTool.TURN_EXTRA_NOTES;
    this.sequence = Array.from({ length: notes }, () => Math.floor(Math.random() * 4));
    this.playSequence();
  }

  endTurn(points) {
    this.phase = 'idle';
    this.runToken++;
    this.setButtonsClickable(false);
    mesa.resolve(points);
  }

  async playSequence() {
    const token = ++this.runToken;
    this.phase = 'showing';
    this.setInstruction(
      this.direction === 'reverse'
        ? 'Escucha bien y repítelo atrás'
        : 'Escucha y observa la melodía...'
    );
    this.setButtonsClickable(false);

    const flashDuration = this.stepMs;
    const gap = Math.round(this.stepMs * 0.45);

    await this.sleep(420);

    for (let i = 0; i < this.sequence.length; i++) {
      if (!this.isPlaying || token !== this.runToken) return;
      const id = this.sequence[i];
      this.flashButton(id, flashDuration);
      this.playTone(this.colors[id].freq, flashDuration);
      await this.sleep(flashDuration + gap);
    }

    if (!this.isPlaying || token !== this.runToken) return;
    this.phase = 'input';
    this.playerIndex = 0;
    this.setInstruction(
      this.direction === 'reverse'
        ? 'Tu turno, tócalo atrás'
        : 'Tu turno, repite la melodía'
    );
    this.setButtonsClickable(true);
    mesa.startClock();
  }

  expectedIdAt(index) {
    if (this.direction === 'reverse') {
      return this.sequence[this.sequence.length - 1 - index];
    }
    return this.sequence[index];
  }

  handleTap(id) {
    if (this.phase !== 'input' || !this.isPlaying) return;

    this.flashButton(id, 220);
    this.playTone(this.colors[id].freq, 220);

    const expected = this.expectedIdAt(this.playerIndex);
    if (expected === id) {
      this.playerIndex++;
      if (this.playerIndex === this.sequence.length) {
        if (mesa.match) {
          this.setInstruction('¡Muy bien!');
          this.endTurn(1);
          return;
        }
        this.hits++;
        if (this.sequence.length > this.bestStreak) this.bestStreak = this.sequence.length;
        this.updateStats();
        this.recordTrial({ span: this.sequence.length, correct: true });
        this.setInstruction('¡Muy bien! Añadimos una nota');
        this.setButtonsClickable(false);
        const token = this.runToken;
        setTimeout(() => {
          if (this.isPlaying && token === this.runToken) this.nextRound();
        }, 1000);
      }
    } else if (mesa.match) {
      this.setInstruction('¡Casi! Era la que se ilumina');
      this.flashError(id);
      this.endTurn(0);
      setTimeout(() => this.highlightCorrect(expected), 380);
    } else {
      this.misses++;
      this.updateStats();
      this.recordTrial({ span: this.sequence.length, correct: false });
      this.setInstruction('¡Casi! Repetimos esta misma ronda');
      this.setButtonsClickable(false);
      this.flashError(id);
      const token = this.runToken;
      setTimeout(() => {
        if (this.isPlaying && token === this.runToken) this.highlightCorrect(expected);
      }, 380);
      setTimeout(() => {
        if (this.isPlaying && token === this.runToken) this.playSequence();
      }, 1500);
    }
  }

  recordTrial(trial) {
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial(trial);
    }
  }

  flashButton(id, duration) {
    const btn = document.getElementById('simon-' + id);
    if (!btn) return;
    btn.classList.add('lit');
    setTimeout(() => btn.classList.remove('lit'), duration);
  }

  flashError(id) {
    const btn = document.getElementById('simon-' + id);
    if (!btn) return;
    btn.classList.add('error');
    setTimeout(() => btn.classList.remove('error'), 420);
  }

  highlightCorrect(id) {
    const btn = document.getElementById('simon-' + id);
    if (!btn) return;
    btn.classList.add('lit');
    setTimeout(() => btn.classList.remove('lit'), 750);
  }

  setInstruction(text) {
    document.getElementById('simonInstruction').textContent = text;
  }

  setButtonsClickable(clickable) {
    for (let i = 0; i < 4; i++) {
      const btn = document.getElementById('simon-' + i);
      if (btn) btn.disabled = !clickable;
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  updateStats() {
    document.getElementById('statRound').textContent = this.round;
    document.getElementById('statHits').textContent = this.hits;
    document.getElementById('statMisses').textContent = this.misses;
    document.getElementById('statBest').textContent = this.bestStreak;
  }
}

// En partida, la primera ronda tiene ya tres notas. Con menos acierta todo el mundo.
SimonTool.TURN_EXTRA_NOTES = 2;

const tool = new SimonTool();

const mesa = LudovitaMesaUI.create({
  thinks: true,
  onTurn: ({ round }) => tool.playTurn(round),
  onTimeout: () => {
    tool.phase = 'idle';
    tool.runToken++;
    tool.setButtonsClickable(false);
    tool.setInstruction('Se acabó el tiempo');
  },
  onEnd: () => tool.finalize(),
  onCancel: () => tool.abortSession(),
  onRepeat: () => tool.togglePlay()
});

if (window.KinesisConfig) {
  KinesisConfig.bind('simon', [
    { key: 'sentido', selector: '#directionSelect' },
    { key: 'ritmo', selector: '#speedSelect' },
    ...mesa.configControls
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'simon',
    toolName: 'Simon Musical',
    primaryMetric: 'accuracy',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
