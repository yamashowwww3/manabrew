import { uploadReplayGame } from "@/api/replayApi";
import { packReplay, ReplayRecorder } from "@/lib/replay";
import { storedReplayGames, storeReplayGame, type StoredReplayGame } from "@/lib/replayStorage";
import type { GameViewDto } from "@/protocol/game";

interface GameContext {
  slot: string;
  /** Played at a table, where only the room knows that the other seat is a person. */
  multiplayer: boolean;
  matchId?: string;
  gameNumber?: number;
}

let current: { gameId: string; recorder: ReplayRecorder } | null = null;
/** Also held here, for a browser that refuses to store anything. */
const finished = new Map<string, StoredReplayGame>();
let saving: Promise<void> = Promise.resolve();

export function captureReplayState(view: GameViewDto, context: GameContext): void {
  if (!view.gameId || !Array.isArray(view.zones) || !view.players?.length) return;
  if (current?.gameId !== view.gameId) {
    if (finished.has(view.gameId)) return;
    current = { gameId: view.gameId, recorder: new ReplayRecorder() };
  }
  current.recorder.add(
    context.multiplayer
      ? { ...view, players: view.players.map((player) => ({ ...player, isHuman: true })) }
      : view,
  );
  if (!view.gameOver) return;
  const { gameId, recorder } = current;
  const frames = [...recorder.frames];
  const gameNumber = context.gameNumber ?? 1;
  saving = saving
    .then(async () => {
      const payload = await packReplay({
        version: 1,
        gameId,
        gameNumber,
        slot: context.slot,
        frames,
      });
      const game = {
        gameId,
        matchId: context.matchId,
        gameNumber,
        savedAt: Date.now(),
        payload,
      };
      finished.set(gameId, game);
      await storeReplayGame(game);
    })
    .catch((error: unknown) => console.warn("[replay] could not keep the game", error));
}

/** The match's link, and the upload that fills it with what this device recorded. */
export async function prepareReplay(
  gameId: string,
  matchId?: string,
): Promise<{ url: string; upload: () => Promise<void> }> {
  await saving;
  const games = new Map(finished);
  for (const game of await storedReplayGames().catch(() => [])) games.set(game.gameId, game);
  const wanted = [...games.values()].filter((game) =>
    matchId ? game.matchId === matchId : game.gameId === gameId,
  );
  if (wanted.length === 0) throw new Error("No recorded game to share.");
  const key = `manabrew:replay:${matchId ?? gameId}`;
  const id = localStorage.getItem(key) ?? crypto.randomUUID().replaceAll("-", "");
  localStorage.setItem(key, id);
  return {
    url: `${window.location.origin}/replay/${id}`,
    upload: async () => {
      for (const game of wanted) await uploadReplayGame(id, game.gameNumber, game.payload);
    },
  };
}

export async function shareReplay(gameId: string, matchId?: string): Promise<string> {
  const { url, upload } = await prepareReplay(gameId, matchId);
  await upload();
  return url;
}

const UPLOAD_ATTEMPTS = 3;
const UPLOAD_RETRY_MS = 3_000;

/** Fills the match's link in the background and answers it, or null when nothing was recorded. */
export async function publishReplay(gameId: string, matchId?: string): Promise<string | null> {
  const replay = await prepareReplay(gameId, matchId).catch(() => null);
  if (!replay) return null;
  void (async () => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await replay.upload();
      } catch (error) {
        if (attempt === UPLOAD_ATTEMPTS) {
          console.warn("[replay] could not be uploaded", error);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, UPLOAD_RETRY_MS));
      }
    }
  })();
  return replay.url;
}
