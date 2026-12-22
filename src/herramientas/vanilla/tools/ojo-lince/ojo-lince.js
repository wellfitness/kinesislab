const OjoLincePool = [
  { id: 'home', label: 'Casa', color: '#60a5fa' },
  { id: 'star', label: 'Estrella', color: '#facc15' },
  { id: 'favorite', label: 'Corazón', color: '#f472b6' },
  { id: 'wb_sunny', label: 'Sol', color: '#fbbf24' },
  { id: 'dark_mode', label: 'Luna', color: '#c084fc' },
  { id: 'cloud', label: 'Nube', color: '#cbd5e1' },
  { id: 'umbrella', label: 'Paraguas', color: '#38bdf8' },
  { id: 'eco', label: 'Hoja', color: '#34d399' },
  { id: 'local_florist', label: 'Flor', color: '#fb7185' },
  { id: 'pets', label: 'Huella', color: '#a3e635' },
  { id: 'cruelty_free', label: 'Conejo', color: '#f9a8d4' },
  { id: 'local_cafe', label: 'Café', color: '#fdba74' },
  { id: 'restaurant', label: 'Cubiertos', color: '#fb923c' },
  { id: 'cake', label: 'Tarta', color: '#f472b6' },
  { id: 'directions_car', label: 'Coche', color: '#22d3ee' },
  { id: 'directions_bike', label: 'Bici', color: '#2dd4bf' },
  { id: 'flight', label: 'Avión', color: '#93c5fd' },
  { id: 'train', label: 'Tren', color: '#a5b4fc' },
  { id: 'key', label: 'Llave', color: '#facc15' },
  { id: 'lock', label: 'Candado', color: '#94a3b8' },
  { id: 'music_note', label: 'Nota', color: '#f472b6' },
  { id: 'headphones', label: 'Cascos', color: '#60a5fa' },
  { id: 'phone', label: 'Teléfono', color: '#4ade80' },
  { id: 'mail', label: 'Carta', color: '#fb923c' },
  { id: 'shopping_cart', label: 'Carro', color: '#c084fc' },
  { id: 'ac_unit', label: 'Copo de nieve', color: '#e2e8f0' },
  { id: 'park', label: 'Árbol', color: '#4ade80' },
  { id: 'water_drop', label: 'Gota', color: '#38bdf8' },
  { id: 'anchor', label: 'Ancla', color: '#22d3ee' },
  { id: 'menu_book', label: 'Libro', color: '#34d399' },
  { id: 'build', label: 'Herramienta', color: '#cbd5e1' },
  { id: 'alarm', label: 'Reloj', color: '#fb7185' }
];

function shuffleLince(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateLincePair(pool, size) {
  const s = Number(size) || 6;
  const needed = s * 2 - 1;
  if (!Array.isArray(pool) || pool.length < needed) {
    throw new Error('Pool insuficiente para generar pareja de Ojo de Lince');
  }
  const picked = shuffleLince(pool).slice(0, needed);
  const shared = picked[0];
  const onlyA = picked.slice(1, s);
  const onlyB = picked.slice(s, needed);
  return {
    cardA: shuffleLince([shared, ...onlyA]),
    cardB: shuffleLince([shared, ...onlyB]),
    matchId: shared.id
  };
}

const OjoLinceCore = {
  POOL: OjoLincePool,
  generateLincePair
};

if (typeof window !== 'undefined') {
  window.OjoLinceCore = OjoLinceCore;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = OjoLinceCore;
}

class OjoLinceTool {
  constructor() {
    this.mode = 'cooperativo';
    this.size = 6;
    this.playerCount = 2;
    this.selectedPlayer = 0;
    this.scores = [0, 0, 0, 0];
    this.restingPlayer = 0;
    this.lastWinner = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.pair = null;
    this.hits = 0;
    this.rounds = 0;
    this.roundLocked = false;
    this.nextTimer = null;
  }

  changeMode(val) {
    this.mode = val === 'duelo' ? 'duelo' : 'cooperativo';
    const pg = document.getElementById('playersGroup');
    if (pg) pg.style.display = this.mode === 'duelo' ? '' : 'none';
    this.scores = [0, 0, 0, 0];
    this.selectedPlayer = 0;
    this.renderDuelBar();
  }

  changeSize(val) {
    const n = parseInt(val, 10);
    this.size = [6, 8, 10].includes(n) ? n : 6;
    if (this.isPlaying) this.newRound();
  }

  changePlayers(val) {
    const n = parseInt(val, 10);
    this.playerCount = [2, 3, 4].includes(n) ? n : 2;
    this.scores = [0, 0, 0, 0];
    this.selectedPlayer = 0;
    this.renderDuelBar();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.hits = 0;
      this.rounds = 0;
      this.scores = [0, 0, 0, 0];
      this.lastWinner = 0;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('ojo-lince', { mode: this.mode, size: this.size });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      this.newRound();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      clearTimeout(this.nextTimer);
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      if (this.roundLocked) this.newRound();
    }
    this.updateStats();
  }

  finalize() {
    if (!this.sessionActive) return;
    clearTimeout(this.nextTimer);
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 1 });
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  newRound() {
    if (!this.isPlaying) return;
    clearTimeout(this.nextTimer);
    this.roundLocked = false;
    this.rounds++;
    this.restingPlayer = this.playerToRest();
    this.lastWinner = 0;
    this.selectedPlayer = 0;
    this.renderDuelBar();
    this.pair = generateLincePair(OjoLincePool, this.size);
    this.renderCard('linceCardA', this.pair.cardA);
    this.renderCard('linceCardB', this.pair.cardB);
    this.updateStatus();
    this.updateStats();
  }

  // Descansa una ronda quien acaba de ganar si ya saca dos puntos o más.
  playerToRest() {
    if (this.mode !== 'duelo' || !this.lastWinner) return 0;
    const lowest = Math.min(...this.scores.slice(0, this.playerCount));
    return this.scores[this.lastWinner - 1] - lowest >= 2 ? this.lastWinner : 0;
  }

  renderCard(containerId, items) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.className = `lince-grid lince-grid--${this.size}`;
    el.innerHTML = '';
    items.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lince-item-btn';
      btn.dataset.itemId = item.id;
      btn.setAttribute('aria-label', item.label);
      const icon = document.createElement('span');
      icon.className = 'material-symbols-sharp';
      icon.setAttribute('aria-hidden', 'true');
      icon.style.color = item.color;
      icon.textContent = item.id;
      btn.appendChild(icon);
      btn.onclick = () => this.handleTap(item.id, btn);
      el.appendChild(btn);
    });
  }

  renderDuelBar() {
    const bar = document.getElementById('duelBar');
    if (!bar) return;
    if (this.mode !== 'duelo') {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = '';
    for (let i = 1; i <= this.playerCount; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'duel-claim-btn' + (this.selectedPlayer === i ? ' is-active' : '');
      btn.textContent = `J${i} · ${this.scores[i - 1]}`;
      btn.setAttribute('aria-pressed', String(this.selectedPlayer === i));
      btn.disabled = this.restingPlayer === i;
      btn.onclick = () => {
        this.selectedPlayer = i;
        this.renderDuelBar();
      };
      bar.appendChild(btn);
    }
  }

  updateStatus() {
    const el = document.getElementById('linceStatus');
    if (!el) return;
    if (this.mode === 'duelo') {
      if (this.restingPlayer) {
        el.textContent = `J${this.restingPlayer} lleva ventaja y descansa esta ronda. ¿Quién lo ve ahora?`;
        return;
      }
      el.textContent = 'Quien lo vea primero toca su botón y después el dibujo repetido';
      return;
    }
    el.textContent = 'Buscad juntos el único dibujo que sale en las dos tarjetas';
  }

  handleTap(itemId, btn) {
    if (!this.isPlaying || !this.pair || this.roundLocked) return;
    if (this.mode === 'duelo' && !this.selectedPlayer) {
      const status = document.getElementById('linceStatus');
      if (status) status.textContent = 'Primero toca el botón de quien lo ha visto';
      return;
    }
    if (itemId === this.pair.matchId) {
      this.roundLocked = true;
      this.hits++;
      if (this.mode === 'duelo') {
        this.scores[this.selectedPlayer - 1]++;
        this.lastWinner = this.selectedPlayer;
        this.renderDuelBar();
      }
      document.querySelectorAll(`.lince-item-btn[data-item-id="${itemId}"]`).forEach(b => b.classList.add('is-match'));
      if (window.SessionStats && this.sessionActive) {
        SessionStats.session.recordTrial({ stimulus: itemId, correct: true });
      }
      const el = document.getElementById('linceStatus');
      if (el) el.textContent = '¡Encontrado! Vamos con el siguiente par';
      this.updateStats();
      this.nextTimer = setTimeout(() => {
        if (this.isPlaying) this.newRound();
      }, 950);
    } else {
      btn.classList.add('is-nope');
      setTimeout(() => btn.classList.remove('is-nope'), 450);
      const el = document.getElementById('linceStatus');
      if (el) el.textContent = 'Ese no coincide. Seguid mirando con calma';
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

  updateStats() {
    document.getElementById('statHits').textContent = String(this.hits);
    document.getElementById('statRounds').textContent = String(this.rounds);
    const hitsLabel = document.getElementById('statHitsLabel');
    const roundsLabel = document.getElementById('statRoundsLabel');
    if (hitsLabel) hitsLabel.textContent = this.hits === 1 ? 'Pareja' : 'Parejas';
    if (roundsLabel) roundsLabel.textContent = this.rounds === 1 ? 'Ronda' : 'Rondas';
  }
}

if (typeof document !== 'undefined' && document.getElementById('btnPlayPause')) {
  const tool = new OjoLinceTool();
  window.tool = tool;

  if (window.KinesisConfig) {
    KinesisConfig.bind('ojo-lince', [
      { key: 'modo', selector: '#modeSelect' },
      { key: 'tamano', selector: '#sizeSelect' },
      { key: 'jugadores', selector: '#playersSelect' }
    ]);
  }

  if (window.KinesisSession) {
    KinesisSession.onAutoPause(() => {
      if (tool.isPlaying) tool.togglePlay();
    });
  }

  if (window.SessionStatsUI) {
    SessionStatsUI.init({
      toolId: 'ojo-lince',
      toolName: 'Ojo de Lince en Mesa',
      primaryMetric: 'total',
      onRepeat: () => tool.togglePlay(),
      onClose: () => {}
    });
  }
}
