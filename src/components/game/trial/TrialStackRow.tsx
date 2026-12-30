import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

import { stackXValue } from "@/lib/playLog";
import { isAbilitySource } from "@/lib/stackSource";
import { cn } from "@/lib/utils";
import type { StackCardSpec } from "@/pixi/stack/stack.types";
import { useGameStore } from "@/stores/useGameStore";
import { TrialCardName } from "./TrialCardName";
import { TrialCardThumb } from "./TrialCardThumb";
import { TrialStackTargets } from "./TrialStackTargets";
import type { TrialHoverCard } from "./trial.types";

interface TrialStackRowProps {
  item: StackCardSpec;
  next: boolean;
  large: boolean;
  owner: string;
  className?: string;
  onHoverStack: (stackObjectId: string | null) => void;
  onTargetSpell: (spellId: string) => void;
  onHoverCard: TrialHoverCard;
}

export function TrialStackRow({
  item,
  next,
  large,
  owner,
  className,
  onHoverStack,
  onTargetSpell,
  onHoverCard,
}: TrialStackRowProps) {
  const ability = !item.isCasting && isAbilitySource(item.card);
  const x = useGameStore((s) =>
    item.isCasting
      ? undefined
      : stackXValue(s.gameView?.stack.find((entry) => entry.id === item.id)?.text ?? ""),
  );
  return (
    <li
      className={cn(
        "relative flex gap-2 rounded-lg border bg-background p-1.5",
        next ? "border-warning" : "border-border",
        item.isValidTarget && "cursor-pointer ring-2 ring-targeting-hostile",
        className,
      )}
      onClick={item.isValidTarget ? () => onTargetSpell(item.id) : undefined}
      onMouseEnter={(event) => {
        onHoverStack(item.id);
        onHoverCard(item.card, undefined, {
          useAnchor: true,
          anchorOverride: event.currentTarget.getBoundingClientRect(),
        });
      }}
      onMouseLeave={() => {
        onHoverStack(null);
        onHoverCard(null);
      }}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-0 w-1 rounded-full"
        style={{ backgroundColor: item.seatColor }}
      />
      <span data-stack-anchor={item.id} aria-hidden className="absolute left-0 top-1/2 size-px" />
      <TrialCardThumb
        identity={item.card.identity}
        className={cn("ml-1", !large ? "w-11" : next ? "w-36" : "w-20")}
        large={large}
      />
      <div
        className={cn(
          "min-w-0 flex-1 leading-snug text-muted-foreground",
          large ? "text-ui-body" : "text-ui-meta",
        )}
      >
        {next && (
          <span className="mb-0.5 inline-block rounded bg-warning px-1.5 font-bold text-background">
            {i18n._(msg`Resolves next`)}
          </span>
        )}
        <p
          className={cn(
            "line-clamp-2 font-bold text-foreground",
            large && next ? "text-lg" : "text-ui-label",
          )}
        >
          <TrialCardName name={item.card.identity.name} />
          {x !== undefined && i18n._(msg` (X=${x})`)}
        </p>
        <p>{ability ? i18n._(msg`Ability of ${owner}`) : i18n._(msg`Spell of ${owner}`)}</p>
        <TrialStackTargets stackId={item.id} />
      </div>
    </li>
  );
}
