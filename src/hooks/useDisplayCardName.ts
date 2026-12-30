import { useEffect, useState } from "react";
import { getTranslatedCard } from "@/api/scryfall";
import { DEFAULT_SCRYFALL_LANGUAGE } from "@/i18n/locales";
import { localizedCardName } from "@/lib/localizedCardText";
import { useCard, useScryfallStore } from "@/stores/useScryfallStore";
import type { ScryfallCard } from "@/types/scryfall";

export function useDisplayCardName(name: string | undefined): string {
  const info = useCard(name ? { name } : null)?.info;
  const translated = useTranslatedCard(info);
  return name ? localizedCardName(translated ?? info, name) : "";
}

/** The card in the player's language, for a printing that only exists in another one. */
function useTranslatedCard(info: ScryfallCard | undefined): ScryfallCard | null {
  const locale = useScryfallStore((state) => state.locale);
  const [translated, setTranslated] = useState<ScryfallCard | null>(null);
  const needed = info && locale !== DEFAULT_SCRYFALL_LANGUAGE && info.lang !== locale ? info : null;
  useEffect(() => {
    if (!needed) return;
    let active = true;
    void getTranslatedCard(needed, locale).then((card) => {
      if (active) setTranslated(card);
    });
    return () => {
      active = false;
    };
  }, [needed, locale]);
  return needed && translated?.oracle_id === needed.oracle_id ? translated : null;
}
