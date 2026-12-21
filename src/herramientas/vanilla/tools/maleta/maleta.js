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
    this.players = '4';
    this.voiceEnabled = true;
    this.currentPlayer = 1;
    this.scenarioIndex = 0;
    this.scenarioCount = 1;
    this.itemsCount = 0;
    this.hintIndex = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.renderScenario();
  }

  changePlayers(val) {
    this.players = ['2', '3', '4', 'group'].includes(val) ? val : '4';
    this.currentPlayer = 1;
    this.updateTurnLabel();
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
      this.itemsCount = 0;
      this.currentPlayer = 1;
      if (this.voiceEnabled && window.KinesisTTS) KinesisTTS.warmup();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('maleta', { players: this.players });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      this.speak(this.scenarios[this.scenarioIndex].phrase);
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
    }
    this.updateStats();
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setFinalizeVisible(false);
    let result = null;
    if (window.SessionStats) result = SessionStats.session.end({ minTrials: 1 });
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  nextTurn() {
    if (!this.sessionActive) this.togglePlay();
    this.itemsCount++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: this.scenarios[this.scenarioIndex].title, correct: true });
    }
    if (this.players !== 'group') {
      const total = parseInt(this.players, 10) || 4;
      this.currentPlayer = (this.currentPlayer % total) + 1;
    }
    const hintBox = document.getElementById('hintBox');
    if (hintBox) hintBox.style.display = 'none';
    this.updateChainChips();
    this.updateTurnLabel();
    this.updateStats();
    this.speak(this.players === 'group' ? 'Siguiente idea del grupo' : `Turno de jugador ${this.currentPlayer}`);
  }

  showHint() {
    const scenario = this.scenarios[this.scenarioIndex];
    const hint = scenario.hints[this.hintIndex % scenario.hints.length];
    this.hintIndex++;
    const hintBox = document.getElementById('hintBox');
    if (hintBox) {
      hintBox.style.display = '';
      hintBox.textContent = `Pista amable: podéis decir "${hint}" o representarlo con mímica.`;
    }
    this.speak(`Pista: ${hint}`);
  }

  newScenario() {
    this.scenarioIndex = (this.scenarioIndex + 1) % this.scenarios.length;
    this.scenarioCount++;
    this.itemsCount = 0;
    this.hintIndex = 0;
    this.currentPlayer = 1;
    const hintBox = document.getElementById('hintBox');
    if (hintBox) hintBox.style.display = 'none';
    this.renderScenario();
    this.updateChainChips();
    this.updateTurnLabel();
    this.updateStats();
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
    const el = document.getElementById('turnLabel');
    if (!el) return;
    el.textContent = this.players === 'group'
      ? 'Turno del grupo'
      : `Turno de Jugador ${this.currentPlayer}`;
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

if (window.KinesisConfig) {
  KinesisConfig.bind('maleta', [
    { key: 'jugadores', selector: '#playersSelect' },
    { key: 'voz', selector: '#voiceToggle' }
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
