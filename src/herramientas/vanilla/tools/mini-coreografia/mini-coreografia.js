class MiniCoreografiaTool {
  constructor() {
    this.moves = [
      { id: 'abro', label: 'Abre brazos', icon: 'open_with', freq: 329.63 },
      { id: 'hombros', label: 'Toca hombros', icon: 'accessibility_new', freq: 392.0 },
      { id: 'arriba', label: 'Manos arriba', icon: 'north', freq: 523.25 },
      { id: 'saludo', label: 'Saludo lateral', icon: 'waving_hand', freq: 440.0 },
      { id: 'munecas', label: 'Gira muñecas', icon: 'autorenew', freq: 493.88 },
      { id: 'palma', label: 'Palma suave', icon: 'front_hand', freq: 587.33 },
      { id: 'cabeza', label: 'Toca cabeza', icon: 'face', freq: 659.25 },
      { id: 'pecho', label: 'Cruza al pecho', icon: 'favorite', freq: 293.66 }
    ];
    this.style = 'guiada';
    this.stepMs = 1450;
    this.voiceEnabled = true;
    this.routine = [];
    this.activeIdx = -1;
    this.loops = 0;
    this.totalSteps = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.timerId = null;
    this.audioCtx = null;

    this.buildRoutine();
    this.renderSteps();
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playTone(freq) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq || 440;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.27);
    } catch (_) {}
  }

  speak(text) {
    if (!this.voiceEnabled || !window.KinesisTTS) return;
    try {
      KinesisTTS.cancel();
      KinesisTTS.speak(text);
    } catch (_) {}
  }

  silenceVoice() {
    if (window.KinesisTTS) KinesisTTS.cancel();
  }

  pickRandomMove(excludeId) {
    const pool = this.moves.filter(m => m.id !== excludeId);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  buildRoutine() {
    const shuffled = [...this.moves].sort(() => Math.random() - 0.5);
    const count = this.style === 'cadena' ? 2 : 4;
    this.routine = shuffled.slice(0, count);
    this.activeIdx = -1;
  }

  newRoutine() {
    this.buildRoutine();
    this.renderSteps();
    if (!this.isPlaying) {
      this.setTitle('Nueva coreografía lista');
    }
  }

  renderSteps() {
    const container = document.getElementById('corSteps');
    if (!container) return;
    container.innerHTML = '';
    this.routine.forEach((move, idx) => {
      const card = document.createElement('div');
      card.className = 'cor-step' + (idx === this.activeIdx ? ' is-active' : '');

      const num = document.createElement('span');
      num.className = 'cor-step__num';
      num.textContent = `Paso ${idx + 1}`;

      const icon = document.createElement('span');
      icon.className = 'material-symbols-sharp cor-step__icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = move.icon;

      const label = document.createElement('span');
      label.className = 'cor-step__label';
      label.textContent = move.label;

      card.appendChild(num);
      card.appendChild(icon);
      card.appendChild(label);
      container.appendChild(card);
    });
  }

  changeStyle(val) {
    this.style = val === 'cadena' ? 'cadena' : 'guiada';
    this.buildRoutine();
    this.renderSteps();
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.stepMs = [2000, 1450, 1000, 750].includes(parsed) ? parsed : 1450;
    if (this.isPlaying) {
      this.stopTimer();
      this.scheduleNext();
    }
  }

  changeVoice(checked) {
    this.voiceEnabled = Boolean(checked);
    if (!this.voiceEnabled) this.silenceVoice();
  }

  stopTimer() {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  scheduleNext() {
    this.timerId = setTimeout(() => this.tick(), this.stepMs);
  }

  tick() {
    if (!this.isPlaying) return;
    this.activeIdx++;
    if (this.activeIdx >= this.routine.length) {
      this.activeIdx = 0;
      this.loops++;
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: 'loop' });
      }
      if (this.style === 'guiada' && this.loops % 2 === 0) {
        // Nunca el paso 1, que es el que suena en este mismo instante.
        const swapIdx = 1 + Math.floor(Math.random() * (this.routine.length - 1));
        this.routine[swapIdx] = this.pickRandomMove(this.routine[swapIdx].id);
        this.renderSteps();
      } else if (this.style === 'cadena' && this.routine.length < 8) {
        const last = this.routine[this.routine.length - 1];
        this.routine.push(this.pickRandomMove(last.id));
        this.renderSteps();
      }
    }

    const move = this.routine[this.activeIdx];
    this.totalSteps++;
    this.playTone(move.freq);
    this.speak(move.label);

    document.querySelectorAll('.cor-step').forEach((el, idx) => {
      el.classList.toggle('is-active', idx === this.activeIdx);
    });

    this.setTitle(`Paso ${this.activeIdx + 1} · ${move.label}`);
    this.updateStats();
    this.scheduleNext();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.loops = 0;
      this.totalSteps = 0;
      this.activeIdx = -1;
      this.buildRoutine();
      this.renderSteps();
      this.updateStats();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('mini-coreografia', { style: this.style, speed: this.stepMs });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      this.tick();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      this.stopTimer();
      this.silenceVoice();
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.setTitle('En pausa. Pulsa REANUDAR');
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
    this.silenceVoice();
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ primaryMetric: 'total', minTrials: 1 });
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.activeIdx = -1;
    this.renderSteps();
    this.setTitle('Pulsa INICIAR para seguir la secuencia');
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setTitle(text) {
    const el = document.getElementById('corTitle');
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
    if (btn) btn.classList.toggle('visible', visible);
  }

  updateStats() {
    const l = document.getElementById('statLoops');
    const s = document.getElementById('statSteps');
    if (l) l.textContent = String(this.loops);
    if (s) s.textContent = String(this.totalSteps);
  }
}

const tool = new MiniCoreografiaTool();
window.tool = tool;

if (window.KinesisConfig) {
  KinesisConfig.bind('mini-coreografia', [
    { key: 'style', selector: '#styleSelect' },
    { key: 'speed', selector: '#speedSelect' },
    { key: 'voice', selector: '#voiceCheck' }
  ]);
}
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}
if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'mini-coreografia',
    toolName: 'Mini Coreografía',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
