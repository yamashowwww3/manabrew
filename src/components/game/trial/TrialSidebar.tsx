import { ChevronsLeft, ChevronsRight, Flag, Settings } from "lucide-react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { Button } from "@/components/ui/button";
import { useRevealTracker } from "@/hooks/useRevealTracker";
import { APP_NAME } from "@/lib/constants";
import { useGameStore } from "@/stores/useGameStore";
import { useTrialSidebarStore } from "@/stores/useTrialSidebarStore";
import { TrialLog } from "./TrialLog";
import { TrialRevealedCards } from "./TrialRevealedCards";
import type { TrialHoverCard } from "./trial.types";

interface TrialSidebarProps {
  canConcede: boolean;
  onHoverCard: TrialHoverCard;
  onOpenSettings: () => void;
  onConcede: () => void;
}

export function TrialSidebar({
  canConcede,
  onHoverCard,
  onOpenSettings,
  onConcede,
}: TrialSidebarProps) {
  useRevealTracker();
  const replay = useGameStore((s) => s.isReplay);
  const open = useTrialSidebarStore((s) => s.open);
  const setOpen = useTrialSidebarStore((s) => s.setOpen);

  if (!open) {
    return (
      <aside className="flex w-10 shrink-0 flex-col items-center justify-end gap-2 border-r border-border bg-card py-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={i18n._(msg`Open the game log`)}
          onClick={() => setOpen(true)}
        >
          <ChevronsRight />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={i18n._(msg`Settings`)}
          onClick={onOpenSettings}
        >
          <Settings />
        </Button>
        {!replay && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={i18n._(msg`Concede`)}
            disabled={!canConcede}
            onClick={onConcede}
          >
            <Flag />
          </Button>
        )}
      </aside>
    );
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col gap-3 border-r border-border bg-card px-3 pb-3 pt-2.5">
      <header className="flex items-center gap-2 text-ui-body font-bold text-foreground">
        {APP_NAME}
      </header>
      <TrialRevealedCards onHoverCard={onHoverCard} />
      <TrialLog onHoverCard={onHoverCard} />
      <footer className="flex justify-between gap-1.5 border-t border-border pt-3">
        <Button variant="outline" size="xs" onClick={() => setOpen(false)}>
          <ChevronsLeft />
          {i18n._(msg`Close`)}
        </Button>
        <Button variant="outline" size="xs" onClick={onOpenSettings}>
          {i18n._(msg`Settings`)}
        </Button>
        {!replay && (
          <Button variant="destructive-quiet" size="xs" disabled={!canConcede} onClick={onConcede}>
            {i18n._(msg`Concede`)}
          </Button>
        )}
      </footer>
    </aside>
  );
}
