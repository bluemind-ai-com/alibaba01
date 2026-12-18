import { useEffect, useRef, useState } from "react";
import { Check, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { selectLanguage, supportedLanguages, type Language } from "../i18n";
import "./LanguageSelector.css";

const languageNames: Record<Language, string> = {
  sv: "Svenska", en: "English", ar: "العربية", tr: "Türkçe", ku: "Kurdî",
  fr: "Français", es: "Español", de: "Deutsch", so: "Soomaali", fa: "فارسی",
};

export function LanguageSelector() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = supportedLanguages.find(language => language === i18n.resolvedLanguage) ?? "sv";

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        root.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);

  return <div className="language-selector" ref={root}>
    <button className="language-trigger" type="button" aria-label={t("language.label")} aria-expanded={open} aria-controls="language-options" onClick={() => setOpen(value => !value)}>
      <Globe size={20} aria-hidden="true" /><span>{current.toUpperCase()}</span>
    </button>
    {open && <div id="language-options" className="language-options" role="group" aria-label={t("language.label")}>
      {supportedLanguages.map(language => <button key={language} type="button" className="language-option" onClick={() => { void selectLanguage(language); setOpen(false); }}>
        <span lang={language} dir="auto">{languageNames[language]}</span>{current === language && <Check size={17} aria-label={t("language.current")} />}
      </button>)}
    </div>}
  </div>;
}
