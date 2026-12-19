import { Check } from "lucide-react";
import { formatDemoPrice } from "./menuData";
import { paymentLabels } from "./orderModel";
import { readSimulation } from "./paymentSimulation";
import { DemoLink } from "./navigation";

export function MockOrderConfirmation() {
  const receipt = readSimulation();
  return <section className="demo-ordering demo-checkout" aria-labelledby="mock-order-heading">
    {receipt ? <>
      <Check size={42} aria-hidden="true" />
      <h1 id="mock-order-heading">Testbetalning genomförd</h1>
      <p>{receipt.linked ? "Testläge · Beställningen har sparats för test i Alibaba Orders. Ingen riktig betalning har gjorts." : "Lokal förhandsvisning · Ingen riktig betalning eller beställning har gjorts. Detta kvitto sparas inte."}</p>
      <dl className="payment-demo-meta">
        <div><dt>Testnummer</dt><dd>{receipt.reference}</dd></div>
        <div><dt>Betalsätt</dt><dd>{paymentLabels[receipt.method]}</dd></div>
        <div><dt>Beställningstyp</dt><dd>{receipt.orderType === "takeaway" ? "Hämta själv" : receipt.orderType === "delivery" ? "Hemleverans" : "Äta på plats"}</dd></div>
        <div><dt>Totalt (demo)</dt><dd>{formatDemoPrice(receipt.totalOre)}</dd></div>
      </dl>
      <ul className="demo-order-lines">{receipt.lines.map(line => <li key={`${line.productKey}:${JSON.stringify(line.selections)}`}><span>{line.quantity} × {line.name}{line.options.length ? ` · ${line.options.join(", ")}` : ""}</span><strong>{formatDemoPrice(line.unitPriceOre * line.quantity)}</strong></li>)}</ul>
      <DemoLink className="demo-primary" href="/cart">Till varukorgen</DemoLink>
    </> : <>
      <h1 id="mock-order-heading">Ingen testbetalning finns</h1>
      <p>Starta en ny simulering från Kassan.</p>
      <DemoLink className="demo-primary" href="/demo/payment-simulation">Till testkassan</DemoLink>
    </>}
  </section>;
}
