import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { customerRequest } from "../customerAuth";
import { displayOrderNumber } from "../orderNumber";
import { DemoLink } from "./navigation";
import "./testOrderTracking.css";

type TestOrder = {
  reference: string;
  order_number?: number | string;
  status: "new" | "preparing" | "ready" | "picked" | "en_route" | "delivered";
  fulfilment: "dine_in" | "pickup" | "delivery";
  preparation_minutes: number | null;
  preparation_ends_at: string | null;
};

function statusText(order: TestOrder) {
  if (order.status === "new") return "Väntar på bekräftelse";
  if (order.status === "preparing") return "Din beställning tillagas";
  if (order.status === "delivered") return "Din beställning har levererats";
  if (order.status === "en_route") return "Din mat är på väg";
  if (order.status === "picked") return "Din beställning har hämtats av föraren";
  if (order.fulfilment === "delivery") return "Din beställning är klar för leverans";
  return order.fulfilment === "pickup" ? "Din beställning är klar för upphämtning" : "Din beställning är klar i restaurangen";
}

export function TestOrderTracking({ reference }: { reference: string }) {
  const [order, setOrder] = useState<TestOrder | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [announcement, setAnnouncement] = useState("");
  const previousStatus = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    let inFlight = false;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await customerRequest("/my/mock-orders");
        if (!response.ok) throw new Error("Unavailable");
        const result = await response.json() as { orders: TestOrder[] };
        const next = result.orders.find(item => item.reference === reference) ?? null;
        if (active) {
          if (next && previousStatus.current && next.status !== previousStatus.current) setAnnouncement(statusText(next));
          previousStatus.current = next?.status ?? null;
          setOrder(next);
          setError(false);
        }
      } catch { if (active) setError(true); }
      finally { inFlight = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 2000);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; window.clearInterval(timer); window.clearInterval(clock); };
  }, [reference]);

  const duration = order?.preparation_minutes && Number.isFinite(order.preparation_minutes) ? order.preparation_minutes * 60 : 0;
  const end = order?.preparation_ends_at ? Date.parse(order.preparation_ends_at) : NaN;
  const remaining = duration > 0 && Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 1000)) : null;
  const fraction = remaining === null ? 0 : Math.min(1, remaining / duration);
  const preparing = order?.status === "preparing";

  return <section className="demo-ordering test-order-tracking" aria-labelledby="test-order-heading">
    <h1 id="test-order-heading">Följ din beställning</h1>
    <span className="test-order-mode">Testläge</span>
    {order ? <>
      <div className="test-order-overview">
        <div className="test-order-summary">
          <p className="test-order-reference" aria-label={`Ordernummer ${displayOrderNumber(order.order_number, order.reference)}`}>{displayOrderNumber(order.order_number, order.reference)}</p>
          <div className="test-order-status" role="status" aria-live="polite">
            {order.status === "new" ? <LoaderCircle className="demo-spinner" size={22} aria-hidden="true" /> : null}
            <strong>{statusText(order)}</strong>
          </div>
        </div>
        {preparing && remaining !== null ? <div className="test-order-clock" role="timer" aria-label={`${Math.ceil(remaining / 60)} minuter kvar`}>
          <svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="68" /><circle cx="80" cy="80" r="68" style={{ strokeDasharray: `${2 * Math.PI * 68}`, strokeDashoffset: `${2 * Math.PI * 68 * (1 - fraction)}` }} /></svg>
          <span><strong>{Math.ceil(remaining / 60)}</strong><small>min kvar</small></span>
        </div> : null}
      </div>
      {preparing && remaining === null ? <p>Förberedelsetiden uppdateras. Försök igen om en stund.</p> : null}
      <div className="test-order-game"><strong>Alibaba Food Catch</strong><span>Kommer snart</span></div>
    </> : <p role="status">{error ? "Beställningen kunde inte hämtas. Försök igen senare." : "Hämtar beställningen…"}</p>}
    {announcement && <p className="test-order-announcement" role="alert" onClick={() => setAnnouncement("")}>{announcement}</p>}
    <DemoLink className="test-order-menu-link" href="/menu">Till menyn</DemoLink>
  </section>;
}
