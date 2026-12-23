import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src/herramientas/vanilla/tools');
const cargar = ruta => new Function(readFileSync(resolve(TOOLS, ruta), 'utf-8'))();

describe('¿Cuántos Hay? · rondas', () => {
  let rondas;
  beforeAll(() => {
    cargar('cuantos-hay/rondas.js');
    rondas = Array.from({ length: 1000 }, () => window.CuantosHay.buildRound());
  });

  it('pone entre 6 y 15 dibujos y usa todo ese margen', () => {
    const totales = rondas.map(r => r.items.length);
    expect(Math.min(...totales)).toBe(6);
    expect(Math.max(...totales)).toBe(15);
  });

  it('el dibujo buscado sale al menos 2 veces y siempre hay otros que despistan', () => {
    for (const r of rondas) {
      const buscados = r.items.filter(i => i.icon === r.target.icon).length;
      expect(buscados).toBe(r.answer);
      expect(buscados).toBeGreaterThanOrEqual(2);
      expect(r.items.length - buscados).toBeGreaterThanOrEqual(2);
    }
  });

  it('da 4 respuestas distintas, ordenadas, y la buena está una sola vez', () => {
    for (const r of rondas) {
      expect(r.options).toHaveLength(4);
      expect(new Set(r.options).size).toBe(4);
      expect(r.options).toEqual([...r.options].sort((a, b) => a - b));
      expect(r.options.filter(o => o === r.answer)).toHaveLength(1);
      expect(Math.min(...r.options)).toBeGreaterThanOrEqual(1);
    }
  });

  it('la buena no está siempre en el mismo sitio', () => {
    expect(new Set(rondas.map(r => r.options.indexOf(r.answer))).size).toBe(4);
  });
});

describe('Clava el Tiempo · quién gana', () => {
  let C;
  beforeAll(() => { cargar('clava-el-tiempo/puntuacion.js'); C = window.ClavaElTiempo; });
  const ciego = (...ms) => C.winners(ms.map((m, i) => ({ player: i + 1, distance: C.blindDistance(m) })));
  const zona = { start: 70, end: 84 };
  const freno = (...pos) => C.winners(pos.map((p, i) => ({ player: i + 1, distance: C.brakeDistance(p, zona) })));

  it('9,8 segundos gana a 10,3', () => {
    expect(ciego(10300, 9800)).toEqual([2]);
  });

  it('un empate exacto puntúa a los dos, también por arriba y por abajo', () => {
    expect(ciego(9800, 10200, 10900)).toEqual([1, 2]);
  });

  it('dos tiempos que se leen igual empatan', () => {
    expect(ciego(9801, 9804)).toEqual([1, 2]);
  });

  it('quien no llega a parar no puntúa', () => {
    expect(ciego(null, 14000)).toEqual([2]);
    expect(ciego(null, null)).toEqual([]);
  });

  it('en el freno gana el más cercano al centro y pasarse de la zona da cero', () => {
    expect(freno(72, 78, 85)).toEqual([2]);
    expect(freno(40, 84.1)).toEqual([1]);
    expect(freno(84.1, 99, null)).toEqual([]);
  });

  it('el final de la zona todavía vale', () => {
    expect(freno(84, 60)).toEqual([1]);
  });

  it('la zona verde siempre cabe en la barra y deja sitio para pasarse', () => {
    for (let i = 0; i < 500; i++) {
      const { zone, durationMs } = C.brakeRound();
      expect(zone.start).toBeGreaterThan(40);
      expect(zone.end).toBeLessThan(97);
      expect(durationMs).toBeGreaterThanOrEqual(2200);
    }
  });
});

describe('Sin Vocales · pistas y lista', () => {
  let S;
  beforeAll(() => { cargar('sin-vocales/frases.js'); S = window.SinVocales; });
  const todas = () => Object.values(S.PHRASES).flat();

  it('quita las vocales y conserva el resto', () => {
    expect(S.strip('Perro caliente')).toBe('PRR CLNT');
    expect(S.strip('Pingüino')).toBe('PNGN');
    expect(S.strip('Mañana será otro día')).toBe('MÑN SR TR D');
  });

  it('una palabra hecha solo de vocales no deja un hueco doble', () => {
    expect(S.strip('Poco a poco')).toBe('PC PC');
  });

  it('hay al menos 120 expresiones y ninguna repetida', () => {
    expect(todas().length).toBeGreaterThanOrEqual(120);
    expect(new Set(todas().map(f => f.toLowerCase())).size).toBe(todas().length);
  });

  it('no hay dos soluciones con la misma pista', () => {
    const pistas = todas().map(S.strip);
    expect(pistas.filter((p, i) => pistas.indexOf(p) !== i)).toEqual([]);
  });

  it('cada pista tiene letras suficientes y cada solución cabe en pantalla', () => {
    for (const f of todas()) {
      expect(S.strip(f).replace(/ /g, '').length, f).toBeGreaterThanOrEqual(4);
      expect(f.length, f).toBeLessThanOrEqual(36);
    }
  });
});
