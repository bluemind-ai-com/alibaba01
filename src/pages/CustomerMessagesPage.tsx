import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { Conversation, Message, messagingRequest, onMessagesUpdated } from "../customerMessaging";
import { navigate } from "../navigation";
import { disableMessagePush, enableMessagePush, messagePushStatus } from "../messagePush";
import "../styles/customerMessages.css";

const title = (conversation: Conversation) => conversation.channel === "driver" ? conversation.driver_name || "Förare" : "Alibaba Restaurang";
const time = (value: string) => new Date(value).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });

export function CustomerMessagesPage({ conversationId }: { conversationId?: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [closed, setClosed] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<"unsupported" | "enabled" | "disabled">("unsupported");
  const [failedMessage, setFailedMessage] = useState<{ body: string; id: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const refresh = async () => {
    try {
      const result = await messagingRequest<{ conversations: Conversation[] }>("/conversations");
      setConversations(result.conversations);
      if (conversationId) {
        const detail = await messagingRequest<{ messages: Message[]; conversation: { closed: boolean } }>(`/conversations/${conversationId}`);
        setClosed(detail.conversation.closed);
        setSelected(result.conversations.find(item => item.id === conversationId) ?? null);
        setMessages(detail.messages);
        const last = detail.messages[detail.messages.length - 1];
        if (last && last.sender_role !== "customer") {
          await messagingRequest(`/conversations/${conversationId}/delivered`, "POST", { messageId: last.id });
          if (document.visibilityState === "visible") await messagingRequest(`/conversations/${conversationId}/read`, "POST", { messageId: last.id });
        }
      }
      setError("");
    } catch { setError("Meddelanden kunde inte hämtas. Försök igen."); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    void refresh();
    return onMessagesUpdated(() => { void refresh(); });
  }, [conversationId]);
  useEffect(() => { void messagePushStatus().then(setPushStatus).catch(() => undefined); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  const send = async () => {
    const body = draft.trim();
    if (!conversationId || !body || pendingId) return;
    const id = failedMessage?.body === body ? failedMessage.id : crypto.randomUUID();
    setPendingId(id);
    try {
      await messagingRequest(`/conversations/${conversationId}/messages`, "POST", { clientMessageId: id, body });
      setDraft("");
      setFailedMessage(null);
      setError("");
      await refresh();
    } catch { setFailedMessage({ body, id }); setError("Kunde inte skickas. Försök igen."); }
    finally { setPendingId(null); }
  };
  if (!conversationId) return <section className="customer-tab-page customer-messages-page">
    <div className="customer-messages-heading"><h1>Meddelanden</h1>{pushStatus !== "unsupported" ? <button type="button" onClick={async () => {
      try { if (pushStatus === "enabled") await disableMessagePush(); else await enableMessagePush(); setPushStatus(pushStatus === "enabled" ? "disabled" : "enabled"); setError(""); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "Aviseringar kunde inte ändras."); }
    }}>{pushStatus === "enabled" ? "Stäng av aviseringar" : "Aktivera aviseringar"}</button> : null}</div>
    {error ? <p role="alert">{error}<button type="button" onClick={() => void refresh()}>Försök igen</button></p> : null}
    {loading ? <div className="customer-tab-empty" role="status">Hämtar meddelanden…</div> : conversations.length ? <ul className="message-conversation-list">{conversations.map(item => <li key={item.id}><a href={`/messages/${item.id}`}>
      <span className="message-avatar"><MessageCircle size={23} /></span><span className="message-summary"><strong>{title(item)}</strong><small>Beställning #{String(item.order_number).padStart(2, "0")}</small><span>{item.last_message ?? "Öppna konversationen"}</span></span>
      <span className="message-meta">{item.last_message_at ? time(item.last_message_at) : ""}{item.unread_count > 0 ? <b>{item.unread_count}</b> : null}</span>
    </a></li>)}</ul> : !error ? <div className="customer-tab-empty">Du har inga meddelanden ännu.</div> : null}
  </section>;
  return <section className="customer-tab-page customer-messages-page customer-chat-page">
    <header className="customer-chat-header"><button type="button" onClick={() => navigate("/messages")} aria-label="Tillbaka"><ArrowLeft size={22} /></button><div><h1>{selected ? title(selected) : "Meddelanden"}</h1>{selected ? <small>Beställning #{String(selected.order_number).padStart(2, "0")} · {selected.order_status}</small> : null}</div></header>
    {error ? <p role="alert">{error}</p> : null}
    <div className="customer-chat-history" aria-live="polite">{messages.map(message => <div key={message.id} className={`customer-chat-bubble ${message.sender_role === "customer" ? "mine" : "theirs"}`}><p>{message.body}</p><small>{time(message.created_at)} · {message.sender_role === "customer" ? message.read_at ? "Läst" : message.delivered_at ? "Levererat" : "Skickat" : "Mottaget"}</small></div>)}<div ref={endRef} /></div>
    {!closed ? <form className="customer-chat-compose" onSubmit={event => { event.preventDefault(); void send(); }}><input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Skriv ett meddelande…" maxLength={2000} aria-label="Skriv ett meddelande" /><button type="submit" disabled={!draft.trim() || Boolean(pendingId)} aria-label="Skicka"><Send size={21} /></button></form> : null}
  </section>;
}
