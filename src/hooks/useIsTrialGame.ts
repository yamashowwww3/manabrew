import { useGameStore } from "@/stores/useGameStore";

export function useIsTrialGame(): boolean {
  return useGameStore((state) => state.singlePlayerSetup?.trial === true);
}
