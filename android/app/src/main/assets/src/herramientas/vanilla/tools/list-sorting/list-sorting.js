// El tamaño es el puesto de menor a mayor. Los vecinos de lista pueden
// parecerse, por eso una ronda nunca junta dos puestos seguidos.
const MIN_SIZE_GAP = 2;

const ListSortingData = {
  ANIMALS: [
    { name: 'HORMIGA', size: 1, category: 'animals' },
    { name: 'CARACOL', size: 2, category: 'animals' },
    { name: 'RANA', size: 3, category: 'animals' },
    { name: 'RATÓN', size: 4, category: 'animals' },
    { name: 'GORRIÓN', size: 5, category: 'animals' },
    { name: 'PALOMA', size: 6, category: 'animals' },
    { name: 'CONEJO', size: 7, category: 'animals' },
    { name: 'GATO', size: 8, category: 'animals' },
    { name: 'ZORRO', size: 9, category: 'animals' },
    { name: 'PERRO', size: 10, category: 'animals' },
    { name: 'OVEJA', size: 11, category: 'animals' },
    { name: 'CABRA', size: 12, category: 'animals' },
    { name: 'CIERVO', size: 13, category: 'animals' },
    { name: 'LEÓN', size: 14, category: 'animals' },
    { name: 'OSO', size: 15, category: 'animals' },
    { name: 'VACA', size: 16, category: 'animals' },
    { name: 'CABALLO', size: 17, category: 'animals' },
    { name: 'HIPOPÓTAMO', size: 18, category: 'animals' },
    { name: 'JIRAFA', size: 19, category: 'animals' },
    { name: 'ELEFANTE', size: 20, category: 'animals' }
  ],
  HOME_ITEMS: [
    { name: 'BOTÓN', size: 1, category: 'home' },
    { name: 'MONEDA', size: 2, category: 'home' },
    { name: 'LLAVE', size: 3, category: 'home' },
    { name: 'CUCHARILLA', size: 4, category: 'home' },
    { name: 'VASO', size: 5, category: 'home' },
    { name: 'LIBRO', size: 6, category: 'home' },
    { name: 'TOSTADORA', size: 7, category: 'home' },
    { name: 'CUBO', size: 8, category: 'home' },
    { name: 'MICROONDAS', size: 9, category: 'home' },
    { name: 'SILLA', size: 10, category: 'home' },
    { name: 'LAVADORA', size: 11, category: 'home' },
    { name: 'NEVERA', size: 12, category: 'home' },
    { name: 'SOFÁ', size: 13, category: 'home' },
    { name: 'CAMA DE MATRIMONIO', size: 14, category: 'home' },
    { name: 'COCHE', size: 15, category: 'home' },
    { name: 'GARAJE', size: 16, category: 'home' }
  ]
};

if (typeof window !== 'undefined') {
  window.ListSortingData = ListSortingData;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ListSortingData;
}

class ListSortingTool {
  constructor() {
    this.animals = ListSortingData.ANIMALS;
    this.homeItems = ListSortingData.HOME_ITEMS;
    this.topic = 'animals';
    this.level = 'easy';
    this.speed = 3500;
    this.isManual = false;
    this.voiceEnabled = false;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle';
    this.currentItems = [];
    this.presentationOrder = [];
    this.correctOrder = [];
    this.ascending = true;
    this.displayedInOrder = false;
    this.presentIndex = 0;
    this.roundStart = 0;
    this.hits = 0;
    this.misses = 0;
    this.rounds = 0;
    this.timer = null;
    this.audioCtx = null;
    this.runToken = 0;
  }

  getAudioCtx() {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return this.audioCtx;
  }

  beep(freq, dur, volume = 0.14) {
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
    const btn = document.getElementById('btnPlayPause');
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.resetStats();
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('list-sorting', {
          topic: this.topic,
          level: this.level,
          cadence: this.isManual ? 0 : this.speed
        });
      }
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (btn) btn.classList.add('active');
      document.getElementById('playIcon').textContent = 'pause';
      document.getElementById('playText').textContent = 'PAUSA';
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (mesa.active) mesa.start();
      else this.startRound();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      this.runToken++;
      if (window.KinesisSession) KinesisSession.set('paused');
      if (btn) btn.classList.remove('active');
      document.getElementById('playIcon').textContent = 'play_arrow';
      document.getElementById('playText').textContent = 'REANUDAR';
      if (window.KinesisTTS) KinesisTTS.cancel();
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.clearTimers();
      mesa.pause();
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (btn) btn.classList.add('active');
      document.getElementById('playIcon').textContent = 'pause';
      document.getElementById('playText').textContent = 'PAUSA';
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (!mesa.match || !mesa.resume()) this.startRound();
    }
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    this.isPlaying = false;
    this.sessionActive = false;
    this.runToken++;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.clearTimers();
    if (window.KinesisTTS) KinesisTTS.cancel();
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    const btn = document.getElementById('btnPlayPause');
    if (btn) btn.classList.remove('active');
    this.setFinalizeVisible(false);

    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ primaryMetric: 'accuracy', minTrials: 3 });

    document.getElementById('playIcon').textContent = 'play_arrow';
    document.getElementById('playText').textContent = 'INICIAR';
    this.showIdle();

    if (result && result.summary && result.summary.total >= 3 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  abortSessionIfRunning() {
    if (this.isPlaying || this.sessionActive) {
      mesa.stop();
      this.clearTimers();
      this.runToken++;
      if (window.KinesisTTS) KinesisTTS.cancel();
      if (window.SessionStats) SessionStats.session.abort();
      this.isPlaying = false;
      this.sessionActive = false;
      if (window.KinesisSession) KinesisSession.set('idle');
      this.setFinalizeVisible(false);
      const btn = document.getElementById('btnPlayPause');
      if (btn) btn.classList.remove('active');
      document.getElementById('playIcon').textContent = 'play_arrow';
      document.getElementById('playText').textContent = 'INICIAR';
    }
  }

  changeTopic(val) {
    const valid = ['animals', 'home', 'numbers'];
    this.topic = valid.includes(val) ? val : 'animals';
    this.abortSessionIfRunning();
    this.resetStats();
    this.showIdle();
  }

  changeLevel(val) {
    this.level = val === 'challenge' ? 'challenge' : 'easy';
    this.abortSessionIfRunning();
    this.resetStats();
    this.showIdle();
  }

  changeSpeed(val) {
    if (val === 'manual') {
      this.isManual = true;
    } else {
      this.isManual = false;
      const parsed = parseInt(val, 10);
      this.speed = Number.isFinite(parsed) && parsed > 0 ? parsed : 3500;
    }
    this.updateManualControls();
  }

  setVoiceEnabled(checked) {
    this.voiceEnabled = !!checked;
    if (!this.voiceEnabled && window.KinesisTTS) KinesisTTS.cancel();
  }

  clearTimers() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
    this.rounds = 0;
    this.updateStats();
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  pickItems(count) {
    if (this.topic === 'numbers') {
      const nums = new Set();
      while (nums.size < count) {
        nums.add(Math.floor(Math.random() * 98) + 2);
      }
      return Array.from(nums).map(n => ({ name: String(n), size: n, category: 'numbers' }));
    }
    const source = this.topic === 'home' ? this.homeItems : this.animals;
    const picked = [];
    for (const item of this.shuffle([...source])) {
      if (picked.every(p => Math.abs(p.size - item.size) >= MIN_SIZE_GAP)) picked.push(item);
      if (picked.length === count) break;
    }
    return picked;
  }

  getCorrectOrder(items, ascending) {
    return [...items].sort((a, b) => ascending ? a.size - b.size : b.size - a.size);
  }

  isInCorrectOrder(order) {
    for (let i = 0; i < order.length; i++) {
      if (order[i].name !== this.correctOrder[i].name) return false;
    }
    return true;
  }

  showIdle() {
    this.phase = 'idle';
    this.hideAllPhases();
    document.getElementById('presentZone').style.display = '';
    document.getElementById('presentItem').style.display = 'none';
    document.getElementById('presentCat').style.display = 'none';
    document.getElementById('presentCounter').style.display = 'none';
    this.updateManualControls();
    this.setInstruction('Recuerda los elementos y di si aparecieron en orden');
    this.setBtnState(false);
  }

  hideAllPhases() {
    document.getElementById('presentZone').style.display = 'none';
    document.getElementById('questionPhase').style.display = 'none';
    document.getElementById('feedbackPhase').style.display = 'none';
    document.getElementById('feedbackIcon').style.display = 'none';
  }

  updateManualControls() {
    const el = document.getElementById('manualControls');
    if (!el) return;
    el.style.display = (this.isManual && this.phase === 'presenting' && this.isPlaying) ? 'flex' : 'none';
  }

  startRound() {
    if (!this.isPlaying) return;
    this.runToken++;
    const count = this.level === 'challenge' ? 4 : 3;
    this.ascending = this.level === 'challenge' ? Math.random() < 0.5 : true;
    this.currentItems = this.pickItems(count);
    this.correctOrder = this.getCorrectOrder(this.currentItems, this.ascending);
    this.displayedInOrder = Math.random() < 0.5;

    if (this.displayedInOrder) {
      this.presentationOrder = [...this.correctOrder];
    } else {
      this.presentationOrder = [...this.currentItems];
      let guard = 0;
      do {
        this.shuffle(this.presentationOrder);
        guard++;
      } while (this.isInCorrectOrder(this.presentationOrder) && guard < 30);
    }

    this.presentIndex = 0;
    this.phase = 'presenting';
    this.setInstruction('Fíjate bien y recuérdalos...');
    this.hideAllPhases();
    document.getElementById('presentZone').style.display = '';
    this.setBtnState(false);
    this.updateManualControls();
    this.showPresentItem(this.runToken);
  }

  replayPresentation() {
    if (!this.isPlaying || !this.presentationOrder.length) return;
    this.clearTimers();
    this.runToken++;
    this.presentIndex = 0;
    this.phase = 'presenting';
    this.hideAllPhases();
    document.getElementById('presentZone').style.display = '';
    this.setBtnState(false);
    this.updateManualControls();
    this.showPresentItem(this.runToken);
  }

  advanceManual() {
    if (!this.isPlaying || !this.isManual || this.phase !== 'presenting') return;
    this.presentIndex++;
    if (this.presentIndex < this.presentationOrder.length) {
      this.showPresentItem(this.runToken);
    } else {
      this.hideAllPhases();
      this.showQuestion();
    }
  }

  topicLabel() {
    if (this.topic === 'home') return 'Cosas de casa';
    if (this.topic === 'numbers') return 'Número';
    return 'Animal';
  }

  async showPresentItem(token) {
    if (!this.isPlaying || this.phase !== 'presenting' || token !== this.runToken) return;
    const el = document.getElementById('presentItem');
    const catEl = document.getElementById('presentCat');
    const counterEl = document.getElementById('presentCounter');

    if (this.presentIndex >= this.presentationOrder.length) {
      this.hideAllPhases();
      this.showBlank(token);
      return;
    }

    const item = this.presentationOrder[this.presentIndex];
    el.textContent = item.name;
    el.className = 'present-item cat-' + item.category + ' fade-in';
    catEl.textContent = this.topicLabel();
    catEl.className = 'present-cat cat-' + item.category;
    counterEl.textContent = (this.presentIndex + 1) + ' / ' + this.presentationOrder.length;
    el.style.display = '';
    catEl.style.display = '';
    counterEl.style.display = '';
    this.updateManualControls();

    this.beep(560, 70, 0.1);

    if (this.voiceEnabled && window.KinesisTTS && typeof KinesisTTS.speakAndWait === 'function') {
      try {
        await KinesisTTS.speakAndWait(item.name.toLowerCase());
      } catch (_) {}
      if (!this.isPlaying || this.phase !== 'presenting' || token !== this.runToken) return;
    }

    if (this.isManual) return;

    this.presentIndex++;
    this.timer = setTimeout(() => {
      if (token !== this.runToken) return;
      el.classList.remove('fade-in');
      this.timer = setTimeout(() => this.showPresentItem(token), 220);
    }, Math.max(800, this.speed - 220));
  }

  showBlank(token) {
    if (!this.isPlaying || token !== this.runToken) return;
    this.phase = 'blank';
    this.hideAllPhases();
    this.setInstruction('Un instante para recordar...');
    this.timer = setTimeout(() => {
      if (token !== this.runToken) return;
      this.showQuestion();
    }, 800);
  }

  showQuestion() {
    if (!this.isPlaying) return;
    this.phase = 'decide';
    this.hideAllPhases();
    document.getElementById('questionPhase').style.display = '';
    this.setInstruction(
      this.ascending
        ? '¿Aparecieron de menor a mayor?'
        : '¿Aparecieron de mayor a menor?'
    );
    this.setBtnState(true);
    this.roundStart = performance.now();
    mesa.startClock();
  }

  handleAnswer(answer) {
    if (this.phase !== 'decide') return;
    this.phase = 'feedback';
    this.setBtnState(false);

    const rt = Math.round(performance.now() - this.roundStart);
    const correct = (answer === 'true') === this.displayedInOrder;
    this.rounds++;
    if (correct) this.hits++;
    else this.misses++;

    if (this.sessionActive && window.SessionStats) {
      SessionStats.session.recordTrial({
        stimulus: this.displayedInOrder ? 'ordered' : 'unordered',
        topic: this.topic,
        rt,
        correct,
        errorType: correct ? null : 'commission'
      });
    }

    this.showFeedback(correct);
    this.updateStats();
    if (mesa.match) {
      mesa.resolve(correct ? 1 : 0, 'Esta vez no', correct ? 1300 : 2600);
      return;
    }
    const token = this.runToken;
    this.timer = setTimeout(() => {
      if (token !== this.runToken) return;
      this.startRound();
    }, correct ? 1300 : 2600);
  }

  showFeedback(correct) {
    const icon = document.getElementById('feedbackIcon');
    icon.style.display = '';
    document.getElementById('questionPhase').style.display = 'none';
    if (correct) {
      icon.textContent = 'check_circle';
      icon.style.color = '#10b981';
      document.getElementById('feedbackPhase').style.display = 'none';
      this.setInstruction('¡Muy bien!');
      this.beep(660, 110, 0.12);
    } else {
      icon.textContent = 'info';
      icon.style.color = 'var(--tulip-tree-400)';
      this.showCorrectOrder();
      this.beep(320, 140, 0.08);
    }
  }

  showCorrectOrder() {
    this.setInstruction(
      this.ascending
        ? 'El orden de menor a mayor era:'
        : 'El orden de mayor a menor era:'
    );
    document.getElementById('feedbackPhase').style.display = '';
    const container = document.getElementById('correctItems');
    container.innerHTML = '';
    this.correctOrder.forEach((item, i) => {
      if (i > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'correct-arrow material-symbols-sharp';
        arrow.textContent = 'arrow_forward';
        container.appendChild(arrow);
      }
      const span = document.createElement('span');
      span.className = 'correct-name cat-' + item.category;
      span.textContent = item.name;
      container.appendChild(span);
    });
  }

  setBtnState(enabled) {
    document.getElementById('btnTrue').disabled = !enabled;
    document.getElementById('btnFalse').disabled = !enabled;
    document.getElementById('answerBtns').style.display = enabled ? '' : 'none';
  }

  setInstruction(text) {
    document.getElementById('instruction').textContent = text;
  }

  updateStats() {
    document.getElementById('statHits').textContent = this.hits;
    document.getElementById('statMisses').textContent = this.misses;
    document.getElementById('statTotal').textContent = this.rounds;
  }
}

let tool = null;
let mesa = null;
if (typeof document !== 'undefined' && document.getElementById('btnPlayPause')) {
  tool = new ListSortingTool();
  window.tool = tool;

  mesa = LudovitaMesaUI.create({
    thinks: true,
    onTurn: () => tool.startRound(),
    onTimeout: () => {
      tool.phase = 'feedback';
      tool.setBtnState(false);
      tool.showFeedback(false);
    },
    onEnd: () => tool.finalize(),
    onCancel: () => {
      tool.abortSessionIfRunning();
      tool.resetStats();
      tool.showIdle();
    },
    onRepeat: () => tool.togglePlay()
  });

  if (window.KinesisConfig) {
    KinesisConfig.bind('list-sorting', [
      { key: 'tema', selector: '#topicSelect' },
      { key: 'nivel', selector: 'select[name="level"]' },
      { key: 'tiempo', selector: 'select[name="speed"]' },
      { key: 'voz', selector: '#voiceToggle' },
      ...mesa.configControls
    ]);
  }

  if (window.KinesisSession) {
    KinesisSession.onAutoPause(() => {
      if (tool.isPlaying) tool.togglePlay();
    });
  }

  if (window.KinesisTap) {
    const btnTrue = document.getElementById('btnTrue');
    const btnFalse = document.getElementById('btnFalse');
    if (btnTrue) KinesisTap.bind(btnTrue, () => tool.handleAnswer('true'));
    if (btnFalse) KinesisTap.bind(btnFalse, () => tool.handleAnswer('false'));
  }

  if (window.SessionStatsUI) {
    SessionStatsUI.init({
      toolId: 'list-sorting',
      toolName: '¿Iban en Orden?',
      primaryMetric: 'accuracy',
      onRepeat: () => tool.togglePlay(),
      onClose: () => tool.showIdle()
    });
  }
}
