export const APP_LOCALES = {
  en: {
    label: "English",
    direction: "ltr",
    scryfallLanguage: "en",
  },
  ja: {
    label: "日本語",
    direction: "ltr",
    scryfallLanguage: "ja",
  },
} as const;

export type AppLocale = keyof typeof APP_LOCALES;
export type AppLanguagePreference = "system" | AppLocale;
export type ScryfallLanguage =
  | "en"
  | "es"
  | "fr"
  | "de"
  | "it"
  | "pt"
  | "ja"
  | "ko"
  | "ru"
  | "zhs"
  | "zht";

export const DEFAULT_LOCALE: AppLocale = "ja";
/** The language Scryfall answers in unless asked otherwise, not the app's default. */
export const DEFAULT_SCRYFALL_LANGUAGE: ScryfallLanguage = "en";
const REGISTERED_LOCALES = Object.keys(APP_LOCALES) as AppLocale[];

export function resolveAppLocale(languages: readonly string[]): AppLocale {
  for (const language of languages) {
    const normalized = language.replaceAll("_", "-").toLowerCase();
    const exact = REGISTERED_LOCALES.find((locale) => locale.toLowerCase() === normalized);
    if (exact) return exact;
    const base = normalized.split("-")[0];
    const baseLocale = REGISTERED_LOCALES.find((locale) => locale.toLowerCase() === base);
    if (baseLocale) return baseLocale;
  }
  return DEFAULT_LOCALE;
}

export function resolveLanguagePreference(preference: AppLanguagePreference): AppLocale {
  if (preference !== "system") return preference;
  return resolveAppLocale(typeof navigator === "undefined" ? [] : navigator.languages);
}
