import { useLayoutEffect, useRef } from "react";
import { useTrialBoard } from "@/hooks/useTrialBoard";
import { choiceLog } from "@/lib/choiceLog";
import type { Prompt } from "@/protocol";
import { useGameStore } from "@/stores/useGameStore";
import { usePromptPreferencesStore } from "@/stores/usePromptPreferencesStore";
import { resolvePrompt } from "./promptHandlers";
import { trialPayment } from "./trialPayment";

export function useAutoResolvePrompt(paused = false): void {
  const currentPrompt = useGameStore((s) => s.currentPrompt);
  const isWaitingForResponse = useGameStore((s) => s.isWaitingForResponse);
  const respond = useGameStore((s) => s.respond);

  const showOverrides = usePromptPreferencesStore((s) => s.show);
  const trialBoard = useTrialBoard();
  const lastAutoPaid = useRef<Prompt | null>(null);

  useLayoutEffect(() => {
    if (paused) return;
    if (!currentPrompt) return;
    if (isWaitingForResponse) return;

    if (currentPrompt.input.type !== "payManaCost") lastAutoPaid.current = null;
    const paying = trialBoard && currentPrompt.input.type === "payManaCost";
    const result = paying
      ? trialPayment(currentPrompt, lastAutoPaid.current)
      : resolvePrompt(currentPrompt, { prefs: { show: showOverrides } });
    if (result.kind !== "auto") return;
    if (paying) lastAutoPaid.current = currentPrompt;

    if (import.meta.env?.DEV) {
      console.debug(`[prompt-resolver] auto-respond ${currentPrompt.input.type}: ${result.reason}`);
    }
    void choiceLog.whileAutomatic(() => respond(result.respond));
  }, [paused, currentPrompt, isWaitingForResponse, respond, showOverrides, trialBoard]);
}
