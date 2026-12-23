import { test, expect } from '@playwright/test';
import { abrir, listo } from './ayudas-mesa.js';

const empezar = async (page, juego, ajustes) => {
  await abrir(page, juego, ajustes);
  await page.click('#btnPlayPause');
  await listo(page);
};
const trazos = page => page.evaluate(() => tool.drawing.strokes.length);
const centro = async (page, selector) => {
  const caja = await page.locator(selector).boundingBox();
  return [caja.x + caja.width / 2, caja.y + caja.height / 2];
};

test('dibuja: el primer trazo sale aunque se empiece nada más tocar Dibujar', async ({ page }) => {
  await empezar(page, 'dibuja', { playersSelect: '3' });
  await page.click('#btnWord');
  await page.mouse.click(...await centro(page, '#btnDraw'));
  const [x, y] = await centro(page, '#paper');
  await page.clock.runFor(80);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 4 });
  await page.mouse.up();
  expect(await trazos(page)).toBe(1);
});

test('dibuja: un doble toque en Dibujar no deja un punto en el papel', async ({ page }) => {
  await empezar(page, 'dibuja', { playersSelect: '3' });
  await page.click('#btnWord');
  await page.mouse.click(...await centro(page, '#btnDraw'));
  const papel = await centro(page, '#paper');
  await page.clock.runFor(180);
  await page.mouse.click(...papel);
  expect(await trazos(page)).toBe(0);
  await page.clock.runFor(400);
  await page.mouse.click(...papel);
  expect(await trazos(page)).toBe(1);
});

test('maleta: por puntos no se vacía la lista a mitad de partida', async ({ page }) => {
  await empezar(page, 'maleta', { playersSelect: '2' });
  await expect(page.locator('#btnNewScenario')).toBeEnabled();
  await page.click('#btnAllSaid');
  await page.clock.runFor(2700);
  await listo(page);
  await expect(page.locator('#btnNewScenario')).toBeDisabled();
  await expect(page.locator('#btnHint')).toBeEnabled();
});

test('maleta: en grupo se cambia de escenario cuando se quiera', async ({ page }) => {
  await abrir(page, 'maleta');
  await page.click('#btnPlayPause');
  await page.click('#btnAddNext');
  await expect(page.locator('#btnNewScenario')).toBeEnabled();
});

for (const [ancho, alto] of [[360, 640], [360, 740], [390, 844], [430, 932]]) {
  test(`sonidos a ${ancho}x${alto}: en pausa caben todos los controles`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, 'sonidos');
    await page.click('#btnPlayPause');
    await page.click('#btnPlayPause');
    const fallos = await page.evaluate(() => {
      const barra = document.querySelector('.exec-toolbar');
      const malos = [...barra.children].filter(c => c.offsetWidth).filter(c => {
        const r = c.getBoundingClientRect();
        return r.right > innerWidth || r.left < 0 || r.width < 44 || r.height < 44;
      }).map(c => c.id || c.className);
      return barra.scrollWidth > barra.clientWidth ? [...malos, 'desborde'] : malos;
    });
    expect(fallos).toEqual([]);
    await expect(page.locator('#btnFinalize')).toBeInViewport({ ratio: 1 });
    const tapados = await page.evaluate(() => {
      const caja = s => document.querySelector(s).getBoundingClientRect();
      const piezas = ['#soundPreviewBar', '#sonidosIcon', '#sonidosText', '#sonidosAction', '.legend-panel'].filter(s => caja(s).height);
      return piezas.slice(1).filter((s, i) => caja(s).top < caja(piezas[i]).bottom - 1);
    });
    expect(tapados).toEqual([]);
  });
}

const SIMON = [[1280, 800, 145], [1280, 720, 120], [1366, 768, 135], [1024, 768, 135], [800, 1280, 280], [768, 1024, 220], [360, 640, 140], [740, 360, 90], [667, 375, 90]];
for (const [w, h, minimo] of SIMON) {
  for (const jugadores of ['1', '4']) {
    test(`simon a ${w}x${h} con ${jugadores}: los botones caben, no se pisan ni tapan el texto`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await abrir(page, 'simon', { playersSelect: jugadores });
      const { zona, texto, botones } = await page.evaluate(() => {
        const caja = el => el.getBoundingClientRect().toJSON();
        return {
          zona: caja(document.querySelector('#stimulusContainer')),
          texto: caja(document.querySelector('#simonInstruction')),
          botones: [...document.querySelectorAll('.simon-btn')].map(caja)
        };
      });
      botones.forEach((a, i) => {
        expect(a.bottom).toBeLessThanOrEqual(zona.bottom);
        expect(a.top).toBeGreaterThanOrEqual(texto.bottom);
        expect(a.right).toBeLessThanOrEqual(zona.right);
        expect(a.width).toBeGreaterThan(jugadores === '1' ? minimo : 60);
        botones.slice(i + 1).forEach(b => {
          expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
        });
      });
    });
  }
}

test('simon a 360 px: en pausa ningún control pisa a otro', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await abrir(page, 'simon');
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  const pisados = await page.evaluate(() => {
    const cajas = [...document.querySelectorAll('.exec-toolbar select, .exec-toolbar button')].filter(e => e.offsetWidth).map(e => [e.id || e.name || e.textContent.trim(), e.getBoundingClientRect()]);
    return cajas.flatMap(([n, a], i) => cajas.slice(i + 1).filter(([, b]) => a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top && b.bottom > a.top).map(([m]) => `${n}/${m}`));
  });
  expect(pisados).toEqual([]);
});

test('legal a 360 px: la tabla de datos no se sale', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/legal.html');
  const sale = await page.evaluate(() => [...document.querySelectorAll('td, th, table')].filter(e => e.offsetWidth && e.getBoundingClientRect().right > innerWidth - 8).map(e => e.textContent.trim().slice(0, 30)));
  expect(sale).toEqual([]);
});
