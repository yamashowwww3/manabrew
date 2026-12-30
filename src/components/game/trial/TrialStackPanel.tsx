import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import { stripUsernameTag } from "@/lib/username";
import { cn } from "@/lib/utils";
import {
  TRIAL_STACK_CENTER_WIDTH_PX,
  TRIAL_STACK_WIDTH_PX,
  type TrialLanes,
} from "@/pixi/board/trialLanes";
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
  // The stack sits over the middle of the board. While targets or mana sources
  // are being picked there it steps aside, so it never covers them.
  const aside = useGameStore((s) => {
    const prompt = s.currentPrompt?.input.type;
    return prompt === "chooseBoardTargets" || prompt === "payManaCost";
  });
  const top = lanes.opponent.field.y;
  const bottom = lanes.self.field.y + lanes.self.field.height;
  const items = [...stack.cards].reverse();
  if (items.length === 0) return null;
  return (
    <section
      aria-label={i18n._(msg`Stack`)}
      className={cn(
        "absolute z-30 flex flex-col gap-2 overflow-hidden rounded-xl border-2 border-warning bg-card p-3 shadow-2xl",
        !aside && "left-1/2 -translate-x-1/2 -translate-y-1/2",
      )}
      style={
        aside
          ? {
              top: top + 6,
              right: lanes.self.field.x + 6,
              width: TRIAL_STACK_WIDTH_PX - 12,
              maxHeight: bottom - top - 12,
            }
          : {
              top: (top + bottom) / 2,
              width: TRIAL_STACK_CENTER_WIDTH_PX,
              maxHeight: bottom - top - 12,
            }
      }
    >
      <header className="flex justify-between px-1 text-ui-meta text-muted-foreground">
        <span className="font-semibold">{i18n._(msg`Stack (${items.length})`)}</span>
        <span>{i18n._(msg`Resolves from the top`)}</span>
      </header>
      <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
        {items.map((item, index) => (
          <TrialStackRow
            key={item.id}
            item={item}
            next={index === 0}
            large={!aside}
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
    </section>
  );
}
