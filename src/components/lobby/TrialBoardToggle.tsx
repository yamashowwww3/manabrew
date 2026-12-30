import { useId } from "react";
import { msg } from "@lingui/core/macro";
import { Checkbox } from "@/components/ui/checkbox";
import { useIsMobileGame } from "@/hooks/useBreakpoints";
import { i18n } from "@/i18n/i18n";
import { usePreferencesStore } from "@/stores/usePreferencesStore";

export function TrialBoardToggle() {
  const id = useId();
  const mobile = useIsMobileGame();
  const enabled = usePreferencesStore((s) => s.trialBoardInMatches);
  const setEnabled = usePreferencesStore((s) => s.setTrialBoardInMatches);
  if (mobile) return null;
  return (
    <label htmlFor={id} className="mr-3 flex cursor-pointer items-center gap-2.5">
      <Checkbox
        id={id}
        checked={enabled}
        onCheckedChange={(checked) => setEnabled(checked === true)}
      />
      <span>
        <span className="block text-ui-label font-medium">
          {i18n._(msg`Use the new board (trial version)`)}
        </span>
        <span className="block text-ui-meta text-muted-foreground">
          {i18n._(msg`Only your side changes. Your opponent can use either board.`)}
        </span>
      </span>
    </label>
  );
}
