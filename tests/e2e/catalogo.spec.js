import { test, expect } from '@playwright/test';

const MENU = '/src/herramientas/vanilla/dashboard.html';
const css = { status: 200, contentType: 'text/css', body: '' };

test.beforeEach(async ({ page }) => {
  if (process.env.CAPTURAS) return;
  await page.route('**://fonts.googleapis.com/**', ruta => ruta.fulfill(css));
  await page.route('**://fonts.gstatic.com/**', ruta => ruta.fulfill(css));
});

for (const [viejo, nuevo] of [['search', 'cuantos-hay'], ['trace', 'dibuja'], ['fluency', 'bomba'], ['mini-coreografia', 'director-orquesta'], ['manos-compas', 'director-orquesta']]) {
  test(`la dirección antigua de ${viejo} lleva a ${nuevo}`, async ({ page }) => {
    await page.goto(`/src/herramientas/vanilla/tools/${viejo}/index.html`);
    await page.waitForURL(`**/tools/${nuevo}/index.html`);
    await expect(page.locator('#btnPlayPause')).toBeVisible();
  });
}

test('el menú filtra por familia, busca y abre el juego', async ({ page }) => {
  await page.goto(MENU);
  const visibles = page.locator('.tool-card:visible');
  await expect(visibles).toHaveCount(24);
  for (const [familia, cuantos] of [['palabras', 8], ['reflejos', 6], ['memoria', 6], ['movimiento', 4]]) {
    await page.click(`.filter-btn[data-filter="${familia}"]`);
    await expect(visibles).toHaveCount(cuantos);
  }
  await page.click('.filter-btn[data-filter="all"]');
  await page.fill('#searchInput', 'bomba');
  await expect(visibles).toHaveCount(1);
  await visibles.first().click();
  await page.waitForURL('**/tools/bomba/index.html');
});

for (const [ancho, alto] of [[360, 740], [800, 1280], [1280, 800]]) {
  test(`menú y portada a ${ancho} px sin desbordes ni textos cortados`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    for (const [nombre, ruta] of [['menu', MENU], ['portada', '/index.html']]) {
      await page.goto(ruta);
      // Sin la fuente, el nombre del icono ocupa más que el icono.
      if (!process.env.CAPTURAS) await page.addStyleTag({ content: '.material-symbols-sharp { width: 1em; height: 1em; overflow: hidden; }' });
      await page.evaluate(() => document.fonts.ready);
      if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${nombre}-${ancho}.png`, fullPage: true });
      expect(await page.evaluate(() => {
        const malos = document.documentElement.scrollWidth > innerWidth ? ['desborde horizontal'] : [];
        document.querySelectorAll('.filter-btn, .tool-card, .tool-title, .category-header h2, .benefit-card').forEach(e => {
          const r = e.getBoundingClientRect();
          if (e.scrollWidth > e.clientWidth + 1 || r.right > innerWidth + 1) malos.push(e.textContent.trim().slice(0, 30));
          if (e.matches('.filter-btn') && r.height < 43.5) malos.push(`filtro bajo ${r.height}`);
        });
        return malos;
      }), nombre).toEqual([]);
    }
  });
}
