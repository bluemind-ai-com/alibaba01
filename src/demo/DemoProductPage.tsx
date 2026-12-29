import { Fragment, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Heart, Info, ShoppingBag } from "lucide-react";
import { useDemoCart } from "./DemoCartContext";
import { formatDemoPrice, getDemoProduct, type DemoProduct } from "./menuData";
import { unitPrice, validateSelections, type Selections } from "./orderModel";
import { ErrorPage } from "../components/ErrorPage";
import { Quantity } from "./DemoUi";
import { DEFAULT_PRODUCT_IMAGE, ProductImage } from "../components/ProductImage";
import { IngredientExclusions } from "./IngredientExclusions";
import { useAddToBagFeedback } from "../components/BagAnimation";
import { useNavigationDraft } from "../hooks/useNavigationDraft";
import { useFavorites } from "../favorites";

function ProductDetails({ product, onAdded, footerTarget }: { product: DemoProduct; onAdded?: (name: string) => void; footerTarget?: HTMLElement | null }) {
  const cart = useDemoCart()!;
  const [selections, setSelections] = useNavigationDraft<Selections>(`product:${product.key}:selections`, {});
  const [quantity, setQuantity] = useNavigationDraft(`product:${product.key}:quantity`, 1);
  const [imageIndex, setImageIndex] = useState(0);
  const [message, setMessage] = useState("");
  const feedback = useAddToBagFeedback();
  const favorites = useFavorites();
  const addButton = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const photos = [...new Set([product.imageUrl, ...product.images].filter((image): image is string => Boolean(image)))];
  const images = photos.length ? photos : [DEFAULT_PRODUCT_IMAGE];
  const total = unitPrice(product, selections) * quantity;
  const valid = validateSelections(product, selections);
  function select(group: string, key: string, multiple: boolean) {
    setMessage("");
    setSelections(current => ({ ...current, [group]: multiple ? current[group]?.includes(key) ? current[group].filter(value => value !== key) : [...(current[group] ?? []), key] : key ? [key] : [] }));
  }
  const exclusions = <IngredientExclusions config={product.ingredientExclusions} selected={selections.exclusions ?? []} onToggle={key => select("exclusions", key, true)} />;
  return <article className="demo-ordering demo-product-page">
    <div className="demo-product-gallery">
      <div className={`demo-large-image${images[imageIndex] === DEFAULT_PRODUCT_IMAGE ? " is-default-image" : ""}`} onTouchStart={event => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }} onTouchEnd={event => {
        const start = touchStart.current; const touch = event.changedTouches[0]; touchStart.current = null;
        if (!start || images.length < 2) return;
        const dx = touch.clientX - start.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(touch.clientY - start.y)) setImageIndex(index => (index + (dx < 0 ? 1 : -1) + images.length) % images.length);
      }}><ProductImage key={images[imageIndex] ?? product.key} src={images[imageIndex]} alt={product.name} /><button className="demo-favorite-button" type="button" aria-label={favorites.ids.includes(product.key) ? "Ta bort från favoriter" : "Lägg till i favoriter"} aria-pressed={favorites.ids.includes(product.key)} disabled={!favorites.ready} onClick={() => favorites.toggle(product.key)}><Heart size={25} fill={favorites.ids.includes(product.key) ? "currentColor" : "none"} aria-hidden="true" /></button></div>
      {images.length > 1 ? <div className="demo-thumbnails" aria-label="Produktbilder">{images.map((image, index) => <button type="button" key={image} aria-label={`Visa bild ${index + 1}`} aria-pressed={index === imageIndex} onClick={() => setImageIndex(index)}><ProductImage src={image} /></button>)}</div> : null}
    </div>
    <div className="demo-product-content">
      <h1 tabIndex={-1}>{product.name}</h1>
      <p className="demo-base-price">Från {formatDemoPrice(product.priceOre)}</p>
      {product.description && product.description !== "Ingredienser och topping ska bekräftas." ? <p>{product.description}</p> : null}
      {!onAdded ? <section className="demo-allergens" aria-label="Ingredienser och allergener">
        {product.allergenVerificationStatus === "verified" ? <><h2>Ingredienser</h2><p>{product.ingredients.join(", ")}</p><h2>Allergener</h2><p>{product.allergens.join(", ")}</p></> : <><h2>Ingredienser och allergener</h2><p><Info size={18} aria-hidden="true" /> Ingredienser och allergener är ännu inte bekräftade. Kontakta restaurangen vid allergi.</p></>}
        <p>Att ta bort en ingrediens garanterar inte allergenfri mat.</p>
      </section> : null}
      <form id="demo-product-sheet-form" onSubmit={event => {
        event.preventDefault();
        feedback.reset();
        if (!valid) { setMessage("Välj obligatoriska tillbehör innan du lägger till produkten."); return; }
        if (cart.add(product.key, selections, quantity)) { if (onAdded) onAdded(product.name); else { if (addButton.current) feedback.confirm(addButton.current, quantity); setMessage(`${quantity} × ${product.name} har lagts i påsen.`); } }
        else setMessage("Högst 20 av samma kombination kan finnas i påsen. Ändra antalet i påsen först.");
      }}>
        {product.customizationGroups.map(group => <Fragment key={group.key}><fieldset className="demo-option-group">
          <legend>{group.name}{group.required ? " (obligatoriskt)" : " (valfritt)"}</legend>
          {!group.required && group.type === "single" ? <label className="demo-option"><input type="radio" name={group.key} checked={!selections[group.key]?.length} onChange={() => select(group.key, "", false)} /><span>Ingen dryck</span><span>0 kr</span></label> : null}
          {group.options.map(option => <label className="demo-option" key={option.key}>
            <input type={group.type === "multiple" ? "checkbox" : "radio"} name={group.key} checked={selections[group.key]?.includes(option.key) ?? false} required={group.required && group.type === "single"} onChange={() => select(group.key, option.key, group.type === "multiple")} />
            <span>{option.name}</span><span>{option.priceOre ? `+${formatDemoPrice(option.priceOre)}` : "0 kr"}</span>
          </label>)}
        </fieldset>{group.key === "extras" ? exclusions : null}</Fragment>)}
        {!product.customizationGroups.some(group => group.key === "extras") ? exclusions : null}
        {onAdded ? <section className="demo-allergens" aria-label="Ingredienser och allergener">
          {product.allergenVerificationStatus === "verified" ? <><h2>Ingredienser</h2><p>{product.ingredients.join(", ")}</p><h2>Allergener</h2><p>{product.allergens.join(", ")}</p></> : <><h2>Ingredienser och allergener</h2><p><Info size={18} aria-hidden="true" /> Ingredienser och allergener är ännu inte bekräftade. Kontakta restaurangen vid allergi.</p></>}
          <p>Att ta bort en ingrediens garanterar inte allergenfri mat.</p>
        </section> : null}
        {!onAdded ? <div className="demo-purchase">
          <div className="demo-purchase-row"><span>Antal</span><Quantity value={quantity} onChange={setQuantity} /></div>
          <div className="demo-total"><span>Totalt</span><strong aria-live="polite">{formatDemoPrice(total)}</strong></div>
          <button ref={addButton} className="demo-primary bag-add-button" type="submit" disabled={!valid} aria-label="Lägg i påsen" data-confirmed={feedback.confirmed || undefined}><span className="bag-add-label"><ShoppingBag size={19} aria-hidden="true" />Lägg i påsen</span>{feedback.confirmed ? <Check className="bag-add-check" size={19} aria-hidden="true" /> : null}</button>
          {!valid ? <p className="demo-muted">Välj tillbehör för att fortsätta.</p> : null}
          <p className="demo-feedback" role="status">{message}</p>
        </div> : <p className="demo-feedback" role="status">{message}</p>}
      </form>
    </div>
    {onAdded && footerTarget ? createPortal(<div className="demo-sheet-purchase"><Quantity value={quantity} onChange={setQuantity} /><button ref={addButton} className="demo-primary" type="submit" form="demo-product-sheet-form" disabled={!valid}><span>Lägg till</span><strong key={total} aria-live="polite">{formatDemoPrice(total)}</strong></button></div>, footerTarget) : null}
  </article>;
}
export function DemoProductPage({ productKey, onAdded, footerTarget }: { productKey: string; onAdded?: (name: string) => void; footerTarget?: HTMLElement | null }) {
  const product = getDemoProduct(productKey);
  return product ? <ProductDetails key={product.key} product={product} onAdded={onAdded} footerTarget={footerTarget} /> : <ErrorPage kind="not-found" />;
}
