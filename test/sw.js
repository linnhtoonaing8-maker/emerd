// EmerD service worker (Push Step 1): push notifications + PWA install.
// Served from the app base (/emerd/ live, /emerd/test/ test) — its scope
// is that base, so live and test each get their own registration.
// No caching here: fetch passes through to the network, so the app
// always loads fresh. (A fetch handler is required for the install prompt.)
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'EmerD';
  const body = data.body || 'အော်ဒါအသစ် ရှိပါတယ်';
  const url = data.url || './';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      data: { url: url },
      tag: data.tag || 'emerd'
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
