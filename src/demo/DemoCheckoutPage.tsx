import { useCallback, useEffect, useRef, useState } from "react";
import { Wallet } from "lucide-react";
import { useDemoCart } from "./DemoCartContext";
import { demoProducts } from "./menuData";
import { DemoLink, getOrderType, withOrderType } from "./navigation";
import { paymentLabels, receiptLines, type OrderType, type PaymentMethod } from "./orderModel";
import { OrderLines } from "./DemoUi";
import { DeliveryAddressSection } from "./delivery/DeliveryAddressSection";
import type { DeliveryAddress } from "./delivery/addressModel";
import { CardPaymentPreview } from "./CardPaymentPreview";
import { useNavigationDraft } from "../hooks/useNavigationDraft";
import { replacePageUrl } from "../navigation";
import { navigate } from "./navigation";
import { saveSimulation, type SimulatedMethod } from "./paymentSimulation";
import { createTestOrder, testOrderAccess } from "./testOrderService";

const methods: SimulatedMethod[] = ["swish", "apple", "google", "visa", "mastercard"];
const paymentMarks: Record<PaymentMethod, string[]> = {
  swish: ["swish"], apple: ["apple-pay"], google: ["google-pay"], card: ["visa", "mastercard"], visa: ["visa"], mastercard: ["mastercard"],
};
export function DemoCheckoutPage({ simulationOnly = false }: { simulationOnly?: boolean }) {
  const cart = useDemoCart()!;
  const displayLines = simulationOnly && !cart.count ? [{ productKey: "demo:offers:shawarma-menu", selections: {}, quantity: 1 }] : cart.lines;
  const pricedLines = receiptLines(displayLines, demoProducts);
  const totalLabel = simulationOnly && !cart.count ? `${(pricedLines.reduce((sum, line) => sum + line.quantity * line.unitPriceOre, 0) / 100).toLocaleString("sv-SE")} kr` : cart.totalLabel;
  const [orderType, setOrderType] = useNavigationDraft<OrderType | "delivery" | null>("checkout:orderType", getOrderType);
  const [method, setMethod] = useState<SimulatedMethod | null>(null);
  const [access, setAccess] = useState<"checking" | "linked" | "local">("checking");
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddress | null>(null);
  const onAddressChange = useCallback((address: DeliveryAddress | null) => setDeliveryAddress(address), []);
  const [paymentError, setPaymentError] = useState("");
  const [processing, setProcessing] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    if (!simulationOnly) return;
    let active = true;
    testOrderAccess().then(allowed => { if (active) setAccess(allowed ? "linked" : "local"); }).catch(() => { if (active) setAccess("local"); });
    return () => { active = false; };
  }, [simulationOnly]);
  async function completeSimulation() {
    if (inFlight.current || !simulationOnly || access === "checking" || !method || !orderType || !cart.ready || cart.verifying || !displayLines.length) return;
    if (orderType === "delivery" && !deliveryAddress) { setPaymentError("Bekräfta en leveransadress för att fortsätta."); return; }
    if (access === "linked" && (!cart.count || cart.syncError)) { setPaymentError("Lägg till produkter i varukorgen och försök igen."); return; }
    inFlight.current = true;
    setProcessing(true);
    setPaymentError("");
    try {
      const lines = receiptLines(displayLines, demoProducts);
      if (lines.length !== displayLines.length) throw new Error("Varukorgen behöver uppdateras innan du fortsätter.");
      await new Promise(resolve => setTimeout(resolve, 800));
      let reference = `TEST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      if (access === "linked") {
        const signature = JSON.stringify([method, orderType, displayLines, deliveryAddress]);
        if (attempt.current?.signature !== signature) attempt.current = { signature, id: crypto.randomUUID() };
        const order = await createTestOrder({ requestId: attempt.current.id, method, orderType, lines: displayLines,
          delivery: deliveryAddress ? { address: `${deliveryAddress.street}, ${deliveryAddress.postalCode} ${deliveryAddress.city}`, instructions: [deliveryAddress.apartment, deliveryAddress.floor].filter(Boolean).join(", ") } : undefined });
        reference = order.reference;
        cart.consume(displayLines);
      }
      saveSimulation({ reference, method, orderType, lines, totalOre: lines.reduce((sum, line) => sum + line.quantity * line.unitPriceOre, 0), linked: access === "linked" });
      navigate("/demo/payment-simulation/confirmation");
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Testbetalningen kunde inte slutföras. Försök igen.");
    } finally { inFlight.current = false; setProcessing(false); }
  }
  if (!cart.count && !simulationOnly) return <section className="demo-ordering"><h1>Din varukorg är tom</h1><DemoLink className="demo-primary" href={withOrderType("/menu")}>Gå till menyn</DemoLink></section>;

  return <section className="demo-ordering demo-checkout" aria-labelledby="checkout-heading">
    <h1 id="checkout-heading" tabIndex={-1}>Kassan</h1>
    <div className="demo-checkout-grid">
      <section className="demo-summary-panel">
        <h2>Din beställning</h2>
        <OrderLines lines={pricedLines} />
        <div className="demo-total"><span>Delsumma</span><strong>{totalLabel}</strong></div>
        <div className="demo-total"><span>Totalt</span><strong>{totalLabel}</strong></div>
        <fieldset className="demo-option-group">
          <legend>Beställningstyp</legend>
          {(["dine-in", "takeaway"] as const).map(type => <label className="demo-option" key={type}><input type="radio" name="order-type" checked={orderType === type} onChange={() => {
            setOrderType(type);
            try { sessionStorage.setItem("alibaba.orderType", type); } catch { /* URL also retains the selection. */ }
            const url = new URL(window.location.href); url.searchParams.set("orderType", type); replacePageUrl(url);
          }} /><span>{type === "dine-in" ? "Äta på plats" : "Hämta själv"}</span></label>)}
          <label className="demo-option">
            <input type="radio" name="order-type" checked={orderType === "delivery"} onChange={() => {
              setOrderType("delivery");
              // A reload must not silently turn an unfinished delivery into pickup.
              try { sessionStorage.removeItem("alibaba.orderType"); } catch { /* Delivery still remains blocked in memory. */ }
              const url = new URL(window.location.href); url.searchParams.delete("orderType"); replacePageUrl(url);
            }} aria-describedby={orderType === "delivery" ? "delivery-unavailable" : undefined} />
            <span>Hemleverans</span>
          </label>
          <DeliveryAddressSection active={orderType === "delivery"} testMode={simulationOnly} onAddressChange={onAddressChange} />
        </fieldset>
      </section>
      <section className="demo-payment-section">
        <fieldset className="demo-option-group">
          <legend>Välj betalsätt</legend>
          {methods.map(value => <label className="demo-option demo-payment-option" key={value}>
            <input type="radio" name="payment-method" value={value} checked={method === value} onChange={() => setMethod(value)} />
            <span>{paymentLabels[value]}</span>
            <span className="checkout-payment-marks" aria-hidden="true">
              {paymentMarks[value].map(mark => <img key={mark} className={`checkout-payment-mark checkout-payment-mark--${mark}`} src={`/assets/payments/${mark}.${mark === "mastercard" ? "png" : "svg"}`} alt="" />)}
            </span>
          </label>)}
        </fieldset>
        {method === "visa" || method === "mastercard" ? <CardPaymentPreview brand={method} /> : method ? <section className="checkout-card-preview" aria-label={`${paymentLabels[method]} i testläge`}><h2>{paymentLabels[method]} · Testläge</h2><p className="demo-muted">Ingen betalningsapp öppnas och inga pengar dras.</p></section> : null}
        {simulationOnly ? <p className="demo-muted checkout-demo-status">{access === "checking" ? "Kontrollerar testläget…" : access === "linked" ? "Testläge · Beställningen sparas separat och visas i Orders. Ingen riktig betalning görs." : "Lokal förhandsvisning · Ingen beställning skickas och varukorgen ändras inte."}</p> : <p className="demo-muted checkout-demo-status">Beställning och betalning är inte tillgängliga just nu. <DemoLink href="/demo/payment-simulation">Testa betalflödet</DemoLink></p>}
        {paymentError ? <p className="demo-muted checkout-demo-status" role="alert">{paymentError}</p> : null}
        <button className="demo-primary" type="button" disabled={!simulationOnly || access === "checking" || processing || cart.verifying || (access === "linked" && (cart.syncError || !cart.count)) || !method || !orderType || (orderType === "delivery" && !deliveryAddress)} onClick={completeSimulation}>
          <Wallet size={19} />{processing ? "Behandlar testbetalning…" : "Slutför beställning"}
        </button>
      </section>
    </div>
  </section>;
}
