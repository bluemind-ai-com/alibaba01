import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bell, Camera, ChevronRight, ClipboardList, Heart, LogOut, MapPin, MessageCircle, Package, ShieldCheck, UserRound, X } from "lucide-react";
import { currentCustomer, customerAvatar, customerOrders, customerRequest, peekCustomerProfile, removeCustomerAvatar, saveCustomerProfile, sendCustomerComplaint, signOut, uploadCustomerAvatar } from "../customerAuth";
import { displayOrderNumber } from "../orderNumber";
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
type TestOrder = { reference: string; order_number?: number | string; status: string; created_at: string };

export function AccountPage({ path }: { path: string }) {
  const section = sections.find(item => item.path === path);
  const [profile, setProfile] = useState<Profile | null>(peekCustomerProfile);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const imageInput = useRef<HTMLInputElement>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [testOrders, setTestOrders] = useState<TestOrder[]>([]);
  const [loading, setLoading] = useState(!peekCustomerProfile());
  const [error, setError] = useState(false);
  const [sheet, setSheet] = useState<"feedback" | "logout" | null>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [closingSheet, setClosingSheet] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [profileStatus, setProfileStatus] = useState("");
  const [complaintType, setComplaintType] = useState<"complaint" | "suggestion" | "praise" | "other">("complaint");
  const [complaintOrder, setComplaintOrder] = useState("");
  const [complaintDetails, setComplaintDetails] = useState("");
  const [complaintStatus, setComplaintStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const closeSheet = () => {
    setClosingSheet(true);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => { setSheet(null); setClosingSheet(false); }, 180);
  };

  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);

  useEffect(() => {
    const dialog = sheetRef.current;
    if (sheet && dialog && !dialog.open) dialog.showModal();
    if (!sheet && dialog?.open) dialog.close();
    return () => { if (dialog?.open) dialog.close(); };
  }, [sheet]);

  useEffect(() => {
    let active = true;
    setLoading(path === "/account/profile" || path === "/account" ? !peekCustomerProfile() : true);
    setError(false);
    const request = path === "/account/profile" || path === "/account" ? currentCustomer().then(value => { if (active) { setProfile(value); setDraftName(value?.display_name ?? ""); setDraftPhone(value?.phone ?? ""); } })
      : path === "/account/orders" || path === "/account/active-order" ? Promise.all([
        customerOrders(),
        customerRequest("/my/mock-orders").then(async response => response.ok ? (await response.json() as { orders: TestOrder[] }).orders : []),
      ]).then(([value, mock]) => { if (active) { setOrders(value as Order[]); setTestOrders(mock); } })
      : Promise.resolve();
    request.catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path]);

  useEffect(() => {
    if (!profile?.has_avatar) { setAvatarUrl(null); return; }
    let active = true;
    let objectUrl: string | null = null;
    customerAvatar().then(url => { objectUrl = url; if (active) setAvatarUrl(url); else if (url) URL.revokeObjectURL(url); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [profile?.has_avatar, avatarRevision]);

  if (path !== "/account" && !section) return <section className="account-page"><h1>Sidan finns inte</h1><a href="/account">Till Mitt konto</a></section>;

  const activeOrder = orders.find(order => ["new", "preparing", "ready", "dispatched"].includes(order.status));
  const previousOrders = orders.filter(order => ["completed", "delivered", "cancelled"].includes(order.status));

  return <section className="account-page">
    {section ? <a className="account-back" href="/account"><ArrowLeft size={18} aria-hidden="true" /> Tillbaka</a> : null}
    <h1>{section?.title ?? "Mitt konto"}</h1>
    {!section ? <>
      <a className="account-profile-card" href="/account/profile">
        <span className="account-avatar" aria-hidden="true"><Avatar profile={profile} imageUrl={avatarUrl} /></span>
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
        { onClick: () => { setComplaintStatus(""); setSheet("feedback"); }, label: "Lämna feedback", icon: MessageCircle },
      ]} />
      <button className="account-logout" type="button" onClick={() => { setComplaintStatus(""); setSheet("logout"); }}><LogOut size={21} aria-hidden="true" />Logga ut</button>
      <p className="account-signature">Powered by <a href="https://bluemindwebservice.com" target="_blank" rel="noopener noreferrer">BlueMind</a></p>
    </> : null}
    {section && loading ? <p role="status">Laddar…</p> : null}
    {section && error ? <p role="alert">Uppgifterna kunde inte hämtas. Försök igen senare.</p> : null}
    {section?.path === "/account/profile" && !loading && !error ? <>
      <div className="account-profile-image">
        <div className="account-profile-image-frame"><Avatar profile={profile} imageUrl={avatarUrl} /><button type="button" className="account-camera" aria-label="Ändra profilbild" onClick={() => imageInput.current?.click()}><Camera size={19} aria-hidden="true" /></button></div>
        <input ref={imageInput} className="account-image-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (!file) return;
          setProfileStatus(""); setSubmitting(true);
          try { await uploadCustomerAvatar(file); setProfile(value => value ? { ...value, has_avatar: true } : value); setAvatarRevision(value => value + 1); setProfileStatus("Dina ändringar har sparats."); }
          catch (reason) { setProfileStatus(reason instanceof Error ? reason.message : "Profilbilden kunde inte sparas."); }
          finally { setSubmitting(false); }
        }} />
        <button type="button" className="account-image-change" onClick={() => imageInput.current?.click()} disabled={submitting}>Ändra profilbild</button>
        {profile?.has_avatar ? <button type="button" className="account-image-remove" disabled={submitting} onClick={async () => {
          setProfileStatus(""); setSubmitting(true);
          try { await removeCustomerAvatar(); setProfile(value => value ? { ...value, has_avatar: false } : value); setProfileStatus("Dina ändringar har sparats."); }
          catch (reason) { setProfileStatus(reason instanceof Error ? reason.message : "Profilbilden kunde inte tas bort."); }
          finally { setSubmitting(false); }
        }}>Ta bort bild</button> : null}
      </div>
      <form className="account-edit-form" onSubmit={async event => {
      event.preventDefault(); setProfileStatus(""); setSubmitting(true);
      try { const saved = await saveCustomerProfile(draftName.trim(), draftPhone.trim()); setProfile(value => value ? { ...value, ...saved } : saved); setProfileStatus("Dina ändringar har sparats."); }
      catch (reason) { setProfileStatus(reason instanceof Error ? reason.message : "Profilen kunde inte sparas."); }
      finally { setSubmitting(false); }
    }}>
      <label>Namn<input name="displayName" autoComplete="name" required maxLength={100} value={draftName} onChange={event => setDraftName(event.target.value)} /></label>
      <label>E-postadress<input type="email" value={profile?.email ?? ""} readOnly /></label>
      <label>Telefonnummer<input name="phone" type="tel" autoComplete="tel" inputMode="tel" minLength={6} maxLength={30} pattern="[+0-9 ()-]*" value={draftPhone} onChange={event => setDraftPhone(event.target.value)} /></label>
      <button type="submit" disabled={submitting}>{submitting ? "Sparar…" : "Spara ändringar"}</button>
      {profileStatus ? <p className="account-save-status" role="status">{profileStatus}</p> : null}
    </form></> : null}
    {section?.path === "/account/orders" && !loading && !error && testOrders.length > 0 ? <ul className="account-order-list">
      {testOrders.map(order => <li key={order.reference}><a href={`/demo/order/${encodeURIComponent(order.reference)}`}>{displayOrderNumber(order.order_number, order.reference)} · Testläge</a><span>{new Date(order.created_at).toLocaleDateString("sv-SE")}</span></li>)}
    </ul> : null}
    {section?.path === "/account/orders" && !loading && !error ? previousOrders.length ? <ul className="account-order-list">
      {previousOrders.map(order => <li key={order.id}><span>#{order.order_number}</span><span>{new Date(order.created_at).toLocaleDateString("sv-SE")}</span><button type="button" disabled title="Tillgängligt när beställningsfunktionen är klar">Beställ igen</button></li>)}
    </ul> : testOrders.length ? null : <p>Du har inga tidigare beställningar.</p> : null}
    {section?.path === "/account/active-order" && !loading && !error ? <p>{activeOrder ? `Beställning #${activeOrder.order_number}` : testOrders.some(order => order.status !== "delivered") ? <a href={`/demo/order/${encodeURIComponent(testOrders.find(order => order.status !== "delivered")!.reference)}`}>Följ din testbeställning</a> : "Du har ingen aktiv beställning."}</p> : null}
    {section?.path === "/account/addresses" && !loading ? <p>Du har inga sparade adresser.</p> : null}
    {section?.path === "/account/favorites" && !loading ? <p>Du har inga favoriter än.</p> : null}
    {section?.path === "/account/notifications" ? <p>Aviseringsinställningar är inte tillgängliga ännu.</p> : null}
    {section?.path === "/account/security" ? <p>Kontakta oss om du behöver hjälp med säkerhet eller integritet för ditt konto.</p> : null}
    <dialog className={`account-sheet${sheet === "logout" ? " account-confirm" : ""}${closingSheet ? " is-closing" : ""}`} ref={sheetRef} onClose={() => { setSheet(null); setClosingSheet(false); }} onCancel={event => { event.preventDefault(); closeSheet(); }} onClick={event => { if (event.target === sheetRef.current) closeSheet(); }}>
      <div className="account-sheet-body">
        {sheet === "logout" ? <>
          <LogOut className="account-confirm-icon" size={28} aria-hidden="true" />
          <h2>Är du säker?</h2>
          <p>Vill du logga ut från ditt konto?</p>
          <div className="account-confirm-actions">
            <button type="button" className="account-confirm-logout" disabled={submitting} onClick={async () => { setSubmitting(true); try { await signOut(); location.assign("/"); } catch { setComplaintStatus("Det gick inte att logga ut. Försök igen."); setSubmitting(false); } }}>Logga ut</button>
            <button type="button" onClick={closeSheet} disabled={submitting}>Avbryt</button>
          </div>
          {complaintStatus ? <p role="alert">{complaintStatus}</p> : null}
        </> : <button className="account-sheet-close" type="button" aria-label="Stäng" onClick={closeSheet}><X size={22} /></button>}
        {sheet === "feedback" ? <form onSubmit={async event => {
          event.preventDefault(); setComplaintStatus(""); setSubmitting(true);
          try {
            await sendCustomerComplaint(complaintType, complaintDetails.trim(), complaintOrder ? Number(complaintOrder) : undefined);
            setComplaintDetails(""); setComplaintOrder(""); setComplaintStatus("Din feedback har skickats.");
          } catch (reason) { setComplaintStatus(reason instanceof Error ? reason.message : "Din feedback kunde inte skickas."); }
          finally { setSubmitting(false); }
        }}>
          <h2>Lämna feedback</h2>
          <p className="account-sheet-customer">{profile?.display_name}<br />{profile?.email}</p>
          <label>Typ av meddelande<select value={complaintType} onChange={event => setComplaintType(event.target.value as typeof complaintType)}><option value="complaint">Klagomål</option><option value="suggestion">Förslag</option><option value="praise">Beröm</option><option value="other">Övrigt</option></select></label>
          <label>Ordernummer (valfritt)<input type="number" min="1" inputMode="numeric" value={complaintOrder} onChange={event => setComplaintOrder(event.target.value)} /></label>
          <label>Ditt meddelande<textarea required minLength={10} maxLength={2000} rows={7} value={complaintDetails} onChange={event => setComplaintDetails(event.target.value)} /></label>
          <button type="submit" disabled={submitting}>{submitting ? "Skickar…" : "Skicka"}</button>
          {complaintStatus ? <p role="status">{complaintStatus}</p> : null}
        </form> : null}
      </div>
    </dialog>
  </section>;
}

type AccountRow = { href?: string; onClick?: () => void; label: string; icon: typeof Package };

function Avatar({ profile, imageUrl }: { profile: Profile | null; imageUrl: string | null }) {
  const initial = profile?.display_name?.trim().charAt(0).toLocaleUpperCase("sv-SE") || <UserRound size={25} />;
  const src = imageUrl || (!profile?.has_avatar ? profile?.google_picture_url : null);
  return <>{initial}{src ? <img src={src} alt="" onError={event => { event.currentTarget.style.display = "none"; }} /> : null}</>;
}

function AccountGroup({ title, rows }: { title: string; rows: AccountRow[] }) {
  return <section className="account-group" aria-label={title}>
    <h2>{title}</h2>
    <nav className="account-group-card" aria-label={title}>
      {rows.map(({ href, onClick, label, icon: Icon }) => {
        const content = <><Icon size={21} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span><ChevronRight size={18} aria-hidden="true" /></>;
        return href ? <a href={href} key={label}>{content}</a> : <button type="button" onClick={onClick} key={label}>{content}</button>;
      })}
    </nav>
  </section>;
}
