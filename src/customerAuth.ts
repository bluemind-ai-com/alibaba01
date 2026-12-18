const api = "https://alibaba-backend-p1zo.onrender.com/api/v1";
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

type StoredSession = { token: string; expiresAt: number };

function clearSession() {
  try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  try { sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
}

function saveSession(result: Session & { expiresInSeconds: number }) {
  const session: StoredSession = {
    token: result.token,
    expiresAt: Date.now() + result.expiresInSeconds * 1000,
  };
  try {
    localStorage.setItem(key, JSON.stringify(session));
    sessionStorage.removeItem(key);
  } catch {
    sessionStorage.setItem(key, result.token);
  }
}

function sessionToken() {
  let stored: string | null = null;
  try { stored = localStorage.getItem(key); } catch { /* Fall back to the current tab. */ }
  if (stored) {
    try {
      const session = JSON.parse(stored) as StoredSession;
      if (/^[a-f0-9]{64}$/.test(session.token) && Number.isFinite(session.expiresAt) && session.expiresAt > Date.now()) return session.token;
    } catch { /* Invalid local state must not authenticate a customer. */ }
    clearSession();
  }
  try { return sessionStorage.getItem(key); } catch { return null; }
}

async function authenticate(path: string, body: object) {
  const response = await fetch(`${api}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(path === "/auth/login" ? loginError : "Kontot kunde inte skapas. Kontrollera uppgifterna och f\u00f6rs\u00f6k igen.");
  const result = await response.json() as Session & { expiresInSeconds: number };
  if (result.user.role !== "customer") {
    await fetch(`${api}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${result.token}` } }).catch(() => undefined);
    throw new Error(loginError);
  }
  saveSession(result);
  return result.user;
}

export const signIn = (email: string, password: string) => authenticate("/auth/login", { email, password });
export const register = (email: string, password: string, displayName: string) => authenticate("/auth/register", { email, password, displayName });

export async function googleChallenge(): Promise<string> {
  const response = await fetch(`${api}/auth/google/challenge`, { method: "POST" });
  if (!response.ok) throw new Error("Google-inloggning är inte tillgänglig just nu.");
  return (await response.json() as { nonce: string }).nonce;
}

export async function signInWithGoogle(credential: string) {
  const response = await fetch(`${api}/auth/google`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential }) });
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(result.error === "Ett konto med denna e-postadress finns redan. Logga in med din tidigare metod." ? result.error : "Google-inloggningen misslyckades. Försök igen.");
  }
  const result = await response.json() as Session & { expiresInSeconds: number };
  if (result.user.role !== "customer") throw new Error("Google-inloggningen misslyckades. Försök igen.");
  saveSession(result);
  return result.user;
}

export async function currentCustomer() {
  if (import.meta.env.DEV && isCustomerPreview()) return { email: "preview@alibaba.invalid", display_name: "Mohamed", phone: null };
  const token = sessionToken();
  if (!token) return null;
  try {
    const response = await fetch(`${api}/my/profile`, { headers: { Authorization: `Bearer ${token}` } });
    if (response.status === 401 || response.status === 403) { clearSession(); return null; }
    if (!response.ok) return null;
    const result = await response.json() as { profile: CustomerProfile };
    return result.profile;
  } catch { return null; }
}

export async function customerOrders() {
  if (import.meta.env.DEV && isCustomerPreview()) return [];
  const token = sessionToken();
  if (!token) return [];
  const response = await fetch(`${api}/my/orders`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("Best\u00e4llningar kunde inte h\u00e4mtas.");
  return (await response.json() as { orders: unknown[] }).orders;
}

export async function saveCustomerProfile(displayName: string, phone: string) {
  const token = sessionToken();
  if (!token) throw new Error("Logga in för att uppdatera din profil.");
  const response = await fetch(`${api}/my/profile`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ displayName, phone }),
  });
  if (!response.ok) throw new Error("Profilen kunde inte sparas. Försök igen.");
  return (await response.json() as { profile: { email: string; display_name: string; phone: string | null } }).profile;
}

export async function customerAvatar() {
  const token = sessionToken();
  if (!token) return null;
  const response = await fetch(`${api}/my/profile/avatar`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) return null;
  return URL.createObjectURL(await response.blob());
}

export async function uploadCustomerAvatar(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024 || file.size === 0) {
    throw new Error("Välj en JPG-, PNG- eller WebP-bild på högst 2 MB.");
  }
  const token = sessionToken();
  if (!token) throw new Error("Logga in för att ändra profilbild.");
  const body = new FormData();
  body.append("image", file);
  const response = await fetch(`${api}/my/profile/avatar`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
  if (!response.ok) throw new Error("Profilbilden kunde inte sparas. Försök igen.");
}

export async function removeCustomerAvatar() {
  const token = sessionToken();
  if (!token) throw new Error("Logga in för att ändra profilbild.");
  const response = await fetch(`${api}/my/profile/avatar/remove`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("Profilbilden kunde inte tas bort. Försök igen.");
}

export async function sendCustomerComplaint(category: "complaint" | "suggestion" | "praise" | "other", details: string, orderNumber?: number) {
  const token = sessionToken();
  if (!token) throw new Error("Logga in för att skicka din feedback.");
  const response = await fetch(`${api}/my/complaints`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ category, details, ...(orderNumber ? { orderNumber } : {}) }),
  });
  if (!response.ok) throw new Error(response.status === 400 ? "Kontrollera uppgifterna och försök igen." : "Din feedback kunde inte skickas. Försök igen.");
  return (await response.json() as { complaint: { id: string } }).complaint;
}

export async function signOut() {
  if (import.meta.env.DEV && isCustomerPreview()) { sessionStorage.removeItem(previewKey); return; }
  const token = sessionToken();
  clearSession();
  if (token) await fetch(`${api}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined);
}

