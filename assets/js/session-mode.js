/**
 * KinesisSession — estado de sesión de la herramienta.
 * Uso: KinesisSession.set('running') al empezar, 'paused' al pausar
 *      e 'idle' al terminar o dejar la sesión.
 * El estado se refleja en document.body.dataset.session, y la hoja de estilos
 * oculta los controles de configuración mientras la sesión está en marcha
 * (body[data-session="running"] [data-session-hide]).
 */
const KinesisSession = (() => {
  const STATES = ['idle', 'running', 'paused'];
  let state = 'idle';
  const autoPauseListeners = [];

  function handleVisibilityChange() {
    if (!document.hidden || state !== 'running') return;
    autoPauseListeners.forEach(fn => fn());
  }

  // Si el módulo se vuelve a cargar, el anterior suelta su listener para no
  // acumular avisos de pausa.
  if (window.KinesisSession && window.KinesisSession._detach) {
    window.KinesisSession._detach();
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);
  if (document.body) document.body.dataset.session = state;

  return {
    set(next) {
      if (!STATES.includes(next)) return;
      state = next;
      if (document.body) document.body.dataset.session = state;
    },
    get() {
      return state;
    },
    onAutoPause(fn) {
      if (typeof fn === 'function') autoPauseListeners.push(fn);
    },
    _detach() {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      autoPauseListeners.length = 0;
    }
  };
})();

window.KinesisSession = KinesisSession;
