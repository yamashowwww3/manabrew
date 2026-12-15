import { describe, expect, it } from "vitest";

import type { Deck, DeckCard } from "@/protocol/deck";
import { moveSideboardCard, sideboardDiff, validateSideboardSwap } from "./sideboard";

function card(name: string, setCode = "tst", cardNumber = "1"): DeckCard {
  return { identity: { id: crypto.randomUUID(), name, setCode, cardNumber } } as DeckCard;
}

function copies(name: string, count: number, cardNumber = "1"): DeckCard[] {
  return Array.from({ length: count }, () => card(name, "tst", cardNumber));
}

const RULES = { minDeckSize: 60, sideboardMax: 15 };

function registeredDeck(): Deck {
  return {
    name: "Test",
    cards: [
      ...copies("Island", 24, "10"),
      ...copies("Counterspell", 4, "11"),
      ...copies("Filler", 32, "12"),
    ],
    sideboard: [
      ...copies("Negate", 3, "13"),
      ...copies("Rest in Peace", 2, "14"),
      ...copies("Side Filler", 10, "15"),
    ],
  };
}

describe("validateSideboardSwap", () => {
  it("accepts a straight swap that keeps the registered 75", () => {
    const registered = registeredDeck();
    let candidate = moveSideboardCard(registered, "sideboard", 0);
    candidate = moveSideboardCard(candidate, "main", 24);
    expect(candidate.cards).toHaveLength(60);
    expect(candidate.sideboard).toHaveLength(15);
    expect(validateSideboardSwap(registered, candidate, RULES)).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("accepts no changes", () => {
    const registered = registeredDeck();
    expect(validateSideboardSwap(registered, registered, RULES).valid).toBe(true);
  });

  it("rejects a card that was not registered", () => {
    const registered = registeredDeck();
    const candidate: Deck = {
      ...registered,
      cards: [...registered.cards.slice(1), card("Black Lotus", "lea", "232")],
    };
    const result = validateSideboardSwap(registered, candidate, RULES);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("rejects a main deck below the minimum", () => {
    const registered = registeredDeck();
    const candidate = moveSideboardCard(registered, "main", 0);
    expect(validateSideboardSwap(registered, candidate, RULES).valid).toBe(false);
  });

  it("rejects a sideboard above the maximum", () => {
    const registered = registeredDeck();
    let candidate = moveSideboardCard(registered, "main", 0);
    candidate = moveSideboardCard(candidate, "main", 0);
    candidate = moveSideboardCard(candidate, "sideboard", 0);
    expect(candidate.sideboard.length).toBe(16);
    expect(validateSideboardSwap(registered, candidate, RULES).valid).toBe(false);
  });

  it("ignores occurrence ids and foil when comparing the multiset", () => {
    const registered = registeredDeck();
    const candidate: Deck = {
      ...registered,
      cards: registered.cards.map((entry) => ({
        ...entry,
        identity: { ...entry.identity, id: crypto.randomUUID(), foil: true },
      })),
    };
    expect(validateSideboardSwap(registered, candidate, RULES).valid).toBe(true);
  });
});

describe("sideboardDiff", () => {
  it("reports cards in and out with counts", () => {
    const previous = registeredDeck();
    let next = moveSideboardCard(previous, "sideboard", 0);
    next = moveSideboardCard(next, "sideboard", 0);
    next = moveSideboardCard(next, "main", 24);
    next = moveSideboardCard(next, "main", 24);
    expect(sideboardDiff(previous, next)).toEqual({
      cardsIn: [{ name: "Negate", count: 2 }],
      cardsOut: [{ name: "Counterspell", count: 2 }],
    });
  });

  it("is empty when nothing changed", () => {
    const deck = registeredDeck();
    expect(sideboardDiff(deck, deck)).toEqual({ cardsIn: [], cardsOut: [] });
  });
});

describe("moveSideboardCard", () => {
  it("moves one copy and preserves the rest of the deck", () => {
    const deck = registeredDeck();
    const moved = moveSideboardCard(deck, "main", 0);
    expect(moved.cards).toHaveLength(59);
    expect(moved.sideboard).toHaveLength(16);
    expect(moved.name).toBe("Test");
    expect(deck.cards).toHaveLength(60);
  });

  it("returns the deck unchanged for an out-of-range index", () => {
    const deck = registeredDeck();
    expect(moveSideboardCard(deck, "main", 999)).toBe(deck);
  });
});
