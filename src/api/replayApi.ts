import { accountApiOrigin } from "@/api/nicknameAccount";

const TIMEOUT_MS = 30_000;

export async function uploadReplayGame(
  id: string,
  gameNumber: number,
  payload: string,
): Promise<void> {
  const response = await fetch(`${accountApiOrigin()}/api/replays`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, game_number: gameNumber, payload }),
  });
  if (!response.ok) throw new Error(`replay upload failed: ${response.status}`);
}

/** The recorded games in order, or null when no such replay exists. */
export async function fetchReplay(id: string): Promise<string[] | null> {
  const response = await fetch(`${accountApiOrigin()}/api/replays/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`replay download failed: ${response.status}`);
  const { games } = (await response.json()) as { games: { payload: string }[] };
  return games.map((game) => game.payload);
}
