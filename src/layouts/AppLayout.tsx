import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { navigate, restorePagePosition, useLocation } from "../navigation";
import { PageBoundary } from "../components/PageBoundary";
import { CartDrawerContent } from "../components/CartDrawerContent";
import { AuthBottomSheet } from "../components/AuthBottomSheet";
import { BagAnimationContext, useBagAnimation } from "../components/BagAnimation";
import { TakeawayBagIcon } from "../components/TakeawayBagIcon";
import { useDemoCart } from "../demo/DemoCartContext";
import { demoLoginEvent, useDemoFlow } from "../demo/DemoFlowContext";
import { useDrawerFocus } from "../hooks/useDrawerFocus";
import {
  ExternalLink,
  ArrowLeft,
  ChevronRight,
  ClipboardList,
  Info,
  Home,
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  X,
} from "lucide-react";

type AppLayoutProps = {
  children: ReactNode;
  currentPath?: string;
  orderingPage?: boolean;
  onBack?: () => void;
  loading?: boolean;
};

export function AppLayout({ children, currentPath = "/", orderingPage = false, onBack, loading = false }: AppLayoutProps) {
  const locationKey = useLocation();
  useLayoutEffect(() => { if (!loading) restorePagePosition(); }, [locationKey, loading]);
  const demoCart = useDemoCart();
  const demoFlow = useDemoFlow();
  const [checkoutAfterAuth, setCheckoutAfterAuth] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const bagAnimation = useBagAnimation(demoCart?.count ?? 0, currentPath, isMenuOpen || isCartOpen || isAuthOpen);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const menuRef = useRef<HTMLElement>(null);
  const cartRef = useRef<HTMLElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  useDrawerFocus(menuRef, isMenuOpen);
  useDrawerFocus(cartRef, isCartOpen);
  const menuPath = currentPath.replace(/\/+$/, "") || "/";
  const isHomePage = currentPath === "/";
  const isContactPage = currentPath === "/contact";
  const isMenuPage = currentPath === "/menu";
  const pageClass = (className: string, homeClass?: string) => isHomePage ? homeClass : className;
  const facebookUrl = "https://www.facebook.com/share/1Bkx4G3fua/?mibextid=wwXIfr";
  const googleMapsUrl = "https://maps.app.goo.gl/zz8XnzbbCyZCgfGe7?g_st=it";
  const googleMapsEmbedUrl = "https://www.google.com/maps?q=Ali%20Baba%20resturang%20%26%20Pizzaria%2C%20Stockholmsv%C3%A4gen%2018%2C%20602%2017%20Norrk%C3%B6ping&ftid=0x46593a33e8b252b1:0x3363eb694b6ccaf5&output=embed";
  const facebookLink = (
    <a
      className={pageClass("footer-social-link")}
      href={facebookUrl}
      target="_blank"
      rel="noreferrer"
      aria-label="Öppna Alibabas Facebook-sida"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
        <path
          fill="currentColor"
          d="M22 12A10 10 0 1 0 10.4 21.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.7-1.6 1.5v2h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z"
        />
      </svg>
    </a>
  );

  useEffect(() => {
    let themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

    if (!themeColor) {
      themeColor = document.createElement("meta");
      themeColor.name = "theme-color";
      document.head.appendChild(themeColor);
    }

    themeColor.content = "#29180F";
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen || isCartOpen || isAuthOpen ? "hidden" : "";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setIsCartOpen(false);
        setIsAuthOpen(false);
        setCheckoutAfterAuth(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isMenuOpen, isCartOpen, isAuthOpen]);

  function openAuthSheet(mode: "login" | "signup" = "login") {
    setAuthMode(mode);
    setIsMenuOpen(false);
    setIsAuthOpen(true);
  }

  useEffect(() => {
    if (!demoFlow) return;
    function requestDemoLogin() {
      setCheckoutAfterAuth(true);
      setIsCartOpen(false);
      openAuthSheet();
    }
    window.addEventListener(demoLoginEvent, requestDemoLogin);
    return () => window.removeEventListener(demoLoginEvent, requestDemoLogin);
  }, [demoFlow]);

  function closeAuth() { setIsAuthOpen(false); setCheckoutAfterAuth(false); }

  return (
    <BagAnimationContext.Provider value={bagAnimation.animate}>
    <div className={`${isHomePage ? "home-foundation" : `app-shell${isContactPage ? " contact-shell" : ""}${isMenuPage ? " menu-shell" : ""}${orderingPage ? " demo-ordering-shell" : ""}`}${loading ? " route-pending" : ""}`} lang="sv">
      <header className="app-header" aria-label="Sidhuvud" inert={isAuthOpen} aria-busy={loading || undefined}>
        <button
          ref={menuTriggerRef}
          disabled={loading}
          className="header-action icon-button"
          type="button"
          aria-label={onBack ? "Tillbaka till menyn" : "Öppna meny"}
          aria-expanded={isMenuOpen}
          aria-controls="site-menu"
          onClick={() => {
            if (onBack) { onBack(); return; }
            setIsCartOpen(false);
            setIsMenuOpen(true);
          }}
        >
          {onBack ? <ArrowLeft aria-hidden="true" size={24} /> : (
            <svg className="header-menu-icon" viewBox="0 0 64 48" width="44" height="33" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path className="header-menu-icon-top" d="M12 12H54" />
              <path className="header-menu-icon-middle" d="M12 24H44" />
              <path className="header-menu-icon-bottom" d="M12 36H34" />
            </svg>
          )}
        </button>

        {isHomePage ? (
          <a className="home-header-brand" href="/" aria-label="Alibaba Restaurang startsida">Alibaba Restaurang</a>
        ) : (
          <a className="brand-mark alibaba-logo" href="/" aria-label="Alibaba startsida">
            Alibaba
          </a>
        )}

        <button
          className="header-action cart-button"
          disabled={loading}
          type="button"
          aria-label="Öppna varukorg"
          aria-expanded={isCartOpen}
          aria-controls="cart-drawer"
          onClick={() => {
            setIsMenuOpen(false);
            setIsCartOpen(true);
          }}
        >
          <TakeawayBagIcon ref={bagAnimation.target} size={30} />
          <span className="cart-count" aria-label="Varor i varukorgen">
            {bagAnimation.count}
          </span>
        </button>
      </header>

      <div
        className={`menu-overlay ${isMenuOpen || isCartOpen ? "is-open" : ""}`}
        aria-hidden="true"
        onClick={() => {
          setIsMenuOpen(false);
          setIsCartOpen(false);
        }}
      />

      <aside
        id="site-menu"
        ref={menuRef}
        className={`side-menu ${isMenuOpen ? "is-open" : ""}`}
        aria-hidden={!isMenuOpen}
        inert={!isMenuOpen || isAuthOpen}
        role="dialog"
        aria-modal={isMenuOpen || undefined}
        aria-label="Navigationsmeny"
      >
        <div className="side-menu-hero">
          <button
            className="side-menu-close"
            type="button"
            aria-label="Stäng meny"
            onClick={() => setIsMenuOpen(false)}
          >
            <X aria-hidden="true" size={20} strokeWidth={2.6} />
          </button>
        </div>

        <nav className="side-menu-nav" aria-label="Huvudmeny">
          {menuPath !== "/" ? (
            <a href="/" onClick={() => setIsMenuOpen(false)}>
              <span className="side-menu-icon"><Home aria-hidden="true" size={21} strokeWidth={1.8} /></span>
              <span>Startsida</span>
              <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
            </a>
          ) : null}
          {menuPath !== "/menu" ? (
            <a href="/menu" onClick={() => setIsMenuOpen(false)}>
              <span className="side-menu-icon"><ClipboardList aria-hidden="true" size={21} strokeWidth={1.8} /></span>
              <span>Meny</span>
              <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
            </a>
          ) : null}
          {menuPath !== "/about" ? (
            <a href="/about" onClick={() => setIsMenuOpen(false)}>
              <span className="side-menu-icon"><Info aria-hidden="true" size={21} strokeWidth={1.8} /></span>
              <span>Om oss</span>
              <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
            </a>
          ) : null}
          {menuPath !== "/contact" ? (
            <a href="/contact" onClick={() => setIsMenuOpen(false)}>
              <span className="side-menu-icon"><MessageCircle aria-hidden="true" size={21} strokeWidth={1.8} /></span>
              <span>Kontakta oss</span>
              <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
            </a>
          ) : null}
          <button type="button" onClick={() => { setCheckoutAfterAuth(false); openAuthSheet("login"); }}>
            <span className="side-menu-icon"><LogIn aria-hidden="true" size={21} strokeWidth={1.8} /></span>
            <span>Logga in</span>
            <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
          </button>
        </nav>

        <div className="side-menu-footer">
          <img src="/assets/alibaba-logo-transparent.png" alt="Alibaba" width="1280" height="1280" />
        </div>
      </aside>

      <aside
        id="cart-drawer"
        ref={cartRef}
        className={`cart-drawer ${isCartOpen ? "is-open" : ""}`}
        aria-hidden={!isCartOpen}
        inert={!isCartOpen || isAuthOpen}
        role="dialog"
        aria-modal={isCartOpen || undefined}
        aria-labelledby="cart-drawer-title"
      >
        <div className="cart-drawer-hero">
          <h2 id="cart-drawer-title">Din varukorg</h2>
          <button
            className="cart-drawer-close"
            type="button"
            aria-label="Stäng varukorg"
            onClick={() => setIsCartOpen(false)}
          >
            <X aria-hidden="true" size={24} strokeWidth={2.6} />
          </button>
        </div>

        {demoCart && demoCart.count > 0 ? <p className="demo-cart-notice">Demovarukorg. Tillfälliga priser. Ingen riktig beställning eller betalning genomförs.</p> : null}
        <CartDrawerContent
          items={demoCart?.items ?? []}
          totalLabel={demoCart?.totalLabel ?? "0 kr"}
          onQuantityChange={demoCart?.changeQuantity}
          onRemove={demoCart?.remove}
          maxQuantity={demoCart ? 20 : undefined}
          subtotalLabel={demoCart?.totalLabel}
          onCheckout={demoFlow ? () => {
            setIsCartOpen(false);
            if (demoFlow.session) demoFlow.checkout();
            else { setCheckoutAfterAuth(true); openAuthSheet(); }
          } : undefined}
          onGoToMenu={() => {
            setIsCartOpen(false);
            navigate(__DEMO_MENU__ ? `/menu${window.location.search}` : "/menu");
          }}
        />
      </aside>

      <AuthBottomSheet
        isOpen={isAuthOpen}
        mode={authMode}
        onModeChange={setAuthMode}
        onClose={closeAuth}
        onDemoContinue={demoFlow ? () => {
          demoFlow.continueDemo();
          closeAuth();
          if (checkoutAfterAuth) demoFlow.checkout();
        } : undefined}
        returnFocusRef={menuTriggerRef}
      />

      <main className={pageClass("app-main")} inert={isAuthOpen}>
        <PageBoundary key={currentPath}>{children}</PageBoundary>
      </main>
      {!orderingPage ? <footer id="contact" className={pageClass(`app-footer ${isContactPage ? "app-footer-contact-page" : ""}`, "home-info")} inert={isAuthOpen}>
        <div className={pageClass("footer-content", "home-info-grid")}>
          {!isContactPage && !isHomePage ? <section className={pageClass("footer-brand", "home-info-about")} aria-label="Om Alibaba">
            {!isHomePage ? (
              <a className="footer-logo alibaba-logo" href="/">
                Alibaba Restaurang
              </a>
            ) : null}
            <p>
              {"Vi serverar utsökt shawarma och nylagade rätter med hög kvalitet och snabb service. Ät hos oss eller ta med maten."}
            </p>
          </section> : null}

          <nav className={pageClass("footer-links", "home-links")} aria-label="Snabblänkar">
            <h2>Snabblänkar</h2>
            <a href="/">Startsida</a>
            <a href="/menu">Meny</a>
            <a href="/about">Om oss</a>
            <a href="/contact">Kontakta oss</a>
          </nav>

          {isContactPage ? facebookLink : <section className={pageClass("footer-contact", "home-contact")} aria-labelledby="footer-contact-title">
            <h2 id="footer-contact-title">Kontakta oss</h2>
            <a href="tel:011103358">
              <Phone aria-hidden="true" size={18} strokeWidth={2.3} />
              <span>{"Telefon: "}</span>
              <bdi dir="ltr">011103358</bdi>
            </a>
            <a href="mailto:Blodan17@gmail.com">
              <Mail aria-hidden="true" size={18} strokeWidth={2.3} />
              <span>{"E-post: "}</span>
              <bdi dir="ltr">Blodan17@gmail.com</bdi>
            </a>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin aria-hidden="true" size={18} strokeWidth={2.3} />
              <span>{"Adress: "}</span>
              <bdi dir="ltr">Stockholmsvägen 18</bdi>
            </a>
            {isHomePage ? <div className="home-social-links">
              {facebookLink}
              <span role="img" aria-label="Instagram, länk saknas" title="Instagram: länk saknas"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg></span>
              <span role="img" aria-label="TikTok, länk saknas" title="TikTok: länk saknas"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M16.6 2c.2 2.2 1.4 3.5 3.4 3.6v3.2a8.6 8.6 0 0 1-3.4-1v6.8c0 3.5-2.3 5.6-5.3 5.6a5.3 5.3 0 0 1 0-10.6c.4 0 .8 0 1.2.1v3.3a2.1 2.1 0 1 0 1 1.8V2h3.1Z"/></svg></span>
            </div> : facebookLink}
          </section>}

          {!isContactPage && !isHomePage ? <section className={pageClass("footer-map", "home-map")} aria-label="Karta till Alibaba">
            <iframe
              className={pageClass("footer-map-preview")}
              title="Alibaba restaurang på Google Maps"
              src={googleMapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <div className={pageClass("map-meta", "home-map-meta")}>
              <span>
                <MapPin aria-hidden="true" size={17} strokeWidth={2.3} />
                <bdi dir="ltr">Stockholmsvägen 18</bdi>
              </span>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                <span>
                  {"Öppna i"} <bdi dir="ltr">Google Maps</bdi>
                </span>
                <ExternalLink aria-hidden="true" size={15} strokeWidth={2.3} />
              </a>
            </div>
          </section> : null}
        </div>

        <div className={pageClass("footer-bottom", "home-copyright")}>
          <p dir="ltr">
            © 2017 <span className={pageClass("alibaba-logo")}>Alibaba Restaurang</span>
          </p>
          <p>Alla rättigheter förbehållna</p>
        </div>
        <p className="footer-credit">Designad och utvecklad av <a href="https://bluemindwebservice.com" target="_blank" rel="noopener noreferrer">BlueMind Web Service</a></p>
      </footer> : null}
    </div>
    {bagAnimation.layer}
    </BagAnimationContext.Provider>
  );
}
