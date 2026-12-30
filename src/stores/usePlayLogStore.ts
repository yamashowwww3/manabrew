import { create } from "zustand";
import { extractPublicEvents, mergeCheckpoints, type GameLogRecord } from "@/lib/playLog";
import type { ClientGameView } from "@/stores/gameStore.types";

interface PlayLogState {
  games: Record<string, GameLogRecord>;
  order: string[];
  matchId?: string;
  gameNumber?: number;
  setMatchContext: (matchId?: string, gameNumber?: number) => void;
  recordView: (view: ClientGameView) => void;
}

const lastViews = new Map<string, ClientGameView>();

function persist(game: GameLogRecord) {
  if (!game.gameOver) return;
  try {
    const key = `manabrew:play-log:${game.matchId ?? game.gameId}`;
    const existing = JSON.parse(localStorage.getItem(key) ?? "[]") as GameLogRecord[];
    const next = [...existing.filter((entry) => entry.gameId !== game.gameId), game];
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    return;
  }
}

/** The game's record once `view` has followed `previous`. */
export function advanceGameRecord(
  existing: GameLogRecord | undefined,
  previous: ClientGameView | null,
  view: ClientGameView,
  match: { matchId?: string; gameNumber?: number },
): GameLogRecord {
  const merged = mergeCheckpoints(existing?.checkpoints ?? [], view.checkpoints ?? []);
  const seq =
    merged.checkpoints.length > 0
      ? Math.max(...merged.checkpoints.map((checkpoint) => checkpoint.checkpointId))
      : 0;
  const restoreTarget =
    view.restoreVote?.status.type === "approved" &&
    previous?.restoreVote?.status.type !== "approved"
      ? view.restoreVote.checkpoint.checkpointId
      : null;
  const rewound = merged.rewound || restoreTarget !== null;
  let events = existing?.events ?? [];
  let lifeHistory = existing?.lifeHistory ?? [];
  if (rewound) {
    const cutoff = restoreTarget ?? seq;
    events = events.filter((event) => event.seq <= cutoff);
    events = [
      ...events,
      {
        seq: cutoff,
        turn: view.turn,
        step: view.step,
        kind: "rewind" as const,
        text: "巻き戻しを実施（破棄された進行は記録から除去）",
      },
    ];
  } else {
    const added = extractPublicEvents(previous, view, seq);
    if (added.length > 0) events = [...events, ...added];
  }
  const life = Object.fromEntries(view.players.map((player) => [player.id, player.life]));
  const lastLife = lifeHistory.at(-1);
  if (!lastLife || view.players.some((player) => lastLife.life[player.id] !== player.life)) {
    lifeHistory = [...lifeHistory, { turn: view.turn, step: view.step, life }];
  }
  return {
    gameId: view.gameId,
    matchId: existing?.matchId ?? match.matchId,
    gameNumber: existing?.gameNumber ?? match.gameNumber,
    startedAt: existing?.startedAt ?? new Date().toISOString(),
    players: view.players.map((player) => ({ id: player.id, name: player.name })),
    checkpoints: merged.checkpoints,
    events,
    lifeHistory,
    winnerId: view.winnerId,
    gameOver: view.gameOver,
    partialFromStart:
      existing?.partialFromStart ??
      ((view.checkpoints?.[0]?.checkpointId ?? 0) > 0 || view.turn > 1),
    rewinds: (existing?.rewinds ?? 0) + (rewound ? 1 : 0),
  };
}

export const usePlayLogStore = create<PlayLogState>((set, get) => ({
  games: {},
  order: [],
  setMatchContext: (matchId, gameNumber) => {
    if (get().matchId !== matchId || get().gameNumber !== gameNumber) {
      set({ matchId, gameNumber });
    }
  },
  recordView: (view) => {
    if (!view.gameId || view.players.length === 0) return;
    const state = get();
    const existing = state.games[view.gameId];
    const game = advanceGameRecord(existing, lastViews.get(view.gameId) ?? null, view, state);
    lastViews.set(view.gameId, view);
    set({
      games: { ...state.games, [view.gameId]: game },
      order: existing ? state.order : [...state.order, view.gameId],
    });
    persist(game);
  },
}));

export function recordedGamesForMatch(matchId?: string): GameLogRecord[] {
  const state = usePlayLogStore.getState();
  const games = state.order
    .map((gameId) => state.games[gameId])
    .filter((game): game is GameLogRecord => Boolean(game));
  if (matchId) {
    const matched = games.filter((game) => game.matchId === matchId);
    if (matched.length > 0) return matched.slice(-3);
  }
  return games.slice(-1);
}
