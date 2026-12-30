import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import newStandardLands from "@/data/newStandardLands.json";
import { i18n } from "@/i18n/i18n";
import { cardNameChoice, cardNameMatcher, unlistedCardNames } from "./cardNameChoice";

vi.mock("@/lib/displayCardNames", () => ({ displayCardName: (name: string) => name }));

const found = (query: string) =>
  Object.keys(newStandardLands).filter((name) => cardNameMatcher(query)(cardNameChoice(name)));

describe("card name choices", () => {
  const locale = i18n.locale;
  beforeAll(() => i18n.loadAndActivate({ locale: "ja", messages: {} }));
  afterAll(() => i18n.loadAndActivate({ locale: locale || "en", messages: {} }));

  it("shows the Japanese name and keeps the English one", () => {
    expect(cardNameChoice("Escape Tunnel")).toEqual({
      label: "脱出トンネル",
      englishName: "Escape Tunnel",
    });
    expect(cardNameChoice("Forest")).toEqual({ label: "森", englishName: "Forest" });
    expect(cardNameChoice("Unheard-of Card")).toEqual({ label: "Unheard-of Card" });
  });

  it.each([
    ["脱出", "Escape Tunnel"],
    ["とんねる", "Escape Tunnel"],
    ["トンネル", "Escape Tunnel"],
    ["escape", "Escape Tunnel"],
    ["ESCAPE t", "Escape Tunnel"],
    ["ｅｓｃａｐｅ", "Escape Tunnel"],
    ["demolition", "Demolition Field"],
    ["解体", "Demolition Field"],
    ["adventurers inn", "Adventurer's Inn"],
    ["みっどがる", "Midgar, City of Mako"],
  ])("finds %s", (query, name) => {
    expect(found(query)).toContain(name);
  });

  it("keeps matching while an input method is halfway through a kana", () => {
    expect(found("とんねｒ")).toContain("Escape Tunnel");
  });

  it("needs every word and offers everything before a word is typed", () => {
    expect(found("escape field")).toEqual([]);
    expect(found(" ")).toHaveLength(Object.keys(newStandardLands).length);
  });

  it("asks the card store only for names the list does not have", () => {
    expect(unlistedCardNames(["Escape Tunnel", "Unheard-of Card"])).toEqual(["Unheard-of Card"]);
  });
});
