import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameLogRecord } from "@/lib/playLog";
import { replayStates, type ReplayGame } from "@/lib/replay";
import type { GameViewDto } from "@/protocol/game";
import { normalizeGameView } from "@/stores/gameStore.constants";
import type { ClientGameView } from "@/stores/gameStore.types";
import { useGameStore } from "@/stores/useGameStore";
import { advanceGameRecord, usePlayLogStore } from "@/stores/usePlayLogStore";

/** How long a frame stays up while playing: one that logs something, and one that does not. */
const EVENT_FRAME_MS = 1100;
const QUIET_FRAME_MS = 160;

interface PreparedGame {
  gameId: string;
  slot: string;
  states: GameViewDto[];
  records: GameLogRecord[];
}

function prepare(game: ReplayGame): PreparedGame {
  const states = replayStates(game);
  const records: GameLogRecord[] = [];
  let previous: ClientGameView | null = null;
  for (const state of states) {
    const view = normalizeGameView(state, null);
    records.push(advanceGameRecord(records.at(-1), previous, view, {}));
    previous = view;
  }
  return { gameId: states[0]!.gameId, slot: game.slot, states, records };
}

/** Puts recorded states on the ordinary board, which only ever reads the game store. */
export function useReplayPlayer(game: ReplayGame) {
  const prepared = useMemo(() => prepare(game), [game]);
  const last = prepared.states.length - 1;
  const [position, setPosition] = useState({ game: prepared, index: 0 });
  const index = position.game === prepared ? position.index : 0;
  const [wantsPlaying, setPlaying] = useState(false);
  const playing = wantsPlaying && index < last;
  const [speed, setSpeed] = useState(1);
  const instance = useRef(0);

  const seek = useCallback(
    (next: number) =>
      setPosition({ game: prepared, index: Math.max(0, Math.min(last, Math.round(next))) }),
    [prepared, last],
  );

  useEffect(() => {
    instance.current += 1;
    useGameStore.setState({
      isGameActive: true,
      isReplay: true,
      isSpectator: true,
      isMultiplayer: false,
      isHost: false,
      singlePlayerSetup: null,
      myPlayerSlot: prepared.slot,
      gameInstanceId: `replay-${instance.current}`,
      currentPrompt: null,
      selfConceded: false,
      fatalError: null,
      engineCrash: null,
      deferredQueue: [],
      isPrefetchingCards: false,
      gameDecks: {},
    });
  }, [prepared]);

  useEffect(() => {
    const record = prepared.records[index]!;
    usePlayLogStore.setState((log) => ({ games: { ...log.games, [prepared.gameId]: record } }));
    useGameStore.setState({ gameView: normalizeGameView(prepared.states[index]!, null) });
  }, [prepared, index]);

  useEffect(
    () => () =>
      useGameStore.setState({
        isGameActive: false,
        isReplay: false,
        isSpectator: false,
        myPlayerSlot: null,
        gameView: null,
      }),
    [],
  );

  const eventsAt = useCallback(
    (frame: number) => prepared.records[frame]?.events ?? prepared.records[0]!.events,
    [prepared],
  );
  /** The nearest frame that way on which the log or the turn changes. */
  const step = useCallback(
    (direction: 1 | -1) => {
      setPlaying(false);
      let at = index;
      while (at + direction >= 0 && at + direction <= last) {
        at += direction;
        const before = at - 1;
        if (before < 0) break;
        if (
          eventsAt(at) !== eventsAt(before) ||
          prepared.states[at]!.turn !== prepared.states[before]!.turn
        )
          break;
      }
      seek(at);
    },
    [index, last, eventsAt, prepared, seek],
  );
  const turn = useCallback(
    (direction: 1 | -1) => {
      setPlaying(false);
      const turnAt = (frame: number) => prepared.states[frame]!.turn;
      const firstOf = (frame: number) => {
        let at = frame;
        while (at > 0 && turnAt(at - 1) === turnAt(frame)) at -= 1;
        return at;
      };
      if (direction === -1) {
        const start = firstOf(index);
        seek(start < index || start === 0 ? start : firstOf(start - 1));
        return;
      }
      let at = index;
      while (at < last && turnAt(at) === turnAt(index)) at += 1;
      seek(at);
    },
    [index, last, prepared, seek],
  );

  useEffect(() => {
    if (!playing) return;
    const eventful = index > 0 && eventsAt(index) !== eventsAt(index - 1);
    const timer = setTimeout(
      () => seek(index + 1),
      (eventful ? EVENT_FRAME_MS : QUIET_FRAME_MS) / speed,
    );
    return () => clearTimeout(timer);
  }, [playing, index, last, speed, eventsAt, seek]);

  const togglePlaying = useCallback(() => {
    if (!playing && index >= last) seek(0);
    setPlaying(!playing);
  }, [playing, index, last, seek]);

  return {
    index,
    last,
    turnNumber: prepared.states[index]!.turn,
    playing,
    speed,
    setSpeed,
    seek,
    step,
    turn,
    togglePlaying,
  };
}

export type ReplayPlayer = ReturnType<typeof useReplayPlayer>;
