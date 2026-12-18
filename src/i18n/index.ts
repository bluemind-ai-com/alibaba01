import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import swedish from "./locales/sv.json";

export const supportedLanguages = ["sv", "en", "ar", "tr", "ku", "fr", "es", "de", "so", "fa"] as const;
export type Language = (typeof supportedLanguages)[number];
const loaders: Record<Exclude<Language, "sv">, () => Promise<{ default: typeof swedish }>> = {
  en: () => import("./locales/en.json"), ar: () => import("./locales/ar.json"),
  tr: () => import("./locales/tr.json"), ku: () => import("./locales/ku.json"),
  fr: () => import("./locales/fr.json"), es: () => import("./locales/es.json"),
  de: () => import("./locales/de.json"), so: () => import("./locales/so.json"),
  fa: () => import("./locales/fa.json"),
};

// The language selector is intentionally not exposed until all user-facing text is translated.
export const i18n = i18next.createInstance();
export async function initializeI18n() {
  if (!i18n.isInitialized) await i18n.use(initReactI18next).init({ resources: { sv: { translation: swedish } }, lng: "sv", fallbackLng: "sv", interpolation: { escapeValue: false } });
  return i18n;
}
export async function selectLanguage(language: Language) {
  await initializeI18n();
  if (language !== "sv" && !i18n.hasResourceBundle(language, "translation")) {
    const resource = await loaders[language]();
    i18n.addResourceBundle(language, "translation", resource.default);
  }
  await i18n.changeLanguage(language);
  document.documentElement.lang = language;
  document.documentElement.dir = "ltr";
  try { localStorage.setItem("alibaba-language", language); } catch { /* Storage can be unavailable. */ }
}
export function storedLanguage(): Language {
  try { const saved = localStorage.getItem("alibaba-language"); return supportedLanguages.find(language => language === saved) ?? "sv"; } catch { return "sv"; }
}
export function textDirection(language: Language) { return language === "ar" || language === "fa" ? "rtl" : "ltr"; }
