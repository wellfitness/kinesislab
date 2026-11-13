# Mejoras de interfaz en móvil y tablet y voz en iOS. Plan de implementación

> **Para quien lo ejecute.** Se ejecuta con `superpowers:executing-plans` y los ajustes de Elena (un agente que escribe a la vez, sin worktrees, `pnpm`, revisor una sola vez al final). Las casillas `- [ ]` sirven para seguir el avance. **Nada de este plan se empieza sin el visto bueno de Elena**, y las tareas marcadas con una decisión (D1 a D11) esperan a que ella la confirme.

**Objetivo.** Que la voz suene bien en iOS hasta donde Safari lo permite y que las 21 herramientas se usen con comodidad en móvil y tablet, sin controles que estorben durante la sesión.

**Arquitectura.** Los arreglos van a los módulos compartidos (`assets/js/` y `tool-base.css`) siempre que se pueda, y las herramientas solo cambian lo mínimo para engancharse a ellos. Se añaden tres módulos pequeños de una sola responsabilidad (estado de sesión, respuesta al tocar y configuración guardada).

**Tecnología.** HTML, CSS y JS vanilla. Vitest con jsdom para la lógica. Playwright (Chromium) para medir la interfaz.

**Especificación.** [docs/auditoria-ux-voz-2026-11-13.md](../../auditoria-ux-voz-2026-11-13.md). Los identificadores V, I, F y D de este plan son los de ese documento.

## Restricciones globales

- Solo se edita `src/herramientas/vanilla/`, `assets/`, `sw.js`, `scripts/` y `tests/`. Nunca `android/app/src/main/assets/` (se regenera) ni los originales React.
- Rama en la carpeta actual con `git checkout -b mejora/ux-movil-voz-ios origin/main`. Sin worktrees. Sin `git push` ni merge sin permiso de Elena.
- Gestor de paquetes `pnpm`. No se añade ninguna dependencia.
- Los textos de Elena no se cambian. Todo texto nuevo de interfaz se propone y lo aprueba ella. En los modales de ayuda no se elimina «Cuándo aplicar».
- Iconos solo Material Symbols Sharp. Tipografías Righteous y ABeeZee. Colores con los tokens de `tool-base.css`. Sin degradados ni franjas laterales.
- Controles táctiles de 44 px como mínimo. Contraste de 4,5:1 en texto normal y 3:1 en texto de 24 px o más.
- La barra de estadísticas canónica es la de `sort` y `list-sorting` (anclada al fondo, una línea en móvil).
- Toda tarea que cambie aspecto visual pasa antes por la skill `frontend-design` y se verifica midiendo a 360×740 y 800×1280.
- TDD solo donde lo pide «PRUEBAS Y TDD PROPORCIONAL». Cada tarea lo indica.
- Al tocar un archivo compartido se sube su `?v=` en todos los HTML que lo cargan y `CACHE_NAME` en `sw.js`. Se hace una vez, en la tarea de cierre de cada fase.
- Las tareas mecánicas sobre muchas herramientas (7, 9, 14, 15 y 16 en su parte por herramienta) son candidatas a MiniMax supervisado, con el listón medible de la propia tarea.

## Puntos de riesgo que las pruebas deben cubrir

1. **Un iPhone que en español solo lista voces Eloquence.** No debe sonar Eddy sin que nadie lo sepa. Prueba en la tarea 1 y comprobación en el iPhone en la tarea 5.
2. **`getVoices()` vacío al cargar y lleno después sin avisar** (Safari no siempre dispara `voiceschanged`). La voz debe resolverse en la primera locución. Prueba en la tarea 1.
3. **La app pasa a segundo plano a mitad de un ensayo** (llamada, notificación). El ensayo no cuenta y la sesión queda en pausa. Prueba de la lógica común en la tarea 7 y comprobación en el navegador, herramienta por herramienta, en la tarea 15.
4. **Palma apoyada o dos dedos en la pantalla** al responder. La respuesta debe contar una sola vez y no perderse. Prueba en la tarea 14.
5. **Configuración guardada por una versión anterior con valores que ya no existen.** Se ignoran y se usan los valores por defecto. Prueba en la tarea 16.

---

## Fase 0. Preparación

### Tarea 0. Rama y medición repetible

**Archivos**
- Modificar: `scripts/verify-ui.mjs`

Sin TDD (herramienta de medición).

- [ ] **Paso 1.** Crear la rama `mejora/ux-movil-voz-ios` desde `origin/main`.
- [ ] **Paso 2.** Ampliar `scripts/verify-ui.mjs` para que recorra las 25 pantallas en 360×740, 800×1280, 1280×800 y 740×360, en reposo y 5 s después de pulsar `#btnPlayPause`, y escriba un JSON con las métricas de la sección 2 de la auditoría (desborde horizontal, controles inalcanzables, controles de menos de 44 px, textos de menos de 13,5 px, contraste por texto, altos de `.exec-header`, `.exec-toolbar`, `.stimulus-area` y `.stats-bar`).
- [ ] **Paso 3.** Ejecutar `pnpm verify:ui` y guardar la salida como línea base. Debe reproducir las cifras de la auditoría (por ejemplo, comba en móvil con `.exec-toolbar` de 240 px).
- [ ] **Paso 4.** Commit `chore(scripts): medir interfaz en cuatro tamaños`.

---

## Fase 1. Voz en iOS

Ejecuta el agente principal. Toda la fase lleva TDD, porque es lógica pura con pruebas ya existentes en `tests/unit/tts-bridge.test.js`.

### Tarea 1. Elegir una voz española normal y descartar las Eloquence (V1)

**Archivos**
- Modificar: `assets/js/tts-bridge.js:74-103`
- Pruebas: `tests/unit/tts-bridge.test.js`

**Interfaces**
- Produce (internas): `normLang(lang: string): string`, que pasa a minúsculas y cambia `_` por `-`. `isNoveltyVoice(voice): boolean`, cierto si `voiceURI` contiene `eloquence` o si la primera palabra de `name` es Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy o Shelley.
- `pickWebVoice()` conserva su firma. Orden nuevo entre las voces españolas que no son Eloquence. Primero la que coincide con `config.lang`, después cualquier `es-es`, después la primera. Si todas las españolas son Eloquence devuelve `null` y la locución sale con `lang` y sin `voice`.

- [ ] **Paso 1. Escribir las pruebas que fallan** en el bloque `KinesisTTS · selección de voz`.

```js
const IOS = [
  { name: 'Eddy (Español (España))', lang: 'es-ES', voiceURI: 'com.apple.eloquence.es-ES.Eddy' },
  { name: 'Flo (Español (España))', lang: 'es-ES', voiceURI: 'com.apple.eloquence.es-ES.Flo' },
  { name: 'Mónica', lang: 'es-ES', voiceURI: 'com.apple.voice.compact.es-ES.Monica' },
  { name: 'Paulina', lang: 'es-MX', voiceURI: 'com.apple.voice.compact.es-MX.Paulina' },
  { name: 'Samantha', lang: 'en-US', voiceURI: 'com.apple.voice.compact.en-US.Samantha' }
];

it('en iOS no elige una voz Eloquence aunque vaya antes que Mónica', () => {
  const fake = installSpeech(IOS);
  loadBridge().speak('rojo');
  expect(fake.spoken[0].voice.name).toBe('Mónica');
});

it('prefiere una voz normal es-MX a una Eloquence es-ES', () => {
  const fake = installSpeech(IOS.filter(v => v.name !== 'Mónica'));
  loadBridge().speak('rojo');
  expect(fake.spoken[0].voice.name).toBe('Paulina');
});

it('si en español solo hay Eloquence, no fija voz y habla por idioma', () => {
  const fake = installSpeech(IOS.filter(v => /eloquence|en-US/.test(v.voiceURI)));
  loadBridge().speak('rojo');
  expect(fake.spoken[0].voice).toBeUndefined();
  expect(fake.spoken[0].lang).toBe('es-ES');
});

it('reconoce el idioma escrito con guion bajo', () => {
  const fake = installSpeech([
    { name: 'Mex', lang: 'es_MX', voiceURI: 'x' },
    { name: 'Esp', lang: 'es_ES', voiceURI: 'y' }
  ]);
  loadBridge().speak('rojo');
  expect(fake.spoken[0].voice.name).toBe('Esp');
});

it('resuelve la voz en la primera locución si la lista llegó tarde y sin aviso', () => {
  const voices = [];
  const fake = installSpeech(voices);
  const tts = loadBridge();
  voices.push(...IOS);
  tts.speak('rojo');
  expect(fake.spoken[0].voice.name).toBe('Mónica');
});
```

- [ ] **Paso 2.** `pnpm vitest run tests/unit/tts-bridge.test.js`. Deben fallar las cinco. La quinta también falla hoy, porque con la lista de iOS el código actual devuelve a Eddy.
- [ ] **Paso 3.** Implementar `normLang`, `isNoveltyVoice` y el orden nuevo de `pickWebVoice`. `spanishVoices` usa `normLang`.
- [ ] **Paso 4.** `pnpm test`. Todo en verde, incluidas las 22 pruebas anteriores del bridge.
- [ ] **Paso 5.** Commit `fix(voz): descartar las voces Eloquence de iOS al elegir la voz española`.

### Tarea 2. Mostrar la voz en uso y poder probarla (V4)

**Archivos**
- Modificar: `assets/js/tts-bridge.js` (API pública), `src/herramientas/vanilla/dashboard.html:47-56` y su script, `src/herramientas/vanilla/css/dashboard.css` (bloque `.voice-setting`)
- Pruebas: `tests/unit/tts-bridge.test.js`

**Interfaces**
- Produce: `KinesisTTS.getVoiceInfo(): { engine: 'android' | 'web' | 'none', name: string | null, lang: string | null, spanish: Array<{ name: string, lang: string, novelty: boolean }> }`. En Android `name` es `null`, porque el puente no lo expone.

- [ ] **Paso 1. Pruebas que fallan.**

```js
it('informa de la voz en uso y de las voces españolas disponibles', () => {
  installSpeech(IOS);
  const info = loadBridge().getVoiceInfo();
  expect(info.engine).toBe('web');
  expect(info.name).toBe('Mónica');
  expect(info.lang).toBe('es-ES');
  expect(info.spanish.filter(v => v.novelty).map(v => v.name)).toHaveLength(2);
});

it('sin voz española informa de que no hay voz fijada', () => {
  installSpeech(SOLO_INGLES);
  expect(loadBridge().getVoiceInfo().name).toBeNull();
});
```

- [ ] **Paso 2.** Ejecutar y ver que fallan con «getVoiceInfo is not a function».
- [ ] **Paso 3.** Implementar `getVoiceInfo`.
- [ ] **Paso 4.** En el dashboard, debajo del deslizador de voz, añadir una línea con la voz en uso y un botón «Probar voz» de 44 px de alto que, dentro del propio toque, llama a `KinesisTTS.speak('Izquierda. Derecha. Rojo. Verde.')`. La línea se actualiza con `onSpanishVoiceChange`. Texto propuesto, pendiente de Elena. «Voz en uso. Mónica (es-ES)», «Voz en uso. La del sistema» cuando `name` es `null`.
- [ ] **Paso 5.** `pnpm test` en verde. Medir en 360×740 que el botón mide 44 px o más y que el panel no desborda.
- [ ] **Paso 6.** Commit `feat(voz): mostrar y probar la voz en uso desde el dashboard`.

### Tarea 3. Aviso de voz según la plataforma (V3, D10)

**Archivos**
- Modificar: `src/herramientas/vanilla/dashboard.html:54-56` y su script

Sin TDD (copy e interfaz).

- [ ] **Paso 1.** Detectar iOS con `/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)`.
- [ ] **Paso 2.** Con iOS, el aviso muestra el texto de iOS. Propuesta pendiente de que Elena lea la ruta exacta en su iPhone. «Este dispositivo no tiene voz en español. Ve a Ajustes → Accesibilidad → Contenido leído → Voces → Español y descarga una voz.» En el resto se queda el texto actual.
- [ ] **Paso 3.** Verificar en el navegador forzando el user agent de iPhone y una lista de voces sin español.
- [ ] **Paso 4.** Commit `fix(voz): instrucciones de voz propias para iOS`.

### Tarea 4. No cancelar cuando no hay nada sonando (V2)

**Archivos**
- Modificar: `assets/js/tts-bridge.js` (`cancel()` de la rama web, hacia la línea 370)
- Pruebas: `tests/unit/tts-bridge.test.js`

**Interfaces**
- `KinesisTTS.cancel()` conserva su firma. En la rama web solo llama a `speechSynthesis.cancel()` si `speechSynthesis.speaking` o `speechSynthesis.pending` son ciertos. Las promesas pendientes se liberan igual que ahora.

- [ ] **Paso 1. Pruebas que fallan.**

```js
it('no cancela el motor si no hay nada sonando ni en cola', () => {
  const fake = installSpeech(VOICES);
  fake.speaking = false; fake.pending = false;
  loadBridge().cancel();
  expect(fake.cancelled).toBe(0);
});

it('cancela el motor si hay una locución sonando', () => {
  const fake = installSpeech(VOICES);
  fake.speaking = true;
  loadBridge().cancel();
  expect(fake.cancelled).toBe(1);
});
```

- [ ] **Paso 2.** Ejecutar y ver que falla la primera.
- [ ] **Paso 3.** Implementar la condición. El `speechSynthesis` falso de `installSpeech` no tiene hoy `speaking` ni `pending`. Hay que hacer que `speak` ponga `speaking` a cierto hasta que termine la locución, y revisar las pruebas existentes que cuentan `cancelled` para que sigan describiendo el caso real (cancelar con algo sonando).
- [ ] **Paso 4.** `pnpm test` en verde.
- [ ] **Paso 5.** Commit `fix(voz): no cancelar el motor de voz cuando está en silencio`.

### Tarea 5. Comprobación en el iPhone de Elena

No es código. Decide si hacen falta los pasos condicionales de la tarea 6.

- [ ] Abrir el dashboard en Safari del iPhone y anotar la línea «Voz en uso» y si «Probar voz» suena natural.
- [ ] Abrir colores (modo voz), flechas (modo voz), reloj y boxing. Anotar si se corta la primera sílaba, si alguna palabra se lee mal («IZQUIERDA», «Crochet», «alto») y si los pitidos bajan el volumen de la voz.
- [ ] Repetir «Probar voz» con el interruptor de silencio del iPhone activado y anotar si suena.
- [ ] Si en «Voz en uso» sale «La del sistema», anotar si suena o se queda muda (fallo WebKit 243055).

### Tarea 6. Ajustes condicionados a la tarea 5

Solo se hace lo que la tarea 5 demuestre. Cada punto lleva primero su prueba, porque para entonces será un fallo reproducido.

- [ ] **Si la primera sílaba se corta.** Tras un `cancel()` real, `speak()` espera 80 ms antes de hablar. Prueba con temporizadores falsos de Vitest.
- [ ] **Si sin voz fijada se queda muda.** Cuando solo hay Eloquence se usa la primera Eloquence `es-ES` en vez de dejar la voz sin fijar, y se cambia la tercera prueba de la tarea 1.
- [ ] **Si «IZQUIERDA» se deletrea o suena mal.** `arrows.js:96-106` pasa el texto en minúsculas a `speak` y lo mantiene en mayúsculas en pantalla.
- [ ] **Si «Crochet», «alto» u otra palabra se lee mal.** Elena decide la palabra que debe decirse en su lugar. Solo cambia el texto hablado, no el que se ve.
- [ ] **Si los pitidos bajan el volumen de la voz.** Se anota como decisión para Elena (quitar el pitido previo a la voz o separarlo en el tiempo). No se toca sin su respuesta.
- [ ] **Si Elena aprueba D9.** Selector de voz en el dashboard con `KinesisTTS.setVoice(voiceURI: string | null): void`, guardado en `kinesislab.tts`.
- [ ] Cierre de fase. Subir `?v=` de `tts-bridge.js` en los HTML que lo cargan y `CACHE_NAME`. Commit.

---

## Fase 2. Sesión sin estorbos

### Tarea 7. Modo sesión (I1, D2)

**Archivos**
- Crear: `assets/js/session-mode.js`, `tests/unit/session-mode.test.js`
- Modificar: `src/herramientas/vanilla/css/tool-base.css`, los 20 `tools/<nombre>/index.html` con `#btnPlayPause` y sus `.js`, `sw.js` (precaché)

**Interfaces**
- Produce: `KinesisSession.set(state: 'idle' | 'running' | 'paused'): void`, que escribe `document.body.dataset.session`. `KinesisSession.get(): string`. `KinesisSession.onAutoPause(fn: () => void): void`, que llama a `fn` cuando el documento pasa a oculto con el estado en `running` (lo usa la tarea 15).
- CSS: `body[data-session="running"] [data-session-hide] { display: none; }`.

TDD para el módulo. Sin TDD para el CSS y el marcado.

- [ ] **Paso 1. Pruebas que fallan** en `tests/unit/session-mode.test.js`.

```js
it('refleja el estado en el body', () => {
  KinesisSession.set('running');
  expect(document.body.dataset.session).toBe('running');
  expect(KinesisSession.get()).toBe('running');
});

it('ignora un estado desconocido', () => {
  KinesisSession.set('idle');
  KinesisSession.set('otro');
  expect(KinesisSession.get()).toBe('idle');
});

it('avisa para pausar si la app se oculta con la sesión en marcha', () => {
  const pause = vi.fn();
  KinesisSession.onAutoPause(pause);
  KinesisSession.set('running');
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(pause).toHaveBeenCalledTimes(1);
});

it('no avisa si la sesión no está en marcha', () => {
  const pause = vi.fn();
  KinesisSession.onAutoPause(pause);
  KinesisSession.set('paused');
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(pause).not.toHaveBeenCalled();
});
```

- [ ] **Paso 2.** Ejecutar y ver que fallan.
- [ ] **Paso 3.** Implementar `session-mode.js` como IIFE que expone `window.KinesisSession`, igual que `wake-lock.js`.
- [ ] **Paso 4.** En cada una de las 20 herramientas, cargar el módulo, llamar a `KinesisSession.set` donde hoy se inicia, se pausa, se reanuda y se finaliza la sesión, y marcar con `data-session-hide` los controles de configuración de `.exec-toolbar` (selectores, deslizadores, casillas y el botón de cadencia variable). Pausa y Finalizar no se marcan.
- [ ] **Paso 5.** Añadir la regla CSS en `tool-base.css` y el archivo a la precaché de `sw.js`.
- [ ] **Paso 6. Listón medido** con `pnpm verify:ui`. En marcha, a 360×740, `.exec-header` más `.exec-toolbar` suman 110 px o menos en las 20 herramientas (hoy 285 en comba y boxing). A 800×1280 suman 200 px o menos (hoy hasta 309). En reposo y en pausa los controles vuelven a verse.
- [ ] **Paso 7.** `pnpm test` y `pnpm test:e2e` en verde. Commit `feat(sesion): ocultar la configuración mientras la sesión está en marcha`.

### Tarea 8. Finalizar tiene que parar el motor, con un solo botón de parada, en comba y boxing (F7, I2)

**Archivos**
- Modificar: `tools/comba/index.html:142-147`, `tools/comba/comba.js:158-199`, `tools/boxing/index.html:166-171`, `tools/boxing/boxing.js:128-171`
- Pruebas: `tests/e2e/smoke.spec.js`

**Qué pasa hoy.** Hay dos botones y no hacen lo mismo. «DETENER» llama a `handleStartStop()`, que llama a `stopEngine()`. Este pone `isRunning` a falso, corta la voz y el temporizador y después llama a `finalize()`. El cuadrado rojo llama solo a `finalize()`, que guarda la sesión y enseña los resultados pero no para nada. Comprobado en el navegador. Tras pulsarlo, `isRunning` sigue cierto y 12 s después los ejercicios siguen avanzando.

TDD, por ser un fallo reproducido. Añadir pausa a estas herramientas es la decisión D11 y no entra aquí.

- [ ] **Paso 1. Prueba que falla** en `tests/e2e/smoke.spec.js`, una para comba y otra para boxing.

```js
test('comba: finalizar detiene el motor', async ({ page }) => {
  await page.goto('/src/herramientas/vanilla/tools/comba/index.html');
  await page.click('#btnPlayPause');
  await page.waitForTimeout(2500);
  await page.evaluate(() => tool.finalize());
  expect(await page.evaluate(() => tool.isRunning)).toBe(false);
  await expect(page.locator('#playText')).toHaveText('EMPEZAR');
});
```

- [ ] **Paso 2.** `pnpm test:e2e`. Deben fallar las dos con `isRunning` cierto.
- [ ] **Paso 3.** Hacer que `finalize()` pare el motor cuando está en marcha. `stopEngine()` sigue llamando a `finalize()` y `finalize()` no debe volver a llamar a `stopEngine()` en bucle, así que la parada (poner `isRunning` a falso, `KinesisTTS.cancel()`, limpiar el temporizador, soltar el Wake Lock, devolver el botón a «EMPEZAR» y rehabilitar la configuración) se saca a un método propio `haltEngine(): void` que usan los dos.
- [ ] **Paso 4.** Dejar un solo botón de parada visible durante la sesión, que llama a `stopEngine()`, con el aspecto del botón Finalizar del resto de herramientas. Se quita el duplicado.
- [ ] **Paso 5.** `pnpm test:e2e` en verde. **Listón medido.** En marcha hay exactamente un botón de parada visible, de 44 px o más y con contraste de 4,5:1 o más (hoy «DETENER» de comba da 1,72:1). Tras pulsarlo, la voz calla, el contador deja de avanzar, aparecen los resultados y «Repetir» inicia una sesión nueva.
- [ ] **Paso 6.** Commit `fix(comba,boxing): finalizar detiene el motor y queda un solo botón de parada`.

### Tarea 9. Barra de estadísticas canónica y etiquetas legibles (I4, I8)

**Archivos**
- Modificar: `src/herramientas/vanilla/css/tool-base.css` (regla nueva `.stats-bar`, `.stat-value`, `.stat-label`), y el `<style>` de clock, d50, fluency, go-nogo, matrix, memoria, nback, search, simon, sonidos, tracking, colores y reactive

Sin TDD (maquetación).

- [ ] **Paso 1.** Llevar a `tool-base.css` las reglas de `.stats-bar` de `sort/index.html`, que es el patrón canónico.
- [ ] **Paso 2.** Quitar de las 13 herramientas las reglas propias que la base ya cubre. `sort` y `list-sorting` también pasan a usar la regla común.
- [ ] **Paso 3. Listón medido** a 360×740 y 800×1280. `.stat-label` a 11,2 px o más en todas (hoy 8,8). Una sola fila en todas, incluida reactive (hoy dos). `position` estática y la misma separación con el borde inferior en todas.
- [ ] **Paso 4.** Commit `refactor(estadisticas): una sola barra de estadísticas para todas las herramientas`.

### Tarea 10. Contraste (I6)

**Archivos**
- Modificar: `tools/colores/index.html`, `tools/comba/index.html`, `tools/timers/index.html`, `tools/fluency/index.html`, `tools/boxing/index.html`, `src/herramientas/vanilla/css/dashboard.css`, `acerca.html` e `index.html` (botón principal de la landing)

Sin TDD. Pasa por `frontend-design`.

| Dónde | Hoy | Cambio | Resultado |
|---|---|---|---|
| Acción de colores sobre amarillo | blanco sobre `#eab308`, 1,92:1 | texto `var(--gris-900)` cuando el fondo es amarillo | 9,2:1 |
| Insignia activa de comba, «Sonido» de timers, botón de la landing | blanco sobre `#00bec8`, 2,28:1 | texto `var(--gris-900)` | 7,8:1 |
| Pista de fluency, progreso de boxing | `#6b7280` sobre `#111827`, 3,67:1 | `var(--gris-400)` | 7:1 |
| Pie del dashboard y de acerca | `#6b7280` sobre `#000806`, 4,19:1 | `var(--gris-400)` | más de 7:1 |

- [ ] **Paso 1.** Aplicar la tabla.
- [ ] **Paso 2. Listón medido.** `pnpm verify:ui` no lista ningún texto por debajo de su mínimo en esas pantallas, salvo los `h1.sr-only`, que son invisibles a propósito.
- [ ] **Paso 3.** Commit `fix(a11y): contraste AA en textos de sesión, landing y pies`.

### Tarea 11. Controles de 44 px (I7)

**Archivos**
- Modificar: `tool-base.css:937` (`.user-badge`), `tools/flechas/index.html` (`.fullscreen-btn`), `tools/list-sorting/index.html` (`.speed-select`), `dashboard.css` y `acerca.html` (enlaces del pie)

Sin TDD.

- [ ] **Paso 1.** `min-height: 44px` en `.user-badge`, 44×44 en `.fullscreen-btn`, `min-width: 44px` en `.speed-select`, y relleno vertical en los enlaces del pie hasta 44 px de alto.
- [ ] **Paso 2.** Confirmar en el navegador que en boxing, comba y matrix la etiqueta entera de cada casilla es pulsable y mide 44 px. Si no lo es, envolver la casilla en su `label`.
- [ ] **Paso 3. Listón medido.** `pnpm verify:ui` no lista ningún control por debajo de 44 px a 360×740 ni a 800×1280, salvo las casillas cuya etiqueta cumpla.
- [ ] **Paso 4.** Commit `fix(a11y): controles táctiles de 44 px`.

### Tarea 12. Protecciones táctiles y movimiento reducido (I10, I11)

**Archivos**
- Modificar: `src/herramientas/vanilla/css/tool-base.css`

Sin TDD. Antes de escribirlo se consulta en `context7` (MDN) el soporte actual de `overscroll-behavior` y `touch-action` en Safari de iOS.

- [ ] **Paso 1.** En `.view-execution` añadir `touch-action: manipulation`, `overscroll-behavior: none` y `-webkit-tap-highlight-color: transparent`. Quitar las reglas repetidas de sort, list-sorting, fluency, go-nogo y search.
- [ ] **Paso 2.** Añadir un bloque `@media (prefers-reduced-motion: reduce)` que deje las animaciones decorativas en `animation: none`. El estímulo no se toca.
- [ ] **Paso 3.** Verificar en el navegador que un doble toque rápido sobre un botón de respuesta no hace zoom y que los selectores y los modales con scroll siguen funcionando.
- [ ] **Paso 4.** Commit `fix(tactil): evitar zoom por doble toque y recarga por arrastre`.

### Tarea 13. Móvil horizontal (I5, D4)

**Archivos**
- Modificar: `tool-base.css` (bloques `orientation: landscape` de las líneas 709 y 906), `tools/comba/index.html`, `tools/boxing/index.html`, `tools/simon/index.html`, `tools/clock/index.html`, `tools/arrows/index.html`

Sin TDD.

- [ ] **Paso 1.** Reproducir cada rotura a 740×360 con `pnpm verify:ui` y localizar la regla que la causa (en comba y boxing los botones se van a x=1488 y x=748).
- [ ] **Paso 2.** Corregir en la base lo que sea común y en cada herramienta lo propio.
- [ ] **Paso 3. Listón medido.** A 740×360, en reposo y en marcha, ningún control inalcanzable ni desbordado en las 21 herramientas. A 360×740 y 800×1280 las cifras no empeoran respecto a la línea base.
- [ ] **Paso 4.** Cierre de fase. Subir `?v=` de `tool-base.css` y `CACHE_NAME`. Commit `fix(layout): herramientas utilizables con el móvil en horizontal`.

---

## Fase 3. Respuesta y robustez

### Tarea 14. Registrar la respuesta al tocar (F1, D7)

**Archivos**
- Crear: `assets/js/tap.js`, `tests/unit/tap.test.js`
- Modificar: go-nogo, d50, clock, sort, list-sorting y search (HTML y JS), `sw.js`. Son las seis que miden tiempo de reacción con `performance.now()`. nback registra acierto o fallo sin tiempo y en arrows el toque solo avanza el estímulo, así que quedan fuera

**Interfaces**
- Produce: `KinesisTap.bind(el: Element, handler: (ev: Event) => void): () => void`. Llama a `handler` en `pointerdown` de cualquier puntero. El `click` que el navegador lanza después del mismo toque se descarta. Un `click` sin `pointerdown` previo (teclado o lector de pantalla) sí llama a `handler`. Devuelve la función que desengancha.

TDD (afecta al dato que se guarda).

- [ ] **Paso 1. Pruebas que fallan.** El módulo se carga con `new Function(code)()`, como hace `tests/setup.js` con los demás. `el` es un `button` creado y añadido al `body` en `beforeEach`.

```js
it('responde al tocar, sin esperar a que se levante el dedo', () => {
  const fn = vi.fn();
  KinesisTap.bind(el, fn);
  el.dispatchEvent(new Event('pointerdown'));
  expect(fn).toHaveBeenCalledTimes(1);
});

it('no cuenta dos veces el mismo toque', () => {
  const fn = vi.fn();
  KinesisTap.bind(el, fn);
  el.dispatchEvent(new Event('pointerdown'));
  el.dispatchEvent(new Event('click'));
  expect(fn).toHaveBeenCalledTimes(1);
});

it('responde a la activación por teclado', () => {
  const fn = vi.fn();
  KinesisTap.bind(el, fn);
  el.dispatchEvent(new Event('click'));
  expect(fn).toHaveBeenCalledTimes(1);
});

it('cuenta un segundo dedo aunque el primero siga apoyado', () => {
  const fn = vi.fn();
  KinesisTap.bind(el, fn);
  el.dispatchEvent(new Event('pointerdown'));
  el.dispatchEvent(new Event('pointerdown'));
  expect(fn).toHaveBeenCalledTimes(2);
});

it('deja de responder al desenganchar', () => {
  const fn = vi.fn();
  KinesisTap.bind(el, fn)();
  el.dispatchEvent(new Event('pointerdown'));
  expect(fn).not.toHaveBeenCalled();
});
```

- [ ] **Paso 2.** Ejecutar y ver que fallan.
- [ ] **Paso 3.** Implementar `tap.js`.
- [ ] **Paso 4.** En las seis herramientas, sustituir el `onclick` de las zonas y botones de respuesta por `KinesisTap.bind`. Los botones de configuración, pausa y finalizar siguen con `click`.
- [ ] **Paso 5.** Verificar en el navegador, con pantalla táctil emulada, que cada herramienta registra una respuesta por toque y que el tiempo de reacción mostrado no incluye la duración de la pulsación (mantener el dedo 500 ms no suma 500 ms).
- [ ] **Paso 6.** `pnpm test` y `pnpm test:e2e`. Commit `fix(respuesta): medir el tiempo de reacción al tocar y no al soltar`.

### Tarea 15. Pausa automática al salir de la app (F2, D5)

**Archivos**
- Modificar: los `.js` de las herramientas que ya tienen pausa (17 de las 20 con `#btnPlayPause`)

**Interfaces**
- Consume: `KinesisSession.onAutoPause(fn)` de la tarea 7.

La lógica común ya está probada en la tarea 7. Aquí se verifica en el navegador.

- [ ] **Paso 1.** En cada herramienta que ya tiene pausa, registrar con `KinesisSession.onAutoPause` la misma función que hoy ejecuta el botón de pausa. El ensayo en curso se descarta sin contar como omisión ni como error. Comba, boxing y memoria no tienen pausa (en memoria el botón llama a `tool.start()`), así que en ellas no se registra nada y se comportan como hoy hasta que Elena decida D11. Antes de empezar se hace la lista exacta de herramientas con pausa leyendo el manejador de `#btnPlayPause` de cada una.
- [ ] **Paso 2.** Verificar en cada herramienta, cambiando de pestaña con la sesión en marcha, que al volver está en pausa, que los contadores no han cambiado y que el cronómetro no ha avanzado.
- [ ] **Paso 3.** Commit `fix(sesion): pausar al salir de la app`.

### Tarea 16. Recordar la última configuración (F3, D6)

**Archivos**
- Crear: `assets/js/tool-config.js`, `tests/unit/tool-config.test.js`
- Modificar: los `.js` de las 20 herramientas con configuración, `sw.js`

**Interfaces**
- Produce: `KinesisConfig.load(toolId: string, defaults: object): object`, que devuelve `defaults` con los valores guardados solo para las claves que existen en `defaults` y tienen su mismo tipo. `KinesisConfig.save(toolId: string, values: object): void`. Clave de almacenamiento `kinesislab.config.<toolId>`.

TDD (datos guardados).

- [ ] **Paso 1. Pruebas que fallan.**

```js
it('sin nada guardado devuelve los valores por defecto', () => {
  expect(KinesisConfig.load('go-nogo', { nivel: 'basico', tiempo: 2 }))
    .toEqual({ nivel: 'basico', tiempo: 2 });
});

it('recupera lo guardado', () => {
  KinesisConfig.save('go-nogo', { nivel: 'avanzado', tiempo: 3 });
  expect(KinesisConfig.load('go-nogo', { nivel: 'basico', tiempo: 2 }))
    .toEqual({ nivel: 'avanzado', tiempo: 3 });
});

it('ignora claves desconocidas y valores de otro tipo', () => {
  localStorage.setItem('kinesislab.config.go-nogo', JSON.stringify({ nivel: 7, tiempo: 3, viejo: true }));
  expect(KinesisConfig.load('go-nogo', { nivel: 'basico', tiempo: 2 }))
    .toEqual({ nivel: 'basico', tiempo: 3 });
});

it('con datos corruptos devuelve los valores por defecto', () => {
  localStorage.setItem('kinesislab.config.go-nogo', '{roto');
  expect(KinesisConfig.load('go-nogo', { nivel: 'basico' })).toEqual({ nivel: 'basico' });
});

it('no mezcla la configuración de dos herramientas', () => {
  KinesisConfig.save('d50', { tiempo: 5 });
  expect(KinesisConfig.load('clock', { tiempo: 4 })).toEqual({ tiempo: 4 });
});
```

- [ ] **Paso 2.** Ejecutar y ver que fallan.
- [ ] **Paso 3.** Implementar `tool-config.js`.
- [ ] **Paso 4.** En cada herramienta, cargar la configuración al arrancar y guardarla al cambiar un control. Si un valor guardado ya no está entre las opciones del selector, se usa el valor por defecto.
- [ ] **Paso 5.** Verificar en el navegador en tres herramientas (go-nogo, clock, boxing) que al recargar se conservan modo, nivel y tiempo.
- [ ] **Paso 6.** Cierre de fase. `?v=` y `CACHE_NAME`. Commit `feat(config): recordar la última configuración de cada herramienta`.

---

## Fase 4. Dashboard

### Tarea 17. Dashboard más corto (I3, D3)

**Archivos**
- Modificar: `src/herramientas/vanilla/dashboard.html`, `src/herramientas/vanilla/css/dashboard.css:137-180`

Sin TDD. Pasa por `frontend-design` y `taste-skill`. **No empieza hasta que Elena elija la dirección** (tarjetas compactas en dos columnas, filas con icono a la izquierda, u otra). Los textos de las tarjetas no se tocan.

- [ ] **Paso 1.** Presentar a Elena dos variantes en el navegador a 360×740 y 800×1280 y esperar su elección.
- [ ] **Paso 2.** Implementar la variante elegida.
- [ ] **Paso 3. Listón medido.** A 360×740 la primera herramienta empieza por encima de 600 px (hoy 766) y la página mide 4.500 px o menos (hoy 9.006). A 800×1280 hay tres columnas y la página mide 2.700 px o menos (hoy 5.363). Sin desborde, tarjetas de 44 px o más y enfocables con teclado.
- [ ] **Paso 4.** `impeccable detect` sin anti-patrones. Commit.

---

## Fase 5. Sin conexión

### Tarea 18. Iconos y estilos sin red (F5)

**Archivos**
- Modificar: `sw.js`, `tests/e2e/smoke.spec.js`. Los demás dependen de lo que salga en el paso 1

TDD, por ser un fallo que primero hay que reproducir.

- [ ] **Paso 1. Reproducir.** Prueba de Playwright que carga el dashboard con red, espera a que el service worker esté activo, pasa el contexto a `setOffline(true)`, abre `tools/go-nogo/index.html` en una página nueva y comprueba que `tool-base.css` ha cargado y que el ancho de un icono Material es el de un icono y no el de su texto. Si pasa, F5 se cierra como no reproducido y la tarea termina aquí.
- [ ] **Paso 2.** Si falla por el `?v=`, hacer que la búsqueda en caché use `ignoreSearch: true` como respaldo.
- [ ] **Paso 3.** Si falla por las fuentes, servir desde el propio dominio las que ya usa la app Android (el script `sync-android-assets.sh` ya las tiene en local) y añadirlas a la precaché. Antes se comprueba con Elena el peso que añade.
- [ ] **Paso 4.** La prueba del paso 1 en verde. Commit `fix(offline): iconos y estilos disponibles sin conexión en la web`.

---

## Fase 6. Tablet

### Tarea 19. Cabecera y estímulos en tablet (I9)

**Archivos**
- Modificar: `tool-base.css` (cabecera en `min-width: 768px`, rejilla de matrix en 497-531), `tools/memoria/index.html`, `tools/tracking/index.html:16`, `tools/nback/index.html:69-70`

Sin TDD. Pasa por `frontend-design`.

- [ ] **Paso 1.** Reducir la cabecera en tablet y hacer que los iconos de memoria, el punto de tracking, la rejilla de matrix y la figura de nback crezcan con `clamp()` y `vmin`, como ya hacen arrows y trace.
- [ ] **Paso 2. Listón medido** a 800×1280. Cabecera de 72 px o menos (hoy 113). Iconos de memoria de 80 px o más (hoy 56). Punto de tracking de 96 px o más (hoy 60). A 360×740 las cifras no cambian.
- [ ] **Paso 3.** Commit `feat(tablet): aprovechar la pantalla en tablet`.

---

## Cierre

### Tarea 20. Retrospectiva y auditoría

- [ ] `git diff --stat origin/main` y confirmar que no hay archivos fuera de las rutas permitidas ni dependencias nuevas.
- [ ] `pnpm test`, `pnpm test:e2e` y `pnpm verify:ui` en verde, y comparar con la línea base de la tarea 0.
- [ ] Pasar el agente `revisor` una sola vez sobre toda la rama. No aplica `seguridad` (no hay autenticación, base de datos, pagos ni secretos).
- [ ] Enseñar a Elena el acta completa y la lista de decisiones que hayan surgido. La subida, la versión de la app y la compilación de Android las decide ella.

## Fuera de este plan

- Grabar las locuciones con voz propia (D1), añadir barra de estadísticas donde hoy no la hay (D8) y añadir pausa a comba, boxing y memoria (D11). Si Elena aprueba D11, va en una tarea propia con TDD, porque pausar un bucle de voz con `speakAndWait` es lógica nueva que afecta a los datos de la sesión.
- Pantalla completa en todas las herramientas (F4) y atajos de teclado (F6).
- Unificar las dos paletas (I12), la tipografía de timers (I13), las capturas del manifest (I14) y el recuento del `CLAUDE.md` (I16).
- Todo lo que sigue abierto de `AUDITORIA.md` del 28-oct y no aparece aquí.
