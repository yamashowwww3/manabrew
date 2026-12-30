import { describe, expect, it } from "vitest";

import { battlefieldKeywords } from "@/lib/battlefieldKeywords";

describe("battlefieldKeywords", () => {
  it("shows printed keywords and leaves out the engine's own script names", () => {
    const keywords = [
      "Deathtouch",
      "ETBReplacement:Copy",
      "etbCounter:P1P1:1",
      "First Strike",
      "Ward:2",
    ];
    expect(battlefieldKeywords(keywords)).toEqual({
      shown: ["Deathtouch", "First Strike", "Ward"],
      hidden: 0,
    });
  });
});
