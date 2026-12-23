/**
 * LudovitaMesa — lógica de las partidas entre varios, sin pantalla.
 * Match lleva los turnos y los puntos, TurnClock el tiempo de cada turno,
 * firstTap decide quién ha tocado antes y Deck reparte cartas sin repetir.
 * La parte visible está en mesa-ui.js.
 */
const LudovitaMesa = (() => {
  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 4;
  const DEFAULT_TURNS = 5;
  const TICK_MS = 100;

  class Match {
    constructor({ players, turnsPerPlayer } = {}) {
      this.players = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, Math.floor(players) || MIN_PLAYERS));
      this.turnsPerPlayer = turnsPerPlayer > 0 ? Math.floor(turnsPerPlayer) : DEFAULT_TURNS;
      this.scores = new Array(this.players).fill(0);
      this.turns = new Array(this.players).fill(0);
      this.current = 1;
    }

    get round() {
      return Math.min(this.turnsPerPlayer, this.turns[this.current - 1] + 1);
    }

    addPoints(player, points) {
      if (player < 1 || player > this.players) return;
      this.scores[player - 1] = Math.max(0, this.scores[player - 1] + points);
    }

    nextTurn() {
      if (this.isOver()) return;
      this.turns[this.current - 1]++;
      this.current = (this.current % this.players) + 1;
    }

    // Cara a cara todos juegan la misma ronda a la vez.
    nextRound() {
      if (!this.isOver()) this.turns = this.turns.map(t => t + 1);
    }

    isOver() {
      return this.turns.every(t => t >= this.turnsPerPlayer);
    }

    isEven() {
      return this.turns.every(t => t === this.turns[0]);
    }

    ranking() {
      return this.scores
        .map((score, i) => ({ player: i + 1, score }))
        .sort((a, b) => b.score - a.score || a.player - b.player)
        .map((entry, _, all) => ({
          ...entry,
          position: all.findIndex(other => other.score === entry.score) + 1
        }));
    }
  }

  class TurnClock {
    constructor({ limitMs, onTick, onExpire } = {}) {
      this.limitMs = limitMs > 0 ? limitMs : 0;
      this.onTick = onTick || (() => {});
      this.onExpire = onExpire || (() => {});
      this.remainingMs = 0;
      this.timer = null;
      this.endsAt = 0;
    }

    start() {
      this.stop();
      if (!this.limitMs) return;
      this.remainingMs = this.limitMs;
      this.resume();
    }

    resume() {
      if (this.timer || this.remainingMs <= 0) return;
      this.endsAt = performance.now() + this.remainingMs;
      this.onTick(this.remainingMs);
      this.timer = setInterval(() => this.tick(), TICK_MS);
    }

    tick() {
      this.remainingMs = Math.max(0, this.endsAt - performance.now());
      this.onTick(this.remainingMs);
      if (this.remainingMs > 0) return;
      this.stop();
      this.onExpire();
    }

    pause() {
      if (!this.timer) return;
      clearInterval(this.timer);
      this.timer = null;
      this.remainingMs = Math.max(1, this.endsAt - performance.now());
    }

    stop() {
      clearInterval(this.timer);
      this.timer = null;
      this.remainingMs = 0;
    }
  }

  function firstTap() {
    let winner = null;
    const claim = player => {
      if (winner !== null) return false;
      winner = player;
      return true;
    };
    claim.reset = () => { winner = null; };
    return claim;
  }

  class Deck {
    constructor(items) {
      this.items = [...items];
      this.pile = [];
      this.last = undefined;
    }

    draw() {
      if (!this.pile.length) {
        this.pile = [...this.items];
        for (let i = this.pile.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [this.pile[i], this.pile[j]] = [this.pile[j], this.pile[i]];
        }
        // Se reparte desde el final. Al volver a barajar, la última carta
        // vista no puede salir la primera.
        const top = this.pile.length - 1;
        if (top > 0 && this.pile[top] === this.last) {
          [this.pile[0], this.pile[top]] = [this.pile[top], this.pile[0]];
        }
      }
      this.last = this.pile.pop();
      return this.last;
    }
  }

  return { Match, TurnClock, Deck, firstTap };
})();

window.LudovitaMesa = LudovitaMesa;
