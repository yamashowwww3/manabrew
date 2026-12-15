import { describe, expect, it } from "vitest";

import type { RoomInfo } from "@/types/server";
import { buildEngineGameRouteState } from "./engineGameLaunch";

function room(): RoomInfo {
  return {
    room_id: "room-1",
    room_name: "Table",
    host: "alice",
    protocol_version: 1,
    hosted: false,
    official: false,
    password_protected: false,
    players: [
      { username: "alice", ready: true, connected: true },
      { username: "bob", ready: true, connected: true, is_bot: true },
    ],
    max_players: 2,
    format: "Standard",
    status: "InGame",
    engine: "Forge",
    reconnect_timeout_s: 60,
  };
}

describe("buildEngineGameRouteState play/draw chooser", () => {
  it("maps the chooser username to its player slot", () => {
    const launch = buildEngineGameRouteState("alice", room(), ["alice", "bob"], [], 20, "bob");
    expect(launch.state?.playDrawChooserSlot).toBe("player-1");
  });

  it("leaves the slot null without a chooser (dice roll)", () => {
    const launch = buildEngineGameRouteState("alice", room(), ["alice", "bob"], [], 20, null);
    expect(launch.state?.playDrawChooserSlot).toBeNull();
  });

  it("leaves the slot null for a chooser outside the player order", () => {
    const launch = buildEngineGameRouteState("alice", room(), ["alice", "bob"], [], 20, "carol");
    expect(launch.state?.playDrawChooserSlot).toBeNull();
  });
});
