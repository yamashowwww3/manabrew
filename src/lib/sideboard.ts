import type { Deck, DeckCard } from "@/protocol/deck";
import { MATCH_TEXT } from "@/lib/matchText";

export interface SideboardDiffEntry {
  name: string;
  count: number;
}

export interface SideboardDiff {
  cardsIn: SideboardDiffEntry[];
  cardsOut: SideboardDiffEntry[];
}

export interface SideboardValidation {
  valid: boolean;
  errors: string[];
}

/** Card identity for sideboarding: printing-level, ignoring the
 *  per-occurrence id, foil and cosmetics. */
export function sideboardCardKey(card: DeckCard): string {
  const { name, setCode, cardNumber } = card.identity;
  return `${name.toLowerCase()}::${setCode.toLowerCase()}::${cardNumber.toLowerCase()}`;
}

function countByKey(cards: DeckCard[]): Map<string, { name: string; count: number }> {
  const counts = new Map<string, { name: string; count: number }>();
  for (const card of cards) {
    const key = sideboardCardKey(card);
    const existing = counts.get(key);
    if (existing) existing.count++;
    else counts.set(key, { name: card.identity.name, count: 1 });
  }
  return counts;
}

export function validateSideboardSwap(
  registered: Deck,
  candidate: Deck,
  rules: { minDeckSize: number; sideboardMax: number },
): SideboardValidation {
  const errors: string[] = [];
  if (candidate.cards.length < rules.minDeckSize) {
    errors.push(MATCH_TEXT.mainTooSmall(rules.minDeckSize));
  }
  if (candidate.sideboard.length > rules.sideboardMax) {
    errors.push(MATCH_TEXT.sideboardTooLarge(rules.sideboardMax));
  }
  const registeredCounts = countByKey([...registered.cards, ...registered.sideboard]);
  const candidateCounts = countByKey([...candidate.cards, ...candidate.sideboard]);
  let sameMultiset = registeredCounts.size === candidateCounts.size;
  if (sameMultiset) {
    for (const [key, entry] of registeredCounts) {
      if (candidateCounts.get(key)?.count !== entry.count) {
        sameMultiset = false;
        break;
      }
    }
  }
  if (!sameMultiset) errors.push(MATCH_TEXT.invalidMultiset);
  return { valid: errors.length === 0, errors };
}

/** In/out relative to the deck played in the previous game. */
export function sideboardDiff(previous: Deck, next: Deck): SideboardDiff {
  const before = countByKey(previous.cards);
  const after = countByKey(next.cards);
  const cardsIn: SideboardDiffEntry[] = [];
  const cardsOut: SideboardDiffEntry[] = [];
  for (const [key, entry] of after) {
    const delta = entry.count - (before.get(key)?.count ?? 0);
    if (delta > 0) cardsIn.push({ name: entry.name, count: delta });
  }
  for (const [key, entry] of before) {
    const delta = entry.count - (after.get(key)?.count ?? 0);
    if (delta > 0) cardsOut.push({ name: entry.name, count: delta });
  }
  const byName = (a: SideboardDiffEntry, b: SideboardDiffEntry) => a.name.localeCompare(b.name);
  return { cardsIn: cardsIn.sort(byName), cardsOut: cardsOut.sort(byName) };
}

/** Move one copy of the card at `index` between main deck and sideboard. */
export function moveSideboardCard(deck: Deck, from: "main" | "sideboard", index: number): Deck {
  const source = from === "main" ? deck.cards : deck.sideboard;
  const card = source[index];
  if (!card) return deck;
  const remaining = source.filter((_, i) => i !== index);
  return from === "main"
    ? { ...deck, cards: remaining, sideboard: [...deck.sideboard, card] }
    : { ...deck, cards: [...deck.cards, card], sideboard: remaining };
}
