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
  const escena = page.locator('#stimulusContainer');
  await page.click('#btnPlayPause');
  for (const girada of [false, false, true, true, false]) {
    await expect(page.locator('.mesa-handoff')).toBeVisible();
    if (girada) await expect(escena).toHaveAttribute('data-mesa-flip');
    else await expect(escena).not.toHaveAttribute('data-mesa-flip');
    await listo(page);
    await responder(page, 'simon', false);
    await seguir(page);
  }
  await page.click('#btnPlayPause');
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

// ---------- Cara a cara ----------
const esquina = (page, n) => page.locator(`.mesa-corner--${n}`);
const tocar = (page, n) => esquina(page, n).dispatchEvent('pointerdown');
const alaVez = (page, a, b) => page.evaluate(([a, b]) => {
  for (const n of [a, b]) document.querySelector(`.mesa-corner--${n}`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
}, [a, b]);

async function hasta(page, condicion) {
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(condicion)) return;
    await page.clock.runFor(200);
  }
  throw new Error('No ha llegado a pasar');
}
const conLuz = page => hasta(page, () => tool.lit);
const conColor = page => hasta(page, () => tool.searchColor !== null);

test('semaforo-mesa: en equipo no salen marcadores y todo sigue igual', async ({ page }) => {
  await abrir(page, 'semaforo-mesa', { playersSelect: '3' });
  await expect(page.locator('.semaforo-zone')).toHaveCount(3);
  await expect(page.locator('.mesa-corner:visible')).toHaveCount(0);
  await expect(page.locator('#turnsSelect')).toBeHidden();
  await page.click('#btnPlayPause');
  await expect(page.locator('.mesa-handoff')).toBeHidden();
  await expect(page.locator('.semaforo-zone.is-lit')).toHaveCount(1);
});

test('semaforo-mesa: dos toques a la vez dan un solo punto', async ({ page }) => {
  await abrir(page, 'semaforo-mesa', { modeSelect: 'duelo', playersSelect: '4', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await conLuz(page);
  await alaVez(page, 3, 2);
  expect(await puntos(page)).toEqual(['0', '0', '1', '0']);
});

test('semaforo-mesa: quien toca antes de la luz se queda fuera de esa ronda y solo de esa', async ({ page }) => {
  await abrir(page, 'semaforo-mesa', { modeSelect: 'duelo', playersSelect: '2', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await tocar(page, 1);
  await expect(esquina(page, 1)).toHaveText(/Fuera/);
  // Pausar no perdona.
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  await conLuz(page);
  await tocar(page, 1);
  expect(await puntos(page)).toEqual(['0', '0']);
  await tocar(page, 2);
  expect(await puntos(page)).toEqual(['0', '1']);
  await seguir(page);
  await conLuz(page);
  await tocar(page, 1);
  expect(await puntos(page)).toEqual(['1', '1']);
});

test('semaforo-mesa: si se adelantan todos nadie puntúa, y la partida acaba en su última ronda', async ({ page }) => {
  await abrir(page, 'semaforo-mesa', { modeSelect: 'duelo', playersSelect: '2', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await alaVez(page, 1, 2);
  expect(await puntos(page)).toEqual(['0', '0']);
  await seguir(page);
  for (let i = 0; i < 2; i++) {
    await conLuz(page);
    await tocar(page, 2);
    await seguir(page);
  }
  await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 2!');
  await expect(page.locator('.mesa-uneven')).toBeHidden();
  expect(await page.evaluate(() => SessionStats.history.getRecent('semaforo-mesa', 9).length)).toBe(0);
});

test('ojo-lince: tiene la palabra quien toca antes y la pierde si falla', async ({ page }) => {
  await abrir(page, 'ojo-lince', { modeSelect: 'duelo', playersSelect: '3', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await alaVez(page, 2, 1);
  await expect(esquina(page, 2)).toHaveClass(/is-current/);
  await expect(esquina(page, 1)).not.toHaveClass(/is-current/);
  // El tablero no se gira. Si se girase, el dibujo encontrado cambiaría de sitio.
  await expect(page.locator('#stimulusContainer')).not.toHaveAttribute('data-mesa-flip');
  const dibujo = bien => page.evaluate(bien => {
    const id = tool.pair.matchId;
    [...document.querySelectorAll('.lince-item-btn')].find(b => (b.dataset.itemId === id) === bien).click();
  }, bien);
  await dibujo(false);
  await expect(page.locator('.mesa-corner.is-current')).toHaveCount(0);
  await tocar(page, 1);
  await dibujo(true);
  expect(await puntos(page)).toEqual(['1', '0', '0']);
});

test('colores: en Busca el color puntúa la primera esquina y no vale tocarla antes', async ({ page }) => {
  await abrir(page, 'colores', { modeSelect: 'busca', playersSelect: '2', turnsSelect: '3' });
  await expect(page.locator('#coloresLegend')).toBeHidden();
  await expect(page.locator('select[name="speed"]')).toBeHidden();
  await page.click('#btnPlayPause');
  await listo(page);
  await tocar(page, 1);
  expect(await puntos(page)).toEqual(['0', '0']);
  await conColor(page);
  const primero = await page.locator('#coloresText').textContent();
  await page.click('#btnOtherColor');
  await expect(page.locator('#coloresText')).not.toHaveText(primero);
  await alaVez(page, 2, 1);
  expect(await puntos(page)).toEqual(['0', '1']);
  await expect(page.locator('#btnOtherColor')).toBeHidden();
  await page.clock.runFor(2700);
  await conColor(page);
  await page.click('#btnFinalize');
  await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 2!');
  await expect(page.locator('#btnOtherColor')).toBeHidden();
});

test('colores: al pausar en solitario el color se queda en pantalla', async ({ page }) => {
  await abrir(page, 'colores');
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  expect(await page.evaluate(() => document.getElementById('stimulus-colores').style.backgroundColor)).not.toBe('');
});

async function inventar(page, notas) {
  for (const id of notas) await page.locator(`#rpad-${id}`).dispatchEvent('pointerdown');
}
const notaRepetible = page => hasta(page, () => tool.phase === 'input');

test('ritmo-dos: en Duelo una persona inventa, la siguiente repite y solo suma si la clava', async ({ page }) => {
  await abrir(page, 'ritmo-dos', { modeSelect: 'duelo', playersSelect: '2', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await expect(page.locator('#mesaTurn')).toHaveText('Jugador 2 inventa una melodía');
  await expect(esquina(page, 2)).toHaveClass(/is-current/);
  await listo(page);
  await inventar(page, [0, 3]);
  await expect(page.locator('#btnInventDone')).toBeDisabled();
  await inventar(page, [1]);
  await page.click('#btnInventDone');
  await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 1');
  await listo(page);
  await notaRepetible(page);
  await inventar(page, [0, 3, 1]);
  expect(await puntos(page)).toEqual(['1', '0']);
  await seguir(page);

  // Quien acaba de repetir inventa la siguiente. Con seis notas se cierra sola.
  await expect(page.locator('#mesaTurn')).toHaveText('Jugador 1 inventa una melodía');
  await listo(page);
  await inventar(page, [2, 2, 2, 2, 2, 2]);
  await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 2');
  await listo(page);
  await notaRepetible(page);
  await inventar(page, [2, 1, 2]);
  expect(await puntos(page)).toEqual(['1', '0']);
});

test('ritmo-dos: pausar en Duelo no deja oír otra vez la melodía ni borra lo inventado', async ({ page }) => {
  await abrir(page, 'ritmo-dos', { modeSelect: 'duelo', playersSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await inventar(page, [0, 1]);
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  await inventar(page, [2]);
  expect(await page.evaluate(() => tool.sequence)).toEqual([0, 1, 2]);
  await page.click('#btnInventDone');
  await listo(page);
  await notaRepetible(page);
  await inventar(page, [0]);
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  expect(await page.evaluate(() => tool.phase)).toBe('input');
  await inventar(page, [1, 2]);
  expect(await puntos(page)).toEqual(['1', '0', '0']);
});

for (const [juego, otro] of [['semaforo-mesa', 'equipo'], ['ojo-lince', 'cooperativo'], ['colores', 'visual'], ['ritmo-dos', 'guiada']]) {
  test(`${juego}: cambiar de modo con la partida en pausa la da por terminada`, async ({ page }) => {
    const duelo = juego === 'colores' ? 'busca' : 'duelo';
    await abrir(page, juego, { modeSelect: duelo, playersSelect: '3' });
    await page.click('#btnPlayPause');
    await listo(page);
    await page.click('#btnPlayPause');
    await page.selectOption('#modeSelect', otro);
    await expect(page.locator('#playText')).toHaveText('INICIAR');
    await expect(page.locator('.mesa-corner:visible')).toHaveCount(0);
    await expect(page.locator('.mesa-handoff')).toBeHidden();
    await page.click('#btnPlayPause');
    await expect(page.locator('#playText')).toHaveText('PAUSA');
    // Al volver a entrar se recuerda todo.
    await page.click('#btnPlayPause');
    await page.selectOption('#modeSelect', duelo);
    await page.reload();
    await expect(page.locator('#modeSelect')).toHaveValue(duelo);
    await expect(page.locator('.mesa-corner:visible')).toHaveCount(3);
  });
}

// ---------- De grupo ----------
const actuar = async page => {
  await page.click('#btnReveal');
  await page.click('#btnHideAct');
};

test('mimica: suman quien actúa y quien el grupo señala', async ({ page }) => {
  await abrir(page, 'mimica', { playersSelect: '3', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await expect(page.locator('#mimicaText')).toHaveText('Tarjeta lista en secreto');
  await actuar(page);
  await page.click('#btnSolved');
  // Quien actúa no puede señalarse, y se puede volver si se ha pulsado sin querer.
  await expect(page.locator('.mimica-btn--player:visible')).toHaveText(['Jugador 2', 'Jugador 3']);
  await page.click('#btnBack');
  await page.click('#btnSolved');
  await page.click('.mimica-btn--player[data-player="3"]');
  expect(await puntos(page)).toEqual(['1', '0', '1']);
  await seguir(page);
  await expect(page.locator('.mesa-result')).toHaveText('Jugador 1 y Jugador 3 suman 1 punto');
  await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 2');
  await listo(page);
  await actuar(page);
  await page.click('#btnPass');
  expect(await puntos(page)).toEqual(['1', '0', '1']);
});

test('mimica: con 2 jugadores suma solo el equipo que actúa', async ({ page }) => {
  await abrir(page, 'mimica', { playersSelect: '2', turnsSelect: '3' });
  await page.click('#btnPlayPause');
  await listo(page);
  await actuar(page);
  await page.click('#btnSolved');
  expect(await puntos(page)).toEqual(['1', '0']);
});

test('mimica: la tarjeta se tapa sola a los 5 segundos y también al pausar', async ({ page }) => {
  await abrir(page, 'mimica', { playersSelect: '2' });
  await page.click('#btnPlayPause');
  await listo(page);
  await page.click('#btnReveal');
  const escena = await page.evaluate(() => tool.currentScene);
  await expect(page.locator('#mimicaText')).toHaveText(escena);
  await page.clock.runFor(5100);
  await expect(page.locator('#mimicaText')).toHaveText('¡A actuar!');
  await page.click('#btnReveal');
  await page.click('#btnPlayPause');
  await expect(page.locator('#mimicaText')).toHaveText('¡A actuar!');
});

test('mimica: Solo caras no mezcla escenas, también si se elige en pausa', async ({ page }) => {
  await abrir(page, 'mimica');
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  await page.selectOption('#modeSelect', 'caras');
  expect(await page.evaluate(() => tool.scenes.caras.includes(tool.currentScene))).toBe(true);
  await page.click('#btnPlayPause');
  const todas = await page.evaluate(() => Array.from({ length: 40 }, () => { tool.swapCard(); return tool.scenes.caras.includes(tool.currentScene); }));
  expect(todas.every(Boolean)).toBe(true);
});

test('maleta: decirlo todo suma y olvidarse pasa el turno sin sumar ni alargar la lista', async ({ page }) => {
  await abrir(page, 'maleta', { playersSelect: '2', turnsSelect: '3' });
  await expect(page.locator('#btnAllSaid')).toBeDisabled();
  await page.click('#btnPlayPause');
  await listo(page);
  await page.click('#btnAllSaid');
  await expect(page.locator('#btnForgot')).toBeDisabled();
  expect(await puntos(page)).toEqual(['1', '0']);
  await seguir(page);
  await listo(page);
  await expect(page.locator('#turnLabel')).toHaveText('Hay 1 cosa en la lista');
  await page.click('#btnForgot');
  expect(await puntos(page)).toEqual(['1', '0']);
  await expect(page.locator('#turnLabel')).toHaveText('Hay 1 cosa en la lista');
  await seguir(page);
  await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 1');
});

test('maleta: el tiempo se para en la pausa y al agotarse no suma', async ({ page }) => {
  await abrir(page, 'maleta', { playersSelect: '2', limitSelect: '5' });
  await page.click('#btnPlayPause');
  await listo(page);
  await page.clock.runFor(3000);
  await page.click('#btnPlayPause');
  await expect(page.locator('#btnAllSaid')).toBeDisabled();
  await page.clock.runFor(9000);
  await page.click('#btnPlayPause');
  await expect(page.locator('#btnAllSaid')).toBeEnabled();
  await page.clock.runFor(2500);
  await expect(page.locator('#btnAllSaid')).toBeDisabled();
  expect(await puntos(page)).toEqual(['0', '0']);
});

for (const juego of ['mimica', 'maleta']) {
  test(`${juego}: el modo en grupo sigue sin turnos ni marcadores`, async ({ page }) => {
    await abrir(page, juego);
    await expect(page.locator('#playersSelect')).toHaveValue('1');
    await page.click('#btnPlayPause');
    await expect(page.locator('.mesa-handoff')).toBeHidden();
    await expect(page.locator('.mesa-corner:visible')).toHaveCount(0);
    await expect(page.locator('#turnLabel')).toHaveText('Turno del grupo');
    await expect(page.locator('.stats-bar')).toBeVisible();
  });
}
