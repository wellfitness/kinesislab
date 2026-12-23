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

  test('list-sorting: al ocultar la app la sesión queda en pausa', async ({ page }) => {
    await prepare(page);
    await page.goto('/src/herramientas/vanilla/tools/list-sorting/index.html');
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

// Todas las herramientas con pausa automática y togglePlay(). Memoria no usa
// pausa automática por visibilidad.
const HERRAMIENTAS_CON_PAUSA = [
  'bomba', 'clava-el-tiempo', 'colores', 'cuantos-hay', 'd50', 'dibuja', 'director-orquesta',
  'estatua-son', 'flechas', 'go-nogo', 'list-sorting', 'maleta', 'matrix', 'mimica',
  'ojo-lince', 'palabra-prohibida', 'quien-soy', 'ritmo-dos', 'semaforo-mesa', 'simon', 'sin-vocales',
  'sonidos', 'verdad-o-trola'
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
