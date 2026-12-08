import { useEffect, useRef, useState } from "react";
import { replacePageUrl, useLocation } from "../navigation";
import { ArrowLeft, Search, X } from "lucide-react";
import { demoCategories, searchDemoProducts, type DemoProduct } from "./menuData";
import { DemoProductCard } from "./DemoProductCard";
import { DemoProductPage } from "./DemoProductPage";
import { ProductMedia } from "./DemoUi";
import { categoryCardMedia } from "./categoryCardMedia";
import "../styles/menu.css";
import "./demoMenu.css";

function readQuery() { return new URLSearchParams(window.location.search).get("q") ?? ""; }
function saveQuery(value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set("q", value); else url.searchParams.delete("q");
  replacePageUrl(url);
}
function currentCategory() {
  const slug = window.location.hash.slice(1);
  return slug === "fries" ? "salads" : slug;
}

function ProductSheet({ productKey, onClose, onAdded }: { productKey: string; onClose: () => void; onAdded: (name: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key !== "Tab" || !ref.current) return;
      const controls = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], textarea, select'));
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls[controls.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) { event.preventDefault(); controls[0].focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = originalOverflow; document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [onClose]);
  return <div className="demo-sheet-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={ref} className="demo-product-sheet" role="dialog" aria-modal="true" aria-label="Produktinformation">
      <button className="demo-sheet-close" type="button" aria-label="Stäng" onClick={onClose}><X size={21} /></button>
      <DemoProductPage productKey={productKey} onAdded={onAdded} />
    </div>
  </div>;
}

export function DemoMenuPage() {
  useLocation();
  const query = readQuery();
  const [, refreshQuery] = useState(0);
  const [addedMessage, setAddedMessage] = useState("");
  const [productKey, setProductKey] = useState<string | null>(null);
  const slug = currentCategory();
  const selected = demoCategories.find(category => category.slug === slug);
  const searching = query.trim().length > 0;
  const products = selected ? selected.products : searchDemoProducts(query);
  return <section className="menu-page demo-menu" aria-labelledby={selected ? "category-title" : "menu-page-title"}>
    {!selected ? <><div className="menu-page-header" id="menu-top"><h1 id="menu-page-title">Vår meny</h1></div>
      <div className="menu-search" role="search"><Search size={20} aria-hidden="true" /><input type="search" placeholder="Sök efter mat…" aria-label="Sök efter mat" value={query} onChange={event => { saveQuery(event.target.value); refreshQuery(value => value + 1); }} />{query ? <button type="button" aria-label="Rensa sökning" onClick={() => { saveQuery(""); refreshQuery(value => value + 1); }}><X size={20} /></button> : null}</div></> : null}
    <p className="demo-menu-notice">Demomeny med exempelpriser. Ingen riktig beställning skickas.</p>
    <p className="demo-added-status" role="status" aria-live="polite">{addedMessage}</p>
    {selected ? <><nav className="demo-category-tabs" aria-label="Menykategorier">{demoCategories.map(category => <a key={category.slug} href={`#${category.slug}`} aria-current={category.slug === selected.slug ? "page" : undefined}>{category.name}</a>)}</nav><div className="demo-category-view"><a className="demo-back-link" href="#menu-top"><ArrowLeft size={18} />Alla kategorier</a><h2 id="category-title">{selected.name}</h2></div></> : null}
    {selected || searching ? <><ul className="demo-product-grid" aria-label="Maträtter">{products.map(product => <DemoProductCard key={product.key} product={product} onOpen={setProductKey} />)}</ul>{!products.length ? <p>Inga produkter hittades</p> : null}</> : <nav className="menu-categories" aria-label="Menykategorier">{demoCategories.map(category => {
      const media = category.products[0] ? categoryCardMedia(category.products[0]) : undefined;
      return <a className="menu-category-card" href={`#${category.slug}`} key={category.slug}><span className="menu-category-media"><ProductMedia src={media?.src} emoji={media?.emoji ?? category.emoji} name={media?.temporary ? `Exempelbild: ${category.name}` : category.name} /></span><span className="menu-category-label">{category.name}</span></a>;
    })}</nav>}
    {productKey ? <ProductSheet productKey={productKey} onClose={() => setProductKey(null)} onAdded={name => { setAddedMessage(`${name} har lagts till i demovarukorgen.`); setProductKey(null); }} /> : null}
  </section>;
}
