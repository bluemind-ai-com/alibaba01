import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { navigate, restorePagePosition, useLocation } from "../navigation";
import { PageBoundary } from "../components/PageBoundary";
import { CartDrawerContent } from "../components/CartDrawerContent";
import { AuthBottomSheet } from "../components/AuthBottomSheet";
import { currentCustomer, googleChallenge, register, signIn, signInWithGoogle, signOut } from "../customerAuth";
import { BagAnimationContext, useBagAnimation } from "../components/BagAnimation";
import { TakeawayBagIcon } from "../components/TakeawayBagIcon";
import { Footer } from "../components/Footer";
import { shouldShowFooter } from "../footerVisibility";
import { useDemoCart } from "../demo/DemoCartContext";
import { demoLoginEvent, useDemoFlow } from "../demo/DemoFlowContext";
import { useDrawerFocus } from "../hooks/useDrawerFocus";
import { sideMenuHighlights } from "../sideMenuHighlights";
import {
  ArrowLeft,
  ChevronRight,
  Flame,
  ClipboardList,
  Info,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  UtensilsCrossed,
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
  const [customerEmail, setCustomerEmail] = useState<string | null>(null);
  const menuRef = useRef<HTMLElement>(null);
  const cartRef = useRef<HTMLElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  useDrawerFocus(menuRef, isMenuOpen);
  useDrawerFocus(cartRef, isCartOpen);
  const menuPath = currentPath.replace(/\/+$/, "") || "/";
  const isHomePage = currentPath === "/";
  const isContactPage = currentPath === "/contact";
  const isMenuPage = currentPath === "/menu";
  const showFooter = shouldShowFooter(currentPath, orderingPage);
  const pageClass = (className: string, homeClass?: string) => isHomePage ? homeClass : className;

  useEffect(() => { currentCustomer().then(profile => setCustomerEmail(profile?.email ?? null)); }, []);

  useEffect(() => {
    let themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

    if (!themeColor) {
      themeColor = document.createElement("meta");
      themeColor.name = "theme-color";
      document.head.appendChild(themeColor);
    }

    themeColor.content = showFooter ? "#29180F" : "#F5EFE6";
  }, [showFooter]);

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

        <a className="home-header-brand" href="/" aria-label="Alibaba Restaurang startsida">Alibaba Restaurang</a>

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
          <img className="side-menu-logo" src="/assets/alibaba-logo-transparent.png" alt="Alibaba" width="60" height="60" />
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
          <button type="button" onClick={() => {
            if (customerEmail) { signOut().then(() => setCustomerEmail(null)); setIsMenuOpen(false); }
            else { setCheckoutAfterAuth(false); openAuthSheet("login"); }
          }}>
            <span className="side-menu-icon">{customerEmail ? <LogOut aria-hidden="true" size={21} strokeWidth={1.8} /> : <LogIn aria-hidden="true" size={21} strokeWidth={1.8} />}</span>
            <span>{customerEmail ? "Logga ut" : "Logga in"}</span>
            <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
          </button>
        </nav>

        {sideMenuHighlights.some(item => item.enabled) && <section className="side-discovery" aria-labelledby="side-discovery-title">
          <h2 id="side-discovery-title">Upptäck Alibaba</h2>
          {sideMenuHighlights.filter(item => item.enabled).map(item => <button key={item.kind} className={`side-discovery-card side-discovery-${item.kind}`} type="button" disabled={!item.productKey} onClick={() => { if (!item.productKey) return; setIsMenuOpen(false); navigate(`/menu?product=${encodeURIComponent(item.productKey)}`); }}>
            <span className="side-discovery-copy">
              <span className="side-discovery-kicker">{item.kind === "favorite" ? <><Flame size={16} aria-hidden="true" /> Kundernas favorit</> : "Dagens erbjudande"}</span>
              {item.kind === "offer" && item.discountPercent != null && <strong className="side-discovery-discount">{item.discountPercent}%</strong>}
              <strong className="side-discovery-title">{item.kind === "favorite" && item.productName ? item.productName : item.headline}</strong>
              {item.kind === "favorite" && item.priceLabel && <span className="side-discovery-price">{item.priceLabel}</span>}
              {item.productKey && <span className="side-discovery-link">{item.kind === "favorite" ? "Visa produkt" : "Ta del av erbjudandet"}<ChevronRight size={16} aria-hidden="true" /></span>}
            </span>
            {item.image ? <img src={item.image} alt="" /> : <span className="side-discovery-placeholder" aria-hidden="true"><UtensilsCrossed size={30} /></span>}
          </button>)}
        </section>}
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

        <CartDrawerContent
          items={demoCart?.items ?? []}
          totalLabel={demoCart?.totalLabel ?? "0 kr"}
          onQuantityChange={demoCart?.changeQuantity}
          onRemove={demoCart?.remove}
          maxQuantity={demoCart ? 20 : undefined}
          subtotalLabel={demoCart?.totalLabel}
          onCheckout={demoFlow ? () => {
            setIsCartOpen(false);
            demoFlow.checkout();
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
        onAuthenticate={async (mode, fields) => {
          const email = String(fields.get("email") ?? "");
          const password = String(fields.get("password") ?? "");
          if (mode === "signup" && password !== String(fields.get("passwordConfirmation") ?? "")) return { ok: false, reason: "error" };
          try {
            const user = mode === "login" ? await signIn(email, password) : await register(email, password, email.trim().split("@")[0] || email);
            setCustomerEmail(user.email);
            return { ok: true };
          } catch { return { ok: false, reason: mode === "login" ? "invalid_credentials" : "error" }; }
        }}
        onAuthenticated={closeAuth}
        onGoogleChallenge={googleChallenge}
        onGoogleAuthenticate={async credential => {
          const user = await signInWithGoogle(credential);
          setCustomerEmail(user.email);
          closeAuth();
        }}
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
      {isMenuPage && demoCart && demoCart.count > 0 && !isMenuOpen && !isCartOpen && !isAuthOpen ? <button className="menu-floating-order" type="button" aria-controls="cart-drawer" onClick={() => setIsCartOpen(true)}>
        <span className="menu-floating-count">{demoCart.count}</span><span>Visa beställning</span><strong>{demoCart.totalLabel}</strong>
      </button> : null}
      {showFooter && <Footer inert={isAuthOpen} />}
    </div>
    {bagAnimation.layer}
    </BagAnimationContext.Provider>
  );
}
