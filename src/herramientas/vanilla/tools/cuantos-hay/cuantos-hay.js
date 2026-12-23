class CuantosHayGame extends LudovitaJuego {
  constructor() {
    super({ id: 'cuantos-hay', name: '¿Cuántos Hay?' });
    this.showMs = 3000;
    this.phase = 'idle'; // idle | target | show | answer | reveal
    this.round = null;
  }

  sessionConfig() { return { show: this.showMs }; }

  changeShow(val) {
    const ms = parseInt(val, 10);
    this.showMs = [5000, 3000, 2000].includes(ms) ? ms : 3000;
  }

  onReset() {
    this.phase = 'idle';
    this.round = null;
    this.hits = 0;
    this.rounds = 0;
    this.streak = 0;
    this.clearField();
    this.setSoloChoices(null);
    this.setPrompt('Cuenta el dibujo que toque antes de que se tape');
    this.updateStats();
  }

  onStart() { this.newRound(); }

  // Parar con los dibujos a la vista daría tiempo de sobra para contarlos, así
  // que al volver se reparte otra vez.
  onPause() {
    this.cancelLater();
    if (!['target', 'show'].includes(this.phase)) return;
    this.clearField();
    this.setPrompt('En pausa');
  }

  onResume() {
    if (this.phase !== 'answer') this.newRound();
  }

  newRound() {
    this.phase = 'target';
    this.round = CuantosHay.buildRound();
    this.setChoices(null);
    this.setPrompt('Cuenta este dibujo');
    const icon = this.icon(this.round.target);
    icon.classList.add('hay-target');
    this.field.replaceChildren(icon);
    this.later(() => this.show(), CuantosHayGame.TARGET_MS);
  }

  show() {
    this.phase = 'show';
    this.setPrompt('¿Cuántos hay?');
    this.renderItems();
    this.later(() => this.ask(), this.showMs);
  }

  ask() {
    this.phase = 'answer';
    this.askedAt = performance.now();
    this.clearField();
    const icon = this.icon(this.round.target);
    icon.classList.add('hay-target');
    this.field.append(icon);
    this.setPrompt('¿Cuántos había?');
    this.setChoices(this.round.options);
    this.tone(660);
  }

  answer(value, player = null) {
    if (this.phase !== 'answer' || !this.isPlaying) return;
    const correct = value === this.round.answer;
    if (!this.mesa.match) {
      this.rounds++;
      this.hits += correct ? 1 : 0;
      this.streak = correct ? this.streak + 1 : 0;
      this.recordTrial({ stimulus: this.round.target.icon, rt: Math.round(performance.now() - this.askedAt), correct });
      this.updateStats();
      this.reveal(correct ? '¡Muy bien!' : 'Casi.');
      this.later(() => this.newRound(), CuantosHayGame.REVEAL_MS);
      return;
    }
    if (correct) {
      this.reveal(`Punto para Jugador ${player}.`);
      this.mesa.resolveRound(player, CuantosHayGame.REVEAL_MS);
      return;
    }
    this.mesa.block(player, `Fallo (${value})`);
    if (this.mesa.allOut) {
      this.reveal('Nadie lo ha visto.');
      this.mesa.resolveRound(null, CuantosHayGame.REVEAL_MS);
    }
  }

  reveal(text) {
    this.phase = 'reveal';
    this.setChoices(null);
    this.setPrompt(`${text} Había ${this.round.answer}`);
    this.renderItems();
    this.field.classList.add('is-reveal');
  }

  setChoices(values) {
    if (this.mesa.match) this.mesa.setChoices(values);
    else this.setSoloChoices(values);
  }

  setSoloChoices(values) {
    document.querySelectorAll('#soloChoices .mesa-choice').forEach((btn, i) => {
      btn.textContent = values ? values[i] : '';
      btn.disabled = !values;
    });
  }

  get field() { return document.getElementById('hayField'); }

  clearField() {
    this.field.classList.remove('is-reveal');
    this.field.replaceChildren();
  }

  icon({ icon, color }) {
    const node = document.createElement('span');
    node.className = 'material-symbols-sharp hay-icon';
    node.setAttribute('aria-hidden', 'true');
    node.style.color = color;
    node.textContent = icon;
    return node;
  }

  // Veinte casillas y como mucho quince dibujos, para que no se toquen.
  renderItems() {
    this.clearField();
    if (!this.places || this.phase === 'show') {
      const cells = CuantosHay.shuffle(Array.from({ length: CuantosHayGame.CELLS }, (_, i) => i));
      this.places = this.round.items.map((_, i) => ({
        cell: cells[i],
        x: Math.random() * 24 - 12,
        y: Math.random() * 24 - 12,
        turn: Math.random() * 360
      }));
    }
    this.field.append(...this.round.items.map((item, i) => {
      const { cell, x, y, turn } = this.places[i];
      const node = this.icon(item);
      node.classList.toggle('is-target', item.icon === this.round.target.icon);
      node.style.gridArea = `${Math.floor(cell / 5) + 1} / ${(cell % 5) + 1}`;
      node.style.transform = `translate(${x}%, ${y}%) rotate(${turn}deg)`;
      return node;
    }));
  }

  setPrompt(text) { this.setText('.hay-prompt', text); }

  updateStats() {
    this.setText('#statHits', this.hits);
    this.setText('#statRounds', this.rounds);
    this.setText('#statStreak', this.streak);
  }
}

CuantosHayGame.TARGET_MS = 1800;
CuantosHayGame.REVEAL_MS = 3000;
CuantosHayGame.CELLS = 20;

const tool = new CuantosHayGame();

document.querySelectorAll('#soloChoices .mesa-choice').forEach(btn => {
  KinesisTap.bind(btn, () => { if (btn.textContent) tool.answer(Number(btn.textContent)); });
});

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  race: true,
  choices: true,
  scoring: 'Cada jugador contesta en su esquina. El punto es para quien acierta primero, y quien falla espera a la ronda siguiente.',
  onTurn: () => tool.newRound(),
  onCorner: (player, value) => tool.answer(value, player)
});

tool.connect(mesa, [{ key: 'tiempo', selector: '#showSelect' }]);
