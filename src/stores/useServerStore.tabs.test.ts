// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { claimTabSession, holdTabSession } from "@/lib/tabSession";
import type { RoomInfo } from "@/types/server";
import { useServerStore } from "./useServerStore";

const server = vi.hoisted(() => ({
  connect: vi.fn(async () => {}),
  disconnect: vi.fn(async () => {}),
}));
vi.mock("@/platform", () => ({
  getPlatform: () => ({ type: "web", server }),
  getPlatformType: () => "web",
  isTauri: () => false,
}));
vi.mock("@/lib/tabSession", () => ({
  claimTabSession: vi.fn(async () => ({ outcome: "vacant" })),
  holdTabSession: vi.fn(() => ({ release() {} })),
  probeTabSession: vi.fn(async () => "vacant"),
}));

// The draft stores save to IndexedDB as they load, and jsdom has none.
vi.mock("@/game/limitedStorage", async (original) => ({
  ...(await original<object>()),
  limitedStateStorage: { getItem: () => null, setItem() {}, removeItem() {} },
}));

const connect = () => useServerStore.getState().connect("localhost", 1, "alice", "");

describe("one player in two tabs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useServerStore.setState({
      connected: false,
      connecting: false,
      error: null,
      currentRoom: null,
    });
  });

  it("does not look free to connect again once another tab has the session", async () => {
    await connect();
    useServerStore.setState({ connected: true, connecting: false });
    const wouldReconnect: boolean[] = [];
    const stop = useServerStore.subscribe(({ connected, connecting, error }) =>
      wouldReconnect.push(!connected && !connecting && !error),
    );
    await vi.mocked(holdTabSession).mock.calls[0]![1].onRelease();
    stop();
    expect(useServerStore.getState().connected).toBe(false);
    expect(wouldReconnect).not.toContain(true);
  });

  it.each([
    ["Lobby", "alice", null],
    ["InGame", "alice", "hosting"],
    ["Finished", "alice", "hosting"],
    ["InGame", "bob", null],
  ] as const)(
    "keeps the session of a match it hosts (%s, host %s)",
    async (status, host, expected) => {
      await connect();
      useServerStore.setState({ currentRoom: { room_id: "1", status, host } as RoomInfo });
      expect(vi.mocked(holdTabSession).mock.calls[0]![1].refusal()).toBe(expected);
    },
  );

  it("leaves a tab that is hosting a game connected", async () => {
    vi.mocked(claimTabSession).mockResolvedValueOnce({ outcome: "refused", reason: "hosting" });
    await connect();
    expect(server.connect).not.toHaveBeenCalled();
    expect(useServerStore.getState().error).toBeTruthy();
  });
});
