// Verificación en navegador de los puntos críticos del arreglo y medición
// repetible de la interfaz en cuatro tamaños:
//   - contraste real (calculado desde el render) del botón principal
//   - tamaño real de los controles táctiles
//   - fuente real de los campos de formulario
//   - presencia y funcionamiento del control global de voz
//   - desborde horizontal, controles fuera de alcance, textos pequeños,
//     contraste de cada texto y altos de las cuatro zonas de la herramienta
//
// Recorre 25 pantallas (landing, dashboard, acerca, ranking y las 21
// herramientas) más legal y privacy, en 360x740, 800x1280, 1280x800 y
// 740x360, en reposo y 5 s después de pulsar el botón de inicio.
//
// Uso: node scripts/verify-ui.mjs

import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(process.cwd());
const PORT = 4180;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = path.join(ROOT, 'docs', 'capturas');
const MEASURE_FILE = path.join(SHOTS, 'medidas-ui.json');

function luminance(rgb) {
  const c = rgb.map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrast(fg, bg) {
  const a = luminance(fg), b = luminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

function parseRgb(value) {
  const m = value.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1].split(',').map(s => parseFloat(s.trim()));
  return { rgb: parts.slice(0, 3), a: parts.length > 3 ? parts[3] : 1 };
}

function blend(fg, bg) {
  return fg.rgb.map((v, i) => v * fg.a + bg[i] * (1 - fg.a));
}

const TOOLS = [
  'bomba', 'clava-el-tiempo', 'colores', 'cuantos-hay', 'd50', 'dibuja', 'director-orquesta',
  'estatua-son', 'flechas', 'go-nogo', 'list-sorting', 'maleta', 'matrix', 'memoria',
  'mimica', 'ojo-lince', 'palabra-prohibida', 'quien-soy', 'ritmo-dos', 'semaforo-mesa', 'simon',
  'sin-vocales', 'sonidos', 'verdad-o-trola'
];

// Las 25 pantallas de la auditoría, más legal y privacy, que verify-ui ya
// revisaba antes.
const PAGES = [
  { name: 'landing', path: '/index.html' },
  { name: 'dashboard', path: '/src/herramientas/vanilla/dashboard.html' },
  { name: 'acerca', path: '/src/herramientas/vanilla/acerca.html' },
  { name: 'ranking', path: '/src/herramientas/vanilla/ranking.html' },
  { name: 'legal', path: '/legal.html' },
  { name: 'privacy', path: '/privacy.html' },
  ...TOOLS.map(t => ({ name: `tool:${t}`, tool: true, path: `/src/herramientas/vanilla/tools/${t}/index.html` }))
];

const VIEWPORTS = [
  { name: 'movil', width: 360, height: 740, dpr: 3, shots: true },
  { name: 'tablet-v', width: 800, height: 1280, dpr: 1.5, shots: true },
  { name: 'tablet-h', width: 1280, height: 800, dpr: 1.5, shots: false },
  { name: 'movil-h', width: 740, height: 360, dpr: 3, shots: true }
];

/**
 * Medición del DOM. Se ejecuta dentro de la página, así que no puede cerrar
 * sobre nada de este módulo.
 */
function measureDom() {
  const vw = window.innerWidth, vh = window.innerHeight;

  const desc = el => {
    if (!el || !el.tagName) return '';
    const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    const txt = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls ? '.' + cls : ''}${txt ? ' "' + txt + '"' : ''}`;
  };

  const visible = el => {
    if (!el || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (typeof el.checkVisibility === 'function' &&
        !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    return true;
  };

  const box = el => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  };

  const out = {
    vw, vh,
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth > vw,
    controles: [],
    voice: null,
    primary: null,
    primaryBehind: null
  };

  // ── Controles interactivos, con la zona de toque efectiva y la exención
  //    de los enlaces en línea ─────────────────────────────────────────────
  document.querySelectorAll('button, input, select, textarea, a[href], [role=button]')
    .forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;   // oculto
      const cs = getComputedStyle(el);
      const rec = {
        tag: el.tagName.toLowerCase(),
        id: el.id || el.className.split(' ')[0] || '(sin id)',
        w: Math.round(r.width), h: Math.round(r.height),
        fontSize: parseFloat(cs.fontSize),
        bg: cs.backgroundColor, color: cs.color,
        inline: false
      };

      // Zona de toque efectiva: en un checkbox con etiqueta, la zona
      // real es la etiqueta, no la casilla.
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        const lab = el.labels && el.labels.length ? el.labels[0] : null;
        if (lab) {
          const lr = lab.getBoundingClientRect();
          rec.effectiveW = Math.round(lr.width);
          rec.effectiveH = Math.round(lr.height);
        }
      }

      // Enlace en línea: dentro de un texto. WCAG 2.5.8 lo exime del
      // mínimo de 44px porque aumentarlo rompería la lectura. Se
      // detecta por dos señales: que el padre contenga más texto que
      // el propio enlace, o que el alto del enlace no supere el
      // interlineado del bloque que lo contiene (el tamaño está
      // ceñido al texto, no al objetivo).
      if (el.tagName === 'A' && el.parentElement) {
        const own = el.textContent.trim();
        const around = el.parentElement.textContent.trim();
        if (around.length > own.length + 2) rec.inline = true;
        const pcs = getComputedStyle(el.parentElement);
        const plh = parseFloat(pcs.lineHeight);
        const pfs = parseFloat(pcs.fontSize) || 16;
        const lineHeight = isNaN(plh) ? pfs * 1.2 : plh;
        if (r.height <= lineHeight + 1) rec.inline = true;
      }

      out.controles.push(rec);
    });

  // ── Control global de voz ──────────────────────────────────────────────
  const vr = document.getElementById('voiceRate');
  if (vr) {
    const r = vr.getBoundingClientRect();
    const warn = document.getElementById('voiceWarning');
    out.voice = {
      value: vr.value, label: document.getElementById('voiceRateLabel')?.textContent,
      w: Math.round(r.width), h: Math.round(r.height),
      // Visibilidad real: el atributo hidden no vence a display:flex.
      warningVisible: warn ? getComputedStyle(warn).display !== 'none' : false
    };
  }

  // ── Línea de voz en uso y botón de prueba (dashboard) ─────────────────
  const current = document.getElementById('voiceCurrent');
  const testBtn = document.getElementById('btnTestVoice');
  if (current || testBtn) {
    out.voiceCurrent = {
      texto: current ? current.textContent.trim() : null,
      visible: current ? visible(current) : false,
      box: box(current)
    };
    out.voiceTestButton = {
      visible: testBtn ? visible(testBtn) : false,
      box: box(testBtn)
    };
  }

  // ── Contraste del botón principal ──────────────────────────────────────
  const btn = document.querySelector('.btn-primary');
  if (btn) {
    const cs = getComputedStyle(btn);
    out.primary = { bg: cs.backgroundColor, color: cs.color };
    // Fondo real detrás del botón: se sube por los ancestros hasta el
    // primero que aporta color, empezando por el padre.
    let el = btn.parentElement, bg = null;
    while (el && !bg) {
      const p = getComputedStyle(el).backgroundColor;
      const m = p.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const parts = m[1].split(',').map(s => parseFloat(s.trim()));
        if (parts.length < 4 || parts[3] > 0) bg = { rgb: parts.slice(0, 3), a: parts.length > 3 ? parts[3] : 1 };
      }
      el = el.parentElement;
    }
    out.primaryBehind = bg ? bg.rgb : null;
  }

  // ── Desborde horizontal ────────────────────────────────────────────────
  const de = document.documentElement;
  const all = Array.from(document.body.querySelectorAll('*'));
  out.hOverflow = all.filter(visible)
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(o => o.r.right > vw + 1 || o.r.left < -1)
    .sort((a, b) => (b.r.right - a.r.right))
    .slice(0, 6)
    .map(o => `${desc(o.el)} [${Math.round(o.r.left)}..${Math.round(o.r.right)}]`);

  // ── Objetivos táctiles de la lista amplia de selectores ────────────────
  const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], summary, [tabindex]:not([tabindex="-1"]), [onclick]';
  const inter = Array.from(document.querySelectorAll(sel)).filter(visible);
  out.interactiveCount = inter.length;
  out.smallTargets = inter
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(o => o.r.width < 43.5 || o.r.height < 43.5)
    .map(o => `${desc(o.el)}${o.el.type ? ' type=' + o.el.type : ''} ${Math.round(o.r.width)}x${Math.round(o.r.height)}`);

  // Controles fuera de la ventana sin posibilidad de alcanzarlos con scroll
  const scrollableAncestor = el => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) return true;
    }
    return de.scrollHeight > vh + 1 && !/hidden|clip/.test(getComputedStyle(de).overflowY) &&
      !/hidden|clip/.test(getComputedStyle(document.body).overflowY);
  };
  out.unreachable = inter
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(o => (o.r.bottom > vh + 1 || o.r.top < -1 || o.r.right > vw + 1) && !scrollableAncestor(o.el))
    .map(o => `${desc(o.el)} top=${Math.round(o.r.top)} bottom=${Math.round(o.r.bottom)}`)
    .slice(0, 8);

  // ── Texto pequeño y contraste ──────────────────────────────────────────
  const parse = v => {
    const m = v && v.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 };
  };
  const lum = rgb => {
    const c = rgb.map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); const [hi, lo] = x > y ? [x, y] : [y, x]; return (hi + 0.05) / (lo + 0.05); };
  const hex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const bgOf = el => {
    const layers = [];
    for (let p = el; p; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let base = [255, 255, 255];
    const last = layers[layers.length - 1];
    if (last && last.a >= 1) { base = last.rgb; layers.pop(); }
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      base = base.map((v, k) => l.rgb[k] * l.a + v * (1 - l.a));
    }
    return base;
  };
  const small = new Map(), low = new Map();
  const seen = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode;
    if (!n.nodeValue || !n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    if (/Material Symbols/i.test(cs.fontFamily)) continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 13.5) {
      const k = `${fs}px ${desc(el)}`;
      small.set(k, (small.get(k) || 0) + 1);
    }
    const fg = parse(cs.color);
    const bg = bgOf(el);
    if (fg && bg) {
      const fgc = fg.a < 1 ? fg.rgb.map((v, k) => v * fg.a + bg[k] * (1 - fg.a)) : fg.rgb;
      const cr = ratio(fgc, bg);
      const big = fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
      if (cr < (big ? 3 : 4.5)) {
        const k = `${hex(fgc)} sobre ${hex(bg)} = ${cr.toFixed(2)} (${fs}px${big ? ', grande' : ''})`;
        if (!low.has(k)) low.set(k, desc(el));
      }
    }
  }
  out.smallText = Array.from(small.keys()).slice(0, 14);
  out.smallTextCount = small.size;
  out.lowContrast = Array.from(low.entries()).map(([k, v]) => `${k} → ${v}`).slice(0, 14);

  // ── Estructura de la herramienta ───────────────────────────────────────
  const q = s => document.querySelector(s);
  const sb = q('.stats-bar');
  out.layout = {
    header: box(q('.exec-header')),
    toolbar: box(q('.exec-toolbar')),
    stimulus: box(q('.stimulus-area')),
    stats: box(sb)
  };
  if (sb && visible(sb)) {
    const cs = getComputedStyle(sb);
    const tops = new Set(Array.from(sb.children).filter(visible).map(c => Math.round(c.getBoundingClientRect().top / 6)));
    out.statsBar = {
      position: cs.position, rows: tops.size,
      gapBottom: Math.round(vh - sb.getBoundingClientRect().bottom),
      fontSize: cs.fontSize
    };
  }
  // Elemento visible más grande dentro del área de estímulo (para ver si escala)
  const st = q('.stimulus-area');
  if (st) {
    let best = null;
    st.querySelectorAll('*').forEach(el => {
      if (!visible(el)) return;
      const f = parseFloat(getComputedStyle(el).fontSize);
      const own = Array.from(el.childNodes).some(c => c.nodeType === 3 && c.nodeValue.trim());
      if (own && (!best || f > best.f)) best = { f, d: desc(el) };
    });
    out.biggestText = best ? `${best.f}px ${best.d}` : null;
  }
  out.dashCols = (() => {
    const cards = Array.from(document.querySelectorAll('[class*="card"]')).filter(visible);
    if (cards.length < 4) return null;
    const firstTop = Math.round(cards[0].getBoundingClientRect().top);
    const row = cards.filter(c => Math.abs(c.getBoundingClientRect().top - firstTop) < 4);
    return { cards: cards.length, cols: row.length, card: box(cards[0]) };
  })();
  return out;
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = spawn('python', [path.join(ROOT, 'scripts', 'serve.py'), String(PORT)], {
    cwd: ROOT, stdio: 'ignore'
  });
  await new Promise(r => setTimeout(r, 1200));

  const browser = await chromium.launch();
  const medidas = {};
  const errores = [];

  try {
    await Promise.all(VIEWPORTS.map(async vp => {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dpr > 2 ? 2 : vp.dpr,
        isMobile: true, hasTouch: true
      });

      for (const p of PAGES) {
        const page = await ctx.newPage();
        const pageErrors = [];
        page.on('pageerror', e => pageErrors.push('pageerror: ' + String(e.message).slice(0, 160)));
        page.on('console', m => { if (m.type() === 'error') pageErrors.push('console: ' + m.text().slice(0, 160)); });
        page.on('requestfailed', r => pageErrors.push('requestfailed: ' + r.url().replace(BASE, '').slice(0, 120)));

        const key = `${p.name}|${vp.name}`;
        const rec = { pagina: p.name, viewport: vp.name, tamano: `${vp.width}x${vp.height}`, errores: pageErrors };

        try {
          await page.goto(BASE + p.path, { waitUntil: 'load', timeout: 30000 });
          await page.waitForTimeout(900);
          rec.reposo = await page.evaluate(measureDom);
          if (vp.shots) await page.screenshot({ path: path.join(SHOTS, `${vp.name}_${p.name.replace(/:/g, "-")}_reposo.png`) });

          if (p.tool) {
            const btn = page.locator('#btnPlayPause');
            if (await btn.count() && await btn.first().isVisible()) {
              await btn.first().click({ timeout: 3000 }).catch(e => pageErrors.push('click: ' + String(e.message).slice(0, 100)));
              await page.waitForTimeout(5200);
              rec.marcha = await page.evaluate(measureDom);
              if (vp.shots) await page.screenshot({ path: path.join(SHOTS, `${vp.name}_${p.name.replace(/:/g, "-")}_marcha.png`) });
            } else {
              rec.sinBotonInicio = true;
            }
          }
        } catch (e) {
          rec.fatal = String(e.message).slice(0, 200);
        }

        medidas[key] = rec;
        if (pageErrors.length) errores.push({ key, errores: pageErrors });
        await page.close();
      }

      await ctx.close();
    }));
  } finally {
    await browser.close();
    server.kill();
  }

  fs.writeFileSync(MEASURE_FILE, JSON.stringify(medidas, null, 1));

  // Comprobación aparte: el aviso de voz en español, forzado a visible, para
  // confirmar que no se parte en columnas y que no desborda.
  {
    const server2 = spawn('python', [path.join(ROOT, 'scripts', 'serve.py'), String(PORT + 1)], {
      cwd: ROOT, stdio: 'ignore'
    });
    await new Promise(r => setTimeout(r, 1200));
    const browser2 = await chromium.launch();
    const page = await browser2.newPage({ viewport: { width: 360, height: 800 } });
    await page.goto(`http://127.0.0.1:${PORT + 1}/src/herramientas/vanilla/dashboard.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    await page.evaluate(() => { document.getElementById('voiceWarning').hidden = false; });
    await page.waitForTimeout(200);
    const box = await page.evaluate(() => {
      const w = document.getElementById('voiceWarning');
      const r = w.getBoundingClientRect();
      return {
        visible: getComputedStyle(w).display !== 'none',
        w: Math.round(r.width), h: Math.round(r.height),
        scrollX: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    console.log(`--- aviso de voz forzado (360px) ---`);
    console.log(`  visible=${box.visible} tamaño=${box.w}x${box.h} scroll horizontal=${box.scrollX ? 'SÍ (mal)' : 'no'}`);
    await page.screenshot({ path: path.join(SHOTS, 'dashboard-aviso.png') });
    await browser2.close();
    server2.kill();
  }

  // Comprobación aparte: en contexto táctil real (hover:none) ninguna regla
  // :hover puede quedar fuera de @media (hover: hover), y ninguna regla
  // :focus-visible puede quedar encerrada dentro (el indicador de foco
  // desaparecería en tablet y móvil).
  {
    const server2 = spawn('python', [path.join(ROOT, 'scripts', 'serve.py'), String(PORT + 1)], {
      cwd: ROOT, stdio: 'ignore'
    });
    await new Promise(r => setTimeout(r, 1200));
    const browser2 = await chromium.launch();
    const TOUCH_PAGES = ['/legal.html', '/privacy.html', '/index.html',
      '/src/herramientas/vanilla/dashboard.html',
      ...TOOLS.map(t => `/src/herramientas/vanilla/tools/${t}/index.html`)];

    console.log('=== HOVER EN CONTEXTO TÁCTIL (hover: none) ===\n');
    for (const url of TOUCH_PAGES) {
      const context = await browser2.newContext({
        viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true
      });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${PORT + 1}${url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);
      const res = await page.evaluate(() => {
        const sueltos = [];      // :hover fuera del envoltorio
        const atrapados = [];    // :focus-visible dentro del envoltorio
        const recorrer = (reglas, enHover) => {
          for (const r of reglas) {
            if (r.media) {
              const esHover = r.conditionText && r.conditionText.replace(/\s+/g, ' ').trim().toLowerCase() === '(hover: hover)';
              recorrer(r.cssRules, enHover || esHover);
              continue;
            }
            if (!r.selectorText) continue;
            const partes = r.selectorText.split(',').map(s => s.trim()).filter(Boolean);
            const conHover = partes.filter(s => s.includes(':hover'));
            const conFoco = partes.filter(s => s.includes(':focus-visible'));
            if (conHover.length && !enHover) sueltos.push(...conHover);
            if (conFoco.length && enHover) atrapados.push(...conFoco);
          }
        };
        for (const sheet of document.styleSheets) {
          try { recorrer(sheet.cssRules, false); } catch { /* hoja externa no accesible */ }
        }
        return {
          hoverActivo: matchMedia('(hover: hover)').matches,
          sueltos, atrapados
        };
      });
      const ok = res.sueltos.length === 0 && res.atrapados.length === 0 && !res.hoverActivo;
      console.log(`--- ${url} ---`);
      console.log(`  (hover: hover) coincide: ${res.hoverActivo ? 'SÍ (mal en táctil)' : 'no'}`);
      console.log(`  :hover fuera del envoltorio: ${res.sueltos.length}${res.sueltos.length ? ' -> ' + res.sueltos.join(', ') : ''}`);
      console.log(`  :focus-visible encerrado: ${res.atrapados.length}${res.atrapados.length ? ' -> ' + res.atrapados.join(', ') : ''}`);
      console.log(`  veredicto: ${ok ? 'OK' : 'FALLA'}`);
      console.log('');
      await context.close();
    }
    await browser2.close();
    server2.kill();
  }

  console.log('\n=== VERIFICACIÓN EN NAVEGADOR ===\n');
  for (const vp of VIEWPORTS) {
    console.log(`\n######## ${vp.name} (${vp.width}x${vp.height}) ########\n`);
    for (const p of PAGES) {
      const rec = medidas[`${p.name}|${vp.name}`];
      if (!rec) continue;
      const r = rec.reposo || {};
      const label = `${p.name}-${vp.name}`;
      console.log(`--- ${label} ---`);
      if (r.primary) {
        const fg = parseRgb(r.primary.color);
        const bg = parseRgb(r.primary.bg);
        const behind = r.primaryBehind || [0, 0, 0];
        const bgSolid = blend(bg, behind);
        const ratio = contrast(fg.rgb, bgSolid);
        const border = contrast(bgSolid, behind);
        console.log(`  botón principal: texto ${r.primary.color} sobre ${r.primary.bg} -> ${ratio.toFixed(2)}:1 ${ratio >= 4.5 ? 'OK AA' : 'FALLA AA'}`);
        console.log(`  separación del fondo: ${border.toFixed(2)}:1 ${border >= 3 ? 'OK (WCAG 1.4.11)' : 'FALLA 1.4.11'}`);
      }
      const small = (r.controles || []).filter(c => {
        if (c.inline) return false;   // enlace en línea: exento (WCAG 2.5.8)
        const w = c.effectiveW != null ? c.effectiveW : c.w;
        const h = c.effectiveH != null ? c.effectiveH : c.h;
        return w < 44 || h < 44;
      });
      const smallFont = (r.controles || []).filter(c => ['input', 'select', 'textarea'].includes(c.tag) && c.fontSize < 16);
      console.log(`  controles < 44px: ${small.length}${small.length ? ' -> ' + small.map(s => `${s.tag}#${s.id}(${s.effectiveW ?? s.w}x${s.effectiveH ?? s.h})`).join(', ') : ''}`);
      console.log(`  campos con fuente < 16px: ${smallFont.length}${smallFont.length ? ' -> ' + smallFont.map(s => `${s.tag}#${s.id}(${s.fontSize}px)`).join(', ') : ''}`);
      console.log(`  scroll horizontal: ${r.overflowX ? 'SÍ (mal)' : 'no'}`);
      if (r.voice) {
        console.log(`  control de voz: valor=${r.voice.value} etiqueta=${r.voice.label} tamaño=${r.voice.w}x${r.voice.h} aviso=${r.voice.warningVisible ? 'visible' : 'oculto'}`);
      }
      if (r.voiceCurrent) {
        console.log(`  voz en uso: "${r.voiceCurrent.texto}" visible=${r.voiceCurrent.visible}`);
      }
      if (r.voiceTestButton) {
        const b = r.voiceTestButton.box;
        console.log(`  botón probar voz: visible=${r.voiceTestButton.visible} tamaño=${b ? b.w + 'x' + b.h : '-'}${r.voiceTestButton.visible && b && b.h < 44 ? ' FALLA (<44px)' : ''}`);
      }
      console.log(`  desborde horizontal: ${(r.hOverflow || []).length ? 'SÍ (mal) -> ' + r.hOverflow.join(' | ') : 'no'}`);
      console.log(`  controles inalcanzables: ${(r.unreachable || []).length ? 'SÍ (mal) -> ' + r.unreachable.join(' | ') : 'no'}`);
      console.log(`  objetivos táctiles < 44px: ${(r.smallTargets || []).length}${r.smallTargets && r.smallTargets.length ? ' -> ' + r.smallTargets.slice(0, 5).join(' | ') : ''}`);
      console.log(`  textos < 13,5px: ${r.smallTextCount || 0}${r.smallText && r.smallText.length ? ' -> ' + r.smallText.slice(0, 3).join(' | ') : ''}`);
      console.log(`  texto con contraste bajo: ${(r.lowContrast || []).length}${r.lowContrast && r.lowContrast.length ? ' -> ' + r.lowContrast.slice(0, 3).join(' | ') : ''}`);
      if (r.layout) {
        const L = r.layout;
        console.log(`  zonas: cabecera=${L.header ? L.header.h : '-'} controles=${L.toolbar ? L.toolbar.h : '-'} estímulo=${L.stimulus ? L.stimulus.h : '-'} estadísticas=${L.stats ? L.stats.h : '-'}`);
      }
      if (r.dashCols) {
        console.log(`  dashboard: ${r.dashCols.cards} tarjetas, ${r.dashCols.cols} columnas, primera a y=${r.dashCols.card ? r.dashCols.card.y : '-'} (alto ${r.dashCols.card ? r.dashCols.card.h : '-'})`);
      }
      if (rec.marcha && rec.marcha.layout) {
        const L = rec.marcha.layout;
        console.log(`  zonas en marcha: cabecera=${L.header ? L.header.h : '-'} controles=${L.toolbar ? L.toolbar.h : '-'} estímulo=${L.stimulus ? L.stimulus.h : '-'} estadísticas=${L.stats ? L.stats.h : '-'}`);
      }
      if (rec.errores && rec.errores.length) {
        console.log(`  errores: ${rec.errores.length} -> ${rec.errores.slice(0, 3).join(' | ')}`);
      }
      console.log('');
    }
  }

  console.log(`\n=== RESUMEN ===`);
  console.log(`  mediciones: ${Object.keys(medidas).length} (${PAGES.length} pantallas x ${VIEWPORTS.length} tamaños)`);
  console.log(`  errores de consola o recursos: ${errores.length}${errores.length ? ' -> ' + errores.map(e => e.key).join(', ') : ''}`);
  console.log(`  capturas en ${SHOTS}`);
  console.log(`  medidas en ${MEASURE_FILE}`);
}

main().catch(e => { console.error(e); process.exit(1); });
