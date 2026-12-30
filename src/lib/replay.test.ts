import { describe, expect, it } from "vitest";
import type { GameViewDto } from "@/protocol/game";
import { packReplay, ReplayRecorder, replayStates, unpackReplay } from "./replay";

function view(turn: number, checkpointId: number, cards: string[]): GameViewDto {
  return {
    gameId: "g1",
    turn,
    step: "main1",
    players: [{ id: "player-0", life: 20 - turn }],
    zones: [
      {
        zone: "hand",
        ownerId: "player-0",
        count: cards.length,
        cards: cards.map((id) => ({ id })),
      },
    ],
    stack: [],
    checkpoints: [{ checkpointId, turn, step: "main1", log: ["a line"] }],
    decisionHistory: { rewinding: false },
  } as unknown as GameViewDto;
}

describe("replay", () => {
  it("gives back every recorded state after packing", async () => {
    const views = [view(1, 1, ["a", "b"]), view(1, 2, ["b"]), view(2, 3, ["b", "c"])];
    const recorder = new ReplayRecorder();
    views.forEach((entry) => recorder.add(entry));
    const packed = await packReplay({
      version: 1,
      gameId: "g1",
      gameNumber: 1,
      slot: "player-0",
      frames: recorder.frames,
    });
    const states = replayStates(await unpackReplay(packed));
    expect(states.map((state) => state.zones)).toEqual(views.map((entry) => entry.zones));
    expect(states.map((state) => state.turn)).toEqual([1, 1, 2]);
    expect(states.map((state) => state.checkpoints[0]!.checkpointId)).toEqual([1, 2, 3]);
  });

  it("skips a state that only moved the engine's own bookkeeping", () => {
    const recorder = new ReplayRecorder();
    recorder.add(view(1, 1, ["a"]));
    recorder.add(view(1, 2, ["a"]));
    expect(recorder.frames).toHaveLength(1);
  });
});
