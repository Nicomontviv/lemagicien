// ./frontend/public/sw.js
const CACHE_NAME = 'le-magicien-cache-v3';

// Archivos básicos que se cachean de inmediato para que la app abra al instante
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico'
];

// Instalar el Service Worker y guardar los assets esenciales
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activar el SW y limpiar cachés viejas si las hubiera
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Interceptar las peticiones de red
self.addEventListener('fetch', (event) => {
  // ⚠️ CRUCIAL: Si la petición va al backend (PHP), NO la cacheamos.
  // Queremos que los datos de la base de datos siempre vengan en vivo del servidor.
  if (event.request.url.includes('/backend/')) {
    return;
  }

  // Para el resto de los archivos (HTML, CSS, JS, imágenes), usamos estrategia Cache First
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse; // Si ya está en caché, lo devuelve volando
      }

      return fetch(event.request).then((networkResponse) => {
        // Guardamos dinámicamente las nuevas vistas compiladas que el usuario visite
        if (event.request.method === 'GET' && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // Si no hay internet y el archivo no estaba en caché, podés manejar un fallback acá
      });
    })
  );
});