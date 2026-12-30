import { Fragment, useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CardThumbnail } from "@/components/editor/deckEditor.primitives";
import { groupCards } from "@/components/editor/deckBuilder.utils";
import { TrialCardName } from "@/components/game/trial/TrialCardName";
import { getFormat } from "@/lib/formats";
import { MATCH_TEXT } from "@/lib/matchText";
import {
  moveSideboardCard,
  sideboardCardKey,
  sideboardDiff,
  validateSideboardSwap,
  type SideboardDiff,
  type SideboardDiffEntry,
} from "@/lib/sideboard";
import { cn } from "@/lib/utils";
import type { Deck, DeckCard } from "@/protocol/deck";

interface SideboardDialogProps {
  open: boolean;
  deck: Deck;
  formatId: string;
  score?: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (deck: Deck, diff: SideboardDiff) => void;
}

function DiffCards({ entries }: { entries: SideboardDiffEntry[] }) {
  if (entries.length === 0) return "-";
  return entries.map((entry, index) => (
    <Fragment key={entry.name}>
      {index > 0 && "、"}
      <TrialCardName name={entry.name} /> ×{entry.count}
    </Fragment>
  ));
}

function CardColumn({
  title,
  cards,
  onMove,
}: {
  title: string;
  cards: DeckCard[];
  onMove: (card: DeckCard) => void;
}) {
  const groups = useMemo(() => groupCards(cards), [cards]);
  return (
    <section className="flex min-h-0 flex-col rounded-xl border bg-background/60">
      <header className="flex items-center justify-between border-b px-3 py-2">
        <h3 className="text-ui-label font-semibold">{title}</h3>
        <span className="text-ui-meta text-muted-foreground">{cards.length}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <ul className="grid grid-cols-1 gap-1">
          {groups.map((group) => (
            <li key={group.key}>
              <button
                type="button"
                onClick={() => onMove(group.card)}
                title={MATCH_TEXT.moveHint}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-primary/10 touch:min-h-11"
              >
                <span className="w-8 shrink-0">
                  <CardThumbnail card={group.card} imageSize="small" loading="lazy" />
                </span>
                <span className="min-w-0 flex-1 truncate text-ui-label">
                  <TrialCardName name={group.card.identity.name} />
                </span>
                <span className="shrink-0 text-ui-meta font-medium text-muted-foreground">
                  ×{group.count}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SideboardDialog({
  open,
  deck,
  formatId,
  score,
  onOpenChange,
  onConfirm,
}: SideboardDialogProps) {
  const [candidate, setCandidate] = useState<Deck>(deck);
  const rules = getFormat(formatId)?.deckRules ?? { minDeckSize: 60, sideboardMax: 15 };
  const validation = validateSideboardSwap(deck, candidate, rules);
  const diff = sideboardDiff(deck, candidate);
  const changed = diff.cardsIn.length > 0 || diff.cardsOut.length > 0;

  const move = (from: "main" | "sideboard") => (card: DeckCard) => {
    const source = from === "main" ? candidate.cards : candidate.sideboard;
    const index = source.findIndex((entry) => sideboardCardKey(entry) === sideboardCardKey(card));
    if (index >= 0) setCandidate(moveSideboardCard(candidate, from, index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[min(64rem,96vw)] max-w-none flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4" />
            {MATCH_TEXT.sideboardTitle}
          </DialogTitle>
          <DialogDescription>
            {score && <span className="mr-3 font-semibold text-foreground">{score}</span>}
            {MATCH_TEXT.moveHint}
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <CardColumn title={MATCH_TEXT.mainDeck} cards={candidate.cards} onMove={move("main")} />
          <CardColumn
            title={MATCH_TEXT.sideboard}
            cards={candidate.sideboard}
            onMove={move("sideboard")}
          />
        </div>

        <div
          className={cn(
            "rounded-lg border px-3 py-2 text-ui-meta",
            validation.valid ? "border-border/60" : "border-destructive/60 text-destructive",
          )}
        >
          {validation.valid ? (
            changed ? (
              <span>
                {MATCH_TEXT.cardsIn}: <DiffCards entries={diff.cardsIn} />
                {"　"}
                {MATCH_TEXT.cardsOut}: <DiffCards entries={diff.cardsOut} />
              </span>
            ) : (
              MATCH_TEXT.noChanges
            )
          ) : (
            validation.errors.join(" ")
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {MATCH_TEXT.cancel}
          </Button>
          <Button
            variant="primary"
            disabled={!validation.valid}
            onClick={() => onConfirm(candidate, diff)}
          >
            {changed ? MATCH_TEXT.confirmSideboard : MATCH_TEXT.keepDeck}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
