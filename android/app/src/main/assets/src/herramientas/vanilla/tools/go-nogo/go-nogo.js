class GoNoGoTool {
  constructor() {
    this.levels = {
      basic: {
        goColor: { bg: '#10b981', name: 'VERDE', label: 'TOCA', icon: 'touch_app', areaClass: 'stimulus-area--go' },
        nogoColors: [{ bg: '#e11d48', name: 'ROJO', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--nogo' }],
        instructions: ['Verde para tocar la pantalla', 'Rojo para frenar y esperar'],
        goRatio: 0.6
      },
      distractors: {
        goColor: { bg: '#10b981', name: 'VERDE', label: 'TOCA', icon: 'touch_app', areaClass: 'stimulus-area--go' },
        nogoColors: [
          { bg: '#e11d48', name: 'ROJO', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--nogo' },
          { bg: '#eab308', name: 'AMARILLO', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--nogo-yellow' },
          { bg: '#3b82f6', name: 'AZUL', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--nogo-blue' }
        ],
        instructions: ['Solo verde para tocar', 'Cualquier otro color frena'],
        goRatio: 0.6
      },
      inverted: {
        goColor: { bg: '#e11d48', name: 'ROJO', label: 'TOCA', icon: 'touch_app', areaClass: 'stimulus-area--nogo' },
        nogoColors: [
          { bg: '#10b981', name: 'VERDE', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--go' },
          { bg: '#eab308', name: 'AMARILLO', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--nogo-yellow' },
          { bg: '#3b82f6', name: 'AZUL', label: 'FRENA', icon: 'block', areaClass: 'stimulus-area--nogo-blue' }
        ],
        instructions: ['Solo rojo para tocar', 'Cualquier otro color frena'],
        goRatio: 0.6
      }
    };
    this.currentLevel = 'basic';
    this.currentMode = 'touch';
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 2500;
    this.jitter = 0;
    this.hits = 0;
    this.misses = 0;
    this.falseAlarms = 0;
    this.rounds = 0;
    this.reactionTimes = [];
    this.currentTrial = null;
    this.trialStart = 0;
    this.responded = false;
    this.audioCtx = null;
    this.feedbackTimeout = null;
    this.series = [];
    this.leadTimer = null;
    this.signalAnswered = false;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  beep(freq, duration, volume = 0.14) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration / 1000);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration / 1000 + 0.02);
    } catch (_) {}
  }

  softOops() {
    this.beep(310, 120, 0.08);
  }

  tick() {
    const ctx = this.getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'triangle';
    osc.frequency.value = 600;
    gain.gain.value = 0.15;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
    osc.stop(ctx.currentTime + 0.03);
  }

  speak(text) {
    if (window.KinesisTTS && KinesisTTS.isAvailable()) {
      KinesisTTS.cancel();
      KinesisTTS.speak(text);
    }
  }

  togglePlay() {
    if (!this.sessionActive) {
      // Primera puesta en marcha: nueva sesión
      this.resetStats();
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      if (this.currentMode === 'voice' && window.KinesisTTS) KinesisTTS.warmup();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('go-nogo', {
          level: this.currentLevel,
          cadence: this.currentSpeed,
          mode: this.currentMode,
          jitter: this.jitter
        });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.active) {
        ScreenWakeLock.request();
        mesa.start();
      } else {
        this.startEngine();
      }
    } else if (this.isPlaying) {
      // Pausar
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.stopEngine();
      mesa.pause();
    } else {
      // Reanudar
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      if (!mesa.match) {
        this.startEngine();
      } else {
        ScreenWakeLock.request();
        if (!mesa.resume()) this.runSeries();
      }
    }
  }

  // Entre varios todos reciben las mismas señales de tocar y de frenar, en
  // distinto orden. Si salieran al azar, unos podrían puntuar más que otros.
  startSeries() {
    this.resetStats();
    this.signalAnswered = false;
    this.series = [
      ...new Array(GoNoGoTool.SERIES_GO).fill(true),
      ...new Array(GoNoGoTool.SERIES_NOGO).fill(false)
    ];
    for (let i = this.series.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.series[i], this.series[j]] = [this.series[j], this.series[i]];
    }
    this.runSeries();
  }

  runSeries() {
    // Una señal ya contestada antes de la pausa no vuelve a salir.
    if (this.signalAnswered && this.finishSignal()) return;
    this.resetVisual();
    this.responded = true;
    this.leadTimer = setTimeout(() => this.startEngine(), GoNoGoTool.LEAD_MS);
  }

  // Devuelve true si era la última de la tanda.
  finishSignal() {
    this.signalAnswered = false;
    this.series.shift();
    if (this.series.length) return false;
    this.endSeries();
    return true;
  }

  static seriesScore(hits, falseAlarms) {
    return Math.max(0, hits - falseAlarms);
  }

  endSeries() {
    this.stopEngine();
    this.responded = true;
    const points = GoNoGoTool.seriesScore(this.hits, this.falseAlarms);
    mesa.resolve(points, `Bien tocadas ${this.hits}, de más ${this.falseAlarms}`, 900);
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();

    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end();
    }

    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.resetVisual();
    this.resetStats();

    if (result && result.summary && result.summary.total >= 5 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setPlayButton(icon, text) {
    const iconEl = document.getElementById('playIcon');
    const textEl = document.getElementById('playText');
    if (iconEl) iconEl.textContent = icon;
    if (textEl) textEl.textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (!btn) return;
    if (visible) btn.classList.add('visible');
    else btn.classList.remove('visible');
  }

  startEngine() {
    ScreenWakeLock.request();
    this.showTrial();
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.evaluateAndNext(), this.currentSpeed, this.jitter);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
      this.scheduler.setJitter(this.jitter);
    }
    this.scheduler.start();
  }

  toggleJitter() {
    this.jitter = this.jitter > 0 ? 0 : 0.3;
    if (this.scheduler) this.scheduler.setJitter(this.jitter);
    const btn = document.getElementById('btnJitter');
    if (btn) btn.classList.toggle('active', this.jitter > 0);
  }

  stopEngine() {
    ScreenWakeLock.release();
    clearTimeout(this.leadTimer);
    if (this.scheduler) this.scheduler.stop();
  }

  changeSpeed(ms) {
    this.currentSpeed = parseInt(ms, 10);
    if (this.scheduler) this.scheduler.changeInterval(this.currentSpeed);
  }

  changeLevel(level) {
    this.currentLevel = this.levels[level] ? level : 'basic';
    const config = this.levels[this.currentLevel];
    this.applyInstructionText(config);
    if (this.isPlaying || this.sessionActive) {
      mesa.stop();
      this.stopEngine();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      this.resetStats();
      this.setPlayButton('play_arrow', 'INICIAR');
      this.resetVisual();
    }
  }

  changeMode(mode) {
    this.currentMode = mode;
    const config = this.levels[this.currentLevel];
    this.applyInstructionText(config);
    this.applyModeUI();
    document.body.classList.toggle('mode-voice', mode === 'voice');
    if (this.isPlaying || this.sessionActive) {
      mesa.stop();
      this.stopEngine();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      this.resetStats();
      this.setPlayButton('play_arrow', 'INICIAR');
      this.resetVisual();
    }
  }

  applyInstructionText(config) {
    const el = document.getElementById('goInstruction');
    if (!el) return;
    if (this.currentMode === 'voice') {
      el.innerHTML = 'Modo voz. Escucha el color y haz el gesto acordado.<br>No hace falta tocar la pantalla.';
    } else {
      el.innerHTML = config.instructions.join('<br>');
    }
  }

  resetVisual() {
    const circle = document.getElementById('goCircle');
    const container = document.getElementById('stimulusContainer');
    circle.style.background = 'var(--gris-700)';
    circle.querySelector('.material-symbols-sharp').textContent = 'touch_app';
    document.getElementById('goLabel').textContent = 'Preparado';
    document.getElementById('goLabel').style.color = 'var(--gris-500)';
    container.className = 'stimulus-area';
    this.clearFeedback();
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
    this.falseAlarms = 0;
    this.rounds = 0;
    this.reactionTimes = [];
    this.updateStats();
  }

  showTrial() {
    const config = this.levels[this.currentLevel];
    const goRatio = config.goRatio != null ? config.goRatio : 0.6;
    const isGo = mesa.match ? this.series[0] : Math.random() < goRatio;
    const container = document.getElementById('stimulusContainer');
    const circle = document.getElementById('goCircle');
    const label = document.getElementById('goLabel');

    this.responded = false;
    this.signalAnswered = false;
    this.trialStart = performance.now();
    this.clearFeedback();

    container.className = 'stimulus-area';

    circle.classList.remove('flash');
    void circle.offsetWidth;
    circle.classList.add('flash');

    this.tick();

    let color;
    if (isGo) {
      this.currentTrial = 'go';
      color = config.goColor;
    } else {
      this.currentTrial = 'nogo';
      color = config.nogoColors[Math.floor(Math.random() * config.nogoColors.length)];
    }

    circle.style.background = color.bg;
    // Fuera del nivel básico hay que decidir por el color, así que la pantalla
    // y la voz dicen cuál es y no qué hacer con él.
    const guided = this.currentLevel === 'basic';
    circle.querySelector('.material-symbols-sharp').textContent = guided ? color.icon : 'circle';
    label.textContent = guided ? color.label : color.name;
    label.style.color = color.bg;
    container.classList.add(color.areaClass);

    container.classList.add('stimulus-area--flash');
    setTimeout(() => container.classList.remove('stimulus-area--flash'), 200);

    // Modo voz: anunciar por voz y registrar el trial al instante (sin tap esperado)
    if (this.currentMode === 'voice') {
      this.rounds++;
      this.speak(guided && !isGo ? 'alto' : color.name.toLowerCase());
      this.recordTrial({ stimulus: this.currentTrial });
    }
  }

  evaluateAndNext() {
    if (!this.isPlaying) return;

    let missed = false;
    // En modo táctil cerramos el trial anterior antes del siguiente
    if (this.currentMode === 'touch') {
      if (this.currentTrial === 'go' && !this.responded) {
        this.misses++;
        missed = true;
        this.recordTrial({ stimulus: 'go', correct: false, errorType: 'omission' });
      } else if (this.currentTrial === 'nogo' && !this.responded) {
        this.recordTrial({ stimulus: 'nogo', correct: true });
      }
    }

    if (mesa.match && this.finishSignal()) return;

    this.showTrial();
    // Después de showTrial, que limpia los avisos de la señal anterior.
    if (missed) this.showFeedback('miss');
    this.updateStats();
  }

  handleTap() {
    if (!this.isPlaying || this.responded) return;
    if (this.currentMode === 'voice') return;  // modo voz: tap deshabilitado
    this.responded = true;
    this.signalAnswered = true;

    if (this.currentTrial === 'go') {
      const rt = Math.round(performance.now() - this.trialStart);
      this.hits++;
      this.reactionTimes.push(rt);
      this.beep(660, 95, 0.14);
      this.showFeedback('hit');
      this.recordTrial({ stimulus: 'go', rt, correct: true });
    } else {
      this.falseAlarms++;
      this.softOops();
      this.showFeedback('false');
      this.recordTrial({ stimulus: 'nogo', correct: false, errorType: 'commission' });
    }

    this.updateStats();
  }

  recordTrial(trial) {
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial(trial);
    }
  }

  showFeedback(type) {
    this.clearFeedback();
    const touchZone = document.getElementById('touchZone');
    touchZone.classList.add('feedback-' + type);
    this.feedbackTimeout = setTimeout(() => this.clearFeedback(), 300);
  }

  clearFeedback() {
    if (this.feedbackTimeout) {
      clearTimeout(this.feedbackTimeout);
      this.feedbackTimeout = null;
    }
    const touchZone = document.getElementById('touchZone');
    touchZone.classList.remove('feedback-hit', 'feedback-false', 'feedback-miss');
  }

  updateStats() {
    if (this.currentMode === 'voice') {
      document.getElementById('statHits').textContent = this.rounds;
    } else {
      document.getElementById('statHits').textContent = this.hits;
      document.getElementById('statMisses').textContent = this.misses;
      document.getElementById('statFalse').textContent = this.falseAlarms;

      if (this.reactionTimes.length > 0) {
        const avg = Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length);
        document.getElementById('statRT').textContent = avg + ' ms';
      } else {
        document.getElementById('statRT').textContent = '-- ms';
      }
    }
  }

  applyModeUI() {
    const items = document.querySelectorAll('.stats-bar .stat-item');
    const firstLabel = items[0] ? items[0].querySelector('.stat-label') : null;
    if (this.currentMode === 'voice') {
      if (firstLabel) firstLabel.textContent = 'Rondas';
      for (let i = 1; i < items.length; i++) items[i].style.display = 'none';
    } else {
      if (firstLabel) firstLabel.textContent = 'Aciertos';
      for (let i = 1; i < items.length; i++) items[i].style.display = '';
    }
  }
}

GoNoGoTool.SERIES_GO = 6;
GoNoGoTool.SERIES_NOGO = 4;
GoNoGoTool.LEAD_MS = 1000;

const tool = new GoNoGoTool();

const mesa = LudovitaMesaUI.create({
  scoring: 'En cada turno salen 10 señales, 6 de tocar y 4 de frenar. Tocar bien suma un punto y tocar cuando no toca resta uno, sin bajar nunca de cero.',
  // Con la voz no se toca la pantalla, así que no habría nada que puntuar.
  onSetup: () => {
    const select = document.getElementById('modeSelect');
    if (!mesa.active || select.value === 'touch') return;
    select.value = 'touch';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  },
  onTurn: () => tool.startSeries(),
  onEnd: () => tool.finalize(),
  onCancel: () => tool.changeLevel(tool.currentLevel),
  onRepeat: () => tool.togglePlay()
});

// Recordar la última configuración de la herramienta.
if (window.KinesisConfig) {
  KinesisConfig.bind('go-nogo', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'nivel', selector: '#levelSelect' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'cadencia', selector: '#btnJitter' },
    ...mesa.configControls
  ]);
}

// Al salir de la app (una llamada, una notificación) la sesión se pausa sola.
// El ensayo en curso se descarta sin contar como omisión ni como error.
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

// La respuesta se registra al tocar (pointerdown), sin esperar a soltar el
// dedo, para que el tiempo de reacción no incluya la duración de la pulsación.
if (window.KinesisTap) {
  const touchZone = document.getElementById('touchZone');
  if (touchZone) KinesisTap.bind(touchZone, () => tool.handleTap());
}

// Inicializar capa de stats UI (badge + selector + panel post-sesión)
if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'go-nogo',
    toolName: 'Toca y Frena',
    primaryMetric: 'rtMedian',
    onRepeat: () => tool.togglePlay(),
    onClose: () => tool.resetVisual()
  });
}
