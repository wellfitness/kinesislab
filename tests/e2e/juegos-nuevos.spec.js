import { test, expect } from '@playwright/test';
import { abrir, listo, puntos } from './ayudas-mesa.js';

const esquina = (page, n) => page.locator(`.mesa-corner--${n}`);
const tocar = (page, n) => esquina(page, n).dispatchEvent('pointerdown');
const responder = (page, n, bien) => page.evaluate(([n, bien]) => {
  const { options, answer } = tool.round;
  const valor = options.find(o => (o === answer) === bien);
  [...document.querySelectorAll(`.mesa-corner--${n} .mesa-choice`)].find(b => b.textContent === String(valor))
    .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
}, [n, bien]);
const preguntar = page => page.clock.runFor(5000);
const empezar = async (page, juego, ajustes) => {
  await abrir(page, juego, ajustes);
  await page.click('#btnPlayPause');
  await listo(page);
};
const historial = (page, juego) => page.evaluate(id => SessionStats.history.getRecent(id, 9).length, juego);

// ---------- ¿Cuántos Hay? ----------
test('cuantos-hay: puntúa quien acierta primero y nadie contesta con los dibujos a la vista', async ({ page }) => {
  await empezar(page, 'cuantos-hay', { playersSelect: '3', turnsSelect: '3' });
  await page.clock.runFor(2500);
  await expect(page.locator('.mesa-choice:visible:enabled')).toHaveCount(0);
  const total = await page.evaluate(() => tool.round.items.length);
  await expect(page.locator('.hay-icon')).toHaveCount(total);
  await preguntar(page);
  await expect(page.locator('.mesa-choice:visible:enabled')).toHaveCount(12);
  await expect(page.locator('.hay-icon')).toHaveCount(1);
  await page.evaluate(() => {
    const botones = [2, 1].map(n => [...document.querySelectorAll(`.mesa-corner--${n} .mesa-choice`)]
      .find(b => b.textContent === String(tool.round.answer)));
    botones.forEach(b => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  });
  expect(await puntos(page)).toEqual(['0', '1', '0']);
  await expect(esquina(page, 2)).toHaveClass(/is-current/);
});

test('cuantos-hay: quien falla no vuelve a contestar en esa ronda, y a la siguiente sí', async ({ page }) => {
  await empezar(page, 'cuantos-hay', { playersSelect: '2', turnsSelect: '3' });
  await preguntar(page);
  await responder(page, 1, false);
  await expect(esquina(page, 1)).toContainText('Fallo');
  await responder(page, 1, true);
  expect(await puntos(page)).toEqual(['0', '0']);
  await responder(page, 2, false);
  await expect(page.locator('.hay-prompt').last()).toContainText('Nadie lo ha visto');
  await page.clock.runFor(3100);
  await preguntar(page);
  await responder(page, 1, true);
  expect(await puntos(page)).toEqual(['1', '0']);
});

test('cuantos-hay: parar con los dibujos a la vista reparte otros al volver', async ({ page }) => {
  await empezar(page, 'cuantos-hay', { playersSelect: '2' });
  await page.clock.runFor(2500);
  await page.click('#btnPlayPause');
  await expect(page.locator('.hay-icon')).toHaveCount(0);
  await page.clock.runFor(6000);
  await expect(page.locator('.hay-icon')).toHaveCount(0);
  await page.click('#btnPlayPause');
  await expect(page.locator('.hay-icon')).toHaveCount(1);
  await preguntar(page);
  await responder(page, 1, true);
  expect(await puntos(page)).toEqual(['1', '0']);
});

test('cuantos-hay: a solas cuenta aciertos, y en pausa no se reparte nada', async ({ page }) => {
  await abrir(page, 'cuantos-hay');
  await page.click('#btnPlayPause');
  for (const bien of [true, true, false]) {
    await preguntar(page);
    await page.evaluate(bien => {
      const valor = tool.round.options.find(o => (o === tool.round.answer) === bien);
      [...document.querySelectorAll('#soloChoices .mesa-choice')].find(b => b.textContent === String(valor)).click();
    }, bien);
    if (bien) await page.clock.runFor(3100);
  }
  await expect(page.locator('#statHits')).toHaveText('2');
  await expect(page.locator('#statRounds')).toHaveText('3');
  await expect(page.locator('#statStreak')).toHaveText('0');
  await page.click('#btnPlayPause');
  await page.clock.runFor(8000);
  expect(await page.evaluate(() => tool.phase)).toBe('reveal');
  await page.click('#btnPlayPause');
  expect(await page.evaluate(() => tool.phase)).toBe('target');
  await page.click('#btnFinalize');
  await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
});

// ---------- Clava el Tiempo ----------
test('clava-el-tiempo: no se ve ningún tiempo hasta que paran todos y gana el más cercano', async ({ page }) => {
  await empezar(page, 'clava-el-tiempo', { playersSelect: '3', turnsSelect: '3' });
  await tocar(page, 1);
  await expect(esquina(page, 1)).toContainText('Jugador 1');
  await page.clock.runFor(1800);
  await page.clock.runFor(9000);
  await tocar(page, 1);
  await expect(esquina(page, 1)).toContainText('Parado');
  await page.clock.runFor(700);
  await tocar(page, 2);
  expect(await page.locator('.mesa').textContent()).not.toMatch(/\d,\d/);
  await page.clock.runFor(1500);
  await tocar(page, 3);
  await expect(esquina(page, 1)).toContainText(/9,\d\d s/);
  await expect(esquina(page, 3)).toContainText(/11,\d\d s/);
  expect(await puntos(page)).toEqual(['0', '1', '0']);
});

test('clava-el-tiempo: un empate puntúa a los dos, y quien no para no puntúa', async ({ page }) => {
  await empezar(page, 'clava-el-tiempo', { playersSelect: '3', turnsSelect: '3' });
  await page.clock.runFor(1800);
  await page.evaluate(() => { tool.stops.set(1, 9800); tool.stops.set(2, 10200); mesa.block(1, ''); mesa.block(2, ''); });
  await page.clock.runFor(20100);
  expect(await puntos(page)).toEqual(['1', '1', '0']);
  await expect(esquina(page, 3)).toContainText('Sin parar');
  await expect(page.locator('.mesa-corner.is-current')).toHaveCount(2);
  await expect(esquina(page, 1)).toHaveCSS('border-top-style', 'solid');
});

test('clava-el-tiempo: en Freno de mano pasarse de la zona da cero', async ({ page }) => {
  await empezar(page, 'clava-el-tiempo', { modeSelect: 'freno', playersSelect: '2', turnsSelect: '3' });
  await page.clock.runFor(1800);
  await page.evaluate(() => {
    const { zone, durationMs } = tool.round;
    tool.stops.set(1, (zone.end + 1) / 100 * durationMs);
    tool.stops.set(2, zone.start / 2 / 100 * durationMs);
    tool.endRound();
  });
  await expect(esquina(page, 1)).toContainText('Se pasa');
  await expect(esquina(page, 2)).toContainText('Corto');
  expect(await puntos(page)).toEqual(['0', '1']);
  await expect(page.locator('.clava-mark')).toHaveCount(2);
});

test('clava-el-tiempo: pausar a mitad de cuenta la repite entera para todos', async ({ page }) => {
  await empezar(page, 'clava-el-tiempo', { playersSelect: '2', turnsSelect: '3' });
  await page.clock.runFor(6000);
  await tocar(page, 1);
  await page.click('#btnPlayPause');
  await page.clock.runFor(30000);
  expect(await puntos(page)).toEqual(['0', '0']);
  await page.click('#btnPlayPause');
  await expect(esquina(page, 1)).toContainText('Jugador 1');
  await page.clock.runFor(1800);
  expect(await page.evaluate(() => tool.phase)).toBe('running');
});

test('clava-el-tiempo: a solas guarda la mejor distancia', async ({ page }) => {
  await abrir(page, 'clava-el-tiempo');
  await page.click('#btnPlayPause');
  for (const espera of [9000, 9900, 5000]) {
    await page.clock.runFor(1800);
    await page.clock.runFor(espera);
    await page.locator('#btnStop').dispatchEvent('pointerdown');
    await expect(page.locator('#btnStop')).toHaveText('Otra vez');
    if (espera !== 5000) await page.locator('#btnStop').dispatchEvent('pointerdown');
  }
  await expect(page.locator('#statTries')).toHaveText('3');
  await expect(page.locator('#statBest')).toHaveText(/^0,\d\d s$/);
  await page.click('#btnFinalize');
  await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
});

// ---------- Sin Vocales ----------
test('sin-vocales: tiene la palabra quien toca antes y el grupo decide', async ({ page }) => {
  await empezar(page, 'sin-vocales', { playersSelect: '3', turnsSelect: '3' });
  const solucion = await page.evaluate(() => tool.card.phrase);
  await expect(page.locator('.sv-clue').last()).not.toHaveText(solucion);
  await tocar(page, 3);
  await tocar(page, 1);
  await expect(page.locator('.sv-status').last()).toContainText('Jugador 3');
  await expect(page.locator('#btnRight')).toBeHidden();
  await page.clock.runFor(5500);
  await expect(page.locator('.sv-clue').last()).toHaveText(solucion);
  await page.click('#btnRight');
  expect(await puntos(page)).toEqual(['0', '0', '1']);
  await page.clock.runFor(1300);
  await tocar(page, 1);
  await page.clock.runFor(400);
  await page.click('#btnSolution');
  await page.click('#btnWrong');
  expect(await puntos(page)).toEqual(['0', '0', '1']);
  await page.clock.runFor(1300);
  await page.click('#btnNobody');
  await page.clock.runFor(3100);
  await expect(page.locator('#mesaWinner')).toHaveText('¡Gana Jugador 3!');
  expect(await historial(page, 'sin-vocales')).toBe(0);
});

test('sin-vocales: en pausa no corren los 5 segundos ni se puede puntuar', async ({ page }) => {
  await empezar(page, 'sin-vocales', { playersSelect: '2' });
  await tocar(page, 2);
  await page.clock.runFor(3000);
  await page.click('#btnPlayPause');
  await page.clock.runFor(9000);
  expect(await page.evaluate(() => tool.phase)).toBe('answering');
  await page.click('#btnPlayPause');
  await page.clock.runFor(1000);
  expect(await page.evaluate(() => tool.phase)).toBe('answering');
  await page.clock.runFor(1500);
  expect(await page.evaluate(() => tool.phase)).toBe('solution');
  await page.click('#btnPlayPause');
  await page.click('#btnRight');
  expect(await puntos(page)).toEqual(['0', '0']);
});

test('sin-vocales: a solas se mira la solución y uno mismo se puntúa', async ({ page }) => {
  await abrir(page, 'sin-vocales', { themeSelect: 'cine' });
  await page.click('#btnPlayPause');
  await expect(page.locator('.sv-theme').last()).toHaveText('Película');
  await page.click('#btnSolution');
  await page.click('#btnRight');
  await page.click('#btnSolution');
  await page.click('#btnWrong');
  await expect(page.locator('#statHits')).toHaveText('1');
  await expect(page.locator('#statRounds')).toHaveText('2');
});

test('quien se sienta enfrente lee la pista del derecho', async ({ page }) => {
  await empezar(page, 'sin-vocales', { playersSelect: '2' });
  await expect(page.locator('.mesa-mirror')).toBeVisible();
  await expect(page.locator('.mesa-mirror .sv-clue')).toHaveText(await page.locator('.sv-clue').last().textContent());
  await page.click('#btnPlayPause');
  await page.selectOption('#seatsSelect', 'lado');
  await expect(page.locator('.mesa-mirror')).toBeHidden();
});

// ---------- Medidas ----------
const LARGA = () => { tool.card = { theme: 'dichos', phrase: 'Perro ladrador, poco mordedor' }; tool.setPhase(tool.phase); };
const MEDIR = {
  'cuantos-hay': {
    ajustes: {},
    pasos: {
      dibujos: async page => { await page.clock.runFor(1900); },
      pregunta: async page => { await page.clock.runFor(3100); },
      final: async (page, varios) => {
        if (varios) await responder(page, 2, true);
        else await page.evaluate(() => tool.answer(tool.round.answer));
      }
    }
  },
  'clava-el-tiempo': {
    ajustes: {},
    pasos: {
      ya: async page => { await page.clock.runFor(1900); },
      final: async page => { await page.clock.runFor(20100); }
    }
  },
  'clava-el-tiempo freno': {
    ajustes: { modeSelect: 'freno' },
    pasos: {
      ya: async page => { await page.clock.runFor(2900); },
      final: async (page, varios) => {
        for (const n of varios ? [1, 2, 3] : [1]) await page.evaluate(n => tool.stop(n), n);
        await page.evaluate(() => { if (tool.phase === 'running') tool.endRound(); });
      }
    }
  },
  'sin-vocales': {
    ajustes: {},
    pasos: {
      pista: async page => { await page.evaluate(LARGA); },
      palabra: async (page, varios) => { if (varios) await tocar(page, 4); },
      solucion: async page => { await page.click('#btnSolution'); }
    }
  }
};
const PIEZAS = '.hay-field, .hay-prompt, #soloChoices, .clava-msg, .clava-bar, .clava-icon, #btnStop, .sv-card, .sv-clock, .sv-actions';

for (const [ancho, alto] of [[360, 640], [360, 740], [740, 360], [800, 1280], [1280, 800]]) {
  for (const [nombre, { ajustes, pasos }] of Object.entries(MEDIR)) {
    for (const jugadores of ['1', '2', '4']) {
      test(`${nombre} a ${ancho}x${alto} con ${jugadores}: cabe todo y sin solaparse`, async ({ page }) => {
        const varios = jugadores !== '1';
        await page.setViewportSize({ width: ancho, height: alto });
        await abrir(page, nombre.split(' ')[0], { ...ajustes, playersSelect: jugadores });
        await page.evaluate(() => document.fonts.ready);
        const fuera = () => page.evaluate(piezas => {
          const escena = document.getElementById('stimulusContainer').getBoundingClientRect();
          const malos = document.documentElement.scrollWidth > innerWidth ? ['desborde horizontal'] : [];
          const cajas = [...document.querySelectorAll(piezas)].map(e => ({ e, r: e.getBoundingClientRect() })).filter(c => c.r.width && c.r.height);
          for (const { e, r } of cajas) {
            const id = e.id || e.className;
            if (r.top < escena.top - 1 || r.bottom > escena.bottom + 1 || r.left < escena.left - 1 || r.right > escena.right + 1) malos.push(`${id} ${Math.round(r.top)}-${Math.round(r.bottom)} en ${Math.round(escena.top)}-${Math.round(escena.bottom)}`);
            if (e.scrollWidth > e.clientWidth + 1 && !e.matches('.clava-bar, .hay-field, .clava-icon')) malos.push(`${id} se corta`);
          }
          for (let i = 0; i < cajas.length; i++) {
            for (let j = i + 1; j < cajas.length; j++) {
              const a = cajas[i].r, b = cajas[j].r;
              if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) malos.push(`${cajas[i].e.className} pisa ${cajas[j].e.className}`);
            }
          }
          document.querySelectorAll('.mesa-corner, .mesa-choice, .mesa-setup select, .exec-toolbar button, .exec-toolbar select, .sv-actions button, #btnStop').forEach(e => {
            const r = e.getBoundingClientRect();
            if (!r.width) return;
            if (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.height < 43.5 || r.width < 43.5) malos.push(`${e.id || e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
          });
          document.querySelectorAll('.mesa-corner').forEach(e => {
            if (e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) malos.push(`${e.className} se corta`);
          });
          const campo = document.querySelector('.hay-field');
          if (campo && campo.offsetWidth) {
            const c = campo.getBoundingClientRect();
            if (c.height < 130) malos.push(`campo bajo ${Math.round(c.height)}`);
            campo.querySelectorAll('.hay-icon').forEach(i => {
              const r = i.getBoundingClientRect();
              const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, m = i.offsetWidth / 2 - 2;
              if (x - m < c.left || x + m > c.right || y - m < c.top || y + m > c.bottom) malos.push('dibujo cortado');
            });
          }
          return [...new Set(malos)];
        }, PIEZAS);
        const comprobar = async paso => {
          if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${nombre.replace(' ', '-')}-${jugadores}-${ancho}-${alto}-${paso}.png` });
          expect(await fuera(), paso).toEqual([]);
        };
        await comprobar('inicio');
        await page.click('#btnPlayPause');
        if (varios) await listo(page);
        for (const [paso, hacer] of Object.entries(pasos)) {
          await hacer(page, varios);
          await comprobar(paso);
        }
      });
    }
  }
}
