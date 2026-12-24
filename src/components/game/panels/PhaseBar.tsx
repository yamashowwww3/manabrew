import { Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { phaseLabel } from "../game.constants";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import type { StepKind } from "@/protocol";
import { DEFAULT_OPPONENT_STOPS, usePhaseStopStore } from "@/stores/usePhaseStopStore";

interface PhaseBarProps {
  step: StepKind;
  turn: number;
  activePlayerName: string;
  activePlayerId?: string;
  isMyTurn: boolean;
  canUndo: boolean;
  undoNeedsVote?: boolean;
  onUndo: () => void;
}

/** Full-width phase bar in the style the player asked for: "Turn N: name"
 *  followed by every step spelled out in English, the current step framed,
 *  and a small ▼ marker under each step that toggles the phase stop for
 *  the active player's turn (own stops on my turn, opponent stops on
 *  theirs). Untap/Cleanup cannot hold a stop, so their marker is inert.
 *  Undo starts the existing rewind flow (restore request + vote in
 *  multiplayer); it does not bypass it. */
const BAR_STEPS: readonly { id: StepKind; label: string; stoppable: boolean }[] = [
  { id: "untap", label: "Untap", stoppable: false },
  { id: "upkeep", label: "Upkeep", stoppable: true },
  { id: "draw", label: "Draw", stoppable: true },
  { id: "main1", label: "Main", stoppable: true },
  { id: "combatBegin", label: "Begin Combat", stoppable: true },
  { id: "combatDeclareAttackers", label: "Attack", stoppable: true },
  { id: "combatDeclareBlockers", label: "Block", stoppable: true },
  { id: "combatDamage", label: "Damage", stoppable: true },
  { id: "combatEnd", label: "End Combat", stoppable: true },
  { id: "main2", label: "Main", stoppable: true },
  { id: "endOfTurn", label: "End", stoppable: true },
  { id: "cleanup", label: "Cleanup", stoppable: false },
];

export function PhaseBar({
  step,
  turn,
  activePlayerName,
  activePlayerId,
  isMyTurn,
  canUndo,
  undoNeedsVote = false,
  onUndo,
}: PhaseBarProps) {
  const selfStops = usePhaseStopStore((s) => s.selfStops);
  const toggleSelfStop = usePhaseStopStore((s) => s.toggleSelfStop);
  const toggleOpponentStop = usePhaseStopStore((s) => s.toggleOpponentStop);
  const opponentStops = usePhaseStopStore((s) =>
    activePlayerId ? s.opponentStops.get(activePlayerId) : undefined,
  );
  const stops = isMyTurn ? selfStops : (opponentStops ?? DEFAULT_OPPONENT_STOPS);
  // First-strike damage has no slot of its own in this bar; frame Damage.
  const currentId = step === "combatFirstStrikeDamage" ? "combatDamage" : step;
  const currentIndex = BAR_STEPS.findIndex((phase) => phase.id === currentId);

  const toggleStop = (phaseId: StepKind) => {
    if (isMyTurn) toggleSelfStop(phaseId);
    else if (activePlayerId) toggleOpponentStop(activePlayerId, phaseId);
  };

  return (
    <div className="pointer-events-auto absolute left-1/2 top-[calc(0.5rem+var(--safe-area-inset-top))] z-20 flex w-[min(76rem,calc(100%-1rem))] -translate-x-1/2 items-stretch gap-1 rounded-md border border-border/70 bg-background/90 px-2 py-1 shadow-lg backdrop-blur">
      <span className="flex shrink-0 items-center whitespace-nowrap pr-1 text-ui-meta font-semibold text-foreground">
        {`Turn ${turn}: ${activePlayerName}`}
      </span>
      <ol
        className="grid flex-1 grid-cols-[repeat(12,minmax(0,1fr))] items-stretch"
        aria-label={phaseLabel(step)}
      >
        {BAR_STEPS.map((phase, index) => {
          const current = index === currentIndex;
          const passed = currentIndex >= 0 && index < currentIndex;
          const stopEnabled = stops?.has(phase.id) ?? false;
          const cell = (
            <>
              <span
                className={cn(
                  "max-w-full truncate rounded px-1.5 py-0.5 leading-none",
                  current
                    ? "border border-primary font-bold text-foreground"
                    : "border border-transparent",
                )}
              >
                {phase.label}
              </span>
              <span
                aria-hidden
                className={cn(
                  "text-[8px] leading-none",
                  phase.stoppable && stopEnabled
                    ? "text-primary"
                    : "text-muted-foreground/50",
                )}
              >
                ▼
              </span>
            </>
          );
          const cellClass = cn(
            "flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-0.5 text-ui-meta",
            current
              ? "text-foreground"
              : passed
                ? "text-muted-foreground/60"
                : "text-muted-foreground",
          );
          return (
            <li key={`${phase.id}-${index}`} className="flex min-w-0">
              {phase.stoppable ? (
                <button
                  type="button"
                  aria-current={current ? "step" : undefined}
                  aria-pressed={stopEnabled}
                  title={i18n._(
                    msg`${phase.label}: click to toggle phase stop`,
                  )}
                  className={cn(cellClass, "w-full rounded hover:bg-accent/60")}
                  onClick={() => toggleStop(phase.id)}
                >
                  {cell}
                </button>
              ) : (
                <span
                  aria-current={current ? "step" : undefined}
                  title={phase.label}
                  className={cn(cellClass, "w-full")}
                >
                  {cell}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        disabled={!canUndo}
        onClick={onUndo}
        title={
          undoNeedsVote
            ? i18n._(msg`Undo last action (asks the other players)`)
            : i18n._(msg`Undo last action`)
        }
        className="flex shrink-0 items-center gap-1 self-center rounded-full bg-muted px-2.5 py-1 text-ui-meta font-semibold text-foreground transition hover:bg-accent disabled:cursor-default disabled:opacity-40"
      >
        <Undo2 className="h-3.5 w-3.5" aria-hidden />
        {i18n._(msg`Undo`)}
      </button>
    </div>
  );
}
