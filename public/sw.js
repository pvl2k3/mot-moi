/* Nhận thông báo đẩy khi app đã đóng. Không lưu trang hay tin nào trên máy. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* tin lạ thì vẫn hiện, vì trình duyệt bắt phải hiện */ }
  e.waitUntil(self.registration.showNotification(d.t || 'Một mối', { body: d.b || '', tag: d.k || 'mm', renotify: !d.im, silent: !!d.im, icon: 'icon-192.png', data: { u: d.u || '', nv: d.nv }, requireInteraction: !!d.nv, actions: d.nv ? [{ action: 'xong', title: 'Xong' }, { action: 'hoan', title: '10 phút nữa' }] : [] }));
});
const mo = async u => {
  /* Chỉ nhắm cửa sổ đang mở app. Tab đang xem một tệp hay một bức thư cũng thuộc trang này nhưng không biết mở cuộc trò chuyện. */
  const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(x => x.frameType !== 'nested' && /^\/(index\.html)?$/.test(new URL(x.url).pathname)); if (!c) return self.clients.openWindow(`/#${encodeURIComponent(u)}`);
  c.postMessage({ mo: u }); return c.focus();
};
self.addEventListener('notificationclick', e => {
  const { u, nv } = e.notification.data || {}; e.notification.close();
  e.waitUntil((async () => {
    if (nv && e.action) { try { const r = await fetch(`/api/nv/${e.action}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ id: nv, at: Date.now() + 6e5, reo: 1 }) }); if (r.ok) return; } catch { /* không nối được thì mở app */ } }
    await mo(nv && e.action ? 'viec' : u || '');
  })());
});
