import type { CardDto } from "@/protocol/game";

export type TrialHoverCard = (
  card: CardDto | null,
  event?: undefined,
  options?: { useAnchor?: boolean; anchorOverride?: DOMRect },
) => void;
