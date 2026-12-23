// Reparto de cada ronda de ¿Cuántos Hay?, sin pantalla.
(() => {
  const MIN_ITEMS = 6;
  const MAX_ITEMS = 15;
  const ICONS = [
    { icon: 'star', color: '#facc15' },
    { icon: 'favorite', color: '#fb7185' },
    { icon: 'home', color: '#60a5fa' },
    { icon: 'dark_mode', color: '#c084fc' },
    { icon: 'cloud', color: '#cbd5e1' },
    { icon: 'umbrella', color: '#38bdf8' },
    { icon: 'eco', color: '#34d399' },
    { icon: 'pets', color: '#a3e635' },
    { icon: 'cake', color: '#f472b6' },
    { icon: 'directions_car', color: '#22d3ee' },
    { icon: 'flight', color: '#93c5fd' },
    { icon: 'key', color: '#fbbf24' },
    { icon: 'music_note', color: '#f9a8d4' },
    { icon: 'anchor', color: '#2dd4bf' },
    { icon: 'park', color: '#4ade80' },
    { icon: 'local_cafe', color: '#fdba74' }
  ];

  const between = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = between(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Cuatro números seguidos. La buena puede ser cualquiera de ellos.
  function buildOptions(answer) {
    const first = answer - between(0, Math.min(3, answer - 1));
    return [0, 1, 2, 3].map(n => first + n);
  }

  function buildRound() {
    const total = between(MIN_ITEMS, MAX_ITEMS);
    const answer = between(2, Math.min(9, total - 2));
    const [target, ...rest] = shuffle(ICONS);
    const others = rest.slice(0, between(2, 4));
    const items = Array.from({ length: total }, (_, i) => (i < answer ? target : others[i % others.length]));
    return { target, answer, items: shuffle(items), options: buildOptions(answer) };
  }

  window.CuantosHay = { buildRound, shuffle };
})();
