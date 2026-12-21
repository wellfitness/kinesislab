class DirectorOrquestaTool {
  constructor() {
    this.gestures = [
      { id: 'palma', label: 'PALMA', icon: 'front_hand', freq: 523.25 },
      { id: 'rodilla', label: 'RODILLA', icon: 'touch_app', freq: 392.0 },
      { id: 'hombros', label: 'HOMBROS', icon: 'accessibility_new', freq: 440.0 },
      { id: 'abiertas', label: 'MANOS ABIERTAS', icon: 'pan_tool', freq: 587.33 },
      { id: 'mesa', label: 'TOCA MESA', icon: 'back_hand', freq: 329.63 },
      { id: 'cabeza', label: 'CABEZA', icon: 'face', freq: 659.25 },
      { id: 'cruza', label: 'CRUZA BRAZOS', icon: 'close', freq: 349.23 },
      { id: 'arriba', label: 'MANOS ARRIBA', icon: 'north', freq: 783.99 }
    ];
    this.silenceGesture = { id: 'silencio', label: '¡SHHH!', icon: 'volume_off', freq: 240.0 };
    this.meter = 4;
    this.mode = 'fijo';
    this.beatMs = 900;
    this.pattern = [];
    this.currentBeat = -1;
    this.totalBeats = 0;
    this.bars = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.timerId = null;
    this.audioCtx = null;

    this.buildPattern(false);
    this.renderBeats();
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playBeatSound(item, isDownbeat) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const isSilence = item.id === 'silencio';
      osc.type = isSilence ? 'triangle' : 'sine';
      osc.frequency.value = isSilence ? 260 : item.freq * (isDownbeat ? 1.12 : 1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      const peak = isSilence ? 0.08 : (isDownbeat ? 0.22 : 0.14);
      const dur = isSilence ? 0.16 : 0.22;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(peak, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  buildPattern(includeSilence) {
    const pool = [...this.gestures].sort(() => Math.random() - 0.5);
    this.pattern = [];
    for (let i = 0; i < this.meter; i++) {
      this.pattern.push(pool[i % pool.length]);
    }
    if (includeSilence && this.meter >= 2) {
      const idx = 1 + Math.floor(Math.random() * (this.meter - 1));
      this.pattern[idx] = this.silenceGesture;
    }
  }

  shufflePattern() {
    this.buildPattern(this.mode === 'sorpresa');
    this.renderBeats();
    if (!this.isPlaying) {
      this.setPrompt('Nuevo compás listo');
    }
  }

  renderBeats() {
    const container = document.getElementById('dirBeats');
    if (!container) return;
    container.innerHTML = '';
    this.pattern.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'dir-beat' + (item.id === 'silencio' ? ' is-silence' : '') + (idx === this.currentBeat ? ' is-active' : '');
      card.id = 'dirBeat-' + idx;

      const num = document.createElement('span');
      num.className = 'dir-beat__num';
      num.textContent = `Tiempo ${idx + 1}`;

      const icon = document.createElement('span');
      icon.className = 'material-symbols-sharp dir-beat__icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = item.icon;

      const label = document.createElement('span');
      label.className = 'dir-beat__label';
      label.textContent = item.label;

      card.appendChild(num);
      card.appendChild(icon);
      card.appendChild(label);
      container.appendChild(card);
    });
  }

  changeMeter(val) {
    const parsed = parseInt(val, 10);
    this.meter = [2, 3, 4].includes(parsed) ? parsed : 4;
    this.currentBeat = -1;
    this.buildPattern(this.mode === 'sorpresa');
    this.renderBeats();
  }

  changeMode(val) {
    this.mode = ['sorpresa', 'cambio'].includes(val) ? val : 'fijo';
    this.buildPattern(this.mode === 'sorpresa');
    this.renderBeats();
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.beatMs = [1200, 900, 650, 480].includes(parsed) ? parsed : 900;
    if (this.isPlaying) {
      this.stopTimer();
      this.scheduleNext();
    }
  }

  stopTimer() {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  scheduleNext() {
    this.timerId = setTimeout(() => this.tick(), this.beatMs);
  }

  tick() {
    if (!this.isPlaying) return;
    this.currentBeat = (this.currentBeat + 1) % this.meter;
    if (this.currentBeat === 0 && this.totalBeats > 0) {
      this.bars++;
      if (this.mode === 'sorpresa' && this.bars % 2 === 0) {
        this.buildPattern(true);
      } else if (this.mode === 'cambio') {
        const swapIdx = Math.floor(Math.random() * this.meter);
        const currentId = this.pattern[swapIdx].id;
        const pool = this.gestures.filter(g => g.id !== currentId);
        this.pattern[swapIdx] = pool[Math.floor(Math.random() * pool.length)];
      }
      this.renderBeats();
    }
    this.totalBeats++;

    const item = this.pattern[this.currentBeat];
    this.playBeatSound(item, this.currentBeat === 0);

    document.querySelectorAll('.dir-beat').forEach((el, idx) => {
      el.classList.toggle('is-active', idx === this.currentBeat);
    });

    this.setPrompt(item.id === 'silencio' ? '¡Shhh! Quietos un tiempo' : `${this.currentBeat + 1} · ${item.label}`);
    this.updateStats();
    this.scheduleNext();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.currentBeat = -1;
      this.totalBeats = 0;
      this.bars = 0;
      this.buildPattern(this.mode === 'sorpresa');
      this.renderBeats();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('director-orquesta', { meter: this.meter, mode: this.mode });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      this.tick();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      this.stopTimer();
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.setPrompt('En pausa. Pulsa REANUDAR');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      this.tick();
    }
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    this.stopTimer();
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    const record = window.SessionStats
      ? SessionStats.session.finish({ trials: Math.max(this.totalBeats, 1), hits: this.bars, misses: 0 })
      : { toolId: 'director-orquesta', stats: { trials: this.totalBeats, hits: this.bars } };
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.setPrompt('Pulsa INICIAR y sigue el compás');
    this.currentBeat = -1;
    document.querySelectorAll('.dir-beat').forEach(el => el.classList.remove('is-active'));
    if (window.SessionStatsUI) SessionStatsUI.showResults(record);
  }

  setPrompt(text) {
    const el = document.getElementById('dirPrompt');
    if (el) el.textContent = text;
  }

  setPlayButton(icon, text) {
    const i = document.getElementById('playIcon');
    const t = document.getElementById('playText');
    if (i) i.textContent = icon;
    if (t) t.textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.style.display = visible ? '' : 'none';
  }

  updateStats() {
    const b = document.getElementById('statBars');
    const t = document.getElementById('statBeats');
    if (b) b.textContent = String(this.bars);
    if (t) t.textContent = String(this.totalBeats);
  }
}

const tool = new DirectorOrquestaTool();
window.tool = tool;
tool.setFinalizeVisible(false);

if (window.KinesisConfig) {
  KinesisConfig.bind('director-orquesta', [
    { key: 'meter', selector: '#meterSelect', apply: v => tool.changeMeter(v) },
    { key: 'mode', selector: '#modeSelect', apply: v => tool.changeMode(v) },
    { key: 'speed', selector: '#speedSelect', apply: v => tool.changeSpeed(v) }
  ]);
}
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}
if (window.SessionStatsUI) {
  SessionStatsUI.init('director-orquesta');
}
