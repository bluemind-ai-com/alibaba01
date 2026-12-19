import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { customerRequest, isCustomerPreview } from "../customerAuth";
import { DemoCartContext } from "./DemoCartContext";
import { demoProducts, formatDemoPrice, getDemoProduct } from "./menuData";
import { lineKey, normalizeLines, optionLabels, unitPrice, validateSelections, type DemoLine, type Selections } from "./orderModel";
import { readStored, writeStored } from "./navigation";
import { readCachedCart, writeCachedCart, type CartMutation } from "./cartPersistence";

const storageKey = "alibaba.preview.demo-cart.v2";
const guestCart = () => normalizeLines(readStored(storageKey, readStored("alibaba.preview.demo-cart.v1", [])), demoProducts);

export function DemoCartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<DemoLine[]>(guestCart);
  const [ready, setReady] = useState(true);
  const [syncError, setSyncError] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const linesRef = useRef(lines);
  const accountRef = useRef<string | null>(null);
  const pendingRef = useRef<CartMutation[]>([]);
  const generationRef = useRef(0);
  const syncingRef = useRef<number | null>(null);
  const readyRef = useRef(true);
  const cacheWriteRef = useRef<Promise<void>>(Promise.resolve());

  const showLines = useCallback((next: DemoLine[]) => { linesRef.current = next; setLines(next); }, []);
  const cache = useCallback(async () => {
    const account = accountRef.current;
    if (!account || isCustomerPreview()) return;
    const snapshot = { account, lines: structuredClone(linesRef.current), pending: structuredClone(pendingRef.current) };
    cacheWriteRef.current = cacheWriteRef.current.catch(() => undefined).then(() => writeCachedCart(snapshot));
    await cacheWriteRef.current;
  }, []);

  const synchronize = useCallback(async () => {
    const account = accountRef.current;
    const generation = generationRef.current;
    if (!account || isCustomerPreview() || syncingRef.current === generation) return;
    syncingRef.current = generation;
    setVerifying(true);
    let succeeded = false;
    try {
      const response = await customerRequest("/my/cart");
      if (!response.ok) throw new Error("Cart unavailable");
      let remote = normalizeLines((await response.json() as { lines: unknown }).lines, demoProducts);
      if (generation !== generationRef.current) return;
      while (pendingRef.current.length) {
        const mutation = pendingRef.current[0];
        const saved = await customerRequest("/my/cart/mutations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mutation) });
        if (!saved.ok) throw new Error("Cart update failed");
        remote = normalizeLines((await saved.json() as { lines: unknown }).lines, demoProducts);
        if (generation !== generationRef.current) return;
        pendingRef.current = pendingRef.current.slice(1);
        await cache();
      }
      // A new local edit may arrive during the last cache write above.
      // Never replace that optimistic state with an older server snapshot.
      if (!pendingRef.current.length) {
        showLines(remote);
        await cache();
        if (!remote.length) sessionStorage.removeItem("alibaba.mock-order-attempt");
      }
      setSyncError(false);
      succeeded = true;
    } catch { if (generation === generationRef.current) setSyncError(true); }
    finally {
      if (syncingRef.current === generation) syncingRef.current = null;
      if (generation === generationRef.current) setVerifying(false);
      if (succeeded && generation === generationRef.current && pendingRef.current.length) queueMicrotask(() => void synchronize());
    }
  }, [cache, showLines]);

  const activateCustomer = useCallback((email: string | null) => {
    if (accountRef.current === email) return;
    const generation = ++generationRef.current;
    accountRef.current = email;
    pendingRef.current = [];
    syncingRef.current = null;
    setSyncError(false);
    setVerifying(false);
    if (!email || isCustomerPreview()) {
      showLines(guestCart());
      readyRef.current = true;
      setReady(true);
      return;
    }
    readyRef.current = false;
    setReady(false);
    showLines([]);
    void (async () => {
      try {
        const cached = await readCachedCart(email);
        if (generation !== generationRef.current) return;
        if (cached) {
          showLines(normalizeLines(cached.lines, demoProducts));
          pendingRef.current = cached.pending ?? [];
          readyRef.current = true;
          setReady(true);
        }
        const previous = guestCart();
        if (previous.length) {
          const current = linesRef.current;
          const merged = [...current];
          for (const line of previous) {
            const key = lineKey(line);
            const index = merged.findIndex(item => lineKey(item) === key);
            if (index < 0) merged.push(line);
            else merged[index] = { ...merged[index], quantity: Math.min(20, merged[index].quantity + line.quantity) };
          }
          showLines(merged);
          pendingRef.current = [...pendingRef.current, ...previous.map(line => ({ type: "add" as const, requestId: crypto.randomUUID(), line }))];
          await cache();
          writeStored(storageKey, []);
        }
      } catch {
        if (generation === generationRef.current) {
          setSyncError(true);
          readyRef.current = true;
          setReady(true);
        }
        return;
      }
      if (generation !== generationRef.current) return;
      await synchronize();
      if (generation !== generationRef.current) return;
      readyRef.current = true;
      setReady(true);
    })();
  }, [cache, showLines, synchronize]);

  useEffect(() => {
    const retry = () => { if (navigator.onLine && document.visibilityState === "visible") void synchronize(); };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => { window.removeEventListener("online", retry); document.removeEventListener("visibilitychange", retry); };
  }, [synchronize]);

  const update = (next: DemoLine[], mutation: CartMutation) => {
    if (!readyRef.current) return;
    showLines(next);
    if (accountRef.current && !isCustomerPreview()) {
      pendingRef.current = [...pendingRef.current, mutation];
      void cache().then(() => synchronize()).catch(() => setSyncError(true));
    } else writeStored(storageKey, next);
  };
  function add(productKey: string, selections: Selections = {}, quantity = 1) {
    const product = getDemoProduct(productKey);
    if (!readyRef.current || !product || !validateSelections(product, selections) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return false;
    const line = { productKey, selections: structuredClone(selections), quantity };
    const existing = linesRef.current.find(item => lineKey(item) === lineKey(line));
    if (existing && existing.quantity + quantity > 20) return false;
    update(existing ? linesRef.current.map(item => item === existing ? { ...item, quantity: item.quantity + quantity } : item) : [...linesRef.current, line], { type: "add", requestId: crypto.randomUUID(), line });
    return true;
  }
  const visible = ready ? lines : [];
  const totalOre = visible.reduce((sum, line) => sum + unitPrice(getDemoProduct(line.productKey)!, line.selections) * line.quantity, 0);
  const items = visible.map(line => {
    const product = getDemoProduct(line.productKey)!;
    const price = unitPrice(product, line.selections);
    return { id: lineKey(line), name: product.name, imageUrl: product.imageUrl || product.images[0], emoji: product.emoji,
      options: optionLabels(product, line.selections), quantity: line.quantity,
      unitPriceLabel: formatDemoPrice(price), lineTotalLabel: formatDemoPrice(price * line.quantity) };
  });
  return <DemoCartContext.Provider value={{
    lines: visible, items, totalOre, count: visible.reduce((sum, line) => sum + line.quantity, 0), totalLabel: formatDemoPrice(totalOre), ready, syncError, verifying, refresh: () => { void synchronize(); }, activateCustomer, add,
    changeQuantity: (key, quantity) => {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20 || !linesRef.current.some(line => lineKey(line) === key)) return;
      update(linesRef.current.map(line => lineKey(line) === key ? { ...line, quantity } : line), { type: "setQuantity", requestId: crypto.randomUUID(), key, quantity });
    },
    remove: key => update(linesRef.current.filter(line => lineKey(line) !== key), { type: "remove", requestId: crypto.randomUUID(), key }),
    clear: () => update([], { type: "clear", requestId: crypto.randomUUID() }),
    consume: consumed => {
      const remaining = linesRef.current.flatMap(line => {
        const match = consumed.find(item => lineKey(item) === lineKey(line));
        const quantity = line.quantity - (match?.quantity ?? 0);
        return quantity > 0 ? [{ ...line, quantity }] : [];
      });
      update(remaining, { type: "clear", requestId: crypto.randomUUID() });
    },
  }}>{children}</DemoCartContext.Provider>;
}
