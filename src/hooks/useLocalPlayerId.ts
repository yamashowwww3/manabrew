import { useGameStore } from "@/stores/useGameStore";
import type { GameState } from "@/stores/gameStore.types";

export function localPlayerIdOf(state: GameState): string | null {
  const players = state.gameView?.players ?? [];
  const local =
    players.find((player) => player.id === state.myPlayerSlot) ??
    players.find((player) => player.isHuman) ??
    players[0];
  return local?.id ?? null;
}

export function useLocalPlayerId(): string | null {
  return useGameStore(localPlayerIdOf);
}
