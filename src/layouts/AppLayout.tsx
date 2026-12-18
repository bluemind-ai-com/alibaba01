import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { navigate, restorePagePosition, useLocation } from "../navigation";
import { PageBoundary } from "../components/PageBoundary";
import { CartDrawerContent } from "../components/CartDrawerContent";
import { AuthBottomSheet } from "../components/AuthBottomSheet";
import { currentCustomer, customerOrders, googleChallenge, isCustomerPreview, register, signIn, signInWithGoogle, signOut } from "../customerAuth";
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
  UserRound,
  Bell,
  Heart,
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
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [activeOrderStatus, setActiveOrderStatus] = useState<string | null>(null);
  const [customerReady, setCustomerReady] = useState(false);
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

  useEffect(() => {
    let active = true;
    currentCustomer().then(profile => { if (active) { setCustomerEmail(profile?.email ?? null); setCustomerName(profile?.display_name ?? null); setCustomerReady(true); if (profile && location.pathname === "/") navigate("/menu"); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!customerEmail || isCustomerPreview()) return;
    let active = true;
    customerOrders().then(orders => {
      const current = (orders as { status: string }[]).find(order => ["new", "preparing", "ready", "dispatched"].includes(order.status));
      if (active) setActiveOrderStatus(current?.status ?? null);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [customerEmail, currentPath]);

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
      {customerReady ? <header className={`app-header${customerEmail ? " customer-header" : ""}`} aria-label="Sidhuvud" inert={isAuthOpen} aria-busy={loading || undefined}>
        {!customerEmail ? <>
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
        </> : null}

        <a className="home-header-brand" href={customerEmail ? "/menu" : "/"} aria-label="Alibaba Restaurang startsida">{customerEmail ? "Alibaba" : "Alibaba Restaurang"}</a>

        {customerEmail ? <div className="customer-header-actions">
          <button type="button" className="header-action" aria-label="Aviseringar" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(value => !value)}><Bell size={23} aria-hidden="true" /></button>
          {notificationsOpen ? <div className="customer-notifications" role="status">Inga aviseringar</div> : null}
        </div> : null}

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
          {bagAnimation.count > 0 ? <span className="cart-count" aria-label="Varor i varukorgen">{bagAnimation.count}</span> : null}
        </button>
        {customerEmail ? <button className="header-action" type="button" aria-label="Mitt konto" onClick={() => navigate("/account")}><UserRound size={23} aria-hidden="true" /></button> : null}
      </header> : null}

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
          {customerEmail ? <a href="/account" onClick={() => setIsMenuOpen(false)}>
            <span className="side-menu-icon"><UserRound aria-hidden="true" size={21} strokeWidth={1.8} /></span>
            <span>Mitt konto</span>
            <ChevronRight className="menu-item-arrow" aria-hidden="true" size={18} strokeWidth={1.8} />
          </a> : null}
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
            if (customerEmail) { signOut().then(() => { setCustomerEmail(null); setCustomerName(null); navigate("/"); }); setIsMenuOpen(false); }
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
            setCustomerName((await currentCustomer())?.display_name ?? null);
            setCustomerReady(true);
            return { ok: true };
          } catch { return { ok: false, reason: mode === "login" ? "invalid_credentials" : "error" }; }
        }}
        onAuthenticated={() => { closeAuth(); navigate("/menu"); }}
        onGoogleChallenge={googleChallenge}
        onGoogleAuthenticate={async credential => {
          const user = await signInWithGoogle(credential);
          setCustomerEmail(user.email);
          setCustomerName((await currentCustomer())?.display_name ?? null);
          setCustomerReady(true);
          closeAuth();
          navigate("/menu");
        }}
        onDemoContinue={demoFlow ? () => {
          demoFlow.continueDemo();
          closeAuth();
          if (checkoutAfterAuth) demoFlow.checkout();
        } : undefined}
        returnFocusRef={menuTriggerRef}
      />

      <main className={pageClass("app-main")} inert={isAuthOpen}>
        <PageBoundary key={currentPath}>{!customerReady ? <div className="customer-session-loading" role="status" aria-label="Kontrollerar inloggning"><span className="customer-session-spinner" /></div> : currentPath.startsWith("/account") && !customerEmail ? <section className="account-page"><h1>Logga in</h1><p>Logga in för att visa ditt konto.</p><button className="account-primary" type="button" onClick={() => openAuthSheet()}>Logga in</button></section> : <>{customerEmail && currentPath === "/menu" ? <div className="customer-welcome"><strong>{new Date().getHours() < 12 ? "God morgon" : new Date().getHours() < 18 ? "Välkommen tillbaka" : "God kväll"}, {customerName?.trim().split(/\s+/)[0] || "du"}!</strong><span>{activeOrderStatus === "preparing" ? "Din beställning tillagas." : activeOrderStatus === "dispatched" ? "Din beställning är på väg." : activeOrderStatus ? "Du har en aktiv beställning." : "Vad är du sugen på idag?"}</span>{isCustomerPreview() ? <small>Förhandsvisning</small> : null}</div> : null}{children}</>}</PageBoundary>
      </main>
      {customerEmail ? <nav className="customer-bottom-nav" aria-label="Kundnavigation">
        <a href="/menu" aria-current={currentPath === "/menu" ? "page" : undefined}><UtensilsCrossed size={21} aria-hidden="true" /><span>Meny</span></a>
        <a href="/account/orders" aria-current={currentPath === "/account/orders" || currentPath === "/account/active-order" ? "page" : undefined}><ClipboardList size={21} aria-hidden="true" /><span>Beställningar</span></a>
        <a href="/account/favorites" aria-current={currentPath === "/account/favorites" ? "page" : undefined}><Heart size={21} aria-hidden="true" /><span>Favoriter</span></a>
        <a href="/account" aria-current={currentPath.startsWith("/account") && !["/account/orders", "/account/active-order", "/account/favorites"].includes(currentPath) ? "page" : undefined}><UserRound size={21} aria-hidden="true" /><span>Mitt konto</span></a>
      </nav> : null}
      {isMenuPage && demoCart && demoCart.count > 0 && !isMenuOpen && !isCartOpen && !isAuthOpen ? <button className="menu-floating-order" type="button" aria-controls="cart-drawer" onClick={() => setIsCartOpen(true)}>
        <span className="menu-floating-count">{demoCart.count}</span><span>Visa beställning</span><strong>{demoCart.totalLabel}</strong>
      </button> : null}
      {customerReady && showFooter && <Footer inert={isAuthOpen} />}
    </div>
    {bagAnimation.layer}
    </BagAnimationContext.Provider>
  );
}
