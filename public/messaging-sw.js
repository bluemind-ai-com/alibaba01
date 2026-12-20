self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data?.json() ?? {}; } catch { /* Invalid push payload. */ }
  const url = typeof payload.url === "string" && /^\/messages\/[0-9a-f-]{36}$/i.test(payload.url) ? payload.url : "/messages";
  event.waitUntil(self.registration.showNotification("Nytt meddelande från Alibaba", { body: "Öppna dina meddelanden.", icon: "/assets/alibaba-logo-transparent.png", data: { url }, tag: "alibaba-message" }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/messages", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async clients => {
    const existing = clients.find(client => client.url.startsWith(self.location.origin));
    if (existing) { await existing.focus(); existing.navigate(url); }
    else await self.clients.openWindow(url);
  }));
});
