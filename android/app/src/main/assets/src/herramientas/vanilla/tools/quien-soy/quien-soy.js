class QuienSoyGame extends LudovitaJuego {
  constructor() {
    super({ id: 'quien-soy', name: '¿Quién Soy?' });
    this.mode = 'sorpresa';
    this.limit = 0;
    this.phase = 'idle'; // idle | writing | hidden | peek | asking | done
    this.word = '';
    this.input = document.getElementById('ownWord');
    this.deck = new LudovitaMesa.Deck(
      Object.entries(QuienSoy.WORDS).flatMap(([kind, words]) => words.map(word => ({ kind, word })))
    );
  }

  changeMode(val) {
    this.mode = val === 'propia' ? 'propia' : 'sorpresa';
    if (this.sessionActive) this.abort();
  }

  // En pausa el cambio vale desde el turno siguiente.
  changeLimit(val) { this.limit = [60, 120].includes(Number(val)) ? Number(val) : 0; }

  writer(guesser) { return guesser % this.mesa.players + 1; }

  onReset() {
    this.forget();
    this.guesser = null;
    this.setPhase('idle');
  }

  // Lo que escribe el grupo solo vive en este objeto mientras dura el turno.
  forget() {
    this.word = '';
    this.kind = '';
    this.input.value = '';
    this.setText('#wordHint', '');
  }

  onPause() {
    this.cancelLater();
    this.setPhase(this.phase === 'peek' ? this.beforePeek : this.phase);
  }

  onResume() { this.setPhase(this.phase); }

  newTurn(player) {
    this.forget();
    this.guesser = player;
    if (this.mode === 'propia') {
      this.setPhase('writing');
      this.input.focus({ preventScroll: true });
      return;
    }
    this.mesa.hold(player);
    this.deal();
  }

  deal() {
    const { kind, word } = this.deck.draw();
    this.kind = kind;
    this.word = word;
    this.setPhase('hidden');
  }

  swap() {
    if (!this.isPlaying || this.mode !== 'sorpresa' || !(this.phase === 'hidden' || (this.phase === 'peek' && this.beforePeek === 'hidden'))) return;
    this.cancelLater();
    this.deal();
  }

  submitWord() {
    if (!this.isPlaying || this.phase !== 'writing') return;
    const word = QuienSoy.clean(this.input.value);
    if (!word) {
      this.setText('#wordHint', 'Escribe algo antes de seguir');
      this.input.focus();
      return;
    }
    this.input.value = '';
    this.input.blur();
    this.word = word;
    this.mesa.hold(this.guesser);
    this.startAsking();
  }

  toggleWord() {
    if (!this.isPlaying) return;
    if (this.phase === 'peek') {
      this.closePeek();
    } else if (['hidden', 'asking'].includes(this.phase)) {
      this.beforePeek = this.phase;
      this.setPhase('peek');
      this.later(() => this.closePeek(), QuienSoyGame.PEEK_MS);
    }
  }

  closePeek() {
    this.cancelLater();
    if (this.beforePeek === 'hidden') this.startAsking();
    else this.setPhase('asking');
  }

  startAsking() {
    this.setPhase('asking');
    if (this.limit) this.startCountdown(this.limit * 1000, () => this.resolveTurn(0, 'Se acabó el tiempo'));
  }

  resolveTurn(points, message) {
    if (!this.isPlaying || !['asking', 'peek'].includes(this.phase)) return;
    this.cancelLater();
    this.stopCountdown();
    this.tone(points ? 760 : 260, 0.4);
    this.setPhase('done');
    this.mesa.resolve(points, message, QuienSoyGame.RESULT_MS);
  }

  setPhase(phase) {
    this.phase = phase;
    const who = `Jugador ${this.guesser}`;
    const paused = this.sessionActive && !this.isPlaying;
    const views = {
      idle: { title: 'Adivina quién eres', detail: 'Preguntas que se contesten con sí o no' },
      writing: {},
      hidden: { title: `${who}, cierra los ojos`, detail: 'Los demás tocan Ver la palabra' },
      peek: { note: `${who}, sin mirar`, title: this.word, detail: 'Se tapa sola a los 5 segundos' },
      asking: { note: this.kind && `Pista. Es un ${this.kind.toLowerCase()}`, title: `${who}, pregunta`, detail: 'Solo se contesta sí o no' },
      done: { note: 'Era', title: this.word }
    };
    const buttons = { idle: [], writing: [], hidden: ['btnWord', 'btnSwap'], peek: ['btnWord'], asking: ['btnRight', 'btnWord', 'btnGiveUp'], done: [] }[phase];
    if (phase === 'peek' && this.mode === 'sorpresa' && this.beforePeek === 'hidden') buttons.push('btnSwap');
    document.body.dataset.quien = paused ? 'paused' : phase;
    document.getElementById('wordForm').hidden = paused || phase !== 'writing';
    this.setText('#wordLabel', `Escribe quién o qué será ${who}`);
    this.showReto(paused ? { title: 'En pausa' } : views[phase]);
    this.showButtons(paused ? [] : buttons);
    document.getElementById('btnWord').textContent = phase === 'peek' ? 'Tapar palabra' : 'Ver la palabra';
  }
}

QuienSoyGame.PEEK_MS = 5000;
QuienSoyGame.RESULT_MS = 3000;

const tool = new QuienSoyGame();

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  minPlayers: 2,
  rotate: false,
  scoring: 'Quien adivina la suya gana un punto. Los demás contestan a sus preguntas.',
  handoff: ({ player }) => {
    tool.onReset();
    if (tool.mode !== 'propia') return { title: `Adivina Jugador ${player}`, note: 'Los demás verán la palabra' };
    const writer = tool.writer(player);
    return { player: writer, title: `Escribe Jugador ${writer}`, note: `Pasadle la pantalla. Jugador ${player} no puede mirar` };
  },
  onTurn: ({ player }) => tool.newTurn(player)
});

tool.connect(mesa, [{ key: 'modo', selector: '#modeSelect' }, { key: 'tiempo', selector: '#timeSelect' }]);
