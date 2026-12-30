import { create } from "zustand";
import type { RevealedCard } from "@/lib/revealedCards";
import { useTrialSidebarStore } from "@/stores/useTrialSidebarStore";

interface RevealedCardsState {
  gameId: string | null;
  entries: RevealedCard[];
  startGame: (gameId: string) => void;
  add: (entries: RevealedCard[]) => void;
  remove: (cardId: string) => void;
  /** Takes back a card that only looked revealed, and the panel it opened. */
  withdraw: (cardId: string) => void;
  clear: () => void;
}

export const useRevealedCardsStore = create<RevealedCardsState>((set, get) => ({
  gameId: null,
  entries: [],
  startGame: (gameId) => {
    if (get().gameId !== gameId) set({ gameId, entries: [] });
  },
  add: (entries) => {
    const known = new Set(get().entries.map((entry) => entry.card.id));
    const added = entries.filter((entry) => !known.has(entry.card.id));
    if (added.length === 0) return;
    set((state) => ({ entries: [...state.entries, ...added] }));
    useTrialSidebarStore.getState().setRevealedOpen(true);
  },
  remove: (cardId) =>
    set((state) => ({ entries: state.entries.filter((entry) => entry.card.id !== cardId) })),
  withdraw: (cardId) => {
    if (!get().entries.some((entry) => entry.card.id === cardId)) return;
    get().remove(cardId);
    if (get().entries.length === 0) useTrialSidebarStore.getState().setRevealedOpen(false);
  },
  clear: () => set({ entries: [] }),
}));
