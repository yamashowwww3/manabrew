import type { PlayZoneRect } from "../types";

const PHASE_TOP_FRAC = 0.386;
const PHASE_BOTTOM_FRAC = 0.432;
const FIELD_FRAC = 0.197;
const LANDS_FRAC = 0.12;
const LANE_GAP_FRAC = 0.007;

export const TRIAL_LANE_INSET_PX = 12;
export const TRIAL_LIFE_WIDTH_PX = 184;
export const TRIAL_STACK_WIDTH_PX = 256;
export const TRIAL_STACK_CENTER_WIDTH_PX = 460;

export interface TrialSideLanes {
  hand: PlayZoneRect;
  lands: PlayZoneRect;
  field: PlayZoneRect;
}

export interface TrialLanes {
  opponent: TrialSideLanes;
  phase: PlayZoneRect;
  self: TrialSideLanes;
}

export function trialZones(width: number, height: number) {
  const phaseTop = Math.round(height * PHASE_TOP_FRAC);
  const phaseBottom = Math.round(height * PHASE_BOTTOM_FRAC);
  return {
    opponent: { x: 0, y: 0, width, height: phaseTop },
    phase: { x: 0, y: phaseTop, width, height: phaseBottom - phaseTop },
    self: { x: 0, y: phaseBottom, width, height: Math.max(1, height - phaseBottom) },
  };
}

export function trialSideLanes(zone: PlayZoneRect, mirrored: boolean): TrialSideLanes {
  const boardHeight = zone.height / (mirrored ? PHASE_TOP_FRAC : 1 - PHASE_BOTTOM_FRAC);
  const gap = boardHeight * LANE_GAP_FRAC;
  const fieldHeight = boardHeight * FIELD_FRAC;
  const landsHeight = boardHeight * LANDS_FRAC;
  const lane = (offset: number, height: number): PlayZoneRect => ({
    x: zone.x + TRIAL_LANE_INSET_PX,
    y: mirrored ? zone.y + zone.height - offset - height : zone.y + offset,
    width: Math.max(1, zone.width - TRIAL_LANE_INSET_PX * 2),
    height: Math.max(1, height),
  });
  const handOffset = fieldHeight + landsHeight + gap * 2;
  return {
    field: lane(0, fieldHeight),
    lands: lane(fieldHeight + gap, landsHeight),
    hand: lane(handOffset, zone.height - handOffset),
  };
}

export function trialLanes(width: number, height: number): TrialLanes {
  const zones = trialZones(width, height);
  return {
    opponent: trialSideLanes(zones.opponent, true),
    phase: zones.phase,
    self: trialSideLanes(zones.self, false),
  };
}
