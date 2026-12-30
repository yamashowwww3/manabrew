import { useIsMobileGame } from "@/hooks/useBreakpoints";
import { useIsTrialGame } from "@/hooks/useIsTrialGame";

export function useTrialBoard(): boolean {
  const mobile = useIsMobileGame();
  return useIsTrialGame() && !mobile;
}
