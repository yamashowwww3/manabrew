import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "@/components/ui/button";
import type { RestoreVoteDto } from "@/protocol/game";
import { checkpointLabel } from "../game.utils";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
interface RestoreVoteModalProps {
  restoreVote: RestoreVoteDto;
  resolvePlayerName: (playerId: string) => string;
  onVote: (accept: boolean) => Promise<void>;
}
export function RestoreVoteModal({
  restoreVote,
  resolvePlayerName,
  onVote,
}: RestoreVoteModalProps) {
  const [voted, setVoted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vote = async (accept: boolean) => {
    setError(null);
    setVoted(true);
    try {
      await onVote(accept);
    } catch (cause) {
      setVoted(false);
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };
  return (
    <Modal maxWidth="max-w-md">
      <Modal.Header>
        <h2 className="text-base font-semibold">
          {restoreVote.checkpoint.decision ? i18n._(msg`Rewind the game?`) : i18n._(msg`Restore the game?`)}
        </h2>
      </Modal.Header>
      <Modal.Body className="space-y-3">
        <p>
          {i18n._(msg`${resolvePlayerName(restoreVote.requestedByPlayerId)} asks to go back to ${checkpointLabel(restoreVote.checkpoint)}.`)}
        </p>
        {error && (
          <p role="alert" className="rounded-lg border border-destructive p-3 text-destructive">
            {i18n._(msg`Your vote could not be sent: ${error}`)}
          </p>
        )}
      </Modal.Body>
      <Modal.Footer className="justify-between">
        <Button variant="ghost" disabled={voted} onClick={() => void vote(false)}>{i18n._(msg`No`)}</Button>
        <Button variant="primary" disabled={voted} onClick={() => void vote(true)}>{i18n._(msg`Yes`)}</Button>
      </Modal.Footer>
    </Modal>
  );
}
