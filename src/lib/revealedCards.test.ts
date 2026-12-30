import { describe, expect, it } from "vitest";

import { GAME_CARD_DEFAULTS } from "@/lib/gameCard";
import type { Prompt } from "@/protocol";
import { announcedCardId, revealedByPrompt, revealedByView } from "@/lib/revealedCards";
import type { ClientCardDto, ClientGameView } from "@/stores/gameStore.types";

const card = (id: string, ownerId: string): ClientCardDto => ({
  ...GAME_CARD_DEFAULTS,
  id,
  ownerId,
  identity: { ...GAME_CARD_DEFAULTS.identity, name: `card ${id}` },
});
const reveal = (cards: ClientCardDto[], zone: "hand" | "library") =>
  revealedByPrompt(
    {
      type: "revealCards",
      presentation: { title: "", targets: [] },
      cards,
      zone,
      ownerPlayerId: "",
    },
    "me",
    4,
  );
const view = (hand: ClientCardDto[]) =>
  ({
    turn: 4,
    players: [
      { id: "me", hand: [card("a", "me")] },
      { id: "bot", hand },
    ],
  }) as unknown as ClientGameView;

describe("revealedByPrompt", () => {
  it("keeps the opponent's cards and skips mine", () => {
    const found = reveal([card("1", "bot"), card("2", "me")], "hand");
    expect(found).toMatchObject([{ card: { id: "1" }, ownerId: "bot", zone: "hand", turn: 4 }]);
  });

  it("ignores a look through a whole library", () => {
    const cards = Array.from({ length: 30 }, (_, index) => card(`${index}`, "bot"));
    expect(reveal(cards, "library")).toEqual([]);
    expect(reveal(cards.slice(0, 3), "library")).toHaveLength(3);
  });
});

describe("announcedCardId", () => {
  const announce = (cards: ClientCardDto[], zone: "hand" | "battlefield") =>
    announcedCardId({
      sourceCard: { ...card("1", "bot"), zone },
      input: { type: "revealCards", cards },
    } as unknown as Prompt);

  it("finds a card that is still on its way out of the hand", () => {
    expect(announce([], "hand")).toBe("1");
    expect(announce([], "battlefield")).toBeNull();
    expect(announce([card("2", "bot")], "hand")).toBeNull();
  });
});

describe("revealedByView", () => {
  it("adds a hand card once, when it comes into view", () => {
    const shown = view([card("1", "bot")]);
    expect(revealedByView(view([]), shown, "me").map((entry) => entry.card.id)).toEqual(["1"]);
    expect(revealedByView(shown, shown, "me")).toEqual([]);
  });
});
