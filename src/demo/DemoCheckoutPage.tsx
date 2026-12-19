import { useEffect, useRef, useState } from "react";
import { Wallet } from "lucide-react";
import { useDemoCart } from "./DemoCartContext";
import { demoProducts } from "./menuData";
import { DemoLink, getOrderType, withOrderType } from "./navigation";
import { paymentLabels, receiptLines, type OrderType, type PaymentMethod } from "./orderModel";
import { OrderLines } from "./DemoUi";
import { DeliveryAddressSection } from "./delivery/DeliveryAddressSection";
import { CardPaymentPreview } from "./CardPaymentPreview";
import { useNavigationDraft } from "../hooks/useNavigationDraft";
import { replacePageUrl } from "../navigation";
import { navigate } from "./navigation";
import { mockPaymentAccess, submitMockPayment, type MockMethod } from "./mockPaymentService";

const methods: MockMethod[] = ["swish", "apple", "google", "visa", "mastercard"];
const paymentMarks: Record<PaymentMethod, string[]> = {
  swish: ["swish"], apple: ["apple-pay"], google: ["google-pay"], card: ["visa", "mastercard"], visa: ["visa"], mastercard: ["mastercard"],
};
export function DemoCheckoutPage() {
  const cart = useDemoCart()!;
  const [orderType, setOrderType] = useNavigationDraft<OrderType | "delivery" | null>("checkout:orderType", getOrderType);
  const [method, setMethod] = useNavigationDraft<PaymentMethod | null>("checkout:paymentMethod", null);
  const [access, setAccess] = useState<"checking" | "allowed" | "denied" | "error">("checking");
  const [paymentError, setPaymentError] = useState("");
  const [processing, setProcessing] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    let active = true;
    mockPaymentAccess().then(allowed => { if (active) setAccess(allowed ? "allowed" : "denied"); }).catch(() => { if (active) setAccess("error"); });
    return () => { active = false; };
  }, []);
  async function completeMockPayment() {
    if (inFlight.current || access !== "allowed" || !method || method === "card" || !orderType || orderType === "delivery" || !cart.ready || cart.verifying || cart.syncError || !cart.lines.length) return;
    inFlight.current = true;
    setProcessing(true);
    setPaymentError("");
    const lines = structuredClone(cart.lines);
    const signature = JSON.stringify([method, orderType, lines]);
    if (attempt.current?.signature !== signature) attempt.current = { signature, id: crypto.randomUUID() };
    try {
      const order = await submitMockPayment({ requestId: attempt.current.id, method, orderType, lines });
      await new Promise(resolve => setTimeout(resolve, 650));
      cart.consume(lines);
      navigate(`/demo/mock-order/${encodeURIComponent(order.reference)}`);
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Testbetalningen kunde inte slutföras. Försök igen.");
    } finally { inFlight.current = false; setProcessing(false); }
  }
  if (!cart.count) return <section className="demo-ordering"><h1>Din varukorg är tom</h1><DemoLink className="demo-primary" href={withOrderType("/menu")}>Gå till menyn</DemoLink></section>;

  return <section className="demo-ordering demo-checkout" aria-labelledby="checkout-heading">
    <h1 id="checkout-heading" tabIndex={-1}>Kassan</h1>
    <div className="demo-checkout-grid">
      <section className="demo-summary-panel">
        <h2>Din beställning</h2>
        <OrderLines lines={receiptLines(cart.lines, demoProducts)} />
        <div className="demo-total"><span>Delsumma</span><strong>{cart.totalLabel}</strong></div>
        <div className="demo-total"><span>Totalt</span><strong>{cart.totalLabel}</strong></div>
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
          <DeliveryAddressSection active={orderType === "delivery"} />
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
        {access === "allowed" ? <p className="demo-muted checkout-demo-status">Testläge · Ingen riktig betalning eller beställning skickas.</p> : null}
        {access === "denied" ? <p className="demo-muted checkout-demo-status" role="status">Beställning och betalning är inte tillgängliga för detta konto.</p> : null}
        {access === "error" ? <p className="demo-muted checkout-demo-status" role="alert">Testläget kunde inte kontrolleras. Uppdatera sidan och försök igen.</p> : null}
        {paymentError ? <p className="demo-muted checkout-demo-status" role="alert">{paymentError}</p> : null}
        <button className="demo-primary" type="button" disabled={access !== "allowed" || processing || cart.verifying || cart.syncError || !method || !orderType || orderType === "delivery"} onClick={completeMockPayment}>
          <Wallet size={19} />{processing ? "Behandlar testbetalning…" : "Slutför beställning"}
        </button>
      </section>
    </div>
  </section>;
}
