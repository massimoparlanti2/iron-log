const CACHE_NAME = 'ironlog-v10';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './styles/app.css',
  './src/pwa.js',
  './src/core/constants.js',
  './src/core/metrics.js',
  './src/core/plan.js',
  './src/core/cloud.js',
  './src/ui/theme.js',
  './src/components/charts.jsx',
  './src/components/activity.jsx',
  './src/components/workout.jsx',
  './src/components/photos.jsx',
  './src/components/body.jsx',
  './src/components/navigation.jsx',
  './src/components/week-summary.jsx',
  './src/components/advanced-analysis.jsx',
  './src/components/workout-flow.jsx',
  './src/components/workout-log.jsx',
  './src/components/plan-editor.jsx',
  './src/components/food.jsx',
  './src/components/cloud-card.jsx',
  './src/components/today.jsx',
  './src/app.jsx',
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.2/babel.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(APP_SHELL.map(url => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const sameOrigin = url.origin === self.location.origin;

  // File dell'app: prima la rete (così gli aggiornamenti arrivano subito), poi la cache offline.
  if (sameOrigin) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then(cached =>
          cached || (event.request.mode === 'navigate' ? caches.match('./index.html') : undefined)
        ))
    );
    return;
  }

  // Solo le librerie dalle CDN vanno in cache; API esterne (Open Food Facts, Firebase) passano dirette.
  const CDN_HOSTS = ['cdnjs.cloudflare.com', 'www.gstatic.com'];
  if (!CDN_HOSTS.includes(url.hostname)) return;

  // Librerie dalla CDN: prima la cache.
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      const copy = response.clone();
      if (response.ok || response.type === 'opaque') {
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
      }
      return response;
    }))
  );
});

self.addEventListener('message', event => {
  if (!event.data || event.data.type !== 'NOTIFY') return;
  try {
    self.registration.showNotification(event.data.title || 'Iron Log', {
      body: event.data.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      vibrate: [200, 100, 200]
    });
  } catch (_) {}
});
