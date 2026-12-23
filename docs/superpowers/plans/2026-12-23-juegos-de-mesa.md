# Juegos de mesa. Plan de implementación

> **Ejecución:** `superpowers:executing-plans` en esta conversación, tarea a tarea, con los ajustes de Elena en CLAUDE.md. Sin worktrees, sin agentes que escriban en paralelo y con el `revisor` una vez al final.

**Objetivo:** pasar de 21 a 24 juegos, 8 de ellos nuevos, con turnos, esquinas y puntos por jugador.

**Arquitectura:** un módulo de lógica pura (`mesa.js`) y otro de pantalla (`mesa-ui.js`) dan partida, reloj, esquinas, relevo, palabra secreta y clasificación. Cada juego sigue en su carpeta y solo aporta su reto. Con un jugador, los juegos actuales no cargan nada de la partida y siguen igual.

**Tecnología:** HTML, CSS y JavaScript sin dependencias nuevas. Vitest y Playwright.

**Diseño:** `docs/superpowers/specs/2026-12-23-juegos-de-mesa-design.md`

## Normas para todas las tareas

- Rama `feat/juegos-de-mesa`. Un commit por tarea. Nada de push, `main` ni Hostinger sin permiso de Elena.
- TDD en `mesa.js` y en la puntuación de cada juego. La interfaz se mide en navegador a 360x740, 740x360, 800x1280 y 1280x800.
- Toques con `KinesisTap`, voz con `KinesisTTS`, sesión con `KinesisSession`, ajustes con `KinesisConfig`.
- Táctil de 48 px en móvil, contraste AA, Material Symbols Sharp, sin emojis, tokens que existan en `tool-base.css`.
- No se borra ninguna sección «Cuándo aplicar». No se renombran claves de almacenamiento.
- `android/app/src/main/assets/` solo se toca con `scripts/sync-android-assets.sh`.
- Las pruebas existentes solo cambian donde el diseño cambia el comportamiento o retira un juego.

## Lo que más puede fallar

1. **Dos personas tocan a la vez.** Cuenta el primer `pointerdown` y el segundo no hace nada (tareas 1, 5 y 8).
2. **Pausa, llamada o cambio de pestaña a mitad de turno.** El reloj se congela, la palabra secreta se tapa y al volver sigue el mismo turno (tareas 1 y 2).
3. **Cambiar el número de jugadores en pausa.** Empieza una partida nueva, nunca quedan puntos huérfanos (tarea 2).
4. **Finalizar con turnos desiguales.** La clasificación lo dice (tarea 1).
5. **Un enlace antiguo del correo a un juego retirado.** Abre su sustituto (tarea 13).

---

## Fase 1. La base, con Simon y Mapa de Luces

### Tarea 1. Lógica de la partida (TDD)

**Archivos:** crear `assets/js/mesa.js` y `tests/unit/mesa.test.js`.

**Produce** `window.LudovitaMesa`:
- `new Match({ players, turnsPerPlayer })` con `current` (1 a n), `round`, `scores`, `turns`
- `match.addPoints(player, n)`, sin bajar de 0
- `match.nextTurn()`, `match.isOver()`, `match.isEven()`
- `match.ranking()` → `[{ player, score, position }]`, los empates comparten posición
- `new TurnClock({ limitMs, onTick, onExpire })` con `start()`, `pause()`, `resume()`, `stop()`. `limitMs: 0` no caduca nunca
- `firstTap(n)` → función que devuelve `true` solo al primer jugador y `false` al resto hasta `reset()`
- `new Deck(items)` con `draw()`, que no repite hasta agotar la baraja

- [ ] Pruebas: 3 jugadores y 2 turnos acaban tras 6 turnos; `addPoints(1, -1)` con 0 deja 0; puntos 3, 5, 5 dan posiciones 3, 1, 1; `isEven()` es falso a mitad de ronda; el reloj pausado a los 4 s de 10 caduca 6 s después de reanudar; `Deck` de 5 no repite en 5 tiradas
- [ ] Verlas fallar, implementar, `pnpm test` en verde, commit

### Tarea 2. Pantalla de mesa

**Archivos:** crear `assets/js/mesa-ui.js`, `src/herramientas/vanilla/css/mesa.css`, `tests/e2e/mesa.spec.js`.

**Produce** `window.LudovitaMesaUI`:
- `mountCorners(container, match, { onTap })`. J1 y J2 abajo, J3 y J4 arriba girados 180°. Con dos jugadores, J2 va arriba
- `renderScores(match)` y `renderBar(match)`, barra de una línea para juegos que ocupan toda la pantalla
- `handoff(player, onReady)`, relevo con botón **Listo**
- `renderClock(fraction)`, barra del turno con aviso en los últimos 3 s
- `secretCard(el, { autoHideMs: 5000 })` con `setText()`, `toggle()`, `hide()`
- `podium(match, { onRepeat })`, clasificación con foco y Escape
- `turnControls(toolbar)`, selectores de jugadores, turnos y tiempo

- [ ] Pruebas e2e: el reloj no corre hasta **Listo**; el secreto se tapa a los 5 s, al pausar y al ocultar la pestaña; cambiar de jugadores en pausa reinicia la partida; `podium` declara empate; nada desborda a 360 px con 4 jugadores
- [ ] Implementar, medir en los cuatro tamaños, commit

### Tarea 3. Simon Musical y Mapa de Luces

**Archivos:** `tools/simon/`, `tools/matrix/`, `tests/e2e/mesa.spec.js`.

- [ ] Pruebas: con 2 jugadores, acertar da un punto a quien juega y pasa el turno; fallar no puntúa y pasa el turno; los dos juegan la misma longitud con secuencias distintas; al completar los turnos sale la clasificación; con 1 jugador el juego se comporta como antes; una partida de 2 no añade nada al historial del perfil
- [ ] Implementar, ayuda, medir, commit

**Parada.** Elena prueba la mesa en estos dos juegos antes de extenderla al resto.

---

## Fase 2. Los juegos actuales

### Tarea 4. Por turnos
`list-sorting`, `d50`, `sonidos` (Identifica), `go-nogo`, `memoria`.
- [ ] Pruebas: en `go-nogo`, 7 aciertos y 2 toques indebidos dan 5; en `memoria` quien acierta repite turno y la suma de parejas coincide con el marcador; en el resto, un acierto es un punto y el tiempo agotado pasa el turno sin puntuar
- [ ] Implementar, medir, commit

### Tarea 5. Cara a cara
`semaforo-mesa` (Duelo), `ojo-lince`, `colores` (Busca el color), `ritmo-dos` (Duelo).
- [ ] Pruebas: dos toques simultáneos dan un solo punto; tocar antes de tiempo en Semáforo deja fuera de esa ronda; en Ojo de Lince se mantiene el descanso de una ronda; en Ritmo, repetir bien suma y fallar no
- [ ] Implementar, medir, commit

### Tarea 6. De grupo
`mimica` (dos puntos y Caras) y `maleta` (por puntos).
- [ ] Pruebas: en Mímica suman quien actúa y quien el grupo señala; «Se le ha olvidado» pasa el turno con 0; el modo en grupo actual no cambia
- [ ] Implementar, medir, commit

### Tarea 7. Director de Orquesta con tres modos
- [ ] Pruebas: cada modo anuncia el gesto que enseña; cambiar de modo en pausa empieza de cero; se guardan los ajustes de los tres
- [ ] Traer Coreografía y Dos manos, medir, commit

---

## Fase 3. Los nuevos que puntúa la app

### Tarea 8. ¿Cuántos Hay? (`tools/cuantos-hay/`)
- [ ] Pruebas: entre 6 y 15 dibujos; el objetivo sale al menos 2 veces; las opciones incluyen el número correcto una sola vez; quien falla no puede volver a contestar en esa ronda
### Tarea 9. Clava el Tiempo (`tools/clava-el-tiempo/`)
- [ ] Pruebas: 9,8 s gana a 10,3 s; empate exacto puntúa a los dos; pasarse de la zona verde da cero; el tiempo se mide con `performance.now()` y no se ve antes de parar todos
### Tarea 10. Sin Vocales (`tools/sin-vocales/`)
- [ ] Pruebas: «Perro caliente» → «PRR CLNT»; quita también vocales con tilde y diéresis; conserva Ñ y espacios; no hay dos soluciones con la misma pista en la lista
- [ ] Cada una con su ayuda, medida y commit. Mínimo 120 expresiones en Sin Vocales

## Fase 4. Los nuevos de palabras y dibujo

### Tarea 11. La Bomba (`tools/bomba/`) y Verdad o Trola (`tools/verdad-o-trola/`)
- [ ] Pruebas: la bomba dura entre 20 y 45 s y no se ve cuánto queda; solo pasa el turno la esquina activa y la bomba se dibuja en ella; no aparece ninguna pantalla de relevo durante la ronda; al estallar puntúan todos menos quien la tiene; Contrarreloj funciona con 1 jugador; en Trola no se ve ningún voto hasta que votan todos y no se puede empezar con 2
- [ ] Contenido mínimo: 80 categorías, 40 palabras para encadenar, 60 para rimar, 40 parejas de eslabón, 60 consignas. Ninguna letra imposible para su categoría
### Tarea 12. Palabra Prohibida (`tools/palabra-prohibida/`), Dibuja y Adivina (`tools/dibuja/`) y ¿Quién Soy? (`tools/quien-soy/`)
- [ ] Pruebas: cada carta tiene 3 prohibidas distintas que no contienen la palabra; mostrar la palabra no borra el dibujo ni para el reloj; girar la tablet conserva el dibujo; deshacer quita solo el último trazo; dibujar no desplaza la página; en ¿Quién Soy? la palabra escrita se tapa al tocar Listo, admite hasta 40 caracteres, no acepta un texto vacío, se pinta como texto y no queda en `localStorage` ni en la página al acabar el turno; el teclado del móvil no tapa el campo ni el botón
- [ ] Contenido mínimo: 120 cartas, 150 palabras para dibujar y 150 para adivinar, revisadas una a una

---

## Fase 5. Cierre

### Tarea 13. Catálogo
**Archivos:** `dashboard.html`, `index.html`, `acerca.html`, `manifest.json`, `sitemap.xml`, `README.md`, `CLAUDE.md`, `sw.js`, `ranking.html`, `scripts/verify-ui.mjs`, `scripts/bump-asset-versions.js`, pruebas que recorren la lista.
- [ ] Prueba nueva: las carpetas de `tools/`, el menú, el mapa del sitio y la precaché tienen los mismos 24 juegos
- [ ] Los 5 retirados quedan como una página que lleva a su sustituto. `search` → `cuantos-hay`, `trace` → `dibuja`, `fluency` → `bomba`, `mini-coreografia` y `manos-compas` → `director-orquesta`. Sus nombres siguen en `ranking.html` para no perder historiales
- [ ] «21» → «24», cuatro familias nuevas, imagen de compartir, versión 2.3.0 y caché v15, sincronizar Android, commit

### Tarea 14. Comprobación y auditoría
- [ ] `pnpm test`, Playwright completo, `impeccable detect` sin avisos nuevos, 24 juegos en los cuatro tamaños
- [ ] `git diff main` para confirmar que no hay nada fuera de alcance
- [ ] `revisor` sobre toda la rama, máximo 2 rondas, y acta íntegra a Elena
- [ ] Elena hace su propia revisión y se recogen sus ajustes antes de publicar
