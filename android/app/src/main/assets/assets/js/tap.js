/**
 * KinesisTap — respuesta al tocar.
 * Uso: KinesisTap.bind(elemento, alResponder) en las zonas y botones de
 *      respuesta. La respuesta se registra en pointerdown, sin esperar a que
 *      se levante el dedo, y el click que el navegador lanza después del mismo
 *      toque se descarta para no contar la respuesta dos veces.
 * Un click sin pointerdown previo (teclado o lector de pantalla) sí cuenta.
 * Devuelve la función que desengancha.
 */
const KinesisTap = (() => {
  // Margen de seguridad para descartar los clicks de un toque que no llegó a
  // producir click (por ejemplo, el dedo se arrastró fuera del elemento).
  const RELEASE_RESET_MS = 1000;

  function bind(el, handler) {
    if (!el || typeof handler !== 'function') return () => {};

    // Clicks que el navegador va a lanzar por los toques ya registrados.
    let pendingClicks = 0;
    let resetTimer = null;

    const onPointerDown = (ev) => {
      pendingClicks++;
      handler(ev);
    };

    // Si tras soltar el dedo no llega el click, el contador se vacía para no
    // tragarse más adelante una activación por teclado.
    const scheduleReset = () => {
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        resetTimer = null;
        pendingClicks = 0;
      }, RELEASE_RESET_MS);
    };

    const onClick = (ev) => {
      if (pendingClicks > 0) {
        pendingClicks--;
        return;
      }
      handler(ev);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('click', onClick);
    window.addEventListener('pointerup', scheduleReset);
    window.addEventListener('pointercancel', scheduleReset);

    return function unbind() {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('click', onClick);
      window.removeEventListener('pointerup', scheduleReset);
      window.removeEventListener('pointercancel', scheduleReset);
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = null;
      pendingClicks = 0;
    };
  }

  return { bind };
})();

window.KinesisTap = KinesisTap;
