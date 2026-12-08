import { useState } from "react";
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

const methods = Object.keys(paymentLabels) as PaymentMethod[];
const paymentMarks: Record<PaymentMethod, string[]> = {
  swish: ["swish"], apple: ["apple-pay"], google: ["google-pay"], card: ["visa", "mastercard"],
};
export function DemoCheckoutPage() {
  const cart = useDemoCart()!;
  const [orderType, setOrderType] = useNavigationDraft<OrderType | "delivery" | null>("checkout:orderType", getOrderType);
  const [method, setMethod] = useNavigationDraft<PaymentMethod | null>("checkout:paymentMethod", null);
  const [unavailable, setUnavailable] = useState(false);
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
        {method === "card" ? <CardPaymentPreview /> : null}
        {unavailable ? <p className="demo-muted checkout-demo-status" role="status">Beställning och betalning är inte tillgängliga just nu. Ingen beställning har skickats.</p> : null}
        <button className="demo-primary" type="button" disabled={!method || !orderType || orderType === "delivery"} onClick={() => setUnavailable(true)}>
          <Wallet size={19} />Slutför beställning
        </button>
      </section>
    </div>
  </section>;
}
