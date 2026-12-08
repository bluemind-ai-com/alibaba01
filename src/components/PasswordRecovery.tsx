import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { recoverPassword, type RecoveryAction } from "./passwordRecoveryService";

type Stage = "email" | "code" | "password" | "success";
type Status = "idle" | "loading" | "success";
const stages: Stage[] = ["email", "code", "password", "success"];

export function PasswordRecovery({ active, stage, setStage, email, setEmail, onComplete, keyboardFocus }: {
  active: boolean; stage: Stage; setStage: (stage: Stage) => void; email: string;
  setEmail: (email: string) => void; onComplete: () => void; keyboardFocus: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [digits, setDigits] = useState(Array<string>(6).fill(""));
  const [remaining, setRemaining] = useState(59);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [shake, setShake] = useState(0);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const request = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    request.current += 1; busy.current = false; setStatus("idle"); setError("");
    if (!active) { setDigits(Array<string>(6).fill("")); setPassword(""); setConfirmation(""); }
  }, [active, stage]);
  useEffect(() => {
    if (!active || stage !== "code" || remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [active, stage, remaining]);

  async function perform(action: RecoveryAction) {
    if (busy.current) return;
    if (action === "save" && password !== confirmation) { setError("Lösenorden matchar inte."); return; }
    busy.current = true; const id = ++request.current; setError(""); setStatus("loading");
    const result = await recoverPassword(action, digits.join(""));
    if (id !== request.current) return;
    if (result === "unavailable") { busy.current = false; setStatus("idle"); setError("Tjänsten är inte tillgänglig just nu. Försök igen senare."); return; }
    if (result === "invalid_code") {
      busy.current = false; setStatus("idle"); setError("Fel kod. Försök igen."); setShake(value => value + 1); return;
    }
    setStatus("success");
    await new Promise(resolve => window.setTimeout(resolve, 350));
    if (id !== request.current) return;
    busy.current = false; setStatus("idle");
    if (action === "send") { setRemaining(59); setStage("code"); }
    else if (action === "verify") setStage("password");
    else if (action === "save") setStage("success");
    else setRemaining(59);
  }

  function setCode(index: number, value: string) {
    const numbers = value.replace(/\D/g, "");
    if (!numbers) { setDigits(previous => previous.map((digit, i) => i === index ? "" : digit)); return; }
    const next = [...digits];
    for (let i = 0; i < numbers.length && index + i < 6; i++) next[index + i] = numbers[i];
    setDigits(next); setError(""); inputs.current[Math.min(index + numbers.length, 5)]?.focus();
  }

  function button(label: string) {
    return <button className="auth-primary auth-submit" type="submit" disabled={status !== "idle"} aria-busy={status === "loading" || undefined}><span className="auth-submit-label" data-hidden={status !== "idle" || undefined}>{label}</span>{status === "loading" ? <LoaderCircle className="auth-submit-spinner" size={20} aria-hidden="true" /> : status === "success" ? <Check className="auth-submit-check" size={21} aria-hidden="true" /> : null}</button>;
  }
  const submit = (action: "send" | "verify" | "save") => (event: FormEvent) => { event.preventDefault(); void perform(action); };
  return <div className="recovery-pages" data-stage={stage}>
    {stages.map((page, index) => <section key={page} className="recovery-page" data-position={index < stages.indexOf(stage) ? "previous" : index > stages.indexOf(stage) ? "next" : "current"} aria-hidden={!active || stage !== page} inert={!active || stage !== page}>
      {page === "email" && <><h3>Glömt lösenord?</h3><p>Ange din e-postadress för att återställa ditt lösenord.</p><form className="auth-form" data-keyboard-focus={keyboardFocus || undefined} onSubmit={submit("send")}><label><span>E-post</span><input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>{button("Skicka kod")}{error && stage === page && <p className="auth-submit-error" role="alert">{error}</p>}</form></>}
      {page === "code" && <><h3>Verifiera din e-post</h3><p>Ange den sexsiffriga koden.</p><form className="auth-form" data-keyboard-focus={keyboardFocus || undefined} onSubmit={submit("verify")}><div className="recovery-code" key={shake} data-error={shake > 0 && !!error || undefined}>{digits.map((digit, i) => <input key={i} ref={element => { inputs.current[i] = element; }} aria-label={`Siffra ${i + 1}`} type="text" inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} value={digit} onChange={event => setCode(i, event.target.value)} onPaste={event => { event.preventDefault(); setCode(i, event.clipboardData.getData("text")); }} onKeyDown={event => { if (event.key === "Backspace" && !digits[i] && i > 0) { event.preventDefault(); setCode(i - 1, ""); inputs.current[i - 1]?.focus(); } }} />)}</div>{error && stage === page && <p className="auth-submit-error" role="alert">{error}</p>}<p className="recovery-resend"><span>{`00:${String(remaining).padStart(2, "0")}`}</span><br />Fick du ingen kod? <button type="button" disabled={remaining > 0 || status !== "idle"} onClick={() => void perform("resend")}>Skicka igen</button></p>{button("Verifiera")}</form></>}
      {page === "password" && <><h3>Nytt lösenord</h3><p>Välj ett nytt lösenord för ditt konto.</p><form className="auth-form" data-keyboard-focus={keyboardFocus || undefined} onSubmit={submit("save")}><label><span>Nytt lösenord</span><span className="auth-password-field"><input type={showPassword ? "text" : "password"} autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} /><button type="button" className="auth-password-toggle" aria-label={showPassword ? "Dölj lösenord" : "Visa lösenord"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button></span></label><label><span>Bekräfta lösenord</span><span className="auth-password-field"><input type={showConfirmation ? "text" : "password"} autoComplete="new-password" required value={confirmation} onChange={event => setConfirmation(event.target.value)} /><button type="button" className="auth-password-toggle" aria-label={showConfirmation ? "Dölj bekräftelse" : "Visa bekräftelse"} onClick={() => setShowConfirmation(!showConfirmation)}>{showConfirmation ? <EyeOff size={20} /> : <Eye size={20} />}</button></span></label>{button("Spara lösenord")}{error && stage === page && <p className="auth-submit-error" role="alert">{error}</p>}</form></>}
      {page === "success" && <><div className="recovery-success"><Check size={30} aria-hidden="true" /></div><h3>Lösenordet har ändrats!</h3><p>Du kan nu logga in med ditt nya lösenord.</p><button className="auth-primary" type="button" onClick={onComplete}>Logga in</button></>}
    </section>)}
  </div>;
}
