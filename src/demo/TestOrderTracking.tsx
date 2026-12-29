import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Circle, Gamepad2, MapPin, MessageCircle, X } from "lucide-react";
import { customerRequest } from "../customerAuth";
import { displayOrderNumber } from "../orderNumber";
import { DemoLink } from "./navigation";
import { FoodCatchGame } from "./FoodCatchGame";
import "./testOrderTracking.css";

type Order = {
  reference: string;
  order_number?: number | string;
  status: "new" | "preparing" | "ready" | "picked" | "en_route" | "delivered" | "cancelled";
  fulfilment: "dine_in" | "pickup" | "delivery";
  preparation_ends_at: string | null;
  lines?: { name?: string; quantity?: number; unitPriceOre?: number; options?: string[] }[];
  total_ore?: number;
  payment_method?: string;
  mock_payment_status?: string;
  delivery?: { address?: string } | null;
};

const stages = {
  delivery: ["Beställning mottagen", "Tillagas", "Klar för leverans", "På väg", "Levererad"],
  pickup: ["Beställning mottagen", "Tillagas", "Klar för avhämtning", "Uthämtad"],
  dine_in: ["Beställning mottagen", "Tillagas", "Klar för servering", "Serverad"],
};
const types = { delivery: "Hemleverans", pickup: "Hämta själv", dine_in: "Äta här" };
const payments: Record<string, string> = { swish: "Swish", apple: "Apple Pay", google: "Google Pay", visa: "Visa", mastercard: "Mastercard" };
const mapsUrl = "https://maps.app.goo.gl/zz8XnzbbCyZCgfGe7?g_st=it";
const money = (ore: number) => `${new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ore / 100)} kr`;

function stageIndex(order: Order) {
  if (order.status === "new") return 0;
  if (order.status === "preparing") return 1;
  if (order.status === "ready" || order.status === "picked") return 2;
  if (order.fulfilment === "delivery" && order.status === "en_route") return 3;
  if (order.fulfilment === "delivery" && order.status === "delivered") return 4;
  return -1;
}

function statusText(order: Order) {
  if (order.status === "cancelled") return "Beställningen har avbrutits";
  if (order.status === "new") return "Väntar på bekräftelse";
  if (order.status === "preparing") return "Din beställning tillagas";
  if (order.fulfilment === "delivery") {
    if (order.status === "delivered") return "Din beställning har levererats";
    if (order.status === "en_route") return "Din beställning är på väg";
    if (order.status === "picked") return "Föraren har hämtat din beställning";
    return "Din beställning är klar för leverans";
  }
  return order.fulfilment === "pickup" ? "Din beställning är klar för avhämtning!" : "Din beställning är klar för servering!";
}

export function TestOrderTracking({ reference }: { reference: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [announcement, setAnnouncement] = useState("");
  const [gameOpen, setGameOpen] = useState(false);
  const previousStatus = useRef<string | null>(null);
  const closeGame = useCallback(() => setGameOpen(false), []);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await customerRequest("/my/mock-orders");
        if (!response.ok) throw new Error("Unavailable");
        const result = await response.json() as { orders: Order[] };
        const next = result.orders.find(item => item.reference === reference) ?? null;
        if (active) {
          if (next && previousStatus.current && next.status !== previousStatus.current) setAnnouncement(statusText(next));
          previousStatus.current = next?.status ?? null;
          setOrder(next);
          setError(false);
          setLoaded(true);
        }
      } catch { if (active) setError(true); }
      finally { inFlight = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 2000);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; window.clearInterval(timer); window.clearInterval(clock); };
  }, [reference]);

  useEffect(() => {
    document.body.classList.toggle("tracking-game-open", gameOpen);
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setGameOpen(false); };
    if (gameOpen) window.addEventListener("keydown", close);
    return () => { document.body.classList.remove("tracking-game-open"); window.removeEventListener("keydown", close); };
  }, [gameOpen]);

  const end = order?.preparation_ends_at ? Date.parse(order.preparation_ends_at) : NaN;
  const remaining = order?.status === "preparing" && Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 60000)) : null;
  const index = order ? stageIndex(order) : -1;
  const number = order ? displayOrderNumber(order.order_number, order.reference) : "";

  return <section className="demo-ordering test-order-tracking" aria-labelledby="test-order-heading">
    <header className="test-order-heading"><h1 id="test-order-heading">Följ din beställning</h1><span>Testläge</span></header>
    {order ? <>
      <div className="test-order-identity"><div><small>Beställning</small><strong>{number}</strong></div><b>{types[order.fulfilment]}</b></div>
      <section className="test-order-block" aria-label="Beställningsstatus">
        <h2>{statusText(order)}</h2>
        {error && <p className="test-order-warning" role="alert">Anslutningen är avbruten. Senaste kända status visas.</p>}
        {index >= 0 && <ol className="test-order-progress">{stages[order.fulfilment].map((stage, step) => <li key={stage} className={step < index ? "is-complete" : step === index ? "is-current" : "is-upcoming"}><span className="test-order-step-icon" aria-hidden="true">{step < index ? <Check size={16} /> : <Circle size={12} fill={step === index ? "currentColor" : "none"} />}</span>{stage}</li>)}</ol>}
        {remaining !== null && <p className="test-order-time">Beräknad klartid: {remaining} min kvar</p>}
      </section>
      <section className="test-order-block" aria-label="Hämtning eller leverans">
        <h2>{order.fulfilment === "delivery" ? "Leverans" : order.fulfilment === "pickup" ? "Avhämtning" : "Äta här"}</h2>
        {order.fulfilment === "delivery" ? <><small>Leveransadress</small><p>{order.delivery?.address || "Adressen är inte tillgänglig."}</p><small>Leveransstatus</small><p>{statusText(order)}</p></> : order.fulfilment === "pickup" ? <><p><strong>Ali Baba Restaurang</strong><br />Stockholmsvägen 18, 602 17 Norrköping</p><a className="test-order-action" href={mapsUrl} target="_blank" rel="noreferrer"><MapPin size={18} /> Visa vägbeskrivning</a></> : <p>Visa ditt ordernummer {number} för personalen.</p>}
      </section>
      <section className="test-order-block" aria-label="Beställningsdetaljer"><h2>Din beställning</h2>
        {Array.isArray(order.lines) && order.lines.length ? <ul className="test-order-lines">{order.lines.map((line, i) => <li key={i}><div><strong>{line.quantity ?? 1} × {line.name || "Produkt"}</strong>{line.options?.length ? <small>{line.options.join(", ")}</small> : null}</div>{Number.isFinite(line.unitPriceOre) && Number.isFinite(line.quantity) ? <span>{money(line.unitPriceOre! * line.quantity!)}</span> : null}</li>)}</ul> : <p>Produktdetaljer är inte tillgängliga.</p>}
        {Number.isFinite(order.total_ore) && <div className="test-order-total"><strong>Totalt</strong><strong>{money(order.total_ore!)}</strong></div>}
      </section>
      <section className="test-order-block" aria-label="Betalning"><h2>Betalning</h2><p>{order.payment_method ? payments[order.payment_method] ?? "Betalsätt saknas" : "Betalsätt saknas"} · {order.mock_payment_status === "succeeded" ? "Testbetalning genomförd" : "Testbetalning ej bekräftad"}</p></section>
      <section className="test-order-block" aria-label="Kontakt"><h2>Behöver du hjälp?</h2><DemoLink className="test-order-action" href="/messages"><MessageCircle size={18} /> Meddelanden</DemoLink></section>
      <button className="test-order-game-card" type="button" onClick={() => setGameOpen(true)}><span className="test-order-game-image" aria-hidden="true" /><span><strong>Alibaba Food Catch</strong><small>Spela medan du väntar</small></span><Gamepad2 size={24} aria-hidden="true" /></button>
    </> : <p role="status">{error ? "Beställningen kunde inte hämtas. Försök igen senare." : loaded ? "Beställningen kunde inte hittas." : "Hämtar beställningen…"}</p>}
    {announcement && !gameOpen && <p className="test-order-announcement" role="alert" onClick={() => setAnnouncement("")}>{announcement}</p>}
    {gameOpen && createPortal(<div className="tracking-game-overlay" role="dialog" aria-modal="true" aria-label="Alibaba Food Catch"><button className="tracking-game-close" type="button" onClick={closeGame} aria-label="Stäng spelet"><X size={26} /></button><FoodCatchGame onFinished={closeGame} />{announcement && <p className="tracking-game-notice" role="alert">{announcement}</p>}</div>, document.body)}
  </section>;
}
