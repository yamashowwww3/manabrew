import { create } from "zustand";

interface TrialSidebarState {
  open: boolean;
  revealedOpen: boolean;
  setOpen: (open: boolean) => void;
  setRevealedOpen: (open: boolean) => void;
  toggleRevealed: () => void;
}

export const useTrialSidebarStore = create<TrialSidebarState>((set) => ({
  open: true,
  revealedOpen: false,
  setOpen: (open) => set({ open }),
  setRevealedOpen: (revealedOpen) => set({ revealedOpen }),
  toggleRevealed: () =>
    set((state) =>
      state.open ? { revealedOpen: !state.revealedOpen } : { open: true, revealedOpen: true },
    ),
}));
