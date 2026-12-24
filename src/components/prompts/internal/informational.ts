import { isToggledOff, type PromptResolver } from "./promptHandlers";

/**
 * Library search first reveals the whole library, then asks for a choice.
 * Auto-ack that pre-stage so the player goes straight to the selection
 * screen. Scry/surveil use their own prompt type, and small reveals
 * (top-N, hand, manifest, ...) still show.
 */
export function isLibrarySearchReveal(input: {
  zone?: string;
  cards?: readonly unknown[];
}): boolean {
  return input.zone === "library" && (input.cards?.length ?? 0) >= 20;
}

export const ackReveal: PromptResolver<"revealCards"> = (prompt, ctx) => {
  if (isLibrarySearchReveal(prompt.input)) {
    return {
      kind: "auto",
      respond: { type: "revealCardsAcknowledged" },
      reason: `Library search reveal; auto-ack to selection`,
    };
  }
  if (!isToggledOff("revealCards", ctx)) return { kind: "force-show" };
  return {
    kind: "auto",
    respond: { type: "revealCardsAcknowledged" },
    reason: `RevealCards toggled off; auto-ack`,
  };
};

export const ackDiceRolled: PromptResolver<"diceRolled"> = (_prompt, ctx) => {
  if (!isToggledOff("diceRolled", ctx)) return { kind: "force-show" };
  return {
    kind: "auto",
    respond: { type: "diceRolledAcknowledged" },
    reason: `DiceRolled toggled off; auto-ack`,
  };
};
