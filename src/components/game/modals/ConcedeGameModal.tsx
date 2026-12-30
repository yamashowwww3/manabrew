import { useRef, useState } from "react";
import { Modal } from "./Modal";
import { Button } from "@/components/ui/button";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
interface ConcedeGameModalProps {
  /** In a best-of match, giving up only this game is offered beside the whole match. */
  inMatch?: boolean;
  onConfirm: (wholeMatch: boolean) => void | Promise<void>;
  onCancel: () => void;
  hosting?: boolean;
}
export function ConcedeGameModal({
  onConfirm,
  onCancel,
  hosting = false,
  inMatch = false,
}: ConcedeGameModalProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const confirm = async (wholeMatch: boolean) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      await onConfirm(wholeMatch);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };
  return (
    <Modal maxWidth="max-w-md" onClose={pending ? undefined : onCancel}>
      <Modal.Header>
        <h2 className="text-base font-semibold">{i18n._(msg`Concede the game?`)}</h2>
      </Modal.Header>
      <Modal.Body className="space-y-3">
        <p>
          {inMatch
            ? i18n._(
                msg`Conceding the game moves on to sideboarding. Conceding the match gives the whole match to your opponent. This cannot be undone.`,
              )
            : i18n._(msg`You forfeit the game. This cannot be undone.`)}
        </p>
        {hosting && (
          <p className="text-muted-foreground">
            {i18n._(
              msg`This app hosts the table. After conceding, stay connected so the remaining players can finish. Leaving later will end their game.`,
            )}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-destructive p-3 text-destructive">
            {i18n._(msg`Concession could not be delivered: ${error}. You can retry or cancel.`)}
          </p>
        )}
        {pending && (
          <p role="status" className="text-muted-foreground">
            {i18n._(msg`Sending concession…`)}
          </p>
        )}
      </Modal.Body>
      <Modal.Footer className="justify-between">
        <Modal.Close data-autofocus variant="ghost" disabled={pending} onClose={onCancel}>
          {i18n._(msg`Cancel`)}
        </Modal.Close>
        <div className="flex gap-2">
          {inMatch && (
            <Button
              variant="destructive-quiet"
              disabled={pending}
              onClick={() => void confirm(true)}
            >
              {i18n._(msg`Concede match`)}
            </Button>
          )}
          <Button variant="destructive" disabled={pending} onClick={() => void confirm(false)}>
            {pending
              ? i18n._(msg`Conceding…`)
              : inMatch
                ? i18n._(msg`Concede game`)
                : i18n._(msg`Concede`)}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}
