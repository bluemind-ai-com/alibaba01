import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { replacePageUrl, useLocation } from "../navigation";
import { Search, X } from "lucide-react";
import { demoCategories, searchDemoProducts } from "./menuData";
import { DemoProductCard } from "./DemoProductCard";
import { DemoProductPage } from "./DemoProductPage";
import "../styles/menu.css";
import "./demoMenu.css";

function readQuery() { return new URLSearchParams(window.location.search).get("q") ?? ""; }
function saveQuery(value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set("q", value); else url.searchParams.delete("q");
  replacePageUrl(url);
}

function ProductSheet({ productKey, onClose, onAdded }: { productKey: string; onClose: () => void; onAdded: (name: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closingRef = useRef(false);
  const [closing, setClosing] = useState(false);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  function close(afterClose = onClose) {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(afterClose, reduced ? 0 : 400);
  }
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.key !== "Tab" || !ref.current) return;
      const controls = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], textarea, select'));
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls[controls.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) { event.preventDefault(); controls[0].focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { if (timer.current) clearTimeout(timer.current); document.body.style.overflow = originalOverflow; document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [onClose]);
  return createPortal(<div className="demo-sheet-overlay" data-closing={closing || undefined} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <div ref={ref} className="demo-product-sheet" role="dialog" aria-modal="true" aria-label="Produktinformation">
      <button className="demo-sheet-close" type="button" aria-label="Stäng" onClick={() => close()}><X size={21} /></button>
      <div className="demo-sheet-scroll"><DemoProductPage productKey={productKey} footerTarget={footer} onAdded={name => close(() => onAdded(name))} /></div>
      <div className="demo-sheet-footer" ref={setFooter} />
    </div>
  </div>, document.body);
}

export function DemoMenuPage() {
  useLocation();
  const query = readQuery();
  const [, refreshQuery] = useState(0);
  const [addedMessage, setAddedMessage] = useState("");
  const [productKey, setProductKey] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState(demoCategories[0]?.slug ?? "");
  const tabsRef = useRef<HTMLElement>(null);
  const searching = query.trim().length > 0;
  const matchingProducts = searching ? new Set(searchDemoProducts(query).map(product => product.key)) : null;
  const visibleCategories = demoCategories.map(category => ({ ...category, products: matchingProducts ? category.products.filter(product => matchingProducts.has(product.key)) : category.products })).filter(category => category.products.length > 0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const threshold = (tabsRef.current?.getBoundingClientRect().bottom ?? 110) + 24;
      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-menu-section]"));
      let active = sections[0]?.dataset.menuSection;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= threshold) active = section.dataset.menuSection;
        else break;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) active = sections[sections.length - 1]?.dataset.menuSection;
      if (active) setActiveCategory(active);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame); };
  }, [query]);

  useEffect(() => {
    const tabs = tabsRef.current;
    const selected = tabs?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!tabs || !selected) return;
    const left = selected.offsetLeft - tabs.offsetLeft;
    if (left < tabs.scrollLeft || left + selected.offsetWidth > tabs.scrollLeft + tabs.clientWidth) {
      tabs.scrollTo({ left: left - (tabs.clientWidth - selected.offsetWidth) / 2, behavior: "smooth" });
    }
  }, [activeCategory]);

  return <section className="menu-page demo-menu" aria-labelledby="menu-page-title">
    <div className="menu-page-header" id="menu-top"><h1 id="menu-page-title">Vår meny</h1></div>
    <div className="menu-search" role="search"><Search size={20} aria-hidden="true" /><input type="search" placeholder="Sök efter mat…" aria-label="Sök efter mat" value={query} onChange={event => { saveQuery(event.target.value); refreshQuery(value => value + 1); }} />{query ? <button type="button" aria-label="Rensa sökning" onClick={() => { saveQuery(""); refreshQuery(value => value + 1); }}><X size={20} /></button> : null}</div>
    <p className="demo-menu-notice">Demomeny med exempelpriser. Ingen riktig beställning skickas.</p>
    <p className="demo-added-status" role="status" aria-live="polite">{addedMessage}</p>
    <nav ref={tabsRef} className="demo-category-tabs" aria-label="Menykategorier">{visibleCategories.map(category => <a key={category.slug} href={`#${category.slug}`} aria-current={category.slug === activeCategory ? "location" : undefined} onClick={() => setActiveCategory(category.slug)}>{category.name}</a>)}</nav>
    {visibleCategories.map(category => <section key={category.slug} id={category.slug} data-menu-section={category.slug} className="demo-menu-section" aria-labelledby={`${category.slug}-title`}><h2 id={`${category.slug}-title`}>{category.name}</h2><ul className="demo-product-grid" aria-label={category.name}>{category.products.map(product => <DemoProductCard key={product.key} product={product} onOpen={setProductKey} />)}</ul></section>)}
    {!visibleCategories.length ? <p>Inga produkter hittades</p> : null}
    {productKey ? <ProductSheet productKey={productKey} onClose={() => setProductKey(null)} onAdded={name => { setAddedMessage(`${name} har lagts till i demovarukorgen.`); setProductKey(null); }} /> : null}
  </section>;
}
