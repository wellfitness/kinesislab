import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const CODE = readFileSync(resolve(ROOT, 'assets/js/tool-config.js'), 'utf-8');

function loadConfig() {
  delete window.KinesisConfig;
  new Function(CODE)();
  return window.KinesisConfig;
}

describe('KinesisConfig · configuración guardada', () => {
  beforeEach(() => {
    loadConfig();
  });

  afterEach(() => {
    delete window.KinesisConfig;
  });

  it('sin nada guardado devuelve los valores por defecto', () => {
    expect(window.KinesisConfig.load('go-nogo', { nivel: 'basico', tiempo: 2 }))
      .toEqual({ nivel: 'basico', tiempo: 2 });
  });

  it('recupera lo guardado', () => {
    window.KinesisConfig.save('go-nogo', { nivel: 'avanzado', tiempo: 3 });
    expect(window.KinesisConfig.load('go-nogo', { nivel: 'basico', tiempo: 2 }))
      .toEqual({ nivel: 'avanzado', tiempo: 3 });
  });

  it('ignora claves desconocidas y valores de otro tipo', () => {
    localStorage.setItem('kinesislab.config.go-nogo', JSON.stringify({ nivel: 7, tiempo: 3, viejo: true }));
    expect(window.KinesisConfig.load('go-nogo', { nivel: 'basico', tiempo: 2 }))
      .toEqual({ nivel: 'basico', tiempo: 3 });
  });

  it('con datos corruptos devuelve los valores por defecto', () => {
    localStorage.setItem('kinesislab.config.go-nogo', '{roto');
    expect(window.KinesisConfig.load('go-nogo', { nivel: 'basico' })).toEqual({ nivel: 'basico' });
  });

  it('no mezcla la configuración de dos herramientas', () => {
    window.KinesisConfig.save('d50', { tiempo: 5 });
    expect(window.KinesisConfig.load('clock', { tiempo: 4 })).toEqual({ tiempo: 4 });
  });
});

describe('KinesisConfig · restauración en los controles', () => {
  let select;
  let rango;

  beforeEach(() => {
    loadConfig();

    select = document.createElement('select');
    select.innerHTML = '<option value="basico">Básico</option><option value="avanzado">Avanzado</option>';
    select.value = 'basico';
    document.body.appendChild(select);

    rango = document.createElement('input');
    rango.type = 'range';
    rango.min = '2';
    rango.max = '20';
    rango.value = '4';
    document.body.appendChild(rango);
  });

  afterEach(() => {
    select.remove();
    rango.remove();
    delete window.KinesisConfig;
  });

  it('aplica el valor guardado y dispara el cambio', () => {
    const onChange = vi.fn();
    select.addEventListener('change', onChange);
    window.KinesisConfig.save('go-nogo', { nivel: 'avanzado' });

    window.KinesisConfig.bind('go-nogo', [{ key: 'nivel', selector: 'select' }]);

    expect(select.value).toBe('avanzado');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('deja el valor por defecto si el guardado ya no está entre las opciones', () => {
    window.KinesisConfig.save('go-nogo', { nivel: 'inexistente' });

    window.KinesisConfig.bind('go-nogo', [{ key: 'nivel', selector: 'select' }]);

    expect(select.value).toBe('basico');
  });

  it('deja el valor por defecto si el guardado está fuera del rango', () => {
    window.KinesisConfig.save('boxing', { golpes: '99' });

    window.KinesisConfig.bind('boxing', [{ key: 'golpes', selector: 'input' }]);

    expect(rango.value).toBe('4');
  });

  it('guarda la configuración cuando la usuaria cambia un control', () => {
    window.KinesisConfig.bind('go-nogo', [{ key: 'nivel', selector: 'select' }]);

    select.value = 'avanzado';
    select.dispatchEvent(new Event('change', { bubbles: true }));

    expect(window.KinesisConfig.load('go-nogo', { nivel: 'basico' })).toEqual({ nivel: 'avanzado' });
  });
});
