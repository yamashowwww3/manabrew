import { Fragment } from "react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import { stripUsernameTag } from "@/lib/username";
import { useGameStore } from "@/stores/useGameStore";
import { TrialCardName } from "./TrialCardName";

export function TrialStackTargets({ stackId }: { stackId: string }) {
  const view = useGameStore((s) => s.gameView);
  const localId = useLocalPlayerId();
  const targets = view?.stack.find((item) => item.id === stackId)?.targets ?? [];
  const names = targets.flatMap((target) => {
    if (target.kind === "player") {
      const player = view!.players.find((candidate) => candidate.id === target.id);
      if (!player) return [];
      const name = player.id === localId ? i18n._(msg`You`) : stripUsernameTag(player.name);
      return [<Fragment key={target.id}>{name}</Fragment>];
    }
    const card = view!.zones
      .flatMap((zone) => zone.cards)
      .find((candidate) => candidate.id === target.id);
    const cardName =
      target.kind === "spell"
        ? view!.stack.find((item) => item.id === target.id)?.identity?.name
        : card?.visibility === "visible"
          ? card.identity.name
          : undefined;
    return cardName ? [<TrialCardName key={target.id} name={cardName} />] : [];
  });
  if (names.length === 0) return null;
  return (
    <p className="line-clamp-2">
      {i18n._(msg`Target:`)}{" "}
      {names.map((name, index) => (
        <Fragment key={index}>
          {index > 0 && "、"}
          {name}
        </Fragment>
      ))}
    </p>
  );
}
