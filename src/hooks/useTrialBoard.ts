import { useIsMobileGame } from "@/hooks/useBreakpoints";
import { useIsTrialGame } from "@/hooks/useIsTrialGame";
import { useGameStore } from "@/stores/useGameStore";
import { usePreferencesStore } from "@/stores/usePreferencesStore";

/** Whether this game is a match between two seats, one of which is ours. */
export function useIsHeadsUpMatch(): boolean {
  return useGameStore(
    (s) =>
      s.isMultiplayer && !s.isSpectator && !s.singlePlayerSetup && s.gameView?.players.length === 2,
  );
}

export function useTrialBoard(): boolean {
  const mobile = useIsMobileGame();
  const trialGame = useIsTrialGame();
  const headsUpMatch = useIsHeadsUpMatch();
  const inMatches = usePreferencesStore((s) => s.trialBoardInMatches);
  return !mobile && (trialGame || (inMatches && headsUpMatch));
}
