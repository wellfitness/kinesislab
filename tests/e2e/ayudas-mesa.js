const emptyCss = { status: 200, contentType: 'text/css', body: '' };

async function abrir(page, juego, ajustes = {}) {
  if (!process.env.CAPTURAS) {
    await page.route('**://fonts.googleapis.com/**', route => route.fulfill(emptyCss));
    await page.route('**://fonts.gstatic.com/**', route => route.fulfill(emptyCss));
  }
  await page.clock.install();
  await page.goto(`/src/herramientas/vanilla/tools/${juego}/index.html`);
  // Quien juega mira antes de volver a tocar. Sin esta espera, la protección
  // contra el doble toque descarta los clics seguidos de la prueba.
  const pulsar = page.click.bind(page);
  page.click = async (...args) => {
    await pulsar(...args);
    await page.clock.runFor(360);
  };
  for (const [id, valor] of Object.entries(ajustes)) await page.selectOption(`#${id}`, valor);
}

const listo = page => page.click('#btnMesaReady');
const enTurno = page => page.evaluate(() => mesa.state);

// Cómo se sabe que ya se puede responder y cómo se responde bien o mal.
const JUEGO = {
  simon: {
    puede: () => tool.phase === 'input',
    reto: () => tool.sequence.join(),
    responder: async (page, bien) => {
      const notas = await page.evaluate(() => tool.sequence);
      for (const id of bien ? notas : [(notas[0] + 1) % 4]) await page.click(`#simon-${id}`);
    }
  },
  matrix: {
    puede: () => tool.phase === 'respond',
    reto: () => tool.activeCells.join(),
    responder: async (page, bien) => {
      const { activas, total, n } = await page.evaluate(() => ({ activas: tool.activeCells, total: tool.totalCells, n: tool.cellCount }));
      const otras = Array.from({ length: total }, (_, i) => i).filter(i => !activas.includes(i));
      for (const i of bien ? activas : otras.slice(0, n)) await page.click(`#cell-${i}`);
    }
  },
  d50: {
    puede: () => !tool.responded,
    reto: () => document.getElementById('d50Text').textContent,
    responder: async (page, bien) => {
      const ok = await page.evaluate(() => tool.currentAnswer);
      await page.click(`.d50-answer-btn[data-answer="${bien ? ok : { mayor: 'menor', menor: 'mayor' }[ok]}"]`);
    }
  },
  'list-sorting': {
    puede: () => tool.phase === 'decide',
    reto: () => tool.presentationOrder.map(i => i.name).join(),
    responder: async (page, bien) => {
      const ok = await page.evaluate(() => tool.displayedInOrder);
      await page.click(ok === bien ? '#btnTrue' : '#btnFalse');
    }
  },
  sonidos: {
    puede: () => tool.canAnswer && !tool.roundResolved,
    reto: () => tool.targetSequence.join(),
    responder: async (page, bien) => {
      const seq = await page.evaluate(() => tool.targetSequence);
      const otro = ['campana', 'tambor', 'silbido'].find(id => id !== seq[0]);
      for (const id of bien ? seq : [otro]) await page.click(`.ident-choice-btn[data-sound="${id}"]`);
    }
  }
};

const PENSAR = Object.keys(JUEGO);

async function hastaResponder(page, juego) {
  for (let i = 0; i < 80; i++) {
    if (await page.evaluate(JUEGO[juego].puede)) return;
    await page.clock.runFor(300);
  }
  throw new Error('No se llega a poder responder');
}

async function responder(page, juego, bien) {
  await hastaResponder(page, juego);
  await JUEGO[juego].responder(page, bien);
}

const leerReto = (page, juego) => page.evaluate(JUEGO[juego].reto);

const seguir = page => page.clock.runFor(2700);
const puntos = page => page.locator('.mesa-corner:not([hidden]) .mesa-score').allTextContents();

export { JUEGO, PENSAR, abrir, listo, enTurno, hastaResponder, responder, leerReto, seguir, puntos };
