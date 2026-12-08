import { DemoLink, withOrderType } from "./navigation";

export function OrderUnavailable() {
  return <section className="demo-ordering" aria-labelledby="order-unavailable-title">
    <h1 id="order-unavailable-title">Beställning är inte tillgänglig</h1>
    <p>Det går inte att slutföra en beställning eller betalning just nu.</p>
    <DemoLink className="demo-primary" href={withOrderType("/menu")}>Tillbaka till menyn</DemoLink>
  </section>;
}
