import { test, expect } from '@playwright/test';
import { PENSAR, abrir, listo, enTurno, hastaResponder, responder, leerReto, seguir, puntos } from './ayudas-mesa.js';

for (const juego of PENSAR) {
  test(`${juego}: los puntos van a quien juega y el turno pasa se acierte o no`, async ({ page }) => {
    const errores = [];
    page.on('pageerror', e => errores.push(e.message));
    await abrir(page, juego, { playersSelect: '2', turnsSelect: '3' });
    await page.click('#btnPlayPause');
    await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 1');

    for (let ronda = 1; ronda <= 3; ronda++) {
      await listo(page);
      await responder(page, juego, true);
      await seguir(page);
      await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 2');
      expect(await puntos(page)).toEqual([String(ronda), '0']);
      await listo(page);
      await responder(page, juego, false);
      await seguir(page);
    }

    await expect(page.locator('#mesaPodium')).toHaveClass(/active/);
    await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 1!');
    await expect(page.locator('.mesa-uneven')).toBeHidden();
    await expect(page.locator('#playText')).toHaveText('INICIAR');
    await page.click('#btnMesaRepeat');
    await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 1');
    expect(await puntos(page)).toEqual(['0', '0']);
    expect(errores).toEqual([]);
  });

  test(`${juego}: el tiempo espera a Listo, se congela en pausa y al agotarse pasa el turno`, async ({ page }) => {
    await abrir(page, juego, { playersSelect: '2', limitSelect: '5' });
    await page.click('#btnPlayPause');
    await page.clock.runFor(30000);
    expect(await enTurno(page)).toBe('handoff');
    await listo(page);
    await hastaResponder(page, juego);
    await page.clock.runFor(2000);
    await page.click('#btnPlayPause');
    await page.clock.runFor(30000);
    expect(await enTurno(page)).toBe('playing');
    await page.click('#btnPlayPause');
    await hastaResponder(page, juego);
    expect(await enTurno(page)).toBe('playing');
    await page.clock.runFor(3100);
    expect(await enTurno(page)).toBe('resolved');
    await seguir(page);
    await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 2');
    await expect(page.locator('.mesa-result')).toContainText('Se acabó el tiempo');
    expect(await puntos(page)).toEqual(['0', '0']);
  });

  test(`${juego}: pausar cambia el reto, para que nadie lo vea dos veces`, async ({ page }) => {
    await abrir(page, juego, { playersSelect: '2' });
    await page.click('#btnPlayPause');
    await listo(page);
    await hastaResponder(page, juego);
    const vistos = new Set([await leerReto(page, juego)]);
    // Al azar puede repetirse alguno, pero no seis veces seguidas.
    for (let i = 0; i < 6; i++) {
      await page.click('#btnPlayPause');
      await page.click('#btnPlayPause');
      await hastaResponder(page, juego);
      vistos.add(await leerReto(page, juego));
    }
    expect(vistos.size).toBeGreaterThan(1);
  });

  test(`${juego}: cambiar de jugadores en pausa deja la partida a cero`, async ({ page }) => {
    await abrir(page, juego, { playersSelect: '2' });
    await page.click('#btnPlayPause');
    await listo(page);
    await responder(page, juego, true);
    await page.click('#btnPlayPause');
    await page.selectOption('#playersSelect', '4');
    await expect(page.locator('#playText')).toHaveText('INICIAR');
    expect(await puntos(page)).toEqual(['0', '0', '0', '0']);
    await page.clock.runFor(5000);
    expect(await enTurno(page)).toBe('idle');
  });

  test(`${juego}: parar antes de tiempo lo dice, y no se guarda en el perfil`, async ({ page }) => {
    await abrir(page, juego, { playersSelect: '3' });
    const guardado = () => page.evaluate(id => SessionStats.history.getRecent(id, 50).length, juego);
    await page.click('#btnPlayPause');
    for (let i = 0; i < 4; i++) {
      await listo(page);
      await responder(page, juego, true);
      await seguir(page);
    }
    await page.click('#btnFinalize');
    await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 1!');
    await expect(page.locator('.mesa-uneven')).toBeVisible();
    await expect(page.locator('#resultsOverlay.active')).toHaveCount(0);
    expect(await guardado()).toBe(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#mesaPodium')).not.toHaveClass(/active/);
  });

  test(`${juego}: con un jugador no hay relevo ni esquinas`, async ({ page }) => {
    await abrir(page, juego);
    if (juego === 'sonidos') await page.selectOption('#modeSelect', 'identifica');
    await expect(page.locator('.mesa-corner:visible')).toHaveCount(0);
    await page.click('#btnPlayPause');
    await expect(page.locator('.mesa-handoff')).toBeHidden();
    await responder(page, juego, true);
    expect(await page.evaluate(() => tool.hits ?? tool.identHits)).toBe(1);
  });
}

test('simon: los dos jugadores repiten la misma cantidad de notas, que crece cada ronda', async ({ page }) => {
  await abrir(page, 'simon', { playersSelect: '2', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  const notas = [];
  for (let i = 0; i < 6; i++) {
    await listo(page);
    await hastaResponder(page, 'simon');
    notas.push(await page.evaluate(() => tool.sequence.length));
    await responder(page, 'simon', true);
    await seguir(page);
  }
  expect(notas).toEqual([3, 3, 4, 4, 5, 5]);
  await expect(page.locator('#mesaWinner')).toHaveText('¡Empate entre Jugador 1 y Jugador 2!');
});

test('la pantalla se gira hacia quien está enfrente, salvo que os sentéis al mismo lado', async ({ page }) => {
  await abrir(page, 'simon', { playersSelect: '4' });
  await page.evaluate(() => { mesa.start(); mesa.match.current = 3; mesa.refresh(); });
  await expect(page.locator('#stimulusContainer')).toHaveAttribute('data-mesa-flip');
  await page.evaluate(() => { mesa.match.current = 2; mesa.refresh(); });
  await expect(page.locator('#stimulusContainer')).not.toHaveAttribute('data-mesa-flip');
  await page.selectOption('#seatsSelect', 'lado');
  await expect(page.locator('.mesa-corner.is-top')).toHaveCount(0);
});

test('sonidos: entre varios se pasa solo a adivinar el sonido, con uno más por ronda', async ({ page }) => {
  await abrir(page, 'sonidos', { playersSelect: '2', turnsSelect: '3' });
  await expect(page.locator('#modeSelect')).toHaveValue('identifica');
  await expect(page.locator('#modeSelect')).toBeHidden();
  await page.click('#btnPlayPause');
  const sonidos = [];
  for (let i = 0; i < 6; i++) {
    await listo(page);
    await hastaResponder(page, 'sonidos');
    sonidos.push(await page.evaluate(() => tool.targetSequence.length));
    await responder(page, 'sonidos', true);
    await seguir(page);
  }
  expect(sonidos).toEqual([1, 1, 2, 2, 3, 3]);
});

// Contesta la tanda entera. En `toques` va si se toca o no en cada tipo de señal.
async function tanda(page, { tocar, tocarDeMas }) {
  await page.clock.runFor(1100);
  let salidas = 0;
  while (await enTurno(page) === 'playing' && salidas < 20) {
    salidas++;
    const go = await page.evaluate(() => tool.currentTrial === 'go');
    if (go ? tocar-- > 0 : tocarDeMas-- > 0) await page.locator('#touchZone').dispatchEvent('pointerdown');
    await page.clock.runFor(2500);
  }
  return salidas;
}

test('go-nogo: aciertos menos toques de más, y nunca por debajo de cero', async ({ page }) => {
  await abrir(page, 'go-nogo', { playersSelect: '2', turnsSelect: '3' });
  expect(await page.evaluate(() => [
    GoNoGoTool.seriesScore(7, 2), GoNoGoTool.seriesScore(1, 4)
  ])).toEqual([5, 0]);
  await page.click('#btnPlayPause');
  await listo(page);
  expect(await tanda(page, { tocar: 6, tocarDeMas: 0 })).toBe(10);
  await seguir(page);
  expect(await puntos(page)).toEqual(['6', '0']);
  await listo(page);
  expect(await tanda(page, { tocar: 6, tocarDeMas: 4 })).toBe(10);
  await seguir(page);
  expect(await puntos(page)).toEqual(['6', '2']);
  await listo(page);
  await tanda(page, { tocar: 1, tocarDeMas: 4 });
  await seguir(page);
  expect(await puntos(page)).toEqual(['6', '2']);
});

test('go-nogo: pausar a media tanda no regala ni quita señales', async ({ page }) => {
  await abrir(page, 'go-nogo', { playersSelect: '2' });
  await page.click('#btnPlayPause');
  await listo(page);
  await page.evaluate(() => { tool.series.sort((a, b) => b - a); });
  await page.clock.runFor(1100);
  await page.locator('#touchZone').dispatchEvent('pointerdown');
  await page.click('#btnPlayPause');
  await page.clock.runFor(20000);
  await page.click('#btnPlayPause');
  expect(await tanda(page, { tocar: 10, tocarDeMas: 0 })).toBe(9);
  await seguir(page);
  expect(await puntos(page)).toEqual(['6', '0']);
});

test('go-nogo: entre varios siempre se toca la pantalla', async ({ page }) => {
  await abrir(page, 'go-nogo');
  await page.selectOption('#modeSelect', 'voice');
  await page.selectOption('#playersSelect', '2');
  expect(await page.evaluate(() => tool.currentMode)).toBe('touch');
});

async function voltear(page, iguales) {
  const [a, b] = await page.evaluate(iguales => {
    const libres = tool.cards.map((c, i) => ({ ...c, i })).filter(c => !c.isMatched);
    const otra = libres.slice(1).find(c => (c.icon === libres[0].icon) === iguales);
    return [libres[0].i, otra.i];
  }, iguales);
  await page.click(`#mcard-${a}`);
  await page.click(`#mcard-${b}`);
  await page.clock.runFor(1000);
}

test('memoria: quien acierta repite, quien falla pasa, y las parejas cuadran con el marcador', async ({ page }) => {
  await abrir(page, 'memoria', { playersSelect: '3' });
  const turno = () => page.evaluate(() => mesa.match.current);
  await page.click('#btnPlayPause');
  await expect(page.locator('.mesa-handoff')).toBeHidden();
  await voltear(page, true);
  expect(await turno()).toBe(1);
  await voltear(page, false);
  expect(await turno()).toBe(2);
  await expect(page.locator('.mesa-corner--2')).toHaveClass(/is-current/);
  await voltear(page, false);
  expect(await turno()).toBe(3);
  // El tablero no se gira. Si se girase, las cartas cambiarían de sitio.
  await expect(page.locator('#stimulusContainer')).not.toHaveAttribute('data-mesa-flip');
  await voltear(page, true);
  expect(await puntos(page)).toEqual(['1', '0', '1']);
  await voltear(page, true);
  await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 3!');
  await expect(page.locator('#mesaPodium')).toContainText(/Jugador 3\s*2[\s\S]*Jugador 1\s*1[\s\S]*Jugador 2\s*0/);
  await expect(page.locator('.mesa-uneven')).toBeHidden();
  expect(await page.evaluate(() => SessionStats.history.getRecent('memoria', 9).length)).toBe(0);
  await page.click('#btnMesaRepeat');
  expect(await puntos(page)).toEqual(['0', '0', '0']);
});

test('memoria: quien encuentra todas las parejas de una vez gana la partida', async ({ page }) => {
  await abrir(page, 'memoria', { playersSelect: '2' });
  await page.click('#btnPlayPause');
  for (let i = 0; i < 3; i++) await voltear(page, true);
  await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 1!');
});
