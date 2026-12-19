import type { DemoLine } from "./orderModel";

export type CartMutation =
  | { type: "add"; requestId: string; line: DemoLine }
  | { type: "replace"; requestId: string; key: string; line: DemoLine }
  | { type: "setQuantity"; requestId: string; key: string; quantity: number }
  | { type: "remove"; requestId: string; key: string }
  | { type: "clear"; requestId: string };

export type CachedCart = { account: string; lines: DemoLine[]; pending: CartMutation[] };

function openCartDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("alibaba-customer-cart", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("carts", { keyPath: "account" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readCachedCart(account: string): Promise<CachedCart | null> {
  const db = await openCartDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("carts", "readonly").objectStore("carts").get(account);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export async function writeCachedCart(value: CachedCart): Promise<void> {
  const db = await openCartDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("carts", "readwrite");
      transaction.objectStore("carts").put(value);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}
