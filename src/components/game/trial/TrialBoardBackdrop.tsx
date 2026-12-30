import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { localPlayerIdOf } from "@/hooks/useLocalPlayerId";
import type { PlayZoneRect } from "@/pixi/types";
import type { TrialLanes } from "@/pixi/board/trialLanes";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/stores/useGameStore";
import type { GameState } from "@/stores/gameStore.types";

const SELF_FIELD = "bg-[color-mix(in_srgb,var(--player-colors-self)_16%,var(--canvas-background))]";
const OPPONENT_FIELD =
  "bg-[color-mix(in_srgb,var(--player-colors-opponent1)_12%,var(--canvas-background))]";
const SELF_LANDS = "bg-[color-mix(in_srgb,var(--player-colors-self)_8%,var(--canvas-background))]";
const OPPONENT_LANDS =
  "bg-[color-mix(in_srgb,var(--player-colors-opponent1)_6%,var(--canvas-background))]";

function Lane({
  rect,
  className,
  label,
}: {
  rect: PlayZoneRect;
  className: string;
  label?: string | false;
}) {
  return (
    <div
      className={cn("absolute rounded-lg border border-border/60", className)}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
    >
      {label && (
        <span className="absolute left-3 top-1.5 text-ui-meta leading-none text-muted-foreground">
          {label}
        </span>
      )}
    </div>
  );
}

function controlsPermanents(own: boolean) {
  return (state: GameState) => {
    const localId = localPlayerIdOf(state);
    return !!state.gameView?.battlefield.some(
      (card) =>
        (card.controllerId === localId) === own &&
        !card.attachedTo &&
        !card.types.includes("Land") &&
        !card.types.includes("Creature"),
    );
  };
}

const ownPermanents = controlsPermanents(true);
const theirPermanents = controlsPermanents(false);

export function TrialBoardBackdrop({ lanes }: { lanes: TrialLanes }) {
  const label = i18n._(msg`Artifacts, enchantments and more`);
  const labelSelf = useGameStore(ownPermanents) && label;
  const labelOpponent = useGameStore(theirPermanents) && label;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <Lane rect={lanes.opponent.lands} className={OPPONENT_LANDS} />
      <Lane rect={lanes.opponent.field} className={OPPONENT_FIELD} label={labelOpponent} />
      <Lane rect={lanes.self.field} className={SELF_FIELD} label={labelSelf} />
      <Lane rect={lanes.self.lands} className={SELF_LANDS} />
    </div>
  );
}
