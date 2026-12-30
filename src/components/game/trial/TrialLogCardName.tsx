import { GAME_CARD_DEFAULTS } from "@/lib/gameCard";
import type { CardDto } from "@/protocol/game";
import { useGameStore } from "@/stores/useGameStore";
import { TrialCardName } from "./TrialCardName";
import type { TrialHoverCard } from "./trial.types";

function cardForPreview(name: string, cardId: string | undefined): CardDto {
  for (const zone of useGameStore.getState().gameView?.zones ?? []) {
    for (const card of zone.cards) {
      if (card.id === cardId && card.visibility === "visible" && card.identity.name === name)
        return card;
    }
  }
  return {
    ...GAME_CARD_DEFAULTS,
    id: `log:${name}`,
    identity: { ...GAME_CARD_DEFAULTS.identity, name },
  };
}

interface TrialLogCardNameProps {
  name: string;
  cardId?: string;
  onHoverCard: TrialHoverCard;
}

export function TrialLogCardName({ name, cardId, onHoverCard }: TrialLogCardNameProps) {
  return (
    <span
      className="cursor-default text-foreground underline decoration-border underline-offset-4"
      onMouseEnter={(event) =>
        onHoverCard(cardForPreview(name, cardId), undefined, {
          useAnchor: true,
          anchorOverride: event.currentTarget.getBoundingClientRect(),
        })
      }
      onMouseLeave={() => onHoverCard(null)}
    >
      <TrialCardName name={name} />
    </span>
  );
}
