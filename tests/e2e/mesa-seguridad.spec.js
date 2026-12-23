import { test, expect } from '@playwright/test';
import { abrir, listo, responder, puntos } from './ayudas-mesa.js';

const aviso = page => page.locator('.mesa-uneven');
const empezar = async (page, juego, ajustes) => {
  await abrir(page, juego, ajustes);
  await page.click('#btnPlayPause');
  await listo(page);
};
const finalizar = async page => {
  await page.click('#btnFinalize');
  await expect(page.locator('#mesaPodium')).toHaveClass(/active/);
};

test('finalizar con puntos a medio turno avisa de que no han jugado lo mismo', async ({ page }) => {
  await empezar(page, 'palabra-prohibida', { playersSelect: '2' });
  await page.clock.runFor(400);
  await page.click('#btnHit');
  await finalizar(page);
  await expect(aviso(page)).toBeVisible();
});

test('finalizar mientras se ve el resultado cuenta ese turno', async ({ page }) => {
  await empezar(page, 'd50', { playersSelect: '2', turnsSelect: '3' });
  await responder(page, 'd50', true);
  await finalizar(page);
  await expect(aviso(page)).toBeVisible();
  await page.click('#btnMesaClose');
  await page.click('#btnPlayPause');
  for (let turno = 1; turno <= 6; turno++) {
    await listo(page);
    await responder(page, 'd50', true);
    if (turno < 6) await page.clock.runFor(2700);
  }
  await finalizar(page);
  expect(await page.locator('.mesa-ranking strong').allTextContents()).toEqual(['3 puntos', '3 puntos']);
  await expect(aviso(page)).toBeHidden();
});

test('finalizar al empezar un turno sin puntos no avisa si van a la par', async ({ page }) => {
  await empezar(page, 'd50', { playersSelect: '2' });
  for (let turno = 1; turno <= 2; turno++) {
    await responder(page, 'd50', true);
    await page.clock.runFor(2700);
    await listo(page);
  }
  await finalizar(page);
  await expect(aviso(page)).toBeHidden();
});

// Dos toques seguidos en el mismo punto, sin mover el dedo.
async function dobleToque(page, selector) {
  const caja = await page.locator(selector).boundingBox();
  const punto = [caja.x + caja.width / 2, caja.y + caja.height / 2];
  await page.mouse.click(...punto);
  await page.clock.runFor(180);
  await page.mouse.click(...punto);
}
const fase = page => page.evaluate(() => tool.phase);

for (const [ancho, alto] of [[360, 800], [800, 1280], [1280, 800]]) {
  test.describe(`doble toque a ${ancho}x${alto}`, () => {
    test.use({ viewport: { width: ancho, height: alto } });

    for (const jugadores of ['3', '4']) {
      test(`dibuja con ${jugadores}: no da el punto a nadie`, async ({ page }) => {
        const cero = Array(Number(jugadores)).fill('0');
        await empezar(page, 'dibuja', { playersSelect: jugadores });
        await page.click('#btnWord');
        await page.click('#btnDraw');
        await dobleToque(page, '#btnSolved');
        expect(await fase(page)).toBe('who');
        expect(await puntos(page)).toEqual(cero);
      });
      test(`mímica con ${jugadores}: no da el punto a nadie`, async ({ page }) => {
        await empezar(page, 'mimica', { playersSelect: jugadores });
        await page.click('#btnReveal');
        await page.click('#btnHideAct');
        await dobleToque(page, '#btnSolved');
        expect(await fase(page)).toBe('who');
        expect(await puntos(page)).toEqual(Array(Number(jugadores)).fill('0'));
      });
    }

    test('verdad-o-trola: la consigna no se salta', async ({ page }) => {
      await empezar(page, 'verdad-o-trola');
      await dobleToque(page, '#btnSee');
      await expect(page.locator('.reto-title').last()).toHaveText(/^(Di la verdad|Cuela una trola)$/);
    });

    test('quien-soy: «Listo» no destapa la palabra', async ({ page }) => {
      await abrir(page, 'quien-soy', { playersSelect: '4' });
      await page.click('#btnPlayPause');
      await dobleToque(page, '#btnMesaReady');
      const palabra = await page.evaluate(() => tool.word);
      await expect(page.locator('.reto-stage')).not.toContainText(palabra);
    });

    test('d50: «Listo» no contesta la primera cuenta', async ({ page }) => {
      await abrir(page, 'd50', { playersSelect: '2' });
      await page.click('#btnPlayPause');
      await dobleToque(page, '#btnMesaReady');
      expect(await page.evaluate(() => mesa.state)).toBe('playing');
    });

    test('sin-vocales a solas: no enseña la solución siguiente', async ({ page }) => {
      await abrir(page, 'sin-vocales');
      await page.click('#btnPlayPause');
      await page.click('#btnSolution');
      await dobleToque(page, '#btnRight');
      expect(await fase(page)).toBe('clue');
      await expect(page.locator('#statRounds')).toHaveText('1');
    });
  });
}
