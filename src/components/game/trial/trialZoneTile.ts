import { ZONE_TILE_KEY, zoneLabel } from "@/components/game/game.constants";
import type { ZoneTileSpec } from "@/pixi/board/BoardZoneTiles";
import { useTrialZonePeekStore } from "@/stores/useTrialZonePeekStore";

const LABELLED_ZONES: string[] = [
  ZONE_TILE_KEY.graveyard,
  ZONE_TILE_KEY.exile,
  ZONE_TILE_KEY.revealed,
];

export function trialZoneTile(playerId: string, tile: ZoneTileSpec): ZoneTileSpec {
  if (!LABELLED_ZONES.includes(tile.key)) return tile;
  return {
    ...tile,
    label: zoneLabel(tile.key),
    topCard: undefined,
    onHover: (hovering) =>
      useTrialZonePeekStore.getState().setPeek(hovering ? { playerId, zone: tile.key } : null),
  };
}
