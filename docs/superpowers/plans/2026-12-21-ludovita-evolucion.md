# Evolución del catálogo hacia Ludovita. Plan de implementación

> **Para quien lo ejecute.** Se ejecuta con `superpowers:executing-plans` y los ajustes de Elena (un agente que escribe a la vez, sin worktrees, `pnpm`, `revisor` una sola vez al final sobre todo el trabajo). Las casillas `- [ ]` sirven para seguir el avance. No hacer `git push` ni merge a `main` sin permiso explícito de Elena.

**Objetivo.** Transformar el catálogo de herramientas clínicas de KinesisLab en 19 juegos cálidos, accesibles y disfrutables para adultos de 40 a 70+ años y mayores en casa (12 replanteados o fusionados, 2 intactos para NEAT y 5 nuevos juegos compartidos para 2 a 4 personas en la misma pantalla).

**Arquitectura.** Todo sigue siendo HTML, CSS y JS vanilla 100 % offline sin backend ni login, apoyado en `tool-base.css` y los módulos compartidos de `assets/js/` (`session-stats-ui.js`, `tool-config.js`, `session-mode.js`, `tts-bridge.js`, `cadence-scheduler.js`, `tap.js`, `wake-lock.js`). Se depura la capa compartida para quitar el tono de examen clínico, se consolidan duplicados mediante 3 fusiones y se añaden 5 juegos de mesa autocontenidos.

**Tecnología.** HTML, CSS y JS vanilla. Web Audio API para síntesis local sin archivos de audio. `KinesisTTS` para voz en español. Vitest con jsdom para lógica pura. Playwright (Chromium) para E2E y medición visual en 4 viewports.

**Especificación.** Auditoría y decisiones cerradas con Elena en la conversación actual (21-dic-2026): retirar `tracking`, `nback` y `clock`; dejar `boxing` y `comba` intactos para NEAT; fusionar `flechas` + `arrows`, `colores` + `reactive` y `sort` + `list-sorting`; conservar `Modo orden` y `Celda trampa` en `matrix`; replantear `sonidos` con Modos 1 y 2 (`Oído y gesto` y `¿Qué ha sonado?`); crear 5 juegos compartidos (`mimica`, `ritmo-dos`, `ojo-lince`, `maleta`, `semaforo-mesa`).

## Restricciones globales

- Solo se edita `src/herramientas/vanilla/`, `assets/`, `sw.js`, `sitemap.xml`, `scripts/` y `tests/`. Nunca `android/app/src/main/assets/` (se regenera con `scripts/sync-android-assets.sh`) ni `src/herramientas/*.tsx`.
- Hay cambios previos sin commitear del rebranding Ludovita en `main`. Prohibido ejecutar `git reset`, `git checkout --` o revertir cambios previos. Sin worktrees. Sin `git push`.
- No tocar `src/herramientas/vanilla/tools/boxing/` ni `src/herramientas/vanilla/tools/comba/`.
- Gestor de paquetes `pnpm`. Sin dependencias nuevas.
- Tipografías `Righteous` (titulares) y `ABeeZee` (cuerpo). Paleta con tokens de `assets/css/design-tokens.css` y `tool-base.css`. Iconografía exclusiva con `Material Symbols Sharp`. Cero emojis en UI y textos.
- Redacción en castellano natural sin calcos anglosajones (sin guiones largos parentéticos `—` ni abuso de dos puntos `:` dentro de oraciones).
- Objetivos táctiles mínimo `44x44px` (`>= 56px` en zonas principales de juego), `font-size >= 16px` en todo `input`, `select` y `textarea`, contraste WCAG 2.1 AA (`>= 4.5:1` texto normal, `>= 3:1` texto grande) y cero scroll horizontal en `360x740`, `800x1280`, `1280x800` y `740x360`.
- Regla estricta de CSS verificada por `verify-ui.mjs`. Todo `:hover` debe vivir dentro de `@media (hover: hover)` y ningún `:focus-visible` puede quedar dentro de `@media (hover: hover)`.
- Toda herramienta debe cargar `tool-base.css`, `wake-lock.js`, `tool-config.js` (`KinesisConfig.bind` enlazado a controles dentro de `[data-session-hide]`), `session-mode.js` (`KinesisSession.onAutoPause`), `session-stats.js`, `session-stats-ui.js`, `#btnPlayPause` y `#stimulusContainer`.
- TDD obligatorio en lógica pura nueva (`ojo-lince` generador de cartas y `list-sorting` validación de packs). Sin TDD en maquetación pura (se verifica midiendo con `verify:ui` y Playwright).

## Puntos de riesgo que las pruebas deben cubrir

1. **Leyenda en móvil horizontal (`568x320`, `640x360`, `740x360`, `915x412`) en `colores` y `sonidos`.** La leyenda editable no puede tapar la palabra de acción ni recortarse. Cubierto por `tests/e2e/leyenda-movil-horizontal.spec.js` (Tareas 3 y 4).
2. **`:hover` suelto o `:focus-visible` atrapado en estilos inline de juegos nuevos.** Rompería el tacto en Android o quitaría el foco de teclado. Cubierto por `scripts/verify-ui.mjs` (Tarea 14).
3. **Persistencia de configuración en las 19 herramientas y tolerancia a valores guardados obsoletos.** Cubierto por `tests/e2e/config-guardada.spec.js` (Tarea 13).
4. **Pausa automática al ocultar la app y doble toque simultáneo al responder en `d50`.** El ensayo en curso no cuenta como fallo y dos dedos solo registran una respuesta. Cubierto por `tests/e2e/respuesta-y-pausa.spec.js` (Tareas 6 y 13).
5. **Integridad matemática de los datos de juego.** En `ojo-lince`, cada par de cartas debe compartir exactamente 1 icono sin duplicados internos; en `list-sorting`, las escalas de tamaño deben ser estrictamente crecientes y sin ambigüedades. Cubierto por `tests/unit/ojo-lince.test.js` y `tests/unit/list-sorting-data.test.js` (Tareas 5 y 10).

---

## Fase 1. Base transversal y replanteamiento de los 12 juegos existentes

### Tarea 1. Base transversal Ludovita, retirada de 6 carpetas y dashboard

**Archivos**
- Modificar: `assets/js/session-stats-ui.js`, `src/herramientas/vanilla/dashboard.html`
- Eliminar carpetas: `src/herramientas/vanilla/tools/{tracking,nback,clock,arrows,reactive,sort}`

**Interfaces**
- Conserva `window.SessionStatsUI` (`init`, `showResults`, `openUserSelector`, `refreshBadge`) y `#resultsOverlay.active`.
- Conserva en `dashboard.html` los IDs `#searchInput`, `#voiceRate`, `#voiceRateLabel`, `#voiceWarning`, `#voiceWarningText`, `#voiceCurrent`, `#btnTestVoice` y las clases `.filter-btn`, `.category-section`, `.tool-card`.

Sin TDD (UI y copy).

- [x] **Paso 1.** En `assets/js/session-stats-ui.js`, retirar la inyección del botón "Ranking del centro", cambiar "¿Quién entrena?" por "¿Quién juega?", actualizar `ludovita-backup-` y textos de copia a Ludovita, cambiar el título de resultados a `¡Buen rato!` y ocultar `ms·IES` y `d′` dentro de `<details class="results-tech-details">`. (Ya aplicado; verificar limpieza y estilos de `.results-tech-details` si hiciera falta.)
- [x] **Paso 2.** Eliminar las 6 carpetas retiradas o absorbidas (`tracking`, `nback`, `clock`, `arrows`, `reactive`, `sort`). (Ya aplicado; verificar ausencia en disco.)
- [x] **Paso 3.** Reorganizar `src/herramientas/vanilla/dashboard.html` con las 5 familias (`juntos`, `atencion`, `memoria`, `palabras`, `movimiento`) y los 19 juegos activos con copy cálido y sin "doble tarea" ni jerga clínica. (Ya aplicado; verificar que no queden referencias rotas ni textos clínicos.)
- [ ] **Paso 4.** Verificar con `pnpm test` que los tests unitarios base pasan y hacer commit `feat(ludovita): base transversal sin tono clinico y nuevo catalogo en dashboard`.

---

### Tarea 2. Replantear `go-nogo` ("Toca y Frena") y fusionar `flechas` + `arrows` ("Flechas con Trampa")

**Archivos**
- Modificar: `src/herramientas/vanilla/tools/go-nogo/index.html`, `src/herramientas/vanilla/tools/go-nogo/go-nogo.js`
- Modificar: `src/herramientas/vanilla/tools/flechas/index.html`, `src/herramientas/vanilla/tools/flechas/flechas.js`

**Interfaces**
- `go-nogo` conserva `#modeSelect` (`touch`, `voice`), `#levelSelect` (`basic` por defecto, `distractors`, `inverted`), `select[name="speed"]` (incluyendo `4000`, `2500` por defecto y `1200`), y las propiedades `tool.currentLevel`, `tool.currentMode`, `tool.currentSpeed`, `tool.isPlaying`, `tool.misses`, `tool.falseAlarms`, `tool.trialStart`.
- `flechas` expone en `select[name="level"]`: `normal` (Sigue la flecha), `conflict` (Sigue la palabra) y `audio-conflict` (Oído contra vista, absorbiendo `arrows` con 2 o 4 direcciones vía `KinesisTTS`), y en `#speedSelect`: `manual` (Sin prisa), `4000` (Tranquilo), `3000` (Cómodo, default), `1800` (Vivo).

Sin TDD (verificación Playwright).

- [ ] **Paso 1.** Actualizar `go-nogo/index.html` y `go-nogo.js`: título "Toca y Frena", retirar nivel `sart` y cálculo `post-error slowing`, añadir ritmo Tranquilo (`4000`) y Cómodo (`2500`, default), suavizar el sonido de despiste (tono suave corto en vez de pitido seco 220 Hz) y reescribir el modal de ayuda sin jerga clínica ni ejercicios de sala.
- [ ] **Paso 2.** Actualizar `flechas/index.html` y `flechas.js`: título "Flechas con Trampa", integrar el modo `audio-conflict` (la flecha apunta a una dirección y la voz `KinesisTTS` dicta la dirección a seguir, con selector o ciclo de 2/4 direcciones y calentamiento de voz), añadir ritmo `manual` (botón grande "Siguiente" y toque en área central) y reescribir modal con ejemplos suaves aptos sentado.
- [ ] **Paso 3.** Comprobar ambos con `pnpm exec playwright test tests/e2e/config-guardada.spec.js -g "go-nogo|flechas"`.
- [ ] **Paso 4.** Commit `feat(juegos): replantear toca-y-frena y fusionar flechas con conflicto auditivo`.

---

### Tarea 3. Fusionar `colores` + `reactive` ("Colores y Gestos")

**Archivos**
- Modificar: `src/herramientas/vanilla/tools/colores/index.html`, `src/herramientas/vanilla/tools/colores/colores.js`

**Interfaces**
- Conserva obligatoriamente `#coloresAction`, `#coloresLegend`, `#stimulusContainer` y `tool.updateAction(index, value)` con 4 acciones editables en el modo por defecto para mantener intacto el test horizontal en `tests/e2e/leyenda-movil-horizontal.spec.js`.

Sin TDD (verificación Playwright).

- [ ] **Paso 1.** Actualizar `colores/index.html` y `colores.js`: título "Colores y Gestos", simplificar el selector de nivel a 3 modos (`color-action` default, `stroop` verbal en grupo, `color-sound` absorbiendo `reactive` con 2 colores y 2 tonos cálidos diferenciados visibles al menos 1,5 s).
- [ ] **Paso 2.** Sustituir las 4 acciones por defecto por gestos amables (`APLAUSO`, `MANOS ARRIBA`, `TOCA MESA`, `GUIÑO`), añadir icono geométrico pequeño junto a cada color para daltonismo, poner ritmos `4500` Tranquilo, `3000` Cómodo (default) y `2000` Vivo, retirar modo `Bloques` y el texto de "coste de interferencia", y reescribir el modal de ayuda.
- [ ] **Paso 3.** Ejecutar `pnpm exec playwright test tests/e2e/leyenda-movil-horizontal.spec.js -g "colores"` y verificar 4/4 PASS.
- [ ] **Paso 4.** Commit `feat(juegos): fusionar colores y senales en Colores y Gestos`.

---

### Tarea 4. Replantear `sonidos` ("Escucha y Actúa", Modos 1 y 2)

**Archivos**
- Modificar: `src/herramientas/vanilla/tools/sonidos/index.html`, `src/herramientas/vanilla/tools/sonidos/sonidos.js`

**Interfaces**
- En Modo 1 (`gestos`, por defecto) conserva obligatoriamente `#sonidosAction`, `#sonidosLegend`, `#stimulusContainer` y `tool.updateAction(index, value)` con 3 acciones editables compatibles con `tests/e2e/leyenda-movil-horizontal.spec.js`.
- Añade `#modeSelect` (`gestos` Oído y gesto, `identifica` ¿Qué ha sonado?), selector de presets de gestos (`sentado`, `pie`), checkbox `Incluir pausa`, checkbox `Mostrar icono` y nivel de identificación (`1` o `2` sonidos).

Sin TDD (audio y UI verificados en Playwright).

- [ ] **Paso 1.** Implementar en `sonidos.js` el motor Web Audio de 4 timbres inconfundibles (100 % offline): `campana` (acorde brillante 880 + 1320 Hz, 550 ms, icono `notifications`), `tambor` (doble golpe percusivo 145 a 70 Hz, icono `music_note`), `silbido` (glissando melódico 520 a 980 a 820 Hz, icono `air`) y `pausa` (bocina suave de 2 notas para "¡Quieto!", icono `pan_tool`).
- [ ] **Paso 2.** Añadir panel previo para **probar cada sonido** en reposo con botones `>= 48px`, presets de gestos (`Sentado en mesa`: `APLAUSO`, `MANOS ARRIBA`, `TOCA MESA`; `De pie suave`: `PASO ATRÁS`, `BRAZOS EN CRUZ`, `GIRO SUAVE`) y opción de pausa e icono de apoyo en Modo 1 (`gestos`).
- [ ] **Paso 3.** Implementar Modo 2 (`identifica` "¿Qué ha sonado?"): oculta la leyenda de gestos, funciona 100 % sin cronómetro, reproduce 1 sonido o una pareja de 2 sonidos seguidos, muestra 3 botones gigantes (`Campanilla`, `Tambor`, `Silbido`) más botón `Repetir sonido`, y ante un fallo invita a volver a escuchar sin penalizar.
- [ ] **Paso 4.** Reescribir el modal de ayuda, revisar `@media (hover: hover)` y ejecutar `pnpm exec playwright test tests/e2e/leyenda-movil-horizontal.spec.js -g "sonidos"`.
- [ ] **Paso 5.** Commit `feat(juegos): replantear sonidos como Escucha y Actua con dos modos y timbres claros`.

---

### Tarea 5. Fusionar `list-sorting` + `sort` ("¿Iban en Orden?") con TDD en sus datos

**Archivos**
- Modificar: `src/herramientas/vanilla/tools/list-sorting/index.html`, `src/herramientas/vanilla/tools/list-sorting/list-sorting.js`
- Crear test: `tests/unit/list-sorting-data.test.js`

**Interfaces**
- Exporta datos puros en `window.ListSortingData` (y en `module.exports` si existe `module`) con `ANIMALS` (20 animales) y `HOME_ITEMS` (20 cosas de casa sin ambigüedades de tamaño, cada ítem `{ name, size }`).
- Conserva en `tool` las propiedades `phase`, `rounds`, `misses`, `isPlaying` y `KinesisSession.onAutoPause` para la prueba migrada de pausa.

Con TDD en los packs de datos.

- [ ] **Paso 1. Escribir el test que falla** en `tests/unit/list-sorting-data.test.js`: comprobar que `ANIMALS` y `HOME_ITEMS` tienen al menos 16 elementos cada uno, nombres únicos en mayúsculas y propiedad `size` estrictamente creciente sin empates ni ambigüedades.
- [ ] **Paso 2.** Ejecutar `pnpm test tests/unit/list-sorting-data.test.js` y confirmar FAIL.
- [ ] **Paso 3.** Actualizar `list-sorting.js` y `list-sorting/index.html`:
  - Temas en selector: `animals` (Animales), `home` (Cosas de casa depuradas, sin `COL > SANDÍA`), `numbers` (Números sencillos, absorbiendo `sort`).
  - Niveles: `easy` (3 elementos, menor a mayor) y `challenge` (4 elementos o mayor a menor).
  - Ritmos: `manual` (Sin prisa con botón `Siguiente` y `Ver de nuevo`), `3500` (Tranquilo, default), `2500` (Cómodo).
  - Checkbox `Voz` (`KinesisTTS.speakAndWait` para leer cada elemento y no pisar tiempos).
  - Suavizar el sonido de error y reescribir el modal sin menciones a "NIH Toolbox", "WM categorial" ni "pesa rusa".
- [ ] **Paso 4.** Ejecutar `pnpm test tests/unit/list-sorting-data.test.js` y confirmar PASS.
- [ ] **Paso 5.** Commit `feat(juegos): fusionar sort y list-sorting en Iban en Orden con voz y sin prisa`.

---

### Tarea 6. Replantear `search` ("Encuentra al Intruso"), `trace` ("Dibuja en el Aire") y `matrix` ("Mapa de Luces")

**Archivos**
- Modificar: `src/herramientas/vanilla/tools/search/index.html`, `src/herramientas/vanilla/tools/search/search.js`
- Modificar: `src/herramientas/vanilla/tools/trace/index.html`, `src/herramientas/vanilla/tools/trace/trace.js`
- Modificar: `src/herramientas/vanilla/tools/matrix/index.html`, `src/herramientas/vanilla/tools/matrix/matrix.js`

**Interfaces**
- `matrix` conserva `Modo orden` (`orderMode`), dirección (`Adelante`/`Atrás`) y `Celda trampa` (`trapMode`) tal como pidió Elena.

Sin TDD (UI y lógica interactiva verificada en navegador).

- [ ] **Paso 1.** En `search`: cambiar letras confusas por 10 pares de iconos Material Symbols nítidos en blanco (`wb_sunny`/`dark_mode`, `local_cafe`/`local_bar`, `pets`/`cruelty_free`, `favorite`/`star`, `home`/`store`, `directions_car`/`directions_bike`, `eco`/`local_florist`, `umbrella`/`cloud`, `key`/`lock`, `music_note`/`headphones`), cuadrículas `3x3` (default), `4x4` y `5x4` (celdas `>= 48x48px`), ritmo `manual` (`Sin prisa`, default, con botón `Dame una pista` que ilumina suavemente la fila correcta), `10000` Tranquilo y `6000` Cómodo. Eliminar "Modo Pendiente" y regresión científica.
- [ ] **Paso 2.** En `trace`: modos `shapes` (Formas SVG grandes: infinito, espiral, estrella, corazón, ola, zigzag, círculo, triángulo, default), `alnum` (Letras y números) y `guess` (Adivina qué dibujo en pareja con botón `Ver figura` y `Siguiente`), ritmos `manual`, `10000`, `7000`, y checkbox `Sonido suave` al cambiar.
- [ ] **Paso 3.** En `matrix`: conservar `Modo orden`, `Adelante`/`Atrás` y `Celda trampa` con etiquetas claras; usar tiempos de muestra `2800` Tranquilo (default), `1800` Cómodo, `1200` Vivo; **eliminar el corte por tiempo agotado al responder** (la usuaria toca sin cronómetro y tras completar o fallar ve un aviso suave y avanza sola tras 1,5 s); garantizar celdas `>= 44x44px` incluso en `5x5` móvil.
- [ ] **Paso 4.** Reescribir los 3 modales de ayuda y hacer commit `feat(juegos): replantear search, trace y matrix hacia ritmo amable`.

---

### Tarea 7. Pulir `simon` ("Simon Musical"), `memoria` ("Parejas"), `d50` ("¿Pasa de 50?") y `fluency` ("Dime Cosas de...")

**Archivos**
- Modificar: `src/herramientas/vanilla/tools/simon/{index.html,simon.js}`
- Modificar: `src/herramientas/vanilla/tools/memoria/{index.html,memoria.js}`
- Modificar: `src/herramientas/vanilla/tools/d50/{index.html,d50.js}`
- Modificar: `src/herramientas/vanilla/tools/fluency/{index.html,fluency.js}`

**Interfaces**
- `d50` conserva `.d50-answer-btn[data-answer="menor"|"mayor"]`, `KinesisTap` en `pointerdown`, y las propiedades `tool.currentAnswer`, `tool.trialStart`, `tool.reactionTimes`, `tool.hits`, `tool.misses`, `tool.totalTrials`.

Sin TDD (verificación Playwright en `d50` y `config-guardada`).

- [ ] **Paso 1.** En `simon`: añadir icono Material Symbol (`star`, `favorite`, `bolt`, `eco`) + número `1..4` dentro de los 4 paneles, selector de ritmo fijo (`750` Tranquilo, `520` Cómodo default, `360` Vivo sin aceleración forzosa), y al fallar permitir repetir la misma ronda con mensaje cálido en vez de reiniciar la cadena a 1 (más botón `Reiniciar` manual).
- [ ] **Paso 2.** En `memoria`: limpiar ejemplos de sala del modal, añadir selector de turnos (`Solo / Grupo`, `2`, `3`, `4` jugadores con banner "Turno de Jugador X") y selector de baraja (`Cotidiano`, `Naturaleza`, `Todo`).
- [ ] **Paso 3.** En `d50`: renombrar a `¿Pasa de 50?`, añadir ritmo `manual` (`Sin prisa`) junto a `7000` Tranquilo, `4000` Cómodo (default) y `2500` Vivo, añadir checkbox `Voz` (`KinesisTTS.speakAndWait`), suavizar el sonido de fallo y eliminar la frase técnica `"Distancia numérica al 50..."`.
- [ ] **Paso 4.** En `fluency`: renombrar a `Dime Cosas de...`, ampliar a 54 categorías cálidas con filtro `Temas` / `Letras` / `Todo`, ritmos `manual` (`Sin prisa` con botón `Siguiente tema`), `30000` (default) y `20000`, checkbox `Voz` activado por defecto anunciando cada tema con `KinesisTTS`, y quitar `"coste de cambio"`.
- [ ] **Paso 5.** Ejecutar `pnpm exec playwright test tests/e2e/respuesta-y-pausa.spec.js -g "d50"` y confirmar PASS.
- [ ] **Paso 6.** Commit `feat(juegos): pulir simon, memoria, d50 y fluency con voz y ritmo amable`.

---

## Fase 2. Primeros 2 juegos compartidos (2 a 4 personas en la misma pantalla)

### Tarea 8. Crear `mimica` ("Mímica de Cada Día")

**Archivos**
- Crear: `src/herramientas/vanilla/tools/mimica/index.html`, `src/herramientas/vanilla/tools/mimica/mimica.js`

**Interfaces**
- Registra `KinesisConfig.bind('mimica', ...)` (jugadores y modo), `KinesisSession.onAutoPause`, `SessionStats` y `SessionStatsUI`.

Sin TDD (UI de turnos verificada en navegador).

- [ ] **Paso 1.** Crear `mimica/index.html` y `mimica.js` con 60 escenas cotidianas en español: 30 `sentado` (solo manos y cara) y 30 `pie` (cuerpo ligero) más opción `ambos`, y selector de participantes (`2`, `3`, `4`, `Grupo`).
- [ ] **Paso 2.** Implementar flujo sin eliminaciones ni cronómetro: aviso claro `Turno de Jugador X`, botón grande `Ver mi tarjeta` (revela la escena en grande), botón `Ocultar y actuar`, botón `¡Acertado!` (suma al contador compartido del grupo y rota turno) y botón `Cambiar tarjeta` sin penalización. Todo `:hover` dentro de `@media (hover: hover)`, botones `>= 56px` y `font-size >= 16px` en selects.
- [ ] **Paso 3.** Commit `feat(juntos): añadir juego compartido Mimica de Cada Dia`.

---

### Tarea 9. Crear `ritmo-dos` ("Ritmo de Dos")

**Archivos**
- Crear: `src/herramientas/vanilla/tools/ritmo-dos/index.html`, `src/herramientas/vanilla/tools/ritmo-dos/ritmo-dos.js`

**Interfaces**
- Registra `KinesisConfig.bind('ritmo-dos', ...)` (modo, disposición y ritmo), `KinesisSession.onAutoPause`, `SessionStats` y `SessionStatsUI`.

Sin TDD (audio e interfaz dividida verificados en navegador).

- [ ] **Paso 1.** Crear `ritmo-dos/index.html` y `ritmo-dos.js` con pantalla dividida en dos mitades (Jugador 1 con 2 botones gigantes `star`/`favorite` y notas Do-Mi; Jugador 2 con 2 botones `bolt`/`eco` y notas Sol-Do alto), con selector de disposición (`Frente a frente` con mitad superior rotada `180deg` para tablet en mesa, y `Juntos` sin girar para móvil `360px`).
- [ ] **Paso 2.** Implementar 2 modos cooperativos sin reloj: `guiada` (**Melodía guiada**, si hay fallo se repite esa misma ronda con aviso amable y botón `Escuchar otra vez`) e `inventada` (**Inventamos juntos**, alternando turnos para añadir una nota cada vez).
- [ ] **Paso 3.** Commit `feat(juntos): añadir juego compartido Ritmo de Dos`.

---

## Fase 3. Resto de juegos compartidos, sincronización y verificación final

### Tarea 10. Crear `ojo-lince` ("Ojo de Lince en Mesa") con TDD en el generador

**Archivos**
- Crear: `src/herramientas/vanilla/tools/ojo-lince/index.html`, `src/herramientas/vanilla/tools/ojo-lince/ojo-lince.js`
- Crear test: `tests/unit/ojo-lince.test.js`

**Interfaces**
- Expone `generateLincePair(pool, size)` en `window.OjoLinceCore` (y `module.exports` si existe `module`), devolviendo `{ cardA: Item[], cardB: Item[], matchId: string }` donde `cardA` y `cardB` tienen exactamente `size` elementos sin duplicados internos y su intersección tiene tamaño exacto `1` igual a `matchId`.

Con TDD obligatorio en `generateLincePair`.

- [ ] **Paso 1. Escribir el test que falla** en `tests/unit/ojo-lince.test.js`: 200 iteraciones en tamaños `6`, `8` y `10` verificando tamaño exacto, 0 duplicados por tarjeta e intersección exacta de 1 elemento igual a `matchId`.
- [ ] **Paso 2.** Ejecutar `pnpm test tests/unit/ojo-lince.test.js` y confirmar FAIL.
- [ ] **Paso 3.** Crear `ojo-lince.js` y `ojo-lince/index.html` con banco de 32 iconos Material Symbols cotidianos de alto contraste, niveles `6`, `8` y `10`, modos `cooperativo` y `duelo` (`2`, `3`, `4` jugadores con aviso amable "Descansa esta ronda para dar emoción" si alguien saca `>= 2` puntos de ventaja), y tarjetas responsive (apiladas en móvil `360px`, lado a lado en tablet).
- [ ] **Paso 4.** Ejecutar `pnpm test tests/unit/ojo-lince.test.js` y confirmar PASS.
- [ ] **Paso 5.** Commit `feat(juntos): añadir juego compartido Ojo de Lince en Mesa`.

---

### Tarea 11. Crear `maleta` ("La Maleta del Grupo")

**Archivos**
- Crear: `src/herramientas/vanilla/tools/maleta/index.html`, `src/herramientas/vanilla/tools/maleta/maleta.js`

**Interfaces**
- Registra `KinesisConfig.bind('maleta', ...)` (jugadores y voz), `KinesisSession.onAutoPause`, `SessionStats` y `SessionStatsUI`.

Sin TDD (UI de turnos verificada en navegador).

- [ ] **Paso 1.** Crear `maleta/index.html` y `maleta.js` con 12 escenarios cotidianos cálidos (maleta de playa, compra para paella, cesta de picnic, viaje en tren, botiquín de casa, fiesta de pueblo, merienda de domingo, escapada a la montaña, mudanza exprés, jardín de primavera, taller de bricolaje, noche de juegos), cada uno con icono inicial y 12 sugerencias de pista.
- [ ] **Paso 2.** Implementar turnos sin eliminaciones (`2`, `3`, `4` o `Grupo`), lectura opcional con `KinesisTTS`, botón grande `¡Añadido! Siguiente turno`, botón `Pista del grupo` (muestra sugerencia amable o invita a hacer mímica) y botón `Nuevo escenario`.
- [ ] **Paso 3.** Commit `feat(juntos): añadir juego compartido La Maleta del Grupo`.

---

### Tarea 12. Crear `semaforo-mesa` ("El Semáforo de la Mesa")

**Archivos**
- Crear: `src/herramientas/vanilla/tools/semaforo-mesa/index.html`, `src/herramientas/vanilla/tools/semaforo-mesa/semaforo-mesa.js`

**Interfaces**
- Registra `KinesisConfig.bind('semaforo-mesa', ...)` (jugadores, ritmo y voz), `KinesisSession.onAutoPause`, `SessionStats` y `SessionStatsUI`.

Sin TDD (UI compartida verificada en navegador).

- [ ] **Paso 1.** Crear `semaforo-mesa/index.html` y `semaforo-mesa.js` dividiendo el área en 2, 3 o 4 zonas táctiles gigantes (con color, icono único y botón discreto en reposo `+Tiempo` por esquina que suma +1,5 s silenciosos para dar margen cómodo a quien lo necesite).
- [ ] **Paso 2.** Implementar el ciclo cooperativo (`4000` Tranquilo, `2800` Cómodo default, `1800` Vivo) encendiendo 1 zona o, cada 3 o 4 rondas, **2 zonas a la vez** con gesto breve de conexión (`¡Tocad a la vez!`, `¡Chocad palmas!`, `¡Manos arriba los dos!`), con voz opcional `KinesisTTS` y contador compartido de `Armonía del grupo` sin eliminaciones ni pitidos bruscos.
- [ ] **Paso 3.** Commit `feat(juntos): añadir juego compartido El Semaforo de la Mesa`.

---

### Tarea 13. Sincronizar listas de soporte, Service Worker y suites de tests

**Archivos**
- Modificar: `sw.js`, `sitemap.xml`, `scripts/verify-ui.mjs`, `tests/e2e/smoke.spec.js`, `tests/e2e/config-guardada.spec.js`, `tests/e2e/respuesta-y-pausa.spec.js`, `tests/e2e/leyenda-movil-horizontal.spec.js`

Lista canónica de los 19 slugs activos (en orden alfabético):
`['boxing', 'colores', 'comba', 'd50', 'flechas', 'fluency', 'go-nogo', 'list-sorting', 'maleta', 'matrix', 'memoria', 'mimica', 'ojo-lince', 'ritmo-dos', 'search', 'semaforo-mesa', 'simon', 'sonidos', 'trace']`

- [ ] **Paso 1.** Actualizar `sw.js`: subir `CACHE_NAME` a `'ludovita-cache-v9'` y alinear `PRECACHE_URLS` con los 19 juegos activos (conservando los recursos base que comprueba `smoke.spec.js`).
- [ ] **Paso 2.** Actualizar `sitemap.xml` y `scripts/verify-ui.mjs` (`TOOLS`) a los 19 juegos.
- [ ] **Paso 3.** Actualizar los 4 specs E2E:
  - `tests/e2e/smoke.spec.js`: `TOOLS` con los 19 slugs.
  - `tests/e2e/config-guardada.spec.js`: `HERRAMIENTAS` con los 19 slugs y eliminar el test de `clock`.
  - `tests/e2e/respuesta-y-pausa.spec.js`: actualizar `HERRAMIENTAS_CON_PAUSA` con las herramientas que tienen `togglePlay()` y `KinesisSession.onAutoPause`, y migrar el test dedicado de `sort` a `list-sorting`.
  - `tests/e2e/leyenda-movil-horizontal.spec.js`: quitar `reactive` y conservar `colores` y `sonidos`.
- [ ] **Paso 4.** Commit `chore: sincronizar service worker, sitemap y suites e2e con los 19 juegos`.

---

### Tarea 14. Verificación integral, sincronización Android y auditoría final del `revisor`

**Archivos**
- Sin cambios previstos salvo correcciones de fallos reales detectados en verificación o auditoría.

- [ ] **Paso 1.** Ejecutar `pnpm test` -> 100 % PASS.
- [ ] **Paso 2.** Ejecutar `pnpm run test:e2e` -> 100 % PASS (0 fallos).
- [ ] **Paso 3.** Ejecutar `pnpm run verify:ui` -> confirmar 0 errores de consola o recursos, 0 controles `< 44px`, 0 campos `< 16px`, 0 scroll horizontal, 0 `:hover` fuera de `@media (hover: hover)`, 0 `:focus-visible` atrapados y contraste WCAG AA correcto en los 4 viewports. Corregir cualquier incidencia real y repetir.
- [ ] **Paso 4.** Ejecutar `bash scripts/sync-android-assets.sh && pnpm run verify:bundle` -> 0 referencias rotas y todas las páginas del bundle limpias.
- [ ] **Paso 5.** Invocar al subagente `revisor` (uno solo, alcance completo del cambio, contexto limpio) anunciándolo antes a Elena. Si hay Bloqueantes o Importantes, corregirlos (máximo 2 rondas). No corregir Menores.
- [ ] **Paso 6.** Presentar a Elena el resumen final y el bloque íntegro `### 📋 Acta de Auditoría del Revisor (Gauntlet Loop)` sin silenciar ni recortar nada. Detenerse sin hacer `git push`.
