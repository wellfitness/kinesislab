class DibujaGame extends LudovitaJuego {
  constructor() {
    super({ id: 'dibuja', name: 'Dibuja y Adivina' });
    this.phase = 'idle'; // idle | hidden | peek | drawing | who | done
    this.deck = new LudovitaMesa.Deck(Dibuja.WORDS);
    this.drawing = new Dibuja.Drawing();
    this.color = DibujaGame.COLORS[0];
    this.width = DibujaGame.WIDTHS[0];
    this.pointer = null;
    this.canvas = document.getElementById('paper');
    this.ctx = this.canvas.getContext('2d');
    this.bindCanvas();
  }

  // La cuenta sigue parada mientras se dice quién lo ha acertado.
  get frozen() { return this.phase === 'who'; }

  onReset() {
    this.word = '';
    this.wordVisible = false;
    this.pointer = null;
    this.drawing.clear();
    this.setPhase('idle');
  }

  onPause() {
    this.pointer = null;
    this.wordVisible = false;
    this.cancelLater();
    this.setPhase(this.phase === 'peek' ? 'hidden' : this.phase);
  }

  onResume() { this.setPhase(this.phase); }

  newTurn() {
    this.drawing.clear();
    this.seen = false;
    this.wordVisible = false;
    this.word = this.deck.draw();
    this.setPhase('hidden');
  }

  swap() {
    if (!this.isPlaying || !['hidden', 'peek'].includes(this.phase)) return;
    this.cancelLater();
    this.newTurn();
  }

  // Dibujando solo cambia la palabra. Ni el dibujo ni el reloj se enteran.
  toggleWord() {
    if (!this.isPlaying) return;
    if (this.phase === 'hidden') {
      this.seen = true;
      this.setPhase('peek');
      this.later(() => this.setPhase('hidden'), DibujaGame.PEEK_MS);
    } else if (this.phase === 'peek') {
      this.cancelLater();
      this.setPhase('hidden');
    } else if (this.phase === 'drawing') {
      this.cancelLater();
      this.wordVisible = !this.wordVisible;
      if (this.wordVisible) this.later(() => { this.wordVisible = false; this.render(); }, DibujaGame.PEEK_MS);
      this.render();
    }
  }

  startDrawing() {
    if (!this.isPlaying || !this.seen || !['hidden', 'peek'].includes(this.phase)) return;
    this.cancelLater();
    this.setPhase('drawing');
    this.startCountdown(DibujaGame.DRAW_MS, () => this.resolveTurn(0));
  }

  solved() {
    if (!this.isPlaying || this.phase !== 'drawing') return;
    if (this.mesa.players === 2) {
      this.resolveTurn(1);
      return;
    }
    this.countdown.pause();
    this.cancelLater();
    this.wordVisible = false;
    this.setPhase('who');
  }

  notSolved() {
    if (!this.isPlaying || this.phase !== 'who') return;
    this.setPhase('drawing');
    this.countdown.resume();
  }

  chooseGuesser(player) {
    if (this.isPlaying && this.phase === 'who') this.resolveTurn(1, player);
  }

  // Con dos jugadores cada uno es un equipo y adivinan los suyos, así que solo
  // suma quien dibuja, igual que en Mímica.
  resolveTurn(points, guesser = null) {
    this.cancelLater();
    this.stopCountdown();
    this.tone(points ? 760 : 260, 0.4);
    this.setPhase('done');
    this.mesa.resolve(points, 'Se acabó el tiempo', DibujaGame.RESULT_MS, guesser);
  }

  // ---------- Papel ----------
  bindCanvas() {
    const at = ev => {
      const box = this.canvas.getBoundingClientRect();
      const flipped = document.getElementById('stimulusContainer').hasAttribute('data-mesa-flip');
      const x = flipped ? box.right - ev.clientX : ev.clientX - box.left;
      const y = flipped ? box.bottom - ev.clientY : ev.clientY - box.top;
      const clamp = (n, max) => Math.min(max, Math.max(0, n));
      return this.view().toPaper([clamp(x, box.width), clamp(y, box.height)]);
    };
    let early = false;
    this.canvas.addEventListener('pointerdown', ev => {
      if (this.pointer !== null || !this.isPlaying || this.phase !== 'drawing') return;
      this.pointer = ev.pointerId;
      early = this.mesa.guarded;
      try { this.canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      this.drawing.begin({ color: this.color, width: this.width }, at(ev));
      this.paint();
    });
    this.canvas.addEventListener('pointermove', ev => {
      if (ev.pointerId !== this.pointer) return;
      this.drawing.extend(at(ev));
      this.paint();
    });
    const release = ev => {
      if (ev.pointerId !== this.pointer) return;
      this.pointer = null;
      // Recién tocado Dibujar, un toque sin arrastrar es un doble toque.
      if (!early || this.drawing.lastReach() > DibujaGame.TAP_REACH) return;
      this.drawing.undo();
      this.paint();
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
    new ResizeObserver(() => this.paint()).observe(this.canvas);
  }

  view() { return this.drawing.view(this.canvas.clientWidth, this.canvas.clientHeight); }

  paint() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const { ctx } = this;
    const view = this.view();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    this.drawing.strokes.forEach(({ color, width, points }) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * view.scale;
      ctx.beginPath();
      points.map(view.toScreen).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (points.length === 1) ctx.lineTo(...view.toScreen(points[0]));
      ctx.stroke();
    });
  }

  undo() {
    if (!this.isPlaying || this.phase !== 'drawing') return;
    this.pointer = null;
    this.drawing.undo();
    this.paint();
  }

  clearPaper() {
    if (!this.isPlaying || this.phase !== 'drawing') return;
    this.pointer = null;
    this.drawing.clear();
    this.paint();
  }

  setColor(index) {
    this.color = DibujaGame.COLORS[index];
    this.renderTools();
  }

  setWidth(index) {
    this.width = DibujaGame.WIDTHS[index];
    this.renderTools();
  }

  renderTools() {
    document.querySelectorAll('[data-color]').forEach(btn => btn.setAttribute('aria-pressed', String(DibujaGame.COLORS[btn.dataset.color] === this.color)));
    document.querySelectorAll('[data-width]').forEach(btn => btn.setAttribute('aria-pressed', String(DibujaGame.WIDTHS[btn.dataset.width] === this.width)));
  }

  // ---------- Pantalla ----------
  setPhase(phase) {
    this.phase = phase;
    this.render();
  }

  render() {
    const { phase } = this;
    const paused = this.sessionActive && !this.isPlaying;
    document.body.dataset.draw = paused ? 'paused' : phase;
    const views = {
      idle: { title: 'Un minuto para dibujar', detail: 'Sin letras, sin números y sin hablar' },
      hidden: this.seen
        ? { title: 'Palabra guardada', detail: 'El minuto empieza cuando toques Dibujar' }
        : { title: 'Tu palabra es secreta', detail: 'Que nadie mire mientras la lees' },
      peek: { title: this.word, detail: 'Se tapa sola a los 5 segundos' },
      drawing: { note: this.wordVisible ? this.word : '¿Qué está dibujando?' },
      who: { note: '¿Quién lo ha acertado?' },
      done: { note: `Era «${this.word}»` }
    };
    const buttons = {
      idle: [], hidden: this.seen ? ['btnDraw', 'btnWord', 'btnSwap'] : ['btnWord', 'btnSwap'],
      peek: ['btnDraw', 'btnWord', 'btnSwap'], drawing: ['btnSolved', 'btnWord'], who: ['btnBack'], done: []
    }[phase];
    this.showReto(paused ? { title: 'En pausa' } : views[phase]);
    this.showButtons(paused ? [] : buttons);
    document.querySelectorAll('[data-player]').forEach(btn => {
      const player = Number(btn.dataset.player);
      btn.hidden = paused || phase !== 'who' || player > this.mesa.players || player === this.mesa.match.current;
    });
    document.getElementById('btnWord').textContent = phase === 'peek' || this.wordVisible ? 'Tapar palabra' : 'Ver palabra';
    this.renderTools();
    this.paint();
  }
}

DibujaGame.COLORS = ['#111827', '#088b96', '#e11d48'];
DibujaGame.WIDTHS = [0.014, 0.045];
DibujaGame.TAP_REACH = 0.02;
DibujaGame.PEEK_MS = 5000;
DibujaGame.DRAW_MS = 60000;
DibujaGame.RESULT_MS = 3000;

const tool = new DibujaGame();

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  minPlayers: 2,
  scoring: 'Cuando se acierta, suman un punto quien dibujaba y quien lo ha adivinado. Con 2 jugadores cada uno es un equipo, adivinan los suyos y solo suma el equipo que dibuja.',
  handoff: ({ player }) => ({ title: `Dibuja Jugador ${player}`, note: 'Los demás, sin mirar hasta que empiece' }),
  onTurn: () => tool.newTurn()
});

tool.connect(mesa, []);
