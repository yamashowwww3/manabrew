import { PreferenceCard } from "@/components/settings/PreferenceCard";
import { AppSelect, AppSelectOption } from "@/components/ui/AppSelect";
import { APP_LOCALES, resolveLanguagePreference, type AppLanguagePreference } from "@/i18n/locales";
import { usePreferencesStore } from "@/stores/usePreferencesStore";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

export function LanguagePreferenceCard() {
  const appLanguage = usePreferencesStore((state) => state.appLanguage);
  const setAppLanguage = usePreferencesStore((state) => state.setAppLanguage);
  const activeLocale = resolveLanguagePreference(appLanguage);

  return (
    <PreferenceCard
      title={i18n._(msg`Language`)}
      description={i18n._(msg`Changes menus and card printings when a translation is available.`)}
      value={APP_LOCALES[activeLocale].label}
    >
      <AppSelect
        value={appLanguage}
        onValueChange={(value) => setAppLanguage(value as AppLanguagePreference)}
        aria-label={i18n._(msg`Application language`)}
        className="min-h-9 w-full rounded-md border border-input bg-background px-2 text-ui-label touch:min-h-11"
      >
        <AppSelectOption value="system">{i18n._(msg`Use system language`)}</AppSelectOption>
        {Object.entries(APP_LOCALES).map(([locale, { label }]) => (
          <AppSelectOption key={locale} value={locale}>
            {label}
          </AppSelectOption>
        ))}
      </AppSelect>
      {appLanguage === "system" && (
        <p className="text-ui-meta text-muted-foreground">
          {i18n._(msg`Currently using ${APP_LOCALES[activeLocale].label}`)}
        </p>
      )}
    </PreferenceCard>
  );
}
