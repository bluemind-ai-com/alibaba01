import { useEffect, useState } from "react";
import { customerRequest } from "../customerAuth";
import { formatDemoPrice } from "./menuData";
import { DemoLink } from "./navigation";

type TestOrder = {
  reference: string;
  status: "new" | "preparing" | "ready";
  total_ore: number;
  created_at: string;
  fulfilment: "dine_in" | "pickup" | "delivery";
};

const statusLabels = { new: "Ny beställning", preparing: "Tillagas", ready: "Klar" };

export function TestOrderTracking({ reference }: { reference: string }) {
  const [order, setOrder] = useState<TestOrder | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await customerRequest("/my/mock-orders");
        if (!response.ok) throw new Error("Unavailable");
        const result = await response.json() as { orders: TestOrder[] };
        if (active) { setOrder(result.orders.find(item => item.reference === reference) ?? null); setError(false); }
      } catch { if (active) setError(true); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [reference]);

  return <section className="demo-ordering demo-checkout" aria-labelledby="test-order-heading">
    <h1 id="test-order-heading">Följ din beställning</h1>
    <p className="demo-muted">Testläge · Ingen riktig betalning har gjorts.</p>
    {order ? <dl className="payment-demo-meta">
      <div><dt>Ordernummer</dt><dd>{order.reference}</dd></div>
      <div><dt>Status</dt><dd>{statusLabels[order.status]}</dd></div>
      <div><dt>Beställningstyp</dt><dd>{order.fulfilment === "delivery" ? "Hemleverans" : order.fulfilment === "pickup" ? "Hämta själv" : "Äta på plats"}</dd></div>
      <div><dt>Totalt (demo)</dt><dd>{formatDemoPrice(order.total_ore)}</dd></div>
    </dl> : <p role="status">{error ? "Beställningen kunde inte hämtas. Försök igen senare." : "Hämtar beställningen…"}</p>}
    <DemoLink className="demo-primary" href="/menu">Till menyn</DemoLink>
  </section>;
}
