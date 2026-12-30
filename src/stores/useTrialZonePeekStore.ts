import { create } from "zustand";

interface TrialZonePeek {
  playerId: string;
  zone: string;
}

interface TrialZonePeekState {
  peek: TrialZonePeek | null;
  setPeek: (peek: TrialZonePeek | null) => void;
}

export const useTrialZonePeekStore = create<TrialZonePeekState>((set) => ({
  peek: null,
  setPeek: (peek) => set({ peek }),
}));
