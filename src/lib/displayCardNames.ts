import { localizedCardName } from "@/lib/localizedCardText";
import { peekCard, useScryfallStore } from "@/stores/useScryfallStore";

export function displayCardName(name: string): string {
  return localizedCardName(peekCard(useScryfallStore.getState().cards, { name }), name);
}

/** Loads the printed names the store does not hold yet, and tells whether any arrived. */
export async function loadCardNames(names: readonly string[]): Promise<boolean> {
  const { cards, getCard } = useScryfallStore.getState();
  const missing = names.filter((name) => !peekCard(cards, { name }));
  const loaded = await Promise.allSettled(missing.map((name) => getCard({ name })));
  return loaded.some((result) => result.status === "fulfilled");
}
