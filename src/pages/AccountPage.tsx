import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { currentCustomer, customerOrders, signOut } from "../customerAuth";
import "../styles/account.css";

const sections = [
  { path: "/account/profile", title: "Min profil" },
  { path: "/account/orders", title: "Mina beställningar" },
  { path: "/account/active-order", title: "Aktiv beställning" },
  { path: "/account/addresses", title: "Mina adresser" },
  { path: "/account/favorites", title: "Favoriter" },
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
    const request = path === "/account/profile" ? currentCustomer().then(value => { if (active) setProfile(value); })
      : path === "/account/orders" || path === "/account/active-order" ? customerOrders().then(value => { if (active) setOrders(value as Order[]); })
      : Promise.resolve();
    request.catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path]);

  if (path !== "/account" && !section) return <section className="account-page"><h1>Sidan finns inte</h1><a href="/account">Till Mitt konto</a></section>;

  const activeOrder = orders.find(order => ["new", "preparing", "ready", "dispatched"].includes(order.status));
  const previousOrders = orders.filter(order => ["completed", "delivered", "cancelled"].includes(order.status));

  return <section className="account-page">
    {section ? <a className="account-back" href="/account"><ArrowLeft size={18} aria-hidden="true" /> Tillbaka</a> : <a className="account-back" href="/"><ArrowLeft size={18} aria-hidden="true" /> Till startsidan</a>}
    <h1>{section?.title ?? "Mitt konto"}</h1>
    {!section ? <nav className="account-links" aria-label="Kontosidor">
      {sections.map(item => <a href={item.path} key={item.path}>{item.title}<ChevronRight size={19} aria-hidden="true" /></a>)}
      <a href="/about">Om oss<ChevronRight size={19} aria-hidden="true" /></a>
      <a href="/contact">Kontakt<ChevronRight size={19} aria-hidden="true" /></a>
      <button type="button" onClick={async () => { await signOut(); location.assign("/"); }}>Logga ut</button>
    </nav> : null}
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
  </section>;
}
