const formatSeconds = ms => `${(Math.round(ms / 10) / 100).toFixed(2).replace('.', ',')} s`;

class ClavaElTiempoGame extends LudovitaJuego {
  constructor() {
    super({ id: 'clava-el-tiempo', name: 'Clava el Tiempo' });
    this.mode = 'ciego';
    this.phase = 'idle'; // idle | ready | running | reveal
    this.stops = new Map();
    this.frame = null;
  }

  sessionConfig() { return { mode: this.mode }; }

  changeMode(val) {
    this.mode = val === 'freno' ? 'freno' : 'ciego';
    this.abort();
    this.onReset();
  }

  onReset() {
    this.phase = 'idle';
    this.stopFrame();
    this.stops.clear();
    this.tries = 0;
    this.best = null;
    document.body.dataset.game = this.mode;
    this.round = { zone: { start: 65, end: 79 }, durationMs: 3000 };
    this.renderZone();
    this.renderPosition(0);
    this.renderMarks([]);
    this.setMessage(...(this.mode === 'ciego'
      ? ['Para a los 10 segundos', 'Sin reloj a la vista, contando por dentro']
      : ['Frena en la zona verde', 'Cuanto más cerca del centro, mejor']));
    this.setSoloButton('¡Parar!', false);
    this.updateStats();
  }

  onStart() { this.newRound(); }

  // Una cuenta a medias no se puede retomar con justicia. Se repite entera.
  onPause() {
    if (!['ready', 'running'].includes(this.phase)) return;
    this.cancelLater();
    this.stopFrame();
    this.phase = 'ready';
    this.renderPosition(0);
    this.setMessage('En pausa', 'Al volver, la cuenta empieza de cero');
    this.setSoloButton('¡Parar!', false);
  }

  onResume() {
    if (this.phase === 'reveal') return;
    if (this.mesa.match) this.mesa.unblockAll();
    this.newRound();
  }

  newRound() {
    this.phase = 'ready';
    this.stops.clear();
    this.round = ClavaElTiempo.brakeRound();
    this.renderZone();
    this.renderPosition(0);
    this.renderMarks([]);
    this.setMessage('Preparados', this.mode === 'ciego' ? this.say('Para a los 10 segundos', 'Parad a los 10 segundos') : this.say('Frena en la zona verde', 'Frenad en la zona verde'));
    this.setSoloButton('¡Parar!', false);
    this.later(() => this.go(), ClavaElTiempoGame.READY_MS);
  }

  go() {
    this.phase = 'running';
    this.startedAt = performance.now();
    this.tone(880, 0.25);
    this.setMessage('¡Ya!', this.mode === 'ciego' ? this.say('Cuenta por dentro hasta 10', 'Contad por dentro hasta 10') : this.say('Frena antes de que se pase', 'Frenad antes de que se pase'));
    this.setSoloButton('¡Parar!', true);
    if (this.mode === 'freno') this.animate();
    this.later(() => this.endRound(), this.limitMs);
  }

  say(one, many) { return this.mesa.match ? many : one; }

  get limitMs() { return this.mode === 'ciego' ? ClavaElTiempoGame.BLIND_LIMIT_MS : this.round.durationMs; }

  positionAt(elapsed) { return Math.min(100, (elapsed / this.round.durationMs) * 100); }

  animate() {
    this.frame = requestAnimationFrame(() => {
      if (this.phase !== 'running') return;
      this.renderPosition(this.positionAt(performance.now() - this.startedAt));
      this.animate();
    });
  }

  stopFrame() {
    cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  stop(player = 1) {
    if (this.phase !== 'running' || !this.isPlaying || this.stops.has(player)) return;
    this.stops.set(player, performance.now() - this.startedAt);
    if (this.mesa.match) this.mesa.block(player, 'Parado');
    if (!this.mesa.match || this.mesa.allOut) this.endRound();
  }

  endRound() {
    this.cancelLater();
    this.stopFrame();
    this.phase = 'reveal';
    const players = this.mesa.match ? this.mesa.players : 1;
    const results = Array.from({ length: players }, (_, i) => this.resultOf(i + 1));
    const winners = ClavaElTiempo.winners(results);
    if (this.mode === 'freno') {
      this.renderPosition(0);
      this.renderMarks(results);
    }
    if (this.mesa.match) this.showRoundResult(results, winners);
    else this.showSoloResult(results[0]);
  }

  resultOf(player) {
    const elapsed = this.stops.has(player) ? this.stops.get(player) : null;
    if (this.mode === 'ciego') {
      return { player, distance: ClavaElTiempo.blindDistance(elapsed), label: elapsed === null ? 'Sin parar' : formatSeconds(elapsed) };
    }
    const position = elapsed === null ? null : this.positionAt(elapsed);
    const distance = ClavaElTiempo.brakeDistance(position, this.round.zone);
    const inZone = distance !== null && position >= this.round.zone.start;
    return { player, distance, position, inZone, label: distance === null ? 'Se pasa' : inZone ? 'En zona' : 'Corto' };
  }

  showRoundResult(results, winners) {
    results.forEach(r => this.mesa.block(r.player, r.label));
    const names = winners.map(p => `Jugador ${p}`).join(' y ');
    const title = winners.length === 0
      ? 'Esta vez nadie puntúa'
      : winners.length === 1 ? `Punto para ${names}` : 'Empate, puntúan los dos';
    const tied = winners.length > 2 ? `Empate, puntúan ${winners.length}` : title;
    this.setMessage(tied, winners.length > 1 ? names : this.detail(results.find(r => r.player === winners[0])));
    this.mesa.resolveRound(winners, ClavaElTiempoGame.REVEAL_MS);
  }

  showSoloResult(result) {
    this.tries++;
    if (result.distance !== null && (this.best === null || result.distance < this.best)) this.best = result.distance;
    const correct = this.mode === 'ciego' ? result.distance !== null && result.distance <= ClavaElTiempoGame.GOOD_BLIND : Boolean(result.inZone);
    this.recordTrial({ stimulus: this.mode, correct });
    this.setMessage(result.label, this.detail(result));
    this.setSoloButton('Otra vez', true);
    this.updateStats();
  }

  detail(result) {
    if (!result || result.distance === null) return this.mode === 'ciego' ? 'Han pasado 20 segundos' : 'La barra se ha salido de la zona';
    if (result.distance === 0) return '¡Clavado!';
    return this.mode === 'ciego'
      ? `A ${formatSeconds(result.distance * 10)} de los 10`
      : `A un ${(result.distance / 10).toFixed(1).replace('.', ',')} % del centro`;
  }

  handleSoloButton() {
    if (!this.isPlaying) return;
    if (this.phase === 'running') this.stop();
    else if (this.phase === 'reveal') this.newRound();
  }

  setSoloButton(text, enabled) {
    const btn = document.getElementById('btnStop');
    btn.textContent = text;
    btn.disabled = !enabled;
  }

  setMessage(title, detail) {
    this.setText('.clava-title', title);
    this.setText('.clava-detail', detail);
  }

  renderZone() {
    const zone = document.getElementById('clavaZone');
    zone.style.left = `${this.round.zone.start}%`;
    zone.style.width = `${this.round.zone.end - this.round.zone.start}%`;
  }

  renderPosition(position) {
    document.getElementById('clavaFill').style.transform = `scaleX(${position / 100})`;
  }

  renderMarks(results) {
    document.getElementById('clavaMarks').replaceChildren(...results
      .filter(r => r.position !== null && r.position !== undefined)
      .map(r => {
        const mark = document.createElement('span');
        mark.className = `clava-mark clava-mark--${r.player}`;
        mark.style.left = `${r.position}%`;
        mark.textContent = this.mesa.match ? r.player : '';
        return mark;
      }));
  }

  updateStats() {
    this.setText('#statTries', this.tries);
    this.setText('#statBest', this.best === null
      ? '·'
      : this.mode === 'ciego' ? formatSeconds(this.best * 10) : `${(this.best / 10).toFixed(1).replace('.', ',')} %`);
  }
}

ClavaElTiempoGame.READY_MS = 1800;
ClavaElTiempoGame.REVEAL_MS = 4000;
ClavaElTiempoGame.BLIND_LIMIT_MS = 20000;
ClavaElTiempoGame.GOOD_BLIND = 50;

const tool = new ClavaElTiempoGame();

KinesisTap.bind(document.getElementById('btnStop'), () => tool.handleSoloButton());

const mesa = LudovitaMesaUI.create({
  ...tool.mesaHooks,
  race: true,
  scoring: 'Contáis todos a la vez y cada uno para tocando su esquina. El punto es para quien más se acerca, y si hay empate exacto suman todos los que empatan.',
  onTurn: () => tool.newRound(),
  onCorner: player => tool.stop(player)
});

tool.connect(mesa, [{ key: 'modo', selector: '#modeSelect' }]);
