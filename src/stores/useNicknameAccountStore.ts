import { create } from "zustand";
import {
  AccountApiError,
  loginNicknameAccount,
  registerNicknameAccount,
} from "@/api/nicknameAccount";
import { ACCOUNT_TEXT } from "@/lib/matchText";
import { usePreferencesStore } from "@/stores/usePreferencesStore";

const TOKEN_STORAGE_KEY = "letsgopt.account.token";
const NICKNAME_STORAGE_KEY = "letsgopt.account.nickname";

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function accountErrorMessage(error: unknown): string {
  if (error instanceof AccountApiError) {
    if (error.status === 409 || error.code === "nickname_taken") return ACCOUNT_TEXT.nicknameTaken;
    if (error.status === 401) return ACCOUNT_TEXT.invalidCredentials;
  }
  return ACCOUNT_TEXT.networkError;
}

interface NicknameAccountState {
  token: string | null;
  nickname: string | null;
  syncError: string | null;
  setSyncError: (message: string | null) => void;
  login: (nickname: string, pin: string) => Promise<void>;
  register: (nickname: string, pin: string) => Promise<void>;
  logout: () => void;
}

export const useNicknameAccountStore = create<NicknameAccountState>()((set) => {
  function applySession(token: string, nickname: string): void {
    writeStored(TOKEN_STORAGE_KEY, token);
    writeStored(NICKNAME_STORAGE_KEY, nickname);
    usePreferencesStore.getState().setServerUsername(nickname);
    set({ token, nickname, syncError: null });
  }

  return {
    token: readStored(TOKEN_STORAGE_KEY),
    nickname: readStored(NICKNAME_STORAGE_KEY),
    syncError: null,
    setSyncError: (syncError) => set({ syncError }),
    login: async (nickname, pin) => {
      const session = await loginNicknameAccount(nickname, pin);
      applySession(session.token, session.nickname);
    },
    register: async (nickname, pin) => {
      const session = await registerNicknameAccount(nickname, pin);
      applySession(session.token, session.nickname);
    },
    logout: () => {
      writeStored(TOKEN_STORAGE_KEY, null);
      writeStored(NICKNAME_STORAGE_KEY, null);
      set({ token: null, nickname: null, syncError: null });
    },
  };
});
