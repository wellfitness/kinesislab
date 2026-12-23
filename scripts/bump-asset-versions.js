// Sube el versionador (?v=) de los recursos compartidos que han cambiado,
// para que el navegador no sirva la versión cacheada.
//
// Solo actúa sobre la fuente; el bundle de Android lo regenera
// scripts/sync-android-assets.sh.
//
// Uso: node scripts/bump-asset-versions.js <version>

import fs from 'node:fs';
import path from 'node:path';

const version = process.argv[2];
if (!version) {
  console.error('Uso: node scripts/bump-asset-versions.js <version>');
  process.exit(1);
}

const ROOT = path.resolve(process.cwd());
const TARGETS = [
  'tts-bridge.js',
  'session-stats.js',
  'session-stats-ui.js',
  'session-mode.js',
  'tap.js',
  'tool-config.js',
  'mesa.js',
  'mesa-ui.js',
  'juego.js',
  'tool-base.css',
  'mesa.css',
  'dashboard.css'
];
const SOURCE_DIRS = ['src/herramientas/vanilla'];
const TOOLS_DIR = path.join(ROOT, 'src/herramientas/vanilla/tools');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const files = [];
for (const dir of SOURCE_DIRS) files.push(...walk(path.join(ROOT, dir)));
files.push(path.join(ROOT, 'index.html'));

// El JavaScript propio de cada herramienta se deduce de los archivos de su
// carpeta, no de una lista de nombres escrita a mano. Así, una herramienta
// nueva queda cubierta desde el primer día, también con sus archivos de datos.
function ownScriptsByTool() {
  const map = new Map();
  if (!fs.existsSync(TOOLS_DIR)) return map;
  for (const entry of fs.readdirSync(TOOLS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const own = fs.readdirSync(path.join(TOOLS_DIR, entry.name)).filter(name => name.endsWith('.js'));
    map.set(entry.name, own);
  }
  return map;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const OWN_SCRIPTS = ownScriptsByTool();

let changed = 0;
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  let out = html;
  for (const target of TARGETS) {
    const re = new RegExp(`(${escapeRegExp(target)}\\?v=)([0-9.]+)`, 'g');
    out = out.replace(re, `$1${version}`);
  }

  // Solo se toca el JavaScript propio dentro de la carpeta de su herramienta,
  // para no subir el número de un archivo con el mismo nombre en otro sitio.
  const toolDir = path.basename(path.dirname(file));
  const parentDir = path.basename(path.dirname(path.dirname(file)));
  const own = parentDir === 'tools' ? OWN_SCRIPTS.get(toolDir) || [] : [];
  for (const name of own) {
    const re = new RegExp(`("${escapeRegExp(name)}\\?v=)([0-9.]+)`, 'g');
    out = out.replace(re, `$1${version}`);
  }

  if (out !== html) {
    fs.writeFileSync(file, out, 'utf8');
    changed++;
  }
}
console.log(`Versionador actualizado a ${version} en ${changed} ficheros.`);
