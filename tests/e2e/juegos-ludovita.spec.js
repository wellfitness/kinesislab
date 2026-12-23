import { test, expect } from '@playwright/test';

const emptyCss = { status: 200, contentType: 'text/css', body: '' };

async function abrir(page, juego) {
  await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
  await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));
  // Se registra lo que se manda a la voz sin depender del motor del equipo.
  await page.addInitScript(() => {
    window.__voz = [];
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.speak = u => { if (u.text) window.__voz.push(u.text); };
    synth.cancel = () => {};
  });
  await page.goto(`/src/herramientas/vanilla/tools/${juego}/index.html`);
}

async function centro(page, selector) {
  const box = await page.locator(selector).boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function tocarALaVez(page, puntos) {
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: puntos.map((p, id) => ({ ...p, id }))
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const MUSICALES = [
  { juego: 'director-orquesta', control: '#speedSelect', valor: '1200', leer: () => tool.beatMs, esperado: 1200, avanzar: () => { for (let i = 0; i < 9; i++) { tool.stopTimer(); tool.tick(); } } },
  { juego: 'estatua-son', control: '#speedSelect', valor: 'lento', leer: () => tool.speed, esperado: 'lento', avanzar: () => tool.startFreezePhase() },
  { juego: 'manos-compas', control: '#speedSelect', valor: '1800', leer: () => tool.beatMs, esperado: 1800, avanzar: () => { tool.stopTimer(); tool.tick(); } },
  { juego: 'mini-coreografia', control: '#speedSelect', valor: '2000', leer: () => tool.stepMs, esperado: 2000, avanzar: () => { for (let i = 0; i < 5; i++) { tool.stopTimer(); tool.tick(); } } }
];

for (const m of MUSICALES) {
  test(`${m.juego}: Finalizar se ve durante la partida y enseña el resumen`, async ({ page }) => {
    const errores = [];
    page.on('pageerror', e => errores.push(e.message));
    await abrir(page, m.juego);
    await expect(page.locator('#btnFinalize')).toBeHidden();
    await page.click('#btnPlayPause');
    await expect(page.locator('#btnFinalize')).toBeVisible();
    await page.evaluate(m.avanzar);
    await page.click('#btnFinalize');
    await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
    await expect(page.locator('#btnFinalize')).toBeHidden();
    // Jugar otra vez arranca una partida nueva.
    await page.click('#btnResultsRepeat');
    await expect(page.locator('#playText')).toHaveText('PAUSA');
    expect(errores).toEqual([]);
  });

  test(`${m.juego}: al volver, el control enseña el ritmo que de verdad se usa`, async ({ page }) => {
    await abrir(page, m.juego);
    await page.selectOption(m.control, m.valor);
    await page.reload();
    await expect(page.locator(m.control)).toHaveValue(m.valor);
    expect(await page.evaluate(m.leer)).toBe(m.esperado);
  });
}

for (const modo of ['sorpresa', 'cambio']) {
  test(`director-orquesta: en ${modo} ninguna tarjeta cambia justo cuando le toca sonar`, async ({ page }) => {
    await abrir(page, 'director-orquesta');
    await page.selectOption('#modeSelect', modo);
    await page.click('#btnPlayPause');
    const r = await page.evaluate(() => {
      const ids = () => tool.pattern.map(p => p.id);
      let sinAviso = 0;
      let cambios = 0;
      for (let i = 0; i < 80; i++) {
        const antes = ids();
        tool.stopTimer();
        tool.tick();
        const despues = ids();
        if (antes[tool.currentBeat] !== despues[tool.currentBeat]) sinAviso++;
        if (antes.join() !== despues.join()) cambios++;
      }
      return { sinAviso, cambios };
    });
    expect(r.sinAviso).toBe(0);
    expect(r.cambios).toBeGreaterThan(3);
  });
}

const DIRECTOR = {
  compas: { control: '#speedSelect', valor: '1200' },
  coreografia: { control: '#styleSpeedSelect', valor: '2000' },
  manos: { control: '#handsSpeedSelect', valor: '1800' }
};

for (const [modo, { control, valor }] of Object.entries(DIRECTOR)) {
  test(`director-orquesta: en ${modo} se anuncia el gesto que se enseña`, async ({ page }) => {
    await abrir(page, 'director-orquesta');
    await page.selectOption('#gameSelect', modo);
    await page.click('#btnPlayPause');
    const pulsos = await page.evaluate(() => Array.from({ length: 30 }, () => {
      tool.stopTimer();
      tool.tick();
      const aviso = document.getElementById('dirPrompt').textContent;
      const tarjetas = [...document.querySelectorAll('.dir-beat.is-active .dir-beat__label')].map(e => e.textContent);
      const manos = [...document.querySelectorAll('.man-label')].map(e => e.textContent);
      return { aviso, tarjetas, manos };
    }));
    for (const { aviso, tarjetas, manos } of pulsos) {
      if (modo === 'manos') manos.forEach(m => expect(aviso).toContain(m));
      else {
        expect(tarjetas).toHaveLength(1);
        expect(aviso).toContain(tarjetas[0]);
      }
    }
    await page.click('#btnFinalize');
    await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
  });

  test(`director-orquesta: ${modo} recuerda sus ajustes aunque se cambie de modo`, async ({ page }) => {
    await abrir(page, 'director-orquesta');
    await page.selectOption('#gameSelect', modo);
    await page.selectOption(control, valor);
    await page.selectOption('#gameSelect', modo === 'manos' ? 'compas' : 'manos');
    await page.reload();
    await page.selectOption('#gameSelect', modo);
    await expect(page.locator(control)).toBeVisible();
    await expect(page.locator(control)).toHaveValue(valor);
    expect(await page.evaluate(() => tool.beatMs)).toBe(Number(valor));
  });
}

test('director-orquesta: cambiar de modo en pausa empieza de cero', async ({ page }) => {
  await abrir(page, 'director-orquesta');
  await page.click('#btnPlayPause');
  await page.evaluate(() => { for (let i = 0; i < 9; i++) { tool.stopTimer(); tool.tick(); } });
  await expect(page.locator('#statExtra')).toHaveText('10');
  await page.click('#btnPlayPause');
  await page.selectOption('#gameSelect', 'coreografia');
  await expect(page.locator('#playText')).toHaveText('INICIAR');
  await expect(page.locator('#btnFinalize')).toBeHidden();
  await expect(page.locator('#statExtra')).toHaveText('0');
  await expect(page.locator('#dirPrompt')).toHaveText('Pulsa INICIAR para seguir la coreografía');
  await expect(page.locator('.dir-beat.is-active')).toHaveCount(0);
  await page.click('#btnPlayPause');
  await expect(page.locator('#statExtra')).toHaveText('1');
  expect(await page.evaluate(() => games.compas.isPlaying || games.compas.timerId !== null)).toBe(false);
});

for (const [ancho, alto] of [[360, 640], [360, 740], [740, 360], [800, 1280], [1280, 800]]) {
  test(`director-orquesta a ${ancho}x${alto}: los tres modos caben enteros`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, 'director-orquesta');
    await page.selectOption('#styleSelect', 'cadena', { force: true });
    const fuera = () => page.evaluate(() => {
      const escena = document.getElementById('stimulusContainer').getBoundingClientRect();
      const malos = document.documentElement.scrollWidth > innerWidth ? ['desborde horizontal'] : [];
      document.querySelectorAll('.dir-beat, .man-card, #btnNewPattern, #dirPrompt, .dir-hint').forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.width && (r.top < escena.top - 1 || r.bottom > escena.bottom + 1 || r.left < -1 || r.right > innerWidth + 1)) malos.push(`${e.id || e.className} ${Math.round(r.top)}-${Math.round(r.bottom)} en ${Math.round(escena.top)}-${Math.round(escena.bottom)}`);
      });
      document.querySelectorAll('.dir-beat__label, .man-label').forEach(e => {
        const r = e.parentElement;
        if (r.offsetWidth && (e.scrollWidth > r.clientWidth || r.scrollHeight > r.clientHeight + 1)) malos.push(`${e.textContent} cortado`);
      });
      document.querySelectorAll('.exec-toolbar button, .exec-toolbar select, .dir-setup select, .dir-check').forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.width && (r.right > innerWidth + 1 || r.height < 43.5)) malos.push(e.id || e.className);
      });
      return malos;
    });
    const foto = n => process.env.CAPTURAS && page.screenshot({ path: `${process.env.CAPTURAS}/director-${ancho}-${alto}-${n}.png` });
    for (const modo of Object.keys(DIRECTOR)) {
      await page.selectOption('#gameSelect', modo);
      await foto(`${modo}-inicio`);
      expect(await fuera(), `${modo} al empezar`).toEqual([]);
      await page.click('#btnPlayPause');
      await page.evaluate(() => { for (let i = 0; i < 40; i++) { tool.stopTimer(); tool.tick(); } tool.stopTimer(); });
      await page.waitForTimeout(300);
      await foto(`${modo}-juego`);
      expect(await fuera(), `${modo} jugando`).toEqual([]);
      await page.click('#btnPlayPause');
    }
  });
}

test('director-orquesta: en Coreografía la voz no se acumula y se calla al pausar', async ({ page }) => {
  await abrir(page, 'director-orquesta');
  await page.selectOption('#gameSelect', 'coreografia');
  await page.evaluate(() => {
    window.__cancel = 0;
    const original = KinesisTTS.cancel;
    KinesisTTS.cancel = () => { window.__cancel++; original(); };
  });
  await page.click('#btnPlayPause');
  await page.evaluate(() => { tool.stopTimer(); tool.tick(); });
  expect(await page.evaluate(() => window.__cancel)).toBe(2);
  await page.click('#btnPlayPause');
  expect(await page.evaluate(() => window.__cancel)).toBe(3);
});

test('mini-coreografia: la voz no se acumula y se calla al pausar', async ({ page }) => {
  await abrir(page, 'mini-coreografia');
  await page.evaluate(() => {
    window.__cancel = 0;
    const original = KinesisTTS.cancel;
    KinesisTTS.cancel = () => { window.__cancel++; original(); };
  });
  await page.click('#btnPlayPause');
  await page.evaluate(() => { tool.stopTimer(); tool.tick(); });
  expect(await page.evaluate(() => window.__cancel)).toBe(2);
  await page.click('#btnPlayPause');
  expect(await page.evaluate(() => window.__cancel)).toBe(3);
});

test.describe('Dos dedos a la vez', () => {
  test.use({ hasTouch: true });

  test('semaforo-mesa: la ronda doble cuenta las dos zonas', async ({ page }) => {
    await abrir(page, 'semaforo-mesa');
    await page.selectOption('#speedSelect', '4000');
    await page.click('#btnPlayPause');
    await page.evaluate(() => { tool.round = 2; tool.nextRound(); });
    const zonas = await page.evaluate(() => [...tool.activeZones]);
    expect(zonas).toHaveLength(2);
    const puntos = [];
    for (const z of zonas) puntos.push(await centro(page, `#szone-${z} .semaforo-tap`));
    await tocarALaVez(page, puntos);
    await expect(page.locator('#statHarmony')).toHaveText('1');
  });

  test('ritmo-dos: dos botones a la vez suenan los dos', async ({ page }) => {
    await abrir(page, 'ritmo-dos');
    await page.evaluate(() => {
      window.__pads = [];
      const original = tool.playNote.bind(tool);
      tool.playNote = (id, d) => { window.__pads.push(id); original(id, d); };
    });
    await tocarALaVez(page, [await centro(page, '#rpad-0'), await centro(page, '#rpad-2')]);
    await expect.poll(() => page.evaluate(() => window.__pads.slice().sort())).toEqual([0, 2]);
  });
});

test('semaforo-mesa: +Tiempo enseña cuánto se ha añadido', async ({ page }) => {
  await abrir(page, 'semaforo-mesa');
  const boton = page.locator('#szone-0 .semaforo-time-btn');
  await boton.click();
  await expect(boton).toHaveText('+1,5 s');
  await boton.click();
  await expect(boton).toHaveText('+3 s');
});

test('ritmo-dos: en «Inventamos juntos» se puede seguir tras pausar la repetición', async ({ page }) => {
  await abrir(page, 'ritmo-dos');
  await page.selectOption('#modeSelect', 'inventada');
  await page.click('#btnPlayPause');
  await page.click('#rpad-0');
  await page.click('#rpad-2');
  await page.click('#btnReplaySeq');
  await page.click('#btnPlayPause');
  // Pedir la repetición en pausa no debe dejar el juego a medias.
  await page.click('#btnReplaySeq');
  await expect(page.locator('#ritmoStatus')).toHaveText('En pausa. Pulsa REANUDAR');
  await page.click('#btnPlayPause');
  await page.click('#rpad-1');
  await expect(page.locator('#statNotes')).toHaveText('3');
});

test('mimica: cambiar la tarjeta no la enseña y se puede pasar turno sin acertar', async ({ page }) => {
  await abrir(page, 'mimica');
  await page.click('#btnPlayPause');
  await page.click('#btnSwap');
  await expect(page.locator('#mimicaText')).toHaveText('Tarjeta lista en secreto');
  await page.click('#btnReveal');
  await page.click('#btnHideAct');
  await page.click('#btnPass');
  await expect(page.locator('#turnLabel')).toHaveText('Turno del grupo');
  await expect(page.locator('#statGroupScore')).toHaveText('0');
  await expect(page.locator('#statTurns')).toHaveText('1');
  await expect(page.locator('#mimicaText')).toHaveText('Tarjeta lista en secreto');
});

test('maleta: la segunda partida empieza limpia y en pausa no se juega', async ({ page }) => {
  await abrir(page, 'maleta');
  await page.click('#btnPlayPause');
  await page.click('#btnAddNext');
  await page.click('#btnAddNext');
  await page.click('#btnHint');
  await page.click('#btnPlayPause');
  await expect(page.locator('#btnAddNext')).toBeDisabled();
  await page.click('#btnPlayPause');
  await expect(page.locator('#btnAddNext')).toBeEnabled();
  const primero = await page.locator('#scenarioTitle').textContent();
  await page.click('#btnFinalize');
  await page.click('#btnResultsRepeat');
  await expect(page.locator('.chain-chip')).toHaveCount(0);
  await expect(page.locator('#turnLabel')).toHaveText('Turno del grupo');
  await expect(page.locator('#hintBox')).toBeHidden();
  await expect(page.locator('#scenarioTitle')).not.toHaveText(primero);
});

test('fluency: el tema nuevo dura su tiempo completo y se ve cuánto queda', async ({ page }) => {
  await abrir(page, 'fluency');
  await page.evaluate(() => { tool.currentSpeed = 3000; });
  await page.click('#btnPlayPause');
  await expect(page.locator('#fluencyTime')).toContainText('Quedan');
  await page.waitForTimeout(1800);
  await page.click('#btnNextTopic');
  await page.waitForTimeout(2000);
  await expect(page.locator('#statRounds')).toHaveText('2');
});

test('d50: la suma y la resta reparten por igual por encima y por debajo de 50', async ({ page }) => {
  await abrir(page, 'd50');
  const r = await page.evaluate(() => {
    const cuenta = op => {
      let mayores = 0;
      for (let i = 0; i < 3000; i++) {
        const { num1, num2, result } = tool.generateOperation(op);
        const real = op === 'suma' ? num1 + num2 : num1 - num2;
        if (real !== result || result === 50 || result < 0) throw new Error('operación no válida');
        if (result > 50) mayores++;
      }
      return mayores / 3000;
    };
    return { suma: cuenta('suma'), resta: cuenta('resta') };
  });
  for (const p of [r.suma, r.resta]) {
    expect(p).toBeGreaterThan(0.45);
    expect(p).toBeLessThan(0.55);
  }
});

test('d50 y search: con ritmo fijo, al contestar se pasa a la siguiente', async ({ page }) => {
  await abrir(page, 'd50');
  await page.evaluate(() => { tool.currentSpeed = 20000; });
  await page.click('#btnPlayPause');
  const respuesta = await page.evaluate(() => tool.currentAnswer);
  await page.click(`.d50-answer-btn[data-answer="${respuesta}"]`);
  await expect(page.locator('#statTotal')).toHaveText('2', { timeout: 3000 });

  await abrir(page, 'search');
  await page.selectOption('select[name="speed"]', '10000');
  await page.click('#btnPlayPause');
  const idx = await page.evaluate(() => tool.targetIndex);
  await page.click(`.search-item[data-index="${idx}"]`);
  await expect(page.locator('#statTotal')).toHaveText('2', { timeout: 3000 });
});

for (const juego of ['d50', 'search']) {
  test(`${juego}: pausar y reanudar no suma rondas`, async ({ page }) => {
    await abrir(page, juego);
    await page.click('#btnPlayPause');
    await expect(page.locator('#statTotal')).toHaveText('1');
    await page.click('#btnPlayPause');
    await page.click('#btnPlayPause');
    await expect(page.locator('#statTotal')).toHaveText('1');
  });
}

test('colores: en «Di el color» la voz no chiva la respuesta', async ({ page }) => {
  await abrir(page, 'colores');
  await page.selectOption('#modeSelect', 'voice');
  await page.selectOption('select[name="level"]', 'stroop');
  await expect(page.locator('#coloresLegend')).toBeHidden();
  await page.click('#btnPlayPause');
  const r = await page.evaluate(() => {
    let chivatazos = 0;
    for (let i = 0; i < 20; i++) {
      window.__voz.length = 0;
      tool.runColores();
      const fondo = document.getElementById('stimulus-colores').style.backgroundColor;
      const prueba = document.createElement('div');
      const real = tool.coloresData.find(c => { prueba.style.color = c.hex; return prueba.style.color === fondo; });
      if (window.__voz.some(t => t.toUpperCase() === real.name)) chivatazos++;
    }
    return { chivatazos, habla: window.__voz.length };
  });
  expect(r.chivatazos).toBe(0);
  expect(r.habla).toBeGreaterThan(0);
});

test('colores: los gestos editados se recuerdan', async ({ page }) => {
  await abrir(page, 'colores');
  await page.fill('input[name="action-rojo"]', 'SONRISA');
  await page.locator('input[name="action-rojo"]').blur();
  await page.reload();
  await expect(page.locator('input[name="action-rojo"]')).toHaveValue('SONRISA');
  expect(await page.evaluate(() => tool.coloresData[0].action)).toBe('SONRISA');
});

for (const nivel of ['distractors', 'inverted']) {
  test(`go-nogo: en ${nivel} la pantalla no dice si hay que tocar`, async ({ page }) => {
    await abrir(page, 'go-nogo');
    await page.selectOption('#levelSelect', nivel);
    await page.click('#btnPlayPause');
    const vistos = await page.evaluate(() => {
      const s = new Set();
      for (let i = 0; i < 60; i++) {
        tool.showTrial();
        s.add(document.getElementById('goLabel').textContent + '|' + document.querySelector('#goCircle .material-symbols-sharp').textContent);
      }
      return [...s].join(' ');
    });
    expect(vistos).not.toMatch(/TOCA|FRENA|touch_app|block/);
    expect(vistos).toMatch(/VERDE/);
  });
}

test('go-nogo: el aviso de que se pasó una señal llega a verse', async ({ page }) => {
  await abrir(page, 'go-nogo');
  await page.click('#btnPlayPause');
  const visible = await page.evaluate(() => {
    tool.currentTrial = 'go';
    tool.responded = false;
    tool.evaluateAndNext();
    return document.getElementById('touchZone').classList.contains('feedback-miss');
  });
  expect(visible).toBe(true);
});

test('sonidos: solo dice «a la primera» cuando lo es, y la marca del fallo se ve', async ({ page }) => {
  await abrir(page, 'sonidos');
  await page.selectOption('#modeSelect', 'identifica');
  await page.click('#btnPlayPause');
  const [bien, mal] = await page.evaluate(() => {
    const ok = tool.targetSequence[0];
    return [ok, tool.sonidosData.find(s => s.id !== ok).id];
  });
  await page.click(`.ident-choice-btn[data-sound="${mal}"]`);
  await expect(page.locator(`.ident-choice-btn[data-sound="${mal}"]`)).toHaveClass(/is-try-again/);
  await page.click(`.ident-choice-btn[data-sound="${bien}"]`);
  await expect(page.locator('#identFeedback')).not.toContainText('a la primera');
  await page.click('#btnNextIdent');
  const otra = await page.evaluate(() => tool.targetSequence[0]);
  await page.click(`.ident-choice-btn[data-sound="${otra}"]`);
  await expect(page.locator('#identFeedback')).toContainText('a la primera');
});

test('memoria: con varios jugadores cuenta las parejas de cada uno', async ({ page }) => {
  await abrir(page, 'memoria');
  await page.selectOption('#playersSelect', '2');
  await page.click('#btnPlayPause');
  const pareja = await page.evaluate(() => {
    const icono = tool.cards[0].icon;
    return tool.cards.map((c, i) => (c.icon === icono ? i : -1)).filter(i => i >= 0);
  });
  for (const i of pareja) await page.click(`#mcard-${i}`);
  await expect(page.locator('.mesa-corner:not([hidden]) .mesa-score')).toHaveText(['1', '0']);
});

test('ojo-lince: en duelo hay que decir quién lo vio y quien va ganando descansa', async ({ page }) => {
  await abrir(page, 'ojo-lince');
  await page.selectOption('#modeSelect', 'duelo');
  await page.click('#btnPlayPause');
  await page.click('#btnMesaReady');
  const acertar = () => page.evaluate(() => {
    document.querySelector(`#linceCardA [data-item-id="${tool.pair.matchId}"]`).click();
  });
  const esquina = n => page.locator(`.mesa-corner--${n}`);
  await acertar();
  expect(await page.evaluate(() => tool.hits)).toBe(0);
  for (let i = 0; i < 2; i++) {
    await esquina(1).click();
    await expect(esquina(1)).toHaveClass(/is-current/);
    await acertar();
    await expect(page.locator('.mesa-corner.is-current')).toHaveCount(0, { timeout: 4000 });
  }
  await expect(esquina(1)).toHaveText(/Descansa/);
  await expect(esquina(2)).not.toHaveClass(/is-out/);
  await esquina(1).click();
  await expect(esquina(1)).not.toHaveClass(/is-current/);
  // Descansa una sola ronda.
  await esquina(2).click();
  await acertar();
  await expect(esquina(1)).toHaveText(/Jugador 1/, { timeout: 4000 });
});

test('resultados: a quien juega como Invitado no se le dice que se ha guardado', async ({ page }) => {
  await abrir(page, 'simon');
  const texto = await page.evaluate(() => {
    SessionStats.session.start('simon', {});
    for (let i = 0; i < 5; i++) SessionStats.session.recordTrial({ correct: true });
    const r = SessionStats.session.end({ primaryMetric: 'accuracy', minTrials: 3 });
    SessionStatsUI.showResults(r.summary, r.comparison);
    return document.getElementById('resultsHistory').textContent;
  });
  expect(texto).toContain('Invitado');
  expect(texto).not.toMatch(/guardada|Inicia sesión/);
});

for (const juego of ['simon', 'matrix', 'memoria', 'search', 'list-sorting']) {
  test(`${juego}: con perfil, la segunda partida se compara con la primera`, async ({ page }) => {
    await abrir(page, juego);
    const texto = await page.evaluate(id => {
      SessionStats.users.setActive('Prueba');
      for (let k = 0; k < 2; k++) {
        tool.sessionActive = true;
        SessionStats.session.start(id, {});
        for (let i = 0; i < 4; i++) SessionStats.session.recordTrial({ correct: i > 0 });
        tool.finalize();
      }
      return document.getElementById('resultsHistory').textContent;
    }, juego);
    expect(texto).toContain('Tu mejor sesión: 75%');
  });
}

for (const juego of ['sonidos', 'trace']) {
  test(`${juego}: una partida corta que enseña resultados también se guarda`, async ({ page }) => {
    await abrir(page, juego);
    const guardadas = await page.evaluate(id => {
      SessionStats.users.setActive('Prueba');
      tool.sessionActive = true;
      SessionStats.session.start(id, {});
      for (let i = 0; i < 3; i++) SessionStats.session.recordTrial({ correct: true });
      tool.finalize();
      return SessionStats.history.getRecent(id, 5).length;
    }, juego);
    await expect(page.locator('#resultsOverlay')).toHaveClass(/active/);
    expect(guardadas).toBe(1);
  });
}
