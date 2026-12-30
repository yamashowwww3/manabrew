import type { CardDto } from "@/protocol/game";
import { ATTACH_OFFSET_Y } from "../constants";
import type { FieldArrangement, FieldArrangementInput } from "./BoardRegionPresentation";
import { DesktopBoardRegionPresentation } from "./DesktopBoardRegionPresentation";
import { arrangeTrialSide, type TrialRow } from "./trialArrangement";

function rowOf(card: CardDto): TrialRow {
  if (card.types.includes("Creature")) return "creature";
  return card.types.includes("Land") ? "land" : "permanent";
}

export class TrialBoardRegionPresentation extends DesktopBoardRegionPresentation {
  readonly turnsButtonWithCard = true;

  arrange({
    zone,
    mirrored,
    cards,
    tuckedCount,
    tileKeys,
  }: FieldArrangementInput): FieldArrangement {
    return arrangeTrialSide({
      zone,
      mirrored,
      cards: cards.map((card) => ({
        id: card.id,
        row: rowOf(card),
        tapped: card.tapped,
        tucked: tuckedCount(card.id),
      })),
      tileKeys,
      tuckStep: ATTACH_OFFSET_Y,
    });
  }

  mergesDuplicates(card: CardDto): boolean {
    return rowOf(card) === "permanent" || (rowOf(card) === "creature" && card.identity.isToken);
  }

  override zoneTilesDraggable(): boolean {
    return false;
  }
}
