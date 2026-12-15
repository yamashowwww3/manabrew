import { messages as englishMessages } from "@/i18n/locales/en/messages.po";
import { setupI18n } from "@lingui/core";
import { APP_LOCALES, type AppLocale } from "@/i18n/locales";

export const i18n = setupI18n({
  locale: "en",
  messages: { en: englishMessages },
});

let activationSequence = 0;

async function loadMessages(locale: AppLocale) {
  switch (locale) {
    case "ja":
      return import("@/i18n/locales/ja/messages.po");
    case "en":
      return { messages: englishMessages };
  }
}

export async function activateLocale(locale: AppLocale): Promise<void> {
  const sequence = ++activationSequence;
  const { messages } = await loadMessages(locale);
  if (sequence !== activationSequence) return;

  i18n.loadAndActivate({ locale, messages });
  document.documentElement.lang = locale;
  document.documentElement.dir = APP_LOCALES[locale].direction;
}
