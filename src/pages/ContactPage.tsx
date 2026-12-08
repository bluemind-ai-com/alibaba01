import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Clock, LoaderCircle, Mail, MapPin, Navigation, Phone, Send } from "lucide-react";
import "../styles/contact.css";
import { useNavigationDraft } from "../hooks/useNavigationDraft";

const googleMapsUrl = "https://maps.app.goo.gl/zz8XnzbbCyZCgfGe7?g_st=it";
const googleMapsEmbedUrl = "https://www.google.com/maps?q=Ali%20Baba%20resturang%20%26%20Pizzaria%2C%20Stockholmsv%C3%A4gen%2018%2C%20602%2017%20Norrk%C3%B6ping&ftid=0x46593a33e8b252b1:0x3363eb694b6ccaf5&output=embed";

export function ContactPage() {
  const [draft, setDraft] = useNavigationDraft("contact:form", { name: "", email: "", message: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const keyboardInput = useRef(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const pointer = () => { keyboardInput.current = false; setKeyboardFocus(false); };
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Tab") keyboardInput.current = true; };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", keyboard, true);
    return () => { mounted.current = false; document.removeEventListener("pointerdown", pointer, true); document.removeEventListener("keydown", keyboard, true); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    if (!import.meta.env.DEV) return; // Keep the existing mail-client submission in production.
    event.preventDefault();
    if (busy.current) return;
    busy.current = true; setStatus("loading");
    await new Promise(resolve => window.setTimeout(resolve, 600));
    if (!mounted.current) return;
    setStatus(new URLSearchParams(window.location.search).get("contact-test") === "success" ? "success" : "error");
    busy.current = false;
  }
  return (
    <div className="contact-page" aria-labelledby="contact-page-title">
      <section className="contact-hero">
        <h1 id="contact-page-title">Kontakta oss</h1>
        <p>Vi hjälper dig gärna och svarar på dina frågor.</p>
      </section>

      <section className="contact-details" aria-labelledby="contact-details-title">
        <h2 id="contact-details-title">Kontaktuppgifter</h2>

        <a href="tel:011103358" className="contact-detail-row">
          <span className="contact-detail-icon"><Phone aria-hidden="true" size={20} strokeWidth={1.8} /></span>
          <span className="contact-detail-text">
            <span>Telefon</span>
            <bdi dir="ltr">011103358</bdi>
          </span>
          <ArrowUpRight className="contact-detail-arrow" aria-hidden="true" size={17} />
        </a>

        <a href="mailto:Blodan17@gmail.com" className="contact-detail-row">
          <span className="contact-detail-icon"><Mail aria-hidden="true" size={20} strokeWidth={1.8} /></span>
          <span className="contact-detail-text">
            <span>E-post</span>
            <bdi dir="ltr">Blodan17@gmail.com</bdi>
          </span>
          <ArrowUpRight className="contact-detail-arrow" aria-hidden="true" size={17} />
        </a>

        <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="contact-detail-row" aria-label="Restaurangens adress på Google Maps">
          <span className="contact-detail-icon"><MapPin aria-hidden="true" size={20} strokeWidth={1.8} /></span>
          <span className="contact-detail-text">
            <span>Adress</span>
            <bdi dir="ltr">Stockholmsvägen 18, 602 17 Norrköping</bdi>
          </span>
          <ArrowUpRight className="contact-detail-arrow" aria-hidden="true" size={17} />
        </a>
        <div className="contact-detail-row">
          <span className="contact-detail-icon"><Clock aria-hidden="true" size={20} strokeWidth={1.8} /></span>
          <span className="contact-detail-text"><span>Öppettider</span><span>Måndag – Söndag, 09:00 – 21:00</span></span>
        </div>
      </section>

      <form
        className="contact-form"
        aria-labelledby="contact-form-title"
        action="mailto:Blodan17@gmail.com"
        method="post"
        encType="text/plain"
        data-keyboard-focus={keyboardFocus || undefined}
        onFocus={event => { if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) setKeyboardFocus(keyboardInput.current); }}
        onBlur={event => { if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) setKeyboardFocus(false); }}
        onSubmit={submit}
      >
        <h2 id="contact-form-title">Skicka ett meddelande</h2>

        <label>
          <span>Namn</span>
          <input name="name" type="text" autoComplete="name" required value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
        </label>

        <label>
          <span>E-post</span>
          <input name="email" type="email" autoComplete="email" required value={draft.email} onChange={event => setDraft({ ...draft, email: event.target.value })} />
        </label>

        <label>
          <span>Meddelande</span>
          <textarea name="message" rows={5} required value={draft.message} onChange={event => setDraft({ ...draft, message: event.target.value })} />
        </label>

        <button type="submit" disabled={status === "loading" || status === "success"} aria-busy={status === "loading" || undefined}>
          <span className="contact-submit-label" data-hidden={status === "loading" || status === "success" || undefined}><Send aria-hidden="true" size={18} strokeWidth={1.8} />Skicka meddelande</span>
          {status === "loading" ? <LoaderCircle className="contact-submit-indicator contact-submit-spinner" aria-hidden="true" size={20} /> : status === "success" ? <Check className="contact-submit-indicator contact-submit-check" aria-hidden="true" size={20} /> : null}
        </button>
        {status === "success" && <p className="contact-feedback" role="status">Tack för ditt meddelande! Vi återkommer så snart som möjligt.</p>}
        {status === "error" && <p className="contact-feedback contact-feedback-error" role="alert">Något gick fel. Försök igen.</p>}
      </form>

      <section className="contact-map-section" aria-label="Restaurangens plats på Google Maps">
        <h2>Hitta till oss</h2>
        <iframe
          className="contact-map-frame"
          title="Alibaba restaurang på Google Maps"
          src={googleMapsEmbedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />

        <div className="contact-map-meta">
          <address>Stockholmsvägen 18<br />602 17 Norrköping</address>
          <a className="contact-map-link" href={googleMapsUrl} target="_blank" rel="noreferrer">
            <Navigation aria-hidden="true" size={16} strokeWidth={1.8} />
            <span>Öppna i <bdi dir="ltr">Google Maps</bdi></span>
          </a>
        </div>
      </section>
    </div>
  );
}
