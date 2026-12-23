/**
 * LudovitaMesaUI — la mesa de las partidas entre varios.
 * Uso: const mesa = LudovitaMesaUI.create({ onTurn, onTimeout, onEnd, onCancel,
 *      onRepeat, onSetup, ... }) y mesa.configControls en KinesisConfig.bind.
 *      thinks     hay que pensar, así que ofrece límite de tiempo por turno
 *      freeTurns  sin relevo ni número de turnos, el juego llama a award y pass
 *      rotate     false si girar el tablero estropea el juego
 *      race       cara a cara, todos a la vez y cada esquina es un botón. El
 *                 juego recibe onCorner(jugador) y llama a hold, block y
 *                 resolveRound. Puede ser una función si solo lo son algunos
 *                 modos
 *      choices    respuestas en cada esquina, cuatro o las que se digan. El juego
 *                 las pone con setChoices y recibe onCorner(jugador, respuesta)
 *      enabled    función que dice si el modo elegido es entre varios
 *      minPlayers 2 si ese modo no se puede jugar en solitario
 *      playersAlways  true si los demás modos también preguntan cuántos sois
 *      handoff    cambia a quién se da el turno y qué se dice en el relevo
 *      soloLabel  nombre de la opción de un solo jugador
 *      scoring    cómo se puntúa, para la ayuda
 * La mesa pone los ajustes, las esquinas con los puntos, el relevo entre
 * turnos, el tiempo y la clasificación. El juego solo pone el reto.
 * Con un jugador no interviene y el juego funciona como siempre.
 */
const LudovitaMesaUI = (() => {
  const WARNING_MS = 3000;
  const RESULT_MS = 1700;
  const GUARD_MS = 350;

  const SELECTS = [
    { id: 'playersSelect', key: 'jugadores', label: 'Jugadores', options: [['1', '1 jugador'], ['2', '2 jugadores'], ['3', '3 jugadores'], ['4', '4 jugadores']], initial: '1' },
    { id: 'turnsSelect', key: 'turnos', label: 'Turnos por jugador', options: [['3', '3 turnos'], ['5', '5 turnos'], ['8', '8 turnos']], initial: '5', group: true, counted: true },
    { id: 'limitSelect', key: 'limite', label: 'Tiempo para responder', options: [['0', 'Sin límite'], ['20', 'Tranquilo (20 s)'], ['10', 'Normal (10 s)'], ['5', 'Rápido (5 s)']], initial: '0', group: true, thinks: true },
    { id: 'seatsSelect', key: 'asientos', label: 'Cómo os sentáis', options: [['enfrente', 'Enfrente'], ['lado', 'Al mismo lado']], initial: 'enfrente', group: true }
  ];

  function helpItems({ race, freeTurns, rotate, scoring }) {
    const intro = [
      'Elige de 2 a 4 jugadores. Si sois más, cada jugador puede ser un equipo.',
      scoring || 'Todos jugáis los mismos turnos y cada acierto vale un punto.'
    ];
    if (race) {
      return [
        ...intro,
        'Deja la pantalla en el centro de la mesa, donde todos lleguéis a vuestra esquina sin levantaros.',
        'Los nombres miran a quien está enfrente. Si os sentáis juntos, elige <strong>Al mismo lado</strong>.',
        'Estas partidas no se guardan en ningún perfil.'
      ];
    }
    return [
      ...intro,
      freeTurns
        ? 'Deja la pantalla en el centro de la mesa. La esquina que se rellena de color es la de quien tiene el turno.'
        : 'Deja la pantalla en el centro de la mesa. Entre turno y turno todo se para hasta que alguien toca <strong>Listo</strong>, así que podéis moverla con calma.',
      rotate
        ? 'La pantalla se gira hacia quien juega. Si os sentáis juntos, elige <strong>Al mismo lado</strong>.'
        : 'El tablero se queda siempre en la misma posición, para que todo siga en su sitio.',
      'Estas partidas no se guardan en ningún perfil.'
    ];
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function joinNames(players) {
    const names = players.map(p => `Jugador ${p}`);
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
  }

  class Table {
    constructor(options) {
      this.options = {
        rotate: true, minPlayers: 1, enabled: () => true,
        onSetup: () => {}, onTimeout: () => {}, onCorner: () => {}, ...options
      };
      this.stage = document.getElementById('stimulusContainer');
      this.match = null;
      this.state = 'idle';
      this.paused = false;
      this.resultTimer = null;
      this.lastResult = '';
      this.holder = null;
      this.winners = [];
      this.out = new Map();
      this.choiceValues = null;
      this.minNow = this.options.minPlayers;
      this.guardUntil = 0;
      this.partial = false;
      this.clock = new LudovitaMesa.TurnClock({});
      this.buildSetup();
      this.buildTable();
      this.buildPodium();
      this.addHelp();
      this.guardStage();
      this.refresh();
    }

    // Al cambiar los botones, el nuevo ocupa el sitio del anterior y un doble
    // toque lo pulsaría sin querer. La escena no atiende toques durante un
    // instante, y el click de un toque descartado se descarta también.
    guard() {
      this.guardUntil = performance.now() + GUARD_MS;
    }

    get guarded() { return performance.now() < this.guardUntil; }

    // Lo marcado con data-mesa-free sí recibe el toque y mira guarded por su cuenta.
    guardStage() {
      let dropped = false;
      const filter = ev => {
        const early = this.guarded && !ev.target.closest('[data-mesa-free]');
        const drop = early || (ev.type === 'click' && dropped);
        dropped = ev.type === 'pointerdown' && early;
        if (!drop) return;
        ev.preventDefault();
        ev.stopPropagation();
      };
      this.stage.addEventListener('pointerdown', filter, true);
      this.stage.addEventListener('click', filter, true);
    }

    // ---------- Construcción ----------
    buildSetup() {
      const setup = el('div', 'mesa-setup');
      setup.dataset.sessionHide = '';
      this.selects = SELECTS.filter(s => (!s.thinks || this.options.thinks) && !(s.counted && this.options.freeTurns));
      this.selects.forEach(s => {
        const select = el('select', 'speed-select');
        select.id = s.id;
        select.setAttribute('aria-label', s.label);
        this.choices(s).forEach(([value, text], i) => {
          const initial = value === s.initial || (i === 0 && s.id === 'playersSelect');
          select.add(new Option(text, value, initial, initial));
        });
        select.addEventListener('change', () => this.onSetupChange());
        const group = el('div', 'control-group');
        const onlyHere = s.id === 'playersSelect' && this.options.minPlayers > 1 && !this.options.playersAlways;
        if (s.group || onlyHere) group.dataset.mesaGroup = '';
        group.append(select);
        setup.append(group);
      });
      document.querySelector('.exec-toolbar').after(setup);
    }

    choices({ id, options }) {
      if (id === 'playersSelect') {
        return options
          .filter(([value]) => Number(value) >= this.options.minPlayers)
          .map(([value, text]) => [value, value === '1' && this.options.soloLabel ? this.options.soloLabel : text]);
      }
      if (id === 'turnsSelect' && this.options.race) return options.map(([value]) => [value, `${value} rondas`]);
      return options;
    }

    buildTable() {
      const { race, choices } = this.options;
      this.root = el('div', `mesa${race ? ' mesa--race' : ''}${choices ? ' mesa--choices' : ''}`);
      this.stage.before(this.root);
      this.corners = [1, 2, 3, 4].map(player => {
        const isButton = Boolean(race) && !choices;
        const corner = el(isButton ? 'button' : 'div', `mesa-corner mesa-corner--${player}`);
        if (isButton) {
          corner.type = 'button';
          KinesisTap.bind(corner, () => this.tapCorner(player));
        }
        corner.append(el('span', 'mesa-name', `Jugador ${player}`), el('strong', 'mesa-score', '0'), el('span', 'mesa-clock'));
        if (choices) corner.append(this.buildChoices(player));
        return corner;
      });
      this.root.append(...this.corners, this.stage);

      this.handoff = el('div', 'mesa-handoff');
      this.handoff.hidden = true;
      this.handoff.setAttribute('role', 'group');
      this.handoff.setAttribute('aria-labelledby', 'mesaTurn');
      this.resultText = el('p', 'mesa-result');
      this.turnText = el('p', 'mesa-turn');
      this.turnText.id = 'mesaTurn';
      this.roundText = el('p', 'mesa-round');
      this.readyBtn = el('button', 'mesa-btn mesa-btn--primary', 'Listo');
      this.readyBtn.type = 'button';
      this.readyBtn.id = 'btnMesaReady';
      this.readyBtn.addEventListener('click', () => this.ready());
      this.handoff.append(this.resultText, this.turnText, this.roundText, this.readyBtn);
      this.stage.append(this.handoff);
    }

    buildChoices(player) {
      const group = el('div', 'mesa-choices');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', `Respuestas de Jugador ${player}`);
      const count = this.options.choices === true ? 4 : this.options.choices;
      group.dataset.count = count;
      for (let i = 0; i < count; i++) {
        const btn = el('button', 'mesa-choice');
        btn.type = 'button';
        KinesisTap.bind(btn, () => {
          if (this.choiceValues) this.tapCorner(player, this.choiceValues[i]);
        });
        group.append(btn);
      }
      return group;
    }

    // null las deja en blanco hasta que se pueda responder.
    setChoices(values) {
      this.choiceValues = values;
      this.refresh();
    }

    buildPodium() {
      this.podium = el('div', 'info-modal-overlay mesa-podium');
      this.podium.id = 'mesaPodium';
      const box = el('div', 'info-modal');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', 'mesaWinner');
      this.winnerText = el('h3', 'mesa-winner');
      this.winnerText.id = 'mesaWinner';
      this.rankingList = el('ol', 'mesa-ranking');
      this.unevenText = el('p', 'mesa-uneven', 'Habéis parado antes de acabar, así que no todos han jugado los mismos turnos.');
      const actions = el('div', 'mesa-podium-actions');
      const repeat = el('button', 'mesa-btn mesa-btn--primary', 'Otra partida');
      repeat.id = 'btnMesaRepeat';
      const close = el('button', 'mesa-btn', 'Cerrar');
      close.id = 'btnMesaClose';
      [repeat, close].forEach(b => { b.type = 'button'; });
      repeat.addEventListener('click', () => { this.closePodium(); this.options.onRepeat(); });
      close.addEventListener('click', () => this.closePodium());
      actions.append(repeat, close);
      box.append(this.winnerText, this.rankingList, this.unevenText, actions);
      this.podium.append(box);
      this.podium.addEventListener('keydown', ev => {
        if (ev.key === 'Escape') this.closePodium();
        if (ev.key === 'Tab') {
          ev.preventDefault();
          (document.activeElement === repeat ? close : repeat).focus();
        }
      });
      this.repeatBtn = repeat;
      document.body.append(this.podium);
    }

    addHelp() {
      const body = document.querySelector('#infoModal .info-modal-body');
      if (!body) return;
      const section = el('div', 'info-section');
      section.innerHTML = '<h4><span class="material-symbols-sharp" aria-hidden="true">groups</span> Entre varios</h4><ul>'
        + helpItems(this.options).map(item => `<li>${item}</li>`).join('') + '</ul>';
      body.append(section);
    }

    // ---------- Ajustes ----------
    get configControls() {
      return this.selects.map(s => ({ key: s.key, selector: `#${s.id}` }));
    }

    value(id) {
      const select = document.getElementById(id);
      return select ? select.value : '';
    }

    get players() { return parseInt(this.value('playersSelect'), 10) || 1; }
    get active() { return this.players > 1 && this.options.enabled(); }
    // En los juegos con modos en los que no todos son cara a cara.
    get race() {
      const { race } = this.options;
      return typeof race === 'function' ? race() : Boolean(race);
    }

    get facing() { return this.value('seatsSelect') === 'enfrente'; }

    isTop(player) {
      return this.facing && (this.players === 2 ? player === 2 : player >= 3);
    }

    // Cambiar los ajustes con la partida en pausa la da por terminada. Si no,
    // quedarían puntos de jugadores que ya no están.
    onSetupChange() {
      this.applyMinPlayers();
      if (this.match) {
        this.stop();
        this.options.onCancel();
      }
      this.refresh();
      this.options.onSetup();
    }

    // Para los juegos en los que solo algún modo se puede jugar a solas.
    setMinPlayers(min) {
      this.minNow = min;
      this.applyMinPlayers();
      this.refresh();
    }

    applyMinPlayers() {
      const select = document.getElementById('playersSelect');
      [...select.options].forEach(option => {
        option.hidden = option.disabled = Number(option.value) < this.minNow;
      });
      if (Number(select.value) < this.minNow) select.value = String(this.minNow);
    }

    // ---------- Partida ----------
    start() {
      this.stop();
      this.match = new LudovitaMesa.Match({
        players: this.players,
        turnsPerPlayer: this.options.freeTurns ? Infinity : parseInt(this.value('turnsSelect'), 10)
      });
      this.clock = new LudovitaMesa.TurnClock({
        limitMs: (parseInt(this.value('limitSelect'), 10) || 0) * 1000,
        onTick: ms => this.renderClock(ms),
        onExpire: () => {
          this.options.onTimeout(this.match.current);
          this.resolve(0, 'Se acabó el tiempo');
        }
      });
      this.lastResult = '';
      this.partial = false;
      if (this.options.freeTurns) {
        this.state = 'playing';
        this.refresh();
      } else {
        this.showHandoff();
      }
    }

    award(points) {
      this.match.addPoints(this.match.current, points);
      this.partial = true;
      this.refresh();
    }

    pass() {
      this.match.nextTurn();
      this.refresh();
    }

    get roundLabel() {
      const { round, turnsPerPlayer } = this.match;
      return round === turnsPerPlayer ? 'Última ronda' : `Ronda ${round} de ${turnsPerPlayer}`;
    }

    showHandoff() {
      const { current, round, turnsPerPlayer } = this.match;
      const custom = this.options.handoff ? this.options.handoff({ player: current, players: this.players, round }) : {};
      if (this.race) {
        this.relay(null, custom.title || 'Cuando queráis', custom.note || `Son ${turnsPerPlayer} rondas`, () => this.startRound());
        return;
      }
      this.winners = [];
      this.out.clear();
      this.relay(
        custom.player || current,
        custom.title || `Le toca a Jugador ${current}`,
        custom.note || this.roundLabel,
        () => this.options.onTurn({ player: current, round })
      );
    }

    // Para todo hasta que alguien toque Listo. Sirve también para pasar la
    // pantalla a otra persona a mitad de turno.
    relay(player, title, note, onReady) {
      this.state = 'handoff';
      this.holder = player;
      this.onReady = onReady;
      this.refresh();
      this.resultText.textContent = this.lastResult;
      this.turnText.textContent = title;
      this.roundText.textContent = note;
      this.lastResult = '';
      this.handoff.hidden = false;
      this.setReadyEnabled(!this.paused);
      this.readyBtn.focus({ preventScroll: true });
    }

    setReadyEnabled(enabled) {
      this.readyBtn.disabled = !enabled;
      this.readyBtn.textContent = enabled ? 'Listo' : 'En pausa';
    }

    ready() {
      if (this.state !== 'handoff' || this.paused) return;
      this.state = 'playing';
      this.handoff.hidden = true;
      this.guard();
      this.onReady();
    }

    // ---------- Cara a cara ----------
    startRound() {
      this.state = 'playing';
      this.holder = null;
      this.winners = [];
      this.out.clear();
      this.refresh();
      this.options.onTurn({ round: this.match.round });
    }

    tapCorner(player, choice) {
      if (this.state !== 'playing' || this.paused || this.out.has(player)) return;
      this.options.onCorner(player, choice);
    }

    hold(player) {
      this.holder = player;
      this.refresh();
    }

    block(player, label) {
      this.out.set(player, label);
      this.refresh();
    }

    unblockAll() {
      this.out.clear();
      this.refresh();
    }

    get allOut() { return this.out.size >= this.players; }

    // winner es un jugador, una lista si hay empate o null si nadie puntúa.
    resolveRound(winner, holdMs = RESULT_MS) {
      if (this.state !== 'playing') return;
      this.state = 'resolved';
      this.winners = [winner || []].flat();
      this.winners.forEach(player => this.match.addPoints(player, 1));
      this.holder = null;
      this.holdMs = holdMs;
      this.refresh();
      this.scheduleNext();
    }

    // La llama el juego cuando ya se puede responder. Tras una pausa sigue
    // con lo que quedaba.
    startClock() {
      if (this.state !== 'playing' || this.paused) return;
      if (this.clock.remainingMs > 0) this.clock.resume();
      else this.clock.start();
    }

    // El turno queda decidido en cuanto se responde. Pausar después no da una
    // segunda oportunidad.
    // partner es quien también suma, como quien adivina en Mímica.
    resolve(points, message, holdMs = RESULT_MS, partner = null) {
      if (this.state !== 'playing') return;
      this.state = 'resolved';
      this.holder = null;
      this.clock.stop();
      const player = this.match.current;
      this.match.addPoints(player, points);
      if (partner) this.match.addPoints(partner, points);
      this.lastResult = points > 0
        ? `${joinNames(partner ? [player, partner] : [player])} ${partner ? 'suman' : 'suma'} ${points === 1 ? '1 punto' : `${points} puntos`}`
        : `${message || 'Esta vez no'}. Jugador ${player} se queda con ${this.match.scores[player - 1]}`;
      this.holdMs = holdMs;
      this.refresh();
      this.scheduleNext();
    }

    // Cierra el turno con un reparto propio, [[jugador, puntos], ...].
    settle(awards, message, holdMs = RESULT_MS) {
      if (this.state !== 'playing') return;
      this.state = 'resolved';
      this.holder = null;
      this.clock.stop();
      awards.forEach(([player, points]) => this.match.addPoints(player, points));
      this.winners = awards.map(([player]) => player);
      this.lastResult = message;
      this.holdMs = holdMs;
      this.refresh();
      this.scheduleNext();
    }

    scheduleNext() {
      clearTimeout(this.resultTimer);
      this.resultTimer = setTimeout(() => {
        this.closeTurn();
        if (this.match.isOver()) this.finish();
        else if (this.race) this.startRound();
        else this.showHandoff();
      }, this.holdMs);
    }

    // Un turno resuelto cuenta como jugado aunque se finalice antes de que
    // acabe de verse el resultado.
    closeTurn() {
      if (this.state !== 'resolved') return;
      this.state = 'idle';
      this.partial = false;
      if (this.race) this.match.nextRound();
      else this.match.nextTurn();
    }

    pause() {
      this.paused = true;
      clearTimeout(this.resultTimer);
      this.clock.pause();
      this.setReadyEnabled(false);
    }

    // Devuelve true si la mesa se encarga de seguir (relevo o resultado) y
    // false si le toca al juego retomar el turno.
    resume() {
      this.paused = false;
      if (this.state === 'handoff') {
        this.setReadyEnabled(true);
        return true;
      }
      if (this.state === 'resolved') {
        this.scheduleNext();
        return true;
      }
      return false;
    }

    finish() {
      const match = this.match;
      if (match) this.closeTurn();
      const uneven = this.partial || Boolean(match && !match.isEven());
      this.stop();
      this.options.onEnd();
      if (match && [...match.turns, ...match.scores].some(n => n > 0)) this.showPodium(match, uneven);
    }

    stop() {
      clearTimeout(this.resultTimer);
      this.clock.stop();
      this.match = null;
      this.state = 'idle';
      this.holder = null;
      this.winners = [];
      this.out.clear();
      this.choiceValues = null;
      this.paused = false;
      this.handoff.hidden = true;
      this.refresh();
    }

    // ---------- Pantalla ----------
    refresh() {
      const on = this.active;
      const current = this.match && (this.holder || (this.race ? null : this.match.current));
      document.body.dataset.mesa = on ? 'on' : 'off';
      this.root.dataset.players = String(this.players);
      // Si la escena no se gira hacia nadie, el texto se repite del revés para quien está enfrente.
      this.root.dataset.facing = String(on && this.facing && (this.race || !this.options.rotate));
      // En un atributo y no en una clase, porque hay juegos que reescriben las clases de la escena.
      this.stage.toggleAttribute('data-mesa-flip', Boolean(on && current && this.options.rotate && !this.race && this.isTop(current)));
      this.corners.forEach((corner, i) => {
        const player = i + 1;
        corner.hidden = !on || player > this.players;
        corner.classList.toggle('is-current', player === current || this.winners.includes(player));
        corner.classList.toggle('is-top', on && this.isTop(player));
        corner.classList.toggle('is-out', this.out.has(player));
        corner.querySelector('.mesa-name').textContent = this.out.get(player) || `Jugador ${player}`;
        corner.querySelector('.mesa-score').textContent = this.match ? this.match.scores[i] : 0;
        corner.querySelectorAll('.mesa-choice').forEach((btn, n) => {
          btn.textContent = this.choiceValues ? this.choiceValues[n] : '';
          btn.disabled = !this.choiceValues || this.out.has(player);
        });
      });
      if (this.state !== 'playing') this.renderClock(0);
    }

    renderClock(ms) {
      this.corners.forEach((corner, i) => {
        const mine = ms > 0 && this.match && this.match.current === i + 1;
        const bar = corner.querySelector('.mesa-clock');
        bar.style.transform = `scaleX(${mine ? ms / this.clock.limitMs : 0})`;
        corner.classList.toggle('is-hurry', Boolean(mine && ms <= WARNING_MS));
      });
    }

    showPodium(match, uneven) {
      const ranking = match.ranking();
      const winners = ranking.filter(r => r.position === 1).map(r => r.player);
      this.winnerText.textContent = winners.length === 1
        ? `¡Gana Jugador ${winners[0]}!`
        : `¡Empate entre ${joinNames(winners)}!`;
      this.rankingList.replaceChildren(...ranking.map(r => {
        const row = el('li', `mesa-rank mesa-rank--${r.player}`);
        row.append(
          el('span', 'mesa-rank-pos', `${r.position}.º`),
          el('span', 'mesa-rank-name', `Jugador ${r.player}`),
          el('strong', '', r.score === 1 ? '1 punto' : `${r.score} puntos`)
        );
        return row;
      }));
      this.unevenText.hidden = this.options.freeTurns || !uneven;
      this.podium.classList.add('active');
      this.repeatBtn.focus();
    }

    closePodium() {
      this.podium.classList.remove('active');
      document.getElementById('btnPlayPause').focus();
    }
  }

  return { create: options => new Table(options) };
})();

window.LudovitaMesaUI = LudovitaMesaUI;
