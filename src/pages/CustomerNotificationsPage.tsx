import { useEffect, useState } from "react";
import { customerRequest } from "../customerAuth";
import { displayOrderNumber } from "../orderNumber";

type TestEvent = { id: number; status: string; created_at: string; reference: string; order_number?: number | string; fulfilment: string };

function eventText(event: TestEvent) {
  if (event.status === "preparing") return "Din beställning har bekräftats och tillagas.";
  if (event.status === "ready") return event.fulfilment === "delivery" ? "Din beställning är klar för leverans." : "Din beställning är klar.";
  if (event.status === "picked") return "Föraren har hämtat din beställning.";
  if (event.status === "en_route") return "Din mat är på väg.";
  return "Din beställning har levererats.";
}

export function CustomerNotificationsPage() {
  const [events, setEvents] = useState<TestEvent[]>([]);
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await customerRequest("/my/mock-order-events");
        if (!response.ok) { if (active) setAvailable(false); return; }
        const result = await response.json() as { events: TestEvent[] };
        if (active) { setEvents(result.events); setAvailable(true); }
      } catch { if (active) setAvailable(false); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return <section className="customer-tab-page customer-notifications-page">
    <h1>Aviseringar</h1>
    {available && events.length ? <ul className="account-order-list">{events.map(event => <li key={event.id}>
      <a href={`/demo/order/${encodeURIComponent(event.reference)}`}>{displayOrderNumber(event.order_number, event.reference)} · {eventText(event)}</a>
      <span>{new Date(event.created_at).toLocaleString("sv-SE")}</span>
    </li>)}</ul> : <div className="customer-tab-empty" role="status">{available === null ? "Hämtar aviseringar…" : available ? "Inga aviseringar" : "Aviseringar är inte tillgängliga ännu."}</div>}
  </section>;
}
