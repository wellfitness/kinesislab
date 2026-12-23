// Quién gana cada ronda de Clava el Tiempo, sin pantalla.
(() => {
  const TARGET_MS = 10000;
  const ZONE_WIDTH = 14;

  // Se compara con la misma precisión que se enseña, para que dos tiempos que
  // se leen igual sean un empate.
  const blindDistance = ms => (ms === null ? null : Math.abs(Math.round(ms / 10) - TARGET_MS / 10));

  function brakeDistance(position, { start, end }) {
    if (position === null || position > end) return null;
    return Math.abs(Math.round((position - (start + end) / 2) * 10));
  }

  // results es [{ player, distance }] y distance es null para quien no puntúa.
  function winners(results) {
    const valid = results.filter(r => r.distance !== null);
    const best = Math.min(...valid.map(r => r.distance));
    return valid.filter(r => r.distance === best).map(r => r.player);
  }

  function brakeRound() {
    const start = 45 + Math.random() * 35;
    return {
      zone: { start, end: start + ZONE_WIDTH },
      durationMs: 2200 + Math.random() * 2300
    };
  }

  window.ClavaElTiempo = { TARGET_MS, blindDistance, brakeDistance, brakeRound, winners };
})();
