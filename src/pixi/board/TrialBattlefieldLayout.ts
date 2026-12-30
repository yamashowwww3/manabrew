import { HAND_CARD_BASE } from "@/components/game/game.styles";
import type { BattlefieldLayoutPolicy, BattlefieldLayoutResult } from "./battlefieldLayoutPolicy";
import { trialFieldScale } from "./trialArrangement";
import { trialLanes, trialZones } from "./trialLanes";

const HAND_LANE_FILL = 0.9;

export const TRIAL_BATTLEFIELD_LAYOUT: BattlefieldLayoutPolicy = {
  effectiveBottomReserve() {
    return 0;
  },
  clusterHeight(_self, observedHandReserve) {
    return Math.max(1, observedHandReserve);
  },
  compute(input): BattlefieldLayoutResult {
    const zones = trialZones(input.width, input.height);
    const lanes = trialLanes(input.width, input.height);
    const scale = trialFieldScale(lanes.self.field.height);
    return {
      layout: {
        self: zones.self,
        dividerY: zones.phase.y,
        opponents: Array.from({ length: input.opponentCount }, () => ({
          rect: zones.opponent,
          orientation: "top" as const,
        })),
        opponentLayout: "focused",
      },
      scales: { self: scale, opponent: scale },
      handScale: (lanes.self.hand.height * HAND_LANE_FILL) / HAND_CARD_BASE.cardH,
      selfClusterMaxHeight: lanes.self.hand.height,
    };
  },
};
