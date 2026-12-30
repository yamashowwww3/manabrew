import type { PlayZoneRect } from "../types";
import { SELF_PLAYER_HUD_HEIGHT_PX } from "../hud/PlayerHudLayer";
import { DesktopBoardScenePresentation } from "./DesktopBoardScenePresentation";
import type { HandController } from "./HandController";
import { TrialBoardRegionPresentation } from "./TrialBoardRegionPresentation";
import { TRIAL_LANE_INSET_PX, TRIAL_LIFE_WIDTH_PX, trialSideLanes } from "./trialLanes";
import type { BlockingRect } from "./types";

export class TrialBoardScenePresentation extends DesktopBoardScenePresentation {
  override readonly region = new TrialBoardRegionPresentation();
  override readonly opponentHudHeight = SELF_PLAYER_HUD_HEIGHT_PX;
  override readonly keepsClickedCard = false;

  playerBarRect(zone: PlayZoneRect, isLocal: boolean): PlayZoneRect {
    const { lands } = trialSideLanes(zone, !isLocal);
    const height = Math.min(lands.height, SELF_PLAYER_HUD_HEIGHT_PX);
    return {
      x: lands.x,
      y: lands.y + (lands.height - height) / 2,
      width: Math.min(TRIAL_LIFE_WIDTH_PX, lands.width),
      height,
    };
  }

  override configureHand(hand: HandController): void {
    super.configureHand(hand);
    hand.setFlat(true);
  }

  override handInsets(
    zone: PlayZoneRect,
    _hudField: PlayZoneRect | null,
    actionPanelLeft: number | null,
  ): { left: number; right: number } {
    const right = zone.x + zone.width;
    return {
      left: TRIAL_LANE_INSET_PX,
      right: right - (actionPanelLeft ?? right) + TRIAL_LANE_INSET_PX,
    };
  }

  override localBlockers(): BlockingRect[] {
    return [];
  }
}
