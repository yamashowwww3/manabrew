import type { Deck } from "@/protocol/deck";

export type AiOpponentRef =
  | { kind: "random" }
  | { kind: "preset"; id: string }
  | { kind: "saved"; id: string };

export interface ResolvedAiOpponent {
  id: string;
  deck: Deck;
  source: "preset" | "saved";
}

interface ResolveAiOpponentArgs {
  presets: Deck[];
  savedDecks: { id: string; deck: Deck }[];
  formatId: string;
  last: AiOpponentRef | null;
}

function hasCards(deck: Deck): boolean {
  return deck.cards.length > 0 || (deck.commanders?.length ?? 0) > 0;
}

export function resolveAiOpponent({
  presets,
  savedDecks,
  formatId,
  last,
}: ResolveAiOpponentArgs): ResolvedAiOpponent | null {
  const pool = presets.filter((deck) => (deck.format ?? "standard") === formatId && hasCards(deck));
  const registered = savedDecks.filter(
    (entry) => (entry.deck.format ?? "standard") === formatId && hasCards(entry.deck),
  );
  if (registered.length > 0) {
    const saved =
      registered.find((entry) => last?.kind === "saved" && entry.id === last.id) ??
      registered[Math.floor(Math.random() * registered.length)]!;
    return { id: saved.id, deck: saved.deck, source: "saved" };
  }
  if (last?.kind === "preset") {
    const preset = pool.find((deck) => (deck.id ?? deck.name) === last.id);
    if (preset) return { id: preset.id ?? preset.name, deck: preset, source: "preset" };
  }
  const random = pool[Math.floor(Math.random() * pool.length)];
  return random ? { id: random.id ?? random.name, deck: random, source: "preset" } : null;
}
