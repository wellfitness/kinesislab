class ArrowsTool {
  constructor() {
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 3000;
    this.jitter = 0;
    this.congruentRatio = 0.5;  // proporción de trials congruentes (audio == visual)
  }

  changeRatio(val) {
    this.congruentRatio = parseFloat(val);
  }

  toggleJitter() {
    this.jitter = this.jitter > 0 ? 0 : 0.3;
    if (this.scheduler) this.scheduler.setJitter(this.jitter);
    const btn = document.getElementById('btnJitter');
    if (btn) btn.classList.toggle('active', this.jitter > 0);
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      if (window.SessionStats) {
        SessionStats.session.start('arrows', { cadence: this.currentSpeed, mode: 'voice', jitter: this.jitter });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      if (window.KinesisTTS) KinesisTTS.warmup();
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
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    document.getElementById('arrowVisual').textContent = 'lens';
    if (result && result.summary && result.summary.total >= 5 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
    const btn = document.getElementById('btnPlayPause');
    if (this.isPlaying) btn.classList.add('active'); else btn.classList.remove('active');
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (!btn) return;
    btn.classList.toggle('visible', visible);
  }

  startEngine() {
    this.runArrows();
    ScreenWakeLock.request();
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.runArrows(), this.currentSpeed, this.jitter);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
      this.scheduler.setJitter(this.jitter);
    }
    this.scheduler.start();
  }

  stopEngine() {
    if (this.scheduler) this.scheduler.stop();
    if (window.KinesisTTS) KinesisTTS.cancel();
    ScreenWakeLock.release();
  }

  changeSpeed(ms) {
    this.currentSpeed = parseInt(ms, 10);
    if (this.scheduler) this.scheduler.changeInterval(this.currentSpeed);
  }

  runArrows() {
    const dirs = ['IZQUIERDA', 'DERECHA'];
    const visDir = dirs[Math.floor(Math.random() * dirs.length)];
    document.getElementById('arrowVisual').textContent = visDir === 'IZQUIERDA' ? 'arrow_back' : 'arrow_forward';

    // Audio congruente con ratio configurable. Por defecto 50/50.
    const isCongruent = Math.random() < this.congruentRatio;
    const audioDir = isCongruent ? visDir : (visDir === 'IZQUIERDA' ? 'DERECHA' : 'IZQUIERDA');

    if (window.KinesisTTS) {
      KinesisTTS.cancel();
      KinesisTTS.speak(audioDir);
    }

    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({
        stimulus: audioDir,
        visual: visDir,
        congruent: isCongruent,
        condition: isCongruent ? 'congruent' : 'incongruent'
      });
    }
  }
}

const tool = new ArrowsTool();

// Recordar la última configuración de la herramienta.
if (window.KinesisConfig) {
  KinesisConfig.bind('arrows', [
    { key: 'congelacion', selector: 'select[name="ratio"]' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'cadencia', selector: '#btnJitter' }
  ]);
}

// Al salir de la app (una llamada, una notificación) la sesión se pausa sola.
// El ensayo en curso se descarta sin contar como omisión ni como error.
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'arrows',
    toolName: 'Conflicto Audiovisual',
    primaryMetric: 'rtMedian',
    onRepeat: () => tool.togglePlay(),
    onClose: () => { document.getElementById('arrowVisual').textContent = 'lens'; }
  });
}
