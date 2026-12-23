/**
 * LudovitaJuego — lo que comparten los juegos nuevos.
 * Uso: class MiJuego extends LudovitaJuego, con los ganchos que necesite
 *      (onStart, onPause, onResume, onReset, sessionConfig), y al final
 *      juego.connect(mesa, controles).
 * Lleva iniciar, pausar y finalizar, la pantalla encendida, el historial de
 * las partidas en solitario, un temporizador que se anula solo al parar y una
 * cuenta atrás que se para y sigue con la partida.
 */
class LudovitaJuego {
  constructor({ id, name }) {
    this.id = id;
    this.name = name;
    this.isPlaying = false;
    this.sessionActive = false;
    this.timer = null;
    this.audioCtx = null;
    this.countdown = null;
  }

  // true mientras la cuenta atrás deba seguir parada aunque se reanude.
  get frozen() { return false; }

  onStart() {}
  onPause() {}
  onResume() {}
  onReset() {}
  sessionConfig() { return {}; }

  connect(mesa, controls) {
    this.mesa = mesa;
    if (window.KinesisConfig) KinesisConfig.bind(this.id, [...controls, ...mesa.configControls]);
    if (window.KinesisSession) {
      KinesisSession.onAutoPause(() => {
        if (this.isPlaying) this.togglePlay();
      });
    }
    if (window.SessionStatsUI) {
      SessionStatsUI.init({
        toolId: this.id,
        toolName: this.name,
        primaryMetric: 'total',
        onRepeat: () => this.togglePlay(),
        onClose: () => {}
      });
    }
    this.onReset();
  }

  // Para LudovitaMesaUI.create. onTurn y onCorner los pone cada juego.
  get mesaHooks() {
    return {
      onEnd: () => this.finalize(),
      onCancel: () => this.abort(),
      onRepeat: () => this.togglePlay(),
      onSetup: () => { if (this.mesa && !this.sessionActive) this.onReset(); }
    };
  }

  later(fn, ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(fn, ms);
  }

  cancelLater() {
    clearTimeout(this.timer);
    this.timer = null;
  }

  startCountdown(ms, onExpire, { visible = true } = {}) {
    this.stopCountdown();
    this.countdown = new LudovitaMesa.TurnClock({
      limitMs: ms,
      onTick: left => { if (visible) this.renderCountdown(left, ms); },
      onExpire
    });
    this.countdown.start();
  }

  stopCountdown() {
    if (this.countdown) this.countdown.stop();
    this.countdown = null;
    this.renderCountdown(0, 1);
  }

  renderCountdown(left, total) {
    const bar = document.getElementById('turnBar');
    if (!bar) return;
    bar.style.transform = `scaleX(${left / total})`;
    document.getElementById('turnSecs').textContent = left > 0 ? `${Math.ceil(left / 1000)} s` : '';
  }

  showReto({ note = '', title = '', big = '', detail = '' }) {
    this.setText('.reto-note', note);
    this.setText('.reto-title', title);
    this.setText('.reto-big', big);
    this.setText('.reto-detail', detail);
  }

  showButtons(ids) {
    const buttons = [...document.querySelectorAll('.reto-actions .mesa-btn')];
    if (this.mesa && buttons.some(btn => btn.hidden === ids.includes(btn.id))) this.mesa.guard();
    buttons.forEach(btn => { btn.hidden = !ids.includes(btn.id); });
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.onReset();
      this.sessionActive = true;
      this.setRunning(true);
      this.setFinalizeVisible(true);
      if (this.mesa.active) {
        this.mesa.start();
        return;
      }
      if (window.SessionStats) SessionStats.session.start(this.id, this.sessionConfig());
      this.onStart();
    } else if (this.isPlaying) {
      this.setRunning(false);
      this.mesa.pause();
      if (this.countdown) this.countdown.pause();
      this.onPause();
    } else {
      this.setRunning(true);
      if (this.mesa.match && this.mesa.resume()) return;
      if (this.countdown && !this.frozen) this.countdown.resume();
      this.onResume();
    }
  }

  setRunning(running) {
    this.isPlaying = running;
    if (window.KinesisSession) KinesisSession.set(running ? 'running' : this.sessionActive ? 'paused' : 'idle');
    if (window.ScreenWakeLock) {
      if (running) ScreenWakeLock.request();
      else ScreenWakeLock.release();
    }
    document.getElementById('playIcon').textContent = running ? 'pause' : 'play_arrow';
    document.getElementById('playText').textContent = running ? 'PAUSA' : this.sessionActive ? 'REANUDAR' : 'INICIAR';
  }

  setFinalizeVisible(visible) {
    document.getElementById('btnFinalize').classList.toggle('visible', visible);
  }

  recordTrial(trial) {
    if (window.SessionStats && this.sessionActive && !this.mesa.match) SessionStats.session.recordTrial(trial);
  }

  finalize() {
    if (!this.sessionActive) return;
    if (this.mesa.match) {
      this.mesa.finish();
      return;
    }
    const result = window.SessionStats ? SessionStats.session.end({ minTrials: 1 }) : null;
    this.close();
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  abort() {
    if (!this.sessionActive) return;
    this.mesa.stop();
    if (window.SessionStats) SessionStats.session.abort();
    this.close();
  }

  close() {
    this.sessionActive = false;
    this.cancelLater();
    this.stopCountdown();
    this.setRunning(false);
    this.setFinalizeVisible(false);
    this.onReset();
  }

  setText(selector, text) {
    document.querySelectorAll(selector).forEach(node => { node.textContent = text; });
  }

  tone(freq, dur = 0.18) {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (_) {}
  }
}

window.LudovitaJuego = LudovitaJuego;
