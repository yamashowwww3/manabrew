import type { ScryfallCard } from "@/types/scryfall";

const READING = /\s*（[ぁ-ゖー]+）\s*/g;

type Printed = Pick<ScryfallCard, "printed_name" | "printed_text" | "printed_type_line">;

function strip(printed: Printed): void {
  if (printed.printed_name) printed.printed_name = printed.printed_name.replace(READING, "");
  if (printed.printed_text) printed.printed_text = printed.printed_text.replace(READING, "");
  if (printed.printed_type_line)
    printed.printed_type_line = printed.printed_type_line.replace(READING, "");
}

/** Some Japanese printings reach Scryfall with the reading of every kanji typed into the text. */
export function dropReadings<T>(body: T): T {
  const { data } = (body ?? {}) as { data?: unknown };
  for (const card of (Array.isArray(data) ? data : [body]) as (ScryfallCard | null)[]) {
    if (typeof card !== "object" || card === null) continue;
    strip(card);
    card.card_faces?.forEach(strip);
  }
  return body;
}
