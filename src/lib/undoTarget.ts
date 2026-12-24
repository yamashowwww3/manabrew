import type { CheckpointDto } from "@/protocol/game";

/**
 * Checkpoint to rewind to for a one-action Undo.
 *
 * A decision checkpoint's id is the journal position of that decision, and
 * rewinding to it replays everything *before* it — so rewinding to the
 * checkpoint of my own most recent decision undoes exactly that decision
 * (plus anything the opponent/bot did after it). Targeting the previous
 * checkpoint instead would undo two decisions.
 */
export function undoTargetCheckpoint(
  checkpoints: readonly CheckpointDto[],
  myPlayerId: string | null | undefined,
): CheckpointDto | null {
  if (checkpoints.length === 0) return null;
  if (myPlayerId) {
    // Skip my own priority passes / acknowledgements so one Undo reaches the
    // last real action (land drop, spell, declare attackers/blockers) even
    // after priority moved on and the bot responded.
    let latestMine: CheckpointDto | null = null;
    for (let i = checkpoints.length - 1; i >= 0; i--) {
      const checkpoint = checkpoints[i];
      if (checkpoint.decidingPlayerId !== myPlayerId) continue;
      latestMine ??= checkpoint;
      if (
        checkpoint.decision !== "Pass priority" &&
        checkpoint.decision !== "Acknowledge revealed cards" &&
        checkpoint.decision !== "Acknowledge dice roll"
      ) {
        return checkpoint;
      }
    }
    if (latestMine) return latestMine;
  }
  return checkpoints[checkpoints.length - 1];
}
