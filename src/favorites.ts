import { useCallback, useEffect, useState } from "react";
import { currentCustomer } from "./customerAuth";

const prefix = "alibaba.favorites.v1:";
const changed = "alibaba:favorites-changed";

function read(key: string) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}

export function useFavorites() {
  const [key, setKey] = useState<string | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    currentCustomer().then(profile => {
      if (!active) return;
      const next = prefix + (profile?.email.toLocaleLowerCase("sv-SE") ?? "guest");
      setKey(next);
      setIds(read(next));
    }).catch(() => { if (active) { setKey(null); setIds([]); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!key) return;
    const sync = (event: Event) => {
      if (event instanceof StorageEvent && event.key !== key) return;
      setIds(read(key));
    };
    window.addEventListener("storage", sync);
    window.addEventListener(changed, sync);
    return () => { window.removeEventListener("storage", sync); window.removeEventListener(changed, sync); };
  }, [key]);
  const toggle = useCallback((id: string) => {
    if (!key) return;
    const next = ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
    try { localStorage.setItem(key, JSON.stringify(next)); setIds(next); window.dispatchEvent(new Event(changed)); } catch { /* Storage may be disabled. */ }
  }, [key, ids]);
  return { ids, ready: key !== null, toggle };
}
