import type { Prompt, PromptOutput } from "@/protocol";
import type { CheckpointDto } from "@/protocol/game";
import type { ClientGameView } from "@/stores/gameStore.types";

type Answer = PromptOutput["output"];

const PASSIVE_DECISIONS = new Set([
  "Pass priority",
  "Pay mana",
  "Acknowledge revealed cards",
  "Acknowledge dice roll",
]);

function playsLand(prompt: Prompt, answer: Answer, view: ClientGameView): boolean {
  if (prompt.input.type !== "chooseAction" || answer.type !== "act") return false;
  const action = prompt.input.actions.find((candidate) => candidate.id === answer.actionId);
  if (action?.type !== "cast") return false;
  const card = view.zones.flatMap((zone) => zone.cards).find(({ id }) => id === action.cardId);
  return card?.visibility === "visible" && card.types.includes("Land");
}

/** Passing is a choice only when something else could be done and it is not your own spell resolving. */
function passIsChoice(prompt: Prompt, view: ClientGameView, playerId: string): boolean {
  if (prompt.input.type !== "chooseAction") return true;
  if (view.stack.at(-1)?.controllerId === playerId) return false;
  return prompt.input.actions.some(
    (action) =>
      action.type === "cast" || (action.type === "activateAbility" && !action.isManaAbility),
  );
}

/**
 * Remembers which engine checkpoints were choices the player made, so one Undo goes back one choice.
 * Answers sent for the player, payments, and the targets or modes of a spell being cast are not
 * choices of their own.
 */
export class ChoiceLog {
  private gameId: string | null = null;
  private readonly choices = new Map<number, boolean>();
  private announcing = false;
  private automatic = false;

  /** Answers sent while `send` runs were not made by the player. */
  whileAutomatic<T>(send: () => T): T {
    this.automatic = true;
    try {
      return send();
    } finally {
      this.automatic = false;
    }
  }

  note(prompt: Prompt, answer: Answer, view: ClientGameView, playerId: string): void {
    if (view.gameId !== this.gameId) {
      this.gameId = view.gameId;
      this.choices.clear();
      this.announcing = false;
    }
    const checkpointId = (view.checkpoints.at(-1)?.checkpointId ?? 0) + 1;
    for (const id of this.choices.keys()) if (id >= checkpointId) this.choices.delete(id);
    this.choices.set(checkpointId, this.isChoice(prompt, answer, view, playerId));
  }

  undoTarget(checkpoints: readonly CheckpointDto[], playerId: string | null): CheckpointDto | null {
    for (let index = checkpoints.length - 1; index >= 0; index--) {
      const checkpoint = checkpoints[index]!;
      if (checkpoint.decidingPlayerId !== playerId) continue;
      if (
        this.choices.get(checkpoint.checkpointId) ??
        !PASSIVE_DECISIONS.has(checkpoint.decision ?? "")
      )
        return checkpoint;
    }
    return null;
  }

  private isChoice(
    prompt: Prompt,
    answer: Answer,
    view: ClientGameView,
    playerId: string,
  ): boolean {
    const { type } = prompt.input;
    const announcing = this.announcing && type !== "chooseAction";
    this.announcing = announcing && type !== "payManaCost";
    if (this.automatic || announcing || type === "payManaCost") return false;
    if (type === "revealCards" || type === "diceRolled") return false;
    if (answer.type === "pass") return passIsChoice(prompt, view, playerId);
    if (type === "chooseAction") this.announcing = !playsLand(prompt, answer, view);
    return true;
  }
}

export const choiceLog = new ChoiceLog();
