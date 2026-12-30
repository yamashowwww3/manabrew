import { X } from "lucide-react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { Button } from "@/components/ui/button";
import type { RevealedCard } from "@/lib/revealedCards";
import { stripUsernameTag } from "@/lib/username";
import { useGameStore } from "@/stores/useGameStore";
import { useRevealedCardsStore } from "@/stores/useRevealedCardsStore";
import { useTrialSidebarStore } from "@/stores/useTrialSidebarStore";
import { TrialCardName } from "./TrialCardName";
import { TrialCardThumb } from "./TrialCardThumb";
import type { TrialHoverCard } from "./trial.types";

function whereSeen({ zone, turn }: RevealedCard): string {
  return zone === "hand"
    ? i18n._(msg`Turn ${turn}: seen in hand`)
    : i18n._(msg`Turn ${turn}: revealed`);
}

export function TrialRevealedCards({ onHoverCard }: { onHoverCard: TrialHoverCard }) {
  const open = useTrialSidebarStore((s) => s.revealedOpen);
  const entries = useRevealedCardsStore((s) => s.entries);
  const remove = useRevealedCardsStore((s) => s.remove);
  const clear = useRevealedCardsStore((s) => s.clear);
  const owner = useGameStore((s) => {
    const ownerId = entries[0]?.ownerId;
    const players = s.gameView?.players ?? [];
    const player = ownerId
      ? players.find((candidate) => candidate.id === ownerId)
      : players.find((candidate) => candidate.id !== s.myPlayerSlot);
    return stripUsernameTag(player?.name ?? "");
  });
  if (!open) return null;
  return (
    <section className="flex max-h-[45%] shrink-0 flex-col gap-1.5 rounded-lg border border-warning/60 p-2">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-ui-meta font-bold text-warning">
          {i18n._(msg`Revealed cards of ${owner} (${entries.length})`)}
        </h2>
        {entries.length > 0 && (
          <Button variant="outline" size="xs" onClick={clear}>
            {i18n._(msg`Clear all`)}
          </Button>
        )}
      </header>
      {entries.length === 0 ? (
        <p className="px-1 text-ui-meta text-muted-foreground">
          {i18n._(msg`Cards you have seen are listed here.`)}
        </p>
      ) : (
        <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto">
          {entries.map((entry) => (
            <li
              key={entry.card.id}
              className="flex items-center gap-2 rounded-md bg-background p-1"
              onMouseEnter={(event) =>
                onHoverCard(entry.card, undefined, {
                  useAnchor: true,
                  anchorOverride: event.currentTarget.getBoundingClientRect(),
                })
              }
              onMouseLeave={() => onHoverCard(null)}
            >
              <TrialCardThumb identity={entry.card.identity} className="w-6" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-ui-label font-bold text-foreground">
                  <TrialCardName name={entry.card.identity.name} />
                </p>
                <p className="text-ui-meta text-muted-foreground">{whereSeen(entry)}</p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className="hover:bg-destructive hover:text-destructive-foreground"
                aria-label={i18n._(msg`Remove from the list`)}
                onClick={() => {
                  onHoverCard(null);
                  remove(entry.card.id);
                }}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
