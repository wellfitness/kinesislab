import { test, expect } from '@playwright/test';
import { JUEGO, abrir, listo, hastaResponder, responder, seguir } from './ayudas-mesa.js';

// Las opciones que más sitio ocupan de cada juego.
const PREPARAR = {
  matrix: page => page.selectOption('select[name="level"]', '5'),
  memoria: page => page.selectOption('select[name="level"]', 'hard'),
  'list-sorting': page => page.selectOption('select[name="level"]', 'challenge'),
  'ojo-lince': page => page.selectOption('#sizeSelect', '10'),
  maleta: page => page.evaluate(() => { while (tool.scenarios[tool.scenarioIndex].title !== 'Escapada a la montaña') tool.newScenario(); })
};
const MODO = { 'semaforo-mesa': 'duelo', 'ojo-lince': 'duelo', colores: 'busca', 'ritmo-dos': 'duelo' };

// Lo que se ve en los juegos cara a cara y en los que no se responden con un botón.
const PASOS = {
  'semaforo-mesa': { luz: () => { clearTimeout(tool.roundTimer); tool.setLight(true); tool.setBanner('¡Ya!'); }, punto: () => tool.handleCorner(2) },
  'ojo-lince': { pista: () => tool.handleCorner(3) },
  colores: { color: () => { clearTimeout(tool.searchTimer); do tool.showSearchColor(); while (tool.searchColor.name !== 'AMARILLO'); }, punto: () => tool.handleCorner(2) },
  'ritmo-dos': { inventa: () => { for (let i = 0; i < 4; i++) tool.handlePad(i); } },
  mimica: {
    tarjeta: () => { tool.currentScene = 'Estornudar muy disimulado en misa'; tool.revealCard(); },
    actuar: () => tool.hideAndAct(),
    quien: () => tool.markSolved()
  },
  maleta: { pista: () => tool.showHint() }
};
const PIEZAS = '.simon-btn, .matrix-cell, .ordered-toggle, .d50-answer-btn, #d50Text, .answer-btn, .present-item, .correct-items, '
  + '.ident-choice-btn, .ident-feedback, .preview-btn, .go-circle, .go-label, .memoria-card, #btnMesaReady, .stimulus-instruction, '
  + '.semaforo-banner, .lince-item-btn, .lince-status, #coloresText, #btnOtherColor, .ritmo-pad, #ritmoStatus, #btnInventDone, '
  + '.mimica-card, .mimica-btn, .turn-pill, .scenario-card, .hint-box, .maleta-btn';
const JUEGOS = [...Object.keys(JUEGO), 'go-nogo', 'memoria', ...Object.keys(PASOS)];

for (const [ancho, alto] of [[360, 640], [360, 740], [740, 360], [800, 1280], [1280, 800]]) {
  for (const juego of JUEGOS) {
    test(`${juego} a ${ancho}x${alto}: cabe todo con 4 jugadores y sin solaparse`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      await abrir(page, juego, { ...(MODO[juego] && { modeSelect: MODO[juego] }), playersSelect: '4' });
      if (PREPARAR[juego]) await PREPARAR[juego](page);
      const fuera = () => page.evaluate(piezas => {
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
        document.querySelectorAll(piezas).forEach(e => {
          const r = e.getBoundingClientRect();
          if (!r.width || getComputedStyle(e).visibility === 'hidden') return;
          if (r.top < escena.top - 1 || r.bottom > escena.bottom + 1 || r.left < escena.left - 1 || r.right > escena.right + 1) malos.push(`${e.id || e.className} ${Math.round(r.top)}-${Math.round(r.bottom)} en ${Math.round(escena.top)}-${Math.round(escena.bottom)}`);
          if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) malos.push(`${e.id} pequeño ${r.width}x${r.height}`);
        });
        return malos;
      }, PIEZAS);
      const dir = process.env.CAPTURAS;
      const foto = async n => { if (dir) await page.screenshot({ path: `${dir}/${juego}-${ancho}-${alto}-${n}.png` }); };
      await foto('inicio');
      expect(await fuera(), 'inicio').toEqual([]);
      await page.click('#btnPlayPause');
      if (juego !== 'memoria') {
        await foto('relevo');
        expect(await fuera(), 'relevo').toEqual([]);
        await listo(page);
      }
      if (JUEGO[juego]) await hastaResponder(page, juego);
      else await page.clock.runFor(1200);
      await foto('turno');
      expect(await fuera(), 'turno').toEqual([]);
      if (JUEGO[juego]) {
        await responder(page, juego, false);
        await page.clock.runFor(500);
        await foto('fallo');
        expect(await fuera(), 'fallo').toEqual([]);
        await seguir(page);
      } else {
        for (const [nombre, paso] of Object.entries(PASOS[juego] || {})) {
          await page.evaluate(paso);
          await page.waitForTimeout(300);
          await foto(nombre);
          expect(await fuera(), nombre).toEqual([]);
        }
        await page.evaluate(() => mesa.match.addPoints(1, 2));
      }
      await page.click('#btnFinalize');
      await foto('final');
      const caja = await page.locator('#mesaPodium .info-modal').boundingBox();
      expect(caja.y).toBeGreaterThanOrEqual(0);
      expect(caja.y + caja.height).toBeLessThanOrEqual(alto);
      expect(await page.locator('#mesaPodium .info-modal').evaluate(e => e.scrollHeight - e.clientHeight), 'sin desplazar').toBeLessThanOrEqual(1);
    });
  }
}
