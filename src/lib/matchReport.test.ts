import { describe, expect, it } from "vitest";
import { buildMatchReport, decklistText, firstPlayerName } from "@/lib/matchReport";
import type { MatchLogRecord } from "@/lib/playLog";
import type { Deck } from "@/protocol/deck";

const game = {
  gameId: "g1",
  matchId: "m1",
  gameNumber: 1,
  startedAt: "2026-12-24T10:00:00.000Z",
  players: [
    { id: "player-0", name: "alice" },
    { id: "player-1", name: "bob" },
  ],
  checkpoints: [
    {
      checkpointId: 0,
      turn: 1,
      step: "untap" as const,
      activePlayerId: "player-1",
      log: [],
    },
  ],
  events: [],
  lifeHistory: [],
  winnerId: "player-0",
  gameOver: true,
  partialFromStart: false,
  rewinds: 0,
};

describe("matchReport", () => {
  it("derives first player, score and winner", () => {
    expect(firstPlayerName(game)).toBe("bob");
    const log: MatchLogRecord = {
      exportedAt: "2026-12-24T11:00:00.000Z",
      matchId: "m1",
      bestOf: 3,
      players: ["alice", "bob"],
      games: [game],
      sideboarding: [{ afterGame: 1, cardsIn: [{ name: "Duress", count: 2 }], cardsOut: [] }],
    };
    const report = buildMatchReport({
      log,
      reporter: "alice",
      isBot: false,
      players: [
        { name: "alice", deck_name: "Dimir", decklist: "4 Island", is_bot: false },
        { name: "bob", deck_name: "MonoR", decklist: "", is_bot: false },
      ],
    });
    expect(report?.match_key).toBe("m1");
    expect(report?.games[0]).toMatchObject({ winner: "alice", first_player: "bob" });
    expect(report?.sideboarding[0].player).toBe("alice");
    expect(report?.score).toEqual([
      { username: "alice", wins: 1 },
      { username: "bob", wins: 0 },
    ]);
    // One game into a best of three, nobody has won the match yet.
    expect(report?.winner).toBe("");
  });

  it("renames engine seat labels and tagged usernames to display names", () => {
    const botGame = {
      ...game,
      players: [
        { id: "player-0", name: "You" },
        { id: "player-1", name: "Bot 1" },
      ],
    };
    const log: MatchLogRecord = {
      exportedAt: "2026-12-24T11:00:00.000Z",
      matchId: "m2",
      players: ["You", "Bot 1"],
      winner: "You",
      score: [
        { username: "You", wins: 1 },
        { username: "Bot 1", wins: 0 },
      ],
      games: [botGame],
      sideboarding: [],
    };
    const report = buildMatchReport({
      log,
      reporter: "You",
      isBot: true,
      nameMap: { You: "やましょう" },
      players: [
        { name: "You", deck_name: "Dimir", decklist: "", is_bot: false },
        { name: "Bot 1", deck_name: "MonoR", decklist: "", is_bot: true },
      ],
    });
    expect(report?.reporter).toBe("やましょう");
    expect(report?.players.map((player) => player.name)).toEqual(["やましょう", "Bot 1"]);
    expect(report?.winner).toBe("やましょう");
    expect(report?.games[0].winner).toBe("やましょう");
    expect(report?.score[0].username).toBe("やましょう");
    expect(report?.log.players).toEqual(["やましょう", "Bot 1"]);
  });

  it("formats decklist text with counts and sideboard", () => {
    const card = (name: string) => ({ identity: { name } }) as Deck["cards"][number];
    const deck = {
      name: "Dimir",
      cards: [card("Island"), card("Island"), card("Swamp")],
      sideboard: [card("Duress")],
    } as Deck;
    expect(decklistText(deck)).toBe("2 Island\n1 Swamp\n\nSideboard\n1 Duress");
  });
});
