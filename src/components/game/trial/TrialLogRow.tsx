import { Fragment } from "react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { LOG_CARDS, LOG_TARGETS, trialLogText, type TrialLogLine } from "@/lib/trialLog";
import { stripUsernameTag } from "@/lib/username";
import { cn } from "@/lib/utils";
import { TrialLogCardName } from "./TrialLogCardName";
import type { TrialHoverCard } from "./trial.types";

interface TrialLogRowProps {
  line: TrialLogLine;
  mine: boolean;
  playerName: string;
  playerNames: string[];
  onHoverCard: TrialHoverCard;
}

export function TrialLogRow({
  line,
  mine,
  playerName,
  playerNames,
  onHoverCard,
}: TrialLogRowProps) {
  const cards = line.cards.map((card, index) => (
    <Fragment key={card.name}>
      {index > 0 && i18n._(msg`, `)}
      <TrialLogCardName name={card.name} cardId={card.cardId} onHoverCard={onHoverCard} />
      {card.count > 1 && ` ×${card.count}`}
    </Fragment>
  ));
  const targets = line.targets.map((target, index) => (
    <Fragment key={`${target}:${index}`}>
      {index > 0 && i18n._(msg`, `)}
      {playerNames.includes(target) ? (
        stripUsernameTag(target)
      ) : (
        <TrialLogCardName name={target} onHoverCard={onHoverCard} />
      )}
    </Fragment>
  ));
  const parts = trialLogText(line, playerName).split(new RegExp(`(${LOG_CARDS}|${LOG_TARGETS})`));
  const targetsAfter = targets.length > 0 && (line.kind === "cast" || line.kind === "ability");
  return (
    <p
      className={cn(
        line.kind === "rewind"
          ? "text-muted-foreground"
          : mine
            ? "text-player-colors-self"
            : "text-player-colors-opponent1",
      )}
    >
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part === LOG_CARDS ? cards : part === LOG_TARGETS ? targets : part}
          {part === LOG_CARDS && line.x !== undefined && i18n._(msg` (X=${line.x})`)}
        </Fragment>
      ))}
      {targetsAfter && (
        <span className="block pl-3 text-ui-meta">
          {i18n._(msg`Target:`)} {targets}
        </span>
      )}
    </p>
  );
}
