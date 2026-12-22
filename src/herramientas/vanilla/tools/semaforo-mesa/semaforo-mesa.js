class SemaforoMesaTool {
  constructor() {
    this.zonesMeta = [
      { id: 0, label: 'Jugador 1', icon: 'star' },
      { id: 1, label: 'Jugador 2', icon: 'favorite' },
      { id: 2, label: 'Jugador 3', icon: 'bolt' },
      { id: 3, label: 'Jugador 4', icon: 'eco' }
    ];
    this.connectGestures = [
      'tocad a la vez',
      'chocad palmas y tocad',
      'manos arriba y tocad'
    ];
    this.playerCount = 2;
    this.currentSpeed = 2800;
    this.voiceEnabled = true;
    this.extraMsByZone = [0, 0, 0, 0];
    this.doubleRoundExtraMs = 1500;
    this.isPlaying = false;
    this.sessionActive = false;
    this.activeZones = new Set();
    this.tappedZones = new Set();
    this.round = 0;
    this.harmony = 0;
    this.roundTimer = null;
    this.audioCtx = null;
    this.buildZones();
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  softTone(freq = 523.25) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } catch (_) {}
  }

  speak(text) {
    if (this.voiceEnabled && window.KinesisTTS) {
      KinesisTTS.cancel();
      KinesisTTS.speak(text);
    }
  }

  buildZones() {
    const grid = document.getElementById('semaforoGrid');
    if (!grid) return;
    grid.className = `semaforo-grid semaforo-grid--${this.playerCount}`;
    grid.innerHTML = '';

    for (let i = 0; i < this.playerCount; i++) {
      const meta = this.zonesMeta[i];
      const box = document.createElement('div');
      box.className = `semaforo-zone zone-${i}`;
      box.id = `szone-${i}`;

      const tap = document.createElement('button');
      tap.type = 'button';
      tap.className = 'semaforo-tap';
      tap.setAttribute('aria-label', meta.label);
      tap.innerHTML = `<span class="material-symbols-sharp" aria-hidden="true">${meta.icon}</span><span>${meta.label}</span>`;
      KinesisTap.bind(tap, () => this.handleZoneTap(i));

      const timeBtn = document.createElement('button');
      timeBtn.type = 'button';
      timeBtn.className = 'semaforo-time-btn';
      timeBtn.onclick = (e) => {
        e.stopPropagation();
        this.addExtraTime(i);
        this.renderTimeButton(timeBtn, i);
      };
      this.renderTimeButton(timeBtn, i);

      box.appendChild(tap);
      box.appendChild(timeBtn);
      grid.appendChild(box);
    }
  }

  addExtraTime(zoneId) {
    if (zoneId < 0 || zoneId >= 4) return;
    this.extraMsByZone[zoneId] = Math.min(4500, this.extraMsByZone[zoneId] + 1500);
  }

  renderTimeButton(btn, zoneId) {
    const seconds = (this.extraMsByZone[zoneId] / 1000).toLocaleString('es');
    const label = this.zonesMeta[zoneId].label;
    const extra = this.extraMsByZone[zoneId] > 0;
    btn.textContent = extra ? `+${seconds} s` : '+Tiempo';
    btn.setAttribute('aria-label', extra
      ? `${label} tiene ${seconds} segundos más. Añadir tiempo`
      : `Añadir tiempo para ${label}`);
  }

  changePlayers(val) {
    const n = parseInt(val, 10);
    this.playerCount = [2, 3, 4].includes(n) ? n : 2;
    this.buildZones();
    if (this.isPlaying) this.nextRound();
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.currentSpeed = [4000, 2800, 1800].includes(parsed) ? parsed : 2800;
  }

  setVoiceEnabled(checked) {
    this.voiceEnabled = !!checked;
    if (!this.voiceEnabled && window.KinesisTTS) KinesisTTS.cancel();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.round = 0;
      this.harmony = 0;
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('semaforo-mesa', { players: this.playerCount, cadence: this.currentSpeed });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      this.nextRound();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      clearTimeout(this.roundTimer);
      if (window.KinesisTTS) KinesisTTS.cancel();
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      this.nextRound();
    }
    this.updateStats();
  }

  finalize() {
    if (!this.sessionActive) return;
    clearTimeout(this.roundTimer);
    if (window.KinesisTTS) KinesisTTS.cancel();
    this.isPlaying = false;
    this.sessionActive = false;
    this.activeZones.clear();
    this.renderLitZones();
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 1 });
    this.setBanner('Cada persona cuida su esquina y sumáis armonía juntos');
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  nextRound() {
    if (!this.isPlaying) return;
    clearTimeout(this.roundTimer);
    this.round++;
    this.activeZones.clear();
    this.tappedZones.clear();

    const isDouble = this.round % 3 === 0;
    const indices = [];
    for (let i = 0; i < this.playerCount; i++) indices.push(i);

    const first = indices[Math.floor(Math.random() * indices.length)];
    this.activeZones.add(first);

    let bannerText = `Toca ${this.zonesMeta[first].label}`;
    let spokenText = bannerText;
    let extra = this.extraMsByZone[first] || 0;

    if (isDouble && indices.length >= 2) {
      const rest = indices.filter(idx => idx !== first);
      const second = rest[Math.floor(Math.random() * rest.length)];
      this.activeZones.add(second);
      // Hay que escuchar dos nombres y un gesto, así que la ronda dura más.
      extra = Math.max(extra, this.extraMsByZone[second] || 0) + this.doubleRoundExtraMs;
      const gesture = this.connectGestures[Math.floor(Math.random() * this.connectGestures.length)];
      const pair = [first, second].sort((a, b) => a - b);
      bannerText = `${this.zonesMeta[pair[0]].label} y ${this.zonesMeta[pair[1]].label}, ¡${gesture}!`;
      spokenText = `${pair[0] + 1} y ${pair[1] + 1}, ${gesture}`;
      this.softTone(659.25);
    } else {
      this.softTone(523.25);
    }

    this.renderLitZones();
    this.setBanner(bannerText);
    this.speak(spokenText);
    this.updateStats();

    this.roundTimer = setTimeout(() => {
      if (this.isPlaying) this.nextRound();
    }, this.currentSpeed + extra);
  }

  handleZoneTap(id) {
    if (!this.isPlaying || !this.activeZones.has(id) || this.tappedZones.has(id)) return;
    this.tappedZones.add(id);
    this.softTone(783.99);
    const el = document.getElementById(`szone-${id}`);
    if (el) el.classList.remove('is-lit');

    if (this.tappedZones.size === this.activeZones.size) {
      this.harmony++;
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: 'harmony', correct: true });
      }
      this.updateStats();
      clearTimeout(this.roundTimer);
      this.roundTimer = setTimeout(() => {
        if (this.isPlaying) this.nextRound();
      }, 650);
    }
  }

  renderLitZones() {
    for (let i = 0; i < this.playerCount; i++) {
      const el = document.getElementById(`szone-${i}`);
      if (el) el.classList.toggle('is-lit', this.activeZones.has(i));
    }
  }

  setBanner(text) {
    const el = document.getElementById('semaforoBanner');
    if (el) el.textContent = text;
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  updateStats() {
    document.getElementById('statHarmony').textContent = String(this.harmony);
    document.getElementById('statRounds').textContent = String(this.round);
  }
}

const tool = new SemaforoMesaTool();

if (window.KinesisConfig) {
  KinesisConfig.bind('semaforo-mesa', [
    { key: 'jugadores', selector: '#playersSelect' },
    { key: 'ritmo', selector: '#speedSelect' },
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
    toolId: 'semaforo-mesa',
    toolName: 'El Semáforo de la Mesa',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
