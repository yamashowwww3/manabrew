import { describe, expect, it } from "vitest";
import { isLibrarySearchReveal } from "./informational";

describe("isLibrarySearchReveal", () => {
  it("matches a whole-library search reveal", () => {
    expect(isLibrarySearchReveal({ zone: "library", cards: Array(50) })).toBe(true);
  });

  it("keeps small reveals (scry-like top-N, hand) visible", () => {
    expect(isLibrarySearchReveal({ zone: "library", cards: Array(3) })).toBe(false);
    expect(isLibrarySearchReveal({ zone: "hand", cards: Array(30) })).toBe(false);
    expect(isLibrarySearchReveal({ zone: "library", cards: [] })).toBe(false);
  });
});
