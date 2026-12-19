import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { replacePageUrl, useLocation } from "../navigation";
import { Search, SearchX, X } from "lucide-react";
import { demoCategories, getDemoProduct, searchDemoProducts } from "./menuData";
import { DemoProductCard } from "./DemoProductCard";
import { DemoProductPage } from "./DemoProductPage";
import "../styles/menu.css";
import "./demoMenu.css";

function readQuery() { return new URLSearchParams(window.location.search).get("q") ?? ""; }
function saveQuery(value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set("q", value); else url.searchParams.delete("q");
  url.hash = "";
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
    timer.current = setTimeout(afterClose, reduced ? 0 : 220);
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
  const location = useLocation();
  const query = readQuery();
  const [, refreshQuery] = useState(0);
  const [addedMessage, setAddedMessage] = useState("");
  const [productKey, setProductKey] = useState<string | null>(null);
  const closeProduct = useCallback(() => setProductKey(null), []);
  const productAdded = useCallback((name: string) => { setAddedMessage(`${name} har lagts till i varukorgen.`); setProductKey(null); }, []);
  const [activeCategory, setActiveCategory] = useState(demoCategories[0]?.slug ?? "");
  const searchRef = useRef<HTMLInputElement>(null);
  const keyboardInputRef = useRef(false);
  const [searchKeyboardFocus, setSearchKeyboardFocus] = useState(false);
  const tabsRef = useRef<HTMLElement>(null);
  const animationRef = useRef(0);
  const scrollingRef = useRef(false);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });
  const searching = query.trim().length > 0;
  const matchingProducts = searching ? new Set(searchDemoProducts(query).map(product => product.key)) : null;
  const visibleCategories = demoCategories.map(category => ({ ...category, products: matchingProducts ? category.products.filter(product => matchingProducts.has(product.key)) : category.products })).filter(category => category.products.length > 0);

  useEffect(() => {
    const url = new URL(window.location.href);
    const requested = url.searchParams.get("product");
    if (!requested) return;
    url.searchParams.delete("product");
    replacePageUrl(url);
    if (getDemoProduct(requested)) setProductKey(requested);
  }, [location]);

  useEffect(() => {
    const pointer = () => { keyboardInputRef.current = false; setSearchKeyboardFocus(false); };
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Tab") keyboardInputRef.current = true; };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", keyboard, true);
    return () => { document.removeEventListener("pointerdown", pointer, true); document.removeEventListener("keydown", keyboard, true); };
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const tabs = tabsRef.current;
      if (tabs) tabs.classList.toggle("is-stuck", tabs.getBoundingClientRect().top <= (parseFloat(getComputedStyle(tabs).top) || 0) + 1);
      if (scrollingRef.current) return;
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

  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const selected = tabs?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!tabs || !selected) return;
    const updateIndicator = () => {
      const left = selected.getBoundingClientRect().left - tabs.getBoundingClientRect().left + tabs.scrollLeft;
      setIndicator({ left, width: selected.offsetWidth });
      if (left < tabs.scrollLeft || left + selected.offsetWidth > tabs.scrollLeft + tabs.clientWidth) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        tabs.scrollTo({ left: left - (tabs.clientWidth - selected.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
      }
    };
    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [activeCategory, query]);

  useEffect(() => {
    const interrupt = () => {
      if (!scrollingRef.current) return;
      cancelAnimationFrame(animationRef.current);
      scrollingRef.current = false;
      document.documentElement.style.removeProperty("scroll-behavior");
    };
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchstart", interrupt, { passive: true });
    window.addEventListener("keydown", interrupt);
    return () => {
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchstart", interrupt);
      window.removeEventListener("keydown", interrupt);
      cancelAnimationFrame(animationRef.current);
      document.documentElement.style.removeProperty("scroll-behavior");
    };
  }, []);

  function goToCategory(slug: string) {
    const section = document.getElementById(slug);
    const tabs = tabsRef.current;
    if (!section || !tabs) return;
    cancelAnimationFrame(animationRef.current);
    scrollingRef.current = true;
    setActiveCategory(slug);
    window.history.replaceState(window.history.state, "", `#${slug}`);
    const start = window.scrollY;
    const stickyTop = parseFloat(getComputedStyle(tabs).top) || 0;
    const target = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, start + section.getBoundingClientRect().top - stickyTop - tabs.offsetHeight - 8));
    const distance = target - start;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.min(650, Math.max(400, 400 + Math.abs(distance) * .035));
    document.documentElement.style.scrollBehavior = "auto";
    const started = performance.now();
    const step = (now: number) => {
      const progress = duration ? Math.min((now - started) / duration, 1) : 1;
      const eased = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      window.scrollTo(0, start + distance * eased);
      if (progress < 1) animationRef.current = requestAnimationFrame(step);
      else { scrollingRef.current = false; document.documentElement.style.removeProperty("scroll-behavior"); }
    };
    animationRef.current = requestAnimationFrame(step);
  }

  return <section className="menu-page demo-menu" aria-labelledby="menu-page-title">
    <div className="menu-page-header" id="menu-top"><h1 id="menu-page-title">Vår meny</h1></div>
    <div className="menu-search" role="search" data-keyboard-focus={searchKeyboardFocus || undefined}><Search size={20} aria-hidden="true" /><input ref={searchRef} type="search" placeholder="Sök efter mat…" aria-label="Sök efter mat" value={query} onFocus={() => setSearchKeyboardFocus(keyboardInputRef.current)} onBlur={() => setSearchKeyboardFocus(false)} onChange={event => { saveQuery(event.target.value); refreshQuery(value => value + 1); }} />{query ? <button type="button" aria-label="Rensa sökning" onClick={() => { saveQuery(""); refreshQuery(value => value + 1); searchRef.current?.focus(); }}><X size={20} /></button> : null}</div>
    <p className="demo-added-status" role="status" aria-live="polite">{addedMessage}</p>
    {visibleCategories.length ? <nav ref={tabsRef} className="demo-category-tabs" aria-label="Menykategorier">{visibleCategories.map(category => <a key={category.slug} href={`#${category.slug}`} aria-current={category.slug === activeCategory ? "location" : undefined} onClick={event => { event.preventDefault(); goToCategory(category.slug); }}>{category.name}</a>)}<span className="demo-category-indicator" aria-hidden="true" style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }} /></nav> : null}
    {visibleCategories.map(category => <section key={category.slug} id={category.slug} data-menu-section={category.slug} className="demo-menu-section" aria-labelledby={`${category.slug}-title`}><h2 id={`${category.slug}-title`}>{category.name}</h2><ul className="demo-product-grid" aria-label={category.name}>{category.products.map(product => <DemoProductCard key={product.key} product={product} onOpen={setProductKey} />)}</ul></section>)}
    {!visibleCategories.length ? <div className="menu-no-results" role="status"><SearchX size={38} strokeWidth={1.6} aria-hidden="true" /><h2>Inga produkter hittades</h2><p>Prova att söka efter något annat.</p></div> : null}
    {productKey ? <ProductSheet productKey={productKey} onClose={closeProduct} onAdded={productAdded} /> : null}
  </section>;
}
