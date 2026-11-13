import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const CODE = readFileSync(resolve(ROOT, 'assets/js/tap.js'), 'utf-8');

function loadTap() {
  delete window.KinesisTap;
  new Function(CODE)();
  return window.KinesisTap;
}

describe('KinesisTap · respuesta al tocar', () => {
  let el;

  beforeEach(() => {
    el = document.createElement('button');
    document.body.appendChild(el);
    loadTap();
  });

  afterEach(() => {
    el.remove();
    delete window.KinesisTap;
  });

  it('responde al tocar, sin esperar a que se levante el dedo', () => {
    const fn = vi.fn();
    window.KinesisTap.bind(el, fn);
    el.dispatchEvent(new Event('pointerdown'));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('no cuenta dos veces el mismo toque', () => {
    const fn = vi.fn();
    window.KinesisTap.bind(el, fn);
    el.dispatchEvent(new Event('pointerdown'));
    el.dispatchEvent(new Event('click'));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('responde a la activación por teclado', () => {
    const fn = vi.fn();
    window.KinesisTap.bind(el, fn);
    el.dispatchEvent(new Event('click'));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('cuenta un segundo dedo aunque el primero siga apoyado', () => {
    const fn = vi.fn();
    window.KinesisTap.bind(el, fn);
    el.dispatchEvent(new Event('pointerdown'));
    el.dispatchEvent(new Event('pointerdown'));
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('deja de responder al desenganchar', () => {
    const fn = vi.fn();
    window.KinesisTap.bind(el, fn)();
    el.dispatchEvent(new Event('pointerdown'));
    expect(fn).not.toHaveBeenCalled();
  });
});
