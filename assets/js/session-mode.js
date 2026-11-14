/**
 * KinesisSession — estado de sesión de la herramienta.
 * Uso: KinesisSession.set('running') al empezar, 'paused' al pausar
 *      e 'idle' al terminar o dejar la sesión.
 * El estado se refleja en document.body.dataset.session, y la hoja de estilos
 * oculta los controles de configuración mientras la sesión está en marcha
 * (body[data-session="running"] [data-session-hide]).
 * Los campos marcados con data-session-lock quedan en solo lectura con la
 * sesión en marcha y vuelven a editarse en reposo y en pausa.
 */
const KinesisSession = (() => {
  const STATES = ['idle', 'running', 'paused'];
  const LOCK_SELECTOR = '[data-session-lock]';
  let state = 'idle';
  const autoPauseListeners = [];

  function handleVisibilityChange() {
    if (!document.hidden || state !== 'running') return;
    autoPauseListeners.forEach(fn => fn());
  }

  // Los campos bloqueados se dejan en solo lectura mientras la sesión está en
  // marcha, para que la alumna no cambie la configuración a media serie. En
  // reposo y en pausa vuelven a ser editables.
  function applyLocks(currentState) {
    const soloLectura = currentState === 'running';
    document.querySelectorAll(LOCK_SELECTOR).forEach(field => {
      if (!('readOnly' in field)) return;
      field.readOnly = soloLectura;
      field.setAttribute('aria-readonly', soloLectura ? 'true' : 'false');
    });
  }

  // Si el módulo se vuelve a cargar, el anterior suelta su listener para no
  // acumular avisos de pausa.
  if (window.KinesisSession && window.KinesisSession._detach) {
    window.KinesisSession._detach();
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);
  if (document.body) document.body.dataset.session = state;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyLocks(state));
  } else {
    applyLocks(state);
  }

  return {
    set(next) {
      if (!STATES.includes(next)) return;
      state = next;
      if (document.body) document.body.dataset.session = state;
      applyLocks(state);
    },
    get() {
      return state;
    },
    // Vuelve a aplicar el bloqueo a los campos marcados. Se llama después de
    // repintar un panel que contenga campos bloqueados, porque los campos
    // nuevos nacen editables.
    applyLocks() {
      applyLocks(state);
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
