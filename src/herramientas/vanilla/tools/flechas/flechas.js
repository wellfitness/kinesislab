class FlechasTool {
  constructor() {
    this.arrows = [
      'north', 'south', 'west', 'east',
      'north_east', 'north_west', 'south_east', 'south_west'
    ];
    this.twoDirections = [
      { arrow: 'west', label: 'IZQUIERDA' },
      { arrow: 'east', label: 'DERECHA' }
    ];
    this.cardinalDirections = [
      { arrow: 'north', label: 'DELANTE' },
      { arrow: 'south', label: 'DETRÁS' },
      { arrow: 'west', label: 'IZQUIERDA' },
      { arrow: 'east', label: 'DERECHA' }
    ];
    this.directionVoiceLabels = {
      'north': 'delante',
      'south': 'detrás',
      'west': 'izquierda',
      'east': 'derecha',
      'north_east': 'delante derecha',
      'north_west': 'delante izquierda',
      'south_east': 'detrás derecha',
      'south_west': 'detrás izquierda'
    };
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 3000;
    this.isManual = false;
    this.dirCount = 4;
    this.jitter = 0;
    this.level = 'normal';
    this.currentMode = 'visual';
    this.audioCtx = null;
    this.isFullscreen = false;
    this.totalTrials = 0;

    document.addEventListener('fullscreenchange', () => {
      this.isFullscreen = !!document.fullscreenElement;
      document.getElementById('fullscreenIcon').textContent =
        this.isFullscreen ? 'fullscreen_exit' : 'fullscreen';
    });
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  beep() {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = 540;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.07);
    } catch (_) {}
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.totalTrials = 0;
      if (window.SessionStats) {
        SessionStats.session.start('flechas', {
          level: this.level,
          cadence: this.isManual ? 0 : this.currentSpeed,
          mode: (this.currentMode === 'voice' || this.level === 'audio-conflict') ? 'voice' : 'visual',
          jitter: this.jitter
        });
      }
      if ((this.currentMode === 'voice' || this.level === 'audio-conflict') && window.KinesisTTS) {
        KinesisTTS.warmup();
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
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();
    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end({ primaryMetric: 'total', minTrials: 3 });
    }
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.updateManualUI();
    this.totalTrials = 0;
    document.getElementById('arrowIcon').textContent = 'directions';
    document.getElementById('arrowIcon').style.color = this.getSpeedColor();
    this.setConflict('');
    if (result && result.summary && result.summary.total >= 5 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setConflict(text) {
    const conflictEl = document.getElementById('conflictText');
    const areaEl = document.getElementById('flechasDisplayArea');
    if (!conflictEl) return;
    if (text) {
      conflictEl.textContent = text;
      conflictEl.style.display = '';
      if (areaEl) areaEl.classList.add('has-conflict');
    } else {
      conflictEl.textContent = '';
      conflictEl.style.display = 'none';
      if (areaEl) areaEl.classList.remove('has-conflict');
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

  startEngine() {
    this.showArrow();
    this.updateManualUI();
    ScreenWakeLock.request();
    if (this.isManual) {
      if (this.scheduler) this.scheduler.stop();
      return;
    }
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.showArrow(), this.currentSpeed, this.jitter);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
      this.scheduler.setJitter(this.jitter);
    }
    this.scheduler.start();
  }

  manualNext() {
    if (!this.isPlaying || !this.isManual) return;
    this.showArrow();
  }

  updateManualUI() {
    const btn = document.getElementById('btnManualNext');
    const area = document.getElementById('flechasDisplayArea');
    const show = this.isManual && this.isPlaying;
    if (btn) btn.style.display = show ? 'inline-flex' : 'none';
    if (area) area.classList.toggle('is-manual', show);
  }

  toggleJitter() {
    this.jitter = this.jitter > 0 ? 0 : 0.3;
    if (this.scheduler) this.scheduler.setJitter(this.jitter);
    const btn = document.getElementById('btnJitter');
    if (btn) btn.classList.toggle('active', this.jitter > 0);
  }

  stopEngine() {
    if (this.scheduler) this.scheduler.stop();
    if (window.KinesisTTS) KinesisTTS.cancel();
    ScreenWakeLock.release();
    this.updateManualUI();
  }

  changeSpeed(val) {
    if (val === 'manual') {
      this.isManual = true;
      if (this.scheduler) this.scheduler.stop();
    } else {
      this.isManual = false;
      const parsed = parseInt(val, 10);
      this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 3000;
      if (this.scheduler && this.isPlaying) {
        this.scheduler.changeInterval(this.currentSpeed);
        this.scheduler.start();
      }
    }
    const jitterBtn = document.getElementById('btnJitter');
    if (jitterBtn) jitterBtn.disabled = this.isManual;
    this.updateArrowColor();
    this.updateManualUI();
  }

  changeDirCount(val) {
    this.dirCount = parseInt(val, 10) === 2 ? 2 : 4;
    this.abortSessionIfRunning();
  }

  changeLevel(val) {
    const normalized = (val === 'conflict' || val === 'audio-conflict') ? val : 'normal';
    this.level = normalized;
    const instructionEl = document.getElementById('flechasInstruction');
    const dirGroup = document.getElementById('dirCountGroup');
    const audioBadge = document.getElementById('audioBadge');

    if (dirGroup) dirGroup.style.display = normalized === 'audio-conflict' ? '' : 'none';
    if (audioBadge) audioBadge.style.display = normalized === 'audio-conflict' ? 'inline-flex' : 'none';

    if (normalized === 'conflict') {
      this.setConflict('');
      instructionEl.textContent = 'Haz caso a la palabra escrita e ignora la flecha';
    } else if (normalized === 'audio-conflict') {
      this.setConflict('');
      instructionEl.textContent = 'La flecha despista. Haz caso solo a lo que escuchas';
    } else {
      this.setConflict('');
      instructionEl.textContent = 'Señala o inclínate en la dirección de la flecha';
    }

    this.abortSessionIfRunning();
  }

  changeMode(val) {
    this.currentMode = val;
    this.abortSessionIfRunning();
  }

  abortSessionIfRunning() {
    if (this.isPlaying || this.sessionActive) {
      this.stopEngine();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      this.setPlayButton('play_arrow', 'INICIAR');
      document.getElementById('arrowIcon').textContent = 'directions';
      document.getElementById('arrowIcon').style.color = this.getSpeedColor();
      this.setConflict('');
    }
  }

  getSpeedColor() {
    if (this.isManual || this.currentSpeed >= 4000) return 'var(--turquesa-400)';
    if (this.currentSpeed >= 3000) return 'var(--tulip-tree-400)';
    return 'var(--rosa-400)';
  }

  updateArrowColor() {
    document.getElementById('arrowIcon').style.color = this.getSpeedColor();
  }

  getConflictDirection(excludeArrow, pool) {
    const source = pool || this.cardinalDirections;
    const candidates = source.filter(d => d.arrow !== excludeArrow);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  showArrow() {
    const el = document.getElementById('arrowIcon');

    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');

    let targetLabel = null;
    let condition = null;
    let speakNow = this.currentMode === 'voice';

    if (this.level === 'conflict') {
      const arrow = this.cardinalDirections[Math.floor(Math.random() * this.cardinalDirections.length)];
      const conflict = this.getConflictDirection(arrow.arrow, this.cardinalDirections);
      el.textContent = arrow.arrow;
      this.setConflict(conflict.label);
      targetLabel = conflict.label.toLowerCase();
      condition = 'incongruent';
    } else if (this.level === 'audio-conflict') {
      const pool = this.dirCount === 2 ? this.twoDirections : this.cardinalDirections;
      const arrow = pool[Math.floor(Math.random() * pool.length)];
      const voiceDir = this.getConflictDirection(arrow.arrow, pool);
      el.textContent = arrow.arrow;
      this.setConflict('');
      targetLabel = voiceDir.label.toLowerCase();
      condition = 'audio-conflict';
      speakNow = true;
    } else {
      const arrow = this.arrows[Math.floor(Math.random() * this.arrows.length)];
      el.textContent = arrow;
      this.setConflict('');
      targetLabel = this.directionVoiceLabels[arrow] || arrow;
      condition = 'normal';
    }

    el.style.color = this.getSpeedColor();
    this.beep();

    if (speakNow && window.KinesisTTS && targetLabel) {
      KinesisTTS.cancel();
      KinesisTTS.speak(targetLabel);
    }

    this.totalTrials++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: targetLabel, condition });
    }
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }
}

const tool = new FlechasTool();

// Recordar la última configuración de la herramienta.
if (window.KinesisConfig) {
  KinesisConfig.bind('flechas', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'nivel', selector: 'select[name="level"]' },
    { key: 'direcciones', selector: '#dirCountSelect' },
    { key: 'tiempo', selector: '#speedSelect' },
    { key: 'cadencia', selector: '#btnJitter' }
  ]);
}

const manualBtn = document.getElementById('btnManualNext');
if (manualBtn) {
  manualBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tool.manualNext();
  });
}
const displayArea = document.getElementById('flechasDisplayArea');
if (displayArea) {
  displayArea.addEventListener('click', () => {
    if (tool.isManual && tool.isPlaying) tool.manualNext();
  });
}

// Al salir de la app (una llamada, una notificación) la sesión se pausa sola.
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'flechas',
    toolName: 'Flechas con Trampa',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
