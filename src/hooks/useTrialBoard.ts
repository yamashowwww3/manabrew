import { useIsMobileGame } from "@/hooks/useBreakpoints";
import { useGameStore } from "@/stores/useGameStore";

/**
 * The two-seat board. Phones, spectators, tables of three or more and the manual
 * tabletop keep the shared desktop and mobile scenes, which it has no layout for.
 */
export function useTrialBoard(): boolean {
  const mobile = useIsMobileGame();
  const headsUp = useGameStore(
    (s) =>
      (!s.isSpectator || s.isReplay) &&
      s.singlePlayerSetup?.runtimeKind !== "manual-tabletop" &&
      s.gameView?.players.length === 2,
  );
  return !mobile && headsUp;
}
