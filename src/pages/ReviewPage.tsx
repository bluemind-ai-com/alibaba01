import { useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import "./review.css";

const endpoint = "https://alibaba-backend-p1zo.onrender.com/api/v1/reviews";

export function ReviewPage() {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rating || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment, name }), cache: "no-store" });
      if (!response.ok) {
        if (response.status === 429) throw new Error("Du har redan lämnat ett omdöme nyligen. Tack för din återkoppling!");
        throw new Error("Det gick inte att skicka omdömet. Försök igen.");
      }
      const result: { status?: string } = await response.json();
      if (result.status !== "pending") throw new Error("Det gick inte att bekräfta omdömet. Försök igen.");
      setSent(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Något gick fel. Försök igen."); }
    finally { setBusy(false); }
  }
  return <main className="review-page"><div className="review-content">
    <img className="review-logo" src="/assets/alibaba-logo-transparent.png" alt="Alibaba Restaurant" width="100" height="100" />
    {sent ? <section role="status" className="review-thanks"><h1>Tack för ditt omdöme!</h1><p>Vi uppskattar att du tog dig tid att dela din upplevelse.</p></section>
      : <><h1>Hur var ditt besök?</h1><form onSubmit={submit}>
        <fieldset className="review-stars"><legend>Välj betyg</legend><div>{[1, 2, 3, 4, 5].map(value =>
          <button type="button" key={value} aria-label={`${value} ${value === 1 ? "stjärna" : "stjärnor"}`} aria-pressed={rating === value}
            onClick={() => setRating(value)}><Star size={38} fill={value <= rating ? "currentColor" : "none"} /></button>)}</div></fieldset>
        <label htmlFor="review-comment">Kommentar <span>(valfritt)</span></label>
        <textarea id="review-comment" value={comment} onChange={event => setComment(event.target.value)} maxLength={2000} rows={5} />
        <label htmlFor="review-name">Namn <span>(valfritt)</span></label>
        <input id="review-name" value={name} onChange={event => setName(event.target.value)} maxLength={100} />
        {error && <p className="review-error" role="alert">{error}</p>}
        <button className="review-submit" type="submit" disabled={!rating || busy}>{busy ? "Skickar…" : "Skicka omdöme"}</button>
      </form></>}
  </div></main>;
}
