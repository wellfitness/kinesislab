import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const CODE = readFileSync(resolve(ROOT, 'assets/js/session-mode.js'), 'utf-8');

const STATES = ['idle', 'running', 'paused'];

/**
 * Carga el módulo en limpio. Se recarga en cada prueba para que no arrastre
 * estado, y el módulo se desengancha del anterior al cargarse.
 */
function loadSessionMode() {
  delete window.KinesisSession;
  new Function(CODE)();
  return window.KinesisSession;
}

describe('KinesisSession · estado de sesión', () => {
  let originalHidden;

  beforeEach(() => {
    originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    loadSessionMode();
  });

  afterEach(() => {
    if (originalHidden) Object.defineProperty(document, 'hidden', originalHidden);
    else delete document.hidden;
    document.body.removeAttribute('data-session');
    delete window.KinesisSession;
  });

  it('refleja el estado en el body', () => {
    window.KinesisSession.set('running');
    expect(document.body.dataset.session).toBe('running');
    expect(window.KinesisSession.get()).toBe('running');
  });

  it('ignora un estado desconocido', () => {
    window.KinesisSession.set('idle');
    window.KinesisSession.set('otro');
    expect(window.KinesisSession.get()).toBe('idle');
  });

  it('avisa para pausar si la app se oculta con la sesión en marcha', () => {
    const pause = vi.fn();
    window.KinesisSession.onAutoPause(pause);
    window.KinesisSession.set('running');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('no avisa si la sesión no está en marcha', () => {
    const pause = vi.fn();
    window.KinesisSession.onAutoPause(pause);
    window.KinesisSession.set('paused');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pause).not.toHaveBeenCalled();
  });

  it('acepta solo los tres estados de sesión', () => {
    STATES.forEach(state => {
      window.KinesisSession.set(state);
      expect(window.KinesisSession.get()).toBe(state);
    });
  });

  describe('campos bloqueados durante la sesión', () => {
    let campo;

    beforeEach(() => {
      campo = document.createElement('input');
      campo.setAttribute('data-session-lock', '');
      document.body.appendChild(campo);
    });

    afterEach(() => {
      campo.remove();
    });

    it('deja el campo en solo lectura con la sesión en marcha', () => {
      window.KinesisSession.set('running');
      expect(campo.readOnly).toBe(true);
    });

    it('vuelve a permitir la edición en pausa', () => {
      window.KinesisSession.set('running');
      window.KinesisSession.set('paused');
      expect(campo.readOnly).toBe(false);
    });

    it('vuelve a permitir la edición en reposo', () => {
      window.KinesisSession.set('running');
      window.KinesisSession.set('idle');
      expect(campo.readOnly).toBe(false);
    });

    it('no toca los campos que no están marcados', () => {
      const libre = document.createElement('input');
      document.body.appendChild(libre);
      window.KinesisSession.set('running');
      expect(libre.readOnly).toBe(false);
      libre.remove();
    });

    it('vuelve a bloquear los campos repintados durante la sesión', () => {
      window.KinesisSession.set('running');
      // Un panel repintado crea campos nuevos, que nacen editables.
      const repintado = document.createElement('input');
      repintado.setAttribute('data-session-lock', '');
      document.body.appendChild(repintado);
      expect(repintado.readOnly).toBe(false);
      window.KinesisSession.applyLocks();
      expect(repintado.readOnly).toBe(true);
      repintado.remove();
    });
  });
});
