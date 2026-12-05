const CACHE_NAME = 'sea-lions-app-shell-v3';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const scopeUrl = self.registration.scope;
    const shellUrls = [
      scopeUrl,
      new URL('manifest.webmanifest', scopeUrl).toString(),
      new URL('icons/sea-lions-icon.svg', scopeUrl).toString(),
    ];

    const responses = await Promise.all(shellUrls.map(async url => {
      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) throw new Error(`App-shell asset failed to cache: ${url}`);
      await cache.put(url, response.clone());
      return { url, response };
    }));

    const appShell = responses.find(item => item.url === scopeUrl)?.response;
    if (appShell) {
      const html = await appShell.clone().text();
      const assetPaths = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)]
        .map(match => new URL(match[1], scopeUrl).toString());
      await Promise.all(assetPaths.map(async url => {
        const response = await fetch(url, { cache: 'reload' });
        if (!response.ok) throw new Error(`App asset failed to cache: ${url}`);
        await cache.put(url, response);
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith('sea-lions-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(self.registration.scope, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(self.registration.scope)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return Response.error();
    }
  })());
});
