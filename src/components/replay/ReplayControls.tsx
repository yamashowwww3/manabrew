import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { Link } from "react-router-dom";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { Button } from "@/components/ui/button";
import type { ReplayPlayer } from "@/hooks/useReplayPlayer";
import type { ReplayGame } from "@/lib/replay";
import { ROUTES } from "@/lib/constants";

const SPEEDS = [1, 2, 4];

interface ReplayControlsProps {
  games: ReplayGame[];
  selected: number;
  onSelect: (index: number) => void;
  player: ReplayPlayer;
}

export function ReplayControls({ games, selected, onSelect, player }: ReplayControlsProps) {
  const { step, turn, togglePlaying } = player;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement && event.target.type !== "range") return;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => (event.shiftKey ? turn(-1) : step(-1)),
        ArrowRight: () => (event.shiftKey ? turn(1) : step(1)),
        " ": togglePlaying,
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      action();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [step, turn, togglePlaying]);

  return (
    <section
      aria-label={i18n._(msg`Replay`)}
      className="absolute bottom-2 right-2 z-40 flex w-[19rem] flex-col gap-2.5 rounded-lg border border-border bg-card p-3 text-foreground shadow-lg"
    >
      <div className="flex items-center gap-1.5">
        {games.map((game, index) => (
          <Button
            key={game.gameId}
            size="xs"
            variant={index === selected ? "selected" : "outline"}
            aria-pressed={index === selected}
            onClick={() => onSelect(index)}
          >
            {i18n._(msg`Game ${game.gameNumber}`)}
          </Button>
        ))}
        <Button asChild size="xs" variant="ghost" className="ml-auto">
          <Link to={ROUTES.LOBBY}>{i18n._(msg`Leave`)}</Link>
        </Button>
      </div>
      <div className="flex items-center gap-2 text-ui-label tabular-nums">
        <span className="shrink-0">{i18n._(msg`Turn ${player.turnNumber}`)}</span>
        <input
          type="range"
          className="min-w-0 flex-1 accent-primary"
          aria-label={i18n._(msg`Position in the game`)}
          min={0}
          max={player.last}
          value={player.index}
          onChange={(event) => player.seek(Number(event.target.value))}
        />
      </div>
      <div className="flex items-center justify-between gap-1">
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={i18n._(msg`Previous turn`)}
          title={i18n._(msg`Previous turn`)}
          onClick={() => turn(-1)}
        >
          <SkipBack />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={i18n._(msg`Step back`)}
          title={i18n._(msg`Step back`)}
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          size="icon-sm"
          variant="primary"
          aria-label={player.playing ? i18n._(msg`Pause`) : i18n._(msg`Play`)}
          title={player.playing ? i18n._(msg`Pause`) : i18n._(msg`Play`)}
          onClick={togglePlaying}
        >
          {player.playing ? <Pause /> : <Play />}
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={i18n._(msg`Step forward`)}
          title={i18n._(msg`Step forward`)}
          onClick={() => step(1)}
        >
          <ChevronRight />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={i18n._(msg`Next turn`)}
          title={i18n._(msg`Next turn`)}
          onClick={() => turn(1)}
        >
          <SkipForward />
        </Button>
        <Button
          size="xs"
          variant="ghost"
          aria-label={i18n._(msg`Playback speed`)}
          onClick={() =>
            player.setSpeed(SPEEDS[(SPEEDS.indexOf(player.speed) + 1) % SPEEDS.length]!)
          }
        >
          {player.speed}×
        </Button>
      </div>
    </section>
  );
}
