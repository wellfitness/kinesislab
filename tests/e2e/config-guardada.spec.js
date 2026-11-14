import { test, expect } from '@playwright/test';

const emptyCss = { status: 200, contentType: 'text/css', body: '' };

async function prepare(page) {
  await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
  await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));
}

// Un control de configuración se cambia como lo haría la usuaria, con
// 'input' al moverlo y 'change' al soltarlo.
async function cambiarCampo(page, selector, valor) {
  await page.evaluate(({ sel, val }) => {
    const el = document.querySelector(sel);
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { sel: selector, val: valor });
}

test('go-nogo: recuerda modo, nivel y tiempo al recargar', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/go-nogo/index.html');

  await page.selectOption('#levelSelect', 'distractors');
  await page.selectOption('select[name="speed"]', '1200');
  await page.selectOption('#modeSelect', 'voice');

  await page.reload();

  await expect(page.locator('#levelSelect')).toHaveValue('distractors');
  await expect(page.locator('select[name="speed"]')).toHaveValue('1200');
  await expect(page.locator('#modeSelect')).toHaveValue('voice');

  // La herramienta queda en el estado coherente con lo recuperado.
  const estado = await page.evaluate(() => ({
    nivel: tool.currentLevel,
    modo: tool.currentMode,
    tiempo: tool.currentSpeed
  }));
  expect(estado.nivel).toBe('distractors');
  expect(estado.modo).toBe('voice');
  expect(estado.tiempo).toBe(1200);
});

test('clock: recuerda la variante y el tiempo al recargar', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/clock/index.html');

  await page.selectOption('select[name="variant"]', 'tb-24h');
  await page.selectOption('select[name="speed"]', '3000');

  await page.reload();

  await expect(page.locator('select[name="variant"]')).toHaveValue('tb-24h');
  await expect(page.locator('select[name="speed"]')).toHaveValue('3000');

  const estado = await page.evaluate(() => ({
    modo: tool.mode,
    formato: tool.format,
    tiempo: tool.currentSpeed
  }));
  expect(estado.modo).toBe('tb');
  expect(estado.formato).toBe('24h');
  expect(estado.tiempo).toBe(3000);
});

test('boxing: recuerda los golpes y los defensivos al recargar', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/boxing/index.html');

  await cambiarCampo(page, '#punchCount', '8');
  await page.check('#includeDefensive');

  await page.reload();

  await expect(page.locator('#punchCount')).toHaveValue('8');
  await expect(page.locator('#includeDefensive')).toBeChecked();
  await expect(page.locator('#lblPunch')).toHaveText('8');

  const estado = await page.evaluate(() => ({
    golpes: tool.settings.punchCount,
    defensivos: tool.settings.includeDefensive
  }));
  expect(estado.golpes).toBe(8);
  expect(estado.defensivos).toBe(true);
});

test('timers: recuerda la duración y las rondas de los temporizadores al recargar', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/timers/index.html');

  await cambiarCampo(page, '#cfgEmomInterval', '90');
  await cambiarCampo(page, '#cfgEmomRounds', '6');
  await cambiarCampo(page, '#cfgIntWork', '40');
  await cambiarCampo(page, '#cfgAmrapMin', '20');

  await page.reload();

  await expect(page.locator('#cfgEmomInterval')).toHaveValue('90');
  await expect(page.locator('#cfgEmomRounds')).toHaveValue('6');
  await expect(page.locator('#cfgIntWork')).toHaveValue('40');
  await expect(page.locator('#cfgAmrapMin')).toHaveValue('20');

  // La configuración recuperada es la que usa la herramienta al arrancar.
  const config = await page.evaluate(() => {
    tool.syncConfig();
    return {
      emomInterval: tool.config.emomInterval,
      emomRounds: tool.config.emomRounds,
      intervalWork: tool.config.intervalWork,
      amrapMinutes: tool.config.amrapMinutes
    };
  });
  expect(config.emomInterval).toBe(90);
  expect(config.emomRounds).toBe(6);
  expect(config.intervalWork).toBe(40);
  expect(config.amrapMinutes).toBe(20);
});

test('go-nogo: un valor guardado que ya no existe usa el valor por defecto', async ({ page }) => {
  await prepare(page);
  await page.goto('/src/herramientas/vanilla/tools/go-nogo/index.html');

  // Se simula una configuración de una versión anterior, con un nivel que ya
  // no está entre las opciones.
  await page.evaluate(() => {
    localStorage.setItem('kinesislab.config.go-nogo', JSON.stringify({ nivel: 'inexistente', tiempo: '1200' }));
  });

  await page.reload();

  await expect(page.locator('#levelSelect')).toHaveValue('basic');
  await expect(page.locator('select[name="speed"]')).toHaveValue('1200');
});

const HERRAMIENTAS = [
  'arrows', 'boxing', 'clock', 'colores', 'comba', 'd50', 'flechas', 'fluency',
  'go-nogo', 'list-sorting', 'matrix', 'memoria', 'nback', 'reactive', 'search',
  'simon', 'sonidos', 'sort', 'timers', 'trace', 'tracking'
];

function valoresDeConfiguracion(page) {
  return page.evaluate(() => {
    const valores = {};
    document.querySelectorAll('[data-session-hide]').forEach(marca => {
      const esControl = ['SELECT', 'INPUT', 'BUTTON'].includes(marca.tagName);
      const controles = esControl ? [marca] : marca.querySelectorAll('select, input');
      controles.forEach(el => {
        if (el.type === 'checkbox') valores[el.id] = el.checked;
        else if (el.tagName === 'SELECT' || el.type === 'range' || el.type === 'number') valores[el.id || el.name] = el.value;
      });
    });
    return valores;
  });
}

for (const herramienta of HERRAMIENTAS) {
  test(`${herramienta}: guarda y recupera su configuración sin errores`, async ({ page }) => {
    const errores = [];
    page.on('pageerror', error => errores.push(error.message));
    page.on('console', mensaje => {
      if (mensaje.type() === 'error') errores.push(mensaje.text());
    });

    await prepare(page);
    await page.goto(`/src/herramientas/vanilla/tools/${herramienta}/index.html`);

    // La usuaria toca cada control de configuración.
    await page.evaluate(() => {
      document.querySelectorAll('[data-session-hide]').forEach(marca => {
        const esControl = ['SELECT', 'INPUT'].includes(marca.tagName);
        const controles = esControl ? [marca] : marca.querySelectorAll('select, input');
        controles.forEach(el => {
          if (el.tagName !== 'SELECT') el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    });

    const antes = await valoresDeConfiguracion(page);
    // Se espera a que la configuración esté guardada. Si el módulo no llegó a
    // cargarse, la espera se agota y el error de consola lo explica.
    const guardado = await page
      .waitForFunction(nombre => localStorage.getItem('kinesislab.config.' + nombre), herramienta, { timeout: 5000 })
      .then(handle => handle.jsonValue())
      .catch(() => null);

    await page.reload();

    // Los errores de página se comprueban antes, para que un módulo que no
    // se cargó no quede tapado por el fallo del almacenamiento.
    expect(errores, `${herramienta}: ${errores.join(' | ')}`).toEqual([]);
    expect(guardado, `${herramienta}: la configuración no se ha guardado`).not.toBeNull();
    expect(await valoresDeConfiguracion(page)).toEqual(antes);
  });
}
