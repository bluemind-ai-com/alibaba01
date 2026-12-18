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

type Session = { token: string; user: { role: string; email: string } };

async function authenticate(path: string, body: object) {
  const response = await fetch(`${api}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(path === "/auth/login" ? loginError : "Kontot kunde inte skapas. Kontrollera uppgifterna och f\u00f6rs\u00f6k igen.");
  const result = await response.json() as Session;
  if (result.user.role !== "customer") {
    await fetch(`${api}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${result.token}` } }).catch(() => undefined);
    throw new Error(loginError);
  }
  sessionStorage.setItem(key, result.token);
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
  const result = await response.json() as Session;
  if (result.user.role !== "customer") throw new Error("Google-inloggningen misslyckades. Försök igen.");
  sessionStorage.setItem(key, result.token);
  return result.user;
}

export async function currentCustomer() {
  if (import.meta.env.DEV && isCustomerPreview()) return { email: "preview@alibaba.invalid", display_name: "Mohamed", phone: null };
  const token = sessionStorage.getItem(key);
  if (!token) return null;
  try {
    const response = await fetch(`${api}/my/profile`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) { sessionStorage.removeItem(key); return null; }
    const result = await response.json() as { profile: { email: string; display_name: string } };
    return result.profile;
  } catch { return null; }
}

export async function customerOrders() {
  if (import.meta.env.DEV && isCustomerPreview()) return [];
  const token = sessionStorage.getItem(key);
  if (!token) return [];
  const response = await fetch(`${api}/my/orders`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("Best\u00e4llningar kunde inte h\u00e4mtas.");
  return (await response.json() as { orders: unknown[] }).orders;
}

export async function signOut() {
  if (import.meta.env.DEV && isCustomerPreview()) { sessionStorage.removeItem(previewKey); return; }
  const token = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  if (token) await fetch(`${api}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined);
}

