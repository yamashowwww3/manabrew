import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
export const attackDragHint = () =>
  i18n._(msg`Drag a creature onto a target — or tap the creature, then its target — to attack.`);

export interface PromptContextInfo {
  mulliganCount?: number;
  attackError?: string;
  mustAttackHint?: string | null;
  blockRestrictionHint?: string | null;
  payManaCostInfo?: {
    cardName: string;
    manaCost: string;
    description?: string;
    delveCount?: number;
    lifeToPay?: number;
  } | null;
  mulliganPutBackCount?: number;
  mulliganSelectedCount?: number;
}

export function getPromptContextLines(
  promptType: string | undefined,
  info: PromptContextInfo,
): string[] {
  switch (promptType) {
    case "mulligan":
      return info.mulliganCount
        ? [i18n._(msg`Mulligan ${info.mulliganCount} — keeping puts ${info.mulliganCount} back.`)]
        : [i18n._(msg`Keep this hand, or mulligan to draw a new one.`)];
    case "mulliganPutBack":
      return [
        i18n._(msg`${info.mulliganSelectedCount ?? 0}/${info.mulliganPutBackCount ?? 0} to library bottom`),
      ];
    case "chooseAction":
      return [i18n._(msg`Tap PASS to pass priority.`)];
    case "chooseAttackers": {
      const lines = [attackDragHint()];
      if (info.mustAttackHint) lines.unshift(info.mustAttackHint);
      if (info.attackError) lines.unshift(info.attackError);
      return lines;
    }
    case "chooseBlockers": {
      const lines = [i18n._(msg`Tap an attacker, then your blocker, to assign a block.`)];
      if (info.blockRestrictionHint) lines.unshift(info.blockRestrictionHint);
      return lines;
    }
    case "payManaCost": {
      const cost = info.payManaCostInfo;
      if (!cost) return [];
      const lines = [cost.description || i18n._(msg`Cast ${cost.cardName} for ${cost.manaCost}`)];
      if (cost.delveCount) lines.push(i18n._(msg`Delved for {${cost.delveCount}}`));
      if (cost.lifeToPay) lines.push(i18n._(msg`Tap ${cost.lifeToPay} Life to pay with life`));
      return lines;
    }
    default:
      return [];
  }
}
