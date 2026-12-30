import { beforeAll, describe, expect, it } from "vitest";
import { i18n } from "@/i18n/i18n";
import { enginePromptText, engineTargetTitle } from "./enginePromptTitle";

describe("engine prompt wording", () => {
  beforeAll(() => i18n.loadAndActivate({ locale: "en", messages: {} }));

  it("turns a targeting intent into an instruction", () => {
    expect(engineTargetTitle("Counter")).toBe("Choose what to counter");
    expect(engineTargetTitle("Choose player to lose life")).toBe("Choose a player");
    expect(engineTargetTitle("LoseLife")).toBe("Choose a target");
  });

  it("leaves wording that comes from a card alone", () => {
    expect(enginePromptText("Pay {X}?")).toBe("Pay {X}?");
    expect(enginePromptText("Pay 2 {LIFE}?")).toBe("Pay 2 life?");
    expect(enginePromptText('otherwise: "enters tapped."')).toBe("Otherwise: enters tapped.");
    expect(enginePromptText("Draw a card?")).toBe("Draw a card?");
    expect(enginePromptText(undefined)).toBeUndefined();
  });

  it("says what a player chose without the tag on their name", () => {
    expect(enginePromptText("Kai@1234 picked Plains")).toBe("Kai chose Plains");
  });
});
