import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import { usePlayerLabel } from "@/hooks/usePlayerLabel";
import { shownPhase, TRIAL_PHASES, trialPhaseLabel } from "@/lib/trialPhases";
import { cn } from "@/lib/utils";
import type { PlayZoneRect } from "@/pixi/types";
import type { StepKind } from "@/protocol";
import { useGameStore } from "@/stores/useGameStore";
import { DEFAULT_OPPONENT_STOPS, usePhaseStopStore } from "@/stores/usePhaseStopStore";
import { TrialClock } from "./TrialClock";

export function TrialPhaseBar({ lane }: { lane: PlayZoneRect }) {
  const step = useGameStore((s) => s.gameView?.step);
  const turn = useGameStore((s) => s.gameView?.turn ?? 0);
  const activeId = useGameStore((s) => s.gameView?.activePlayerId ?? "");
  const activeName = useGameStore(
    (s) => s.gameView?.players.find((player) => player.id === activeId)?.name ?? "",
  );
  const playerLabel = usePlayerLabel();
  const mine = useLocalPlayerId() === activeId;
  const selfStops = usePhaseStopStore((s) => s.selfStops);
  const opponentStops = usePhaseStopStore((s) => s.opponentStops.get(activeId));
  const toggleSelfStop = usePhaseStopStore((s) => s.toggleSelfStop);
  const toggleOpponentStop = usePhaseStopStore((s) => s.toggleOpponentStop);
  const stops = mine ? selfStops : (opponentStops ?? DEFAULT_OPPONENT_STOPS);
  const current = step && shownPhase(step);
  const toggle = (phase: StepKind) =>
    mine ? toggleSelfStop(phase) : toggleOpponentStop(activeId, phase);

  return (
    <div
      className="absolute z-20 flex items-center gap-3 px-4"
      style={{
        left: lane.x,
        top: lane.y,
        width: lane.width,
        height: lane.height,
      }}
    >
      <span
        className={cn(
          "w-40 shrink-0 truncate text-ui-body font-bold",
          mine ? "text-player-colors-self" : "text-player-colors-opponent1",
        )}
      >
        {i18n._(msg`Turn ${turn}`)}
        <span className="ml-3">{playerLabel(activeId, activeName)}</span>
      </span>
      <ol className="flex h-7 min-w-0 max-w-[68rem] flex-1 items-stretch gap-1.5">
        {TRIAL_PHASES.map((phase) => (
          <li key={phase} className="flex min-w-0 flex-1">
            <button
              type="button"
              aria-current={phase === current ? "step" : undefined}
              aria-pressed={stops.has(phase)}
              title={i18n._(msg`Stop here: click to turn on or off`)}
              onClick={() => toggle(phase)}
              className={cn(
                "w-full truncate rounded-md border-b-2 px-1 text-ui-label",
                stops.has(phase) ? "border-warning" : "border-transparent",
                phase === current
                  ? "bg-primary font-bold text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              {trialPhaseLabel(phase)}
            </button>
          </li>
        ))}
      </ol>
      <div className="ml-auto">
        <TrialClock />
      </div>
    </div>
  );
}
