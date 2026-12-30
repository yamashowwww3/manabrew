import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { Deck } from "@/protocol/deck";
import { postGameStatus } from "@/game/postGameStatus";
import { useMultiplayerRematch } from "@/hooks/useMultiplayerRematch";
import { useGameStore } from "@/stores/useGameStore";
import { useServerStore } from "@/stores/useServerStore";
import { RELAY_FEATURE, type MatchInfo, type PlayerDeckInfo } from "@/types/server";
import type { SideboardDiff } from "@/lib/sideboard";
import { ROUTES } from "@/lib/constants";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

const EMPTY_PLAYER_STATUSES: Readonly<Record<string, string>> = {};
const EMPTY_REMATCH_REQUESTS: readonly string[] = [];

/** The relay moves `game_number` on as soon as a game ends, so sideboarding is
 *  filed under the game that was last played. */
function saveSideboardDiff(match: MatchInfo, diff: SideboardDiff): void {
  const afterGame = match.games.at(-1)?.game_number;
  if (!afterGame) return;
  try {
    localStorage.setItem(
      `manabrew:sideboard-diff:${match.match_id}:${afterGame}`,
      JSON.stringify(diff),
    );
  } catch {
    // Diff retention is best-effort.
  }
}

export function usePostGame(completed: boolean, managedReturn: boolean, concedingMatch = false) {
  const navigate = useNavigate();
  const singlePlayerSetup = useGameStore((state) => state.singlePlayerSetup);
  const isMultiplayer = useGameStore((state) => state.isMultiplayer);
  const engineCrash = useGameStore((state) => state.engineCrash);
  const room = useServerStore((state) => state.currentRoom);
  const username = useServerStore((state) => state.username);
  const connected = useServerStore((state) => state.connected);
  const playerOrder = useServerStore((state) => state.playerOrder);
  const playerDecks = useServerStore((state) => state.playerDecks);
  const supportsRematch = useServerStore((state) =>
    state.hasRelayFeature(RELAY_FEATURE.GameRematch),
  );
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [deckPickerOpen, setDeckPickerOpen] = useState(false);
  const [sideboardOpen, setSideboardOpen] = useState(false);
  const [sideboardDiff, setSideboardDiff] = useState<SideboardDiff | null>(null);
  const [previousDeck, setPreviousDeck] = useState<PlayerDeckInfo | undefined>(() =>
    useServerStore.getState().playerDecks.find((player) => player.username === username),
  );
  const multiplayer = isMultiplayer && !singlePlayerSetup;
  const match = multiplayer ? room?.match_info : undefined;
  const matchDecided = Boolean(match?.winner);
  useMultiplayerRematch(completed && multiplayer && !managedReturn);
  const status = useMemo(
    () => postGameStatus(room, username, playerOrder, connected),
    [room, username, playerOrder, connected],
  );
  const run = (action: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    void action()
      .catch((failure: unknown) => {
        const message =
          failure instanceof Error ? failure.message : "Could not prepare the next game.";
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        pending.current = false;
        setBusy(false);
      });
  };
  const canChoose =
    completed &&
    !engineCrash &&
    !managedReturn &&
    (singlePlayerSetup ||
      (multiplayer &&
        connected &&
        supportsRematch &&
        room?.status === "Finished" &&
        room.rematch?.players.some((player) => player.username === username)));
  // Between the games of a match there is only one thing to do next, so
  // sideboarding opens by itself, once per finished game.
  const finishedGame = room?.rematch?.game_id;
  const handledGame = useRef<string | null>(null);
  const continuesMatch =
    canChoose && multiplayer && !!match && !matchDecided && !room?.rematch?.cancelled;
  useEffect(() => {
    if (!continuesMatch || !finishedGame || handledGame.current === finishedGame) return;
    handledGame.current = finishedGame;
    const proceed = async () => {
      const server = useServerStore.getState();
      if (concedingMatch) {
        await server.setRematchIntent("ConcedeMatch");
        return;
      }
      await server.setRematchIntent("ChoosingDeck");
      setSideboardOpen(true);
    };
    queueMicrotask(() => run(proceed));
  }, [continuesMatch, finishedGame, concedingMatch]);
  const onPlayAgain =
    canChoose && !matchDecided && (!multiplayer || !room?.rematch?.cancelled)
      ? () =>
          run(async () => {
            if (singlePlayerSetup) {
              const started = await useGameStore.getState().restartGame();
              if (!started) throw new Error(i18n._(msg`The next game could not be started.`));
            } else {
              await useServerStore.getState().setRematchIntent(status.ready ? "Deciding" : "Ready");
            }
          })
      : null;
  const onChangeDeck = canChoose
    ? () =>
        run(async () => {
          if (singlePlayerSetup) {
            await useGameStore.getState().endGame();
            navigate(
              singlePlayerSetup.trial ? ROUTES.PLAY_OFFLINE_TRIAL : ROUTES.PLAY_OFFLINE_CONSTRUCTED,
              {
                replace: true,
                state: { singlePlayerSetup },
              },
            );
          } else if (room?.rematch?.cancelled || matchDecided) {
            await useServerStore.getState().returnToLobby();
          } else if (match) {
            await useServerStore.getState().setRematchIntent("ChoosingDeck");
            setSideboardOpen(true);
          } else {
            await useServerStore.getState().setRematchIntent("ChoosingDeck");
            setDeckPickerOpen(true);
          }
        })
    : null;
  const onHome = () =>
    run(async () => {
      await useGameStore.getState().endGame();
      useGameStore.setState({ singlePlayerSetup: null });
      navigate("/play", { replace: true });
    });
  const onSideboardOpenChange = (open: boolean) => {
    setSideboardOpen(open);
    if (!open && useServerStore.getState().currentRoom?.status === "Finished") {
      void useServerStore
        .getState()
        .setRematchIntent("Deciding")
        .catch((failure: unknown) => {
          toast.error(
            failure instanceof Error
              ? failure.message
              : i18n._(msg`Could not cancel sideboarding.`),
          );
        });
    }
  };
  const onSideboardConfirm = (deck: Deck, diff: SideboardDiff) =>
    run(async () => {
      const server = useServerStore.getState();
      const changed = diff.cardsIn.length > 0 || diff.cardsOut.length > 0;
      if (changed) {
        await server.setDeckSelection(deck.name, deck, previousDeck?.commander_name);
        setPreviousDeck({
          username: server.username ?? "",
          deck_name: deck.name,
          deck,
          commander_name: previousDeck?.commander_name,
          published_deck_id: previousDeck?.published_deck_id,
        });
      }
      if (match) saveSideboardDiff(match, diff);
      setSideboardDiff(diff);
      setSideboardOpen(false);
      await server.setRematchIntent("Ready");
    });
  const onPickerOpenChange = (open: boolean) => {
    setDeckPickerOpen(open);
    if (!open && useServerStore.getState().currentRoom?.status === "Finished") {
      void useServerStore
        .getState()
        .setRematchIntent("Deciding")
        .catch((failure: unknown) => {
          toast.error(
            failure instanceof Error
              ? failure.message
              : i18n._(msg`Could not cancel deck selection.`),
          );
        });
    }
  };
  const onDeckSelected = (
    deck: Deck,
    _formatId: string,
    commanderName?: string,
    _playerCount?: number,
    publishedDeckId?: string,
  ) =>
    run(async () => {
      const server = useServerStore.getState();
      await server.setDeckSelection(deck.name, deck, commanderName, publishedDeckId);
      setPreviousDeck({
        username: server.username ?? "",
        deck_name: deck.name,
        deck,
        commander_name: commanderName,
        published_deck_id: publishedDeckId,
      });
      await server.setRematchIntent("Ready");
    });
  return {
    busy,
    ready: multiplayer && status.ready,
    playerStatuses: multiplayer ? status.playerStatuses : EMPTY_PLAYER_STATUSES,
    rematchRequests: multiplayer ? status.rematchRequests : EMPTY_REMATCH_REQUESTS,
    statusMessage:
      error ??
      (managedReturn ? "Returning to your session…" : multiplayer ? status.statusMessage : null),
    onPlayAgain,
    onChangeDeck,
    onHome,
    deckPickerOpen,
    onPickerOpenChange,
    sideboardOpen: sideboardOpen && !matchDecided,
    onSideboardOpenChange,
    onSideboardConfirm,
    sideboardDiff,
    match,
    sideboardDeck: playerDecks.find((player) => player.username === username) ?? previousDeck,
    onDeckSelected,
    previousDeck,
    room,
  };
}
