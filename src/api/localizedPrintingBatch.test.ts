import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ScryfallCard } from "@/types/scryfall";

const scryfallFetch = vi.hoisted(() => vi.fn());
vi.mock("./scryfall", () => ({ SCRYFALL_API: "https://scryfall.test", scryfallFetch }));

import { enqueueLocalizedPrinting } from "./localizedPrintingBatch";

const printing = (set: string, collector_number: string, extra = {}) =>
  ({ set, collector_number, ...extra }) as ScryfallCard;

function askedFor(call: number): string {
  return new URL(scryfallFetch.mock.calls[call]![0] as string).searchParams.get("q")!;
}

describe("enqueueLocalizedPrinting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    scryfallFetch.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("asks for cards wanted at the same time in one request", async () => {
    const japanese = printing("ecl", "192", { lang: "ja" });
    scryfallFetch.mockResolvedValue({ data: [japanese] });
    const found = enqueueLocalizedPrinting(printing("ecl", "192"), "ja");
    const again = enqueueLocalizedPrinting(printing("ecl", "192"), "ja");
    const missing = enqueueLocalizedPrinting(printing("sld", "2681"), "ja");
    await vi.runAllTimersAsync();

    expect(scryfallFetch).toHaveBeenCalledTimes(1);
    expect(askedFor(0)).toBe('lang:ja ((e:ecl cn:"192") or (e:sld cn:"2681"))');
    expect(await found).toBe(japanese);
    expect(await again).toBe(japanese);
    expect(await missing).toBeNull();
  });

  it("remembers that a card has no translation, but asks again after a failure", async () => {
    scryfallFetch
      .mockRejectedValueOnce(new Error("offline"))
      .mockRejectedValueOnce(new Error("No ja printings found (HTTP 404)"));
    const ask = async () => {
      const answer = enqueueLocalizedPrinting(printing("m20", "244"), "ja");
      await vi.runAllTimersAsync();
      return answer;
    };
    expect(await ask()).toBeNull();
    expect(await ask()).toBeNull();
    expect(await ask()).toBeNull();
    expect(scryfallFetch).toHaveBeenCalledTimes(2);
  });

  it("splits a long list and survives a failed part", async () => {
    scryfallFetch
      .mockRejectedValueOnce(new Error("HTTP 404"))
      .mockResolvedValueOnce({ data: [printing("ecl", "16", { lang: "ja" })] });
    const cards = Array.from({ length: 16 }, (_, index) =>
      enqueueLocalizedPrinting(printing("ecl", String(index + 1)), "ja"),
    );
    await vi.runAllTimersAsync();

    expect(scryfallFetch).toHaveBeenCalledTimes(2);
    const results = await Promise.all(cards);
    expect(results.slice(0, 15).every((card) => card === null)).toBe(true);
    expect(results[15]?.lang).toBe("ja");
  });
});
