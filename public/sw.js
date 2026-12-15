/* Rádio Tatuapé FM — service worker do PWA.
   Regras: cacheia só o "shell" do site (páginas e arquivos estáticos).
   NUNCA cacheia o stream de áudio nem o status da rádio. */
const CACHE = 'tatuape-fm-shell-v1';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Fora do nosso domínio (stream, capas, status, APIs): rede direta, sem cache.
  if (url.origin !== self.location.origin) return;

  // Nunca cachear áudio nem status, mesmo se um dia forem same-origin.
  if (url.pathname.endsWith('.mp3') || url.pathname.includes('status') || url.pathname.includes('stream')) return;

  // Navegação: rede primeiro (site sempre fresco), cache como reserva offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Estáticos do shell: cache primeiro, atualiza em segundo plano.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
