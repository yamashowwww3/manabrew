import { relayDirectoryOrigin } from "@/api/relayDirectory";
import { KNOWN_RELAYS } from "@/config/knownRelays";
import type { SavedDeck } from "@/stores/useDeckStore";

const FALLBACK_ACCOUNT_API_ORIGIN = "https://relay--mtg-relay--yv2sxwfhqsgm.code.run";
const REQUEST_TIMEOUT_MS = 10_000;

export interface NicknameAccountSession {
  token: string;
  nickname: string;
}

export interface ServerDeckRecord {
  id: string;
  name: string;
  format: string;
  deckJson: string;
  updatedAt: string;
}

export class AccountApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code?: string) {
    super(code ?? `Account API answered ${status}`);
    this.name = "AccountApiError";
    this.status = status;
    this.code = code;
  }
}

function hasConfiguredRelay(): boolean {
  const runtimeHost =
    typeof window !== "undefined" ? window.__MANABREW_RUNTIME__?.relay?.host?.trim() : undefined;
  return Boolean(runtimeHost || import.meta.env.VITE_RELAY_HOST?.trim());
}

export function accountApiOrigin(): string {
  if (!hasConfiguredRelay()) return FALLBACK_ACCOUNT_API_ORIGIN;
  const relay = KNOWN_RELAYS[0];
  return relayDirectoryOrigin(relay.host, relay.port);
}

async function requestJson(
  path: string,
  init: Omit<RequestInit, "headers"> & { headers?: Record<string, string> },
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${accountApiOrigin()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const code =
        body !== null && typeof body === "object"
          ? ((body as { error?: unknown }).error ?? (body as { code?: unknown }).code)
          : undefined;
      throw new AccountApiError(response.status, typeof code === "string" ? code : undefined);
    }
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

function parseSession(body: unknown, fallbackNickname: string): NicknameAccountSession {
  const record = (body ?? {}) as { token?: unknown; nickname?: unknown };
  if (typeof record.token !== "string" || !record.token) {
    throw new AccountApiError(0, "invalid_response");
  }
  return {
    token: record.token,
    nickname: typeof record.nickname === "string" && record.nickname ? record.nickname : fallbackNickname,
  };
}

export async function registerNicknameAccount(
  nickname: string,
  pin: string,
): Promise<NicknameAccountSession> {
  const body = await requestJson("/api/account/register", {
    method: "POST",
    body: JSON.stringify({ nickname, pin }),
  });
  return parseSession(body, nickname);
}

export async function loginNicknameAccount(
  nickname: string,
  pin: string,
): Promise<NicknameAccountSession> {
  const body = await requestJson("/api/account/login", {
    method: "POST",
    body: JSON.stringify({ nickname, pin }),
  });
  return parseSession(body, nickname);
}

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export async function fetchServerDecks(token: string): Promise<ServerDeckRecord[]> {
  const body = await requestJson("/api/decks", { method: "GET", headers: authHeaders(token) });
  const decks = (body as { decks?: unknown } | null)?.decks;
  if (!Array.isArray(decks)) return [];
  const records: ServerDeckRecord[] = [];
  for (const entry of decks) {
    if (entry === null || typeof entry !== "object") continue;
    const record = entry as {
      id?: unknown;
      name?: unknown;
      format?: unknown;
      deck_json?: unknown;
      updated_at?: unknown;
    };
    if (record.id === undefined || record.id === null) continue;
    records.push({
      id: String(record.id),
      name: typeof record.name === "string" ? record.name : "",
      format: typeof record.format === "string" ? record.format : "standard",
      deckJson: typeof record.deck_json === "string" ? record.deck_json : "",
      updatedAt:
        typeof record.updated_at === "string" || typeof record.updated_at === "number"
          ? String(record.updated_at)
          : "",
    });
  }
  return records;
}

function deckPayload(saved: SavedDeck): string {
  return JSON.stringify({
    name: saved.deck.name,
    format: saved.deck.format ?? "standard",
    deck_json: JSON.stringify(saved),
  });
}

export async function createServerDeck(token: string, saved: SavedDeck): Promise<string> {
  const body = await requestJson("/api/decks", {
    method: "POST",
    headers: authHeaders(token),
    body: deckPayload(saved),
  });
  const id = (body as { id?: unknown } | null)?.id;
  if (id === undefined || id === null) throw new AccountApiError(0, "invalid_response");
  return String(id);
}

export async function updateServerDeck(
  token: string,
  serverDeckId: string,
  saved: SavedDeck,
): Promise<void> {
  await requestJson(`/api/decks/${encodeURIComponent(serverDeckId)}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: deckPayload(saved),
  });
}

export async function deleteServerDeck(token: string, serverDeckId: string): Promise<void> {
  await requestJson(`/api/decks/${encodeURIComponent(serverDeckId)}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
}
