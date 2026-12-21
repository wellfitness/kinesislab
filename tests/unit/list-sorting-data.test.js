import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const CODE = readFileSync(resolve(ROOT, 'src/herramientas/vanilla/tools/list-sorting/list-sorting.js'), 'utf-8');

function loadData() {
  delete window.ListSortingData;
  new Function(CODE)();
  return window.ListSortingData;
}

describe('ListSortingData', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('expone ANIMALS y HOME_ITEMS con al menos 16 elementos cada uno', () => {
    const data = loadData();
    expect(Array.isArray(data.ANIMALS)).toBe(true);
    expect(Array.isArray(data.HOME_ITEMS)).toBe(true);
    expect(data.ANIMALS.length).toBeGreaterThanOrEqual(16);
    expect(data.HOME_ITEMS.length).toBeGreaterThanOrEqual(16);
  });

  it('tiene nombres únicos en mayúsculas y tamaños estrictamente crecientes', () => {
    const data = loadData();
    for (const key of ['ANIMALS', 'HOME_ITEMS']) {
      const list = data[key];
      const names = new Set();
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        expect(typeof item.name).toBe('string');
        expect(item.name.length).toBeGreaterThan(0);
        expect(item.name).toBe(item.name.toUpperCase());
        expect(names.has(item.name)).toBe(false);
        names.add(item.name);
        expect(typeof item.size).toBe('number');
        if (i > 0) {
          expect(item.size).toBeGreaterThan(list[i - 1].size);
        }
      }
    }
  });

  it('no contiene ambigüedades como COL mayor que SANDÍA en HOME_ITEMS', () => {
    const data = loadData();
    const names = data.HOME_ITEMS.map(item => item.name);
    expect(names).not.toContain('COL');
    expect(names).not.toContain('SANDÍA');
  });
});
