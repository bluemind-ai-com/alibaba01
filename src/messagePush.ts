import { messagingRequest } from "./customerMessaging";

const decodeKey = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  return Uint8Array.from(decoded, char => char.charCodeAt(0));
};
export async function messagePushStatus() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported" as const;
  const { publicKey } = await messagingRequest<{ publicKey: string | null }>("/push-config");
  if (!publicKey) return "unsupported" as const;
  const registration = await navigator.serviceWorker.register("/messaging-sw.js");
  return await registration.pushManager.getSubscription() ? "enabled" as const : "disabled" as const;
}
export async function enableMessagePush() {
  const { publicKey } = await messagingRequest<{ publicKey: string | null }>("/push-config");
  if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Aviseringar stöds inte på den här enheten.");
  const registration = await navigator.serviceWorker.register("/messaging-sw.js");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Aviseringar är inte tillåtna på den här enheten.");
  const existing = await registration.pushManager.getSubscription();
  const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) });
  await messagingRequest("/push-subscriptions", "POST", subscription.toJSON());
}
export async function disableMessagePush() {
  const registration = await navigator.serviceWorker.getRegistration("/messaging-sw.js");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await messagingRequest("/push-subscriptions/remove", "POST", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}
