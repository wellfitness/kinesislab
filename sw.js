const CACHE_NAME = 'ludovita-cache-v15';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './assets/js/wake-lock.js',
  './assets/js/sw-updater.js',
  './assets/js/tts-bridge.js',
  './assets/js/cadence-scheduler.js',
  './assets/js/session-stats.js',
  './assets/js/session-stats-ui.js',
  './assets/js/session-mode.js',
  './assets/js/tap.js',
  './assets/js/tool-config.js',
  './assets/js/mesa.js',
  './assets/js/mesa-ui.js',
  './assets/js/juego.js',
  './assets/css/design-tokens.css',
  './assets/logo-ludovita-icon.png',
  './src/herramientas/vanilla/dashboard.html',
  './src/herramientas/vanilla/css/dashboard.css',
  './src/herramientas/vanilla/css/tool-base.css',
  './src/herramientas/vanilla/css/mesa.css',
  // 24 juegos
  './src/herramientas/vanilla/tools/bomba/index.html',
  './src/herramientas/vanilla/tools/bomba/bomba.js',
  './src/herramientas/vanilla/tools/bomba/retos.js',
  './src/herramientas/vanilla/tools/clava-el-tiempo/index.html',
  './src/herramientas/vanilla/tools/clava-el-tiempo/clava-el-tiempo.js',
  './src/herramientas/vanilla/tools/clava-el-tiempo/puntuacion.js',
  './src/herramientas/vanilla/tools/colores/index.html',
  './src/herramientas/vanilla/tools/colores/colores.js',
  './src/herramientas/vanilla/tools/cuantos-hay/index.html',
  './src/herramientas/vanilla/tools/cuantos-hay/cuantos-hay.js',
  './src/herramientas/vanilla/tools/cuantos-hay/rondas.js',
  './src/herramientas/vanilla/tools/d50/index.html',
  './src/herramientas/vanilla/tools/d50/d50.js',
  './src/herramientas/vanilla/tools/dibuja/index.html',
  './src/herramientas/vanilla/tools/dibuja/dibuja.js',
  './src/herramientas/vanilla/tools/dibuja/palabras.js',
  './src/herramientas/vanilla/tools/dibuja/trazos.js',
  './src/herramientas/vanilla/tools/director-orquesta/index.html',
  './src/herramientas/vanilla/tools/director-orquesta/director-orquesta.js',
  './src/herramientas/vanilla/tools/estatua-son/index.html',
  './src/herramientas/vanilla/tools/estatua-son/estatua-son.js',
  './src/herramientas/vanilla/tools/flechas/index.html',
  './src/herramientas/vanilla/tools/flechas/flechas.js',
  './src/herramientas/vanilla/tools/go-nogo/index.html',
  './src/herramientas/vanilla/tools/go-nogo/go-nogo.js',
  './src/herramientas/vanilla/tools/list-sorting/index.html',
  './src/herramientas/vanilla/tools/list-sorting/list-sorting.js',
  './src/herramientas/vanilla/tools/maleta/index.html',
  './src/herramientas/vanilla/tools/maleta/maleta.js',
  './src/herramientas/vanilla/tools/matrix/index.html',
  './src/herramientas/vanilla/tools/matrix/matrix.js',
  './src/herramientas/vanilla/tools/memoria/index.html',
  './src/herramientas/vanilla/tools/memoria/memoria.js',
  './src/herramientas/vanilla/tools/mimica/index.html',
  './src/herramientas/vanilla/tools/mimica/mimica.js',
  './src/herramientas/vanilla/tools/ojo-lince/index.html',
  './src/herramientas/vanilla/tools/ojo-lince/ojo-lince.js',
  './src/herramientas/vanilla/tools/palabra-prohibida/index.html',
  './src/herramientas/vanilla/tools/palabra-prohibida/cartas.js',
  './src/herramientas/vanilla/tools/palabra-prohibida/palabra-prohibida.js',
  './src/herramientas/vanilla/tools/quien-soy/index.html',
  './src/herramientas/vanilla/tools/quien-soy/palabras.js',
  './src/herramientas/vanilla/tools/quien-soy/quien-soy.js',
  './src/herramientas/vanilla/tools/ritmo-dos/index.html',
  './src/herramientas/vanilla/tools/ritmo-dos/ritmo-dos.js',
  './src/herramientas/vanilla/tools/semaforo-mesa/index.html',
  './src/herramientas/vanilla/tools/semaforo-mesa/semaforo-mesa.js',
  './src/herramientas/vanilla/tools/simon/index.html',
  './src/herramientas/vanilla/tools/simon/simon.js',
  './src/herramientas/vanilla/tools/sin-vocales/index.html',
  './src/herramientas/vanilla/tools/sin-vocales/frases.js',
  './src/herramientas/vanilla/tools/sin-vocales/sin-vocales.js',
  './src/herramientas/vanilla/tools/sonidos/index.html',
  './src/herramientas/vanilla/tools/sonidos/sonidos.js',
  './src/herramientas/vanilla/tools/verdad-o-trola/index.html',
  './src/herramientas/vanilla/tools/verdad-o-trola/consignas.js',
  './src/herramientas/vanilla/tools/verdad-o-trola/verdad-o-trola.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      // La precaché se baja sin la versión de la caché HTTP. Con cache
      // 'reload' el service worker pide los archivos al servidor aunque
      // estén en la caché del navegador, para no guardar una copia vieja.
      cache.addAll(PRECACHE_URLS.map(url => new Request(url, { cache: 'reload' })))
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  if (url.origin !== location.origin) return;
  if (event.request.method !== 'GET') return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);

    // La petición a la red se lanza siempre, como hasta ahora, para que la
    // copia guardada se refresque sola. El fallo se captura aquí para que no
    // quede una promesa rechazada sin atender.
    const networkFetch = fetch(event.request)
      .then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          // Si la escritura en la caché falla (cuota llena, por ejemplo), la
          // respuesta buena se sirve igual y no se pierde.
          cache.put(event.request, response.clone()).catch(() => null);
        }
        return response;
      })
      .catch(() => null);

    if (cached) return cached;

    // Sin copia exacta, la red manda. El respaldo de la precaché solo entra
    // cuando la red falla, porque servirlo antes puede devolver un archivo
    // viejo justo después de actualizar, con red disponible.
    const response = await networkFetch;
    if (response) return response;

    // Respaldo para la precaché. Las páginas piden los archivos con una
    // búsqueda de versión (?v=) que la precaché no lleva, así que la búsqueda
    // exacta no los encuentra. Solo se usa este camino cuando la red no ha
    // dado nada.
    const fallback = await cache.match(event.request, { ignoreSearch: true });
    if (fallback) return fallback;

    return new Response('', { status: 504, statusText: 'Sin conexión' });
  })());
});
