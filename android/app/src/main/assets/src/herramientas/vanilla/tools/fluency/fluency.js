class FluencyTool {
  constructor() {
    this.topicCategories = [
      'Frutas',
      'Verduras',
      'Animales de granja',
      'Animales del bosque',
      'Animales del mar',
      'Colores',
      'Ciudades de España',
      'Países de Europa',
      'Cosas de la cocina',
      'Cosas del baño',
      'Prendas de ropa',
      'Zapatos y accesorios',
      'Profesiones',
      'Deportes',
      'Instrumentos musicales',
      'Flores y plantas',
      'Árboles',
      'Platos de cuchara',
      'Postres caseros',
      'Desayunos',
      'Bebidas',
      'Quesos y lácteos',
      'Hierbas y especias',
      'Medios de transporte',
      'Herramientas de casa',
      'Muebles del salón',
      'Objetos de una mochila',
      'Cosas que llevas a la playa',
      'Cosas que llevas a la montaña',
      'Partes del cuerpo',
      'Nombres de mujer',
      'Nombres de hombre',
      'Apellidos frecuentes',
      'Juegos de mesa',
      'Películas clásicas',
      'Estaciones y tiempo',
      'Cosas redondas',
      'Cosas verdes',
      'Cosas frías',
      'Cosas que huelen bien',
      'Cosas que se abren y cierran',
      'Fiestas y celebraciones'
    ];
    this.letterCategories = [
      'Empieza por A',
      'Empieza por B',
      'Empieza por C',
      'Empieza por D',
      'Empieza por E',
      'Empieza por F',
      'Empieza por G',
      'Empieza por L',
      'Empieza por M',
      'Empieza por P',
      'Empieza por R',
      'Empieza por S'
    ];
    this.filter = 'todo';
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 30000;
    this.isManual = false;
    this.voiceEnabled = true;
    this.totalTrials = 0;
    this.totalWords = 0;
    this.currentCategoryWords = 0;
    this.lastCategory = null;
    this.countdownTimer = null;
    this.audioCtx = null;
  }

  getActivePool() {
    if (this.filter === 'temas') return this.topicCategories;
    if (this.filter === 'letras') return this.letterCategories;
    return [...this.topicCategories, ...this.letterCategories];
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  beep(freq, dur, volume = 0.12) {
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
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur / 1000);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur / 1000 + 0.02);
    } catch (_) {}
  }

  changeFilter(val) {
    this.filter = ['todo', 'temas', 'letras'].includes(val) ? val : 'todo';
    this.nextTopic();
  }

  // El tema nuevo empieza siempre con su tiempo entero.
  nextTopic() {
    if (!this.isPlaying) return;
    this.runFluency();
    if (!this.isManual && this.scheduler) {
      this.scheduler.stop();
      this.scheduler.start();
    }
  }

  startCountdown() {
    clearInterval(this.countdownTimer);
    this.countdownTimer = null;
    const el = document.getElementById('fluencyTime');
    if (this.isManual || !this.isPlaying) {
      el.textContent = '';
      return;
    }
    const endsAt = performance.now() + this.currentSpeed;
    const render = () => {
      const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
      el.textContent = left === 1 ? 'Queda 1 s' : `Quedan ${left} s`;
    };
    render();
    this.countdownTimer = setInterval(render, 250);
  }

  setVoiceEnabled(checked) {
    this.voiceEnabled = !!checked;
    if (!this.voiceEnabled && window.KinesisTTS) KinesisTTS.cancel();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.resetStats();
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.SessionStats) {
        SessionStats.session.start('fluency', {
          filter: this.filter,
          cadence: this.isManual ? 0 : this.currentSpeed
        });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      document.getElementById('playIcon').textContent = 'pause';
      document.getElementById('playText').textContent = 'PAUSA';
      this.startEngine();
      if (window.ScreenWakeLock) ScreenWakeLock.request();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      document.getElementById('playIcon').textContent = 'play_arrow';
      document.getElementById('playText').textContent = 'REANUDAR';
      this.stopEngine();
      if (window.ScreenWakeLock) ScreenWakeLock.release();
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      document.getElementById('playIcon').textContent = 'pause';
      document.getElementById('playText').textContent = 'PAUSA';
      this.startEngine();
      if (window.ScreenWakeLock) ScreenWakeLock.request();
    }
    this.updateNextButton();
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setFinalizeVisible(false);

    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end({
        totalWords: this.totalWords,
        minTrials: 3
      });
    }

    document.getElementById('playIcon').textContent = 'play_arrow';
    document.getElementById('playText').textContent = 'INICIAR';
    this.updateNextButton();

    if (result && result.summary && result.summary.total >= 3 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  updateNextButton() {
    const btn = document.getElementById('btnNextTopic');
    if (btn) btn.style.display = this.isPlaying ? 'inline-flex' : 'none';
  }

  startEngine() {
    this.runFluency();
    if (this.isManual) {
      if (this.scheduler) this.scheduler.stop();
      return;
    }
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.runFluency(), this.currentSpeed);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
    }
    this.scheduler.start();
  }

  stopEngine() {
    if (window.KinesisTTS) KinesisTTS.cancel();
    if (this.scheduler) this.scheduler.stop();
    this.startCountdown();
  }

  changeSpeed(val) {
    if (val === 'manual') {
      this.isManual = true;
      if (this.scheduler) this.scheduler.stop();
    } else {
      this.isManual = false;
      const parsed = parseInt(val, 10);
      this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 30000;
      if (this.scheduler && this.isPlaying) {
        this.scheduler.changeInterval(this.currentSpeed);
        this.scheduler.start();
      }
    }
    this.updateNextButton();
  }

  resetStats() {
    this.totalTrials = 0;
    this.totalWords = 0;
    this.currentCategoryWords = 0;
    this.lastCategory = null;
    this.updateStats();
  }

  runFluency() {
    const pool = this.getActivePool();
    let cat;
    do {
      cat = pool[Math.floor(Math.random() * pool.length)];
    } while (cat === this.lastCategory && pool.length > 1);
    this.lastCategory = cat;
    this.currentCategoryWords = 0;
    document.getElementById('fluencyText').textContent = cat;
    document.getElementById('fluencyCounter').textContent = '0 ideas';
    this.beep(560, 75, 0.11);
    this.startCountdown();

    if (this.voiceEnabled && window.KinesisTTS) {
      KinesisTTS.cancel();
      KinesisTTS.speak(cat);
    }

    this.totalTrials++;
    if (this.sessionActive && window.SessionStats) {
      SessionStats.session.recordTrial({ stimulus: cat, correct: true });
    }
    this.updateStats();
  }

  handleTap() {
    if (!this.isPlaying) return;
    this.currentCategoryWords++;
    this.totalWords++;

    const area = document.getElementById('fluencyTapArea');
    if (area) {
      area.classList.add('tap-flash');
      setTimeout(() => area.classList.remove('tap-flash'), 90);
    }
    document.getElementById('fluencyCounter').textContent =
      this.currentCategoryWords + (this.currentCategoryWords === 1 ? ' idea' : ' ideas');
    this.updateStats();
  }

  updateStats() {
    document.getElementById('statRounds').textContent = this.totalTrials;
    document.getElementById('statWords').textContent = this.totalWords;
    document.getElementById('statCurrent').textContent = this.currentCategoryWords;
  }
}

const tool = new FluencyTool();

if (window.KinesisConfig) {
  KinesisConfig.bind('fluency', [
    { key: 'filtro', selector: '#filterSelect' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'voz', selector: '#voiceToggle' }
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'fluency',
    toolName: 'Dime Cosas de...',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
