const SearchIconLabels = {
  wb_sunny: 'Sol', dark_mode: 'Luna', local_cafe: 'Café', local_bar: 'Copa',
  pets: 'Huella', cruelty_free: 'Conejo', favorite: 'Corazón', star: 'Estrella',
  home: 'Casa', store: 'Tienda', directions_car: 'Coche', directions_bike: 'Bici',
  eco: 'Hoja', local_florist: 'Flor', umbrella: 'Paraguas', cloud: 'Nube',
  key: 'Llave', lock: 'Candado', music_note: 'Nota', headphones: 'Cascos'
};

class SearchTool {
  constructor() {
    this.iconPairs = [
      { target: 'wb_sunny', distractor: 'dark_mode' },
      { target: 'local_cafe', distractor: 'local_bar' },
      { target: 'pets', distractor: 'cruelty_free' },
      { target: 'favorite', distractor: 'star' },
      { target: 'home', distractor: 'store' },
      { target: 'directions_car', distractor: 'directions_bike' },
      { target: 'eco', distractor: 'local_florist' },
      { target: 'umbrella', distractor: 'cloud' },
      { target: 'key', distractor: 'lock' },
      { target: 'music_note', distractor: 'headphones' }
    ];
    this.gridConfigs = {
      '3x3': { cols: 3, rows: 3 },
      '4x4': { cols: 4, rows: 4 },
      '5x4': { cols: 5, rows: 4 }
    };
    this.gridKey = '3x3';
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.isManual = true;
    this.currentSpeed = 10000;
    this.hits = 0;
    this.misses = 0;
    this.totalTrials = 0;
    this.responded = true;
    this.trialStart = 0;
    this.targetIndex = -1;
    this.audioCtx = null;
    this.nextTimer = null;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  beep(freq, dur, volume = 0.14) {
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

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.resetStats();
      if (window.SessionStats) {
        SessionStats.session.start('search', {
          grid: this.gridKey,
          cadence: this.isManual ? 0 : this.currentSpeed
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
    this.updateAuxButtons();
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();

    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ primaryMetric: 'accuracy', minTrials: 3 });

    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.resetStats();
    document.getElementById('searchGrid').innerHTML = '';
    document.getElementById('searchTargetText').textContent = 'Encuentra el dibujo distinto';
    this.updateAuxButtons();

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

  changeGrid(val) {
    this.gridKey = this.gridConfigs[val] ? val : '3x3';
    if (this.isPlaying) this.showTrial();
  }

  changeSpeed(val) {
    if (val === 'manual') {
      this.isManual = true;
      if (this.scheduler) this.scheduler.stop();
    } else {
      this.isManual = false;
      const parsed = parseInt(val, 10);
      this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 10000;
      if (this.scheduler && this.isPlaying) {
        this.scheduler.changeInterval(this.currentSpeed);
        this.scheduler.start();
      }
    }
    this.updateAuxButtons();
  }

  updateAuxButtons() {
    const hintBtn = document.getElementById('btnHint');
    const nextBtn = document.getElementById('btnNextBoard');
    if (hintBtn) hintBtn.style.display = this.isPlaying ? 'inline-flex' : 'none';
    if (nextBtn) nextBtn.style.display = (this.isPlaying && this.isManual) ? 'inline-flex' : 'none';
  }

  startEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.request();
    this.showTrial();
    if (this.isManual) {
      if (this.scheduler) this.scheduler.stop();
    } else {
      if (!this.scheduler) {
        this.scheduler = new CadenceScheduler(() => this.evaluateAndNext(), this.currentSpeed, 0);
      } else {
        this.scheduler.changeInterval(this.currentSpeed);
      }
      this.scheduler.start();
    }
    this.updateAuxButtons();
  }

  stopEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    if (this.scheduler) this.scheduler.stop();
    if (this.nextTimer) {
      clearTimeout(this.nextTimer);
      this.nextTimer = null;
    }
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
    this.totalTrials = 0;
    this.responded = true;
    this.updateStats();
  }

  showTrial() {
    if (this.nextTimer) {
      clearTimeout(this.nextTimer);
      this.nextTimer = null;
    }
    const cfg = this.gridConfigs[this.gridKey] || this.gridConfigs['3x3'];
    const totalItems = cfg.cols * cfg.rows;
    const rawPair = this.iconPairs[Math.floor(Math.random() * this.iconPairs.length)];
    const flipped = Math.random() < 0.5;
    const targetIcon = flipped ? rawPair.distractor : rawPair.target;
    const distractorIcon = flipped ? rawPair.target : rawPair.distractor;

    document.getElementById('searchTargetText').innerHTML =
      'Encuentra <span class="material-symbols-sharp target-preview" aria-hidden="true">' + targetIcon + '</span>';

    const grid = document.getElementById('searchGrid');
    grid.style.gridTemplateColumns = `repeat(${cfg.cols}, minmax(0, 1fr))`;
    grid.innerHTML = '';

    this.targetIndex = Math.floor(Math.random() * totalItems);
    // Un tablero sin contestar que se cambia o se reanuda no suma otra ronda.
    if (this.responded) this.totalTrials++;
    this.responded = false;
    this.trialStart = performance.now();

    for (let i = 0; i < totalItems; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-item';
      btn.dataset.index = String(i);
      btn.setAttribute('aria-label', SearchIconLabels[i === this.targetIndex ? targetIcon : distractorIcon]);
      const iconSpan = document.createElement('span');
      iconSpan.className = 'material-symbols-sharp';
      iconSpan.setAttribute('aria-hidden', 'true');
      iconSpan.textContent = i === this.targetIndex ? targetIcon : distractorIcon;
      btn.appendChild(iconSpan);
      grid.appendChild(btn);
    }

    this.updateStats();
  }

  giveHint() {
    if (!this.isPlaying || this.targetIndex < 0) return;
    const cfg = this.gridConfigs[this.gridKey] || this.gridConfigs['3x3'];
    const targetRow = Math.floor(this.targetIndex / cfg.cols);
    document.querySelectorAll('.search-item').forEach(el => {
      const idx = parseInt(el.dataset.index, 10);
      const row = Math.floor(idx / cfg.cols);
      el.classList.toggle('is-hint-row', row === targetRow);
    });
  }

  evaluateAndNext() {
    if (!this.isPlaying) return;
    if (!this.responded) {
      this.responded = true;
      this.misses++;
      this.recordTrial({ stimulus: 'target', correct: false, errorType: 'omission' });
    }
    this.showTrial();
    this.updateStats();
  }

  handleItemTap(index) {
    if (!this.isPlaying || this.responded) return;
    this.responded = true;

    const rt = Math.round(performance.now() - this.trialStart);
    const item = document.querySelector(`.search-item[data-index="${index}"]`);
    const target = document.querySelector(`.search-item[data-index="${this.targetIndex}"]`);

    if (index === this.targetIndex) {
      this.hits++;
      this.beep(660, 100, 0.14);
      if (item) item.classList.add('is-hit');
      this.recordTrial({ stimulus: 'target', rt, correct: true });
    } else {
      this.misses++;
      this.beep(320, 130, 0.08);
      if (item) item.classList.add('is-miss');
      if (target) target.classList.add('is-hit');
      this.recordTrial({ stimulus: 'distractor', correct: false, errorType: 'commission' });
    }
    this.updateStats();

    if (this.scheduler) this.scheduler.stop();
    this.nextTimer = setTimeout(() => {
      this.nextTimer = null;
      if (!this.isPlaying) return;
      this.showTrial();
      if (!this.isManual && this.scheduler) this.scheduler.start();
    }, 950);
  }

  recordTrial(trial) {
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial(trial);
    }
  }

  updateStats() {
    document.getElementById('statHits').textContent = this.hits;
    document.getElementById('statMisses').textContent = this.misses;
    document.getElementById('statTotal').textContent = this.totalTrials;
  }
}

const tool = new SearchTool();

if (window.KinesisConfig) {
  KinesisConfig.bind('search', [
    { key: 'cuadricula', selector: '#gridSelect' },
    { key: 'tiempo', selector: 'select[name="speed"]' }
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.KinesisTap) {
  const grid = document.getElementById('searchGrid');
  if (grid) {
    KinesisTap.bind(grid, (ev) => {
      const item = ev.target.closest ? ev.target.closest('.search-item') : null;
      if (!item) return;
      tool.handleItemTap(parseInt(item.dataset.index, 10));
    });
  }
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'search',
    toolName: 'Encuentra al Intruso',
    primaryMetric: 'accuracy',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {
      document.getElementById('searchGrid').innerHTML = '';
      document.getElementById('searchTargetText').textContent = 'Encuentra el dibujo distinto';
    }
  });
}
