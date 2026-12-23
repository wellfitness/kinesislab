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
      ],
      caras: [
        'Susto',
        'Vergüenza',
        'Asco',
        'Sueño',
        'Enfado',
        'Alegría',
        'Aburrimiento',
        'Envidia',
        'Orgullo',
        'Enamoramiento',
        'Dolor de muelas',
        'Aguantarse la risa',
        'Decepción',
        'Nervios',
        'Coquetería',
        'Cara de póker',
        'Tristeza',
        'Impaciencia',
        'Picardía',
        'No entender nada',
        'Haberse olvidado de algo',
        'Ternura',
        'Agotamiento',
        'Oler algo raro',
        'Foto de carné',
        'Un regalo que no gusta',
        'Desconfianza',
        'Alivio',
        'Disimulo',
        'Admiración'
      ]
    };
    this.mode = 'ambos';
    this.groupScore = 0;
    this.turns = 0;
    this.isPlaying = false;
    this.sessionActive = false;
    this.phase = 'idle'; // idle | hidden | revealed | acting | who | done
    this.currentScene = '';
    this.usedScenes = new Set();
    this.hideTimer = null;
  }

  getPool() {
    if (this.mode === 'ambos') return [...this.scenes.sentado, ...this.scenes.pie];
    return this.scenes[this.mode];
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

  changeMode(val) {
    this.mode = ['ambos', 'sentado', 'pie', 'caras'].includes(val) ? val : 'ambos';
    this.usedScenes.clear();
    if (['hidden', 'revealed', 'acting', 'who'].includes(this.phase)) this.dealCard();
  }

  dealCard() {
    this.currentScene = this.pickScene();
    this.setPhase('hidden');
  }

  setPhase(phase) {
    clearTimeout(this.hideTimer);
    if (phase !== this.phase) mesa.guard();
    this.phase = phase;
    this.renderState();
  }

  togglePlay() {
    if (!this.sessionActive) {
      this.sessionActive = true;
      this.isPlaying = true;
      this.groupScore = 0;
      this.turns = 0;
      this.usedScenes.clear();
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      if (window.SessionStats && !mesa.active) {
        SessionStats.session.start('mimica', { players: 'group', mode: this.mode });
      }
      this.setPlayButton('pause', 'PAUSA');
      this.setFinalizeVisible(true);
      if (mesa.active) mesa.start();
      else this.dealCard();
    } else if (this.isPlaying) {
      this.isPlaying = false;
      if (window.KinesisSession) KinesisSession.set('paused');
      if (window.ScreenWakeLock) ScreenWakeLock.release();
      this.setPlayButton('play_arrow', 'REANUDAR');
      mesa.pause();
      if (this.phase === 'revealed') this.setPhase('acting');
    } else {
      this.isPlaying = true;
      if (window.KinesisSession) KinesisSession.set('running');
      if (window.ScreenWakeLock) ScreenWakeLock.request();
      this.setPlayButton('pause', 'PAUSA');
      if (mesa.match) mesa.resume();
    }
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
    if (window.SessionStats) {
      result = SessionStats.session.end({ minTrials: 1 });
    }
    if (result && result.summary && result.summary.total >= 1 && window.SessionStatsUI) {
      SessionStatsUI.showResults(result.summary, result.comparison);
    }
  }

  closeSession() {
    this.isPlaying = false;
    this.sessionActive = false;
    if (window.KinesisSession) KinesisSession.set('idle');
    if (window.ScreenWakeLock) ScreenWakeLock.release();
    this.setFinalizeVisible(false);
    this.setPlayButton('play_arrow', 'INICIAR');
    this.setPhase('idle');
  }

  abortSessionIfRunning() {
    if (!this.sessionActive) return;
    mesa.stop();
    if (window.SessionStats) SessionStats.session.abort();
    this.closeSession();
  }

  // Se tapa sola por si la pantalla queda a la vista de todos.
  revealCard() {
    if (!this.isPlaying) return;
    this.setPhase('revealed');
    this.hideTimer = setTimeout(() => this.setPhase('acting'), MimicaTool.PEEK_MS);
  }

  hideAndAct() {
    if (!this.isPlaying) return;
    this.setPhase('acting');
  }

  swapCard() {
    if (!this.isPlaying) return;
    this.dealCard();
  }

  markSolved() {
    if (!this.isPlaying) return;
    if (!mesa.match) {
      this.groupScore++;
      this.endTurn(true);
    } else if (mesa.players === 2) {
      this.resolveTurn(null);
    } else {
      this.setPhase('who');
    }
  }

  // Con dos jugadores cada uno es un equipo y adivinan los suyos, así que solo
  // suma quien actúa.
  resolveTurn(guesser) {
    if (!this.isPlaying) return;
    this.setPhase('done');
    mesa.resolve(1, '', undefined, guesser);
  }

  passTurn() {
    if (!this.isPlaying) return;
    if (!mesa.match) {
      this.endTurn(false);
      return;
    }
    this.setPhase('done');
    mesa.resolve(0, 'Esta se ha resistido');
  }

  endTurn(solved) {
    this.turns++;
    if (window.SessionStats && this.sessionActive) {
      SessionStats.session.recordTrial({ stimulus: this.currentScene, correct: solved });
    }
    this.updateStats();
    this.dealCard();
  }

  renderState() {
    const card = document.getElementById('mimicaCard');
    const view = {
      idle: ['style', 'Pulsa INICIAR para repartir la primera tarjeta', 'Sin reloj ni eliminaciones', []],
      hidden: ['lock', 'Tarjeta lista en secreto', 'Solo quien actúa debe pulsar Ver mi tarjeta', ['btnReveal', 'btnSwap']],
      revealed: ['theater_comedy', this.currentScene, 'Léela en silencio, que se tapa sola a los 5 segundos', ['btnHideAct', 'btnSwap']],
      acting: ['front_hand', '¡A actuar!', 'Sin hablar. Pulsad ¡Acertado! cuando salga, o Pasar turno si se resiste', ['btnSolved', 'btnReveal', 'btnPass']],
      who: ['emoji_people', '¿Quién lo ha acertado?', 'Suma un punto, y otro para quien actuaba', ['btnBack']],
      done: ['theater_comedy', this.currentScene, 'Esta era la tarjeta', []]
    }[this.phase];
    const [icon, text, sub, buttons] = view;
    card.classList.toggle('is-revealed', this.phase === 'revealed');
    card.classList.toggle('is-acting', this.phase === 'acting');
    document.getElementById('mimicaIcon').textContent = icon;
    document.getElementById('mimicaText').textContent = text;
    document.getElementById('mimicaSub').textContent = sub;
    document.getElementById('mimicaActions').hidden = !buttons.length;
    document.querySelectorAll('#mimicaActions .mimica-btn').forEach(btn => {
      const player = Number(btn.dataset.player);
      btn.hidden = player
        ? this.phase !== 'who' || player > mesa.players || player === mesa.match.current
        : !buttons.includes(btn.id);
    });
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

MimicaTool.PEEK_MS = 5000;

const tool = new MimicaTool();

const mesa = LudovitaMesaUI.create({
  soloLabel: 'En grupo',
  scoring: 'Cuando se acierta, suman un punto quien actuaba y quien lo ha adivinado. Con 2 jugadores cada uno es un equipo, adivinan los suyos y solo suma el equipo que actúa. Si sois dos personas, jugad <strong>En grupo</strong>.',
  onTurn: () => tool.dealCard(),
  onEnd: () => tool.finalize(),
  onCancel: () => tool.abortSessionIfRunning(),
  onRepeat: () => tool.togglePlay()
});

if (window.KinesisConfig) {
  KinesisConfig.bind('mimica', [
    { key: 'modo', selector: '#modeSelect' },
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
    toolId: 'mimica',
    toolName: 'Mímica de Cada Día',
    primaryMetric: 'total',
    onRepeat: () => tool.togglePlay(),
    onClose: () => {}
  });
}
