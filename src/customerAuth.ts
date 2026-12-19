const api = "/api/v1";
const key = "alibaba-restaurant-session";
const previewKey = "alibaba-customer-preview";
export function isCustomerPreview() {
  if (import.meta.env.PROD) return false;
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return false;
  if (new URLSearchParams(location.search).get("customer-preview") === "1") sessionStorage.setItem(previewKey, "1");
  return sessionStorage.getItem(previewKey) === "1";
}

export const loginError = "Inloggningen misslyckades. F\u00f6rs\u00f6k igen.";

export type CustomerProfile = { email: string; display_name: string; phone: string | null; has_avatar?: boolean; google_picture_url?: string | null };

type Session = { token: string; user: { role: string; email: string } };

let accessToken: string | null = null;
let expiresAt = 0;
let refreshPromise: Promise<boolean> | null = null;
let profileCache: CustomerProfile | null = null;
let profileCachedAt = 0;
let profileRequest: Promise<CustomerProfile | null> | null = null;
let avatarCache: Blob | null = null;
let profileGeneration = 0;

export function peekCustomerProfile() { return profileCache; }
function clearProfileCache() { profileGeneration++; profileCache = null; profileCachedAt = 0; profileRequest = null; avatarCache = null; }

function legacyToken() {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const session = JSON.parse(stored) as { token?: string; expiresAt?: number };
    if (/^[a-f0-9]{64}$/.test(session.token ?? "") && Number.isFinite(session.expiresAt) && (session.expiresAt ?? 0) > Date.now()) return session.token!;
  } catch { /* Invalid legacy storage is ignored. */ }
  try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
  return null;
}

function clearSession() {
  clearProfileCache();
  accessToken = null;
  expiresAt = 0;
  try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  try { sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
}

function saveSession(result: Session & { expiresInSeconds: number }) {
  accessToken = result.token;
  expiresAt = Date.now() + result.expiresInSeconds * 1000;
  try { localStorage.removeItem(key); } catch { /* Legacy storage may be unavailable. */ }
  try { sessionStorage.removeItem(key); } catch { /* Legacy storage may be unavailable. */ }
}

async function refreshSession(): Promise<boolean> {
  if (!refreshPromise) refreshPromise = (async () => {
    const legacy = legacyToken();
    const response = await fetch(`${api}/auth/refresh`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", ...(legacy ? { Authorization: `Bearer ${legacy}` } : {}) } });
    if (response.status === 401) { clearSession(); return false; }
    if (!response.ok) throw new Error("Kunde inte kontrollera inloggningen. Försök igen.");
    const result = await response.json() as Session & { expiresInSeconds: number };
    if (result.user?.role !== "customer" || !result.token) { clearSession(); return false; }
    saveSession(result);
    return true;
  })().finally(() => { refreshPromise = null; });
  return refreshPromise;
}

async function sessionToken() {
  if (accessToken && expiresAt > Date.now() + 10_000) return accessToken;
  return await refreshSession() ? accessToken : null;
}

async function customerFetch(path: string, init: RequestInit = {}) {
  const token = await sessionToken();
  if (!token) throw new Error("Logga in för att fortsätta.");
  const request = (value: string) => fetch(`${api}${path}`, { ...init, credentials: "same-origin", headers: { ...init.headers, Authorization: `Bearer ${value}` } });
  let response = await request(token);
  if (response.status === 401) {
    accessToken = null;
    if (await refreshSession() && accessToken) response = await request(accessToken);
    else throw new Error("Logga in för att fortsätta.");
  }
  return response;
}

export const customerRequest = customerFetch;

async function rejectNonCustomer(token: string) {
  const headers = { "Content-Type": "application/json" };
  await fetch(`${api}/auth/logout`, { method: "POST", credentials: "same-origin", headers: { ...headers, Authorization: `Bearer ${token}` } }).catch(() => undefined);
  try {
    const refreshed = await fetch(`${api}/auth/refresh`, { method: "POST", credentials: "same-origin", headers });
    if (refreshed.ok) {
      const result = await refreshed.json() as Session;
      if (result.user?.role === "customer" && result.token) await fetch(`${api}/auth/logout`, { method: "POST", credentials: "same-origin", headers: { ...headers, Authorization: `Bearer ${result.token}` } });
    }
  } catch { /* The response is still rejected if cleanup is unavailable. */ }
  clearSession();
}

async function authenticate(path: string, body: object) {
  const response = await fetch(`${api}${path}`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(path === "/auth/login" ? loginError : "Kontot kunde inte skapas. Kontrollera uppgifterna och f\u00f6rs\u00f6k igen.");
  const result = await response.json() as Session & { expiresInSeconds: number };
  if (result.user.role !== "customer") {
    await rejectNonCustomer(result.token);
    throw new Error(loginError);
  }
  saveSession(result);
  clearProfileCache();
  return result.user;
}

export const signIn = (email: string, password: string) => authenticate("/auth/login", { email, password });
export const register = (email: string, password: string, displayName: string) => authenticate("/auth/register", { email, password, displayName });

export async function googleChallenge(): Promise<string> {
  const response = await fetch(`${api}/auth/google/challenge`, { method: "POST", credentials: "same-origin" });
  if (!response.ok) throw new Error("Google-inloggning är inte tillgänglig just nu.");
  return (await response.json() as { nonce: string }).nonce;
}

export async function signInWithGoogle(credential: string) {
  const response = await fetch(`${api}/auth/google`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential }) });
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(result.error === "Ett konto med denna e-postadress finns redan. Logga in med din tidigare metod." ? result.error : "Google-inloggningen misslyckades. Försök igen.");
  }
  const result = await response.json() as Session & { expiresInSeconds: number };
  if (result.user.role !== "customer") {
    await rejectNonCustomer(result.token);
    throw new Error("Google-inloggningen misslyckades. Försök igen.");
  }
  saveSession(result);
  clearProfileCache();
  return result.user;
}

export async function currentCustomer() {
  if (import.meta.env.DEV && isCustomerPreview()) return { email: "preview@alibaba.invalid", display_name: "Mohamed", phone: null };
  if (profileCache && Date.now() - profileCachedAt < 5 * 60_000) return profileCache;
  if (profileRequest) return profileRequest;
  const generation = profileGeneration;
  const request = (async () => {
    if (!await sessionToken()) return null;
    const response = await customerFetch("/my/profile");
    if (response.status === 403) { clearSession(); return null; }
    if (!response.ok) throw new Error("Kunde inte hämta kontot. Försök igen.");
    const profile = (await response.json() as { profile: CustomerProfile }).profile;
    if (generation !== profileGeneration) return null;
    profileCache = profile;
    profileCachedAt = Date.now();
    return profile;
  })();
  profileRequest = request;
  try { return await request; } finally { if (profileRequest === request) profileRequest = null; }
}

export async function customerOrders() {
  if (import.meta.env.DEV && isCustomerPreview()) return [];
  const response = await customerFetch("/my/orders");
  if (!response.ok) throw new Error("Best\u00e4llningar kunde inte h\u00e4mtas.");
  return (await response.json() as { orders: unknown[] }).orders;
}

export async function saveCustomerProfile(displayName: string, phone: string) {
  const generation = profileGeneration;
  const response = await customerFetch("/my/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ displayName, phone }),
  });
  if (!response.ok) throw new Error("Profilen kunde inte sparas. Försök igen.");
  const profile = (await response.json() as { profile: CustomerProfile }).profile;
  if (generation === profileGeneration) {
    profileCache = { ...profileCache, ...profile };
    profileCachedAt = Date.now();
  }
  return profile;
}

export async function customerAvatar() {
  if (avatarCache) return URL.createObjectURL(avatarCache);
  const generation = profileGeneration;
  const response = await customerFetch("/my/profile/avatar");
  if (!response.ok) return null;
  const blob = await response.blob();
  if (generation !== profileGeneration) return null;
  avatarCache = blob;
  return URL.createObjectURL(avatarCache);
}

export async function uploadCustomerAvatar(file: File) {
  const generation = profileGeneration;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024 || file.size === 0) {
    throw new Error("Välj en JPG-, PNG- eller WebP-bild på högst 2 MB.");
  }
  const body = new FormData();
  body.append("image", file);
  const response = await customerFetch("/my/profile/avatar", { method: "POST", body });
  if (!response.ok) throw new Error("Profilbilden kunde inte sparas. Försök igen.");
  if (generation === profileGeneration) {
    avatarCache = file;
    if (profileCache) profileCache = { ...profileCache, has_avatar: true };
  }
}

export async function removeCustomerAvatar() {
  const generation = profileGeneration;
  const response = await customerFetch("/my/profile/avatar/remove", { method: "POST" });
  if (!response.ok) throw new Error("Profilbilden kunde inte tas bort. Försök igen.");
  if (generation === profileGeneration) {
    avatarCache = null;
    if (profileCache) profileCache = { ...profileCache, has_avatar: false };
  }
}

export async function sendCustomerComplaint(category: "complaint" | "suggestion" | "praise" | "other", details: string, orderNumber?: number) {
  const response = await customerFetch("/my/complaints", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category, details, ...(orderNumber ? { orderNumber } : {}) }),
  });
  if (!response.ok) throw new Error(response.status === 400 ? "Kontrollera uppgifterna och försök igen." : "Din feedback kunde inte skickas. Försök igen.");
  return (await response.json() as { complaint: { id: string } }).complaint;
}

export async function signOut() {
  if (import.meta.env.DEV && isCustomerPreview()) { sessionStorage.removeItem(previewKey); return; }
  const token = await sessionToken();
  if (!token) { clearSession(); return; }
  const response = await fetch(`${api}/auth/logout`, { method: "POST", credentials: "same-origin", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  if (!response.ok) throw new Error("Det gick inte att logga ut. Försök igen.");
  clearSession();
}

