/* Shifty's only service worker: show the reminder the server pushed.
   No caching here; the pages are already server-rendered. */

/* Take control on the first visit, so a subscription made right after the
   registration tap does not wait for a reload (WebKit is strict about it). */
self.addEventListener('install', function () {
    self.skipWaiting();
});

self.addEventListener('activate', function (event) {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
    var data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (error) {
        data = {};
    }
    event.waitUntil(
        self.registration.showNotification(data.title || 'Shifty', {
            body: data.body || 'A shift is coming up.',
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: data.tag || 'shifty',
            data: { url: '/' },
        })
    );
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            for (var i = 0; i < list.length; i += 1) {
                if ('focus' in list[i]) return list[i].focus();
            }
            return self.clients.openWindow('/');
        })
    );
});
