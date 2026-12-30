import { describe, expect, it, vi } from "vitest";

import { deriveCardChoiceIndicators, hasCardChoices } from "@/components/game/game.utils";

const exiled = (id: string, name: string) => ({ id, identity: { name } });
const players = [
  { id: "p1", exile: [exiled("a", "Pilfer"), exiled("other", "Opt")] },
  { id: "p2", exile: [exiled("b", "Stock Up"), exiled("c", "Pilfer"), exiled("d", "")] },
];

vi.mock("@/stores/useGameStore", () => ({
  useGameStore: { getState: () => ({ gameView: { players } }) },
}));
vi.mock("@/stores/useScryfallStore", () => ({
  peekCard: () => null,
  useScryfallStore: { getState: () => ({ cards: {} }) },
}));

describe("deriveCardChoiceIndicators", () => {
  it("lists the cards a permanent keeps exiled, whoever owns them", () => {
    const [indicator] = deriveCardChoiceIndicators({
      choices: [],
      exiledCardIds: ["a", "b", "c", "d"],
    });
    expect(indicator!.kind).toBe("exiled");
    expect(indicator!.label).toContain("4");
    expect(indicator!.description).toContain("Pilfer ×2");
    expect(indicator!.description).toContain("Stock Up");
    expect(indicator!.description).not.toContain("Opt");
    expect(indicator!.cardNames).toEqual(["Pilfer", "Stock Up"]);
  });

  it("shows nothing for a permanent that has neither chosen nor exiled anything", () => {
    expect(deriveCardChoiceIndicators({ choices: [] })).toEqual([]);
    expect(hasCardChoices({ choices: [], exiledCardIds: [] })).toBe(false);
  });
});
