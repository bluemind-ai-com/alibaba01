import { customerRequest } from "./customerAuth";

export type Conversation = {
  id: string;
  channel: "restaurant" | "driver";
  mock_order_id: string | null;
  operational_order_id: string | null;
  order_number: number;
  order_status: string;
  driver_name?: string | null;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
};
export type Message = {
  id: number;
  sender_account_id: number;
  sender_role: "customer" | "staff" | "manager" | "driver";
  client_message_id: string;
  body: string;
  created_at: string;
  delivered_at: string | null;
  read_at: string | null;
};

const eventName = "alibaba:messages-updated";
export const onMessagesUpdated = (listener: EventListener) => {
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
};
export async function messagingRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await customerRequest(`/messages${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Meddelandet kunde inte hämtas. Försök igen.");
  return response.json() as Promise<T>;
}
export function connectCustomerMessages() {
  let closed = false;
  let socket: WebSocket | null = null;
  let retry: number | undefined;
  const changed = (detail?: { type: string; conversationId?: string }) => window.dispatchEvent(new CustomEvent(eventName, { detail }));
  const connect = async () => {
    if (closed) return;
    try {
      const { ticket } = await messagingRequest<{ ticket: string }>("/socket-ticket", "POST", {});
      if (closed) return;
      socket = new WebSocket("wss://alibaba-backend-p1zo.onrender.com/api/v1/messages/socket", `alibaba-msg-${ticket}`);
      socket.onmessage = event => {
        try { const data = JSON.parse(event.data) as { type: string; conversationId?: string }; if (data.type !== "connected") changed(data); }
        catch { /* Invalid events are ignored; REST remains authoritative. */ }
      };
      socket.onopen = changed;
      socket.onclose = () => { if (!closed) retry = window.setTimeout(connect, 3000); };
    } catch { if (!closed) retry = window.setTimeout(connect, 5000); }
  };
  void connect();
  const interval = window.setInterval(changed, 10_000);
  const visible = () => { if (document.visibilityState === "visible") changed(); };
  document.addEventListener("visibilitychange", visible);
  return () => { closed = true; window.clearTimeout(retry); window.clearInterval(interval); document.removeEventListener("visibilitychange", visible); socket?.close(); };
}
