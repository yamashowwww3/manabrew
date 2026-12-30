import { describe, expect, it } from "vitest";

import type { PublicEvent } from "@/lib/playLog";
import { trialLogTurns } from "@/lib/trialLog";

const event = (overrides: Partial<PublicEvent>): PublicEvent => ({
  seq: 1,
  turn: 2,
  step: "main1",
  kind: "zoneMove",
  text: "",
  playerId: "p1",
  detail: { activePlayerId: "p1" },
  ...overrides,
});

const kinds = (events: PublicEvent[]) =>
  trialLogTurns(events).flatMap((turn) => turn.lines.map((line) => line.kind));

describe("trialLogTurns", () => {
  it("groups lines by turn and names whose turn it is", () => {
    const turns = trialLogTurns([
      event({ kind: "draw", detail: { activePlayerId: "p1", count: 1 } }),
      event({ turn: 3, kind: "draw", detail: { activePlayerId: "p2", count: 2 } }),
    ]);
    expect(turns.map((turn) => [turn.turn, turn.activePlayerId])).toEqual([
      [2, "p1"],
      [3, "p2"],
    ]);
    expect(turns[1]!.lines[0]!.to).toBe(2);
  });

  it("joins one attack into a single line and counts copies", () => {
    const attack = (cardName: string) => event({ kind: "attack", cardName, targets: ["Bot"] });
    const [turn] = trialLogTurns([attack("Elf"), attack("Elf"), attack("Hydra")]);
    expect(turn!.lines).toHaveLength(1);
    expect(turn!.lines[0]!.cards.map((card) => [card.name, card.count])).toEqual([
      ["Elf", 2],
      ["Hydra", 1],
    ]);
  });

  it("tells a land drop from other ways onto the battlefield", () => {
    const move = (from: string | undefined, types: string[]) =>
      event({
        cardName: "Forest",
        from,
        to: "battlefield",
        detail: { activePlayerId: "p1", types },
      });
    expect(
      kinds([move("hand", ["Land"]), move("library", ["Land"]), move("stack", ["Creature"])]),
    ).toEqual(["land", "put", "resolve"]);
  });

  it("carries the value of X into the cast line", () => {
    const [turn] = trialLogTurns([
      event({ kind: "stackAdd", cardName: "Syncopate", detail: { activePlayerId: "p1", x: 2 } }),
    ]);
    expect(turn!.lines[0]!.x).toBe(2);
  });

  it("leaves out a resolved instant going to the graveyard, but not a lost permanent spell", () => {
    const fromStack = (types: string[]) =>
      event({
        cardName: "Opt",
        from: "stack",
        to: "graveyard",
        detail: { activePlayerId: "p1", types },
      });
    expect(kinds([fromStack(["Instant"])])).toEqual([]);
    expect(kinds([fromStack(["Creature"])])).toEqual(["graveyard"]);
  });
});
