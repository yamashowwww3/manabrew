import { describe, expect, it } from "vitest";
import { undoTargetCheckpoint } from "./undoTarget";
import type { CheckpointDto } from "@/protocol/game";

function checkpoint(id: number, decidingPlayerId: string, decision: string): CheckpointDto {
  return {
    checkpointId: id,
    turn: 1,
    step: "main1",
    activePlayerId: "player-0",
    decision,
    decidingPlayerId,
    log: [],
  };
}

describe("undoTargetCheckpoint", () => {
  it("targets my latest decision so a land drop is undone in one step", () => {
    const checkpoints = [
      checkpoint(1, "player-0", "Pass priority"),
      checkpoint(2, "player-0", "Play an action"),
    ];
    expect(undoTargetCheckpoint(checkpoints, "player-0")?.checkpointId).toBe(2);
  });

  it("skips bot decisions after my action", () => {
    const checkpoints = [
      checkpoint(1, "player-0", "Play an action"),
      checkpoint(2, "player-0", "Pass priority"),
      checkpoint(3, "player-1", "Play an action"),
      checkpoint(4, "player-1", "Pass priority"),
    ];
    // One Undo reaches my last real action, skipping my pass and the
    // bot's response after it.
    expect(undoTargetCheckpoint(checkpoints, "player-0")?.checkpointId).toBe(1);
  });

  it("targets declare attackers/blockers past later passes", () => {
    const attackers = [
      checkpoint(1, "player-0", "Declare attackers"),
      checkpoint(2, "player-0", "Pass priority"),
      checkpoint(3, "player-1", "Declare blockers"),
      checkpoint(4, "player-1", "Pass priority"),
    ];
    expect(undoTargetCheckpoint(attackers, "player-0")?.checkpointId).toBe(1);
    const blockers = [
      checkpoint(1, "player-1", "Declare attackers"),
      checkpoint(2, "player-0", "Declare blockers"),
      checkpoint(3, "player-0", "Pass priority"),
    ];
    expect(undoTargetCheckpoint(blockers, "player-0")?.checkpointId).toBe(2);
  });

  it("falls back to the latest checkpoint without a player id", () => {
    const checkpoints = [checkpoint(1, "player-1", "Play an action")];
    expect(undoTargetCheckpoint(checkpoints, null)?.checkpointId).toBe(1);
    expect(undoTargetCheckpoint([], "player-0")).toBeNull();
  });
});

