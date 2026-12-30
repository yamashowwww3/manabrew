import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { reserveGuestName } from "@/lib/guestName";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

const MAX_NAME_LENGTH = 20;

interface ChangeNameDialogProps {
  currentName: string;
  onClose: () => void;
}

export function ChangeNameDialog({ currentName, onClose }: ChangeNameDialogProps) {
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const valid = trimmed !== "" && !trimmed.includes("@");

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    try {
      await reserveGuestName(trimmed);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogTitle>{i18n._(msg`Change your name`)}</DialogTitle>
        <DialogDescription>
          {i18n._(msg`Shown in the lobby, in games and in match records.`)}
        </DialogDescription>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Input
            autoFocus
            value={name}
            maxLength={MAX_NAME_LENGTH}
            aria-label={i18n._(msg`Player name`)}
            onChange={(event) => setName(event.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {i18n._(msg`Cancel`)}
            </Button>
            <Button type="submit" variant="primary" disabled={!valid || saving}>
              {i18n._(msg`Save`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
