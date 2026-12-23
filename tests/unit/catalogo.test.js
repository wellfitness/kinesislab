import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VANILLA = 'src/herramientas/vanilla';
const leer = ruta => readFileSync(resolve(RAIZ, ruta), 'utf8');
const ids = (texto, patron) => [...texto.matchAll(patron)].map(m => m[1]);

const RETIRADOS = {
  search: 'cuantos-hay',
  trace: 'dibuja',
  fluency: 'bomba',
  'mini-coreografia': 'director-orquesta',
  'manos-compas': 'director-orquesta'
};
const carpetas = readdirSync(resolve(RAIZ, VANILLA, 'tools')).sort();
const juegos = carpetas.filter(c => !(c in RETIRADOS));

describe('Catálogo', () => {
  it('tiene 24 juegos y el menú enlaza cada uno una sola vez', () => {
    expect(juegos).toHaveLength(24);
    expect(ids(leer(`${VANILLA}/dashboard.html`), /tools\/([\w-]+)\/index\.html/g).sort()).toEqual(juegos);
  });

  it('el mapa del sitio y el ranking conocen todos los juegos', () => {
    expect(ids(leer('sitemap.xml'), /tools\/([\w-]+)\/index\.html/g).sort()).toEqual(juegos);
    const nombres = ids(leer(`${VANILLA}/ranking.html`).split('const TOOL_NAMES')[1].split('};')[0], /'([\w-]+)':/g);
    expect(nombres).toEqual(expect.arrayContaining(carpetas));
  });

  it('la copia sin conexión guarda todo lo que carga cada juego', () => {
    const guardados = ids(leer('sw.js').split('];')[0], /'\.\/([^']+)'/g);
    guardados.forEach(ruta => expect(existsSync(resolve(RAIZ, ruta)), ruta).toBe(true));
    for (const juego of juegos) {
      const carpeta = `${VANILLA}/tools/${juego}`;
      const pide = ids(leer(`${carpeta}/index.html`), /(?:src|href)="([^":?#]+\.(?:js|css))[?"]/g)
        .map(ruta => resolve('/', carpeta, ruta).replace(resolve('/'), '').replaceAll('\\', '/'));
      expect(guardados, juego).toEqual(expect.arrayContaining([`${carpeta}/index.html`, ...pide]));
    }
    expect(guardados.filter(r => Object.keys(RETIRADOS).some(j => r.includes(`/tools/${j}/`)))).toEqual([]);
  });

  it('los retirados solo llevan a su sustituto', () => {
    for (const [viejo, nuevo] of Object.entries(RETIRADOS)) {
      expect(readdirSync(resolve(RAIZ, VANILLA, 'tools', viejo)), viejo).toEqual(['index.html']);
      expect(leer(`${VANILLA}/tools/${viejo}/index.html`)).toContain(`url=../${nuevo}/index.html`);
    }
  });

  it('todas las páginas dicen el mismo número de juegos', () => {
    for (const ruta of ['index.html', 'manifest.json', 'README.md', `${VANILLA}/dashboard.html`, `${VANILLA}/acerca.html`]) {
      const cifras = ids(leer(ruta), /(\d+) juegos/g);
      expect(cifras.length, ruta).toBeGreaterThan(0);
      expect(new Set(cifras), ruta).toEqual(new Set(['24']));
    }
  });
});
