import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { formatDemoPrice } from "./menuData";
import { paymentLabels } from "./orderModel";
import { mockOrders, type MockOrder } from "./mockPaymentService";
import { DemoLink } from "./navigation";

export function MockOrderConfirmation({ reference }: { reference: string }) {
  const [order, setOrder] = useState<MockOrder | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "error">("loading");
  useEffect(() => {
    let active = true;
    mockOrders().then(orders => {
      if (!active) return;
      const found = orders.find(item => item.reference === reference) ?? null;
      setOrder(found);
      setState(found ? "loading" : "missing");
    }).catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [reference]);
  return <section className="demo-ordering demo-checkout" aria-labelledby="mock-order-heading">
    {order ? <>
      <Check size={42} aria-hidden="true" />
      <h1 id="mock-order-heading">Testbeställning bekräftad</h1>
      <p>Testläge · Ingen riktig betalning har gjorts och ingen beställning har skickats till restaurangen.</p>
      <dl className="payment-demo-meta">
        <div><dt>Testnummer</dt><dd>{order.reference}</dd></div>
        <div><dt>Betalsätt</dt><dd>{paymentLabels[order.payment_method]}</dd></div>
        <div><dt>Beställningstyp</dt><dd>{order.fulfilment === "pickup" ? "Hämta själv" : "Äta på plats"}</dd></div>
        <div><dt>Totalt (demo)</dt><dd>{formatDemoPrice(order.total_ore)}</dd></div>
      </dl>
      <ul className="demo-order-lines">{order.lines.map(line => <li key={`${line.productKey}:${JSON.stringify(line.selections)}`}><span>{line.quantity} × {line.name}{line.options.length ? ` · ${line.options.join(", ")}` : ""}</span><strong>{formatDemoPrice(line.unitPriceOre * line.quantity)}</strong></li>)}</ul>
      <DemoLink className="demo-primary" href="/account/orders">Visa testhistorik</DemoLink>
    </> : <>
      <h1 id="mock-order-heading">Testbeställning</h1>
      <p>{state === "loading" ? "Hämtar testbeställningen…" : state === "error" ? "Testbeställningen kunde inte hämtas. Försök igen senare." : "Testbeställningen kunde inte hittas."}</p>
    </>}
  </section>;
}
