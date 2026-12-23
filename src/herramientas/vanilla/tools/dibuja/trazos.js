/**
 * Dibuja.Drawing — los trazos del dibujo, sin pantalla.
 * Los puntos se guardan medidos desde el centro del papel, no en píxeles. Así,
 * al girar la tablet, el dibujo se recoloca entero.
 */
window.Dibuja = window.Dibuja || {};
window.Dibuja.Drawing = class {
  constructor() { this.strokes = []; }

  begin(style, point) { this.strokes.push({ ...style, points: [point] }); }

  extend(point) { this.strokes.at(-1).points.push(point); }

  // Cuánto se aleja el último trazo de donde empezó.
  lastReach() {
    const [[x0, y0], ...rest] = this.strokes.at(-1).points;
    return rest.reduce((max, [x, y]) => Math.max(max, Math.hypot(x - x0, y - y0)), 0);
  }

  undo() { this.strokes.pop(); }

  clear() { this.strokes = []; }

  view(width, height) {
    const reach = axis => this.strokes.reduce(
      (max, stroke) => stroke.points.reduce((m, p) => Math.max(m, Math.abs(p[axis])), max), 0);
    const scale = Math.min(width, height, width / 2 / (reach(0) || 0.5), height / 2 / (reach(1) || 0.5));
    return {
      scale,
      toPaper: ([x, y]) => [(x - width / 2) / scale, (y - height / 2) / scale],
      toScreen: ([x, y]) => [x * scale + width / 2, y * scale + height / 2]
    };
  }
};
