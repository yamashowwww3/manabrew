import { Copy, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AccountDeckDetail } from "@/api/hubTypes";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
interface DeckSaveConflictDialogProps {
  conflict: AccountDeckDetail | null;
  busy: boolean;
  onKeepMine: () => void;
  onUseAccount: () => void;
  onSaveCopy: () => void;
  onCancel: () => void;
}
export function DeckSaveConflictDialog({
  conflict,
  busy,
  onKeepMine,
  onUseAccount,
  onSaveCopy,
  onCancel,
}: DeckSaveConflictDialogProps) {
  return (
    <Dialog open={conflict !== null} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{i18n._(msg`This deck changed on another device`)}</DialogTitle>
          <DialogDescription>
            {i18n._(msg`Your edits are saved locally. Choose which account version should be kept.`)}
          </DialogDescription>
        </DialogHeader>
        {conflict && (
          <div className="rounded-lg border bg-muted/30 px-3 py-2 text-ui-meta text-muted-foreground">
            {i18n._(
              msg`Account version ${conflict.currentVersionNo} · updated ${new Date(conflict.updatedAt).toLocaleString()}`,
            )}
          </div>
        )}
        <div className="grid gap-2">
          <Button
            variant="primary"
            className="touch:min-w-11 touch:min-h-11 h-auto justify-start gap-3 py-3 text-left"
            disabled={busy}
            onClick={onKeepMine}
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>
              <span className="block font-semibold">{i18n._(msg`Keep my changes`)}</span>
              <span className="block text-ui-body font-normal opacity-80">
                {i18n._(msg`Save this device’s deck as the next account version.`)}
              </span>
            </span>
          </Button>
          <Button
            variant="outline"
            className="touch:min-w-11 touch:min-h-11 h-auto justify-start gap-3 py-3 text-left"
            disabled={busy}
            onClick={onUseAccount}
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>
              <span className="block font-semibold">{i18n._(msg`Use the account version`)}</span>
              <span className="block text-ui-body font-normal text-muted-foreground">
                {i18n._(msg`Replace this device’s working deck with the latest account copy.`)}
              </span>
            </span>
          </Button>
          <Button
            variant="outline"
            className="touch:min-w-11 touch:min-h-11 h-auto justify-start gap-3 py-3 text-left"
            disabled={busy}
            onClick={onSaveCopy}
          >
            <Copy className="h-4 w-4 shrink-0" />
            <span>
              <span className="block font-semibold">{i18n._(msg`Save mine as a copy`)}</span>
              <span className="block text-ui-body font-normal text-muted-foreground">
                {i18n._(msg`Keep both decks without overwriting either version.`)}
              </span>
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
