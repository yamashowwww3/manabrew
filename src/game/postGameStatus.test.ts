import { describe, expect, it } from "vitest";

import type { RoomInfo } from "@/types/server";
import { postGameStatus } from "./postGameStatus";

function room(matchInfo: RoomInfo["match_info"]): RoomInfo {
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
      { username: "bob", ready: true, connected: true },
    ],
    max_players: 2,
    format: "Standard",
    status: "Finished",
    engine: "Forge",
    reconnect_timeout_s: 60,
    rematch: {
      game_id: "game-1",
      players: [
        { username: "alice", intent: "Deciding" },
        { username: "bob", intent: "Deciding" },
      ],
      cancelled: false,
    },
    match_info: matchInfo,
  };
}

describe("postGameStatus match info", () => {
  it("shows the score and next game number between games", () => {
    const status = postGameStatus(
      room({
        match_id: "match-1",
        best_of: 3,
        game_number: 2,
        scores: [
          { username: "alice", wins: 1 },
          { username: "bob", wins: 0 },
        ],
        draws: 0,
        play_draw_chooser: "bob",
        games: [{ game_number: 1, winner: "alice", play_draw_chooser: "bob" }],
      }),
      "alice",
      ["alice", "bob"],
      true,
    );
    expect(status.statusMessage).toContain("alice 1 - bob 0");
    expect(status.statusMessage).toContain("Game 2");
  });

  it("shows the match winner once decided", () => {
    const status = postGameStatus(
      room({
        match_id: "match-1",
        best_of: 3,
        game_number: 2,
        scores: [
          { username: "alice", wins: 2 },
          { username: "bob", wins: 0 },
        ],
        draws: 0,
        winner: "alice",
        games: [],
      }),
      "alice",
      ["alice", "bob"],
      true,
    );
    expect(status.statusMessage).toContain("alice 2 - bob 0");
    expect(status.rematchRequests).toEqual([]);
    expect(status.ready).toBe(false);
  });
});
