import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const FILE = resolve(ROOT, 'src/herramientas/vanilla/tools/ojo-lince/ojo-lince.js');

function loadCore() {
  const code = readFileSync(FILE, 'utf-8');
  delete window.OjoLinceCore;
  new Function(code)();
  return window.OjoLinceCore;
}

describe('OjoLinceCore.generateLincePair', () => {
  it('genera tarjetas de tamaño exacto, sin duplicados y con exactamente 1 coincidencia igual a matchId', () => {
    const core = loadCore();
    const pool = core.POOL;
    expect(Array.isArray(pool)).toBe(true);
    expect(pool.length).toBeGreaterThanOrEqual(32);

    for (const size of [6, 8, 10]) {
      for (let i = 0; i < 200; i++) {
        const pair = core.generateLincePair(pool, size);
        expect(pair.cardA).toHaveLength(size);
        expect(pair.cardB).toHaveLength(size);

        const idsA = pair.cardA.map(item => item.id);
        const idsB = pair.cardB.map(item => item.id);

        expect(new Set(idsA).size).toBe(size);
        expect(new Set(idsB).size).toBe(size);

        const intersection = idsA.filter(id => idsB.includes(id));
        expect(intersection).toHaveLength(1);
        expect(intersection[0]).toBe(pair.matchId);
      }
    }
  });
});
