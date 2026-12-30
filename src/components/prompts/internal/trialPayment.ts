import type { Prompt } from "@/protocol";
import { usePromptPreferencesStore } from "@/stores/usePromptPreferencesStore";
import type { AutoResolution } from "./promptHandlers";

const FORCE_SHOW: AutoResolution = { kind: "force-show" };

/**
 * On the trial board one click casts: the engine taps for the cost and the payment is confirmed.
 * Mana tapped beforehand is used first, so choosing the lands yourself still works, and costs that
 * can be paid in more than one way are always asked.
 */
export function trialPayment(prompt: Prompt, previous: Prompt | null): AutoResolution {
  const { input } = prompt;
  if (input.type !== "payManaCost" || usePromptPreferencesStore.getState().fullControl)
    return FORCE_SHOW;
  const choosesResource = input.actions.some(
    (action) =>
      action.type === "useResource" ||
      action.type === "releaseResource" ||
      action.type === "payLife",
  );
  if (choosesResource) return FORCE_SHOW;
  if (input.canConfirmFromPool)
    return { kind: "auto", respond: { type: "pay", auto: false }, reason: "cost is covered" };
  const alreadyTried =
    previous?.input.type === "payManaCost" && previous.input.cardId === input.cardId;
  if (alreadyTried) return FORCE_SHOW;
  return { kind: "auto", respond: { type: "pay", auto: true }, reason: "tap for the cost" };
}
