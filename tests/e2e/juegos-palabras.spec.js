import { test, expect } from '@playwright/test';
import { abrir, listo, puntos } from './ayudas-mesa.js';

const esquina = (page, n) => page.locator(`.mesa-corner--${n}`);
const tocar = (page, n) => esquina(page, n).dispatchEvent('pointerdown');
const titulo = page => page.locator('.reto-title').last();
const nota = page => page.locator('.reto-note').last();
const fase = page => page.evaluate(() => tool.phase);
const arrancar = async (page, juego, ajustes) => {
  await abrir(page, juego, ajustes);
  await page.click('#btnPlayPause');
};
const empezar = async (page, juego, ajustes) => {
  await arrancar(page, juego, ajustes);
  await listo(page);
};

// ---------- La Bomba ----------
test('bomba: solo pasa quien la tiene, sin relevos, y al estallar puntúan los demás', async ({ page }) => {
  await empezar(page, 'bomba', { playersSelect: '3', turnsSelect: '3' });
  const conBomba = page.locator('.bomba-icon:visible');
  await expect(conBomba).toHaveCount(1);
  await expect(esquina(page, 1).locator('.bomba-icon')).toBeVisible();
  await tocar(page, 2);
  await expect(esquina(page, 1).locator('.bomba-icon')).toBeVisible();
  await tocar(page, 1);
  await expect(esquina(page, 2).locator('.bomba-icon')).toBeVisible();
  await expect(page.locator('.mesa-handoff')).toBeHidden();
  await expect(page.locator('.reto-clock')).toBeHidden();
  expect(await page.locator('#turnSecs').textContent()).toBe('');
  await page.clock.runFor(19000);
  expect(await fase(page)).toBe('ticking');
  await page.clock.fastForward(26500);
  await expect(titulo(page)).toHaveText('¡Bum!');
  await expect(esquina(page, 2)).toContainText('¡Bum!');
  expect(await puntos(page)).toEqual(['1', '0', '1']);
  await tocar(page, 2);
  await page.clock.runFor(3600);
  await expect(page.locator('.mesa-handoff')).toBeHidden();
  await expect(esquina(page, 2).locator('.bomba-icon')).toBeVisible();
});

test('bomba: en Categorías cambia la letra en cada turno y en Rimas la palabra no', async ({ page }) => {
  await empezar(page, 'bomba', { playersSelect: '2' });
  const letra = await page.locator('.reto-big').last().textContent();
  const tema = await titulo(page).textContent();
  await tocar(page, 1);
  await expect(page.locator('.reto-big').last()).not.toHaveText(letra);
  await expect(titulo(page)).toHaveText(tema);
  await page.click('#btnPlayPause');
  await expect(titulo(page)).toHaveText('En pausa');
  await page.selectOption('#modeSelect', 'rimas');
  await page.click('#btnPlayPause');
  await listo(page);
  const rima = await titulo(page).textContent();
  await tocar(page, 1);
  await expect(titulo(page)).toHaveText(rima);
});

test('bomba: en pausa no corre la mecha ni pasa el turno', async ({ page }) => {
  await empezar(page, 'bomba', { playersSelect: '2' });
  await page.clock.runFor(5000);
  await page.click('#btnPlayPause');
  await tocar(page, 1);
  await page.clock.fastForward(90000);
  await page.click('#btnPlayPause');
  expect(await fase(page)).toBe('ticking');
  await expect(esquina(page, 1).locator('.bomba-icon')).toBeVisible();
  await page.clock.fastForward(41000);
  expect(await fase(page)).toBe('boom');
});

test('bomba: solo Contrarreloj se puede jugar a solas', async ({ page }) => {
  await abrir(page, 'bomba');
  await expect(page.locator('#playersSelect')).toHaveValue('2');
  await expect(page.locator('#playersSelect option[value="1"]')).toBeDisabled();
  await page.selectOption('#modeSelect', 'contrarreloj');
  await page.selectOption('#playersSelect', '1');
  await page.click('#btnPlayPause');
  for (let i = 0; i < 3; i++) await page.locator('#btnIdea').dispatchEvent('pointerdown');
  await page.clock.runFor(30200);
  await expect(page.locator('#btnIdea')).toBeHidden();
  await expect(page.locator('#statIdeas')).toHaveText('3');
  await page.click('#btnNext');
  await page.clock.runFor(30200);
  await expect(page.locator('#statTopics')).toHaveText('2');
  await page.click('#btnFinalize');
  await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
  await page.reload();
  await expect(page.locator('#playersSelect')).toHaveValue('1');
  await page.selectOption('#modeSelect', 'rimas');
  await expect(page.locator('#playersSelect')).toHaveValue('2');
});

test('bomba: Contrarreloj por turnos, con relevo y un punto por idea', async ({ page }) => {
  await empezar(page, 'bomba', { modeSelect: 'contrarreloj', playersSelect: '2', turnsSelect: '3' });
  for (let i = 0; i < 4; i++) await page.locator('#btnIdea').dispatchEvent('pointerdown');
  await page.clock.runFor(30200);
  expect(await puntos(page)).toEqual(['4', '0']);
  await page.clock.runFor(3600);
  await expect(page.locator('#mesaTurn')).toHaveText('Le toca a Jugador 2');
  await listo(page);
  await page.locator('#btnIdea').dispatchEvent('pointerdown');
  await page.clock.runFor(30200);
  expect(await puntos(page)).toEqual(['4', '1']);
});

// ---------- Verdad o Trola ----------
const hastaVotar = async page => {
  await page.click('#btnSee');
  const verdad = (await titulo(page).textContent()) === 'Di la verdad';
  await page.click('#btnTalk');
  await page.clock.runFor(20200);
  return verdad;
};
const votar = (page, n, verdad) => esquina(page, n).locator('.mesa-choice').nth(verdad ? 0 : 1).dispatchEvent('pointerdown');

test('verdad-o-trola: ningún voto se ve hasta que votan todos', async ({ page }) => {
  await empezar(page, 'verdad-o-trola', { playersSelect: '4', turnsSelect: '3' });
  await expect(page.locator('#btnTalk')).toBeHidden();
  const verdad = await hastaVotar(page);
  await expect(page.locator('.mesa-choice:visible:enabled')).toHaveCount(6);
  await votar(page, 1, verdad);
  await votar(page, 2, verdad);
  await votar(page, 2, !verdad);
  await votar(page, 3, !verdad);
  await expect(esquina(page, 2).locator('.mesa-name')).toHaveText('Votado');
  await expect(esquina(page, 3).locator('.mesa-name')).toHaveText('Votado');
  await expect(titulo(page)).toHaveText('¿Verdad o trola?');
  expect(await puntos(page)).toEqual(['0', '0', '0', '0']);
  await votar(page, 4, !verdad);
  await expect(titulo(page)).toHaveText(verdad ? 'Era verdad' : 'Era una trola');
  expect(await puntos(page)).toEqual(['2', '1', '0', '0']);
  await expect(esquina(page, 3)).toContainText('Pica');
  await page.clock.runFor(4100);
  await expect(page.locator('#mesaTurn')).toHaveText('Cuenta Jugador 2');
  await expect(esquina(page, 3).locator('.mesa-name')).toHaveText('Jugador 3');
});

test('verdad-o-trola: no se empieza con 2 y la consigna se tapa sola y al pausar', async ({ page }) => {
  await abrir(page, 'verdad-o-trola');
  expect(await page.locator('#playersSelect option').allTextContents()).toEqual(['3 jugadores', '4 jugadores']);
  await page.click('#btnPlayPause');
  await listo(page);
  await page.click('#btnSee');
  const tema = await nota(page).textContent();
  await page.clock.runFor(5100);
  await expect(page.locator('.reto-stage')).not.toContainText(tema);
  await page.click('#btnSee');
  await page.click('#btnPlayPause');
  await expect(page.locator('.reto-stage')).not.toContainText(tema);
  await page.click('#btnPlayPause');
  await expect(page.locator('.reto-stage')).not.toContainText(tema);
});

// ---------- Palabra Prohibida ----------
test('palabra-prohibida: suma, resta sin bajar de cero y pasar no cuenta', async ({ page }) => {
  await empezar(page, 'palabra-prohibida', { playersSelect: '2', turnsSelect: '3', timeSelect: '30' });
  const pulsar = async id => { await page.clock.runFor(400); await page.click(id); };
  await expect(page.locator('#bannedList li')).toHaveCount(3);
  await pulsar('#btnFoul');
  expect(await puntos(page)).toEqual(['0', '0']);
  await pulsar('#btnHit');
  await pulsar('#btnHit');
  await pulsar('#btnSkip');
  await pulsar('#btnFoul');
  expect(await puntos(page)).toEqual(['1', '0']);
  await page.clock.runFor(400);
  await page.locator('#btnHit').evaluate(btn => { btn.click(); btn.click(); });
  expect(await puntos(page)).toEqual(['2', '0']);
  await page.clock.runFor(30000);
  await expect(page.locator('#bannedBox')).toBeHidden();
  await page.clock.runFor(2600);
  await expect(page.locator('.mesa-result')).toHaveText('Jugador 1, 3 palabras acertadas y 2 prohibidas');
  await expect(page.locator('#mesaTurn')).toHaveText('Explica Jugador 2');
});

test('palabra-prohibida: en pausa no se ve la carta ni corre el tiempo', async ({ page }) => {
  await empezar(page, 'palabra-prohibida', { timeSelect: '30' });
  const palabra = await titulo(page).textContent();
  await page.clock.runFor(10000);
  await page.click('#btnPlayPause');
  await expect(titulo(page)).toHaveText('En pausa');
  await expect(page.locator('#bannedBox')).toBeHidden();
  await page.clock.runFor(60000);
  await page.click('#btnPlayPause');
  await expect(titulo(page)).toHaveText(palabra);
  await expect(page.locator('#turnSecs')).toHaveText(/^(19|20) s$/);
});

// ---------- Dibuja y Adivina ----------
const trazo = async (page, ...puntosTrazo) => {
  const caja = await page.locator('#paper').boundingBox();
  const en = ([x, y]) => [caja.x + caja.width * x, caja.y + caja.height * y];
  await page.mouse.move(...en(puntosTrazo[0]));
  await page.mouse.down();
  for (const p of puntosTrazo.slice(1)) await page.mouse.move(...en(p), { steps: 3 });
  await page.mouse.up();
};
const trazos = page => page.evaluate(() => tool.drawing.strokes.length);
const pintado = page => page.evaluate(() => {
  const { data } = tool.ctx.getImageData(0, 0, tool.canvas.width, tool.canvas.height);
  return data.reduce((n, v, i) => n + (i % 4 === 3 && v > 0 ? 1 : 0), 0);
});
const aDibujar = async (page, ajustes) => {
  await empezar(page, 'dibuja', ajustes);
  await page.click('#btnWord');
  await page.click('#btnDraw');
};

test('dibuja: ver la palabra no borra el dibujo ni para el reloj', async ({ page }) => {
  await aDibujar(page, { playersSelect: '3' });
  await trazo(page, [0.2, 0.2], [0.8, 0.8]);
  const tinta = await pintado(page);
  expect(tinta).toBeGreaterThan(100);
  const palabra = await page.evaluate(() => tool.word);
  await page.clock.runFor(10000);
  await expect(nota(page)).not.toHaveText(palabra);
  await page.click('#btnWord');
  await expect(nota(page)).toHaveText(palabra);
  await page.clock.runFor(5100);
  await expect(nota(page)).not.toHaveText(palabra);
  expect(await trazos(page)).toBe(1);
  expect(await pintado(page)).toBe(tinta);
  await expect(page.locator('#turnSecs')).toHaveText(/^4[45] s$/);
});

test('dibuja: deshacer, borrar, colores y girar la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await aDibujar(page, { playersSelect: '2' });
  await trazo(page, [0.05, 0.05], [0.95, 0.95]);
  await page.click('[data-color="2"]');
  await page.click('[data-width="1"]');
  await trazo(page, [0.1, 0.9], [0.9, 0.1]);
  expect(await page.evaluate(() => tool.drawing.strokes.map(s => s.color))).toEqual(['#111827', '#e11d48']);
  await page.click('#btnUndo');
  expect(await trazos(page)).toBe(1);
  await page.setViewportSize({ width: 740, height: 360 });
  await expect.poll(() => page.evaluate(() => {
    const v = tool.view();
    return tool.drawing.strokes[0].points.every(p => {
      const [x, y] = v.toScreen(p);
      return x >= -1 && y >= -1 && x <= tool.canvas.clientWidth + 1 && y <= tool.canvas.clientHeight + 1;
    });
  })).toBe(true);
  expect(await pintado(page)).toBeGreaterThan(50);
  await page.click('#btnClear');
  expect(await trazos(page)).toBe(0);
  expect(await pintado(page)).toBe(0);
});

test('dibuja: el trazo sale bajo el dedo también con la pantalla girada', async ({ page }) => {
  await empezar(page, 'dibuja', { playersSelect: '2' });
  await page.evaluate(() => { mesa.hold(2); });
  await page.click('#btnWord');
  await page.click('#btnDraw');
  await trazo(page, [0.1, 0.2]);
  const [x, y] = await page.evaluate(() => {
    const v = tool.view().toScreen(tool.drawing.strokes[0].points[0]);
    return [v[0] / tool.canvas.clientWidth, v[1] / tool.canvas.clientHeight];
  });
  expect(x).toBeCloseTo(0.9, 1);
  expect(y).toBeCloseTo(0.8, 1);
});

test('dibuja: suman quien dibuja y quien acierta, y «Todavía no» devuelve el tiempo', async ({ page }) => {
  await aDibujar(page, { playersSelect: '3', turnsSelect: '3' });
  await page.clock.runFor(10000);
  await page.click('#btnSolved');
  await page.clock.runFor(8000);
  await page.click('#btnPlayPause');
  await page.click('#btnPlayPause');
  await page.clock.runFor(8000);
  await page.click('#btnBack');
  await page.clock.runFor(200);
  await expect(page.locator('#turnSecs')).toHaveText('50 s');
  await page.click('#btnSolved');
  await expect(page.locator('[data-player]:visible')).toHaveText(['Jugador 2', 'Jugador 3']);
  await page.click('[data-player="3"]');
  expect(await puntos(page)).toEqual(['1', '0', '1']);
  await page.clock.runFor(3100);
  await listo(page);
  expect(await trazos(page)).toBe(0);
  await page.click('#btnWord');
  await page.click('#btnDraw');
  await page.clock.runFor(60200);
  expect(await puntos(page)).toEqual(['1', '0', '1']);
  expect(await fase(page)).toBe('done');
});

test.describe('dibuja en táctil', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });
  test('dibujar con el dedo no desplaza la página', async ({ page }) => {
    await aDibujar(page, { playersSelect: '2' });
    await expect(page.locator('#paper')).toHaveCSS('touch-action', 'none');
    const caja = await page.locator('#paper').boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const x = caja.x + caja.width / 2;
    const toque = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === null ? [] : [{ x, y }] });
    await toque('touchStart', caja.y + caja.height - 10);
    for (let i = 1; i <= 8; i++) await toque('touchMove', caja.y + caja.height - 10 - i * 12);
    await toque('touchEnd', null);
    expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
    expect(await page.evaluate(() => tool.drawing.strokes[0].points.length)).toBeGreaterThan(3);
  });
});

// ---------- ¿Quién Soy? ----------
test('quien-soy: lo escrito se tapa, se pinta como texto y no queda en ningún sitio', async ({ page }) => {
  await empezar(page, 'quien-soy', { modeSelect: 'propia', playersSelect: '3', turnsSelect: '3' });
  const secreto = '<b>Tía Paca</b>';
  await expect(esquina(page, 2)).toHaveClass(/is-current/);
  await page.fill('#ownWord', '    ');
  await page.click('#btnWritten');
  expect(await fase(page)).toBe('writing');
  await expect(page.locator('#wordHint')).not.toBeEmpty();
  expect(await page.locator('#ownWord').getAttribute('maxlength')).toBe('40');
  await page.fill('#ownWord', secreto);
  await page.click('#btnWritten');
  await expect(page.locator('#ownWord')).toBeHidden();
  expect(await page.inputValue('#ownWord')).toBe('');
  await expect(page.locator('body')).not.toContainText('Tía Paca');
  await expect(esquina(page, 1)).toHaveClass(/is-current/);
  await page.click('#btnWord');
  await expect(titulo(page)).toHaveText(secreto);
  await expect(page.locator('.reto-title b')).toHaveCount(0);
  await page.clock.runFor(5100);
  await expect(page.locator('body')).not.toContainText('Tía Paca');
  await page.click('#btnRight');
  expect(await puntos(page)).toEqual(['1', '0', '0']);
  await page.clock.runFor(3100);
  await expect(page.locator('#mesaTurn')).toHaveText('Escribe Jugador 3');
  expect(await page.evaluate(() => document.documentElement.outerHTML + JSON.stringify({ ...localStorage, ...sessionStorage }) + tool.word)).not.toContain('Paca');
});

test('quien-soy: con Sorpresa se tapa sola, el límite cuenta y pausar esconde la palabra', async ({ page }) => {
  await empezar(page, 'quien-soy', { playersSelect: '2', timeSelect: '60' });
  await page.click('#btnWord');
  const palabra = await page.evaluate(() => tool.word);
  await expect(titulo(page)).toHaveText(palabra);
  await page.click('#btnPlayPause');
  await expect(titulo(page)).toHaveText('En pausa');
  await page.click('#btnPlayPause');
  await page.click('#btnWord');
  await page.clock.runFor(5100);
  expect(await fase(page)).toBe('asking');
  await page.clock.runFor(30000);
  await page.click('#btnWord');
  await page.click('#btnWord');
  await page.clock.runFor(31000);
  expect(await fase(page)).toBe('done');
  expect(await puntos(page)).toEqual(['0', '0']);
});

for (const [ancho, alto, teclado] of [[360, 640, 270], [740, 360, 200]]) {
  test(`quien-soy: el teclado no tapa el campo ni el botón a ${ancho}x${alto}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await empezar(page, 'quien-soy', { modeSelect: 'propia', playersSelect: '4' });
    await expect(page.locator('#ownWord')).toBeFocused();
    for (const id of ['#ownWord', '#btnWritten']) {
      const caja = await page.locator(id).boundingBox();
      expect(caja.y + caja.height, id).toBeLessThanOrEqual(alto - teclado);
    }
  });
}

// ---------- Medidas ----------
const clic = id => page => page.click(id);
const MEDIR = {
  bomba: {
    juegan: ['2', '4'],
    pasos: {
      turno: page => page.evaluate(() => { tool.category = BombaRetos.CATEGORIES.find(c => c.name === 'Cosas que hay en un supermercado'); tool.render(); }),
      bum: page => page.clock.fastForward(46000)
    }
  },
  'bomba eslabon': { ajustes: { modeSelect: 'eslabon' }, juegan: ['4'], pasos: { turno: page => page.evaluate(() => { tool.prompt = ['Despertador', 'Almohada']; tool.render(); }) } },
  'bomba contrarreloj': {
    ajustes: { modeSelect: 'contrarreloj' }, juegan: ['1', '4'],
    pasos: { contando: page => page.evaluate(() => { tool.category = BombaRetos.CATEGORIES.find(c => c.name === 'Cosas que se hacen con las manos'); tool.render(); }), final: page => page.clock.runFor(30200) }
  },
  'verdad-o-trola': {
    juegan: ['3', '4'],
    pasos: {
      secreto: async () => {},
      mirando: async page => { await page.evaluate(() => { tool.topic = 'Una vez que te confundieron con otra persona'; }); await page.click('#btnSee'); },
      contando: clic('#btnTalk'),
      votando: clic('#btnVote'),
      final: async (page, n) => { for (let i = 2; i <= n; i++) await votar(page, i, i === 2); }
    }
  },
  'palabra-prohibida': {
    juegan: ['2', '4'],
    pasos: { carta: page => page.evaluate(() => { tool.card = PalabraProhibida.CARDS.find(c => c.word === 'Reyes Magos'); tool.setPhase('playing'); }), final: page => page.clock.runFor(60200) }
  },
  dibuja: {
    juegan: ['2', '4'],
    pasos: {
      secreto: async () => {},
      mirando: async page => { await page.evaluate(() => { tool.word = 'Cepillo de dientes'; }); await page.click('#btnWord'); },
      dibujando: async page => { await page.click('#btnDraw'); await trazo(page, [0.2, 0.7], [0.5, 0.2], [0.8, 0.7], [0.2, 0.7]); await page.click('#btnWord'); },
      quien: async (page, n) => { if (n > 2) await page.click('#btnSolved'); },
      final: page => page.evaluate(() => tool.resolveTurn(1))
    }
  },
  'quien-soy': {
    ajustes: { timeSelect: '60' }, juegan: ['2', '4'],
    pasos: {
      ojos: async () => {},
      mirando: async page => { await page.evaluate(() => { tool.word = 'Conductora de autobús'; }); await page.click('#btnWord'); },
      preguntas: clic('#btnWord'),
      final: clic('#btnRight')
    }
  },
  'quien-soy propia': {
    ajustes: { modeSelect: 'propia' }, juegan: ['4'],
    pasos: {
      escribe: async () => {},
      mirando: async page => { await page.fill('#ownWord', 'El vecino del quinto que canta de madrugada'.slice(0, 40)); await page.click('#btnWritten'); await page.click('#btnWord'); }
    }
  }
};
const PIEZAS = '.reto-msg, .reto-clock, .reto-actions, .pp-banned, .dib-paper, .dib-tools, .qs-form';

for (const [ancho, alto] of [[360, 640], [360, 740], [740, 360], [800, 1280], [1280, 800]]) {
  for (const [nombre, { ajustes = {}, juegan, pasos }] of Object.entries(MEDIR)) {
    for (const jugadores of juegan) {
      test(`${nombre} a ${ancho}x${alto} con ${jugadores}: cabe todo y sin solaparse`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await abrir(page, nombre.split(' ')[0], { ...ajustes, playersSelect: jugadores });
        await page.evaluate(() => document.fonts.ready);
        const fuera = () => page.evaluate(piezas => {
          const escena = document.getElementById('stimulusContainer').getBoundingClientRect();
          const malos = document.documentElement.scrollWidth > innerWidth ? ['desborde horizontal'] : [];
          const cajas = [...document.querySelectorAll(piezas)].map(e => ({ e, r: e.getBoundingClientRect() })).filter(c => c.r.width && c.r.height);
          for (const { e, r } of cajas) {
            if (r.top < escena.top - 1 || r.bottom > escena.bottom + 1 || r.left < escena.left - 1 || r.right > escena.right + 1) malos.push(`${e.className} ${Math.round(r.top)}-${Math.round(r.bottom)} en ${Math.round(escena.top)}-${Math.round(escena.bottom)}`);
            if (e.scrollWidth > e.clientWidth + 1) malos.push(`${e.className} se corta`);
          }
          for (let i = 0; i < cajas.length; i++) {
            for (let j = i + 1; j < cajas.length; j++) {
              const a = cajas[i].r, b = cajas[j].r;
              if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) malos.push(`${cajas[i].e.className} pisa ${cajas[j].e.className}`);
            }
          }
          document.querySelectorAll('.mesa-corner, .mesa-choice, .mesa-setup select, .exec-toolbar button, .exec-toolbar select, .reto-stage button, .reto-stage input').forEach(e => {
            const r = e.getBoundingClientRect();
            if (!r.width) return;
            if (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.height < 43.5 || r.width < 43.5) malos.push(`${e.id || e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
            if (e.scrollWidth > e.clientWidth + 1 && !e.matches('input, select, .exec-toolbar button')) malos.push(`${e.id || e.className} se corta`);
          });
          document.querySelectorAll('.mesa-corner').forEach(e => {
            if (e.offsetWidth && e.scrollHeight > e.clientHeight + 1) malos.push(`${e.className} se corta en alto`);
          });
          const papel = document.getElementById('paper');
          if (papel && papel.offsetWidth && papel.offsetHeight < 150) malos.push(`papel bajo ${papel.offsetHeight}`);
          return [...new Set(malos)];
        }, PIEZAS);
        const comprobar = async paso => {
          if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${nombre.replace(' ', '-')}-${jugadores}-${ancho}-${alto}-${paso}.png` });
          expect.soft(await fuera(), paso).toEqual([]);
        };
        await comprobar('inicio');
        await page.click('#btnPlayPause');
        if (jugadores !== '1') await listo(page);
        for (const [paso, hacer] of Object.entries(pasos)) {
          await hacer(page, Number(jugadores));
          await comprobar(paso);
        }
      });
    }
  }
}
