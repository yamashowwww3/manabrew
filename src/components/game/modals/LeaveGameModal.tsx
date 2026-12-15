import { useRef, useState } from "react";
import { Modal } from "./Modal";
import { Button } from "@/components/ui/button";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

export type LeaveGameMode = "engineOwner" | "seat" | "solo" | "spectator";

interface LeaveGameModalProps {
  mode?: LeaveGameMode;
  endsWithConcede?: boolean;
  onStay: () => void;
  onLeave: () => void | Promise<void>;
}

const COPY: Record<LeaveGameMode, { heading: string; body: string; leave: string }> = {
  spectator: {
    get heading() { return i18n._(msg`Stop watching?`); },
    get body() { return i18n._(msg`The game continues. You can watch again from the lobby.`); },
    get leave() { return i18n._(msg`Stop watching`); },
  },
  engineOwner: {
    get heading() { return i18n._(msg`End the game for everyone?`); },
    get body() { return i18n._(msg`This app is hosting the game engine. Leaving shuts it down and ends the game for every player still in it, with no result for anyone.`); },
    get leave() { return i18n._(msg`Leave and end game`); },
  },
  seat: {
    get heading() { return i18n._(msg`Leave the table?`); },
    get body() { return i18n._(msg`You give up your seat and the game goes on without you. There is no way back in.`); },
    get leave() { return i18n._(msg`Leave table`); },
  },
  solo: {
    get heading() { return i18n._(msg`Leave the game?`); },
    get body() { return i18n._(msg`The game ends here. There is nothing to come back to.`); },
    get leave() { return i18n._(msg`Leave game`); },
  },
};

const CONCEDE_COPY = {
  get heading() { return i18n._(msg`Concede the game?`); },
  get body() { return i18n._(msg`This app is hosting the game engine, so it has to stay until the game ends. Conceding ends it now: your opponent wins and everyone sees the result.`); },
  get leave() { return i18n._(msg`Concede`); },
};

export function LeaveGameModal({
  mode = "engineOwner",
  endsWithConcede = false,
  onStay,
  onLeave,
}: LeaveGameModalProps) {
  const concedes = mode === "engineOwner" && endsWithConcede;
  const copy = concedes ? CONCEDE_COPY : COPY[mode];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const leave = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      await onLeave();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };
  return (
    <Modal maxWidth="max-w-md" onClose={pending ? undefined : onStay}>
      <Modal.Header>
        <h2 className="font-semibold text-base">{copy.heading}</h2>
      </Modal.Header>
      <Modal.Instructions>{copy.body}</Modal.Instructions>
      {(pending || error) && (
        <Modal.Body className="space-y-3">
          {pending && <p role="status">{concedes ? i18n._(msg`Conceding…`) : i18n._(msg`Leaving…`)}</p>}
          {error && (
            <p role="alert" className="text-destructive">
              {concedes ? i18n._(msg`Could not concede`) : i18n._(msg`Could not leave`)}: {error}
            </p>
          )}
        </Modal.Body>
      )}
      <Modal.Footer className="justify-between">
        <Modal.Close data-autofocus variant="ghost" disabled={pending} onClose={onStay}>
          Stay
        </Modal.Close>
        <Button variant="destructive" disabled={pending} onClick={() => void leave()}>
          {copy.leave}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
