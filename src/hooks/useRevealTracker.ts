import { useEffect } from "react";
import { localPlayerIdOf } from "@/hooks/useLocalPlayerId";
import { announcedCardId, revealedByPrompt, revealedByView } from "@/lib/revealedCards";
import type { GameState } from "@/stores/gameStore.types";
import { useGameStore } from "@/stores/useGameStore";
import { useRevealedCardsStore } from "@/stores/useRevealedCardsStore";

/** Listens to the store itself, since prompts can be answered before React renders them. */
export function useRevealTracker(): void {
  useEffect(() => {
    const track = (state: GameState, previous: GameState | null) => {
      const { gameView, currentPrompt } = state;
      const localId = localPlayerIdOf(state);
      if (!gameView?.gameId || !localId) return;
      const revealed = useRevealedCardsStore.getState();
      revealed.startGame(gameView.gameId);
      if (gameView !== previous?.gameView)
        revealed.add(revealedByView(previous?.gameView ?? null, gameView, localId));
      if (currentPrompt && currentPrompt !== previous?.currentPrompt) {
        revealed.add(revealedByPrompt(currentPrompt.input, localId, gameView.turn));
        const announced = announcedCardId(currentPrompt);
        if (announced) revealed.withdraw(announced);
      }
    };
    track(useGameStore.getState(), null);
    return useGameStore.subscribe(track);
  }, []);
}
