import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sent: string[] = [];

vi.mock("@/lib/platformFetch", () => ({
  platformFetch: async (url: string) => {
    sent.push(url);
    return new Response("{}", { status: 200 });
  },
}));

vi.mock("@/platform", () => ({ getPlatformType: () => "web" }));
vi.mock("@/lib/scryfallImageSource", () => ({ loadScryfallImage: vi.fn() }));
vi.mock("@/lib/localCardRecords", () => ({
  localCardNames: vi.fn(async () => null),
  localCardRecord: vi.fn(async () => null),
  localCardRecords: vi.fn(async () => new Map()),
  localRulings: vi.fn(async () => null),
  localSets: vi.fn(async () => null),
}));
vi.mock("@/lib/scryfallAssets", () => ({
  scryfallAssetUrl: (url: string) => url,
  scryfallAssetsMirrored: false,
}));
vi.mock("@/api/scryfallBatch", () => ({
  enqueueCardLookup: vi.fn(),
  matchesIdentifier: vi.fn(),
  normalizeIdentifierForRequest: vi.fn(),
}));

beforeEach(() => {
  sent.length = 0;
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => vi.useRealTimers());

it("sends an urgent search ahead of the lookups already waiting", async () => {
  const { scryfallFetch } = await import("./scryfall");
  const all = ["first", "second", "third"].map((url) => scryfallFetch(url, "failed"));
  all.push(scryfallFetch("search", "failed", { urgent: true }));
  await vi.runAllTimersAsync();
  await Promise.all(all);
  expect(sent).toEqual(["first", "search", "second", "third"]);
});

it("never sends a search that was cancelled while waiting", async () => {
  const { scryfallFetch } = await import("./scryfall");
  const first = scryfallFetch("first", "failed");
  const cancelled = new AbortController();
  const old = scryfallFetch("old", "failed", { urgent: true, signal: cancelled.signal });
  const outcome = expect(old).rejects.toThrow("Aborted");
  const next = scryfallFetch("new", "failed", { urgent: true });
  cancelled.abort();
  await vi.runAllTimersAsync();
  await Promise.all([first, next, outcome]);
  expect(sent).toEqual(["first", "new"]);
});
