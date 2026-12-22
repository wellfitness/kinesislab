class ManosCompasTool {
  constructor() {
    this.shapes = [
      { id: 'palma', label: 'PALMA', icon: 'front_hand' },
      { id: 'pulgar', label: 'PULGAR ARRIBA', icon: 'thumb_up' },
      { id: 'dorso', label: 'DORSO', icon: 'back_hand' },
      { id: 'dedo', label: 'TOQUE DEDOS', icon: 'pinch' },
      { id: 'puno', label: 'PUÑO', icon: 'sports_mma' },
      { id: 'uno', label: 'UN DEDO', icon: 'pan_tool_alt' },
      { id: 'abajo', label: 'PULGAR ABAJO', icon: 'thumb_down' },
      { id: 'saludo', label: 'SALUDO', icon: 'waving_hand' }
    ];
    this.mode = 'iguales';
    this.beatMs = 1300;
    this.changes = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.timerId = null;
    this.audioCtx = null;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playClick() {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = this.changes % 2 === 0 ? 440 : 523.25;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.16);
    } catch (_) {}
  }

  pickShape(excludeId) {
    const pool = this.shapes.filter(s => s.id !== excludeId);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  changeMode(val) {
    this.mode = ['alternas', 'mixto'].includes(val) ? val : 'iguales';
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.beatMs = [1800, 1300, 900, 650].includes(parsed) ? parsed : 1300;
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

  renderHand(side, shape) {
    const icon = document.getElementById('icon' + side);
    const label = document.getElementById('label' + side);
    const card = document.getElementById('hand' + side);
    if (icon) icon.textContent = shape.icon;
    if (label) label.textContent = shape.label;
    if (card) {
      card.classList.add('is-pulse');
      setTimeout(() => card.classList.remove('is-pulse'), Math.min(260, this.beatMs * 0.35));
    }
  }

  tick() {
    if (!this.isPlaying) return;
    const left = this.pickShape(null);
    const useDifferent = this.mode === 'alternas' || (this.mode === 'mixto' && Math.random() < 0.55);
    const right = useDifferent ? this.pickShape(left.id) : left;
    this.renderHand('Left', left);
    this.renderHand('Right', right);
    this.playClick();
    this.changes++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: 'change' });
    }
    this.setStatus(useDifferent ? `${left.label}  ·  ${right.label}` : `Las dos manos, ${left.label}`);
    this.updateStats();
    this.scheduleNext();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.changes = 0;
      this.updateStats();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('manos-compas', { mode: this.mode, speed: this.beatMs });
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
      this.setStatus('En pausa. Pulsa REANUDAR');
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
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ primaryMetric: 'total', minTrials: 1 });
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.setStatus('Pulsa INICIAR y coloca las manos cómodas');
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setStatus(text) {
    const el = document.getElementById('manStatus');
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
    const c = document.getElementById('statChanges');
    if (c) c.textContent = String(this.changes);
  }
}

const tool = new ManosCompasTool();
window.tool = tool;

if (window.KinesisConfig) {
  KinesisConfig.bind('manos-compas', [
    { key: 'mode', selector: '#modeSelect' },
    { key: 'speed', selector: '#speedSelect' }
  ]);
}
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}
if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'manos-compas',
    toolName: 'Manos al Compás',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
