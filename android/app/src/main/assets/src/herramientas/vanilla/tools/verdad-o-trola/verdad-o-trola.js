class TrolaGame extends LudovitaJuego {
  constructor() {
    super({ id: 'verdad-o-trola', name: 'Verdad o Trola' });
    this.phase = 'idle'; // idle | hidden | peek | talking | voting | done
    this.deck = new LudovitaMesa.Deck(VerdadOTrola.TOPICS);
  }

  onReset() {
    this.speaker = null;
    this.votes = new Map();
    this.seen = false;
    this.setPhase('idle');
  }

  onPause() {
    this.cancelLater();
    this.setPhase(this.phase === 'peek' ? 'hidden' : this.phase);
  }

  onResume() { this.setPhase(this.phase); }

  newTurn(player) {
    this.speaker = player;
    this.votes = new Map();
    this.deal();
  }

  deal() {
    this.topic = this.deck.draw();
    this.truth = Math.random() < 0.5;
    this.seen = false;
    this.cancelLater();
    this.setPhase('hidden');
  }

  swap() {
    if (this.isPlaying && ['hidden', 'peek'].includes(this.phase)) this.deal();
  }

  peek() {
    if (!this.isPlaying || this.phase !== 'hidden') return;
    this.seen = true;
    this.setPhase('peek');
    this.later(() => this.setPhase('hidden'), TrolaGame.PEEK_MS);
  }

  talk() {
    if (!this.isPlaying || !this.seen || !['hidden', 'peek'].includes(this.phase)) return;
    this.cancelLater();
    this.setPhase('talking');
    this.startCountdown(TrolaGame.TALK_MS, () => this.openVote());
  }

  openVote() {
    if (!this.isPlaying || this.phase !== 'talking') return;
    this.stopCountdown();
    this.tone(660);
    this.mesa.block(this.speaker, 'No vota');
    this.mesa.setChoices(['Verdad', 'Trola']);
    this.setPhase('voting');
  }

  vote(player, choice) {
    if (this.phase !== 'voting' || player === this.speaker) return;
    this.votes.set(player, choice === 'Verdad');
    this.mesa.block(player, 'Votado');
    if (this.votes.size === this.mesa.players - 1) this.reveal();
  }

  reveal() {
    const awards = VerdadOTrola.awards(this);
    const right = awards.filter(([player]) => player !== this.speaker).map(([player]) => player);
    this.fooled = this.votes.size - right.length;
    [...this.votes.keys()].forEach(player => this.mesa.block(player, right.includes(player) ? 'Acierta' : 'Pica'));
    this.mesa.block(this.speaker, `Jugador ${this.speaker}`);
    this.mesa.setChoices(null);
    this.setPhase('done');
    this.mesa.settle(awards, this.summary, TrolaGame.RESULT_MS);
  }

  get summary() {
    if (!this.fooled) return `Jugador ${this.speaker} no ha engañado a nadie`;
    return `Jugador ${this.speaker} ha engañado a ${this.fooled === 1 ? 'una persona' : `${this.fooled} personas`}`;
  }

  setPhase(phase) {
    this.phase = phase;
    const order = this.truth ? 'Di la verdad' : 'Cuela una trola';
    const view = {
      idle: { title: 'Cuéntalo y que se lo crean', detail: 'Para 3 o 4 jugadores' },
      hidden: { title: this.seen ? 'Guardado' : 'Tu consigna es secreta', detail: this.seen ? 'Cuando lo tengas pensado, empieza a contar' : 'Que nadie mire mientras la lees' },
      peek: { note: this.topic, title: order, detail: 'Se tapa sola a los 5 segundos' },
      talking: { note: `Jugador ${this.speaker} cuenta`, title: this.topic, detail: 'Escuchad bien, que luego se vota' },
      voting: { title: '¿Verdad o trola?', detail: 'Votad cada uno en vuestra esquina' },
      done: { title: this.truth ? 'Era verdad' : 'Era una trola', detail: this.speaker ? this.summary : '' }
    };
    const buttons = {
      idle: [], hidden: this.seen ? ['btnTalk', 'btnSee', 'btnSwap'] : ['btnSee', 'btnSwap'],
      peek: ['btnTalk', 'btnSwap'], talking: ['btnVote'], voting: [], done: []
    };
    const paused = this.sessionActive && !this.isPlaying;
    document.body.dataset.trola = phase;
    this.showReto(paused ? { title: 'En pausa' } : view[phase]);
    this.showButtons(paused ? [] : buttons[phase]);
  }
}

TrolaGame.PEEK_MS = 5000;
TrolaGame.TALK_MS = 20000;
TrolaGame.RESULT_MS = 4000;

const tool = new TrolaGame();

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  minPlayers: 3,
  choices: 2,
  scoring: 'Quien acierta su voto gana un punto, y quien habla gana uno por cada persona engañada.',
  handoff: ({ player }) => ({ title: `Cuenta Jugador ${player}`, note: 'Los demás, sin mirar la pantalla' }),
  onTurn: ({ player }) => tool.newTurn(player),
  onCorner: (player, choice) => tool.vote(player, choice)
});

tool.connect(mesa, []);
