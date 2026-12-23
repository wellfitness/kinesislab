// Lo que comparten los tres modos. Cada modo pone sus gestos y decide qué pasa
// en cada pulso, y siempre hay uno solo en marcha, el que está en `tool`.
class MusicGame {
  constructor({ statsId, beatMs, speeds, intro, statLabels }) {
    this.statsId = statsId;
    this.beatMs = beatMs;
    this.defaultBeatMs = beatMs;
    this.speeds = speeds;
    this.intro = intro;
    this.statLabels = statLabels;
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

  playTone(freq, { type = 'sine', peak = 0.14, dur = 0.22 } = {}) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(peak, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  silenceVoice() {
    if (window.KinesisTTS) KinesisTTS.cancel();
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.beatMs = this.speeds.includes(parsed) ? parsed : this.defaultBeatMs;
    if (this.isPlaying) {
      this.stopTimer();
      this.scheduleNext();
    }
  }

  stopTimer() {
    clearTimeout(this.timerId);
    this.timerId = null;
  }

  scheduleNext() {
    this.timerId = setTimeout(() => this.tick(), this.beatMs);
  }

  tick() {
    if (!this.isPlaying) return;
    this.step();
    this.updateStats();
    this.scheduleNext();
  }

  recordTrial(stimulus) {
    if (window.SessionStats && this.sessionActive) SessionStats.session.recordTrial({ stimulus });
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.reset();
      this.render();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) SessionStats.session.start(this.statsId, this.sessionConfig());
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
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ primaryMetric: 'total', minTrials: 1 });
    this.closeSession();
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  abort() {
    if (!this.sessionActive) return;
    if (window.SessionStats) SessionStats.session.abort();
    this.closeSession();
  }

  closeSession() {
    this.isPlaying = false;
    this.sessionActive = false;
    this.stopTimer();
    this.silenceVoice();
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.show();
  }

  // Deja la pantalla de este modo lista para empezar.
  show() {
    this.reset();
    this.render();
    this.updateStats();
    this.setPrompt(this.intro);
    const [first, second] = this.statLabels;
    document.getElementById('labelMain').textContent = first;
    document.getElementById('labelExtra').textContent = second || '';
    document.getElementById('statExtraItem').hidden = !second;
  }

  // Solo pinta quien está en pantalla, porque al cargar se recuperan los
  // ajustes de los tres modos.
  renderCards(items, activeIdx, numLabel) {
    if (tool !== this) return;
    const container = document.getElementById('dirBeats');
    const shown = items.map(item => item.id).join();
    if (container.dataset.shown === `${numLabel} ${shown}`) {
      [...container.children].forEach((card, idx) => card.classList.toggle('is-active', idx === activeIdx));
      return;
    }
    container.dataset.shown = `${numLabel} ${shown}`;
    container.classList.toggle('is-long', items.length > 4);
    container.replaceChildren(...items.map((item, idx) => {
      const card = document.createElement('div');
      card.className = 'dir-beat';
      card.classList.toggle('is-silence', item.id === 'silencio');
      card.classList.toggle('is-active', idx === activeIdx);
      const num = document.createElement('span');
      num.className = 'dir-beat__num';
      num.textContent = `${numLabel} ${idx + 1}`;
      const icon = document.createElement('span');
      icon.className = 'material-symbols-sharp dir-beat__icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = item.icon;
      const label = document.createElement('span');
      label.className = 'dir-beat__label';
      label.textContent = item.label;
      card.append(num, icon, label);
      return card;
    }));
  }

  setPrompt(text) {
    if (tool === this) document.getElementById('dirPrompt').textContent = text;
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
  }

  setFinalizeVisible(visible) {
    document.getElementById('btnFinalize').classList.toggle('visible', visible);
  }

  updateStats() {
    const [main, extra] = this.counts();
    document.getElementById('statMain').textContent = String(main);
    document.getElementById('statExtra').textContent = String(extra || 0);
  }
}

const shuffled = list => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const pickOne = list => list[Math.floor(Math.random() * list.length)];

class CompasGame extends MusicGame {
  constructor() {
    super({
      statsId: 'director-orquesta',
      beatMs: 900,
      speeds: [1200, 900, 650, 480],
      intro: 'Pulsa INICIAR y sigue el compás',
      statLabels: ['Compases', 'Tiempos']
    });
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
    this.silenceGesture = { id: 'silencio', label: '¡SHHH!', icon: 'volume_off', freq: 260 };
    this.meter = 4;
    this.mode = 'fijo';
    this.reset();
  }

  reset() {
    this.currentBeat = -1;
    this.totalBeats = 0;
    this.bars = 0;
    this.buildPattern();
  }

  render() {
    this.renderCards(this.pattern, this.currentBeat, 'Tiempo');
  }

  counts() { return [this.bars, this.totalBeats]; }

  sessionConfig() { return { meter: this.meter, mode: this.mode }; }

  randomPattern(includeSilence) {
    const pattern = shuffled(this.gestures).slice(0, this.meter);
    if (includeSilence) pattern[1 + Math.floor(Math.random() * (this.meter - 1))] = this.silenceGesture;
    return pattern;
  }

  buildPattern() {
    this.pattern = this.randomPattern(this.mode === 'sorpresa');
    this.nextPattern = null;
  }

  // El compás siguiente se decide al empezar el actual. Cada tarjeta se cambia
  // en cuanto ha sonado, para que dé tiempo a leerla antes de que le toque.
  planNextPattern() {
    if (this.mode === 'sorpresa') {
      this.nextPattern = this.bars % 2 === 1 ? this.randomPattern(true) : null;
    } else if (this.mode === 'cambio') {
      const inUse = this.pattern.map(g => g.id);
      this.nextPattern = this.pattern.slice();
      this.nextPattern[Math.floor(Math.random() * this.meter)] = pickOne(this.gestures.filter(g => !inUse.includes(g.id)));
    }
  }

  newGestures() {
    this.buildPattern();
    this.render();
    if (!this.isPlaying) this.setPrompt('Nuevo compás listo');
  }

  changeMeter(val) {
    const parsed = parseInt(val, 10);
    this.meter = [2, 3, 4].includes(parsed) ? parsed : 4;
    this.currentBeat = -1;
    this.buildPattern();
    this.render();
  }

  changeMode(val) {
    this.mode = ['sorpresa', 'cambio'].includes(val) ? val : 'fijo';
    this.buildPattern();
    this.render();
  }

  step() {
    const previousBeat = this.currentBeat;
    this.currentBeat = (this.currentBeat + 1) % this.meter;
    if (this.nextPattern && previousBeat >= 0) this.pattern[previousBeat] = this.nextPattern[previousBeat];
    if (this.currentBeat === 0) {
      if (this.totalBeats > 0) {
        this.bars++;
        this.recordTrial('bar');
      }
      this.planNextPattern();
    }
    this.totalBeats++;
    this.render();

    const item = this.pattern[this.currentBeat];
    const isDownbeat = this.currentBeat === 0;
    if (item.id === 'silencio') this.playTone(item.freq, { type: 'triangle', peak: 0.08, dur: 0.16 });
    else this.playTone(item.freq * (isDownbeat ? 1.12 : 1), { peak: isDownbeat ? 0.22 : 0.14 });
    this.setPrompt(item.id === 'silencio' ? '¡Shhh! Quietos un tiempo' : `${this.currentBeat + 1} · ${item.label}`);
  }
}

class CoreografiaGame extends MusicGame {
  constructor() {
    super({
      statsId: 'mini-coreografia',
      beatMs: 1450,
      speeds: [2000, 1450, 1000, 750],
      intro: 'Pulsa INICIAR para seguir la coreografía',
      statLabels: ['Vueltas', 'Pasos']
    });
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
    this.voiceEnabled = true;
    this.reset();
  }

  reset() {
    this.loops = 0;
    this.totalSteps = 0;
    this.buildRoutine();
  }

  render() {
    this.renderCards(this.routine, this.activeIdx, 'Paso');
  }

  counts() { return [this.loops, this.totalSteps]; }

  sessionConfig() { return { style: this.style, speed: this.beatMs }; }

  buildRoutine() {
    this.routine = shuffled(this.moves).slice(0, this.style === 'cadena' ? 2 : 4);
    this.activeIdx = -1;
  }

  pickMove(excludeId) {
    return pickOne(this.moves.filter(m => m.id !== excludeId));
  }

  newGestures() {
    this.buildRoutine();
    this.render();
    if (!this.isPlaying) this.setPrompt('Nueva coreografía lista');
  }

  changeStyle(val) {
    this.style = val === 'cadena' ? 'cadena' : 'guiada';
    this.buildRoutine();
    this.render();
  }

  changeVoice(checked) {
    this.voiceEnabled = Boolean(checked);
    if (!this.voiceEnabled) this.silenceVoice();
  }

  step() {
    this.activeIdx++;
    if (this.activeIdx >= this.routine.length) {
      this.activeIdx = 0;
      this.loops++;
      this.recordTrial('loop');
      if (this.style === 'guiada' && this.loops % 2 === 0) {
        // Nunca el paso 1, que es el que suena en este mismo instante.
        const swapIdx = 1 + Math.floor(Math.random() * (this.routine.length - 1));
        this.routine[swapIdx] = this.pickMove(this.routine[swapIdx].id);
      } else if (this.style === 'cadena' && this.routine.length < 8) {
        this.routine.push(this.pickMove(this.routine.at(-1).id));
      }
    }
    this.totalSteps++;
    this.render();

    const move = this.routine[this.activeIdx];
    this.playTone(move.freq, { dur: 0.25 });
    if (this.voiceEnabled && window.KinesisTTS) {
      KinesisTTS.cancel();
      KinesisTTS.speak(move.label);
    }
    this.setPrompt(`Paso ${this.activeIdx + 1} · ${move.label}`);
  }
}

class ManosGame extends MusicGame {
  constructor() {
    super({
      statsId: 'manos-compas',
      beatMs: 1300,
      speeds: [1800, 1300, 900, 650],
      intro: 'Pulsa INICIAR y coloca las manos cómodas',
      statLabels: ['Cambios']
    });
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
    this.reset();
  }

  reset() {
    this.changes = 0;
    this.left = this.shapes[0];
    this.right = this.shapes[0];
  }

  render() {
    this.renderHand('Left', this.left);
    this.renderHand('Right', this.right);
  }

  counts() { return [this.changes]; }

  sessionConfig() { return { mode: this.mode, speed: this.beatMs }; }

  changeMode(val) {
    this.mode = ['alternas', 'mixto'].includes(val) ? val : 'iguales';
  }

  renderHand(side, shape) {
    document.getElementById('icon' + side).textContent = shape.icon;
    document.getElementById('label' + side).textContent = shape.label;
  }

  pulse() {
    const hands = document.querySelectorAll('.man-card');
    hands.forEach(card => card.classList.add('is-pulse'));
    setTimeout(() => hands.forEach(card => card.classList.remove('is-pulse')), Math.min(260, this.beatMs * 0.35));
  }

  step() {
    const useDifferent = this.mode === 'alternas' || (this.mode === 'mixto' && Math.random() < 0.55);
    this.left = pickOne(this.shapes);
    this.right = useDifferent ? pickOne(this.shapes.filter(s => s !== this.left)) : this.left;
    this.render();
    this.pulse();
    this.playTone(this.changes % 2 === 0 ? 440 : 523.25, { dur: 0.14 });
    this.changes++;
    this.recordTrial('change');
    this.setPrompt(useDifferent ? `${this.left.label} · ${this.right.label}` : `Las dos manos, ${this.left.label}`);
  }
}

const games = {
  compas: new CompasGame(),
  coreografia: new CoreografiaGame(),
  manos: new ManosGame()
};
let tool = games.compas;

// Cambiar de modo con la partida en pausa la da por terminada.
function changeGame(id) {
  const next = Object.hasOwn(games, id) ? id : 'compas';
  tool.abort();
  tool = games[next];
  document.body.dataset.game = next;
  tool.show();
}

changeGame('compas');

if (window.KinesisConfig) {
  KinesisConfig.bind('director-orquesta', [
    { key: 'juego', selector: '#gameSelect' },
    { key: 'meter', selector: '#meterSelect' },
    { key: 'mode', selector: '#modeSelect' },
    { key: 'speed', selector: '#speedSelect' },
    { key: 'pasos', selector: '#styleSelect' },
    { key: 'ritmoPasos', selector: '#styleSpeedSelect' },
    { key: 'voz', selector: '#voiceCheck' },
    { key: 'manos', selector: '#handsSelect' },
    { key: 'ritmoManos', selector: '#handsSpeedSelect' }
  ]);
}
if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}
if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'director-orquesta',
    toolName: 'El Director de Orquesta',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
