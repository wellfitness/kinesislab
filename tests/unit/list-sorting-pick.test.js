import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CODE = readFileSync(resolve(ROOT, 'src/herramientas/vanilla/tools/list-sorting/list-sorting.js'), 'utf-8');

function cargar() {
  document.body.innerHTML = '';
  return new Function(CODE + '; return { ListSortingData, ListSortingTool };')();
}

describe('¿Iban en Orden? — elección de elementos', () => {
  it('nunca junta dos elementos de tamaño parecido', () => {
    const { ListSortingTool } = cargar();
    const tool = new ListSortingTool();
    for (const topic of ['animals', 'home']) {
      tool.topic = topic;
      for (const count of [3, 4]) {
        for (let i = 0; i < 400; i++) {
          const sizes = tool.pickItems(count).map(x => x.size).sort((a, b) => a - b);
          expect(sizes).toHaveLength(count);
          for (let k = 1; k < sizes.length; k++) {
            expect(sizes[k] - sizes[k - 1]).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });

  it('todos los elementos llegan a salir', () => {
    const { ListSortingTool, ListSortingData } = cargar();
    const tool = new ListSortingTool();
    const vistos = new Set();
    for (let i = 0; i < 1500; i++) tool.pickItems(3).forEach(x => vistos.add(x.name));
    expect(vistos.size).toBe(ListSortingData.ANIMALS.length);
  });

  it('respeta el orden real de los tamaños que antes estaban al revés', () => {
    const { ListSortingData } = cargar();
    const animales = ListSortingData.ANIMALS.map(x => x.name);
    expect(animales.indexOf('VACA')).toBeLessThan(animales.indexOf('CABALLO'));
    const casa = ListSortingData.HOME_ITEMS.map(x => x.name);
    expect(casa).not.toContain('AUTOBÚS');
  });
});
