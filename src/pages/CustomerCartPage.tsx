import { Minus, Plus, Trash2 } from "lucide-react";
import { ProductImage } from "../components/ProductImage";
import { TakeawayBagIcon } from "../components/TakeawayBagIcon";
import { useDemoCart } from "../demo/DemoCartContext";
import { useDemoFlow } from "../demo/DemoFlowContext";

export function CustomerCartPage() {
  const cart = useDemoCart();
  const flow = useDemoFlow();
  const items = cart?.items ?? [];
  const empty = Boolean(cart?.ready && !cart.syncError && items.length === 0);

  return <section className={`customer-tab-page customer-cart-page${empty ? " customer-cart-page-empty" : ""}`}>
    {!empty && <h1>Varukorg</h1>}
    {!cart?.ready && !cart?.syncError ? <div className="customer-cart-loading" role="status" aria-label="Hämtar din varukorg"><span /><span /></div> : null}
    {cart?.syncError ? <div role="alert"><p>Varukorgen kunde inte uppdateras. Kontrollera anslutningen och försök igen.</p><button className="account-primary" type="button" onClick={cart.refresh}>Försök igen</button></div> : null}
    {empty ? <div className="customer-cart-empty">
      <TakeawayBagIcon size={88} />
      <p>Din varukorg är tom.</p>
      <a href="/menu">Till menyn</a>
    </div> : cart?.ready && (!cart.syncError || items.length > 0) ? <>
      <ul className="customer-cart-items" aria-label="Varor i varukorgen">
        {items.map(item => <li key={item.id}>
          <ProductImage src={item.imageUrl} className="product-image" />
          <div className="customer-cart-copy">
            <strong>{item.name}</strong>
            {item.options.length ? <span>{item.options.join(", ")}</span> : null}
            <span>{item.unitPriceLabel} / st</span>
            <div className="customer-cart-controls" role="group" aria-label={`Antal ${item.name}`}>
              <div className="customer-cart-quantity">
                <button type="button" aria-label={`Minska antal ${item.name}`} disabled={item.quantity <= 1} onClick={() => cart?.changeQuantity(item.id, item.quantity - 1)}><Minus size={18} /></button>
                <output aria-label="Antal">{item.quantity}</output>
                <button type="button" aria-label={`Öka antal ${item.name}`} disabled={item.quantity >= 20} onClick={() => cart?.changeQuantity(item.id, item.quantity + 1)}><Plus size={18} /></button>
              </div>
              <button type="button" className="customer-cart-remove" aria-label={`Ta bort ${item.name}`} onClick={() => cart?.remove(item.id)}><Trash2 size={18} /></button>
            </div>
          </div>
          <strong className="customer-cart-price">{item.lineTotalLabel}</strong>
        </li>)}
      </ul>
      <div className="customer-cart-total"><span>Delsumma</span><strong>{cart?.totalLabel}</strong></div>
      <div className="customer-cart-total"><span>Totalt</span><strong>{cart?.totalLabel}</strong></div>
      {flow ? <div className="customer-cart-checkout"><button type="button" disabled={cart.syncError || cart.verifying} onClick={flow.checkout}>Till kassan</button></div> : null}
    </> : null}
  </section>;
}
