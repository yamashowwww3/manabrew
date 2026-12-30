import { describe, expect, it } from "vitest";
import type { CheckpointDto } from "@/protocol/game";
import type { ClientGameView } from "@/stores/gameStore.types";
import {
  buildMatchLog,
  extractPublicEvents,
  mergeCheckpoints,
  readSideboardRecords,
  renderMatchLogMarkdown,
  sanitizeForgeLogLine,
  type GameLogRecord,
} from "@/lib/playLog";

function checkpoint(id: number, log: string[] = []): CheckpointDto {
  return {
    checkpointId: id,
    turn: 1,
    step: "main1",
    activePlayerId: "p1",
    decision: "Play an action",
    decidingPlayerId: "p1",
    log,
  };
}

function view(overrides: Partial<ClientGameView>): ClientGameView {
  return {
    gameId: "g1",
    turn: 2,
    step: "main1",
    combatAssignments: [],
    activePlayerId: "p1",
    priorityPlayerId: "p1",
    players: [
      { id: "p1", name: "Alice", life: 20 },
      { id: "p2", name: "Bob", life: 20 },
    ],
    zones: [],
    battlefield: [],
    stack: [],
    gameOver: false,
    winnerId: null,
    checkpoints: [],
    ...overrides,
  } as ClientGameView;
}

describe("mergeCheckpoints", () => {
  it("accumulates beyond the 200 checkpoint window", () => {
    const first = Array.from({ length: 200 }, (_, index) => checkpoint(index));
    const second = Array.from({ length: 200 }, (_, index) => checkpoint(index + 50));
    const merged = mergeCheckpoints(first, second);
    expect(merged.checkpoints).toHaveLength(250);
    expect(merged.checkpoints[0].checkpointId).toBe(0);
    expect(merged.rewound).toBe(false);
  });

  it("truncates the abandoned future after a rewind", () => {
    const existing = [checkpoint(0), checkpoint(1), checkpoint(2, ["old line"])];
    const incoming = [checkpoint(1), checkpoint(2, ["new line"])];
    const merged = mergeCheckpoints(existing, incoming);
    expect(merged.rewound).toBe(true);
    expect(merged.checkpoints.map((entry) => entry.log)).toEqual([[], [], ["new line"]]);
  });

  it("detects a regressed maximum id", () => {
    const merged = mergeCheckpoints([checkpoint(0), checkpoint(5)], [checkpoint(0), checkpoint(1)]);
    expect(merged.rewound).toBe(true);
    expect(merged.checkpoints.map((entry) => entry.checkpointId)).toEqual([0, 1]);
  });
});

describe("checkpoints without a log field", () => {
  it("normalizes omitted log arrays instead of crashing at game end", () => {
    const omitted = checkpoint(0) as Partial<CheckpointDto>;
    delete omitted.log;
    const merged = mergeCheckpoints([], [omitted as CheckpointDto]);
    expect(merged.checkpoints[0].log).toEqual([]);

    const game: GameLogRecord = {
      gameId: "g1",
      startedAt: "2027-02-06T12:00:00.000Z",
      players: [
        { id: "p1", name: "Alice" },
        { id: "p2", name: "Bob" },
      ],
      checkpoints: [omitted as CheckpointDto],
      events: [],
      lifeHistory: [],
      winnerId: "p1",
      gameOver: true,
      partialFromStart: false,
      rewinds: 0,
    };
    const record = buildMatchLog({ games: [game], sideboarding: [] });
    expect(record.games[0].checkpoints[0].log).toEqual([]);
    expect(renderMatchLogMarkdown(record)).toContain("Alice の勝ち");
  });
});

describe("sanitizeForgeLogLine", () => {
  it("drops draw and search lines that may name hidden cards", () => {
    expect(sanitizeForgeLogLine("Alice draws a card: Island")).toBeNull();
    expect(sanitizeForgeLogLine("Bob searches his library for a card")).toBeNull();
    expect(sanitizeForgeLogLine("Alice scries 2")).toBeNull();
    expect(sanitizeForgeLogLine("Alice casts Lightning Bolt")).toBe("Alice casts Lightning Bolt");
  });
});

describe("extractPublicEvents", () => {
  it("records life, stack, attack, block and public zone moves", () => {
    const previous = view({
      battlefield: [
        {
          id: "c1",
          identity: { name: "Grizzly Bears" },
          controllerId: "p1",
          isAttacking: false,
        },
      ] as ClientGameView["battlefield"],
      zones: [
        {
          zone: "battlefield",
          ownerId: "p1",
          count: 1,
          cards: [
            {
              visibility: "visible",
              id: "c1",
              identity: { name: "Grizzly Bears" },
              isFaceDown: false,
            },
          ],
        },
      ] as ClientGameView["zones"],
    });
    const next = view({
      players: [
        { id: "p1", name: "Alice", life: 20 },
        { id: "p2", name: "Bob", life: 17 },
      ] as ClientGameView["players"],
      battlefield: [
        {
          id: "c1",
          identity: { name: "Grizzly Bears" },
          controllerId: "p1",
          isAttacking: true,
          attackingPlayerId: "p2",
        },
      ] as ClientGameView["battlefield"],
      combatAssignments: [{ blockerId: "c2", attackerId: "c1" }],
      stack: [
        {
          id: "s1",
          sourceId: "c3",
          controllerId: "p2",
          ownerId: "p2",
          identity: { name: "Lightning Bolt" },
          text: "Lightning Bolt",
          isPermanentSpell: false,
          isCasting: false,
          sourceCard: { id: "c3", identity: { name: "Lightning Bolt" }, types: ["Instant"] },
          targets: [{ kind: "player", id: "p1" }],
        },
      ] as ClientGameView["stack"],
      zones: [
        {
          zone: "battlefield",
          ownerId: "p1",
          count: 1,
          cards: [
            {
              visibility: "visible",
              id: "c1",
              identity: { name: "Grizzly Bears" },
              isFaceDown: false,
            },
          ],
        },
        {
          zone: "graveyard",
          ownerId: "p2",
          count: 1,
          cards: [
            {
              visibility: "visible",
              id: "c2",
              identity: { name: "Wall of Omens" },
              isFaceDown: false,
            },
          ],
        },
      ] as ClientGameView["zones"],
    });
    const events = extractPublicEvents(previous, next, 7);
    const kinds = events.map((event) => event.kind);
    expect(kinds).toContain("life");
    expect(kinds).toContain("stackAdd");
    expect(kinds).toContain("attack");
    expect(events.find((event) => event.kind === "stackAdd")?.text).toContain("Alice");
  });

  it("records the value paid for X, and nothing for a spell without one", () => {
    const spell = (id: string, name: string, text: string) => ({
      id,
      sourceId: id,
      controllerId: "p1",
      identity: { name },
      sourceCard: { id, zoneId: "stack", identity: { name }, types: ["Instant"] },
      text,
      targets: [],
    });
    const next = view({
      stack: [
        spell("s1", "Syncopate", "Syncopate (X=2) - Counter target spell."),
        spell("s2", "Opt", "Opt - Scry 1. Draw a card."),
      ] as unknown as ClientGameView["stack"],
    });
    const [syncopate, opt] = extractPublicEvents(view({}), next, 1);
    expect(syncopate!.detail?.x).toBe(2);
    expect(syncopate!.text).toContain("（X=2）");
    expect(opt!.detail?.x).toBeUndefined();
    expect(opt!.text).not.toContain("X=");
  });

  it("keeps a cleanup discard in the turn that ended", () => {
    const zone = (name: string) =>
      [
        {
          zone: name,
          ownerId: "p1",
          count: 1,
          cards: [
            {
              visibility: "visible",
              id: "c1",
              identity: { name: "Grizzly Bears" },
              controllerId: "p1",
              isFaceDown: false,
            },
          ],
        },
      ] as unknown as ClientGameView["zones"];
    const previous = view({ turn: 4, step: "cleanup", zones: zone("hand") });
    const next = view({
      turn: 5,
      activePlayerId: "p2",
      zones: zone("graveyard"),
      players: [
        { id: "p1", name: "Alice", life: 19 },
        { id: "p2", name: "Bob", life: 20 },
      ] as ClientGameView["players"],
    });
    const events = extractPublicEvents(previous, next, 1);
    expect(events.map((event) => [event.kind, event.turn, event.detail?.activePlayerId])).toEqual([
      ["zoneMove", 4, "p1"],
      ["life", 5, "p2"],
    ]);
  });

  it("never names hidden cards in zone moves", () => {
    const previous = view({
      zones: [
        {
          zone: "library",
          ownerId: "p2",
          count: 40,
          cards: [{ visibility: "hidden", id: "h1" }],
        },
      ] as ClientGameView["zones"],
    });
    const next = view({
      zones: [
        {
          zone: "hand",
          ownerId: "p2",
          count: 7,
          cards: [{ visibility: "hidden", id: "h1" }],
        },
      ] as ClientGameView["zones"],
    });
    expect(extractPublicEvents(previous, next, 1)).toEqual([]);
  });
});

describe("match log rendering", () => {
  it("includes own sideboard diff and drops private log lines", () => {
    const game: GameLogRecord = {
      gameId: "g1",
      matchId: "m1",
      gameNumber: 1,
      startedAt: "2027-02-06T12:00:00.000Z",
      players: [
        { id: "p1", name: "Alice" },
        { id: "p2", name: "Bob" },
      ],
      checkpoints: [checkpoint(0, ["Alice draws a card: Secret", "Alice casts Consider"])],
      events: [],
      lifeHistory: [{ turn: 1, step: "main1", life: { p1: 20, p2: 20 } }],
      winnerId: "p1",
      gameOver: true,
      partialFromStart: false,
      rewinds: 0,
    };
    const storage = {
      getItem: (key: string) =>
        key === "manabrew:sideboard-diff:m1:1"
          ? JSON.stringify({
              cardsIn: [{ name: "Negate", count: 2 }],
              cardsOut: [{ name: "Cut Down", count: 1 }],
            })
          : null,
    };
    const record = buildMatchLog({
      games: [game],
      matchId: "m1",
      bestOf: 3,
      score: [
        { username: "Alice", wins: 1 },
        { username: "Bob", wins: 0 },
      ],
      sideboarding: readSideboardRecords("m1", storage),
      exportedAt: "2027-02-06T13:00:00.000Z",
    });
    const markdown = renderMatchLogMarkdown(record);
    expect(markdown).toContain("サイドボーディング（Game 1 → 2）");
    expect(markdown).toContain("+2 Negate");
    expect(markdown).toContain("Alice casts Consider");
    expect(markdown).not.toContain("Secret");
  });
});
