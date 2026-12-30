import { useLayoutEffect, useMemo, useRef } from "react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import type { PublicEvent } from "@/lib/playLog";
import { trialLogTurns } from "@/lib/trialLog";
import { stripUsernameTag } from "@/lib/username";
import { useGameStore } from "@/stores/useGameStore";
import { usePlayLogStore } from "@/stores/usePlayLogStore";
import { TrialLogRow } from "./TrialLogRow";
import type { TrialHoverCard } from "./trial.types";

const SHOWN_EVENTS = 240;
const FOLLOW_SLACK_PX = 24;
const NO_EVENTS: PublicEvent[] = [];

export function TrialLog({ onHoverCard }: { onHoverCard: TrialHoverCard }) {
  const localId = useLocalPlayerId();
  const gameId = useGameStore((s) => s.gameView?.gameId ?? "");
  const players = useGameStore((s) => s.gameView?.players);
  const events = usePlayLogStore((s) => s.games[gameId]?.events ?? NO_EVENTS);
  const turns = useMemo(() => trialLogTurns(events.slice(-SHOWN_EVENTS)), [events]);
  const playerNames = useMemo(
    () => players?.map((player) => player.name) ?? [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players?.map((player) => player.name).join("\n")],
  );
  const nameOf = (id: string | undefined) =>
    id && id === localId
      ? i18n._(msg`You`)
      : stripUsernameTag(players?.find((player) => player.id === id)?.name ?? "");

  const listRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && following.current) list.scrollTop = list.scrollHeight;
  }, [turns]);

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-1">
      <h2 className="text-ui-meta text-muted-foreground">{i18n._(msg`Game log`)}</h2>
      <div
        ref={listRef}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto text-ui-label leading-snug"
        onScroll={(event) => {
          const list = event.currentTarget;
          following.current =
            list.scrollHeight - list.scrollTop - list.clientHeight < FOLLOW_SLACK_PX;
        }}
      >
        <div className="mt-auto flex flex-col gap-1.5">
          {turns.map((turn) => (
            <section key={turn.key} className="flex flex-col gap-1.5">
              <h3 className="mt-1 flex items-center gap-2 text-ui-meta text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                {i18n._(msg`Turn ${turn.turn}`)}
                <span>{nameOf(turn.activePlayerId)}</span>
              </h3>
              {turn.lines.map((line) => (
                <TrialLogRow
                  key={line.key}
                  line={line}
                  mine={line.playerId === localId}
                  playerName={nameOf(line.playerId)}
                  playerNames={playerNames}
                  onHoverCard={onHoverCard}
                />
              ))}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
