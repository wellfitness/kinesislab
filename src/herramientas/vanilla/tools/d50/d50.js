class D50Tool {
  constructor() {
    this.scheduler = null;
    this.pendingRestart = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 4000;
    this.isManual = false;
    this.voiceEnabled = false;
    this.mode = 'suma';
    this.hits = 0;
    this.misses = 0;
    this.totalTrials = 0;
    this.currentAnswer = null;
    this.responded = false;
    this.trialStart = 0;
    this.reactionTimes = [];
    this.audioCtx = null;
  }

  changeMode(val) {
    this.mode = ['suma', 'resta', 'mixto'].includes(val) ? val : 'suma';
    this.abortSessionIfRunning();
  }

  setVoiceEnabled(checked) {
    this.voiceEnabled = !!checked;
    if (!this.voiceEnabled && window.KinesisTTS) KinesisTTS.cancel();
  }

  abortSessionIfRunning() {
    if (this.isPlaying || this.sessionActive) {
      this.stopEngine();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      document.getElementById('playIcon').textContent = 'play_arrow';
      document.getElementById('playText').textContent = 'INICIAR';
      this.setButtonsEnabled(false);
      this.resetStats();
    }
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  beep(freq, dur, volume = 0.13) {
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
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.SessionStats) {
        SessionStats.session.start('d50', {
          mode: this.mode,
          cadence: this.isManual ? 0 : this.currentSpeed
        });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      document.getElementById('playIcon').textContent = 'pause';
      document.getElementById('playText').textContent = 'PAUSA';
      this.startEngine();
      this.setButtonsEnabled(true);
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      document.getElementById('playIcon').textContent = 'play_arrow';
      document.getElementById('playText').textContent = 'REANUDAR';
      this.stopEngine();
      this.setButtonsEnabled(false);
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      document.getElementById('playIcon').textContent = 'pause';
      document.getElementById('playText').textContent = 'PAUSA';
      this.startEngine();
      this.setButtonsEnabled(true);
    }
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();
    this.setButtonsEnabled(false);

    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end();
    }

    document.getElementById('playIcon').textContent = 'play_arrow';
    document.getElementById('playText').textContent = 'INICIAR';
    this.setFinalizeVisible(false);

    if (result && result.summary && result.summary.total >= 5 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  startEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.request();
    this.showTrial();
    if (this.isManual) {
      if (this.scheduler) this.scheduler.stop();
      return;
    }
    if (!this.scheduler) {
      this.scheduler = new CadenceScheduler(() => this.evaluateAndNext(), this.currentSpeed);
    } else {
      this.scheduler.changeInterval(this.currentSpeed);
    }
    this.scheduler.start();
  }

  stopEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    if (window.KinesisTTS) KinesisTTS.cancel();
    if (this.scheduler) this.scheduler.stop();
    if (this.pendingRestart) clearTimeout(this.pendingRestart);
    this.pendingRestart = null;
  }

  changeSpeed(val) {
    if (val === 'manual') {
      this.isManual = true;
      if (this.scheduler) this.scheduler.stop();
    } else {
      this.isManual = false;
      const parsed = parseInt(val, 10);
      this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 4000;
      if (this.scheduler && this.isPlaying) {
        this.scheduler.changeInterval(this.currentSpeed);
        this.scheduler.start();
      }
    }
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
    this.totalTrials = 0;
    this.reactionTimes = [];
    this.updateStats();
  }

  showTrial() {
    const chosenOp = this.mode === 'mixto'
      ? (Math.random() < 0.5 ? 'suma' : 'resta')
      : this.mode;

    let num1, num2, result, opSymbol, spokenOp;
    if (chosenOp === 'suma') {
      do {
        num1 = Math.floor(Math.random() * 40) + 5;
        num2 = Math.floor(Math.random() * 40) + 5;
      } while (num1 + num2 === 50);
      result = num1 + num2;
      opSymbol = '+';
      spokenOp = `${num1} más ${num2}`;
    } else {
      do {
        num1 = Math.floor(Math.random() * 85) + 15;
        num2 = Math.floor(Math.random() * (num1 - 5)) + 5;
      } while (num1 - num2 === 50);
      result = num1 - num2;
      opSymbol = '−';
      spokenOp = `${num1} menos ${num2}`;
    }

    this.currentAnswer = result > 50 ? 'mayor' : 'menor';
    this.responded = false;
    this.trialStart = performance.now();
    this.totalTrials++;

    document.getElementById('d50Text').textContent = num1 + ' ' + opSymbol + ' ' + num2;
    document.querySelectorAll('.d50-answer-btn').forEach(btn => {
      btn.classList.remove('correct', 'wrong');
    });

    if (this.voiceEnabled && window.KinesisTTS) {
      if (typeof KinesisTTS.speakAndWait === 'function') {
        KinesisTTS.speakAndWait(spokenOp).catch(() => {});
      } else {
        KinesisTTS.speak(spokenOp);
      }
    }

    this.updateStats();
  }

  evaluateAndNext() {
    if (!this.isPlaying || this.isManual) return;
    if (!this.responded) {
      this.misses++;
      const correctBtn = document.querySelector(`.d50-answer-btn[data-answer="${this.currentAnswer}"]`);
      if (correctBtn) correctBtn.classList.add('correct');
      this.recordTrial({ stimulus: this.currentAnswer, correct: false, errorType: 'omission' });
      this.updateStats();
      this.stopEngine();
      this.isPlaying = true;
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.pendingRestart = setTimeout(() => {
        this.pendingRestart = null;
        if (!this.isPlaying) return;
        this.showTrial();
        if (!this.isManual && this.scheduler) this.scheduler.start();
      }, 900);
      return;
    }
    this.showTrial();
    this.updateStats();
  }

  handleAnswer(answer) {
    if (!this.isPlaying || this.responded) return;
    this.responded = true;

    const rt = Math.round(performance.now() - this.trialStart);
    const correct = this.currentAnswer === answer;
    const btn = document.querySelector(`.d50-answer-btn[data-answer="${answer}"]`);

    if (correct) {
      this.hits++;
      this.reactionTimes.push(rt);
      this.beep(660, 95, 0.13);
      if (btn) btn.classList.add('correct');
      this.recordTrial({ stimulus: this.currentAnswer, rt, correct: true });
    } else {
      this.misses++;
      this.beep(310, 120, 0.08);
      if (btn) btn.classList.add('wrong');
      const rightBtn = document.querySelector(`.d50-answer-btn[data-answer="${this.currentAnswer}"]`);
      if (rightBtn) rightBtn.classList.add('correct');
      this.recordTrial({ stimulus: this.currentAnswer, rt, correct: false, errorType: 'commission' });
    }
    this.updateStats();

    if (this.isManual) {
      this.pendingRestart = setTimeout(() => {
        this.pendingRestart = null;
        if (this.isPlaying) this.showTrial();
      }, 1000);
    }
  }

  recordTrial(trial) {
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial(trial);
    }
  }

  setButtonsEnabled(enabled) {
    document.querySelectorAll('.d50-answer-btn').forEach(btn => {
      btn.disabled = !enabled;
    });
  }

  updateStats() {
    document.getElementById('statHits').textContent = this.hits;
    document.getElementById('statMisses').textContent = this.misses;
    document.getElementById('statTotal').textContent = this.totalTrials;
    const avgRT = this.reactionTimes.length > 0
      ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
      : '--';
    document.getElementById('statRT').textContent = avgRT + (avgRT !== '--' ? ' ms' : '');
  }
}

const tool = new D50Tool();

if (window.KinesisConfig) {
  KinesisConfig.bind('d50', [
    { key: 'operacion', selector: 'select[name="mode"]' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'voz', selector: '#voiceToggle' }
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.KinesisTap) {
  document.querySelectorAll('.d50-answer-btn').forEach(btn => {
    KinesisTap.bind(btn, () => tool.handleAnswer(btn.dataset.answer));
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'd50',
    toolName: '¿Pasa de 50?',
    primaryMetric: 'rtMedian',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
