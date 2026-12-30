import { useEffect, useState } from "react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useGameStore } from "@/stores/useGameStore";
import { useServerStore } from "@/stores/useServerStore";

/** Remembered for the tab, so a reload or the next game keeps the match time. */
function startedAt(id: string): number {
  const key = `manabrew:clock:${id}`;
  const saved = Number(sessionStorage.getItem(key));
  if (saved > 0) return saved;
  const now = Date.now();
  sessionStorage.setItem(key, String(now));
  return now;
}

function clockText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function TrialClock() {
  const instanceId = useGameStore((s) => s.gameInstanceId);
  const multiplayer = useGameStore((s) => s.isMultiplayer);
  const replay = useGameStore((s) => s.isReplay);
  const over = useGameStore((s) => s.gameView?.gameOver ?? false);
  const roomGameId = useServerStore((s) => s.gameId);
  const matchId = useServerStore((s) => s.currentRoom?.match_info?.match_id);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [over]);
  if (replay) return null;
  const gameId = (multiplayer && roomGameId) || `solo-${instanceId}`;
  const game = clockText(now - startedAt(gameId));
  const match = multiplayer && matchId ? clockText(now - startedAt(matchId)) : null;
  return (
    <div className="flex gap-3 whitespace-nowrap text-ui-label tabular-nums text-muted-foreground">
      <span>
        {i18n._(msg`Game`)} <b className="text-foreground">{game}</b>
      </span>
      {match && (
        <span>
          {i18n._(msg`Match`)} <b className="text-foreground">{match}</b>
        </span>
      )}
    </div>
  );
}
