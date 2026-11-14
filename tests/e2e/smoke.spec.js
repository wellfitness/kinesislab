import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';

const TOOLS = [
  'arrows', 'boxing', 'clock', 'colores', 'comba', 'd50',
  'flechas', 'fluency', 'go-nogo', 'list-sorting', 'matrix',
  'memoria', 'nback', 'reactive', 'search', 'simon', 'sonidos',
  'sort', 'timers', 'trace', 'tracking'
];

const PAGES = [
  { name: 'landing', path: '/index.html' },
  { name: 'dashboard', path: '/src/herramientas/vanilla/dashboard.html' },
  { name: 'acerca', path: '/src/herramientas/vanilla/acerca.html' },
  { name: 'ranking', path: '/src/herramientas/vanilla/ranking.html' },
  ...TOOLS.map(t => ({ name: `tool:${t}`, path: `/src/herramientas/vanilla/tools/${t}/index.html` }))
];

for (const p of PAGES) {
  test(`${p.name} carga sin errores de consola`, async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];

    // La prueba no debe depender de la red externa. Una hoja de estilos de
    // Google Fonts bloquea DOMContentLoaded, así que si la red falla o va
    // lenta la navegación se queda colgada hasta el timeout de 30 s y la
    // prueba falla de forma intermitente y siempre en una página distinta.
    // Se responde con una hoja vacía: sin reglas @font-face el navegador ni
    // siquiera pide los ficheros de fuente, y no queda ningún error en consola.
    const emptyCss = { status: 200, contentType: 'text/css', body: '' };
    await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
    await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));

    page.on('console', msg => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignorar fallos triviales en servidor estatico Python (sin SW, sin .well-known en local)
        if (text.includes('Failed to load resource') && text.match(/(manifest\.json|favicon|apple-touch|sw\.js|assetlinks)/)) return;
        consoleErrors.push(text);
      }
    });
    page.on('pageerror', err => pageErrors.push(err.message));

    const response = await page.goto(p.path, { waitUntil: 'domcontentloaded' });
    expect(response, `${p.name}: sin response`).not.toBeNull();
    expect(response.status(), `${p.name}: status ${response.status()}`).toBeLessThan(400);

    // dar tiempo a scripts diferidos
    await page.waitForTimeout(400);

    expect(pageErrors, `${p.name} page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `${p.name} console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });
}

// Finalizar tiene que parar el motor de la sesión, no solo guardar el
// resultado. Antes, en comba y boxing el botón rojo de finalizar dejaba el
// motor corriendo (F7).
for (const tool of ['comba', 'boxing']) {
  test(`${tool}: finalizar detiene el motor`, async ({ page }) => {
    await page.goto(`/src/herramientas/vanilla/tools/${tool}/index.html`);
    await page.click('#btnPlayPause');
    await page.waitForTimeout(2500);
    await page.evaluate(() => tool.finalize());
    expect(await page.evaluate(() => tool.isRunning)).toBe(false);
    await expect(page.locator('#playText')).toHaveText('EMPEZAR');
  });

  test(`${tool}: el botón de parada deja el motor parado y muestra resultados`, async ({ page }) => {
    await page.goto(`/src/herramientas/vanilla/tools/${tool}/index.html`);
    await page.click('#btnPlayPause');

    // El panel de resultados solo aparece a partir de tres ensayos. En una
    // sesión real los registra la voz y el cronómetro de la herramienta,
    // pero aquí se registran directamente para que la comprobación no
    // dependa de la locución del navegador.
    await page.waitForFunction(() => window.SessionStats && SessionStats.session.inProgress());
    await page.evaluate(() => {
      for (let i = 0; i < 3; i++) SessionStats.session.recordTrial({ stimulus: 'ensayo' });
    });

    await page.click('#btnPlayPause');
    expect(await page.evaluate(() => tool.isRunning)).toBe(false);
    await expect(page.locator('#playText')).toHaveText('EMPEZAR');
    await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
  });
}

// ── Sin conexión (F5) ─────────────────────────────────────────────────────
// El service worker guarda el sitio para que siga funcionando sin red. Las
// páginas piden los archivos compartidos con una búsqueda de versión (?v=)
// que la precaché no lleva, así que sin ese respaldo la herramienta se
// abre sin estilos.
//
// La prueba levanta su propio servidor y lo apaga antes de abrir la
// herramienta. Si no se apaga, el service worker puede descargar los
// archivos de la red y la comprobación valdría igual con el fallo y sin él.
const PUERTO_SIN_RED = 4182;

async function esperarServidor(url) {
  for (let intento = 0; intento < 40; intento++) {
    try {
      const respuesta = await fetch(url);
      if (respuesta.ok) return true;
    } catch (error) {
      // Todavía no está levantado.
    }
    await new Promise(r => setTimeout(r, 150));
  }
  return false;
}

test('sin conexión, una herramienta que no se ha abierto carga sus estilos y su logo', async ({ browser }) => {
  const servidor = spawn('python', ['scripts/serve.py', String(PUERTO_SIN_RED)], { stdio: 'ignore' });
  const base = `http://127.0.0.1:${PUERTO_SIN_RED}`;
  const context = await browser.newContext();

  try {
    expect(await esperarServidor(`${base}/index.html`), 'el servidor de la prueba no arranca').toBe(true);

    const inicial = await context.newPage();
    // El registro se hace desde la landing porque no pide el logo de la
    // cabecera. Así, que el logo esté en la caché solo puede deberse a la
    // precaché del service worker, y no a una descarga suelta.
    await inicial.goto(`${base}/index.html`, { waitUntil: 'load' });
    await inicial.evaluate(() => navigator.serviceWorker.ready);
    await inicial.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    // La precaché tiene que estar completa antes de cortar la red, si no la
    // prueba dependería de en qué momento se corta. La espera es explícita,
    // con su propio bucle, porque no se puede comprobar dentro de una
    // espera de página.
    let precacheCompleta = false;
    for (let intento = 0; intento < 100 && !precacheCompleta; intento++) {
      precacheCompleta = await inicial.evaluate(async () => {
        const nombres = await caches.keys();
        if (!nombres.length) return false;
        const claves = await (await caches.open(nombres[0])).keys();
        return claves.some(r => r.url.includes('tool-base.css')) &&
               claves.some(r => r.url.includes('logo-negro.webp'));
      });
      if (!precacheCompleta) await new Promise(r => setTimeout(r, 200));
    }
    expect(precacheCompleta, 'la precaché del service worker no se ha completado').toBe(true);

    // Se corta la red de verdad: se apaga el servidor y además se pone el
    // contexto en modo sin conexión.
    servidor.kill('SIGTERM');
    await new Promise(r => setTimeout(r, 800));
    await context.setOffline(true);

    const tool = await context.newPage();
    await tool.goto(`${base}/src/herramientas/vanilla/tools/go-nogo/index.html`, { waitUntil: 'load' });

    const estilos = await tool.evaluate(() => {
      const cabecera = document.querySelector('.exec-header');
      const hojas = Array.from(document.styleSheets).filter(s => (s.href || '').includes('tool-base.css'));
      let reglas = 0;
      hojas.forEach(s => { try { reglas += s.cssRules.length; } catch (e) { /* hoja no disponible */ } });
      const logo = document.querySelector('.exec-header-logo');
      return {
        displayCabecera: cabecera ? getComputedStyle(cabecera).display : null,
        reglasToolBase: reglas,
        anchoLogo: logo ? logo.naturalWidth : 0
      };
    });

    expect(estilos.displayCabecera, 'la cabecera no tiene los estilos de tool-base.css').toBe('flex');
    expect(estilos.reglasToolBase, 'tool-base.css no está cargado').toBeGreaterThan(0);
    expect(estilos.anchoLogo, 'el logo no se ha cargado').toBeGreaterThan(0);
  } finally {
    servidor.kill('SIGTERM');
    await context.close();
  }
});

// Los iconos de Material vienen de Google Fonts, que es otro dominio, y el
// service worker solo guarda lo del propio dominio. Sin red, los iconos
// salen como texto. Servir las fuentes desde el dominio propio añade unos
// 917 kB al sitio, así que la decisión es de Elena (F5, pendiente) y esta
// comprobación espera su respuesta.
test.fixme('sin conexión, los iconos de Material se ven como iconos y no como texto', async ({ browser }) => {
  const context = await browser.newContext();
  const dashboard = await context.newPage();

  await dashboard.goto('/src/herramientas/vanilla/dashboard.html', { waitUntil: 'load' });
  await dashboard.evaluate(() => navigator.serviceWorker.ready);
  await dashboard.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

  await context.setOffline(true);

  const tool = await context.newPage();
  await tool.goto('/src/herramientas/vanilla/tools/go-nogo/index.html', { waitUntil: 'load' });

  const icono = await tool.evaluate(async () => {
    const el = document.querySelector('.exec-header .material-symbols-sharp');
    if (!el) return null;
    const cs = getComputedStyle(el);
    await document.fonts.ready;
    return {
      ancho: el.getBoundingClientRect().width,
      tamano: parseFloat(cs.fontSize),
      fuenteDisponible: document.fonts.check('24px "Material Symbols Sharp"')
    };
  });

  expect(icono, 'no hay ningún icono Material en la cabecera').not.toBeNull();
  expect(icono.fuenteDisponible, 'la fuente de iconos no está disponible sin conexión').toBe(true);
  // Un icono ocupa lo que su tamaño de letra. Si la fuente no está, sale el
  // texto de la ligadura y ocupa varias veces ese ancho.
  expect(icono.ancho, 'el icono se está mostrando como texto').toBeLessThanOrEqual(icono.tamano * 1.6);

  await context.close();
});

// ── Con red manda la red, no el respaldo de la precaché ──────────────────
// Las páginas piden los archivos compartidos con una búsqueda de versión
// (?v=) que la precaché no lleva, así que la copia exacta no aparece y
// entraba el respaldo. Si el respaldo se sirve antes de esperar a la red,
// justo después de actualizar se puede quedar con un archivo viejo aunque
// haya red. Con red, tiene que servir la copia de la red.
const PUERTO_CON_RED = 4183;

test('con red se sirve la versión de la red y no la del respaldo de la precaché', async ({ browser }) => {
  const servidor = spawn('python', ['scripts/serve.py', String(PUERTO_CON_RED)], { stdio: 'ignore' });
  const base = `http://127.0.0.1:${PUERTO_CON_RED}`;
  const context = await browser.newContext();

  try {
    expect(await esperarServidor(`${base}/index.html`), 'el servidor de la prueba no arranca').toBe(true);

    const pagina = await context.newPage();
    await pagina.goto(`${base}/index.html`, { waitUntil: 'load' });
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    await pagina.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    let precacheCompleta = false;
    for (let intento = 0; intento < 100 && !precacheCompleta; intento++) {
      precacheCompleta = await pagina.evaluate(async () => {
        const nombres = await caches.keys();
        if (!nombres.length) return false;
        const claves = await (await caches.open(nombres[0])).keys();
        return claves.some(r => r.url.includes('tool-config.js'));
      });
      if (!precacheCompleta) await new Promise(r => setTimeout(r, 200));
    }
    expect(precacheCompleta, 'la precaché del service worker no se ha completado').toBe(true);

    // Se planta en la precaché una copia vieja del archivo, marcada, para
    // poder distinguirla de la que sirve la red.
    const plantado = await pagina.evaluate(async () => {
      const nombres = await caches.keys();
      const cache = await caches.open(nombres[0]);
      const url = new URL('/assets/js/tool-config.js', location.href).href;
      await cache.put(url, new Response('/* COPIA VIEJA DE LA PRECACHE */'));
      return url;
    });

    const cuerpo = await pagina.evaluate(async (plantada) => {
      const url = plantada + '?v=2.1.0&prueba=red';
      const respuesta = await fetch(url);
      return { status: respuesta.status, texto: await respuesta.text() };
    }, plantado);

    expect(cuerpo.status, 'la petición con red no devuelve respuesta').toBeLessThan(400);
    expect(cuerpo.texto, 'se ha servido el respaldo de la precaché en vez de la red')
      .not.toContain('COPIA VIEJA DE LA PRECACHE');
    expect(cuerpo.texto, 'no se ha servido el archivo real de la red')
      .toContain('KinesisConfig');
  } finally {
    servidor.kill('SIGTERM');
    await context.close();
  }
});
