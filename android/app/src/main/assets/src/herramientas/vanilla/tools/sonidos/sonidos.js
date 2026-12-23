class SonidosTool {
  constructor() {
    this.presets = {
      sentado: ['APLAUSO', 'MANOS ARRIBA', 'TOCA MESA'],
      pie: ['PASO ATRÁS', 'BRAZOS EN CRUZ', 'GIRO SUAVE']
    };
    this.sonidosData = [
      { id: 'campana', name: 'CAMPANILLA', icon: 'notifications', action: 'APLAUSO' },
      { id: 'tambor', name: 'TAMBOR', icon: 'music_note', action: 'MANOS ARRIBA' },
      { id: 'silbido', name: 'SILBIDO', icon: 'air', action: 'TOCA MESA' }
    ];
    this.pauseSound = { id: 'pausa', name: '¡QUIETO!', icon: 'pan_tool', action: 'PAUSA' };
    this.mode = 'gestos';
    this.currentPreset = 'sentado';
    this.includePause = false;
    this.showIcon = true;
    this.identLevel = 1;
    this.scheduler = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 3200;
    this.totalTrials = 0;
    this.identHits = 0;
    this.minPerSound = 2;
    this.soundCounts = [0, 0, 0];
    this.learningDone = false;
    this.audioCtx = null;

    // Estado del modo 2 (identifica)
    this.targetSequence = [];
    this.enteredSequence = [];
    this.roundResolved = false;
    this.roundHadMistake = false;
    this.sequenceTimer = null;
    this.canAnswer = false;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  playTimbre(id) {
    try {
      const ctx = this.getAudioCtx();
      const now = ctx.currentTime;
      if (id === 'campana') {
        this.playBell(ctx, now);
      } else if (id === 'tambor') {
        this.playDrum(ctx, now);
      } else if (id === 'silbido') {
        this.playWhistle(ctx, now);
      } else if (id === 'pausa') {
        this.playPauseHorn(ctx, now);
      }
    } catch (_) {}
  }

  playBell(ctx, now) {
    const freqs = [880, 1320];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.2 : 0.1, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  playDrum(ctx, now) {
    [0, 0.18].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.14);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playWhistle(ctx, now) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.22);
    osc.frequency.linearRampToValueAtTime(820, now + 0.42);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.setValueAtTime(0.15, now + 0.34);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playPauseHorn(ctx, now) {
    [392, 293.66].forEach((freq, i) => {
      const t = now + i * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);
    });
  }

  previewSound(id) {
    this.playTimbre(id);
    const icon = document.getElementById('sonidosIcon');
    const textEl = document.getElementById('sonidosText');
    const found = id === 'pausa'
      ? this.pauseSound
      : this.sonidosData.find(s => s.id === id);
    if (found && icon && textEl && this.mode === 'gestos' && !this.isPlaying) {
      icon.textContent = found.icon;
      textEl.textContent = found.name;
      icon.style.transform = 'scale(1.18)';
      setTimeout(() => { icon.style.transform = 'scale(1)'; }, 180);
    }
  }

  changeMode(val) {
    this.mode = val === 'identifica' ? 'identifica' : 'gestos';
    this.abortSessionIfRunning();
    this.applyModeUI();
  }

  applyModeUI() {
    const isIdent = this.mode === 'identifica';
    const presetGroup = document.getElementById('presetGroup');
    const speedGroup = document.getElementById('speedGroup');
    const identLevelGroup = document.getElementById('identLevelGroup');
    const pauseToggle = document.getElementById('pauseToggleLabel');
    const iconToggle = document.getElementById('iconToggleLabel');
    const legend = document.getElementById('sonidosLegend');
    const identPanel = document.getElementById('identPanel');
    const actionEl = document.getElementById('sonidosAction');
    const textEl = document.getElementById('sonidosText');
    const iconEl = document.getElementById('sonidosIcon');

    if (presetGroup) presetGroup.style.display = isIdent ? 'none' : '';
    if (speedGroup) speedGroup.style.display = isIdent ? 'none' : '';
    if (identLevelGroup) identLevelGroup.style.display = isIdent ? '' : 'none';
    if (pauseToggle) pauseToggle.style.display = isIdent ? 'none' : '';
    if (iconToggle) iconToggle.style.display = isIdent ? 'none' : '';
    if (legend) legend.style.display = isIdent ? 'none' : '';
    if (identPanel) identPanel.style.display = isIdent ? 'flex' : 'none';
    if (actionEl) actionEl.style.display = isIdent ? 'none' : '';
    if (textEl) textEl.textContent = isIdent ? '¿Qué ha sonado?' : 'Escucha';
    if (iconEl) iconEl.textContent = isIdent ? 'hearing' : 'graphic_eq';
    this.updateStats();
  }

  applyPreset(preset) {
    const key = this.presets[preset] ? preset : 'sentado';
    this.currentPreset = key;
    this.presets[key].forEach((act, idx) => {
      this.sonidosData[idx].action = act;
    });
    this.renderLegend();
  }

  setIncludePause(checked) {
    this.includePause = !!checked;
  }

  setShowIcon(checked) {
    this.showIcon = !!checked;
  }

  changeIdentLevel(val) {
    this.identLevel = parseInt(val, 10) === 2 ? 2 : 1;
    this.abortSessionIfRunning();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.totalTrials = 0;
      this.identHits = 0;
      this.soundCounts = [0, 0, 0];
      this.learningDone = false;
      this.updateStats();
      if (this.mode === 'gestos') this.renderLegend();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('sonidos', {
          mode: this.mode,
          cadence: this.mode === 'identifica' ? 0 : this.currentSpeed,
          actions: this.sonidosData.map(s => s.action)
        });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.active) mesa.start();
      else this.startEngine();
      if (window.ScreenWakeLock) ScreenWakeLock.request();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.stopEngine();
      mesa.pause();
      if (window.ScreenWakeLock) ScreenWakeLock.release();
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      // Entre varios suena algo nuevo, para que pausar no sirva para oírlo otra vez.
      if (!mesa.match) this.startEngine();
      else if (!mesa.resume()) this.nextIdentRound();
      if (window.ScreenWakeLock) ScreenWakeLock.request();
    }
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
      if (window.ScreenWakeLock) ScreenWakeLock.release();
    }
    this.targetSequence = [];
    this.enteredSequence = [];
    this.roundResolved = false;
    this.resetIdentButtons();
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 3 });
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.totalTrials = 0;
    this.identHits = 0;
    this.soundCounts = [0, 0, 0];
    this.learningDone = false;
    this.targetSequence = [];
    this.enteredSequence = [];
    this.resetIdentButtons();
    this.updateStats();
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

  startEngine() {
    if (this.mode === 'identifica') {
      if (this.targetSequence.length === 0 || this.roundResolved) {
        this.nextIdentRound();
      } else {
        this.playSequence(this.targetSequence);
      }
      return;
    }
    this.runSonidos();
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.runSonidos(), this.currentSpeed, 0);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
    }
    this.scheduler.start();
  }

  stopEngine() {
    if (this.scheduler) this.scheduler.stop();
    if (this.sequenceTimer) {
      clearTimeout(this.sequenceTimer);
      this.sequenceTimer = null;
    }
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 3200;
    if (this.scheduler) this.scheduler.changeInterval(this.currentSpeed);
  }

  updateAction(index, value) {
    if (!this.sonidosData[index]) return;
    this.sonidosData[index].action = String(value || '').toUpperCase().trim();
    this.renderLegend();
  }

  escapeAttr(str) {
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  renderLegend() {
    const el = document.getElementById('sonidosLegend');
    if (!el) return;
    el.innerHTML = this.sonidosData.map((s, i) =>
      '<div class="legend-item">' +
        '<span class="legend-sound"><span class="material-symbols-sharp" aria-hidden="true">' + s.icon + '</span>' + s.name + '</span>' +
        '<span class="legend-arrow">&rarr;</span>' +
        '<input name="action-' + i + '" aria-label="Gesto para ' + s.name.toLowerCase() + '" class="legend-action" data-session-lock value="' + this.escapeAttr(s.action) + '" ' +
          'onchange="tool.updateAction(' + i + ', this.value)" ' +
          'maxlength="20">' +
      '</div>'
    ).join('');
    if (window.KinesisSession) KinesisSession.applyLocks();
  }

  runSonidos() {
    const usePause = this.includePause && Math.random() < 0.22;
    const icon = document.getElementById('sonidosIcon');
    const textEl = document.getElementById('sonidosText');
    const actionEl = document.getElementById('sonidosAction');

    let snd;
    if (usePause) {
      snd = this.pauseSound;
    } else {
      const sndIndex = Math.floor(Math.random() * this.sonidosData.length);
      snd = this.sonidosData[sndIndex];
      this.soundCounts[sndIndex]++;
    }

    this.totalTrials++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: snd.name });
    }

    icon.style.transform = 'scale(1.32)';
    setTimeout(() => { icon.style.transform = 'scale(1)'; }, 220);

    if (usePause) {
      icon.textContent = this.showIcon ? snd.icon : 'graphic_eq';
      textEl.textContent = snd.name;
      actionEl.textContent = 'PAUSA';
      actionEl.style.opacity = '1';
    } else if (!this.learningDone) {
      icon.textContent = this.showIcon ? snd.icon : 'graphic_eq';
      textEl.textContent = snd.name;
      actionEl.textContent = snd.action;
      actionEl.style.opacity = '1';
    } else {
      icon.textContent = this.showIcon ? snd.icon : 'graphic_eq';
      textEl.textContent = this.showIcon ? snd.name : '';
      actionEl.style.opacity = '0';
    }

    if (!this.learningDone && this.soundCounts.every(c => c >= this.minPerSound)) {
      this.learningDone = true;
    }

    this.playTimbre(snd.id);
    this.updateStats();
  }

  // ---------- Modo 2: ¿Qué ha sonado? ----------
  nextIdentRound() {
    if (!this.isPlaying && !this.sessionActive) return;
    this.resetIdentButtons();
    this.enteredSequence = [];
    this.roundResolved = false;
    this.roundHadMistake = false;

    const ids = this.sonidosData.map(s => s.id);
    const seq = [];
    // Entre varios se añade un sonido por ronda. Si no, acertaría todo el mundo.
    const length = this.identLevel + (mesa.match ? mesa.match.round - 1 : 0);
    for (let i = 0; i < length; i++) {
      seq.push(ids[Math.floor(Math.random() * ids.length)]);
    }
    this.targetSequence = seq;

    const prompt = document.getElementById('identPrompt');
    const feedback = document.getElementById('identFeedback');
    const nextBtn = document.getElementById('btnNextIdent');
    if (prompt) {
      prompt.textContent = length === 1
        ? '¿Qué sonido acabas de escuchar?'
        : `Toca los ${length} sonidos en el mismo orden`;
    }
    if (feedback) feedback.textContent = '';
    if (nextBtn) nextBtn.style.display = 'none';

    this.playSequence(seq);
  }

  playSequence(seq) {
    if (this.sequenceTimer) {
      clearTimeout(this.sequenceTimer);
      this.sequenceTimer = null;
    }
    this.canAnswer = !mesa.match;
    const playStep = (index) => {
      if (index >= seq.length) {
        this.canAnswer = true;
        mesa.startClock();
        return;
      }
      this.playTimbre(seq[index]);
      if (index + 1 < seq.length || mesa.match) {
        this.sequenceTimer = setTimeout(() => playStep(index + 1), 760);
      }
    };
    playStep(0);
  }

  repeatIdentSound() {
    if (!this.targetSequence.length) {
      this.nextIdentRound();
      return;
    }
    this.enteredSequence = [];
    this.resetIdentButtons();
    const feedback = document.getElementById('identFeedback');
    if (feedback) feedback.textContent = 'Aquí lo tienes otra vez. Escucha con calma.';
    this.playSequence(this.targetSequence);
  }

  answerIdent(soundId) {
    if (!this.isPlaying || !this.targetSequence.length || this.roundResolved || !this.canAnswer) return;
    this.playTimbre(soundId);

    const step = this.enteredSequence.length;
    const expected = this.targetSequence[step];
    const btn = document.querySelector(`.ident-choice-btn[data-sound="${soundId}"]`);
    const feedback = document.getElementById('identFeedback');

    if (soundId === expected) {
      this.enteredSequence.push(soundId);
      if (btn) btn.classList.add('is-correct');
      if (this.enteredSequence.length === this.targetSequence.length) {
        this.roundResolved = true;
        if (mesa.match) {
          if (feedback) feedback.textContent = '¡Muy bien!';
          mesa.resolve(1);
          return;
        }
        this.totalTrials++;
        this.identHits++;
        if (window.SessionStats && this.sessionActive) {
          SessionStats.session.recordTrial({ stimulus: this.targetSequence.join('-'), correct: true });
        }
        if (feedback) {
          feedback.textContent = this.roundHadMistake
            ? '¡Muy bien! Ya lo tienes.'
            : '¡Muy bien! Lo has cazado a la primera.';
        }
        const nextBtn = document.getElementById('btnNextIdent');
        if (nextBtn) nextBtn.style.display = 'inline-flex';
        this.updateStats();
      } else if (feedback) {
        feedback.textContent = this.enteredSequence.length === 1 ? 'Bien el primero. ¿Cuál sonó después?' : 'Vas bien. ¿Y después?';
      }
    } else if (mesa.match) {
      if (btn) btn.classList.add('is-try-again');
      this.revealSequence();
      mesa.resolve(0, 'Esta vez no', 2600);
    } else {
      this.roundHadMistake = true;
      this.enteredSequence = [];
      this.resetIdentButtons();
      if (btn) {
        btn.classList.add('is-try-again');
        setTimeout(() => btn.classList.remove('is-try-again'), 650);
      }
      if (feedback) {
        feedback.textContent = 'Casi. Pulsa "Repetir sonido" para escucharlo con calma.';
      }
    }
  }

  revealSequence() {
    this.roundResolved = true;
    const names = this.targetSequence.map(id => this.sonidosData.find(s => s.id === id).name.toLowerCase());
    document.getElementById('identFeedback').textContent = `Era ${names.join(', ')}`;
  }

  // Entre varios solo se juega a adivinar el sonido, que es lo que la app puede puntuar.
  applyMesaMode() {
    const select = document.getElementById('modeSelect');
    if (!mesa.active || select.value === 'identifica') return;
    select.value = 'identifica';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  resetIdentButtons() {
    document.querySelectorAll('.ident-choice-btn').forEach(b => {
      b.classList.remove('is-correct', 'is-try-again');
    });
  }

  updateStats() {
    const roundsEl = document.getElementById('statRounds');
    const phaseEl = document.getElementById('statPhase');
    const phaseLabel = document.getElementById('statPhaseLabel');
    if (roundsEl) roundsEl.textContent = this.totalTrials;
    if (this.mode === 'identifica') {
      if (phaseLabel) phaseLabel.textContent = 'Aciertos';
      if (phaseEl) phaseEl.textContent = String(this.identHits);
    } else {
      if (phaseLabel) phaseLabel.textContent = 'Estado';
      if (phaseEl) phaseEl.textContent = !this.isPlaying ? 'LISTO' : (!this.learningDone ? 'GUÍA' : 'OÍDO');
    }
  }
}

const tool = new SonidosTool();

const mesa = LudovitaMesaUI.create({
  thinks: true,
  scoring: 'Se juega a <strong>¿Qué ha sonado?</strong> Todos jugáis los mismos turnos, cada acierto vale un punto y en cada ronda se añade un sonido.',
  onSetup: () => tool.applyMesaMode(),
  onTurn: () => tool.nextIdentRound(),
  onTimeout: () => tool.revealSequence(),
  onEnd: () => tool.finalize(),
  onCancel: () => tool.abortSessionIfRunning(),
  onRepeat: () => tool.togglePlay()
});

if (window.KinesisConfig) {
  KinesisConfig.bind('sonidos', [
    { key: 'modo', selector: '#modeSelect' },
    { key: 'preset', selector: '#presetSelect' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'identNivel', selector: '#identLevelSelect' },
    { key: 'pausa', selector: '#includePauseToggle' },
    { key: 'icono', selector: '#showIconToggle' },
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
    toolId: 'sonidos',
    toolName: 'Escucha y Actúa',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
