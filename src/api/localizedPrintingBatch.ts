import type { ScryfallLanguage } from "@/i18n/locales";
import type { ScryfallCard, ScryfallListResponse } from "@/types/scryfall";
import { SCRYFALL_API, scryfallFetch } from "./scryfall";

/** Scryfall rejects a search with more than twenty nested conditions. */
const LOCALIZED_BATCH_SIZE = 15;
const LOCALIZED_BATCH_DEBOUNCE_MS = 100;

type Printing = Pick<ScryfallCard, "set" | "collector_number">;

interface Lookup<T> {
  keyOf: (item: T) => string;
  cardKey: (card: ScryfallCard) => string;
  condition: (item: T) => string;
  unique: "prints" | "cards";
}

interface PendingLookup<T> {
  item: T;
  resolve: (card: ScryfallCard | null) => void;
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && error.message.endsWith("(HTTP 404)");
}

/**
 * Looks translated cards up many at a time and remembers the answers, above all
 * that a card has no translation, which every view would otherwise ask again.
 */
function translatedCardLookup<T>({ keyOf, cardKey, condition, unique }: Lookup<T>) {
  const known = new Map<string, ScryfallCard | null>();
  const asking = new Map<string, Promise<ScryfallCard | null>>();
  const pendingByLanguage = new Map<ScryfallLanguage, PendingLookup<T>[]>();

  async function fetchBatch(
    items: T[],
    language: ScryfallLanguage,
  ): Promise<Map<string, ScryfallCard>> {
    const query = `lang:${language} (${items.map(condition).join(" or ")})`;
    const page = await scryfallFetch<ScryfallListResponse>(
      `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(query)}` +
        `&unique=${unique}&include_extras=true`,
      `No ${language} printings found`,
    ).catch((error: unknown) => {
      if (isNotFound(error)) return { data: [] };
      throw error;
    });
    return new Map(page.data.map((card) => [cardKey(card), card]));
  }

  async function flush(language: ScryfallLanguage): Promise<void> {
    const waiting = pendingByLanguage.get(language) ?? [];
    pendingByLanguage.delete(language);
    for (let index = 0; index < waiting.length; index += LOCALIZED_BATCH_SIZE) {
      const batch = waiting.slice(index, index + LOCALIZED_BATCH_SIZE);
      const found = await fetchBatch(
        batch.map(({ item }) => item),
        language,
      ).catch(() => null);
      for (const { item, resolve } of batch) {
        const card = found?.get(keyOf(item)) ?? null;
        const key = `${language}:${keyOf(item)}`;
        if (found) known.set(key, card);
        asking.delete(key);
        resolve(card);
      }
    }
  }

  return (item: T, language: ScryfallLanguage): Promise<ScryfallCard | null> => {
    const key = `${language}:${keyOf(item)}`;
    const answer = known.get(key);
    if (answer !== undefined) return Promise.resolve(answer);
    const asked = asking.get(key);
    if (asked) return asked;
    const pending = pendingByLanguage.get(language) ?? [];
    if (pending.length === 0) {
      pendingByLanguage.set(language, pending);
      setTimeout(() => void flush(language), LOCALIZED_BATCH_DEBOUNCE_MS);
    }
    const promise = new Promise<ScryfallCard | null>((resolve) => {
      pending.push({ item, resolve });
    });
    asking.set(key, promise);
    return promise;
  };
}

function printingKey(printing: Printing): string {
  return `${printing.set}::${printing.collector_number}`.toLowerCase();
}

/** The same printing in another language, or null when there is none. */
export const enqueueLocalizedPrinting = translatedCardLookup<Printing>({
  keyOf: printingKey,
  cardKey: printingKey,
  condition: (card) => `(e:${card.set} cn:"${card.collector_number}")`,
  unique: "prints",
});

/** Any printing of a card in another language, or null when there is none. */
export const enqueueTranslatedCard = translatedCardLookup<string>({
  keyOf: (oracleId) => oracleId,
  cardKey: (card) => card.oracle_id,
  condition: (oracleId) => `oracleid:${oracleId}`,
  unique: "cards",
});
