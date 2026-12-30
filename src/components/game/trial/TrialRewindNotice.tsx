import { Undo2 } from "lucide-react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useGameStore } from "@/stores/useGameStore";

export function TrialRewindNotice() {
  const rewinding = useGameStore((s) => s.gameView?.decisionHistory?.rewinding === true);
  if (!rewinding) return null;
  return (
    <div
      role="status"
      className="absolute left-1/2 top-1/2 z-[9001] flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-lg border border-border bg-popover px-5 py-3 text-ui-body font-bold text-popover-foreground shadow-lg"
    >
      <Undo2 className="size-5 animate-pulse" />
      {i18n._(msg`Going back one step…`)}
    </div>
  );
}
