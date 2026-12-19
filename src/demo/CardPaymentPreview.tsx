export function CardPaymentPreview({ brand }: { brand: "visa" | "mastercard" }) {
  return <section className="checkout-card-preview" aria-labelledby="card-payment-title">
    <div className="checkout-card-heading">
      <h2 id="card-payment-title">{brand === "visa" ? "Visa" : "Mastercard"} · Testläge</h2>
      <span className="checkout-payment-marks" aria-hidden="true">
        <img className={`checkout-payment-mark checkout-payment-mark--${brand}`} src={`/assets/payments/${brand === "visa" ? "visa.svg" : "mastercard.png"}`} alt="" />
      </span>
    </div>
    <div className="checkout-card-fields" aria-label="Fiktiva testuppgifter">
      <label><span>Kortnummer</span><input type="text" value="0000 0000 0000 0000" readOnly tabIndex={-1} autoComplete="off" /></label>
      <div className="checkout-card-field-row">
        <label><span>Utgångsdatum</span><input type="text" value="12/30" readOnly tabIndex={-1} autoComplete="off" /></label>
        <label><span>CVC</span><input type="text" value="000" readOnly tabIndex={-1} autoComplete="off" /></label>
      </div>
    </div>
    <p className="demo-muted">Endast fiktiva uppgifter. Ange aldrig ett riktigt kortnummer.</p>
  </section>;
}
