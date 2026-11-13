# Auditoría de interfaz, funcionalidad y voz en iOS (13-nov-2026)

- **Proyecto.** KinesisLab, `package.json` 2.0.8, caché `kinesislab-cache-v16`.
- **Alcance.** Las 21 herramientas de `src/herramientas/vanilla/tools/`, el dashboard, `acerca.html`, `ranking.html`, la landing y los módulos compartidos de `assets/js/`. Foco en móvil y tablet, y en la voz en iOS.
- **Qué no cubre.** Lógica interna de cada juego, estadísticas, Android nativo, SEO y textos legales. Eso ya lo trató [AUDITORIA.md](../AUDITORIA.md) el 28-oct-2026 y aquí solo se cita lo que sigue abierto.
- **Plan de correcciones.** [2026-11-13-ux-movil-tablet-y-voz-ios.md](superpowers/plans/2026-11-13-ux-movil-tablet-y-voz-ios.md).

En esta fase no se ha modificado código.

---

## 1. Resumen

1. **La voz rara en iOS tiene una causa probable en la app.** [tts-bridge.js:92-94](../assets/js/tts-bridge.js) coge la primera voz `es-ES` de la lista sin mirar cuál es. Desde iOS 16 esa lista incluye ocho voces «Eloquence» de sonido robótico, y pueden ir antes que Mónica. Hay además un límite del sistema que la app no puede saltarse, porque Safari solo ofrece a las webs las voces compactas. Falta confirmarlo en un iPhone real.
2. **En móvil y tablet vertical no hay desbordes ni errores.** Las 25 pantallas cargan sin errores de consola y ninguna se sale del ancho a 360 px ni a 800 px.
3. **Los problemas de interfaz que más pesan** son la configuración que se queda en pantalla durante la sesión (hasta el 39 % del alto en móvil), un dashboard muy largo (la primera herramienta queda fuera de la primera pantalla del móvil), las etiquetas de estadísticas a 8,8 px y cinco herramientas rotas en móvil horizontal.
4. **Los problemas funcionales que más pesan** son que la respuesta se registra al levantar el dedo y no al tocar, que la sesión no se pausa al salir de la app y que la configuración no se guarda. En comba y boxing, además, el botón «Finalizar» no detiene la voz ni el contador.

---

## 2. Método y límites

| Fuente | Qué aporta |
|---|---|
| Lectura del código (dos exploradores de solo lectura) | Inventario de la voz y auditoría estática de CSS, HTML y JS |
| Medición automática con Playwright (Chromium) | 25 pantallas en 4 tamaños, en reposo y 5 s después de pulsar el botón de inicio |
| Capturas | 8 revisadas a ojo para confirmar lo medido |
| Documentación externa | Foros de Apple, WebKit Bugzilla y Readium, sobre la voz en Safari |

Tamaños medidos. Móvil vertical 360×740, tablet vertical 800×1280, tablet horizontal 1280×800 y móvil horizontal 740×360, todos con pantalla táctil emulada.

Métricas de cada medición. Desborde horizontal, controles fuera de la ventana sin scroll posible, controles interactivos de menos de 44 px, textos de menos de 13,5 px, contraste de cada texto contra su fondo real, alto de cabecera, barra de controles, área de estímulo y barra de estadísticas, y errores de consola.

**Límites que hay que tener presentes.**
- No se ha probado en ningún iPhone ni iPad. Todo lo de iOS sale del código y de documentación. Chromium no reproduce la voz de Safari.
- La medición «en marcha» captura el segundo 5 de cada sesión. No recorre pantallas de respuesta, resultados ni modales de ayuda.
- No se ha probado sin conexión. El hallazgo F5 es una deducción del código de `sw.js`.

---

## 3. La voz en iOS

### 3.1. Respuesta corta

Es una mezcla. La parte que más se nota es, con bastante probabilidad, culpa de la app y tiene arreglo. Otra parte es un límite de Safari que no se puede saltar desde una web.

### 3.2. Cómo funciona hoy

Toda la voz pasa por un único archivo, [assets/js/tts-bridge.js](../assets/js/tts-bridge.js). Siete herramientas hablan (arrows, clock, colores, boxing, comba, flechas y go-nogo). En Android la app usa el motor nativo a través de `window.AndroidTTS`. En iOS no hay app nativa, así que siempre se usa la voz del navegador (`speechSynthesis`). El archivo no tiene ninguna rama específica para iOS ni para Safari.

El único cambio anterior en la voz es el commit `a38e0ad`, que unificó la velocidad en 0,9 (antes varias herramientas iban a 1,3). Eso corrigió el ritmo, pero no tocó qué voz se elige. Por eso «sigue» sonando rara.

### 3.3. Causas atribuibles a la app

| ID | Causa | Evidencia | Certeza |
|---|---|---|---|
| V1 | **Se elige la primera voz `es-ES` sin mirar cuál es.** Desde iOS 16 Safari lista ocho voces Eloquence por idioma (Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy y Shelley), de sonido sintético antiguo. Si van antes que Mónica, la app coge una de ellas | [tts-bridge.js:92-94](../assets/js/tts-bridge.js). La guía de lectura en voz alta de Readium recomienda filtrar las Eloquence en dispositivos Apple | Código visto. Orden de la lista en el iPhone de Elena sin confirmar |
| V2 | **`cancel()` seguido de `speak()` sin espera** en cinco herramientas. WebKit tiene fallos conocidos con ese patrón, y puede cortar la primera sílaba o perder la locución | `clock.js:288-289`, `flechas.js:279-280`, `colores.js:329-333`, `arrows.js:105-106`, `go-nogo.js:96-97`. Hay informes de locuciones que Safari pierde o deja sin eventos cuando se encolan justo después de `cancel()`, pero no he localizado un informe de WebKit que lo describa tal cual | Código visto. Efecto real sin confirmar |
| V3 | **El aviso de «no hay voz en español» da instrucciones de Android** («Motor de texto a voz de Google»). En iOS no sirve | [dashboard.html:54-56](../src/herramientas/vanilla/dashboard.html) | Visto |
| V4 | **No hay forma de saber qué voz está usando la app** ni de cambiarla. Ni Elena ni una alumna pueden diagnosticarlo | No existe en la interfaz | Visto |
| V5 | **Textos propensos a leerse mal.** «IZQUIERDA» y «DERECHA» en mayúsculas en arrows, «Crochet» en boxing, «alto» en go-nogo y la hora en formato `14:05` en el modo digital del reloj | `arrows.js:96-106`, `boxing.js:1-10`, `go-nogo.js:335`, `clock.js:63-66` | Código visto. Pronunciación real sin confirmar |
| V6 | **Pitidos y voz comparten la sesión de audio.** Cada herramienta crea su propio `AudioContext` (17 archivos). En el reloj suena un pitido justo antes de hablar. Safari atenúa otros sonidos mientras habla | `clock.js:285`. Hay informes de que Safari en iOS baja el volumen de otros sonidos mientras habla, sin número de informe verificado | Hipótesis |

### 3.4. Lo que depende del dispositivo

- **Safari no da a las webs las voces mejoradas ni las premium**, aunque estén descargadas en el iPhone. Solo ofrece las compactas. La mejor voz que se puede conseguir desde una web es Mónica compacta, que suena peor que Siri.
- **En iOS 18 hay informes de que para español solo aparecen las Eloquence.** En ese caso ninguna selección por nombre lo arregla. La salida sería no fijar voz y dejar que el sistema elija por idioma, pero hay un fallo conocido de Safari (WebKit 243055, visto en macOS) en el que una locución sin voz fijada no suena. Por eso esa salida solo se da por buena después de probarla en el iPhone.
- **Todos los navegadores de iOS usan el motor de Safari.** Cambiar a Chrome en el iPhone no cambia nada.

### 3.5. Cómo confirmarlo

El plan empieza por una tarea pequeña que muestra en el dashboard el nombre de la voz en uso y un botón para probarla. Con eso, en el iPhone se ve en diez segundos si la app está cogiendo a Eddy, a Mónica o ninguna. Hasta tener ese dato, V1 es la hipótesis más fuerte pero no un hecho.

### 3.6. Alternativa de fondo

El vocabulario hablado es cerrado en seis de las siete herramientas (colores, direcciones, golpes, saltos). Solo el reloj compone frases. Grabar esas locuciones una vez y reproducirlas como audio daría la misma voz en iOS, Android y web, también sin conexión. Es una decisión de producto y va al Libro de Escalado (D1).

---

## 4. Hallazgos de interfaz

Gravedad. **Alta** si estorba durante el ejercicio o impide usar la herramienta. **Media** si se nota pero no bloquea. **Baja** si es de coherencia o de detalle.

### 4.1. Alta

| ID | Hallazgo | Evidencia medida | Afecta a |
|---|---|---|---|
| I1 | **La configuración sigue en pantalla durante la sesión.** Deslizadores, selectores y casillas ocupan sitio y se pueden tocar sin querer con la sesión en marcha | Móvil. Cabecera 45 px más controles 240 px en comba y boxing, el 39 % del alto. Tablet vertical. Cabecera 113 px más controles de 162 a 196 px en 8 herramientas, entre el 21 y el 24 % | Las 20 con botón de inicio. Peor en comba y boxing |
| I2 | **Comba y boxing tienen dos botones para parar**, uno ancho «DETENER» y debajo un cuadrado rojo. En comba el texto «DETENER» es casi invisible. Además no hacen lo mismo (ver F7) | Contraste de «DETENER» en comba 1,72:1 (`#111827` sobre `#374151`). En boxing el mismo botón sale en blanco | comba, boxing |
| I3 | **El dashboard es muy largo.** En móvil la primera herramienta aparece más abajo de la primera pantalla | Móvil. Primera tarjeta a 766 px con ventana de 740, y 9.006 px de página (12 pantallas) para 21 tarjetas de 315 px de alto en una columna. Tablet vertical. 5.363 px (4 pantallas) en dos columnas | dashboard |
| I4 | **Etiquetas de estadísticas ilegibles en móvil** | 8,8 px en clock, d50, fluency, go-nogo, matrix, memoria, nback, search, simon, sonidos y tracking. 9,6 px en colores y reactive. El patrón canónico (sort y list-sorting) usa 11,2 px | 13 herramientas |
| I5 | **Móvil horizontal roto en cinco herramientas** | Comba. Los botones de parar quedan en x=1488, fuera de una ventana de 740, y la barra de controles tapa el nombre del ejercicio. Boxing. «Finalizar» en x=748. Simon. Dos botones empiezan en y=−92 y dos acaban en y=500 con ventana de 360. Clock. Los botones de respuesta acaban en y=406. Arrows. La flecha acaba en y=418 | comba, boxing, simon, clock, arrows |

### 4.2. Media

| ID | Hallazgo | Evidencia medida | Afecta a |
|---|---|---|---|
| I6 | **Contraste insuficiente** en textos que se leen durante el uso | Acción de colores, blanco sobre amarillo, 1,92:1 a 80 px (mínimo 3). Insignia activa de comba, blanco sobre turquesa, 2,28:1. «Sonido» en timers, 2,28:1. Botón principal de la landing, 2,28:1. Pista de fluency y progreso de boxing, gris-500 sobre gris-900, 3,67:1. Pie del dashboard y de acerca, 4,19:1 | colores, comba, timers, landing, fluency, boxing, dashboard, acerca |
| I7 | **Controles por debajo de 44 px** | Botón de usuario 102×36 en tablet, en las 20 herramientas ([tool-base.css:937](../src/herramientas/vanilla/css/tool-base.css)). Pantalla completa de flechas 42×42. Selector «Ítems» de list-sorting 38×44. Enlaces del pie del dashboard y de acerca, 23 px de alto. Casillas de 22 y 24 px en boxing, comba y matrix, que hay que confirmar si la etiqueta entera es pulsable | Ver columna |
| I8 | **Barra de estadísticas distinta en cada herramienta.** No existe una regla común en `tool-base.css`, cada herramienta define la suya | Sin barra en arrows, flechas, trace, boxing, comba y timers. Dos filas en reactive (127 px en móvil). Posición absoluta en colores, reactive y tracking. Separación con el borde inferior de 0, 8, 16 o 32 px según la herramienta | 21 herramientas |
| I9 | **En tablet la cabecera es grande y algunos estímulos no crecen** | Cabecera de 113 px en tablet frente a 45 en móvil. Iconos de memoria a 56 px en móvil y también en tablet. Punto de tracking fijo en 60 px. Rejilla de matrix limitada a 320 y 420 px | Todas (cabecera). memoria, tracking, matrix, nback (estímulo) |
| I10 | **Faltan protecciones táctiles básicas.** Sin `touch-action: manipulation` un doble toque rápido puede hacer zoom. Sin `overscroll-behavior` un arrastre hacia abajo puede recargar la página en Chrome | `touch-action` solo en sort y list-sorting. `overscroll-behavior` en ninguna. `-webkit-tap-highlight-color` en 5 | 19 herramientas |

### 4.3. Baja

| ID | Hallazgo | Evidencia |
|---|---|---|
| I11 | Ninguna hoja de estilos respeta `prefers-reduced-motion` | 0 apariciones |
| I12 | Dos paletas distintas. `tool-base.css` define sus propios tonos y no coinciden con `design-tokens.css`, que ninguna herramienta carga. Ya figuraba como MEDIO-04 el 28-oct | `tulip-tree-400` `#facc15` frente a `#fbbf24`, `rosa-400` `#fb7185` frente a `#f472b6` |
| I13 | `timers` usa `Courier New`. Ya figuraba como MEDIO-02 | [timers/index.html:491](../src/herramientas/vanilla/tools/timers/index.html) |
| I14 | Las capturas del `manifest.json` son de 1024×1024, que no es formato de móvil ni de tablet | `manifest.json:52-65` |
| I16 | `CLAUDE.md` dice 20 herramientas y hay 21 (falta `d50` en la cuenta) | 21 carpetas y 21 tarjetas |

---

## 5. Hallazgos de funcionalidad

| ID | Gravedad | Hallazgo | Evidencia | Afecta a |
|---|---|---|---|---|
| F1 | Alta | **La respuesta se registra al levantar el dedo, no al tocar.** Todas las respuestas usan `onclick`. El tiempo de reacción incluye lo que dura la pulsación, que con manos sudadas y toques fuertes es variable. No se ha medido cuánto | 0 usos de `pointerdown` o `touchstart` en `vanilla/` | Las seis que miden tiempo de reacción (go-nogo, d50, clock, sort, list-sorting y search). nback registra acierto o fallo sin tiempo y en arrows el toque solo avanza el estímulo |
| F2 | Alta | **La sesión no se pausa al salir de la app.** Si entra una llamada o se cambia de pestaña, el cronómetro sigue y los ensayos cuentan como omisiones. En Android nativo `MainActivity.onPause` detiene el WebView, pero en web, PWA e iOS no hay nada | `visibilitychange` solo en `wake-lock.js` y `sw-updater.js` | Las 21, en web e iOS |
| F3 | Media | **La configuración no se guarda.** Cada vez que se abre una herramienta hay que volver a elegir modo, nivel y tiempo | 0 usos de `localStorage` en las herramientas (solo lo usan la voz y las estadísticas) | 20 herramientas |
| F4 | Media | **Pantalla completa solo en flechas** | `flechas.js:291` | 20 herramientas sin ella |
| F5 | Media, sin confirmar | **Sin conexión, la web puede quedarse sin iconos.** Las fuentes y los iconos vienen de Google Fonts y el service worker no guarda nada de otro dominio, así que sin red los iconos saldrían como texto («arrow_forward»). Además la lista de precaché no lleva el `?v=` con el que las páginas piden el CSS y el JS. En iOS pesa más, porque no hay app nativa con fuentes locales. Ya figuraba como ALTO-08 | [sw.js:89-92](../sw.js) | Web y PWA |
| F7 | Alta | **En comba y boxing, «Finalizar» guarda la sesión pero no para la herramienta.** El cuadrado rojo llama solo a `finalize()`. La voz y el contador siguen hasta que se pulsa «DETENER». Comprobado en el navegador. Tras pulsarlo, `isRunning` sigue cierto y 12 s después los ejercicios siguen avanzando | `comba/index.html:145`, `comba.js:179-199`, `boxing/index.html:169`, `boxing.js:151-171` | comba, boxing |
| F6 | Baja | No hay atajos de teclado y varias zonas pulsables son `div` u `article` sin `role` ni `tabindex`. Ya figuraba como MEDIO-05 | 0 `keydown` en las herramientas | Uso con teclado o mando |

---

## 6. Lo que está bien y no hay que tocar

- Ningún desborde horizontal a 360 px, 800 px ni 1280 px en las 25 pantallas.
- Ningún error de consola ni recurso fallido en las 100 mediciones.
- El estímulo principal escala con la pantalla en la mayoría (flecha de arrows de 288 px en móvil a 640 en tablet, carácter de trace de 234 a 520, cifra de d50 de 58 a 120).
- Wake Lock en las 21 herramientas, con readquisición al volver a la app.
- Todos los `:hover` van dentro de `@media (hover: hover)`.
- Todos los botones de solo icono tienen `aria-label`.
- Ni emojis, ni `console.log`, ni iconos fuera de Material Symbols Sharp.
- Un único módulo de voz, sin copias por herramienta, con pruebas unitarias.

---

## 7. Libro de Escalado

### Decisiones pendientes para Elena

| ID | Decisión | Alternativa conservadora que asume el plan |
|---|---|---|
| D1 | **Voz.** Seguir con la voz del dispositivo corrigiendo la selección, o grabar las locuciones y reproducirlas como audio | Corregir la selección. La grabación no entra en el plan |
| D2 | **Modo sesión.** Ocultar la configuración mientras la sesión está en marcha y dejar solo pausa y finalizar | Ocultarla. Reaparece al pausar o al terminar |
| D3 | **Dashboard.** Cuánto compactar las tarjetas y si la descripción se queda visible en móvil | No se rediseña hasta que elijas una dirección. El plan solo fija el listón medible |
| D4 | **Móvil horizontal.** Arreglar las cinco herramientas o pedir que se gire el móvil | Arreglarlas, que es lo que no quita nada a nadie |
| D5 | **Al salir de la app a mitad de sesión.** Pausar y esperar, o finalizar | Pausar en las herramientas que ya tienen pausa. El ensayo en curso no cuenta. Las que no la tienen dependen de D11 |
| D6 | **Recordar la última configuración** de cada herramienta | Recordarla por herramienta y por dispositivo |
| D7 | **Registrar la respuesta al tocar.** Los tiempos de reacción bajarán y dejarán de ser comparables con los récords guardados | Cambiarlo y no tocar el historial. Si quieres marcar o reiniciar los récords, se decide antes |
| D8 | **Barra de estadísticas** en arrows, flechas, trace, boxing y comba, que hoy no tienen | No añadirla. Solo se unifican las que ya existen |
| D9 | **Selector manual de voz** en el dashboard, además de mostrar la que se usa | Solo mostrarla y probarla. El selector queda como tarea opcional |
| D10 | **Texto del aviso de voz para iOS.** La ruta exacta de Ajustes hay que leerla en tu iPhone | Propuesta en el plan, pendiente de tu visto bueno |
| D11 | **Pausa en comba, boxing y memoria.** Hoy no la tienen. En comba y boxing el botón detiene y finaliza, y en memoria reinicia | No añadirla. Se deja un solo botón de parada y, al salir de la app, se comportan como hoy |

---

## 8. Fuentes

- [Apple Developer Forums, voces desaparecidas de la Web Speech API en iOS 18](https://developer.apple.com/forums/thread/764438)
- [Apple Developer Forums, no se listan todas las voces instaladas](https://developer.apple.com/forums/thread/723503)
- [Readium, SpeechSynthesis en navegadores y sistemas](https://readium.org/speech/docs/WebSpeech.html)
- [WebKit 250665, voces que desaparecen de `getVoices()` desde iOS 16.0.2](https://bugs.webkit.org/show_bug.cgi?id=250665). Un comentario de enero de 2025 dice que en iOS 18 solo se listan las Eloquence
- [WebKit 243055, sin voz fijada la locución no suena si no hay voz para el idioma](https://bugs.webkit.org/show_bug.cgi?id=243055)
- [WebKit 211776, `onend` no se dispara tras `cancel()` en iOS 13.4.1](https://bugs.webkit.org/show_bug.cgi?id=211776). Corregido. Explica por qué `speakAndWait` lleva un temporizador de seguridad
