class ColoresTool {
  constructor() {
    this.coloresData = [
      { name: 'ROJO', hex: '#e11d48', icon: 'favorite', action: 'APLAUSO', tone: 392 },
      { name: 'AZUL', hex: '#3b82f6', icon: 'square', action: 'MANOS ARRIBA', tone: 523.25 },
      { name: 'VERDE', hex: '#10b981', icon: 'circle', action: 'TOCA MESA', tone: 659.25 },
      { name: 'AMARILLO', hex: '#eab308', icon: 'star', action: 'GUIÑO', tone: 783.99 }
    ];
    this.colorSoundPairs = [
      { name: 'AZUL', hex: '#2563eb', icon: 'circle', action: 'TOCA MESA', freq: 523.25 },
      { name: 'ROJO', hex: '#e11d48', icon: 'favorite', action: 'PAUSA', freq: 329.63 }
    ];
    this.searchDeck = new LudovitaMesa.Deck([
      { name: 'ROJO', hex: '#e11d48', ink: 'white' },
      { name: 'AZUL', hex: '#2563eb', ink: 'white' },
      { name: 'VERDE', hex: '#10b981', ink: 'var(--gris-900)' },
      { name: 'AMARILLO', hex: '#eab308', ink: 'var(--gris-900)' },
      { name: 'BLANCO', hex: '#ffffff', ink: 'var(--gris-900)' },
      { name: 'NEGRO', hex: '#000000', ink: 'white' },
      { name: 'MARRÓN', hex: '#78350f', ink: 'white' },
      { name: 'ROSA', hex: '#f472b6', ink: 'var(--gris-900)' }
    ]);
    this.searchColor = null;
    this.searchTimer = null;
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 3000;
    this.jitter = 0;
    this.rounds = 0;
    this.minPerColor = 2;
    this.colorCounts = [0, 0, 0, 0];
    this.learningDone = false;
    this.level = 'color-action';
    this.currentMode = 'visual';
    this.audioCtx = null;
    this.signalResetTimer = null;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playTone(freq, durMs = 160, volume = 0.14) {
    try {
      const ctx = this.getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durMs / 1000);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + durMs / 1000 + 0.02);
    } catch (_) {}
  }

  playWarmChime(isHigh) {
    if (isHigh) {
      this.playTone(523.25, 220, 0.14);
      setTimeout(() => this.playTone(659.25, 260, 0.12), 90);
    } else {
      this.playTone(329.63, 280, 0.14);
      setTimeout(() => this.playTone(261.63, 300, 0.12), 110);
    }
  }

  tick() {
    this.playTone(540, 60, 0.09);
  }

  togglePlay() {
    const btn = document.getElementById('btnPlayPause');
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.rounds = 0;
      this.colorCounts = [0, 0, 0, 0];
      this.learningDone = false;
      document.getElementById('statRounds').textContent = '0';
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('colores', {
          level: this.level,
          cadence: this.currentSpeed,
          mode: this.currentMode === 'voice' ? 'voice' : 'visual',
          jitter: this.jitter,
          actions: this.coloresData.map(c => c.action)
        });
      }
      if (this.currentMode === 'voice' && window.KinesisTTS) KinesisTTS.warmup();
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (btn) btn.classList.add('active');
      this.setPlayButton('pause', 'PAUSA');
      this.updateIntro();
      if (mesa.active) {
        ScreenWakeLock.request();
        mesa.start();
      } else {
        this.startEngine();
      }
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      if (btn) btn.classList.remove('active');
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.stopEngine();
      if (mesa.match) this.resetStimulusVisual();
      mesa.pause();
      this.updateIntro();
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (btn) btn.classList.add('active');
      this.setPlayButton('pause', 'PAUSA');
      this.updateIntro();
      if (!mesa.match) {
        this.startEngine();
        return;
      }
      ScreenWakeLock.request();
      if (!mesa.resume()) this.nextSearch();
    }
  }

  // ---------- Busca el color ----------
  // La espera cambia cada vez para que las manos salgan todas a la vez.
  nextSearch() {
    this.clearSearch();
    this.setIntro(`${mesa.roundLabel}. Atentos al color`);
    this.searchTimer = setTimeout(() => this.showSearchColor(), 1800 + Math.random() * 2200);
  }

  clearSearch() {
    clearTimeout(this.searchTimer);
    this.searchColor = null;
    this.resetStimulusVisual();
    document.getElementById('btnOtherColor').hidden = true;
  }

  showSearchColor() {
    const color = this.searchDeck.draw();
    this.searchColor = color;
    this.tick();
    document.getElementById('stimulus-colores').style.backgroundColor = color.hex;
    const textEl = document.getElementById('coloresText');
    textEl.style.display = '';
    textEl.style.color = color.ink;
    textEl.style.textShadow = 'none';
    textEl.textContent = color.name;
    this.setIntro('Toca algo de este color y después tu esquina', color.ink);
    document.getElementById('btnOtherColor').hidden = false;
  }

  handleCorner(player) {
    if (!this.searchColor) return;
    this.searchColor = null;
    document.getElementById('btnOtherColor').hidden = true;
    this.playWarmChime(true);
    document.getElementById('coloresText').textContent = '¡Punto!';
    document.getElementById('coloresIntro').textContent = `Jugador ${player} ha llegado antes`;
    mesa.resolveRound(player, 2600);
  }

  setIntro(text, ink = '') {
    const intro = document.getElementById('coloresIntro');
    intro.textContent = text;
    intro.style.color = ink;
    intro.style.display = '';
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    const btn = document.getElementById('btnPlayPause');
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();
    if (btn) btn.classList.remove('active');
    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end();
    }
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.rounds = 0;
    this.colorCounts = [0, 0, 0, 0];
    this.learningDone = false;
    document.getElementById('statRounds').textContent = '0';
    this.resetStimulusVisual();
    this.updateIntro();
    if (result && result.summary && result.summary.total >= 5 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  resetStimulusVisual() {
    const bg = document.getElementById('stimulus-colores');
    const textEl = document.getElementById('coloresText');
    const actionEl = document.getElementById('coloresAction');
    const shapeEl = document.getElementById('coloresShape');
    if (bg) bg.style.backgroundColor = '';
    if (textEl) {
      textEl.textContent = 'Color';
      textEl.style.color = 'white';
      textEl.style.textShadow = '0px 4px 10px rgba(0,0,0,0.5)';
      textEl.style.display = this.level === 'color-action' || mesa.active ? 'none' : '';
    }
    if (actionEl) {
      actionEl.textContent = '';
      actionEl.classList.remove('visible');
    }
    if (shapeEl) shapeEl.style.display = 'none';
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  abortSessionIfRunning() {
    if (this.isPlaying || this.sessionActive) {
      mesa.stop();
      this.stopEngine();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      this.setPlayButton('play_arrow', 'INICIAR');
      const btn = document.getElementById('btnPlayPause');
      if (btn) btn.classList.remove('active');
      this.resetStimulusVisual();
      this.updateIntro();
    }
  }

  changeMode(val) {
    this.currentMode = ['voice', 'busca'].includes(val) ? val : 'visual';
    this.abortSessionIfRunning();
    mesa.onSetupChange();
    this.resetStimulusVisual();
    this.updateIntro();
  }

  startEngine() {
    this.runColores();
    ScreenWakeLock.request();
    const interval = this.effectiveInterval();
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.runColores(), interval, this.jitter);
    } else {
      this.scheduler.changeInterval(interval);
      this.scheduler.setJitter(this.jitter);
    }
    this.scheduler.start();
  }

  effectiveInterval() {
    return this.level === 'color-sound' ? Math.max(1500, this.currentSpeed) : this.currentSpeed;
  }

  toggleJitter() {
    this.jitter = this.jitter > 0 ? 0 : 0.3;
    if (this.scheduler) this.scheduler.setJitter(this.jitter);
    const btn = document.getElementById('btnJitter');
    if (btn) btn.classList.toggle('active', this.jitter > 0);
  }

  stopEngine() {
    if (this.scheduler) this.scheduler.stop();
    clearTimeout(this.searchTimer);
    this.searchColor = null;
    document.getElementById('btnOtherColor').hidden = true;
    if (this.signalResetTimer) {
      clearTimeout(this.signalResetTimer);
      this.signalResetTimer = null;
    }
    ScreenWakeLock.release();
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 3000;
    if (this.scheduler) this.scheduler.changeInterval(this.effectiveInterval());
  }

  changeLevel(val) {
    const valid = ['color-action', 'stroop', 'color-sound'];
    this.level = valid.includes(val) ? val : 'color-action';
    const legend = document.getElementById('coloresLegend');
    if (legend) legend.style.display = this.level === 'color-action' ? '' : 'none';
    const textEl = document.getElementById('coloresText');
    if (textEl) textEl.style.display = this.level === 'color-action' ? 'none' : '';
    const shapeEl = document.getElementById('coloresShape');
    if (shapeEl) shapeEl.style.display = 'none';
    this.updateIntro();
    this.abortSessionIfRunning();
  }

  updateIntro() {
    const intro = document.getElementById('coloresIntro');
    if (!intro) return;
    if (mesa.active) {
      this.setIntro('Saldrá un color. Toca algo que lo tenga y después tu esquina');
      return;
    }
    intro.style.color = '';
    if (this.level === 'stroop') {
      intro.innerHTML = 'Ignora la palabra y di en voz alta el color del fondo';
      intro.style.display = '';
    } else if (this.level === 'color-sound') {
      intro.innerHTML = 'Azul con tono agudo, toca la mesa. Rojo con tono grave, qu&eacute;date quieto';
      intro.style.display = '';
    } else if (!this.isPlaying) {
      intro.innerHTML = 'Elige modo, ajusta tus gestos si quieres y pulsa INICIAR';
      intro.style.display = '';
    } else {
      intro.style.display = 'none';
    }
  }

  updateAction(index, value) {
    if (!this.coloresData[index]) return;
    this.coloresData[index].action = String(value || '').toUpperCase().trim();
  }

  tintaSobre(hex) {
    const c = hex.replace('#', '');
    const canal = v => {
      const s = parseInt(v, 16) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const l = 0.2126 * canal(c.slice(0, 2)) + 0.7152 * canal(c.slice(2, 4)) + 0.0722 * canal(c.slice(4, 6));
    return 1.05 / (l + 0.05) >= 3 ? 'white' : 'var(--gris-900)';
  }

  runColores() {
    const bg = document.getElementById('stimulus-colores');
    const textEl = document.getElementById('coloresText');
    const actionEl = document.getElementById('coloresAction');
    const shapeEl = document.getElementById('coloresShape');

    if (this.level === 'color-sound') {
      const idx = Math.floor(Math.random() * this.colorSoundPairs.length);
      const item = this.colorSoundPairs[idx];
      const tinta = this.tintaSobre(item.hex);
      bg.style.backgroundColor = item.hex;
      if (shapeEl) {
        shapeEl.style.display = 'inline-flex';
        shapeEl.style.color = tinta;
        shapeEl.querySelector('.material-symbols-sharp').textContent = item.icon;
      }
      textEl.style.display = '';
      textEl.style.color = tinta;
      textEl.style.textShadow = tinta === 'white' ? '0px 4px 10px rgba(0,0,0,0.45)' : 'none';
      textEl.textContent = item.name;
      actionEl.style.color = tinta;
      actionEl.style.textShadow = tinta === 'white' ? '2px 4px 8px rgba(0,0,0,0.5)' : 'none';
      actionEl.textContent = item.action;
      actionEl.classList.add('visible');

      this.playWarmChime(idx === 0);
      this.rounds++;
      document.getElementById('statRounds').textContent = this.rounds;

      if (this.currentMode === 'voice' && window.KinesisTTS) {
        KinesisTTS.cancel();
        KinesisTTS.speak(item.name.toLowerCase());
      }
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: item.name, bgColor: item.name });
      }
      return;
    }

    const colorIndex = Math.floor(Math.random() * this.coloresData.length);
    const col = this.coloresData[colorIndex];
    const tinta = this.tintaSobre(col.hex);

    this.tick();
    bg.style.backgroundColor = col.hex;

    if (shapeEl) {
      shapeEl.style.display = 'inline-flex';
      shapeEl.style.color = tinta;
      shapeEl.querySelector('.material-symbols-sharp').textContent = col.icon;
    }

    textEl.style.color = tinta;
    actionEl.style.color = tinta;
    textEl.style.textShadow = tinta === 'white' ? '0px 4px 10px rgba(0,0,0,0.5)' : 'none';
    actionEl.style.textShadow = tinta === 'white' ? '2px 4px 8px rgba(0,0,0,0.6)' : 'none';

    // En «Di el color» la voz lee la palabra escrita, que es la trampa. Decir
    // el color del fondo sería dar la respuesta.
    let spokenWord = col.name;
    if (this.level === 'stroop') {
      spokenWord = this.coloresData[this.pickDistractorIndex(colorIndex)].name;
      textEl.textContent = spokenWord;
      textEl.style.display = '';
      actionEl.classList.remove('visible');
    } else {
      textEl.style.display = 'none';
      if (!this.learningDone) {
        actionEl.textContent = col.action;
        actionEl.classList.add('visible');
      } else {
        actionEl.classList.remove('visible');
      }
    }

    this.rounds++;
    this.colorCounts[colorIndex]++;
    document.getElementById('statRounds').textContent = this.rounds;

    if (!this.learningDone && this.level === 'color-action') {
      this.learningDone = this.colorCounts.every(c => c >= this.minPerColor);
    }

    if (this.currentMode === 'voice' && window.KinesisTTS) {
      KinesisTTS.cancel();
      KinesisTTS.speak(spokenWord.toLowerCase());
    }

    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: col.name, bgColor: col.name });
    }
  }

  pickDistractorIndex(excludeIndex) {
    let idx;
    do { idx = Math.floor(Math.random() * this.coloresData.length); }
    while (idx === excludeIndex);
    return idx;
  }
}

const tool = new ColoresTool();

const mesa = LudovitaMesaUI.create({
  race: true,
  minPlayers: 2,
  enabled: () => tool.currentMode === 'busca',
  scoring: 'Se juega en <strong>Busca el color</strong>. Sale un color, tocas algo que lo tenga y después tu esquina. Puntúa la primera esquina que se toca.',
  onTurn: () => tool.nextSearch(),
  onCorner: player => tool.handleCorner(player),
  onEnd: () => tool.finalize(),
  onCancel: () => tool.abortSessionIfRunning(),
  onRepeat: () => tool.togglePlay()
});

if (window.KinesisConfig) {
  KinesisConfig.bind('colores', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'nivel', selector: 'select[name="level"]' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'cadencia', selector: '#btnJitter' },
    { key: 'gesto-rojo', selector: 'input[name="action-rojo"]' },
    { key: 'gesto-azul', selector: 'input[name="action-azul"]' },
    { key: 'gesto-verde', selector: 'input[name="action-verde"]' },
    { key: 'gesto-amarillo', selector: 'input[name="action-amarillo"]' },
    ...mesa.configControls
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'colores',
    toolName: 'Colores y Gestos',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
