import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src/herramientas/vanilla/tools');
const cargar = ruta => new Function(readFileSync(resolve(TOOLS, ruta), 'utf-8'))();
const plano = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sinRepetir = lista => expect(new Set(lista.map(plano)).size).toBe(lista.length);

describe('La Bomba · retos', () => {
  let R;
  beforeAll(() => { cargar('bomba/retos.js'); R = window.BombaRetos; });

  it('la mecha dura entre 20 y 45 segundos', () => {
    expect(R.fuseMs(() => 0)).toBe(20000);
    expect(R.fuseMs(() => 0.999999)).toBe(45000);
    for (let i = 0; i < 500; i++) {
      expect(R.fuseMs()).toBeGreaterThanOrEqual(20000);
      expect(R.fuseMs()).toBeLessThanOrEqual(45000);
    }
  });

  it('hay contenido de sobra y nada está repetido', () => {
    expect(R.CATEGORIES.length).toBeGreaterThanOrEqual(80);
    expect(R.CHAINS.length).toBeGreaterThanOrEqual(40);
    expect(R.RHYMES.length).toBeGreaterThanOrEqual(60);
    expect(R.LINKS.length).toBeGreaterThanOrEqual(40);
    sinRepetir(R.CATEGORIES.map(c => c.name));
    sinRepetir(R.CHAINS);
    sinRepetir(R.RHYMES);
    sinRepetir(R.LINKS.map(l => l.join()));
  });

  it('cada letra de una categoría tiene al menos una respuesta posible', () => {
    for (const c of R.CATEGORIES) {
      expect(c.letters.length, c.name).toBeGreaterThanOrEqual(5);
      expect(new Set(c.letters.map(l => l.letter)).size, c.name).toBe(c.letters.length);
      for (const { letter, example } of c.letters) {
        expect(letter).toMatch(/^[A-ZÑ]$/);
        expect(plano(example)[0], `${c.name} ${example}`).toBe(plano(letter));
      }
    }
  });
});

describe('Verdad o Trola · votos', () => {
  let V;
  beforeAll(() => { cargar('verdad-o-trola/consignas.js'); V = window.VerdadOTrola; });

  it('puntúa quien acierta y quien habla suma uno por cada persona engañada', () => {
    const votos = new Map([[1, true], [3, false], [4, false]]);
    expect(V.awards({ speaker: 2, truth: true, votes: votos })).toEqual([[1, 1], [2, 2]]);
    expect(V.awards({ speaker: 2, truth: false, votes: votos })).toEqual([[3, 1], [4, 1], [2, 1]]);
  });

  it('si no engaña a nadie, quien habla no suma', () => {
    expect(V.awards({ speaker: 1, truth: true, votes: new Map([[2, true], [3, true]]) })).toEqual([[2, 1], [3, 1]]);
  });

  it('hay al menos 60 consignas distintas', () => {
    expect(V.TOPICS.length).toBeGreaterThanOrEqual(60);
    sinRepetir(V.TOPICS);
  });
});

describe('Palabra Prohibida · cartas', () => {
  let cartas;
  beforeAll(() => { cargar('palabra-prohibida/cartas.js'); cartas = window.PalabraProhibida.CARDS; });

  it('hay al menos 120 y ninguna palabra se repite', () => {
    expect(cartas.length).toBeGreaterThanOrEqual(120);
    sinRepetir(cartas.map(c => c.word));
  });

  it('cada carta tiene 3 prohibidas distintas que no llevan dentro la palabra', () => {
    for (const { word, banned } of cartas) {
      expect(banned, word).toHaveLength(3);
      sinRepetir(banned);
      for (const b of banned) {
        expect(plano(b), word).not.toContain(plano(word));
        expect(plano(word), word).not.toContain(plano(b));
      }
    }
  });
});

describe('Dibuja y Adivina · trazos', () => {
  let D;
  let dibujo;
  beforeAll(() => { cargar('dibuja/trazos.js'); cargar('dibuja/palabras.js'); D = window.Dibuja; });
  beforeEach(() => { dibujo = new D.Drawing(); });

  const trazo = (...puntos) => {
    dibujo.begin({ color: '#111827', width: 0.02 }, puntos[0]);
    puntos.slice(1).forEach(p => dibujo.extend(p));
  };

  it('deshacer quita solo el último trazo y borrar los quita todos', () => {
    trazo([0, 0], [0.1, 0.1]);
    trazo([0.2, 0.2]);
    dibujo.undo();
    expect(dibujo.strokes).toHaveLength(1);
    expect(dibujo.strokes[0].points).toEqual([[0, 0], [0.1, 0.1]]);
    trazo([0.3, 0.3]);
    dibujo.clear();
    expect(dibujo.strokes).toEqual([]);
    dibujo.undo();
    expect(dibujo.strokes).toEqual([]);
  });

  it('ir y volver de píxeles a papel deja el punto en su sitio', () => {
    const vista = dibujo.view(360, 500);
    const [x, y] = vista.toScreen(vista.toPaper([12, 480]));
    expect(x).toBeCloseTo(12);
    expect(y).toBeCloseTo(480);
  });

  it('al girar la pantalla el dibujo entero sigue dentro', () => {
    const vertical = dibujo.view(340, 480);
    trazo(vertical.toPaper([0, 0]), vertical.toPaper([340, 480]));
    const horizontal = dibujo.view(700, 200);
    for (const punto of dibujo.strokes[0].points) {
      const [x, y] = horizontal.toScreen(punto);
      expect(x).toBeGreaterThanOrEqual(-0.01);
      expect(x).toBeLessThanOrEqual(700.01);
      expect(y).toBeGreaterThanOrEqual(-0.01);
      expect(y).toBeLessThanOrEqual(200.01);
    }
    const deVuelta = dibujo.view(340, 480).toScreen(dibujo.strokes[0].points[1]);
    expect(deVuelta[0]).toBeCloseTo(340);
    expect(deVuelta[1]).toBeCloseTo(480);
  });

  it('hay al menos 150 palabras para dibujar, sin repetir', () => {
    expect(D.WORDS.length).toBeGreaterThanOrEqual(150);
    sinRepetir(D.WORDS);
  });
});

describe('¿Quién Soy? · palabras', () => {
  let Q;
  beforeAll(() => { cargar('quien-soy/palabras.js'); Q = window.QuienSoy; });

  it('hay al menos 150 entre animales, objetos y oficios, sin repetir', () => {
    const todas = Object.values(Q.WORDS).flat();
    expect(Object.keys(Q.WORDS)).toEqual(['Animal', 'Objeto', 'Oficio']);
    expect(todas.length).toBeGreaterThanOrEqual(150);
    sinRepetir(todas);
  });

  it('limpia lo escrito, rechaza lo vacío y corta a 40 caracteres', () => {
    expect(Q.clean('  Mi   tía  Paca ')).toBe('Mi tía Paca');
    expect(Q.clean('   ')).toBe('');
    expect(Q.clean('a'.repeat(60))).toHaveLength(40);
    expect(Q.clean('👵'.repeat(60))).toBe('👵'.repeat(40));
  });
});
