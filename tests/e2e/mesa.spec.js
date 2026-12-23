import { test, expect } from '@playwright/test';

const emptyCss = { status: 200, contentType: 'text/css', body: '' };
const JUEGOS = ['simon', 'matrix'];

async function abrir(page, juego, ajustes = {}) {
  if (!process.env.CAPTURAS) {
    await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
    await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));
  }
  await page.clock.install();
  await page.goto(`/src/herramientas/vanilla/tools/${juego}/index.html`);
  for (const [id, valor] of Object.entries(ajustes)) await page.selectOption(`#${id}`, valor);
}

const listo = page => page.click('#btnMesaReady');
const enTurno = page => page.evaluate(() => mesa.state);

async function hastaResponder(page, juego) {
  const fase = juego === 'simon' ? 'input' : 'respond';
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(() => tool.phase) === fase) return;
    await page.clock.runFor(300);
  }
  throw new Error('No se llega a poder responder');
}

async function responder(page, juego, bien) {
  await hastaResponder(page, juego);
  if (juego === 'simon') {
    const notas = await page.evaluate(() => tool.sequence);
    for (const id of bien ? notas : [(notas[0] + 1) % 4]) await page.click(`#simon-${id}`);
  } else {
    const { activas, total, n } = await page.evaluate(() => ({ activas: tool.activeCells, total: tool.totalCells, n: tool.cellCount }));
    const otras = Array.from({ length: total }, (_, i) => i).filter(i => !activas.includes(i));
    for (const i of bien ? activas : otras.slice(0, n)) await page.click(`#cell-${i}`);
  }
}

const seguir = page => page.clock.runFor(1800);
const puntos = page => page.locator('.mesa-corner:not([hidden]) .mesa-score').allTextContents();

for (const juego of JUEGOS) {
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
    const leer = () => page.evaluate(j => (j === 'simon' ? tool.sequence : tool.activeCells), juego);
    const antes = await leer();
    // Con azar fijo, otro reto distinto demuestra que se vuelve a sortear.
    await page.evaluate(() => { let n = 0; Math.random = () => ((n += 0.37) % 1); });
    await page.click('#btnPlayPause');
    await page.click('#btnPlayPause');
    await hastaResponder(page, juego);
    const sorteado = await leer();
    expect(sorteado).toHaveLength(antes.length);
    expect(sorteado).toEqual(await page.evaluate(j => {
      let n = 0;
      const azar = () => ((n += 0.37) % 1);
      if (j === 'simon') return tool.sequence.map(() => Math.floor(azar() * 4));
      const celdas = [];
      while (celdas.length < tool.cellCount) {
        const c = Math.floor(azar() * tool.totalCells);
        if (!celdas.includes(c)) celdas.push(c);
      }
      return celdas;
    }, juego));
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
    await expect(page.locator('.mesa-corner:visible')).toHaveCount(0);
    await page.click('#btnPlayPause');
    await expect(page.locator('.mesa-handoff')).toBeHidden();
    await responder(page, juego, true);
    await expect(page.locator('#statHits')).toHaveText('1');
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
  await expect(page.locator('#stimulusContainer')).toHaveClass(/mesa-flip/);
  await page.evaluate(() => { mesa.match.current = 2; mesa.refresh(); });
  await expect(page.locator('#stimulusContainer')).not.toHaveClass(/mesa-flip/);
  await page.selectOption('#seatsSelect', 'lado');
  await expect(page.locator('.mesa-corner.is-top')).toHaveCount(0);
});

for (const [ancho, alto] of [[360, 640], [360, 740], [740, 360], [800, 1280], [1280, 800]]) {
  for (const juego of JUEGOS) {
    test(`${juego} a ${ancho}x${alto}: cabe todo con 4 jugadores y sin solaparse`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      await abrir(page, juego, { playersSelect: '4' });
      if (juego === 'matrix') await page.selectOption('select[name="level"]', '5');
      const fuera = () => page.evaluate(() => {
        const escena = document.getElementById('stimulusContainer').getBoundingClientRect();
        const malos = [];
        if (document.documentElement.scrollWidth > innerWidth) malos.push('desborde horizontal');
        document.querySelectorAll('.mesa-corner, .mesa-setup select, .exec-toolbar button').forEach(e => {
          const r = e.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) malos.push(e.id || e.className);
        });
        document.querySelectorAll('.mesa-setup select').forEach(e => {
          const lienzo = document.createElement('canvas').getContext('2d');
          lienzo.font = getComputedStyle(e).font;
          const texto = lienzo.measureText(e.selectedOptions[0].text).width;
          if (e.clientWidth && texto + 24 > e.clientWidth) malos.push(`${e.id} cortado`);
        });
        document.querySelectorAll('.simon-btn, .matrix-cell, .ordered-toggle, #btnMesaReady, .stimulus-instruction').forEach(e => {
          const r = e.getBoundingClientRect();
          if (!r.width || getComputedStyle(e).visibility === 'hidden') return;
          if (r.top < escena.top - 1 || r.bottom > escena.bottom + 1 || r.left < escena.left - 1 || r.right > escena.right + 1) malos.push(`${e.id || e.className} ${Math.round(r.top)}-${Math.round(r.bottom)} en ${Math.round(escena.top)}-${Math.round(escena.bottom)}`);
          if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) malos.push(`${e.id} pequeño ${r.width}x${r.height}`);
        });
        return malos;
      });
      const dir = process.env.CAPTURAS;
      const foto = async n => { if (dir) await page.screenshot({ path: `${dir}/${juego}-${ancho}-${alto}-${n}.png` }); };
      await foto('inicio');
      expect(await fuera(), 'inicio').toEqual([]);
      await page.click('#btnPlayPause');
      await foto('relevo');
      expect(await fuera(), 'relevo').toEqual([]);
      await listo(page);
      await hastaResponder(page, juego);
      await foto('turno');
      expect(await fuera(), 'turno').toEqual([]);
      await responder(page, juego, true);
      await seguir(page);
      await page.click('#btnFinalize');
      await foto('final');
      const caja = await page.locator('#mesaPodium .info-modal').boundingBox();
      expect(caja.y).toBeGreaterThanOrEqual(0);
      expect(caja.y + caja.height).toBeLessThanOrEqual(alto);
      expect(await page.locator('#mesaPodium .info-modal').evaluate(e => e.scrollHeight - e.clientHeight), 'sin desplazar').toBeLessThanOrEqual(1);
    });
  }
}
