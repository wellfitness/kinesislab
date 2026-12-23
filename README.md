# Ludovita

*Vivir también es jugar.*

Ludovita es una colección de **24 juegos interactivos** para despertar reflejos, cuidar la memoria y compartir un buen rato a partir de los 40. Se juega a solas o con hasta 4 personas en la misma pantalla, en móvil, tablet u ordenador. Es gratuita, no pide registro y funciona sin conexión.

Web: https://ludovita.movimientofuncional.app

## Los juegos

- **Palabras y risas.** La Bomba, Palabra Prohibida, Dibuja y Adivina, ¿Quién Soy?, Verdad o Trola, Sin Vocales, Mímica de Cada Día y La Maleta del Grupo.
- **Reflejos y puntería.** ¿Cuántos Hay?, Clava el Tiempo, Ojo de Lince en Mesa, El Semáforo de la Mesa, Toca y Frena y Escucha y Actúa.
- **Memoria y mente.** Parejas, Simon Musical, Mapa de Luces, ¿Iban en Orden?, ¿Pasa de 50? y Ritmo de Dos.
- **En movimiento.** Colores y Gestos, Flechas con Trampa, El Director de Orquesta y Estatua al Son.

## Cómo está hecho

HTML, CSS y JavaScript sin frameworks ni backend. Cada juego vive en su carpeta dentro de `src/herramientas/vanilla/tools/` y comparte los estilos de `css/tool-base.css` y los módulos de `assets/js/`. Los ajustes, los perfiles y las partidas se guardan solo en el dispositivo.

```bash
pnpm install
pnpm test        # pruebas unitarias
pnpm test:e2e    # pruebas en navegador
python scripts/serve.py 4174
```

Tras cambiar un recurso, sube su versión con `node scripts/bump-asset-versions.js <versión>` y el `CACHE_NAME` de `sw.js`.

## App Android

La app empaqueta los juegos en un WebView nativo. `scripts/sync-android-assets.sh` copia la web a `android/app/src/main/assets/`, que nunca se edita a mano. El proceso completo está en [`docs/ANDROID.md`](docs/ANDROID.md).

## Autoría y licencia

Proyecto de Elena Cruces, [Movimiento Funcional](https://movimientofuncional.net). Se distribuye bajo la [Licencia MIT](LICENSE).
