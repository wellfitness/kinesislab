import { test, expect } from '@playwright/test';

// Sin red externa. Una hoja de estilos de Google Fonts bloquea
// DOMContentLoaded, así que la navegación se quedaría colgada.
const emptyCss = { status: 200, contentType: 'text/css', body: '' };

async function prepare(page) {
  await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
  await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));
}

async function tap(page, client, x, y, holdMs) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1 }]
  });
  if (holdMs) await page.waitForTimeout(holdMs);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function centreOf(page, selector) {
  const box = await page.locator(selector).boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('Respuesta al tocar', () => {
  test.use({ hasTouch: true });

  test('d50: el tiempo de reacción se mide al tocar y no al soltar', async ({ page }) => {
    await prepare(page);
    await page.goto('/src/herramientas/vanilla/tools/d50/index.html');
    await page.click('#btnPlayPause');

    // Espera a que haya un ensayo en marcha y lee su respuesta correcta.
    await page.waitForFunction(() => typeof tool !== 'undefined' && tool.totalTrials > 0);
    const antes = await page.evaluate(() => ({
      respuesta: tool.currentAnswer,
      transcurrido: performance.now() - tool.trialStart
    }));

    const punto = await centreOf(page, `.d50-answer-btn[data-answer="${antes.respuesta}"]`);
    const client = await page.context().newCDPSession(page);

    // El dedo se mantiene apoyado 500 ms antes de soltar.
    await tap(page, client, punto.x, punto.y, 500);

    const resultado = await page.evaluate(() => ({
      rt: tool.reactionTimes[0],
      aciertos: tool.hits
    }));

    expect(resultado.aciertos).toBe(1);
    expect(resultado.rt).toBeGreaterThanOrEqual(antes.transcurrido);
    // Los 500 ms de pulsación no pueden estar dentro del tiempo de reacción.
    expect(resultado.rt).toBeLessThan(antes.transcurrido + 300);
  });

  test('d50: dos dedos a la vez solo cuentan una respuesta', async ({ page }) => {
    await prepare(page);
    await page.goto('/src/herramientas/vanilla/tools/d50/index.html');
    await page.click('#btnPlayPause');
    await page.waitForFunction(() => typeof tool !== 'undefined' && tool.totalTrials > 0);

    const menor = await centreOf(page, '.d50-answer-btn[data-answer="menor"]');
    const mayor = await centreOf(page, '.d50-answer-btn[data-answer="mayor"]');

    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: menor.x, y: menor.y, id: 1 },
        { x: mayor.x, y: mayor.y, id: 2 }
      ]
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    const resultado = await page.evaluate(() => ({
      respuestas: tool.hits + tool.misses,
      rondas: tool.totalTrials
    }));

    // Solo se registra una respuesta y no se salta el ensayo.
    expect(resultado.respuestas).toBe(1);
    expect(resultado.rondas).toBe(1);
  });
});

test.describe('Pausa al salir de la app', () => {
  async function hideTab(page) {
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }

  test('go-nogo: al ocultar la app la sesión queda en pausa', async ({ page }) => {
    await prepare(page);
    await page.goto('/src/herramientas/vanilla/tools/go-nogo/index.html');
    await page.click('#btnPlayPause');
    await page.waitForTimeout(400);

    const antes = await page.evaluate(() => ({
      estado: KinesisSession.get(),
      omisiones: tool.misses,
      falso: tool.falseAlarms,
      ensayo: tool.trialStart
    }));
    expect(antes.estado).toBe('running');

    await hideTab(page);
    const despues = await page.evaluate(() => ({
      estado: KinesisSession.get(),
      enMarcha: tool.isPlaying,
      omisiones: tool.misses,
      falso: tool.falseAlarms,
      ensayo: tool.trialStart
    }));

    expect(despues.estado).toBe('paused');
    expect(despues.enMarcha).toBe(false);
    // El ensayo en curso no cuenta como omisión ni como error.
    expect(despues.omisiones).toBe(antes.omisiones);
    expect(despues.falso).toBe(antes.falso);

    // Y el motor sigue parado: no se encadena ningún ensayo nuevo.
    await page.waitForTimeout(2500);
    const final = await page.evaluate(() => ({
      omisiones: tool.misses,
      falso: tool.falseAlarms,
      ensayo: tool.trialStart
    }));
    expect(final.omisiones).toBe(antes.omisiones);
    expect(final.falso).toBe(antes.falso);
    expect(final.ensayo).toBe(antes.ensayo);
  });

  test('sort: al ocultar la app la sesión queda en pausa', async ({ page }) => {
    await prepare(page);
    await page.goto('/src/herramientas/vanilla/tools/sort/index.html');
    await page.click('#btnPlayPause');
    await page.waitForTimeout(300);

    const antes = await page.evaluate(() => ({
      estado: KinesisSession.get(),
      fase: tool.phase,
      rondas: tool.rounds,
      omisiones: tool.misses
    }));
    expect(antes.estado).toBe('running');

    await hideTab(page);
    const despues = await page.evaluate(() => ({
      estado: KinesisSession.get(),
      enMarcha: tool.isPlaying,
      fase: tool.phase,
      rondas: tool.rounds,
      omisiones: tool.misses
    }));

    expect(despues.estado).toBe('paused');
    expect(despues.enMarcha).toBe(false);
    expect(despues.fase).toBe(antes.fase);
    expect(despues.rondas).toBe(antes.rondas);
    expect(despues.omisiones).toBe(antes.omisiones);

    // Pasada la fase de memorización, la ronda no avanza.
    await page.waitForTimeout(4500);
    const final = await page.evaluate(() => ({
      fase: tool.phase,
      rondas: tool.rounds,
      omisiones: tool.misses
    }));
    expect(final.fase).toBe(antes.fase);
    expect(final.rondas).toBe(antes.rondas);
    expect(final.omisiones).toBe(antes.omisiones);
  });
});

// Todas las herramientas que ya tienen pausa: las 17 con togglePlay() más
// timers, que tiene togglePause(). Comba, boxing y memoria no cambian.
const HERRAMIENTAS_CON_PAUSA = [
  'arrows', 'clock', 'colores', 'd50', 'flechas', 'fluency', 'go-nogo',
  'list-sorting', 'matrix', 'nback', 'reactive', 'search', 'simon', 'sonidos',
  'sort', 'trace', 'tracking'
];

const CONTADORES = ['hits', 'misses', 'rounds', 'totalTrials', 'falseAlarms', 'trialStart', 'roundStart'];

async function contadores(page) {
  return page.evaluate((claves) => {
    const valores = {};
    claves.forEach(clave => {
      if (typeof tool[clave] === 'number') valores[clave] = tool[clave];
    });
    return valores;
  }, CONTADORES);
}

for (const herramienta of HERRAMIENTAS_CON_PAUSA) {
  test(`${herramienta}: al ocultar la app la sesión queda en pausa`, async ({ page }) => {
    await prepare(page);
    await page.goto(`/src/herramientas/vanilla/tools/${herramienta}/index.html`);

    await page.click('#btnPlayPause');
    await page.waitForFunction(() => typeof KinesisSession !== 'undefined' && KinesisSession.get() === 'running');

    const antes = await contadores(page);

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    const despues = await page.evaluate(() => ({
      estado: KinesisSession.get(),
      enMarcha: tool.isPlaying
    }));

    expect(despues.estado).toBe('paused');
    expect(despues.enMarcha).toBe(false);
    expect(await contadores(page)).toEqual(antes);
  });
}

test('timers: al ocultar la app el temporizador queda en pausa', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/timers/index.html');

  await page.evaluate(() => {
    tool.selectTimer('EMOM');
    tool.startTimer('EMOM');
  });
  await page.waitForFunction(() => typeof KinesisSession !== 'undefined' && KinesisSession.get() === 'running');

  const antes = await page.evaluate(() => tool.timeLeft);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });

  const despues = await page.evaluate(() => ({
    estado: KinesisSession.get(),
    enPausa: tool.isPaused,
    restante: tool.timeLeft
  }));

  expect(despues.estado).toBe('paused');
  expect(despues.enPausa).toBe(true);
  expect(despues.restante).toBe(antes);

  // El reloj no avanza mientras está en pausa.
  await page.waitForTimeout(2000);
  const final = await page.evaluate(() => tool.timeLeft);
  expect(final).toBe(antes);
});

test('timers: si la app se oculta durante la preparación se puede reanudar', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/timers/index.html');

  await page.evaluate(() => {
    // Preparación larga para que la cuenta atrás se vea mover sin que la
    // fase de preparación termine durante la prueba.
    document.getElementById('cfgPrep').value = '20';
    tool.selectTimer('EMOM');
    tool.startTimer('EMOM');
  });
  await page.waitForFunction(() => typeof tool !== 'undefined' && tool.phase === 'prep');

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });

  const pausado = await page.evaluate(() => ({
    enPausa: tool.isPaused,
    sesion: KinesisSession.get(),
    visible: document.getElementById('btnPause').style.display !== 'none',
    texto: document.getElementById('btnPause').textContent.trim()
  }));

  expect(pausado.enPausa).toBe(true);
  expect(pausado.sesion).toBe('paused');
  // Sin botón visible el temporizador quedaría congelado sin salida.
  expect(pausado.visible).toBe(true);
  expect(pausado.texto).toContain('Reanudar');

  await page.click('#btnPause');

  const reanudado = await page.evaluate(() => ({
    enPausa: tool.isPaused,
    sesion: KinesisSession.get()
  }));
  expect(reanudado.enPausa).toBe(false);
  expect(reanudado.sesion).toBe('running');

  // Y el reloj sigue corriendo, sin contar el tiempo en pausa.
  const elapsedAntes = await page.evaluate(() => tool.getPhaseElapsedMs());
  await page.waitForTimeout(1200);
  const elapsedDespues = await page.evaluate(() => tool.getPhaseElapsedMs());
  expect(elapsedDespues).toBeGreaterThan(elapsedAntes);
});
