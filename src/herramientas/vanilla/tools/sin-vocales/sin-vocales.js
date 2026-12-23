const THEMES = { comida: 'De comer', dichos: 'Dichos y refranes', cine: 'Película', lugares: 'Lugar', casa: 'En casa', ocio: 'Pasarlo bien' };

class SinVocalesGame extends LudovitaJuego {
  constructor() {
    super({ id: 'sin-vocales', name: 'Sin Vocales' });
    this.theme = 'mezcla';
    this.phase = 'idle'; // idle | clue | answering | solution | done
    this.claimedBy = null;
    this.clock = new LudovitaMesa.TurnClock({
      limitMs: SinVocalesGame.ANSWER_MS,
      onTick: ms => this.renderClock(ms),
      onExpire: () => this.reveal()
    });
    this.buildDeck();
  }

  sessionConfig() { return { theme: this.theme }; }

  buildDeck() {
    const themes = this.theme === 'mezcla' ? Object.keys(THEMES) : [this.theme];
    this.deck = new LudovitaMesa.Deck(themes.flatMap(theme => SinVocales.PHRASES[theme].map(phrase => ({ theme, phrase }))));
  }

  // En pausa el cambio de tema vale desde la expresión siguiente.
  changeTheme(val) {
    this.theme = Object.hasOwn(THEMES, val) ? val : 'mezcla';
    this.buildDeck();
  }

  onReset() {
    this.clock.stop();
    this.claimedBy = null;
    this.hits = 0;
    this.rounds = 0;
    this.card = { theme: 'comida', phrase: 'Perro caliente' };
    this.setPhase('idle');
    this.updateStats();
  }

  onStart() { this.newRound(); }

  onPause() { this.clock.pause(); }

  onResume() {
    if (this.phase === 'answering') this.clock.resume();
    if (this.phase === 'done') this.newRound();
  }

  newRound() {
    this.claimedBy = null;
    this.card = this.deck.draw();
    this.setPhase('clue');
  }

  claim(player) {
    if (this.phase !== 'clue') return;
    this.claimedBy = player;
    this.mesa.hold(player);
    this.tone(660);
    this.setPhase('answering');
    this.clock.start();
  }

  reveal() {
    if (!this.isPlaying || !['clue', 'answering'].includes(this.phase)) return;
    this.clock.stop();
    if (this.mesa.match && !this.claimedBy) {
      this.setPhase('done');
      this.mesa.resolveRound(null, SinVocalesGame.SOLUTION_MS);
      return;
    }
    this.setPhase('solution');
  }

  judge(correct) {
    if (!this.isPlaying || this.phase !== 'solution') return;
    this.setPhase('done');
    if (this.mesa.match) {
      this.mesa.resolveRound(correct ? this.claimedBy : null, SinVocalesGame.NEXT_MS);
      return;
    }
    this.rounds++;
    this.hits += correct ? 1 : 0;
    this.recordTrial({ stimulus: SinVocales.strip(this.card.phrase), correct });
    this.updateStats();
    this.newRound();
  }

  setPhase(phase) {
    if (this.mesa && phase !== this.phase) this.mesa.guard();
    this.phase = phase;
    const solo = !this.mesa || !this.mesa.active;
    const showsPhrase = ['solution', 'done'].includes(phase);
    const status = {
      idle: 'Así se ve «Perro caliente»',
      clue: solo ? 'Dila en voz alta antes de mirar' : 'Quien la sepa toca su esquina',
      answering: `Jugador ${this.claimedBy}, dila en voz alta`,
      solution: solo ? '¿La tenías?' : `¿La ha acertado Jugador ${this.claimedBy}?`,
      done: this.claimedBy ? 'Vamos con la siguiente' : 'Esta era'
    }[phase];
    const buttons = {
      idle: [], clue: [solo ? 'btnSolution' : 'btnNobody'], answering: ['btnSolution'], solution: ['btnRight', 'btnWrong'], done: []
    }[phase];
    this.setText('.sv-theme', THEMES[this.card.theme]);
    this.setText('.sv-clue', showsPhrase ? this.card.phrase : SinVocales.strip(this.card.phrase));
    this.setText('.sv-status', status);
    document.querySelectorAll('.sv-clue').forEach(node => node.classList.toggle('is-solution', showsPhrase));
    document.querySelectorAll('.sv-actions .mesa-btn').forEach(btn => { btn.hidden = !buttons.includes(btn.id); });
    this.renderClock(0);
  }

  renderClock(ms) {
    document.getElementById('svClock').style.transform = `scaleX(${ms / SinVocalesGame.ANSWER_MS})`;
  }

  updateStats() {
    this.setText('#statHits', this.hits);
    this.setText('#statRounds', this.rounds);
  }
}

SinVocalesGame.ANSWER_MS = 5000;
SinVocalesGame.SOLUTION_MS = 3000;
SinVocalesGame.NEXT_MS = 1200;

const tool = new SinVocalesGame();

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  race: true,
  scoring: 'Quien la sepa toca su esquina y tiene 5 segundos para decirla en voz alta. Después sale la solución y el grupo dice si ha acertado. Un acierto es un punto, y si falla, la ronda se queda sin dueño.',
  onTurn: () => tool.newRound(),
  onCorner: player => tool.claim(player)
});

tool.connect(mesa, [{ key: 'tema', selector: '#themeSelect' }]);
