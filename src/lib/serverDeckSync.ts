import {
  AccountApiError,
  createServerDeck,
  deleteServerDeck,
  fetchServerDecks,
  updateServerDeck,
  type ServerDeckRecord,
} from "@/api/nicknameAccount";
import { ACCOUNT_TEXT } from "@/lib/matchText";
import type { DeckFormat } from "@/protocol/deck";
import { useDeckStore, type SavedDeck } from "@/stores/useDeckStore";
import { useNicknameAccountStore } from "@/stores/useNicknameAccountStore";
import type { EditorDeck } from "@/types/manabrew";

const PUSH_DEBOUNCE_MS = 800;

let started = false;
let baseline = new Map<string, string>();
let lastKnownServerIds = new Map<string, string>();
let refreshing: Promise<void> | null = null;
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const inFlight = new Set<string>();
const dirtyWhileInFlight = new Set<string>();
const failedDeckIds = new Set<string>();

function signature(saved: SavedDeck): string {
  return JSON.stringify({ deck: saved.deck, savedAt: saved.savedAt });
}

function isSyncable(saved: SavedDeck): boolean {
  return !saved.accountDeckId && !saved.deck.draft;
}

function parseUpdatedAt(value: string): number {
  if (/^\d+$/.test(value)) {
    const numeric = Number(value);
    return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function parseServerDeck(record: ServerDeckRecord): SavedDeck | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(record.deckJson);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object") return null;
  const candidate = parsed as { deck?: unknown; savedAt?: unknown; cards?: unknown };
  const deck =
    candidate.deck !== null &&
    typeof candidate.deck === "object" &&
    Array.isArray((candidate.deck as EditorDeck).cards)
      ? (candidate.deck as EditorDeck)
      : Array.isArray(candidate.cards)
        ? (parsed as EditorDeck)
        : null;
  if (!deck) return null;
  const updatedAt = parseUpdatedAt(record.updatedAt);
  return {
    id: `server:${record.id}`,
    deck: {
      ...deck,
      name: record.name || deck.name,
      format: (record.format || deck.format || "standard") as DeckFormat,
      draft: undefined,
    },
    savedAt: updatedAt || (typeof candidate.savedAt === "number" ? candidate.savedAt : Date.now()),
    serverDeckId: record.id,
  };
}

function handleAuthFailure(error: unknown): boolean {
  if (error instanceof AccountApiError && error.status === 401) {
    useNicknameAccountStore.getState().logout();
    return true;
  }
  return false;
}

function schedulePush(localId: string, delay = PUSH_DEBOUNCE_MS): void {
  const existing = pendingTimers.get(localId);
  if (existing) clearTimeout(existing);
  pendingTimers.set(
    localId,
    setTimeout(() => {
      pendingTimers.delete(localId);
      void pushDeck(localId);
    }, delay),
  );
}

function retryFailed(): void {
  for (const localId of [...failedDeckIds]) schedulePush(localId, 0);
}

async function pushDeck(localId: string): Promise<void> {
  if (inFlight.has(localId)) {
    dirtyWhileInFlight.add(localId);
    return;
  }
  const token = useNicknameAccountStore.getState().token;
  const saved = useDeckStore.getState().savedDecks.find((deck) => deck.id === localId);
  if (!token || !saved || !isSyncable(saved)) return;
  inFlight.add(localId);
  try {
    if (saved.serverDeckId) {
      await updateServerDeck(token, saved.serverDeckId, saved);
    } else {
      const serverDeckId = await createServerDeck(token, saved);
      const stillExists = useDeckStore
        .getState()
        .savedDecks.some((deck) => deck.id === localId);
      if (!stillExists) {
        await deleteServerDeck(token, serverDeckId).catch(() => undefined);
        return;
      }
      useDeckStore.setState((state) => ({
        savedDecks: state.savedDecks.map((deck) =>
          deck.id === localId && !deck.serverDeckId ? { ...deck, serverDeckId } : deck,
        ),
      }));
    }
    failedDeckIds.delete(localId);
    if (failedDeckIds.size === 0) useNicknameAccountStore.getState().setSyncError(null);
  } catch (error) {
    if (!handleAuthFailure(error)) {
      failedDeckIds.add(localId);
      useNicknameAccountStore.getState().setSyncError(ACCOUNT_TEXT.syncError);
    }
  } finally {
    inFlight.delete(localId);
    if (dirtyWhileInFlight.delete(localId)) schedulePush(localId, 0);
  }
}

async function pushDelete(serverDeckId: string): Promise<void> {
  const token = useNicknameAccountStore.getState().token;
  if (!token) return;
  try {
    await deleteServerDeck(token, serverDeckId);
  } catch (error) {
    if (!handleAuthFailure(error)) {
      useNicknameAccountStore.getState().setSyncError(ACCOUNT_TEXT.syncError);
    }
  }
}

function handleSavedDecksChange(savedDecks: SavedDeck[]): void {
  const token = useNicknameAccountStore.getState().token;
  const nextBaseline = new Map<string, string>();
  for (const saved of savedDecks) {
    const current = signature(saved);
    nextBaseline.set(saved.id, current);
    if (token && isSyncable(saved) && baseline.get(saved.id) !== current) {
      schedulePush(saved.id);
    }
  }
  if (token) {
    for (const localId of baseline.keys()) {
      if (nextBaseline.has(localId)) continue;
      const timer = pendingTimers.get(localId);
      if (timer) {
        clearTimeout(timer);
        pendingTimers.delete(localId);
      }
      failedDeckIds.delete(localId);
      const serverDeckId = lastKnownServerIds.get(localId);
      if (serverDeckId) void pushDelete(serverDeckId);
    }
  }
  baseline = nextBaseline;
  lastKnownServerIds = new Map(
    savedDecks
      .filter((saved) => saved.serverDeckId)
      .map((saved): [string, string] => [saved.id, saved.serverDeckId as string]),
  );
}

export async function refreshServerDecks(): Promise<void> {
  const token = useNicknameAccountStore.getState().token;
  if (!token) return;
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const records = await fetchServerDecks(token);
      if (useNicknameAccountStore.getState().token !== token) return;
      const serverDecks = records
        .map(parseServerDeck)
        .filter((deck): deck is SavedDeck => deck !== null);
      const byServerId = new Map<string, SavedDeck>(
        serverDecks.map((deck): [string, SavedDeck] => [deck.serverDeckId as string, deck]),
      );
      const seenServerIds = new Set<string>();
      const decksToPush: SavedDeck[] = [];
      const merged: SavedDeck[] = [];
      for (const saved of useDeckStore.getState().savedDecks) {
        if (!saved.serverDeckId || saved.accountDeckId) {
          merged.push(saved);
          continue;
        }
        const serverDeck = byServerId.get(saved.serverDeckId);
        if (!serverDeck) {
          merged.push({ ...saved, serverDeckId: undefined });
          continue;
        }
        seenServerIds.add(saved.serverDeckId);
        if (!saved.deck.draft && saved.savedAt > serverDeck.savedAt + 1000) {
          merged.push(saved);
          decksToPush.push(saved);
        } else {
          merged.push({ ...serverDeck, id: saved.id });
        }
      }
      for (const serverDeck of serverDecks) {
        if (!seenServerIds.has(serverDeck.serverDeckId as string)) merged.push(serverDeck);
      }
      baseline = new Map(merged.map((saved): [string, string] => [saved.id, signature(saved)]));
      lastKnownServerIds = new Map(
        merged
          .filter((saved) => saved.serverDeckId)
          .map((saved): [string, string] => [saved.id, saved.serverDeckId as string]),
      );
      useDeckStore.setState({ savedDecks: merged });
      useNicknameAccountStore.getState().setSyncError(null);
      for (const saved of decksToPush) schedulePush(saved.id, 0);
      retryFailed();
    } catch (error) {
      if (!handleAuthFailure(error)) {
        useNicknameAccountStore.getState().setSyncError(ACCOUNT_TEXT.syncError);
      }
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export function startServerDeckSync(): void {
  if (started) return;
  started = true;
  const savedDecks = useDeckStore.getState().savedDecks;
  baseline = new Map(savedDecks.map((saved): [string, string] => [saved.id, signature(saved)]));
  lastKnownServerIds = new Map(
    savedDecks
      .filter((saved) => saved.serverDeckId)
      .map((saved): [string, string] => [saved.id, saved.serverDeckId as string]),
  );
  useDeckStore.subscribe((state, previous) => {
    if (state.savedDecks !== previous.savedDecks) handleSavedDecksChange(state.savedDecks);
  });
  if (typeof window !== "undefined") window.addEventListener("online", retryFailed);
  if (useNicknameAccountStore.getState().token) void refreshServerDecks();
}
