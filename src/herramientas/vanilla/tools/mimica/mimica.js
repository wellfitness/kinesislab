class MimicaTool {
  constructor() {
    this.scenes = {
      sentado: [
        'Hacer un café con cafetera italiana',
        'Enhebrar una aguja de coser',
        'Pelar una naranja muy jugosa',
        'Leer el periódico con lupa',
        'Soplar una vela de cumpleaños',
        'Tocar el piano con mucha pasión',
        'Hacerse un moño delante del espejo',
        'Pintarse los labios con cuidado',
        'Abrir un tarro que está muy duro',
        'Beber una sopa muy caliente',
        'Peinarse un flequillo rebelde',
        'Ponerse unas gafas y buscar las llaves',
        'Hacer punto con dos agujas',
        'Hacer una foto con una cámara antigua',
        'Mandar un mensaje en el móvil con un dedo',
        'Batir huevos con tenedor',
        'Comer espaguetis que se enrollan',
        'Cortar una cebolla que pica',
        'Probar un limón ácido',
        'Dar cuerda a un reloj de pared',
        'Tocar la guitarra española',
        'Abrir una carta y llevarse una alegría',
        'Estornudar muy disimulado en misa',
        'Abanicarse en pleno agosto',
        'Acariciar a un gato dormido en el regazo',
        'Tocar la flauta dulce',
        'Exprimir un limón en el pescado',
        'Comer pipas mirando la tele',
        'Desenredar unos auriculares',
        'Escribir una postal con pluma'
      ],
      pie: [
        'Tender la ropa con pinzas',
        'Barrer debajo de la mesa',
        'Regar las macetas del balcón',
        'Sacar a pasear a un perro que tira',
        'Abrir un paraguas con viento',
        'Subir a un autobús lleno con bolsas',
        'Limpiar un cristal muy alto',
        'Pintar una pared con rodillo',
        'Cambiar una bombilla en el techo',
        'Pescar un pez grande con caña',
        'Lanzar una bola de bolos',
        'Remar en una barca tranquila',
        'Montar en bicicleta cuesta arriba',
        'Jugar al tenis con un saque potente',
        'Pisar uvas en una cuba',
        'Hacer malabares con tres naranjas',
        'Caminar por la playa con arena ardiente',
        'Colgar un cuadro torcido',
        'Coger cerezas de una rama alta',
        'Planchar una camisa elegante',
        'Cargar dos bolsas de la compra pesadas',
        'Dar una clase de baile flamenco',
        'Hacer de director de orquesta',
        'Echar de comer a las palomas en el parque',
        'Recoger una manta de picnic',
        'Poner un abrigo a un niño inquieto',
        'Jugar a la petanca con puntería',
        'Llevar una bandeja de camarero',
        'Saltar charcos después de llover',
        'Sacudir el mantel por la ventana'
      ]
    };
    this.players = '2';
    this.mode = 'ambos';
    this.currentPlayer = 1;
    this.groupScore = 0;
    this.turns = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle'; // idle | hidden | revealed | acting
    this.currentScene = '';
    this.usedScenes = new Set();
  }

  getPool() {
    if (this.mode === 'sentado') return this.scenes.sentado;
    if (this.mode === 'pie') return this.scenes.pie;
    return [...this.scenes.sentado, ...this.scenes.pie];
  }

  pickScene() {
    const pool = this.getPool();
    let available = pool.filter(s => !this.usedScenes.has(s));
    if (available.length === 0) {
      this.usedScenes.clear();
      available = pool.slice();
    }
    const chosen = available[Math.floor(Math.random() * available.length)];
    this.usedScenes.add(chosen);
    return chosen;
  }

  changePlayers(val) {
    this.players = ['2', '3', '4', 'group'].includes(val) ? val : '2';
    this.currentPlayer = 1;
    this.updateTurnLabel();
  }

  changeMode(val) {
    this.mode = ['ambos', 'sentado', 'pie'].includes(val) ? val : 'ambos';
    this.usedScenes.clear();
    if (this.isPlaying) {
      this.currentScene = this.pickScene();
      this.phase = 'hidden';
      this.renderState();
    }
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.groupScore = 0;
      this.turns = 0;
      this.currentPlayer = 1;
      this.usedScenes.clear();
      this.currentScene = this.pickScene();
      this.phase = 'hidden';
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats) {
        SessionStats.session.start('mimica', { players: this.players, mode: this.mode });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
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
    this.renderState();
    this.updateStats();
  }

  finalize() {
    if (!this.sessionActive) return;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle';
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setFinalizeVisible(false);
    this.setPlayButton('play_arrow', 'INICIAR');
    let result = null;
    if (window.SessionStats) {
      result = SessionStats.session.end({ minTrials: 1 });
    }
    this.renderState();
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  revealCard() {
    if (!this.isPlaying) return;
    this.phase = 'revealed';
    this.renderState();
  }

  hideAndAct() {
    if (!this.isPlaying) return;
    this.phase = 'acting';
    this.renderState();
  }

  swapCard() {
    if (!this.isPlaying) return;
    this.currentScene = this.pickScene();
    this.phase = 'hidden';
    this.renderState();
  }

  markSolved() {
    if (!this.isPlaying) return;
    this.groupScore++;
    this.endTurn(true);
  }

  passTurn() {
    if (!this.isPlaying) return;
    this.endTurn(false);
  }

  endTurn(solved) {
    this.turns++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: this.currentScene, correct: solved });
    }
    if (this.players !== 'group') {
      const total = parseInt(this.players, 10) || 2;
      this.currentPlayer = (this.currentPlayer % total) + 1;
    }
    this.currentScene = this.pickScene();
    this.phase = 'hidden';
    this.updateTurnLabel();
    this.updateStats();
    this.renderState();
  }

  updateTurnLabel() {
    const el = document.getElementById('turnLabel');
    if (!el) return;
    el.textContent = this.players === 'group'
      ? 'Turno del grupo'
      : `Turno de Jugador ${this.currentPlayer}`;
  }

  renderState() {
    const card = document.getElementById('mimicaCard');
    const icon = document.getElementById('mimicaIcon');
    const text = document.getElementById('mimicaText');
    const sub = document.getElementById('mimicaSub');
    const actions = document.getElementById('mimicaActions');
    const btnReveal = document.getElementById('btnReveal');
    const btnHideAct = document.getElementById('btnHideAct');
    const btnSolved = document.getElementById('btnSolved');
    const btnSwap = document.getElementById('btnSwap');
    const btnPass = document.getElementById('btnPass');

    if (!card || !text) return;
    card.classList.remove('is-revealed', 'is-acting');

    if (this.phase === 'idle') {
      icon.textContent = 'style';
      text.textContent = 'Pulsa INICIAR para repartir la primera tarjeta';
      sub.textContent = 'Sin reloj ni eliminaciones';
      actions.style.display = 'none';
      return;
    }

    actions.style.display = 'flex';
    btnSwap.style.display = this.phase === 'acting' ? 'none' : 'inline-flex';
    btnPass.style.display = this.phase === 'acting' ? 'inline-flex' : 'none';
    if (this.phase === 'hidden') {
      icon.textContent = 'lock';
      text.textContent = 'Tarjeta lista en secreto';
      sub.textContent = 'Solo quien actúa debe pulsar Ver mi tarjeta';
      btnReveal.style.display = 'inline-flex';
      btnHideAct.style.display = 'none';
      btnSolved.style.display = 'none';
    } else if (this.phase === 'revealed') {
      card.classList.add('is-revealed');
      icon.textContent = 'theater_comedy';
      text.textContent = this.currentScene;
      sub.textContent = 'Léela en silencio y pulsa Ocultar y actuar';
      btnReveal.style.display = 'none';
      btnHideAct.style.display = 'inline-flex';
      btnSolved.style.display = 'inline-flex';
    } else if (this.phase === 'acting') {
      card.classList.add('is-acting');
      icon.textContent = 'front_hand';
      text.textContent = '¡A actuar!';
      sub.textContent = 'Sin hablar. Pulsad ¡Acertado! cuando salga, o Pasar turno si se resiste';
      btnReveal.style.display = 'inline-flex';
      btnHideAct.style.display = 'none';
      btnSolved.style.display = 'inline-flex';
    }
    this.updateTurnLabel();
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
    document.getElementById('statGroupScore').textContent = String(this.groupScore);
    document.getElementById('statTurns').textContent = String(this.turns);
  }
}

const tool = new MimicaTool();

if (window.KinesisConfig) {
  KinesisConfig.bind('mimica', [
    { key: 'jugadores', selector: '#playersSelect' },
    { key: 'modo', selector: '#modeSelect' }
  ]);
}

if (window.KinesisSession) {
  KinesisSession.onAutoPause(() => {
    if (tool.isPlaying) tool.togglePlay();
  });
}

if (window.SessionStatsUI) {
  SessionStatsUI.init({
    toolId: 'mimica',
    toolName: 'Mímica de Cada Día',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
