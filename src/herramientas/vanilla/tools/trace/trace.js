class TraceTool {
  constructor() {
    this.shapes = [
      {
        name: 'Infinito',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M100 100 C70 50, 20 50, 20 100 C20 150, 70 150, 100 100 C130 50, 180 50, 180 100 C180 150, 130 150, 100 100 Z"/></svg>'
      },
      {
        name: 'Espiral',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" aria-hidden="true"><path d="M100 100 m0 0 a10 10 0 1 1 14 14 a24 24 0 1 1 -34 -34 a42 42 0 1 1 60 60 a64 64 0 1 1 -88 -88"/></svg>'
      },
      {
        name: 'Estrella',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round" aria-hidden="true"><polygon points="100,20 123,74 182,78 137,116 151,174 100,142 49,174 63,116 18,78 77,74"/></svg>'
      },
      {
        name: 'Corazón',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M100 170 C40 130, 22 86, 48 56 C70 32, 94 46, 100 66 C106 46, 130 32, 152 56 C178 86, 160 130, 100 170 Z"/></svg>'
      },
      {
        name: 'Ola',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" aria-hidden="true"><path d="M16 110 C42 42, 74 42, 100 100 C126 158, 158 158, 184 90"/></svg>'
      },
      {
        name: 'Zigzag',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18,145 58,55 100,145 142,55 182,145"/></svg>'
      },
      {
        name: 'Círculo',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" aria-hidden="true"><circle cx="100" cy="100" r="72"/></svg>'
      },
      {
        name: 'Triángulo',
        svg: '<svg class="trace-svg" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="10" stroke-linejoin="round" aria-hidden="true"><polygon points="100,26 176,164 24,164"/></svg>'
      }
    ];
    this.alnumChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 10000;
    this.isManual = false;
    this.mode = 'shapes';
    this.soundEnabled = true;
    this.revealed = true;
    this.currentShape = this.shapes[0];
    this.audioCtx = null;
    this.renderCurrent();
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  softChime() {
    if (!this.soundEnabled) return;
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 523.25;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.26);
    } catch (_) {}
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      if (window.SessionStats) {
        SessionStats.session.start('trace', {
          mode: this.mode,
          cadence: (this.isManual || this.mode === 'guess') ? 0 : this.currentSpeed
        });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      this.startEngine();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.stopEngine();
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      this.startEngine();
    }
    this.updateButtons();
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();

    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 3 });

    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.updateButtons();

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

  changeMode(val) {
    const valid = ['shapes', 'alnum', 'guess'];
    this.mode = valid.includes(val) ? val : 'shapes';
    if (this.isPlaying || this.sessionActive) {
      this.stopEngine();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      this.setPlayButton('play_arrow', 'INICIAR');
    }
    this.revealed = this.mode !== 'guess';
    this.updateInstruction();
    this.updateButtons();
    this.renderCurrent();
  }

  changeSpeed(val) {
    if (val === 'manual') {
      this.isManual = true;
      if (this.scheduler) this.scheduler.stop();
    } else {
      this.isManual = false;
      const parsed = parseInt(val, 10);
      this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 10000;
      if (this.scheduler && this.isPlaying && this.mode !== 'guess') {
        this.scheduler.changeInterval(this.currentSpeed);
        this.scheduler.start();
      }
    }
    this.updateButtons();
  }

  setSoundEnabled(checked) {
    this.soundEnabled = !!checked;
  }

  updateInstruction() {
    const el = document.getElementById('traceInstruction');
    if (!el) return;
    if (this.mode === 'guess') {
      el.textContent = 'Una persona mira la figura y la dibuja en el aire para que la otra adivine';
    } else if (this.mode === 'alnum') {
      el.textContent = 'Traza la letra o el número grande en el aire con calma';
    } else {
      el.textContent = 'Dibuja la figura grande en el aire con la mano o el brazo';
    }
  }

  updateButtons() {
    const revealBtn = document.getElementById('btnRevealShape');
    const nextBtn = document.getElementById('btnNextTrace');
    if (revealBtn) {
      revealBtn.style.display = this.mode === 'guess' ? 'inline-flex' : 'none';
      const label = revealBtn.querySelector('span:last-child');
      if (label) label.textContent = this.revealed ? 'Ocultar figura' : 'Ver figura';
    }
    if (nextBtn) {
      nextBtn.style.display = (this.isPlaying && (this.isManual || this.mode === 'guess')) ? 'inline-flex' : 'none';
    }
  }

  toggleReveal() {
    if (this.mode !== 'guess') return;
    this.revealed = !this.revealed;
    this.renderCurrent();
    this.updateButtons();
  }

  startEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.request();
    this.runTrace();
    if (this.isManual || this.mode === 'guess') {
      if (this.scheduler) this.scheduler.stop();
      return;
    }
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.runTrace(), this.currentSpeed, 0);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
    }
    this.scheduler.start();
  }

  stopEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    if (this.scheduler) this.scheduler.stop();
  }

  runTrace() {
    if (this.mode === 'alnum') {
      const char = this.alnumChars.charAt(Math.floor(Math.random() * this.alnumChars.length));
      this.currentChar = char;
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: char, mode: this.mode });
      }
    } else {
      const shape = this.shapes[Math.floor(Math.random() * this.shapes.length)];
      this.currentShape = shape;
      if (this.mode === 'guess') this.revealed = false;
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: shape.name, mode: this.mode });
      }
    }
    this.softChime();
    this.renderCurrent();
    this.updateButtons();
  }

  renderCurrent() {
    const textEl = document.getElementById('traceText');
    const svgWrap = document.getElementById('traceSvgWrap');
    const labelEl = document.getElementById('traceLabel');
    if (!textEl || !svgWrap || !labelEl) return;

    if (this.mode === 'alnum') {
      textEl.style.display = '';
      textEl.textContent = this.currentChar || 'A';
      svgWrap.innerHTML = '';
      labelEl.textContent = '';
    } else if (this.mode === 'guess' && !this.revealed) {
      textEl.style.display = 'none';
      svgWrap.innerHTML = '<div class="trace-hidden-card">Tarjeta lista. Solo quien dibuja debe pulsar <strong>Ver figura</strong>.</div>';
      labelEl.textContent = '';
    } else {
      textEl.style.display = 'none';
      const shape = this.currentShape || this.shapes[0];
      svgWrap.innerHTML = shape.svg;
      labelEl.textContent = shape.name;
    }
  }
}

const tool = new TraceTool();

if (window.KinesisConfig) {
  KinesisConfig.bind('trace', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'sonido', selector: '#soundToggle' }
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'trace',
    toolName: 'Dibuja en el Aire',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
