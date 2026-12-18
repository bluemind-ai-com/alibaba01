import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type RefObject } from "react";
import { ArrowLeft, Check, Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import { PasswordRecovery } from "./PasswordRecovery";

type AuthMode = "login" | "signup";
type GoogleApi = { accounts: { id: {
  initialize: (options: { client_id: string; nonce: string; ux_mode: "popup"; callback: (response: { credential?: string }) => void }) => void;
  renderButton: (element: HTMLElement, options: { type: "standard"; theme: "outline"; size: "large"; text: "continue_with"; logo_alignment: "center"; width: number; locale: "sv" }) => void;
} } };
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
let googleScript: Promise<GoogleApi> | undefined;
function loadGoogle(): Promise<GoogleApi> {
  if (!googleScript) googleScript = new Promise<GoogleApi>((resolve, reject) => {
    const existing = (window as Window & { google?: GoogleApi }).google;
    if (existing) { resolve(existing); return; }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client?hl=sv";
    script.async = true;
    script.onload = () => {
      const api = (window as Window & { google?: GoogleApi }).google;
      if (api) resolve(api); else reject(new Error("Google Identity Services unavailable"));
    };
    script.onerror = () => reject(new Error("Google Identity Services unavailable"));
    document.head.appendChild(script);
  }).catch(error => { googleScript = undefined; throw error; });
  return googleScript;
}
type AuthResult = { ok: true } | { ok: false; reason: "invalid_credentials" | "unavailable" | "error" };

type AuthBottomSheetProps = {
  isOpen: boolean;
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  onDemoContinue?: () => void;
  onAuthenticate?: (mode: AuthMode, fields: FormData) => Promise<AuthResult>;
  onAuthenticated?: (mode: AuthMode) => void;
  onGoogleChallenge?: () => Promise<string>;
  onGoogleAuthenticate?: (credential: string) => Promise<void>;
};

export function AuthBottomSheet({ isOpen, mode, onModeChange, onClose, returnFocusRef, onAuthenticate, onAuthenticated, onGoogleChallenge, onGoogleAuthenticate }: AuthBottomSheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleHandlers = useRef({ onGoogleChallenge, onGoogleAuthenticate });
  googleHandlers.current = { onGoogleChallenge, onGoogleAuthenticate };
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const keyboardInputRef = useRef(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [authStatus, setAuthStatus] = useState<"idle" | "loading" | "success">("idle");
  const [authError, setAuthError] = useState("");
  const requestId = useRef(0);
  const inFlight = useRef(false);
  const [recovery, setRecovery] = useState(false);
  const [recoveryStage, setRecoveryStage] = useState<"email" | "code" | "password" | "success">("email");
  const [email, setEmail] = useState("");

  useEffect(() => {
    requestId.current += 1;
    inFlight.current = false;
    setAuthStatus("idle");
    setAuthError("");
  }, [isOpen, mode]);

  useEffect(() => { if (!isOpen) { setRecovery(false); setRecoveryStage("email"); } }, [isOpen]);

  useEffect(() => {
    if (!isOpen || recovery || !googleClientId) return;
    let active = true;
    void Promise.all([loadGoogle(), googleHandlers.current.onGoogleChallenge?.()]).then(([google, nonce]) => {
      if (!active || !nonce || !googleButtonRef.current) return;
      google.accounts.id.initialize({ client_id: googleClientId, nonce, ux_mode: "popup", callback: response => {
        if (!active || !response.credential) return;
        setAuthError("");
        void googleHandlers.current.onGoogleAuthenticate?.(response.credential).catch(error => {
          if (active) setAuthError(error instanceof Error ? error.message : "Google-inloggningen misslyckades. Försök igen.");
        });
      } });
      googleButtonRef.current.replaceChildren();
      google.accounts.id.renderButton(googleButtonRef.current, { type: "standard", theme: "outline", size: "large", text: "continue_with", logo_alignment: "center", width: Math.min(400, Math.floor(googleButtonRef.current.clientWidth)), locale: "sv" });
    }).catch(() => { if (active) setAuthError("Google-inloggning är inte tillgänglig just nu."); });
    return () => { active = false; googleButtonRef.current?.replaceChildren(); };
  }, [isOpen, recovery]);

  function returnToLogin(clearPasswords = false) {
    setRecovery(false);
    onModeChange("login");
    if (clearPasswords) sheetRef.current?.querySelectorAll<HTMLInputElement>('input[type="password"], input[name="password"], input[name="passwordConfirmation"]').forEach(input => { input.value = ""; });
  }

  function goBack() {
    if (recoveryStage === "email") returnToLogin();
    else if (recoveryStage === "code") setRecoveryStage("email");
    else if (recoveryStage === "password") setRecoveryStage("code");
    else returnToLogin(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    const id = ++requestId.current;
    const fields = new FormData(event.currentTarget);
    setAuthError("");
    setAuthStatus("loading");
    try {
      const result = onAuthenticate ? await onAuthenticate(mode, fields) : await new Promise<AuthResult>(resolve => setTimeout(() => resolve({ ok: false, reason: "unavailable" }), 320));
      if (id !== requestId.current) return;
      if (result.ok) {
        setAuthStatus("success");
        setTimeout(() => { if (id === requestId.current) onAuthenticated?.(mode); }, 350);
      } else {
        inFlight.current = false;
        setAuthStatus("idle");
        setAuthError(mode === "login" ? "Inloggningen misslyckades. Försök igen." : result.reason === "unavailable" ? "Tjänsten är inte tillgänglig just nu. Försök igen senare." : "Det gick inte att skapa kontot. Försök igen.");
      }
    } catch {
      if (id !== requestId.current) return;
      inFlight.current = false;
      setAuthStatus("idle");
      setAuthError(mode === "signup" ? "Det gick inte att skapa kontot. Försök igen." : "Inloggningen misslyckades. Försök igen.");
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    const sheet = sheetRef.current;
    const returnTarget = returnFocusRef.current;
    const scrollY = window.scrollY;
    const { position, top, width, overflow } = document.body.style;
    const rootOverflow = document.documentElement.style.overflow;
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previousTheme = themeColor?.content;
    if (themeColor) themeColor.content = "#f5efe6";
    // Fixed-body locking also prevents background rubber-banding on mobile Safari.
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    sheet?.querySelector<HTMLButtonElement>(".auth-sheet-close")?.focus({ preventScroll: true });

    function trapFocus(event: KeyboardEvent) {
      if (event.key !== "Tab" || !sheet) return;
      const controls = Array.from(sheet.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), input:not(:disabled), a[href]')).filter(control => !control.closest('[inert]') && control.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    sheet?.addEventListener("keydown", trapFocus);
    const pointer = () => { keyboardInputRef.current = false; setKeyboardFocus(false); };
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Tab") keyboardInputRef.current = true; };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", keyboard, true);
    return () => {
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("keydown", keyboard, true);
      sheet?.removeEventListener("keydown", trapFocus);
      document.body.style.position = position;
      document.body.style.top = top;
      document.body.style.width = width;
      document.body.style.overflow = overflow;
      document.documentElement.style.overflow = rootOverflow;
      if (themeColor && previousTheme) themeColor.content = previousTheme;
      window.scrollTo(0, scrollY);
      returnTarget?.focus({ preventScroll: true });
    };
  }, [isOpen, returnFocusRef]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const distance = event.clientY - start.y;
    setDragY(distance > Math.abs(event.clientX - start.x) ? Math.max(0, distance) : 0);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const distance = event.clientY - start.y;
    const threshold = Math.min(96, (sheetRef.current?.clientHeight ?? 480) * 0.2);
    gesture.current = null;
    setIsDragging(false);
    setDragY(0);
    if (!cancelled && distance > threshold && distance > Math.abs(event.clientX - start.x)) onClose();
  }

  return (
    <>
      <div className={`auth-overlay ${isOpen ? "is-open" : ""}`} aria-hidden="true" onClick={onClose} />
      <aside
        ref={sheetRef}
        className={`auth-sheet ${isOpen ? "is-open" : ""} ${isDragging ? "is-dragging" : ""}`}
        style={{ transform: isOpen && isDragging ? `translateY(${dragY}px)` : undefined }}
        role="dialog"
        aria-modal={isOpen || undefined}
        aria-hidden={!isOpen}
        inert={!isOpen}
        aria-labelledby="auth-sheet-title"
      >
        <div
          className="auth-sheet-handle"
          aria-hidden="true"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={event => endDrag(event)}
          onPointerCancel={event => endDrag(event, true)}
          onLostPointerCapture={event => endDrag(event, true)}
        ><span /></div>
        <div className="auth-sheet-heading">
          {recovery && <button className="auth-sheet-back" type="button" aria-label="Tillbaka" onClick={goBack}><ArrowLeft size={23} /></button>}
          <h2 id="auth-sheet-title">{recovery ? "Återställ lösenord" : mode === "login" ? "Logga in" : "Skapa konto"}</h2>
          <button className="auth-sheet-close" type="button" aria-label="Stäng inloggning" onClick={onClose}>
            <X aria-hidden="true" size={24} strokeWidth={2.6} />
          </button>
        </div>
        <div className="auth-sheet-body">
          <div className="auth-flow" data-recovery={recovery} onFocus={event => { if (event.target instanceof HTMLInputElement) setKeyboardFocus(keyboardInputRef.current); }} onBlur={event => { if (event.target instanceof HTMLInputElement) setKeyboardFocus(false); }}>
          <div className="auth-flow-login" inert={recovery} aria-hidden={recovery}>
          <div className="auth-tabs" role="tablist" aria-label="Inloggning och registrering" data-mode={mode}>
            <span className="auth-tabs-indicator" aria-hidden="true" />
            {(["login", "signup"] as const).map(tab => (
              <button
                key={tab}
                id={`auth-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={mode === tab}
                aria-controls="auth-panel"
                tabIndex={mode === tab ? 0 : -1}
                onClick={() => onModeChange(tab)}
                onKeyDown={event => {
                  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === "Home" ? "login" : event.key === "End" ? "signup" : mode === "login" ? "signup" : "login";
                  onModeChange(next);
                  document.getElementById(`auth-tab-${next}`)?.focus();
                }}
              >{tab === "login" ? "Logga in" : "Skapa konto"}</button>
            ))}
          </div>
          <div id="auth-panel" role="tabpanel" aria-labelledby={`auth-tab-${mode}`}>
            <form className="auth-form" data-keyboard-focus={keyboardFocus || undefined} onSubmit={submit} onFocus={event => { if (event.target instanceof HTMLInputElement) setKeyboardFocus(keyboardInputRef.current); }} onBlur={event => { if (event.target instanceof HTMLInputElement) setKeyboardFocus(false); }}>
              <label>
                <span>E-post</span>
                <input name="email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} />
              </label>
              <label>
                <span>Lösenord</span>
                <span className="auth-password-field"><input name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} /><button type="button" className="auth-password-toggle" aria-label={showPassword ? "Dölj lösenord" : "Visa lösenord"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button></span>
              </label>
              <div className="auth-mode-fields" data-mode={mode}>
                <div className="auth-mode-expand auth-confirm-expand" aria-hidden={mode !== "signup"} inert={mode !== "signup"}>
                  <div className="auth-mode-content">
                    <label>
                      <span>Bekräfta lösenord</span>
                      <span className="auth-password-field"><input name="passwordConfirmation" disabled={mode !== "signup"} type={showConfirmation ? "text" : "password"} autoComplete="new-password" /><button type="button" className="auth-password-toggle" aria-label={showConfirmation ? "Dölj bekräftelse" : "Visa bekräftelse"} aria-pressed={showConfirmation} onClick={() => setShowConfirmation(value => !value)}>{showConfirmation ? <EyeOff size={20} /> : <Eye size={20} />}</button></span>
                    </label>
                  </div>
                </div>
                <div className="auth-mode-expand auth-forgot-expand" aria-hidden={mode !== "login"} inert={mode !== "login"}>
                  <div className="auth-mode-content"><button className="auth-forgot" type="button" onClick={() => { setRecoveryStage("email"); setRecovery(true); }}>Glömt lösenord?</button></div>
                </div>
              </div>
              <button className="auth-primary auth-submit" type="submit" disabled={authStatus !== "idle"} aria-busy={authStatus === "loading" || undefined}><span className="auth-submit-label" data-hidden={authStatus !== "idle" || undefined}>{mode === "login" ? "Logga in" : "Skapa konto"}</span>{authStatus === "loading" ? <LoaderCircle className="auth-submit-spinner" size={20} aria-hidden="true" /> : authStatus === "success" ? <Check className="auth-submit-check" size={21} aria-hidden="true" /> : null}</button>
              {authError ? <p className="auth-submit-error" role="alert">{authError}</p> : null}
            </form>
            <div className="auth-separator"><span>eller</span></div>
            {googleClientId ? <div className="auth-google-slot" ref={googleButtonRef} aria-label="Fortsätt med Google" /> : <button className="auth-google" type="button" disabled title="Google-inloggning är inte tillgänglig ännu"><img src="/assets/google-mark.svg" alt="" width="20" height="20" />Fortsätt med Google</button>}
            <button className="auth-google auth-bankid" type="button" disabled aria-label="Fortsätt med BankID. Coming soon">
              <span className="auth-bankid-main"><span>Fortsätt med</span><img src="/assets/bankid-logo.svg" alt="BankID" /></span>
              <span className="auth-bankid-soon">Coming soon</span>
            </button>
          </div>
          </div>
          <div className="auth-flow-recovery" inert={!recovery} aria-hidden={!recovery}>
            <PasswordRecovery active={isOpen && recovery} stage={recoveryStage} setStage={setRecoveryStage} email={email} setEmail={setEmail} onComplete={() => returnToLogin(true)} keyboardFocus={keyboardFocus} />
          </div>
          </div>
        </div>
      </aside>
    </>
  );
}
