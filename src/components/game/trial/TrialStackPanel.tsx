import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import { stripUsernameTag } from "@/lib/username";
import { cn } from "@/lib/utils";
import { TRIAL_STACK_WIDTH_PX, type TrialLanes } from "@/pixi/board/trialLanes";
import type { StackSpec } from "@/pixi/stack/stack.types";
import { useGameStore } from "@/stores/useGameStore";
import { TrialStackRow } from "./TrialStackRow";
import type { TrialHoverCard } from "./trial.types";

interface TrialStackPanelProps {
  lanes: TrialLanes;
  stack: StackSpec;
  onHoverStack: (stackObjectId: string | null) => void;
  onTargetSpell: (spellId: string) => void;
  onHoverCard: TrialHoverCard;
}

export function TrialStackPanel({
  lanes,
  stack,
  onHoverStack,
  onTargetSpell,
  onHoverCard,
}: TrialStackPanelProps) {
  const localId = useLocalPlayerId();
  const players = useGameStore((s) => s.gameView?.players);
  const top = lanes.opponent.field.y;
  const bottom = lanes.self.field.y + lanes.self.field.height;
  const items = [...stack.cards].reverse();
  return (
    <section
      aria-label={i18n._(msg`Stack`)}
      className="absolute z-30 flex flex-col gap-1.5 overflow-hidden rounded-xl border border-border bg-card p-2 shadow-lg"
      style={{
        top: top + 6,
        right: lanes.self.field.x + 6,
        width: TRIAL_STACK_WIDTH_PX - 12,
        maxHeight: bottom - top - 12,
      }}
    >
      <header className="flex justify-between px-1 text-ui-meta text-muted-foreground">
        <span className="font-semibold">
          {items.length > 0 ? i18n._(msg`Stack (${items.length})`) : i18n._(msg`Stack`)}
        </span>
        <span>
          {items.length > 0 ? i18n._(msg`Resolves from the top`) : i18n._(msg`Nothing waiting`)}
        </span>
      </header>
      {items.length > 0 && (
        <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {items.map((item, index) => (
            <TrialStackRow
              key={item.id}
              item={item}
              next={index === 0}
              owner={
                item.controllerId === localId
                  ? i18n._(msg`You`)
                  : stripUsernameTag(
                      players?.find((player) => player.id === item.controllerId)?.name ?? "",
                    )
              }
              className={cn(item.isDimmed && "opacity-45")}
              onHoverStack={onHoverStack}
              onTargetSpell={onTargetSpell}
              onHoverCard={onHoverCard}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
