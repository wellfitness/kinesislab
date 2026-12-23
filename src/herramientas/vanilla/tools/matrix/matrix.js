class MatrixTool {
  constructor() {
    this.levels = {
      '3': { size: 3, count: 3 },
      '4': { size: 4, count: 4 },
      '5': { size: 5, count: 5 }
    };
    this.currentLevel = '3';
    this.orderMode = false;
    this.trapMode = false;
    this.direction = 'forward';
    this.pendingRestart = null;
    this.isPlaying = false;
    this.sessionActive = false;
    this.currentSpeed = 2800;
    this.hideTimeout = null;
    this.activeCells = [];
    this.suppressCell = null;
    this.playerSelection = [];
    this.phase = 'idle';
    this.hits = 0;
    this.misses = 0;
    this.totalTrials = 0;
    this.audioCtx = null;
  }

  get orderedMode() { return this.orderMode; }
  set orderedMode(v) { this.orderMode = !!v; }
  get suppressMode() { return this.trapMode; }
  set suppressMode(v) { this.trapMode = !!v; }

  get gridSize() { return this.levels[this.currentLevel].size; }
  get cellCount() { return this.levels[this.currentLevel].count; }
  get totalCells() { return this.gridSize * this.gridSize; }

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

  updateGridLayout() {
    const grid = document.getElementById('matrixGrid');
    if (!grid) return;
    grid.style.gridTemplateColumns = 'repeat(' + this.gridSize + ', minmax(44px, 1fr))';

    const isLandscapeCompact = window.innerHeight <= 500 && window.innerWidth > window.innerHeight;
    const gapPx = isLandscapeCompact ? 0 : (window.innerWidth >= 768 ? 12 : 6);
    const maxCap = window.innerWidth >= 768 ? (window.innerHeight >= 1000 ? 640 : 540) : 520;
    const minNeeded = this.gridSize * 44 + (this.gridSize - 1) * gapPx + (isLandscapeCompact ? 0 : 16);
    const maxAvail = Math.max(minNeeded, Math.min(window.innerWidth - 24, window.innerHeight * 0.6, maxCap));
    grid.style.width = isLandscapeCompact ? 'auto' : (Math.min(maxAvail, maxCap) + 'px');
    grid.style.gap = gapPx + 'px';
  }

  buildGrid() {
    const grid = document.getElementById('matrixGrid');
    if (!grid) return;
    this.updateGridLayout();

    grid.innerHTML = '';
    for (let i = 0; i < this.totalCells; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'matrix-cell';
      cell.id = 'cell-' + i;
      cell.setAttribute('aria-label', 'Casilla ' + (i + 1));
      cell.onclick = () => this.handleCellTap(i);
      grid.appendChild(cell);
    }
  }

  changeLevel(level) {
    this.currentLevel = this.levels[level] ? String(level) : '3';
    this.abortSessionIfRunning();
    this.buildGrid();
    this.resetStats();
    this.setInstruction(this.baseInstruction(), '');
  }

  baseInstruction() {
    const suffix = this.trapMode ? ' · evita la celda trampa roja' : '';
    if (!this.orderMode) return 'Recuerda las luces encendidas y tócalas sin prisa' + suffix;
    return (this.direction === 'reverse'
      ? 'Memoriza el orden y responde atrás'
      : 'Memoriza las luces y el orden') + suffix;
  }

  toggleSuppress(checked) {
    this.trapMode = !!checked;
    this.abortSessionIfRunning();
    this.resetStats();
    this.clearMatrix();
    this.setInstruction(this.baseInstruction(), '');
  }

  toggleOrdered(checked) {
    this.orderMode = !!checked;
    const dirSel = document.getElementById('directionSelect');
    if (dirSel) {
      dirSel.disabled = !this.orderMode;
      if (!this.orderMode) {
        dirSel.value = 'forward';
        this.direction = 'forward';
      }
    }
    this.abortSessionIfRunning();
    this.resetStats();
    this.clearMatrix();
    this.setInstruction(this.baseInstruction(), '');
  }

  changeDirection(val) {
    this.direction = val === 'reverse' ? 'reverse' : 'forward';
    this.abortSessionIfRunning();
    this.resetStats();
    this.clearMatrix();
    this.setInstruction(this.baseInstruction(), '');
  }

  setInstruction(text, color) {
    const el = document.getElementById('matrixInstruction');
    if (!el) return;
    el.textContent = text;
    el.style.color = color || '';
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
    }
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.setFinalizeVisible(true);
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      this.resetStats();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('matrix', {
          gridSize: this.gridSize,
          cellCount: this.cellCount,
          ordered: this.orderMode,
          direction: this.direction,
          suppress: this.trapMode,
          cadence: this.currentSpeed
        });
      }
      if (mesa.active) {
        if (window.ScreenWakeLock) ScreenWakeLock.request();
        this.clearMatrix();
        mesa.start();
      } else {
        this.startEngine();
      }
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      this.setPlayButton('play_arrow', 'REANUDAR');
      this.stopEngine();
      if (mesa.match) {
        mesa.pause();
        this.phase = 'idle';
        this.clearMatrix();
        this.setCellsClickable(false);
        this.setInstruction('En pausa. Pulsa REANUDAR cuando quieras', '');
      }
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.match && mesa.resume()) {
        if (window.ScreenWakeLock) ScreenWakeLock.request();
        return;
      }
      this.startEngine();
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
    if (window.KinesisSession) KinesisSession.set('idle');
    this.stopEngine();

    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end({
        gridSize: this.gridSize,
        cellCount: this.cellCount,
        direction: this.direction,
        primaryMetric: 'accuracy',
        minTrials: 3
      });
    }

    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    this.resetStats();
    this.clearMatrix();
    this.setInstruction(this.baseInstruction(), '');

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
    if (window.ScreenWakeLock) ScreenWakeLock.request();
    this.showTrial();
  }

  stopEngine() {
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    clearTimeout(this.hideTimeout);
    this.hideTimeout = null;
    if (this.pendingRestart) {
      clearTimeout(this.pendingRestart);
      this.pendingRestart = null;
    }
  }

  changeSpeed(ms) {
    const parsed = parseInt(ms, 10);
    this.currentSpeed = Number.isFinite(parsed) && parsed > 0 ? parsed : 2800;
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
    this.totalTrials = 0;
    this.updateStats();
  }

  recordTrial(trial) {
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial(trial);
    }
  }

  showTrial() {
    this.clearMatrix();
    this.phase = 'memorize';
    this.totalTrials++;
    this.setInstruction('Fíjate bien...', 'white');

    this.activeCells = [];
    while (this.activeCells.length < this.cellCount) {
      const r = Math.floor(Math.random() * this.totalCells);
      if (!this.activeCells.includes(r)) this.activeCells.push(r);
    }

    this.suppressCell = null;
    if (this.trapMode) {
      let attempts = 0;
      while (attempts < 50) {
        const candidate = Math.floor(Math.random() * this.totalCells);
        if (!this.activeCells.includes(candidate)) {
          this.suppressCell = candidate;
          break;
        }
        attempts++;
      }
    }

    this.activeCells.forEach((idx, order) => {
      const cell = document.getElementById('cell-' + idx);
      if (!cell) return;
      cell.classList.add('active');
      if (this.orderMode) cell.textContent = String(order + 1);
    });

    if (this.suppressCell != null) {
      const trap = document.getElementById('cell-' + this.suppressCell);
      if (trap) trap.classList.add('suppress');
    }

    this.setCellsClickable(false);

    clearTimeout(this.hideTimeout);
    this.hideTimeout = setTimeout(() => {
      if (!this.isPlaying) return;
      this.clearMatrix();
      this.phase = 'respond';
      this.playerSelection = [];
      if (this.orderMode) {
        this.setInstruction(
          this.direction === 'reverse'
            ? 'Toca en orden inverso (' + this.cellCount + ' casillas, sin prisa)'
            : 'Toca en el mismo orden (' + this.cellCount + ' casillas, sin prisa)',
          'var(--turquesa-400)'
        );
      } else {
        this.setInstruction('Toca las ' + this.cellCount + ' casillas sin prisa', 'var(--turquesa-400)');
      }
      this.setCellsClickable(true);
      mesa.startClock();
    }, this.currentSpeed);

    this.updateStats();
  }

  afterAnswer(correct) {
    if (mesa.match) mesa.resolve(correct ? 1 : 0);
    else this.scheduleNextRound();
  }

  scheduleNextRound() {
    if (this.pendingRestart) clearTimeout(this.pendingRestart);
    this.pendingRestart = setTimeout(() => {
      this.pendingRestart = null;
      if (this.isPlaying) this.showTrial();
    }, 1500);
  }

  expectedActiveAt(index) {
    if (this.direction === 'reverse') {
      return this.activeCells[this.activeCells.length - 1 - index];
    }
    return this.activeCells[index];
  }

  handleCellTap(idx) {
    if (this.phase !== 'respond' || !this.isPlaying) return;
    const cell = document.getElementById('cell-' + idx);
    if (!cell || cell.classList.contains('selected') || cell.classList.contains('wrong')) return;

    if (this.trapMode && idx === this.suppressCell) {
      cell.classList.add('wrong');
      this.setCellsClickable(false);
      this.misses++;
      this.beep(320, 140, 0.08);
      this.revealAnswer();
      this.setInstruction('¡Casi! Esa era la celda trampa', 'var(--tulip-tree-300)');
      this.phase = 'feedback';
      this.recordTrial({ span: this.cellCount, correct: false, errorType: 'commission', stimulus: 'trap' });
      this.updateStats();
      this.afterAnswer(false);
      return;
    }

    if (this.orderMode) {
      const expectedIdx = this.expectedActiveAt(this.playerSelection.length);
      if (idx === expectedIdx) {
        cell.classList.add('selected');
        cell.textContent = String(this.playerSelection.length + 1);
        this.playerSelection.push(idx);
        if (this.playerSelection.length === this.cellCount) {
          this.setCellsClickable(false);
          this.evaluateSuccess();
        }
      } else {
        cell.classList.add('wrong');
        this.setCellsClickable(false);
        this.evaluateFail();
      }
    } else {
      cell.classList.add('selected');
      this.playerSelection.push(idx);
      if (this.playerSelection.length === this.cellCount) {
        this.setCellsClickable(false);
        this.evaluate();
      }
    }
  }

  evaluate() {
    const correct = this.playerSelection.every(idx => this.activeCells.includes(idx));
    if (correct) this.evaluateSuccess();
    else this.evaluateFail();
  }

  evaluateSuccess() {
    this.hits++;
    this.beep(660, 110, 0.13);
    this.revealAnswer();
    this.setInstruction(mesa.match ? '¡Muy bien!' : '¡Muy bien! Vamos con la siguiente', '#34d399');
    this.phase = 'feedback';
    this.recordTrial({ span: this.cellCount, correct: true });
    this.updateStats();
    this.afterAnswer(true);
  }

  evaluateFail() {
    this.misses++;
    this.beep(320, 140, 0.08);
    this.playerSelection.forEach(idx => {
      if (!this.activeCells.includes(idx)) {
        const c = document.getElementById('cell-' + idx);
        if (c) c.classList.add('wrong');
      }
    });
    this.revealAnswer();
    this.setInstruction(mesa.match ? 'Casi. Mira cuáles eran' : 'Casi. Mira cuáles eran y seguimos', 'var(--tulip-tree-300)');
    this.phase = 'feedback';
    this.recordTrial({ span: this.cellCount, correct: false, errorType: 'commission' });
    this.updateStats();
    this.afterAnswer(false);
  }

  revealAnswer() {
    this.activeCells.forEach((idx, order) => {
      const cell = document.getElementById('cell-' + idx);
      if (!cell) return;
      cell.classList.add('active');
      if (this.orderMode) cell.textContent = String(order + 1);
    });
    if (this.suppressCell != null) {
      const trap = document.getElementById('cell-' + this.suppressCell);
      if (trap) trap.classList.add('suppress');
    }
  }

  setCellsClickable(clickable) {
    for (let i = 0; i < this.totalCells; i++) {
      const cell = document.getElementById('cell-' + i);
      if (!cell) continue;
      cell.disabled = !clickable;
      cell.style.cursor = clickable ? 'pointer' : 'default';
    }
  }

  clearMatrix() {
    for (let i = 0; i < this.totalCells; i++) {
      const cell = document.getElementById('cell-' + i);
      if (!cell) continue;
      cell.classList.remove('active', 'selected', 'wrong', 'suppress');
      cell.textContent = '';
    }
  }

  updateStats() {
    document.getElementById('statHits').textContent = this.hits;
    document.getElementById('statMisses').textContent = this.misses;
    document.getElementById('statTotal').textContent = this.totalTrials;
  }
}

const tool = new MatrixTool();

const mesa = LudovitaMesaUI.create({
  thinks: true,
  onTurn: () => tool.showTrial(),
  onTimeout: () => {
    tool.phase = 'feedback';
    tool.setCellsClickable(false);
    tool.revealAnswer();
    tool.setInstruction('Se acabó el tiempo. Mira cuáles eran', 'var(--tulip-tree-300)');
  },
  onEnd: () => tool.finalize(),
  onCancel: () => {
    tool.abortSessionIfRunning();
    tool.resetStats();
    tool.clearMatrix();
    tool.setInstruction(tool.baseInstruction(), '');
  },
  onRepeat: () => tool.togglePlay()
});

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}
document.addEventListener('DOMContentLoaded', () => tool.buildGrid());
window.addEventListener('resize', () => tool.updateGridLayout());

if (window.KinesisConfig) {
  KinesisConfig.bind('matrix', [
    { key: 'cuadricula', selector: 'select[name="level"]' },
    { key: 'tiempo', selector: 'select[name="speed"]' },
    { key: 'orden', selector: '#orderedCheck' },
    { key: 'direccion', selector: '#directionSelect' },
    { key: 'trampa', selector: '#suppressCheck' },
    ...mesa.configControls
  ]);
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'matrix',
    toolName: 'Mapa de Luces',
    primaryMetric: 'accuracy',
    onRepeat: () => tool.togglePlay(),
    onClose: () => tool.clearMatrix()
  });
}
