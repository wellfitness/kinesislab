const MODES = {
  categorias: { idle: 'Una categoría y una letra', eachTurn: true },
  encadenados: { idle: 'Cada palabra empieza por la última sílaba de la anterior' },
  rimas: { idle: 'Palabras que rimen, sin repetir' },
  eslabon: { idle: 'Una palabra que una otras dos', eachTurn: true },
  contrarreloj: { idle: 'Todas las ideas que se te ocurran en 30 segundos' }
};

class BombaGame extends LudovitaJuego {
  constructor() {
    super({ id: 'bomba', name: 'La Bomba' });
    this.mode = 'categorias';
    this.phase = 'idle'; // idle | ticking | boom | counting | counted
    this.carrier = null;
    this.ideas = 0;
    this.decks = {
      categories: new LudovitaMesa.Deck(BombaRetos.CATEGORIES),
      encadenados: new LudovitaMesa.Deck(BombaRetos.CHAINS),
      rimas: new LudovitaMesa.Deck(BombaRetos.RHYMES),
      eslabon: new LudovitaMesa.Deck(BombaRetos.LINKS)
    };
  }

  get timed() { return this.mode === 'contrarreloj'; }

  sessionConfig() { return { mode: this.mode }; }

  // Cambiar de modo con la partida en pausa la da por terminada.
  changeMode(val) {
    this.mode = Object.hasOwn(MODES, val) ? val : 'categorias';
    if (this.sessionActive) this.abort();
    else this.onReset();
  }

  onReset() {
    this.phase = 'idle';
    this.carrier = null;
    this.ideas = 0;
    this.total = 0;
    this.topics = 0;
    if (this.mesa) this.mesa.setMinPlayers(this.timed ? 1 : 2);
    this.render();
  }

  onPause() {
    this.cancelLater();
    this.render();
  }

  onResume() {
    if (this.phase === 'ticking') this.tick();
    this.render();
  }

  // ---------- La bomba ----------
  newRound(round) {
    this.carrier = (round - 1) % this.mesa.players + 1;
    this.phase = 'ticking';
    if (this.mode === 'categorias') {
      this.category = this.decks.categories.draw();
      this.letters = new LudovitaMesa.Deck(this.category.letters);
    }
    this.drawPrompt();
    this.mesa.hold(this.carrier);
    this.startCountdown(BombaRetos.fuseMs(), () => this.explode(), { visible: false });
    this.tick();
    this.render();
  }

  drawPrompt() {
    this.prompt = this.mode === 'categorias' ? this.letters.draw() : this.decks[this.mode].draw();
  }

  // Siempre al mismo ritmo, para no dar pistas de cuánto queda.
  tick() {
    this.tone(420, 0.06);
    this.later(() => this.tick(), BombaGame.TICK_MS);
  }

  pass(player) {
    if (this.phase !== 'ticking' || !this.isPlaying || player !== this.carrier) return;
    this.carrier = this.carrier % this.mesa.players + 1;
    if (MODES[this.mode].eachTurn) this.drawPrompt();
    this.mesa.hold(this.carrier);
    this.tone(720, 0.1);
    this.render();
  }

  explode() {
    this.cancelLater();
    this.phase = 'boom';
    this.tone(90, 0.7);
    this.mesa.block(this.carrier, '¡Bum!');
    const safe = Array.from({ length: this.mesa.players }, (_, i) => i + 1).filter(p => p !== this.carrier);
    this.mesa.resolveRound(safe, BombaGame.BOOM_MS);
    this.render();
  }

  // ---------- Contrarreloj ----------
  onStart() { this.newTopic(); }

  newTopic() {
    this.category = this.decks.categories.draw();
    this.ideas = 0;
    this.phase = 'counting';
    this.startCountdown(BombaGame.TOPIC_MS, () => this.endTopic());
    this.render();
  }

  addIdea() {
    if (this.phase !== 'counting' || !this.isPlaying) return;
    this.ideas++;
    this.render();
  }

  endTopic() {
    this.phase = 'counted';
    this.tone(260, 0.5);
    if (this.mesa.match) {
      this.mesa.resolve(this.ideas, 'Esta vez ninguna idea', BombaGame.BOOM_MS);
    } else {
      this.topics++;
      this.total += this.ideas;
      this.recordTrial({ stimulus: this.category.name, correct: this.ideas > 0 });
    }
    this.render();
  }

  // ---------- Pantalla ----------
  view() {
    const who = `Jugador ${this.carrier}`;
    if (this.phase === 'idle') return { title: MODES[this.mode].idle, detail: this.timed ? '' : 'La tablet se queda quieta en la mesa' };
    if (!this.isPlaying) return { title: 'En pausa' };
    if (this.phase === 'counting') return { title: this.category.name, big: String(this.ideas), detail: 'Un toque por cada idea' };
    if (this.phase === 'counted') return { note: this.category.name, big: String(this.ideas), detail: this.ideas === 1 ? 'idea' : 'ideas' };
    if (this.phase === 'boom') {
      return {
        title: '¡Bum!',
        note: `Punto para todos menos ${who}`,
        detail: this.mode === 'categorias' ? `Con la ${this.prompt.letter} valía «${this.prompt.example}»` : ''
      };
    }
    return {
      categorias: () => ({ title: this.category.name, big: this.prompt.letter, detail: `${who}, di algo con esa letra y toca tu esquina` }),
      encadenados: () => ({ note: 'La primera palabra es', title: this.prompt, detail: `${who}, sigue por la última sílaba y toca tu esquina` }),
      rimas: () => ({ note: 'Algo que rime con', title: this.prompt, detail: `${who}, dilo y toca tu esquina` }),
      eslabon: () => ({ note: 'Una palabra que una', title: `${this.prompt[0]} y ${this.prompt[1].toLowerCase()}`, detail: `${who}, dila y toca tu esquina` })
    }[this.mode]();
  }

  render() {
    document.body.dataset.game = this.mode;
    document.body.dataset.bomb = this.phase;
    this.showReto(this.view());
    const live = this.isPlaying;
    const solo = !this.mesa || !this.mesa.active;
    this.showButtons(live && this.phase === 'counting' ? ['btnIdea'] : live && solo && this.phase === 'counted' ? ['btnNext'] : []);
    this.setText('#statIdeas', this.total);
    this.setText('#statTopics', this.topics);
  }
}

BombaGame.TICK_MS = 1000;
BombaGame.BOOM_MS = 3500;
BombaGame.TOPIC_MS = 30000;

const tool = new BombaGame();

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  race: () => !tool.timed,
  scoring: 'Cuando estalla la bomba, puntúan todos menos quien la tiene. En Contrarreloj, cada idea vale un punto.',
  handoff: ({ player }) => (tool.timed ? { title: `Le toca a Jugador ${player}` } : { note: 'Dejad la tablet quieta en la mesa. Solo se tocan las esquinas' }),
  onTurn: ({ round }) => (tool.timed ? tool.newTopic() : tool.newRound(round)),
  onCorner: player => tool.pass(player)
});

mesa.corners.forEach(corner => {
  const icon = document.createElement('span');
  icon.className = 'material-symbols-sharp bomba-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = 'bomb';
  corner.querySelector('.mesa-name').after(icon);
});
KinesisTap.bind(document.getElementById('btnIdea'), () => tool.addIdea());

tool.connect(mesa, [{ key: 'modo', selector: '#modeSelect' }]);
