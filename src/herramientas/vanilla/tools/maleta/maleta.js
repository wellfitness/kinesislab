class MaletaTool {
  constructor() {
    this.scenarios = [
      {
        title: 'Maleta de playa',
        icon: 'beach_access',
        phrase: 'Nos vamos a la playa y metemos en la maleta...',
        hints: ['Toalla', 'Crema solar', 'Gafas de sol', 'Sombrilla', 'Chanclas', 'Cantimplora', 'Gorro de paja', 'Libro', 'Pelota', 'Peine', 'Bañador', 'Sandía']
      },
      {
        title: 'Compra para paella',
        icon: 'restaurant',
        phrase: 'Bajamos al mercado a comprar para la paella...',
        hints: ['Arroz', 'Aceite de oliva', 'Azafrán', 'Tomate', 'Pimiento rojo', 'Judías verdes', 'Limón', 'Ajo', 'Romero', 'Pollo', 'Caldo', 'Pan']
      },
      {
        title: 'Cesta de picnic',
        icon: 'park',
        phrase: 'Preparamos el mantel y en la cesta llevamos...',
        hints: ['Tortilla', 'Servilletas', 'Termo', 'Manzanas', 'Queso', 'Vasos', 'Navaja', 'Aceitunas', 'Manta', 'Agua fresca', 'Galletas', 'Bolsa']
      },
      {
        title: 'Viaje en tren',
        icon: 'train',
        phrase: 'Subimos al tren con calma y no puede faltar...',
        hints: ['Billete', 'Auriculares', 'Bufanda', 'Revista', 'Botella de agua', 'Gafas', 'Almohadilla', 'Caramelos', 'Cargador', 'Chaqueta', 'Pañuelos', 'Mapa']
      },
      {
        title: 'Botiquín de casa',
        icon: 'medical_services',
        phrase: 'Revisamos el botiquín de casa y guardamos...',
        hints: ['Tiritas', 'Vendas', 'Termómetro', 'Gasas', 'Tijeras', 'Alcohol', 'Crema calmante', 'Suero', 'Esparadrapo', 'Pinzas', 'Guantes', 'Algodón']
      },
      {
        title: 'Fiesta de pueblo',
        icon: 'celebration',
        phrase: 'Llega la verbena del pueblo y traemos...',
        hints: ['Guirnaldas', 'Abanico', 'Silla plegable', 'Churros', 'Zapatos cómodos', 'Pañuelo', 'Pandereta', 'Refrescos', 'Linterna', 'Confeti', 'Cámara', 'Rebeca']
      },
      {
        title: 'Merienda de domingo',
        icon: 'local_cafe',
        phrase: 'Ponemos la mesa de domingo y sacamos...',
        hints: ['Bizcocho', 'Chocolate caliente', 'Tazas bonitas', 'Mermelada', 'Mantequilla', 'Tostadas', 'Mantel de hilo', 'Cucharillas', 'Naranjas', 'Canela', 'Azucarero', 'Servilletas']
      },
      {
        title: 'Escapada a la montaña',
        icon: 'landscape',
        phrase: 'Salimos de paseo por el monte y metemos...',
        hints: ['Botas', 'Bastón', 'Chubasquero', 'Brújula', 'Frutos secos', 'Gorra', 'Calcetines', 'Silbato', 'Prismáticos', 'Cámara', 'Cantimplora', 'Linterna']
      },
      {
        title: 'Mudanza exprés',
        icon: 'inventory_2',
        phrase: 'En la primera caja de la casa nueva guardamos...',
        hints: ['Tazas', 'Cinta adhesiva', 'Rotulador', 'Tijeras', 'Bombillas', 'Sábanas', 'Toallas', 'Despertador', 'Cepillo', 'Llaves', 'Cargador', 'Foto familiar']
      },
      {
        title: 'Jardín de primavera',
        icon: 'local_florist',
        phrase: 'Bajamos a cuidar las macetas y cogemos...',
        hints: ['Regadera', 'Guantes', 'Semillas', 'Tierra', 'Pala pequeña', 'Tijeras de podar', 'Maceta', 'Sombrero', 'Abono', 'Etiquetas', 'Cuerda', 'Taburete']
      },
      {
        title: 'Taller de bricolaje',
        icon: 'build',
        phrase: 'Abrimos la caja de herramientas y encontramos...',
        hints: ['Martillo', 'Destornillador', 'Metro', 'Tornillos', 'Nivel', 'Lápiz', 'Alicates', 'Lija', 'Cola blanca', 'Cinta aislante', 'Llave inglesa', 'Clavos']
      },
      {
        title: 'Noche de juegos',
        icon: 'casino',
        phrase: 'Despejamos la mesa del salón y sacamos...',
        hints: ['Baraja', 'Dominó', 'Dados', 'Libreta', 'Bolígrafo', 'Cuenco de nueces', 'Té de menta', 'Cojines', 'Lámpara', 'Reloj de arena', 'Fichas', 'Manta']
      }
    ];
    this.voiceEnabled = true;
    this.scenarioIndex = 0;
    this.scenarioCount = 1;
    this.itemsCount = 0;
    this.hintIndex = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.hasPlayed = false;
    this.turnOpen = false;
    this.shuffleScenarios();
    this.renderScenario();
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  shuffleScenarios() {
    const previous = this.scenarios[this.scenarioIndex];
    this.shuffle(this.scenarios);
    this.scenarios.forEach(sc => this.shuffle(sc.hints));
    if (this.scenarios[0] === previous) this.scenarios.push(this.scenarios.shift());
    this.scenarioIndex = 0;
  }

  resetGame() {
    // La primera partida usa el escenario que ya se ve en pantalla.
    if (this.hasPlayed) this.shuffleScenarios();
    this.hasPlayed = true;
    this.scenarioCount = 1;
    this.showScenario();
  }

  showScenario() {
    this.itemsCount = 0;
    this.hintIndex = 0;
    document.getElementById('hintBox').style.display = 'none';
    this.renderScenario();
    this.updateChainChips();
    this.updateTurnLabel();
    this.updateStats();
  }

  syncActions() {
    const canAct = this.isPlaying && (!mesa.match || this.turnOpen);
    ['btnAddNext', 'btnHint', 'btnNewScenario'].forEach(id => {
      document.getElementById(id).disabled = this.sessionActive && !canAct;
    });
    // Por puntos, vaciar la lista a mitad de partida regalaría un punto.
    if (mesa.match && this.itemsCount) document.getElementById('btnNewScenario').disabled = true;
    ['btnAllSaid', 'btnForgot'].forEach(id => {
      document.getElementById(id).disabled = !mesa.match || !canAct;
    });
  }

  // ---------- Por puntos ----------
  startTurn(player) {
    document.getElementById('hintBox').style.display = 'none';
    this.setTurnOpen(true);
    this.speak(this.itemsCount ? `Turno de jugador ${player}` : this.scenarios[this.scenarioIndex].phrase);
    mesa.startClock();
  }

  closeTurn(remembered) {
    if (!this.isPlaying || !this.turnOpen) return;
    this.setTurnOpen(false);
    this.silenceVoice();
    if (remembered) this.itemsCount++;
    this.updateTurnLabel();
    mesa.resolve(remembered ? 1 : 0, 'Algo se ha quedado en casa');
  }

  setTurnOpen(open) {
    this.turnOpen = open;
    this.syncActions();
  }

  silenceVoice() {
    if (window.KinesisTTS) KinesisTTS.cancel();
  }

  setVoiceEnabled(checked) {
    this.voiceEnabled = !!checked;
    if (!this.voiceEnabled && window.KinesisTTS) KinesisTTS.cancel();
  }

  speak(text) {
    if (this.voiceEnabled && window.KinesisTTS) {
      KinesisTTS.cancel();
      KinesisTTS.speak(text);
    }
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.resetGame();
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('maleta', { players: 'group' });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      if (mesa.active) mesa.start();
      else this.speak(this.scenarios[this.scenarioIndex].phrase);
    } else if (this.isPlaying) {
      this.isPlaying = false;
      mesa.pause();
      this.silenceVoice();
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.match && !mesa.resume()) mesa.startClock();
    }
    this.syncActions();
    this.updateStats();
  }

  finalize() {
    if (!this.sessionActive) return;
    if (mesa.match) {
      mesa.finish();
      return;
    }
    this.closeSession();
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 1 });
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  abortSessionIfRunning() {
    if (!this.sessionActive) return;
    mesa.stop();
    if (window.SessionStats) SessionStats.session.abort();
    this.closeSession();
  }

  closeSession() {
    this.isPlaying = false;
    this.sessionActive = false;
    this.silenceVoice();
    this.setTurnOpen(false);
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
  }

  nextTurn() {
    if (!this.sessionActive) this.togglePlay();
    this.itemsCount++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: this.scenarios[this.scenarioIndex].title, correct: true });
    }
    const hintBox = document.getElementById('hintBox');
    if (hintBox) hintBox.style.display = 'none';
    this.updateChainChips();
    this.updateTurnLabel();
    this.updateStats();
    this.speak('Siguiente idea del grupo');
  }

  showHint() {
    const scenario = this.scenarios[this.scenarioIndex];
    const hint = scenario.hints[this.hintIndex % scenario.hints.length];
    this.hintIndex++;
    const hintBox = document.getElementById('hintBox');
    if (hintBox) {
      hintBox.style.display = '';
      hintBox.textContent = `Pista amable. Podéis decir «${hint}» o representarlo con mímica.`;
    }
    this.speak(`Pista, ${hint}`);
  }

  newScenario() {
    this.scenarioIndex = (this.scenarioIndex + 1) % this.scenarios.length;
    this.scenarioCount++;
    this.showScenario();
    if (this.isPlaying) this.speak(this.scenarios[this.scenarioIndex].phrase);
  }

  renderScenario() {
    const sc = this.scenarios[this.scenarioIndex];
    document.getElementById('scenarioIcon').textContent = sc.icon;
    document.getElementById('scenarioTitle').textContent = sc.title;
    document.getElementById('scenarioPhrase').textContent = sc.phrase;
  }

  updateChainChips() {
    const list = document.getElementById('chainList');
    if (!list) return;
    list.innerHTML = '';
    const maxShow = Math.min(this.itemsCount, 12);
    for (let i = 1; i <= maxShow; i++) {
      const chip = document.createElement('span');
      chip.className = 'chain-chip';
      chip.textContent = '#' + i;
      list.appendChild(chip);
    }
  }

  updateTurnLabel() {
    const n = this.itemsCount;
    const packed = n ? `Hay ${n} ${n === 1 ? 'cosa' : 'cosas'} en la lista` : 'La lista está vacía';
    document.getElementById('turnLabel').textContent = mesa.active ? packed : 'Turno del grupo';
  }

  setPlayButton(icon, text) {
    document.getElementById('playIcon').textContent = icon;
    document.getElementById('playText').textContent = text;
  }

  setFinalizeVisible(visible) {
    const btn = document.getElementById('btnFinalize');
    if (btn) btn.classList.toggle('visible', visible);
  }

  updateStats() {
    document.getElementById('statItems').textContent = String(this.itemsCount);
    document.getElementById('statScenarios').textContent = String(this.scenarioCount);
  }
}

const tool = new MaletaTool();

const mesa = LudovitaMesaUI.create({
  thinks: true,
  soloLabel: 'En grupo',
  scoring: 'En tu turno repites toda la lista en orden y añades una cosa nueva. El grupo decide. <strong>Lo ha dicho todo</strong> suma un punto y <strong>Se le ha olvidado</strong> pasa el turno sin sumar ni añadir nada. El escenario solo se cambia con la lista vacía.',
  onSetup: () => tool.updateTurnLabel(),
  onTurn: ({ player }) => tool.startTurn(player),
  onTimeout: () => {
    tool.silenceVoice();
    tool.setTurnOpen(false);
  },
  onEnd: () => tool.finalize(),
  onCancel: () => tool.abortSessionIfRunning(),
  onRepeat: () => tool.togglePlay()
});
tool.updateTurnLabel();

if (window.KinesisConfig) {
  KinesisConfig.bind('maleta', [
    { key: 'voz', selector: '#voiceToggle' },
    ...mesa.configControls
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'maleta',
    toolName: 'La Maleta del Grupo',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
