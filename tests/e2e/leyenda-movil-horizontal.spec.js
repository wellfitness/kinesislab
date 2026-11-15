import { test, expect } from '@playwright/test';

/**
 * En móvil horizontal la leyenda ocupa su propia columna y no puede tapar
 * el estímulo. El rectángulo del texto de la acción se mide con un Range,
 * no con la caja del elemento, y se fuerza la asociación más larga.
 */
const HERRAMIENTAS = [
  { id: 'colores', accion: 'coloresAction', leyenda: 'coloresLegend', asociaciones: 4 },
  { id: 'reactive', accion: 'reactiveAction', leyenda: 'reactiveLegend', asociaciones: 4 },
  { id: 'sonidos', accion: 'sonidosAction', leyenda: 'sonidosLegend', asociaciones: 3 }
];

const TAMANOS = [
  { ancho: 740, alto: 360 },
  { ancho: 568, alto: 320 },
  { ancho: 640, alto: 360 },
  { ancho: 915, alto: 412 }
];

for (const h of HERRAMIENTAS) {
  for (const t of TAMANOS) {
    test(`${h.id}: en horizontal ${t.ancho}x${t.alto} la leyenda no tapa la acción`, async ({ page }) => {
      // La prueba no debe depender de la red externa. Una hoja de estilos de
      // Google Fonts bloquea la carga de la página, así que si la red falla
      // la navegación se queda colgada. Se responde con una hoja vacía.
      const emptyCss = { status: 200, contentType: 'text/css', body: '' };
      await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
      await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));

      await page.setViewportSize({ width: t.ancho, height: t.alto });
      await page.goto(`/src/herramientas/vanilla/tools/${h.id}/index.html`);
      await page.click('#btnPlayPause');
      await page.waitForTimeout(500);

      await page.evaluate(({ accion, asociaciones }) => {
        for (let i = 0; i < asociaciones; i++) tool.updateAction(i, 'SENTADILLA');
        const el = document.getElementById(accion);
        el.textContent = 'SENTADILLA';
        el.style.opacity = '1';
      }, { accion: h.accion, asociaciones: h.asociaciones });
      await page.waitForTimeout(200);

      const m = await page.evaluate(({ accion, leyenda }) => {
        const rango = document.createRange();
        rango.selectNodeContents(document.getElementById(accion));
        const a = rango.getBoundingClientRect();
        const l = document.getElementById(leyenda).getBoundingClientRect();
        const area = document.getElementById('stimulusContainer').getBoundingClientRect();
        const filas = [...document.getElementById(leyenda).querySelectorAll('input')]
          .map(i => i.getBoundingClientRect());
        return {
          accion: { x: a.left, y: a.top, w: a.width, h: a.height },
          leyenda: { x: l.left, y: l.top, w: l.width, h: l.height },
          area: { y: area.top, h: area.height },
          filas: filas.map(f => ({ y: f.top, h: f.height })),
          vw: window.innerWidth,
          vh: window.innerHeight,
          scrollW: document.documentElement.scrollWidth
        };
      }, { accion: h.accion, leyenda: h.leyenda });

      const solapa = m.accion.x < m.leyenda.x + m.leyenda.w &&
        m.leyenda.x < m.accion.x + m.accion.w &&
        m.accion.y < m.leyenda.y + m.leyenda.h &&
        m.leyenda.y < m.accion.y + m.accion.h;

      expect(m.accion.w, 'la acción no se dibuja').toBeGreaterThan(0);
      expect(m.accion.h, 'la acción no se dibuja').toBeGreaterThan(0);
      expect(solapa, 'la leyenda se solapa con la acción').toBe(false);
      expect(m.accion.x, 'la acción se sale por la izquierda').toBeGreaterThanOrEqual(0);
      expect(m.accion.x + m.accion.w, 'la acción se sale por la derecha').toBeLessThanOrEqual(m.vw);
      expect(m.accion.y + m.accion.h, 'la acción se sale por abajo').toBeLessThanOrEqual(m.vh);
      expect(m.leyenda.y, 'la leyenda se sale por arriba').toBeGreaterThanOrEqual(0);
      expect(m.leyenda.y + m.leyenda.h, 'la leyenda no cabe en la pantalla').toBeLessThanOrEqual(m.vh);
      for (const f of m.filas) {
        expect(f.y, 'una fila de la leyenda queda recortada').toBeGreaterThanOrEqual(m.area.y - 1);
        expect(f.y + f.h, 'una fila de la leyenda queda recortada')
          .toBeLessThanOrEqual(m.area.y + m.area.h + 1);
      }
      expect(m.scrollW, 'la página desborda en horizontal').toBeLessThanOrEqual(m.vw);
    });
  }
}
