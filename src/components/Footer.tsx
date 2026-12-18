import { Mail, MapPin, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { textDirection, type Language } from "../i18n";

export function Footer({ inert = false }: { inert?: boolean }) {
  const { t, i18n } = useTranslation();
  const dir = textDirection(i18n.language as Language);
  return <footer id="contact" className="home-info" inert={inert}>
    <div className="home-info-grid">
      <nav className="home-links" aria-label="Snabblänkar">
        <h2 dir={dir}>{t("footer.quick")}</h2>
        <a href="/"><span dir={dir}>{t("nav.home")}</span></a>
        <a href="/menu"><span dir={dir}>{t("nav.menu")}</span></a>
        <a href="/about"><span dir={dir}>{t("nav.about")}</span></a>
        <a href="/contact"><span dir={dir}>{t("nav.contact")}</span></a>
      </nav>
      <section className="home-contact" aria-labelledby="footer-contact-title">
        <h2 id="footer-contact-title" dir={dir}>{t("nav.contact")}</h2>
        <a href="tel:011103358"><Phone aria-hidden="true" size={18} strokeWidth={2.3} /><span dir={dir}>{t("footer.phone")}: </span><bdi dir="ltr">011103358</bdi></a>
        <a href="mailto:Blodan17@gmail.com"><Mail aria-hidden="true" size={18} strokeWidth={2.3} /><span dir={dir}>{t("footer.email")}: </span><bdi dir="ltr">Blodan17@gmail.com</bdi></a>
        <a href="https://maps.app.goo.gl/zz8XnzbbCyZCgfGe7?g_st=it" target="_blank" rel="noreferrer"><MapPin aria-hidden="true" size={18} strokeWidth={2.3} /><span dir={dir}>{t("footer.address")}: </span><bdi dir="ltr">Stockholmsvägen 18</bdi></a>
        <div className="home-social-links">
          <a href="https://www.facebook.com/share/1Bkx4G3fua/?mibextid=wwXIfr" target="_blank" rel="noreferrer" aria-label="Öppna Alibabas Facebook-sida"><svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path fill="currentColor" d="M22 12A10 10 0 1 0 10.4 21.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.7-1.6 1.5v2h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z"/></svg></a>
          <span role="img" aria-label="Instagram, länk saknas" title="Instagram: länk saknas"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg></span>
          <span role="img" aria-label="TikTok, länk saknas" title="TikTok: länk saknas"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M16.6 2c.2 2.2 1.4 3.5 3.4 3.6v3.2a8.6 8.6 0 0 1-3.4-1v6.8c0 3.5-2.3 5.6-5.3 5.6a5.3 5.3 0 0 1 0-10.6c.4 0 .8 0 1.2.1v3.3a2.1 2.1 0 1 0 1 1.8V2h3.1Z"/></svg></span>
        </div>
      </section>
    </div>
    <div className="home-copyright"><p dir="ltr">© 2017 <span>Alibaba Restaurang</span></p><p dir={dir}>{t("footer.rights")}</p></div>
    <p className="footer-credit"><span dir={dir}>{t("footer.credit")}</span>{" "}<a href="https://bluemindwebservice.com" target="_blank" rel="noopener noreferrer">BlueMind Web Service</a></p>
  </footer>;
}
