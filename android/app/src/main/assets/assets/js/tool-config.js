/**
 * KinesisConfig — configuración guardada de cada herramienta.
 * Uso: KinesisConfig.load(idHerramienta, valoresPorDefecto) devuelve los
 *      valores por defecto con lo guardado, solo para las claves que existen
 *      en los valores por defecto y son del mismo tipo.
 *      KinesisConfig.save(idHerramienta, valores) guarda la configuración.
 *      KinesisConfig.bind(idHerramienta, controles) deja los controles en el
 *      valor guardado y vuelve a guardar cuando la usuaria los cambia.
 * Clave de almacenamiento: kinesislab.config.<idHerramienta>.
 * La configuración se recuerda por herramienta y por dispositivo. No se
 * guardan contadores, récords ni el estado de la sesión.
 */
const KinesisConfig = (() => {
  const PREFIX = 'kinesislab.config.';

  function storageKey(toolId) {
    return PREFIX + toolId;
  }

  function readStored(toolId) {
    try {
      const raw = localStorage.getItem(storageKey(toolId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function load(toolId, defaults) {
    const base = (defaults && typeof defaults === 'object') ? defaults : {};
    const result = {};
    Object.keys(base).forEach(key => { result[key] = base[key]; });

    const stored = readStored(toolId);
    if (!stored) return result;

    Object.keys(base).forEach(key => {
      if (!Object.prototype.hasOwnProperty.call(stored, key)) return;
      const value = stored[key];
      if (value === null || typeof value !== typeof base[key]) return;
      result[key] = value;
    });
    return result;
  }

  function save(toolId, values) {
    if (!values || typeof values !== 'object') return;
    const stored = readStored(toolId) || {};
    Object.keys(values).forEach(key => { stored[key] = values[key]; });
    try {
      localStorage.setItem(storageKey(toolId), JSON.stringify(stored));
    } catch (_) {
      // Si el navegador no deja guardar (modo privado), la herramienta sigue
      // funcionando con los valores por defecto.
    }
  }

  // --- Parte de DOM ---

  function elementOf(control) {
    if (control.el) return control.el;
    if (!control.selector) return null;
    return document.querySelector(control.selector);
  }

  function readControl(control) {
    if (typeof control.read === 'function') return control.read();
    const el = elementOf(control);
    if (!el) return undefined;
    if (el.tagName === 'SELECT') return el.value;
    if (el.type === 'checkbox') return el.checked;
    if (el.tagName === 'BUTTON') return el.classList.contains('active');
    return el.value;
  }

  // Devuelve false cuando el valor guardado ya no sirve (opción que no está,
  // valor fuera del rango), para que se quede el valor por defecto.
  function applyControl(control, value) {
    if (typeof control.apply === 'function') {
      control.apply(value);
      return true;
    }
    const el = elementOf(control);
    if (!el) return false;

    if (el.tagName === 'SELECT') {
      const existe = Array.prototype.some.call(el.options, option => option.value === value);
      if (!existe) return false;
      el.value = value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    if (el.type === 'checkbox') {
      el.checked = !!value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    if (el.tagName === 'BUTTON') {
      const activo = el.classList.contains('active');
      if (activo !== !!value) el.click();
      return true;
    }

    const numero = Number(value);
    if (!isNaN(numero)) {
      if (el.min !== '' && el.min !== undefined && numero < Number(el.min)) return false;
      if (el.max !== '' && el.max !== undefined && numero > Number(el.max)) return false;
    }
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function snapshot(controls) {
    const values = {};
    controls.forEach(control => {
      const value = readControl(control);
      if (value !== undefined) values[control.key] = value;
    });
    return values;
  }

  /**
   * controls: [{ key, selector | el, read?, apply? }]
   * El valor por defecto de cada control es el que tiene en la página, así que
   * si el valor guardado ya no existe se queda el de siempre.
   */
  function bind(toolId, controls) {
    const list = (controls || []).filter(control => control && control.key);
    if (!list.length) return;

    const restore = () => {
      const defaults = snapshot(list);
      const guardados = load(toolId, defaults);

      list.forEach(control => {
        if (!Object.prototype.hasOwnProperty.call(guardados, control.key)) return;
        applyControl(control, guardados[control.key]);
      });

      list.forEach(control => {
        const el = elementOf(control);
        if (!el) return;
        const evento = el.tagName === 'BUTTON' ? 'click' : 'change';
        el.addEventListener(evento, () => save(toolId, snapshot(list)));
      });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', restore);
    } else {
      restore();
    }
  }

  return { load, save, bind };
})();

window.KinesisConfig = KinesisConfig;
