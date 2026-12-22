class MemoriaTool {
  constructor() {
    this.levels = {
      easy: { pairs: 3, cols: 3, rows: 2 },
      medium: { pairs: 6, cols: 4, rows: 3 },
      hard: { pairs: 10, cols: 5, rows: 4 }
    };
    this.decks = {
      cotidiano: [
        { icon: 'home', color: '#60a5fa' },
        { icon: 'local_cafe', color: '#c084fc' },
        { icon: 'restaurant', color: '#fb923c' },
        { icon: 'directions_car', color: '#22d3ee' },
        { icon: 'music_note', color: '#f472b6' },
        { icon: 'phone', color: '#60a5fa' },
        { icon: 'mail', color: '#fb923c' },
        { icon: 'cake', color: '#f472b6' },
        { icon: 'shopping_cart', color: '#c084fc' },
        { icon: 'key', color: '#facc15' },
        { icon: 'menu_book', color: '#34d399' },
        { icon: 'chair', color: '#94a3b8' }
      ],
      naturaleza: [
        { icon: 'pets', color: '#34d399' },
        { icon: 'wb_sunny', color: '#facc15' },
        { icon: 'cloud', color: '#94a3b8' },
        { icon: 'local_florist', color: '#f472b6' },
        { icon: 'eco', color: '#34d399' },
        { icon: 'park', color: '#4ade80' },
        { icon: 'water_drop', color: '#38bdf8' },
        { icon: 'dark_mode', color: '#c084fc' },
        { icon: 'landscape', color: '#fb923c' },
        { icon: 'cruelty_free', color: '#f472b6' },
        { icon: 'umbrella', color: '#60a5fa' },
        { icon: 'ac_unit', color: '#e2e8f0' }
      ]
    };
    this.currentLevel = 'easy';
    this.playerCount = 1;
    this.currentPlayer = 1;
    this.playerPairs = [0, 0, 0, 0];
    this.deckKey = 'todo';
    this.cards = [];
    this.flipped = [];
    this.matched = 0;
    this.attempts = 0;
    this.totalPairs = 0;
    this.timer = null;
    this.resolveTimer = null;
    this.startTime = 0;
    this.elapsed = 0;
    this.locked = false;
    this.gameStarted = false;
    this.sessionActive = false;
    this.firstFlipTime = 0;
  }

  getDeckPool() {
    if (this.deckKey === 'cotidiano') return this.decks.cotidiano.slice();
    if (this.deckKey === 'naturaleza') return this.decks.naturaleza.slice();
    return [...this.decks.cotidiano, ...this.decks.naturaleza];
  }

  changeLevel(level) {
    this.currentLevel = this.levels[level] ? level : 'easy';
    this.reset();
  }

  changePlayers(val) {
    const n = parseInt(val, 10);
    this.playerCount = [1, 2, 3, 4].includes(n) ? n : 1;
    this.currentPlayer = 1;
    this.updateTurnBanner();
  }

  changeDeck(val) {
    this.deckKey = ['todo', 'cotidiano', 'naturaleza'].includes(val) ? val : 'todo';
    this.reset();
  }

  scoreText() {
    return this.playerPairs
      .slice(0, this.playerCount)
      .map((pairs, i) => `J${i + 1}\u00a0${pairs}`)
      .join(' · ');
  }

  updateTurnBanner() {
    const banner = document.getElementById('turnBanner');
    const text = document.getElementById('turnBannerText');
    if (!banner || !text) return;
    if (this.playerCount > 1) {
      banner.style.display = 'inline-flex';
      text.textContent = `Turno de Jugador ${this.currentPlayer}`;
      document.getElementById('turnScores').textContent = this.scoreText();
    } else {
      banner.style.display = 'none';
    }
  }

  reset() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.resolveTimer) {
      clearTimeout(this.resolveTimer);
      this.resolveTimer = null;
    }
    this.elapsed = 0;
    this.attempts = 0;
    this.matched = 0;
    this.currentPlayer = 1;
    this.playerPairs = [0, 0, 0, 0];
    this.flipped = [];
    this.locked = false;
    this.gameStarted = false;
    if (this.sessionActive && window.SessionStats) {
      SessionStats.session.abort();
    }
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    this.setFinalizeVisible(false);
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.updateStats();
    this.updateTurnBanner();
    this.buildBoard();
  }

  start() {
    this.reset();
    this.gameStarted = true;
    this.sessionActive = true;
    if (window.KinesisSession) KinesisSession.set('running');
    this.setFinalizeVisible(true);
    if (window.SessionStats) {
      SessionStats.session.start('memoria', {
        level: this.currentLevel,
        deck: this.deckKey,
        players: this.playerCount,
        totalPairs: this.totalPairs
      });
    }
    if (window.ScreenWakeLock) ScreenWakeLock.request();
    this.startTime = performance.now();
    this.timer = setInterval(() => {
      this.elapsed = Math.floor((performance.now() - this.startTime) / 1000);
      this.updateStats();
    }, 1000);
  }

  finalize() {
    if (!this.sessionActive) return;
    clearInterval(this.timer);
    this.timer = null;
    this.gameStarted = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setFinalizeVisible(false);

    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end({
        matched: this.matched,
        totalPairs: this.totalPairs,
        primaryMetric: 'accuracy',
        minTrials: 3
      });
    }

    if (result && result.summary && result.summary.total >= 3 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison, this.playerCount > 1
        ? { customFeedback: `¡Partida terminada! Parejas de cada uno, ${this.scoreText()}` }
        : undefined);
    }
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  buildBoard() {
    const config = this.levels[this.currentLevel];
    this.totalPairs = config.pairs;
    const grid = document.getElementById('memoriaGrid');
    if (!grid) return;
    grid.style.gridTemplateColumns = 'repeat(' + config.cols + ', 1fr)';

    const selected = this.shuffle(this.getDeckPool()).slice(0, config.pairs);
    const deck = this.shuffle([...selected, ...selected].map((item, i) => ({
      id: i,
      icon: item.icon,
      color: item.color,
      isFlipped: false,
      isMatched: false
    })));

    this.cards = deck;
    grid.innerHTML = '';

    deck.forEach((card, idx) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'memoria-card';
      el.id = 'mcard-' + idx;
      el.setAttribute('aria-label', 'Carta ' + (idx + 1));
      el.onclick = () => this.flipCard(idx);
      el.innerHTML =
        '<div class="card-inner">' +
          '<div class="card-front">' +
            '<span class="material-symbols-sharp memoria-icon memoria-icon--hint" aria-hidden="true">help_outline</span>' +
          '</div>' +
          '<div class="card-back">' +
            '<span class="material-symbols-sharp memoria-icon memoria-icon--' + this.currentLevel + '" style="color: ' + card.color + ';" aria-hidden="true">' + card.icon + '</span>' +
          '</div>' +
        '</div>';
      grid.appendChild(el);
    });
  }

  flipCard(idx) {
    if (!this.gameStarted || this.locked) return;
    const card = this.cards[idx];
    if (!card || card.isFlipped || card.isMatched) return;
    if (this.flipped.length >= 2) return;

    card.isFlipped = true;
    this.flipped.push(idx);
    const el = document.getElementById('mcard-' + idx);
    if (el) el.classList.add('flipped');

    if (this.flipped.length === 1) {
      this.firstFlipTime = performance.now();
    }

    if (this.flipped.length === 2) {
      this.attempts++;
      this.locked = true;
      this.checkMatch();
    }
  }

  checkMatch() {
    const [a, b] = this.flipped;
    const cardA = this.cards[a];
    const cardB = this.cards[b];
    const isMatch = cardA.icon === cardB.icon;
    const rt = Math.round(performance.now() - this.firstFlipTime);

    if (this.sessionActive && window.SessionStats) {
      SessionStats.session.recordTrial({
        stimulus: 'pair',
        rt,
        correct: isMatch
      });
    }

    if (isMatch) {
      cardA.isMatched = true;
      cardB.isMatched = true;
      this.matched++;
      this.playerPairs[this.currentPlayer - 1]++;
      this.updateTurnBanner();

      this.resolveTimer = setTimeout(() => {
        this.resolveTimer = null;
        const elA = document.getElementById('mcard-' + a);
        const elB = document.getElementById('mcard-' + b);
        if (elA) elA.classList.add('matched');
        if (elB) elB.classList.add('matched');
        this.flipped = [];
        this.locked = false;
        this.updateStats();
        if (this.matched === this.totalPairs) {
          this.gameWon();
        }
      }, 400);
    } else {
      this.resolveTimer = setTimeout(() => {
        this.resolveTimer = null;
        cardA.isFlipped = false;
        cardB.isFlipped = false;
        const elA = document.getElementById('mcard-' + a);
        const elB = document.getElementById('mcard-' + b);
        if (elA) elA.classList.remove('flipped');
        if (elB) elB.classList.remove('flipped');
        this.flipped = [];
        this.locked = false;
        if (this.playerCount > 1) {
          this.currentPlayer = (this.currentPlayer % this.playerCount) + 1;
          this.updateTurnBanner();
        }
        this.updateStats();
      }, 900);
    }
  }

  gameWon() {
    this.finalize();
  }

  formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  updateStats() {
    document.getElementById('statTime').textContent = this.formatTime(this.elapsed);
    document.getElementById('statAttempts').textContent = this.attempts;
    document.getElementById('statPairs').textContent = this.matched + '/' + this.totalPairs;
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

const tool = new MemoriaTool();
document.addEventListener('DOMContentLoaded', () => tool.buildBoard());

if (window.KinesisConfig) {
  KinesisConfig.bind('memoria', [
    { key: 'nivel', selector: 'select[name="level"]' },
    { key: 'jugadores', selector: '#playersSelect' },
    { key: 'baraja', selector: '#deckSelect' }
  ]);
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'memoria',
    toolName: 'Parejas',
    primaryMetric: 'accuracy',
    onRepeat: () => tool.start(),
    onClose: () => tool.reset()
  });
}
