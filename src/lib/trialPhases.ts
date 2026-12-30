import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { phaseLabel } from "@/components/game/game.constants";
import type { StepKind } from "@/protocol";

export const TRIAL_PHASES = [
  "upkeep",
  "draw",
  "main1",
  "combatBegin",
  "combatDeclareAttackers",
  "combatDeclareBlockers",
  "combatDamage",
  "main2",
  "endOfTurn",
] as const satisfies readonly StepKind[];

const SHOWN_AS: Partial<Record<StepKind, StepKind>> = {
  untap: "upkeep",
  combatFirstStrikeDamage: "combatDamage",
  combatEnd: "combatDamage",
  cleanup: "endOfTurn",
};

export function shownPhase(step: StepKind): StepKind {
  return SHOWN_AS[step] ?? step;
}

export function trialPhaseLabel(step: StepKind): string {
  switch (step) {
    case "main1":
      return i18n._(msg`Main phase 1`);
    case "main2":
      return i18n._(msg`Main phase 2`);
    case "combatDeclareAttackers":
      return i18n._(msg`Attack step`);
    case "combatDeclareBlockers":
      return i18n._(msg`Block step`);
    case "combatDamage":
      return i18n._(msg`Damage step`);
    default:
      return phaseLabel(step);
  }
}
