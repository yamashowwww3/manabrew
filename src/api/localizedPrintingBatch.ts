import type { ScryfallLanguage } from "@/i18n/locales";
import type { ScryfallCard, ScryfallListResponse } from "@/types/scryfall";
import { SCRYFALL_API, scryfallFetch } from "./scryfall";

/** Scryfall rejects a search with more than twenty nested conditions. */
const LOCALIZED_BATCH_SIZE = 15;
const LOCALIZED_BATCH_DEBOUNCE_MS = 100;

type Printing = Pick<ScryfallCard, "set" | "collector_number">;

interface PendingPrinting {
  printing: Printing;
  promise: Promise<ScryfallCard | null>;
  resolve: (card: ScryfallCard | null) => void;
}

const pendingByLanguage = new Map<ScryfallLanguage, Map<string, PendingPrinting>>();

function printingKey(printing: Printing): string {
  return `${printing.set}::${printing.collector_number}`.toLowerCase();
}

async function fetchPrintings(
  printings: Printing[],
  language: ScryfallLanguage,
): Promise<Map<string, ScryfallCard>> {
  const wanted = printings.map((card) => `(e:${card.set} cn:"${card.collector_number}")`);
  const page = await scryfallFetch<ScryfallListResponse>(
    `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(`lang:${language} (${wanted.join(" or ")})`)}` +
      "&unique=prints&include_extras=true",
    `No ${language} printings found`,
  );
  return new Map(page.data.map((card) => [printingKey(card), card]));
}

async function flush(language: ScryfallLanguage): Promise<void> {
  const items = [...(pendingByLanguage.get(language)?.values() ?? [])];
  pendingByLanguage.delete(language);
  for (let index = 0; index < items.length; index += LOCALIZED_BATCH_SIZE) {
    const batch = items.slice(index, index + LOCALIZED_BATCH_SIZE);
    const found = await fetchPrintings(
      batch.map((item) => item.printing),
      language,
    ).catch(() => new Map<string, ScryfallCard>());
    for (const item of batch) item.resolve(found.get(printingKey(item.printing)) ?? null);
  }
}

/** The same printing in another language, or null when there is none. */
export function enqueueLocalizedPrinting(
  printing: Printing,
  language: ScryfallLanguage,
): Promise<ScryfallCard | null> {
  let pending = pendingByLanguage.get(language);
  if (!pending) {
    pending = new Map();
    pendingByLanguage.set(language, pending);
    setTimeout(() => void flush(language), LOCALIZED_BATCH_DEBOUNCE_MS);
  }
  const key = printingKey(printing);
  const queued = pending.get(key);
  if (queued) return queued.promise;
  let resolve!: (card: ScryfallCard | null) => void;
  const promise = new Promise<ScryfallCard | null>((done) => {
    resolve = done;
  });
  pending.set(key, { printing, promise, resolve });
  return promise;
}
