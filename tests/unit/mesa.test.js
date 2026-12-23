import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = resolve(ROOT, 'assets/js/mesa.js');

let Mesa;
beforeEach(() => {
  delete window.LudovitaMesa;
  if (existsSync(FILE)) new Function(readFileSync(FILE, 'utf-8'))();
  Mesa = window.LudovitaMesa;
});

describe('Match · turnos y puntos', () => {
  it('reparte los mismos turnos y acaba al completarlos', () => {
    const m = new Mesa.Match({ players: 3, turnsPerPlayer: 2 });
    const orden = [];
    while (!m.isOver()) {
      orden.push([m.current, m.round]);
      m.nextTurn();
    }
    expect(orden).toEqual([[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2]]);
    expect(m.turns).toEqual([2, 2, 2]);
  });

  it('no avanza después de acabar', () => {
    const m = new Mesa.Match({ players: 2, turnsPerPlayer: 1 });
    for (let i = 0; i < 5; i++) m.nextTurn();
    expect(m.turns).toEqual([1, 1]);
  });

  it('los puntos nunca bajan de cero', () => {
    const m = new Mesa.Match({ players: 2, turnsPerPlayer: 5 });
    m.addPoints(1, -1);
    m.addPoints(2, 3);
    m.addPoints(2, -1);
    expect(m.scores).toEqual([0, 2]);
  });

  it('los empates comparten posición', () => {
    const m = new Mesa.Match({ players: 3, turnsPerPlayer: 5 });
    m.addPoints(1, 3);
    m.addPoints(2, 5);
    m.addPoints(3, 5);
    expect(m.ranking()).toEqual([
      { player: 2, score: 5, position: 1 },
      { player: 3, score: 5, position: 1 },
      { player: 1, score: 3, position: 3 }
    ]);
  });

  it('sabe si todos han jugado lo mismo', () => {
    const m = new Mesa.Match({ players: 2, turnsPerPlayer: 5 });
    expect(m.isEven()).toBe(true);
    m.nextTurn();
    expect(m.isEven()).toBe(false);
    m.nextTurn();
    expect(m.isEven()).toBe(true);
  });

  it('ajusta valores fuera de rango', () => {
    const m = new Mesa.Match({ players: 9, turnsPerPlayer: 0 });
    expect(m.players).toBe(4);
    expect(m.turnsPerPlayer).toBe(5);
  });
});

describe('Match cara a cara', () => {
  it('cada ronda cuenta para todos y la partida acaba en la última', () => {
    const m = new LudovitaMesa.Match({ players: 3, turnsPerPlayer: 2 });
    expect(m.round).toBe(1);
    m.nextRound();
    expect(m.round).toBe(2);
    expect(m.isOver()).toBe(false);
    m.nextRound();
    m.nextRound();
    expect(m.turns).toEqual([2, 2, 2]);
    expect(m.isOver()).toBe(true);
    expect(m.isEven()).toBe(true);
  });
});

describe('TurnClock · tiempo del turno', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] }));
  afterEach(() => vi.useRealTimers());

  it('la pausa congela lo que queda', () => {
    const onExpire = vi.fn();
    const c = new Mesa.TurnClock({ limitMs: 10000, onExpire });
    c.start();
    vi.advanceTimersByTime(4000);
    c.pause();
    vi.advanceTimersByTime(60000);
    expect(onExpire).not.toHaveBeenCalled();
    c.resume();
    vi.advanceTimersByTime(5900);
    expect(onExpire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('parado no caduca ni se puede reanudar', () => {
    const onExpire = vi.fn();
    const c = new Mesa.TurnClock({ limitMs: 5000, onExpire });
    c.start();
    c.stop();
    c.resume();
    vi.advanceTimersByTime(20000);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('sin límite no caduca nunca', () => {
    const onExpire = vi.fn();
    const c = new Mesa.TurnClock({ limitMs: 0, onExpire });
    c.start();
    vi.advanceTimersByTime(3600000);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('avisa de lo que queda', () => {
    const vistos = [];
    const c = new Mesa.TurnClock({ limitMs: 5000, onTick: ms => vistos.push(ms) });
    c.start();
    vi.advanceTimersByTime(2500);
    expect(vistos[0]).toBe(5000);
    expect(vistos.at(-1)).toBeGreaterThan(2300);
    expect(vistos.at(-1)).toBeLessThanOrEqual(2600);
  });
});

describe('firstTap y Deck', () => {
  it('solo cuenta el primero que toca', () => {
    const t = Mesa.firstTap();
    expect([t(3), t(1), t(3)]).toEqual([true, false, false]);
    t.reset();
    expect(t(1)).toBe(true);
  });

  it('la baraja no repite hasta agotarse ni encadena la misma carta', () => {
    for (let k = 0; k < 50; k++) {
      const d = new Mesa.Deck([1, 2, 3, 4, 5]);
      const a = Array.from({ length: 5 }, () => d.draw());
      const siguiente = d.draw();
      expect(new Set(a).size).toBe(5);
      expect(siguiente).not.toBe(a[4]);
    }
  });
});
