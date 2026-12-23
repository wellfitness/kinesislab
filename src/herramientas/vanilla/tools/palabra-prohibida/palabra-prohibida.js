class ProhibidaGame extends LudovitaJuego {
  constructor() {
    super({ id: 'palabra-prohibida', name: 'Palabra Prohibida' });
    this.seconds = 60;
    this.phase = 'idle'; // idle | playing | done
    this.deck = new LudovitaMesa.Deck(PalabraProhibida.CARDS);
  }

  // En pausa el cambio vale desde el turno siguiente.
  changeSeconds(val) { this.seconds = val === '30' ? 30 : 60; }

  onReset() {
    this.hits = 0;
    this.fouls = 0;
    this.card = null;
    this.setPhase('idle');
  }

  onPause() { this.setPhase(this.phase); }

  onResume() { this.setPhase(this.phase); }

  newTurn() {
    this.hits = 0;
    this.fouls = 0;
    this.nextCard();
    this.setPhase('playing');
    this.startCountdown(this.seconds * 1000, () => this.endTurn());
  }

  nextCard() {
    this.card = this.deck.draw();
    this.cardAt = performance.now();
  }

  // result es 'hit', 'foul' o 'skip'. Un doble toque sin querer no se come la
  // carta siguiente.
  answer(result) {
    if (!this.isPlaying || this.phase !== 'playing') return;
    if (performance.now() - this.cardAt < ProhibidaGame.GUARD_MS) return;
    if (result === 'hit') {
      this.hits++;
      this.mesa.award(1);
      this.tone(760);
    } else if (result === 'foul') {
      this.fouls++;
      this.mesa.award(-1);
      this.tone(180, 0.3);
    }
    this.nextCard();
    this.setPhase('playing');
  }

  get summary() {
    const words = this.hits === 1 ? '1 palabra acertada' : `${this.hits} palabras acertadas`;
    return this.fouls ? `${words} y ${this.fouls === 1 ? '1 prohibida' : `${this.fouls} prohibidas`}` : words;
  }

  endTurn() {
    this.tone(260, 0.5);
    this.setPhase('done');
    this.mesa.settle([], `Jugador ${this.mesa.match.current}, ${this.summary}`, ProhibidaGame.RESULT_MS);
  }

  setPhase(phase) {
    this.phase = phase;
    const paused = this.sessionActive && !this.isPlaying;
    const playing = phase === 'playing' && !paused;
    if (paused) this.showReto({ title: 'En pausa' });
    else if (playing) this.showReto({ title: this.card.word });
    else if (phase === 'done') this.showReto({ title: '¡Tiempo!', detail: this.summary });
    else this.showReto({ title: 'Que la adivinen sin decir las prohibidas', detail: 'Solo quien explica ve la pantalla' });
    document.getElementById('bannedBox').hidden = !playing;
    document.getElementById('bannedList').replaceChildren(...(playing ? this.card.banned : []).map(word => {
      const item = document.createElement('li');
      item.textContent = word;
      return item;
    }));
    this.showButtons(playing ? ['btnHit', 'btnFoul', 'btnSkip'] : []);
  }
}

ProhibidaGame.GUARD_MS = 350;
ProhibidaGame.RESULT_MS = 2500;

const tool = new ProhibidaGame();

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  minPlayers: 2,
  scoring: 'Cada palabra acertada es un punto para quien la explica o para su equipo. Decir una prohibida resta uno, aunque nadie baja de cero.',
  handoff: ({ player }) => ({ title: `Explica Jugador ${player}`, note: 'Coge la pantalla y ponla donde solo la veas tú. El tiempo empieza al tocar Listo' }),
  onTurn: () => tool.newTurn()
});

tool.connect(mesa, [{ key: 'tiempo', selector: '#timeSelect' }]);
