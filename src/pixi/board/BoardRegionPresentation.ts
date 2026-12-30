import type { CardDto } from "@/protocol/game";
import type { CardSprite } from "../CardSprite";
import type { GridAnchor } from "../GridLayout";
import type { PlayZoneRect } from "../types";
import type { BlockingRect } from "./types";

export interface BoardRegionPoint {
  x: number;
  y: number;
}

export interface FieldArrangement {
  positions: Map<string, BoardRegionPoint & { scale: number }>;
  tiles: { width: number; height: number; placements: Map<string, BoardRegionPoint> };
  dividerX: number | null;
  field: PlayZoneRect;
}

export interface FieldArrangementInput {
  zone: PlayZoneRect;
  mirrored: boolean;
  cards: CardDto[];
  tuckedCount(cardId: string): number;
  tileKeys: string[];
}

export interface BoardRegionPresentation {
  readonly cardHeight: number;
  /** Whether a card's button turns sideways with the card when it is tapped. */
  readonly turnsButtonWithCard?: boolean;
  /** Places the whole side at once instead of on the snapping grid. */
  arrange?(input: FieldArrangementInput): FieldArrangement;
  mergesDuplicates?(card: CardDto): boolean;
  configureSprite(sprite: CardSprite): void;
  zoneTilesDraggable(mirrored: boolean, locked: boolean): boolean;
  ignoreZoneTileBlockers(mirrored: boolean): boolean;
  gridAnchor(mirrored: boolean): GridAnchor;
  reservedTrailingColumns(mirrored: boolean): number;
  localBlockers(mirrored: boolean, blockers: BlockingRect[]): BlockingRect[];
  gridRows(rowCount: number, mirrored: boolean): number[];
  storedZoneSlot(
    key: string,
    slots: ReadonlyMap<string, { col: number; row: number }>,
  ): { col: number; row: number } | undefined;
  rememberZoneSlot(
    key: string,
    slot: { col: number; row: number },
    slots: Map<string, { col: number; row: number }>,
  ): void;
  frontEdgeY(zone: PlayZoneRect, mirrored: boolean): number;
  compressLands(
    cards: CardDto[],
    positions: Map<string, BoardRegionPoint>,
    cardWidth: number,
    zoneCenterX: number,
    userPlacedCards: ReadonlySet<string>,
  ): void;
  playAreaZone(
    zone: PlayZoneRect,
    usableZone: PlayZoneRect,
    mirrored: boolean,
    cardScale: number,
  ): PlayZoneRect;
  gridSkeletonAlpha(): { stroke: number; fill: number };
}
