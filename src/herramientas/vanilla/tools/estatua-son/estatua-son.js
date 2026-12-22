class EstatuaSonTool {
  constructor() {
    this.moves = [
      'Balancea los hombros al ritmo',
      'Mueve las muñecas dibujando círculos',
      'Acompaña la música con palmas suaves',
      'Mueve los brazos como si remaras despacio',
      'Sube y baja un hombro y luego el otro'
    ];
    this.posesSentado = [
      { title: 'Mano en la barbilla', sub: 'Cara de estar pensando un gran misterio', icon: 'psychology' },
      { title: 'Saludo real', sub: 'Levanta una mano como desde un balcón', icon: 'front_hand' },
      { title: 'Brazos cruzados', sub: 'Actitud de jefe satisfecho', icon: 'accessibility_new' },
      { title: 'Sonrisa de foto', sub: 'Congela tu mejor sonrisa de película', icon: 'mood' },
      { title: 'Dedo al cielo', sub: 'Como si acabaras de tener una idea genial', icon: 'lightbulb' },
      { title: 'Manos a los hombros', sub: 'Quieto como una figura de museo', icon: 'pan_tool' },
      { title: 'Gafas con las manos', sub: 'Dos círculos frente a los ojos sin moverte', icon: 'visibility' },
      { title: 'Orejas atentas', sub: 'Una mano detrás de la oreja escuchando', icon: 'hearing' }
    ];
    this.posesPie = [
      { title: 'Brazos en jarra', sub: 'Postura firme y divertida', icon: 'accessibility_new' },
      { title: 'Aviador', sub: 'Brazos abiertos en cruz sin moverte', icon: 'flight' },
      { title: 'Saludo de capitán', sub: 'Mano en la frente mirando al horizonte', icon: 'explore' },
      { title: 'Mano en la cintura', sub: 'Pose de cuadro antiguo', icon: 'person' },
      { title: 'Brazos arriba', sub: 'Alarga el cuerpo con calma', icon: 'north' },
      { title: 'Sonrisa congelada', sub: 'Quédate inmóvil hasta que vuelva el sonido', icon: 'mood' },
      { title: 'Estatua pensadora', sub: 'Mano en la barbilla y codo apoyado', icon: 'psychology' },
      { title: 'Torero elegante', sub: 'Un brazo arriba y otro al frente', icon: 'star' }
    ];
    this.notes = [261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63];
    this.posture = 'sentado';
    this.speed = 'normal';
    this.voiceEnabled = true;
    this.phase = 'idle'; // idle | moving | freeze
    this.statues = 0;
    this.elapsedSec = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.musicTimer = null;
    this.phaseTimer = null;
    this.secTimer = null;
    this.noteIdx = 0;
    this.lastPoseIdx = -1;
    this.audioCtx = null;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playNote(freq, dur = 0.28, vol = 0.14) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  playFreezeCue() {
    this.playNote(587.33, 0.12, 0.18);
    setTimeout(() => this.playNote(392.0, 0.28, 0.18), 110);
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

  getTempo() {
    if (this.speed === 'lento') return { noteMs: 520, moveMin: 6000, moveMax: 9000, freezeMs: 4500 };
    if (this.speed === 'vivo') return { noteMs: 300, moveMin: 3500, moveMax: 6000, freezeMs: 3000 };
    if (this.speed === 'reto') return { noteMs: 220, moveMin: 2500, moveMax: 4500, freezeMs: 2500 };
    return { noteMs: 400, moveMin: 4500, moveMax: 7500, freezeMs: 3800 };
  }

  changePosture(val) {
    this.posture = val === 'pie' ? 'pie' : 'sentado';
  }

  changeSpeed(val) {
    this.speed = ['lento', 'normal', 'vivo', 'reto'].includes(val) ? val : 'normal';
  }

  changeVoice(checked) {
    this.voiceEnabled = Boolean(checked);
    if (!this.voiceEnabled) this.silenceVoice();
  }

  clearTimers() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
    if (this.phaseTimer) { clearTimeout(this.phaseTimer); this.phaseTimer = null; }
    if (this.secTimer) { clearInterval(this.secTimer); this.secTimer = null; }
  }

  startMovingPhase() {
    if (!this.isPlaying) return;
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phase = 'moving';
    const tempo = this.getTempo();
    const moveText = this.moves[Math.floor(Math.random() * this.moves.length)];
    this.renderCard('is-moving', 'Música', 'music_note', '¡A moverse!', moveText);
    this.speak('A moverse');

    this.musicTimer = setInterval(() => {
      if (!this.isPlaying) return;
      this.playNote(this.notes[this.noteIdx % this.notes.length], tempo.noteMs / 1200, 0.12);
      this.noteIdx++;
    }, tempo.noteMs);

    // Un solo contador para toda la partida. Si se reiniciara en cada fase se
    // perderían las fracciones de segundo de cada cambio.
    if (!this.secTimer) {
      this.secTimer = setInterval(() => {
        this.elapsedSec++;
        this.updateStats();
      }, 1000);
    }

    const waitMs = tempo.moveMin + Math.floor(Math.random() * (tempo.moveMax - tempo.moveMin));
    this.phaseTimer = setTimeout(() => this.startFreezePhase(), waitMs);
  }

  startFreezePhase() {
    if (!this.isPlaying) return;
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
    if (this.phaseTimer) { clearTimeout(this.phaseTimer); this.phaseTimer = null; }
    this.phase = 'freeze';
    this.statues++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: 'statue' });
    }
    this.updateStats();
    this.playFreezeCue();

    const pool = this.posture === 'pie' ? this.posesPie : this.posesSentado;
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === this.lastPoseIdx && pool.length > 1) idx = (idx + 1) % pool.length;
    this.lastPoseIdx = idx;
    const pose = pool[idx];

    this.renderCard('is-freeze', '¡Estatua!', pose.icon, pose.title, pose.sub);
    this.speak('Estatua. ' + pose.title);

    const tempo = this.getTempo();
    this.phaseTimer = setTimeout(() => this.startMovingPhase(), tempo.freezeMs);
  }

  renderCard(cls, badge, icon, title, sub) {
    const card = document.getElementById('estCard');
    if (card) card.className = 'est-card' + (cls ? ' ' + cls : '');
    const b = document.getElementById('estBadge');
    const i = document.getElementById('estIcon');
    const t = document.getElementById('estTitle');
    const s = document.getElementById('estSub');
    if (b) b.textContent = badge;
    if (i) i.textContent = icon;
    if (t) t.textContent = title;
    if (s) s.textContent = sub;
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.statues = 0;
      this.elapsedSec = 0;
      this.noteIdx = 0;
      this.updateStats();
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('estatua-son', { posture: this.posture, speed: this.speed });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      this.startMovingPhase();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      this.clearTimers();
      this.silenceVoice();
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.renderCard('', 'Pausa', 'pause', 'En pausa', 'Pulsa REANUDAR cuando quieras seguir.');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      this.startMovingPhase();
    }
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    this.clearTimers();
    this.silenceVoice();
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ primaryMetric: 'total', minTrials: 1 });
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.renderCard('', 'Listo', 'music_note', 'Pulsa INICIAR', 'Muévete con la música y quédate quieto al cortarse.');
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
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
    const st = document.getElementById('statStatues');
    const sc = document.getElementById('statSeconds');
    if (st) st.textContent = String(this.statues);
    if (sc) sc.textContent = String(this.elapsedSec);
  }
}

const tool = new EstatuaSonTool();
window.tool = tool;

if (window.KinesisConfig) {
  KinesisConfig.bind('estatua-son', [
    { key: 'posture', selector: '#postureSelect' },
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
    toolId: 'estatua-son',
    toolName: 'Estatua al Son',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
