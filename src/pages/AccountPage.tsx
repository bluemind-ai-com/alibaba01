import { useEffect, useState } from "react";
import { ArrowLeft, Bell, ChevronRight, ClipboardList, Heart, Info, LogOut, MapPin, MessageCircle, Package, ShieldCheck, UserRound } from "lucide-react";
import { currentCustomer, customerOrders, signOut } from "../customerAuth";
import "../styles/account.css";

const sections = [
  { path: "/account/profile", title: "Min profil" },
  { path: "/account/orders", title: "Mina beställningar" },
  { path: "/account/active-order", title: "Aktiv beställning" },
  { path: "/account/addresses", title: "Mina adresser" },
  { path: "/account/favorites", title: "Favoriter" },
  { path: "/account/notifications", title: "Aviseringsinställningar" },
  { path: "/account/security", title: "Säkerhet och integritet" },
] as const;

type Profile = NonNullable<Awaited<ReturnType<typeof currentCustomer>>> & { phone?: string | null };
type Order = { id: string; order_number: number; status: string; total_ore: number; currency: string; created_at: string };

export function AccountPage({ path }: { path: string }) {
  const section = sections.find(item => item.path === path);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    const request = path === "/account/profile" || path === "/account" ? currentCustomer().then(value => { if (active) setProfile(value); })
      : path === "/account/orders" || path === "/account/active-order" ? customerOrders().then(value => { if (active) setOrders(value as Order[]); })
      : Promise.resolve();
    request.catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path]);

  if (path !== "/account" && !section) return <section className="account-page"><h1>Sidan finns inte</h1><a href="/account">Till Mitt konto</a></section>;

  const activeOrder = orders.find(order => ["new", "preparing", "ready", "dispatched"].includes(order.status));
  const previousOrders = orders.filter(order => ["completed", "delivered", "cancelled"].includes(order.status));

  return <section className="account-page">
    {section ? <a className="account-back" href="/account"><ArrowLeft size={18} aria-hidden="true" /> Tillbaka</a> : null}
    <h1>{section?.title ?? "Mitt konto"}</h1>
    {!section ? <>
      <a className="account-profile-card" href="/account/profile">
        <span className="account-avatar" aria-hidden="true">{profile?.display_name?.trim().charAt(0).toLocaleUpperCase("sv-SE") || <UserRound size={25} />}</span>
        <span className="account-profile-copy"><strong>{loading ? "Laddar…" : profile?.display_name || profile?.email || "Min profil"}</strong><span>Visa och redigera profil</span></span>
        <ChevronRight size={19} aria-hidden="true" />
      </a>
      <AccountGroup title="Mina beställningar" rows={[
        { href: "/account/active-order", label: "Aktiv beställning", icon: Package },
        { href: "/account/orders", label: "Beställningshistorik", icon: ClipboardList },
        { href: "/account/favorites", label: "Favoriter", icon: Heart },
      ]} />
      <AccountGroup title="Inställningar" rows={[
        { href: "/account/profile", label: "Personuppgifter", icon: UserRound },
        { href: "/account/addresses", label: "Mina adresser", icon: MapPin },
        { href: "/account/notifications", label: "Aviseringar", icon: Bell },
        { href: "/account/security", label: "Säkerhet och integritet", icon: ShieldCheck },
      ]} />
      <AccountGroup title="Hjälp och information" rows={[
        { href: "/contact", label: "Kontakta oss", icon: MessageCircle },
        { href: "/about", label: "Om Alibaba", icon: Info },
      ]} />
      <button className="account-logout" type="button" onClick={async () => { await signOut(); location.assign("/"); }}><LogOut size={21} aria-hidden="true" />Logga ut</button>
      <p className="account-signature">Powered by BlueMind</p>
    </> : null}
    {section && loading ? <p role="status">Laddar…</p> : null}
    {section && error ? <p role="alert">Uppgifterna kunde inte hämtas. Försök igen senare.</p> : null}
    {section?.path === "/account/profile" && !loading && !error ? <dl className="account-details">
      <div><dt>Namn</dt><dd>{profile?.display_name || "Ej angivet"}</dd></div>
      <div><dt>E-postadress</dt><dd>{profile?.email || "Ej angiven"}</dd></div>
      <div><dt>Telefonnummer</dt><dd>{profile?.phone || "Ej angivet"}</dd></div>
    </dl> : null}
    {section?.path === "/account/orders" && !loading && !error ? previousOrders.length ? <ul className="account-order-list">
      {previousOrders.map(order => <li key={order.id}><span>#{order.order_number}</span><span>{new Date(order.created_at).toLocaleDateString("sv-SE")}</span><button type="button" disabled title="Tillgängligt när beställningsfunktionen är klar">Beställ igen</button></li>)}
    </ul> : <p>Du har inga tidigare beställningar.</p> : null}
    {section?.path === "/account/active-order" && !loading && !error ? <p>{activeOrder ? `Beställning #${activeOrder.order_number}` : "Du har ingen aktiv beställning."}</p> : null}
    {section?.path === "/account/addresses" && !loading ? <p>Du har inga sparade adresser.</p> : null}
    {section?.path === "/account/favorites" && !loading ? <p>Du har inga favoriter än.</p> : null}
    {section?.path === "/account/notifications" ? <p>Aviseringsinställningar är inte tillgängliga ännu.</p> : null}
    {section?.path === "/account/security" ? <p>Kontakta oss om du behöver hjälp med säkerhet eller integritet för ditt konto.</p> : null}
  </section>;
}

type AccountRow = { href: string; label: string; icon: typeof Package };

function AccountGroup({ title, rows }: { title: string; rows: AccountRow[] }) {
  return <section className="account-group" aria-label={title}>
    <h2>{title}</h2>
    <nav className="account-group-card" aria-label={title}>
      {rows.map(({ href, label, icon: Icon }) => <a href={href} key={href}>
        <Icon size={21} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span><ChevronRight size={18} aria-hidden="true" />
      </a>)}
    </nav>
  </section>;
}
