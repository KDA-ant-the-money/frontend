/* 노스트라 브라우저 알림 (웹 푸시). 백엔드 크론이 관심 종목의 예측·잠정실적·실적을 보내면 알림으로 띄우고, 누르면 그 종목 화면을 엶 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: '노스트라', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '노스트라', {
    body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: 'icon.svg', badge: 'icon.svg', data: { url: d.url || '/' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = all.find(c => c.url.startsWith(self.registration.scope));
    if (same) { await same.focus(); return same.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
