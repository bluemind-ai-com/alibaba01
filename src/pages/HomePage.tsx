import { navigate } from "../navigation";

export function HomePage() {
  return (
    <div className="home-intro" aria-label="Alibaba restaurang, startsida">
      <section aria-labelledby="home-title">
        <div>
          <h1 id="home-title">
            <img className="home-logo" src="/assets/alibaba-logo-transparent.png" alt="" width="1280" height="1280" />
            <span className="home-restaurant-name">Alibaba Restaurang</span>
          </h1>
          <p className="home-description">Utsökt shawarma med en smak du aldrig glömmer.</p>
        </div>
      </section>

      <section className="home-order-actions" aria-label="Meny och beställning">
        <p>
          <button className="home-order-primary" type="button" onClick={() => navigate("/menu")}>
            <span>Se menyn &amp; beställ</span>
          </button>
        </p>
      </section>

      <section className="home-hours" aria-labelledby="home-hours-title">
        <h2 id="home-hours-title">Öppettider</h2>
        <p>Måndag – Söndag</p>
        <p>09:00 – 21:00</p>
      </section>

      <section className="home-location" aria-labelledby="home-location-title">
        <h2 id="home-location-title">Hitta oss</h2>
        <iframe
          title="Alibaba restaurang på Google Maps"
          src="https://www.google.com/maps?q=Ali%20Baba%20resturang%20%26%20Pizzaria%2C%20Stockholmsv%C3%A4gen%2018%2C%20602%2017%20Norrk%C3%B6ping&ftid=0x46593a33e8b252b1:0x3363eb694b6ccaf5&output=embed"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
        <address>Stockholmsvägen 18<br />602 17 Norrköping</address>
        <a href="https://maps.app.goo.gl/zz8XnzbbCyZCgfGe7?g_st=it" target="_blank" rel="noreferrer">Öppna i Google Maps ↗</a>
      </section>
    </div>
  );
}
