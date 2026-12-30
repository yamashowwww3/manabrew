import { ScryfallImg } from "@/components/ScryfallImg";
import { useCardFaces } from "@/hooks/useCardFaces";
import { cn } from "@/lib/utils";
import type { CardIdentity } from "@/protocol/game";

export function TrialCardThumb({
  identity,
  className,
  large = false,
}: {
  identity: CardIdentity;
  className?: string;
  large?: boolean;
}) {
  const uris = useCardFaces(identity).faces[0]?.imageUris;
  const front = large ? uris?.normal : uris?.small;
  return (
    <span
      className={cn(
        "block aspect-[5/7] shrink-0 overflow-hidden rounded bg-card-placeholder-fill",
        className,
      )}
    >
      {front && <ScryfallImg src={front} alt="" className="size-full object-cover" />}
    </span>
  );
}
